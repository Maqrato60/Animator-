"""Quick, Draw! data for our own sketch model.

Data: Quick, Draw! dataset by Google, CC BY 4.0 (https://github.com/googlecreativelab/quickdraw-dataset).
We read the simplified drawings in the dataset's binary format (parsed by hand, no pickle) and
store them as stroke-3 rows (dx, dy, pen_lifted).

python sketch_data.py <out_dir> [--per-class 6000] [--classes cow,cat,...]
Writes <out_dir>/sketch_train.npz (strokes as one int16 array + offsets + class ids) and categories.json.
"""
import argparse, json, os, struct, sys, urllib.parse, urllib.request
import numpy as np

BASE = 'https://storage.googleapis.com/quickdraw_dataset/full/binary/'
CATS_URL = 'https://raw.githubusercontent.com/googlecreativelab/quickdraw-dataset/master/categories.txt'
MAXLEN = 160   # points per drawing (longer ones are skipped)


def fetch(url, cache):
    if os.path.exists(cache):
        return open(cache, 'rb').read()
    with urllib.request.urlopen(url, timeout=120) as r:
        data = r.read()
    open(cache + '.part', 'wb').write(data); os.replace(cache + '.part', cache)
    return data


def read_drawings(stream, want):
    """Parse the dataset's binary format (no pickle); stop after `want` recognised drawings."""
    out = []
    def rd(n):
        b = stream.read(n)
        if len(b) < n:
            raise EOFError
        return b
    try:
        while len(out) < want:
            _key, _cc, recognized, _ts, n_strokes = struct.unpack('<Q2sBIH', rd(17))
            strokes = []
            for _ in range(n_strokes):
                n, = struct.unpack('<H', rd(2))
                xs = rd(n); ys = rd(n)
                strokes.append((list(xs), list(ys)))
            if recognized:
                out.append(strokes)
    except EOFError:
        pass
    return out


def to_stroke3(strokes):
    """absolute 0..255 points -> rows (dx, dy, pen_lifted_after_this_point)"""
    rows = []
    px, py = (strokes[0][0][0], strokes[0][1][0]) if strokes and strokes[0][0] else (0, 0)
    for xs, ys in strokes:
        for j, (x, y) in enumerate(zip(xs, ys)):
            rows.append((x - px, y - py, 1 if j == len(xs) - 1 else 0)); px, py = x, y
    return rows


def load_class(c, n, cache_dir):
    cache = os.path.join(cache_dir, c + '.npy')
    if os.path.exists(cache):
        return list(np.load(cache, allow_pickle=False).reshape(-1, MAXLEN + 1, 3))
    url = BASE + urllib.parse.quote(c) + '.bin'
    with urllib.request.urlopen(url, timeout=120) as r:
        drawings = read_drawings(r, int(n * 1.6))     # read only the start of the file
    items = []
    for d in drawings:
        s = to_stroke3(d)
        if 8 <= len(s) <= MAXLEN:
            a = np.zeros((MAXLEN + 1, 3), np.int16); a[0, 0] = len(s); a[1:len(s) + 1] = s
            items.append(a)
        if len(items) >= n:
            break
    np.save(cache + '.tmp.npy', np.stack(items)); os.replace(cache + '.tmp.npy', cache)
    return items


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('out')
    ap.add_argument('--per-class', type=int, default=6000)
    ap.add_argument('--classes', default='')
    a = ap.parse_args()
    os.makedirs(os.path.join(a.out, 'npz'), exist_ok=True)
    cats = fetch(CATS_URL, os.path.join(a.out, 'categories.txt')).decode().split('\n')
    cats = [c.strip() for c in cats if c.strip()]
    if a.classes:
        want = a.classes.split(','); cats = [c for c in cats if c in want]
    pts, offs, cls = [], [0], []
    for ci, c in enumerate(cats):
        items = load_class(c, a.per_class, os.path.join(a.out, 'npz'))
        for it in items:
            n = int(it[0, 0]); s = it[1:n + 1]
            pts.append(s); offs.append(offs[-1] + n); cls.append(ci)
        print(f'{ci + 1}/{len(cats)} {c}: {len(items)}', flush=True)
    np.savez(os.path.join(a.out, 'sketch_train.npz'), pts=np.concatenate(pts), offs=np.array(offs, dtype=np.int64), cls=np.array(cls, dtype=np.int16))
    json.dump(cats, open(os.path.join(a.out, 'categories.json'), 'w'))
    print('drawings', len(cls))


if __name__ == '__main__':
    main()
