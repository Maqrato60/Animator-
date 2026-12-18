"""Compares in-betweeners on held-out clips: average joint position error in pixels.

    python evaluate.py CLIPS.npz weights.js [weights.js ...]

Reads the exported weights, i.e. exactly what the apps run.
"""
import base64, json, sys
import numpy as np
import torch
from train_inbetween import Bank, apply, base, features, joint_error, smooth


def load_js(path, net='inbetween'):
    s = open(path, encoding='utf8').read()
    spec = json.loads(s[s.index('{'):s.rindex('}') + 1])
    arr = lambda b, t: np.frombuffer(base64.b64decode(b), t)
    out = []
    for l in spec[net]:
        q = arr(l['q'], np.int8 if l['bits'] == 8 else np.int16).reshape(l['out'], l['in'])
        out.append((torch.tensor(q * arr(l['s'], np.float32)[:, None].astype(np.float64), dtype=torch.float32),
                    torch.tensor(arr(l['b'], np.float32).copy())))
    return out


def run(layers, x):
    for i, (W, b) in enumerate(layers):
        x = x @ W.T + b
        if i < len(layers) - 1:
            x = torch.nn.functional.silu(x)
    return x


if __name__ == '__main__':
    path, _, label = sys.argv[1].partition('#')      # clips.npz#run = only the clips of one action
    k, G = Bank(path, 'cpu', label=label or None).sample(50000, torch.Generator().manual_seed(7), flip=False)
    A, B, t, gap = k[0], k[1], k[8], k[9]
    Bs = base(A, B, smooth(t))
    P = {'linear': base(A, B, t), 'smooth': Bs}
    for p in sys.argv[2:]:
        P[p] = apply(Bs, run(load_js(p), features(*k)))
    masks = {'all': gap > 0, 'gap < 0.5 s': gap < 0.5, 'gap >= 0.5 s': gap >= 0.5,
             'moving (A and B differ)': (A - B)[:, 2:].abs().mean(1) > 0.15}
    print(f'joint error in px on {sys.argv[1]}')
    print(' ' * 34 + ''.join(f'{m:>26}' for m in masks))
    for n, p in P.items():
        print(f'{n[-34:]:34}' + ''.join(f'{joint_error(p[m], G[m]).item():26.2f}' for m in masks.values()))
