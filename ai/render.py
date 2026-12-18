"""Draws motion as a strip of stick figures (PNG), to check it by eye.

    python render.py clips.npz OUT.png INDEX [INDEX ...]
    python render.py clips.json OUT.png PROMPT [PROMPT ...]      (clips.json from check.js)
"""
import json, sys
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from motions import GROUND
import torch
from train_inbetween import PARENT, BONES, joints


def strip(ax, P, title, n=12, gap=70):
    """P: [T, 16]. Figures are spread out evenly; the real travel is written in the title."""
    P = np.asarray(P, float)
    J = joints(torch.tensor(P)).numpy()
    pick = np.linspace(0, len(P) - 1, n).astype(int)
    ax.axhline(GROUND, color='0.6', lw=1)
    for k, f in enumerate(pick):
        shift = k * gap * 1.6 - P[f, 0]
        pos = {b: J[f, i] for i, b in enumerate(BONES)}
        for b in BONES:
            if b == 'hips':
                continue
            a, e = (P[f, :2] if PARENT[b] == 'hips' else pos[PARENT[b]]), pos[b]
            far = b.endswith('L')
            col = '#d97706' if far else ('#1d4ed8' if b.endswith('R') else '#111827')
            ax.plot([a[0] + shift, e[0] + shift], [a[1], e[1]], color=col, lw=2 if far else 3, zorder=1 if far else 3, solid_capstyle='round')
        h = pos['head']
        ax.plot(h[0] + shift, h[1], 'o', color='#111827', ms=7)
    ax.set_title(f'{title}   (travel {P[-1, 0] - P[0, 0]:+.0f} px; blue = near/right, orange = far/left)', fontsize=9, loc='left')
    ax.set_aspect('equal'); ax.set_ylim(GROUND + 12, 130); ax.axis('off')


def figure(rows, path, n=12):
    fig, axs = plt.subplots(len(rows), 1, figsize=(15, 2.7 * len(rows)), squeeze=False)
    for ax, (P, t) in zip(axs[:, 0], rows):
        strip(ax, P, t, n)
    fig.tight_layout(); fig.savefig(path, dpi=110); plt.close(fig)


if __name__ == '__main__':
    if sys.argv[1].endswith('.json'):
        C = json.load(open(sys.argv[1]))
        rows = [(C[p], f'generated: "{p}"') for p in sys.argv[3:]]
    else:
        C = np.load(sys.argv[1])['clips']
        rows = [(C[int(i)], f'#{i}') for i in sys.argv[3:]]
    figure(rows, sys.argv[2])
