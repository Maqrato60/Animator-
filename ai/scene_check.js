// Runs the scene model on ai/scene_tests.json and compares with the expected plan.
// usage: node ai/scene_check.js   (from the repo root)
globalThis.window = globalThis;
const path = require('path');
require(path.join(__dirname, '../web/scene-ai-weights.js'));
require(path.join(__dirname, '../web/scene-ai.js'));
const tests = require('./scene_tests.json');
function compact(p) {
  const parts = [];
  if (p.background) parts.push('bg=' + (p.background.kind === 'color' ? `color(${colorName(p.background.color)})` : p.background.kind));
  for (const o of p.objects) {
    let s = o.kind === 'thing' ? `thing(${o.name.toLowerCase()})` : o.kind;
    const a = [o.color && colorName(o.color), o.size].filter(Boolean);
    if (a.length) s += '[' + a.join(',') + ']';
    if (o.count) s += '{' + o.count + '}';
    if (o.text) s += "'" + o.text + "'";
    if (o.motions.length) s += ':' + o.motions.map(m => { const q = [m.height, m.dir, m.speed, m.times && 'x' + m.times].filter(Boolean); return m.type + (q.length ? '(' + q.join(',') + ')' : ''); }).join(',');
    parts.push(s);
  }
  if (p.unknown.length) parts.unshift('?'), parts.push(...p.unknown.map(w => w.toLowerCase()));
  return parts.join('; ');
}
const NAMES = Object.fromEntries(Object.entries(window.AnimatorSceneAIWeights.colors).map(([k, v]) => [v, k]));
function colorName(h) { return NAMES[h] || h; }
// order-insensitive comparison of modifiers inside (...) and attributes inside [...]
const canon = s => s.replace(/[\(\[]([^\)\]]*)[\)\]]/g, (m, x) => m[0] + x.split(',').sort().join(',') + m[m.length - 1]);
let ok = 0;
for (const [s, exp] of tests) {
  const got = compact(AnimatorSceneAI.parse(s));
  const alts = exp.includes('|') ? [exp.replace(/(\w+)\|(\w+)/, '$1'), exp.replace(/(\w+)\|(\w+)/, '$2')] : [exp];
  const good = alts.some(e => canon(e) === canon(got));
  if (good) ok++;
  console.log((good ? 'OK   ' : 'FAIL ') + s + '\n      got: ' + got + (good ? '' : '\n      exp: ' + exp));
}
console.log(`${ok}/${tests.length} exactly right`);
