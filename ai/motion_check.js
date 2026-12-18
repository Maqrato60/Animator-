// Measures generated motion the way it is seen: keys from generateKeys, the frames between
// them from the AI in-betweener, at 24 fps.
//   node motion_check.js WEIGHTS.js AI.js [OUT.json]        generated motion
//   node motion_check.js --clips CLIPS.json                 the same numbers for recorded clips (24 fps)
const fs = require('fs'), path = require('path');
globalThis.window = globalThis;
const LEG = [56, 54, 20], GROUND = 372;
let BONES;
function pts(q) {                                // per leg: [ankle, toe], knee left out
  return ['L', 'R'].map(s => { let g = q.r.hips, x = q.x, y = q.y; const o = [];
    ['thigh', 'shin', 'foot'].forEach((b, i) => { g += q.r[b + s]; x += LEG[i] * Math.cos(g); y += LEG[i] * Math.sin(g); if (i) o.push([x, y]); }); return o; });
}
function measure(clips) {
  let pen = 0, penMax = 0, n = 0, slide = 0, ns = 0, bad = 0, air = 0, trav = 0, sec = 0, range = 0, jerk = 0, nj = 0;
  for (const fr of clips) {
    const P = fr.map(pts); trav += fr.at(-1).x - fr[0].x; sec += (fr.length - 1) / 24;
    const th = fr.map(q => q.r.thighR); range += Math.max(...th) - Math.min(...th);
    P.forEach((legs, f) => {
      const low = Math.max(...legs.flat().map(p => p[1])), d = Math.max(0, low - GROUND);
      pen += d; penMax = Math.max(penMax, d); n++; if (low < GROUND - 4) air++;
      if (f) {                                   // the stance foot: touching the floor in both frames; of several points the steadiest
        let best = Infinity;
        for (let s = 0; s < 2; s++) for (let k = 0; k < 2; k++) if (legs[s][k][1] > GROUND - 2.5 && P[f - 1][s][k][1] > GROUND - 2.5) best = Math.min(best, Math.abs(legs[s][k][0] - P[f - 1][s][k][0]));
        if (best < Infinity) { slide += best; ns++; if (best > 2) bad++; }
      }
      if (f > 1) for (const b of BONES) { jerk += Math.abs(fr[f].r[b] - 2 * fr[f - 1].r[b] + fr[f - 2].r[b]); nj++; }
    });
  }
  const r = v => +v.toFixed(2);
  return { 'below floor mean': r(pen / n), 'max': r(penMax), 'stance slide': r(slide / ns), 'slide>2px %': r(100 * bad / ns), 'airborne %': r(100 * air / n), 'px/s': Math.round(trav / sec), 'leg swing rad': r(range / clips.length), 'shake': +(jerk / nj).toFixed(4) };
}
if (process.argv[2] === '--clips') {
  const C = JSON.parse(fs.readFileSync(process.argv[3])); BONES = C.bones; const t = {};
  for (const k in C.sets) t['real ' + k] = measure(C.sets[k].map(c => c.map(v => ({ x: v[0], y: v[1], r: Object.fromEntries(BONES.map((b, i) => [b, v[i + 2]])) }))));
  console.table(t);
} else {
  require(path.resolve(process.argv[2])); require(path.resolve(process.argv[3]));
  const AI = globalThis.AnimatorAI; BONES = globalThis.AnimatorAIWeights.bones;
  const seen = (prompt, seed) => {
    const g = AI.generateKeys(prompt, { seed }), p = { keys: g.keys, length: g.length, fps: g.fps, loop: false }, out = [];
    for (let i = 0; i <= 2 * g.keys.at(-1).frame; i++) {
      const f = i / 2; let a = 0; while (a < g.keys.length - 1 && g.keys[a + 1].frame <= f) a++;
      const A = g.keys[a], B = g.keys[a + 1];
      out.push(!B || A.frame === f ? A.pose : A.ease === 'step' ? A.pose : AI.inbetween(A.pose, B.pose, (f - A.frame) / (B.frame - A.frame), { frame: f, frameA: A.frame, frameB: B.frame, project: p }));
    }
    return out;
  };
  const t = {}, seeds = Array.from({ length: 60 }, (_, i) => i + 1);
  for (const p of ['walk', 'run', 'run fast', 'run slow', 'jump', 'walk then run then jump']) t[p] = measure(seeds.map(s => seen(p, s)));
  console.table(t);
  if (process.argv[4]) { const o = {}; for (const p of ['walk', 'run', 'run fast', 'walk then run']) for (const s of [1, 2]) o[`${p} ${s}`] = seen(p, s).map(q => [q.x, q.y, ...BONES.map(b => q.r[b])]); console.log('json written'); fs.writeFileSync(process.argv[4], JSON.stringify(o)); }
}
