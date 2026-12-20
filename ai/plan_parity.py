"""Check that web/plan-ai.js gives the same tokens as the PyTorch model (int8 weights).
python plan_parity.py <ckpt> <weights.js>"""
import json, subprocess, sys, os, torch
import plan_model as M, export_plan as E
from plan_data import PlanGen
ck = torch.load(sys.argv[1], map_location='cpu')
m = M.Planner(ck['cfg']); m.load_state_dict(E.dequantized_state(ck['model'])); m.eval()
texts = [t for t, _ in (PlanGen(7).sentence() for _ in range(12))] + [t['text'] for t in json.load(open(os.path.join(os.path.dirname(__file__), 'plan_tests.json')))[:8]]
py = [m.generate(torch.tensor([M.enc_text(t, ck['cfg']['max_in'])]), ck['cfg']['max_out'])[0] for t in texts]
js_code = f"""globalThis.window=globalThis;const p=require('path');require(p.resolve('../web/scene-ai-weights.js'));require(p.resolve('../web/scene-ai.js'));
require(p.resolve({json.dumps(sys.argv[2])}));require(p.resolve('../web/plan-ai.js'));
const T={json.dumps(texts)};const t0=Date.now();const r=T.map(t=>window.AnimatorSceneAI.tokens(t));
console.log(JSON.stringify({{r,ms:(Date.now()-t0)/T.length}}));"""
out = json.loads(subprocess.run(['node', '-e', js_code], capture_output=True, text=True, check=True).stdout)
same = sum(a == b for a, b in zip(py, out['r']))
for t, a, b in zip(texts, py, out['r']):
    if a != b: print('DIFF', t, '\n py', a, '\n js', b)
print(f'parity {same}/{len(texts)}  js {out["ms"]:.0f} ms/sentence')
