"""Trains the AI in-betweener: given keyframe A, keyframe B (plus the key before A
and the key after B when they exist) and a time t, predict the pose between them.

The network predicts a correction on top of the editor's "smooth" curve, so with
zero output it falls back to ordinary smooth in-betweening.
Feature layout must match web/ai-inbetween.js exactly.
"""
import sys, time, json
import numpy as np
import torch, torch.nn as nn
from motions import REST_VEC

PI = np.pi
N_IN, N_OUT = 69, 16


def wrap(a):
    return (a + PI) % (2 * PI) - PI


def ss(t):
    return t * t * (3 - 2 * t)


def features(A, B, P, N, hasP, hasN, tP, tN, t, gap):
    """All pose arrays are [n,16] = [x, y, 14 angles]. Times in seconds."""
    rel = lambda X, R: np.concatenate([(X[:, :2] - R[:, :2]) / 100, wrap(X[:, 2:] - R[:, 2:])], 1)
    f = [wrap(A[:, 2:] - REST_VEC), rel(B, A),
         rel(P, A) * hasP[:, None], hasP[:, None], tP[:, None] * hasP[:, None],
         rel(N, B) * hasN[:, None], hasN[:, None], tN[:, None] * hasN[:, None],
         t[:, None], gap[:, None], (A[:, 1:2] - 262) / 100]
    return np.concatenate(f, 1).astype(np.float32)


def base(A, B, t):
    """Editor's smooth in-between (same as lerpPose(A, B, smooth(t)))."""
    s = ss(t)[:, None]
    out = A.copy()
    out[:, :2] = A[:, :2] + (B[:, :2] - A[:, :2]) * s
    out[:, 2:] = A[:, 2:] + wrap(B[:, 2:] - A[:, 2:]) * s
    return out


def target_residual(G, Bs, A):
    r = np.empty_like(G)
    r[:, :2] = (G[:, :2] - Bs[:, :2]) / 100
    r[:, 2:] = wrap(G[:, 2:] - Bs[:, 2:])
    return r


def sample(clips, n, rng):
    """Random key layouts from the clip bank, at 24, 12 or 8 fps."""
    nc, T, _ = clips.shape
    out = []
    while sum(len(o[0]) for o in out) < n:
        m = n * 2
        s = rng.choice([1, 2, 3], m, p=[0.3, 0.45, 0.25])
        g = rng.integers(2, 17, m)            # A..B gap in frames (at that fps)
        gp = rng.integers(2, 17, m)
        gn = rng.integers(2, 17, m)
        hasP = (rng.random(m) > 0.2).astype(np.float32)
        hasN = (rng.random(m) > 0.2).astype(np.float32)
        span = (gp * hasP + g + gn * hasN) * s
        ok = span < T
        s, g, gp, gn, hasP, hasN, span = [v[ok] for v in (s, g, gp, gn, hasP, hasN, span)]
        k = len(s)
        start = (rng.random(k) * (T - span)).astype(int)
        fA = start + (gp * hasP).astype(int) * s
        fB = fA + g * s
        fP = np.where(hasP > 0, fA - gp * s, fA)
        fN = np.where(hasN > 0, fB + gn * s, fB)
        j = rng.integers(1, g)               # in-between frame index (1..g-1)
        fF = fA + j * s
        ci = rng.integers(0, nc, k)
        fps = 24.0 / s
        out.append((clips[ci, fA], clips[ci, fB], clips[ci, fP], clips[ci, fN], hasP, hasN,
                    (fA - fP) / 24.0, (fN - fB) / 24.0, j / g, g * s / 24.0, clips[ci, fF]))
    cat = [np.concatenate([o[i] for o in out])[:n] for i in range(11)]
    A, B, P, N, hasP, hasN, tP, tN, t, gap, G = cat
    X = features(A, B, P, N, hasP, hasN, tP, tN, t, gap)
    Bs = base(A, B, t)
    Y = target_residual(G, Bs, A)
    return X, Y.astype(np.float32), (A, B, G, Bs, t)


class Net(nn.Module):
    def __init__(self, h=256):
        super().__init__()
        self.l = nn.ModuleList([nn.Linear(N_IN, h), nn.Linear(h, h), nn.Linear(h, h), nn.Linear(h, N_OUT)])

    def forward(self, x):
        for i, l in enumerate(self.l):
            x = l(x)
            if i < len(self.l) - 1:
                x = torch.nn.functional.silu(x)
        return x


if __name__ == '__main__':
    torch.set_num_threads(4)
    steps = int(sys.argv[1]) if len(sys.argv) > 1 else 20000
    clips = np.load('/home/claude/data/train.npz')['clips']
    test = np.load('/home/claude/data/test.npz')['clips']
    rng = np.random.default_rng(0)
    Xt, Yt, _ = sample(test, 50000, np.random.default_rng(123))
    Xt, Yt = torch.tensor(Xt), torch.tensor(Yt)
    net = Net()
    opt = torch.optim.AdamW(net.parameters(), 2e-3, weight_decay=1e-5)
    sched = torch.optim.lr_scheduler.OneCycleLR(opt, 2e-3, total_steps=steps, pct_start=0.05)
    w = torch.ones(N_OUT); w[:2] = 3.0  # root position matters a lot visually
    t0 = time.time()
    for step in range(steps):
        X, Y, _ = sample(clips, 1024, rng)
        X, Y = torch.tensor(X), torch.tensor(Y)
        loss = ((net(X) - Y) ** 2 * w).mean()
        opt.zero_grad(); loss.backward(); opt.step(); sched.step()
        if step % 2000 == 0 or step == steps - 1:
            with torch.no_grad():
                vl = ((net(Xt) - Yt) ** 2 * w).mean().item()
                b0 = ((Yt) ** 2 * w).mean().item()
            print(f'step {step} train {loss.item():.5f} test {vl:.5f} (smooth baseline {b0:.5f}) {time.time() - t0:.0f}s', flush=True)
    torch.save(net.state_dict(), '/home/claude/data/inbetween.pt')
