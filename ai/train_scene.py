"""Trains the scene-language tagger: characters -> word vectors (CNN) -> BiGRU -> tag per word.
Architecture must match web/scene-ai.js."""
import sys, time, numpy as np, torch, torch.nn as nn
from scene_data import Gen, TAGS
CH = 'abcdefghijklmnopqrstuvwxyz0123456789'
CI = {c: i + 2 for i, c in enumerate(CH)}   # 0 pad, 1 unknown
WL, SL = 16, 40
TI = {t: i for i, t in enumerate(TAGS)}


def encode(sents):
    X = np.zeros((len(sents), SL, WL), np.int64); Y = np.full((len(sents), SL), -100, np.int64); M = np.zeros((len(sents), SL), bool)
    for i, s in enumerate(sents):
        for j, (w, t) in enumerate(s[:SL]):
            for k, c in enumerate(w[:WL]):
                X[i, j, k] = CI.get(c, 1)
            Y[i, j] = TI[t]; M[i, j] = True
    return torch.tensor(X), torch.tensor(Y), torch.tensor(M)


class Tagger(nn.Module):
    def __init__(self, E=32, F=160, H=128):
        super().__init__()
        self.emb = nn.Embedding(len(CH) + 2, E, padding_idx=0)
        self.conv = nn.Conv1d(E, F, 3, padding=1)
        self.fwd = nn.GRU(F, H, batch_first=True)
        self.bwd = nn.GRU(F, H, batch_first=True)
        self.out = nn.Linear(2 * H, len(TAGS))

    def words(self, X):  # X [B,S,W]
        B, S, W = X.shape
        e = self.emb(X.reshape(B * S, W)).transpose(1, 2)           # [BS,E,W]
        h = torch.relu(self.conv(e))
        mask = (X.reshape(B * S, W) > 0).unsqueeze(1)
        h = h.masked_fill(~mask, -1e4).max(2).values
        h = torch.where(mask.any(2), h, torch.zeros_like(h))
        return h.view(B, S, -1)

    def forward(self, X, M):
        w = self.words(X)
        L = M.sum(1)
        f, _ = self.fwd(w)
        # backward GRU over the real words only (reverse each sequence within its length)
        idx = torch.arange(X.shape[1]).unsqueeze(0).expand(X.shape[0], -1)
        rev = torch.where(idx < L.unsqueeze(1), L.unsqueeze(1) - 1 - idx, idx)
        wr = torch.gather(w, 1, rev.unsqueeze(2).expand(-1, -1, w.shape[2]))
        b, _ = self.bwd(wr)
        b = torch.gather(b, 1, rev.unsqueeze(2).expand(-1, -1, b.shape[2]))
        return self.out(torch.cat([f, b], 2))


if __name__ == '__main__':
    torch.set_num_threads(4)
    steps = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    gen = Gen(0); tgen = Gen(999)
    Xt, Yt, Mt = encode([tgen.sentence() for _ in range(3000)])
    net = Tagger()
    lr = 3e-3
    if len(sys.argv) > 2:  # fine-tune from a checkpoint
        sd = torch.load(sys.argv[2]); lr = 1e-3
        for k in ('out.weight', 'out.bias'):   # new tags were appended: keep the old rows
            new = net.state_dict()[k].clone(); new[:sd[k].shape[0]] = sd[k]; sd[k] = new
        net.load_state_dict(sd)
    print(sum(p.numel() for p in net.parameters()), 'params')
    opt = torch.optim.AdamW(net.parameters(), lr, weight_decay=1e-5)
    sched = torch.optim.lr_scheduler.OneCycleLR(opt, lr, total_steps=steps, pct_start=0.05)
    t0 = time.time()
    for step in range(steps):
        X, Y, M = encode([gen.sentence() for _ in range(128)])
        L = M.sum(1).max()
        X, Y, M = X[:, :L], Y[:, :L], M[:, :L]
        logit = net(X, M)
        loss = nn.functional.cross_entropy(logit.reshape(-1, len(TAGS)), Y.reshape(-1))
        opt.zero_grad(); loss.backward(); nn.utils.clip_grad_norm_(net.parameters(), 1.0); opt.step(); sched.step()
        if step % 1000 == 0 or step == steps - 1:
            with torch.no_grad():
                p = net(Xt, Mt).argmax(2)
                acc = (p == Yt)[Mt].float().mean().item()
                sent = ((p == Yt) | ~Mt).all(1).float().mean().item()
            torch.save(net.state_dict(), '/home/claude/data/scene_tagger.pt')
            print(f'step {step} loss {loss.item():.4f} word acc {acc:.4f} sentence acc {sent:.3f} {time.time()-t0:.0f}s', flush=True)
    torch.save(net.state_dict(), '/home/claude/data/scene_tagger.pt')
