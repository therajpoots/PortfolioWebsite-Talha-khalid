"""Seals the mail address and the phone number of the contact page, so that robots cannot collect them.

    pip install numpy pillow scipy cryptography
    python tools/build_contact.py  <Anybody[wdth,wght].ttf>  <mail address>  <phone number>

It draws a few pictures with five letters each, as mountains in contour lines, and encrypts the
address once for every picture. The key comes out of the five letters (PBKDF2, 600 000 rounds,
then AES-256-GCM). Neither the letters nor the address stand anywhere in the site or in this
repository; whoever reads the picture can open it, in the browser and without any server.

Writes public/contact/*.webp and src/contact.json. The address is given on the command line and
must never be committed. Run it again for a new address or for new pictures.
"""

import base64
import json
import os
import secrets
import sys
from hashlib import pbkdf2_hmac
from pathlib import Path

import numpy as np
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import gaussian_filter, map_coordinates

ROOT = Path(__file__).resolve().parent.parent
PICTURES = ROOT / "public" / "contact"
SEALED = ROOT / "src" / "contact.json"

COUNT = 12
LETTERS = "ACFHJKLNPRTVXY"  # none that looks like another one in contour lines
LENGTH = 5
ROUNDS = 600_000

WIDTH, HEIGHT = 720, 264
FINE = 2  # drawn larger, then scaled down
INK = np.array([10.0, 5.0, 7.0])


def letter(font_file: str, sign: str, generator: np.random.Generator) -> Image.Image:
    font = ImageFont.truetype(font_file, 172)
    font.set_variation_by_axes([float(generator.uniform(82, 100)), float(generator.uniform(680, 820))])
    picture = Image.new("L", (300, 300), 0)
    ImageDraw.Draw(picture).text((150, 150), sign, fill=255, font=font, anchor="mm")
    lean = float(generator.uniform(-0.16, 0.16))
    picture = picture.transform(picture.size, Image.AFFINE, (1, lean, -150 * lean, 0, 1, 0), Image.BICUBIC)
    return picture.rotate(float(generator.uniform(-13, 13)), Image.BICUBIC)


def relief(font_file: str, answer: str, generator: np.random.Generator) -> np.ndarray:
    """Heights between 0 and about 1: the letters as plateaus on rolling ground."""
    plate = Image.new("L", (WIDTH, HEIGHT), 0)
    pictures = [letter(font_file, sign, generator) for sign in answer]
    pictures = [picture.crop(picture.getbbox()) for picture in pictures]
    gap = (WIDTH - sum(picture.width for picture in pictures)) / (LENGTH + 1)
    x = gap
    for picture in pictures:
        y = HEIGHT * 0.56 - picture.height / 2 + generator.uniform(-13, 13)
        plate.paste(255, (int(x + generator.uniform(-3, 3)), int(y)), picture)
        x += picture.width + gap
    letters = np.asarray(plate, dtype=float) / 255.0

    # The ground itself is bent, so no letter keeps its exact shape.
    rows, columns = np.mgrid[0:HEIGHT, 0:WIDTH].astype(float)
    bend = [gaussian_filter(generator.standard_normal((HEIGHT, WIDTH)), 34) for _ in range(2)]
    bend = [part / np.abs(part).max() * 8.0 for part in bend]
    letters = map_coordinates(letters, [rows + bend[0], columns + bend[1]], order=1, mode="constant")

    ground = gaussian_filter(generator.standard_normal((HEIGHT, WIDTH)), 26)
    ground = ground / np.abs(ground).max()
    # A few ridges run through the picture. People look past them, a program that hunts for edges does not.
    ridges = np.zeros((HEIGHT, WIDTH))
    for _ in range(3):
        start = generator.uniform(0.2, 0.9) * HEIGHT
        line = start + 34 * np.sin(np.arange(WIDTH) / generator.uniform(60, 130) + generator.uniform(0, 6))
        ridges = np.maximum(ridges, np.exp(-((rows - line[None, :]) / 3.4) ** 2))
    return gaussian_filter(letters, 2.6) + 0.17 * ground + 0.20 * ridges


def draw(heights: np.ndarray) -> Image.Image:
    """Lines from the back to the front; each hides what lies behind it."""
    width, height = WIDTH * FINE, HEIGHT * FINE
    picture = Image.new("RGB", (width, height), tuple(int(value) for value in INK))
    pen = ImageDraw.Draw(picture)
    columns = np.arange(0, WIDTH, 2)
    low = np.array([112.0, 20.0, 34.0])
    high = np.array([255.0, 226.0, 208.0])
    for row in np.arange(16, HEIGHT + 14, 6.4):
        level = heights[min(HEIGHT - 1, int(row)), columns]
        y = (row - 15.0 * level) * FINE
        x = columns * FINE
        outline = list(zip(x.tolist(), y.tolist()))
        pen.polygon([*outline, (width, height + 40), (0, height + 40)], fill=tuple(int(value) for value in INK))
        for i in range(len(outline) - 1):
            t = float(np.clip((level[i] + level[i + 1]) * 0.5, 0, 1)) ** 1.25
            color = low + (high - low) * t
            pen.line([outline[i], outline[i + 1]], fill=tuple(int(value) for value in color), width=3)
    return picture.resize((WIDTH, HEIGHT), Image.LANCZOS)


def seal(answer: str, secret: str) -> dict:
    salt = os.urandom(16)
    nonce = os.urandom(12)
    key = pbkdf2_hmac("sha256", answer.encode(), salt, ROUNDS, 32)
    sealed = AESGCM(key).encrypt(nonce, secret.encode(), None)
    return {name: base64.b64encode(value).decode() for name, value in [("salt", salt), ("nonce", nonce), ("sealed", sealed)]}


def main() -> None:
    font_file, mail, phone = sys.argv[1:4]
    secret = json.dumps({"mail": mail.strip().lower(), "phone": "".join(sign for sign in phone if sign.isdigit())})
    PICTURES.mkdir(parents=True, exist_ok=True)
    for old in PICTURES.glob("*.webp"):
        old.unlink()
    pictures = []
    for _ in range(COUNT):
        answer = "".join(secrets.choice(LETTERS) for _ in range(LENGTH))
        generator = np.random.default_rng(secrets.randbits(128))
        name = secrets.token_hex(4)
        target = PICTURES / f"{name}.webp"
        draw(relief(font_file, answer, generator)).save(target, "WEBP", quality=66, method=6)
        pictures.append({"picture": f"/contact/{name}.webp", **seal(answer, secret)})
        if "--show-answers" in sys.argv:
            print(name, answer, f"{target.stat().st_size / 1024:.0f} KB")
    SEALED.write_text(json.dumps({"rounds": ROUNDS, "length": LENGTH, "pictures": pictures}, indent=2) + "\n", encoding="utf-8")
    print(f"{COUNT} pictures, {sum(path.stat().st_size for path in PICTURES.glob('*.webp')) / 1024:.0f} KB together")


if __name__ == "__main__":
    main()
