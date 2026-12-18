"""Trains the AI in-betweener: given keyframe A, keyframe B (plus the key before A
and the key after B when they exist) and a time t, predict the pose between them.

    python train_inbetween.py --real mocap_train.npz --synthetic train.npz --test mocap_test.npz --out inbetween.pt

The network predicts a correction on top of the editor's "smooth" curve, so with
zero output it falls back to ordinary smooth in-betweening.
Feature layout must match inbetween() in web/ai.js exactly.
"""
import argparse, time
import numpy as np
import torch, torch.nn as nn
from motions import BONES, GROUND, IDX, LABELS, REST_VEC

PI = np.pi
N_IN, N_OUT = 69, 16
PARENT = {'hips': None, 'spine': 'hips', 'neck': 'spine', 'head': 'neck', 'armL': 'spine', 'foreL': 'armL',
          'armR': 'spine', 'foreR': 'armR', 'thighL': 'hips', 'shinL': 'thighL', 'footL': 'shinL',
          'thighR': 'hips', 'shinR': 'thighR', 'footR': 'shinR'}
LENS = {'hips': 0, 'spine': 70, 'neck': 14, 'head': 34, 'armL': 44, 'foreL': 40, 'armR': 44, 'foreR': 40,
        'thighL': 56, 'shinL': 54, 'footL': 20, 'thighR': 56, 'shinR': 54, 'footR': 20}
_LEN = torch.tensor([float(LENS[b]) for b in BONES])
_UP = torch.zeros(14, 14)
for _b in BONES:
    _p = _b
    while _p:
        _UP[IDX[_b], IDX[_p]] = 1.0
        _p = PARENT[_p]
SWAP = [0, 1] + [2 + IDX[b[:-1] + {'L': 'R', 'R': 'L'}[b[-1]] if b[-1] in 'LR' else b] for b in BONES]


def wrap(a):
    return (a + PI) % (2 * PI) - PI


def joints(P):
    """Bone end points [..., 14, 2] of poses [..., 16]."""
    up = _UP.to(P)                                    # up[i, j] = 1 when bone j is bone i or above it
    g = P[..., 2:] @ up.T                            # angles add up along the chain
    v = torch.stack([torch.cos(g), torch.sin(g)], -1) * _LEN.to(P)[:, None]
    return P[..., None, :2] + up @ v


def features(A, B, P, N, hasP, hasN, tP, tN, t, gap):
    """All pose arrays are [n,16] = [x, y, 14 angles]. Times in seconds."""
    rest = torch.as_tensor(REST_VEC, dtype=A.dtype, device=A.device)
    rel = lambda X, R: torch.cat([(X[:, :2] - R[:, :2]) / 100, wrap(X[:, 2:] - R[:, 2:])], 1)
    c = lambda v: v[:, None]
    return torch.cat([wrap(A[:, 2:] - rest), rel(B, A),
                      rel(P, A) * c(hasP), c(hasP), c(tP * hasP),
                      rel(N, B) * c(hasN), c(hasN), c(tN * hasN),
                      c(t), c(gap), (A[:, 1:2] - 262) / 100], 1)


def base(A, B, s):
    """Editor's in-between; s = t for "linear", t*t*(3-2t) for "smooth"."""
    s = s[:, None]
    return torch.cat([A[:, :2] + (B[:, :2] - A[:, :2]) * s, A[:, 2:] + wrap(B[:, 2:] - A[:, 2:]) * s], 1)


def smooth(t):
    return t * t * (3 - 2 * t)


def apply(Bs, r):
    """Smooth pose + network correction."""
    return torch.cat([Bs[:, :2] + r[:, :2] * 100, Bs[:, 2:] + r[:, 2:]], 1)


class Bank:
    """Clips [n, T, 16] with their true lengths, on the training device."""

    def __init__(self, path, dev, by_motion=False, label=None):
        d = np.load(path)
        if label:
            m = d['labels'] == LABELS.index(label); d = {k: d[k][m] for k in d.files}
        self.clips = torch.tensor(d['clips'], dtype=torch.float32, device=dev)
        n = len(self.clips)
        self.len = torch.tensor(d['len'] if 'len' in d else np.full(n, self.clips.shape[1]), device=dev)
        # Most of a recording is calm. Windows are drawn in proportion to how much happens in them.
        self.weight = None
        if by_motion:
            v = (self.clips[:, 1:, 2:] - self.clips[:, :-1, 2:]).norm(dim=-1).sum(1) / self.len
            self.weight = 0.3 + (v / v.median()).clamp(max=4)
            if 'labels' in d:
                self.weight[torch.tensor(d['labels'] == LABELS.index('run'), device=dev)] *= 6

    def sample(self, n, g, flip=True):
        """Random key layouts at 24, 12 or 8 fps -> (A, B, P, N, hasP, hasN, tP, tN, t, gap), true pose."""
        dev = self.clips.device
        R = lambda lo, hi, m: torch.randint(lo, hi, (m,), generator=g, device=dev)
        U = lambda m: torch.rand(m, generator=g, device=dev)
        parts, have = [], 0
        while have < n:
            m = 2 * n
            s = torch.tensor([1, 2, 3], device=dev)[torch.multinomial(torch.tensor([.3, .45, .25], device=dev), m, True, generator=g)]
            gap, gp, gn = R(2, 17, m), R(2, 17, m) * (U(m) > 0.2), R(2, 17, m) * (U(m) > 0.2)
            ci = R(0, len(self.clips), m) if self.weight is None else torch.multinomial(self.weight, m, True, generator=g)
            room = self.len[ci] - (gp + gap + gn) * s
            ok = room > 0
            s, gap, gp, gn, ci, room = (v[ok] for v in (s, gap, gp, gn, ci, room))
            start = (U(len(s)) * room).long()
            parts.append(torch.stack([s, gap, gp, gn, ci, start])); have += len(s)
        s, gap, gp, gn, ci, start = torch.cat(parts, 1)[:, :n]
        fA = start + gp * s
        fB = fA + gap * s
        j = 1 + (U(n) * (gap - 1)).long()
        C = self.clips
        X = [C[ci, f] for f in (fA, fB, start, fB + gn * s, fA + j * s)]
        if flip:                                     # the same motion seen from the other side
            m = (U(n) < 0.5)[:, None]
            X = [torch.where(m, x[:, SWAP], x) for x in X]
        A, B, P, N, G = X
        f = lambda v: v.float()
        return (A, B, P, N, f(gp > 0), f(gn > 0), gp * s / 24.0, gn * s / 24.0, j / gap, gap * s / 24.0), G


class Net(nn.Module):
    def __init__(self, h=512, depth=5):
        super().__init__()
        sizes = [N_IN] + [h] * (depth - 1) + [N_OUT]
        self.l = nn.ModuleList([nn.Linear(a, b) for a, b in zip(sizes, sizes[1:])])

    def forward(self, x):
        for i, l in enumerate(self.l):
            x = l(x)
            if i < len(self.l) - 1:
                x = torch.nn.functional.silu(x)
        return x


def joint_error(P, G):
    return (joints(P) - joints(G)).norm(dim=-1).mean()


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--real', required=True); ap.add_argument('--synthetic'); ap.add_argument('--test', required=True)
    ap.add_argument('--out', required=True); ap.add_argument('--device', default='cuda' if torch.cuda.is_available() else 'cpu')
    ap.add_argument('--steps', type=int, default=100000); ap.add_argument('--batch', type=int, default=4096)
    ap.add_argument('--width', type=int, default=512); ap.add_argument('--depth', type=int, default=5)
    ap.add_argument('--syn-share', type=float, default=0.3)
    a = ap.parse_args()
    dev = a.device
    torch.manual_seed(0)
    real, test = Bank(a.real, dev, by_motion=True), Bank(a.test, dev)
    syn = Bank(a.synthetic, dev) if a.synthetic else None
    ns = int(a.batch * a.syn_share) if syn else 0
    g = torch.Generator(dev).manual_seed(0)
    kt, Gt = test.sample(50000, torch.Generator(dev).manual_seed(123), flip=False)
    Xt, Bt = features(*kt), base(kt[0], kt[1], smooth(kt[8]))
    net = Net(a.width, a.depth).to(dev)
    opt = torch.optim.AdamW(net.parameters(), 2e-3, weight_decay=1e-2)
    sched = torch.optim.lr_scheduler.OneCycleLR(opt, 2e-3, total_steps=a.steps, pct_start=0.05)
    print(f'{dev}, {sum(p.numel() for p in net.parameters())} weights, {len(real.clips)} real and {len(syn.clips) if syn else 0} synthetic clips')
    t0 = time.time()
    for step in range(a.steps):
        k, G = real.sample(a.batch - ns, g)
        if ns:
            k2, G2 = syn.sample(ns, g)
            k, G = [torch.cat(v) for v in zip(k, k2)], torch.cat([G, G2])
        Bs = base(k[0], k[1], smooth(k[8]))
        out = apply(Bs, net(features(*k)))
        # what is seen on screen: joint positions; plus a little on the angles themselves
        J = joints(out)
        floor = torch.relu(J[:, [9, 10, 12, 13], 1] - GROUND).mean()
        loss = (J - joints(G)).norm(dim=-1).mean() / 10 + floor / 10 + (wrap(out[:, 2:] - G[:, 2:]) ** 2).mean()
        opt.zero_grad(set_to_none=True); loss.backward()
        torch.nn.utils.clip_grad_norm_(net.parameters(), 1.0)
        opt.step(); sched.step()
        if step % 5000 == 0 or step == a.steps - 1:
            with torch.no_grad():
                e = joint_error(apply(Bt, net(Xt)), Gt).item()
            print(f'step {step} loss {loss.item():.4f} held-out joint error {e:.2f} px (smooth {joint_error(Bt, Gt).item():.2f}) {time.time() - t0:.0f}s', flush=True)
    torch.save(net.state_dict(), a.out)
