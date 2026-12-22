"""Train our own sketch model on Quick, Draw! (CC BY 4.0) from scratch.

python train_sketch.py <data_dir with sketch_train.npz> [--steps N] [--batch B] [--ckpt path] [--small]
Checkpoint every --save-every steps; resumes by itself.
"""
import argparse, json, math, os, signal, time
import numpy as np, torch
import sketch_model as S
from gpu_guard import Guard

ap = argparse.ArgumentParser()
ap.add_argument('data')
ap.add_argument('--steps', type=int, default=80000)
ap.add_argument('--batch', type=int, default=256)
ap.add_argument('--lr', type=float, default=6e-4)
ap.add_argument('--warmup', type=int, default=2000)
ap.add_argument('--ckpt', default='')
ap.add_argument('--save-every', type=int, default=1000)
ap.add_argument('--gentle', action='store_true', help='protect the GPU: temperature guard (pause 73C, stop 80C) and a rest after each step')
ap.add_argument('--rest', type=float, default=0.15, help='seconds of rest per step in --gentle mode')
ap.add_argument('--small', action='store_true')
ap.add_argument('--preview', default='', help='write a PNG grid of samples here at the end')
args = ap.parse_args()


def load(data):
    d = np.load(os.path.join(data, 'sketch_train.npz'))
    pts, offs, cls = d['pts'].astype(np.float32), d['offs'], d['cls'].astype(np.int64)
    scale = float(np.std(pts[:, :2]))
    return pts, offs, cls, scale


def batch(pts, offs, cls, scale, idx, L, aug):
    B = len(idx)
    x = np.zeros((B, L + 1, 5), np.float32); mask = np.zeros((B, L), np.float32)
    x[:, 0, 2] = 1
    for b, i in enumerate(idx):
        s = pts[offs[i]:offs[i + 1]].copy()
        n = len(s)
        xy = s[:, :2] / scale
        if aug:   # small random stretch, as in Sketch-RNN
            xy *= np.random.uniform(0.9, 1.1, 2)
        x[b, 1:n + 1, :2] = xy
        x[b, 1:n + 1, 2] = 1 - s[:, 2]; x[b, 1:n + 1, 3] = s[:, 2]
        x[b, n, 2:] = [0, 0, 1]                      # last point ends the drawing
        x[b, n + 1:, 4] = 1
        mask[b, :n] = 1
    return torch.from_numpy(x), torch.from_numpy(mask), torch.from_numpy(cls[idx])


def main():
    dev = 'cuda' if torch.cuda.is_available() else 'cpu'
    pts, offs, cls, scale = load(args.data)
    cats = json.load(open(os.path.join(args.data, 'categories.json')))
    cfg = dict(S.CFG)
    if args.small:
        cfg.update(d=128, heads=4, layers=3, ff=512)
    L = cfg['max_len'] - 2
    model = S.Sketcher(len(cats), cfg).to(dev)
    opt = torch.optim.AdamW(model.parameters(), lr=args.lr, weight_decay=0.01)
    ckpt = args.ckpt or os.path.join(args.data, 'sketch.pt')
    step = 0
    if os.path.exists(ckpt):
        ck = torch.load(ckpt, map_location=dev)
        if ck.get('cfg') == cfg and ck.get('cats') == cats:
            model.load_state_dict(ck['model']); opt.load_state_dict(ck['opt']); step = ck['step']
            print('resumed from step', step, flush=True)

    def save():
        torch.save({'model': model.state_dict(), 'opt': opt.state_dict(), 'step': step, 'cfg': cfg, 'cats': cats, 'scale': scale}, ckpt + '.tmp')
        os.replace(ckpt + '.tmp', ckpt)
    stop = {'now': False}
    signal.signal(signal.SIGINT, lambda *a: stop.update(now=True))
    n = len(cls); rng = np.random.default_rng(step)
    hold = rng.choice(n, min(2048, n // 20), replace=False); held = set(hold.tolist())
    print(f'{n} drawings, {len(cats)} categories, scale {scale:.2f}, params {sum(p.numel() for p in model.parameters()) / 1e6:.1f}M on {dev}', flush=True)
    t0, run = time.time(), None
    use_amp = dev == 'cuda'
    guard = Guard(rest=args.rest, log=lambda s: print(s, flush=True)) if args.gentle and dev == 'cuda' else None
    while step < args.steps and not stop['now']:
        idx = rng.integers(0, n, args.batch)
        idx = np.array([i for i in idx if i not in held])
        x, mask, c = batch(pts, offs, cls, scale, idx, L, True)
        x, mask, c = x.to(dev), mask.to(dev), c.to(dev)
        lr = args.lr * min(1, (step + 1) / args.warmup) * (0.5 * (1 + math.cos(math.pi * min(1, step / args.steps))) * 0.95 + 0.05)
        for g in opt.param_groups:
            g['lr'] = lr
        with torch.autocast('cuda', dtype=torch.bfloat16, enabled=use_amp):
            out = model(c, x[:, :-1])
        loss, lo, lp = S.loss_fn(out.float(), x[:, 1:], mask, cfg['mix'])
        opt.zero_grad(set_to_none=True); loss.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0); opt.step(); step += 1
        if guard and not guard.step():
            stop['now'] = True
        run = loss.item() if run is None else 0.98 * run + 0.02 * loss.item()
        if step % 100 == 0:
            print(f'step {step} loss {run:.3f} (offset {lo:.3f} pen {lp:.3f}) {(time.time() - t0) / 100:.3f}s/step', flush=True); t0 = time.time()
        if step % args.save_every == 0:
            save()
        if step % 5000 == 0:
            model.eval()
            with torch.no_grad():
                hs = []
                for i in range(0, len(hold), 256):
                    x, mask, c = batch(pts, offs, cls, scale, hold[i:i + 256], L, False)
                    hs.append(S.loss_fn(model(c.to(dev), x[:, :-1].to(dev)).float(), x[:, 1:].to(dev), mask.to(dev), cfg['mix'])[0].item())
            print(f'== step {step} held-out loss {np.mean(hs):.3f}', flush=True)
            model.train()
    save()
    if args.preview:
        preview(model, cats, scale, args.preview)


def preview(model, cats, scale, path, per=6):
    from PIL import Image, ImageDraw
    model.eval()
    show = [c for c in ['cow', 'cat', 'dragon', 'house', 'car', 'tree', 'dog', 'horse', 'pig', 'bird', 'fish', 'airplane'] if c in cats][:12] or cats[:12]
    img = Image.new('L', (per * 130, len(show) * 130), 255); d = ImageDraw.Draw(img)
    g = torch.Generator(device=next(model.parameters()).device); g.manual_seed(1)
    for r, c in enumerate(show):
        for k in range(per):
            for xs, ys in S.sample(model, cats.index(c), scale, 0.35, gen=g):
                d.line([(k * 130 + 3 + x / 2, r * 130 + 3 + y / 2) for x, y in zip(xs, ys)], fill=0, width=2)
        d.text((2, r * 130 + 2), c, fill=0)
    img.save(path); print('preview', path)


if __name__ == '__main__':
    main()
