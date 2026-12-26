"""Cuts the typefaces down to what the site uses.

    pip install fonttools brotli
    python tools/build_fonts.py  <folder with the variable TTFs from github.com/google/fonts>

Anybody (Tyler Finck), Mona Sans (GitHub) and Noto Nastaliq Urdu (Google) are licensed under the
SIL Open Font License 1.1. The third one only sets the signature at the end of the page.
"""

import sys
from io import BytesIO
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

OUTPUT = Path(__file__).resolve().parent.parent / "public" / "fonts"
LATIN = "".join(chr(code) for code in range(0x20, 0x7F))
EXTRA = "\u00a0©®°±²³µ·×÷éÉèöüäßçñóáíÄÖÜ–—‘’“”•…‹›«»€™−≈≤≥"


def build(source: Path, target: str, limits: dict, text: str = LATIN + EXTRA, features: tuple = ()) -> None:
    # Written out and read back, so that the variation tables are complete before subsetting.
    buffer = BytesIO()
    instancer.instantiateVariableFont(TTFont(source), limits).save(buffer)
    font = TTFont(buffer)
    options = subset.Options()
    options.flavor = "woff2"
    options.layout_features = list(features) or ["kern", "liga", "calt", "tnum", "case", "ccmp", "locl"]
    options.hinting = False
    options.notdef_outline = True
    subsetter = subset.Subsetter(options)
    subsetter.populate(text=text)
    subsetter.subset(font)
    OUTPUT.mkdir(parents=True, exist_ok=True)
    subset.save_font(font, str(OUTPUT / target), options)
    print(f"{target}: {(OUTPUT / target).stat().st_size / 1024:.1f} KB")


if __name__ == "__main__":
    folder = Path(sys.argv[1])
    build(next(folder.glob("*Anybody[[]wdth,wght].ttf")), "anybody.woff2", {"wdth": (75, 150), "wght": (200, 700)})
    build(next(folder.glob("*MonaSans[[]wdth,wght].ttf")), "mona-sans.woff2", {"wdth": 100, "wght": (300, 700)})
    build(next(folder.glob("*NotoNastaliqUrdu[[]wght].ttf")), "signature.woff2", {"wght": 400}, text="رانا طلحہ خالد", features=("*",))
