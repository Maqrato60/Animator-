"""Training pairs for the scene planner v2: sentence -> scene plan JSON.

Covers what the v1 tagger could not: relations between things (the cat chases the
mouse), places (on the table, under the bed), destinations, timing (for 3 seconds,
after 2 seconds, at the same time), speech, and the camera. Languages: PL, EN, FR, DE.
Polish case endings are produced by simple rules; they are approximate on purpose so
the model learns to read many forms and to write the base form as the name.

usage: python3 plan_data.py <count> <seed> <out.jsonl>
"""
import json, random, sys, os
import scene_vocab as V
from scene_data import typo

HERE = os.path.dirname(os.path.abspath(__file__))
LEX = json.load(open(os.path.join(HERE, 'lexicon.json'), encoding='utf-8'))
LANGS = ['pl', 'en', 'fr', 'de']
LANG_P = [0.45, 0.3, 0.12, 0.13]

# ---------- nouns ----------
ANIMATE_HINT = ('kot', 'pies', 'kon', 'krowa', 'mysz', 'ptak', 'ryba', 'slon', 'malpa', 'lew', 'tygrys', 'zaba', 'kura', 'kaczka', 'pingwin',
                'smok', 'robot', 'duch', 'kosmita', 'zyrafa', 'zebra', 'swinia', 'owca', 'koza', 'krolik', 'wilk', 'lis', 'niedzwiedz', 'sowa')
# things that make good places to be on / under / next to
FURNITURE = {'pl': [('stol', 'm'), ('lozko', 'n'), ('krzeslo', 'n'), ('dom', 'm'), ('drzewo', 'n'), ('kanapa', 'f'), ('skrzynia', 'f'), ('samochod', 'm'), ('most', 'm'), ('gora', 'f'), ('chmura', 'f'), ('skala', 'f'), ('lodka', 'f'), ('beczka', 'f')],
             'en': ['table', 'bed', 'chair', 'house', 'tree', 'sofa', 'box', 'car', 'bridge', 'mountain', 'cloud', 'rock', 'boat', 'barrel'],
             'fr': ['table', 'lit', 'chaise', 'maison', 'arbre', 'canape', 'boite', 'voiture', 'pont', 'montagne', 'nuage', 'rocher', 'bateau'],
             'de': [('tisch', 'm'), ('bett', 'n'), ('stuhl', 'm'), ('haus', 'n'), ('baum', 'm'), ('sofa', 'n'), ('kiste', 'f'), ('auto', 'n'), ('bruecke', 'f'), ('berg', 'm'), ('wolke', 'f'), ('felsen', 'm'), ('boot', 'n')]}
FIXED_KIND = {}   # base word -> fixed kind (ball, box, ...)
for kind, langs in V.OBJECTS.items():
    for lang, forms in langs.items():
        FIXED_KIND[(lang, forms[0])] = kind


def pl_gender(w):
    if w.endswith('a') or w.endswith('osc'):
        return 'f'
    if w.endswith(('o', 'e', 'um')):
        return 'n'
    return 'm'


def pl_case(w, case, animate=False, rng=random):
    """Approximate Polish declension (no diacritics). case: nom acc gen loc ins."""
    g = pl_gender(w)
    if case == 'nom':
        return w
    if g == 'f':
        stem = w[:-1] if w.endswith('a') else w
        soft = stem.endswith(('k', 'g', 'l', 'j'))
        return {'acc': stem + 'e', 'gen': stem + ('i' if soft else 'y'), 'loc': stem + rng.choice(['ie', 'e', 'y']), 'ins': stem + 'a'}[case]
    if g == 'n':
        stem = w[:-1]
        return {'acc': w, 'gen': stem + 'a', 'loc': stem + rng.choice(['ie', 'u']), 'ins': stem + 'em'}[case]
    stem = w
    if w.endswith('ek'):
        stem = w[:-2] + 'k'
    return {'acc': stem + 'a' if animate else w, 'gen': stem + rng.choice(['a', 'u']), 'loc': stem + rng.choice(['ie', 'u']), 'ins': stem + 'em'}[case]


DE_ART = {'m': {'nom': 'der', 'acc': 'den', 'dat': 'dem'}, 'f': {'nom': 'die', 'acc': 'die', 'dat': 'der'}, 'n': {'nom': 'das', 'acc': 'das', 'dat': 'dem'}}
DE_EIN = {'m': {'nom': 'ein', 'acc': 'einen', 'dat': 'einem'}, 'f': {'nom': 'eine', 'acc': 'eine', 'dat': 'einer'}, 'n': {'nom': 'ein', 'acc': 'ein', 'dat': 'einem'}}


class Ent:
    """A thing in the scene: how it is named in the plan and how it is said in the sentence."""
    def __init__(self, lang, name, kind, gender='m', animate=False, rng=random):
        self.lang, self.name, self.kind, self.g, self.animate, self.rng = lang, name, kind, gender, animate, rng
        self.color = self.size = self.count = None
        self.id = None

    def say(self, case='nom'):
        r, l = self.rng, self.lang
        adj = []
        if self.size:
            adj.append(self.size_word)
        if self.color:
            adj.append(self.color_word)
        if self.count:
            nw = self.num_word
            if l == 'pl':
                w = self.name
                pl = w[:-1] + 'y' if w.endswith('a') else (w[:-1] + 'a' if w.endswith('o') else w + r.choice(['y', 'i', 'ow']))
                return ' '.join([nw] + adj + [pl])
            if l == 'en':
                return ' '.join([nw] + adj + [self.name + 's'])
            if l == 'fr':
                return ' '.join([nw, self.name + 's'] + adj)
            return ' '.join([nw] + adj + [self.name.capitalize() + r.choice(['e', 'en', ''])])
        if self.kind == 'text':
            q = ' ' not in self.text and r.random() < 0.5
            return self.text_word + (' ' + self.text if q else ' "' + self.text + '"')
        if l == 'pl':
            n = pl_case(self.name, case, self.animate, r)
            return ' '.join(adj + [n])
        if l == 'en':
            art = r.choice(['a', 'the', 'the']) if not self.count else ''
            return ' '.join([x for x in [art] + adj + [self.name + ('s' if self.count else '')] if x])
        if l == 'fr':
            art = r.choice(['un', 'le']) if self.g == 'm' else r.choice(['une', 'la'])
            return ' '.join([art] + [self.name] + adj)
        c = {'nom': 'nom', 'acc': 'acc', 'gen': 'dat', 'loc': 'dat', 'ins': 'dat', 'dat': 'dat'}[case]
        art = (DE_ART if r.random() < 0.6 else DE_EIN)[self.g][c]
        return ' '.join([art] + adj + [self.name.capitalize() if r.random() < 0.7 else self.name])

    def plan(self):
        o = {'id': self.id, 'kind': self.kind}
        if self.kind == 'thing':
            o['name'] = self.name
        if self.kind == 'text':
            o['text'] = self.text
        if self.color:
            o['color'] = V.COLORS[self.color][0]
        if self.size:
            o['size'] = self.size
        if self.count:
            o['count'] = self.count
        o['motions'] = []
        return o


def adj_word(stems, lang, g, rng):
    s = rng.choice(stems)
    if lang == 'pl' and s not in ('sredni', 'olbrzymi'):
        return s + {'m': 'y', 'f': 'a', 'n': 'e'}[g] if not s.endswith('i') else s
    if lang == 'de':
        return s + rng.choice(['e', 'en', 'er', 'es'])
    if lang == 'fr' and g == 'f' and not s.endswith('e'):
        return s + 'e'
    return s


def make_ent(lang, rng, want=None):
    """want: 'animate' | 'place' | None"""
    if want == 'place':
        x = rng.choice(FURNITURE[lang])
        name, g = (x if isinstance(x, tuple) else (x, 'm'))
        kind = 'thing'
        if lang == 'en' and name == 'box' or lang == 'fr' and name == 'boite':
            kind = 'box'
        if lang == 'pl' and name == 'drzewo' or lang == 'en' and name == 'tree' or lang == 'fr' and name == 'arbre' or lang == 'de' and name == 'baum':
            kind = 'tree'
        e = Ent(lang, name, kind, g, False, rng)
        return e
    r = rng.random()
    if r < 0.25:
        kind = rng.choice(['ball', 'box', 'star', 'heart', 'car', 'bird', 'fish', 'character', 'tree', 'sun', 'cloud'] if want != 'animate' else ['character', 'bird', 'fish', 'character'])
        name = V.OBJECTS[kind][lang][0]
    else:
        names = LEX['names'][lang]
        if want == 'animate' and lang == 'pl':
            pool = [n for n in names if n.startswith(ANIMATE_HINT)] or names
            name = rng.choice(pool + list(ANIMATE_HINT))
        else:
            name = rng.choice(names)
        kind = 'thing'
    g = pl_gender(name) if lang == 'pl' else rng.choice(['m', 'f', 'n'] if lang == 'de' else ['m', 'f'])
    e = Ent(lang, name, kind, g, want == 'animate' or kind in ('character', 'bird', 'fish'), rng)
    if want is None and rng.random() < 0.06:
        e.kind = 'text'; e.name = None
        e.text = rng.choice(SPEECH + ['Koniec', 'The End', 'Animator', 'Wesołych Świąt', 'Happy Birthday', 'Sto lat', 'GO', 'Level 1', 'Mietek', 'Ahoj'])
        e.text_word = rng.choice(V.OBJECTS['text'][lang])
        return e
    if want != 'place' and rng.random() < 0.08:
        n = rng.randint(2, 6); e.count = n; e.num_word = str(n) if rng.random() < 0.5 else rng.choice(V.NUMBERS[n][lang])
    if rng.random() < 0.2:
        c = rng.choice(list(V.COLORS)); e.color = c
        e.color_word = adj_word(V.COLORS[c][1][lang], lang, g, rng)
    if rng.random() < 0.12:
        s = rng.choice(['small', 'big']); e.size = s
        e.size_word = adj_word(V.SIZES[s][lang], lang, g, rng)
    return e


# ---------- verbs ----------
NONFINITE = {'pl': ('acy', 'aca', 'ace', 'acej', 'anie', 'ac', 'ac sie', 'acy sie', 'aca sie', 'ace sie', 'acej sie', 'anie sie'),
             'en': ('ing', 'ed', 'y'), 'fr': ('ant', 'er'), 'de': ('end', 'en')}


def mword(m, lang, rng):
    forms = [f.replace('*', '') for f in V.MOTIONS[m][lang]]
    fin = [f for f in forms if not f.split()[0].endswith(NONFINITE[lang]) and not f.endswith(NONFINITE[lang])]
    if fin and rng.random() < 0.92:
        forms = fin
    return rng.choice(forms)


# relational verbs: (template, case of the target); {T} = target
REL = {
    'chase': {'pl': [('goni {T}', 'acc'), ('ściga {T}', 'acc'), ('biegnie za {T}', 'ins')], 'en': [('chases {T}', 'acc'), ('runs after {T}', 'acc')], 'fr': [('poursuit {T}', 'acc'), ('court après {T}', 'acc')], 'de': [('jagt {T}', 'acc'), ('verfolgt {T}', 'acc')]},
    'follow': {'pl': [('idzie za {T}', 'ins'), ('podąża za {T}', 'ins'), ('chodzi za {T}', 'ins')], 'en': [('follows {T}', 'acc'), ('walks behind {T}', 'acc')], 'fr': [('suit {T}', 'acc')], 'de': [('folgt {T}', 'dat'), ('läuft hinter {T} her', 'dat')]},
    'flee': {'pl': [('ucieka przed {T}', 'ins'), ('ucieka od {T}', 'gen'), ('zwiewa przed {T}', 'ins')], 'en': [('runs away from {T}', 'acc'), ('flees from {T}', 'acc'), ('escapes {T}', 'acc')], 'fr': [('fuit {T}', 'acc'), ("s'enfuit devant {T}", 'acc')], 'de': [('flieht vor {T}', 'dat'), ('rennt vor {T} weg', 'dat')]},
    'look': {'pl': [('patrzy na {T}', 'acc'), ('spogląda na {T}', 'acc'), ('obserwuje {T}', 'acc')], 'en': [('looks at {T}', 'acc'), ('watches {T}', 'acc')], 'fr': [('regarde {T}', 'acc')], 'de': [('schaut {T} an', 'acc'), ('beobachtet {T}', 'acc')]},
    'eat': {'pl': [('je {T}', 'acc'), ('zjada {T}', 'acc'), ('gryzie {T}', 'acc')], 'en': [('eats {T}', 'acc'), ('munches {T}', 'acc')], 'fr': [('mange {T}', 'acc')], 'de': [('frisst {T}', 'acc'), ('isst {T}', 'acc')]},
    'push': {'pl': [('pcha {T}', 'acc'), ('popycha {T}', 'acc'), ('przesuwa {T}', 'acc')], 'en': [('pushes {T}', 'acc'), ('shoves {T}', 'acc')], 'fr': [('pousse {T}', 'acc')], 'de': [('schiebt {T}', 'acc'), ('schubst {T}', 'acc')]},
    'throw': {'pl': [('rzuca {T}', 'ins'), ('rzuca {T}', 'acc'), ('wyrzuca {T}', 'acc')], 'en': [('throws {T}', 'acc'), ('tosses {T}', 'acc')], 'fr': [('lance {T}', 'acc'), ('jette {T}', 'acc')], 'de': [('wirft {T}', 'acc')]},
    'carry': {'pl': [('niesie {T}', 'acc'), ('trzyma {T}', 'acc'), ('nosi {T}', 'acc')], 'en': [('carries {T}', 'acc'), ('holds {T}', 'acc')], 'fr': [('porte {T}', 'acc'), ('tient {T}', 'acc')], 'de': [('trägt {T}', 'acc'), ('hält {T}', 'acc')]},
    'hug': {'pl': [('przytula {T}', 'acc'), ('ściska {T}', 'acc')], 'en': [('hugs {T}', 'acc')], 'fr': [('fait un câlin à {T}', 'acc'), ('serre {T} dans ses bras', 'acc')], 'de': [('umarmt {T}', 'acc')]},
    'meet': {'pl': [('spotyka {T}', 'acc'), ('wita się z {T}', 'ins')], 'en': [('meets {T}', 'acc'), ('greets {T}', 'acc')], 'fr': [('rencontre {T}', 'acc')], 'de': [('trifft {T}', 'acc'), ('begrüßt {T}', 'acc')]},
    'hide': {'pl': [('chowa się za {T}', 'ins'), ('ukrywa się za {T}', 'ins')], 'en': [('hides behind {T}', 'acc')], 'fr': [('se cache derrière {T}', 'acc')], 'de': [('versteckt sich hinter {T}', 'dat')]},
    'orbit': {'pl': [('krąży wokół {T}', 'gen'), ('lata dookoła {T}', 'gen'), ('biega dookoła {T}', 'gen')], 'en': [('circles around {T}', 'acc'), ('orbits {T}', 'acc'), ('runs around {T}', 'acc')], 'fr': [('tourne autour de {T}', 'acc')], 'de': [('kreist um {T}', 'acc'), ('läuft um {T} herum', 'acc')]},
    'go_to': {'pl': [('idzie do {T}', 'gen'), ('podchodzi do {T}', 'gen'), ('biegnie do {T}', 'gen'), ('leci do {T}', 'gen'), ('jedzie do {T}', 'gen')], 'en': [('goes to {T}', 'acc'), ('walks to {T}', 'acc'), ('runs to {T}', 'acc'), ('flies to {T}', 'acc')], 'fr': [('va vers {T}', 'acc'), ('court vers {T}', 'acc')], 'de': [('geht zu {T}', 'dat'), ('läuft zu {T}', 'dat'), ('fliegt zu {T}', 'dat')]},
}
GO_TO_TYPE = {'biegnie': 'run', 'runs': 'run', 'court': 'run', 'läuft': 'run', 'leci': 'fly', 'flies': 'fly', 'fliegt': 'fly', 'jedzie': 'move'}
# destination with relation: (template, case, rel, motion)
DEST = {
    'pl': [('wskakuje na {T}', 'acc', 'on', 'jump'), ('skacze na {T}', 'acc', 'on', 'jump'), ('toczy się pod {T}', 'acc', 'under', 'roll'), ('wchodzi na {T}', 'acc', 'on', 'walk'), ('wbiega pod {T}', 'acc', 'under', 'run'), ('wlatuje na {T}', 'acc', 'on', 'fly'),
           ('chowa się pod {T}', 'ins', 'under', 'hide'), ('siada na {T}', 'loc', 'on', 'go_to'), ('spada z {T}', 'gen', None, 'fall'), ('zeskakuje z {T}', 'gen', None, 'jump'), ('wpada do {T}', 'gen', 'in', 'fall')],
    'en': [('jumps onto {T}', 'acc', 'on', 'jump'), ('rolls under {T}', 'acc', 'under', 'roll'), ('climbs onto {T}', 'acc', 'on', 'walk'), ('runs under {T}', 'acc', 'under', 'run'), ('lands on {T}', 'acc', 'on', 'fly'),
           ('hides under {T}', 'acc', 'under', 'hide'), ('sits on {T}', 'acc', 'on', 'go_to'), ('falls off {T}', 'acc', None, 'fall'), ('jumps off {T}', 'acc', None, 'jump'), ('falls into {T}', 'acc', 'in', 'fall')],
    'fr': [('saute sur {T}', 'acc', 'on', 'jump'), ('roule sous {T}', 'acc', 'under', 'roll'), ('monte sur {T}', 'acc', 'on', 'walk'), ('se cache sous {T}', 'acc', 'under', 'hide'), ('tombe de {T}', 'acc', None, 'fall')],
    'de': [('springt auf {T}', 'acc', 'on', 'jump'), ('rollt unter {T}', 'acc', 'under', 'roll'), ('klettert auf {T}', 'acc', 'on', 'walk'), ('versteckt sich unter {T}', 'dat', 'under', 'hide'), ('fällt von {T}', 'dat', None, 'fall')],
}
# placement phrases: (template, case, rel)
AT = {
    'pl': [('na {T}', 'loc', 'on'), ('pod {T}', 'ins', 'under'), ('obok {T}', 'gen', 'next_to'), ('za {T}', 'ins', 'behind'), ('nad {T}', 'ins', 'above'), ('przy {T}', 'loc', 'next_to'), ('w {T}', 'loc', 'in'), ('na lewo od {T}', 'gen', 'left_of'), ('na prawo od {T}', 'gen', 'right_of')],
    'en': [('on {T}', 'acc', 'on'), ('under {T}', 'acc', 'under'), ('next to {T}', 'acc', 'next_to'), ('behind {T}', 'acc', 'behind'), ('above {T}', 'acc', 'above'), ('in {T}', 'acc', 'in'), ('to the left of {T}', 'acc', 'left_of'), ('to the right of {T}', 'acc', 'right_of')],
    'fr': [('sur {T}', 'acc', 'on'), ('sous {T}', 'acc', 'under'), ('à côté de {T}', 'acc', 'next_to'), ('derrière {T}', 'acc', 'behind'), ('dans {T}', 'acc', 'in')],
    'de': [('auf {T}', 'dat', 'on'), ('unter {T}', 'dat', 'under'), ('neben {T}', 'dat', 'next_to'), ('hinter {T}', 'dat', 'behind'), ('über {T}', 'dat', 'above'), ('in {T}', 'dat', 'in')],
}
STAND = {'pl': ['stoi', 'siedzi', 'leży', 'jest'], 'en': ['is', 'sits', 'stands', 'lies'], 'fr': ['est', 'est assis', 'se trouve'], 'de': ['steht', 'sitzt', 'liegt', 'ist']}
PLACES = {'left': {'pl': ['po lewej', 'z lewej strony', 'na lewo'], 'en': ['on the left'], 'fr': ['à gauche'], 'de': ['links']},
          'right': {'pl': ['po prawej', 'z prawej strony'], 'en': ['on the right'], 'fr': ['à droite'], 'de': ['rechts']},
          'center': {'pl': ['na środku', 'pośrodku'], 'en': ['in the middle', 'in the center'], 'fr': ['au milieu'], 'de': ['in der Mitte']},
          'top': {'pl': ['na górze', 'u góry'], 'en': ['at the top'], 'fr': ['en haut'], 'de': ['oben']},
          'bottom': {'pl': ['na dole', 'u dołu'], 'en': ['at the bottom'], 'fr': ['en bas'], 'de': ['unten']}}
SOLO = {  # new solo motions
    'sleep': {'pl': ['śpi', 'zasypia', 'idzie spać', 'drzemie'], 'en': ['sleeps', 'falls asleep', 'takes a nap'], 'fr': ['dort', "s'endort"], 'de': ['schläft', 'schläft ein']},
    'turn': {'pl': ['zawraca', 'odwraca się', 'obraca się w drugą stronę'], 'en': ['turns back', 'turns around and faces the other way'], 'fr': ['fait demi-tour', 'se retourne'], 'de': ['dreht um', 'kehrt um']},
    'stop': {'pl': ['zatrzymuje się', 'staje', 'przestaje'], 'en': ['stops', 'comes to a stop'], 'fr': ["s'arrête"], 'de': ['bleibt stehen', 'hält an']},
}
TALK = {'pl': ['mówi', 'woła', 'krzyczy', 'pyta'], 'en': ['says', 'shouts', 'asks'], 'fr': ['dit', 'crie'], 'de': ['sagt', 'ruft']}
SPEECH = ['Cześć!', 'Hello!', 'Hej!', 'Gdzie jesteś?', 'Mam cię!', 'Ups!', 'Dobranoc', 'Bonjour!', 'Hallo!', 'Pomocy!', 'Jestem głodny', 'Wow!', 'Nie!', 'Tak!', 'Let\'s go!', 'Hura!', 'Muu', 'Hau hau', 'Miau']
THEN = V.THEN
PRON = {'pl': ['on', 'ona', 'ono', 'to', 'potem on'], 'en': ['it', 'he', 'she', 'they'], 'fr': ['il', 'elle'], 'de': ['er', 'sie', 'es']}
INTRO = {'pl': ['chcę animację, w której', 'zrób animację gdzie', 'animacja:', 'scena:', 'niech', 'proszę,', 'zrób tak że'], 'en': ['make an animation where', 'animate', 'scene:', 'please', 'i need a clip where'],
         'fr': ['fais une animation où', 'anime'], 'de': ['mach eine Animation, wo', 'animiere', 'bitte']}
SAME_TIME = {'pl': ['w tym samym czasie', 'jednocześnie', 'a w tym czasie', 'równocześnie'], 'en': ['at the same time', 'meanwhile', 'while'], 'fr': ['en même temps', 'pendant ce temps'], 'de': ['gleichzeitig', 'währenddessen']}
NUMW = {n: V.NUMBERS[n] for n in V.NUMBERS}
SEC = {'pl': (['przez {n} sekundy', 'przez {n} sekund', 'przez {n} s'], ['po {n} sekundach', 'po {n} s', 'za {n} sekundy']),
       'en': (['for {n} seconds', 'for {n} s'], ['after {n} seconds', 'after {n} s']),
       'fr': (['pendant {n} secondes'], ['après {n} secondes']),
       'de': (['{n} Sekunden lang', 'für {n} Sekunden'], ['nach {n} Sekunden'])}
CAMERA = {'zoom_in': {'pl': ['kamera przybliża się do {T}', 'zbliżenie na {T}'], 'en': ['the camera zooms in on {T}', 'zoom in on {T}'], 'fr': ['la caméra zoome sur {T}'], 'de': ['die Kamera zoomt auf {T}']},
          'zoom_out': {'pl': ['kamera się oddala', 'oddal kamerę'], 'en': ['the camera zooms out', 'zoom out'], 'fr': ['la caméra recule'], 'de': ['die Kamera zoomt heraus']},
          'follow': {'pl': ['kamera śledzi {T}', 'kamera podąża za {T}'], 'en': ['the camera follows {T}'], 'fr': ['la caméra suit {T}'], 'de': ['die Kamera folgt {T}']},
          'shake': {'pl': ['kamera się trzęsie', 'trzęsienie kamery'], 'en': ['the camera shakes', 'camera shake'], 'fr': ['la caméra tremble'], 'de': ['die Kamera wackelt']},
          'pan': {'pl': ['kamera przesuwa się w prawo', 'panorama w prawo'], 'en': ['the camera pans right', 'pan to the right'], 'fr': ['la caméra se déplace à droite'], 'de': ['die Kamera schwenkt nach rechts']}}
CASE_FIX = {'acc': 'acc', 'gen': 'gen', 'loc': 'loc', 'ins': 'ins', 'dat': 'dat'}


class PlanGen:
    def __init__(self, seed):
        self.r = random.Random(seed)

    def num(self, n, lang):
        return str(n) if self.r.random() < 0.6 else self.r.choice(NUMW[n][lang])

    def ref(self, e, case):
        """Say an entity again: often shorter (pronoun-free short form)."""
        return e.say(case)

    def solo_motion(self, e, lang):
        r = self.r
        if r.random() < 0.15:
            m = r.choice(list(SOLO)); return r.choice(SOLO[m][lang]), {'type': m}
        if r.random() < 0.08:
            s = r.choice(SPEECH); return f'{r.choice(TALK[lang])} "{s}"', {'type': 'talk', 'say': s}
        pool = [k for k in V.MOTIONS if e.animate or k not in V.HUMAN_ONLY or e.kind == 'thing']
        m = r.choice(pool)
        words, mot = mword(m, lang, r), {'type': m}
        if r.random() < 0.25:
            d = r.choice(list(V.DIRS)); words += ' ' + r.choice(V.DIRS[d][lang]).replace('*', ''); mot['dir'] = d
        if r.random() < 0.2:
            s = r.choice(list(V.SPEEDS)); words += ' ' + r.choice(V.SPEEDS[s][lang]).replace('*', ''); mot['speed'] = s
        if m in ('jump', 'bounce') and r.random() < 0.2:
            h = r.choice(list(V.HEIGHTS)); words += ' ' + r.choice(V.HEIGHTS[h][lang]).replace('*', ''); mot['height'] = h
        if r.random() < 0.1:
            n = r.randint(2, 5); words += f' {self.num(n, lang)} {r.choice(V.TIMES_WORD[lang])}'; mot['times'] = n
        return words, mot

    def timing(self, words, mot, lang):
        r = self.r
        if r.random() < 0.12:
            n = r.randint(1, 6); words += ' ' + r.choice(SEC[lang][0]).format(n=self.num(n, lang)); mot['duration'] = n
        if r.random() < 0.07:
            n = r.randint(1, 4); words = r.choice(SEC[lang][1]).format(n=self.num(n, lang)) + ' ' + words; mot['delay'] = n
        return words, mot

    def sentence(self):
        r = self.r
        lang = r.choices(LANGS, LANG_P)[0]
        ents, parts, plan_bg, camera = [], [], None, []
        nid = [0]

        def add(e):
            nid[0] += 1; e.id = 'o%d' % nid[0]; ents.append(e); return e

        def find_or_new(want=None):
            if ents and r.random() < 0.25:
                return r.choice(ents), False
            return add(make_ent(lang, r, want)), True

        actor = add(make_ent(lang, r, 'animate' if r.random() < 0.7 else None))
        plans = {}
        plans[actor.id] = actor.plan()
        clauses = r.choices([1, 2, 3, 4], [0.35, 0.35, 0.2, 0.1])[0]
        cur = actor
        for ci in range(clauses):
            kind = r.choices(['solo', 'rel', 'dest', 'at', 'newactor'], [0.35, 0.3, 0.15, 0.1, 0.1])[0]
            if ci == 0 and kind == 'newactor':
                kind = 'solo'
            if kind == 'newactor':
                cur = add(make_ent(lang, r, 'animate' if r.random() < 0.6 else None)); plans[cur.id] = cur.plan()
                kind = r.choice(['solo', 'rel'])
                same = r.random() < 0.35
                lead = r.choice(SAME_TIME[lang]) if same else r.choice(V.AND[lang] + THEN[lang])
            else:
                same = False
                lead = '' if ci == 0 else r.choice(THEN[lang] + V.AND[lang])
            subj = cur.say('nom') if (ci == 0 or lead in SAME_TIME[lang] or r.random() < 0.3 or kind == 'newactor') else ''
            if ci > 0 and not subj and parts and cur is not actor:
                subj = cur.say('nom')
            if ci > 0 and subj and kind != 'newactor' and lead not in SAME_TIME[lang] and r.random() < 0.3:
                subj = r.choice(PRON[lang])
            if kind == 'solo':
                w, mot = self.solo_motion(cur, lang)
            elif kind == 'rel':
                m = r.choice(list(REL))
                tmpl, case = r.choice(REL[m][lang])
                tgt, isnew = find_or_new('place' if m in ('hide', 'orbit', 'go_to') and r.random() < 0.6 else ('animate' if m in ('chase', 'flee', 'follow', 'hug', 'meet') else None))
                if tgt is cur:
                    tgt = add(make_ent(lang, r)); isnew = True
                if isnew:
                    plans[tgt.id] = tgt.plan()
                w = tmpl.replace('{T}', tgt.say(case if lang != 'de' else {'acc': 'acc', 'dat': 'dat'}.get(case, 'acc')))
                mot = {'type': m, 'target': tgt.id}
                if m == 'go_to':
                    verb = tmpl.split()[0]
                    mot = {'type': GO_TO_TYPE.get(verb, 'go_to'), 'to': {'rel': 'next_to', 'target': tgt.id}}
                    if mot['type'] == 'go_to':
                        mot = {'type': 'go_to', 'target': tgt.id}
            elif kind == 'dest':
                tmpl, case, rel, m = r.choice(DEST[lang])
                tgt, isnew = find_or_new('place')
                if tgt is cur:
                    tgt = add(make_ent(lang, r, 'place')); isnew = True
                if isnew:
                    plans[tgt.id] = tgt.plan()
                w = tmpl.replace('{T}', tgt.say(case))
                if rel is None:   # falls off / jumps off: start on it, then the motion
                    plans[cur.id].setdefault('at', {'rel': 'on', 'target': tgt.id})
                    mot = {'type': m}
                elif m == 'hide':
                    mot = {'type': 'hide', 'target': tgt.id}
                else:
                    mot = {'type': m, 'to': {'rel': rel, 'target': tgt.id}}
            else:  # at: placement + maybe a motion
                if r.random() < 0.3:
                    pl = r.choice(list(PLACES))
                    atp = r.choice(PLACES[pl][lang])
                    plans[cur.id]['at'] = {'place': pl}
                else:
                    tmpl, case, rel = r.choice(AT[lang])
                    tgt, isnew = find_or_new('place')
                    if tgt is cur:
                        tgt = add(make_ent(lang, r, 'place')); isnew = True
                    if isnew:
                        plans[tgt.id] = tgt.plan()
                    atp = tmpl.replace('{T}', tgt.say(case))
                    plans[cur.id]['at'] = {'rel': rel, 'target': tgt.id}
                mot = None
                form = r.random()
                if form < 0.35:     # "the cat sleeps on the sofa"
                    w, mot = self.solo_motion(cur, lang)
                    w = w + ' ' + atp if r.random() < 0.7 else atp + ' ' + w
                elif form < 0.5:    # "the sun on the left"
                    w = atp
                else:
                    w = r.choice(STAND[lang]) + ' ' + atp
                    if r.random() < 0.5:
                        w2, mot = self.solo_motion(cur, lang)
                        w += ' ' + r.choice(V.AND[lang]) + ' ' + w2
            if mot:
                w, mot = self.timing(w, mot, lang)
                if same:
                    mot['with'] = True
                plans[cur.id]['motions'].append(mot)
            parts.append(' '.join(x for x in [lead, subj, w] if x))
        # background and camera
        if r.random() < 0.35:
            k = r.choice(list(V.BACKGROUNDS))
            parts.insert(0 if r.random() < 0.3 else len(parts), r.choice(V.BACKGROUNDS[k][lang]).replace('*', ''))
            plan_bg = {'kind': k}
        if r.random() < 0.1:
            c = r.choice(list(CAMERA))
            t = r.choice(ents)
            parts.append(r.choice(CAMERA[c][lang]).replace('{T}', t.say('acc' if lang != 'pl' else 'acc')))
            cam = {'type': c}
            if '{T}' in CAMERA[c][lang][0]:
                cam['target'] = t.id
            camera.append(cam)
        prefix = r.choice(V.PREFIX[lang])
        text = (prefix + ' ' if prefix and r.random() < 0.5 else '') + ', '.join(parts) if r.random() < 0.4 else (prefix + ' ' if prefix and r.random() < 0.5 else '') + ' '.join(parts)
        if r.random() < 0.08:
            text = r.choice(INTRO[lang]) + ' ' + text
        if r.random() < 0.15:
            text = text.replace(', ', '. ').replace(' ' + r.choice(THEN[lang]) + ' ', '. ')
        if r.random() < 0.25:
            ws = text.split(' ')
            ws = [typo(w, r) if '"' not in w and r.random() < 0.08 else w for w in ws]
            text = ' '.join(ws)
        if r.random() < 0.5:
            text = text[0].upper() + text[1:]
        if r.random() < 0.3:
            text += r.choice(['.', '!', ''])
        stripped = lang == 'pl' and r.random() < 0.35
        if stripped:
            text = strip_pl(text)
        plan = {'background': plan_bg, 'objects': [plans[e.id] for e in ents if e.id in plans]}
        if stripped:
            for o in plan['objects']:
                if 'text' in o:
                    o['text'] = strip_pl(o['text'])
                for m in o['motions']:
                    if 'say' in m:
                        m['say'] = strip_pl(m['say'])
        if camera:
            plan['camera'] = camera
        self.last = (ents, lang)
        return text, plan


def strip_pl(s):
    return s.translate(str.maketrans('ąćęłńóśźżĄĆĘŁŃÓŚŹŻ', 'acelnoszzACELNOSZZ'))


if __name__ == '__main__':
    n, seed, out = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
    g = PlanGen(seed)
    with open(out, 'w', encoding='utf-8') as f:
        for _ in range(n):
            t, p = g.sentence()
            f.write(json.dumps({'text': t, 'plan': p}, ensure_ascii=False, separators=(',', ':')) + '\n')
