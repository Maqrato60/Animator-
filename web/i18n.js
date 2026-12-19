// Interface languages: English, Polski, Français, Deutsch.
// HTML marks text with data-i18n (text), data-i18n-title, data-i18n-aria; scripts call I18N.t(key, vars).
{
  const S = {
    en: {
      "att.foreR": "Front hand", "att.foreL": "Back hand", "att.head": "Head", "att.spine": "Chest", "att.hips": "Hips", "att.footR": "Front foot", "att.footL": "Back foot",
      "parent": "Attach to", "parentNone": "Nothing (free)",
      "dsSummary": "All keys", "dope": "Dope Sheet", "graph": "Graph", "graphHint": "Select an object to see its motion curves", "graphNoKeys": "This object has no keys yet", "dsBlocked": "Keys cannot land on other keys or outside the animation", "modal.move": "Move (G)", "modal.rot": "Rotate (R)", "modal.scale": "Scale (S)", "modalHelp": "X/Y lock axis · click or Enter to confirm · Esc to cancel", "graphT": "Switch between Dope Sheet (keys) and Graph Editor (curves) · Tab", "graphBtn": "Curves", "zOut": "Zoom out", "zFit": "Fit to view (Shift+Home)", "zIn": "Zoom in",
      upBg: 'Downloading in the background. You can keep working.', upReady: 'Update {v} is ready', upReadySub: 'Restart Animator to finish. It takes a few seconds.', upRestartNow: 'Restart now', upInstalling: 'Installing the update…', upDlFail: 'Could not download the update', upRetry: 'Try again',
      layers: "Objects", addObj: "+ Add", objUp: "Bring forward", objDown: "Send backward", objDup: "Duplicate", objDel: "Delete object", objProps: "Object", objName: "Object name", pRot: "Rotation", pW: "Width %", pH: "Height %", pOp: "Opacity %", keyNote: "Diamond: add or remove a key for that property on this frame.", pColor: "Colour", front: "In front", behind: "Behind", pText: "Text", pickImg: "Choose picture…", motion: "Ready-made motion", apply: "Add", motionNote: "Adds keys from this frame on. You can change every key afterwards.", clearAnim: "Remove animation", bgKind: "Background", hide: "Show or hide", character: "Character", keyAdd: "Add key on this frame", keyDel: "Remove key on this frame", aiTry: "Write anything you like, for example:", aiNone2: "Nothing I can animate was found. Name an object (ball, star, car, character…) or a background.", aiUnknown: "Did not understand: {w}", aiPh: "Write what should happen, e.g. a red ball bounces on a sky background", aiNote: "Runs on this device, without internet. Builds the objects and background and animates them. Every result is normal keys you can edit.", aiEx1: "A red ball bounces on a sky background", aiEx2: "The character walks, then jumps", aiEx3: "A yellow star spins in space", aiEx4: "A car drives right in the city", aiEx5: "Two fish swim left in the sea", "kind.ball": "Ball", "kind.box": "Box", "kind.star": "Star", "kind.triangle": "Triangle", "kind.heart": "Heart", "kind.text": "Text", "kind.image": "Picture", "kind.sun": "Sun", "kind.cloud": "Cloud", "kind.tree": "Tree", "kind.car": "Car", "kind.bird": "Bird", "kind.fish": "Fish", "kindSub.ball": "Bounces nicely", "kindSub.box": "Square block", "kindSub.star": "Five points", "kindSub.triangle": "Three corners", "kindSub.heart": "For love", "kindSub.text": "Your words", "kindSub.image": "From your device", "kindSub.sun": "Bright", "kindSub.cloud": "Fluffy", "kindSub.tree": "Green", "kindSub.car": "On wheels", "kindSub.bird": "With wings", "kindSub.fish": "Swims", "mot.bounce": "Bounce", "mot.fall": "Fall", "mot.jump": "Jump", "mot.move": "Move", "mot.roll": "Roll", "mot.fly": "Fly / swim", "mot.spin": "Spin", "mot.swing": "Swing", "mot.shake": "Shake", "mot.float": "Float", "mot.pulse": "Pulse", "mot.grow": "Grow", "mot.shrink": "Shrink", "mot.fade_in": "Fade in", "mot.fade_out": "Fade out", "mot.orbit": "Circle around", "bg.plain": "Plain paper", "bg.sky": "Sky", "bg.grass": "Meadow", "bg.sunset": "Sunset", "bg.night": "Night", "bg.sea": "Sea", "bg.space": "Space", "bg.city": "City", "bg.room": "Room",
      ai: 'AI', aiT: 'Animate with the built-in AI', aiTitle: 'Animate with AI', aiWhere: 'Where to put it', aiReplace: 'Replace the animation', aiAdd: 'Add after the last key', aiStage: 'Stay on stage', aiStageT: 'Leave on the right and come back on the left',
      aiGo: 'Animate', aiThen: ', then ', 
      aiNone: 'No move found. Try: {w}.', aiLong: 'Too long. Use fewer moves (up to 600 frames).', aiMissing: 'The AI is not part of this version.',
      'move.idle': 'Stand', 'move.walk': 'Walk', 'move.run': 'Run', 'move.jump': 'Jump', 'move.wave': 'Wave', 'move.kick': 'Kick', 'move.punch': 'Punch', 'move.squat': 'Squat', 'move.bow': 'Bow', 'move.cheer': 'Cheer', 'move.dance': 'Dance',
      'mod.fast': 'Fast', 'mod.slow': 'Slow', 'mod.big': 'Big', 'mod.small': 'Small',
      undo: 'Undo (Ctrl+Z)', redo: 'Redo (Ctrl+Y)', file: 'File', export: 'Export', language: 'Language',
      stage: 'Animation stage: drag the dots to pose the character',
      first: 'First frame', prev: 'Previous frame', play: 'Play', pause: 'Pause', next: 'Next frame',
      addKey: '+ Key', addKeyT: 'Add keyframe (K)', delKey: 'Delete keyframe', keyL: 'Move keyframe one frame earlier', keyR: 'Move keyframe one frame later',
      onion: 'Onion', onionT: 'Onion skin: show the keys before and after', ik: 'IK', ikT: 'IK: drag a hand or foot and the elbow or knee follows',
      selPart: 'Selected part', hint: 'Drag a dot to bend a joint. Drag the square to move the whole body.', rot: 'Rotation in degrees',
      copyPose: 'Copy pose', pastePose: 'Paste pose', mirror: 'Mirror', mirrorT: 'Swap left and right limbs', reset: 'Reset', resetT: 'Back to the standing pose',
      inb: 'In-between (from this key to the next)', inbNote: 'AI: Natural uses the self-trained model.',
      scene: 'Scene', speed: 'Speed', fps: 'fps', length: 'Length', frames: 'frames', paper: 'Paper', loop: 'Loop', loopT: 'Blend the last key back into the first', on: 'On', off: 'Off',
      close: 'Close', keyframe: 'Keyframe', inbetween: 'In-between (editing adds a key)',
      'ease.linear': 'Linear', 'ease.smooth': 'Smooth (ease in and out)', 'ease.in': 'Ease in (speed up)', 'ease.out': 'Ease out (slow down)', 'ease.step': 'Hold (jump at next key)', 'ease.ai': 'AI in-between',
      gif: 'Animated GIF', gifSub: '{w}×{h}, loops', gifS: 'Small GIF', gifSSub: '{w}×{h}, for chats', vid: 'Video', vidSub: 'MP4 or WebM, 3 loops', bake: 'Pose data', bakeSub: 'Every frame as numbers',
      save: 'Save project', saveSub: 'As a .json file', open: 'Open project', openSub: 'Load a .json file', copy: 'Copy project JSON', copySub: 'To paste somewhere safe',
      sample: 'Load the walk cycle', sampleSub: 'Example animation', new: 'New project', newSub: 'Blank, standing pose',
      saved: 'Saved {f}.', savedTo: 'Saved to {f}', notSaved: 'Not saved. You can try again.', notSaved2: 'Not saved.', cantSave: 'Could not save: {e}', chooseWhere: 'Choose where to save it.', shared: 'Shared {f}.',
      hostNo: 'This app cannot save files here.', noSave: 'Saving is not available here.', longPress: ' Long-press the picture above to save it.',
      makingGif: 'Making GIF…', gifReady: 'GIF ready: {w}×{h}, {n} frames, {kb} KB.', saveGif: 'Save GIF', noVideo: 'This device cannot record video. Use GIF instead.',
      recording: 'Recording video in real time…', vidReady: 'Video ready ({ext}, {kb} KB).', saveAs: 'Save {ext}', bakeMsg: '{n} frames × {c} numbers.', projMsg: 'Project file. Save it, or copy it.',
      copyBtn: 'Copy', saveFile: 'Save file', copied: 'Copied.', copyHand: 'Select all and copy by hand.', notProject: 'That file is not an Animator project.', untitled: 'Untitled',
      'bone.hips': 'Body', 'bone.spine': 'Torso', 'bone.neck': 'Neck', 'bone.head': 'Head', 'bone.armL': 'Back upper arm', 'bone.foreL': 'Back forearm', 'bone.armR': 'Front upper arm', 'bone.foreR': 'Front forearm',
      'bone.thighL': 'Back thigh', 'bone.shinL': 'Back shin', 'bone.footL': 'Back foot', 'bone.thighR': 'Front thigh', 'bone.shinR': 'Front shin', 'bone.footR': 'Front foot',
      upChecking: 'Checking for updates…', upYouHave: 'You have Animator {v}', upAvail: 'Update available: {v}', upHave: 'You have {v}.', upLater: 'Later', upUpdate: 'Update',
      upToDate: 'Animator is up to date', upVersion: 'Version {v}', upFail: 'Could not check for updates', upNet: 'Check your internet connection.',
      upDownloading: 'Downloading Animator {v}', upRestart: 'The app restarts when the update is installed.', upFailed: 'Update failed', upPage: 'Open download page',
      upApk: 'Downloading update', upApkSub: 'When it finishes, open Animator.apk to install it.', upIos: 'Animator {v} is ready', upIosSub: 'Download the new .ipa and install it again with Sideloadly.'
    },
    pl: {
      "att.foreR": "Przednia dłoń", "att.foreL": "Tylna dłoń", "att.head": "Głowa", "att.spine": "Klatka", "att.hips": "Biodra", "att.footR": "Przednia stopa", "att.footL": "Tylna stopa",
      "parent": "Przyczep do", "parentNone": "Niczego (wolny)",
      "dsSummary": "Wszystkie klucze", "dope": "Dope Sheet", "graph": "Krzywe", "graphHint": "Wybierz obiekt, żeby zobaczyć krzywe ruchu", "graphNoKeys": "Ten obiekt nie ma jeszcze kluczy", "dsBlocked": "Klucze nie mogą wejść na inne klucze ani poza animację", "modal.move": "Przesuń (G)", "modal.rot": "Obróć (R)", "modal.scale": "Skaluj (S)", "modalHelp": "X/Y blokuje oś · kliknij albo Enter, żeby zatwierdzić · Esc anuluje", "graphT": "Przełącz Dope Sheet (klucze) i Graph Editor (krzywe) · Tab", "graphBtn": "Krzywe", "zOut": "Oddal", "zFit": "Dopasuj widok (Shift+Home)", "zIn": "Przybliż",
      upBg: 'Pobiera się w tle. Możesz dalej pracować.', upReady: 'Aktualizacja {v} jest gotowa', upReadySub: 'Uruchom Animatora ponownie, żeby ją dokończyć. To potrwa kilka sekund.', upRestartNow: 'Uruchom ponownie', upInstalling: 'Instaluję aktualizację…', upDlFail: 'Nie udało się pobrać aktualizacji', upRetry: 'Spróbuj ponownie',
      layers: "Obiekty", addObj: "+ Dodaj", objUp: "Przesuń do przodu", objDown: "Przesuń do tyłu", objDup: "Duplikuj", objDel: "Usuń obiekt", objProps: "Obiekt", objName: "Nazwa obiektu", pRot: "Obrót", pW: "Szerokość %", pH: "Wysokość %", pOp: "Krycie %", keyNote: "Romb: dodaj albo usuń klucz tej właściwości na tej klatce.", pColor: "Kolor", front: "Z przodu", behind: "Z tyłu", pText: "Tekst", pickImg: "Wybierz obrazek…", motion: "Gotowy ruch", apply: "Dodaj", motionNote: "Dodaje klucze od tej klatki. Każdy klucz możesz potem zmienić.", clearAnim: "Usuń animację", bgKind: "Tło", hide: "Pokaż lub ukryj", character: "Postać", keyAdd: "Dodaj klucz na tej klatce", keyDel: "Usuń klucz z tej klatki", aiTry: "Napisz, co chcesz, na przykład:", aiNone2: "Nie znalazłem nic do animowania. Napisz obiekt (piłka, gwiazda, auto, ludzik…) albo tło.", aiUnknown: "Nie zrozumiałem: {w}", aiPh: "Napisz, co ma się dziać, np. czerwona piłka odbija się na tle nieba", aiNote: "Działa na tym urządzeniu, bez internetu. Tworzy obiekty i tło, i je animuje. Wynik to zwykłe klucze, które możesz edytować.", aiEx1: "Czerwona piłka odbija się na tle nieba", aiEx2: "Ludzik idzie, potem skacze", aiEx3: "Żółta gwiazda kręci się w kosmosie", aiEx4: "Auto jedzie w prawo w mieście", aiEx5: "Dwie ryby płyną w lewo w morzu", "kind.ball": "Piłka", "kind.box": "Kostka", "kind.star": "Gwiazda", "kind.triangle": "Trójkąt", "kind.heart": "Serce", "kind.text": "Tekst", "kind.image": "Obrazek", "kind.sun": "Słońce", "kind.cloud": "Chmura", "kind.tree": "Drzewo", "kind.car": "Auto", "kind.bird": "Ptak", "kind.fish": "Ryba", "kindSub.ball": "Ładnie się odbija", "kindSub.box": "Kwadratowy klocek", "kindSub.star": "Pięć ramion", "kindSub.triangle": "Trzy rogi", "kindSub.heart": "Z miłością", "kindSub.text": "Twoje słowa", "kindSub.image": "Z Twojego urządzenia", "kindSub.sun": "Jasne", "kindSub.cloud": "Puszysta", "kindSub.tree": "Zielone", "kindSub.car": "Na kołach", "kindSub.bird": "Ze skrzydłami", "kindSub.fish": "Pływa", "mot.bounce": "Odbijanie", "mot.fall": "Spadanie", "mot.jump": "Skok", "mot.move": "Przesuń", "mot.roll": "Toczenie", "mot.fly": "Lot / pływanie", "mot.spin": "Obrót", "mot.swing": "Bujanie", "mot.shake": "Trzęsienie", "mot.float": "Unoszenie", "mot.pulse": "Pulsowanie", "mot.grow": "Rośnięcie", "mot.shrink": "Kurczenie", "mot.fade_in": "Pojawienie", "mot.fade_out": "Znikanie", "mot.orbit": "Krążenie", "bg.plain": "Zwykły papier", "bg.sky": "Niebo", "bg.grass": "Łąka", "bg.sunset": "Zachód słońca", "bg.night": "Noc", "bg.sea": "Morze", "bg.space": "Kosmos", "bg.city": "Miasto", "bg.room": "Pokój",
      ai: 'AI', aiT: 'Animuj wbudowanym AI', aiTitle: 'Animuj z AI', aiWhere: 'Gdzie wstawić', aiReplace: 'Zastąp animację', aiAdd: 'Dodaj po ostatnim kluczu', aiStage: 'Zostań na scenie', aiStageT: 'Wychodzi z prawej i wraca z lewej',
      aiGo: 'Animuj', aiThen: ', potem ', 
      aiNone: 'Nie rozpoznano ruchu. Spróbuj: {w}.', aiLong: 'Za długie. Użyj mniej ruchów (do 600 klatek).', aiMissing: 'Ta wersja nie ma AI.',
      'move.idle': 'Stój', 'move.walk': 'Idź', 'move.run': 'Biegnij', 'move.jump': 'Skacz', 'move.wave': 'Machaj', 'move.kick': 'Kopnij', 'move.punch': 'Uderz', 'move.squat': 'Przysiad', 'move.bow': 'Ukłoń', 'move.cheer': 'Ciesz', 'move.dance': 'Tańcz',
      'mod.fast': 'Szybko', 'mod.slow': 'Wolno', 'mod.big': 'Mocno', 'mod.small': 'Lekko',
      undo: 'Cofnij (Ctrl+Z)', redo: 'Ponów (Ctrl+Y)', file: 'Plik', export: 'Eksport', language: 'Język',
      stage: 'Scena animacji: przeciągaj kropki, aby ustawić postać',
      first: 'Pierwsza klatka', prev: 'Poprzednia klatka', play: 'Odtwórz', pause: 'Pauza', next: 'Następna klatka',
      addKey: '+ Klucz', addKeyT: 'Dodaj klatkę kluczową (K)', delKey: 'Usuń klatkę kluczową', keyL: 'Przesuń klatkę kluczową o jedną wcześniej', keyR: 'Przesuń klatkę kluczową o jedną później',
      onion: 'Cebula', onionT: 'Onion skin: pokaż klucze przed i po', ik: 'IK', ikT: 'IK: przeciągnij dłoń lub stopę, a łokieć lub kolano się dopasuje',
      selPart: 'Wybrana część', hint: 'Przeciągnij kropkę, aby zgiąć staw. Przeciągnij kwadrat, aby przesunąć całe ciało.', rot: 'Obrót w stopniach',
      copyPose: 'Kopiuj pozę', pastePose: 'Wklej pozę', mirror: 'Odbij', mirrorT: 'Zamień lewe i prawe kończyny', reset: 'Resetuj', resetT: 'Powrót do pozycji stojącej',
      inb: 'Klatki pośrednie (od tego klucza do następnego)', inbNote: 'AI: Natural używa własnego wytrenowanego modelu.',
      scene: 'Scena', speed: 'Szybkość', fps: 'kl./s', length: 'Długość', frames: 'klatek', paper: 'Tło', loop: 'Pętla', loopT: 'Połącz ostatni klucz z pierwszym', on: 'Wł.', off: 'Wył.',
      close: 'Zamknij', keyframe: 'Klatka kluczowa', inbetween: 'Klatka pośrednia (edycja doda klucz)',
      'ease.linear': 'Liniowo', 'ease.smooth': 'Płynnie (łagodny start i koniec)', 'ease.in': 'Przyspieszanie', 'ease.out': 'Zwalnianie', 'ease.step': 'Zatrzymaj (skok przy następnym kluczu)', 'ease.ai': 'Klatki pośrednie AI',
      gif: 'Animowany GIF', gifSub: '{w}×{h}, w pętli', gifS: 'Mały GIF', gifSSub: '{w}×{h}, do czatów', vid: 'Wideo', vidSub: 'MP4 lub WebM, 3 pętle', bake: 'Dane póz', bakeSub: 'Każda klatka jako liczby',
      save: 'Zapisz projekt', saveSub: 'Jako plik .json', open: 'Otwórz projekt', openSub: 'Wczytaj plik .json', copy: 'Kopiuj JSON projektu', copySub: 'Aby wkleić w bezpieczne miejsce',
      sample: 'Wczytaj cykl chodu', sampleSub: 'Przykładowa animacja', new: 'Nowy projekt', newSub: 'Pusty, pozycja stojąca',
      saved: 'Zapisano {f}.', savedTo: 'Zapisano w {f}', notSaved: 'Nie zapisano. Możesz spróbować ponownie.', notSaved2: 'Nie zapisano.', cantSave: 'Nie udało się zapisać: {e}', chooseWhere: 'Wybierz, gdzie zapisać.', shared: 'Udostępniono {f}.',
      hostNo: 'Ta aplikacja nie może tu zapisywać plików.', noSave: 'Zapisywanie nie jest tu dostępne.', longPress: ' Przytrzymaj obrazek powyżej, aby go zapisać.',
      makingGif: 'Tworzenie GIF-a…', gifReady: 'GIF gotowy: {w}×{h}, {n} klatek, {kb} KB.', saveGif: 'Zapisz GIF', noVideo: 'To urządzenie nie nagrywa wideo. Użyj GIF-a.',
      recording: 'Nagrywanie wideo w czasie rzeczywistym…', vidReady: 'Wideo gotowe ({ext}, {kb} KB).', saveAs: 'Zapisz {ext}', bakeMsg: '{n} klatek × {c} liczb.', projMsg: 'Plik projektu. Zapisz go lub skopiuj.',
      copyBtn: 'Kopiuj', saveFile: 'Zapisz plik', copied: 'Skopiowano.', copyHand: 'Zaznacz wszystko i skopiuj ręcznie.', notProject: 'To nie jest projekt Animatora.', untitled: 'Bez tytułu',
      'bone.hips': 'Ciało', 'bone.spine': 'Tułów', 'bone.neck': 'Szyja', 'bone.head': 'Głowa', 'bone.armL': 'Tylne ramię', 'bone.foreL': 'Tylne przedramię', 'bone.armR': 'Przednie ramię', 'bone.foreR': 'Przednie przedramię',
      'bone.thighL': 'Tylne udo', 'bone.shinL': 'Tylna łydka', 'bone.footL': 'Tylna stopa', 'bone.thighR': 'Przednie udo', 'bone.shinR': 'Przednia łydka', 'bone.footR': 'Przednia stopa',
      upChecking: 'Sprawdzanie aktualizacji…', upYouHave: 'Masz Animator {v}', upAvail: 'Dostępna aktualizacja: {v}', upHave: 'Masz {v}.', upLater: 'Później', upUpdate: 'Aktualizuj',
      upToDate: 'Animator jest aktualny', upVersion: 'Wersja {v}', upFail: 'Nie udało się sprawdzić aktualizacji', upNet: 'Sprawdź połączenie z internetem.',
      upDownloading: 'Pobieranie Animator {v}', upRestart: 'Aplikacja uruchomi się ponownie po instalacji.', upFailed: 'Aktualizacja nie powiodła się', upPage: 'Otwórz stronę pobierania',
      upApk: 'Pobieranie aktualizacji', upApkSub: 'Po pobraniu otwórz Animator.apk, aby zainstalować.', upIos: 'Animator {v} jest gotowy', upIosSub: 'Pobierz nowy plik .ipa i zainstaluj go ponownie przez Sideloadly.'
    },
    fr: {
      "att.foreR": "Main avant", "att.foreL": "Main arrière", "att.head": "Tête", "att.spine": "Poitrine", "att.hips": "Hanches", "att.footR": "Pied avant", "att.footL": "Pied arrière",
      "parent": "Attacher à", "parentNone": "Rien (libre)",
      "dsSummary": "Toutes les clés", "dope": "Dope Sheet", "graph": "Courbes", "graphHint": "Sélectionnez un objet pour voir ses courbes", "graphNoKeys": "Cet objet n’a pas encore de clés", "dsBlocked": "Les clés ne peuvent pas tomber sur d’autres clés ni hors de l’animation", "modal.move": "Déplacer (G)", "modal.rot": "Tourner (R)", "modal.scale": "Échelle (S)", "modalHelp": "X/Y bloque l’axe · clic ou Entrée pour valider · Échap pour annuler", "graphT": "Basculer Dope Sheet (clés) et Graph Editor (courbes) · Tab", "graphBtn": "Courbes", "zOut": "Dézoomer", "zFit": "Ajuster la vue (Maj+Début)", "zIn": "Zoomer",
      upBg: 'Téléchargement en arrière-plan. Vous pouvez continuer.', upReady: 'La mise à jour {v} est prête', upReadySub: 'Redémarrez Animator pour terminer. Cela prend quelques secondes.', upRestartNow: 'Redémarrer', upInstalling: 'Installation de la mise à jour…', upDlFail: 'Impossible de télécharger la mise à jour', upRetry: 'Réessayer',
      layers: "Objets", addObj: "+ Ajouter", objUp: "Avancer", objDown: "Reculer", objDup: "Dupliquer", objDel: "Supprimer l’objet", objProps: "Objet", objName: "Nom de l’objet", pRot: "Rotation", pW: "Largeur %", pH: "Hauteur %", pOp: "Opacité %", keyNote: "Losange : ajoute ou retire une clé pour cette propriété sur cette image.", pColor: "Couleur", front: "Devant", behind: "Derrière", pText: "Texte", pickImg: "Choisir une image…", motion: "Mouvement prêt", apply: "Ajouter", motionNote: "Ajoute des clés à partir de cette image. Chaque clé reste modifiable.", clearAnim: "Retirer l’animation", bgKind: "Fond", hide: "Afficher ou masquer", character: "Personnage", keyAdd: "Ajouter une clé ici", keyDel: "Retirer la clé ici", aiTry: "Écrivez ce que vous voulez, par exemple :", aiNone2: "Rien à animer trouvé. Nommez un objet (balle, étoile, voiture, personnage…) ou un fond.", aiUnknown: "Pas compris : {w}", aiPh: "Écrivez ce qui doit se passer, ex. une balle rouge rebondit sur un fond de ciel", aiNote: "Fonctionne sur cet appareil, sans internet. Crée les objets et le fond, puis les anime. Le résultat est un ensemble de clés modifiables.", aiEx1: "Une balle rouge rebondit sur un fond de ciel", aiEx2: "Le personnage marche, puis saute", aiEx3: "Une étoile jaune tourne dans l’espace", aiEx4: "Une voiture va à droite dans la ville", aiEx5: "Deux poissons nagent à gauche dans la mer", "kind.ball": "Balle", "kind.box": "Cube", "kind.star": "Étoile", "kind.triangle": "Triangle", "kind.heart": "Cœur", "kind.text": "Texte", "kind.image": "Image", "kind.sun": "Soleil", "kind.cloud": "Nuage", "kind.tree": "Arbre", "kind.car": "Voiture", "kind.bird": "Oiseau", "kind.fish": "Poisson", "kindSub.ball": "Rebondit bien", "kindSub.box": "Bloc carré", "kindSub.star": "Cinq branches", "kindSub.triangle": "Trois coins", "kindSub.heart": "Avec amour", "kindSub.text": "Vos mots", "kindSub.image": "Depuis votre appareil", "kindSub.sun": "Lumineux", "kindSub.cloud": "Moelleux", "kindSub.tree": "Vert", "kindSub.car": "Sur roues", "kindSub.bird": "Avec des ailes", "kindSub.fish": "Nage", "mot.bounce": "Rebond", "mot.fall": "Chute", "mot.jump": "Saut", "mot.move": "Déplacer", "mot.roll": "Rouler", "mot.fly": "Voler / nager", "mot.spin": "Tourner", "mot.swing": "Balancer", "mot.shake": "Trembler", "mot.float": "Flotter", "mot.pulse": "Pulser", "mot.grow": "Grandir", "mot.shrink": "Rétrécir", "mot.fade_in": "Apparaître", "mot.fade_out": "Disparaître", "mot.orbit": "Tourner autour", "bg.plain": "Papier uni", "bg.sky": "Ciel", "bg.grass": "Prairie", "bg.sunset": "Coucher de soleil", "bg.night": "Nuit", "bg.sea": "Mer", "bg.space": "Espace", "bg.city": "Ville", "bg.room": "Chambre",
      ai: 'IA', aiT: 'Animer avec l’IA intégrée', aiTitle: 'Animer avec l’IA', aiWhere: 'Où l’ajouter', aiReplace: 'Remplacer l’animation', aiAdd: 'Ajouter après la dernière clé', aiStage: 'Rester sur scène', aiStageT: 'Sort à droite et revient par la gauche',
      aiGo: 'Animer', aiThen: ', puis ', 
      aiNone: 'Aucun mouvement reconnu. Essayez : {w}.', aiLong: 'Trop long. Utilisez moins de mouvements (600 images max).', aiMissing: 'Cette version n’a pas l’IA.',
      'move.idle': 'Debout', 'move.walk': 'Marche', 'move.run': 'Cours', 'move.jump': 'Saute', 'move.wave': 'Salue', 'move.kick': 'Pied', 'move.punch': 'Frappe', 'move.squat': 'Accroupi', 'move.bow': 'Révérence', 'move.cheer': 'Hourra', 'move.dance': 'Danse',
      'mod.fast': 'Vite', 'mod.slow': 'Lent', 'mod.big': 'Fort', 'mod.small': 'Doucement',
      undo: 'Annuler (Ctrl+Z)', redo: 'Rétablir (Ctrl+Y)', file: 'Fichier', export: 'Exporter', language: 'Langue',
      stage: "Scène d'animation : faites glisser les points pour poser le personnage",
      first: 'Première image', prev: 'Image précédente', play: 'Lecture', pause: 'Pause', next: 'Image suivante',
      addKey: '+ Clé', addKeyT: 'Ajouter une image clé (K)', delKey: "Supprimer l'image clé", keyL: "Avancer l'image clé d'une image", keyR: "Reculer l'image clé d'une image",
      onion: 'Pelure', onionT: "Pelure d'oignon : afficher les clés avant et après", ik: 'IK', ikT: 'IK : faites glisser une main ou un pied, le coude ou le genou suit',
      selPart: 'Partie sélectionnée', hint: 'Faites glisser un point pour plier une articulation. Faites glisser le carré pour déplacer tout le corps.', rot: 'Rotation en degrés',
      copyPose: 'Copier la pose', pastePose: 'Coller la pose', mirror: 'Miroir', mirrorT: 'Inverser les membres gauche et droit', reset: 'Réinitialiser', resetT: 'Revenir à la pose debout',
      inb: "Intervalles (de cette clé à la suivante)", inbNote: "IA : Natural utilise le modèle entraîné maison.",
      scene: 'Scène', speed: 'Vitesse', fps: 'i/s', length: 'Durée', frames: 'images', paper: 'Fond', loop: 'Boucle', loopT: 'Enchaîner la dernière clé sur la première', on: 'Oui', off: 'Non',
      close: 'Fermer', keyframe: 'Image clé', inbetween: 'Intervalle (modifier ajoute une clé)',
      'ease.linear': 'Linéaire', 'ease.smooth': 'Fluide (accélère et ralentit)', 'ease.in': 'Accélération', 'ease.out': 'Ralentissement', 'ease.step': 'Maintien (saut à la clé suivante)', 'ease.ai': 'Intervalles IA',
      gif: 'GIF animé', gifSub: '{w}×{h}, en boucle', gifS: 'Petit GIF', gifSSub: '{w}×{h}, pour les messageries', vid: 'Vidéo', vidSub: 'MP4 ou WebM, 3 boucles', bake: 'Données de pose', bakeSub: 'Chaque image en nombres',
      save: 'Enregistrer le projet', saveSub: 'En fichier .json', open: 'Ouvrir un projet', openSub: 'Charger un fichier .json', copy: 'Copier le JSON du projet', copySub: 'Pour le coller en lieu sûr',
      sample: 'Charger le cycle de marche', sampleSub: "Animation d'exemple", new: 'Nouveau projet', newSub: 'Vide, pose debout',
      saved: '{f} enregistré.', savedTo: 'Enregistré dans {f}', notSaved: 'Non enregistré. Vous pouvez réessayer.', notSaved2: 'Non enregistré.', cantSave: "Impossible d'enregistrer : {e}", chooseWhere: 'Choisissez où enregistrer.', shared: '{f} partagé.',
      hostNo: 'Cette application ne peut pas enregistrer de fichiers ici.', noSave: "L'enregistrement n'est pas disponible ici.", longPress: " Appuyez longuement sur l'image ci-dessus pour l'enregistrer.",
      makingGif: 'Création du GIF…', gifReady: 'GIF prêt : {w}×{h}, {n} images, {kb} Ko.', saveGif: 'Enregistrer le GIF', noVideo: "Cet appareil ne peut pas enregistrer de vidéo. Utilisez le GIF.",
      recording: 'Enregistrement de la vidéo en temps réel…', vidReady: 'Vidéo prête ({ext}, {kb} Ko).', saveAs: 'Enregistrer {ext}', bakeMsg: '{n} images × {c} nombres.', projMsg: 'Fichier projet. Enregistrez-le ou copiez-le.',
      copyBtn: 'Copier', saveFile: 'Enregistrer le fichier', copied: 'Copié.', copyHand: 'Sélectionnez tout et copiez à la main.', notProject: "Ce fichier n'est pas un projet Animator.", untitled: 'Sans titre',
      'bone.hips': 'Corps', 'bone.spine': 'Torse', 'bone.neck': 'Cou', 'bone.head': 'Tête', 'bone.armL': 'Bras arrière', 'bone.foreL': 'Avant-bras arrière', 'bone.armR': 'Bras avant', 'bone.foreR': 'Avant-bras avant',
      'bone.thighL': 'Cuisse arrière', 'bone.shinL': 'Tibia arrière', 'bone.footL': 'Pied arrière', 'bone.thighR': 'Cuisse avant', 'bone.shinR': 'Tibia avant', 'bone.footR': 'Pied avant',
      upChecking: 'Recherche de mises à jour…', upYouHave: 'Vous avez Animator {v}', upAvail: 'Mise à jour disponible : {v}', upHave: 'Vous avez {v}.', upLater: 'Plus tard', upUpdate: 'Mettre à jour',
      upToDate: 'Animator est à jour', upVersion: 'Version {v}', upFail: 'Impossible de vérifier les mises à jour', upNet: 'Vérifiez votre connexion Internet.',
      upDownloading: "Téléchargement d'Animator {v}", upRestart: "L'application redémarre une fois la mise à jour installée.", upFailed: 'Échec de la mise à jour', upPage: 'Ouvrir la page de téléchargement',
      upApk: 'Téléchargement de la mise à jour', upApkSub: "À la fin, ouvrez Animator.apk pour l'installer.", upIos: 'Animator {v} est prêt', upIosSub: 'Téléchargez le nouveau .ipa et réinstallez-le avec Sideloadly.'
    },
    de: {
      "att.foreR": "Vordere Hand", "att.foreL": "Hintere Hand", "att.head": "Kopf", "att.spine": "Brust", "att.hips": "Hüfte", "att.footR": "Vorderer Fuß", "att.footL": "Hinterer Fuß",
      "parent": "Anhängen an", "parentNone": "Nichts (frei)",
      "dsSummary": "Alle Keys", "dope": "Dope Sheet", "graph": "Kurven", "graphHint": "Wähle ein Objekt, um seine Bewegungskurven zu sehen", "graphNoKeys": "Dieses Objekt hat noch keine Keys", "dsBlocked": "Keys dürfen nicht auf anderen Keys oder außerhalb der Animation landen", "modal.move": "Bewegen (G)", "modal.rot": "Drehen (R)", "modal.scale": "Skalieren (S)", "modalHelp": "X/Y sperrt Achse · Klick oder Enter bestätigt · Esc bricht ab", "graphT": "Dope Sheet (Keys) und Graph Editor (Kurven) umschalten · Tab", "graphBtn": "Kurven", "zOut": "Verkleinern", "zFit": "Ansicht einpassen (Umschalt+Pos1)", "zIn": "Vergrößern",
      upBg: 'Wird im Hintergrund geladen. Du kannst weiterarbeiten.', upReady: 'Update {v} ist bereit', upReadySub: 'Starte Animator neu, um es abzuschließen. Das dauert nur Sekunden.', upRestartNow: 'Neu starten', upInstalling: 'Update wird installiert…', upDlFail: 'Update konnte nicht geladen werden', upRetry: 'Erneut versuchen',
      layers: "Objekte", addObj: "+ Hinzufügen", objUp: "Nach vorne", objDown: "Nach hinten", objDup: "Duplizieren", objDel: "Objekt löschen", objProps: "Objekt", objName: "Objektname", pRot: "Drehung", pW: "Breite %", pH: "Höhe %", pOp: "Deckkraft %", keyNote: "Raute: Key für diese Eigenschaft auf diesem Bild setzen oder entfernen.", pColor: "Farbe", front: "Vorne", behind: "Hinten", pText: "Text", pickImg: "Bild wählen…", motion: "Fertige Bewegung", apply: "Hinzufügen", motionNote: "Setzt Keys ab diesem Bild. Jeder Key bleibt änderbar.", clearAnim: "Animation entfernen", bgKind: "Hintergrund", hide: "Ein- oder ausblenden", character: "Figur", keyAdd: "Key auf diesem Bild setzen", keyDel: "Key auf diesem Bild entfernen", aiTry: "Schreib, was du willst, zum Beispiel:", aiNone2: "Nichts zum Animieren gefunden. Nenne ein Objekt (Ball, Stern, Auto, Figur…) oder einen Hintergrund.", aiUnknown: "Nicht verstanden: {w}", aiPh: "Schreib, was passieren soll, z. B. ein roter Ball hüpft vor einem Himmel", aiNote: "Läuft auf diesem Gerät, ohne Internet. Baut Objekte und Hintergrund und animiert sie. Das Ergebnis sind normale Keys, die du bearbeiten kannst.", aiEx1: "Ein roter Ball hüpft vor einem Himmel", aiEx2: "Die Figur geht, dann springt sie", aiEx3: "Ein gelber Stern dreht sich im Weltraum", aiEx4: "Ein Auto fährt nach rechts in der Stadt", aiEx5: "Zwei Fische schwimmen nach links im Meer", "kind.ball": "Ball", "kind.box": "Würfel", "kind.star": "Stern", "kind.triangle": "Dreieck", "kind.heart": "Herz", "kind.text": "Text", "kind.image": "Bild", "kind.sun": "Sonne", "kind.cloud": "Wolke", "kind.tree": "Baum", "kind.car": "Auto", "kind.bird": "Vogel", "kind.fish": "Fisch", "kindSub.ball": "Hüpft schön", "kindSub.box": "Eckiger Block", "kindSub.star": "Fünf Zacken", "kindSub.triangle": "Drei Ecken", "kindSub.heart": "Mit Liebe", "kindSub.text": "Deine Worte", "kindSub.image": "Von deinem Gerät", "kindSub.sun": "Hell", "kindSub.cloud": "Flauschig", "kindSub.tree": "Grün", "kindSub.car": "Auf Rädern", "kindSub.bird": "Mit Flügeln", "kindSub.fish": "Schwimmt", "mot.bounce": "Hüpfen", "mot.fall": "Fallen", "mot.jump": "Springen", "mot.move": "Bewegen", "mot.roll": "Rollen", "mot.fly": "Fliegen / schwimmen", "mot.spin": "Drehen", "mot.swing": "Schaukeln", "mot.shake": "Zittern", "mot.float": "Schweben", "mot.pulse": "Pulsieren", "mot.grow": "Wachsen", "mot.shrink": "Schrumpfen", "mot.fade_in": "Einblenden", "mot.fade_out": "Ausblenden", "mot.orbit": "Kreisen", "bg.plain": "Einfaches Papier", "bg.sky": "Himmel", "bg.grass": "Wiese", "bg.sunset": "Sonnenuntergang", "bg.night": "Nacht", "bg.sea": "Meer", "bg.space": "Weltraum", "bg.city": "Stadt", "bg.room": "Zimmer",
      ai: 'KI', aiT: 'Mit der eingebauten KI animieren', aiTitle: 'Mit KI animieren', aiWhere: 'Wohin', aiReplace: 'Animation ersetzen', aiAdd: 'Nach dem letzten Key anfügen', aiStage: 'Auf der Bühne bleiben', aiStageT: 'Geht rechts hinaus und kommt links wieder herein',
      aiGo: 'Animieren', aiThen: ', dann ', 
      aiNone: 'Keine Bewegung erkannt. Versuche: {w}.', aiLong: 'Zu lang. Weniger Bewegungen (bis 600 Bilder).', aiMissing: 'Diese Version hat keine KI.',
      'move.idle': 'Stehen', 'move.walk': 'Geh', 'move.run': 'Renn', 'move.jump': 'Spring', 'move.wave': 'Wink', 'move.kick': 'Tritt', 'move.punch': 'Schlag', 'move.squat': 'Hocke', 'move.bow': 'Verbeugen', 'move.cheer': 'Jubel', 'move.dance': 'Tanz',
      'mod.fast': 'Schnell', 'mod.slow': 'Langsam', 'mod.big': 'Stark', 'mod.small': 'Sanft',
      undo: 'Rückgängig (Strg+Z)', redo: 'Wiederholen (Strg+Y)', file: 'Datei', export: 'Exportieren', language: 'Sprache',
      stage: 'Animationsbühne: Ziehe die Punkte, um die Figur zu posieren',
      first: 'Erstes Bild', prev: 'Vorheriges Bild', play: 'Abspielen', pause: 'Pause', next: 'Nächstes Bild',
      addKey: '+ Key', addKeyT: 'Keyframe hinzufügen (K)', delKey: 'Keyframe löschen', keyL: 'Keyframe ein Bild früher', keyR: 'Keyframe ein Bild später',
      onion: 'Zwiebel', onionT: 'Zwiebelschicht: Keys davor und danach zeigen', ik: 'IK', ikT: 'IK: Ziehe Hand oder Fuß, Ellbogen oder Knie folgen',
      selPart: 'Ausgewähltes Teil', hint: 'Ziehe einen Punkt, um ein Gelenk zu beugen. Ziehe das Quadrat, um den ganzen Körper zu bewegen.', rot: 'Drehung in Grad',
      copyPose: 'Pose kopieren', pastePose: 'Pose einfügen', mirror: 'Spiegeln', mirrorT: 'Linke und rechte Gliedmaßen tauschen', reset: 'Zurücksetzen', resetT: 'Zurück zur Standpose',
      inb: 'Zwischenbilder (von diesem Key zum nächsten)', inbNote: 'KI: Natural nutzt das selbst trainierte Modell.',
      scene: 'Szene', speed: 'Tempo', fps: 'B/s', length: 'Länge', frames: 'Bilder', paper: 'Hintergrund', loop: 'Schleife', loopT: 'Letzten Key in den ersten überblenden', on: 'An', off: 'Aus',
      close: 'Schließen', keyframe: 'Keyframe', inbetween: 'Zwischenbild (Bearbeiten fügt einen Key hinzu)',
      'ease.linear': 'Linear', 'ease.smooth': 'Weich (sanft rein und raus)', 'ease.in': 'Beschleunigen', 'ease.out': 'Abbremsen', 'ease.step': 'Halten (Sprung beim nächsten Key)', 'ease.ai': 'KI-Zwischenbilder',
      gif: 'Animiertes GIF', gifSub: '{w}×{h}, in Schleife', gifS: 'Kleines GIF', gifSSub: '{w}×{h}, für Chats', vid: 'Video', vidSub: 'MP4 oder WebM, 3 Schleifen', bake: 'Posendaten', bakeSub: 'Jedes Bild als Zahlen',
      save: 'Projekt speichern', saveSub: 'Als .json-Datei', open: 'Projekt öffnen', openSub: 'Eine .json-Datei laden', copy: 'Projekt-JSON kopieren', copySub: 'Zum sicheren Aufbewahren',
      sample: 'Laufzyklus laden', sampleSub: 'Beispielanimation', new: 'Neues Projekt', newSub: 'Leer, Standpose',
      saved: '{f} gespeichert.', savedTo: 'Gespeichert unter {f}', notSaved: 'Nicht gespeichert. Du kannst es erneut versuchen.', notSaved2: 'Nicht gespeichert.', cantSave: 'Speichern fehlgeschlagen: {e}', chooseWhere: 'Wähle, wo gespeichert werden soll.', shared: '{f} geteilt.',
      hostNo: 'Diese App kann hier keine Dateien speichern.', noSave: 'Speichern ist hier nicht verfügbar.', longPress: ' Halte das Bild oben gedrückt, um es zu speichern.',
      makingGif: 'GIF wird erstellt…', gifReady: 'GIF fertig: {w}×{h}, {n} Bilder, {kb} KB.', saveGif: 'GIF speichern', noVideo: 'Dieses Gerät kann kein Video aufnehmen. Nutze GIF.',
      recording: 'Video wird in Echtzeit aufgenommen…', vidReady: 'Video fertig ({ext}, {kb} KB).', saveAs: '{ext} speichern', bakeMsg: '{n} Bilder × {c} Zahlen.', projMsg: 'Projektdatei. Speichere oder kopiere sie.',
      copyBtn: 'Kopieren', saveFile: 'Datei speichern', copied: 'Kopiert.', copyHand: 'Alles markieren und von Hand kopieren.', notProject: 'Diese Datei ist kein Animator-Projekt.', untitled: 'Ohne Titel',
      'bone.hips': 'Körper', 'bone.spine': 'Rumpf', 'bone.neck': 'Hals', 'bone.head': 'Kopf', 'bone.armL': 'Hinterer Oberarm', 'bone.foreL': 'Hinterer Unterarm', 'bone.armR': 'Vorderer Oberarm', 'bone.foreR': 'Vorderer Unterarm',
      'bone.thighL': 'Hinterer Oberschenkel', 'bone.shinL': 'Hinteres Schienbein', 'bone.footL': 'Hinterer Fuß', 'bone.thighR': 'Vorderer Oberschenkel', 'bone.shinR': 'Vorderes Schienbein', 'bone.footR': 'Vorderer Fuß',
      upChecking: 'Suche nach Updates…', upYouHave: 'Du hast Animator {v}', upAvail: 'Update verfügbar: {v}', upHave: 'Du hast {v}.', upLater: 'Später', upUpdate: 'Aktualisieren',
      upToDate: 'Animator ist aktuell', upVersion: 'Version {v}', upFail: 'Updates konnten nicht geprüft werden', upNet: 'Prüfe deine Internetverbindung.',
      upDownloading: 'Animator {v} wird heruntergeladen', upRestart: 'Die App startet neu, sobald das Update installiert ist.', upFailed: 'Update fehlgeschlagen', upPage: 'Downloadseite öffnen',
      upApk: 'Update wird heruntergeladen', upApkSub: 'Öffne danach Animator.apk, um es zu installieren.', upIos: 'Animator {v} ist bereit', upIosSub: 'Lade die neue .ipa herunter und installiere sie erneut mit Sideloadly.'
    }
  };
  const NAMES = { en: 'English', pl: 'Polski', fr: 'Français', de: 'Deutsch' };
  let lang;
  try { lang = localStorage.getItem('animator.lang'); } catch {}
  if (!S[lang]) lang = (navigator.language || 'en').slice(0, 2).toLowerCase();
  if (!S[lang]) lang = 'en';
  const listeners = [];
  const t = (k, v) => {
    let s = S[lang][k] ?? S.en[k] ?? k;
    if (v) for (const n in v) s = s.split('{' + n + '}').join(v[n]);
    return s;
  };
  function apply() {
    document.documentElement.lang = lang;
    for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
    for (const el of document.querySelectorAll('[data-i18n-title]')) el.title = t(el.dataset.i18nTitle);
    for (const el of document.querySelectorAll('[data-i18n-aria]')) el.setAttribute('aria-label', t(el.dataset.i18nAria));
  }
  function set(l) {
    if (!S[l]) return;
    lang = l;
    try { localStorage.setItem('animator.lang', l); } catch {}
    const sel = document.getElementById('lang'); if (sel) sel.value = l;
    apply();
    listeners.forEach(fn => fn(l));
  }
  window.I18N = { t, set, apply, get lang() { return lang; }, names: NAMES, onChange: fn => listeners.push(fn) };
  document.addEventListener('DOMContentLoaded', () => {
    const sel = document.getElementById('lang');
    if (sel) {
      sel.innerHTML = Object.entries(NAMES).map(([k, n]) => `<option value="${k}" title="${n}">${k.toUpperCase()}</option>`).join('');
      sel.value = lang;
      sel.addEventListener('change', e => set(e.target.value));
    }
    apply();
  });
}
