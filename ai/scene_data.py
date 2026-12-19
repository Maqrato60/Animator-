"""Generates tagged training sentences for the scene-language model.

Every sentence is a list of (word, tag). The model learns to tag words; a small
deterministic step in web/scene-ai.js turns the tags into the scene JSON.
normalize()/tokenize() must match web/scene-ai.js exactly.
"""
import random, re, unicodedata
import scene_vocab as V
import json, os
LEX = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'lexicon.json'), encoding='utf-8'))

LANGS = ['pl', 'en', 'fr', 'de']
SPECIAL = {'ł': 'l', 'Ł': 'l', 'ß': 'ss', 'æ': 'ae', 'œ': 'oe', 'Æ': 'ae', 'Œ': 'oe', 'ä': 'ae', 'ö': 'oe', 'ü': 'ue', 'Ä': 'ae', 'Ö': 'oe', 'Ü': 'ue'}


def normalize(s):
    s = ''.join(SPECIAL.get(c, c) for c in s)
    s = unicodedata.normalize('NFD', s)
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn')
    return s.lower()


def tokenize(s):
    return re.findall(r'[a-z0-9]+', normalize(s))


# ---- tag inventory ----
def build_tags():
    t = ['O', 'UNK', 'BGW', 'TIMESW', 'THEN', 'TXTC', 'X2', 'X3']
    t += ['OBJ_' + k for k in V.OBJECTS] + ['BG_' + k for k in V.BACKGROUNDS] + ['COL_' + k for k in V.COLORS]
    t += ['SIZE_' + k for k in V.SIZES] + ['MOT_' + k for k in V.MOTIONS] + ['DIR_' + k for k in V.DIRS]
    t += ['SPD_' + k for k in V.SPEEDS] + ['HGT_' + k for k in V.HEIGHTS] + ['NUM_%d' % n for n in V.NUMBERS]
    return t + ['OBJ_ANY']   # appended last so older checkpoints keep their tag order


TAGS = build_tags()
# nouns that are objects now; the unknown list keeps only words that are not things
UNKNOWN = {l: [w for w in ws if w not in LEX['words']] for l, ws in V.UNKNOWN.items()}


def phrase(p, tag):
    """'w *lewo' -> [('w','O'),('lewo',tag)]; no star -> all words tagged."""
    starred = '*' in p
    out = []
    for w in p.split():
        t = tag if (not starred or w.startswith('*')) else 'O'
        for sub in tokenize(w.lstrip('*')):
            out.append((sub, t))
    return out


def adj(stems, lang, rng):
    s = rng.choice(stems)
    if lang == 'pl':
        if s.endswith(('i', 'a', 'e', 'ej', 'y')) and s in ('sredni', 'srednia', 'srednie', 'sredniej', 'olbrzymi'):
            return s
        return s + rng.choice(V.PL_ADJ_END)
    if lang == 'de' and s not in ('lila', 'rosa', 'orange', 'riesen', 'mittelgross', 'mini'):
        return s + rng.choice(V.DE_ADJ_END)
    return s


def inflect(w, lang, rng):
    if rng.random() < 0.45:
        return w
    if lang == 'pl':
        if w.endswith('a'):
            return w[:-1] + rng.choice(['e', 'y', 'i', 'a', 'ie', 'ami', 'om'])
        if w.endswith(('o', 'e')):
            return w[:-1] + rng.choice(['a', 'u', 'em', 'ie'])
        return w + rng.choice(['a', 'u', 'em', 'y', 'i', 'owi', 'ow', 'ami'])
    if lang == 'de':
        return w + rng.choice(['e', 'en', 'n', 's', 'es'])
    if lang == 'en':
        return w + rng.choice(['s', 'es'])
    return w + 's'


def typo(w, rng):
    if len(w) < 3:
        return w
    i = rng.randrange(len(w))
    op = rng.random()
    a = 'abcdefghijklmnopqrstuvwxyz'
    if op < 0.3:
        return w[:i] + w[i + 1:]
    if op < 0.55 and i < len(w) - 1:
        return w[:i] + w[i + 1] + w[i] + w[i + 2:]
    if op < 0.8:
        return w[:i] + rng.choice(a) + w[i + 1:]
    return w[:i] + w[i] + w[i:]


def umlaut_variants(w, rng):
    if rng.random() < 0.5:
        return w.replace('ae', 'a').replace('oe', 'o').replace('ue', 'u') if rng.random() < 0.7 else w
    return w


class Gen:
    def __init__(self, seed):
        self.r = random.Random(seed)

    def pick(self, d, lang):
        return self.r.choice(d[lang])

    def obj_np(self, lang, kind=None):
        r = self.r
        kind = kind or ('thing' if r.random() < 0.45 else r.choice(list(V.OBJECTS)))
        out = []
        if lang in ('en', 'fr', 'de') and r.random() < 0.6:
            out += [(w, 'O') for w in tokenize(r.choice(V.ARTICLES[lang]))]
        count = None
        if r.random() < 0.15:
            count = r.randint(2, 10)
            out += [(w, 'NUM_%d' % count) for w in tokenize(r.choice(V.NUMBERS[count][lang]))]
        pre = []
        if r.random() < 0.3:
            pre.append([(adj(V.SIZES[s][lang], lang, r), 'SIZE_' + s) for s in [r.choice(list(V.SIZES))]])
        col_after = lang == 'fr' or (lang == 'pl' and r.random() < 0.2)
        col = None
        if r.random() < 0.45:
            c = r.choice(list(V.COLORS))
            col = [(adj(V.COLORS[c][1][lang], lang, r), 'COL_' + c)]
        if col and not col_after:
            pre.append(col)
        r.shuffle(pre)
        for p in pre:
            out += p
        if kind == 'thing':
            out += [(inflect(r.choice(LEX['names'][lang]), lang, r), 'OBJ_ANY')]
        else:
            out += [(w, 'OBJ_' + kind) for w in tokenize(self.pick(V.OBJECTS[kind], lang))]
        if col and col_after:
            out += col
        if kind == 'text':
            if r.random() < 0.5:
                out += [('qtext', 'O')]
            elif r.random() < 0.8:
                out += [(w, 'TXTC') for w in r.sample(V.TEXT_SAMPLES, r.randint(1, 2))]
        return out, kind

    def motion(self, lang, kind):
        r = self.r
        if kind in ('character', 'thing'):
            m = r.choice(list(V.MOTIONS))
        elif kind in ('car',):
            m = r.choice(['move', 'move', 'shake', 'spin', 'jump', 'fade_in', 'fade_out', 'grow', 'roll', 'fall'])
        elif kind in ('bird',):
            m = r.choice(['fly', 'fly', 'float', 'orbit', 'fall', 'jump', 'spin', 'move'])
        elif kind in ('fish',):
            m = r.choice(['float', 'float', 'move', 'jump', 'spin', 'swing', 'fade_in'])
        else:
            m = r.choice([k for k in V.MOTIONS if k not in V.HUMAN_ONLY] + ['bounce', 'move', 'spin'])
        if r.random() < 0.07:   # a verb the model does not know: reported, not glued to the object
            return [(r.choice(UNKNOWN[lang]), 'UNK')]
        words = phrase(self.pick(V.MOTIONS[m], lang), 'MOT_' + m)
        if lang == 'pl' and r.random() < 0.5:   # participle endings: skaczacy, skaczacego, skaczaca ...
            words = [(w[:-3] + r.choice(['acy', 'aca', 'ace', 'acego', 'acej', 'acym', 'acych']) if t != 'O' and w.endswith(('acy', 'aca', 'ace')) else w, t) for w, t in words]
        mods = []
        if r.random() < 0.3:
            d = r.choice(list(V.DIRS)); mods.append(phrase(self.pick(V.DIRS[d], lang), 'DIR_' + d))
        if r.random() < 0.3:
            s = r.choice(list(V.SPEEDS)); mods.append(phrase(self.pick(V.SPEEDS[s], lang), 'SPD_' + s))
        if m in ('bounce', 'jump', 'fly', 'float') and r.random() < 0.25:
            h = r.choice(list(V.HEIGHTS)); mods.append(phrase(self.pick(V.HEIGHTS[h], lang), 'HGT_' + h))
        if r.random() < 0.2:
            if r.random() < 0.25 and V.TWICE[lang]:
                mods.append([(w, 'X2') for w in tokenize(r.choice(V.TWICE[lang]))])
            elif r.random() < 0.1 and V.THRICE[lang]:
                mods.append([(w, 'X3') for w in tokenize(r.choice(V.THRICE[lang]))])
            else:
                n = r.randint(1, 10)
                mods.append([(w, 'NUM_%d' % n) for w in tokenize(r.choice(V.NUMBERS[n][lang]))] + [(w, 'TIMESW') for w in tokenize(r.choice(V.TIMES_WORD[lang]))])
        r.shuffle(mods)
        out = list(words)
        for x in mods:
            if r.random() < 0.15:
                out = x + out
            else:
                out = out + x
        return out

    def background(self, lang):
        r = self.r
        if r.random() < 0.35:
            p = phrase(self.pick(V.BG_GENERIC, lang), 'BGW')
            if r.random() < 0.4:
                c = r.choice(list(V.COLORS))
                cw = (adj(V.COLORS[c][1][lang], lang, r), 'COL_' + c)
                i = max(i for i, (w, t) in enumerate(p) if t == 'BGW')
                p = p[:i] + [cw] + p[i:] if lang != 'fr' else p[:i + 1] + [cw] + p[i + 1:]
            return p
        k = r.choice(list(V.BACKGROUNDS))
        return phrase(self.pick(V.BACKGROUNDS[k], lang), 'BG_' + k)

    def sentence(self):
        r = self.r
        lang = r.choice(LANGS)
        out = [(w, 'O') for w in tokenize(self.pick(V.PREFIX, lang))]
        nobj = 1 if r.random() < 0.75 else r.randint(2, 3)
        bg_at = r.choice(['start', 'end', 'end', 'none', 'none', 'mid'])
        if bg_at == 'start':
            out += self.background(lang)
        for oi in range(nobj):
            if oi:
                out += [(w, 'O') for w in tokenize(self.pick(V.AND, lang))] if r.random() < 0.6 else [(w, 'THEN') for w in tokenize(self.pick(V.THEN, lang))]
            np, kind = self.obj_np(lang)
            nm = 0 if kind in ('tree', 'sun', 'cloud') and r.random() < 0.5 else (1 if r.random() < 0.6 else r.randint(2, 3))
            mots = []
            for mi in range(nm):
                if mi:
                    mots += [(w, 'THEN') for w in tokenize(self.pick(V.THEN, lang))] if r.random() < 0.7 else [(w, 'O') for w in tokenize(self.pick(V.AND, lang))]
                mots += self.motion(lang, kind)
            if mots and r.random() < 0.3:  # participle / motion first: "odbijajaca sie pilke"
                k = next((i for i, (w, t) in enumerate(mots) if t == 'THEN'), len(mots))
                out += mots[:k] + np + mots[k:]
            else:
                out += np + mots
            if bg_at == 'mid' and oi == 0:
                out += self.background(lang)
        if bg_at == 'end':
            out += self.background(lang)
        # filler and unknown words sprinkled in
        res = []
        for w, t in out:
            if r.random() < 0.08:
                res += [(x, 'O') for x in tokenize(self.pick(V.FILLER, lang))]
            if r.random() < 0.03:
                res.append((r.choice(UNKNOWN[lang]), 'UNK'))
            res.append((w, t))
        if r.random() < 0.05:
            res.append((''.join(r.choice('abcdefghijklmnoprstuwz') for _ in range(r.randint(4, 9))), 'UNK'))
        final = []
        for w, t in res:
            if lang == 'de':
                w = umlaut_variants(w, r)
            if w != 'qtext' and r.random() < 0.07:
                w = typo(w, r)
            if w:
                final.append((w, t))
        return final[:40]


if __name__ == '__main__':
    g = Gen(1)
    for _ in range(12):
        s = g.sentence()
        print(' '.join(w if t == 'O' else f'{w}/{t}' for w, t in s))
    print(len(TAGS), 'tags')
