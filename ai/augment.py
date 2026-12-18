"""Builds the generator's training set: labelled mocap clips, varied in tempo and size,
mixed with synthetic clips for the actions the database has little of.

    python augment.py mocap_gen_train.npz synthetic_canonical.npz OUT.npz [clips_per_label]
"""
import sys
import numpy as np
from mocap import gauss
from motions import IDX, LABELS, ground_y, foot_lock_x

GEN = 64
# Walk and run clips hold exactly one stride: 32 poses (every second frame) from phase 0 to 1.
# web/ai.js repeats it at the speed asked for, so the rhythm cannot drift or fade.
STRIDE = 62
CYCLES = {}
# share of real clips per action; the rest is synthetic
# (kick and wave have only 2-3 recordings; real dancing seen from the side, mostly salsa, did not read as dance)
REAL = {'walk': 1.0, 'run': 1.0, 'jump': 1.0, 'idle': 0.7, 'punch': 0.5}


def strides(c):
    """All full stride cycles (right leg passes the left one, going forward) in a clip."""
    d = gauss(c[:, 2 + IDX['thighL']] - c[:, 2 + IDX['thighR']], 1.0)
    z = [i for i in range(1, len(c)) if d[i - 1] < 0 <= d[i]]
    z = ([0] if abs(d[0]) < 0.15 and (not z or z[0] > 8) else []) + z
    return [(a, b) for a, b in zip(z, z[1:]) if 10 <= b - a <= 48]


def cycle(c, a, b, period):
    """One recorded stride, repeated with the given period (in frames)."""
    jump = (c[b] - c[a]).astype(np.float64)
    k = np.arange(GEN) / period
    u = k % 1
    t = a + u * (b - a)
    i = np.minimum(t.astype(int), b - 1)
    f = (t - i)[:, None]
    P = c[i] * (1 - f) + c[i + 1] * f
    travel = jump[0]; jump[0] = 0
    P = P - jump * (u - 0.5)[:, None]
    P[:, 0] += travel * np.floor(k)
    return P


def vary(c, speed, size, stride=None):
    """Plays a source `speed` times faster and scales the movement by `size`.
    With stride = (a, b, period) the clip repeats that stride instead."""
    if stride:
        P = cycle(c, *stride)
    else:
        t = np.minimum(np.arange(GEN) * speed, len(c) - 1.001)
        i, f = t.astype(int), (t % 1)[:, None]
        P = (c[i] * (1 - f) + c[i + 1] * f).astype(np.float64)
    lift = np.maximum(ground_y(P[:, 2:]) - P[:, 1], 0) * size
    m = P[:, 2:].mean(0)
    P[:, 2:] = m + (P[:, 2:] - m) * size
    P[:, 1] = ground_y(P[:, 2:]) - lift
    P[:, 0] = foot_lock_x(P[:, 2:], P[:, 1], P[:, 0] * size, momentum=False)
    return P.astype(np.float32)


if __name__ == '__main__':
    real, syn = (dict(np.load(p)) for p in sys.argv[1:3])   # dict(): unpack each array once
    n = int(sys.argv[4]) if len(sys.argv) > 4 else 3000
    rng = np.random.default_rng(0)
    C, L, K = [], [], []
    for li, lab in enumerate(LABELS):
        ix = np.flatnonzero(real['labels'] == li)
        nr = int(n * REAL.get(lab, 0)) if len(ix) else 0
        trials = np.unique(real['trial'][ix])
        ST = {i: strides(real['clips'][i]) for i in ix} if lab in ('walk', 'run') else None
        if lab == 'run':                             # a careful shuffle is not what "run" should look like
            ST = {i: [(p, q) for p, q in v if real['clips'][i][q, 0] - real['clips'][i][p, 0] > 11 * (q - p)] for i, v in ST.items()}
        if ST:
            ix = np.array([i for i in ix if ST[i]])
            trials = np.unique(real['trial'][ix])
            T0 = np.median([np.median([b - a for i in ix if real['trial'][i] == tr for a, b in ST[i]]) for tr in trials])
            CYCLES[lab] = T0 / 24
            print(f'  {lab}: typical stride {T0 / 24:.2f} s')
        for _ in range(nr):                          # every recording counts the same, long or short
            i = rng.choice(ix[real['trial'][ix] == rng.choice(trials)])
            s, a = np.exp(rng.uniform(np.log(0.75), np.log(1.4))), rng.uniform(0.85, 1.15)
            if ST:
                p, q = ST[i][rng.integers(len(ST[i]))]
                sp = float(np.clip(T0 / (q - p), 0.65, 1.5))      # slow and fast steps look different
                C.append(vary(real['clips'][i], 1, a, (p, q, STRIDE)))
                K.append([sp, real['conds'][i][1] * a])
            else:
                C.append(vary(real['clips'][i], s, a)); K.append(real['conds'][i] * [s, a])
            L.append(li)
        js = np.flatnonzero(syn['labels'] == li)
        for j in rng.choice(js, n - nr, replace=n - nr > len(js)) if n > nr else []:
            C.append(syn['clips'][j][:GEN]); L.append(li); K.append(syn['conds'][j])
        print(f'{lab}: {nr} from {len(trials)} recordings, {n - nr} synthetic', flush=True)
    K = np.clip(np.array(K, np.float32), 0.5, 2.0)
    np.savez_compressed(sys.argv[3], clips=np.stack(C), labels=np.array(L), conds=K,
                        cycles=np.array([CYCLES.get(l, 0.0) for l in LABELS], np.float32))
