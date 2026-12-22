// Animator scene AI: turns a free sentence (PL, EN, FR, DE; typos and missing
// accents are fine) into a scene plan, fully offline. A small self-trained network
// (characters -> word vectors -> bidirectional GRU) tags every word, then the plan
// is assembled from the tags. Needs web/scene-ai-weights.js (made by ai/export_scene.py).
//
//   AnimatorSceneAI.parse(text) -> { background, objects: [{kind, name?, emoji?, color?, size?, text?, count?, motions: [...]}], unknown }
//   Any other noun becomes {kind: 'thing', name, emoji}: the picture comes from an emoji word list
//   (emojibase-data, MIT, Unicode CLDR names in PL/EN/FR/DE); emoji is null when nothing matches.
//   AnimatorSceneAI.tag(text)   -> [{word, tag}] (what the network saw, for debugging)
(function () {
  'use strict';
  const root = typeof window !== 'undefined' ? window : globalThis;
  const W = root.AnimatorSceneAIWeights;
  if (!W) { console.warn('Animator scene AI: weights not loaded'); return; }
  const TAGS = W.tags, CH = W.chars, WL = W.wordLen, SL = W.sentLen;

  // ---- weights ----
  const atob = root.atob || (s => Buffer.from(s, 'base64').toString('binary'));
  const buf = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
  const T = {};
  for (const k in W.tensors) {
    const t = W.tensors[k], q = new Int16Array(buf(t.q)), out = new Float32Array(q.length);
    for (let i = 0; i < q.length; i++) out[i] = q[i] * t.s;
    T[k] = { d: out, shape: t.shape };
  }
  const E = T['emb.weight'].shape[1], F = T['conv.weight'].shape[0], H = T['fwd.weight_hh_l0'].shape[1], NT = TAGS.length;

  // ---- text -> words ----
  const SPECIAL = { 'ł': 'l', 'Ł': 'l', 'ß': 'ss', 'æ': 'ae', 'œ': 'oe', 'Æ': 'ae', 'Œ': 'oe', 'ä': 'ae', 'ö': 'oe', 'ü': 'ue', 'Ä': 'ae', 'Ö': 'oe', 'Ü': 'ue' };
  const normalize = s => [...s].map(c => SPECIAL[c] ?? c).join('').normalize('NFD').replace(/\p{Mn}/gu, '').toLowerCase();

  function words(text) {
    const quoted = [];
    text = String(text).replace(/["„“”«»]\s*([^"„“”«»]{1,60}?)\s*["„“”«»]/g, (_, q) => { quoted.push(q); return ' qtext '; });
    const out = [];
    for (const tok of text.match(/[\p{L}\p{N}]+/gu) || []) {
      const parts = normalize(tok).match(/[a-z0-9]+/g);
      if (!parts) { out.push({ word: '', orig: tok }); continue; }
      for (const p of parts) out.push({ word: p, orig: parts.length === 1 ? tok : p });
    }
    return { list: out.slice(0, SL), quoted };
  }

  // ---- network ----
  const sig = x => 1 / (1 + Math.exp(-x));
  function wordVec(w) {
    const ids = [...w.slice(0, WL)].map(c => { const i = CH.indexOf(c); return i < 0 ? 1 : i + 2; });
    const n = ids.length, v = new Float32Array(F).fill(-1e9), emb = T['emb.weight'].d, cw = T['conv.weight'].d, cb = T['conv.bias'].d;
    if (!n) return new Float32Array(F);
    for (let p = 0; p < n; p++) {
      for (let f = 0; f < F; f++) {
        let acc = cb[f];
        for (let k = 0; k < 3; k++) {
          const q = p + k - 1; if (q < 0 || q >= n) continue;
          const e = ids[q] * E, o = (f * E) * 3;
          for (let c = 0; c < E; c++) acc += cw[o + c * 3 + k] * emb[e + c];
        }
        const r = acc > 0 ? acc : 0;
        if (r > v[f]) v[f] = r;
      }
    }
    return v;
  }
  function gru(prefix, xs) {
    const Wi = T[prefix + '.weight_ih_l0'].d, Wh = T[prefix + '.weight_hh_l0'].d, bi = T[prefix + '.bias_ih_l0'].d, bh = T[prefix + '.bias_hh_l0'].d;
    const I = xs.length ? xs[0].length : 0;
    let h = new Float32Array(H); const out = [];
    for (const x of xs) {
      const gi = new Float32Array(3 * H), gh = new Float32Array(3 * H);
      for (let j = 0; j < 3 * H; j++) {
        let a = bi[j], b = bh[j];
        for (let i = 0; i < I; i++) a += Wi[j * I + i] * x[i];
        for (let i = 0; i < H; i++) b += Wh[j * H + i] * h[i];
        gi[j] = a; gh[j] = b;
      }
      const nh = new Float32Array(H);
      for (let j = 0; j < H; j++) {
        const r = sig(gi[j] + gh[j]), z = sig(gi[H + j] + gh[H + j]);
        const n = Math.tanh(gi[2 * H + j] + r * gh[2 * H + j]);
        nh[j] = (1 - z) * n + z * h[j];
      }
      h = nh; out.push(h);
    }
    return out;
  }
  function tagWords(list) {
    const xs = list.map(w => wordVec(w.word));
    const f = gru('fwd', xs), b = gru('bwd', xs.slice().reverse()).reverse();
    const Wo = T['out.weight'].d, bo = T['out.bias'].d;
    return list.map((w, t) => {
      if (/^\d+$/.test(w.word)) return 'NUM_' + Math.max(1, Math.min(10, +w.word));
      if (w.word === 'qtext') return 'QTEXT';
      if (!w.word) return 'UNK';
      let best = 0, bv = -1e9;
      for (let k = 0; k < NT; k++) {
        let a = bo[k];
        for (let i = 0; i < H; i++) a += Wo[k * 2 * H + i] * f[t][i] + Wo[k * 2 * H + H + i] * b[t][i];
        if (a > bv) { bv = a; best = k; }
      }
      return TAGS[best];
    });
  }

  // ---- thing name -> emoji (exact, then the same stem: "krowe" -> "krowa") ----
  const LEX = W.lexicon || {}, LEXW = Object.keys(LEX), FILL = new Set(W.fillers || []);
  function findEmoji(w, strict) {
    if (LEX[w]) return LEX[w];
    for (let cut = 1; cut <= (strict ? 2 : 3); cut++) {
      const stem = w.slice(0, w.length - cut);
      if (stem.length < (strict ? 4 : 3)) break;
      let best = null, bd = 1e9;
      for (const k of LEXW) {
        if (!k.startsWith(stem)) continue;
        const d = Math.abs(k.length - w.length) + (k.length - stem.length);
        if (d < bd) { bd = d; best = k; }
      }
      if (best && bd <= (strict ? 3 : 6)) return LEX[best];
    }
    return null;
  }

  // ---- tags -> scene plan ----
  const HUMAN = new Set(['walk', 'run', 'wave', 'kick', 'punch', 'squat', 'bow', 'cheer', 'dance', 'idle']);
  const COLORS = W.colors;
  const MODS = /^(DIR|SPD|HGT|NUM|X2|X3|TIMESW)/;

  function assemble(list, tags, quoted) {
    // merge neighbouring words with the same tag into one unit (e.g. "coup de pied", "zachod slonca")
    const U = [];
    tags.forEach((t, i) => {
      const last = U[U.length - 1];
      if (last && last.tag === t && t !== 'O' && t !== 'UNK' && t !== 'TXTC' && t !== 'QTEXT' && !t.startsWith('NUM') && !(t.startsWith('OBJ') && t !== 'OBJ_ANY')) last.words.push(list[i].orig);
      else U.push({ tag: t, words: [list[i].orig] });
    });
    // a plain word the network passed over that is exactly a known thing name ("duch") is a thing
    for (const u of U) if (u.tag === 'O' && u.words.length === 1) {
      const w = normalize(u.words[0]).replace(/[^a-z0-9]/g, '');
      if (w.length >= 3 && !FILL.has(w) && LEX[w]) u.tag = 'UNK';
    }
    const sig = U.map((u, i) => i).filter(i => U[i].tag !== 'O');
    const prevSig = i => { const k = sig.indexOf(i); return k > 0 ? U[sig[k - 1]] : null; };
    const nextSig = i => { const k = sig.indexOf(i); return k >= 0 && k < sig.length - 1 ? U[sig[k + 1]] : null; };
    // "a bouncing ball", "skaczaca pilka": a motion right before an object (only filler,
    // modifiers or adjectives in between, no "and") describes that object
    const CONJ = new Set(['i', 'a', 'oraz', 'and', 'plus', 'et', 'und', 'sowie', 'ale', 'but', 'mais', 'aber']);
    const leadsIntoObject = i => {
      for (let k = i + 1; k < U.length; k++) {
        const t = U[k].tag;
        if (t.startsWith('OBJ_')) return true;
        if (t === 'O') { if (U[k].words.some(w => CONJ.has(normalize(w)))) return false; continue; }
        if (MODS.test(t) || t.startsWith('COL_') || t.startsWith('SIZE_')) continue;
        return false;
      }
      return false;
    };
    // "mysz ucieka przed kotem": a motion right after its object (no "and" between) is that object's
    const followsObject = i => {
      for (let k = i - 1; k >= 0; k--) {
        const t = U[k].tag;
        if (t.startsWith('OBJ_') || (t === 'UNK' && U[k].thing)) return true;
        if (t === 'O') { if (U[k].words.some(w => CONJ.has(normalize(w)))) return false; continue; }
        if (MODS.test(t) || t.startsWith('COL_') || t.startsWith('SIZE_') || t === 'QTEXT' || t === 'TXTC') continue;
        return false;
      }
      return false;
    };
    const isBg = u => u && (u.tag === 'BGW' || u.tag.startsWith('BG_'));

    const objects = [], unknown = [];
    let cur = null, bg = null, bgColor = null, pend = {}, pendMotions = [], pendMods = {}, lastMotion = null, quoteIdx = 0;
    const apply = (m, mods) => { for (const k in mods) if (m[k] === undefined) m[k] = mods[k]; };
    const modify = (key, val) => {
      if (lastMotion && lastMotion[key] === undefined) lastMotion[key] = val;
      else pendMods[key] = val;
    };
    const newObj = kind => {
      const o = { kind, motions: [] };
      if (pend.color) o.color = pend.color;
      if (pend.size) o.size = pend.size;
      if (pend.count > 1) o.count = pend.count;
      pend = {};
      objects.push(o); cur = o; lastMotion = null;
      if (pendMotions.length) { o.motions.push(...pendMotions); lastMotion = pendMotions[pendMotions.length - 1]; pendMotions = []; }
      return o;
    };
    for (const i of sig) {
      const u = U[i], t = u.tag, val = t.slice(t.indexOf('_') + 1);
      if (t === 'UNK') {
        // a word the network did not place, but which is a known thing name, becomes that thing
        const w = normalize(u.words.join('')).replace(/[^a-z0-9]/g, ''), p = prevSig(i);
        const e = w.length >= 3 && !(p && p.tag.startsWith('OBJ_')) ? findEmoji(w, true) : null;
        if (e) { u.thing = true; const o = newObj('thing'); o.name = u.words.join(' '); o.emoji = e; continue; }
        unknown.push(...u.words.filter(Boolean)); continue;
      }
      if (t.startsWith('COL_')) {
        const hex = COLORS[val], p = prevSig(i), n = nextSig(i);
        if (isBg(n) || (p && p.tag === 'BGW')) bgColor = hex;
        else if (p && p.tag.startsWith('OBJ_') && cur && !cur.color) cur.color = hex;
        else pend.color = hex;
      } else if (t.startsWith('SIZE_')) {
        const p = prevSig(i);
        if (p && p.tag.startsWith('OBJ_') && cur && !cur.size) cur.size = val; else pend.size = val;
      } else if (t.startsWith('NUM_')) {
        const n = nextSig(i), v = +val;
        if (n && n.tag === 'TIMESW') modify('times', v); else pend.count = v;
      } else if (t === 'X2' || t === 'X3') modify('times', t === 'X2' ? 2 : 3);
      else if (t === 'OBJ_ANY') {
        const name = u.words.join(' '), o = newObj('thing');
        const ws = name.split(' ').map(x => normalize(x).replace(/[^a-z0-9]/g, '')).filter(Boolean);
        o.name = name; o.emoji = findEmoji(ws.join('')) || ws.slice().reverse().map(findEmoji).find(Boolean) || null;
      } else if (t.startsWith('OBJ_')) {
        const o = newObj(val);
        if (val === 'text') { const n = U[i + 1]; if (n && n.tag === 'QTEXT') { o.text = quoted[quoteIdx++]; n.used = true; } }
      } else if (t === 'QTEXT') {
        if (u.used) continue;
        const q = quoted[quoteIdx++];
        if (cur && cur.kind === 'text' && !cur.text) cur.text = q; else newObj('text').text = q;
      } else if (t === 'TXTC') {
        const txt = u.words.join(' ');
        if (cur && cur.kind === 'text') cur.text = cur.text ? cur.text + ' ' + txt : txt; else newObj('text').text = txt;
      } else if (t.startsWith('MOT_')) {
        const m = { type: val }; apply(m, pendMods); pendMods = {};
        if (!cur || (!followsObject(i) && leadsIntoObject(i))) pendMotions.push(m);
        else cur.motions.push(m);
        lastMotion = m;
      } else if (t.startsWith('DIR_')) modify('dir', val);
      else if (t.startsWith('SPD_')) modify('speed', val);
      else if (t.startsWith('HGT_')) modify('height', val);
      else if (t === 'THEN') lastMotion = null;
      else if (t.startsWith('BG_')) bg = { kind: val };
      else if (t === 'BGW') bg = bg || { kind: null };
    }
    if (pendMotions.length) {
      if (cur) cur.motions.push(...pendMotions);
      // an unknown thing ("a dragon flies") is reported, not swapped for a ball
      else if (!unknown.length) newObj(pendMotions.some(m => HUMAN.has(m.type)) ? 'character' : 'ball');
    }
    if (bg || bgColor) {
      bg = bg || { kind: null };
      if (bgColor) bg.color = bgColor;
      if (!bg.kind) bg.kind = bgColor ? 'color' : 'sky';
    }
    return { background: bg, objects, unknown };
  }

  function parse(text) {
    const { list, quoted } = words(text);
    if (!list.length) return { background: null, objects: [], unknown: [] };
    return assemble(list, tagWords(list), quoted);
  }
  function tag(text) { const { list } = words(text); const t = tagWords(list); return list.map((w, i) => ({ word: w.word, tag: t[i] })); }

  root.AnimatorSceneAI = { parse, tag, findEmoji, version: W.version };
})();
