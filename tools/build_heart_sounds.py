"""Cuts the first and the second heart sound out of a real phonocardiogram.

    pip install numpy scipy
    python tools/build_heart_sounds.py

The recording is a0094 of the PhysioNet/CinC Challenge 2016, a normal heart, published under the Open
Data Commons Attribution License 1.0: https://physionet.org/content/challenge-2016/1.0.0/

The page strikes both sounds one by one, in step with the beating heart (src/sound/sounds.js), and draws
them on the strip of UPEC (src/film/traces.js). Six different beats, so that no two are alike.
"""

import io
import json
import urllib.request
from pathlib import Path

import numpy as np
from scipy import signal
from scipy.io import wavfile

RECORDING = "https://physionet.org/files/challenge-2016/1.0.0/training-a/a0094.wav"
TARGET = Path(__file__).resolve().parent.parent / "public" / "sound" / "heart.json"
BEATS = 6
LOUDEST = 500  # the samples are whole numbers up to this one

# Seconds before and after the loudest moment of each sound.
FIRST = (0.07, 0.15)
SECOND = (0.05, 0.12)


def cut(samples: np.ndarray, rate: int, centre: int, before: float, after: float) -> np.ndarray | None:
    """One sound with soft ends."""
    first, last = centre - int(before * rate), centre + int(after * rate)
    if first < 0 or last > len(samples):
        return None
    piece = samples[first:last].copy()
    rise, fall = int(0.018 * rate), int(0.05 * rate)
    piece[:rise] *= np.sin(np.linspace(0, np.pi / 2, rise)) ** 2
    piece[-fall:] *= np.cos(np.linspace(0, np.pi / 2, fall)) ** 2
    return piece


def find_beats(samples: np.ndarray, rate: int) -> list[tuple[int, int]]:
    """The places of both sounds. The shorter pause of a cycle lies between the first and the second."""
    envelope = np.abs(signal.hilbert(samples))
    envelope = signal.sosfiltfilt(signal.butter(2, 18, fs=rate, output="sos"), envelope)
    peaks, _ = signal.find_peaks(envelope, height=np.percentile(envelope, 90), distance=int(0.2 * rate))
    return [(left, right) for left, right in zip(peaks[:-1], peaks[1:]) if 0.28 < (right - left) / rate < 0.40]


def likeness(a: np.ndarray, b: np.ndarray) -> float:
    return float(np.correlate(a, b, "full").max() / (np.linalg.norm(a) * np.linalg.norm(b)))


if __name__ == "__main__":
    with urllib.request.urlopen(RECORDING, timeout=60) as response:
        rate, raw = wavfile.read(io.BytesIO(response.read()))
    samples = raw.astype(float) / np.abs(raw).max()
    samples = signal.sosfiltfilt(signal.butter(3, [26, 520], btype="band", fs=rate, output="sos"), samples)

    beats = []
    for left, right in find_beats(samples, rate):
        one, two = cut(samples, rate, left, *FIRST), cut(samples, rate, right, *SECOND)
        if one is None or two is None:
            continue
        pause = samples[right + int(0.16 * rate) : right + int(0.36 * rate)]
        beats.append({"one": one, "two": two, "noise": np.sqrt(np.mean(pause**2) / np.mean(one**2))})
    usual = np.mean([beat["one"] for beat in beats], axis=0)

    # The best are quiet between the sounds and look like the average beat.
    best = sorted(beats, key=lambda beat: beat["noise"] - 0.4 * likeness(beat["one"], usual))[:BEATS]
    peak = max(np.abs(beat[name]).max() for beat in best for name in ("one", "two"))
    whole = lambda values: [int(round(value / peak * LOUDEST)) for value in values]
    TARGET.parent.mkdir(exist_ok=True)
    TARGET.write_text(
        json.dumps(
            {
                "source": "PhysioNet/CinC Challenge 2016, recording a0094, ODC-BY 1.0",
                "rate": rate,
                "first": {"before": FIRST[0], "beats": [whole(beat["one"]) for beat in best]},
                "second": {"before": SECOND[0], "beats": [whole(beat["two"]) for beat in best]},
            },
            separators=(",", ":"),
        ),
        encoding="utf-8",
    )
    print(f"{TARGET.name}: {len(best)} of {len(beats)} beats, {TARGET.stat().st_size / 1024:.1f} KB")
