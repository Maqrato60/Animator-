"""Builds the open-vocabulary object lexicon from emojibase-data (MIT, based on
Unicode CLDR): names and keywords of ~1.9k emoji in PL, EN, FR, DE.

usage: python3 build_lexicon.py <emojibase-data package dir> <out.json>
The JSON maps normalised words to emoji and is used both for training sentences
and, at run time, to pick the picture for a thing the user named.
"""
import json, sys, os
from scene_data import normalize, tokenize
import scene_vocab as V

# emojibase groups: 0 smileys, 1 people, 2 components, 3 animals & nature, 4 food, 5 travel & places,
# 6 activities, 7 objects, 8 symbols, 9 flags
KEEP_GROUPS = {3, 4, 5, 6, 7}
LANGS = ['pl', 'en', 'fr', 'de']
# words that are covered by the fixed object kinds, directions, colours etc. stay with them
RESERVED = set()
for d in (V.OBJECTS,):
    for kind in d.values():
        for lang in kind.values():
            RESERVED.update(tokenize(' '.join(lang)))
from scene_data import phrase
for d in (V.BACKGROUNDS, V.MOTIONS, V.DIRS, V.SPEEDS, V.HEIGHTS, V.SIZES, V.NUMBERS, {'g': V.BG_GENERIC}, {'t': V.THEN}):
    for kind in d.values():
        for lang in kind.values():
            for ph in lang:
                RESERVED.update(w for w, t in phrase(ph, 'X') if t != 'O')
for c in V.COLORS.values():
    for lang in c[1].values():
        RESERVED.update(lang)
STOP = {'i', 'a', 'z', 'w', 'na', 'do', 'od', 'ze', 'the', 'of', 'and', 'with', 'de', 'du', 'la', 'le', 'les', 'et', 'en', 'un', 'une',
        'der', 'die', 'das', 'mit', 'und', 'im', 'am', 'von', 'zum', 'for', 'on', 'in', 'by', 'to', 'a', 'an', 'des', 'dla', 'po'}


def main(pkg, out):
    lex = {}   # word -> [emoji, priority, lang]
    names = {lang: [] for lang in LANGS}
    for lang in LANGS:
        data = json.load(open(os.path.join(pkg, lang, 'data.json'), encoding='utf-8'))
        for e in data:
            if e.get('group') not in KEEP_GROUPS or not e.get('emoji'):
                continue
            label = normalize(e.get('label') or '')
            lt = tokenize(label)
            cands = []
            if len(lt) == 1:
                cands.append((lt[0], 0))
            elif lt:
                # "head of a cow" / "glowa krowy": every word of a short label, weaker
                for w in lt:
                    cands.append((w, 2))
            for t in e.get('tags') or []:
                tt = tokenize(normalize(t))
                if len(tt) == 1:
                    cands.append((tt[0], 1))
            for w, p in cands:
                if len(w) < 3 or w in STOP or w in RESERVED or w.isdigit():
                    continue
                if w not in lex or p < lex[w][1]:
                    lex[w] = [e['emoji'], p, lang]
            if len(lt) == 1 and lt[0] not in RESERVED and len(lt[0]) >= 3:
                names[lang].append(lt[0])
    # a few things that emojibase files under faces or people
    EXTRA = {'🤖': ['robot', 'roboter', 'robota', 'robocik'], '👻': ['duch', 'ducha', 'ghost', 'fantome', 'geist', 'duszek'],
             '👽': ['kosmita', 'kosmite', 'alien', 'ufoludek', 'extraterrestre', 'ausserirdischer'], '🧟': ['zombie', 'zombi'],
             '👾': ['potwor', 'potwora', 'monster', 'monstre'], '🤡': ['klaun', 'klauna', 'clown'], '💀': ['szkielet', 'skeleton', 'squelette', 'skelett'],
             '🧛': ['wampir', 'wampira', 'vampire', 'vampir'], '🧙': ['czarodziej', 'wizard', 'magicien', 'zauberer'], '🎅': ['mikolaj', 'santa', 'weihnachtsmann']}
    for emo, ws in EXTRA.items():
        for w in ws:
            lex[w] = [emo, 0, 'x']
        names['pl'].append(ws[0]); names['en'].append(ws[2] if len(ws) > 2 else ws[0])
    json.dump({'words': {w: v[0] for w, v in lex.items()}, 'names': names,
               'source': 'emojibase-data 18 (MIT), Unicode CLDR annotations'}, open(out, 'w', encoding='utf-8'), ensure_ascii=False)
    print(len(lex), 'words;', {k: len(v) for k, v in names.items()}, 'single-word names')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
