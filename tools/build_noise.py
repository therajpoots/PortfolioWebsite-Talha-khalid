"""Adds single kinds of noise to public/film/signals.json, made with Biosim itself.

    pip install biosignal-simulator
    python tools/build_noise.py

The film lays them over the clean signals live, see src/film/ridge.js. Every row can be looped:
its end is blended into its beginning.
"""

import json
from pathlib import Path

import numpy as np
from biosignal_simulator import (
    BaselineWander, BaselineWanderConfig, MotionArtifact, MotionArtifactConfig, PacketLossConfig, PacketLossNoise,
    PowerlineNoise, PowerlineNoiseConfig,
)

FILE = Path(__file__).resolve().parent.parent / "public" / "film" / "signals.json"
FS = 200.0
BLEND = 160


def looped(values: np.ndarray, samples: int) -> np.ndarray:
    ramp = np.linspace(0, 1, BLEND)
    ring = values[:samples].copy()
    ring[:BLEND] = values[:BLEND] * ramp + values[samples : samples + BLEND] * (1 - ramp)
    return ring


def levelled(values: np.ndarray, size: float) -> np.ndarray:
    values = values - values.mean()
    return values / values.std() * size


if __name__ == "__main__":
    data = json.loads(FILE.read_text())
    samples, unit = data["samples"], data["unit"]
    length = samples + BLEND
    drift = BaselineWander(BaselineWanderConfig(amplitude=1.0, trend_fraction=0.0, resp_fraction=0.65, drift_fraction=0.35, seed=5))
    motion = MotionArtifact(MotionArtifactConfig(lf_amplitude=0.5, enable_impacts=True, impact_rate_hz=0.9, impact_amplitude=2.4, enable_cable=True, seed=11))
    hum = PowerlineNoise(PowerlineNoiseConfig(f_line_hz=50.0, amplitude=1.0, amplitude_mod_depth=0.35, n_harmonics=1, seed=3))
    loss = PacketLossNoise(PacketLossConfig(loss_rate=0.34, burst_length_samples=26, interpolation_mode="zero", seed=8))
    rows = {
        "drift": looped(levelled(drift.generate(length, FS), 0.62), samples),
        "motion": looped(levelled(motion.generate(length, FS), 0.42), samples),
        "hum": looped(levelled(hum.generate(length, FS), 0.32), samples),
        # 1 where a packet arrived, 0 where it was lost.
        "loss": loss.apply(np.ones(samples))[0],
    }
    data["noises"] = {
        name: np.diff(np.round(values / unit).astype(int), prepend=0).tolist() for name, values in rows.items()
    }
    FILE.write_text(json.dumps(data, separators=(",", ":")))
    print({name: (round(float(values.min()), 2), round(float(values.max()), 2)) for name, values in rows.items()}, FILE.stat().st_size)
