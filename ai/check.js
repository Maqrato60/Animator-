// Runs the exported models the way the apps do (web/ai.js) and measures the result.
//   node check.js ../web/ai-weights.js [clips.json]
// Prints foot sliding, shaking and travel of generated motion. With clips.json, writes
// the clips of a few prompts there (for render.py).
const fs = require('fs'), path = require('path');
globalThis.window = globalThis;
require(path.resolve(process.argv[2]));
require(path.resolve(process.env.AI_JS || path.join(__dirname, '../web/ai.js')));
const AI = globalThis.AnimatorAI, BONES = globalThis.AnimatorAIWeights.bones;
const LEG = [56, 54, 20], GROUND = 372;
function feet(q) {                               // ankle and toe of both legs on the stage
  const out = [];
  for (const s of ['L', 'R']) {
    let g = q.r.hips, x = q.x, y = q.y;
    ['thigh', 'shin', 'foot'].forEach((b, i) => { g += q.r[b + s]; x += LEG[i] * Math.cos(g); y += LEG[i] * Math.sin(g); if (i) out.push([x, y]); });
  }
  return out;
}
console.log('version', AI.version, ' size', (fs.statSync(process.argv[2]).size / 1e6).toFixed(2), 'MB');
console.log('action   slide px/frame  planted foot  shake rad/frame^2  travel px  frames');
let S = 0, M = 0;
for (const lab of AI.labels) {
  let s = 0, n = 0, best = 0, nb = 0, j = 0, m = 0, tr = 0, len = 0;
  for (let seed = 1; seed <= 100; seed++) {
    const { frames } = AI.generate(lab, { seed }); len = frames.length;
    tr += frames[len - 1].x - frames[0].x;
    const P = frames.map(feet);
    for (let f = 1; f < len; f++) {
      let low = Infinity;                        // slide of every point near the floor, and of the steadiest one
      for (let k = 0; k < 4; k++) if (P[f][k][1] > GROUND - 2.5 && P[f - 1][k][1] > GROUND - 2.5) { const d = Math.abs(P[f][k][0] - P[f - 1][k][0]); s += d; n++; low = Math.min(low, d); }
      if (low < Infinity) { best += low; nb++; }
      if (f < len - 1) for (const b of BONES) { j += Math.abs(frames[f + 1].r[b] - 2 * frames[f].r[b] + frames[f - 1].r[b]); m++; }
    }
  }
  S += s / n; M++;
  console.log(lab.padEnd(8), (s / n).toFixed(2).padStart(10), (best / nb).toFixed(2).padStart(14), (j / m).toFixed(4).padStart(16), (tr / 100).toFixed(0).padStart(13), String(len).padStart(8));
}
console.log('mean slide', (S / M).toFixed(2), 'px/frame');
const two = AI.generate('walk then jump', { seed: 1 });
if (!two.frames.length || !two.frames.every(q => [q.x, q.y, ...Object.values(q.r)].every(Number.isFinite))) throw new Error('generate failed');
console.log("'walk then jump' ->", two.frames.length, 'frames, all finite');
const st = AI.generateKeys('run fast then run then walk', { seed: 1, stage: 640 }).keys;
if (!st.every((k, i) => k.pose.x > -91 && k.pose.x < 731 && (!i || Math.abs(k.pose.x - st[i - 1].pose.x) < 120 || st[i - 1].ease === 'step'))) throw new Error('stage option failed');
console.log('stage option: x from', Math.min(...st.map(k => k.pose.x)).toFixed(0), 'to', Math.max(...st.map(k => k.pose.x)).toFixed(0));
if (process.argv[3]) {
  const out = {};
  for (const p of ['walk', 'jump', 'run', 'punch', 'kick', 'wave', 'dance', 'idle', 'squat', 'walk then jump']) out[p] = AI.generate(p, { seed: 1 }).frames.map(q => [q.x, q.y, ...BONES.map(b => q.r[b])]);
  fs.writeFileSync(process.argv[3], JSON.stringify(out));
}
