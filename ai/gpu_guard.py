"""Keeps the graphics card cool during training.

Every few steps it reads the GPU temperature (nvidia-smi). From `pause_at` degrees it waits until the
card cools to `resume_at`; from `stop_at` it asks the trainer to save and stop. `rest` adds a short
sleep after every step so the card never runs at 100% (a duty cycle).
"""
import subprocess, time


def gpu_temp():
    try:
        out = subprocess.run(['nvidia-smi', '--query-gpu=temperature.gpu', '--format=csv,noheader,nounits'], capture_output=True, text=True, timeout=10).stdout
        return max(int(x) for x in out.split())
    except Exception:
        return None


class Guard:
    def __init__(self, pause_at=73, resume_at=65, stop_at=80, every=25, rest=0.0, log=print):
        self.pause_at, self.resume_at, self.stop_at, self.every, self.rest, self.log = pause_at, resume_at, stop_at, every, rest, log
        self.n = 0

    def step(self):
        """Call after every training step. Returns False when training must stop."""
        if self.rest:
            time.sleep(self.rest)
        self.n += 1
        if self.n % self.every:
            return True
        t = gpu_temp()
        if t is None:
            return True
        if t >= self.stop_at:
            self.log(f'GPU {t}C >= {self.stop_at}C: saving and stopping'); return False
        if t >= self.pause_at:
            self.log(f'GPU {t}C: pausing until {self.resume_at}C')
            while True:
                time.sleep(10)
                t = gpu_temp()
                if t is None or t <= self.resume_at:
                    break
                if t >= self.stop_at:
                    self.log(f'GPU {t}C: saving and stopping'); return False
            self.log(f'GPU {t}C: resuming')
        return True
