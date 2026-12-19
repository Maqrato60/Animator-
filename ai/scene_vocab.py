"""Words and phrases for the scene-language training data (PL, EN, FR, DE).

Phrase notation: words with a leading '*' carry the phrase's tag, the other words
are filler (tag O). A phrase without any '*' tags every word.
Text is normalised before use (lower case, no diacritics), so forms may be
written with or without Polish/French/German accents.
"""

OBJECTS = {
    'ball': {'pl': ['pilka', 'pilke', 'pilki', 'pilka', 'pileczka', 'pileczke', 'pileczki', 'kula', 'kule', 'kulka', 'kulke', 'balon', 'balonik', 'pilek'],
             'en': ['ball', 'balls', 'ballon', 'balloon', 'sphere'],
             'fr': ['balle', 'balles', 'ballon', 'ballons', 'boule'],
             'de': ['ball', 'balle', 'baelle', 'kugel', 'ballon']},
    'box': {'pl': ['pudelko', 'pudlo', 'kwadrat', 'kwadratu', 'kwadracik', 'skrzynka', 'skrzynke', 'kostka', 'kostke', 'klocek', 'szescian', 'prostokat', 'pudelka'],
            'en': ['box', 'boxes', 'square', 'cube', 'crate', 'block', 'rectangle'],
            'fr': ['boite', 'carre', 'cube', 'caisse', 'bloc', 'rectangle'],
            'de': ['box', 'kiste', 'wuerfel', 'quadrat', 'block', 'schachtel', 'rechteck']},
    'star': {'pl': ['gwiazda', 'gwiazde', 'gwiazdka', 'gwiazdke', 'gwiazdy', 'gwiazdek'],
             'en': ['star', 'stars'], 'fr': ['etoile', 'etoiles'], 'de': ['stern', 'sterne', 'sternchen']},
    'triangle': {'pl': ['trojkat', 'trojkata', 'trojkaty', 'trojkacik'], 'en': ['triangle', 'triangles'],
                 'fr': ['triangle', 'triangles'], 'de': ['dreieck', 'dreiecke']},
    'heart': {'pl': ['serce', 'serduszko', 'serca', 'serduszka'], 'en': ['heart', 'hearts'],
              'fr': ['coeur', 'coeurs'], 'de': ['herz', 'herzen', 'herzchen']},
    'text': {'pl': ['napis', 'napisu', 'tekst', 'tekstu', 'tytul', 'slowo'], 'en': ['text', 'title', 'label', 'word', 'caption'],
             'fr': ['texte', 'titre', 'mot'], 'de': ['text', 'schrift', 'titel', 'wort']},
    'character': {'pl': ['ludzik', 'ludzika', 'czlowiek', 'czlowieka', 'postac', 'chlopak', 'chlopaka', 'dziewczyna', 'dziewczyne', 'pan', 'pana', 'facet', 'faceta', 'ludzikiem', 'osoba', 'osobe', 'gosc', 'goscia'],
                  'en': ['man', 'person', 'guy', 'character', 'boy', 'girl', 'stickman', 'human', 'dude', 'woman', 'kid'],
                  'fr': ['homme', 'personnage', 'garcon', 'fille', 'bonhomme', 'personne', 'femme'],
                  'de': ['mann', 'person', 'figur', 'junge', 'maedchen', 'maennchen', 'frau', 'kerl']},
    'car': {'pl': ['auto', 'samochod', 'samochodzik', 'autko', 'samochodu', 'auta'], 'en': ['car', 'cars', 'auto', 'vehicle'],
            'fr': ['voiture', 'auto', 'voitures'], 'de': ['auto', 'wagen', 'autos']},
    'tree': {'pl': ['drzewo', 'drzewko', 'drzewa', 'choinka', 'choinke'], 'en': ['tree', 'trees'],
             'fr': ['arbre', 'arbres', 'sapin'], 'de': ['baum', 'baeume', 'tanne']},
    'sun': {'pl': ['slonce', 'sloneczko'], 'en': ['sun'], 'fr': ['soleil'], 'de': ['sonne']},
    'cloud': {'pl': ['chmura', 'chmure', 'chmurka', 'chmurke', 'chmury', 'oblok'], 'en': ['cloud', 'clouds'],
              'fr': ['nuage', 'nuages'], 'de': ['wolke', 'wolken']},
    'bird': {'pl': ['ptak', 'ptaka', 'ptaszek', 'ptaszka', 'ptaki', 'wrobel', 'mewa', 'mewe'], 'en': ['bird', 'birds', 'seagull'],
             'fr': ['oiseau', 'oiseaux', 'mouette'], 'de': ['vogel', 'voegel', 'moewe']},
    'fish': {'pl': ['ryba', 'rybe', 'rybka', 'rybke', 'ryby', 'rybki'], 'en': ['fish', 'fishes', 'goldfish'],
             'fr': ['poisson', 'poissons'], 'de': ['fisch', 'fische', 'goldfisch']},
}

BACKGROUNDS = {
    'sky': {'pl': ['na tle *nieba', 'na *niebie', 'z *niebem', '*niebo', 'na tle *nieba w tle'], 'en': ['in the *sky', 'with a *sky', '*sky *background', 'against the *sky'],
            'fr': ['dans le *ciel', 'avec le *ciel', 'sur fond de *ciel'], 'de': ['am *himmel', 'mit *himmel', 'vor dem *himmel']},
    'grass': {'pl': ['na *trawie', 'na *lace', 'z *trawa', 'na *polu', 'na *trawniku'], 'en': ['on the *grass', 'in a *meadow', 'on a *field', 'with *grass'],
              'fr': ['sur *l herbe', 'dans une *prairie', 'dans un *champ'], 'de': ['auf dem *gras', 'auf der *wiese', 'auf einem *feld']},
    'night': {'pl': ['*noca', 'w *nocy', 'w *nocy na niebie', 'na tle *nocy', '*nocne *niebo'], 'en': ['at *night', 'in the *night', '*night *sky', 'with a *night *background'],
              'fr': ['la *nuit', 'de *nuit', 'dans la *nuit'], 'de': ['in der *nacht', 'bei *nacht', '*nachts', '*nachthimmel']},
    'sunset': {'pl': ['o *zachodzie *slonca', 'na tle *zachodu *slonca', 'z *zachodem *slonca', 'o *zmierzchu'], 'en': ['at *sunset', 'with a *sunset', 'during *sunset', 'at *dusk'],
               'fr': ['au *coucher *de *soleil', 'avec un *coucher *de *soleil', 'au *crepuscule'], 'de': ['bei *sonnenuntergang', 'im *abendrot', 'mit *sonnenuntergang']},
    'sea': {'pl': ['nad *morzem', 'w *morzu', 'na *morzu', 'w *oceanie', 'na *plazy', 'pod *woda', 'w *wodzie'], 'en': ['by the *sea', 'in the *sea', 'in the *ocean', 'on the *beach', 'under *water', 'in the *water'],
            'fr': ['a la *mer', 'dans la *mer', 'dans l *ocean', 'sur la *plage', 'sous l *eau'], 'de': ['am *meer', 'im *meer', 'im *ozean', 'am *strand', 'unter *wasser']},
    'space': {'pl': ['w *kosmosie', 'w *kosmos', 'w *przestrzeni *kosmicznej', 'na tle *kosmosu', 'wsrod *gwiazd'], 'en': ['in *space', 'in outer *space', 'with a *space *background', 'in the *galaxy'],
              'fr': ['dans *l *espace', 'dans le *cosmos', 'dans la *galaxie'], 'de': ['im *weltraum', 'im *all', 'im *kosmos']},
    'city': {'pl': ['po *ulicy', 'po *miescie', 'przez *miasto', 'ulica', 'w *miescie', 'na *ulicy', 'na tle *miasta', 'na *drodze'], 'en': ['through the *city', 'down the *street', 'in the *city', 'in a *town', 'on the *street', 'on the *road'],
             'fr': ['en *ville', 'dans la *ville', 'dans la *rue', 'sur la *route'], 'de': ['in der *stadt', 'auf der *strasse']},
    'room': {'pl': ['w *pokoju', 'w *domu', 'w *pokoj', 'w *kuchni', 'w *salonie'], 'en': ['in a *room', 'in the *house', 'indoors', 'in the *kitchen', 'in the *living *room'],
             'fr': ['dans une *chambre', 'dans la *maison', 'dans la *cuisine', 'dans le *salon'], 'de': ['im *zimmer', 'im *haus', 'in der *kueche', 'im *wohnzimmer']},
}
BG_GENERIC = {'pl': ['z *tlem', 'z *tlem', 'na *tle', 'i *tlo', 'z *tlem w tle', 'dodaj *tlo', 'z ladnym *tlem', 'i jakies *tlo'],
              'en': ['with a *background', 'with *background', 'and a *background', 'with a nice *backdrop', 'on a *background'],
              'fr': ['avec un *fond', 'avec un *arriere-plan', 'et un *fond', 'sur un *fond'],
              'de': ['mit *hintergrund', 'mit einem *hintergrund', 'und einem *hintergrund', 'vor einem *hintergrund']}

COLORS = {
    'red': ('#e63946', {'pl': ['czerwon'], 'en': ['red'], 'fr': ['rouge', 'rouges'], 'de': ['rot']}),
    'blue': ('#3a86ff', {'pl': ['niebiesk', 'granatow'], 'en': ['blue', 'navy'], 'fr': ['bleu', 'bleue', 'bleus'], 'de': ['blau']}),
    'green': ('#2a9d8f', {'pl': ['zielon'], 'en': ['green'], 'fr': ['vert', 'verte'], 'de': ['gruen']}),
    'yellow': ('#ffd60a', {'pl': ['zolt'], 'en': ['yellow'], 'fr': ['jaune', 'jaunes'], 'de': ['gelb']}),
    'orange': ('#fb8500', {'pl': ['pomaranczow'], 'en': ['orange'], 'fr': ['orange'], 'de': ['orange', 'orangen']}),
    'purple': ('#8338ec', {'pl': ['fioletow'], 'en': ['purple', 'violet'], 'fr': ['violet', 'violette', 'mauve'], 'de': ['lila', 'violett']}),
    'pink': ('#ff70a6', {'pl': ['rozow'], 'en': ['pink'], 'fr': ['rose', 'roses'], 'de': ['rosa', 'pink']}),
    'black': ('#1d1d1f', {'pl': ['czarn'], 'en': ['black'], 'fr': ['noir', 'noire'], 'de': ['schwarz']}),
    'white': ('#f8f9fa', {'pl': ['bial', 'biel'], 'en': ['white'], 'fr': ['blanc', 'blanche'], 'de': ['weiss']}),
    'gray': ('#8d99ae', {'pl': ['szar'], 'en': ['gray', 'grey'], 'fr': ['gris', 'grise'], 'de': ['grau']}),
    'brown': ('#8b5e34', {'pl': ['brazow'], 'en': ['brown'], 'fr': ['marron', 'brun', 'brune'], 'de': ['braun']}),
    'gold': ('#e9c46a', {'pl': ['zlot'], 'en': ['gold', 'golden'], 'fr': ['dore', 'doree'], 'de': ['golden', 'gold']}),
}
PL_ADJ_END = ['y', 'a', 'e', 'a', 'ego', 'ej', 'ym', 'i', 'ymi']   # czerwon+y/a/e/ą/ego...
DE_ADJ_END = ['', 'e', 'en', 'er', 'es', 'em']
EXTRA_COLOR = {'white': {'pl': ['biala', 'bialy', 'biale', 'bialego']}}  # "bial" + y works too

SIZES = {
    'small': {'pl': ['mal', 'malutk', 'malenk', 'drobn'], 'en': ['small', 'little', 'tiny', 'mini'], 'fr': ['petit', 'petite', 'minuscule'], 'de': ['klein', 'winzig']},
    'medium': {'pl': ['sredni', 'srednia', 'srednie', 'sredniej'], 'en': ['medium', 'normal', 'average'], 'fr': ['moyen', 'moyenne'], 'de': ['mittel', 'mittlere', 'mittleren', 'mittelgross']},
    'big': {'pl': ['duz', 'wielk', 'ogromn', 'olbrzymi'], 'en': ['big', 'large', 'huge', 'giant', 'enormous'], 'fr': ['grand', 'grande', 'gros', 'grosse', 'enorme', 'geant'], 'de': ['gross', 'riesig', 'riesen', 'dick']},
}
PL_STEMS_ADJ = True  # PL/DE entries above are stems that take endings

# Motion phrases: verb forms (imperative, 3rd person, participles, infinitive, noun).
MOTIONS = {
    'bounce': {'pl': ['*odbija sie', '*odbijajaca sie', '*odbijajaca sie', '*odbijajace sie', '*odbija', '*odbijac sie', '*kozluje', '*odbijanie', '*odbijajacej sie', '*sprezynuje', '*podbija sie'],
               'en': ['*bounces', '*bounce', '*bouncing', '*bouncy', '*bounced', '*bounces around'],
               'fr': ['*rebondit', '*rebondir', '*rebondissante', '*rebondissant', '*rebondissent'], 'de': ['*hupft', '*huepft', '*prallt ab', '*abprallen', '*huepfend', '*springt auf und ab', '*titscht']},
    'move': {'pl': ['*pelza', '*czolga sie', '*sunie po ziemi', '*plynie po', '*porusza sie', '*przesuwa sie', '*jedzie', '*rusza sie', '*sunie', '*przemieszcza sie', '*jada', '*jezdzi', '*przejezdza', '*przesun'],
             'en': ['*crawls', '*slithers', '*creeps', '*moves', '*move', '*moving', '*slides', '*drives', '*goes', '*travels', '*driving', '*slide'],
             'fr': ['*rampe', '*bouge', '*se *deplace', '*glisse', '*avance'], 'de': ['*kriecht', '*krabbelt', '*bewegt sich', '*faehrt', '*gleitet', '*fahrt', '*rutscht']},
    'fall': {'pl': ['*spada', '*spadajaca', '*spadajacy', '*upada', '*opada', '*spadnie', '*spadaja'],
             'en': ['*falls', '*fall', '*falling', '*drops', '*drop', '*falls down'], 'fr': ['*tombe', '*tomber', '*tombant', '*tombent', '*chute'], 'de': ['*faellt', '*fallen', '*fallend', '*stuerzt']},
    'jump': {'pl': ['*skacze', '*skakac', '*skaczacy', '*skaczaca', '*podskakuje', '*skok', '*skoczy', '*skacz', '*wyskakuje', '*skocz'],
             'en': ['*jumps', '*jump', '*jumping', '*hops', '*hop', '*leaps', '*leap'], 'fr': ['*saute', '*sauter', '*sautant', '*bondit'], 'de': ['*springt', '*springen', '*springend', '*hopst']},
    'spin': {'pl': ['*kreci sie', '*obraca sie', '*wiruje', '*obraca', '*krecaca sie', '*obracajaca sie', '*obrot', '*kreci', '*wirujaca'],
             'en': ['*spins', '*spin', '*spinning', '*rotates', '*rotate', '*rotating', '*turns around', '*twirls'], 'fr': ['*tourne', '*tourner', '*tournant', '*pivote', '*tournoie'], 'de': ['*dreht sich', '*drehen', '*rotiert', '*kreiselt']},
    'grow': {'pl': ['*rosnie', '*rosnaca', '*powieksza sie', '*urosnie', '*robi sie *wieksza', '*robi sie *wiekszy'],
             'en': ['*grows', '*grow', '*growing', '*gets *bigger', '*expands', '*scales up'], 'fr': ['*grandit', '*grossit', '*grandir', '*s *agrandit'], 'de': ['*waechst', '*wachsen', '*wird *groesser', '*vergroessert sich']},
    'shrink': {'pl': ['*maleje', '*zmniejsza sie', '*kurczy sie', '*robi sie *mniejsza', '*robi sie *mniejszy', '*malejaca'],
               'en': ['*shrinks', '*shrink', '*shrinking', '*gets *smaller', '*scales down'], 'fr': ['*retrecit', '*diminue', '*rapetisse'], 'de': ['*schrumpft', '*schrumpfen', '*wird *kleiner']},
    'pulse': {'pl': ['*pulsuje', '*pulsujaca', '*pulsujace', '*bije', '*miga', '*migajaca', '*mruga'],
              'en': ['*pulses', '*pulse', '*pulsing', '*beats', '*beating', '*throbs', '*blinks', '*twinkles'], 'fr': ['*pulse', '*bat', '*battant', '*clignote', '*scintille'], 'de': ['*pulsiert', '*schlaegt', '*pocht', '*blinkt', '*funkelt']},
    'fade_in': {'pl': ['*pojawia sie', '*pojawiajaca sie', '*wylania sie', '*pojawi sie', '*wjezdza'],
                'en': ['*appears', '*appear', '*fades in', '*fade in', '*shows up', '*pops up'], 'fr': ['*apparait', '*apparaitre', '*surgit'], 'de': ['*erscheint', '*taucht auf', '*blendet ein']},
    'fade_out': {'pl': ['*znika', '*znikajaca', '*zanika', '*zniknie', '*rozplywa sie', '*wygasa'],
                 'en': ['*disappears', '*disappear', '*vanishes', '*fades out', '*fade out', '*fades away'], 'fr': ['*disparait', '*disparaitre', '*s *efface'], 'de': ['*verschwindet', '*verblasst', '*blendet aus']},
    'swing': {'pl': ['*kolysze sie', '*husta sie', '*buja sie', '*waha sie', '*kolyszaca sie', '*bujajace sie', '*chwieje sie'],
              'en': ['*swings', '*swing', '*sways', '*rocks', '*swaying', '*rocking'], 'fr': ['*se *balance', '*balance', '*oscille'], 'de': ['*schaukelt', '*schwingt', '*pendelt', '*wiegt sich']},
    'orbit': {'pl': ['*krazy', '*okraza', '*kreci sie wokol', '*lata *dookola', '*krazaca', '*orbituje'],
              'en': ['*orbits', '*orbit', '*circles', '*goes around', '*circling'], 'fr': ['*tourne *autour', '*orbite', '*fait des cercles'], 'de': ['*kreist', '*umkreist', '*kreisen']},
    'shake': {'pl': ['*trzesie sie', '*drzy', '*wibruje', '*trzesaca sie', '*telepie sie'],
              'en': ['*shakes', '*shake', '*shaking', '*trembles', '*wobbles', '*vibrates', '*jiggles'], 'fr': ['*tremble', '*secoue', '*vibre', '*tremblant'], 'de': ['*zittert', '*wackelt', '*schuettelt sich', '*vibriert']},
    'float': {'pl': ['*unosi sie', '*plywa', '*dryfuje', '*szybuje', '*unoszaca sie', '*plynie', '*lewituje'],
              'en': ['*floats', '*float', '*floating', '*hovers', '*drifts', '*swims', '*swimming'], 'fr': ['*flotte', '*flotter', '*nage', '*plane', '*derive'], 'de': ['*schwebt', '*treibt', '*schwimmt', '*schweben']},
    'roll': {'pl': ['*toczy sie', '*turla sie', '*toczaca sie', '*toczy', '*kula sie'],
             'en': ['*rolls', '*roll', '*rolling', '*tumbles'], 'fr': ['*roule', '*rouler', '*roulant', '*degringole'], 'de': ['*rollt', '*rollen', '*kullert', '*rollend']},
    'fly': {'pl': ['*leci', '*lata', '*frunie', '*fruwa', '*latajacy', '*latajaca', '*poleci', '*odlatuje'],
            'en': ['*flies', '*fly', '*flying', '*soars', '*flaps'], 'fr': ['*vole', '*voler', '*volant', '*s *envole'], 'de': ['*fliegt', '*fliegen', '*fliegend', '*flattert']},
    'walk': {'pl': ['*czlapie', '*drepcze', '*skrada sie', '*spaceruje sobie', '*idzie', '*chodzi', '*spaceruje', '*maszeruje', '*isc', '*idacy', '*przechodzi', '*kroczy'],
             'en': ['*waddles', '*sneaks', '*wanders', '*walks', '*walk', '*walking', '*strolls', '*marches', '*steps'], 'fr': ['*se *dandine', '*marche', '*marcher', '*se *promene', '*avance a pied'], 'de': ['*watschelt', '*schleicht', '*geht', '*gehen', '*spaziert', '*marschiert', '*laeuft langsam']},
    'run': {'pl': ['*galopuje', '*cwaluje', '*klusuje', '*biegnie', '*biega', '*biec', '*biegnacy', '*bieg', '*ucieka', '*sprintuje', '*pedzi'],
            'en': ['*gallops', '*trots', '*runs', '*run', '*running', '*sprints', '*jogs', '*races', '*dashes'], 'fr': ['*galope', '*trotte', '*court', '*courir', '*courant', '*sprinte'], 'de': ['*galoppiert', '*trabt', '*rennt', '*laeuft', '*rennen', '*sprintet', '*joggt']},
    'wave': {'pl': ['*macha', '*pomacha', '*machajacy', '*pomachaj', '*macha reka', '*wita sie'],
             'en': ['*waves', '*wave', '*waving', '*waves hello', '*says hi'], 'fr': ['*salue', '*fait *coucou', '*agite la main'], 'de': ['*winkt', '*winken', '*gruesst']},
    'kick': {'pl': ['*kopie', '*kopnie', '*kopnij', '*kopniak', '*kopac'], 'en': ['*kicks', '*kick', '*kicking'],
             'fr': ['donne un coup de *pied', '*shoote', '*botte'], 'de': ['*tritt', '*kickt', '*treten']},
    'punch': {'pl': ['*uderza', '*boksuje', '*bije piescia', '*uderz', '*cios', '*walczy'], 'en': ['*punches', '*punch', '*punching', '*boxes', '*fights', '*hits'],
              'fr': ['*frappe', '*boxe', 'donne un coup de *poing', '*se *bat'], 'de': ['*schlaegt zu', '*boxt', '*kaempft', '*boxen']},
    'squat': {'pl': ['*kuca', '*robi *przysiad', '*przysiada', '*przykuca', '*przysiady'], 'en': ['*squats', '*squat', '*crouches', '*crouch', '*ducks'],
              'fr': ['*s *accroupit', '*accroupi', '*fait des *squats'], 'de': ['*hockt sich', '*geht in die *hocke', '*kniebeuge', '*duckt sich']},
    'bow': {'pl': ['*klania sie', '*uklon', '*sklada *uklon', '*uklonic sie', '*klaniajacy sie'], 'en': ['*bows', '*bow', '*bowing', '*takes a *bow'],
            'fr': ['*s *incline', '*revérence', '*fait une *reverence'], 'de': ['*verbeugt sich', '*verbeugen', '*verneigt sich']},
    'cheer': {'pl': ['*cieszy sie', '*wiwatuje', '*raduje sie', '*swietuje', '*skacze z radosci', '*cieszacy sie'], 'en': ['*cheers', '*cheer', '*celebrates', '*celebrating', '*rejoices'],
              'fr': ['*celebre', '*applaudit', '*fete', '*se *rejouit'], 'de': ['*jubelt', '*feiert', '*freut sich', '*jubeln']},
    'dance': {'pl': ['*tanczy', '*tanczacy', '*tanczaca', '*taniec', '*tanczyc', '*plasa'], 'en': ['*dances', '*dance', '*dancing', '*grooves'],
              'fr': ['*danse', '*danser', '*dansant'], 'de': ['*tanzt', '*tanzen', '*tanzend']},
    'idle': {'pl': ['*stoi', '*czeka', '*odpoczywa', '*stoi w miejscu', '*nic nie robi'], 'en': ['*stands', '*stand', '*waits', '*idle', '*standing still', '*rests'],
             'fr': ['*attend', '*reste', '*debout', '*se *repose'], 'de': ['*steht', '*wartet', '*ruht', '*steht still']},
}
HUMAN_ONLY = {'walk', 'run', 'wave', 'kick', 'punch', 'squat', 'bow', 'cheer', 'dance', 'idle'}

DIRS = {
    'left': {'pl': ['w *lewo', 'na *lewo', 'w *lewa strone', 'do *lewej'], 'en': ['*left', 'to the *left', '*leftwards'], 'fr': ['a *gauche', 'vers la *gauche'], 'de': ['nach *links', '*links']},
    'right': {'pl': ['w *prawo', 'na *prawo', 'w *prawa strone', 'do *prawej'], 'en': ['*right', 'to the *right', '*rightwards'], 'fr': ['a *droite', 'vers la *droite'], 'de': ['nach *rechts', '*rechts']},
    'up': {'pl': ['w *gore', 'do *gory', 'ku *gorze', 'na *gore'], 'en': ['*up', '*upwards', '*upward'], 'fr': ['vers le *haut', 'en *haut', '*monte'], 'de': ['nach *oben', '*hoch', '*aufwaerts']},
    'down': {'pl': ['w *dol', 'na *dol', 'ku *dolowi', 'do *dolu'], 'en': ['*down', '*downwards', '*downward'], 'fr': ['vers le *bas', 'en *bas', '*descend'], 'de': ['nach *unten', '*runter', '*abwaerts']},
}
SPEEDS = {
    'fast': {'pl': ['*szybko', '*szybciutko', '*predko', '*blyskawicznie', 'bardzo *szybko', '*szybka', '*szybki'], 'en': ['*fast', '*quickly', '*quick', 'really *fast', '*rapidly'],
             'fr': ['*vite', '*rapidement', 'tres *vite', '*rapide'], 'de': ['*schnell', 'sehr *schnell', '*zuegig', '*flott']},
    'slow': {'pl': ['*wolno', '*powoli', '*wolniutko', 'bardzo *powoli', '*wolna', '*powolny', '*leniwie'], 'en': ['*slowly', '*slow', 'very *slowly', '*gently'],
             'fr': ['*lentement', '*doucement', '*lent', 'tres *lentement'], 'de': ['*langsam', 'sehr *langsam', '*gemaechlich']},
}
HEIGHTS = {
    'high': {'pl': ['*wysoko', 'bardzo *wysoko', '*wysoka', '*wysoki'], 'en': ['*high', '*higher', 'really *high'], 'fr': ['tres *haut', '*hauts'], 'de': ['ganz *hoch', 'sehr *hoch']},
    'low': {'pl': ['*nisko', '*niziutko', '*niska'], 'en': ['*low', '*lower'], 'fr': ['*bas', 'tout *bas'], 'de': ['*niedrig', 'ganz *tief']},
}
NUMBERS = {
    1: {'pl': ['jeden', 'jedna', 'jedno', 'jedna'], 'en': ['one', 'a single'], 'fr': ['un', 'une'], 'de': ['ein', 'eine', 'einen', 'eins']},
    2: {'pl': ['dwa', 'dwie', 'dwoch', 'dwoje'], 'en': ['two'], 'fr': ['deux'], 'de': ['zwei']},
    3: {'pl': ['trzy', 'trzech', 'troje'], 'en': ['three'], 'fr': ['trois'], 'de': ['drei']},
    4: {'pl': ['cztery', 'czterech'], 'en': ['four'], 'fr': ['quatre'], 'de': ['vier']},
    5: {'pl': ['piec', 'pieciu'], 'en': ['five'], 'fr': ['cinq'], 'de': ['fuenf']},
    6: {'pl': ['szesc'], 'en': ['six'], 'fr': ['six'], 'de': ['sechs']},
    7: {'pl': ['siedem'], 'en': ['seven'], 'fr': ['sept'], 'de': ['sieben']},
    8: {'pl': ['osiem'], 'en': ['eight'], 'fr': ['huit'], 'de': ['acht']},
    9: {'pl': ['dziewiec'], 'en': ['nine'], 'fr': ['neuf'], 'de': ['neun']},
    10: {'pl': ['dziesiec'], 'en': ['ten'], 'fr': ['dix'], 'de': ['zehn']},
}
TIMES_WORD = {'pl': ['razy', 'raz'], 'en': ['times'], 'fr': ['fois'], 'de': ['mal']}
TWICE = {'pl': ['dwukrotnie'], 'en': ['twice'], 'fr': [], 'de': ['zweimal']}
THRICE = {'pl': ['trzykrotnie'], 'en': ['thrice'], 'fr': [], 'de': ['dreimal']}
THEN = {'pl': ['potem', 'nastepnie', 'pozniej', 'a potem', 'i potem', 'a nastepnie', 'po czym', 'a na koniec'],
        'en': ['then', 'and then', 'after that', 'afterwards', 'next', 'finally'],
        'fr': ['puis', 'ensuite', 'et puis', 'apres', 'enfin'], 'de': ['dann', 'danach', 'und dann', 'anschliessend', 'zum schluss']}
AND = {'pl': ['i', 'oraz', 'a', 'a takze'], 'en': ['and', 'plus', 'also'], 'fr': ['et', 'avec'], 'de': ['und', 'sowie', 'mit']}
PREFIX = {'pl': ['zrob mi', 'zrob', 'stworz', 'narysuj', 'pokaz', 'chce', 'chcialbym', 'daj', 'animuj', 'zanimuj', 'niech', 'prosze zrob', 'zrob animacje gdzie', 'animacja', 'dodaj', 'wygeneruj', 'zrob mi animacje z', 'niech bedzie', ''],
          'en': ['make', 'make me', 'create', 'show', 'draw', 'i want', 'animate', 'please make', 'give me', 'add', 'an animation of', 'generate', 'let', ''],
          'fr': ['fais', 'fais moi', 'cree', 'montre', 'dessine', 'je veux', 'anime', 'ajoute', 'une animation avec', ''],
          'de': ['mach', 'mach mir', 'erstelle', 'zeig', 'zeichne', 'ich will', 'animiere', 'fuege hinzu', 'eine animation mit', '']}
ARTICLES = {'pl': [''], 'en': ['a', 'the', 'an', ''], 'fr': ['un', 'une', 'le', 'la', 'les', 'des', ''], 'de': ['ein', 'eine', 'einen', 'der', 'die', 'das', 'den', '']}
FILLER = {'pl': ['przed', 'przez', 'za', 'obok', 'nad', 'pod', 'wokol', 'przy', 'na wietrze', 'sobie', 'sie', 'ktora', 'ktory', 'ktore', 'jest', 'bardzo', 'fajna', 'fajny', 'ladna', 'ladny', 'taka', 'jakas', 'jakis', 'troche', 'tez', 'jeszcze', 'prosze', 'super', 'pieknie', 'no', 'to', 'w', 'na', 'z', 'po', 'do', 'od', 'ze', 'tak', 'zeby', 'aby', 'cala', 'scena', 'scenie', 'animacja', 'animacje', 'gdzie', 'tam'],
          'en': ['from', 'behind', 'past', 'near', 'over', 'under', 'in the wind', 'that', 'which', 'is', 'very', 'nice', 'cool', 'pretty', 'some', 'please', 'also', 'really', 'it', 'in', 'on', 'with', 'around', 'so', 'scene', 'animation', 'where', 'there', 'of', 'to', 'just'],
          'fr': ['qui', 'est', 'tres', 'joli', 'jolie', 'belle', 'beau', 'un', 'peu', 'aussi', 'svp', 's il te plait', 'dans', 'sur', 'avec', 'scene', 'animation', 'ou', 'la', 'de', 'du'],
          'de': ['der', 'die', 'das', 'ist', 'sehr', 'schoen', 'schoene', 'cool', 'bitte', 'auch', 'noch', 'in', 'auf', 'mit', 'szene', 'animation', 'wo', 'da', 'so', 'einfach']}
# Content words outside the scene language: the model must flag them as not understood.
UNKNOWN = {'pl': ['patrzy', 'siedzi', 'mysli', 'mowi', 'usmiecha', 'ryczy', 'szczeka', 'miauczy', 'muczy', 'rzy', 'gwizdze', 'krzyczy', 'pizza', 'kot', 'pies', 'krowa', 'smok', 'rakieta', 'robot', 'telefon', 'komputer', 'zamek', 'pociag', 'lody', 'ciasto', 'krolik', 'dinozaur', 'statek', 'motyl', 'lampa', 'krzeslo', 'banan', 'jablko', 'parasol', 'kapelusz', 'gitara', 'ksiazka', 'eksploduje', 'gotuje', 'spiewa', 'czyta', 'pisze', 'smieje', 'placze', 'pije', 'spi', 'gra', 'muzyka', 'ogien', 'deszcz', 'snieg', 'wybuch', 'zombie', 'potwor', 'ufo'],
           'en': ['watches', 'looks', 'sits', 'thinks', 'talks', 'smiles', 'roars', 'barks', 'meows', 'moos', 'shouts', 'pizza', 'cat', 'dog', 'cow', 'dragon', 'rocket', 'robot', 'phone', 'computer', 'castle', 'train', 'ice', 'cream', 'cake', 'rabbit', 'dinosaur', 'ship', 'butterfly', 'lamp', 'chair', 'banana', 'apple', 'umbrella', 'hat', 'guitar', 'book', 'explodes', 'cooks', 'sings', 'reads', 'writes', 'laughs', 'cries', 'eats', 'drinks', 'sleeps', 'plays', 'music', 'fire', 'rain', 'snow', 'explosion', 'zombie', 'monster', 'ufo'],
           'fr': ['regarde', 'assis', 'pense', 'parle', 'sourit', 'rugit', 'aboie', 'miaule', 'crie', 'pizza', 'chat', 'chien', 'vache', 'dragon', 'fusee', 'robot', 'telephone', 'ordinateur', 'chateau', 'train', 'glace', 'gateau', 'lapin', 'dinosaure', 'bateau', 'papillon', 'lampe', 'chaise', 'banane', 'pomme', 'parapluie', 'chapeau', 'guitare', 'livre', 'explose', 'cuisine', 'chante', 'lit', 'ecrit', 'rit', 'pleure', 'mange', 'boit', 'dort', 'joue', 'musique', 'feu', 'pluie', 'neige'],
           'de': ['schaut', 'sitzt', 'denkt', 'spricht', 'laechelt', 'bruellt', 'bellt', 'miaut', 'schreit', 'pizza', 'katze', 'hund', 'kuh', 'drache', 'rakete', 'roboter', 'telefon', 'computer', 'schloss', 'zug', 'eis', 'kuchen', 'hase', 'dinosaurier', 'schiff', 'schmetterling', 'lampe', 'stuhl', 'banane', 'apfel', 'regenschirm', 'hut', 'gitarre', 'buch', 'explodiert', 'kocht', 'singt', 'liest', 'schreibt', 'lacht', 'weint', 'isst', 'trinkt', 'schlaeft', 'spielt', 'musik', 'feuer', 'regen', 'schnee']}
TEXT_SAMPLES = ['hello', 'czesc', 'witaj', 'bonjour', 'hallo', 'wow', 'animator', 'super', 'koniec', 'start', 'game', 'over', 'mietek', 'hej', 'sale', 'promo', 'happy', 'birthday', 'sto', 'lat', 'ok', 'yes', 'nie', 'tak', 'boom', 'goal', 'gol', 'win', 'level', 'up']
