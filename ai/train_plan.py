"""Train our own scene planner from scratch.

python train_plan.py [--steps N] [--batch B] [--ckpt path] [--small]
Saves a checkpoint every --save-every steps (and on Ctrl+C) and resumes from it automatically,
so a sleeping or rebooted PC loses at most a few minutes.
"""
import argparse, json, math, os, signal, sys, time, random
import torch, torch.nn.functional as F
from gpu_guard import Guard
from torch.utils.data import IterableDataset, DataLoader
import plan_model as M
from plan_data import PlanGen
from plan_edit import EditGen

ap = argparse.ArgumentParser()
ap.add_argument('--steps', type=int, default=60000)
ap.add_argument('--batch', type=int, default=256)
ap.add_argument('--lr', type=float, default=5e-4)
ap.add_argument('--ckpt', default=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'planner.pt'))
ap.add_argument('--save-every', type=int, default=1000)
ap.add_argument('--workers', type=int, default=6)
ap.add_argument('--eval-every', type=int, default=5000)
ap.add_argument('--warmup', type=int, default=2000)
ap.add_argument('--gentle', action='store_true', help='protect the GPU: temperature guard (pause 73C, stop 80C) and a rest after each step')
ap.add_argument('--rest', type=float, default=0.15, help='seconds of rest per step in --gentle mode')
ap.add_argument('--small', action='store_true', help='tiny model for a quick CPU check')
args = ap.parse_args()

LIN, LOUT = 384, 160
cfg = dict(M.CFG, max_in=LIN, max_out=LOUT)
if args.small:
    cfg.update(d=128, heads=4, enc_layers=2, dec_layers=2, ff=512)


class Stream(IterableDataset):
    def __init__(self, seed):
        self.seed = seed

    def __iter__(self):
        w = torch.utils.data.get_worker_info()
        g = EditGen(self.seed * 1000 + (w.id if w else 0) + int(time.time()) % 100000)
        rnd = random.Random(self.seed + (w.id if w else 0))
        B = args.batch
        while True:   # pools of similar length, so little padding is computed (see the cut in main)
            pool = []
            while len(pool) < B * 16:
                t, prog = g.example()
                if len(prog) <= LOUT - 2:
                    pool.append((t, prog))
            pool.sort(key=lambda x: len(x[0]) + 3 * len(x[1]))
            chunks = [pool[i:i + B] for i in range(0, len(pool), B)]
            rnd.shuffle(chunks)
            for ch in chunks:
                for t, prog in ch:
                    yield torch.tensor(M.enc_text(t, LIN)), torch.tensor(M.enc_prog(prog, LOUT))


def expand(s):
    """Hand-written programs: 'name=kot' and 'text=hello_world' are spelled out."""
    out = []
    for w in s.split():
        if w.startswith(('name=', 'text=')):
            k, v = w.split('=', 1); out += [k] + M.spell(v.replace('_', ' '))
        else:
            out.append(w)
    return out


def hand_item(h):
    from plan_edit import with_scene
    inp = with_scene(h.get('scene'), h['text'])
    prog = expand(h['program']) if 'program' in h else ['intent:new'] + M.plan_to_prog(h['plan'])
    return inp, prog


def canon(prog):
    """Programs that give the same result compare equal (object order inside a new plan is free)."""
    if prog[:1] == ['intent:new']:
        return 'new ' + json.dumps(M.prog_to_plan(prog[1:]), sort_keys=True)
    return ' '.join(prog)


def evaluate(model, dev, items):
    """items: list of (input text, program). Exact-match rate."""
    model.eval(); ok = 0; fails = []
    for i in range(0, len(items), 64):
        chunk = items[i:i + 64]
        src = torch.tensor([M.enc_text(t, LIN) for t, _ in chunk], device=dev)
        outs = model.generate(src, LOUT)
        for (t, p), o in zip(chunk, outs):
            got, want = canon(o), canon(p)
            if got == want:
                ok += 1
            else:
                fails.append((t, want, got))
    model.train()
    return ok / max(1, len(items)), fails


def main():
    dev = 'cuda' if torch.cuda.is_available() else 'cpu'
    torch.manual_seed(0)
    model = M.Planner(cfg).to(dev)
    opt = torch.optim.AdamW(model.parameters(), lr=args.lr, betas=(0.9, 0.98), weight_decay=0.01)
    step = 0
    os.makedirs(os.path.dirname(os.path.abspath(args.ckpt)), exist_ok=True)
    if os.path.exists(args.ckpt):
        ck = torch.load(args.ckpt, map_location=dev)
        if ck.get('cfg') == cfg:
            model.load_state_dict(ck['model']); opt.load_state_dict(ck['opt']); step = ck['step']
            print(f'resumed from step {step}', flush=True)
        else:
            print('checkpoint has another model size; starting fresh', flush=True)

    def save():
        tmp = args.ckpt + '.tmp'
        torch.save({'model': model.state_dict(), 'opt': opt.state_dict(), 'step': step, 'cfg': cfg}, tmp)
        os.replace(tmp, args.ckpt)

    stop = {'now': False}
    signal.signal(signal.SIGINT, lambda *a: stop.update(now=True))

    eg = EditGen(424242); held = [eg.example() for _ in range(512)]
    hand_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'plan_tests.json')
    hand = [hand_item(h) for h in json.load(open(hand_path, encoding='utf-8'))] if os.path.exists(hand_path) else []

    dl = DataLoader(Stream(step + 1), batch_size=args.batch, num_workers=args.workers if dev == 'cuda' else 2, pin_memory=dev == 'cuda')
    use_amp = dev == 'cuda'
    guard = Guard(rest=args.rest, log=lambda s: print(s, flush=True)) if args.gentle and dev == 'cuda' else None
    warm = args.warmup
    t0 = time.time(); run = 0.0
    model.train()
    for src, tgt in dl:
        if step >= args.steps or stop['now']:
            break
        # cut the padding: most sentences are far shorter than the maximum
        # lengths rounded up to a multiple of 64 so the GPU sees only a few shapes (steadier load)
        ls = min(LIN, -(-int((src != 0).sum(1).max()) // 64) * 64); lt = min(LOUT, -(-int((tgt != 0).sum(1).max()) // 32) * 32)
        src, tgt = src[:, :ls], tgt[:, :lt]
        src, tgt = src.to(dev, non_blocking=True), tgt.to(dev, non_blocking=True)
        lr = args.lr * min(1, (step + 1) / warm) * (0.5 * (1 + math.cos(math.pi * min(1, step / args.steps))) * 0.95 + 0.05)
        for gp in opt.param_groups:
            gp['lr'] = lr
        with torch.autocast(device_type='cuda', dtype=torch.bfloat16, enabled=use_amp):
            logits = model(src, tgt[:, :-1])
            loss = F.cross_entropy(logits.float().reshape(-1, logits.shape[-1]), tgt[:, 1:].reshape(-1), ignore_index=0, label_smoothing=0.05)
        opt.zero_grad(set_to_none=True)
        loss.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
        opt.step()
        step += 1
        if guard and not guard.step():
            stop['now'] = True
        run = 0.98 * run + 0.02 * loss.item() if step > 1 else loss.item()
        if step % 100 == 0:
            print(f'step {step} loss {run:.4f} lr {lr:.2e} {(time.time() - t0) / 100:.3f}s/step', flush=True); t0 = time.time()
        if step % args.save_every == 0:
            save()
        if step % args.eval_every == 0 or step == args.steps:
            acc, _ = evaluate(model, dev, held)
            hacc, hf = evaluate(model, dev, hand) if hand else (0, [])
            print(f'== step {step} generated exact {acc:.3f}  hand tests {hacc:.3f} ({len(hand)})', flush=True)
    save()
    acc, _ = evaluate(model, dev, held)
    hacc, hf = evaluate(model, dev, hand) if hand else (0, [])
    print(f'FINAL step {step} generated exact {acc:.3f} hand {hacc:.3f}', flush=True)
    for t, w, g in hf[:40]:
        print('MISS', t, '\n   want', json.dumps(w, ensure_ascii=False), '\n   got ', json.dumps(g, ensure_ascii=False))


if __name__ == '__main__':
    main()
