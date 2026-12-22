"""Our own scene planner: a small encoder-decoder transformer trained from scratch.

Input: the sentence as characters. Output: a compact token program that turns into the
scene plan JSON (schema v2). No pretrained weights of any kind.
"""
import math, json
import torch, torch.nn as nn, torch.nn.functional as F
import scene_vocab as V

# ---------- output program <-> plan JSON ----------
BGS = sorted(V.BACKGROUNDS)
KINDS = sorted(V.OBJECTS) + ['thing', 'text']
MOTION_TYPES = sorted(set(V.MOTIONS) | {'chase', 'follow', 'flee', 'go_to', 'hide', 'sleep', 'talk', 'look', 'eat', 'push', 'throw', 'carry', 'hug', 'meet', 'turn', 'stop', 'orbit'})
RELS = ['on', 'under', 'next_to', 'left_of', 'right_of', 'above', 'behind', 'in']
PLACES = ['left', 'right', 'center', 'top', 'bottom']
CAMS = ['zoom_in', 'zoom_out', 'pan', 'follow', 'shake']
COLOR_HEX = sorted({v[0] for v in V.COLORS.values()})
FIELDS = ['intent:new', 'intent:edit', 'intent:question', 'intent:chat', 'ask:which', 'ask:value', 'ask:what', 'set', 'del', 'nomot', 'mod', 'swap', 'bg', 'obj', 'mot', 'cam', 'name', 'text', 'color', 'size', 'count', 'at', 'place', 'dir', 'speed', 'times', 'height', 'target', 'to', 'dur', 'delay', 'with', 'say', '/']
ENUMS = sorted(set(V.DIRS) | set(V.SPEEDS) | set(V.HEIGHTS) | {'small', 'big', 'medium'})
MAXN = 24
NUMS = ['#%d' % i for i in range(MAXN + 1)]
IDS = ['o%d' % i for i in range(1, 17)]
CHARS = list("abcdefghijklmnopqrstuvwxyz0123456789 ąćęłńóśźżäöüßéèêàâçîïôûùœ'-.,!?\"")
SPECIAL = ['<pad>', '<bos>', '<eos>', '<unk>']


def uniq(xs):
    out, seen = [], set()
    for x in xs:
        if x not in seen:
            seen.add(x); out.append(x)
    return out


OUT_VOCAB = uniq(SPECIAL + FIELDS + ['bg:' + b for b in BGS] + ['k:' + k for k in KINDS] + ['m:' + m for m in MOTION_TYPES] + ['r:' + r for r in RELS] +
                 ['p:' + p for p in PLACES] + ['c:' + c for c in CAMS] + COLOR_HEX + ['e:' + e for e in ENUMS] + NUMS + IDS + ['ch:' + c for c in CHARS])
OUT_ID = {t: i for i, t in enumerate(OUT_VOCAB)}
IN_VOCAB = SPECIAL + uniq(CHARS + list("ABCDEFGHIJKLMNOPQRSTUVWXYZĄĆĘŁŃÓŚŹŻÄÖÜÉÈÀÇ;:()&/+#*@%"))
IN_ID = {c: i for i, c in enumerate(IN_VOCAB)}


def num(n):
    return NUMS[max(0, min(MAXN, int(round(float(n)))))]


def spell(s):
    return ['ch:' + c for c in s.lower() if 'ch:' + c in OUT_ID] + ['/']


def plan_to_prog(plan):
    p = []
    if plan.get('background'):
        p += ['bg', 'bg:' + plan['background']['kind']]
    for o in plan['objects']:
        p += ['obj', o['id'], 'k:' + o['kind']]
        if o.get('name'):
            p += ['name'] + spell(o['name'])
        if o.get('text'):
            p += ['text'] + spell(o['text'])
        if o.get('color'):
            p += ['color', o['color']]
        if o.get('size'):
            p += ['size', 'e:' + o['size']]
        if o.get('count'):
            p += ['count', num(o['count'])]
        at = o.get('at')
        if at and 'rel' in at:
            p += ['at', 'r:' + at['rel'], at['target']]
        elif at and 'place' in at:
            p += ['place', 'p:' + at['place']]
    for o in plan['objects']:
        for m in o.get('motions', []):
            p += ['mot', o['id'], 'm:' + m['type']]
            for f in ('dir', 'speed', 'height'):
                if m.get(f):
                    p += [f, 'e:' + m[f]]
            if m.get('times'):
                p += ['times', num(m['times'])]
            if m.get('target'):
                p += ['target', m['target']]
            if m.get('to'):
                p += ['to', 'r:' + m['to']['rel'], m['to']['target']]
            if m.get('duration'):
                p += ['dur', num(m['duration'])]
            if m.get('delay'):
                p += ['delay', num(m['delay'])]
            if m.get('with'):
                p += ['with']
            if m.get('say'):
                p += ['say'] + spell(m['say'])
    for c in plan.get('camera', []):
        p += ['cam', 'c:' + c['type']]
        if c.get('target'):
            p += ['target', c['target']]
        if c.get('duration'):
            p += ['dur', num(c['duration'])]
    return p


def prog_to_plan(toks):
    """Tolerant reader (the JS runtime mirrors this)."""
    plan = {'background': None, 'objects': []}
    objs, i, cur, curm, curc = {}, 0, None, None, None
    n = len(toks)

    def take_str(j):
        s = []
        while j < n and toks[j].startswith('ch:'):
            s.append(toks[j][3:]); j += 1
        if j < n and toks[j] == '/':
            j += 1
        return ''.join(s).strip(), j
    while i < n:
        t = toks[i]; nx = toks[i + 1] if i + 1 < n else ''
        if t == 'bg' and nx.startswith('bg:'):
            plan['background'] = {'kind': nx[3:]}; i += 2; curm = curc = None; continue
        if t == 'obj' and nx in IDS and i + 2 < n and toks[i + 2].startswith('k:'):
            cur = {'id': nx, 'kind': toks[i + 2][2:], 'motions': []}; objs[nx] = cur; plan['objects'].append(cur); curm = curc = None; i += 3; continue
        if t == 'mot' and nx in objs and i + 2 < n and toks[i + 2].startswith('m:'):
            curm = {'type': toks[i + 2][2:]}; objs[nx]['motions'].append(curm); curc = None; i += 3; continue
        if t == 'cam' and nx.startswith('c:'):
            curc = {'type': nx[2:]}; plan.setdefault('camera', []).append(curc); curm = None; i += 2; continue
        tgt = curc if curc is not None else curm
        if t in ('name', 'text') and cur is not None and curm is None and curc is None:
            s, i = take_str(i + 1)
            if s:
                cur[t] = s
            continue
        if t == 'say' and curm is not None:
            s, i = take_str(i + 1); curm['say'] = s; continue
        if t == 'color' and cur is not None and nx.startswith('#') and not nx[1:].isdigit():
            cur['color'] = nx; i += 2; continue
        if t == 'size' and cur is not None and nx.startswith('e:'):
            cur['size'] = nx[2:]; i += 2; continue
        if t == 'count' and cur is not None and nx in NUMS:
            cur['count'] = int(nx[1:]); i += 2; continue
        if t == 'at' and cur is not None and nx.startswith('r:') and i + 2 < n and toks[i + 2] in IDS:
            cur['at'] = {'rel': nx[2:], 'target': toks[i + 2]}; i += 3; continue
        if t == 'place' and cur is not None and nx.startswith('p:'):
            cur['at'] = {'place': nx[2:]}; i += 2; continue
        if tgt is not None:
            if t in ('dir', 'speed', 'height') and nx.startswith('e:'):
                tgt[t] = nx[2:]; i += 2; continue
            if t in ('times', 'dur', 'delay') and nx in NUMS:
                tgt[{'dur': 'duration'}.get(t, t)] = int(nx[1:]); i += 2; continue
            if t == 'target' and nx in IDS:
                tgt['target'] = nx; i += 2; continue
            if t == 'to' and nx.startswith('r:') and i + 2 < n and toks[i + 2] in IDS:
                tgt['to'] = {'rel': nx[2:], 'target': toks[i + 2]}; i += 3; continue
            if t == 'with':
                tgt['with'] = True; i += 1; continue
        i += 1
    # drop references to objects that do not exist
    ids = set(objs)
    for o in plan['objects']:
        if o.get('at', {}).get('target') and o['at']['target'] not in ids:
            del o['at']
        for m in o['motions']:
            if m.get('target') and m['target'] not in ids:
                del m['target']
            if m.get('to') and m['to']['target'] not in ids:
                del m['to']
    return plan


def enc_text(s, L):
    ids = [IN_ID.get(c, IN_ID.get(c.lower(), 3)) for c in s[:L - 1]] + [2]
    return ids + [0] * (L - len(ids))


def enc_prog(p, L):
    ids = [1] + [OUT_ID[t] for t in p][:L - 2] + [2]
    return ids + [0] * (L - len(ids))


# ---------- model ----------
CFG = dict(d=320, heads=8, enc_layers=6, dec_layers=4, ff=1280, max_in=384, max_out=160, drop=0.1)


class MHA(nn.Module):
    def __init__(s, d, h, drop):
        super().__init__(); s.h = h; s.q = nn.Linear(d, d); s.kv = nn.Linear(d, 2 * d); s.o = nn.Linear(d, d); s.drop = drop

    def forward(s, x, mem, mask=None, causal=False):
        B, T, D = x.shape; S = mem.shape[1]; h = s.h
        q = s.q(x).view(B, T, h, D // h).transpose(1, 2)
        k, v = s.kv(mem).view(B, S, 2, h, D // h).permute(2, 0, 3, 1, 4)
        y = F.scaled_dot_product_attention(q, k, v, attn_mask=mask, dropout_p=s.drop if s.training else 0, is_causal=causal)
        return s.o(y.transpose(1, 2).reshape(B, T, D))


class Block(nn.Module):
    def __init__(s, c, cross):
        super().__init__(); d = c['d']
        s.n1 = nn.LayerNorm(d); s.att = MHA(d, c['heads'], c['drop'])
        s.cross = cross
        if cross:
            s.n2 = nn.LayerNorm(d); s.xatt = MHA(d, c['heads'], c['drop'])
        s.n3 = nn.LayerNorm(d); s.ff = nn.Sequential(nn.Linear(d, c['ff']), nn.GELU(), nn.Linear(c['ff'], d)); s.dp = nn.Dropout(c['drop'])

    def forward(s, x, self_mask=None, causal=False, mem=None, mem_mask=None):
        h = s.n1(x); x = x + s.dp(s.att(h, h, self_mask, causal))
        if s.cross:
            x = x + s.dp(s.xatt(s.n2(x), mem, mem_mask))
        return x + s.dp(s.ff(s.n3(x)))


class Planner(nn.Module):
    def __init__(s, c=CFG):
        super().__init__(); s.c = c; d = c['d']
        s.ein = nn.Embedding(len(IN_VOCAB), d); s.epos = nn.Embedding(c['max_in'], d)
        s.eout = nn.Embedding(len(OUT_VOCAB), d); s.dpos = nn.Embedding(c['max_out'], d)
        s.enc = nn.ModuleList([Block(c, False) for _ in range(c['enc_layers'])])
        s.dec = nn.ModuleList([Block(c, True) for _ in range(c['dec_layers'])])
        s.en = nn.LayerNorm(d); s.dn = nn.LayerNorm(d)
        s.head = nn.Linear(d, len(OUT_VOCAB), bias=False)

    def encode(s, src):
        T = src.shape[1]
        x = s.ein(src) + s.epos(torch.arange(T, device=src.device))
        m = (src != 0)[:, None, None, :]
        for b in s.enc:
            x = b(x, m)
        return s.en(x), m

    def decode(s, tgt, mem, mm):
        T = tgt.shape[1]
        y = s.eout(tgt) + s.dpos(torch.arange(T, device=tgt.device))
        for b in s.dec:
            y = b(y, None, True, mem, mm)
        return s.head(s.dn(y))

    def forward(s, src, tgt):
        mem, mm = s.encode(src)
        return s.decode(tgt, mem, mm)

    @torch.no_grad()
    def generate(s, src, max_len=200):
        mem, mm = s.encode(src)
        out = torch.ones(src.shape[0], 1, dtype=torch.long, device=src.device)
        done = torch.zeros(src.shape[0], dtype=torch.bool, device=src.device)
        for _ in range(max_len - 1):
            nxt = s.decode(out, mem, mm)[:, -1].argmax(-1)
            nxt = torch.where(done, torch.zeros_like(nxt), nxt)
            out = torch.cat([out, nxt[:, None]], 1)
            done |= nxt == 2
            if done.all():
                break
        return [[OUT_VOCAB[i] for i in row[1:].tolist() if i > 2] for row in out]
