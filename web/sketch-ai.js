// Our own sketch model (ai/train_sketch.py): draws a thing as pen strokes, offline, in plain JS.
// AnimatorSceneAI.draw(name, seed) -> { w: 256, h: 256, strokes: [[[x...], [y...]], ...], category } | null
// Learned from the Quick, Draw! dataset by Google (CC BY 4.0).
(function () {
  const root = typeof window !== 'undefined' ? window : globalThis;
  const W = root.AnimatorSketchWeights, api = root.AnimatorSceneAI;
  if (!W || !api) return;
  const raw = typeof atob === 'function' ? Uint8Array.from(atob(W.blob), c => c.charCodeAt(0)) : new Uint8Array(Buffer.from(W.blob, 'base64'));
  const buf = raw.buffer, T = {};
  for (const [name, t] of Object.entries(W.tensors)) {
    const n = t.shape.reduce((a, b) => a * b, 1);
    if (t.f !== undefined) { T[name] = new Float32Array(buf, t.f, n); continue; }
    const rows = t.shape[0], cols = t.shape[1], s = new Float32Array(buf, t.s, rows), q = new Int8Array(buf, t.q, n), f = new Float32Array(n);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) f[r * cols + c] = q[r * cols + c] * s[r];
    T[name] = f;
  }
  delete W.blob;
  const C = W.cfg, D = C.d, H = C.heads, DH = D / H, MIX = C.mix;

  function lin(x, name, out) {
    const w = T[name + '.weight'], b = T[name + '.bias'], n = w.length / out, y = new Float32Array(out);
    for (let o = 0; o < out; o++) { let a = b ? b[o] : 0; const wo = o * n; for (let i = 0; i < n; i++) a += w[wo + i] * x[i]; y[o] = a; }
    return y;
  }
  function ln(x, name) {
    const g = T[name + '.weight'], b = T[name + '.bias'], y = new Float32Array(D); let m = 0, v = 0;
    for (let i = 0; i < D; i++) m += x[i]; m /= D;
    for (let i = 0; i < D; i++) v += (x[i] - m) ** 2;
    const inv = 1 / Math.sqrt(v / D + 1e-5);
    for (let i = 0; i < D; i++) y[i] = (x[i] - m) * inv * g[i] + b[i];
    return y;
  }
  function erf(x) { const s = x < 0 ? -1 : 1; x = Math.abs(x); const t = 1 / (1 + 0.3275911 * x); return s * (1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x)); }

  function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  function pick(logits, temp, rand) {
    let mx = -1e30; for (const v of logits) mx = Math.max(mx, v / temp);
    const p = logits.map(v => Math.exp(v / temp - mx)); const z = p.reduce((a, b) => a + b, 0);
    let u = rand() * z; for (let i = 0; i < p.length; i++) { u -= p[i]; if (u <= 0) return i; }
    return p.length - 1;
  }
  function gauss(rand) { let u = 0, v = 0; while (u === 0) u = rand(); v = rand(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

  function sample(cat, seed, temp) {
    const rand = rng(seed * 2654435761 + cat * 97 + 1);
    const L = C.layers, K = [], V = [];
    for (let l = 0; l < L; l++) { K.push(new Float32Array(C.max_len * D)); V.push(new Float32Array(C.max_len * D)); }
    const ce = T['cls.weight'].subarray(cat * D, cat * D + D), pos = T['pos.weight'];
    let inp = [0, 0, 1, 0, 0], x = 0, y = 0;
    const pts = [];
    for (let t = 0; t < C.max_len - 2; t++) {
      let h = lin(inp, 'inp', D);
      for (let i = 0; i < D; i++) h[i] += pos[t * D + i] + ce[i];
      for (let l = 0; l < L; l++) {
        const pre = 'blocks.' + l + '.';
        const qkv = lin(ln(h, pre + 'n1'), pre + 'qkv', 3 * D);
        K[l].set(qkv.subarray(D, 2 * D), t * D); V[l].set(qkv.subarray(2 * D, 3 * D), t * D);
        const att = new Float32Array(D), sc = new Float32Array(t + 1);
        for (let hh = 0; hh < H; hh++) {
          const o = hh * DH; let mx = -1e30;
          for (let j = 0; j <= t; j++) { let a = 0; for (let d = 0; d < DH; d++) a += qkv[o + d] * K[l][j * D + o + d]; a /= Math.sqrt(DH); sc[j] = a; if (a > mx) mx = a; }
          let z = 0; for (let j = 0; j <= t; j++) { sc[j] = Math.exp(sc[j] - mx); z += sc[j]; }
          for (let j = 0; j <= t; j++) { const p = sc[j] / z; for (let d = 0; d < DH; d++) att[o + d] += p * V[l][j * D + o + d]; }
        }
        const a = lin(att, pre + 'o', D); for (let i = 0; i < D; i++) h[i] += a[i];
        const f = lin(ln(h, pre + 'n2'), pre + 'ff.0', C.ff);
        for (let i = 0; i < f.length; i++) f[i] = 0.5 * f[i] * (1 + erf(f[i] / Math.SQRT2));
        const g = lin(f, pre + 'ff.2', D); for (let i = 0; i < D; i++) h[i] += g[i];
      }
      const out = lin(ln(h, 'norm'), 'head', 6 * MIX + 3);
      const pi = Array.from(out.subarray(0, MIX));
      const k = pick(pi, temp, rand);
      const mx = out[MIX + k], my = out[2 * MIX + k];
      const sx = Math.exp(Math.max(-6, Math.min(4, out[3 * MIX + k]))) * Math.sqrt(temp), sy = Math.exp(Math.max(-6, Math.min(4, out[4 * MIX + k]))) * Math.sqrt(temp);
      const rho = Math.tanh(out[5 * MIX + k]) * 0.95;
      const z1 = gauss(rand), z2 = gauss(rand);
      const dx = mx + sx * z1, dy = my + sy * (rho * z1 + Math.sqrt(1 - rho * rho) * z2);
      const p = pick(Array.from(out.subarray(6 * MIX, 6 * MIX + 3)), temp, rand);
      x += dx * W.scale; y += dy * W.scale; pts.push([x, y, p]);
      if (p === 2) break;
      inp = [dx, dy, p === 0 ? 1 : 0, p === 1 ? 1 : 0, 0];
    }
    return toStrokes(pts);
  }
  function toStrokes(pts) {
    if (pts.length < 2) return [];
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0;
    const k = 255 / Math.max(w, h, 1e-6), ox = (255 - w * k) / 2, oy = (255 - h * k) / 2;
    const strokes = []; let cur = [[], []];
    for (const [x, y, p] of pts) {
      cur[0].push(Math.round((x - x0) * k + ox)); cur[1].push(Math.round((y - y0) * k + oy));
      if (p !== 0) { if (cur[0].length > 1) strokes.push(cur); cur = [[], []]; }
    }
    if (cur[0].length > 1) strokes.push(cur);
    return strokes;
  }

  function norm(w) { return String(w || '').toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, ''); }
  function category(name) {
    const w = norm(name);
    if (!w) return -1;
    if (W.map[w] !== undefined) return W.map[w];
    for (let cut = 1; cut <= 3 && w.length - cut >= 3; cut++) {   // inflected forms: "krowe" -> "krowa"
      const stem = w.slice(0, -cut);
      for (const k in W.map) if (k.startsWith(stem) && Math.abs(k.length - w.length) <= 2) return W.map[k];
    }
    return -1;
  }
  function draw(name, seed) {
    const c = category(name);
    if (c < 0) return null;
    let best = null;
    for (let tries = 0; tries < 3; tries++) {   // skip scribbles that came out too small or too short
      const s = sample(c, (seed || 1) + tries * 7919, 0.35);
      const n = s.reduce((a, st) => a + st[0].length, 0);
      if (!best || n > best.n) best = { strokes: s, n };
      if (n >= 12 && s.length >= 2) break;
    }
    return best && best.strokes.length ? { w: 256, h: 256, strokes: best.strokes, category: W.cats[c] } : null;
  }
  api.draw = draw;
  api.drawCategory = name => { const c = category(name); return c < 0 ? null : W.cats[c]; };
  api.sketchCredit = W.credit;

  // the planner attaches a drawing to every thing it can draw
  const think = api.think;
  if (think) {
    api.think = function (text, scene) {
      const r = think(text, scene);
      if (r.plan) for (const o of r.plan.objects) if (o.kind === 'thing' && !o.drawing && o.name) { const d = draw(o.name, hash(o.name + o.id)); if (d) o.drawing = d; }
      return r;
    };
  }
  function hash(s) { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }
})();
