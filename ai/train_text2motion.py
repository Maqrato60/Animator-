"""Trains the motion generator: a small conditional VAE that turns an action label
(walk, jump, wave ...) plus speed and size into a 32-frame clip at 12 fps.
At run time only the decoder is used: random latent + condition -> motion.
Frame layout must match decodeClip() in web/ai.js.

    python train_text2motion.py --data gen_train.npz --out text2motion.pt
"""
import argparse, time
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
    out[..., 2:] = np.unwrap(wrap(c[..., 2:] - REST_VEC), axis=1)  # no 360-degree jumps when an arm goes overhead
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
        self.enc = mlp([F * D + NC, 768, 384, 2 * Z])
        self.dec = mlp([Z + NC, 512, 512, F * D])

    def forward(self, x, c):
        h = self.enc(torch.cat([x, c], 1))
        mu, lv = h[:, :Z], h[:, Z:].clamp(-8, 4)
        z = mu + torch.randn_like(mu) * (0.5 * lv).exp()
        return self.dec(torch.cat([z, c], 1)), mu, lv


def load(path):
    d = np.load(path)
    m = d['labels'] >= 0
    return torch.tensor(to_rep(d['clips'][m])), torch.tensor(cond(d['labels'][m], d['conds'][m].astype(np.float32)))


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--data', required=True); ap.add_argument('--out', required=True)
    ap.add_argument('--steps', type=int, default=40000)
    ap.add_argument('--device', default='cuda' if torch.cuda.is_available() else 'cpu')
    a = ap.parse_args()
    torch.manual_seed(0)
    X, C = (v.to(a.device) for v in load(a.data))
    w = torch.ones(F, D, device=a.device); w[:, :2] = 3.0
    net = CVAE().to(a.device)
    opt = torch.optim.AdamW(net.parameters(), 1e-3, weight_decay=1e-3)
    sched = torch.optim.lr_scheduler.OneCycleLR(opt, 1e-3, total_steps=a.steps, pct_start=0.05)
    print(f'{a.device}, {len(X)} clips, decoder {sum(p.numel() for p in net.dec.parameters())} weights')
    t0 = time.time()
    for step in range(a.steps):
        i = torch.randint(0, len(X), (512,), device=a.device)
        x, c = X[i], C[i]
        y, mu, lv = net(x, c)
        d = (y - x).view(-1, F, D)
        vel = d[:, 1:] - d[:, :-1]                   # also match the speed of movement, not only the pose
        rec = (d ** 2 * w).sum((1, 2)).mean() + 3 * (vel ** 2 * w[1:]).sum((1, 2)).mean()
        kl = (-0.5 * (1 + lv - mu ** 2 - lv.exp())).sum(1).mean()
        loss = rec + BETA * min(1.0, step / (a.steps * 0.3)) * kl
        opt.zero_grad(set_to_none=True); loss.backward(); opt.step(); sched.step()
        if step % 5000 == 0 or step == a.steps - 1:
            print(f'step {step} rec {rec.item():.3f} kl {kl.item():.2f} {time.time() - t0:.0f}s', flush=True)
    torch.save(net.state_dict(), a.out)
