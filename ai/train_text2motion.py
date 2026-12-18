"""Trains the motion generator: a small conditional VAE that turns an action label
(walk, jump, wave ...) plus speed and size into a 32-frame clip at 12 fps.
At run time only the decoder is used: random latent + condition -> motion.
Frame layout must match decodeClip() in web/ai.js. For walk and run the 32 frames are one
stride (phase 0 to 1) instead of 32 frames in time; ai.js repeats it.

    python train_text2motion.py --data gen_train.npz --out text2motion.pt

Besides copying the training clips, the network is trained on how the result looks:
joint positions, no foot below the floor, and no sliding of a planted foot.
"""
import argparse, time
import numpy as np
import torch, torch.nn as nn
from motions import GROUND, REST_VEC, LABELS
from train_inbetween import joints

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
    def __init__(self, h=768):
        super().__init__()
        self.enc = mlp([F * D + NC, 768, 384, 2 * Z])
        self.dec = mlp([Z + NC, h, h, F * D])

    def forward(self, x, c):
        h = self.enc(torch.cat([x, c], 1))
        mu, lv = h[:, :Z], h[:, Z:].clamp(-8, 4)
        z = mu + torch.randn_like(mu) * (0.5 * lv).exp()
        return self.dec(torch.cat([z, c], 1)), mu, lv


def load(path):
    d = np.load(path)
    m = d['labels'] >= 0
    return torch.tensor(to_rep(d['clips'][m])), torch.tensor(cond(d['labels'][m], d['conds'][m].astype(np.float32)))


FEET = [9, 10, 12, 13]                               # ends of shinL, footL, shinR, footR


class Screen:
    """Network output -> what is seen: joints in pixels."""

    def __init__(self, dev):
        self.rest = torch.tensor(REST_VEC, dtype=torch.float32, device=dev)

    def __call__(self, y):
        y = y.view(-1, F, D)
        return joints(torch.cat([y[..., :1] * 100, y[..., 1:2] * 100 + 262, y[..., 2:] + self.rest], -1))


def planted(J):
    """Foot points that stay on the floor from one frame to the next [n, F-1, 4]."""
    p = J[:, :, FEET]
    on = p[..., 1] > GROUND - 2.5
    return on[:, 1:] & on[:, :-1] & ((p[:, 1:, :, 0] - p[:, :-1, :, 0]).abs() < 1.5)


def floor_loss(J):
    return torch.relu(J[:, :, FEET, 1] - GROUND).mean()


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--data', required=True); ap.add_argument('--out', required=True)
    ap.add_argument('--steps', type=int, default=40000); ap.add_argument('--width', type=int, default=768)
    ap.add_argument('--device', default='cuda' if torch.cuda.is_available() else 'cpu')
    a = ap.parse_args()
    torch.manual_seed(0)
    X, C = (v.to(a.device) for v in load(a.data))
    share = torch.ones(len(LABELS), device=a.device)
    share[LABELS.index('run')] = 4; share[LABELS.index('walk')] = 3; share[LABELS.index('jump')] = 1.5
    pick = share[C[:, :len(LABELS)].argmax(1)]
    w = torch.ones(F, D, device=a.device); w[:, :2] = 3.0
    net, screen = CVAE(a.width).to(a.device), Screen(a.device)
    opt = torch.optim.AdamW(net.parameters(), 1e-3, weight_decay=1e-3)
    sched = torch.optim.lr_scheduler.OneCycleLR(opt, 1e-3, total_steps=a.steps, pct_start=0.05)
    print(f'{a.device}, {len(X)} clips, decoder {sum(p.numel() for p in net.dec.parameters())} weights')
    t0 = time.time()
    for step in range(a.steps):
        i = torch.multinomial(pick, 512, True)
        x, c = X[i], C[i]
        y, mu, lv = net(x, c)
        d = (y - x).view(-1, F, D)
        vel = d[:, 1:] - d[:, :-1]                   # also match the speed of movement, not only the pose
        rec = (d ** 2 * w).sum((1, 2)).mean() + 3 * (vel ** 2 * w[1:]).sum((1, 2)).mean()
        Jx, Jy = screen(x), screen(y)
        on = planted(Jx)
        px, py = Jx[:, :, FEET], Jy[:, :, FEET]
        slide = ((py[:, 1:, :, 0] - py[:, :-1, :, 0]).abs() * on).sum() / on.sum().clamp(min=1)
        height = ((py[:, 1:, :, 1] - px[:, 1:, :, 1]).abs() * on).sum() / on.sum().clamp(min=1)
        hipless = lambda J, v: J - torch.stack([v.view(-1, F, D)[..., 0] * 100, 0 * v.view(-1, F, D)[..., 0]], -1)[:, :, None]
        shape = (hipless(Jy, y) - hipless(Jx, x)).norm(dim=-1).mean()
        kl = (-0.5 * (1 + lv - mu ** 2 - lv.exp())).sum(1).mean()
        loss = rec + BETA * min(1.0, step / (a.steps * 0.3)) * kl + 0.5 * shape + 1.0 * slide + 0.5 * height + 2 * floor_loss(Jy)
        opt.zero_grad(set_to_none=True); loss.backward()
        nn.utils.clip_grad_norm_(net.parameters(), 20.0)
        opt.step(); sched.step()
        if step % 5000 == 0 or step == a.steps - 1:
            print(f'step {step} rec {rec.item():.3f} kl {kl.item():.2f} slide {slide.item():.2f} px shape {shape.item():.2f} px {time.time() - t0:.0f}s', flush=True)
    cycles = {l: round(float(t), 4) for l, t in zip(LABELS, np.load(a.data)['cycles']) if t}
    torch.save({'net': net.state_dict(), 'cycles': cycles}, a.out)
