"""Trains the motion generator: a small conditional VAE that turns an action label
(walk, jump, wave ...) plus speed and size into a 32-frame clip at 12 fps.
At run time only the decoder is used: random latent + condition -> motion.
Frame layout must match web/ai-inbetween.js (generate).
"""
import sys, time
import numpy as np
import torch, torch.nn as nn
from motions import REST_VEC, LABELS

PI = np.pi
F, D, Z = 32, 16, 16
NC = len(LABELS) + 2
BETA = 0.2


def wrap(a):
    return (a + PI) % (2 * PI) - PI


def to_rep(clips):
    c = clips[:, 0:2 * F:2].copy()  # 24 fps -> 12 fps, 32 frames
    out = np.empty_like(c)
    out[..., 0] = (c[..., 0] - c[:, :1, 0]) / 100
    out[..., 1] = (c[..., 1] - 262) / 100
    out[..., 2:] = wrap(c[..., 2:] - REST_VEC)
    return out.reshape(len(c), -1).astype(np.float32)


def cond(labels, conds):
    oh = np.eye(len(LABELS), dtype=np.float32)[labels]
    return np.concatenate([oh, np.log(conds[:, :1]), conds[:, 1:2] - 1], 1).astype(np.float32)


def mlp(sizes):
    layers = []
    for i in range(len(sizes) - 1):
        layers.append(nn.Linear(sizes[i], sizes[i + 1]))
        if i < len(sizes) - 2:
            layers.append(nn.SiLU())
    return nn.Sequential(*layers)


class CVAE(nn.Module):
    def __init__(self):
        super().__init__()
        self.enc = mlp([F * D + NC, 512, 256, 2 * Z])
        self.dec = mlp([Z + NC, 384, 384, F * D])

    def forward(self, x, c):
        h = self.enc(torch.cat([x, c], 1))
        mu, lv = h[:, :Z], h[:, Z:].clamp(-8, 4)
        z = mu + torch.randn_like(mu) * (0.5 * lv).exp()
        return self.dec(torch.cat([z, c], 1)), mu, lv


def load(path):
    d = np.load(path)
    m = d['labels'] >= 0
    return torch.tensor(to_rep(d['clips'][m])), torch.tensor(cond(d['labels'][m], d['conds'][m]))


if __name__ == '__main__':
    torch.set_num_threads(4)
    steps = int(sys.argv[1]) if len(sys.argv) > 1 else 15000
    X, C = load('/home/claude/data/gen_train.npz')
    Xt, Ct = load('/home/claude/data/gen_test.npz')
    w = torch.ones(F, D); w[:, :2] = 3.0; w = w.reshape(-1)
    net = CVAE()
    opt = torch.optim.AdamW(net.parameters(), 1e-3, weight_decay=1e-5)
    sched = torch.optim.lr_scheduler.OneCycleLR(opt, 1e-3, total_steps=steps, pct_start=0.05)
    g = torch.Generator().manual_seed(0)
    t0 = time.time()
    for step in range(steps):
        i = torch.randint(0, len(X), (256,), generator=g)
        x, c = X[i], C[i]
        y, mu, lv = net(x, c)
        rec = ((y - x) ** 2 * w).sum(1).mean()
        kl = (-0.5 * (1 + lv - mu ** 2 - lv.exp())).sum(1).mean()
        beta = BETA * min(1.0, step / (steps * 0.3))
        loss = rec + beta * kl
        opt.zero_grad(); loss.backward(); opt.step(); sched.step()
        if step % 2000 == 0 or step == steps - 1:
            with torch.no_grad():
                yt, _, _ = net(Xt, Ct)
                tr = ((yt - Xt) ** 2 * w).sum(1).mean().item()
                # samples from the prior, compared with the class average (sanity)
            print(f'step {step} rec {rec.item():.3f} kl {kl.item():.2f} test rec {tr:.3f} {time.time() - t0:.0f}s', flush=True)
    torch.save(net.state_dict(), '/home/claude/data/text2motion.pt')
