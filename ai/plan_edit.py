"""'Think before acting' data for the planner.

Every example is (scene summary + message) -> program that starts with the intent:
  intent:new       a new scene (the full plan follows, as before)
  intent:edit      changes to the current scene: set / del / nomot / mod / swap / bg, new obj and mot lines
  intent:question  a question about the app (no plan)
  intent:chat      small talk (no plan)
  ask:which / ask:value / ask:what   the AI is not sure and must ask first
Negations ("but it does not jump", "bez skakania") are learned in new scenes too.
"""
import random, json, sys
import scene_vocab as V
import plan_model as M
from plan_data import PlanGen, make_ent, mword, adj_word, strip_pl, typo, LANGS, LANG_P, SOLO


def summary(plan):
    """What the app passes as the current scene: short and deterministic (mirrored in plan-ai.js)."""
    parts = []
    for o in plan['objects']:
        s = [o['id'], o.get('name') or o.get('text') or o['kind']]
        if o.get('color'):
            s.append(o['color'])
        if o.get('size'):
            s.append(o['size'])
        if o.get('motions'):
            s.append(':' + ','.join(m['type'] for m in o['motions']))
        parts.append(' '.join(s))
    bg = plan.get('background')
    return ('bg ' + bg['kind'] + '; ' if bg else '') + '; '.join(parts)


def with_scene(scene_plan, msg):
    return ('[' + summary(scene_plan) + '] ' if scene_plan and scene_plan['objects'] else '[] ') + msg


QUESTIONS = {'pl': ['co umiesz?', 'co potrafisz', 'jak to działa?', 'jak cię używać', 'pomocy', 'co mogę napisać?', 'jakie zwierzęta umiesz?', 'kim jesteś?', 'czy umiesz animować?', 'jak dodać tło?', 'co to za program'],
             'en': ['what can you do?', 'how does this work?', 'help', 'what can i type?', 'who are you?', 'can you animate?', 'how do i add a background?'],
             'fr': ['que sais-tu faire ?', 'aide', 'comment ça marche ?'], 'de': ['was kannst du?', 'hilfe', 'wie funktioniert das?']}
CHAT = {'pl': ['cześć', 'hej', 'siema', 'siemka', 'elo', 'yo', 'hejka', 'witam', 'dzień dobry', 'dobry wieczór', 'dobranoc', 'co tam', 'jak się masz', 'nara', 'pa', 'dzięki', 'dziękuję', 'super', 'fajne', 'ok', 'dobra', 'elo', 'nice', 'ładnie', 'świetnie', 'git', 'haha'],
        'en': ['hi', 'hello', 'hey', 'yo', 'sup', 'thanks', 'thank you', 'cool', 'nice', 'ok', 'great', 'lol', 'good evening', 'bye'], 'fr': ['salut', 'merci', 'super', "d'accord", 'bonjour', 'bonsoir', 'coucou'],
        'de': ['hallo', 'danke', 'super', 'cool', 'servus', 'moin', 'guten tag', 'guten abend', 'tschüss']}
GIBBER = 'qwrtzpsdfghjklxcvbnm'
E = {  # edit phrases; {T}=object (case), {C}=colour word, {N}=new object, {V}=verb
    'color': {'pl': [('niech {T} będzie {C}', 'nom'), ('zmień kolor {T} na {C}', 'gen'), ('{T} ma być {C}', 'nom'), ('pomaluj {T} na {C}', 'acc'), ('zrób {T} {C}', 'acc')],
              'en': [('make the {T} {C}', 'acc'), ('change the {T} color to {C}', 'acc'), ('the {T} should be {C}', 'acc'), ('paint the {T} {C}', 'acc')],
              'fr': [('mets le {T} en {C}', 'acc')], 'de': [('mach den {T} {C}', 'acc')]},
    'bigger': {'pl': [('powiększ {T}', 'acc'), ('niech {T} będzie większy', 'nom'), ('{T} ma być większy', 'nom'), ('większy {T}', 'nom')], 'en': [('make the {T} bigger', 'acc'), ('bigger {T}', 'acc')], 'fr': [('agrandis le {T}', 'acc')], 'de': [('mach den {T} größer', 'acc')]},
    'smaller': {'pl': [('zmniejsz {T}', 'acc'), ('niech {T} będzie mniejszy', 'nom'), ('mniejszy {T}', 'nom')], 'en': [('make the {T} smaller', 'acc'), ('smaller {T}', 'acc')], 'fr': [('rapetisse le {T}', 'acc')], 'de': [('mach den {T} kleiner', 'acc')]},
    'del': {'pl': [('usuń {T}', 'acc'), ('wywal {T}', 'acc'), ('skasuj {T}', 'acc'), ('bez {T}', 'gen'), ('nie chcę {T}', 'gen')], 'en': [('remove the {T}', 'acc'), ('delete the {T}', 'acc'), ('get rid of the {T}', 'acc'), ('no {T}', 'acc')],
            'fr': [('enlève le {T}', 'acc'), ('supprime le {T}', 'acc')], 'de': [('lösch den {T}', 'acc'), ('entferne den {T}', 'acc')]},
    'stop': {'pl': [('zatrzymaj {T}', 'acc'), ('niech {T} stoi', 'nom'), ('{T} ma się nie ruszać', 'nom')], 'en': [('stop the {T}', 'acc'), ('the {T} should stand still', 'acc')], 'fr': [('arrête le {T}', 'acc')], 'de': [('stopp den {T}', 'acc')]},
    'nomot': {'pl': [('niech {T} nie {V}', 'nom'), ('{T} ma nie {V}', 'nom'), ('{T} nie {V}', 'nom'), ('bez tego że {T} {V}', 'nom')], 'en': [('the {T} should not {V}', 'acc'), ("don't let the {T} {V}", 'acc'), ('no {V} for the {T}', 'acc')],
              'fr': [('le {T} ne doit pas {V}', 'acc')], 'de': [('der {T} soll nicht {V}', 'acc')]},
    'faster': {'pl': [('szybciej', None), ('niech {T} {V} szybciej', 'nom'), ('{T} szybciej', 'nom'), ('przyspiesz {T}', 'acc')], 'en': [('faster', None), ('make the {T} faster', 'acc'), ('speed up the {T}', 'acc')], 'fr': [('plus vite', None)], 'de': [('schneller', None)]},
    'slower': {'pl': [('wolniej', None), ('niech {T} {V} wolniej', 'nom'), ('spowolnij {T}', 'acc')], 'en': [('slower', None), ('make the {T} slower', 'acc'), ('slow down the {T}', 'acc')], 'fr': [('plus lentement', None)], 'de': [('langsamer', None)]},
    'addmot': {'pl': [('niech {T} też {V}', 'nom'), ('a teraz {T} {V}', 'nom'), ('potem {T} {V}', 'nom'), ('{T} jeszcze {V}', 'nom'), ('dodaj że {T} {V}', 'nom')], 'en': [('now the {T} {V}', 'acc'), ('then the {T} {V}', 'acc'), ('also make the {T} {V}', 'acc')],
               'fr': [('ensuite le {T} {V}', 'acc')], 'de': [('dann {V} der {T}', 'acc')]},
    'addobj': {'pl': ['dodaj {N}', 'a jeszcze {N}', 'i do tego {N}', 'wstaw {N}', 'niech pojawi się {N}'], 'en': ['add {N}', 'also add {N}', 'put {N} in'], 'fr': ['ajoute {N}'], 'de': ['füge {N} hinzu']},
    'swap': {'pl': [('zamień {T} na {N}', 'acc'), ('zamiast {T} {N}', 'gen'), ('niech zamiast {T} będzie {N}', 'gen')], 'en': [('replace the {T} with {N}', 'acc'), ('swap the {T} for {N}', 'acc'), ('instead of the {T} use {N}', 'acc')],
             'fr': [('remplace le {T} par {N}', 'acc')], 'de': [('ersetze den {T} durch {N}', 'acc')]},
    'bg': {'pl': ['zmień tło na {B}', 'tło {B}', 'niech będzie {B}', 'przenieś to {B}'], 'en': ['change the background to {B}', 'make it {B}', 'set the scene {B}'], 'fr': ['change le fond: {B}'], 'de': ['Hintergrund: {B}']},
}
VAGUE = {'pl': ['zmień kolor', 'zmień kolor na {C}', 'usuń to', 'zrób to większe', 'niech to skacze', 'pomaluj go'], 'en': ['change the color', 'change the color to {C}', 'remove it', 'make it bigger', 'make it jump'], 'fr': ['change la couleur'], 'de': ['ändere die Farbe']}
NEG = {'pl': [', ale nie {V}', ' i nie {V}', ', tylko niech nie {V}', ' bez {G}', ', ale bez {G}'], 'en': [' but does not {V}', " but doesn't {V}", ' without {G}', ', no {G}'], 'fr': [' mais ne {V} pas'], 'de': [' aber {V} nicht']}
INF = {'pl': {'jump': 'skacze', 'bounce': 'odbija się', 'spin': 'kręci się', 'swing': 'buja się', 'shake': 'trzęsie się', 'fly': 'lata', 'run': 'biega', 'walk': 'chodzi', 'dance': 'tańczy', 'fall': 'spada', 'roll': 'toczy się', 'wave': 'macha', 'float': 'unosi się', 'pulse': 'miga', 'grow': 'rośnie'},
       'en': {'jump': 'jump', 'bounce': 'bounce', 'spin': 'spin', 'swing': 'swing', 'shake': 'shake', 'fly': 'fly', 'run': 'run', 'walk': 'walk', 'dance': 'dance', 'fall': 'fall', 'roll': 'roll', 'wave': 'wave', 'float': 'float', 'pulse': 'blink', 'grow': 'grow'},
       'fr': {'jump': 'sauter', 'spin': 'tourner', 'fly': 'voler', 'run': 'courir', 'walk': 'marcher', 'dance': 'danser', 'roll': 'rouler'},
       'de': {'jump': 'springen', 'spin': 'drehen', 'fly': 'fliegen', 'run': 'rennen', 'walk': 'gehen', 'dance': 'tanzen', 'roll': 'rollen'}}


GER = {'pl': {'jump': 'skakania', 'bounce': 'odbijania', 'spin': 'kręcenia', 'swing': 'bujania', 'shake': 'trzęsienia', 'fly': 'latania', 'run': 'biegania', 'walk': 'chodzenia', 'dance': 'tańczenia', 'fall': 'spadania', 'roll': 'toczenia', 'wave': 'machania', 'float': 'unoszenia', 'pulse': 'migania', 'grow': 'rośnięcia'},
       'en': {'jump': 'jumping', 'bounce': 'bouncing', 'spin': 'spinning', 'swing': 'swinging', 'shake': 'shaking', 'fly': 'flying', 'run': 'running', 'walk': 'walking', 'dance': 'dancing', 'fall': 'falling', 'roll': 'rolling', 'wave': 'waving', 'float': 'floating', 'pulse': 'blinking', 'grow': 'growing'}}
# "an appearing and disappearing text kermurek"
TXT_FX = {'pl': {'fade_in': ['pojawiający się', 'wyświetlający się', 'wyłaniający się'], 'fade_out': ['znikający', 'zanikający', 'gasnący'], 'pulse': ['migający', 'mrugający'], 'grow': ['rosnący', 'powiększający się'], 'spin': ['kręcący się', 'obracający się'], 'bounce': ['skaczący', 'podskakujący'], 'shake': ['trzęsący się']},
          'en': {'fade_in': ['appearing', 'fading in'], 'fade_out': ['disappearing', 'fading out', 'vanishing'], 'pulse': ['blinking', 'flashing'], 'grow': ['growing'], 'spin': ['spinning'], 'bounce': ['bouncing'], 'shake': ['shaking']}}
TXT_WORD = {'pl': ['napis', 'tekst', 'tytuł', 'słowo'], 'en': ['text', 'title', 'word', 'caption']}
WORDS = ['kermurek', 'mietek', 'animator', 'koniec', 'start', 'hello', 'game over', 'wow', 'boom', 'level up', 'sto lat', 'the end', 'gg', 'subskrybuj', 'like', 'blumie', 'ekipa', 'tiktok', 'pizza', 'nowość']


class EditGen:
    def __init__(self, seed):
        self.r = random.Random(seed); self.pg = PlanGen(seed + 7)

    def scene(self):
        while True:
            t, p = self.pg.sentence()
            if p['objects']:
                return p, self.pg.last[0], self.pg.last[1]

    def example(self):
        """-> (input text, program tokens)"""
        r = self.r; k = r.random()
        if k < 0.30:            # new scene on an empty canvas (maybe with a negation)
            t, p = self.pg.sentence(); lang = self.pg.last[1]
            t = self.negate(t, p, lang)
            return with_scene(None, t), ['intent:new'] + M.plan_to_prog(p)
        if k < 0.38:            # new scene while something is already there
            old, _, _ = self.scene()
            t, p = self.pg.sentence(); lang = self.pg.last[1]
            lead = {'pl': ['nowa scena: ', 'od nowa: ', 'zacznij od nowa, ', ''], 'en': ['new scene: ', 'start over: ', ''], 'fr': ['nouvelle scène: ', ''], 'de': ['neue Szene: ', '']}[lang]
            return with_scene(old, r.choice(lead) + t), ['intent:new'] + M.plan_to_prog(p)
        if k < 0.43:
            lang = r.choices(LANGS, LANG_P)[0]
            old = self.scene()[0] if r.random() < 0.5 else None
            q = r.choice(QUESTIONS[lang])
            return with_scene(old, q if r.random() < 0.7 else strip_pl(q)), ['intent:question']
        if k < 0.48:
            lang = r.choices(LANGS, LANG_P)[0]
            old = self.scene()[0] if r.random() < 0.5 else None
            c = r.choice(CHAT[lang]); c = c + r.choice(['', '!', ' :)', '!!'])
            return with_scene(old, c), ['intent:chat']
        if k < 0.54:            # text with effects: "zrób wyświetlający się i znikający napis kermurek"
            lang = self.r.choice(['pl', 'pl', 'en'])
            fx = self.r.sample(list(TXT_FX[lang]), self.r.choice([1, 2, 2, 3]))
            word = self.r.choice(WORDS)
            adjs = [self.r.choice(TXT_FX[lang][f]) for f in fx]
            joined = (' i ' if lang == 'pl' else ' and ').join(adjs) if len(adjs) < 3 else ', '.join(adjs[:-1]) + (' i ' if lang == 'pl' else ' and ') + adjs[-1]
            q = self.r.random() < 0.4
            w = '"' + word + '"' if q else word
            lead = self.r.choice({'pl': ['zrób ', 'zrób mi ', 'chcę ', '', 'dodaj '], 'en': ['make a ', 'add a ', 'i want a ', '']}[lang])
            msg = lead + joined + ' ' + self.r.choice(TXT_WORD[lang]) + ' ' + w
            if lang == 'pl' and self.r.random() < 0.35:
                msg = strip_pl(msg)
            p = {'background': None, 'objects': [{'id': 'o1', 'kind': 'text', 'text': word, 'motions': [{'type': f} for f in fx]}]}
            return with_scene(None, msg), ['intent:new'] + M.plan_to_prog(p)
        if k < 0.57:            # gibberish -> ask what
            w = ' '.join(''.join(r.choice(GIBBER) for _ in range(r.randint(3, 8))) for _ in range(r.randint(1, 3)))
            return with_scene(self.scene()[0] if r.random() < 0.5 else None, w), ['ask:what']
        return self.edit()

    def negate(self, t, p, lang):
        """Add 'but it does not X' for a motion that is not in the plan."""
        r = self.r
        if r.random() > 0.15 or not p['objects']:
            return t
        used = {m['type'] for o in p['objects'] for m in o['motions']}
        free = [m for m in INF[lang] if m not in used]
        if not free:
            return t
        m = r.choice(free)
        neg = r.choice(NEG[lang])
        if '{G}' in neg and m not in GER.get(lang, {}):
            return t
        return t + neg.replace('{V}', INF[lang][m]).replace('{G}', GER.get(lang, {}).get(m, ''))

    def edit(self):
        r = self.r
        plan, ents, lang = self.scene()
        objs = {o['id']: o for o in plan['objects']}
        named = [e for e in ents if e.id in objs and e.kind != 'text' and not e.count]
        if not named:
            return with_scene(None, 'hej'), ['intent:chat']
        e = r.choice(named); oid = e.id
        e.color = e.size = None   # refer to it by name only
        op = r.choice(['color', 'color', 'bigger', 'smaller', 'del', 'stop', 'nomot', 'faster', 'slower', 'addmot', 'addmot', 'addobj', 'swap', 'bg', 'vague'])
        if lang not in ('pl', 'en') and op in ('nomot',) and r.random() < 0.5:
            op = 'color'
        T = lambda case: e.say(case or 'nom').replace('the ', '').replace('a ', '', 1) if lang == 'en' else e.say(case or 'nom')
        prog = ['intent:edit']
        if op == 'vague':
            v = r.choice(VAGUE[lang]); c = r.choice(list(V.COLORS))
            msg = v.replace('{C}', adj_word(V.COLORS[c][1][lang], lang, 'm', r))
            if len(named) == 1 and '{C}' in v:
                return with_scene(plan, msg), ['intent:edit', 'set', oid, 'color', V.COLORS[c][0]]
            return with_scene(plan, msg), ['ask:which'] if '{C}' in v or len(named) > 1 else ['ask:value']
        if op == 'color':
            tmpl, case = r.choice(E['color'][lang]); c = r.choice(list(V.COLORS))
            msg = tmpl.replace('{T}', T(case)).replace('{C}', adj_word(V.COLORS[c][1][lang], lang, e.g, r))
            prog += ['set', oid, 'color', V.COLORS[c][0]]
        elif op in ('bigger', 'smaller'):
            tmpl, case = r.choice(E[op][lang]); msg = tmpl.replace('{T}', T(case))
            prog += ['set', oid, 'size', 'e:' + ('big' if op == 'bigger' else 'small')]
        elif op in ('del', 'stop'):
            tmpl, case = r.choice(E[op][lang]); msg = tmpl.replace('{T}', T(case))
            prog += ['del', oid] if op == 'del' else ['nomot', oid]
        elif op == 'nomot':
            mots = [m['type'] for m in objs[oid]['motions'] if m['type'] in INF[lang]]
            if not mots:
                return self.edit()
            m = r.choice(mots); tmpl, case = r.choice(E['nomot'][lang])
            msg = tmpl.replace('{T}', T(case)).replace('{V}', INF[lang][m])
            if lang in GER and m in GER[lang] and r.random() < 0.5:   # "bez bujania", "no spinning" (the last mover)
                movers = [o for o in plan['objects'] if any(x['type'] == m for x in o['motions'])]
                if len(movers) == 1:
                    oid = movers[0]['id']
                    msg = r.choice({'pl': ['bez {G}', 'bez {G} proszę', 'nie chcę {G}', 'usuń {G}', 'wyłącz {G}'], 'en': ['no {G}', 'without {G}', 'stop the {G}', 'remove the {G}']}[lang]).replace('{G}', GER[lang][m])
            prog += ['nomot', oid, 'm:' + m]
        elif op in ('faster', 'slower'):
            mots = objs[oid]['motions']
            tmpl, case = r.choice(E[op][lang])
            if not mots:
                return self.edit()
            if case is None:     # "faster" alone: the last thing that moves
                movers = [o for o in plan['objects'] if o['motions']]
                if len(movers) > 1:
                    oid = movers[-1]['id']
                msg = tmpl; mtype = objs[oid]['motions'][-1]['type']
            else:
                mtype = mots[-1]['type']
                msg = tmpl.replace('{T}', T(case)).replace('{V}', INF[lang].get(mtype, mword(mtype, lang, r)) if mtype in V.MOTIONS else 'rusza się')
            prog += ['mod', oid, 'm:' + mtype, 'speed', 'e:' + ('fast' if op == 'faster' else 'slow')]
        elif op == 'addmot':
            m = r.choice([x for x in V.MOTIONS if x != 'idle']); tmpl, case = r.choice(E['addmot'][lang])
            msg = tmpl.replace('{T}', T(case)).replace('{V}', mword(m, lang, r)); prog += ['mot', oid, 'm:' + m]
        elif op in ('addobj', 'swap'):
            n = make_ent(lang, r)
            n.id = 'o%d' % (max(int(i[1:]) for i in objs) + 1)
            np_ = n.say('acc')
            if op == 'addobj':
                msg = r.choice(E['addobj'][lang]).replace('{N}', np_)
                p2 = n.plan(); extra = []
                if r.random() < 0.5:
                    m = r.choice([x for x in V.MOTIONS if x != 'idle']); msg += ' ' + r.choice({'pl': ['który', 'i', 'co'], 'en': ['that', 'which'], 'fr': ['qui'], 'de': ['der']}[lang]) + ' ' + mword(m, lang, r)
                    p2['motions'] = [{'type': m}]
                prog += M.plan_to_prog({'background': None, 'objects': [p2]})
            else:
                tmpl, case = r.choice(E['swap'][lang])
                msg = tmpl.replace('{T}', T(case)).replace('{N}', np_)
                prog += ['swap', oid, 'k:' + n.kind] + (['name'] + M.spell(n.name) if n.kind == 'thing' else [])
                if n.color:
                    prog += ['color', V.COLORS[n.color][0]]
        else:   # bg
            b = r.choice(list(V.BACKGROUNDS)); msg = r.choice(E['bg'][lang]).replace('{B}', r.choice(V.BACKGROUNDS[b][lang]).replace('*', ''))
            prog += ['bg', 'bg:' + b]
        if lang == 'pl' and r.random() < 0.35:
            msg = strip_pl(msg)
        if r.random() < 0.15:
            msg = ' '.join(typo(w, r) if r.random() < 0.1 else w for w in msg.split(' '))
        if r.random() < 0.3:
            msg = msg[0].upper() + msg[1:]
        return with_scene(plan, msg), prog


if __name__ == '__main__':
    g = EditGen(int(sys.argv[1]) if len(sys.argv) > 1 else 1)
    for _ in range(int(sys.argv[2]) if len(sys.argv) > 2 else 20):
        t, p = g.example(); print(t, '\n   ->', ' '.join(p).replace(' ch:', '').replace('ch:', ''))
