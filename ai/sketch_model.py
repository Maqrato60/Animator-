"""Our own sketch model: draws an object of a given category as pen strokes.

A small causal transformer trained from scratch. Each step reads the previous pen move
(dx, dy, pen state) and predicts the next one as a mixture of 2-D Gaussians plus pen state
(the stroke-5 format of Sketch-RNN, Ha & Eck 2017). The category is a learned embedding.
"""
import math
import torch, torch.nn as nn, torch.nn.functional as F

CFG = dict(d=256, heads=8, layers=6, ff=1024, mix=20, max_len=162, drop=0.1)


class Block(nn.Module):
    def __init__(s, c):
        super().__init__(); d = c['d']
        s.n1 = nn.LayerNorm(d); s.qkv = nn.Linear(d, 3 * d); s.o = nn.Linear(d, d); s.h = c['heads']
        s.n2 = nn.LayerNorm(d); s.ff = nn.Sequential(nn.Linear(d, c['ff']), nn.GELU(), nn.Linear(c['ff'], d)); s.dp = nn.Dropout(c['drop'])

    def forward(s, x):
        B, T, D = x.shape
        q, k, v = s.qkv(s.n1(x)).view(B, T, 3, s.h, D // s.h).permute(2, 0, 3, 1, 4)
        y = F.scaled_dot_product_attention(q, k, v, is_causal=True).transpose(1, 2).reshape(B, T, D)
        x = x + s.dp(s.o(y))
        return x + s.dp(s.ff(s.n2(x)))


class Sketcher(nn.Module):
    def __init__(s, n_cls, c=CFG):
        super().__init__(); s.c = c; d = c['d']; M = c['mix']
        s.cls = nn.Embedding(n_cls, d); s.inp = nn.Linear(5, d); s.pos = nn.Embedding(c['max_len'], d)
        s.blocks = nn.ModuleList([Block(c) for _ in range(c['layers'])]); s.norm = nn.LayerNorm(d)
        s.head = nn.Linear(d, 6 * M + 3)

    def forward(s, cls, x):
        T = x.shape[1]
        h = s.inp(x) + s.pos(torch.arange(T, device=x.device)) + s.cls(cls)[:, None]
        for b in s.blocks:
            h = b(h)
        return s.head(s.norm(h))


def split(out, M):
    pi, mx, my, sx, sy, rho, pen = torch.split(out, [M, M, M, M, M, M, 3], -1)
    return F.log_softmax(pi, -1), mx, my, sx.clamp(-6, 4), sy.clamp(-6, 4), torch.tanh(rho) * 0.95, pen


def loss_fn(out, tgt, mask, M):
    """tgt: B,T,5 (dx, dy, p_down, p_up, p_end); mask: B,T (1 where the target exists)."""
    lpi, mx, my, lsx, lsy, rho, pen = split(out, M)
    x, y = tgt[..., :1], tgt[..., 1:2]
    zx, zy = (x - mx) / lsx.exp(), (y - my) / lsy.exp()
    one = 1 - rho ** 2
    lg = -(zx ** 2 + zy ** 2 - 2 * rho * zx * zy) / (2 * one) - math.log(2 * math.pi) - lsx - lsy - 0.5 * torch.log(one)
    lxy = torch.logsumexp(lpi + lg, -1)
    move = mask * tgt[..., 4].lt(0.5).float()            # no offset loss after the end
    l_off = -(lxy * move).sum() / mask.sum()
    l_pen = (F.cross_entropy(pen.reshape(-1, 3), tgt[..., 2:].argmax(-1).reshape(-1), reduction='none') * mask.reshape(-1)).sum() / mask.sum()
    return l_off + l_pen, l_off.item(), l_pen.item()


@torch.no_grad()
def sample(model, cls_id, scale, temp=0.4, max_len=160, gen=None):
    """Returns strokes [[xs], [ys]] in 0..255 box, like the dataset's simplified drawings."""
    M = model.c['mix']; dev = next(model.parameters()).device
    seq = torch.tensor([[[0, 0, 1, 0, 0]]], dtype=torch.float32, device=dev)
    pts, x, y = [], 0.0, 0.0
    cls = torch.tensor([cls_id], device=dev)
    for _ in range(max_len):
        out = model(cls, seq)[0, -1]
        lpi, mx, my, lsx, lsy, rho, pen = split(out, M)
        k = torch.multinomial(F.softmax(lpi / temp, -1), 1, generator=gen).item()
        s1, s2 = lsx[k].exp() * math.sqrt(temp), lsy[k].exp() * math.sqrt(temp)
        z1, z2 = torch.randn(2, generator=gen, device=dev).tolist()
        dx = mx[k].item() + s1.item() * z1
        dy = my[k].item() + s2.item() * (rho[k].item() * z1 + math.sqrt(1 - rho[k].item() ** 2) * z2)
        p = torch.multinomial(F.softmax(pen / temp, -1), 1, generator=gen).item()
        x += dx * scale; y += dy * scale
        pts.append((x, y, p))
        if p == 2:
            break
        nxt = torch.tensor([[[dx, dy, float(p == 0), float(p == 1), 0]]], device=dev)
        seq = torch.cat([seq, nxt], 1)
    return to_strokes(pts)


def to_strokes(pts):
    if not pts:
        return []
    xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
    x0, y0, w, h = min(xs), min(ys), max(xs) - min(xs), max(ys) - min(ys)
    k = 255 / max(w, h, 1e-6)
    ox, oy = (255 - w * k) / 2, (255 - h * k) / 2
    strokes, cur = [], [[], []]
    for (x, y, p) in pts:
        cur[0].append(round((x - x0) * k + ox)); cur[1].append(round((y - y0) * k + oy))
        if p != 0:
            if len(cur[0]) > 1:
                strokes.append(cur)
            cur = [[], []]
    if len(cur[0]) > 1:
        strokes.append(cur)
    return strokes
