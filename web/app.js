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
  const p = { format: 'animator/v1', name: t('untitled'), objects: [], charGone: true, charHidden: true, width: 640, height: 480, fps: 12, length: 24, loop: false, background: '#fbf7ef', skeleton: { bones: sortBones(defaultBones()) }, keys: [] };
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
  const O = window.AnimObjects, f = opts.frame ?? frame, objs = (p.objects || []).filter(o => !o.d3);
  if (p.space === '3d' && v3) { const m = ctx.getTransform(); ctx.drawImage(v3.renderTo(f, Math.round(p.width * m.a), Math.round(p.height * m.d)), 0, 0, p.width, p.height); return {}; }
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
let v3 = null;
const is3 = () => !!P && P.space === '3d';
const vis = () => P.objects.filter(o => !!o.d3 === is3());
const objs2 = () => P.objects.filter(o => !o.d3);
const curObj = () => selObj && (P.objects || []).find(o => o.id === selObj);
function fixProject(p) { p.objects = p.objects || []; p.space = p.space === '3d' ? '3d' : '2d'; p.bgKind = p.bgKind || 'plain'; p.charHidden = !!p.charHidden; p.charGone = !!p.charGone; if (p.charGone) p.charHidden = true; return p; }
const undoS = [], redoS = [];
const cv = $('cv'), ctx = cv.getContext('2d');
let scale = 1;

function keyAt(f) { return P.keys.find(k => k.frame === f); }
function sortKeys() { P.keys.sort((a, b) => a.frame - b.frame); }
function snapshot() { undoS.push(JSON.stringify(P)); if (undoS.length > 80) undoS.shift(); redoS.length = 0; }
function restore(from, to) { if (!from.length) return; to.push(JSON.stringify(P)); P = fixProject(JSON.parse(from.pop())); if (selObj && !curObj()) selObj = null; syncSpace(); changed(true); }
function setPoseAt(f, pose) {
  const k = keyAt(f);
  if (k) k.pose = pose;
  else { P.keys.push({ frame: f, ease: prevEase(f), pose }); sortKeys(); }
}
function prevEase(f) { let e = 'smooth'; for (const k of P.keys) if (k.frame < f) e = k.ease; return e; }

let saveT;
function changed(all) {
  if (all) syncFields();
  renderTimeline(); draw(); syncSel(); renderLayers(); updateStatus();
  clearTimeout(saveT);
  saveT = setTimeout(() => { try { localStorage.setItem('animator.project.v1', JSON.stringify(P)); } catch (e) {} }, 300);
}

// ---- canvas sizing & render ----
function fit() {
  if (is3()) { v3?.resize(); return; }
  const b = viewBase(), dpr = window.devicePixelRatio || 1;
  const w = Math.round(b.r.width * dpr), h = Math.round(b.r.height * dpr);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  view.k = b.k; view.ox = b.ox + view.x; view.oy = b.oy + view.y; view.dpr = dpr;
  scale = b.k * dpr;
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
  if (is3()) { v3?.render(); return; }
  const d = view.dpr, k = view.k;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.setTransform(d * k, 0, 0, d * k, d * view.ox, d * view.oy);
  drawGrid(d, k);
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 24 * d; ctx.shadowOffsetY = 6 * d; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, P.width, P.height); ctx.restore();
  const pose = poseAt(P, frame);
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, P.width, P.height); ctx.clip();
  W = drawScene(ctx, P, pose, { onion: onionPoses() });
  ctx.restore();
  // whatever sits outside the camera stays visible, faded, so it can still be edited (like Blender)
  ctx.save(); ctx.beginPath(); ctx.rect(-1e5, -1e5, 2e5, 2e5); ctx.rect(0, 0, P.width, P.height); ctx.clip('evenodd'); ctx.globalAlpha = 0.35;
  for (const o of objs2()) OB().drawObj(ctx, o, OB().stateAt(o, frame));
  if (!P.charHidden) drawFigure(ctx, P, pose);
  ctx.restore();
  ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 1 / k; ctx.strokeRect(0, 0, P.width, P.height);
  if (playing) return;
  if (modal) {
    const hint = t('modal.' + modal.mode) + (modal.axis ? ' · ' + modal.axis.toUpperCase() : '') + ' · ' + t('modalHelp');
    ctx.save(); ctx.setTransform(d, 0, 0, d, 0, 0); ctx.font = '700 13px Manrope, sans-serif';
    const w = ctx.measureText(hint).width + 20; ctx.fillStyle = 'rgba(20,20,26,.85)'; ctx.beginPath(); ctx.roundRect(10, cv.height / d - 40, w, 30, 8); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.fillText(hint, 20, cv.height / d - 25); ctx.restore();
  }
  // handles
  const hs = 1 / (scale / (window.devicePixelRatio || 1));
  const o = curObj();
  if (o) {
    const fr = OB().frameOf(ctx, o, OB().stateAt(o, frame)), c = fr.corners;
    ctx.strokeStyle = '#ffa028'; ctx.lineWidth = 2 * hs; ctx.setLineDash([6 * hs, 4 * hs]);
    ctx.beginPath(); c.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);
    const top = [(c[0][0] + c[1][0]) / 2, (c[0][1] + c[1][1]) / 2];
    ctx.beginPath(); ctx.moveTo(top[0], top[1]); ctx.lineTo(fr.rot[0], fr.rot[1]); ctx.stroke();
    for (const [x, y, sq] of [[fr.rot[0], fr.rot[1], 0], [fr.scale[0], fr.scale[1], 1]]) {
      ctx.beginPath(); sq ? ctx.rect(x - 7 * hs, y - 7 * hs, 14 * hs, 14 * hs) : ctx.arc(x, y, 8 * hs, 0, TAU);
      ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = '#ffa028'; ctx.lineWidth = 3 * hs; ctx.stroke();
    }
  }
  if (!o && !P.charHidden) for (const b of P.skeleton.bones) {
    const w = W[b.id], isSel = b.id === sel;
    if (b.id === 'hips') {
      const s = (isSel ? 10 : 8) * hs;
      ctx.fillStyle = isSel ? '#ffa028' : '#fff'; ctx.strokeStyle = '#15151a'; ctx.lineWidth = 2 * hs;
      ctx.fillRect(w.x0 - s, w.y0 - s, s * 2, s * 2); ctx.strokeRect(w.x0 - s, w.y0 - s, s * 2, s * 2);
      continue;
    }
    if (!b.len) continue;
    ctx.beginPath(); ctx.arc(w.x1, w.y1, (isSel ? 9 : 6) * hs, 0, TAU);
    ctx.fillStyle = isSel ? '#ffa028' : '#fff'; ctx.fill();
    ctx.lineWidth = 2 * hs; ctx.strokeStyle = '#15151a'; ctx.stroke();
  }
  drawSketch(hs);
  // Blender-style overlay text: (frame) object · key state
  const kf = curKeys().some(k => k.frame === frame), on = curObj();
  const label = `(${frame + 1}) ${on ? objName(on) : P.charGone ? P.name || '' : t('character')} · ${kf ? t('keyframe') : t('inbetween')}`;
  ctx.save(); ctx.setTransform(d, 0, 0, d, 0, 0); ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = kf ? '#ffbe33' : '#e6e6e6'; ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowBlur = 3;
  ctx.fillText(label, 10, ($('vpHdr')?.offsetHeight || 0) + 20);
  if (!objs2().length && P.charGone && !sketch) { ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.font = '600 14px "Segoe UI", system-ui, sans-serif'; ctx.shadowBlur = 0; ctx.fillStyle = '#6b6a72'; ctx.fillText(t('emptyHint'), view.ox + P.width * k / 2, view.oy + P.height * k / 2); }
  ctx.restore();
}

// ---- pointer editing ----
function toProj(e) {
  const r = cv.getBoundingClientRect();
  return { x: (e.clientX - r.left - view.ox) / view.k, y: (e.clientY - r.top - view.oy) / view.k, k: 1 / view.k };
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
  const objs = objs2().filter(o => front ? o.z >= 0 : o.z < 0);
  for (let i = objs.length - 1; i >= 0; i--) if (OB().hitObj(ctx, objs[i], OB().stateAt(objs[i], frame), pt.x, pt.y, 6 * pt.k)) return objs[i];
  return null;
}
cv.addEventListener('pointerdown', e => {
  if (playing) stop();
  const pt = toProj(e), o = curObj();
  if (o) {   // rotate / scale handles of the selected object
    const st = OB().stateAt(o, frame), fr = OB().frameOf(ctx, o, st), near = ([x, y]) => (x - pt.x) ** 2 + (y - pt.y) ** 2 < (18 * pt.k) ** 2;
    const mode = near(fr.rot) ? 'rot' : near(fr.scale) ? 'scale' : null;
    const c = OB().worldPoint(o, frame);
    if (mode) { snapshot(); drag = { obj: o, mode, st, c, last: pt, d0: Math.hypot(pt.x - c.x, pt.y - c.y) || 1, a0: Math.atan2(pt.y - c.y, pt.x - c.x) }; cv.setPointerCapture(e.pointerId); return; }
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
    if (drag.mode === 'move') { const d = O.toLocalDelta(o, frame, pt.x - drag.last.x, pt.y - drag.last.y); O.setProp(o, 'x', frame, Math.round(st.x + d.x)); O.setProp(o, 'y', frame, Math.round(st.y + d.y)); }
    else if (drag.mode === 'rot') { let a = (Math.atan2(pt.y - drag.c.y, pt.x - drag.c.x) - drag.a0) * 180 / PI; if (e.shiftKey) a = Math.round(a / 15) * 15; O.setProp(o, 'rot', frame, Math.round(st.rot + a)); }
    else { const k = Math.max(0.05, Math.hypot(pt.x - drag.c.x, pt.y - drag.c.y) / drag.d0); O.setProp(o, 'sx', frame, +(st.sx * k).toFixed(3)); O.setProp(o, 'sy', frame, +(st.sy * k).toFixed(3)); }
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

// ---- Blender-style editing: viewport zoom/pan, Dope Sheet, Graph Editor, G/R/S shortcuts ----
const view = { z: 1, x: 0, y: 0, k: 1, ox: 0, oy: 0, dpr: 1 };
function viewBase() {
  const r = $('stage').getBoundingClientRect();
  const top = 32, h = r.height - top;   // fixed, so the view does not jump when the header changes
  const ch = $('aiChat'), cw = ch && !ch.hidden && r.width > 760 ? ch.offsetWidth : 0, w = r.width - cw;   // the open AI chat takes the right side
  const s0 = Math.max(0.05, Math.min((w - 24) / P.width, (h - 24) / P.height));
  const k = s0 * view.z;
  return { r, k, ox: (w - P.width * k) / 2, oy: top + (h - P.height * k) / 2 };
}
function zoomAt(mx, my, factor) {
  const b = viewBase(), ox = b.ox + view.x, oy = b.oy + view.y;
  const px = (mx - ox) / b.k, py = (my - oy) / b.k;
  view.z = Math.max(0.2, Math.min(10, view.z * factor));
  const nb = viewBase();
  view.x = mx - px * nb.k - nb.ox; view.y = my - py * nb.k - nb.oy;
  fit();
}
const resetView = () => { view.z = 1; view.x = 0; view.y = 0; fit(); };
$('stage').addEventListener('wheel', e => {
  e.preventDefault();
  const r = $('stage').getBoundingClientRect();
  if (e.shiftKey && !e.ctrlKey) { view.x -= e.deltaY; fit(); return; }
  zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)));
}, { passive: false });
$('zIn').onclick = () => { const r = $('stage').getBoundingClientRect(); zoomAt(r.width / 2, r.height / 2, 1.25); };
$('zOut').onclick = () => { const r = $('stage').getBoundingClientRect(); zoomAt(r.width / 2, r.height / 2, 0.8); };
$('zFit').onclick = resetView;
// pan with the middle mouse button, or with two fingers (pinch zooms)
let pan = null; const touches = new Map();
cv.addEventListener('pointerdown', e => {
  if (e.pointerType === 'touch') touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (e.button === 1 || touches.size === 2) {
    e.preventDefault(); e.stopImmediatePropagation(); drag = null;
    const pts = [...touches.values()];
    pan = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, d: pts.length === 2 ? Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) : 0, z: view.z };
    cv.setPointerCapture(e.pointerId);
  }
}, true);
cv.addEventListener('pointermove', e => {
  if (e.pointerType === 'touch' && touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (!pan) return;
  e.stopImmediatePropagation();
  if (touches.size === 2) {
    const [a, b] = [...touches.values()], r = $('stage').getBoundingClientRect(), d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pan.d) zoomAt((a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top, (pan.z * d / pan.d) / view.z);
  } else { view.x = pan.vx + e.clientX - pan.x; view.y = pan.vy + e.clientY - pan.y; fit(); }
}, true);
const endPan = e => { touches.delete(e.pointerId); if (pan && touches.size < 2) pan = null; };
cv.addEventListener('pointerup', endPan, true); cv.addEventListener('pointercancel', endPan, true);
cv.addEventListener('auxclick', e => e.preventDefault());

// ---- modal transform: G move, R rotate, S scale (X/Y lock the axis, click or Enter confirms, Esc cancels) ----
let modal = null, mouse = { x: 0, y: 0 };
cv.addEventListener('pointermove', e => { mouse = toProj(e); if (modal) { modalMove(mouse); } });
function startModal(mode) {
  const o = curObj();
  if (!o && (P.charHidden || mode !== 'move')) return;
  snapshot();
  modal = { mode, obj: o, st: o ? OB().stateAt(o, frame) : null, pose: o ? null : poseAt(P, frame), start: { ...mouse }, axis: null, before: undoS[undoS.length - 1] };
  draw();
}
function modalMove(pt) {
  const m = modal, O = OB();
  if (m.obj) {
    const o = m.obj, st = m.st, c = O.worldPoint ? O.worldPoint(o, frame, 0, 0) : { x: st.x, y: st.y };
    if (m.mode === 'move') {
      let dx = pt.x - m.start.x, dy = pt.y - m.start.y; if (m.axis === 'x') dy = 0; if (m.axis === 'y') dx = 0;
      const d = O.toLocalDelta ? O.toLocalDelta(o, frame, dx, dy) : { x: dx, y: dy };
      O.setProp(o, 'x', frame, Math.round(st.x + d.x)); O.setProp(o, 'y', frame, Math.round(st.y + d.y));
    } else if (m.mode === 'rot') {
      const a = (Math.atan2(pt.y - c.y, pt.x - c.x) - Math.atan2(m.start.y - c.y, m.start.x - c.x)) * 180 / PI;
      O.setProp(o, 'rot', frame, Math.round(st.rot + a));
    } else {
      const k = Math.max(0.02, Math.hypot(pt.x - c.x, pt.y - c.y) / (Math.hypot(m.start.x - c.x, m.start.y - c.y) || 1));
      if (m.axis !== 'y') O.setProp(o, 'sx', frame, +(st.sx * k).toFixed(3));
      if (m.axis !== 'x') O.setProp(o, 'sy', frame, +(st.sy * k).toFixed(3));
    }
  } else {
    const q = clone(m.pose); let dx = pt.x - m.start.x, dy = pt.y - m.start.y; if (m.axis === 'x') dy = 0; if (m.axis === 'y') dx = 0;
    q.x += dx; q.y += dy; setPoseAt(frame, q);
  }
  changed();
}
function endModal(ok) {
  if (!modal) return;
  if (!ok) { P = fixProject(JSON.parse(undoS.pop())); }
  modal = null; changed(true);
}
cv.addEventListener('pointerdown', e => { if (!modal) return; e.preventDefault(); e.stopImmediatePropagation(); endModal(e.button !== 2); }, true);
cv.addEventListener('contextmenu', e => { if (modal) e.preventDefault(); });

// ---- Dope Sheet and Graph Editor (one canvas under the play controls) ----
const DS = { fw: 18, sx: 0, sy: 0, sel: new Set(), drag: null, mode: 'dope', box: null };
const RULER = 22, ROWH = 26;
const dcv = $('dope'), dctx = dcv.getContext('2d');
const nameW = () => Math.min(150, Math.max(90, dcv.clientWidth * 0.22));
// theme colours as canvas can read them (CSS light-dark() resolved through a hidden probe)
const probe = document.createElement('i'); probe.style.display = 'none'; document.body.append(probe);
const cssCache = {}; let cssT = 0;
const css = v => { const now = performance.now(); if (now - cssT > 1000) { for (const k in cssCache) delete cssCache[k]; cssT = now; } if (!cssCache[v]) { probe.style.color = `var(${v})`; cssCache[v] = getComputedStyle(probe).color || '#888'; } return cssCache[v]; };
function dsRows() {
  const rows = [{ id: '*', name: t('dsSummary'), frames: [] }];
  const all = new Set();
  if (!is3() && !P.charGone && (!P.charHidden || P.keys.length > 1)) { const fr = P.keys.map(k => k.frame); fr.forEach(f => all.add(f)); rows.push({ id: '', name: t('character'), frames: fr, color: '#1f7a8c' }); }
  for (const o of [...vis()].reverse()) { const fr = OB().keyFrames(o); fr.forEach(f => all.add(f)); rows.push({ id: o.id, name: objName(o), frames: fr, color: o.color }); }
  rows[0].frames = [...all].sort((a, b) => a - b);
  return rows;
}
const fx = f => nameW() + f * DS.fw + DS.fw / 2 - DS.sx;
const xf = x => Math.round((x - nameW() + DS.sx - DS.fw / 2) / DS.fw);
function dsSize() {
  const rows = dsRows().length, big = document.body.classList.contains('ws-anim'), h = big ? Math.max(260, Math.round(innerHeight * 0.42)) : DS.mode === 'graph' ? 230 : Math.max(84, Math.min(240, RULER + rows * ROWH + 6));
  const dpr = window.devicePixelRatio || 1, w = dcv.clientWidth || 300;
  if (dcv.height !== Math.round(h * dpr) || dcv.width !== Math.round(w * dpr)) { dcv.style.height = h + 'px'; dcv.width = Math.round(w * dpr); dcv.height = Math.round(h * dpr); }
  return { w, h, dpr };
}
function clampScroll(w) { const max = Math.max(0, P.length * DS.fw - (w - nameW()) + 40); DS.sx = Math.max(0, Math.min(max, DS.sx)); }
function drawDope() {
  const { w, h, dpr } = dsSize(), c = dctx, NW = nameW();
  clampScroll(w);
  c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
  const ink = css('--ink'), mute = css('--mute'), chip = css('--chip'), line = css('--line'), panel = css('--panel');
  c.font = '600 11px "Segoe UI", system-ui, sans-serif'; c.textBaseline = 'middle';
  // frame stripes and the end of the animation
  const f0 = Math.max(0, xf(NW) - 1), f1 = Math.min(P.length + 40, xf(w) + 1);
  for (let f = f0; f <= f1; f++) {
    const x = fx(f) - DS.fw / 2;
    if (f >= P.length) { c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(x, RULER, DS.fw + 1, h); continue; }
    if (Math.floor(f / 5) % 2) { c.fillStyle = 'rgba(255,255,255,.04)'; c.fillRect(x, RULER, DS.fw, h); }
  }
  if (DS.mode === 'graph') drawGraph(c, w, h); else drawKeysRows(c, w, h);
  // ruler
  c.fillStyle = panel; c.fillRect(NW, 0, w - NW, RULER); c.fillStyle = line; c.fillRect(NW, RULER - 1, w - NW, 1);
  const step = DS.fw >= 14 ? 5 : DS.fw >= 7 ? 10 : 20;
  c.fillStyle = mute; c.textAlign = 'center';
  for (let f = f0; f <= Math.min(f1, P.length - 1); f++) if ((f + 1) % step === 0 || f === 0) c.fillText(String(f + 1), fx(f), RULER / 2);
  // playhead
  const px = fx(frame);
  if (px > NW - 2) {
    c.fillStyle = '#4772b3'; c.fillRect(px - 1, RULER, 2, h);
    const lbl = String(frame + 1), lw = c.measureText(lbl).width + 10;
    c.beginPath(); c.roundRect(px - lw / 2, 2, lw, RULER - 5, 5); c.fill(); c.fillStyle = '#fff'; c.fillText(lbl, px, RULER / 2);
  }
  // names column
  c.fillStyle = panel; c.fillRect(0, 0, NW, h); c.fillStyle = line; c.fillRect(NW - 1, 0, 1, h);
  c.textAlign = 'left'; c.fillStyle = mute;
  c.fillText(DS.mode === 'graph' ? t('graph') : t('dope'), 8, RULER / 2);
  if (DS.mode === 'graph') drawGraphNames(c, NW, h); else drawRowNames(c, NW, h);
  if (DS.box) { const b = DS.box; c.strokeStyle = '#ffa028'; c.setLineDash([4, 3]); c.strokeRect(Math.min(b.x0, b.x1), Math.min(b.y0, b.y1), Math.abs(b.x1 - b.x0), Math.abs(b.y1 - b.y0)); c.setLineDash([]); }
}
function diamond(c, x, y, r, fill, stroke) { c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r, y); c.lineTo(x, y + r); c.lineTo(x - r, y); c.closePath(); c.fillStyle = fill; c.fill(); if (stroke) { c.strokeStyle = stroke; c.lineWidth = 1.5; c.stroke(); } }
function drawKeysRows(c, w, h) {
  const rows = dsRows(), d = DS.drag && DS.drag.kind === 'move' ? DS.drag.d : 0;
  rows.forEach((r, i) => {
    const y = RULER + i * ROWH - DS.sy + ROWH / 2; if (y < RULER || y > h + ROWH) return;
    const on = (r.id === '' && !selObj) || r.id === selObj;
    if (on && r.id !== '*') { c.fillStyle = 'rgba(71,114,179,.22)'; c.fillRect(nameW(), y - ROWH / 2, w, ROWH); }
    c.fillStyle = css('--line'); c.fillRect(nameW(), y + ROWH / 2 - 1, w, 1);
    for (const f of r.frames) {
      const s = r.id !== '*' && DS.sel.has(r.id + ':' + f), ff = s ? f + d : f, x = fx(ff);
      if (x < nameW() - 6 || x > w + 6) continue;
      const sum = r.id === '*';
      diamond(c, x, y, sum ? 6 : 7, s ? '#ffbe33' : sum ? css('--mute') : (r.color || '#ffc23d'), s ? '#fff' : css('--ink'));
    }
  });
}
function drawRowNames(c, NW, h) {
  dsRows().forEach((r, i) => {
    const y = RULER + i * ROWH - DS.sy + ROWH / 2; if (y < RULER || y > h + ROWH) return;
    const on = (r.id === '' && !selObj) || r.id === selObj;
    c.fillStyle = on && r.id !== '*' ? '#ffa028' : r.id === '*' ? css('--mute') : css('--ink');
    if (r.color) { c.fillStyle = r.color; c.fillRect(8, y - 5, 10, 10); c.fillStyle = on ? '#ffa028' : css('--ink'); }
    let name = r.name; while (c.measureText(name).width > NW - 32 && name.length > 2) name = name.slice(0, -2) + '…';
    c.fillText(name, r.color ? 24 : 8, y);
  });
}
// Graph Editor: each property of the selected object as a curve (each scaled to fit, like Blender's Normalize)
const GPROPS = [['x', '#e03131'], ['y', '#2f9e44'], ['z', '#1c7ed6'], ['rot', '#1c7ed6'], ['rx', '#ff6b6b'], ['ry', '#8ce99a'], ['rz', '#74c0fc'], ['sx', '#f08c00'], ['sy', '#ae3ec9'], ['sz', '#e599f7'], ['op', '#868e96']];
function graphTracks() {
  const o = curObj(); if (!o) return [];
  return GPROPS.filter(([p]) => (o.tracks[p] || []).length).map(([p, col]) => {
    const ks = o.tracks[p]; let lo = Infinity, hi = -Infinity;
    for (let f = 0; f < P.length; f++) { const v = OB().valueAt(o, p, f); lo = Math.min(lo, v); hi = Math.max(hi, v); }
    for (const k of ks) { lo = Math.min(lo, k.v); hi = Math.max(hi, k.v); }
    if (hi - lo < 1e-6) { lo -= 1; hi += 1; }
    const pad = (hi - lo) * 0.1; return { p, col, ks, lo: lo - pad, hi: hi + pad };
  });
}
const gy = (tr, v, h) => RULER + 8 + (1 - (v - tr.lo) / (tr.hi - tr.lo)) * (h - RULER - 16);
const yv = (tr, y, h) => tr.lo + (1 - (y - RULER - 8) / (h - RULER - 16)) * (tr.hi - tr.lo);
function drawGraph(c, w, h) {
  const o = curObj();
  if (!o) { c.fillStyle = css('--mute'); c.textAlign = 'center'; c.font = '700 13px Manrope, sans-serif'; c.fillText(t('graphHint'), (w + nameW()) / 2, (h + RULER) / 2); return; }
  const trs = graphTracks();
  if (!trs.length) { c.fillStyle = css('--mute'); c.textAlign = 'center'; c.font = '700 13px Manrope, sans-serif'; c.fillText(t('graphNoKeys'), (w + nameW()) / 2, (h + RULER) / 2); return; }
  for (const tr of trs) {
    c.strokeStyle = tr.col; c.lineWidth = 2; c.beginPath();
    for (let f = Math.max(0, xf(nameW()) - 1); f <= Math.min(P.length - 1, xf(w) + 1); f++) { const x = fx(f), y = gy(tr, OB().valueAt(o, tr.p, f), h); f ? c.lineTo(x, y) : c.moveTo(x, y); }
    c.stroke();
    for (const k of tr.ks) { const s = DS.gsel && DS.gsel.p === tr.p && DS.gsel.f === k.f; c.beginPath(); c.arc(fx(k.f), gy(tr, k.v, h), s ? 6 : 4.5, 0, TAU); c.fillStyle = s ? '#fff' : tr.col; c.fill(); c.strokeStyle = s ? tr.col : css('--ink'); c.lineWidth = 2; c.stroke(); }
  }
}
function drawGraphNames(c, NW, h) {
  const o = curObj(); if (!o) return;
  const names = { x: 'X', y: 'Y', rot: t('pRot'), sx: t('pW'), sy: t('pH'), op: t('pOp') };
  graphTracks().forEach((tr, i) => { const y = RULER + 14 + i * 20; c.fillStyle = tr.col; c.fillRect(8, y - 5, 10, 10); c.fillStyle = css('--ink'); c.fillText(names[tr.p], 24, y); });
}

function dsHitKey(x, y) {
  const rows = dsRows(), i = Math.floor((y - RULER + DS.sy) / ROWH), r = rows[i]; if (!r) return null;
  let best = null, bd = DS.fw / 2 + 4;
  for (const f of r.frames) { const d = Math.abs(fx(f) - x); if (d < bd) { bd = d; best = f; } }
  return { row: r, f: best, i };
}
function selectRowKeys(r, f, add) {
  if (r.id === '*') { for (const rr of dsRows()) if (rr.id !== '*' && rr.frames.includes(f)) DS.sel.add(rr.id + ':' + f); }
  else DS.sel.add(r.id + ':' + f);
}
dcv.addEventListener('pointerdown', e => {
  if (playing) stop();
  const rc = dcv.getBoundingClientRect(), x = e.clientX - rc.left, y = e.clientY - rc.top;
  dcv.setPointerCapture(e.pointerId);
  if (y < RULER || x < nameW() && DS.mode === 'graph') { DS.drag = { kind: 'scrub' }; goto(Math.max(0, Math.min(P.length - 1, xf(x)))); return; }
  if (DS.mode === 'graph') {
    const o = curObj(); if (!o) return;
    const trs = graphTracks(); let hitK = null;
    for (const tr of trs) for (const k of tr.ks) if (Math.hypot(fx(k.f) - x, gy(tr, k.v, dsSize().h) - y) < 10) hitK = { tr, k };
    if (hitK) { snapshot(); DS.gsel = { p: hitK.tr.p, f: hitK.k.f }; DS.drag = { kind: 'gkey', tr: hitK.tr, k: hitK.k, x0: x, y0: y, f0: hitK.k.f, v0: hitK.k.v }; frame = hitK.k.f; changed(); }
    else { DS.gsel = null; DS.drag = { kind: 'scrub' }; goto(Math.max(0, Math.min(P.length - 1, xf(x)))); }
    return;
  }
  if (x < nameW()) { const r = dsHitKey(x, y)?.row; if (r && r.id !== '*') { selObj = r.id || null; changed(); } return; }
  const h = dsHitKey(x, y); if (!h) { DS.sel.clear(); drawDope(); return; }
  if (h.f != null) {
    const id = h.row.id + ':' + h.f;
    if (e.shiftKey) { if (DS.sel.has(id)) DS.sel.delete(id); else selectRowKeys(h.row, h.f); }
    else if (!DS.sel.has(id)) { DS.sel.clear(); selectRowKeys(h.row, h.f); }
    if (h.row.id !== '*') selObj = h.row.id || null;
    DS.drag = { kind: 'move', x0: x, d: 0, moved: false, f: h.f };
    changed(); return;
  }
  DS.drag = { kind: 'box', x0: x, y0: y, row: h.row, add: e.shiftKey };
  DS.box = null;
});
dcv.addEventListener('pointermove', e => {
  const D = DS.drag; if (!D) return;
  const rc = dcv.getBoundingClientRect(), x = e.clientX - rc.left, y = e.clientY - rc.top;
  if (D.kind === 'scrub') goto(Math.max(0, Math.min(P.length - 1, xf(x))));
  else if (D.kind === 'move') { D.d = Math.round((x - D.x0) / DS.fw); D.moved = D.moved || Math.abs(x - D.x0) > 3; drawDope(); }
  else if (D.kind === 'box') { if (Math.hypot(x - D.x0, y - D.y0) > 5) { DS.box = { x0: D.x0, y0: D.y0, x1: x, y1: y }; drawDope(); } }
  else if (D.kind === 'gkey') {
    const o = curObj(), h = dsSize().h, k = D.k, nf = Math.max(0, Math.min(P.length - 1, D.f0 + Math.round((x - D.x0) / DS.fw)));
    if (nf !== k.f && !D.tr.ks.some(q => q !== k && q.f === nf)) { k.f = nf; D.tr.ks.sort((a, b) => a.f - b.f); }
    let v = yv(D.tr, gy(D.tr, D.v0, h) + (y - D.y0), h);
    k.v = D.tr.p === 'x' || D.tr.p === 'y' || D.tr.p === 'rot' ? Math.round(v) : +v.toFixed(3);
    if (D.tr.p === 'op') k.v = Math.max(0, Math.min(1, k.v));
    DS.gsel = { p: D.tr.p, f: k.f }; frame = k.f; renderTimeline(); draw(); syncSel();
  }
});
dcv.addEventListener('pointerup', e => {
  const D = DS.drag; DS.drag = null; if (!D) return;
  if (D.kind === 'move' && D.moved && D.d) moveSelected(D.d);
  else if (D.kind === 'move' && !D.moved) goto(D.f);
  else if (D.kind === 'box') {
    if (!DS.box) { if (D.row.id !== '*') selObj = D.row.id || null; if (!D.add) DS.sel.clear(); goto(Math.max(0, Math.min(P.length - 1, xf(D.x0)))); }
    else {
      const b = DS.box, fa = xf(Math.min(b.x0, b.x1)), fb = xf(Math.max(b.x0, b.x1)), ra = Math.floor((Math.min(b.y0, b.y1) - RULER + DS.sy) / ROWH), rb = Math.floor((Math.max(b.y0, b.y1) - RULER + DS.sy) / ROWH);
      if (!D.add) DS.sel.clear();
      dsRows().forEach((r, i) => { if (i >= ra && i <= rb) for (const f of r.frames) if (f >= fa && f <= fb) selectRowKeys(r, f); });
      DS.box = null; drawDope();
    }
  } else if (D.kind === 'gkey') changed();
});
dcv.addEventListener('wheel', e => {
  e.preventDefault();
  if (e.ctrlKey || e.metaKey) { const rc = dcv.getBoundingClientRect(), x = e.clientX - rc.left, f = (x - nameW() + DS.sx) / DS.fw; DS.fw = Math.max(5, Math.min(60, DS.fw * Math.exp(-e.deltaY * 0.004))); DS.sx = f * DS.fw - (x - nameW()); }
  else if (e.shiftKey && DS.mode === 'dope') DS.sy = Math.max(0, Math.min(Math.max(0, dsRows().length * ROWH - (dsSize().h - RULER)), DS.sy + e.deltaY));
  else DS.sx += (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY);
  drawDope();
}, { passive: false });
new ResizeObserver(() => drawDope()).observe(dcv);

function selByRow() { const m = new Map(); for (const id of DS.sel) { const i = id.lastIndexOf(':'), r = id.slice(0, i), f = +id.slice(i + 1); if (!m.has(r)) m.set(r, []); m.get(r).push(f); } return m; }
function moveSelected(d) {
  const groups = selByRow(), rows = new Map(dsRows().map(r => [r.id, r]));
  for (const [rid, fs] of groups) {           // no key may land outside the animation or on a key that stays
    const row = rows.get(rid); if (!row) continue; const set = new Set(fs);
    for (const f of fs) { const n = f + d; if (n < 0 || n >= P.length || (row.frames.includes(n) && !set.has(n))) { toast(t('dsBlocked')); drawDope(); return; } }
  }
  snapshot();
  for (const [rid, fs] of groups) {
    const set = new Set(fs);
    if (rid === '') { for (const k of P.keys) if (set.has(k.frame)) k._m = 1; for (const k of P.keys) if (k._m) { k.frame += d; delete k._m; } sortKeys(); }
    else { const o = P.objects.find(x => x.id === rid); if (!o) continue; for (const p in o.tracks) { for (const k of o.tracks[p]) if (set.has(k.f)) k._m = 1; for (const k of o.tracks[p]) if (k._m) { k.f += d; delete k._m; } o.tracks[p].sort((a, b) => a.f - b.f); } }
  }
  DS.sel = new Set([...DS.sel].map(id => { const i = id.lastIndexOf(':'); return id.slice(0, i) + ':' + (+id.slice(i + 1) + d); }));
  changed();
}
function deleteSelectedKeys() {
  if (!DS.sel.size) return false;
  snapshot();
  for (const [rid, fs] of selByRow()) {
    if (rid === '') { const keep = P.keys.filter(k => !fs.includes(k.frame)); P.keys = keep.length ? keep : [P.keys[0]]; }
    else { const o = P.objects.find(x => x.id === rid); if (o) for (const f of fs) OB().delKeys(o, f); }
  }
  DS.sel.clear(); changed(); return true;
}
$('dsMode').onclick = () => { DS.mode = DS.mode === 'dope' ? 'graph' : 'dope'; $('dsMode').setAttribute('aria-pressed', DS.mode === 'graph'); drawDope(); };
function jumpKey(dir) {
  const fs = dsRows()[0].frames; const n = dir > 0 ? fs.find(f => f > frame) : [...fs].reverse().find(f => f < frame);
  if (n != null) goto(n);
}
function bkeys(e) {
  if (e.target.matches('input,select,textarea') || $('sheet').classList.contains('open') || menuEl) return false;
  if (toolKeys(e)) return true;
  const k = e.key.toLowerCase(), m = e.ctrlKey || e.metaKey;
  if (modal) {
    if (k === 'escape') endModal(false); else if (k === 'enter') endModal(true);
    else if (k === 'x' || k === 'y') { modal.axis = modal.axis === k ? null : k; modalMove(mouse); }
    e.preventDefault(); return true;
  }
  if (e.key === 'F12') { renderImage(); return true; }
  if (m && is3() && v3?.editing && v3.key(e)) return true;
  if (m && is3() && emode === 'object' && /^[0-3]$/.test(e.key) && isMesh3(curObj())) {   // Ctrl+0..3: Subdivision Surface levels, like Blender
    const o = curObj(), ss = (o.mods || []).find(x => x.type === 'subsurf');
    if (ss) { snapshot(); ss.levels = +e.key; changed(); } else addMod(o, 'subsurf', { levels: +e.key });
    return true;
  }
  if (m && is3() && emode === 'object' && !v3?.modal && !e.shiftKey && k === 'p') { parentMenu3(); return true; }
  if (m && is3() && emode === 'object' && !v3?.modal && !e.shiftKey && k === 'a') { applyMenu3(); return true; }
  if (m) return false;
  if (is3()) {
    if (k === 'tab' && !e.ctrlKey) { if (v3?.modal) return true; setMode(emode === 'edit' ? 'object' : 'edit'); return true; }
    if (k === 'n' && !e.ctrlKey && !e.altKey && !v3?.modal) { toggleN(); return true; }
    if (k === 'z' && !e.altKey && !e.shiftKey && !v3?.modal && emode !== 'sculpt') { shadingMenu(); return true; }
    if (emode === 'object' && !v3?.modal && e.altKey && k === 'p') { if (curObj()?.parent) { $('oParent').value = ''; $('oParent').dispatchEvent(new Event('change')); } return true; }
    if (emode === 'edit' && !v3?.modal && !e.ctrlKey && !e.altKey && k === 'p') { separate3(); return true; }
    if (emode === 'sculpt') {
      const br = { x: 'draw', s: 'smooth', g: 'grab', i: 'inflate', t: 'flatten' }[k];
      if (br && !e.altKey) { $('scBrush').value = br; return true; }
      if (k === '[' || k === ']') { $('scRad').value = Math.max(5, Math.min(400, Math.round(+$('scRad').value * (k === ']' ? 1.2 : 1 / 1.2)))); return true; }
      if (k === 'escape') { setMode('object'); return true; }
    }
    if (emode === 'draw') {
      const tk = { b: 'brush', e: 'eraser', l: 'line' }[k];
      if (tk && !e.altKey) { setTool(tk); return true; }
      if (k === 'escape' || k === 'p') { setMode('object'); return true; }
    }
    if (v3?.key(e)) return true;
    if (emode === 'edit') return false;
    const vw = { '1': 'front', '3': 'right', '7': 'top', '0': 'camera' }[e.key] || { Numpad1: 'front', Numpad3: 'right', Numpad7: 'top', Numpad0: 'camera' }[e.code];
    if (vw) { v3?.setView(vw); $('vCam').setAttribute('aria-pressed', !!v3?.camView); return true; }
    if (k === 'home') { v3?.setView('home'); return true; }
    if (k === 'd' && e.shiftKey) { if (curObj()) { $('objDup').click(); v3?.startModal('move', { noSnap: true }); } return true; }
    if (k === 'p') { if (curObj()?.kind === 'gp3' || !curObj()) setMode('draw'); return true; }
  }
  if (k === 'g' && !e.altKey) { startModal('move'); return true; }
  if (k === 'r' && !e.altKey) { startModal('rot'); return true; }
  if (k === 's' && !e.altKey) { startModal('scale'); return true; }
  if (k === 'i' && e.altKey) { $('delKey').click(); return true; }
  if (k === 'i') { const o = curObj(); if (o) { snapshot(); OB().keyAll(o, frame); changed(); } else $('addKey').click(); return true; }
  if (k === 'd' && e.shiftKey) { if (curObj()) { $('objDup').click(); startModal('move'); } return true; }
  if (k === 'x' || k === 'delete') { if (deleteSelectedKeys()) return true; deleteSelected(); return true; }
  if (k === 'h' && e.altKey) { snapshot(); P.objects.forEach(o => o.hidden = false); P.charHidden = !!P.charGone; changed(); return true; }
  if (k === 'h') { const o = curObj(); snapshot(); if (o) o.hidden = !o.hidden; else if (!P.charGone) P.charHidden = !P.charHidden; changed(); return true; }
  if (k === 'n' && !e.ctrlKey && !e.altKey) { toggleN(); return true; }
  if (k === 'arrowup') { jumpKey(1); return true; }
  if (k === 'arrowdown') { jumpKey(-1); return true; }
  if (k === 'home') { resetView(); return true; }
  if (k === 'a' && e.shiftKey) { addMenuAt(); return true; }
  if (k === 'p' && !e.shiftKey && !e.altKey) { setMode(emode === 'draw' ? 'object' : 'draw'); return true; }
  if (k === 'tab') { $('dsMode').click(); return true; }
  return false;
}
addEventListener('keydown', e => { if (bkeys(e)) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);


// ---- timeline ----
function renderTimeline() {
  const keyed = new Map(curKeys().map(k => [k.frame, k]));
  drawDope();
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
  const w = dcv.clientWidth, x = fx(frame);
  if (x < nameW() + 10 || x > w - 10) { DS.sx += x - (nameW() + w) / 2; drawDope(); }
}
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
  const o = curObj(); if (!o && is3()) return;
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
  syncObjPanel(); refreshModes();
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
  if ($('endF') && document.activeElement !== $('endF')) $('endF').value = P.length; $('autoKey')?.setAttribute('aria-pressed', !!P.autoKey);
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
const fileSheet = () => { stop(); sheet(t('file'), [
  ['save', t('save'), t('saveSub')],
  ['open', t('open'), t('openSub')],
  ['copy', t('copy'), t('copySub')],
  ['sample', t('sample'), t('sampleSub')],
  ['new', t('new'), t('newSub')]
]); };
$('shBody').addEventListener('click', e => {
  const b = e.target.closest('button[data-a]'); if (!b) return;
  if (b.dataset.a.startsWith('emo:')) { addThing(b.dataset.a.slice(4), ''); return; }
  if (b.dataset.a === 'emoAdd') { addTyped(); return; }
  if (b.dataset.a.startsWith('obj:')) { const k = b.dataset.a.slice(4); if (k === 'image') { pendingImg = 'new'; closeSheet(); $('imgFile').click(); } else addObject(k); return; }
  ({ gif: () => exportGif(1), gifS: () => exportGif(0.5), vid: exportVideo, bake: exportBake, save: saveProject, open: () => $('openFile').click(),
     copy: copyProject, sample: () => load(sampleProject()), new: () => load(blankProject()) })[b.dataset.a]();
});

function load(p) { snapshot(); P = fixProject(p); frame = 0; sel = 'hips'; selObj = null; syncSpace(); changed(true); closeSheet(); }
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
  const L = vis();
  const rows = [...L].reverse().map(o => o.figPart && !figOpen.has(o.parent) && o.id !== selObj ? '' : `<div class="lay${o.figPart ? ' in' : ''}${o.id === selObj ? ' on' : ''}${o.hidden ? ' off' : ''}" role="option" aria-selected="${o.id === selObj}" data-id="${o.id}">${o.kind === 'thing' && o.emoji ? `<i class="sw emo1">${esc(o.emoji)}</i>` : `<i class="sw" style="background:${esc(o.color)}"></i>`}${o.fig ? `<button class="tw2" data-fo="${o.id}" aria-expanded="${figOpen.has(o.id)}">${figOpen.has(o.id) ? '▾' : '▸'}</button>` : ''}<span>${esc(objName(o))}</span><button data-eye="${o.id}" aria-label="${t('hide')}">${o.hidden ? EYE_OFF : EYE}</button></div>`);
  const ch = `<div class="lay${!selObj ? ' on' : ''}${P.charHidden ? ' off' : ''}" role="option" aria-selected="${!selObj}" data-id=""><i class="sw" style="background:#1f7a8c"></i><span>${t('character')}</span><button data-eye="" aria-label="${t('hide')}">${P.charHidden ? EYE_OFF : EYE}</button></div>`;
  // the character sits between the objects behind it and those in front
  const front = rows.filter((_, i) => is3() || L[L.length - 1 - i].z >= 0), back = rows.filter((_, i) => !is3() && L[L.length - 1 - i].z < 0);
  if (is3()) {
    const allHid = L.length && L.every(o => o.hidden);
    el.innerHTML = `<div class="coll" data-coll="1"><button class="tw" aria-expanded="${!collShut}">${collShut ? '▸' : '▾'}</button><span>📁 ${esc(t('collection'))}</span><button data-colleye="1" aria-label="${t('hide')}">${allHid ? EYE_OFF : EYE}</button></div>` + (collShut ? '' : rows.map(r => r.replace('class="lay', 'class="lay in')).join(''));
  } else el.innerHTML = front.join('') + (P.charGone ? '' : ch) + back.join('');
  const o = curObj(), i = o ? P.objects.indexOf(o) : -1;
  $('objUp').disabled = !o || i === P.objects.length - 1; $('objDown').disabled = !o || i === 0; $('objDel').disabled = !o; $('objDup').disabled = !o;
}
var collShut = false; const figOpen = new Set();
$('layers').addEventListener('click', e => {
  if (e.target.closest('.tw')) { collShut = !collShut; renderLayers(); return; }
  const fo = e.target.closest('[data-fo]'); if (fo) { const id = fo.dataset.fo; figOpen.has(id) ? figOpen.delete(id) : figOpen.add(id); renderLayers(); return; }
  if (e.target.closest('[data-colleye]')) { snapshot(); const L = vis(), hid = L.every(o => o.hidden); L.forEach(o => o.hidden = !hid); changed(); return; }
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
$('addObj').onclick = e => { const r = e.currentTarget.getBoundingClientRect(); openMenu(r.left - 200, r.bottom + 2, addItems()); };
$('objDel').onclick = () => { const o = curObj(); if (!o) return; snapshot(); P.objects = P.objects.filter(x => x !== o); selObj = null; changed(); };
$('objDup').onclick = () => { const o = curObj(); if (!o) return; snapshot(); const c = clone(o); c.id = OB().make(o.kind).id; const dx = o.d3 ? 1.5 : 30, dy = o.d3 ? 0 : 20; c.base.x += dx; c.base.y += dy; for (const p of ['x', 'y']) for (const k of c.tracks[p] || []) k.v += p === 'x' ? dx : dy; P.objects.splice(P.objects.indexOf(o) + 1, 0, c); selObj = c.id; changed(); };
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
  if (nOn) renderN();
  if (ptab === 'mod') renderModPane(); if (ptab === 'mat') renderMatPane();
  const o = curObj();
  $('objPanel').hidden = !o; $('charPanel').hidden = !!o || P.charGone || is3(); $('inbPanel').hidden = !!o || P.charGone || is3();
  let en = $('emptyNote'); if (!en) { en = document.createElement('p'); en.id = 'emptyNote'; en.className = 'note'; en.style.padding = '8px'; $('paneObj').prepend(en); }
  en.hidden = !!o || (!P.charGone && !is3()); en.textContent = is3() ? t('hint3d') : t('emptyHint');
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
  const bad = OB().descendants(o), opts = [['', t('parentNone')], ...(is3() ? [] : PARENT_BONES.map(b => ['bone:' + b, t('character') + ': ' + t('att.' + b)])), ...vis().filter(x => !bad.has(x.id)).map(x => [x.id, objName(x)])];
  syncProps3(o);
  $('oParent').innerHTML = opts.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join(''); $('oParent').value = o.parent || '';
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
const PARENT_BONES = ['foreR', 'foreL', 'head', 'spine', 'hips', 'footR', 'footL'];
$('oParent').addEventListener('change', e => {
  const o = curObj(); if (!o) return; snapshot();
  if (o.d3) { v3?.reparent(o, e.target.value || null); changed(); return; }
  OB().setParent(o, e.target.value, frame);
  if (e.target.value.startsWith('bone:')) { o.base.x = 0; o.base.y = 0; delete o.tracks.x; delete o.tracks.y; }   // held in the hand / on the head
  changed();
});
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
// ---- AI chat: talk to the self-trained scene AI; every message builds or changes the scene ----
let aiStage = true, chatLog = [], chatRef = null;
const chatEl = () => $('aiChat');
function openAI() {
  if (is3()) { setSpace('2d'); toast(t('ai2dOnly')); }
  stop(); closeMenu();
  let el = chatEl();
  if (!el) {
    el = document.createElement('aside'); el.id = 'aiChat'; el.setAttribute('aria-label', t('aiTitle'));
    $('stage').append(el);
  }
  el.hidden = false; renderChat(); draw();
  setTimeout(() => $('chatIn')?.focus(), 50);
}
function closeChat() { const el = chatEl(); if (el) el.hidden = true; draw(); }
function renderChat() {
  const el = chatEl(); if (!el) return;
  const ex = [1, 2, 3, 4, 5].map(i => t('aiEx' + i)).concat([t('chatEx6'), t('chatEx7')]);
  el.innerHTML = `<header><span class="ttl">✦ ${esc(t('aiTitle'))}</span>
      <button id="chatNew" title="${esc(t('chatNewT'))}">${esc(t('chatNew'))}</button>
      <button id="chatX" class="x" aria-label="${esc(t('close'))}">×</button></header>
    <div id="chatLog" role="log" aria-live="polite">
      <div class="cm a">${esc(t('chatHi'))}</div>
      ${chatLog.map(m => `<div class="cm ${m.r}${m.bad ? ' bad' : ''}">${esc(m.t)}</div>`).join('')}
      ${chatLog.length ? '' : `<div class="chips">${ex.map(s => `<button data-ex="${esc(s)}">${esc(s)}</button>`).join('')}</div>`}
    </div>
    <footer><textarea id="chatIn" rows="2" placeholder="${esc(t('chatPh'))}" aria-label="${esc(t('chatPh'))}"></textarea>
      <button id="chatGo" class="pri" aria-label="${esc(t('chatSend'))}">➤</button></footer>
    <label class="cstage"><input type="checkbox" id="chatStage"${aiStage ? ' checked' : ''}> ${esc(t('aiStage'))}</label>`;
  const log = $('chatLog'); log.scrollTop = log.scrollHeight;
  const inp = $('chatIn');
  inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChat(); } if (e.key === 'Escape') closeChat(); });
  $('chatGo').onclick = sendChat;
  $('chatX').onclick = closeChat;
  $('chatNew').onclick = () => { chatLog = []; chatRef = null; renderChat(); $('chatIn').focus(); };
  $('chatStage').onchange = e => { aiStage = e.target.checked; };
  log.addEventListener('click', e => { const b = e.target.closest('button[data-ex]'); if (b) { inp.value = b.dataset.ex; sendChat(); } });
}
function sendChat() {
  const inp = $('chatIn'), text = inp.value.trim(); if (!text) return;
  chatLog.push({ r: 'u', t: text });
  let rep;
  try { rep = chatReply(text); } catch (e) { console.error(e); rep = { t: t('chatErr'), bad: true }; }
  chatLog.push({ r: 'a', t: rep.t, bad: rep.bad });
  if (chatLog.length > 200) chatLog.splice(0, chatLog.length - 200);
  renderChat(); $('chatIn').focus();
  if (rep.play) { frame = rep.from || 0; play(); }
}

// small talk: greetings, thanks, questions about the AI. They never change the scene.
const TALK = [
  ['greet', /^(siema(nko|no|ka)?|siemka|elo( elo)?|eluwina|hej(ka|o)?|hejo|czesc|czolem|witaj(cie)?|witam|dzien dobry|dobry (wieczor|dzien)|yo+|hi+|hello+|hey+|heya|sup|wa+s+up|whats up|howdy|good (morning|evening|afternoon)|bonjour|bonsoir|salut|coucou|hallo+|moin( moin)?|servus|guten (tag|morgen|abend)|gruss (gott|dich)|hallochen|na du)$/],
  ['how', /^(jak (sie )?masz|jak tam|co tam|co slychac|co u ciebie|jak leci|how are you|how( a)?re u|how is it going|hows it going|ca va|comment (ca va|vas tu|allez vous)|tu vas bien|wie gehts|wie geht( es)?( dir)?|alles (gut|klar))$/],
  ['thanks', /^((wielkie |super |dzieki |no )?(dzieki|dziekuje|dzienki|dziena|dzieks|thx|thanks|thank you|thank u|ty|merci( beaucoup)?|danke( schon| sehr)?|vielen dank)( bardzo| wielkie| a lot| so much)?)$/],
  ['bye', /^(nara|narka|na razie|pa|papa|pa pa|do (widzenia|zobaczenia)|dobranoc|bye( bye)?|goodbye|cya|see (you|ya)|good night|au revoir|a plus|bonne nuit|tschuss|tschau|ciao|bis (dann|bald|spater)|gute nacht)$/],
  ['who', /^(kim jestes|kto (ty|to) jest|kim ty jestes|kto ty|co to jest|who are you|what are you|qui es tu|tu es qui|wer bist du|was bist du)$/],
  ['ok', /^(ok(ej|ay|i)?|k|spoko|git|fajn(e|ie)|super|ekstra|dobra|dobrze|nice|cool|great|awesome|perfect|d accord|parfait|genial|cool|gut|toll|klasse|prima|xd+|haha+|hah|lol|lmao|mdr|ptdr|hihi)$/]
];
function smallTalk(n) {
  const s = n.replace(/[^a-z0-9 ]+/g, ' ').replace(/\b(bro|brat|ziom(ek|ie)?|mordo|byku|stary|dude|man|mec|mon ami|alter|digga|ai|bot|animator)\b/g, ' ').replace(/\s+/g, ' ').trim();
  if (!s) return n.trim() ? null : t('chatEx');
  for (const [k, re] of TALK) if (re.test(s)) { const v = t('talk.' + k).split('|'); return v[Math.floor(Math.random() * v.length)] + (k === 'ok' || k === 'bye' ? '' : ' ' + t('chatEx')); }
  return null;
}
// ---- the chat thinks before it acts: it checks the AI's plan against the words of the message ----
const VOC = () => window.AnimatorChatVocab || { obj: {}, bg: {}, mot: {} };
const vStem = w => w.length <= 5 ? w.slice(0, 4) : w.slice(0, w.length - 1);
function vHits(n, table) {            // words of the text that belong to the table: [{ks, i, w}] in text order
  const ws = n.split(/[^a-z0-9]+/).filter(Boolean), out = [];
  ws.forEach((x, i) => { const ks = []; for (const k in table) if (table[k].some(w => w.length <= 3 ? x === w : x.startsWith(vStem(w)))) ks.push(k); if (ks.length) out.push({ k: ks[0], ks, i, w: x }); });
  return out;
}
function nameFind(n) {               // objects named in the words (no guessing by the AI)
  const ws = n.split(/[^a-z0-9]+/).filter(w => w.length > 2), kinds = new Set(vHits(n, VOC().obj).flatMap(h => h.ks));
  return objs2().filter(o => kinds.has(o.kind) || ws.some(w => [o.name, t('kind.' + o.kind), o.kind, o.text].filter(Boolean).map(stem).filter(s => s.length > 2).includes(stem(w))));
}
const NEG = /(^|\s)(bez|nie|juz nie|niech nie|usun|wylacz|without|no|no more|not|dont|do not|stop|remove|sans|pas de|plus de|enleve|ohne|kein|keine|keinen|nicht|entferne)\s+/;
// "bez bujania", "piłka bez odbijania", "no spinning", "ohne Schaukeln": take a motion away again
function chatNegate(text, n) {
  const m = n.match(NEG); if (!m) return null;
  const before = n.slice(0, m.index), rest = n.slice(m.index + m[0].length), hits = vHits(rest, VOC().mot), mot = [...new Set(hits.flatMap(h => h.ks))], said = [...new Set(hits.map(h => h.k))];
  if (!mot.length) return null;
  const named = nameFind(before + ' ' + rest);
  let objs = named.length ? named : [P.objects.find(o => o.id === chatRef && !o.d3) || (curObj() && !curObj().d3 ? curObj() : null)].filter(Boolean);
  if (!objs.length) { const withM = objs2().filter(o => o.mrec?.list.some(x => mot.includes(x.type))); if (withM.length === 1) objs = withM; }
  if (!objs.length) return { t: t('chatWhich', { m: said.map(motLabel).join(', ') }), bad: true };
  const O = OB(); snapshot(); const done = [], gone = new Set();
  for (const o of objs) {
    const list = o.mrec?.list || [];
    if (o.mrec) {
      const keep = list.filter(x => !mot.includes(x.type));
      o.tracks = {}; Object.assign(o.base, o.mrec.base);
      let fr = o.mrec.start; for (const x of keep) fr = O.applyMotion(o, x.type, { start: fr, fps: P.fps || 12, width: P.width, ctx, speed: x.speed, dir: x.dir, times: x.times });
      o.mrec.list = keep; if (keep.length !== list.length) { done.push(o); list.forEach(x => mot.includes(x.type) && gone.add(x.type)); }
    } else {   // no record: drop the properties that motion moves
      const PR = { swing: ['rot'], spin: ['rot'], shake: ['x', 'rot'], bounce: ['y', 'sx', 'sy'], jump: ['y'], fall: ['y'], float: ['y'], fly: ['x', 'y'], move: ['x'], roll: ['x', 'rot'], orbit: ['x', 'y'], grow: ['sx', 'sy'], shrink: ['sx', 'sy'], pulse: ['sx', 'sy'], fade_in: ['op'], fade_out: ['op'] };
      for (const k of mot) for (const p of PR[k] || ['x', 'y', 'rot', 'sx', 'sy']) if (o.tracks?.[p]) { o.base[p] = O.stateAt(o, 0)[p]; delete o.tracks[p]; done.push(o); gone.add(k); }
    }
  }
  if (!done.length) { undoS.pop(); return { t: t('chatNoSuch', { m: said.map(motLabel).join(', '), l: objs.map(objLabel).join(', ') }) }; }
  done.forEach(refig); chatRef = done[done.length - 1].id; changed(true);
  return { t: t('chatPlan') + ' ' + t('chatRemoved', { m: [...gone].map(motLabel).join(', '), l: [...new Set(done)].map(objLabel).join(', ') }), play: true };
}
// keep only what the message really asks for; add what the AI missed
function checkPlan(sc, text, n) {
  const V = VOC(), dropped = [], objH = vHits(n, V.obj), motH = vHits(n, V.mot), said = new Set(objH.flatMap(h => h.ks));
  sc.objects = (sc.objects || []).filter(d => {
    if (d.kind === 'thing' && d.name) { const nm = aiNorm(d.name); if (Object.values(V.mot).some(ws => ws.some(w => w.length >= 4 && nm.startsWith(w)))) { dropped.push(d.name); return false; } }
    if (d.kind === 'thing' || (d.kind === 'character' && !said.size)) return true;
    if (said.has(d.kind) || !V.obj[d.kind]) return true;
    dropped.push(t('kind.' + d.kind)); return false;
  });
  const motSaid = new Set(motH.flatMap(h => h.ks));
  for (const d of sc.objects) d.motions = (d.motions || []).filter(m => { if (motSaid.has(m.type) || !V.mot[m.type] || m.target || m.to) return true; dropped.push(motLabel(m.type)); return false; });
  if (sc.objects.length === 1) {   // one object: every motion word belongs to it, in the order written
    const d = sc.objects[0], HUM = ['walk', 'run', 'wave', 'kick', 'punch', 'squat', 'bow', 'cheer', 'dance', 'idle'];
    for (const h of motH) {
      if (h.ks.some(k => d.motions.some(m => m.type === k))) continue;
      const k = h.ks.find(k => d.kind === 'character' || d.kind === 'thing' || !HUM.includes(k)); if (k) d.motions.push({ type: k });
    }
    const pos = k => { const h = motH.find(h => h.ks.includes(k)); return h ? h.i : 99; };
    d.motions.sort((a, b) => pos(a.type) - pos(b.type));
  }
  // the words of a text: "napis kermurek", "text 'Hello'"
  for (const d of sc.objects) if (d.kind === 'text' && !d.text) {
    const q = text.match(/["„“'«»]([^"„“'«»]+)["”“'«»]/); if (q) { d.text = q[1].trim(); continue; }
    const raw = text.split(/\s+/), ws = n.split(/\s+/), ti = ws.findIndex(w => (V.obj.text || []).some(x => w.replace(/[^a-z]/g, '') === x));
    if (ti >= 0) { const used = new Set([...objH, ...motH].map(h => h.w)); const pick = []; for (let i = ti + 1; i < ws.length && pick.length < 4; i++) { const w = ws[i].replace(/[^a-z0-9]/g, ''); if (!w || used.has(w) || /^(sie|się|ktory|ktora|i|and|et|und|z|na|w)$/.test(w)) break; pick.push(raw[i].replace(/[.,!?;:]+$/, '')); } if (pick.length) d.text = pick.join(' '); }
  }
  return dropped;
}
// words the chat understands by itself (all four languages, written without accents)
const CW = {
  clear: /^(wyczysc( wszystko| scene)?|nowa scena|od nowa|zacznij od nowa|usun wszystko|skasuj wszystko|clear( all| everything| the scene)?|new scene|start over|reset|delete everything|remove everything|efface( tout)?|nouvelle scene|recommence|supprime tout|leeren|alles (loschen|leeren)|losche alles|neue szene|von vorne)\b[\s,.:;!-]*/,
  undo: /^(cofnij|undo|annule|annuler|ruckgangig|zuruck)\b/,
  redo: /^(ponow|przywroc|redo|retablis|retablir|wiederhol)/,
  del: /^(usun|usuwaj|skasuj|wyrzuc|zabierz|delete|remove|erase|get rid of|supprime|supprimer|enleve|enlever|retire|losche|loschen|entferne|entfernen)\b\s*/,
  stop: /^(zatrzymaj|przestan|niech (przestanie|stoi)|stop|freeze|arrete|arreter|immobilise|halt|stopp|anhalten)\b\s*/,
  faster: /^(szybciej|przyspiesz|faster|speed( it)? up|quicker|plus vite|accelere|schneller|beschleunig)/,
  slower: /^(wolniej|zwolnij|spowolnij|slower|slow( it)? down|plus lent|moins vite|ralentis|langsamer|verlangsam)/,
  longer: /^(dluzej|dluzsza|longer|plus long|langer)/,
  help: /^(pomoc|pomocy|co umiesz|help|what can you do|aide|que sais|hilfe|was kannst)|^\?$/,
  recolor: /(kolor|malu|maluj|zmien|przefarb|color|colour|paint|(make|turn) (the|it|them|all)|change|couleur|peins|peindre|farbe|anmalen|umfarb|ander)/,
  then: /^(a |i |and |et |und )?(potem|nastepnie|pozniej|po tym|then|after that|afterwards|next|puis|ensuite|apres|dann|danach|anschliessend)\b/,
  all: /\b(wszystko|wszystkie|wszystkich|all|everything|tout|tous|toutes|alles|alle)\b/,
  char: /\b(postac|postaci|postacie|ludzik|ludzika|czlowiek|czlowieka|character|figure|guy|person|personnage|bonhomme|figur|mannchen|mensch)\b/,
  it: /^\s*(go|ja|je|to|it|them|le|la|les|ihn|sie|es)?\s*$/
};
const CCOL = [ // stems -> colours of the scene AI
  ['red', 'czerwon czerw rouge rot red'], ['blue', 'niebiesk granatow blekit blue bleu blau'], ['green', 'zielon green vert grun'],
  ['yellow', 'zolt zloci yellow jaune gelb'], ['orange', 'pomarancz orange'], ['purple', 'fiolet purpur purple violet lila'],
  ['pink', 'roz pink rose rosa'], ['black', 'czarn black noir schwarz'], ['white', 'bial white blanc weiss'],
  ['gray', 'szar grey gray gris grau'], ['brown', 'braz brown marron braun'], ['gold', 'zlot gold or dore']];
function chatColor(n) {
  const cols = window.AnimatorSceneAIWeights?.colors || {};
  for (const w of n.split(/[^a-z]+/)) for (const [c, st] of CCOL) for (const s of st.split(' ')) if (s.length > 2 ? w.startsWith(s) : w === s) return cols[c] || c;
  return null;
}
const stem = w => aiNorm(w).replace(/[^a-z]/g, '').slice(0, 4);
const objLabel = o => (o.emoji ? o.emoji + ' ' : '') + (o.name || t('kind.' + o.kind)) + (o.kind === 'text' && o.text ? ' „' + o.text + '”' : '');
function motLabel(m) { for (const k of ['act.', 'mot.', 'move.']) { const s = t(k + m); if (s !== k + m) return s.toLowerCase(); } return m.replace('_', ' '); }
// objects of the scene that the words point at
function chatFind(text) {
  const n = aiNorm(text), list = objs2();
  if (CW.all.test(n)) return { objs: list, char: !P.charGone };
  if (CW.it.test(n) && chatRef) { const o = P.objects.find(x => x.id === chatRef); if (o) return { objs: [o], char: false }; }
  const ws = n.split(/[^a-z0-9]+/).filter(w => w.length > 2), found = new Set();
  let em = [];
  try { const sc = window.AnimatorSceneAI?.parse(text); em = (sc?.objects || []).map(d => ({ e: d.emoji, k: d.kind, n: d.name })); } catch {}
  for (const o of list) {
    const names = [o.name, t('kind.' + o.kind), o.kind, o.text].filter(Boolean).map(stem).filter(s => s.length > 2);
    if (ws.some(w => names.includes(stem(w)))) found.add(o);
    else if (em.some(d => (d.e && o.emoji && d.e === o.emoji) || (d.k !== 'thing' && d.k === o.kind) || (d.n && o.name && stem(d.n) === stem(o.name)))) found.add(o);
  }
  return { objs: [...found], char: CW.char.test(n) && !P.charGone };
}
function retimeAll(k) {
  for (const o of objs2()) for (const p in o.tracks || {}) o.tracks[p].forEach(q => { q.f = Math.round(q.f * k); });
  P.keys.forEach(q => { q.frame = Math.round(q.frame * k); });
  const seen = new Set(); P.keys = P.keys.filter(q => !seen.has(q.frame) && seen.add(q.frame));
  P.length = Math.max(2, Math.min(600, Math.round(P.length * k)));
}
function chatReply(text) {
  let n = aiNorm(text).trim();
  const talk = smallTalk(n); if (talk) return { t: talk };
  if (CW.help.test(n)) return { t: t('chatHelp') };
  if (CW.undo.test(n)) { if (!undoS.length) return { t: t('chatNoUndo') }; restore(undoS, redoS); return { t: t('chatUndo') }; }
  if (CW.redo.test(n)) { if (!redoS.length) return { t: t('chatNoRedo') }; restore(redoS, undoS); return { t: t('chatRedo') }; }
  const cl = n.match(CW.clear);
  if (cl) {
    snapshot(); P.objects = P.objects.filter(o => o.d3); P.keys = []; P.charHidden = P.charGone = true; P.bgKind = 'plain'; P.length = Math.max(24, P.fps * 2);
    selObj = null; chatRef = null; changed(true);
    const rest = text.slice(text.length - (n.length - cl[0].length)).trim();
    if (!rest) return { t: t('chatCleared') };
    const r = chatReply(rest); return { ...r, t: t('chatCleared') + ' ' + r.t };
  }
  if (CW.faster.test(n) || CW.slower.test(n) || CW.longer.test(n)) {
    if (!objs2().some(o => Object.keys(o.tracks || {}).length) && !P.keys.length) return { t: t('chatNoAnim') };
    snapshot(); const k = CW.faster.test(n) ? 2 / 3 : 1.5; retimeAll(k); changed(true);
    return { t: t(CW.faster.test(n) ? 'chatFaster' : 'chatSlower'), play: true };
  }
  const dm = n.match(CW.del);
  if (dm) {
    const f = chatFind(text.slice(dm[0].length) || text);
    if (!f.objs.length && !f.char) return { t: t('chatNotFound'), bad: true };
    snapshot(); const gone = new Set(f.objs);
    for (const o of [...gone]) if (o.fig) OB().descendants(o).forEach(id => { const x = P.objects.find(q => q.id === id); if (x) gone.add(x); });
    P.objects = P.objects.filter(o => !gone.has(o)); for (const o of P.objects) if ([...gone].some(g => g.id === o.parent)) o.parent = null;
    if (f.char) { P.charHidden = P.charGone = true; P.keys = []; }
    if (selObj && !curObj()) selObj = null; chatRef = null; changed(true);
    return { t: t('chatDeleted', { l: [...f.objs.filter(o => !o.figPart).map(objLabel), ...(f.char ? [t('character')] : [])].join(', ') }) };
  }
  const sm = n.match(CW.stop);
  if (sm) {
    const f = chatFind(text.slice(sm[0].length) || text);
    if (!f.objs.length && !f.char) return { t: t('chatNotFound'), bad: true };
    snapshot();
    for (const o of f.objs) { Object.assign(o.base, OB().stateAt(o, frame)); o.tracks = {}; }
    if (f.char && P.keys.length) { const q = poseAt(P, frame); P.keys = q ? [{ frame: 0, ease: 'smooth', pose: q }] : []; }
    changed(true); return { t: t('chatStopped', { l: [...f.objs.map(objLabel), ...(f.char ? [t('character')] : [])].join(', ') }) };
  }
  const col = chatColor(n);
  if (col && CW.recolor.test(n + ' ')) {
    let f = chatFind(text);
    if (!f.objs.length && curObj() && !curObj().d3) f = { objs: [curObj()] };
    if (f.objs.length) {
    snapshot();
    for (const o of f.objs) {
      const fig = o.fig ? o : o.figPart ? P.objects.find(x => x.id === o.parent) : null;
      if (fig) { const main = fig.figMain || (fig.figMain = fig.strokes[0]?.fill); for (const x of [fig, ...P.objects.filter(q => q.parent === fig.id)]) { x.strokes.forEach(s => { if (s.fill === main) s.fill = col; }); if (x.color === main) x.color = col; } fig.figMain = col; continue; }
      o.color = col; if (o.kind === 'sketch') o.strokes.forEach(s => { s.color = col; if (s.fill) s.fill = col; });
    }
    chatRef = f.objs[f.objs.length - 1].id; changed(true);
    return { t: t('chatColor', { l: f.objs.map(objLabel).join(', ') }) };
    }
  }
  const neg = chatNegate(text, n); if (neg) return neg;
  // anything else goes to the trained scene AI, then the plan is checked against the message
  const seq = CW.then.test(n);
  const sc = readScene(text), dropped = checkPlan(sc, text, n);
  if (!sc.objects?.length && !sc.background && dropped.length) return { t: t('chatNotUnd') + ' ' + t('chatEx'), bad: true };
  if (!sc.objects?.length && !sc.background) return { t: (sc.unknown?.length ? t('aiUnknown', { w: sc.unknown.join(', ') }) + ' ' : '') + t('chatNotUnd') + ' ' + t('chatEx'), bad: true };
  const empty = !objs2().length && P.charGone && !P.keys.length;
  const at = empty ? 0 : seq ? P.length : 0;
  // things already in the scene get the new motions instead of a second copy ("the cow jumps now")
  const O = OB(), changedL = [], startEnd = [];
  if (!empty) {
    const taken = new Set();
    sc.objects = sc.objects.filter(d => {
      if (d.kind === 'character' || d.count > 1 || !(d.motions || []).length) return true;
      if ((d.motions || []).some(m => m.target || m.to || O.REL.includes(m.type))) return true;
      const f = chatFind(d.name || t('kind.' + d.kind)); const o = f.objs.find(x => !taken.has(x) && !x.figPart && (x.kind === d.kind || (d.kind === 'thing' && (x.kind === 'thing' || x.fig))));
      if (!o) return true;
      taken.add(o); changedL.push({ o, d }); return false;
    });
    if (changedL.length) snapshot();
    for (const { o, d } of changedL) {
      if (!seq) { Object.assign(o.base, O.stateAt(o, 0)); o.tracks = {}; }
      if (d.color) o.color = d.color;
      let f = at;
      o.mrec = { base: { ...o.base }, start: at, list: (seq && o.mrec ? o.mrec.list : []).concat(d.motions.map(m => ({ ...m }))) }; if (seq && o.mrec.list.length > d.motions.length) o.mrec.start = 0;
      for (const m of d.motions) {
        if (!(O.MOTIONS.includes(m.type) || O.ACTS.includes(m.type))) continue;
        f = O.applyMotion(o, m.type, { start: f, fps: P.fps || 12, width: P.width, ctx, speed: m.speed, dir: m.dir, times: m.times, height: m.height === 'high' ? 210 : m.height === 'low' ? 70 : undefined });
      }
      startEnd.push(f); chatRef = o.id;
    }
    if (changedL.length) P.length = Math.min(600, Math.max(P.length, ...startEnd.map(f => f + Math.round((P.fps || 12) / 2))));
    for (const { o } of changedL) refig(o);
  }
  let r = null;
  if (sc.objects.length || sc.background) {
    if (changedL.length) undoS.pop();   // one undo step for the whole message
    r = buildScene(sc, !empty, at);
    if (r === 'long') return { t: t('aiLong'), bad: true };
  } else changed(true);
  const parts = [];
  const desc = (o, mt, n) => (n > 1 ? n + '× ' : '') + objLabel(o) + (mt && mt.length ? ' (' + mt.map(m => motLabel(m.type)).join(', ') + ')' : '');
  if (r?.objs?.length) parts.push(t('chatAdded', { l: r.objs.map(b => desc(b.o, b.mt, b.n)).join(', ') }));
  if (r?.chars) parts.push(t('chatChar'));
  if (changedL.length) parts.push(t('chatChanged', { l: changedL.map(({ o, d }) => desc(o, d.motions)).join(', ') }));
  if (sc.background) parts.push(t('chatBg', { l: sc.background.kind && sc.background.kind !== 'color' ? t('bg.' + sc.background.kind) : sc.background.color || '' }));
  if (r?.objs?.length) chatRef = r.objs[r.objs.length - 1].o.id;
  if (sc.unknown?.length) parts.push(t('aiUnknown', { w: sc.unknown.slice(0, 6).join(', ') }));
  if (r?.cantDraw?.length) parts.push(t('chatCantDraw', { l: r.cantDraw.join(', ') }));
  if (dropped.length) parts.push(t('chatSkipped', { l: [...new Set(dropped)].join(', ') }));
  return { t: t('chatPlan') + ' ' + (parts.join(' ') || t('chatDone')), play: true, from: at };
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

const SKY = ['sun', 'cloud', 'bird'], GROUND = ['tree', 'car', 'box'];
// where something is at frame f, for motions aimed at it (objects, or the character's body)
function targetPos(t, f) {
  const O = OB();
  if (t === 'char') { const q = poseAt(P, f); return q ? { x: q.x, y: q.y, hw: 30, hh: 80 } : null; }
  if (!t) return null;
  const st = O.stateAt(t, f), [hw, hh] = O.half(t, ctx);
  return { x: st.x, y: st.y, hw: hw * Math.abs(st.sx), hh: hh * Math.abs(st.sy) };
}
function planV2(built, ids, start, fps) {
  const O = OB(), byObj = new Map(built.map(b => [b.o, b]));
  // 1) places: "the cat on the box", "a ball on the left"
  for (const { o, d, c } of built) {
    const at = d.at; if (!at) continue;
    const st = O.stateAt(o, start), [hw, hh] = O.half(o, ctx);
    if (at.place) { const p = O.placeXY(at.place, o, P.width, ctx, st); o.base.x = p.x + c * 40; if (at.place === 'top') o.base.y = p.y; continue; }
    const tg = ids[at.target], tp = targetPos(tg, start); if (!tp) continue;
    const gap = tp.hw + hw + 6 + c * 30;
    switch (at.rel) {
      case 'on': case 'above': o.base.x = tp.x; o.base.y = tp.y - tp.hh - hh - (at.rel === 'above' ? 60 : 0); break;
      case 'under': o.base.x = tp.x; o.base.y = O.FLOOR - hh; if (tg !== 'char') { tg.base.y = O.FLOOR - hh * 2 - tp.hh - 4; } break;
      case 'left_of': o.base.x = tp.x - gap; break;
      case 'right_of': case 'next_to': o.base.x = tp.x + gap; break;
      case 'behind': case 'in': o.base.x = tp.x; o.z = tg !== 'char' ? (tg.z || 0) - 1 : -1; if (at.rel === 'in') o.base.y = tp.y; break;
    }
  }
  // chasers start behind what they chase, followers a bit further back
  for (const { o, d, mt } of built) {
    const m = mt.find(m => ['chase', 'follow'].includes(m.type)), tg = m && ids[m.target];
    if (!tg || tg === 'char' || d.at) continue;
    const tdir = { right: 1, left: -1 }[(byObj.get(tg)?.mt || []).find(x => x.dir)?.dir] || (tg.base.x < P.width / 2 ? 1 : -1);
    const [hw] = O.half(o, ctx), [thw] = O.half(tg, ctx);
    tg.base.x = Math.max(thw + hw * 2 + 30, Math.min(P.width - thw - hw * 2 - 30, tg.base.x));
    o.base.x = tg.base.x - tdir * (thw + hw + (m.type === 'follow' ? 90 : 30)); o.base.y = O.FLOOR - O.half(o, ctx)[1];
  }
  // 2) carrying: the carried thing rides on the carrier (or in the character's hand)
  for (const { o, mt } of built) for (const m of mt) if (m.type === 'carry') {
    const tg = ids[m.target]; if (!tg || tg === 'char' || tg === o) continue;
    const [, ohh] = O.half(o, ctx), [, thh] = O.half(tg, ctx);
    tg.parent = o.id; tg.base.x = 0; tg.base.y = -(ohh + thh); delete tg.tracks.x; delete tg.tracks.y;
  }
  // 3) one timeline: each motion starts when the one before ends, unless it says "with" (same time) or has a delay
  const spawn = (kind, opts) => { const x = OB().make(kind, opts); x.name = ''; P.objects.push(x); return x; };
  const order = built.slice(), firstStart = new Map();
  // things being chased move first so the chaser can aim at where they really are
  const chased = new Set(); for (const b of built) for (const m of b.mt) if (['chase', 'follow', 'flee'].includes(m.type) && ids[m.target] && ids[m.target] !== 'char') chased.add(ids[m.target]);
  order.sort((a, b) => (chased.has(b.o) ? 1 : 0) - (chased.has(a.o) ? 1 : 0));
  let cursor = start, prevStart = start, end = start;
  for (const { o, c, mt } of order) {
    for (const m of mt) {
      const tg = ids[m.target];
      let s = m.with ? prevStart : cursor;
      if (['chase', 'follow', 'flee'].includes(m.type) && tg && firstStart.has(tg)) s = firstStart.get(tg) + Math.round(fps * 0.3);
      s += Math.round((+m.delay || 0) * fps) + c * Math.round(fps * 0.25);
      let e = O.REL.includes(m.type)
        ? O.relMotion(o, m, { ...opt2(m, s), targetPos: f => targetPos(tg, f), target: tg && tg !== 'char' ? tg : null, spawn })
        : O.applyMotion(o, m.type, opt2(m, s));
      if (m.say && m.type !== 'talk') O.relMotion(o, { type: 'talk', say: m.say }, { ...opt2(m, s), spawn });
      if (+m.duration > 0) e = O.retime(o, s, e, s + Math.round(+m.duration * fps));
      if (!firstStart.has(o)) firstStart.set(o, s);
      prevStart = s; cursor = Math.max(cursor, e); end = Math.max(end, e);
    }
  }
  return end;
  function opt2(m, f) { return { start: f, fps, width: P.width, ctx, speed: m.speed, dir: m.dir, times: m.times, height: m.height === 'high' ? 210 : m.height === 'low' ? 70 : undefined }; }
}
// a line drawing from the AI model ({w,h,strokes:[[xs],[ys]]}) becomes an editable Grease Pencil drawing
function refig(o) {        // a figure's legs, wings and tail follow its new motion
  if (!o?.fig || !window.AnimFigures) return;
  window.AnimFigures.animate(o, P.objects.filter(x => x.parent === o.id && x.figPart), P.length, P.fps || 12, OB());
}
function drawingToSketch(o, dr, color) {
  const k = (o.w || 110) / Math.max(dr.w || 256, dr.h || 256), cx = (dr.w || 256) / 2, cy = (dr.h || 256) / 2;
  o.kind = 'sketch'; o.emoji = null;
  o.strokes = dr.strokes.map(([xs, ys]) => ({ pts: xs.map((x, i) => [Math.round((x - cx) * k * 10) / 10, Math.round((ys[i] - cy) * k * 10) / 10]), color: color || '#2b2d42', w: 4, smooth: true, closed: false, fill: null }));
}
function buildScene(sc, add, at) {
  const O = OB(), ai = window.Animator.ai, before = JSON.stringify(P);
  snapshot();
  const start = add ? (at ?? P.length) : 0, objs = sc.objects || [];
  // plan v2 (ids, places, timing, motions between objects) -> one shared timeline; older plans keep objects in parallel
  const v2 = objs.some(o => o.id || o.at || (o.motions || []).some(m => m.target || m.to || m.with || m.delay || m.duration || m.say || O.REL.includes(m.type)));
  const chars = objs.filter(o => o.kind === 'character'), others = objs.filter(o => o.kind !== 'character');
  if (!add) { P.objects = P.objects.filter(o => o.d3); P.loop = false; P.charHidden = P.charGone = !chars.length; P.bgKind = 'plain'; }
  else if (chars.length) P.charHidden = P.charGone = false;
  if (sc.background) {
    if (sc.background.kind === 'color' || !O.BGS.includes(sc.background.kind)) { P.bgKind = 'plain'; if (sc.background.color) P.background = sc.background.color; }
    else P.bgKind = sc.background.kind;
  }
  let end = start;
  if (chars.length && ai) {
    const CH = { chase: 'run', flee: 'run', follow: 'walk', go_to: 'walk', meet: 'walk', hug: 'cheer', talk: 'wave', look: 'idle', sleep: 'idle', eat: 'idle', push: 'punch', throw: 'punch', carry: 'walk' };
    const ms = (chars[0].motions || []).map(m => CH[m.type] ? { ...m, type: CH[m.type] } : m).filter(m => ai.labels.includes(m.type));
    const words = ms.map(m => (m.speed === 'fast' ? 'fast ' : m.speed === 'slow' ? 'slow ' : '') + m.type).join(' then ') || 'idle';
    const append = add && start > 0 && P.keys.length && !P.charGone;   // "then the character..." continues; otherwise the character gets new moves
    const last = append ? P.keys[P.keys.length - 1] : null;
    const g = ai.generateKeys(words, { startFrame: start + (last ? 6 : 0), x: last ? last.pose.x : (others.length ? 140 : 220), stage: aiStage ? P.width : 0 });
    if (!g.error) {
      if (append) P.keys.push(...g.keys); else P.keys = g.keys;
      sortKeys(); P.fps = g.fps; end = Math.max(end, g.length);
    }
  }
  const fps = P.fps || 12, list = [], built = [], ids = {}, cantDraw = new Set(), walkers = {};
  for (const d of others) for (let c = 0; c < Math.min(10, d.count || 1); c++) list.push([d, c]);
  list.forEach(([d, c], i) => {
    const kind = O.KINDS.includes(d.kind) || d.kind === 'thing' ? d.kind : 'ball';
    const size = (O.SIZES[kind] || 80) * (d.size === 'big' ? 1.5 : d.size === 'small' ? 0.6 : 1);
    const x = Math.round(P.width * (i + 1 + (chars.length ? 0.6 : 0)) / (list.length + 1 + (chars.length ? 0.6 : 0)));
    const o = O.make(kind, { x, y: 200, size, color: d.color, text: kind === 'thing' ? d.name : d.text });
    if (kind === 'thing') { o.emoji = d.emoji || null; o.name = d.name || ''; if (!d.color) o.color = '#9775fa'; }
    let rig = null;
    if (kind === 'thing') {   // the AI draws it: a figure from parts, else a drawing from the AI model, else a labelled shape
      rig = window.AnimFigures?.rig(o, () => O.make('sketch', {}), p => t('part.' + p)) || null;
      if (!rig) { let dr = d.drawing; try { dr = dr || window.AnimatorSceneAI?.draw?.(d.name, i); } catch {} if (dr?.strokes?.length) drawingToSketch(o, dr, d.color); else { o.emoji = null; cantDraw.add(d.name); } }
    }
    if (kind !== 'thing') o.name = '';
    const mt = (d.motions || []).filter(m => O.MOTIONS.includes(m.type) || O.REL.includes(m.type) || (kind === 'thing' && O.ACTS.includes(m.type))).map(m => ({ ...m }));
    const drops = mt.some(m => m.type === 'bounce' || m.type === 'fall');
    if (SKY.includes(kind)) o.base.y = kind === 'sun' ? 80 : 70 + (i % 3) * 30;
    else if (drops) o.base.y = 90;
    else if (kind === 'fish') o.base.y = 240;
    else if (kind === 'text') o.base.y = 110;
    else if (o.figKind === 'fly') o.base.y = 120 + (i % 3) * 30;
    else if (o.figKind === 'swim') o.base.y = 250;
    else o.base.y = O.FLOOR - (o.figFeet ?? O.half(o, ctx)[1]);
    if (kind === 'sun' || kind === 'cloud' || kind === 'tree') o.z = -1;
    if (kind === 'car' && !mt.length) mt.push({ type: 'move', dir: 'right' });
    if (kind === 'ball' && !mt.length) mt.push({ type: 'bounce' });
    // things that travel start on the side they leave from
    let dir = mt.find(m => ['move', 'roll', 'fly', 'walk', 'run'].includes(m.type) || (m.type === 'bounce' && m.dir))?.dir;
    if (!dir && kind === 'thing' && mt.some(m => m.type === 'walk' || m.type === 'run')) { dir = 'right'; mt.forEach(m => { if ((m.type === 'walk' || m.type === 'run') && !m.dir) m.dir = 'right'; }); }
    if (dir === 'right') o.base.x = Math.round(P.width * 0.15 + c * 20); else if (dir === 'left') o.base.x = Math.round(P.width * 0.85 - c * 20);
    if (kind === 'car' || kind === 'fish') o.base.sx = dir === 'left' ? -1 : 1;
    if (kind === 'thing' && o.emoji && dir === 'right') o.base.sx = -1;   // emoji animals face left: turn them to walk right
    if (o.fig && dir === 'left') o.base.sx = -1;   // our figures face right
    if (o.figKind === 'walk' && dir) { const nth = walkers[dir] = (walkers[dir] || 0) + 1; if (nth > 1) { o.base.y += (nth - 1) * 26; o.base.x += (dir === 'right' ? -1 : 1) * (nth - 1) * 70; } }   // animals walking the same way go one behind another
    if (c && !SKY.includes(kind) && !GROUND.includes(kind)) o.base.y += (c % 2 ? 1 : -1) * Math.ceil(c / 2) * 45;
    if (dir === 'right') o.base.x -= c * 40; else if (dir === 'left') o.base.x += c * 40;
    P.objects.push(...(rig?.before || []), o, ...(rig?.after || [])); built.push({ o, d, c, mt, parts: rig ? [...rig.before, ...rig.after] : null });
    if (d.id && !c) ids[d.id] = o;
  });
  for (const d of chars) if (d.id) ids[d.id] = 'char';
  const opt = (m, f) => ({ start: f, fps, width: P.width, ctx, speed: m.speed, dir: m.dir, times: m.times, height: m.height === 'high' ? 210 : m.height === 'low' ? 70 : undefined });
  if (!v2) {
    for (const { o, c, mt } of built) {
      let f = start + c * Math.round(fps * 0.25);
      o.mrec = { base: { ...o.base }, start: f, list: mt.map(m => ({ ...m })) };
      for (const m of mt) f = O.applyMotion(o, m.type, opt(m, f));
      end = Math.max(end, f);
    }
  } else end = Math.max(end, planV2(built, ids, start, fps));
  const len = Math.max(end + Math.round(fps * 0.5), start + fps * 2, add ? P.length : 0);
  if (len > 600) { P = fixProject(JSON.parse(before)); undoS.pop(); return 'long'; }
  P.length = len; frame = start;
  for (const b of built) if (b.parts) window.AnimFigures.animate(b.o, b.parts, len, fps, O);
  selObj = built.length && !chars.length ? built[built.length - 1].o.id : null;
  changed(true);
  return { objs: built.filter(b => !b.c).map(b => ({ o: b.o, mt: b.mt, n: built.filter(x => x.d === b.d).length })), chars: chars.length, cantDraw: [...cantDraw] };
}

let toastT;
function toast(text) {
  let el = $('toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.setAttribute('role', 'status'); document.body.append(el); }
  el.textContent = text; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 6000);
}
$('aiBtn').onclick = openAI;

// ---- Blender-like shell: menus, toolbar, drawing your own shapes, add menu (Shift+A) ----
let menuEl = null, menuBtn = null;
function closeMenu() { if (!menuEl) return; menuEl.remove(); menuEl = null; if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false'); menuBtn = null; }
function openMenu(x, y, items, btn) {
  closeMenu(); if (playing) stop();
  const m = document.createElement('div'); m.className = 'menu'; m.setAttribute('role', 'menu');
  m.innerHTML = items.map((it, i) => it === '-' ? '<div class="ms"></div>' : it.h ? `<div class="mh">${esc(it.h)}</div>`
    : `<button role="menuitem" data-i="${i}"${it.off ? ' disabled' : ''}><span class="ic">${it.ic || ''}</span>${esc(it.l)}${it.k ? `<span class="k">${esc(it.k)}</span>` : ''}</button>`).join('');
  document.body.append(m); menuEl = m; menuBtn = btn || null;
  const r = m.getBoundingClientRect();
  m.style.left = Math.max(4, Math.min(x, innerWidth - r.width - 4)) + 'px'; m.style.top = Math.max(4, Math.min(y, innerHeight - r.height - 4)) + 'px';
  m.addEventListener('click', e => { const b = e.target.closest('button[data-i]'); if (!b) return; const it = items[+b.dataset.i]; closeMenu(); it.a(); });
  if (btn) btn.setAttribute('aria-expanded', 'true');
  m.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
}
addEventListener('pointerdown', e => { if (menuEl && !menuEl.contains(e.target) && !e.target.closest('.mb')) closeMenu(); }, true);
addEventListener('keydown', e => {
  if (!menuEl) return;
  const bs = [...menuEl.querySelectorAll('button:not(:disabled)')], i = bs.indexOf(document.activeElement);
  if (e.key === 'Escape') closeMenu();
  else if (e.key === 'ArrowDown') bs[(i + 1) % bs.length]?.focus();
  else if (e.key === 'ArrowUp') bs[(i - 1 + bs.length) % bs.length]?.focus();
  else return;
  e.preventDefault(); e.stopImmediatePropagation();
}, true);
const ICON = { ball: '●', box: '■', star: '★', triangle: '▲', heart: '♥', sun: '☀', cloud: '☁', tree: '♣', bird: '🐦', fish: '🐟', car: '🚗', text: 'T', image: '🖼' };
const charThere = () => !P.charGone;
function addItems(at) {
  if (is3()) return addItems3();
  const k = kind => ({ l: t('kind.' + kind), ic: ICON[kind], a: () => kind === 'image' ? (pendingImg = 'new', $('imgFile').click()) : addObject(kind, placeAt(kind, at)) });
  return [
    { h: t('addHdr.shape') }, ...['ball', 'box', 'star', 'triangle', 'heart'].map(k),
    { h: t('addHdr.nature') }, ...['sun', 'cloud', 'tree'].map(k),
    { h: t('addHdr.more') }, ...['bird', 'fish', 'car'].map(k),
    '-', k('text'), k('image'), { l: t('addEmoji'), ic: '🙂', a: openEmoji },
    { l: t('addChar'), ic: '🧍', off: charThere(), a: addChar },
    '-', { h: t('addHdr.own') }, { l: t('addDraw'), ic: '✏️', k: 'P', a: () => { newDrawing = true; setMode('draw'); } }, { l: t('addPen'), ic: '✒️', a: () => { newDrawing = true; setMode('draw'); setTool('pen'); } }
  ];
}
// Shift+A over the stage puts the new thing under the mouse
function placeAt(kind, at) {
  if (!at || ['sun', 'cloud', 'bird', 'tree', 'car', 'box'].includes(kind)) return {};
  return { x: Math.round(at.x), y: Math.round(at.y) };
}
let overStage = false;
cv.addEventListener('pointerenter', () => overStage = true); cv.addEventListener('pointerleave', () => overStage = false);
function addMenuAt() {
  const r = cv.getBoundingClientRect(), at = overStage ? { ...mouse } : null;
  const x = overStage ? r.left + mouse.x * view.k + view.ox : r.left + 60, y = overStage ? r.top + mouse.y * view.k + view.oy : r.top + 40;
  openMenu(x, y, addItems(at && at.x > 0 && at.y > 0 && at.x < P.width && at.y < P.height ? at : null));
}
function addChar() {
  snapshot(); P.charGone = false; P.charHidden = false;
  if (!P.keys.length) P.keys = [{ frame: 0, ease: 'smooth', pose: restPose(P) }];
  selObj = null; changed(true);
}
function deleteSelected() {
  const o = curObj();
  if (o) { $('objDel').click(); return; }
  if (P.charGone) return;
  snapshot(); P.charGone = true; P.charHidden = true; changed(true);
}
// any thing: an emoji, or a name the AI's dictionary knows (krowa -> 🐄)
const EMOJIS = '🐱 🐶 🐭 🐰 🦊 🐻 🐼 🐨 🐯 🦁 🐮 🐷 🐸 🐵 🐔 🐧 🦆 🦉 🐴 🦄 🐝 🦋 🐌 🐞 🐢 🐍 🐙 🐬 🐳 🦈 🦖 🐉 🌵 🌲 🌸 🌻 🍎 🍌 🍕 🍩 🎂 ⚽ 🏀 🎈 🎁 ⚡ 🔥 💧 ❄️ 🌈 🌙 🚀 ✈️ 🚁 🚂 🚲 🏠 🏰 ⛵ 👻 👽 🤖 🎃 👑 💎 🔔 🎸 ❤️'.split(' ');
function openEmoji() {
  sheet(t('emojiT'), []);
  $('shBody').innerHTML = `<div style="grid-column:1/-1;display:flex;gap:6px"><input id="emojiIn" placeholder="${esc(t('emojiPh'))}" aria-label="${esc(t('emojiPh'))}"><button data-a="emoAdd" class="pri">${esc(t('emojiAdd'))}</button></div>
    <div class="emo" style="grid-column:1/-1">${EMOJIS.map(e => `<button data-a="emo:${e}" aria-label="${e}">${e}</button>`).join('')}</div>`;
  $('emojiIn').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addTyped(); } });
  setTimeout(() => $('emojiIn')?.focus(), 50);
}
function addTyped() {
  const v = ($('emojiIn')?.value || '').trim(); if (!v) return;
  const em = v.match(/\p{Extended_Pictographic}(\uFE0F|\u200D\p{Extended_Pictographic})*/u)?.[0];
  if (em) return addThing(em, v.replace(em, '').trim());
  const w = v.toLowerCase(), found = window.AnimatorSceneAI?.findEmoji?.(w) || window.AnimatorSceneAI?.findEmoji?.(w.split(/\s+/)[0]);
  addThing(found || null, v);
}
function addThing(emoji, name) {
  if (is3()) { add3('thing3', { emoji, text: name || '', name: name || '' }); closeSheet(); return; }
  const o = addObject('thing', { text: name || undefined });
  o.emoji = emoji; o.name = name || ''; o.color = '#9775fa';
  if (!emoji) o.text = name;
  o.base.y = OB().FLOOR - OB().half(o, ctx)[1]; changed();
}

// ---- modes like Blender: Object Mode, Edit Mode (move points), Draw Mode (brush, eraser, fill, shapes) ----
let tool = 'move', sketch = null, emode = 'object', editPt = null, eraseCur = null, newDrawing = false;
const DEF_TOOL = { object: 'move', edit: 'points', draw: 'brush' };
const editable = o => o && (o.kind === 'sketch' || o.kind === 'path');
// Blender: the modes you can pick depend on the active object
const isMesh3 = o => o && o.d3 && (window.View3D?.MESH_KINDS || []).includes(o.kind);
function modesFor(o) {
  if (is3()) return isMesh3(o) ? ['object', 'edit', 'sculpt'] : o?.kind === 'gp3' ? ['object', 'draw'] : o ? ['object'] : ['object', 'draw'];
  if (editable(o)) return ['object', 'edit', 'draw'];
  return o ? ['object'] : ['object', 'draw'];
}
function refreshModes() {
  const ok = modesFor(curObj());
  for (const op of $('modeSel').options) op.hidden = op.disabled = !ok.includes(op.value);
  if (!ok.includes(emode) && !(emode === 'draw' && !is3())) setMode('object');
}
function setMode(m) {
  if (is3() && m === 'draw' && v3) { if (curObj()?.kind !== 'gp3') add3('gp3'); if (!v3.setDraw(true)) m = 'object'; }
  if (is3() && m !== 'draw' && v3?.drawing) v3.setDraw(false);
  if (m === 'sculpt' && (!is3() || !v3?.setSculpt(true))) { toast(t('editNeedsMesh')); m = 'object'; }
  if (m !== 'sculpt' && v3?.sculpting) v3.setSculpt(false);
  if (is3()) { const on = m === 'edit' && !!v3?.setEdit(true); if (m === 'edit' && !on) { toast(t('editNeedsMesh')); m = 'object'; } if (m !== 'edit' && v3?.editing) v3.setEdit(false); }
  else if (m === 'edit' && !editable(curObj())) { toast(t('editNeedsDrawing')); m = 'object'; }
  emode = m; sketch = null; editPt = null; eraseCur = null;
  document.body.dataset.mode = m; $('modeSel').value = m; if (nOn) renderN(); if (typeof updateStatus === 'function') try { updateStatus(); } catch {}
  setTool(DEF_TOOL[m]);
}
$('modeSel').addEventListener('change', e => { setMode(e.target.value); e.target.blur(); });
function setTool(tl) {
  if (sketch && tl !== tool) sketch = null;
  tool = tl; closeMenu();
  for (const b of document.querySelectorAll('#tools [data-tool]')) b.setAttribute('aria-pressed', b.dataset.tool === tl);
  $('drawOpts').hidden = emode !== 'draw';
  $('vpHint').textContent = emode === 'draw' ? t('hint.' + tl) : emode === 'edit' ? t('hint.points') : '';
  cv.style.cursor = emode === 'draw' ? (tl === 'fill' ? 'cell' : tl === 'eraser' ? 'none' : 'crosshair') : '';
  if (is3()) { v3?.setMode({ move: 'translate', rotate: 'rotate', scale: 'scale' }[tl] || 'translate'); $('vpHint').textContent = t(emode === 'edit' ? 'hint.mesh' : emode === 'draw' ? 'hint.' + tl : emode === 'sculpt' ? 'hint.sculpt' : 'hint3d'); }
  if (P) fit();
}
window.I18N?.onChange(() => { setTool(tool); if (chatEl() && !chatEl().hidden) renderChat(); });
document.querySelectorAll('#tools [data-tool]').forEach(b => b.onclick = () => { if (is3() && emode === 'edit' && v3) { v3.startModal({ move: 'move', rotate: 'rot', scale: 'scale' }[b.dataset.tool] || 'move'); return; } setTool(b.dataset.tool); });
$('toolAdd').onclick = e => { const r = e.currentTarget.getBoundingClientRect(); openMenu(r.right + 4, r.top, addItems()); };
for (const id of ['drawFill', 'drawSmooth']) $(id).onclick = e => e.currentTarget.setAttribute('aria-pressed', e.currentTarget.getAttribute('aria-pressed') !== 'true');
$('newLayer').onclick = () => { if (is3()) { add3('gp3'); setMode('draw'); return; } newDrawing = true; selObj = null; changed(); toast(t('newLayerHint')); };
const pressed = id => $(id).getAttribute('aria-pressed') === 'true';
const brushW = () => Math.max(1, Math.min(80, +$('drawW').value || 6));
function toolKeys(e) {
  const k = e.key.toLowerCase();
  if (k === 'tab' && !is3() && !e.ctrlKey) {
    if (emode !== 'object') { setMode('object'); return true; }
    if (editable(curObj())) { setMode('edit'); return true; }
    return false;
  }
  if (is3()) return false;
  if (emode === 'draw') {
    const tk = { b: 'brush', e: 'eraser', f: 'fill', l: 'line' }[k];
    if (tk && !e.ctrlKey && !e.altKey) { setTool(tk); return true; }
    if (k === 'escape') { if (sketch) { sketch = null; draw(); } else setMode('object'); return true; }
    if (k === 'enter' && tool === 'pen' && sketch) { finishStroke(false); return true; }
    if (k === 'backspace' && tool === 'pen' && sketch) { sketch.pts.pop(); if (!sketch.pts.length) sketch = null; draw(); return true; }
  }
  if (emode === 'edit') {
    if (k === 'escape') { setMode('object'); return true; }
    if ((k === 'x' || k === 'delete') && editPt) { deletePoint(); return true; }
    if (['g', 'r', 's', 'i'].includes(k)) return true;
  }
  return false;
}
// the object's own space (its position, turn and size at this frame)
function objMatrix(o) {
  const st = OB().stateAt(o, frame);
  return (OB().parentMatrix(o, frame) || new DOMMatrix()).translate(st.x, st.y).rotate(st.rot).scale(st.sx || 1e-3, st.sy || 1e-3);
}
const toLocal = (o, x, y) => { const q = objMatrix(o).inverse().transformPoint({ x, y }); return [+q.x.toFixed(1), +q.y.toFixed(1)]; };
const scaleOf = o => { const m = objMatrix(o); return Math.hypot(m.a, m.b) || 1; };
function drawTarget() {
  const o = curObj();
  if (o && o.kind === 'sketch' && !o.hidden && !newDrawing) return o;
  newDrawing = false;
  const s = OB().make('sketch', { x: Math.round(P.width / 2), y: Math.round(P.height / 2), color: $('drawColor').value });
  s.name = ''; s.strokes = []; P.objects.push(s); selObj = s.id;
  return s;
}
function addStroke(worldPts, closed, opts = {}) {
  if (!worldPts.length) return;
  const o = drawTarget(), k = scaleOf(o), col = $('drawColor').value;
  o.strokes.push({ pts: worldPts.map(([x, y]) => toLocal(o, x, y)), color: col, w: +(brushW() / k).toFixed(2), smooth: opts.smooth ?? false, closed, fill: closed && pressed('drawFill') ? col : null });
  changed();
}
function ellipsePts(x0, y0, x1, y1, n = 48) { const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = Math.abs(x1 - x0) / 2, ry = Math.abs(y1 - y0) / 2; return Array.from({ length: n }, (_, i) => [cx + Math.cos(i / n * TAU) * rx, cy + Math.sin(i / n * TAU) * ry]); }
function shapeEnd(s, e) {
  let [x, y] = [s.b[0], s.b[1]];
  if (e?.shiftKey) { const d = Math.max(Math.abs(x - s.a[0]), Math.abs(y - s.a[1])); x = s.a[0] + Math.sign(x - s.a[0] || 1) * d; y = s.a[1] + Math.sign(y - s.a[1] || 1) * d; }
  return [x, y];
}
function finishStroke(closed, e) {
  const s = sketch; sketch = null; if (!s) return;
  snapshot();
  if (s.kind === 'brush') {
    const p = s.pts; let len = 0; for (let i = 1; i < p.length; i++) len += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    if (len < 2 * s.k) { addStroke([p[0]], false); return; }   // a dot
    const loop = p.length > 8 && Math.hypot(p.at(-1)[0] - p[0][0], p.at(-1)[1] - p[0][1]) < Math.max(20 * s.k, len * 0.08);
    let pts = simplify(p, 0.6 * s.k); if (loop && pts.length > 3) pts = pts.slice(0, -1);
    addStroke(pts, loop, { smooth: pressed('drawSmooth') });
  } else if (s.kind === 'line') addStroke([s.a, s.b], false);
  else if (s.kind === 'rect') { const [x, y] = shapeEnd(s, e); addStroke([s.a, [x, s.a[1]], [x, y], [s.a[0], y]], true); }
  else if (s.kind === 'ellipse') { const [x, y] = shapeEnd(s, e); addStroke(ellipsePts(s.a[0], s.a[1], x, y), true); }
  else if (s.kind === 'pen') { if (s.pts.length >= 2) addStroke(s.pts, closed); else draw(); }
}
// eraser: cuts strokes wherever it passes
function eraseAt(x, y, r) {
  let hit = false;
  for (const o of objs2()) {
    if (o.hidden || (o.kind !== 'sketch' && o.kind !== 'path')) continue;
    const [lx, ly] = toLocal(o, x, y), lr = r / scaleOf(o);
    const strokes = o.kind === 'sketch' ? o.strokes : [{ pts: o.pts, closed: o.closed, fill: o.fill ? o.color : null, w: o.lw, color: o.color, smooth: o.smooth }];
    const out = [];
    for (const st of strokes) {
      const near = ([px, py]) => Math.hypot(px - lx, py - ly) <= lr + st.w / 2;
      if (!st.pts.some(near) && !segNear(st, lx, ly, lr)) { out.push(st); continue; }
      hit = true;
      const dense = resample(st.pts, st.closed, Math.max(0.5, lr / 3));
      let cur = [];
      for (const p of dense) { if (near(p)) { if (cur.length) out.push({ ...st, pts: cur, closed: false, fill: null }); cur = []; } else cur.push(p.map(v => +v.toFixed(1))); }
      if (cur.length) out.push({ ...st, pts: cur, closed: false, fill: null });
    }
    const kept = out.filter(s => s.pts.length > 1 || (s.pts.length === 1 && strokes.some(o0 => o0.pts.length === 1 && o0 === s)));
    if (o.kind === 'sketch') o.strokes = kept;
    else if (hit) { o.kind = 'sketch'; o.strokes = kept; delete o.pts; }
  }
  return hit;
}
function segNear(st, x, y, r) {
  const p = st.pts, n = p.length, lim = (r + st.w / 2) ** 2;
  for (let i = 0; i < n - 1 + (st.closed ? 1 : 0); i++) {
    const [ax, ay] = p[i], [bx, by] = p[(i + 1) % n], dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1;
    const t0 = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l));
    if ((ax + dx * t0 - x) ** 2 + (ay + dy * t0 - y) ** 2 <= lim) return true;
  }
  return false;
}
function resample(p, closed, step) {
  const out = [], pts = closed ? [...p, p[0]] : p;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / step));
    for (let j = 0; j < n; j++) out.push([ax + (bx - ax) * j / n, ay + (by - ay) * j / n]);
  }
  if (!closed) out.push(pts.at(-1));
  return out;
}
// fill: click inside a closed shape to paint it (click again with the same colour to clear)
function fillAt(x, y) {
  const col = $('drawColor').value, list = objs2().filter(o => !o.hidden && (o.kind === 'sketch' || o.kind === 'path')).reverse();
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  try { return fillIn(list, col, x, y); } finally { ctx.restore(); }
}
function fillIn(list, col, x, y) {
  for (const o of list) {
    const [lx, ly] = toLocal(o, x, y);
    if (o.kind === 'path') { if (!o.closed) continue; const pa = new Path2D(); OB().strokePath(pa, o.pts, o.smooth, true); if (ctx.isPointInPath(pa, lx, ly)) { snapshot(); o.fill = !(o.fill && o.color === col) || o.color !== col; o.color = col; changed(); return true; } continue; }
    for (let i = o.strokes.length - 1; i >= 0; i--) {
      const st = o.strokes[i]; if (st.pts.length < 3) continue;
      const pa = new Path2D(); OB().strokePath(pa, st.pts, st.smooth, true);
      if (st.closed || Math.hypot(st.pts[0][0] - st.pts.at(-1)[0], st.pts[0][1] - st.pts.at(-1)[1]) < 25) {
        if (ctx.isPointInPath(pa, lx, ly)) { snapshot(); st.closed = true; st.fill = st.fill === col ? null : col; changed(); return true; }
      }
    }
  }
  toast(t('fillMiss')); return false;
}
// Edit Mode: the points of the selected drawing
function pointsOf(o) { return o.kind === 'path' ? [{ pts: o.pts }] : o.strokes; }
function nearestPoint(o, x, y, rad) {
  const m = objMatrix(o); let best = null, bd = rad * rad;
  pointsOf(o).forEach((st, si) => st.pts.forEach(([px, py], pi) => { const q = m.transformPoint({ x: px, y: py }), d = (q.x - x) ** 2 + (q.y - y) ** 2; if (d < bd) { bd = d; best = { o, si, pi }; } }));
  return best;
}
function deletePoint() {
  const { o, si, pi } = editPt; snapshot();
  const st = pointsOf(o)[si]; st.pts.splice(pi, 1);
  if (o.kind === 'sketch' && st.pts.length < 2) o.strokes.splice(si, 1);
  if (o.kind === 'path' && o.pts.length < 2) { P.objects = P.objects.filter(x => x !== o); selObj = null; setMode('object'); }
  editPt = null; changed();
}
cv.addEventListener('pointerdown', e => {
  if (e.button !== 0 || modal || is3()) return;
  const pt = toProj(e);
  if (emode === 'draw') {
    e.stopImmediatePropagation(); cv.setPointerCapture(e.pointerId);
    if (tool === 'brush') { sketch = { kind: 'brush', pts: [[pt.x, pt.y]], k: pt.k }; draw(); return; }
    if (tool === 'line' || tool === 'rect' || tool === 'ellipse') { sketch = { kind: tool, a: [pt.x, pt.y], b: [pt.x, pt.y], k: pt.k }; draw(); return; }
    if (tool === 'eraser') { snapshot(); sketch = { kind: 'erase', k: pt.k, any: false }; if (eraseAt(pt.x, pt.y, brushW() * 1.5)) sketch.any = true; changed(); return; }
    if (tool === 'fill') { fillAt(pt.x, pt.y); return; }
    if (tool === 'pen') {
      if (sketch && sketch.pts.length >= 3) { const [x0, y0] = sketch.pts[0]; if (Math.hypot(pt.x - x0, pt.y - y0) < 12 * pt.k) { finishStroke(true); return; } }
      if (!sketch) sketch = { kind: 'pen', pts: [], k: pt.k };
      sketch.pts.push([pt.x, pt.y]); draw(); return;
    }
  }
  if (emode === 'edit') {
    e.stopImmediatePropagation();
    const o = curObj(); const hitp = o && editable(o) && nearestPoint(o, pt.x, pt.y, 16 * pt.k);
    if (hitp) { snapshot(); editPt = hitp; editPt.drag = true; cv.setPointerCapture(e.pointerId); draw(); return; }
    const other = hitObjects(pt, true) || hitObjects(pt, false);
    if (other && editable(other)) { selObj = other.id; editPt = null; changed(); }
    else { editPt = null; draw(); }
    return;
  }
  if (tool === 'rotate' || tool === 'scale') {
    const hitO = hitObjects(pt, true) || hitObjects(pt, false); if (!hitO) return;
    e.stopImmediatePropagation(); selObj = hitO.id; snapshot();
    const c = OB().worldPoint(hitO, frame);
    drag = { obj: hitO, mode: tool === 'rotate' ? 'rot' : 'scale', st: OB().stateAt(hitO, frame), c, last: pt, d0: Math.hypot(pt.x - c.x, pt.y - c.y) || 1, a0: Math.atan2(pt.y - c.y, pt.x - c.x) };
    cv.setPointerCapture(e.pointerId); changed();
  }
}, true);
cv.addEventListener('pointermove', e => {
  if (is3()) return;
  const pt = toProj(e);
  if (emode === 'draw' && tool === 'eraser') { eraseCur = [pt.x, pt.y]; if (sketch && (e.buttons & 1)) { if (eraseAt(pt.x, pt.y, brushW() * 1.5)) { sketch.any = true; changed(); return; } } draw(); return; }
  if (emode === 'edit' && editPt?.drag && (e.buttons & 1)) {
    const st = pointsOf(editPt.o)[editPt.si]; st.pts[editPt.pi] = toLocal(editPt.o, pt.x, pt.y); changed(); e.stopImmediatePropagation(); return;
  }
  if (!sketch) return;
  if (sketch.kind === 'pen') { sketch.hover = [pt.x, pt.y]; draw(); return; }
  if (!(e.buttons & 1)) return;
  if (sketch.kind === 'brush') { const [lx, ly] = sketch.pts[sketch.pts.length - 1]; if (Math.hypot(pt.x - lx, pt.y - ly) > 1.2 * pt.k) { sketch.pts.push([pt.x, pt.y]); draw(); } }
  else if (sketch.b) { sketch.b = [pt.x, pt.y]; sketch.shift = e.shiftKey; draw(); }
  e.stopImmediatePropagation();
}, true);
cv.addEventListener('pointerup', e => {
  if (editPt) editPt.drag = false;
  if (!sketch || sketch.kind === 'pen') return;
  if (sketch.kind === 'erase') { if (!sketch.any) undoS.pop(); sketch = null; changed(); return; }
  if (sketch.b && Math.hypot(sketch.b[0] - sketch.a[0], sketch.b[1] - sketch.a[1]) < 3 * sketch.k) { sketch = null; draw(); return; }
  finishStroke(false, e);
}, true);
cv.addEventListener('pointerleave', () => { if (eraseCur) { eraseCur = null; draw(); } });
cv.addEventListener('dblclick', () => { if (emode === 'draw' && tool === 'pen' && sketch) { sketch.pts.pop(); finishStroke(false); } });
// fewer points, same shape (Ramer-Douglas-Peucker)
function simplify(pts, eps) {
  if (pts.length < 3) return pts;
  const [a, b] = [pts[0], pts[pts.length - 1]]; let md = 0, mi = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
    const d = l < 1e-6 ? Math.hypot(x - a[0], y - a[1]) : Math.abs(dy * x - dx * y + b[0] * a[1] - b[1] * a[0]) / l;
    if (d > md) { md = d; mi = i; }
  }
  if (md <= eps) return [a, b];
  return [...simplify(pts.slice(0, mi + 1), eps).slice(0, -1), ...simplify(pts.slice(mi), eps)];
}
function drawSketch(hs) {
  ctx.save(); ctx.lineJoin = ctx.lineCap = 'round';
  const col = $('drawColor').value, w = brushW();
  if (sketch) {
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath();
    if (sketch.kind === 'brush' || sketch.kind === 'pen') {
      sketch.pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      if (sketch.kind === 'pen' && sketch.hover) ctx.lineTo(...sketch.hover);
      ctx.stroke();
      if (sketch.kind === 'pen') for (const [i, [x, y]] of sketch.pts.entries()) { ctx.beginPath(); ctx.arc(x, y, (i ? 4 : 6) * hs, 0, TAU); ctx.fillStyle = i ? '#fff' : '#ffa028'; ctx.fill(); ctx.strokeStyle = '#15151a'; ctx.lineWidth = 1.5 * hs; ctx.stroke(); }
    } else if (sketch.b) {
      const [x, y] = shapeEnd(sketch, { shiftKey: sketch.shift });
      if (sketch.kind === 'line') { ctx.moveTo(...sketch.a); ctx.lineTo(...sketch.b); }
      else if (sketch.kind === 'rect') ctx.rect(sketch.a[0], sketch.a[1], x - sketch.a[0], y - sketch.a[1]);
      else ellipsePts(sketch.a[0], sketch.a[1], x, y).forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)), ctx.closePath();
      if (sketch.kind !== 'line' && pressed('drawFill')) { ctx.fillStyle = col; ctx.fill(); }
      ctx.stroke();
    }
  }
  if (emode === 'draw' && tool === 'eraser' && eraseCur) { ctx.beginPath(); ctx.arc(eraseCur[0], eraseCur[1], w * 1.5, 0, TAU); ctx.lineWidth = 1.5 * hs; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.setLineDash([3 * hs, 3 * hs]); ctx.strokeStyle = '#15151a'; ctx.stroke(); }
  const o = emode === 'edit' && curObj();
  if (o && editable(o)) {
    const m = objMatrix(o);
    pointsOf(o).forEach((st, si) => st.pts.forEach(([px, py], pi) => {
      const q = m.transformPoint({ x: px, y: py }), on = editPt && editPt.si === si && editPt.pi === pi;
      ctx.beginPath(); ctx.rect(q.x - 3.5 * hs, q.y - 3.5 * hs, 7 * hs, 7 * hs); ctx.fillStyle = on ? '#ffa028' : '#1d1d1d'; ctx.fill(); ctx.lineWidth = 1.2 * hs; ctx.strokeStyle = '#fff'; ctx.stroke();
    }));
  }
  ctx.restore();
}
// faint grid around the camera, like Blender's 2D views
function drawGrid(d, k) {
  const W0 = cv.width / d, H0 = cv.height / d, x0 = -view.ox / k, y0 = -view.oy / k, x1 = x0 + W0 / k, y1 = y0 + H0 / k;
  let step = 40; while (step * k < 14) step *= 5;
  ctx.save(); ctx.lineWidth = 1 / k;
  for (let x = Math.floor(x0 / step) * step; x <= x1; x += step) { ctx.strokeStyle = Math.round(x / step) % 5 ? 'rgba(255,255,255,.035)' : 'rgba(255,255,255,.08)'; ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1); ctx.stroke(); }
  for (let y = Math.floor(y0 / step) * step; y <= y1; y += step) { ctx.strokeStyle = Math.round(y / step) % 5 ? 'rgba(255,255,255,.035)' : 'rgba(255,255,255,.08)'; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); }
  ctx.restore();
}

// top menus
const MENUS = {
  fileBtn: () => [
    { l: t('new2d'), ic: '📄', a: () => load(blankProject()) }, { l: t('new3d'), ic: '🧊', a: () => load(blank3d()) }, { l: t('open'), ic: '📂', a: () => $('openFile').click() },
    { l: t('save'), ic: '💾', a: () => { fileSheet(); saveProject(); } }, { l: t('sample'), a: () => load(sampleProject()) },
    '-', { l: t('export'), ic: '🎞', a: () => $('expBtn').click() }],
  mEdit: () => [
    { l: t('undo'), k: 'Ctrl Z', a: () => $('undo').click(), off: $('undo').disabled }, { l: t('redo'), k: 'Ctrl Shift Z', a: () => $('redo').click(), off: $('redo').disabled },
    '-', { l: t('mKey'), k: 'I', a: () => bkeys(new KeyboardEvent('keydown', { key: 'i' })) }, { l: t('delKey'), k: 'Alt I', a: () => $('delKey').click() },
    '-', { l: t('copyPose'), a: () => $('copyPose').click(), off: !!curObj() || P.charGone }, { l: t('pastePose'), a: () => $('pastePose').click(), off: !!curObj() || P.charGone || $('pastePose').disabled }],
  mAdd: () => addItems(),
  mObject: () => { const o = curObj(), none = !o && P.charGone; return [
    { l: t('objDup'), k: 'Shift D', off: !o, a: () => $('objDup').click() },
    { l: o ? t('objDel') : t('mDelChar'), k: 'X', off: none, a: deleteSelected },
    { l: t('mHide'), k: 'H', off: none, a: () => { snapshot(); if (o) o.hidden = !o.hidden; else P.charHidden = !P.charHidden; changed(); } },
    { l: t('mHideAll'), k: 'Alt H', a: () => { snapshot(); P.objects.forEach(x => x.hidden = false); P.charHidden = !!P.charGone; changed(); } },
    '-', { l: t('mKey'), k: 'I', off: none, a: () => { if (o) { snapshot(); OB().keyAll(o, frame); changed(); } else $('addKey').click(); } },
    { l: t('clearAnim'), off: !o, a: () => $('oClear').click() },
    ...(isMesh3(o) ? ['-', { l: t('shadeSmooth'), a: () => { snapshot(); o.smooth = true; changed(); } }, { l: t('shadeFlat'), a: () => { snapshot(); o.smooth = false; changed(); } }] : []),
    ...(o?.d3 ? [{ l: t('mParentTo'), k: 'Ctrl P', a: parentMenu3 }] : []), ...(isMesh3(o) ? [{ l: t('mApply'), k: 'Ctrl A', a: applyMenu3 }] : []),
    { l: t('mParentNone'), off: !o || !o.parent, a: () => { $('oParent').value = ''; $('oParent').dispatchEvent(new Event('change')); } },
    '-', { l: t('objUp'), off: !o, a: () => $('objUp').click() }, { l: t('objDown'), off: !o, a: () => $('objDown').click() }]; },
  mView: () => [
    { l: t('mFit'), k: 'Home', a: resetView }, { l: t('zIn'), k: 'Wheel', a: () => $('zIn').click() }, { l: t('zOut'), a: () => $('zOut').click() },
    '-', { l: t('mCurves'), k: 'Tab', a: () => $('dsMode').click() }, { l: t('mOnion'), a: () => $('onion').click() },
    { l: t('wsAnim'), a: () => setWs(!document.body.classList.contains('ws-anim')) }, { l: t('nSidebar'), k: 'N', a: () => toggleN() }, '-', { l: t('renderT'), k: 'F12', a: renderImage }, ...(is3() ? [{ l: t('shading'), k: 'Z', a: shadingMenu }] : [])]
};
for (const id in MENUS) {
  const b = $(id);
  b.onclick = () => { if (menuBtn === b) { closeMenu(); return; } const r = b.getBoundingClientRect(); openMenu(r.left, r.bottom + 2, MENUS[id](), b); };
  b.addEventListener('pointerenter', () => { if (menuEl && menuBtn && menuBtn !== b) b.click(); });
}
// workspaces: Layout, Animation (bigger Dope Sheet)
function setWs(anim) {
  document.body.classList.toggle('ws-anim', anim);
  $('wsLayout').setAttribute('aria-selected', !anim); $('wsAnim').setAttribute('aria-selected', anim);
  renderTimeline(); fit();
}
$('wsLayout').onclick = () => setWs(false); $('wsAnim').onclick = () => setWs(true);
// properties editor tabs
// ---- Properties: Modifiers and Material tabs (3D meshes), like Blender ----
var ptab = 'obj';
function setTab(w) {
  if (w === true) w = 'scene'; if (w === false) w = 'obj'; ptab = w;
  for (const [id, k] of [['paneObj', 'obj'], ['paneScene', 'scene'], ['paneMod', 'mod'], ['paneMat', 'mat']]) $(id).hidden = k !== w;
  for (const [id, k] of [['tabObj', 'obj'], ['tabScene', 'scene'], ['tabMod', 'mod'], ['tabMat', 'mat']]) $(id).setAttribute('aria-selected', k === w);
  renderModPane(); renderMatPane();
}
$('tabObj').onclick = () => setTab('obj'); $('tabScene').onclick = () => setTab('scene');
$('tabMod').onclick = () => setTab('mod'); $('tabMat').onclick = () => setTab('mat');
const MODS = ['subsurf', 'mirror', 'array', 'solidify', 'bevel'];
function renderModPane() {
  const el = $('paneMod'); if (el.hidden || (el.contains(document.activeElement) && document.activeElement.matches('input,select'))) return;
  const o = curObj();
  if (!isMesh3(o)) { el.innerHTML = `<p class="note" style="padding:8px">${esc(t('modNeedsMesh'))}</p>`; return; }
  const ms = o.mods || [];
  el.innerHTML = `<div class="addmod"><select id="modAdd"><option value="">${esc(t('modAdd'))}</option>${MODS.map(m => `<option value="${m}">${esc(t('mod.' + m))}</option>`).join('')}</select></div>` +
    ms.map((m, i) => `<div class="modc" data-i="${i}"><div class="mh"><span>${esc(t('mod.' + m.type))}</span>
      <button data-a="show" aria-pressed="${m.show !== false}" title="${esc(t('modShow'))}">👁</button><button data-a="up" title="${esc(t('objUp'))}"${i ? '' : ' disabled'}>↑</button>
      <button data-a="apply">${esc(t('modApply'))}</button><button data-a="del" title="${esc(t('opDelete'))}">✕</button></div>` +
      (m.type === 'subsurf' ? `<div class="row"><label>${esc(t('modLevels'))}</label><input type="number" min="0" max="3" data-f="levels" value="${m.levels ?? 1}"></div>` : '') +
      (m.type === 'mirror' ? `<div class="row axb"><label>${esc(t('modAxis'))}</label>${['x', 'y', 'z'].map(a => `<button data-a="axis" data-v="${a}" aria-pressed="${(m.axis || 'x') === a}">${a.toUpperCase()}</button>`).join('')}</div>` : '') +
      (m.type === 'solidify' ? `<div class="row"><label>${esc(t('modThick'))}</label><input type="number" step="0.01" min="-10" max="10" data-f="th" value="${m.th ?? 0.1}"></div>` : '') +
      (m.type === 'bevel' ? `<div class="row"><label>${esc(t('modAmount'))}</label><input type="number" step="0.01" min="0.001" max="5" data-f="w" value="${m.w ?? 0.1}"></div><div class="row"><label>${esc(t('modAngle'))}</label><input type="number" step="1" min="0" max="180" data-f="limit" value="${m.limit ?? 30}"></div>` : '') +
      (m.type === 'array' ? `<div class="row"><label>${esc(t('modCount'))}</label><input type="number" min="1" max="50" data-f="count" value="${m.count ?? 2}"></div>
        <div class="row"><label>${esc(t('modOffset'))}</label>${['ox', 'oy', 'oz'].map((k, j) => `<input type="number" step="0.1" data-f="${k}" value="${m[k] ?? (j ? 0 : 1)}" style="width:52px" aria-label="${k}">`).join('')}</div>` : '') + '</div>').join('');
  $('modAdd').onchange = e => { if (!e.target.value) return; addMod(o, e.target.value); };
}
function addMod(o, type, extra = {}) {
  snapshot(); o.mods = o.mods || [];
  o.mods.push(Object.assign(type === 'subsurf' ? { type, levels: 1 } : type === 'mirror' ? { type, axis: 'x' } : type === 'solidify' ? { type, th: 0.1 } : type === 'bevel' ? { type, w: 0.1, limit: 30 } : { type, count: 2, ox: 1, oy: 0, oz: 0 }, extra));
  changed(); renderModPane();
}
$('paneMod').addEventListener('click', e => {
  const b = e.target.closest('button[data-a]'), c = e.target.closest('.modc'), o = curObj(); if (!b || !c || !o?.mods) return;
  const i = +c.dataset.i, m = o.mods[i]; snapshot();
  if (b.dataset.a === 'show') m.show = m.show === false;
  if (b.dataset.a === 'del') o.mods.splice(i, 1);
  if (b.dataset.a === 'up' && i) [o.mods[i - 1], o.mods[i]] = [o.mods[i], o.mods[i - 1]];
  if (b.dataset.a === 'axis') m.axis = b.dataset.v;
  if (b.dataset.a === 'apply') {   // only the first modifier can be applied, like Blender (others keep working on top)
    const base = window.View3D.meshOf(o), before = o.mods.slice(0, i);
    if (before.length) { toast(t('modApplyFirst')); undoS.pop(); return; }
    const r = window.View3D.applyMods(base, [{ ...m, show: true }]);
    o.mesh = { v: r.v.map(p => p.map(x => +x.toFixed(5))), f: r.f, e: r.e || [] }; o.mv = (o.mv || 0) + 1; o.mods.splice(i, 1);
  }
  changed(); renderModPane();
});
$('paneMod').addEventListener('change', e => {
  const f = e.target.dataset.f, c = e.target.closest('.modc'), o = curObj(); if (!f || !c || !o?.mods) return;
  snapshot(); const m = o.mods[+c.dataset.i], v = +e.target.value;
  m[f] = f === 'levels' ? Math.max(0, Math.min(3, Math.round(v))) : f === 'count' ? Math.max(1, Math.min(50, Math.round(v))) : v;
  e.target.blur(); changed(); renderModPane();
});
function renderMatPane() {
  const el = $('paneMat'); if (el.hidden || (el.contains(document.activeElement) && document.activeElement.matches('input,select'))) return;
  const o = curObj();
  if (!o || !o.d3 || !isMesh3(o)) { el.innerHTML = `<p class="note" style="padding:8px">${esc(t('modNeedsMesh'))}</p>`; return; }
  const M = o.mat || {};
  const sl = (k, lbl, max, v) => `<div class="row"><label>${esc(t(lbl))}</label><input type="range" min="0" max="${max}" step="0.01" data-m="${k}" value="${v}"><span class="note" style="width:34px">${(+v).toFixed(2)}</span></div>`;
  el.innerHTML = `<div class="matp"><div class="row"><label>${esc(t('matBase'))}</label><input type="color" id="matColor" value="${o.color}"></div>
    ${sl('metal', 'matMetal', 1, M.metal ?? 0)}${sl('rough', 'matRough', 1, M.rough ?? 0.5)}${sl('emit', 'matEmit', 10, M.emit ?? 0)}
    <div class="row"><label>${esc(t('matShade'))}</label><button id="shFlat" aria-pressed="${!o.smooth}">${esc(t('shadeFlat'))}</button><button id="shSmooth" aria-pressed="${!!o.smooth}">${esc(t('shadeSmooth'))}</button></div></div>`;
  $('matColor').onchange = e => { snapshot(); o.color = e.target.value; changed(); };
  el.querySelectorAll('input[data-m]').forEach(r => {
    r.onpointerdown = () => snapshot();
    r.oninput = e => { o.mat = o.mat || {}; o.mat[e.target.dataset.m] = +e.target.value; e.target.nextElementSibling.textContent = (+e.target.value).toFixed(2); v3?.render(); };
    r.onchange = () => { r.blur(); changed(); };
  });
  $('shFlat').onclick = () => { snapshot(); o.smooth = false; changed(); renderMatPane(); };
  $('shSmooth').onclick = () => { snapshot(); o.smooth = true; changed(); renderMatPane(); };
}

// right click on the stage: the object menu, like Blender's context menu
cv.addEventListener('contextmenu', e => {
  if (modal || sketch) { e.preventDefault(); return; }
  e.preventDefault(); const pt = toProj(e), h = hitObjects(pt, true) || hitObjects(pt, false);
  if (h && h.id !== selObj) { selObj = h.id; changed(); }
  openMenu(e.clientX, e.clientY, MENUS.mObject());
});


// ---- 3D: a second space next to 2D, like Blender's 2D Animation and General workspaces ----
const ICON3 = { cube: '■', sphere: '●', cylinder: '▮', cone: '▲', torus: '◯', plane: '▭', ico: '⬢', camera: '🎥', light: '💡' };
function separate3() {
  const o = curObj(), m = v3?.separate(); if (!m) { toast(t('sepNone')); return; }
  const c = clone(o); c.id = OB().make(o.kind).id; c.mesh = m; c.mv = (o.mv || 0) + 1; c.name = (o.name && o.name !== o.kind ? o.name : t('kind.' + o.kind)) + '.001';
  P.objects.splice(P.objects.indexOf(o) + 1, 0, c); changed(); toast(t('sepDone'));
}
function parentMenu3() {   // Ctrl+P: set parent (keeps the object where it is)
  const o = curObj(); if (!o?.d3) return;
  const bad = OB().descendants(o), list = vis().filter(x => !bad.has(x.id));
  openMenu(scrMouse.x || 300, scrMouse.y || 300, [{ h: t('mParentTo') }, ...list.map(x => ({ l: objName(x), a: () => { $('oParent').value = x.id; $('oParent').dispatchEvent(new Event('change')); } })), ...(o.parent ? ['-', { l: t('mParentNone'), k: 'Alt P', a: () => { $('oParent').value = ''; $('oParent').dispatchEvent(new Event('change')); } }] : [])]);
}
function applyMenu3() {    // Ctrl+A: bake rotation and scale (or everything) into the mesh, like Blender's Apply
  const o = curObj(); if (!isMesh3(o)) return;
  const go = all => () => {
    const T = window.THREE, s = OB().stateAt(o, frame), D = Math.PI / 180;
    const M = new T.Matrix4().compose(new T.Vector3(all ? s.x : 0, all ? s.y : 0, all ? s.z : 0), new T.Quaternion().setFromEuler(new T.Euler(s.rx * D, s.ry * D, s.rz * D, 'ZYX')), new T.Vector3(s.sx, s.sy, s.sz));
    snapshot(); const m = JSON.parse(JSON.stringify(window.View3D.meshOf(o)));
    m.v = m.v.map(p => { const q = new T.Vector3(...p).applyMatrix4(M); return [q.x, q.y, q.z].map(x => Math.round(x * 1e5) / 1e5); });
    if (M.determinant() < 0) m.f = m.f.map(f => f.slice().reverse());
    o.mesh = m; o.mv = (o.mv || 0) + 1;
    for (const p of ['rx', 'ry', 'rz', 'sx', 'sy', 'sz', ...(all ? ['x', 'y', 'z'] : [])]) { delete o.tracks[p]; o.base[p] = p[0] === 's' ? 1 : 0; }
    changed(true); toast(t('applied'));
  };
  openMenu(scrMouse.x || 300, scrMouse.y || 300, [{ h: t('mApply') }, { l: t('applyRS'), a: go(false) }, { l: t('applyAll'), a: go(true) }]);
}
function editMenu3() {   // right click in Edit Mode, like Blender's context menu
  const go = f => () => f();
  return [{ h: t('mEditMesh') },
    { l: t('opSubdivide'), a: go(() => v3.subdivide()) }, { l: t('opExtrude'), k: 'E', a: go(() => v3.extrude()) },
    { l: t('modal.inset'), k: 'I', a: go(() => v3.startTool2('inset')) }, { l: t('modal.bevel'), k: 'Ctrl+B', a: go(() => v3.startTool2('bevel')) },
    { l: t('modal.loopcut'), k: 'Ctrl+R', a: go(() => v3.startTool2('loopcut')) }, '-',
    { l: t('opFace'), k: 'F', a: go(() => v3.face()) }, { l: t('opMerge'), k: 'M', a: go(() => v3.merge()) }, { l: t('opSeparate'), k: 'P', a: go(separate3) }, { l: t('opDelete'), k: 'X', a: go(() => v3.del()) }];
}
function addItems3() {
  const k = kind => ({ l: t('kind.' + kind), ic: ICON3[kind], a: () => add3(kind) });
  return [{ h: t('addHdr.mesh') }, ...['cube', 'sphere', 'ico', 'cylinder', 'cone', 'torus', 'plane'].map(k),
    '-', { l: t('addEmoji'), ic: '🙂', a: openEmoji }, { l: t('addDraw'), ic: '✎', a: () => { add3('gp3'); setMode('draw'); } },
    { h: t('addHdr.scene') }, k('camera'), k('light')];
}
function add3(kind, extra = {}) {
  snapshot();
  const o = window.View3D.make3(kind, Object.assign(kind === 'plane' ? { z: -1 } : {}, extra));
  P.objects.push(o); selObj = o.id; changed(true);
  return o;
}
function blank3d() {
  const p = blankProject(); p.space = '3d'; p.name = t('untitled'); p.length = 48;
  p.objects = window.View3D.defaultScene();
  return p;
}
function setSpace(sp) {
  if (!P || (P.space || '2d') === sp) { syncSpace(); return; }
  snapshot(); P.space = sp; selObj = null;
  if (sp === '3d' && !P.objects.some(o => o.d3)) P.objects.push(...window.View3D.defaultScene());
  changed(true); syncSpace();
}
function syncSpace() {
  const on = is3();
  document.body.classList.toggle('sp3d', on);
  $('sp2d').setAttribute('aria-selected', !on); $('sp3d').setAttribute('aria-selected', on);
  if (on && !v3 && window.View3D) v3 = window.View3D.create($('cv3'), {
    project: () => P, frame: () => frame, selected: () => selObj, active: () => is3(),
    select: id => { if (selObj !== id) { selObj = id; changed(); } },
    snapshot: () => snapshot(), changed: quick => { if (quick) { syncObjPanel(); renderTimeline(); } else changed(); },
    undo: () => { if (undoS.length) { P = fixProject(JSON.parse(undoS.pop())); changed(true); } },
    brush: () => ({ tool, color: $('drawColor').value, size: brushW() }),
    sculptBrush: () => ({ brush: $('scBrush').value, radius: Math.max(5, +$('scRad').value || 50), strength: Math.max(0.05, Math.min(1, +$('scStr').value || 0.5)) }),
    dropSnapshot: () => { undoS.pop(); },
    editMenu: (x, y) => openMenu(x, y, editMenu3()),
    propChanged: on => { $('propBtn').setAttribute('aria-pressed', on); toast(t(on ? 'propOn' : 'propOff')); },
    hint: m => { $('vpHint').textContent = m ? t('modal.' + m.type) + (m.axis ? ' · ' + m.axis : '') + ' — ' + t(['loopcut', 'bevel', 'inset'].includes(m.type) ? 'modal.keys2' : 'modal.keys') : t(emode === 'edit' ? 'hint.mesh' : 'hint3d'); },
    selMode: n => syncSelMode(n)
  });
  if (!on && (ptab === 'mod' || ptab === 'mat')) setTab('obj');
  setMode(on ? (emode === 'edit' && v3?.editing ? 'edit' : emode === 'sculpt' && v3?.sculpting ? 'sculpt' : 'object') : emode);
  fit();
}
function syncSelMode(n) { ['selV', 'selE', 'selF'].forEach((id, i) => $(id).setAttribute('aria-pressed', i + 1 === n)); }
['selV', 'selE', 'selF'].forEach((id, i) => $(id).onclick = () => { if (v3) { v3.selMode = i + 1; syncSelMode(i + 1); } });
$('sp2d').onclick = () => setSpace('2d'); $('sp3d').onclick = () => setSpace('3d');
$('sp2d').title = $('sp3d').title = t('sp3dT');
for (const [id, w] of [['vFront', 'front'], ['vRight', 'right'], ['vTop', 'top'], ['vCam', 'camera'], ['vHome', 'home']]) $(id).onclick = () => { v3?.setView(w); $('vCam').setAttribute('aria-pressed', !!v3?.camView); };
// properties of a 3D object
const PROP3 = ['x', 'y', 'z', 'rx', 'ry', 'rz', 'sx', 'sy', 'sz', 'op'];
const ui3 = (p, v) => p === 'op' ? Math.round(v * 100) : p[0] === 'r' ? Math.round(v * 10) / 10 : Math.round(v * 1000) / 1000;
function syncProps3(o) {
  if (!o || !o.d3) return;
  const st = OB().stateAt(o, frame);
  for (const p of PROP3) { const el = $('q_' + p); if (document.activeElement !== el) el.value = ui3(p, st[p]); }
  $('lensRow').hidden = o.kind !== 'camera'; if (o.kind === 'camera' && document.activeElement !== $('oLens')) $('oLens').value = o.lens || 50;
}
for (const p of PROP3) $('q_' + p).addEventListener('change', e => {
  const o = curObj(); if (!o || !o.d3 || e.target.value === '') return; snapshot();
  let v = +e.target.value; if (p === 'op') v = Math.max(0, Math.min(1, v / 100));
  OB().setProp(o, p, frame, v); changed();
});
$('oLens').addEventListener('change', e => { const o = curObj(); if (!o || o.kind !== 'camera') return; snapshot(); o.lens = Math.max(8, Math.min(300, +e.target.value || 50)); changed(); });
$('props3').addEventListener('click', e => {
  const b = e.target.closest('.kb'), o = curObj(); if (!b || !o) return;
  const p = b.dataset.p, ks = o.tracks[p] || []; snapshot();
  if (ks.some(k => k.f === frame)) { const v = OB().valueAt(o, p, frame); o.tracks[p] = ks.filter(k => k.f !== frame); if (!o.tracks[p].length) { delete o.tracks[p]; o.base[p] = v; } }
  else OB().setKey(o, p, frame, OB().valueAt(o, p, frame));
  changed();
});

// ---- N panel (sidebar in the viewport, like Blender's "Item" tab) ----
let nOn = false;
function toggleN(on = !nOn) {
  nOn = on; let el = $('npanel');
  if (!el) { el = document.createElement('aside'); el.id = 'npanel'; $('stage').append(el); el.addEventListener('change', nChange); el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === 'Escape') e.target.blur(); }); }
  el.hidden = !on; const ch = $('aiChat'); el.style.right = ch && !ch.hidden ? ch.offsetWidth + 'px' : '0'; renderN();
}
const nRow = (lbl, id, v, step = 0.1) => `<label class="nr"><span>${lbl}</span><input type="number" id="${id}" step="${step}" value="${v}"></label>`;
const nf = v => Math.round(v * 1000) / 1000;
function renderN() {
  const el = $('npanel'); if (!el || el.hidden) return;
  if (el.contains(document.activeElement)) return;
  const o = curObj();
  let h = `<header>${esc(t('nItem'))}</header>`;
  if (!o) h += `<p class="note">${esc(t('nNone'))}</p>`;
  else if (is3() && emode === 'edit' && v3?.editing) {
    const c = v3.median();
    h += `<h4>${esc(t(v3.selCount === 1 ? 'nVertex' : 'nMedian'))}</h4>` + (c ? 'xyz'.split('').map((a, i) => nRow(a.toUpperCase(), 'nm_' + i, c[i])).join('') : `<p class="note">${esc(t('nNoSel'))}</p>`);
  } else if (o.d3) {
    const s = OB().stateAt(o, frame), d = v3?.dims(o);
    h += `<h4>${esc(t('p3Loc'))}</h4>` + ['x', 'y', 'z'].map(p => nRow(p.toUpperCase(), 'np_' + p, nf(s[p]))).join('');
    h += `<h4>${esc(t('p3Rot'))}</h4>` + ['rx', 'ry', 'rz'].map(p => nRow(p[1].toUpperCase(), 'np_' + p, nf(s[p]), 1)).join('');
    h += `<h4>${esc(t('p3Scale'))}</h4>` + ['sx', 'sy', 'sz'].map(p => nRow(p[1].toUpperCase(), 'np_' + p, nf(s[p]))).join('');
    if (d && o.kind !== 'camera' && o.kind !== 'light') h += `<h4>${esc(t('nDims'))}</h4>` + ['sx', 'sy', 'sz'].map((p, i) => nRow(p[1].toUpperCase(), 'nd_' + i, nf(d[i] * Math.abs(s[p])))).join('');
  } else {
    const s = OB().stateAt(o, frame);
    h += `<h4>${esc(t('p3Loc'))}</h4>` + nRow('X', 'np_x', nf(s.x), 1) + nRow('Y', 'np_y', nf(s.y), 1);
    h += `<h4>${esc(t('p3Rot'))}</h4>` + nRow('Z', 'np_rot', nf(s.rot), 1);
    h += `<h4>${esc(t('p3Scale'))}</h4>` + nRow('X', 'np_sx', nf(s.sx)) + nRow('Y', 'np_sy', nf(s.sy));
  }
  el.innerHTML = h;
}
function nChange(e) {
  const id = e.target.id, v = +e.target.value, o = curObj(); if (!o || e.target.value === '' || !isFinite(v)) return;
  if (id.startsWith('nm_')) { const c = v3.median(); if (!c) return; c[+id.slice(3)] = v; v3.setMedian(c); return; }
  snapshot();
  if (id.startsWith('np_')) OB().setProp(o, id.slice(3), frame, v);
  if (id.startsWith('nd_')) { const i = +id.slice(3), d = v3?.dims(o); if (d && d[i] > 1e-6) OB().setProp(o, ['sx', 'sy', 'sz'][i], frame, nf(v / d[i])); }
  changed();
}

$('propBtn').onclick = () => { if (!v3) return; v3.prop = !v3.prop; $('propBtn').setAttribute('aria-pressed', v3.prop); toast(t(v3.prop ? 'propOn' : 'propOff')); };
// ---- stage 5: viewport shading, F12 render, status bar, auto keying ----
const SHADES = ['wire', 'solid', 'material', 'rendered'];
function setShading(m) { if (!v3) return; v3.shading = m; for (const s of SHADES) $('sh_' + s).setAttribute('aria-pressed', s === m); }
for (const s of SHADES) $('sh_' + s).onclick = () => setShading(s);
function shadingMenu() { const r = $('stage').getBoundingClientRect(); openMenu(scrMouse.x || r.left + r.width / 2, scrMouse.y || r.top + r.height / 2, [{ h: t('shading') }, ...SHADES.map(s => ({ l: t('sh.' + s), a: () => setShading(s) }))]); }
// F12: render the current frame through the camera, like Blender's Render Image
function renderImage() {
  stop();
  const w = P.width * 2, h = P.height * 2, c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  if (is3() && v3) g.drawImage(v3.renderTo(frame, w, h), 0, 0, w, h);
  else { g.scale(2, 2); drawScene(g, P, poseAt(P, frame), { frame }); }
  sheet(t('renderT'), []);
  $('shBody').innerHTML = `<div style="display:flex;flex-direction:column;gap:8px;width:100%"><img id="rImg" alt="${esc(t('renderT'))}" style="width:100%;border-radius:4px;background:#000" src="${c.toDataURL('image/png')}"><div class="row" style="margin-top:8px"><span class="note">${w} × ${h} · ${t('rFrame')} ${frame + 1}</span><span class="sp" style="flex:1"></span><button id="rSave" class="pri">${esc(t('renderSave'))}</button></div></div>`;
  $('rSave').onclick = () => c.toBlob(b => offer(`${(P.name || 'render').replace(/[^\w-]+/g, '_')}-${frame + 1}.png`, b));
}
// status bar (bottom of the window): what the mouse does now, and scene statistics
function updateStatus() { try { updateStatus0(); } catch {} }
function updateStatus0() {
  const el = $('status'); if (!el) return;
  const hints = { object: 'stObj', edit: 'stEdit', draw: 'stDraw', sculpt: 'stSculpt' };
  let right = '';
  if (is3() && v3) { const s = v3.stats(); right = (emode === 'edit' ? `${t('stVerts')} ${s.sv}/${s.ev}` : `${t('stVerts')} ${s.v.toLocaleString()} · ${t('stFaces')} ${s.f.toLocaleString()}`) + ' · '; }
  const objs = vis(); right += `${t('stObjects')} ${curObj() ? 1 : 0}/${objs.length} · Animator ${window.ANIMATOR_VERSION || ''}`;
  el.innerHTML = `<span>${esc(t(hints[emode] || 'stObj'))}</span><span class="sp"></span><span>${esc(right)}</span>`;
}
// auto keying (the record button in the timeline): every change you make becomes a key on this frame
{ const O = window.AnimObjects, raw = O.setProp; O.setProp = (o, p, f, v, force) => raw(o, p, f, v, force || !!P?.autoKey); }
$('autoKey').onclick = () => { P.autoKey = !P.autoKey; $('autoKey').setAttribute('aria-pressed', !!P.autoKey); };
$('endF').addEventListener('change', e => { snapshot(); P.length = Math.max(2, Math.min(600, Math.round(+e.target.value || P.length))); if (frame >= P.length) frame = P.length - 1; changed(true); e.target.blur(); });
addEventListener('pointerup', () => setTimeout(updateStatus, 0)); addEventListener('keyup', () => setTimeout(updateStatus, 0));
let scrMouse = { x: 0, y: 0 }; addEventListener('pointermove', e => { scrMouse = { x: e.clientX, y: e.clientY }; }, { passive: true });

// ---- plugin API for the self-trained in-betweener (step 4) ----
window.Animator = {
  format: 'animator/v1',
  registerInbetween(name, fn) { plugins[name] = fn; fillEase(); renderTimeline(); draw(); },
  get project() { return clone(P); },
  get view3d() { return v3; },
  poseAt: f => poseAt(P, f), fk: q => fk(P, q), bake: () => bake(), lerpPose, redraw: () => draw(), goto: f => goto(f)
};

// ---- boot ----
function start(saved) {
  let p = saved?.p;
  if (!p) try { p = JSON.parse(localStorage.getItem('animator.project.v1')); } catch {}
  P = fixProject(p && p.format === 'animator/v1' ? p : sampleProject());
  frame = Math.min(saved?.frame ?? 0, P.length - 1);
  OB().setResolvers((id, f) => { const w = fk(P, poseAt(P, f))[id]; return w ? new DOMMatrix().translate(w.x1, w.y1).rotate(w.a * 180 / PI) : null; }, () => P.objects);
  fillEase(); fillBg(); fillMotions(); syncFields(); syncSpace(); changed();
  new ResizeObserver(fit).observe($('stage'));
  window.claude?.hot?.snapshot?.(() => ({ p: P, frame }));
  window.I18N?.onChange(() => { fillEase(); fillBg(); fillMotions(); syncFields(); changed(); closeSheet(); $('play').setAttribute('aria-label', playing ? t('pause') : t('play')); });
}
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
}
