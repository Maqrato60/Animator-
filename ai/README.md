# Animator AI (self-trained, offline)

Two small neural networks trained from scratch on real human motion capture plus
synthetic motion. No external AI service is used, at training time or at run time. The
apps run them in plain JavaScript (`web/ai.js` + `web/ai-weights.js`, about 3.7 MB).

| Model | What it does | Size |
|---|---|---|
| In-betweener | From key A, key B (and the keys around them) predicts natural in-between poses: arcs, foot lifts, follow-through. Appears in the editor as the in-between "AI: Natural". | 5-layer MLP, 832k weights |
| Motion generator | Conditional VAE decoder: action + speed + size + random seed -> 32 frames at 12 fps. | 3-layer MLP, 541k weights |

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
| walk / run / jump | 95 / 25 / 59 | 100% |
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
| **AI v3** | **3.00** | **1.21** | **4.08** | **5.97** |

Generator, 100 seeds per action (`check.js`; v2 measured with its own `ai.js`):

| | v2 | v3 |
|---|---|---|
| "walk" travel in 2.7 s | -60 px (backwards) | +177 px |
| "run" travel in 2.7 s | -291 px (backwards) | +506 px |
| Slide, all foot points near the floor, mean of actions | 0.49 px/frame | 0.67 px/frame |
| ... of which "walk" | 0.40 px/frame | 3.03 px/frame |

v2 walked backwards because the synthetic knee bent while the leg moved back (fixed in
`motions.py`), and foot locking averaged the planted foot with the swinging one (fixed in
`motions.py` and `web/ai.js`: the planted point is the one that agrees with the body's travel,
and it is held exactly). The slide figure for v3 "walk" includes the swinging foot, which in
a real walk passes within 1-2 px of the floor.

Known limits: "run" can leave a 640 px stage; motion turned towards the camera (dance, wave)
loses detail in a side view.

## JavaScript API
```js
Animator.ai.generateKeys('run fast then cheer', { startFrame: 0, every: 2, seed: 1 })
  // -> { keys: [{frame, ease: 'plugin:Natural', pose}], length, fps: 12, parts }
Animator.ai.generate(prompt)  // every frame as a pose
Animator.ai.parse(prompt)     // what the parser understood
```

## Retrain
Needs numpy, matplotlib and torch; about 15 minutes on an RTX 5070 Ti (`--device cpu` also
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
python train_inbetween.py --real $D/mocap_train.npz --synthetic $D/syn_train.npz --test $D/mocap_test.npz --out $D/inbetween.pt --steps 40000 --batch 8192
python export.py ../web/ai-weights.js 3 16 $D
python evaluate.py $D/mocap_test.npz ../web/ai-weights.js   # accuracy
python parity.py $D/mocap_test.npz ../web/ai-weights.js     # ai.js computes the same as Python
node check.js ../web/ai-weights.js $D/generated.json        # generator
python render.py $D/generated.json $D/strip.png walk jump   # look at it
```
New motions go in `motions.py` (add a branch in `gen` and a name in `LABELS`), then
add its words to `WORDS` in `web/ai.js` and retrain.

## Credit
The data used in this project was obtained from mocap.cs.cmu.edu.
The database was created with funding from NSF EIA-0196217.
