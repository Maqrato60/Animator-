"""Turns the CMU motion capture database (3D, ASF/AMC) into 2D clips for the
Animator 14-bone side-view character.

    python mocap.py allasfamc.zip motions.html OUT_DIR

Reads the zip directly (nothing is extracted) and writes to OUT_DIR:
    mocap_train.npz / mocap_test.npz       4 s windows at 24 fps, for the in-betweener
    mocap_gen_train.npz / mocap_gen_test.npz   labelled windows aligned to the action, for the generator
About 10% of the subjects (people) are held out for the test files.

How a frame becomes a pose: 3D forward kinematics -> project every bone on the
sagittal plane (the vertical plane through the smoothed pelvis heading, so the
character faces +x) -> keep the bone directions, use our own bone lengths.
The character's right side is the side nearest to the camera ("R").

The data used in this project was obtained from mocap.cs.cmu.edu.
The database was created with funding from NSF EIA-0196217.
"""
import hashlib, re, sys, time, zipfile
from collections import Counter, defaultdict
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from motions import IDX, LABELS, REST_VEC, GROUND, ground_y, foot_lock_x

PI = np.pi
FPS, WIN, HOP = 24, 96, 24          # 4 s windows, a new one every second
GEN = 64                            # generator clips: 32 frames at 12 fps ...
SRC = 96                            # ... cut from 4 s sources, so they can be sped up or slowed down
MINWIN = 24                         # recordings shorter than 4 s are kept down to 1 s (padded, true length stored)
LEG = 110.0                         # our thigh + shin

# Trials the side-view character cannot show (props that carry the body, acrobatics, floor work).
SKIP = ('stair|stepstool|stool|climb|playground|uneven|terrain|ladder|swing|hang|flip|cartwheel|handstand|crawl|'
        'roll|breakdance|vault|ledge|platform|lying|lie |floor|somersault|monkey|\\bbar\\b|dive|fall|chair|sit|'
        'animal|chicken|dinosaur|\\bcat\\b|\\bant\\b|bear|spider|snake|motorcycle|bicycle|scooter|swim|push.?up|sun salutation')
# Walks and runs that are something else than the plain action.
ODD = ('backward|sideway|side ?step|crouch|sneak|creep|mummy|zombie|frankenstein|drunk|limp|hurt|drag|clumsy|crosswalk|'
       'cross leg|pick|carry|over|under|duck|dribble|ball|toe|turn|circle|figure|veer|left|right|stop|start|random|'
       '\\band\\b|,|;| to |stiff|march|stealth|mickey|jump|soccer|stumble|balanc|wild|lean|flap|bounc|attitude|macho|'
       'sexy|lady|old man|strong man|gangly|teen|depress|sad|scare|excite|ghetto|lavish|pigeon|leg|arm|hand|hip|shak|'
       'swing|swagger|knee|slump|joy|happy|lavish|stomach|careful|cool|hobble|whistl|wait|exact|object|obstacle|around')
PLAIN = [  # (label, pattern that must match, pattern that must not)
    ('walk', r'walk|stroll', ODD), # runs in a curve or with a stop are fine: windows that turn or stand still are dropped later
    ('run', r'\brun|jog', r'backward|sideway|side ?step|crouch|sneak|drunk|cross leg|pick|carry|over|under|duck|dribble|'
                          r'\bball|jump|roll|walk|dive|leap|hurt|stumble|,|;|\band\b'),
    ('jump', r'jump|\bhop|leap', r'start|box|jack|kick|shot|twist|turn|spin|sideway|hopscotch|run|walk|,|;|basketball|rope|back|degree|180|360|90'),
    ('wave', r'\bwav(e|ing)\b', r',|;|traffic'), ('kick', r'kick', r'stumble|hand|punch|flip|spin|,|;'),
    ('punch', r'punch|boxing|strike', r'kick|,|;|walk'), ('squat', r'squat', r',|;|walk'),
    ('bow', r'^bow(ing)?$', r'arrow'), ('cheer', r'cheer|celebrat', None),
    ('dance', r'danc|salsa|macarena|lambada|charleston|lindy', r';|subject|pose'),
    ('idle', r'\bidle|\bwait|stand(ing)? still|^standing$', r',|;|walk|bus|man|lady|drunk|teen|cat'),
]


# ---------------------------------------------------------------- ASF / AMC
def rot(deg):
    """Rotation matrices Rz @ Ry @ Rx for angles [..., 3] in degrees (x, y, z)."""
    a = np.radians(deg)
    (cx, cy, cz), (sx, sy, sz) = np.moveaxis(np.cos(a), -1, 0), np.moveaxis(np.sin(a), -1, 0)
    return np.stack([np.stack([cy * cz, sx * sy * cz - cx * sz, cx * sy * cz + sx * sz], -1),
                     np.stack([cy * sz, sx * sy * sz + cx * cz, cx * sy * sz - sx * cz], -1),
                     np.stack([-sy, sx * cy, cx * cy], -1)], -2)


def parse_asf(text):
    bones, parent = {}, {}
    data = text[text.index(':bonedata'):text.index(':hierarchy')]
    for block in re.findall(r'begin(.*?)end', data, re.S):
        b = {'dof': []}
        for ln in block.strip().splitlines():
            w = ln.split()
            if not w:
                continue
            if w[0] == 'name': name = w[1]
            elif w[0] == 'direction': b['dir'] = np.array(w[1:4], float)
            elif w[0] == 'length': b['len'] = float(w[1])
            elif w[0] == 'axis':
                assert w[4].upper() == 'XYZ', w
                b['C'] = rot(np.array(w[1:4], float))
            elif w[0] == 'dof': b['dof'] = ['xyz'.index(d[1]) for d in w[1:] if d[0] == 'r']
        bones[name] = b
    for ln in text[text.index(':hierarchy'):].splitlines():
        w = ln.split()
        if len(w) > 1:
            for c in w[1:]:
                parent[c] = w[0]
    return bones, parent


def parse_amc(text, step):
    """{bone: [T, n]} taking every `step`-th frame."""
    lines = text.split('\n')
    i = next(k for k, l in enumerate(lines) if l.strip() == '1')
    n = next(k for k in range(i + 1, len(lines)) if lines[k].strip() == '2') - i
    T = len(lines[i:]) // n
    names = [l.split()[0] for l in lines[i + 1:i + n]]
    out = {}
    for j, nm in enumerate(names):
        rows = [lines[i + f * n + 1 + j].split() for f in range(0, T, step)]
        assert all(r[0] == nm for r in rows), 'irregular AMC'
        out[nm] = np.array([r[1:] for r in rows], float)
    return out


def fk(bones, parent, amc):
    """Start and end point of every bone, plus the pelvis rotation."""
    root = amc['root']
    G, end, start = {'root': rot(root[:, 3:6])}, {'root': root[:, :3]}, {}

    def solve(b):
        if b in G:
            return
        p = parent[b]
        solve(p)
        B, T = bones[b], len(root)
        ang = np.zeros((T, 3))
        if b in amc:
            ang[:, B['dof']] = amc[b]
        G[b] = G[p] @ B['C'] @ rot(ang) @ B['C'].T
        start[b] = end[p]
        end[b] = end[p] + G[b] @ (B['dir'] * B['len'])

    for b in bones:
        solve(b)
    return start, end, G['root']


# ---------------------------------------------------------------- 3D -> 2D
def gauss(x, sigma):
    """Gaussian smoothing over time (axis 0), edges held."""
    r = int(np.ceil(3 * sigma))
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    k /= k.sum()
    X = x.reshape(len(x), -1)
    P = np.pad(X, ((r, r), (0, 0)), mode='edge')
    return np.stack([np.convolve(P[:, j], k, 'valid') for j in range(X.shape[1])], 1).reshape(x.shape)


def resample(x, step):
    """Linear interpolation at fractional frame steps (60 fps trials)."""
    if step == 1:
        return x
    t = np.arange(0, len(x) - 1, step)
    i = t.astype(int)
    f = (t - i).reshape(-1, *[1] * (x.ndim - 1))
    return x[i] * (1 - f) + x[i + 1] * f


def direction(v, full):
    """Angle of projected bone vectors [T, 2]. A bone that points at the camera has
    almost no length on screen, so its angle is noise: there, use the steadier
    direction of the surrounding frames."""
    frac = np.linalg.norm(v, axis=1) / full
    w = np.clip((frac - 0.15) / 0.3, 0, 1)[:, None]
    wide = gauss(v, 5.0)
    u = w * v + (1 - w) * wide
    u = gauss(u / (np.linalg.norm(u, axis=1, keepdims=True) + 1e-6), 0.6)
    return np.arctan2(u[:, 1], u[:, 0])


def retarget(bones, parent, amc, step):
    """-> angles-in-world [T, 14], root travel, foot height (both in our pixels), heading, pelvis height."""
    s, e, R = fk(bones, parent, amc)
    s, e, R = {k: resample(v, step) for k, v in s.items()}, {k: resample(v, step) for k, v in e.items()}, resample(R, step)
    scale = LEG / (bones['lfemur']['len'] + bones['ltibia']['len'])
    up = np.array([0, 1.0, 0])
    across = e['rhipjoint'] - e['lhipjoint']
    fwd = np.cross(up, across)                       # horizontal, where the pelvis faces
    fwd /= np.linalg.norm(fwd, axis=1, keepdims=True) + 1e-9
    fwd = gauss(fwd, 0.35 * FPS)
    fwd /= np.linalg.norm(fwd, axis=1, keepdims=True) + 1e-9
    heading = np.unwrap(np.arctan2(fwd[:, 0], fwd[:, 2]))
    flat = lambda v: np.stack([(v * fwd).sum(1), -v[:, 1]], 1)   # to screen: x forward, y down
    L = lambda *b: sum(bones[x]['len'] for x in b)

    pelvis = (e['rhipjoint'] + e['lhipjoint']) / 2
    W = np.zeros((len(pelvis), 14))
    W[:, IDX['hips']] = direction(flat(R[:, :, 1]), 1.0) + PI / 2
    W[:, IDX['spine']] = direction(flat(e['thorax'] - pelvis), L('lowerback', 'upperback', 'thorax'))
    W[:, IDX['neck']] = direction(flat(e['upperneck'] - e['thorax']), L('lowerneck', 'upperneck'))
    W[:, IDX['head']] = direction(flat(e['head'] - e['upperneck']), L('head'))
    for S in 'LR':
        c = S.lower()
        W[:, IDX['arm' + S]] = direction(flat(e[c + 'humerus'] - s[c + 'humerus']), L(c + 'humerus'))
        W[:, IDX['fore' + S]] = direction(flat(e[c + 'wrist'] - e[c + 'humerus']), L(c + 'radius', c + 'wrist'))
        W[:, IDX['thigh' + S]] = direction(flat(e[c + 'femur'] - s[c + 'femur']), L(c + 'femur'))
        W[:, IDX['shin' + S]] = direction(flat(e[c + 'tibia'] - e[c + 'femur']), L(c + 'tibia'))
        W[:, IDX['foot' + S]] = direction(flat(e[c + 'toes'] - e[c + 'tibia']), L(c + 'foot', c + 'toes'))

    travel = np.concatenate([[0], np.cumsum((np.diff(pelvis, axis=0) * fwd[1:]).sum(1))]) * scale
    pts = np.stack([e[c + b][:, 1] for c in 'lr' for b in ('foot', 'toes')], 1) * scale
    foot = {S: np.stack([e[c + 'toes'], e[c + 'foot']], 1) * scale for S, c in (('L', 'l'), ('R', 'r'))}
    return W, travel, pts.min(1), heading, pelvis[:, 1] * scale, foot


PAR = {'spine': 'hips', 'neck': 'spine', 'head': 'neck', 'armL': 'spine', 'foreL': 'armL', 'armR': 'spine',
       'foreR': 'armR', 'thighL': 'hips', 'shinL': 'thighL', 'footL': 'shinL', 'thighR': 'hips',
       'shinR': 'thighR', 'footR': 'shinR'}
ORDER = ['spine', 'neck', 'head', 'armL', 'foreL', 'armR', 'foreR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR']


def to_local(W):
    A = np.empty_like(W)
    A[:, 0] = W[:, 0]
    for b in ORDER:
        A[:, IDX[b]] = W[:, IDX[b]] - W[:, IDX[PAR[b]]]
    off = (A - REST_VEC + PI) % (2 * PI) - PI
    off = np.unwrap(off, axis=0)                     # no 360-degree jumps inside a trial
    return off + REST_VEC


def running_min(x, r):
    P = np.pad(x, r, mode='edge')
    return np.lib.stride_tricks.sliding_window_view(P, 2 * r + 1).min(1)


def foot_offsets(foot, W):
    """Ankle-to-toe slopes down in a real foot but lies flat in our character.
    Measured per trial on frames where the foot is planted."""
    res = []
    for S in 'LR':
        p = foot[S]
        low = p[:, :, 1].min(1)
        speed = np.linalg.norm(np.diff(p[:, 0], axis=0, prepend=p[:1, 0]), axis=1) + \
            np.linalg.norm(np.diff(p[:, 1], axis=0, prepend=p[:1, 1]), axis=1)
        ok = (low < np.percentile(low, 5) + 4) & (speed < 1.5)
        if ok.sum() >= 5:
            res.append(np.median(W[ok, IDX['foot' + S]]))
    return float(np.clip(np.median(res), 0.0, 0.9)) if res else 0.4


def trial(args):
    """One recording -> full-length 24 fps pose track and per-frame quality data."""
    zpath, asf, amcn, fps = args
    try:
        with zipfile.ZipFile(zpath) as z:
            bones, parent = parse_asf(z.read(asf).decode('latin-1').replace('\r', ''))
            amc = parse_amc(z.read(amcn).decode('latin-1').replace('\r', ''), 5 if fps == 120 else 1)
        if len(amc['root']) < 12:
            return None
        W, travel, low, heading, pelvis, foot = retarget(bones, parent, amc, 1 if fps == 120 else fps / FPS)
        off = foot_offsets(foot, W)
        for S in 'LR':
            W[:, IDX['foot' + S]] -= off
        A = to_local(W)
        floor = gauss(running_min(low, FPS), FPS / 2)
        h = np.maximum(low - floor, 0)
        lift = h * np.clip((h - 5) / 6, 0, 1)        # below ~5 px the foot counts as on the ground
        y = ground_y(A) - lift
        # x follows the pelvis; while a foot is planted it is held in place exactly
        x = foot_lock_x(A, y, travel, momentum=False)
        P = np.concatenate([x[:, None], y[:, None], A], 1).astype(np.float32)
        spine = np.abs((W[:, IDX['spine']] + PI / 2 + PI) % (2 * PI) - PI)
        bad = (spine > 1.9) | (pelvis - floor < 0.3 * LEG) | ~np.isfinite(P).all(1)
        return P, heading.astype(np.float32), bad, travel.astype(np.float32), off
    except Exception as ex:
        return f'{amcn}: {type(ex).__name__} {ex}'


# ---------------------------------------------------------------- descriptions and windows
def descriptions(html):
    h = open(html, encoding='latin-1').read()
    rows = re.findall(r'<TD>(\d+)</TD><TD>([^<]*)</TD>.{0,400}?/subjects/(\d+)/\3_(\d+)\.amc.*?<TD>(\d*)</TD><TD><A HREF="badtrial', h, re.S)
    return {(int(s), int(m)): (d.strip(), int(f or 120)) for _, d, s, m, f in rows}


def label_of(desc):
    d = re.sub(r'([a-z])([A-Z])', r'\1 \2', desc).replace('_', ' ').lower()
    d = re.sub(r'\d+$', '', d).strip()
    for lab, yes, no in PLAIN:
        if re.search(yes, d) and not (no and re.search(no, d)):
            return lab
    return None


def mirror(P):
    """The same motion seen from the other side: swap left and right limbs."""
    Q = P.copy()
    for b in ('arm', 'fore', 'thigh', 'shin', 'foot'):
        l, r = 2 + IDX[b + 'L'], 2 + IDX[b + 'R']
        Q[..., l], Q[..., r] = P[..., r], P[..., l]
    return Q


def usable(head, bad, a, n):
    h = head[a:a + n]
    return not bad[a:a + n].any() and np.degrees(h.max() - h.min()) <= 30


def starts_for(label, P, lift):
    """Frames where a generator clip should begin, so every clip has the same timing
    as the synthetic 'canonical' ones."""
    T, w = len(P), lambda b: P[:, 2 + IDX[b]]
    if label in ('walk', 'run'):
        d = gauss(w('thighL') - w('thighR'), 1.0)    # > 0 when the right leg is in front
        return [i for i in range(1, T - GEN) if d[i - 1] < 0 <= d[i]]
    if label in ('idle', 'dance'):
        return list(range(0, T - GEN, FPS))
    if label == 'jump':
        sig, lead, thr = lift, 0.68, 12
    elif label == 'kick':
        sig, lead, thr = -w('thighR') - P[:, 2], 0.65, None
    elif label == 'punch':
        g = P[:, 2] + w('spine') + w('armR')
        sig, lead, thr = 44 * np.cos(g) + 40 * np.cos(g + w('foreR')), 0.35, None   # reach of the fist
    elif label == 'wave':
        sig, lead, thr = -np.abs(w('spine') + w('armR') + P[:, 2] + PI / 2), 0.9, None
    else:                                            # squat, bow: the lowest point
        sig, lead, thr = P[:, 1] if label == 'squat' else w('spine'), 0.9, None
    sig = gauss(sig, 1.5)
    if thr is None:
        thr = sig.min() + 0.6 * (sig.max() - sig.min())
    r = FPS // 2
    peaks = [i for i in range(T) if sig[i] >= thr and sig[i] == sig[max(0, i - r):i + r + 1].max()]
    return [i - int(lead * FPS) for i in peaks]


def loop_cycle(P):
    """Short walk/run recordings: repeat whole stride cycles until the clip is full.
    The small mismatch between the two ends of the cycle is spread over the cycle."""
    d = gauss(P[:, 2 + IDX['thighL']] - P[:, 2 + IDX['thighR']], 1.0)
    z = [i for i in range(1, len(P)) if d[i - 1] < 0 <= d[i]]
    if len(z) < 2:
        return None
    a, b = z[0], z[-1]
    n = b - a
    if n < 10:
        return None
    jump = P[b] - P[a]
    travel = jump[0]
    jump = jump.copy(); jump[0] = 0
    k = np.arange(SRC)
    out = P[a + k % n] - jump * ((k % n) / n)[:, None]
    out[:, 0] += travel * (k // n)
    return out.astype(np.float32)


def take(P, a, n):
    """n frames from a; a one-shot may start before or end after the recording, then the end pose is held."""
    return P[np.clip(np.arange(a, a + n), 0, len(P) - 1)].copy()


def build(zpath, html, out):
    t0 = time.time()
    desc = descriptions(html)
    with zipfile.ZipFile(zpath) as z:
        names = z.namelist()
        # The database stores some recordings twice, under two subject numbers: keep one copy,
        # and treat such subjects as one person when splitting into train and test.
        seen, person, copies = {}, {}, set()
        for n in sorted(names):
            if n.endswith('.amc'):
                sub = int(re.search(r'/(\d+)_\d+\.amc$', n)[1])
                t = z.read(n).replace(b'\r', b'')
                h = hashlib.md5(t[t.find(b'\n1\n'):]).hexdigest()
                person.setdefault(sub, sub)
                if h in seen:
                    copies.add(n)
                    a, b = person[seen[h]], person[sub]
                    person = {k: min(a, b) if v in (a, b) else v for k, v in person.items()}
                else:
                    seen[h] = sub
        print(f'{len(copies)} duplicate recordings dropped')
    asf = {int(m[1]): n for n in names if (m := re.search(r'/(\d+)\.asf$', n))}
    jobs, meta = [], []
    for n in names:
        m = re.search(r'/(\d+)_(\d+)\.amc$', n)
        if not m or n in copies or int(m[1]) not in asf:
            continue
        key = (int(m[1]), int(m[2]))
        d, fps = desc.get(key, ('', 120))
        if re.search(SKIP, re.sub(r'([a-z])([A-Z])', r'\1 \2', d).lower()):
            continue
        jobs.append((zpath, asf[key[0]], n, fps)); meta.append((key, d))
    print(f'{len(jobs)} recordings of {sum(n.endswith(".amc") for n in names)} kept after the description filter', flush=True)
    with ProcessPoolExecutor() as ex:
        res = list(ex.map(trial, jobs, chunksize=4))
    for r in res:
        if isinstance(r, str):
            print('  skipped', r)

    subjects = sorted({person[k[0]] for k, _ in meta})
    test = set(np.random.default_rng(5).permutation(subjects)[:max(1, round(len(subjects) / 10))].tolist())
    print('held-out subjects:', sorted(test))
    win, gen, secs = defaultdict(list), defaultdict(list), Counter()
    for (key, d), r in zip(meta, res):
        if r is None or isinstance(r, str):
            continue
        P, head, bad, _, _ = r
        split = 'test' if person[key[0]] in test else 'train'
        secs[split] += len(P) / FPS
        lab = label_of(d)
        for a in range(0, max(len(P) - WIN, 0) + 1, HOP):
            n = min(WIN, len(P) - a)
            if n >= MINWIN and usable(head, bad, a, n):
                win[split].append((take(P, a, WIN), LABELS.index(lab) if lab else -1, key[0] * 1000 + key[1], n))
        if not lab:
            continue
        for Q in (P, mirror(P)):
            if lab in ('walk', 'run') and len(Q) < GEN + 4:
                c = loop_cycle(Q) if usable(head, bad, 0, len(Q)) else None
                if c is not None and abs(c[-1, 0] - c[0, 0]) >= 60:
                    gen[split].append((c, LABELS.index(lab), key[0] * 1000 + key[1]))
                continue
            lift = ground_y(Q[:, 2:]) - Q[:, 1]
            if lab in ('wave', 'kick', 'punch'):     # the acting limb is the near one, as in the synthetic set
                b = {'wave': 'arm', 'kick': 'thigh', 'punch': 'fore'}[lab]
                if np.ptp(Q[:, 2 + IDX[b + 'R']]) < np.ptp(Q[:, 2 + IDX[b + 'L']]):
                    continue
            for a in starts_for(lab, Q, lift):
                lo, hi = max(a, 0), min(a + GEN, len(Q))
                if hi - lo < GEN * (0.9 if lab in ('walk', 'run', 'idle', 'dance') else 0.5) or a < -FPS // 2 or not usable(head, bad, lo, hi - lo):
                    continue
                if lab in ('walk', 'run') and abs(Q[hi - 1, 0] - Q[lo, 0]) < 60:
                    continue                         # standing around in a "walk" recording
                c = take(Q, a, SRC)
                if lab in ('walk', 'run') and len(Q) - a < SRC:
                    c = loop_cycle(Q[a:])            # too short to slow down: repeat the stride
                    if c is None:
                        continue
                if lab in ('walk', 'run'):           # moving all the way through, and forwards
                    part = np.diff(c[[0, 21, 42, 63], 0])
                    if part.min() < 0.2 * part.sum():
                        continue
                wiggle = np.sqrt((np.diff(c[:, 2:], axis=0) ** 2).sum(1).mean())
                if (lab == 'dance' and wiggle < 0.12) or (lab == 'idle' and wiggle > 0.08):
                    continue
                gen[split].append((c, LABELS.index(lab), key[0] * 1000 + key[1]))

    # speed and size of each labelled clip relative to the typical clip of that action
    stats = {}
    def tempo(c):
        a = c[:, 2:]
        size = np.sqrt(a.var(0).sum())
        return np.sqrt((np.diff(a, axis=0) ** 2).sum(1).mean()) / (size + 1e-6), size
    for li in range(len(LABELS)):
        v = [tempo(c[:GEN]) for c, l, _ in gen['train'] if l == li]
        if v:
            stats[li] = np.median(np.array(v), 0)
    for split in ('train', 'test'):
        C, L, K, N = zip(*win[split])
        C = np.stack(C)
        C[..., 0] += 220 - C[:, :1, 0]
        np.savez_compressed(f'{out}/mocap_{split}.npz', clips=C, labels=np.array(L), trial=np.array(K), len=np.array(N))
        g = [x for x in gen[split] if x[1] in stats]
        cond = []
        for c, l, _ in g:
            s, a = np.array(tempo(c[:GEN])) / stats[l]
            cond.append((np.clip(s, 0.6, 1.6), np.clip(a, 0.6, 1.5)))
        G = np.stack([x[0] for x in g]); G[..., 0] += 220 - G[:, :1, 0]
        np.savez_compressed(f'{out}/mocap_gen_{split}.npz', clips=G, labels=np.array([x[1] for x in g]),
                            conds=np.array(cond, np.float32), trial=np.array([x[2] for x in g]))
        print(f'{split}: {secs[split] / 3600:.2f} h recorded, {len(C)} windows, generator clips',
              {LABELS[k]: v for k, v in sorted(Counter(x[1] for x in g).items())})
    print(f'{time.time() - t0:.0f}s')


if __name__ == '__main__':
    build(*sys.argv[1:4])
