"""Builds the synthetic training set: a bank of motion clips at 24 fps."""
import numpy as np
from motions import LABELS, clip, smooth

FPS, SECONDS = 24, 4.0


def blend_clip(rng):
    """A clip that changes from one action into another (for transitions)."""
    a, b = rng.choice(LABELS, 2, replace=False)
    seed = rng.integers(1 << 30)
    x0 = rng.uniform(120, 320)
    ca, _, _ = clip(a, FPS, SECONDS, np.random.default_rng(seed), x0=x0)
    cb, _, _ = clip(b, FPS, SECONDS, np.random.default_rng(seed + 1), x0=x0)
    T = len(ca)
    m = rng.uniform(0.3, 0.7) * T
    w = smooth((np.arange(T) - m) / (rng.uniform(0.15, 0.5) * FPS) + 0.5)[:, None]
    out = ca * (1 - w) + cb * w
    # keep root x continuous: offset b's travel to start where a was at the switch
    return out.astype(np.float32)


def build(n_per_label, seed, blend_frac=0.25, canonical=False):
    rng = np.random.default_rng(seed)
    clips, labels, conds = [], [], []
    for li, lab in enumerate(LABELS):
        for _ in range(n_per_label):
            c, sp, am = clip(lab, FPS, SECONDS, rng, canonical=canonical)
            clips.append(c); labels.append(li); conds.append((sp, am))
    nb = int(len(clips) * blend_frac)
    for _ in range(nb):
        clips.append(blend_clip(rng)); labels.append(-1); conds.append((1.0, 1.0))
    return np.stack(clips), np.array(labels), np.array(conds, np.float32)


if __name__ == '__main__':
    import sys, time
    t = time.time()
    canon = len(sys.argv) > 4 and sys.argv[4] == 'canonical'
    C, L, K = build(int(sys.argv[1]), int(sys.argv[2]), 0.0 if canon else 0.25, canon)
    np.savez_compressed(sys.argv[3], clips=C, labels=L, conds=K)
    print(C.shape, f'{time.time() - t:.1f}s')
