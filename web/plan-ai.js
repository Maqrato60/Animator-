// Our own scene planner, trained from scratch (ai/train_plan.py). Runs fully offline in plain JS.
// Reads a sentence and writes a scene plan (schema v2). Falls back to the older word tagger
// (scene-ai.js) when the planner is missing or returns nothing.
(function () {
  const root = typeof window !== 'undefined' ? window : globalThis;
  const W = root.AnimatorPlanWeights;
  const tagger = root.AnimatorSceneAI;
  if (!W || !tagger) return;

  // ---- weights ----
  const raw = typeof atob === 'function' ? Uint8Array.from(atob(W.blob), c => c.charCodeAt(0)) : new Uint8Array(Buffer.from(W.blob, 'base64'));
  const buf = raw.buffer;
  const T = {};
  for (const [name, t] of Object.entries(W.tensors)) {
    const n = t.shape.reduce((a, b) => a * b, 1);
    if (t.f !== undefined) { T[name] = { shape: t.shape, f: new Float32Array(buf, t.f, n) }; continue; }
    const rows = t.shape[0], cols = t.shape[1];
    const s = new Float32Array(buf, t.s, rows), q = new Int8Array(buf, t.q, n);
    const f = new Float32Array(n);   // dequantize once (int8 keeps the download small)
    for (let r = 0; r < rows; r++) { const sc = s[r]; for (let c = 0; c < cols; c++) f[r * cols + c] = q[r * cols + c] * sc; }
    T[name] = { shape: t.shape, f };
  }
  delete W.blob;
  const C = W.cfg, D = C.d, H = C.heads, DH = D / H;
  const IN = new Map(W.in_vocab.map((c, i) => [c, i])), OUT = W.out_vocab;

  // ---- math ----
  function linear(x, n, name, outDim) {   // x: n rows of length inDim
    const w = T[name + '.weight'].f, b = T[name + '.bias'] ? T[name + '.bias'].f : null;
    const inDim = w.length / outDim, y = new Float32Array(n * outDim);
    for (let r = 0; r < n; r++) {
      const xo = r * inDim, yo = r * outDim;
      for (let o = 0; o < outDim; o++) {
        let a = b ? b[o] : 0; const wo = o * inDim;
        for (let i = 0; i < inDim; i++) a += w[wo + i] * x[xo + i];
        y[yo + o] = a;
      }
    }
    return y;
  }
  function layerNorm(x, n, name) {
    const g = T[name + '.weight'].f, b = T[name + '.bias'].f, y = new Float32Array(x.length);
    for (let r = 0; r < n; r++) {
      const o = r * D; let m = 0, v = 0;
      for (let i = 0; i < D; i++) m += x[o + i];
      m /= D;
      for (let i = 0; i < D; i++) { const d = x[o + i] - m; v += d * d; }
      const inv = 1 / Math.sqrt(v / D + 1e-5);
      for (let i = 0; i < D; i++) y[o + i] = (x[o + i] - m) * inv * g[i] + b[i];
    }
    return y;
  }
  function erf(x) {   // Abramowitz-Stegun 7.1.26
    const s = x < 0 ? -1 : 1; x = Math.abs(x);
    const t = 1 / (1 + 0.3275911 * x);
    return s * (1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x));
  }
  function gelu(x) { for (let i = 0; i < x.length; i++) x[i] = 0.5 * x[i] * (1 + erf(x[i] / Math.SQRT2)); return x; }
  function addTo(a, b) { for (let i = 0; i < a.length; i++) a[i] += b[i]; return a; }
  // queries q (nq rows), keys/values k,v (nk rows) -> nq rows; causalStart: index of the first query among keys (or -1)
  function attend(q, nq, k, v, nk, causalStart) {
    const out = new Float32Array(nq * D), sc = new Float32Array(nk), scale = 1 / Math.sqrt(DH);
    for (let h = 0; h < H; h++) {
      const ho = h * DH;
      for (let i = 0; i < nq; i++) {
        const lim = causalStart >= 0 ? causalStart + i + 1 : nk;
        let mx = -1e30;
        for (let j = 0; j < lim; j++) {
          let a = 0; for (let d = 0; d < DH; d++) a += q[i * D + ho + d] * k[j * D + ho + d];
          a *= scale; sc[j] = a; if (a > mx) mx = a;
        }
        let sum = 0;
        for (let j = 0; j < lim; j++) { sc[j] = Math.exp(sc[j] - mx); sum += sc[j]; }
        for (let j = 0; j < lim; j++) {
          const p = sc[j] / sum;
          for (let d = 0; d < DH; d++) out[i * D + ho + d] += p * v[j * D + ho + d];
        }
      }
    }
    return out;
  }
  function splitKV(kv, n) {
    const k = new Float32Array(n * D), v = new Float32Array(n * D);
    for (let r = 0; r < n; r++) { k.set(kv.subarray(r * 2 * D, r * 2 * D + D), r * D); v.set(kv.subarray(r * 2 * D + D, r * 2 * D + 2 * D), r * D); }
    return [k, v];
  }

  function encode(ids) {
    const n = ids.length, x = new Float32Array(n * D), e = T['ein.weight'].f, p = T['epos.weight'].f;
    for (let r = 0; r < n; r++) for (let i = 0; i < D; i++) x[r * D + i] = e[ids[r] * D + i] + p[r * D + i];
    for (let l = 0; l < C.enc_layers; l++) {
      const pre = 'enc.' + l + '.';
      const h = layerNorm(x, n, pre + 'n1');
      const q = linear(h, n, pre + 'att.q', D);
      const [k, v] = splitKV(linear(h, n, pre + 'att.kv', 2 * D), n);
      addTo(x, linear(attend(q, n, k, v, n, -1), n, pre + 'att.o', D));
      const f = gelu(linear(layerNorm(x, n, pre + 'n3'), n, pre + 'ff.0', C.ff));
      addTo(x, linear(f, n, pre + 'ff.2', D));
    }
    return layerNorm(x, n, 'en');
  }

  function generate(text, maxLen, probs) {
    const ids = [];
    for (const c of text.slice(0, C.max_in - 1)) ids.push(IN.has(c) ? IN.get(c) : IN.has(c.toLowerCase()) ? IN.get(c.toLowerCase()) : 3);
    ids.push(2);
    const n = ids.length, mem = encode(ids);
    const cross = [], cache = [];
    for (let l = 0; l < C.dec_layers; l++) {
      cross.push(splitKV(linear(mem, n, 'dec.' + l + '.xatt.kv', 2 * D), n));
      cache.push({ k: new Float32Array(C.max_out * D), v: new Float32Array(C.max_out * D) });
    }
    const e = T['eout.weight'].f, p = T['dpos.weight'].f, out = [];
    let tok = 1;
    for (let t = 0; t < Math.min(maxLen, C.max_out - 1); t++) {
      const x = new Float32Array(D);
      for (let i = 0; i < D; i++) x[i] = e[tok * D + i] + p[t * D + i];
      for (let l = 0; l < C.dec_layers; l++) {
        const pre = 'dec.' + l + '.';
        const h = layerNorm(x, 1, pre + 'n1');
        const q = linear(h, 1, pre + 'att.q', D);
        const [k, v] = splitKV(linear(h, 1, pre + 'att.kv', 2 * D), 1);
        cache[l].k.set(k, t * D); cache[l].v.set(v, t * D);
        addTo(x, linear(attend(q, 1, cache[l].k, cache[l].v, t + 1, t), 1, pre + 'att.o', D));
        const q2 = linear(layerNorm(x, 1, pre + 'n2'), 1, pre + 'xatt.q', D);
        addTo(x, linear(attend(q2, 1, cross[l][0], cross[l][1], n, -1), 1, pre + 'xatt.o', D));
        const f = gelu(linear(layerNorm(x, 1, pre + 'n3'), 1, pre + 'ff.0', C.ff));
        addTo(x, linear(f, 1, pre + 'ff.2', D));
      }
      const logits = linear(layerNorm(x, 1, 'dn'), 1, 'head', OUT.length);
      let best = 0; for (let i = 1; i < logits.length; i++) if (logits[i] > logits[best]) best = i;
      let z = 0; for (let i = 0; i < logits.length; i++) z += Math.exp(logits[i] - logits[best]);
      if (probs) probs.push(1 / z);
      if (best === 2) break;
      if (best > 2) out.push(OUT[best]);
      tok = best;
    }
    return out;
  }

  // ---- token program -> plan (mirrors prog_to_plan in ai/plan_model.py) ----
  const isId = t => /^o\d+$/.test(t), isNum = t => /^#\d+$/.test(t);
  function toPlan(toks, base) {
    const plan = base ? JSON.parse(JSON.stringify(base)) : { background: null, objects: [] }, objs = {};
    plan.objects = plan.objects || [];
    for (const o of plan.objects) { o.motions = o.motions || []; objs[o.id] = o; }
    let cur = null, curm = null, curc = null, i = 0;
    const n = toks.length;
    const takeStr = j => { let s = ''; while (j < n && toks[j].startsWith('ch:')) s += toks[j++].slice(3); if (toks[j] === '/') j++; return [s.trim(), j]; };
    while (i < n) {
      const t = toks[i], nx = toks[i + 1] || '', n2 = toks[i + 2] || '';
      if (t === 'bg' && nx.startsWith('bg:')) { plan.background = { kind: nx.slice(3) }; curm = curc = null; i += 2; continue; }
      if (t === 'obj' && isId(nx) && n2.startsWith('k:') && objs[nx]) { cur = objs[nx]; curm = curc = null; i += 3; continue; }
      if (t === 'obj' && isId(nx) && n2.startsWith('k:')) { cur = { id: nx, kind: n2.slice(2), motions: [] }; objs[nx] = cur; plan.objects.push(cur); curm = curc = null; i += 3; continue; }
      if (t === 'mot' && objs[nx] && n2.startsWith('m:')) { curm = { type: n2.slice(2) }; objs[nx].motions.push(curm); curc = null; i += 3; continue; }
      if (t === 'cam' && nx.startsWith('c:')) { curc = { type: nx.slice(2) }; (plan.camera = plan.camera || []).push(curc); curm = null; i += 2; continue; }
      // edits of the current scene
      if (t === 'set' && objs[nx]) { cur = objs[nx]; curm = curc = null; i += 2; continue; }
      if (t === 'del' && objs[nx]) { plan.objects = plan.objects.filter(o => o.id !== nx); delete objs[nx]; cur = curm = curc = null; i += 2; continue; }
      if (t === 'nomot' && objs[nx]) {
        const o = objs[nx];
        if (n2.startsWith('m:')) { o.motions = o.motions.filter(m => m.type !== n2.slice(2)); i += 3; } else { o.motions = []; i += 2; }
        cur = curm = curc = null; continue;
      }
      if (t === 'mod' && objs[nx] && n2.startsWith('m:')) {
        const o = objs[nx], ty = n2.slice(2);
        curm = o.motions.filter(m => m.type === ty).pop() || null;
        if (!curm) { curm = { type: ty }; o.motions.push(curm); }
        cur = o; curc = null; i += 3; continue;
      }
      if (t === 'swap' && objs[nx] && n2.startsWith('k:')) {
        const o = objs[nx]; o.kind = n2.slice(2); delete o.name; delete o.text; delete o.emoji; delete o.color; delete o.drawing;
        cur = o; curm = curc = null; i += 3; continue;
      }
      const tg = curc || curm;
      if ((t === 'name' || t === 'text') && cur && !curm && !curc) { const [s, j] = takeStr(i + 1); if (s) cur[t] = s; i = j; continue; }
      if (t === 'say' && curm) { const [s, j] = takeStr(i + 1); curm.say = s; i = j; continue; }
      if (t === 'color' && cur && nx.startsWith('#') && !isNum(nx)) { cur.color = nx; i += 2; continue; }
      if (t === 'size' && cur && nx.startsWith('e:')) { cur.size = nx.slice(2); i += 2; continue; }
      if (t === 'count' && cur && isNum(nx)) { cur.count = +nx.slice(1); i += 2; continue; }
      if (t === 'at' && cur && nx.startsWith('r:') && isId(n2)) { cur.at = { rel: nx.slice(2), target: n2 }; i += 3; continue; }
      if (t === 'place' && cur && nx.startsWith('p:')) { cur.at = { place: nx.slice(2) }; i += 2; continue; }
      if (tg) {
        if ((t === 'dir' || t === 'speed' || t === 'height') && nx.startsWith('e:')) { tg[t] = nx.slice(2); i += 2; continue; }
        if ((t === 'times' || t === 'dur' || t === 'delay') && isNum(nx)) { tg[t === 'dur' ? 'duration' : t] = +nx.slice(1); i += 2; continue; }
        if (t === 'target' && isId(nx)) { tg.target = nx; i += 2; continue; }
        if (t === 'to' && nx.startsWith('r:') && isId(n2)) { tg.to = { rel: nx.slice(2), target: n2 }; i += 3; continue; }
        if (t === 'with') { tg.with = true; i += 1; continue; }
      }
      i++;
    }
    for (const o of plan.objects) {
      if (o.at && o.at.target && !objs[o.at.target]) delete o.at;
      for (const m of o.motions) {
        if (m.target && !objs[m.target]) delete m.target;
        if (m.to && !objs[m.to.target]) delete m.to;
      }
      if (o.kind === 'thing' && o.emoji === undefined) o.emoji = o.name && tagger.findEmoji ? (tagger.findEmoji(o.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l')) || null) : null;
      if (o.kind === 'thing' && !o.name) o.kind = 'box';
    }
    plan.unknown = [];
    return plan;
  }

  // ---- the scene as the model sees it (mirrors summary() in ai/plan_edit.py) ----
  function summary(plan) {
    if (!plan || !plan.objects || !plan.objects.length) return '[] ';
    const parts = plan.objects.map(o => {
      const s = [o.id, o.name || o.text || o.kind];
      if (o.color) s.push(o.color);
      if (o.size) s.push(o.size);
      if (o.motions && o.motions.length) s.push(':' + o.motions.map(m => m.type).join(','));
      return s.join(' ');
    });
    return '[' + (plan.background && plan.background.kind ? 'bg ' + plan.background.kind + '; ' : '') + parts.join('; ') + '] ';
  }
  function withIds(scene) {   // the model refers to objects as o1, o2...
    if (!scene || !scene.objects) return null;
    const sc = JSON.parse(JSON.stringify(scene));
    let n = Math.max(0, ...sc.objects.map(o => /^o\d+$/.test(o.id || '') ? +o.id.slice(1) : 0));
    for (const o of sc.objects) if (!/^o\d+$/.test(o.id || '')) o.id = 'o' + (++n);
    return sc;
  }

  // Think first: what kind of message is it, what exactly should change, and how sure are we.
  // -> { intent: 'new'|'edit'|'question'|'chat'|'ask', ask: 'which'|'value'|'what'|null,
  //      plan (the full scene after this message), confidence 0..1, unsure, tokens }
  function think(text, scene) {
    const s = String(text || '').trim();
    const sc = withIds(scene);
    const probs = [];
    let toks;
    try { toks = generate(summary(sc) + s, C.max_out, probs); } catch (e) { toks = []; }
    const head = toks[0] || 'ask:what';
    const r = { intent: 'ask', ask: null, plan: null, confidence: 0, unsure: true, tokens: toks };
    if (head.startsWith('ask:')) { r.ask = head.slice(4); }
    else if (head.startsWith('intent:')) r.intent = head.slice(7);
    // confidence: the weakest decision, ignoring spelled letters (names are copied, not decided)
    let conf = 1;
    toks.forEach((t, i) => { if (!t.startsWith('ch:') && probs[i] !== undefined) conf = Math.min(conf, probs[i]); });
    r.confidence = Math.round(conf * 100) / 100;
    if (r.intent === 'new') r.plan = toPlan(toks.slice(1));
    else if (r.intent === 'edit') r.plan = toPlan(toks.slice(1), sc);
    if ((r.intent === 'new' || r.intent === 'edit') && r.plan && !r.plan.objects.length && r.intent === 'new') { r.intent = 'ask'; r.ask = 'what'; r.plan = null; }
    r.unsure = r.intent === 'ask' || r.confidence < 0.5;
    if (r.plan) r.plan.by = 'planner';
    return r;
  }

  const oldParse = tagger.parse;
  function plan(text) {
    const s = String(text || '').trim();
    if (!s) return oldParse(s);
    const r = think(s, null);
    if (r.intent !== 'new' || !r.plan || !r.plan.objects.length) return oldParse(s);
    return r.plan;
  }
  tagger.parse = plan;
  tagger.plan = plan;
  tagger.think = think;
  tagger.summary = summary;
  tagger.tokens = (text, scene) => generate(summary(withIds(scene)) + String(text || ''), C.max_out);
  tagger._raw = input => generate(input, C.max_out);   // for ai/plan_parity.py
  tagger.planner = { version: W.version, step: W.step };
})();
