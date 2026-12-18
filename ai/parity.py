"""Checks that web/ai.js computes the same in-betweens as the training code.

    python parity.py CLIPS.npz ../web/ai-weights.js      (needs node)
"""
import json, os, subprocess, sys, tempfile
import torch
from evaluate import load_js, run
from motions import BONES
from train_inbetween import Bank, apply, base, features, smooth, joint_error

JS = '''
globalThis.window = globalThis; const fs = require('fs');
require(process.argv[1]); require(process.argv[2]);
const B = globalThis.AnimatorAIWeights.bones, pose = v => ({ x: v[0], y: v[1], r: Object.fromEntries(B.map((b, i) => [b, v[i + 2]])) });
console.log(JSON.stringify(JSON.parse(fs.readFileSync(process.argv[3])).map(c => {
  const keys = []; let f = 0;
  if (c.gp) { keys.push({ frame: 0, pose: pose(c.P) }); f = c.gp; }
  keys.push({ frame: f, pose: pose(c.A) }, { frame: f + c.g, pose: pose(c.B) });
  if (c.gn) keys.push({ frame: f + c.g + c.gn, pose: pose(c.N) });
  const q = globalThis.AnimatorAI.inbetween(pose(c.A), pose(c.B), c.t, { raw: c.raw, project: { fps: 24, length: 999, keys }, frameA: f, frameB: f + c.g });
  return [q.x, q.y, ...B.map(b => q.r[b])];
})));'''
k, G = Bank(sys.argv[1], 'cpu').sample(3000, torch.Generator().manual_seed(1), flip=False)
A, B, P, N, hp, hn, tp, tn, t, gap = k
cases = [dict(A=A[i].tolist(), B=B[i].tolist(), P=P[i].tolist(), N=N[i].tolist(), t=t[i].item(), g=round(gap[i].item() * 24),
              gp=round(tp[i].item() * 24), gn=round(tn[i].item() * 24)) for i in range(len(A))]
cases = [dict(c, raw=True) for c in cases] + cases   # the network alone, then with the foot rules of ai.js
with tempfile.TemporaryDirectory() as d:
    f = os.path.join(d, 'cases.json'); json.dump(cases, open(f, 'w'))
    web = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../web/ai.js'))
    js = torch.tensor(json.loads(subprocess.run(['node', '-e', JS, os.path.abspath(sys.argv[2]), web, f], capture_output=True, text=True, check=True).stdout))
py = apply(base(A, B, smooth(t)), run(load_js(sys.argv[2]), features(*k)))
js, seen = js[:len(A)], js[len(A):]
e = joint_error(js, py).item()
print(f'error against the recording: network {joint_error(js, G).item():.2f} px, with the foot rules {joint_error(seen, G).item():.2f} px')
print(f'ai.js against training code: {e:.6f} px mean joint difference')
assert e < 0.01
