"""Lets the seven agents of MedArgue argue: public/sound/argument.mp3 and, with the same times, src/argument.json.

    pip install kokoro-onnx imageio-ffmpeg numpy scipy
    python tools/build_voices.py  <kokoro model, .onnx>  <voices, .bin or .npz>

The voices are synthetic. They come from Kokoro-82M (Apache License 2.0), an open model that runs on any PC:
https://github.com/thewh1teagle/kokoro-onnx has the model and the voices. Nobody's voice was cloned.

The case is made up, the medicine is not: a depressed PR segment speaks for pericarditis, equal pulses do
not rule out an aortic dissection, and a low D-dimer makes one unlikely.
"""

import json
import subprocess
import sys
import tempfile
from pathlib import Path

import imageio_ffmpeg
import numpy as np
from kokoro_onnx import Kokoro
from scipy import signal
from scipy.io import wavfile

SITE = Path(__file__).resolve().parent.parent
AUDIO = SITE / "public" / "sound" / "argument.mp3"
TIMES = SITE / "src" / "argument.json"

# voice, seat at the table in src/film/panel.js, place between the left ear (-1) and the right (1)
SPEAKERS = {
    "george": ("bm_george", 0, 0.05),
    "bella": ("af_bella", 1, -0.55),
    "michael": ("am_michael", 4, 0.60),
    "emma": ("bf_emma", 6, -0.25),
    "fenrir": ("am_fenrir", 3, 0.30),
}

# who, what, how fast, seconds of pause before it (below zero he interrupts), to whom, whether he disagrees
SCRIPT = [
    ("george", "Fifty-four, chest pain since this morning.", 1.08, 0.00, "bella", 0),
    ("bella", "Pericarditis. The P R segment is depressed.", 1.12, 0.10, "george", 0),
    ("michael", "No! The pain goes through to his back. That could be a dissection.", 1.16, -0.30, "bella", 1),
    ("bella", "With equal pulses?", 1.12, -0.12, "michael", 1),
    ("michael", "Equal pulses don't rule it out!", 1.16, -0.10, "bella", 1),
    ("emma", "The D-dimer is low.", 1.08, 0.06, "michael", 1),
    ("george", "Says who? Show me the paper.", 1.10, -0.05, "emma", 1),
    ("emma", "Checked. The D O I is real.", 1.10, 0.10, "george", 0),
    ("fenrir", "Then dissection moves down the list.", 1.12, 0.05, "michael", 0),
    ("michael", "I still object!", 1.10, 0.02, "fenrir", 1),
    ("bella", "Of course you do.", 1.08, -0.18, "michael", 1),
]

# What the others say meanwhile, half heard: who, what, from which second, from where.
MURMUR = [
    ("fenrir", "Look at the lactate again. That is not what the study says.", 0.3, 0.55),
    ("emma", "Which study? The one with forty patients?", 3.2, -0.75),
    ("george", "Read the inclusion criteria before you quote it.", 5.6, -0.40),
    ("fenrir", "I did read them. Twice.", 7.6, 0.75),
    ("bella", "Then read them a third time.", 9.2, 0.35),
    ("emma", "What does the ultrasound say? Nobody asked for one.", 10.6, -0.80),
]

# How the letters are written that the model has to spell.
WRITTEN = {"P R": "PR", "D O I": "DOI"}


def say(model: Kokoro, who: str, sentence: str, speed: float) -> tuple[np.ndarray, int]:
    """One sentence without the silence at its ends, as loud as all the others."""
    voice = SPEAKERS[who][0]
    audio, rate = model.create(sentence, voice=voice, speed=speed, lang="en-gb" if voice[0] == "b" else "en-us")
    audio = np.asarray(audio, dtype=np.float64)
    loud = np.flatnonzero(np.abs(audio) > 0.012)
    audio = audio[max(0, loud[0] - 240) : loud[-1] + 900]
    return audio * (0.12 / np.sqrt(np.mean(audio[np.abs(audio) > 0.02] ** 2))), rate


def between_the_ears(audio: np.ndarray, pan: float, rate: int) -> np.ndarray:
    """Louder on one side, and a little later on the other: that is how one hears where somebody sits."""
    angle = (pan + 1) * np.pi / 4
    late = np.zeros(int(abs(pan) * 0.00055 * rate))
    sides = [audio * np.cos(angle), audio * np.sin(angle)]
    first, second = (1, 0) if pan > 0 else (0, 1)
    sides[first] = np.concatenate([sides[first], late])
    sides[second] = np.concatenate([late, sides[second]])
    return np.stack(sides, axis=1)


if __name__ == "__main__":
    model = Kokoro(sys.argv[1], sys.argv[2])
    turns, spoken = [], []
    clock = 0.35
    for who, sentence, speed, pause, target, against in SCRIPT:
        audio, rate = say(model, who, sentence, speed)
        begins = clock + pause
        clock = begins + len(audio) / rate
        spoken.append((audio, begins, SPEAKERS[who][2]))
        for spelled, written in WRITTEN.items():
            sentence = sentence.replace(spelled, written)
        turns.append(
            {
                "from": round(begins, 2),
                "to": round(clock, 2),
                "seat": SPEAKERS[who][1],
                "target": SPEAKERS[target][1],
                "against": against,
                "says": sentence,
            }
        )
    # The murmur stands further away: darker and softer.
    distance = signal.butter(2, [220, 1500], btype="band", fs=rate, output="sos")
    for who, sentence, begins, pan in MURMUR:
        spoken.append((signal.sosfilt(distance, say(model, who, sentence, 1.05)[0]) * 0.42, begins, pan))

    mix = np.zeros((int((clock + 0.7) * rate), 2))
    for audio, begins, pan in spoken:
        track = between_the_ears(audio, pan, rate)
        first = int(begins * rate)
        mix[first : first + len(track)] += track[: len(mix) - first]
    fade = int(0.5 * rate)
    mix[-fade:] *= np.linspace(1, 0, fade)[:, None]
    mix = np.tanh(mix / np.abs(mix).max() * 1.25) / np.tanh(1.25) * 0.86

    AUDIO.parent.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as folder:
        wav = Path(folder) / "argument.wav"
        wavfile.write(wav, rate, (mix * 32767).astype(np.int16))
        encoder = imageio_ffmpeg.get_ffmpeg_exe()
        options = ["-c:a", "libmp3lame", "-b:a", "56k", "-ar", "24000", "-joint_stereo", "1"]
        subprocess.run([encoder, "-y", "-loglevel", "error", "-i", str(wav), *options, str(AUDIO)], check=True)
    TIMES.write_text(
        json.dumps(
            {"credit": "Spoken by synthetic voices: Kokoro-82M, Apache 2.0. See tools/build_voices.py.", "turns": turns},
            indent=2,
            ensure_ascii=False,
        )
        + "\n",
        encoding="utf-8",
        newline="\n",
    )
    print(f"{AUDIO.name}: {len(mix) / rate:.1f} s, {AUDIO.stat().st_size / 1024:.0f} KB")
