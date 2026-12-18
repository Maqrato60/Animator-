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
  ctx.fillStyle = p.background; ctx.fillRect(0, 0, p.width, p.height);
  ctx.strokeStyle = 'rgba(0,0,0,.14)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, 376); ctx.lineTo(p.width, 376); ctx.stroke();
  if (opts.onion) for (const [q, col] of opts.onion) { ctx.globalAlpha = 0.22; drawFigure(ctx, p, q, col); ctx.globalAlpha = 1; }
  return drawFigure(ctx, p, pose);
}

// ---- state ----
let P, frame = 0, sel = 'hips', playing = false, onion = true, ik = false, clip = null;
const undoS = [], redoS = [];
const cv = $('cv'), ctx = cv.getContext('2d');
let scale = 1;

function keyAt(f) { return P.keys.find(k => k.frame === f); }
function sortKeys() { P.keys.sort((a, b) => a.frame - b.frame); }
function snapshot() { undoS.push(JSON.stringify(P)); if (undoS.length > 80) undoS.shift(); redoS.length = 0; }
function restore(from, to) { if (!from.length) return; to.push(JSON.stringify(P)); P = JSON.parse(from.pop()); changed(true); }
function setPoseAt(f, pose) {
  const k = keyAt(f);
  if (k) k.pose = pose;
  else { P.keys.push({ frame: f, ease: prevEase(f), pose }); sortKeys(); }
}
function prevEase(f) { let e = 'smooth'; for (const k of P.keys) if (k.frame < f) e = k.ease; return e; }

let saveT;
function changed(all) {
  if (all) syncFields();
  renderTimeline(); draw(); syncSel();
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
  if (!onion || playing) return null;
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
  for (const b of P.skeleton.bones) {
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
  const kf = keyAt(frame);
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
cv.addEventListener('pointerdown', e => {
  if (playing) stop();
  const pt = toProj(e), id = hit(pt);
  if (!id) return;
  sel = id; syncSel();
  snapshot();
  drag = { id, last: pt, pose: poseAt(P, frame) };
  cv.setPointerCapture(e.pointerId);
  draw();
});
cv.addEventListener('pointermove', e => {
  if (!drag) return;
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
  const keyed = new Map(P.keys.map(k => [k.frame, k]));
  for (const c of cells.children) {
    const f = +c.dataset.f, k = keyed.get(f);
    c.className = 'c' + (k ? ' k' + (k.ease === 'step' ? ' e-step' : k.ease.startsWith('plugin:') ? ' e-plug' : '') : '') + (f === frame ? ' on' : '');
  }
  $('fr').textContent = `${frame + 1} / ${P.length}`;
  const k = keyAt(frame);
  $('delKey').disabled = !k || P.keys.length < 2; $('keyL').disabled = !k || frame === 0 || !!keyAt(frame - 1);
  $('keyR').disabled = !k || frame >= P.length - 1 || !!keyAt(frame + 1);
  $('undo').disabled = !undoS.length; $('redo').disabled = !redoS.length;
  // ease applies to the key at or before this frame
  let ek = null; for (const x of P.keys) if (x.frame <= frame) ek = x;
  const es = $('ease'); es.disabled = !ek; if (ek) es.value = ek.ease;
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
$('addKey').onclick = () => { if (keyAt(frame)) return; snapshot(); setPoseAt(frame, poseAt(P, frame)); changed(); };
$('delKey').onclick = () => { if (!keyAt(frame) || P.keys.length < 2) return; snapshot(); P.keys = P.keys.filter(k => k.frame !== frame); changed(); };
const moveKey = d => { const k = keyAt(frame); if (!k || keyAt(frame + d) || frame + d < 0 || frame + d >= P.length) return; snapshot(); k.frame += d; sortKeys(); frame += d; changed(); scrollToFrame(); };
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
  let ek = null; for (const x of P.keys) if (x.frame <= frame) ek = x;
  if (!ek) return; snapshot(); ek.ease = e.target.value; changed();
});

// scene fields
function syncFields() {
  $('name').value = P.name; $('fps').value = P.fps; $('len').value = P.length; $('bg').value = P.background;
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
  ({ gif: () => exportGif(1), gifS: () => exportGif(0.5), vid: exportVideo, bake: exportBake, save: saveProject, open: () => $('openFile').click(),
     copy: copyProject, sample: () => load(sampleProject()), new: () => load(blankProject()) })[b.dataset.a]();
});

function load(p) { snapshot(); P = p; frame = 0; sel = 'hips'; changed(true); closeSheet(); }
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
  for (let f = 0; f < P.length; f++) { c.setTransform(s, 0, 0, s, 0, 0); drawScene(c, P, poseAt(P, f)); frames.push(c.getImageData(0, 0, w, h).data); }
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
  drawScene(c, P, poseAt(P, 0));
  rec.start();
  const start = performance.now();
  for (let i = 0; i < total; i++) {
    drawScene(c, P, poseAt(P, i % P.length)); progress(i / total);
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

// ---- AI sheet: describe a motion, the self-trained model on this device animates it ----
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
let aiStage = true, aiMode = 'replace', aiText = '';

function openAI() {
  stop();
  const ai = window.Animator.ai;
  sheet(t('aiTitle'), []);
  if (!ai) { msg(t('aiMissing')); return; }
  const moves = ai.labels.map(l => `<button data-w="${l}">${t('move.' + l)}</button>`).join('');
  $('shBody').innerHTML = `<div id="aiBox">
    <textarea id="aiPrompt" aria-label="${t('aiTitle')}" placeholder="${t('aiPh')}"></textarea>
    <div class="chips">${moves}</div>
    <div class="chips"><button data-w="fast">${t('mod.fast')}</button><button data-w="slow">${t('mod.slow')}</button><button data-w="big">${t('mod.big')}</button><button data-w="small">${t('mod.small')}</button></div>
    <div class="row"><select id="aiMode" aria-label="${t('aiWhere')}"><option value="replace">${t('aiReplace')}</option><option value="add">${t('aiAdd')}</option></select>
      <button id="aiStage" aria-pressed="${aiStage}" title="${t('aiStageT')}">${t('aiStage')}</button></div>
    <button id="aiGo" class="pri">${t('aiGo')}</button>
    <p class="note">${t('aiNote')}</p></div>`;
  const pr = $('aiPrompt'); pr.value = aiText; $('aiMode').value = aiMode;
  pr.addEventListener('input', () => { aiText = pr.value; });
  pr.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); runAI(); } });
  $('aiBox').addEventListener('click', e => {
    const b = e.target.closest('button[data-w]'); if (!b) return;
    const w = b.dataset.w, isMod = ['fast', 'slow', 'big', 'small'].includes(w);
    const word = isMod ? t('mod.' + w).toLowerCase() : t('move.' + w).toLowerCase();
    pr.value = (pr.value.trim() ? pr.value.trim() + (isMod ? ' ' : t('aiThen')) : '') + word; aiText = pr.value; pr.focus();
  });
  $('aiMode').onchange = e => { aiMode = e.target.value; };
  $('aiStage').onclick = e => { aiStage = !aiStage; e.currentTarget.setAttribute('aria-pressed', aiStage); };
  $('aiGo').onclick = runAI;
  setTimeout(() => pr.focus(), 50);
}

function runAI() {
  const ai = window.Animator.ai, text = $('aiPrompt').value;
  const parts = ai.parse(aiWords(text));
  if (!parts.length) { msg(t('aiNone', { w: ai.labels.map(l => t('move.' + l).toLowerCase()).join(', ') })); return; }
  const add = aiMode === 'add' && P.keys.length;
  const last = add ? P.keys[P.keys.length - 1] : null;
  const startFrame = add ? last.frame + 6 : 0;          // 6 frames for the AI to blend into the new move
  const r = ai.generateKeys(aiWords(text), { startFrame, x: add ? last.pose.x : 220, stage: aiStage ? P.width : 0 });
  if (r.error || !r.keys.length) { msg(r.error || t('aiNone', { w: '' })); return; }
  if (r.length > 600) { msg(t('aiLong')); return; }
  snapshot();
  if (add) { P.keys.push(...r.keys); P.length = Math.max(P.length, r.length); }
  else { P.keys = r.keys; P.length = r.length; P.loop = false; }
  P.fps = r.fps; sortKeys();
  frame = startFrame; changed(true); closeSheet();
  play();
}
$('aiBtn').onclick = openAI;

// ---- plugin API for the self-trained in-betweener (step 4) ----
window.Animator = {
  format: 'animator/v1',
  registerInbetween(name, fn) { plugins[name] = fn; fillEase(); renderTimeline(); draw(); },
  get project() { return clone(P); },
  poseAt: f => poseAt(P, f), fk: q => fk(P, q), bake: () => bake(), lerpPose
};

// ---- boot ----
function start(saved) {
  let p = saved?.p;
  if (!p) try { p = JSON.parse(localStorage.getItem('animator.project.v1')); } catch {}
  P = p && p.format === 'animator/v1' ? p : sampleProject();
  frame = Math.min(saved?.frame ?? 0, P.length - 1);
  fillEase(); syncFields(); changed();
  new ResizeObserver(fit).observe($('stage'));
  window.claude?.hot?.snapshot?.(() => ({ p: P, frame }));
  window.I18N?.onChange(() => { fillEase(); syncFields(); changed(); closeSheet(); $('play').setAttribute('aria-label', playing ? t('pause') : t('play')); });
}
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
}
