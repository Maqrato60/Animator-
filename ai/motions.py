"""Procedural motion library: generates synthetic skeleton animation for the
Animator 14-bone character, so the model can be trained without any real data.

Conventions match web/app.js ("animator/v1"): angles are local radians relative
to the parent bone, the root direction is +x, y points down, the character faces
+x, and the ground is at y = 372 on a 640x480 stage.
"""
import numpy as np

PI = np.pi
BONES = ['hips', 'spine', 'neck', 'head', 'armL', 'foreL', 'armR', 'foreR',
         'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR']
IDX = {b: i for i, b in enumerate(BONES)}
REST = {'hips': 0.0, 'spine': -PI / 2, 'neck': 0.0, 'head': 0.0,
        'armL': PI - 0.15, 'foreL': -0.25, 'armR': PI + 0.15, 'foreR': -0.25,
        'thighL': PI / 2 + 0.08, 'shinL': 0.0, 'footL': -PI / 2,
        'thighR': PI / 2 - 0.08, 'shinR': 0.0, 'footR': -PI / 2}
REST_VEC = np.array([REST[b] for b in BONES])
LEN = {'thigh': 56.0, 'shin': 54.0, 'foot': 20.0}
GROUND = 372.0
LABELS = ['idle', 'walk', 'run', 'jump', 'wave', 'kick', 'punch', 'squat', 'bow', 'cheer', 'dance']
LOOPING = {'idle', 'walk', 'run', 'dance'}


def smooth(x):
    x = np.clip(x, 0.0, 1.0)
    return x * x * (3 - 2 * x)


def bump(t, a, b, c, d):
    """0 before a, rises to 1 over [a,b], holds, falls to 0 over [c,d]."""
    return smooth((t - a) / max(b - a, 1e-6)) * (1 - smooth((t - c) / max(d - c, 1e-6)))


class Motion:
    """Each motion returns (angles[T,14] absolute local, dx[T], lift[T]) for times t[T]."""

    def __init__(self, rng, speed=1.0, amount=1.0):
        self.rng, self.speed, self.amount = rng, speed, amount
        self.var = lambda s=0.15: 1 + rng.uniform(-s, s)

    def stand(self, T):
        A = np.tile(REST_VEC, (T, 1))
        A[:, IDX['spine']] = -PI / 2 + 0.05 * self.var(1)
        return A


def legs_to_flat_feet(A):
    # Keep feet roughly parallel to the ground: foot global angle ~ 0.
    for s in 'LR':
        g = A[:, IDX['hips']] + A[:, IDX['thigh' + s]] + A[:, IDX['shin' + s]]
        A[:, IDX['foot' + s]] = -g + A[:, IDX['foot' + s]] + PI / 2


def gen(label, t, rng, speed=1.0, amount=1.0, canonical=False):
    """canonical=True: cycles start at the same phase and actions start at once
    (used for the generator's training set, so the model learns style, not timing)."""
    ph0 = (lambda: 0.0) if canonical else (lambda: rng.uniform(0, 2 * PI))
    T = len(t)
    v = lambda s=0.15: 1 + rng.uniform(-s, s)
    A = np.tile(REST_VEC, (T, 1)).astype(np.float64)
    A[:, IDX['spine']] = -PI / 2 + 0.04 * rng.uniform(-1, 1)
    dx = np.zeros(T)
    lift = np.zeros(T)
    footPitch = np.zeros((T, 2))  # extra toe pitch, L/R
    am = amount
    breathe = 0.03 * np.sin(2 * PI * t / (3.0 * v(0.3)) + rng.uniform(0, 6))
    A[:, IDX['spine']] += breathe * 0.5
    A[:, IDX['armL']] += breathe
    A[:, IDX['armR']] -= breathe
    t0 = 0.08 if canonical else rng.uniform(0.0, 0.25)  # one-shot start delay
    u = np.maximum(t - t0, 0)

    if label == 'idle':
        sway = 0.04 * am * np.sin(2 * PI * t / (2.5 * v(0.3)) + rng.uniform(0, 6))
        A[:, IDX['hips']] += sway * 0.3
        A[:, IDX['head']] += 0.08 * am * np.sin(2 * PI * t / (4 * v(0.3)) + 1)
        A[:, IDX['foreL']] += sway; A[:, IDX['foreR']] -= sway

    elif label in ('walk', 'run'):
        run = label == 'run'
        Tc = (0.62 if run else 1.05) * v(0.15) / speed
        ph = 2 * PI * t / Tc + ph0()
        L = (0.62 if run else 0.42) * am * v()
        for s, o in (('R', 0.0), ('L', PI)):
            p = ph + o
            A[:, IDX['thigh' + s]] = PI / 2 - 0.05 * (1 if s == 'R' else -1) - L * np.sin(p) - (0.15 if run else 0.0)
            knee = (1.35 if run else 0.75) * am * v() * np.maximum(0, np.sin(p + 0.6 * PI)) ** 1.2 + 0.08  # bends while the leg swings forward
            A[:, IDX['shin' + s]] = knee
            footPitch[:, 0 if s == 'L' else 1] = 0.25 * np.sin(p + 0.3)
            arm = (0.75 if run else 0.45) * am * v()
            A[:, IDX['arm' + s]] = PI + (0.12 if s == 'R' else -0.12) + arm * np.sin(p) - (0.15 if run else 0)
            A[:, IDX['fore' + s]] = (-1.45 if run else -0.35) - 0.25 * np.maximum(0, -np.sin(p))
        lean = (0.28 if run else 0.07) * v()
        A[:, IDX['spine']] += lean
        A[:, IDX['head']] -= lean * 0.6
        A[:, IDX['spine']] += 0.03 * np.sin(2 * ph)
        stride = 4 * (LEN['thigh'] + LEN['shin']) * np.sin(L) * 0.9
        dx = stride * t / Tc
        if run:
            lift = 14 * am * v() * np.maximum(0, np.sin(2 * ph - 0.4)) ** 2

    elif label == 'jump':
        D = 1.25 * v(0.2) / speed
        s = u / D
        h = 110 * am * v(0.3)
        crouch = bump(s, 0.0, 0.22, 0.28, 0.36) + bump(s, 0.62, 0.7, 0.78, 1.0) * 0.9
        air = np.clip((s - 0.33) / 0.32, 0, 1)
        lift = h * 4 * air * (1 - air)
        tuck = bump(s, 0.35, 0.45, 0.55, 0.65)
        for side, o in (('R', -0.08), ('L', 0.08)):
            A[:, IDX['thigh' + side]] = PI / 2 + o - 0.75 * crouch - 0.9 * tuck
            A[:, IDX['shin' + side]] = 1.4 * crouch + 1.5 * tuck
        armUp = bump(s, 0.28, 0.4, 0.55, 0.75)
        for side in 'LR':
            A[:, IDX['arm' + side]] = A[:, IDX['arm' + side]] + 0.6 * crouch - (PI - 0.4) * armUp
            A[:, IDX['fore' + side]] -= 0.3 * crouch
        A[:, IDX['spine']] += 0.45 * crouch
        A[:, IDX['head']] -= 0.3 * crouch
        if rng.random() < 0.5:
            dx = 70 * am * v() * smooth((s - 0.3) / 0.4)

    elif label == 'wave':
        D = 2.2 * v(0.2) / speed
        s = u / D
        up = bump(s, 0.0, 0.2, 0.8, 1.0)
        A[:, IDX['armR']] = (1 - up) * A[:, IDX['armR']] + up * (0.35 * v(0.5))
        f = 2.5 * speed * v()
        A[:, IDX['foreR']] = (1 - up) * A[:, IDX['foreR']] + up * (-0.75 + 0.55 * am * np.sin(2 * PI * f * u))
        A[:, IDX['head']] += 0.1 * up

    elif label == 'kick':
        D = 1.1 * v(0.2) / speed
        s = u / D
        wind = bump(s, 0.0, 0.25, 0.3, 0.4)
        hit = bump(s, 0.35, 0.48, 0.58, 0.85)
        A[:, IDX['thighR']] += -1.6 * am * hit + 0.35 * wind
        A[:, IDX['shinR']] += 1.3 * wind + 0.4 * bump(s, 0.3, 0.38, 0.38, 0.48) + 0.5 * bump(s, 0.62, 0.75, 0.8, 0.95)
        footPitch[:, 1] = -0.5 * hit
        A[:, IDX['spine']] -= 0.3 * hit
        A[:, IDX['armR']] -= 0.6 * hit
        A[:, IDX['armL']] += 0.5 * hit
        A[:, IDX['thighL']] -= 0.1 * hit

    elif label == 'punch':
        n = rng.integers(1, 4)
        P = 0.55 * v(0.2) / speed
        guard = bump(u, 0.0, 0.2, n * P + 0.2, n * P + 0.45)
        for side in 'LR':
            A[:, IDX['arm' + side]] = (1 - guard) * A[:, IDX['arm' + side]] + guard * (2.4 if side == 'R' else 2.2)
            A[:, IDX['fore' + side]] = (1 - guard) * A[:, IDX['fore' + side]] + guard * -2.2
        for k in range(n):
            side = 'R' if k % 2 == 0 else 'L'
            pk = bump(u, 0.2 + k * P, 0.2 + k * P + 0.12, 0.2 + k * P + 0.2, 0.2 + (k + 1) * P)
            A[:, IDX['arm' + side]] += (PI / 2 - (2.4 if side == 'R' else 2.2) - 0.05) * pk * am
            A[:, IDX['fore' + side]] += 2.15 * pk * min(am, 1.0)
            A[:, IDX['spine']] += 0.12 * pk
        A[:, IDX['thighR']] -= 0.25 * guard
        A[:, IDX['thighL']] += 0.25 * guard
        A[:, IDX['shinR']] += 0.2 * guard
        A[:, IDX['shinL']] += 0.25 * guard

    elif label == 'squat':
        D = 1.8 * v(0.2) / speed
        s = u / D
        d = bump(s, 0.0, 0.4, 0.55, 1.0) * am * v(0.2)
        for side in 'LR':
            A[:, IDX['thigh' + side]] -= 1.25 * d
            A[:, IDX['shin' + side]] += 2.0 * d
            A[:, IDX['arm' + side]] -= 1.3 * d
        A[:, IDX['spine']] += 0.55 * d
        A[:, IDX['head']] -= 0.4 * d

    elif label == 'bow':
        D = 2.0 * v(0.2) / speed
        s = u / D
        d = bump(s, 0.0, 0.35, 0.6, 1.0) * am * v(0.2)
        A[:, IDX['spine']] += 1.0 * d
        A[:, IDX['head']] += 0.3 * d
        for side in 'LR':
            A[:, IDX['thigh' + side]] -= 0.5 * d
            A[:, IDX['arm' + side]] -= 0.9 * d
        dx = -6 * d

    elif label == 'cheer':
        D = 1.9 * v(0.2) / speed
        s = u / D
        up = bump(s, 0.0, 0.18, 0.75, 1.0)
        for side in 'LR':
            A[:, IDX['arm' + side]] = (1 - up) * A[:, IDX['arm' + side]] + up * ((0.1 if side == 'R' else -0.1) * v(1))
            A[:, IDX['fore' + side]] = (1 - up) * A[:, IDX['fore' + side]] + up * (-0.2 + 0.25 * np.sin(2 * PI * 3 * u))
        A[:, IDX['head']] -= 0.25 * up
        A[:, IDX['spine']] -= 0.1 * up
        hop = rng.random() < 0.6
        if hop:
            lift = 30 * am * up * np.maximum(0, np.sin(2 * PI * 1.6 * speed * u)) ** 2

    elif label == 'dance':
        bpm = 110 * v(0.15) * speed
        b = 2 * PI * (bpm / 60) * t + ph0()
        bounce = (0.5 - 0.5 * np.cos(2 * b)) * am
        for side in 'LR':
            A[:, IDX['thigh' + side]] -= 0.35 * bounce
            A[:, IDX['shin' + side]] += 0.6 * bounce
        A[:, IDX['armR']] = PI * 0.5 + 1.3 * am * np.sin(b) + 0.3
        A[:, IDX['armL']] = PI * 0.5 - 1.3 * am * np.sin(b) + 0.3
        A[:, IDX['foreR']] = -1.0 + 0.6 * np.cos(b)
        A[:, IDX['foreL']] = -1.0 - 0.6 * np.cos(b)
        A[:, IDX['hips']] += 0.12 * am * np.sin(b)
        A[:, IDX['spine']] += 0.15 * bounce - 0.12 * am * np.sin(b)
        A[:, IDX['head']] += 0.2 * am * np.sin(b + 0.5)
        dx = 25 * am * np.sin(b / 2)

    # per-clip style noise: slow smooth wobble on every bone
    for i in range(1, 14):
        f = rng.uniform(0.15, 0.8)
        A[:, i] += rng.normal(0, 0.03) + 0.04 * rng.random() * np.sin(2 * PI * f * t + rng.uniform(0, 6))
    legs_to_flat_feet(A)
    A[:, IDX['footL']] += footPitch[:, 0]
    A[:, IDX['footR']] += footPitch[:, 1]
    return A, dx, lift


def lag(A, t, bones, hz):
    """Overlapping action: a child bone's world angle follows its target with a
    critically damped spring, so forearms and the head trail behind the body."""
    if len(t) < 3:
        return A
    dt = float(t[1] - t[0])
    w = 2 * PI * hz
    par = {'foreL': ['hips', 'spine', 'armL'], 'foreR': ['hips', 'spine', 'armR'],
           'neck': ['hips', 'spine'], 'head': ['hips', 'spine', 'neck'],
           'footL': ['hips', 'thighL', 'shinL'], 'footR': ['hips', 'thighR', 'shinR']}
    for b in bones:
        pg = sum(A[:, IDX[q]] for q in par[b])
        target = pg + A[:, IDX[b]]
        g, v = target[0], 0.0
        out = np.empty_like(target)
        for i in range(len(t)):
            # semi-implicit Euler with a few substeps for stability at low fps
            n = max(1, int(np.ceil(dt * w / 0.5)))
            h = dt / n
            for _ in range(n):
                v += h * (w * w * (target[i] - g) - 2 * w * v)
                g += h * v
            out[i] = g
        A[:, IDX[b]] = out - pg
    return A


def leg_points(A):
    """Ankle and toe positions relative to the root, [T, 4, 2] (L ankle, L toe, R ankle, R toe)."""
    h = A[:, IDX['hips']]
    pts = []
    for s in 'LR':
        g1 = h + A[:, IDX['thigh' + s]]; g2 = g1 + A[:, IDX['shin' + s]]; g3 = g2 + A[:, IDX['foot' + s]]
        kx, ky = LEN['thigh'] * np.cos(g1), LEN['thigh'] * np.sin(g1)
        ax, ay = kx + LEN['shin'] * np.cos(g2), ky + LEN['shin'] * np.sin(g2)
        tx, ty = ax + LEN['foot'] * np.cos(g3), ay + LEN['foot'] * np.sin(g3)
        pts += [np.stack([ax, ay], 1), np.stack([tx, ty], 1)]
    return np.stack(pts, 1)


def foot_lock_x(A, y, x_nominal, momentum=True, tol=2.5):
    """Root x such that any foot point touching the ground does not slide.
    In the air the body keeps its velocity (or follows the nominal path)."""
    P = leg_points(A)
    wy = P[:, :, 1] + y[:, None]
    contact = wy >= GROUND - tol
    x = np.empty(len(A)); x[0] = x_nominal[0]
    v = 0.0
    for i in range(1, len(A)):
        both = contact[i] & contact[i - 1]
        if both.any():
            # A swinging foot passes within a pixel or two of the floor, so several points can
            # look planted. The one that really is planted agrees with the body's own travel.
            s = P[i - 1, both, 0] - P[i, both, 0]
            step = s[np.abs(s - (x_nominal[i] - x_nominal[i - 1])).argmin()]
            v = step
        elif momentum and contact[:i].any():
            step = v
        else:
            step = x_nominal[i] - x_nominal[i - 1]
        x[i] = x[i - 1] + step
    return x


def ground_y(A):
    """Root y so the lowest leg point touches the ground."""
    h = A[:, IDX['hips']]
    low = np.zeros(len(A))
    for s in 'LR':
        g1 = h + A[:, IDX['thigh' + s]]
        g2 = g1 + A[:, IDX['shin' + s]]
        g3 = g2 + A[:, IDX['foot' + s]]
        knee = LEN['thigh'] * np.sin(g1)
        ankle = knee + LEN['shin'] * np.sin(g2)
        toe = ankle + LEN['foot'] * np.sin(g3)
        low = np.maximum(low, np.maximum(np.maximum(knee, ankle), toe))
    return GROUND - low


def clip(label, fps, seconds, rng, speed=None, amount=None, x0=None, canonical=False):
    """Returns frames [T, 16] = [x, y, 14 angles in BONES order]."""
    speed = speed if speed is not None else float(np.exp(rng.uniform(np.log(0.7), np.log(1.5))))
    amount = amount if amount is not None else float(rng.uniform(0.7, 1.25))
    t = np.arange(int(round(fps * seconds))) / fps
    A, dx, lift = gen(label, t, rng, speed, amount, canonical)
    A = lag(A, t, ['foreL', 'foreR', 'head'], hz=rng.uniform(2.2, 3.5))
    A = lag(A, t, ['neck'], hz=rng.uniform(3.5, 5.0))
    y = ground_y(A) - lift
    x0 = x0 if x0 is not None else rng.uniform(120, 320)
    x = foot_lock_x(A, y, x0 + dx, momentum=label not in ('jump', 'cheer', 'bow'))
    return np.concatenate([x[:, None], y[:, None], A], 1).astype(np.float32), speed, amount
