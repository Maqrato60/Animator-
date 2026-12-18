"""Measures the in-betweener on held-out clips: average joint position error in
pixels, compared with the editor's linear and smooth in-betweening."""
import numpy as np, torch
from motions import BONES, IDX
from train_inbetween import sample, Net, wrap

PARENT = {'hips': None, 'spine': 'hips', 'neck': 'spine', 'head': 'neck', 'armL': 'spine', 'foreL': 'armL',
          'armR': 'spine', 'foreR': 'armR', 'thighL': 'hips', 'shinL': 'thighL', 'footL': 'shinL',
          'thighR': 'hips', 'shinR': 'thighR', 'footR': 'shinR'}
LENS = {'hips': 0, 'spine': 70, 'neck': 14, 'head': 34, 'armL': 44, 'foreL': 40, 'armR': 44, 'foreR': 40,
        'thighL': 56, 'shinL': 54, 'footL': 20, 'thighR': 56, 'shinR': 54, 'footR': 20}


def joints(P):
    g, end, out = {}, {}, []
    for b in BONES:
        a = P[:, 2 + IDX[b]]
        par = PARENT[b]
        g[b] = a if par is None else g[par] + a
        s = P[:, :2] if par is None else end[par]
        end[b] = s + LENS[b] * np.stack([np.cos(g[b]), np.sin(g[b])], 1)
        out.append(end[b])
    return np.stack(out, 1)


def err(P, G):
    return np.linalg.norm(joints(P) - joints(G), axis=2).mean()


if __name__ == '__main__':
    test = np.load('/home/claude/data/test.npz')['clips']
    X, Y, (A, B, G, Bs, t) = sample(test, 50000, np.random.default_rng(7))
    net = Net(); net.load_state_dict(torch.load('/home/claude/data/inbetween.pt'))
    with torch.no_grad():
        R = net(torch.tensor(X)).numpy()
    lin = A.copy(); lin[:, :2] += (B[:, :2] - A[:, :2]) * t[:, None]; lin[:, 2:] += wrap(B[:, 2:] - A[:, 2:]) * t[:, None]
    ai = Bs.copy(); ai[:, :2] += R[:, :2] * 100; ai[:, 2:] += R[:, 2:]
    print(f'joint error (px): linear {err(lin, G):.2f}  smooth {err(Bs, G):.2f}  AI {err(ai, G):.2f}')
