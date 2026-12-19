// Animator: 2D skeletal keyframe editor.
//
// Project format "animator/v1" (plain JSON, saved by File > Save project):
// {
//   format: "animator/v1", name, width, height, fps, length, loop, background,
//   skeleton: { bones: [ { id, name, parent, len, angle, w, color, z, kind? } ] },
//     - bones are listed parents-first; `angle` is the rest rotation in radians,
//       relative to the parent bone (the root's parent direction is +x, y points down)
//   keys: [ { frame, ease, pose: { x, y, r: { boneId: radians } } } ]
//     - `ease` describes the in-between from this key to the next one:
//       "linear" | "smooth" | "in" | "out" | "step" | "plugin:<name>"
// }
// A self-trained model can plug in as an in-betweener:
//   Animator.registerInbetween(name, (poseA, poseB, t, ctx) => pose)
// and then appears as "plugin:<name>" in the in-between list.
// Animator.bake() returns every frame as a flat vector [x, y, ...angles] for training.
{
const TAU = Math.PI * 2, PI = Math.PI;
const $ = id => document.getElementById(id);
const C = { shirt: '#1f7a8c', shirtFar: '#155867', pants: '#2b2d42', pantsFar: '#1b1c2c', skin: '#f2c6a0', shoe: '#ff4f2e', shoeFar: '#c63c1f', line: '#15151a' };

function defaultBones() {
  return [
    { id: 'hips', name: 'Body', parent: null, len: 0, angle: 0, w: 26, color: C.pants, z: 3, kind: 'dot' },
    { id: 'armL', name: 'Back upper arm', parent: 'spine', len: 44, angle: PI - 0.15, w: 13, color: C.shirtFar, z: 0 },
    { id: 'foreL', name: 'Back forearm', parent: 'armL', len: 40, angle: -0.25, w: 11, color: C.skin, z: 0 },
    { id: 'thighL', name: 'Back thigh', parent: 'hips', len: 56, angle: PI / 2 + 0.08, w: 17, color: C.pantsFar, z: 1 },
    { id: 'shinL', name: 'Back shin', parent: 'thighL', len: 54, angle: 0, w: 14, color: C.pantsFar, z: 1 },
    { id: 'footL', name: 'Back foot', parent: 'shinL', len: 20, angle: -PI / 2, w: 10, color: C.shoeFar, z: 1 },
    { id: 'spine', name: 'Torso', parent: 'hips', len: 70, angle: -PI / 2, w: 28, color: C.shirt, z: 3 },
    { id: 'neck', name: 'Neck', parent: 'spine', len: 14, angle: 0, w: 10, color: C.skin, z: 3 },
    { id: 'head', name: 'Head', parent: 'neck', len: 34, angle: 0, w: 46, color: C.skin, z: 4, kind: 'head' },
    { id: 'thighR', name: 'Front thigh', parent: 'hips', len: 56, angle: PI / 2 - 0.08, w: 17, color: C.pants, z: 5 },
    { id: 'shinR', name: 'Front shin', parent: 'thighR', len: 54, angle: 0, w: 14, color: C.pants, z: 5 },
    { id: 'footR', name: 'Front foot', parent: 'shinR', len: 20, angle: -PI / 2, w: 10, color: C.shoe, z: 5 },
    { id: 'armR', name: 'Front upper arm', parent: 'spine', len: 44, angle: PI + 0.15, w: 13, color: C.shirt, z: 6 },
    { id: 'foreR', name: 'Front forearm', parent: 'armR', len: 40, angle: -0.25, w: 11, color: C.skin, z: 6 }
  ];
}
// Bones are drawn in z order but evaluated parents-first.
function sortBones(bones) {
  const out = [], done = new Set();
  const add = b => { if (done.has(b.id)) return; if (b.parent) add(bones.find(x => x.id === b.parent)); done.add(b.id); out.push(b); };
  bones.forEach(add);
  return out;
}

function restPose(p, x, y) {
  const r = {};
  for (const b of p.skeleton.bones) r[b.id] = b.angle;
  return { x: x ?? p.width / 2, y: y ?? 262, r };
}

function sampleProject() {
  const p = { format: 'animator/v1', name: 'Walk cycle', width: 640, height: 480, fps: 12, length: 24, loop: true, background: '#fbf7ef', skeleton: { bones: sortBones(defaultBones()) }, keys: [] };
  const pose = (y, o) => { const q = restPose(p, 320, y); Object.assign(q.r, { spine: -1.5 }, o); return q; };
  const contact = pose(262, { thighR: 1.12, shinR: 0.05, footR: -1.45, thighL: 2.02, shinL: 0.35, footL: -1.85, armR: PI + 0.45, foreR: -0.35, armL: PI - 0.5, foreL: -0.55 });
  const pass = pose(253, { thighR: 1.62, shinR: 0.12, footR: -1.55, thighL: 1.3, shinL: 1.05, footL: -1.9, armR: PI + 0.05, foreR: -0.3, armL: PI - 0.05, foreL: -0.35 });
  p.keys = [
    { frame: 0, ease: 'smooth', pose: contact },
    { frame: 6, ease: 'smooth', pose: pass },
    { frame: 12, ease: 'smooth', pose: mirrorPose(contact) },
    { frame: 18, ease: 'smooth', pose: mirrorPose(pass) }
  ];
  return p;
}

function blankProject() {
  const p = { format: 'animator/v1', name: t('untitled'), width: 640, height: 480, fps: 12, length: 24, loop: false, background: '#fbf7ef', skeleton: { bones: sortBones(defaultBones()) }, keys: [] };
  p.keys = [{ frame: 0, ease: 'smooth', pose: restPose(p) }];
  return p;
}

function mirrorPose(q) {
  const r = { ...q.r };
  for (const k of Object.keys(q.r)) {
    const m = k.endsWith('L') ? k.slice(0, -1) + 'R' : k.endsWith('R') ? k.slice(0, -1) + 'L' : null;
    if (m && m in q.r) r[k] = q.r[m];
  }
  return { x: q.x, y: q.y, r };
}
const clone = o => JSON.parse(JSON.stringify(o));
const wrap = a => { a = (a + PI) % TAU; if (a < 0) a += TAU; return a - PI; };

// ---- interpolation ----
const EASES = {
  linear: t => t,
  smooth: t => t * t * (3 - 2 * t),
  in: t => t * t,
  out: t => 1 - (1 - t) * (1 - t),
  step: () => 0
};
const t = (k, v) => window.I18N ? I18N.t(k, v) : k;
const EASE_KEYS = ['linear', 'smooth', 'in', 'out', 'step'];
const plugins = {};

function lerpPose(a, b, t) {
  const r = {};
  for (const k in a.r) r[k] = a.r[k] + wrap((b.r[k] ?? a.r[k]) - a.r[k]) * t;
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, r };
}

function poseAt(p, f) {
  const ks = p.keys;
  if (!ks.length) return restPose(p);
  let k0 = null, k1 = null;
  for (const k of ks) { if (k.frame <= f) k0 = k; else { k1 = k; break; } }
  let f0, f1;
  if (p.loop && ks.length > 1) {
    if (!k0) { k0 = ks[ks.length - 1]; f0 = k0.frame - p.length; } else f0 = k0.frame;
    if (!k1) { k1 = ks[0]; f1 = k1.frame + p.length; } else f1 = k1.frame;
  } else {
    if (!k0) return clone(k1.pose);
    if (!k1) return clone(k0.pose);
    f0 = k0.frame; f1 = k1.frame;
  }
  if (k0 === k1 && f1 - f0 === p.length && ks.length === 1) return clone(k0.pose);
  const t = (f - f0) / (f1 - f0);
  const e = k0.ease || 'smooth';
  if (e.startsWith('plugin:')) {
    const fn = plugins[e.slice(7)];
    if (fn) {
      try { return fn(k0.pose, k1.pose, t, { skeleton: p.skeleton, frame: f, frameA: f0, frameB: f1, project: p }); }
      catch (err) { console.warn('In-between plugin failed, using smooth', err); }
    }
    return lerpPose(k0.pose, k1.pose, EASES.smooth(t));
  }
  return lerpPose(k0.pose, k1.pose, (EASES[e] || EASES.smooth)(t));
}

function fk(p, pose) {
  const W = {};
  for (const b of p.skeleton.bones) {
    const par = b.parent ? W[b.parent] : null;
    const a = (par ? par.a : 0) + (pose.r[b.id] ?? b.angle);
    const x0 = par ? par.x1 : pose.x, y0 = par ? par.y1 : pose.y;
    W[b.id] = { x0, y0, a, x1: x0 + Math.cos(a) * b.len, y1: y0 + Math.sin(a) * b.len };
  }
  return W;
}

// ---- drawing ----
function drawFigure(ctx, p, pose, tint) {
  const W = fk(p, pose);
  const bones = [...p.skeleton.bones].sort((a, b) => a.z - b.z);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const b of bones) {
    const w = W[b.id];
    const body = (pass) => {
      ctx.beginPath();
      if (b.kind === 'head') {
        const cx = w.x0 + Math.cos(w.a) * b.len * 0.55, cy = w.y0 + Math.sin(w.a) * b.len * 0.55;
        ctx.arc(cx, cy, b.w / 2 + (pass ? 0 : 2.5), 0, TAU);
        ctx.fillStyle = pass ? (tint || b.color) : (tint || C.line); ctx.fill();
        if (pass && !tint) { // a simple face that shows which way the head points
          const fx = cx + Math.cos(w.a + PI / 2) * 9, fy = cy + Math.sin(w.a + PI / 2) * 9;
          ctx.beginPath(); ctx.arc(fx + Math.cos(w.a) * 4, fy + Math.sin(w.a) * 4, 3, 0, TAU); ctx.fillStyle = C.line; ctx.fill();
        }
      } else if (b.kind === 'dot') {
        ctx.arc(w.x0, w.y0, b.w / 2 + (pass ? 0 : 2.5), 0, TAU);
        ctx.fillStyle = pass ? (tint || b.color) : (tint || C.line); ctx.fill();
      } else {
        ctx.moveTo(w.x0, w.y0); ctx.lineTo(w.x1, w.y1);
        ctx.lineWidth = b.w + (pass ? 0 : 5);
        ctx.strokeStyle = pass ? (tint || b.color) : (tint || C.line); ctx.stroke();
      }
    };
    if (!tint) body(0);
    body(1);
  }
  return W;
}

function drawScene(ctx, p, pose, opts = {}) {
  const O = window.AnimObjects, f = opts.frame ?? frame, objs = p.objects || [];
  O.drawBackground(ctx, p);
  for (const o of objs) if (o.z < 0) O.drawObj(ctx, o, O.stateAt(o, f));
  let Wf = {};
  if (!p.charHidden) {
    if (opts.onion) for (const [q, col] of opts.onion) { ctx.globalAlpha = 0.22; drawFigure(ctx, p, q, col); ctx.globalAlpha = 1; }
    Wf = drawFigure(ctx, p, pose);
  } else Wf = fk(p, pose);
  for (const o of objs) if (o.z >= 0) O.drawObj(ctx, o, O.stateAt(o, f));
  return Wf;
}

// ---- state ----
let P, frame = 0, sel = 'hips', selObj = null, playing = false, onion = true, ik = false, clip = null;
const OB = () => window.AnimObjects;
const curObj = () => selObj && (P.objects || []).find(o => o.id === selObj);
function fixProject(p) { p.objects = p.objects || []; p.bgKind = p.bgKind || 'plain'; p.charHidden = !!p.charHidden; return p; }
const undoS = [], redoS = [];
const cv = $('cv'), ctx = cv.getContext('2d');
let scale = 1;

function keyAt(f) { return P.keys.find(k => k.frame === f); }
function sortKeys() { P.keys.sort((a, b) => a.frame - b.frame); }
function snapshot() { undoS.push(JSON.stringify(P)); if (undoS.length > 80) undoS.shift(); redoS.length = 0; }
function restore(from, to) { if (!from.length) return; to.push(JSON.stringify(P)); P = fixProject(JSON.parse(from.pop())); if (selObj && !curObj()) selObj = null; changed(true); }
function setPoseAt(f, pose) {
  const k = keyAt(f);
  if (k) k.pose = pose;
  else { P.keys.push({ frame: f, ease: prevEase(f), pose }); sortKeys(); }
}
function prevEase(f) { let e = 'smooth'; for (const k of P.keys) if (k.frame < f) e = k.ease; return e; }

let saveT;
function changed(all) {
  if (all) syncFields();
  renderTimeline(); draw(); syncSel(); renderLayers();
  clearTimeout(saveT);
  saveT = setTimeout(() => { try { localStorage.setItem('animator.project.v1', JSON.stringify(P)); } catch (e) {} }, 300);
}

// ---- canvas sizing & render ----
function fit() {
  const st = $('stage'), r = st.getBoundingClientRect();
  const aw = r.width - 24, ah = r.height - 24;
  const s = Math.max(0.2, Math.min(aw / P.width, ah / P.height));
  const dpr = window.devicePixelRatio || 1;
  cv.style.width = Math.round(P.width * s) + 'px'; cv.style.height = Math.round(P.height * s) + 'px';
  cv.width = Math.round(P.width * s * dpr); cv.height = Math.round(P.height * s * dpr);
  scale = s * dpr;
  draw();
}

function onionPoses() {
  if (!onion || playing || selObj || P.charHidden) return null;
  const out = [];
  let before = null, after = null;
  for (const k of P.keys) { if (k.frame < frame) before = k; else if (k.frame > frame && !after) after = k; }
  if (before) out.push([before.pose, '#ff4f2e']);
  if (after) out.push([after.pose, '#1f7a8c']);
  return out;
}

let W = {};
function draw() {
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  const pose = poseAt(P, frame);
  W = drawScene(ctx, P, pose, { onion: onionPoses() });
  if (playing) return;
  // handles
  const hs = 1 / (scale / (window.devicePixelRatio || 1));
  const o = curObj();
  if (o) {
    const fr = OB().frameOf(ctx, o, OB().stateAt(o, frame)), c = fr.corners;
    ctx.strokeStyle = '#ff4f2e'; ctx.lineWidth = 2 * hs; ctx.setLineDash([6 * hs, 4 * hs]);
    ctx.beginPath(); c.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);
    const top = [(c[0][0] + c[1][0]) / 2, (c[0][1] + c[1][1]) / 2];
    ctx.beginPath(); ctx.moveTo(top[0], top[1]); ctx.lineTo(fr.rot[0], fr.rot[1]); ctx.stroke();
    for (const [x, y, sq] of [[fr.rot[0], fr.rot[1], 0], [fr.scale[0], fr.scale[1], 1]]) {
      ctx.beginPath(); sq ? ctx.rect(x - 7 * hs, y - 7 * hs, 14 * hs, 14 * hs) : ctx.arc(x, y, 8 * hs, 0, TAU);
      ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = '#ff4f2e'; ctx.lineWidth = 3 * hs; ctx.stroke();
    }
  }
  if (!o && !P.charHidden) for (const b of P.skeleton.bones) {
    const w = W[b.id], isSel = b.id === sel;
    if (b.id === 'hips') {
      const s = (isSel ? 10 : 8) * hs;
      ctx.fillStyle = isSel ? '#ff4f2e' : '#fff'; ctx.strokeStyle = '#15151a'; ctx.lineWidth = 2 * hs;
      ctx.fillRect(w.x0 - s, w.y0 - s, s * 2, s * 2); ctx.strokeRect(w.x0 - s, w.y0 - s, s * 2, s * 2);
      continue;
    }
    if (!b.len) continue;
    ctx.beginPath(); ctx.arc(w.x1, w.y1, (isSel ? 9 : 6) * hs, 0, TAU);
    ctx.fillStyle = isSel ? '#ff4f2e' : '#fff'; ctx.fill();
    ctx.lineWidth = 2 * hs; ctx.strokeStyle = '#15151a'; ctx.stroke();
  }
  const kf = curKeys().some(k => k.frame === frame);
  ctx.font = `700 ${13 * hs}px Manrope, sans-serif`; ctx.fillStyle = kf ? '#ff4f2e' : 'rgba(0,0,0,.45)';
  ctx.fillText(kf ? t('keyframe') : t('inbetween'), 12 * hs, 22 * hs);
}

// ---- pointer editing ----
function toProj(e) {
  const r = cv.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width * P.width, y: (e.clientY - r.top) / r.height * P.height, k: P.width / r.width };
}
function hit(pt) {
  let best = null, bd = (26 * pt.k) ** 2;
  for (const b of P.skeleton.bones) {
    const w = W[b.id];
    const [x, y] = b.id === 'hips' ? [w.x0, w.y0] : b.len ? [w.x1, w.y1] : [NaN, NaN];
    const d = (x - pt.x) ** 2 + (y - pt.y) ** 2 - (b.id === sel ? 30 * pt.k : 0);
    if (d < bd) { bd = d; best = b.id; }
  }
  return best;
}
let drag = null;
function hitObjects(pt, front) {
  const objs = (P.objects || []).filter(o => front ? o.z >= 0 : o.z < 0);
  for (let i = objs.length - 1; i >= 0; i--) if (OB().hitObj(ctx, objs[i], OB().stateAt(objs[i], frame), pt.x, pt.y, 6 * pt.k)) return objs[i];
  return null;
}
cv.addEventListener('pointerdown', e => {
  if (playing) stop();
  const pt = toProj(e), o = curObj();
  if (o) {   // rotate / scale handles of the selected object
    const st = OB().stateAt(o, frame), fr = OB().frameOf(ctx, o, st), near = ([x, y]) => (x - pt.x) ** 2 + (y - pt.y) ** 2 < (18 * pt.k) ** 2;
    const mode = near(fr.rot) ? 'rot' : near(fr.scale) ? 'scale' : null;
    if (mode) { snapshot(); drag = { obj: o, mode, st, last: pt, d0: Math.hypot(pt.x - st.x, pt.y - st.y) || 1, a0: Math.atan2(pt.y - st.y, pt.x - st.x) }; cv.setPointerCapture(e.pointerId); return; }
  }
  const hitO = hitObjects(pt, true) || (!P.charHidden && hit(pt) ? null : hitObjects(pt, false));
  if (hitO) {
    selObj = hitO.id; snapshot();
    drag = { obj: hitO, mode: 'move', st: OB().stateAt(hitO, frame), last: pt };
    cv.setPointerCapture(e.pointerId); changed(); return;
  }
  const id = P.charHidden ? null : hit(pt);
  if (!id) { if (selObj) { selObj = null; changed(); } return; }
  if (selObj) { selObj = null; changed(); }
  sel = id; syncSel();
  snapshot();
  drag = { id, last: pt, pose: poseAt(P, frame) };
  cv.setPointerCapture(e.pointerId);
  draw();
});
cv.addEventListener('pointermove', e => {
  if (!drag) return;
  if (drag.obj) {
    const pt = toProj(e), o = drag.obj, st = drag.st, O = OB();
    if (drag.mode === 'move') { O.setProp(o, 'x', frame, Math.round(st.x + pt.x - drag.last.x)); O.setProp(o, 'y', frame, Math.round(st.y + pt.y - drag.last.y)); }
    else if (drag.mode === 'rot') { let a = (Math.atan2(pt.y - st.y, pt.x - st.x) - drag.a0) * 180 / PI; if (e.shiftKey) a = Math.round(a / 15) * 15; O.setProp(o, 'rot', frame, Math.round(st.rot + a)); }
    else { const k = Math.max(0.05, Math.hypot(pt.x - st.x, pt.y - st.y) / drag.d0); O.setProp(o, 'sx', frame, +(st.sx * k).toFixed(3)); O.setProp(o, 'sy', frame, +(st.sy * k).toFixed(3)); }
    changed(); return;
  }
  const pt = toProj(e), q = drag.pose, b = bone(drag.id);
  if (drag.id === 'hips') { q.x += pt.x - drag.last.x; q.y += pt.y - drag.last.y; }
  else {
    const Wd = fk(P, q), par = b.parent && bone(b.parent), grand = par && par.parent;
    if (ik && par && grand && par.id !== 'spine' && par.id !== 'hips' && b.id !== 'head' && !b.id.startsWith('foot')) solveIK(q, Wd, par, b, pt);
    else {
      const w = Wd[b.id], pa = b.parent ? Wd[b.parent].a : 0;
      const a = Math.atan2(pt.y - w.y0, pt.x - w.x0) - pa, old = q.r[b.id];
      q.r[b.id] = old + wrap(a - old);
    }
  }
  drag.last = pt;
  setPoseAt(frame, clone(q));
  changed();
});
const endDrag = () => { drag = null; };
cv.addEventListener('pointerup', endDrag); cv.addEventListener('pointercancel', endDrag);

function bone(id) { return P.skeleton.bones.find(b => b.id === id); }

// Two-bone IK: move the end of `lower` to pt, keeping the elbow/knee on its current side.
function solveIK(q, Wd, upper, lower, pt) {
  const wu = Wd[upper.id], base = { x: wu.x0, y: wu.y0 }, pa = upper.parent ? Wd[upper.parent].a : 0;
  const a = upper.len, b = lower.len;
  let dx = pt.x - base.x, dy = pt.y - base.y, d = Math.hypot(dx, dy);
  d = Math.max(Math.abs(a - b) + 0.01, Math.min(a + b - 0.01, d));
  const th = Math.atan2(dy, dx), al = Math.acos((a * a + d * d - b * b) / (2 * a * d));
  let best = null;
  for (const s of [1, -1]) {
    const ua = th + s * al, ex = base.x + Math.cos(ua) * a, ey = base.y + Math.sin(ua) * a;
    const dist = (ex - wu.x1) ** 2 + (ey - wu.y1) ** 2;
    if (!best || dist < best.dist) best = { ua, ex, ey, dist };
  }
  const tx = base.x + Math.cos(th) * d, ty = base.y + Math.sin(th) * d;
  const la = Math.atan2(ty - best.ey, tx - best.ex);
  q.r[upper.id] = q.r[upper.id] + wrap(best.ua - pa - q.r[upper.id]);
  q.r[lower.id] = q.r[lower.id] + wrap(la - best.ua - q.r[lower.id]);
}

// ---- timeline ----
function renderTimeline() {
  const cells = $('cells');
  if (cells.childElementCount !== P.length) {
    cells.innerHTML = Array.from({ length: P.length }, (_, f) => `<div class="c" data-f="${f}">${(f + 1) % 5 === 0 || f === 0 ? f + 1 : ''}</div>`).join('');
  }
  const keyed = new Map(curKeys().map(k => [k.frame, k]));
  for (const c of cells.children) {
    const f = +c.dataset.f, k = keyed.get(f);
    c.className = 'c' + (k ? ' k' + (k.ease === 'step' ? ' e-step' : k.ease.startsWith('plugin:') ? ' e-plug' : '') : '') + (f === frame ? ' on' : '');
  }
  $('fr').textContent = `${frame + 1} / ${P.length}`;
  const has = f => keyed.has(f), k = has(frame);
  $('delKey').disabled = !k || (!selObj && P.keys.length < 2); $('keyL').disabled = !k || frame === 0 || has(frame - 1);
  $('keyR').disabled = !k || frame >= P.length - 1 || has(frame + 1);
  $('addKey').disabled = k;
  $('undo').disabled = !undoS.length; $('redo').disabled = !redoS.length;
  // ease applies to the key at or before this frame
  let ek = null; for (const x of curKeys()) if (x.frame <= frame) ek = x;
  const es = $('ease'); es.disabled = !ek; if (ek) es.value = ek.ease;
}
// keys of whatever is selected: the character, or one object (a key = any property keyed on that frame)
function curKeys() {
  const o = curObj(); if (!o) return P.keys;
  return OB().keyFrames(o).map(f => ({ frame: f, ease: OB().easeAt(o, f)?.e || 'smooth' }));
}
function scrollToFrame() {
  const c = $('cells').children[frame];
  if (c) { const tl = $('tl'), l = c.offsetLeft - tl.clientWidth / 2; if (Math.abs(tl.scrollLeft - l) > tl.clientWidth / 3) tl.scrollLeft = l; }
}
$('cells').addEventListener('click', e => { const c = e.target.closest('.c'); if (c) goto(+c.dataset.f); });
function goto(f) { if (playing) stop(); frame = (f + P.length) % P.length; changed(); scrollToFrame(); }

// ---- playback ----
let t0 = 0, raf = 0;
function play() {
  playing = true; t0 = performance.now() - frame * 1000 / P.fps;
  $('playIco').innerHTML = '<path d="M7 5h3v14H7zM14 5h3v14h-3z" fill="currentColor"/>'; $('play').setAttribute('aria-label', t('pause'));
  const tick = now => {
    if (!playing) return;
    let f = Math.floor((now - t0) * P.fps / 1000);
    if (f >= P.length) { if (P.loop) { f %= P.length; } else { frame = P.length - 1; stop(); changed(); return; } }
    if (f !== frame) { frame = f; renderTimeline(); draw(); scrollToFrame(); }
    raf = requestAnimationFrame(tick);
  };
  draw(); raf = requestAnimationFrame(tick);
}
function stop() {
  playing = false; cancelAnimationFrame(raf);
  $('playIco').innerHTML = '<path d="M7 4v16l13-8z" fill="currentColor"/>'; $('play').setAttribute('aria-label', t('play'));
  draw();
}
$('play').onclick = () => playing ? stop() : play();
$('first').onclick = () => goto(0);
$('prev').onclick = () => goto(frame - 1);
$('next').onclick = () => goto(frame + 1);

// ---- key tools ----
$('addKey').onclick = () => {
  const o = curObj();
  if (o) { if (OB().keyFrames(o).includes(frame)) return; snapshot(); OB().keyAll(o, frame); changed(); return; }
  if (keyAt(frame)) return; snapshot(); setPoseAt(frame, poseAt(P, frame)); changed();
};
$('delKey').onclick = () => {
  const o = curObj();
  if (o) { if (!OB().keyFrames(o).includes(frame)) return; snapshot(); OB().delKeys(o, frame); changed(); return; }
  if (!keyAt(frame) || P.keys.length < 2) return; snapshot(); P.keys = P.keys.filter(k => k.frame !== frame); changed();
};
const moveKey = d => {
  const o = curObj(), fs = curKeys().map(k => k.frame);
  if (!fs.includes(frame) || fs.includes(frame + d) || frame + d < 0 || frame + d >= P.length) return;
  snapshot(); if (o) OB().moveKeys(o, frame, d); else { keyAt(frame).frame += d; sortKeys(); }
  frame += d; changed(); scrollToFrame();
};
$('keyL').onclick = () => moveKey(-1); $('keyR').onclick = () => moveKey(1);
$('onion').onclick = e => { onion = !onion; e.currentTarget.setAttribute('aria-pressed', onion); draw(); };
$('ik').onclick = e => { ik = !ik; e.currentTarget.setAttribute('aria-pressed', ik); };
$('undo').onclick = () => restore(undoS, redoS);
$('redo').onclick = () => restore(redoS, undoS);

const editPose = fn => { snapshot(); const q = poseAt(P, frame); fn(q); setPoseAt(frame, q); changed(); };
$('copyPose').onclick = () => { clip = poseAt(P, frame); $('pastePose').disabled = false; };
$('pastePose').onclick = () => clip && editPose(q => Object.assign(q, clone(clip)));
$('pastePose').disabled = true;
$('mirror').onclick = () => editPose(q => Object.assign(q, mirrorPose(q)));
$('resetPose').onclick = () => editPose(q => { const r = restPose(P, q.x, q.y); q.r = r.r; });

// selected bone rotation slider
function syncSel() {
  syncObjPanel();
  const b = bone(sel); $('bone').textContent = t('bone.' + b.id) === 'bone.' + b.id ? b.name : t('bone.' + b.id);
  const q = poseAt(P, frame);
  const deg = Math.round(wrap(q.r[sel] ?? 0) * 180 / PI);
  if (document.activeElement !== $('rot')) $('rot').value = deg;
  $('deg').textContent = deg + '°';
}
let rotSnap = false;
$('rot').addEventListener('input', e => {
  if (!rotSnap) { snapshot(); rotSnap = true; }
  const q = poseAt(P, frame); q.r[sel] = +e.target.value * PI / 180; setPoseAt(frame, q); changed();
});
$('rot').addEventListener('change', () => { rotSnap = false; });

// in-between select
function fillEase() {
  const es = $('ease');
  es.innerHTML = EASE_KEYS.map(v => `<option value="${v}">${t('ease.' + v)}</option>`).join('') +
    (Object.keys(plugins).length ? Object.keys(plugins).map(n => `<option value="plugin:${n.replace(/[^\w.-]/g, '')}">AI: ${n.replace(/[^\w .-]/g, '')}</option>`).join('')
      : `<option value="plugin:ai" disabled>${t('ease.ai')}</option>`);
}
$('ease').addEventListener('change', e => {
  const o = curObj();
  if (o) { if (!OB().easeAt(o, frame)) return; snapshot(); OB().setEase(o, frame, e.target.value); changed(); return; }
  let ek = null; for (const x of P.keys) if (x.frame <= frame) ek = x;
  if (!ek) return; snapshot(); ek.ease = e.target.value; changed();
});

// scene fields
function syncFields() {
  $('name').value = P.name; $('bgKind').value = P.bgKind || 'plain'; $('fps').value = P.fps; $('len').value = P.length; $('bg').value = P.background;
  $('loop').setAttribute('aria-pressed', P.loop); $('loop').textContent = P.loop ? t('on') : t('off');
  if (frame >= P.length) frame = P.length - 1;
  fit();
}
$('name').addEventListener('change', e => { snapshot(); P.name = e.target.value.trim() || t('untitled'); changed(); });
$('fps').addEventListener('change', e => { snapshot(); P.fps = Math.max(1, Math.min(60, Math.round(+e.target.value) || 12)); changed(true); });
$('len').addEventListener('change', e => {
  snapshot(); const n = Math.max(2, Math.min(600, Math.round(+e.target.value) || 24));
  P.length = n; P.keys = P.keys.filter(k => k.frame < n); if (!P.keys.length) P.keys.push({ frame: 0, ease: 'smooth', pose: restPose(P) });
  changed(true);
});
$('bg').addEventListener('input', e => { P.background = e.target.value; changed(); });
$('loop').onclick = () => { snapshot(); P.loop = !P.loop; changed(true); };

// keyboard
addEventListener('keydown', e => {
  if (e.target.matches('input,select,textarea') || $('sheet').classList.contains('open')) return;
  const m = e.ctrlKey || e.metaKey;
  if (m && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? restore(redoS, undoS) : restore(undoS, redoS); }
  else if (m && e.key.toLowerCase() === 'y') { e.preventDefault(); restore(redoS, undoS); }
  else if (e.key === ' ') { e.preventDefault(); playing ? stop() : play(); }
  else if (e.key === 'ArrowLeft') goto(frame - 1);
  else if (e.key === 'ArrowRight') goto(frame + 1);
  else if (e.key === 'Home') goto(0);
  else if (e.key.toLowerCase() === 'k') $('addKey').click();
  else if (e.key === 'Delete' || e.key === 'Backspace') $('delKey').click();
});

// ---- export & file sheet ----
let downloads = null;
window.claude?.use?.('downloads').then(d => { downloads = d; }).catch(() => {});
const fileBase = () => (P.name || 'animation').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'animation';

function sheet(title, items) {
  $('shT').textContent = title;
  $('shBody').innerHTML = items.map(([id, label, sub]) => `<button data-a="${id}"><span><b>${label}</b><br><span class="note">${sub}</span></span></button>`).join('');
  $('out').innerHTML = ''; $('msg').textContent = ''; $('prog').style.display = 'none';
  $('sheet').classList.add('open');
}
const closeSheet = () => { $('sheet').classList.remove('open'); $('out').innerHTML = ''; };
$('shX').onclick = closeSheet;
$('sheet').addEventListener('click', e => { if (e.target === $('sheet')) closeSheet(); });
addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });
$('expBtn').onclick = () => { stop(); sheet(t('export'), [
  ['gif', t('gif'), t('gifSub', { w: P.width, h: P.height })],
  ['gifS', t('gifS'), t('gifSSub', { w: P.width / 2, h: P.height / 2 })],
  ['vid', t('vid'), t('vidSub')],
  ['bake', t('bake'), t('bakeSub')]
]); };
$('fileBtn').onclick = () => { stop(); sheet(t('file'), [
  ['save', t('save'), t('saveSub')],
  ['open', t('open'), t('openSub')],
  ['copy', t('copy'), t('copySub')],
  ['sample', t('sample'), t('sampleSub')],
  ['new', t('new'), t('newSub')]
]); };
$('shBody').addEventListener('click', e => {
  const b = e.target.closest('button[data-a]'); if (!b) return;
  if (b.dataset.a.startsWith('obj:')) { const k = b.dataset.a.slice(4); if (k === 'image') { pendingImg = 'new'; closeSheet(); $('imgFile').click(); } else addObject(k); return; }
  ({ gif: () => exportGif(1), gifS: () => exportGif(0.5), vid: exportVideo, bake: exportBake, save: saveProject, open: () => $('openFile').click(),
     copy: copyProject, sample: () => load(sampleProject()), new: () => load(blankProject()) })[b.dataset.a]();
});

function load(p) { snapshot(); P = fixProject(p); frame = 0; sel = 'hips'; selObj = null; changed(true); closeSheet(); }
function msg(t) { $('msg').textContent = t; }
function progress(v) { $('prog').style.display = v == null ? 'none' : 'block'; $('prog').firstChild.style.width = (v * 100 || 0) + '%'; }

function toB64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
const toBytes = async data => typeof data === 'string' ? new TextEncoder().encode(data) : new Uint8Array(await data.arrayBuffer());

async function offer(filename, data, preview) {
  // Windows app (Electron): native "Save as" dialog.
  if (window.AnimatorDesktop) {
    try {
      const r = await window.AnimatorDesktop.save(filename, await toBytes(data));
      msg(r.status === 'saved' ? t('savedTo', { f: r.path }) : t('notSaved2'));
    } catch (e) { msg(t('cantSave', { e: e?.message || e })); }
    return;
  }
  // Android / iPhone app (Capacitor): write to the app cache, then the system share sheet
  // lets the person save it to Files, Photos, Drive or send it.
  const cap = window.Capacitor;
  if (cap?.isNativePlatform?.() && cap.Plugins?.Filesystem && cap.Plugins?.Share) {
    try {
      const w = await cap.Plugins.Filesystem.writeFile({ path: filename, data: toB64(await toBytes(data)), directory: 'CACHE' });
      msg(t('chooseWhere'));
      await cap.Plugins.Share.share({ title: filename, files: [w.uri] });
      msg(t('shared', { f: filename }));
    } catch (e) { msg(/cancel/i.test(e?.message || '') ? t('notSaved2') : t('cantSave', { e: e?.message || e })); }
    return;
  }
  if (downloads) {
    try { await downloads.save({ filename, data }); msg(t('saved', { f: filename })); return; }
    catch (err) {
      if (err?.code === 'declined') { msg(t('notSaved')); return; }
      msg((err?.code === 'host_unavailable' ? t('hostNo') : t('noSave')) + (preview ? t('longPress') : ''));
      return;
    }
  }
  msg(t('noSave') + (preview ? t('longPress') : ''));
}
function saveButton(label, fn) { const b = document.createElement('button'); b.className = 'pri'; b.textContent = label; b.onclick = fn; $('out').append(b); }

function renderFrames(s) {
  const w = Math.round(P.width * s), h = Math.round(P.height * s);
  const oc = document.createElement('canvas'); oc.width = w; oc.height = h;
  const c = oc.getContext('2d', { willReadFrequently: true });
  const frames = [];
  for (let f = 0; f < P.length; f++) { c.setTransform(s, 0, 0, s, 0, 0); drawScene(c, P, poseAt(P, f), { frame: f }); frames.push(c.getImageData(0, 0, w, h).data); }
  return { w, h, frames };
}
async function exportGif(s) {
  $('shBody').querySelectorAll('button').forEach(b => b.disabled = true);
  msg(t('makingGif')); progress(0);
  await new Promise(r => setTimeout(r, 30));
  const { w, h, frames } = renderFrames(s);
  const bytes = await encodeGif(w, h, frames, Math.max(2, Math.round(100 / P.fps)), (i, n) => { progress(i / n); return new Promise(r => setTimeout(r)); });
  progress(null);
  const blob = new Blob([bytes], { type: 'image/gif' }), url = URL.createObjectURL(blob);
  $('out').innerHTML = ''; const img = new Image(); img.src = url; img.alt = 'Exported GIF preview'; $('out').append(img);
  msg(t('gifReady', { w, h, n: P.length, kb: (bytes.length / 1024).toFixed(0) }));
  const name = `${fileBase()}.gif`;
  saveButton(t('saveGif'), () => offer(name, blob, true));
  $('shBody').querySelectorAll('button').forEach(b => b.disabled = false);
}

async function exportVideo() {
  const oc = document.createElement('canvas'); oc.width = P.width; oc.height = P.height;
  if (!oc.captureStream || !window.MediaRecorder) { msg(t('noVideo')); return; }
  const types = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
  const type = types.find(t => MediaRecorder.isTypeSupported(t));
  if (!type) { msg(t('noVideo')); return; }
  $('shBody').querySelectorAll('button').forEach(b => b.disabled = true);
  const c = oc.getContext('2d'), stream = oc.captureStream(P.fps), rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 4e6 });
  const chunks = []; rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  const done = new Promise(r => rec.onstop = r);
  const total = P.length * 3;
  msg(t('recording')); progress(0);
  drawScene(c, P, poseAt(P, 0), { frame: 0 });
  rec.start();
  const start = performance.now();
  for (let i = 0; i < total; i++) {
    drawScene(c, P, poseAt(P, i % P.length), { frame: i % P.length }); progress(i / total);
    const wait = start + (i + 1) * 1000 / P.fps - performance.now();
    await new Promise(r => setTimeout(r, Math.max(0, wait)));
  }
  rec.stop(); await done; progress(null);
  const ext = type.startsWith('video/mp4') ? 'mp4' : 'webm';
  const blob = new Blob(chunks, { type: type.split(';')[0] });
  $('out').innerHTML = ''; const v = document.createElement('video'); v.src = URL.createObjectURL(blob); v.controls = true; v.loop = true; v.muted = true; v.playsInline = true; $('out').append(v);
  msg(t('vidReady', { ext: ext.toUpperCase(), kb: (blob.size / 1024).toFixed(0) }));
  saveButton(t('saveAs', { ext: ext.toUpperCase() }), () => offer(`${fileBase()}.${ext}`, blob));
  $('shBody').querySelectorAll('button').forEach(b => b.disabled = false);
}

function bake(p = P) {
  const ids = p.skeleton.bones.map(b => b.id);
  return { format: 'animator.baked/v1', name: p.name, fps: p.fps, width: p.width, height: p.height,
    channels: ['x', 'y', ...ids], frames: Array.from({ length: p.length }, (_, f) => { const q = poseAt(p, f); return [q.x, q.y, ...ids.map(i => q.r[i])].map(v => +v.toFixed(4)); }) };
}
function textOut(text, filename) {
  $('out').innerHTML = ''; const ta = document.createElement('textarea'); ta.readOnly = true; ta.value = text; ta.setAttribute('aria-label', 'Data'); $('out').append(ta);
  const row = document.createElement('div'); row.className = 'row'; $('out').append(row);
  const cp = document.createElement('button'); cp.textContent = t('copyBtn');
  cp.onclick = async () => { try { await navigator.clipboard.writeText(text); msg(t('copied')); } catch { ta.select(); msg(t('copyHand')); } };
  const sv = document.createElement('button'); sv.className = 'pri'; sv.textContent = t('saveFile'); sv.onclick = () => offer(filename, text);
  row.append(sv, cp);
}
function exportBake() { textOut(JSON.stringify(bake()), `${fileBase()}-poses.json`); msg(t('bakeMsg', { n: P.length, c: P.skeleton.bones.length + 2 })); }
function saveProject() { textOut(JSON.stringify(P, null, 1), `${fileBase()}.json`); msg(t('projMsg')); }
function copyProject() { saveProject(); }
$('openFile').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const p = JSON.parse(await f.text());
    if (p.format !== 'animator/v1' || !p.skeleton?.bones?.length || !Array.isArray(p.keys)) throw 0;
    p.skeleton.bones = sortBones(p.skeleton.bones); p.keys.sort((a, b) => a.frame - b.frame);
    load(p);
  } catch { msg(t('notProject')); }
});

// ---- objects: layer list, add menu, property panel ----
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const EYE = '<svg class="i" viewBox="0 0 24 24"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const EYE_OFF = '<svg class="i" viewBox="0 0 24 24"><path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3.2 3.9M6.6 6.6C3.8 8.4 2 12 2 12s4 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/></svg>';
const objName = o => o.name && o.name !== o.kind ? o.name : (o.kind === 'text' ? (o.text || t('kind.text')) : t('kind.' + o.kind));
function renderLayers() {
  const el = $('layers'); if (!el) return;
  const rows = [...P.objects].reverse().map(o => `<div class="lay${o.id === selObj ? ' on' : ''}${o.hidden ? ' off' : ''}" role="option" aria-selected="${o.id === selObj}" data-id="${o.id}"><i class="sw" style="background:${esc(o.color)}"></i><span>${esc(objName(o))}</span><button data-eye="${o.id}" aria-label="${t('hide')}">${o.hidden ? EYE_OFF : EYE}</button></div>`);
  const ch = `<div class="lay${!selObj ? ' on' : ''}${P.charHidden ? ' off' : ''}" role="option" aria-selected="${!selObj}" data-id=""><i class="sw" style="background:#1f7a8c"></i><span>${t('character')}</span><button data-eye="" aria-label="${t('hide')}">${P.charHidden ? EYE_OFF : EYE}</button></div>`;
  // the character sits between the objects behind it and those in front
  const front = rows.filter((_, i) => P.objects[P.objects.length - 1 - i].z >= 0), back = rows.filter((_, i) => P.objects[P.objects.length - 1 - i].z < 0);
  el.innerHTML = front.join('') + ch + back.join('');
  const o = curObj(), i = o ? P.objects.indexOf(o) : -1;
  $('objUp').disabled = !o || i === P.objects.length - 1; $('objDown').disabled = !o || i === 0; $('objDel').disabled = !o; $('objDup').disabled = !o;
}
$('layers').addEventListener('click', e => {
  const eye = e.target.closest('button[data-eye]');
  if (eye) { snapshot(); const id = eye.dataset.eye; if (!id) P.charHidden = !P.charHidden; else { const o = P.objects.find(x => x.id === id); o.hidden = !o.hidden; } changed(); return; }
  const row = e.target.closest('.lay'); if (!row) return;
  selObj = row.dataset.id || null; changed();
});
function addObject(kind, extra = {}) {
  snapshot();
  const O = OB(), n = P.objects.length, sky = ['sun', 'cloud', 'bird'].includes(kind), ground = ['tree', 'car', 'box'].includes(kind);
  const o = O.make(kind, Object.assign({ x: Math.round(P.width * (0.3 + (n % 5) * 0.1)), y: sky ? 90 : 200 }, extra));
  o.name = '';
  if (ground) o.base.y = O.FLOOR - O.half(o, ctx)[1];
  if (kind === 'sun' || kind === 'cloud' || kind === 'tree') o.z = -1;
  P.objects.push(o); selObj = o.id; closeSheet(); changed();
  return o;
}
$('addObj').onclick = () => { stop(); sheet(t('addObj'), OB().KINDS.map(k => ['obj:' + k, t('kind.' + k), t('kindSub.' + k)])); };
$('objDel').onclick = () => { const o = curObj(); if (!o) return; snapshot(); P.objects = P.objects.filter(x => x !== o); selObj = null; changed(); };
$('objDup').onclick = () => { const o = curObj(); if (!o) return; snapshot(); const c = clone(o); c.id = OB().make(o.kind).id; c.base.x += 30; c.base.y += 20; for (const p of ['x', 'y']) for (const k of c.tracks[p] || []) k.v += p === 'x' ? 30 : 20; P.objects.splice(P.objects.indexOf(o) + 1, 0, c); selObj = c.id; changed(); };
const reorder = d => { const o = curObj(); if (!o) return; const i = P.objects.indexOf(o), j = i + d; if (j < 0 || j >= P.objects.length) return; snapshot(); [P.objects[i], P.objects[j]] = [P.objects[j], P.objects[i]]; changed(); };
$('objUp').onclick = () => reorder(1); $('objDown').onclick = () => reorder(-1);

// pictures: scaled down so projects stay small
$('imgFile').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  const url = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(f); });
  const im = new Image(); im.src = url; await im.decode().catch(() => {});
  const k = Math.min(1, 1024 / Math.max(im.naturalWidth || 1, im.naturalHeight || 1)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
  c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
  const src = c.toDataURL(f.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.88), o = curObj();
  if (pendingImg === 'replace' && o && o.kind === 'image') { snapshot(); o.src = src; changed(); }
  else addObject('image', { src, size: Math.min(260, P.width * 0.4) });
  pendingImg = null;
});
let pendingImg = null;
$('oImg').onclick = () => { pendingImg = 'replace'; $('imgFile').click(); };

const PROP_IN = { x: 'oX', y: 'oY', rot: 'oRot', sx: 'oSx', sy: 'oSy', op: 'oOp' };
const toUI = (p, v) => p === 'sx' || p === 'sy' || p === 'op' ? Math.round(v * 100) : Math.round(v);
const fromUI = (p, v) => p === 'sx' || p === 'sy' || p === 'op' ? v / 100 : v;
function syncObjPanel() {
  const o = curObj();
  $('objPanel').hidden = !o; $('charPanel').hidden = !!o;
  if (!o) return;
  const st = OB().stateAt(o, frame);
  for (const p in PROP_IN) { const el = $(PROP_IN[p]); if (document.activeElement !== el) el.value = toUI(p, st[p]); }
  for (const b of document.querySelectorAll('.kb')) {
    const ks = o.tracks[b.dataset.p] || [], on = ks.some(k => k.f === frame);
    b.classList.toggle('on', on); b.classList.toggle('has', ks.length > 0 && !on);
    b.title = b.ariaLabel = on ? t('keyDel') : t('keyAdd');
  }
  if (document.activeElement !== $('oName')) $('oName').value = objName(o);
  $('oColor').value = /^#[0-9a-f]{6}$/i.test(o.color) ? o.color : '#ff4f2e';
  $('oFront').setAttribute('aria-pressed', o.z >= 0); $('oFront').textContent = o.z >= 0 ? t('front') : t('behind');
  $('oTextRow').hidden = o.kind !== 'text' && o.kind !== 'thing'; if ((o.kind === 'text' || o.kind === 'thing') && document.activeElement !== $('oText')) $('oText').value = o.text || '';
  $('oImgRow').hidden = o.kind !== 'image';
}
for (const p in PROP_IN) $(PROP_IN[p]).addEventListener('change', e => {
  const o = curObj(); if (!o || e.target.value === '') return; snapshot();
  let v = fromUI(p, +e.target.value); if (p === 'op') v = Math.max(0, Math.min(1, v));
  OB().setProp(o, p, frame, v); changed();
});
document.querySelector('.props').addEventListener('click', e => {
  const b = e.target.closest('.kb'), o = curObj(); if (!b || !o) return;
  const p = b.dataset.p, ks = o.tracks[p] || []; snapshot();
  if (ks.some(k => k.f === frame)) { const v = OB().valueAt(o, p, frame); o.tracks[p] = ks.filter(k => k.f !== frame); if (!o.tracks[p].length) { delete o.tracks[p]; o.base[p] = v; } }
  else OB().setKey(o, p, frame, OB().valueAt(o, p, frame));
  changed();
});
$('oName').addEventListener('change', e => { const o = curObj(); if (!o) return; snapshot(); o.name = e.target.value.trim(); changed(); });
$('oText').addEventListener('input', e => { const o = curObj(); if (!o) return; o.text = e.target.value; draw(); renderLayers(); });
$('oText').addEventListener('focus', () => snapshot());
$('oColor').addEventListener('input', e => { const o = curObj(); if (!o) return; o.color = e.target.value; draw(); renderLayers(); });
$('oColor').addEventListener('focus', () => snapshot());
$('oFront').onclick = () => { const o = curObj(); if (!o) return; snapshot(); o.z = o.z >= 0 ? -1 : 1; changed(); };
function fillMotions() { $('oMotion').innerHTML = OB().MOTIONS.map(m => `<option value="${m}">${t('mot.' + m)}</option>`).join(''); }
$('oApply').onclick = () => {
  const o = curObj(); if (!o) return; snapshot();
  const end = OB().applyMotion(o, $('oMotion').value, { start: frame, fps: P.fps, width: P.width, ctx });
  if (end + 1 > P.length) P.length = Math.min(600, end + 1);
  changed(true); play();
};
$('oClear').onclick = () => { const o = curObj(); if (!o) return; snapshot(); const st = OB().stateAt(o, frame); o.tracks = {}; Object.assign(o.base, st); changed(); };
function fillBg() { $('bgKind').innerHTML = OB().BGS.map(b => `<option value="${b}">${t('bg.' + b)}</option>`).join(''); }
$('bgKind').addEventListener('change', e => { snapshot(); P.bgKind = e.target.value; changed(); });

// ---- local words for the character motion parser ----
// The model's parser reads English words; these local words are mapped to them first.
const AI_LOCAL = {
  walk: 'idz idzie idziesz chodz chodzi chodzenie spacer spaceruje marsz maszeruje krok kroki marche marcher marchez promenade geh gehe gehen geht spazieren',
  run: 'biegnij biegnie bieg biega bieganie biegiem cours courir court courez course renn renne rennen rennt lauf laufe laufen lauft',
  jump: 'skacz skacze skok skoki podskok podskakuje skoczy saute sauter sautez saut bondit spring springe springen springt hupf hupfen',
  wave: 'machaj macha pomachaj pomacha czesc hej siema salue saluer coucou bonjour salut wink winke winken winkt hallo tschuss',
  kick: 'kopnij kopie kopniak kop kopnie pied tritt treten tritt',
  punch: 'uderz uderza cios ciosy boks walcz walczy frappe frapper poing boxe schlag schlage schlagen boxen',
  squat: 'przysiad przysiady przykucnij kucnij kuca accroupi accroupis accroupir hocke hocken kniebeuge ducken',
  bow: 'uklon uklonsie klania klaniaj poklon dziekuje reverence incline merci verbeug verbeuge verbeugen verbeugung danke',
  cheer: 'ciesz cieszy radosc hura wygrana zwyciestwo swietuj celebre celebrer hourra victoire jubel jubeln jubelt feiern sieg',
  dance: 'tancz tanczy taniec danse danser dansez tanz tanze tanzen tanzt',
  idle: 'stoj stoi czekaj czeka odpoczywa attends attendre debout steh stehe stehen warte warten',
  then: 'potem nastepnie i a puis ensuite et dann danach und',
  fast: 'szybko szybki szybciej vite rapide rapidement schnell',
  slow: 'wolno powoli wolny lent lentement langsam',
  big: 'wysoko mocno duzy wysoki haut fort grand hoch gross stark',
  small: 'lekko nisko maly delikatnie petit doucement bas klein leicht sanft'
};
const AI_MAP = {}; for (const k in AI_LOCAL) for (const w of AI_LOCAL[k].split(' ')) AI_MAP[w] = k;
const aiNorm = s => String(s).toLowerCase().replace(/ł/g, 'l').replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function aiWords(s) {
  const own = {};   // the move names shown on the buttons, in the current language
  for (const l of window.Animator.ai.labels) own[aiNorm(t('move.' + l))] = l;
  for (const m of ['fast', 'slow', 'big', 'small']) own[aiNorm(t('mod.' + m))] = m;
  return aiNorm(s).split(/[^a-z]+/).filter(Boolean).map(w => own[w] || AI_MAP[w] || w).join(' ');
}
// ---- AI sheet: write what should happen; the self-trained models build and animate the scene ----
let aiStage = true, aiMode = 'replace', aiText = '';

function openAI() {
  stop();
  sheet(t('aiTitle'), []);
  const ex = [1, 2, 3, 4, 5].map(i => t('aiEx' + i));
  $('shBody').innerHTML = `<div id="aiBox">
    <textarea id="aiPrompt" aria-label="${t('aiTitle')}" placeholder="${esc(t('aiPh'))}"></textarea>
    <p class="note">${t('aiTry')}</p>
    <div class="chips">${ex.map(s => `<button data-ex="${esc(s)}">${esc(s)}</button>`).join('')}</div>
    <div class="row"><select id="aiMode" aria-label="${t('aiWhere')}"><option value="replace">${t('aiReplace')}</option><option value="add">${t('aiAdd')}</option></select>
      <button id="aiStage" aria-pressed="${aiStage}" title="${t('aiStageT')}">${t('aiStage')}</button></div>
    <button id="aiGo" class="pri">${t('aiGo')}</button>
    <p class="note">${t('aiNote')}</p></div>`;
  const pr = $('aiPrompt'); pr.value = aiText; $('aiMode').value = aiMode;
  pr.addEventListener('input', () => { aiText = pr.value; });
  pr.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); runAI(); } });
  $('aiBox').addEventListener('click', e => { const b = e.target.closest('button[data-ex]'); if (!b) return; pr.value = aiText = b.dataset.ex; pr.focus(); });
  $('aiMode').onchange = e => { aiMode = e.target.value; };
  $('aiStage').onclick = e => { aiStage = !aiStage; e.currentTarget.setAttribute('aria-pressed', aiStage); };
  $('aiGo').onclick = runAI;
  setTimeout(() => pr.focus(), 50);
}

function readScene(text) {
  let sc = null;
  try { if (window.AnimatorSceneAI) sc = window.AnimatorSceneAI.parse(text); } catch (e) { console.warn('Scene AI failed', e); }
  if (!sc) sc = OB().readSentence(text);      // the trained model is missing: simple word reader
  const ai = window.Animator.ai;
  if (!sc.objects?.length && !sc.background && !sc.unknown?.length && ai) {      // plain move words for the character ("walk then jump")
    const parts = ai.parse(aiWords(text));
    if (parts.length) sc = { background: null, unknown: [], objects: [{ kind: 'character', motions: parts.map(p => ({ type: p.label, speed: p.speed > 1 ? 'fast' : p.speed < 1 ? 'slow' : 'normal' })) }] };
  }
  return sc;
}

function runAI() {
  const text = $('aiPrompt').value.trim(); if (!text) return;
  const sc = readScene(text);
  if (!sc.objects?.length && !sc.background) { msg(sc.unknown?.length ? t('aiUnknown', { w: sc.unknown.join(', ') }) + ' ' + t('aiNone2') : t('aiNone2')); return; }
  const r = buildScene(sc, aiMode === 'add');
  if (r === 'long') { msg(t('aiLong')); return; }
  closeSheet(); play();
  if (sc.unknown?.length) toast(t('aiUnknown', { w: sc.unknown.slice(0, 6).join(', ') }));
}

const SKY = ['sun', 'cloud', 'bird'], GROUND = ['tree', 'car', 'box'];
function buildScene(sc, add) {
  const O = OB(), ai = window.Animator.ai, before = JSON.stringify(P);
  snapshot();
  const start = add ? P.length : 0, objs = sc.objects || [];
  const chars = objs.filter(o => o.kind === 'character'), others = objs.filter(o => o.kind !== 'character');
  if (!add) { P.objects = []; P.loop = false; P.charHidden = !chars.length; P.bgKind = 'plain'; }
  else if (chars.length) P.charHidden = false;
  if (sc.background) {
    if (sc.background.kind === 'color' || !O.BGS.includes(sc.background.kind)) { P.bgKind = 'plain'; if (sc.background.color) P.background = sc.background.color; }
    else P.bgKind = sc.background.kind;
  }
  let end = start;
  if (chars.length && ai) {
    const ms = chars[0].motions.filter(m => ai.labels.includes(m.type));
    const words = ms.map(m => (m.speed === 'fast' ? 'fast ' : m.speed === 'slow' ? 'slow ' : '') + m.type).join(' then ') || 'idle';
    const last = add && P.keys.length ? P.keys[P.keys.length - 1] : null;
    const g = ai.generateKeys(words, { startFrame: start + (last ? 6 : 0), x: last ? last.pose.x : (others.length ? 140 : 220), stage: aiStage ? P.width : 0 });
    if (!g.error) {
      if (add) P.keys.push(...g.keys); else P.keys = g.keys;
      sortKeys(); P.fps = g.fps; end = Math.max(end, g.length);
    }
  }
  const fps = P.fps || 12, list = [];
  for (const d of others) for (let c = 0; c < Math.min(10, d.count || 1); c++) list.push([d, c]);
  list.forEach(([d, c], i) => {
    const kind = O.KINDS.includes(d.kind) || d.kind === 'thing' ? d.kind : 'ball';
    const size = (O.SIZES[kind] || 80) * (d.size === 'big' ? 1.5 : d.size === 'small' ? 0.6 : 1);
    const x = Math.round(P.width * (i + 1 + (chars.length ? 0.6 : 0)) / (list.length + 1 + (chars.length ? 0.6 : 0)));
    const o = O.make(kind, { x, y: 200, size, color: d.color, text: kind === 'thing' ? d.name : d.text });
    if (kind === 'thing') { o.emoji = d.emoji || null; o.name = d.name || ''; if (!d.color) o.color = '#9775fa'; }
    if (kind !== 'thing') o.name = '';
    const mt = (d.motions || []).filter(m => O.MOTIONS.includes(m.type) || (kind === 'thing' && O.ACTS.includes(m.type)));
    const drops = mt.some(m => m.type === 'bounce' || m.type === 'fall');
    if (SKY.includes(kind)) o.base.y = kind === 'sun' ? 80 : 70 + (i % 3) * 30;
    else if (drops) o.base.y = 90;
    else if (kind === 'fish') o.base.y = 240;
    else if (kind === 'text') o.base.y = 110;
    else o.base.y = O.FLOOR - O.half(o, ctx)[1];
    if (kind === 'sun' || kind === 'cloud' || kind === 'tree') o.z = -1;
    if (kind === 'car' && !mt.length) mt.push({ type: 'move', dir: 'right' });
    if (kind === 'ball' && !mt.length) mt.push({ type: 'bounce' });
    // things that travel start on the side they leave from
    let dir = mt.find(m => ['move', 'roll', 'fly', 'walk', 'run'].includes(m.type) || (m.type === 'bounce' && m.dir))?.dir;
    if (!dir && kind === 'thing' && mt.some(m => m.type === 'walk' || m.type === 'run')) { dir = 'right'; mt.forEach(m => { if ((m.type === 'walk' || m.type === 'run') && !m.dir) m.dir = 'right'; }); }
    if (dir === 'right') o.base.x = Math.round(P.width * 0.15 + c * 20); else if (dir === 'left') o.base.x = Math.round(P.width * 0.85 - c * 20);
    if (kind === 'car' || kind === 'fish') o.base.sx = dir === 'left' ? -1 : 1;
    if (kind === 'thing' && o.emoji && dir === 'right') o.base.sx = -1;   // emoji animals face left: turn them to walk right
    if (c && !SKY.includes(kind) && !GROUND.includes(kind)) o.base.y += (c % 2 ? 1 : -1) * Math.ceil(c / 2) * 45;
    if (dir === 'right') o.base.x -= c * 40; else if (dir === 'left') o.base.x += c * 40;
    P.objects.push(o);
    let f = start + c * Math.round(fps * 0.25);
    for (const m of mt) f = O.applyMotion(o, m.type, { start: f, fps, width: P.width, ctx, speed: m.speed, dir: m.dir, times: m.times, height: m.height === 'high' ? 210 : m.height === 'low' ? 70 : undefined });
    end = Math.max(end, f);
  });
  const len = Math.max(end + Math.round(fps * 0.5), start + fps * 2, add ? P.length : 0);
  if (len > 600) { P = fixProject(JSON.parse(before)); undoS.pop(); return 'long'; }
  P.length = len; frame = start;
  selObj = P.objects.length && !chars.length ? P.objects[P.objects.length - 1].id : null;
  changed(true);
}

let toastT;
function toast(text) {
  let el = $('toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.setAttribute('role', 'status'); document.body.append(el); }
  el.textContent = text; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 6000);
}
$('aiBtn').onclick = openAI;

// ---- plugin API for the self-trained in-betweener (step 4) ----
window.Animator = {
  format: 'animator/v1',
  registerInbetween(name, fn) { plugins[name] = fn; fillEase(); renderTimeline(); draw(); },
  get project() { return clone(P); },
  poseAt: f => poseAt(P, f), fk: q => fk(P, q), bake: () => bake(), lerpPose, redraw: () => draw()
};

// ---- boot ----
function start(saved) {
  let p = saved?.p;
  if (!p) try { p = JSON.parse(localStorage.getItem('animator.project.v1')); } catch {}
  P = fixProject(p && p.format === 'animator/v1' ? p : sampleProject());
  frame = Math.min(saved?.frame ?? 0, P.length - 1);
  fillEase(); fillBg(); fillMotions(); syncFields(); changed();
  new ResizeObserver(fit).observe($('stage'));
  window.claude?.hot?.snapshot?.(() => ({ p: P, frame }));
  window.I18N?.onChange(() => { fillEase(); fillBg(); fillMotions(); syncFields(); changed(); closeSheet(); $('play').setAttribute('aria-label', playing ? t('pause') : t('play')); });
}
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
}
