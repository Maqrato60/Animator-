// Scene objects for Animator: shapes, text, pictures and simple drawings that sit around the
// character. Every property (x, y, rotation, scale, opacity) can be keyframed on its own track.
// Also: painted backgrounds, ready-made motions (bounce, fall, spin...) and a word-based
// sentence reader that is used until the self-trained text model (web/scene-ai.js) is present.
(function () {
  'use strict';
  const TAU = Math.PI * 2;
  const FLOOR = 376;                                   // the ground line the character stands on
  const PROPS = ['x', 'y', 'rot', 'sx', 'sy', 'op'], PROPS3 = ['x', 'y', 'z', 'rx', 'ry', 'rz', 'sx', 'sy', 'sz', 'op'];
  const propsOf = o => o.d3 ? PROPS3 : PROPS;
  const KINDS = ['ball', 'box', 'star', 'triangle', 'heart', 'text', 'image', 'sun', 'cloud', 'tree', 'car', 'bird', 'fish'];
  const BGS = ['plain', 'sky', 'grass', 'sunset', 'night', 'sea', 'space', 'city', 'room'];
  const COLORS = { ball: '#ff4f2e', box: '#1f7a8c', star: '#ffc23d', triangle: '#7b5cff', heart: '#e8345a', text: '#17171c', sun: '#ffc23d', cloud: '#ffffff', tree: '#2f9e44', car: '#e03131', bird: '#364fc7', fish: '#ff922b', image: '#ffffff' };
  const SIZES = { bubble: 26, thing: 110, ball: 70, box: 80, star: 90, triangle: 90, heart: 80, text: 64, image: 200, sun: 110, cloud: 150, tree: 170, car: 160, bird: 70, fish: 90 };

  const EASE = {
    linear: t => t, smooth: t => t * t * (3 - 2 * t), in: t => t * t, out: t => 1 - (1 - t) * (1 - t), step: () => 0
  };

  let nextId = 1;
  function make(kind, opts = {}) {
    const s = opts.size || SIZES[kind] || 80;
    const o = {
      id: 'o' + Date.now().toString(36) + (nextId++), kind, name: opts.name || kind, color: opts.color || COLORS[kind] || '#ff4f2e',
      w: s, z: opts.z ?? 1, hidden: false, text: opts.text ?? (kind === 'text' ? 'Hello' : undefined), src: opts.src,
      base: { x: opts.x ?? 320, y: opts.y ?? 200, rot: 0, sx: 1, sy: 1, op: 1 }, tracks: {}
    };
    return o;
  }

  // ---- keyframes ----
  const track = (o, p) => o.tracks[p] || [];
  function valueAt(o, p, f) {
    const ks = track(o, p);
    if (!ks.length) return o.base[p];
    let a = null, b = null;
    for (const k of ks) { if (k.f <= f) a = k; else { b = k; break; } }
    if (!a) return b.v; if (!b) return a.v;
    const t = (f - a.f) / (b.f - a.f);
    return a.v + (b.v - a.v) * (EASE[a.e] || EASE.smooth)(t);
  }
  function stateAt(o, f) { const s = {}; for (const p of propsOf(o)) s[p] = valueAt(o, p, f); Object.defineProperty(s, 'f', { value: f }); return s; }
  // Parenting: an object can ride on another object or on a bone of the character.
  // The app sets the resolver that knows the character's bones (bone:<id>).
  let boneResolver = () => null, allObjects = () => [];
  function setResolvers(bones, objs) { boneResolver = bones; allObjects = objs; }
  const I = () => new DOMMatrix();
  function localMatrix(o, st) { return new DOMMatrix().translate(st.x, st.y).rotate(st.rot).scale(st.sx, st.sy); }
  function parentMatrix(o, f, depth = 0) {
    if (!o.parent || depth > 20) return I();
    if (o.parent.startsWith('bone:')) return boneResolver(o.parent.slice(5), f) || I();
    const p = allObjects().find(x => x.id === o.parent); if (!p) return I();
    return parentMatrix(p, f, depth + 1).multiply(localMatrix(p, stateAt(p, f)));
  }
  const pmOf = (o, st) => o.parent ? parentMatrix(o, st.f ?? 0) : null;
  function worldPoint(o, f, lx = 0, ly = 0) { const st = stateAt(o, f), m = parentMatrix(o, f).multiply(localMatrix(o, st)); const q = m.transformPoint({ x: lx, y: ly }); return { x: q.x, y: q.y }; }
  function toLocalDelta(o, f, dx, dy) { if (!o.parent) return { x: dx, y: dy }; const m = parentMatrix(o, f); const inv = new DOMMatrix([m.a, m.b, m.c, m.d, 0, 0]).inverse(); const q = inv.transformPoint({ x: dx, y: dy }); return { x: q.x, y: q.y }; }
  const mRot = m => Math.atan2(m.b, m.a) * 180 / Math.PI, mScale = m => Math.hypot(m.a, m.b) || 1;
  // re-parent without the object jumping on screen (at this frame)
  function setParent(o, parent, f) {
    const st = stateAt(o, f), oldM = parentMatrix(o, f), world = oldM.transformPoint({ x: st.x, y: st.y });
    o.parent = parent || null; if (!o.parent) delete o.parent;
    const newM = parentMatrix(o, f), loc = newM.inverse().transformPoint(world);
    const dx = loc.x - st.x, dy = loc.y - st.y, dr = mRot(oldM) - mRot(newM), ks = mScale(oldM) / mScale(newM);
    const adj = { x: v => v + dx, y: v => v + dy, rot: v => v + dr, sx: v => v * ks, sy: v => v * ks };
    for (const p in adj) { o.base[p] = adj[p](o.base[p]); for (const k of o.tracks[p] || []) k.v = +adj[p](k.v).toFixed(3); }
  }
  // object ids that may not become the parent (itself and everything riding on it)
  function descendants(o) { const out = new Set([o.id]); let grew = true; while (grew) { grew = false; for (const x of allObjects()) if (x.parent && out.has(x.parent) && !out.has(x.id)) { out.add(x.id); grew = true; } } return out; }
  function setKey(o, p, f, v, e) {
    const ks = o.tracks[p] || (o.tracks[p] = []);
    const k = ks.find(k => k.f === f);
    if (k) { k.v = v; if (e) k.e = e; }
    else { let pe = 'smooth'; for (const x of ks) if (x.f < f) pe = x.e; ks.push({ f, v, e: e || pe }); ks.sort((a, b) => a.f - b.f); }
  }
  // Editing a property: keyed tracks get a key at this frame, others change the resting value.
  function setProp(o, p, f, v, forceKey) {
    if (forceKey || track(o, p).length) setKey(o, p, f, v); else o.base[p] = v;
  }
  function keyFrames(o) { const s = new Set(); for (const p of propsOf(o)) for (const k of track(o, p)) s.add(k.f); return [...s].sort((a, b) => a - b); }
  function keyAll(o, f) { const s = stateAt(o, f); for (const p of propsOf(o)) setKey(o, p, f, s[p]); }
  function delKeys(o, f) { for (const p of propsOf(o)) if (o.tracks[p]) { o.tracks[p] = o.tracks[p].filter(k => k.f !== f); if (!o.tracks[p].length) { o.base[p] = valueAt(o, p, f); delete o.tracks[p]; } } }
  function moveKeys(o, f, d) { for (const p of propsOf(o)) for (const k of track(o, p)) if (k.f === f) k.f += d; for (const p of propsOf(o)) track(o, p).sort((a, b) => a.f - b.f); }
  function easeAt(o, f) { let e = null; for (const p of propsOf(o)) for (const k of track(o, p)) if (k.f <= f && (!e || k.f >= e.f)) e = k; return e; }
  function setEase(o, f, ease) { const at = easeAt(o, f); if (!at) return; for (const p of propsOf(o)) for (const k of track(o, p)) if (k.f === at.f) k.e = ease; }
  function clearKeys(o) { o.tracks = {}; }

  // ---- drawing ----
  const imgs = {};
  function img(o) {
    if (!o.src) return null;
    let im = imgs[o.id];
    if (!im || im._src !== o.src) { im = new Image(); im._src = o.src; im.src = o.src; im.onload = () => window.Animator?.redraw?.(); imgs[o.id] = im; }
    return im.complete && im.naturalWidth ? im : null;
  }
  function half(o, ctx) {             // half width and height in the object's own space
    const s = o.w;
    if (o.kind === 'text') { ctx.save(); ctx.font = `800 ${s}px Manrope, sans-serif`; const w = ctx.measureText(o.text || '').width; ctx.restore(); return [Math.max(10, w / 2), s * 0.6]; }
    if (o.kind === 'image') { const im = img(o); const r = im ? im.naturalHeight / im.naturalWidth : 0.75; return [s / 2, s * r / 2]; }
    if (o.kind === 'cloud' || o.kind === 'car') return [s / 2, s * 0.32];
    if (o.kind === 'tree') return [s * 0.32, s / 2];
    if (o.kind === 'fish' || o.kind === 'bird') return [s / 2, s * 0.32];
    if (o.kind === 'sketch') { let m = [10, 10]; for (const st of o.strokes || []) for (const [x, y] of st.pts) { m[0] = Math.max(m[0], Math.abs(x) + st.w / 2); m[1] = Math.max(m[1], Math.abs(y) + st.w / 2); } return m; }
    if (o.kind === 'path') { let m = [4, 4]; for (const [x, y] of o.pts || []) { m[0] = Math.max(m[0], Math.abs(x)); m[1] = Math.max(m[1], Math.abs(y)); } return [m[0] + (o.lw || 6) / 2, m[1] + (o.lw || 6) / 2]; }
    if (o.kind === 'bubble') { ctx.save(); ctx.font = `700 ${s}px Manrope, sans-serif`; const w = ctx.measureText(o.text || '').width; ctx.restore(); return [w / 2 + s * 0.6, s * 0.95]; }
    if (o.kind === 'thing' && !o.emoji) { ctx.save(); ctx.font = `800 ${s * 0.22}px Manrope, sans-serif`; const w = ctx.measureText(o.text || '?').width; ctx.restore(); return [Math.max(s * 0.45, w / 2 + s * 0.12), s * 0.32]; }
    return [s / 2, s / 2];
  }
  const LINE = '#15151a';
  function shade(hex, k) {           // k<0 darker, k>0 lighter
    const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = n >> 8 & 255, b = n & 255;
    const f = v => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k);
    return '#' + ((1 << 24) | (f(r) << 16) | (f(g) << 8) | f(b)).toString(16).slice(1);
  }
  function path(ctx, kind, s) {
    const r = s / 2; ctx.beginPath();
    if (kind === 'ball' || kind === 'sun') ctx.arc(0, 0, r, 0, TAU);
    else if (kind === 'box') ctx.roundRect(-r, -r, s, s, s * 0.12);
    else if (kind === 'triangle') { ctx.moveTo(0, -r); ctx.lineTo(r, r * 0.8); ctx.lineTo(-r, r * 0.8); ctx.closePath(); }
    else if (kind === 'star') { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); } ctx.closePath(); }
    else if (kind === 'heart') { ctx.moveTo(0, r * 0.85); ctx.bezierCurveTo(-r * 1.3, -r * 0.1, -r * 0.55, -r * 1.05, 0, -r * 0.4); ctx.bezierCurveTo(r * 0.55, -r * 1.05, r * 1.3, -r * 0.1, 0, r * 0.85); }
  }
  function strokePath(ctx, p, smooth, closed) {
    ctx.moveTo(p[0][0], p[0][1]);
    if (smooth && p.length > 2) { for (let i = 1; i < p.length - 1; i++) ctx.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2); ctx.lineTo(p.at(-1)[0], p.at(-1)[1]); }
    else for (let i = 1; i < p.length; i++) ctx.lineTo(p[i][0], p[i][1]);
    if (closed) ctx.closePath();
  }
  function drawObj(ctx, o, st) {
    if (o.hidden || st.op <= 0) return;
    ctx.save();
    const pm = pmOf(o, st); if (pm) ctx.transform(pm.a, pm.b, pm.c, pm.d, pm.e, pm.f);
    ctx.globalAlpha *= Math.max(0, Math.min(1, st.op));
    ctx.translate(st.x, st.y); ctx.rotate(st.rot * Math.PI / 180); ctx.scale(st.sx, st.sy);
    const st0op = ctx.globalAlpha, s = o.w, c = o.color; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = LINE;
    switch (o.kind) {
      case 'ball': {
        path(ctx, 'ball', s); const g = ctx.createRadialGradient(-s * 0.18, -s * 0.2, s * 0.05, 0, 0, s / 2);
        g.addColorStop(0, shade(c, 0.45)); g.addColorStop(1, c); ctx.fillStyle = g; ctx.fill(); ctx.stroke(); break;
      }
      case 'sun': {
        ctx.save(); ctx.strokeStyle = c; ctx.lineWidth = s * 0.07;
        for (let i = 0; i < 12; i++) { const a = i * TAU / 12; ctx.beginPath(); ctx.moveTo(Math.cos(a) * s * 0.42, Math.sin(a) * s * 0.42); ctx.lineTo(Math.cos(a) * s * 0.62, Math.sin(a) * s * 0.62); ctx.stroke(); }
        ctx.restore(); path(ctx, 'ball', s * 0.7); ctx.fillStyle = c; ctx.fill(); break;
      }
      case 'box': case 'star': case 'triangle': case 'heart':
        path(ctx, o.kind, s); ctx.fillStyle = c; ctx.fill(); ctx.stroke(); break;
      case 'text':
        ctx.font = `800 ${s}px Manrope, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = Math.max(2, s / 10); ctx.strokeStyle = c === '#ffffff' ? LINE : 'rgba(255,255,255,.9)'; ctx.strokeText(o.text || '', 0, 0);
        ctx.fillStyle = c; ctx.fillText(o.text || '', 0, 0); break;
      case 'image': {
        const im = img(o), [hw, hh] = half(o, ctx);
        if (im) ctx.drawImage(im, -hw, -hh, hw * 2, hh * 2); else { ctx.fillStyle = '#ddd'; ctx.fillRect(-hw, -hh, hw * 2, hh * 2); }
        break;
      }
      case 'cloud': {
        ctx.fillStyle = c; ctx.beginPath();
        for (const [x, y, r] of [[-0.28, 0.06, 0.2], [-0.05, -0.08, 0.27], [0.24, 0.02, 0.22], [0.02, 0.12, 0.2]]) { ctx.moveTo(x * s + r * s, y * s); ctx.arc(x * s, y * s, r * s, 0, TAU); }
        ctx.fill(); ctx.globalAlpha *= 0.12; ctx.fillStyle = '#000'; ctx.fillRect(-s * 0.45, s * 0.18, s * 0.9, s * 0.08); break;
      }
      case 'tree': {
        ctx.fillStyle = '#8a5a35'; ctx.fillRect(-s * 0.06, s * 0.05, s * 0.12, s * 0.45); ctx.strokeRect(-s * 0.06, s * 0.05, s * 0.12, s * 0.45);
        ctx.fillStyle = c; ctx.beginPath();
        for (const [x, y, r] of [[0, -0.22, 0.24], [-0.16, -0.02, 0.19], [0.16, -0.02, 0.19]]) { ctx.moveTo(x * s + r * s, y * s); ctx.arc(x * s, y * s, r * s, 0, TAU); }
        ctx.fill(); ctx.stroke(); break;
      }
      case 'car': {
        ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(-s * 0.5, -s * 0.08, s, s * 0.26, s * 0.06); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-s * 0.28, -s * 0.08); ctx.lineTo(-s * 0.16, -s * 0.28); ctx.lineTo(s * 0.16, -s * 0.28); ctx.lineTo(s * 0.3, -s * 0.08); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#cfe8ff'; ctx.beginPath(); ctx.moveTo(-s * 0.2, -s * 0.1); ctx.lineTo(-s * 0.13, -s * 0.24); ctx.lineTo(s * 0.13, -s * 0.24); ctx.lineTo(s * 0.22, -s * 0.1); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#2b2d42'; for (const x of [-0.3, 0.3]) { ctx.beginPath(); ctx.arc(x * s, s * 0.2, s * 0.11, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#adb5bd'; ctx.beginPath(); ctx.arc(x * s, s * 0.2, s * 0.045, 0, TAU); ctx.fill(); ctx.fillStyle = '#2b2d42'; }
        break;
      }
      case 'bird': {
        ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(0, 0, s * 0.3, s * 0.2, 0, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-s * 0.05, -s * 0.05); ctx.quadraticCurveTo(-s * 0.2, -s * 0.45, s * 0.12, -s * 0.12); ctx.fillStyle = shade(c, 0.3); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ffa94d'; ctx.beginPath(); ctx.moveTo(s * 0.28, -s * 0.04); ctx.lineTo(s * 0.46, s * 0.02); ctx.lineTo(s * 0.28, s * 0.07); ctx.closePath(); ctx.fill();
        ctx.fillStyle = LINE; ctx.beginPath(); ctx.arc(s * 0.17, -s * 0.06, s * 0.035, 0, TAU); ctx.fill(); break;
      }
      case 'thing': {          // anything the AI knows by name: its emoji, or a labelled blob
        if (o.emoji) {
          ctx.font = `${s}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(o.emoji, 0, s * 0.06);
        } else {
          const [hw, hh] = half(o, ctx);
          ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(-hw, -hh, hw * 2, hh * 2, hh); ctx.fill(); ctx.stroke();
          ctx.font = `800 ${s * 0.22}px Manrope, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillStyle = shade(c, -0.6) === c ? '#fff' : (parseInt(c.slice(1), 16) > 0x999999 ? LINE : '#fff'); ctx.fillText(o.text || '?', 0, 1);
        }
        break;
      }
      case 'sketch': {         // Draw Mode: many strokes in one drawing
        for (const st of o.strokes || []) {
          const p = st.pts; if (!p.length) continue;
          ctx.beginPath(); strokePath(ctx, p, st.smooth, st.closed);
          ctx.globalAlpha = Math.max(0, Math.min(1, st.a ?? 1)) * Math.max(0, Math.min(1, ctx.globalAlpha));
          if (st.fill) { ctx.fillStyle = st.fill; ctx.fill(); }
          if (st.w > 0) {
            if (p.length === 1) { ctx.fillStyle = st.color; ctx.beginPath(); ctx.arc(p[0][0], p[0][1], st.w / 2, 0, TAU); ctx.fill(); }
            else { ctx.strokeStyle = st.color; ctx.lineWidth = st.w; ctx.stroke(); }
          }
          ctx.globalAlpha = Math.max(0, Math.min(1, st0op));
        }
        break;
      }
      case 'path': {           // drawn by hand (pencil) or with the pen tool
        const p = o.pts || []; if (p.length < 2) break;
        ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]);
        if (o.smooth && p.length > 2) { for (let i = 1; i < p.length - 1; i++) ctx.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2); ctx.lineTo(p.at(-1)[0], p.at(-1)[1]); }
        else for (let i = 1; i < p.length; i++) ctx.lineTo(p[i][0], p[i][1]);
        if (o.closed) { ctx.closePath(); if (o.fill !== false) { ctx.fillStyle = c; ctx.fill(); } ctx.strokeStyle = o.fill !== false ? (o.line || LINE) : c; ctx.lineWidth = o.lw || 4; ctx.stroke(); }
        else { ctx.strokeStyle = c; ctx.lineWidth = o.lw || 6; ctx.stroke(); }
        break;
      }
      case 'bubble': {         // speech bubble; its tail points down-left to whoever speaks
        const [hw, hh] = half(o, ctx);
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(-hw, -hh, hw * 2, hh * 2, hh * 0.8);
        ctx.moveTo(-hw * 0.4, hh - 1); ctx.lineTo(-hw * 0.6, hh + s * 0.8); ctx.lineTo(-hw * 0.1, hh - 1); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.fillRect(-hw * 0.4 + 2, hh - 3, hw * 0.3 - 4, 5);
        ctx.font = `700 ${s}px Manrope, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = LINE; ctx.fillText(o.text || '', 0, 1);
        break;
      }
      case 'fish': {
        ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(s * 0.05, 0, s * 0.32, s * 0.2, 0, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-s * 0.25, 0); ctx.lineTo(-s * 0.5, -s * 0.2); ctx.lineTo(-s * 0.5, s * 0.2); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = LINE; ctx.beginPath(); ctx.arc(s * 0.22, -s * 0.05, s * 0.035, 0, TAU); ctx.fill(); break;
      }
    }
    ctx.restore();
  }
  function hitObj(ctx, o, st, x, y, pad = 0) {
    if (o.hidden) return false;
    const pm = pmOf(o, st); if (pm) { const q = pm.inverse().transformPoint({ x, y }); x = q.x; y = q.y; }
    const a = -st.rot * Math.PI / 180, dx = x - st.x, dy = y - st.y;
    const lx = (dx * Math.cos(a) - dy * Math.sin(a)) / (st.sx || 1e-3), ly = (dx * Math.sin(a) + dy * Math.cos(a)) / (st.sy || 1e-3);
    const [hw, hh] = half(o, ctx);
    return Math.abs(lx) <= hw + pad && Math.abs(ly) <= hh + pad;
  }
  // corners of the object's box in scene space (for the selection frame and handles)
  function frameOf(ctx, o, st) {
    const [hw, hh] = half(o, ctx), a = st.rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    const pm = pmOf(o, st);
    const pt = (x, y) => { let X = st.x + (x * st.sx) * c - (y * st.sy) * s, Y = st.y + (x * st.sx) * s + (y * st.sy) * c; if (pm) { const q = pm.transformPoint({ x: X, y: Y }); X = q.x; Y = q.y; } return [X, Y]; };
    return { corners: [pt(-hw, -hh), pt(hw, -hh), pt(hw, hh), pt(-hw, hh)], rot: pt(0, -hh - 28 / Math.max(0.2, Math.abs(st.sy))), scale: pt(hw, hh) };
  }

  // ---- backgrounds ----
  function grad(ctx, h, stops) { const g = ctx.createLinearGradient(0, 0, 0, h); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g; }
  function hills(ctx, w, col, y0, amp, ph) {
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, FLOOR + 200);
    for (let x = 0; x <= w; x += 16) ctx.lineTo(x, y0 - Math.sin(x / w * 5 + ph) * amp - Math.sin(x / w * 11 + ph * 2) * amp * 0.3);
    ctx.lineTo(w, FLOOR + 200); ctx.fill();
  }
  function rnd(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
  function drawBackground(ctx, p) {
    const w = p.width, h = p.height, kind = p.bgKind || 'plain';
    if (kind === 'plain') {
      ctx.fillStyle = p.background; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(0,0,0,.14)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, FLOOR); ctx.lineTo(w, FLOOR); ctx.stroke();
      return;
    }
    const R = rnd(7);
    if (kind === 'sky' || kind === 'grass') {
      ctx.fillStyle = grad(ctx, FLOOR, [[0, '#6cc3ff'], [1, '#d7f0ff']]); ctx.fillRect(0, 0, w, h);
      if (kind === 'grass') { hills(ctx, w, '#8fd17d', FLOOR - 60, 24, 1); }
      ctx.fillStyle = kind === 'grass' ? '#5cb85c' : '#9ad48a'; ctx.fillRect(0, FLOOR, w, h - FLOOR);
      ctx.fillStyle = 'rgba(255,255,255,.9)';
      for (const [x, y, s] of [[0.18, 70, 1], [0.62, 45, 0.8], [0.86, 110, 0.6]]) { ctx.beginPath(); for (const [dx, dy, r] of [[-30, 6, 22], [0, -6, 30], [30, 4, 22]]) { ctx.moveTo(x * w + dx * s + r * s, y + dy * s); ctx.arc(x * w + dx * s, y + dy * s, r * s, 0, TAU); } ctx.fill(); }
    } else if (kind === 'sunset') {
      ctx.fillStyle = grad(ctx, FLOOR, [[0, '#3b2a6b'], [0.5, '#e8597a'], [1, '#ffb35c']]); ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ffd36e'; ctx.beginPath(); ctx.arc(w * 0.7, FLOOR - 20, 60, 0, TAU); ctx.fill();
      hills(ctx, w, '#6b3d5e', FLOOR - 30, 18, 2); ctx.fillStyle = '#4a2a45'; ctx.fillRect(0, FLOOR, w, h - FLOOR);
    } else if (kind === 'night' || kind === 'space') {
      ctx.fillStyle = grad(ctx, h, kind === 'night' ? [[0, '#0b1030'], [1, '#2a3570']] : [[0, '#05040f'], [1, '#1a0f3a']]); ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) { ctx.fillStyle = `rgba(255,255,255,${0.3 + R() * 0.7})`; ctx.fillRect(R() * w, R() * (kind === 'night' ? FLOOR - 40 : h), R() < 0.15 ? 3 : 2, R() < 0.15 ? 3 : 2); }
      if (kind === 'night') {
        ctx.fillStyle = '#f5f3ce'; ctx.beginPath(); ctx.arc(w * 0.82, 70, 32, 0, TAU); ctx.fill(); ctx.fillStyle = '#0f1538'; ctx.beginPath(); ctx.arc(w * 0.82 + 13, 62, 28, 0, TAU); ctx.fill();
        hills(ctx, w, '#1b2350', FLOOR - 40, 22, 3); ctx.fillStyle = '#141a3d'; ctx.fillRect(0, FLOOR, w, h - FLOOR);
      } else {
        ctx.fillStyle = '#c56b3c'; ctx.beginPath(); ctx.arc(w * 0.15, 90, 46, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(255,220,180,.6)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(w * 0.15, 90, 75, 16, -0.3, 0, TAU); ctx.stroke();
      }
    } else if (kind === 'sea') {
      ctx.fillStyle = grad(ctx, h, [[0, '#7fd3ff'], [0.45, '#bfeaff'], [0.46, '#1c7ed6'], [1, '#0b3d75']]); ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2;
      for (let y = h * 0.52; y < h; y += 34) { ctx.beginPath(); for (let x = 0; x <= w; x += 10) ctx.lineTo(x, y + Math.sin(x / 30 + y) * 4); ctx.stroke(); }
      ctx.fillStyle = '#f2d49b'; ctx.fillRect(0, FLOOR + 30, w, h - FLOOR - 30);
    } else if (kind === 'city') {
      ctx.fillStyle = grad(ctx, FLOOR, [[0, '#8ec5ff'], [1, '#e6f2ff']]); ctx.fillRect(0, 0, w, h);
      let x = 0; while (x < w) { const bw = 50 + R() * 60, bh = 90 + R() * 170; ctx.fillStyle = ['#495057', '#5c677d', '#6c757d', '#3d4a5c'][Math.floor(R() * 4)]; ctx.fillRect(x, FLOOR - bh, bw - 6, bh);
        ctx.fillStyle = 'rgba(255,230,150,.75)'; for (let wy = FLOOR - bh + 12; wy < FLOOR - 16; wy += 22) for (let wx = x + 8; wx < x + bw - 18; wx += 16) if (R() > 0.35) ctx.fillRect(wx, wy, 8, 11); x += bw; }
      ctx.fillStyle = '#343a40'; ctx.fillRect(0, FLOOR, w, h - FLOOR); ctx.fillStyle = '#f8f9fa'; for (let dx = 10; dx < w; dx += 60) ctx.fillRect(dx, FLOOR + 40, 30, 5);
    } else if (kind === 'room') {
      ctx.fillStyle = '#f3e6d3'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#e9d6bb'; for (let x = 0; x < w; x += 40) ctx.fillRect(x, 0, 18, FLOOR);
      ctx.fillStyle = '#a0704a'; ctx.fillRect(0, FLOOR, w, h - FLOOR); ctx.fillStyle = 'rgba(0,0,0,.1)'; for (let x = 0; x < w; x += 70) ctx.fillRect(x, FLOOR, 3, h - FLOOR);
      ctx.fillStyle = '#9fd3ff'; ctx.fillRect(w * 0.62, 60, 150, 120); ctx.strokeStyle = '#fff'; ctx.lineWidth = 8; ctx.strokeRect(w * 0.62, 60, 150, 120); ctx.beginPath(); ctx.moveTo(w * 0.62 + 75, 60); ctx.lineTo(w * 0.62 + 75, 180); ctx.stroke();
    }
  }

  // ---- ready-made motions: each adds keys from frame `start` and returns the frame it ends on ----
  const MOTIONS = ['bounce', 'fall', 'jump', 'move', 'roll', 'fly', 'spin', 'swing', 'shake', 'float', 'pulse', 'grow', 'shrink', 'fade_in', 'fade_out', 'orbit'];
  const SPEED = { slow: 0.65, normal: 1, fast: 1.5 };
  const ACTS = ['walk', 'run', 'dance', 'wave', 'cheer', 'kick', 'punch', 'squat', 'bow', 'idle'];   // human moves, done by any object
  function bottomOf(o, ctx) { return half(o, ctx)[1]; }
  function applyMotion(o, type, opts = {}) {
    const fps = opts.fps || 12, W = opts.width || 640, sp = SPEED[opts.speed] || 1, ctx = opts.ctx;
    let f = Math.round(opts.start || 0);
    const st = stateAt(o, f), sec = s => Math.max(1, Math.round(s * fps / sp));
    const k = (p, fr, v, e) => setKey(o, p, Math.round(fr), v, e);
    const floorY = FLOOR - bottomOf(o, ctx) * st.sy;
    const dirX = opts.dir === 'left' ? -1 : opts.dir === 'right' ? 1 : 0;
    const times = Math.max(1, Math.min(20, opts.times || 0));
    switch (type) {
      case 'bounce': case 'fall': {
        // real falling: speed grows going down (ease in), slows going up (ease out); a squash on each landing
        const n = type === 'fall' ? 2 : (opts.times || 4);
        let top = Math.min(st.y, floorY - 40), h = floorY - top, x = st.x;
        const g = 1400 * sp * sp, travel = dirX * (opts.dist || W * 0.55);
        const legs = []; let tt = 0;
        legs.push(Math.sqrt(2 * h / g)); for (let i = 1; i <= n; i++) { h *= 0.55; legs.push(2 * Math.sqrt(2 * h / g)); }
        const total = legs.reduce((a, b) => a + b, 0);
        k('y', f, top, 'in'); k('sx', f, 1, 'smooth'); k('sy', f, 1, 'smooth'); if (dirX) k('x', f, x, 'linear');
        h = floorY - top;
        for (let i = 0; i < legs.length; i++) {
          tt += i === 0 ? legs[0] : legs[i];
          const land = f + tt * fps, squash = Math.max(0.12, 0.3 * Math.pow(0.6, i));
          if (i > 0) { const apex = land - legs[i] * fps / 2; k('y', apex, floorY - h, 'in'); }
          k('y', land, floorY, 'out');
          k('sx', land - 1, 1, 'linear'); k('sy', land - 1, 1, 'linear');
          k('sx', land, 1 + squash, 'smooth'); k('sy', land, 1 - squash, 'smooth');
          k('sx', land + 1.5, 1, 'smooth'); k('sy', land + 1.5, 1, 'smooth');
          h *= 0.55;
        }
        const end = f + Math.ceil(total * fps) + 2;
        if (dirX) k('x', end, x + travel * Math.min(1, total / 2.5), 'linear');
        // keep the squash keys from lifting the ball: y is the centre, the bottom stays on the floor
        return end;
      }
      case 'jump': {
        const n = times, h = opts.height || 140, air = Math.sqrt(2 * h / 1400) * 2;
        for (let i = 0; i < n; i++) {
          const s0 = f;
          k('sy', s0, 1, 'smooth'); k('sx', s0, 1, 'smooth'); k('y', s0, st.y, 'smooth');
          k('sy', s0 + sec(0.15), 0.75, 'linear'); k('sx', s0 + sec(0.15), 1.2, 'linear'); k('y', s0 + sec(0.15), st.y, 'out');
          const up = s0 + sec(0.15) + air * fps / 2 / sp;
          k('sy', s0 + sec(0.25), 1.15, 'smooth'); k('sx', s0 + sec(0.25), 0.9, 'smooth');
          k('y', up, st.y - h, 'in'); k('sy', up, 1, 'smooth'); k('sx', up, 1, 'smooth');
          const land = up + air * fps / 2 / sp;
          k('y', land, st.y, 'smooth'); k('sy', land, 0.8, 'smooth'); k('sx', land, 1.15, 'smooth');
          f = Math.round(land + sec(0.2)); k('sy', f, 1, 'smooth'); k('sx', f, 1, 'smooth'); k('y', f, st.y, 'smooth');
        }
        return f;
      }
      case 'move': case 'roll': {
        const d = sec(2) * times / Math.max(1, times / 1.5);
        let dx = 0, dy = 0;
        if (opts.dir === 'up') dy = -Math.min(st.y - 40, 220); else if (opts.dir === 'down') dy = Math.min(floorY - st.y, 220);
        else dx = (dirX || (st.x < W / 2 ? 1 : -1)) * (opts.dist || W * 0.6);
        k('x', f, st.x, type === 'roll' ? 'linear' : 'smooth'); k('y', f, st.y, 'smooth'); k('x', f + d, st.x + dx, 'smooth'); k('y', f + d, st.y + dy, 'smooth');
        if (type === 'roll') { const r = half(o, ctx)[0] * st.sx; k('rot', f, st.rot, 'linear'); k('rot', f + d, st.rot + dx / r * 180 / Math.PI, 'smooth'); }
        return f + d;
      }
      case 'fly': {
        const d = sec(3), dx = (dirX || (st.x < W / 2 ? 1 : -1)) * (opts.dist || W * 0.7), step = Math.max(1, Math.round(fps / 6));
        for (let i = 0; i <= d; i += step) { const t = i / d; k('x', f + i, st.x + dx * t, 'linear'); k('y', f + i, st.y - Math.sin(t * TAU * 2) * 28, 'linear'); k('rot', f + i, -Math.cos(t * TAU * 2) * 10, 'linear'); }
        return f + d;
      }
      case 'spin': { const n = opts.times || 2, d = sec(1.2) * n, dir = opts.dir === 'left' ? -1 : 1; k('rot', f, st.rot, 'linear'); k('rot', f + d, st.rot + 360 * n * dir, 'linear'); return f + d; }
      case 'swing': { const n = Math.max(2, times), d = sec(0.5); k('rot', f, st.rot, 'smooth'); for (let i = 1; i <= n; i++) k('rot', f + d * i, st.rot + (i % 2 ? 25 : -25) * Math.pow(0.85, i - 1), 'smooth'); k('rot', f + d * (n + 1), st.rot, 'smooth'); return f + d * (n + 1); }
      case 'shake': { const n = Math.max(6, times * 6), d = Math.max(1, Math.round(sec(0.05))); k('x', f, st.x, 'linear'); for (let i = 1; i <= n; i++) k('x', f + d * i, st.x + (i % 2 ? 9 : -9) * (1 - i / (n + 1)), 'linear'); k('x', f + d * (n + 1), st.x, 'smooth'); return f + d * (n + 1); }
      case 'float': { const n = Math.max(2, times * 2), d = sec(0.9); k('y', f, st.y, 'smooth'); for (let i = 1; i <= n; i++) k('y', f + d * i, st.y + (i % 2 ? -18 : 0), 'smooth'); return f + d * n; }
      case 'pulse': { const n = Math.max(1, times), d = sec(0.35); for (let i = 0; i < n; i++) { k('sx', f, st.sx, 'smooth'); k('sy', f, st.sy, 'smooth'); k('sx', f + d, st.sx * 1.25, 'smooth'); k('sy', f + d, st.sy * 1.25, 'smooth'); f += 2 * d; k('sx', f, st.sx, 'smooth'); k('sy', f, st.sy, 'smooth'); } return f; }
      case 'grow': case 'shrink': {
        const d = sec(1), a = type === 'grow' ? 0.2 : st.sx, b = type === 'grow' ? st.sx : 0.2;
        k('sx', f, a, 'out'); k('sy', f, type === 'grow' ? 0.2 : st.sy, 'out'); k('sx', f + d, b, 'smooth'); k('sy', f + d, type === 'grow' ? st.sy : 0.2, 'smooth'); return f + d;
      }
      case 'fade_in': case 'fade_out': { const d = sec(1); k('op', f, type === 'fade_in' ? 0 : 1, 'smooth'); k('op', f + d, type === 'fade_in' ? 1 : 0, 'smooth'); return f + d; }
      case 'walk': case 'run': {         // travel with a step bob and a little side-to-side wiggle
        const run = type === 'run', d = sec(run ? 1.8 : 3), step = Math.max(2, Math.round(sec(run ? 0.18 : 0.32)));
        const dx = (dirX || (st.x < W / 2 ? 1 : -1)) * (opts.dist || W * 0.6), bob = run ? 14 : 7, tilt = run ? 8 : 5;
        k('x', f, st.x, 'linear'); k('x', f + d, st.x + dx, 'linear');
        for (let i = 0, n = 0; i <= d; i += step, n++) { k('y', f + i, st.y - (n % 2 ? bob : 0), n % 2 ? 'in' : 'out'); k('rot', f + i, st.rot + (n % 2 ? 0 : (n % 4 ? tilt : -tilt)) * (run ? 1.2 : 1), 'smooth'); }
        k('y', f + d, st.y, 'smooth'); k('rot', f + d, st.rot, 'smooth');
        return f + d;
      }
      case 'dance': {
        const n = Math.max(4, times * 4), d = sec(0.3);
        for (let i = 0; i <= n; i++) { k('y', f + d * i, st.y - (i % 2 ? 16 : 0), i % 2 ? 'in' : 'out'); k('rot', f + d * i, st.rot + (i % 4 === 1 ? 12 : i % 4 === 3 ? -12 : 0), 'smooth'); }
        return f + d * n;
      }
      case 'wave': case 'cheer': {
        const n = Math.max(type === 'cheer' ? 3 : 2, times), d = sec(0.25);
        for (let i = 0; i < n; i++) { const a = f + d * 2 * i; k('y', a, st.y, 'out'); k('rot', a, st.rot, 'smooth'); k('y', a + d, st.y - (type === 'cheer' ? 40 : 14), 'in'); k('rot', a + d, st.rot + (i % 2 ? -14 : 14), 'smooth'); }
        f += d * 2 * n; k('y', f, st.y, 'smooth'); k('rot', f, st.rot, 'smooth'); return f;
      }
      case 'kick': case 'punch': {
        const dir = dirX || (st.sx < 0 ? 1 : -1), d = sec(0.12);
        k('x', f, st.x, 'smooth'); k('x', f + d * 2, st.x - dir * 10, 'in'); k('x', f + d * 3, st.x + dir * 40, 'out'); k('x', f + d * 7, st.x, 'smooth');
        k('rot', f, st.rot, 'smooth'); k('rot', f + d * 3, st.rot + dir * (type === 'kick' ? -12 : 8), 'smooth'); k('rot', f + d * 7, st.rot, 'smooth');
        return f + d * 7;
      }
      case 'squat': {
        const n = Math.max(1, times), d = sec(0.4), h = half(o, ctx)[1];
        for (let i = 0; i < n; i++) { k('sy', f, st.sy, 'smooth'); k('y', f, st.y, 'smooth'); k('sy', f + d, st.sy * 0.7, 'smooth'); k('y', f + d, st.y + h * 0.3 * st.sy, 'smooth'); f += 2 * d; k('sy', f, st.sy, 'smooth'); k('y', f, st.y, 'smooth'); }
        return f;
      }
      case 'bow': { const d = sec(0.5), dir = st.sx < 0 ? -1 : 1; k('rot', f, st.rot, 'smooth'); k('rot', f + d, st.rot - 30 * dir, 'smooth'); k('rot', f + d * 2, st.rot - 30 * dir, 'smooth'); k('rot', f + d * 3, st.rot, 'smooth'); return f + d * 3; }
      case 'idle': { const n = Math.max(2, times * 2), d = sec(0.8); for (let i = 0; i <= n; i++) { const b = i % 2 ? 1.04 : 1; k('sx', f + d * i, st.sx * b, 'smooth'); k('sy', f + d * i, st.sy * b, 'smooth'); } return f + d * n; }
      case 'orbit': {
        const d = sec(3) * times, r = 110, step = Math.max(1, Math.round(fps / 8)), cx = st.x, cy = st.y + r;
        for (let i = 0; i <= d; i += step) { const a = -Math.PI / 2 + i / d * TAU * times; k('x', f + i, cx + Math.cos(a) * r, 'linear'); k('y', f + i, cy + Math.sin(a) * r, 'linear'); }
        return f + d;
      }
    }
    return f;
  }

  // ---- motions that involve another object (plan v2): chase, follow, flee, go_to, hide, push, throw, meet... ----
  // pos(f) of the target comes from the app (objects, or the character's body).
  function retime(o, s, e, ne) {   // stretch the keys this motion made in [s, e] so it ends at ne
    if (e <= s || ne === e) return e;
    for (const p in o.tracks) for (const k of o.tracks[p]) if (k.f > s && k.f <= e + 2) k.f = Math.round(s + (k.f - s) * (ne - s) / (e - s));
    for (const p in o.tracks) { const seen = new Set(); o.tracks[p] = o.tracks[p].filter(k => !seen.has(k.f) && seen.add(k.f)).sort((a, b) => a.f - b.f); }
    return ne;
  }
  function relMotion(o, m, opts) {
    const fps = opts.fps || 12, sp = SPEED[m.speed] || 1, W = opts.width || 640, ctx = opts.ctx, f0 = Math.round(opts.start || 0);
    const sec = x => Math.max(1, Math.round(x * fps / sp)), st = stateAt(o, f0), k = (p, f, v, e) => setKey(o, p, Math.round(f), v, e);
    const tpos = opts.targetPos || (() => null), floorY = FLOOR - half(o, ctx)[1] * Math.abs(st.sy);
    const face = dx => { if (Math.abs(dx) < 2) return; const want = (dx > 0) === !!o.emoji ? -1 : 1; const cur = valueAt(o, 'sx', f0); if (Math.sign(cur) !== want) { k('sx', f0, cur, 'step'); k('sx', f0 + 1, Math.abs(cur) * want, 'step'); } };
    const travel = (tx, ty, d, bob) => {   // walk-like travel to a point, with a little bob
      face(tx - st.x); k('x', f0, st.x, 'linear'); k('y', f0, st.y, 'smooth'); const step = Math.max(2, Math.round(fps * 0.16));
      for (let i = step, n = 1; i < d; i += step, n++) k('y', f0 + i, st.y + (ty - st.y) * i / d - (bob && n % 2 ? bob : 0), 'smooth');
      k('x', f0 + d, tx, 'smooth'); k('y', f0 + d, ty, 'smooth'); return f0 + d;
    };
    const target = tpos(f0);
    switch (m.type) {
      case 'go_to': case 'hide': case 'meet': case 'hug': {
        let tx = st.x, ty = st.y;
        const to = m.to || (m.target ? { rel: m.type === 'hide' ? 'behind' : 'next_to', target: m.target } : null);
        if (to && to.place) ({ x: tx, y: ty } = placeXY(to.place, o, W, ctx, st));
        else if (target) {
          const gap = (target.hw || 40) + half(o, ctx)[0] * Math.abs(st.sx) + 4;
          tx = to && to.rel === 'behind' || to && to.rel === 'in' ? target.x : target.x + (st.x <= target.x ? -gap : gap) * (m.type === 'meet' || m.type === 'hug' ? 0.55 : 1);
          ty = to && to.rel === 'on' ? target.y - (target.hh || 40) - half(o, ctx)[1] : floorY;
          if (to && to.rel === 'behind') o.z = -1;
        }
        const d = sec(Math.min(3, Math.max(0.8, Math.abs(tx - st.x) / 160)));
        return travel(tx, ty, d, 6);
      }
      case 'chase': case 'follow': {          // keep heading for where the target is now
        const d = sec(3), step = Math.max(2, Math.round(fps * 0.2)), touch = (target?.hw || 30) + half(o, ctx)[0] * Math.abs(st.sx) * 0.7, lag = m.type === 'follow' ? touch + 60 : touch; let x = st.x, y = st.y;
        k('x', f0, x, 'linear'); k('y', f0, y, 'linear');
        for (let i = step; i <= d; i += step) { const tp = tpos(f0 + i) || target; if (!tp) break; const dx = tp.x - x, dist = Math.abs(dx), v = Math.min(dist - lag, (m.type === 'chase' ? 260 : 170) * sp * step / fps); if (v > 0) x += Math.sign(dx) * v; k('x', f0 + i, Math.round(x), 'linear'); k('y', f0 + i, floorY - ((i / step) % 2 ? 8 : 0), 'linear'); }
        if (target) face(target.x - st.x);
        return f0 + d;
      }
      case 'flee': {
        const away = target ? Math.sign(st.x - target.x) || 1 : 1, tx = away > 0 ? W + 120 : -120;
        return travel(tx, floorY, sec(Math.abs(tx - st.x) / 300), 10);
      }
      case 'look': case 'turn': {
        const cur = valueAt(o, 'sx', f0), want = m.type === 'turn' ? -cur : (target ? (((target.x > st.x) === !!o.emoji) ? -Math.abs(cur) : Math.abs(cur)) : cur);
        k('sx', f0, cur, 'smooth'); k('sx', f0 + sec(0.25), want, 'smooth'); return f0 + sec(0.4);
      }
      case 'eat': { const n = 6, d = sec(0.15); for (let i = 0; i <= n; i++) { k('rot', f0 + d * i, st.rot + (i % 2 ? 7 : -3), 'smooth'); k('sy', f0 + d * i, st.sy * (i % 2 ? 0.94 : 1), 'smooth'); } k('rot', f0 + d * (n + 1), st.rot, 'smooth'); return f0 + d * (n + 1); }
      case 'sleep': {
        const d = sec(0.6); k('rot', f0, st.rot, 'smooth'); k('rot', f0 + d, st.rot + (st.sx < 0 ? -80 : 80), 'smooth'); k('y', f0, st.y, 'smooth'); k('y', f0 + d, FLOOR - half(o, ctx)[0] * Math.abs(st.sx), 'smooth');
        if (opts.spawn) { const z = opts.spawn('text', { text: 'Zzz', size: 28, color: '#5c7cfa', x: st.x + 30, y: st.y - 60 }); for (let r = 0; r < 3; r++) { const a = f0 + d + r * sec(1); setKey(z, 'op', a, 0, 'smooth'); setKey(z, 'op', a + sec(0.3), 1, 'smooth'); setKey(z, 'op', a + sec(0.9), 0, 'step'); setKey(z, 'y', a, st.y - 50, 'linear'); setKey(z, 'y', a + sec(0.9), st.y - 110, 'step'); } z.base.op = 0; }
        return f0 + d + sec(3);
      }
      case 'talk': {
        const d = sec(Math.max(1.5, Math.min(5, String(m.say || '…').length / 10)));
        if (opts.spawn) { const b = opts.spawn('bubble', { text: m.say || '…', x: st.x + 40, y: st.y - half(o, ctx)[1] - 40 }); b.base.op = 0; setKey(b, 'op', f0, 0, 'smooth'); setKey(b, 'op', f0 + sec(0.2), 1, 'smooth'); setKey(b, 'op', f0 + d, 1, 'smooth'); setKey(b, 'op', f0 + d + sec(0.25), 0, 'smooth'); }
        for (let i = 0; i < d; i += sec(0.25)) k('sy', f0 + i, st.sy * (i % 2 ? 1.04 : 1), 'smooth');
        return f0 + d + sec(0.3);
      }
      case 'push': {
        const end = target ? relMotion(o, { type: 'go_to', target: m.target, speed: m.speed }, opts) : f0;
        const ox = valueAt(o, 'x', end), dir = Math.sign((target?.x ?? st.x + 1) - st.x) || 1;
        if (opts.target) { const t0 = stateAt(opts.target, end); setKey(opts.target, 'x', end, t0.x, 'out'); setKey(opts.target, 'x', end + sec(0.8), t0.x + dir * 180, 'smooth'); }
        k('x', end, ox, 'out'); k('x', end + sec(0.8), ox + dir * 180, 'smooth');
        return end + sec(0.8);
      }
      case 'throw': {
        const d = sec(1); k('rot', f0, st.rot, 'smooth'); k('rot', f0 + sec(0.2), st.rot - 20, 'smooth'); k('rot', f0 + sec(0.35), st.rot + 15, 'smooth'); k('rot', f0 + sec(0.6), st.rot, 'smooth');
        if (opts.target) { const tg = opts.target, dir = st.sx < 0 ? 1 : (st.x < W / 2 ? 1 : -1), sx0 = st.x + dir * 30, sy0 = st.y - 40, x1 = Math.max(40, Math.min(W - 40, sx0 + dir * W * 0.5)), y1 = FLOOR - half(tg, ctx)[1];
          delete tg.parent; for (let i = 0; i <= 8; i++) { const t = i / 8, f = f0 + sec(0.3) + Math.round(t * d); setKey(tg, 'x', f, sx0 + (x1 - sx0) * t, 'linear'); setKey(tg, 'y', f, sy0 + (y1 - sy0) * t - Math.sin(t * Math.PI) * 140, 'linear'); setKey(tg, 'rot', f, 540 * t * dir, 'linear'); } }
        return f0 + sec(0.3) + d;
      }
      case 'carry': return f0;   // the app attaches the target to the carrier
      case 'stop': return f0 + sec(m.duration || 0.6);
    }
    return f0;
  }
  // where a named place is on the stage
  function placeXY(place, o, W, ctx, st) {
    const hh = half(o, ctx)[1] * Math.abs(st?.sy ?? 1), ground = FLOOR - hh;
    return { left: { x: W * 0.18, y: ground }, right: { x: W * 0.82, y: ground }, center: { x: W / 2, y: ground }, top: { x: W / 2, y: 70 + hh }, bottom: { x: W / 2, y: ground } }[place] || { x: st?.x ?? W / 2, y: ground };
  }
  const REL = ['chase', 'follow', 'flee', 'go_to', 'hide', 'sleep', 'talk', 'look', 'eat', 'push', 'throw', 'carry', 'hug', 'meet', 'turn', 'stop'];

  // ---- sentence reader (word lists) used until the self-trained text model is loaded ----
  const norm = s => String(s).toLowerCase().replace(/ł/g, 'l').replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  // word -> meaning, plus a stem table so that other endings (niebo/nieba/niebie, ryba/ryby) still match
  const stem = w => w.length <= 4 ? w.slice(0, 3) : w.slice(0, Math.max(4, w.length - 2));
  const W8 = (o) => {
    const m = {}, st = {}, bad = new Set();
    for (const k in o) for (const w of o[k].split(' ')) { if (!w) continue; m[w] = k; const s = stem(w); if (s in st && st[s] !== k) bad.add(s); else st[s] = k; }
    for (const s of bad) delete st[s];
    return new Proxy(m, { get: (t, w) => typeof w !== 'string' ? undefined : (w in t ? t[w] : (w.length >= 3 ? st[stem(w)] : undefined)) });
  };
  const OBJ = W8({
    ball: 'ball balls pilka pilke pilki pilka pileczka pileczke kula kule balle ballon boule ball balle bal',
    box: 'box square cube block kwadrat kostka kostke klocek pudelko szescian carre cube boite wurfel quadrat kiste kasten block',
    star: 'star stars gwiazda gwiazdke gwiazdka gwiazde etoile stern',
    triangle: 'triangle trojkat trojkata dreieck',
    heart: 'heart serce serduszko serca coeur herz',
    text: 'text napis tekst napisem texte schrift',
    sun: 'sun slonce slonko soleil sonne',
    cloud: 'cloud clouds chmura chmurka chmure nuage wolke',
    tree: 'tree drzewo drzewko arbre baum',
    car: 'car auto samochod samochodzik autko voiture wagen',
    bird: 'bird ptak ptaszek ptaka oiseau vogel',
    fish: 'fish ryba rybka rybe poisson fisch',
    character: 'character man person guy ludzik postac postacia czlowiek chlopak ludzika personnage homme bonhomme figur mann mensch männchen mannchen'
  });
  const MOT = W8({
    bounce: 'bounce bounces bouncing odbija odbijajaca odbijajacy odbijajace odbij odbijanie odbijac skacze_pilka rebondit rebondir rebondissante rebond springt_ball hupft huepft hupfen hupfender springender abprallen',
    fall: 'fall falls falling spada spadajaca spadajacy spadnie upada tombe tomber fallt fallen fallend',
    jump: 'jump jumps jumping skacze skakac skok skacz podskakuje podskok saute sauter springen springt spring hupf',
    move: 'move moves moving goes go przesuwa przesun jedzie jedz porusza idzie leci_w bouge bouger va avance fahrt fahren bewegt geht',
    roll: 'roll rolls rolling toczy toczaca toczy_sie turla roule rouler rollt rollen',
    fly: 'fly flies flying swim swims swimming leci lata latajacy latajaca lec plywa plynie plywajaca vole voler nage nager fliegt fliegen schwimmt schwimmen',
    spin: 'spin spins spinning rotate rotates turn turns kreci krecaca obraca obracajaca obroc tourne tourner dreht drehen drehend',
    swing: 'swing swings sways buja kolysze kiwa balance balancer schwingt schaukelt',
    shake: 'shake shakes trzesie drzy trzes tremble secoue zittert wackelt',
    float: 'float floats floating unosi hover flotte flotter schwebt',
    pulse: 'pulse pulses beats pulsuje bije pulse bat pulsiert schlagt',
    grow: 'grow grows growing rosnie powieksza urosnie grandit grandir wachst',
    shrink: 'shrink shrinks maleje zmniejsza kurczy rapetisse schrumpft',
    fade_in: 'appear appears pojawia pojawi apparait erscheint',
    fade_out: 'disappear disappears vanish znika zniknie disparait verschwindet',
    orbit: 'orbit circles krazy kolo tourne_autour kreist',
    walk: 'walk walks idzie chodzi idz marche geht', run: 'run runs biegnie biegnij cours rennt', wave: 'wave waves macha machaj salue winkt',
    dance: 'dance dances tanczy tancz danse tanzt', cheer: 'cheer cieszy celebre jubelt', kick: 'kick kopie kopnij tritt', punch: 'punch uderza cios frappe schlagt',
    squat: 'squat przysiad kuca accroupi hocke', bow: 'bow klania uklon salue_bas verbeugt', idle: 'stand stoi debout steht'
  });
  const BG = W8({
    sky: 'sky niebo niebem niebie ciel himmel', grass: 'grass meadow park trawa trawie laka lace polana herbe prairie gras wiese',
    sunset: 'sunset zachod zachodem coucher sonnenuntergang', night: 'night noc nocy noca nuit nacht',
    sea: 'sea ocean beach morze morzu plaza plazy mer plage meer strand', space: 'space kosmos kosmosie cosmos espace weltraum all',
    city: 'city town street miasto miescie ulica ville rue stadt strasse', room: 'room house pokoj pokoju dom domu chambre maison zimmer haus'
  });
  const BGWORDS = new Set('background backdrop tlo tlem tle tla fond decor hintergrund'.split(' '));
  const COL = W8({
    '#e03131': 'red czerwona czerwony czerwone czerwonym rouge rot rote roten', '#1c7ed6': 'blue niebieska niebieski niebieskie bleu blau blaue',
    '#2f9e44': 'green zielona zielony zielone vert grun grune', '#fcc419': 'yellow zolta zolty zolte jaune gelb gelbe',
    '#f76707': 'orange pomaranczowa pomaranczowy orange', '#7048e8': 'purple fioletowa fioletowy violet lila',
    '#f06595': 'pink rozowa rozowy rose rosa', '#17171c': 'black czarna czarny czarne noir schwarz', '#ffffff': 'white biala bialy biale blanc weiss',
    '#868e96': 'grey gray szara szary gris grau', '#8a5a35': 'brown brazowa brazowy marron braun'
  });
  const SIZEW = W8({ big: 'big large huge duza duzy duze wielka wielki ogromna grand grosse gross grosse', small: 'small little tiny mala maly male malenka petit petite klein kleine' });
  const SPEEDW = W8({ fast: 'fast quickly quick szybko szybka szybki vite rapide rapidement schnell', slow: 'slow slowly wolno powoli lent lentement langsam' });
  const DIRW = W8({ left: 'left lewo lewa gauche links', right: 'right prawo prawa droite rechts', up: 'up gore gory gora haut hoch oben', down: 'down dol dolu bas runter unten' });
  const THEN = new Set('then potem nastepnie pozniej puis ensuite apres dann danach'.split(' '));
  const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, jedna: 1, jeden: 1, dwie: 2, dwa: 2, trzy: 3, cztery: 4, piec: 5, un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, eins: 1, ein: 1, eine: 1, zwei: 2, drei: 3, vier: 4, funf: 5 };
  const STOP = new Set('a an the and with of to on in at from i z ze na w we do mi mnie po pod nad przez zrob zrobic make create draw show let lets narysuj pokaz stworz dodaj ktora ktory ktore ktorej jak sie oraz jest sa fais faire moi un une le la les et avec sur dans de du des au aux qui mach mache mir einen eine ein einem einer der die das dem den des und mit auf im vor hinter zeige zeichne nach please prosze bitte sil vous plait'.split(' '));

  function readSentence(text) {
    const words = norm(text).split(/[^a-z0-9]+/).filter(Boolean);
    const out = { background: null, objects: [], unknown: [] };
    let cur = null, pend = {}, pendMot = [], bgNext = false, count = null;
    const newObj = kind => { cur = { kind, motions: [] }; Object.assign(cur, pend); pend = {}; if (count) { cur.count = count; count = null; } if (pendMot.length) { cur.motions.push(...pendMot); pendMot = []; } out.objects.push(cur); };
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      if (/^\d+$/.test(w)) { const n = +w; if (n > 0 && n <= 10) count = n; continue; }
      if (NUM[w] && !OBJ[w]) { count = NUM[w]; continue; }
      if (BGWORDS.has(w)) { bgNext = true; if (!out.background) out.background = { kind: 'sky' }; continue; }
      if (BG[w] && (bgNext || !OBJ[w])) { out.background = { kind: BG[w] }; bgNext = false; continue; }
      if (OBJ[w]) { newObj(OBJ[w]); continue; }
      if (COL[w]) { if (bgNext && out.background) { out.background = { kind: 'color', color: COL[w] }; } else if (cur && !cur.color && !cur._colorDone) cur.color = COL[w]; else pend.color = COL[w]; continue; }
      if (SIZEW[w]) { if (cur && !cur.size) cur.size = SIZEW[w]; else pend.size = SIZEW[w]; continue; }
      if (MOT[w]) { const m = { type: MOT[w] }; if (cur) cur.motions.push(m); else pendMot.push(m); continue; }
      if (SPEEDW[w]) { const tgt = cur && cur.motions[cur.motions.length - 1]; if (tgt) tgt.speed = SPEEDW[w]; continue; }
      if (DIRW[w]) { const tgt = cur && cur.motions[cur.motions.length - 1]; if (tgt) tgt.dir = DIRW[w]; continue; }
      if (THEN.has(w) || STOP.has(w) || w.length < 2) continue;
      out.unknown.push(w);
    }
    if (!out.objects.length && pendMot.length) out.objects.push({ kind: 'character', motions: pendMot });
    return out;
  }

  window.AnimObjects = { make, strokePath, PROPS3, propsOf, REL, relMotion, retime, placeXY, setResolvers, parentMatrix, worldPoint, toLocalDelta, setParent, descendants, ACTS, KINDS, BGS, PROPS, MOTIONS, COLORS, SIZES, FLOOR, valueAt, stateAt, setKey, setProp, keyFrames, keyAll, delKeys, moveKeys, easeAt, setEase, clearKeys, drawObj, hitObj, frameOf, half, drawBackground, applyMotion, readSentence, norm };
})();
