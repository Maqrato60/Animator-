# Animator AI (self-trained, offline)

Two small neural networks trained from scratch on synthetic motion. No external AI
service is used, at training time or at run time. The apps run them in plain
JavaScript (`web/ai.js` + `web/ai-weights.js`, about 1.8 MB).

| Model | What it does | Size |
|---|---|---|
| In-betweener | From key A, key B (and the keys around them) predicts natural in-between poses: arcs, foot lifts, follow-through. Appears in the editor as the in-between "AI: Natural". | 4-layer MLP, 330k weights |
| Motion generator | Conditional VAE decoder: action + speed + size + random seed -> 32 frames at 12 fps. | 3-layer MLP, 360k weights |

Text prompts ("walk fast then jump high and wave") are split into actions by a keyword
parser in `web/ai.js`; the motion itself comes from the trained generator.
Actions: idle, walk, run, jump, wave, kick, punch, squat, bow, cheer, dance.
Modifiers: fast, slow, big, small (and synonyms).

## Training data
Procedural human motion (`motions.py`) with planted feet (no sliding: the body moves so a
foot on the ground stays put), spring-lagged forearms, neck and head (overlapping action),
anticipation and follow-through. About 27k clips plus transitions between actions.

## Results (held-out clips)
Average joint position error of in-between frames: linear 13.8 px, smooth 14.3 px, **AI 6.4 px**.
Foot sliding in generated motion: 4.0 px/frame (v1) -> 0.46 px/frame (v2).

## JavaScript API
```js
Animator.ai.generateKeys('run fast then cheer', { startFrame: 0, every: 2, seed: 1 })
  // -> { keys: [{frame, ease: 'plugin:Natural', pose}], length, fps: 12, parts }
Animator.ai.generate(prompt)  // every frame as a pose
Animator.ai.parse(prompt)     // what the parser understood
```

## Retrain (CPU, about 30 minutes, needs numpy + torch)
```sh
cd ai
python3 dataset.py 2000 11 /home/claude/data/train.npz            # in-between data, 27k clips
python3 dataset.py 150 999 /home/claude/data/test.npz
python3 dataset.py 2500 15 /home/claude/data/gen_train.npz canonical
python3 dataset.py 100 77 /home/claude/data/gen_test.npz canonical
python3 train_text2motion.py 30000
python3 train_inbetween.py 60000
python3 evaluate.py
python3 export.py ../web/ai-weights.js 2 16
```
New motions go in `motions.py` (add a branch in `gen` and a name in `LABELS`), then
add its words to `WORDS` in `web/ai.js` and retrain.
