"""Quick, Draw! data for our own sketch model.

Data: Quick, Draw! dataset by Google, CC BY 4.0 (https://github.com/googlecreativelab/quickdraw-dataset).
We use the "sketchrnn" npz files (stroke-3: dx, dy, pen_lifted; RDP-simplified).

python sketch_data.py <out_dir> [--per-class 6000] [--classes cow,cat,...]
Writes <out_dir>/sketch_train.npz (strokes as one int16 array + offsets + class ids) and categories.json.
"""
import argparse, io, json, os, sys, urllib.request
import numpy as np

BASE = 'https://storage.googleapis.com/quickdraw_dataset/sketchrnn/'
CATS_URL = 'https://raw.githubusercontent.com/googlecreativelab/quickdraw-dataset/master/categories.txt'
MAXLEN = 160   # points per drawing (longer ones are skipped)


def fetch(url, cache):
    if os.path.exists(cache):
        return open(cache, 'rb').read()
    with urllib.request.urlopen(url, timeout=120) as r:
        data = r.read()
    tmp = cache + '.part'
    open(tmp, 'wb').write(data); os.replace(tmp, cache)
    return data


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
    rng = np.random.default_rng(0)
    pts, offs, cls = [], [0], []
    for ci, c in enumerate(cats):
        raw = fetch(BASE + c.replace(' ', '%20') + '.npz', os.path.join(a.out, 'npz', c + '.npz'))
        d = np.load(io.BytesIO(raw), encoding='latin1', allow_pickle=True)
        items = [s for s in d['train'] if 8 <= len(s) <= MAXLEN]
        idx = rng.permutation(len(items))[:a.per_class]
        for i in idx:
            s = np.asarray(items[i], dtype=np.int16)
            pts.append(s); offs.append(offs[-1] + len(s)); cls.append(ci)
        print(f'{ci + 1}/{len(cats)} {c}: {len(idx)}', flush=True)
    np.savez(os.path.join(a.out, 'sketch_train.npz'), pts=np.concatenate(pts), offs=np.array(offs, dtype=np.int64), cls=np.array(cls, dtype=np.int16))
    json.dump(cats, open(os.path.join(a.out, 'categories.json'), 'w'))
    print('drawings', len(cls))


if __name__ == '__main__':
    main()
