"""Dictates three sentences to Bolo: public/sound/dictation.mp3 and, with the same times, src/dictation.json.

    pip install kokoro-onnx imageio-ffmpeg numpy scipy
    python tools/build_dictation.py  <kokoro model, .onnx>  <voices, .bin>  <bolo-cli.exe>  <its data folder>

The voice is synthetic: Kokoro-82M (Apache License 2.0), one of its Hindi voices, which speaks these Urdu
sentences as well. Everything after that is the real thing. Bolo hears the recording, and the page shows what
it understood and what it made of it, word for word. Whoever changes a sentence gets another answer, and if it
is wrong, then it is wrong here too. Only the moments at which the single words appear are worked out below,
from their length and the pauses.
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
AUDIO = SITE / "public" / "sound" / "dictation.mp3"
TIMES = SITE / "src" / "dictation.json"

VOICE = "hm_omega"
PAUSE = 0.5        # seconds of silence between two sentences
PICTURES = 30      # levels a second, for the orb

# mode of Bolo, its name on the button, what is said
SCRIPT = [
    ("clean", "Clean", "कल सुबह दस बजे लैब में ईसीजी का टेस्ट है, इलेक्ट्रोड्स साथ ले आना।"),
    ("english", "To English", "डॉक्टर साहब ने कहा है कि मरीज़ की ईसीजी दोबारा करो।"),
    ("commit", "Commit note", "ईसीजी के सिग्नल में मेन्स हम आ रहा था, पचास हर्ट्ज़ का नॉच फ़िल्टर लगा दिया।"),
]


def say(model: Kokoro, sentence: str) -> tuple[np.ndarray, int]:
    """One sentence without the silence at its ends, as loud as all the others."""
    audio, rate = model.create(sentence, voice=VOICE, speed=1.0, lang="hi")
    audio = np.asarray(audio, dtype=np.float64)
    loud = np.flatnonzero(np.abs(audio) > 0.012)
    audio = audio[max(0, loud[0] - 240) : loud[-1] + 900]
    return audio * (0.12 / np.sqrt(np.mean(audio[np.abs(audio) > 0.02] ** 2))), rate


class Bolo:
    def __init__(self, program: str, data: str, folder: Path):
        self.command = [program, "--data", data]
        self.folder = folder

    def ask(self, *arguments: str) -> str:
        done = subprocess.run([*self.command, *arguments], capture_output=True, encoding="utf-8", check=True)
        return done.stdout.strip()

    def hear(self, name: str, audio: np.ndarray, rate: int) -> str:
        wav = self.folder / f"{name}.wav"
        wavfile.write(wav, rate, (np.clip(audio, -1, 1) * 32767).astype(np.int16))
        self.ask("transcribe", str(wav), "--format", "json", "--out", str(self.folder))
        heard = json.loads((self.folder / f"{name}.json").read_text(encoding="utf-8"))
        return " ".join(segment["text"].strip() for segment in heard["segments"])

    def finish(self, mode: str, text: str) -> str:
        return self.ask("rewrite", "--mode", mode, text)


def loudness(audio: np.ndarray, rate: int, low: float, high: float) -> np.ndarray:
    """How loud a band is in every picture, from 0 to 1."""
    band = signal.sosfiltfilt(signal.butter(3, [low, high], btype="band", fs=rate, output="sos"), audio)
    count = int(np.ceil(len(audio) / rate * PICTURES))
    windows = [band[int(i * rate / PICTURES) : int((i + 1.6) * rate / PICTURES)] for i in range(count)]
    level = np.array([np.sqrt(np.mean(window**2)) if len(window) else 0.0 for window in windows])
    return np.clip(level / np.percentile(level, 96), 0, 1) ** 0.75


def moments(words: list[str], audio: np.ndarray, rate: int) -> list[float]:
    """When each word has been said: its share of the letters, counted only while there is a voice."""
    level = loudness(audio, rate, 90, 5000)
    voiced = np.cumsum(level > 0.12)
    letters = np.cumsum([len(word) + 1 for word in words])
    return [float(np.searchsorted(voiced, voiced[-1] * share) / PICTURES) for share in letters / letters[-1]]


if __name__ == "__main__":
    kokoro = Kokoro(sys.argv[1], sys.argv[2])
    pieces, sentences = [], []
    clock = 0.1
    with tempfile.TemporaryDirectory() as place:
        folder = Path(place)
        bolo = Bolo(sys.argv[3], sys.argv[4], folder)
        for mode, label, sentence in SCRIPT:
            audio, rate = say(kokoro, sentence)
            heard = bolo.hear(mode, audio, rate)
            words = heard.split()
            lasts = len(audio) / rate
            sentences.append(
                {
                    "id": mode,
                    "label": label,
                    "from": round(clock, 2),
                    "lasts": round(lasts, 2),
                    "heard": [[word, round(at, 2)] for word, at in zip(words, moments(words, audio, rate))],
                    "written": bolo.finish(mode, heard),
                    # The voice itself, and the hissing sounds, in hundredths.
                    "voice": [round(100 * level) for level in loudness(audio, rate, 90, 900)],
                    "hiss": [round(100 * level) for level in loudness(audio, rate, 2200, 7000)],
                }
            )
            print(f"{label}: {heard}\n    -> {sentences[-1]['written']}")
            pieces.append((clock, audio))
            clock += lasts + PAUSE

        mix = np.zeros(int(clock * rate))
        for begins, audio in pieces:
            first = int(begins * rate)
            mix[first : first + len(audio)] += audio[: len(mix) - first]
        mix = np.tanh(mix / np.abs(mix).max() * 1.2) / np.tanh(1.2) * 0.86
        wav = folder / "dictation.wav"
        wavfile.write(wav, rate, (mix * 32767).astype(np.int16))
        AUDIO.parent.mkdir(exist_ok=True)
        options = ["-c:a", "libmp3lame", "-b:a", "40k", "-ar", "24000", "-ac", "1"]
        subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), "-y", "-loglevel", "error", "-i", str(wav), *options, str(AUDIO)], check=True)

    credit = "Spoken by a synthetic voice: Kokoro-82M, Apache 2.0. Heard and written by Bolo. See tools/build_dictation.py."
    lines = ",\n".join(f"    {json.dumps(sentence, ensure_ascii=False)}" for sentence in sentences)
    TIMES.write_text(
        f'{{\n  "credit": "{credit}",\n  "pictures": {PICTURES},\n  "sentences": [\n{lines}\n  ]\n}}\n', encoding="utf-8", newline="\n"
    )
    print(f"{AUDIO.name}: {len(mix) / rate:.1f} s, {AUDIO.stat().st_size / 1024:.0f} KB; {TIMES.name}: {TIMES.stat().st_size / 1024:.1f} KB")
