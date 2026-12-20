# Animator AI (self-trained, offline)

Two small neural networks trained from scratch on real human motion capture plus
synthetic motion. No external AI service is used, at training time or at run time. The
apps run them in plain JavaScript (`web/ai.js` + `web/ai-weights.js`, about 4.9 MB).

| Model | What it does | Size |
|---|---|---|
| In-betweener | From key A, key B (and the keys around them) predicts natural in-between poses: arcs, foot lifts, follow-through. Appears in the editor as the in-between "AI: Natural". | 5-layer MLP, 832k weights |
| Motion generator | Conditional VAE decoder: action + speed + size + random seed -> 32 frames at 12 fps. For walk and run: one exact stride, which `ai.js` repeats in the tempo asked for. | 3-layer MLP, 1007k weights |

Text prompts ("walk fast then jump high and wave") are split into actions by a keyword
parser in `web/ai.js`; the motion itself comes from the trained generator.
Actions: idle, walk, run, jump, wave, kick, punch, squat, bow, cheer, dance.
Modifiers: fast, slow, big, small (and synonyms).

## Training data
**Real motion:** the CMU Graphics Lab Motion Capture Database, turned into our 2D side-view
character by `mocap.py` (3D forward kinematics, projection on the plane the pelvis faces, our
bone lengths, feet on the ground). Of 2514 recordings, 368 are exact copies stored under a
second subject number and 299 show things the character cannot do (climbing, acrobatics,
floor work). The remaining 1847 (7.7 hours) give 10305 training and 924 test windows of up
to 4 s. The test windows come from 10 subjects (people) the models never saw in training.

**Synthetic motion** (`motions.py`): 30% of each in-betweener batch, and the generator's
examples for actions the database has little of:

| Generator action | Real recordings | Share of real clips |
|---|---|---|
| walk / run / jump | 95 / 35 / 59 | 100% |
| idle | 4 | 70% |
| punch | 11 | 50% |
| wave, kick, squat, bow, cheer, dance | - | 0% (synthetic only) |

## Results
In-betweener, average joint position error in px (50,000 random in-betweens, `evaluate.py`):

| Held-out real motion | all | gap under 0.5 s | gap 0.5 s or more | clearly different keys |
|---|---|---|---|---|
| linear | 3.66 | 1.52 | 4.94 | 7.56 |
| smooth | 3.78 | 1.63 | 5.07 | 7.81 |
| AI v2 (synthetic data only) | 15.64 | 8.43 | 19.96 | 23.21 |
| AI v3 | 3.00 | 1.21 | 4.08 | 5.97 |
| **AI v4** | **3.13** | **1.28** | **4.24** | **6.18** |

On held-out **running** (`evaluate.py "mocap_test.npz#run"`): linear 14.69, v3 4.78, **v4 3.55** px.
v4 trains more on running and lively motion and gives up 0.13 px on the overall average for it.

Running as seen on screen: keys from `generateKeys`, in-betweens at 24 fps, 60 seeds (`motion_check.js`):

| "run" | v3 | v4 | recorded runs |
|---|---|---|---|
| deepest point below the floor | 5.73 px | 0 px | 0 px |
| stance foot slide | 1.56 px/frame | 0.16 px/frame | 0 |
| frames where the stance foot slides over 2 px | 20.7% | 1.4% | 0% |
| time in the air | 13% | 27% | 32% |
| speed | 198 px/s | 429 px/s | 409 px/s |

("Recorded runs" are the training strides after their feet were locked to the floor.)
What changed in v4: `ai.js` no longer smooths the generated frames (a running stride is only
8 frames long and was washed out), in-betweens obey the floor and keep a planted foot planted,
and the generator learns one stride with losses on foot height and sliding.

v2 walked backwards because the synthetic knee bent while the leg moved back (fixed in
`motions.py`), and foot locking averaged the planted foot with the swinging one (fixed in
`motions.py` and `web/ai.js`: the planted point is the one that agrees with the body's travel,
and it is held exactly).

Known limits: running covers over 400 px per second, so use the `stage` option to stay on a
640 px stage; motion turned towards the camera (dance, wave)
loses detail in a side view.

## JavaScript API
```js
Animator.ai.generateKeys('run fast then cheer', { startFrame: 0, every: 2, seed: 1 })
  // -> { keys: [{frame, ease: 'plugin:Natural', pose}], length, fps: 12, parts }
  // every: frames between keys; default 2, or 1 when the prompt contains running
  // stage: 640  -> the character leaves on the right and comes back in on the left
Animator.ai.generate(prompt)  // every frame as a pose
Animator.ai.parse(prompt)     // what the parser understood
```

## Retrain
Needs numpy, matplotlib and torch; about 40 minutes on an RTX 5070 Ti (`--device cpu` also
works, much slower). Keep the data outside the repo. `D` is a folder of your choice.
```sh
pip install numpy matplotlib && pip install torch --index-url https://download.pytorch.org/whl/cu128
curl -o $D/allasfamc.zip http://mocap.cs.cmu.edu/allasfamc.zip
curl -o $D/motions.html 'http://mocap.cs.cmu.edu/search.php?subjectnumber=%25&motion=%25'
cd ai
python mocap.py $D/allasfamc.zip $D/motions.html $D
python dataset.py 1000 11 $D/syn_train.npz
python dataset.py 1500 15 $D/syn_gen.npz canonical
python augment.py $D/mocap_gen_train.npz $D/syn_gen.npz $D/gen_mix.npz 3000
python train_text2motion.py --data $D/gen_mix.npz --out $D/text2motion.pt
python train_inbetween.py --real $D/mocap_train.npz --synthetic $D/syn_train.npz --test $D/mocap_test.npz --out $D/inbetween.pt --steps 60000 --batch 8192
python export.py ../web/ai-weights.js 4 16 $D
python evaluate.py $D/mocap_test.npz ../web/ai-weights.js   # accuracy
python parity.py $D/mocap_test.npz ../web/ai-weights.js     # ai.js computes the same as Python
node check.js ../web/ai-weights.js $D/generated.json        # generator
node motion_check.js ../web/ai-weights.js ../web/ai.js       # feet, flight and speed as seen on screen
python render.py $D/generated.json $D/strip.png walk jump   # look at it
```
New motions go in `motions.py` (add a branch in `gen` and a name in `LABELS`), then
add its words to `WORDS` in `web/ai.js` and retrain.

## Credit
The data used in this project was obtained from mocap.cs.cmu.edu.
The database was created with funding from NSF EIA-0196217.

## Scene language model (free text -> scene plan)
`web/scene-ai.js` + `web/scene-ai-weights.js` (0.9 MB) expose `AnimatorSceneAI.parse(text)`, which
returns `{background, objects: [{kind, color, size, text, count, motions: [{type, dir, speed, times, height}]}], unknown}`.
It is a self-trained word tagger: characters -> CNN word vectors -> bidirectional GRU -> one tag per word
(262k weights), followed by a small rule step that turns tags into the plan. It works in PL, EN, FR and DE,
handles typos and missing accents, and lists words it does not know in `unknown`.
Training data is generated (`scene_vocab.py`, `scene_data.py`): 13 objects, 26 motions, 9 backgrounds,
12 colours, sizes, counts, directions, speeds, heights, "N times", "then", quoted text.
Any other noun becomes `{kind: 'thing', name, emoji}` ("krowa idzie" -> cow walking). The picture comes from
`lexicon.json` (about 8.3k words in PL/EN/FR/DE), built by `build_lexicon.py` from emojibase-data
(MIT licence, Unicode CLDR names and keywords); inflected forms ("krowe", "konia") are matched by stem.
Results: 99.4% of words and 92% of whole generated sentences tagged right; all 56 hand-written test
sentences (`scene_tests.json`, never used for training) give exactly the expected plan. About 4 ms per sentence.
```sh
python3 build_lexicon.py <emojibase-data package dir> lexicon.json   # npm pack emojibase-data
python3 train_scene.py 7000          # CPU, about 25 minutes
python3 export_scene.py ../web/scene-ai-weights.js
node scene_check.js                  # from the repo root: node ai/scene_check.js
```

## Scene planner (own transformer, trained from scratch)

A bigger step up from the word tagger: a small encoder-decoder transformer (~14M parameters)
that reads the sentence character by character and writes a scene plan (schema v2): objects
with names, colours, sizes, counts, places (`on the table`, `on the left`), motions with targets
(`the cat chases the mouse`), destinations, timing (`for 3 seconds`, `after 2 seconds`,
`at the same time`), speech and camera. No pretrained weights or outside data are used:
everything is learned from sentences made by `plan_data.py` (PL/EN/FR/DE).

| file | what it does |
|---|---|
| `plan_data.py` | generator of (sentence, plan) pairs |
| `plan_model.py` | the model, the vocabularies, plan <-> token program |
| `train_plan.py` | training with a checkpoint every 1000 steps; resumes by itself |
| `plan_tests.json` | hand-written test sentences |
| `export_plan.py` | writes `web/plan-ai-weights.js` (int8 rows + float scales) |
| `plan_parity.py` | checks that `web/plan-ai.js` gives the same answer as PyTorch |

```
python ai/train_plan.py --steps 60000 --batch 256 --ckpt <data dir>/planner.pt   # GPU
python ai/export_plan.py <data dir>/planner.pt web/plan-ai-weights.js
python ai/plan_parity.py <data dir>/planner.pt web/plan-ai-weights.js
```

In the app, `plan-ai.js` replaces `AnimatorSceneAI.parse` with the planner and falls back to the
tagger when the planner returns no objects. Load order: `scene-ai-weights.js`, `scene-ai.js`,
`plan-ai-weights.js`, `plan-ai.js`.
