"""Copy and resize reference images into public/assets, record their sizes in src/content/imageSizes.json
(the scene is built from these before the images finish loading), and pack logo paths into src/content/logos.json.

    python scripts/prepare_assets.py

Sources: ../Image references (John's files) and ../sketches/src/icons (Simple Icons 13.21.0 SVGs; java.svg is from Simple Icons 5.24.0, the last release that shipped the Java cup).
Re-run after adding images or logos.
"""
import json
import pathlib
import re

from PIL import Image

app = pathlib.Path(__file__).resolve().parent.parent
refs = app.parent / "Image references"
icons = app.parent / "sketches" / "src" / "icons"
out = app / "public" / "assets"
out.mkdir(parents=True, exist_ok=True)

IMAGES = {
    "climb.jpg": ("icons/Climbing icon.png", 1400),
    "creations-icon.png": ("icons/Creations icon.png", 700),
    "education-icon.jpg": ("icons/Education Icon.png", 600),
    "portrait.jpg": ("photos/head portrait.png", 700),
    "shot.jpg": ("inspiration/Screenshot 2026-10-27 185633.png", 1500),
    "site-devops.jpg": ("screenshots/devops.png", 1400),
    "site-nyao.jpg": ("screenshots/NyaoSoftware.png", 1400),
    "site-lsa.jpg": ("screenshots/Little Sparrows academy.png", 1400),
    "site-portfolio.jpg": ("screenshots/portfolio.png", 1400),
}
sizes = {}
for name, (src, size) in IMAGES.items():
    im = Image.open(refs / src)
    im.thumbnail((size, size))
    if name.endswith(".png"):
        im.save(out / name, optimize=True)
    else:
        im.convert("RGB").save(out / name, quality=84)
    sizes[name] = list(im.size)
(app / "src" / "content" / "imageSizes.json").write_text(json.dumps(dict(sorted(sizes.items())), separators=(",", ":")) + "\n", encoding="utf-8")

logos = {}
for svg in sorted(icons.glob("*.svg")):
    text = svg.read_text(encoding="utf-8")
    logos[svg.stem] = {
        "title": re.search(r"<title>(.*?)</title>", text).group(1),
        "d": re.search(r' d="([^"]+)"', text).group(1),
    }
(app / "src" / "content" / "logos.json").write_text(json.dumps(logos, indent=0), encoding="utf-8")
print(len(IMAGES), "images,", len(logos), "logos")
