#!/usr/bin/env python3
"""Generate Android launcher icons (mipmap-*) from www/release/icon-512.png.

Outputs:
  android-icons/res/mipmap-*/ic_launcher.png            (legacy square)
  android-icons/res/mipmap-*/ic_launcher_round.png      (legacy round)
  android-icons/res/mipmap-*/ic_launcher_foreground.png (adaptive foreground, 66% safe zone)
  store-assets/icon-512.png                             (Play Console listing icon)
"""
from PIL import Image, ImageDraw
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "www" / "release" / "icon-512.png"

# mdpi, hdpi, xhdpi, xxhdpi, xxxhdpi
LEGACY = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
FOREGROUND = {"mdpi": 108, "hdpi": 162, "xhdpi": 216, "xxhdpi": 324, "xxxhdpi": 432}
# Adaptive icon foreground visible area = 66/108 of the canvas; keep the artwork inside it
# (the remaining margin is filled by ic_launcher_background #0F0D1A).
FG_SCALE = 0.66


def circular_mask(size: int) -> Image.Image:
    mask = Image.new("L", (size * 4, size * 4), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, size * 4 - 1, size * 4 - 1), fill=255)
    return mask.resize((size, size), Image.LANCZOS)


def main() -> None:
    src = Image.open(SRC).convert("RGB")
    base = ROOT / "android-icons" / "res"
    for density, size in LEGACY.items():
        out = base / f"mipmap-{density}"
        out.mkdir(parents=True, exist_ok=True)

        square = src.resize((size, size), Image.LANCZOS)
        square.save(out / "ic_launcher.png")

        rnd = square.convert("RGBA")
        rnd.putalpha(circular_mask(size))
        rnd.save(out / "ic_launcher_round.png")

        fg_size = FOREGROUND[density]
        inner = round(fg_size * FG_SCALE)
        fg = Image.new("RGBA", (fg_size, fg_size), (0, 0, 0, 0))
        art = square.resize((inner, inner), Image.LANCZOS)
        off = (fg_size - inner) // 2
        fg.paste(art, (off, off))
        fg.save(out / "ic_launcher_foreground.png")

    store = ROOT / "store-assets"
    store.mkdir(exist_ok=True)
    src.resize((512, 512), Image.LANCZOS).save(store / "icon-512.png")
    print("generated launcher icons from", SRC)


if __name__ == "__main__":
    main()
