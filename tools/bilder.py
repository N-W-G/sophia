"""Schneidet die Porträts in bilder/ aus heruntergeladenen Vorlagen zu (Seitenverhältnis 4:5, 480 × 600).

Aufruf:  python tools/bilder.py <ordner-mit-vorlagen>
Herkunft und Rechte jeder Vorlage stehen in _daten/bilder.yml. Fertige Bilder liegen im Repo.
"""
import sys
from pathlib import Path

from PIL import Image

Image.MAX_IMAGE_PIXELS = 3e8
ZIEL = Path(__file__).resolve().parent.parent / "bilder"
# Person: (Vorlage, linker Rand, oberer Rand, Breite)
SCHNITT = {
    "sokrates": ("sokg.img", 2235, 765, 540),
    "platon": ("schule.img", 1833, 1505, 235),
    "aristoteles": ("schule.img", 1990, 1500, 235),
    "augustinus": ("aug1.jpg", 440, 130, 760),
    "thomas-von-aquin": ("thomas.jpg", 330, 230, 720),
    "luther": ("luther1.jpg", 40, 15, 500),
    "kant": ("kant2.jpg", 190, 100, 640),
    "nietzsche": ("nietz2.jpg", 270, 20, 880),
    "arendt": ("arendt3.jpg", 60, 40, 1160),
    "hume": ("hume.jpg", 1000, 450, 3300),
    "rousseau": ("rousseau.jpg", 40, 40, 900),
    "sartre": ("sartre.jpg", 180, 30, 1230),
    "nussbaum": ("nussbaum.jpg", 60, 20, 680),
    "feyerabend": ("feyerabend.jpg", 170, 30, 330),
    "habermas": ("habermas.jpg", 240, 220, 2000),
    "comte-sponville": ("comte.jpg", 60, 0, 2050),
    "vorsokratiker": ("vorsokratiker.img", 0, 0, 330),
    "epikur": ("epikur.img", 40, 60, 2450),
    "descartes": ("descartes.img", 190, 70, 480),
    "hobbes": ("hobbes.img", 250, 100, 1150),
    "locke": ("locke.img", 130, 20, 480),
    "mill": ("mill.img", 60, 20, 1000),
    "schopenhauer": ("schopenhauer.img", 285, 90, 1350),
    "marx": ("marx.img", 315, 230, 480),
    "feuerbach": ("feuerbach.img", 106, 15, 300),
    "freud": ("freud.img", 300, 60, 1000),
    "jonas": ("jonas.img", 900, 200, 2600),
    "barth": ("barth.img", 45, 20, 230),
    "bonhoeffer": ("bonhoeffer.img", 60, 0, 330),
}
ZIEL.mkdir(exist_ok=True)
for name, (datei, x, y, b) in SCHNITT.items():
    if not (Path(sys.argv[1]) / datei).exists():
        continue   # Vorlage nicht in diesem Ordner: vorhandenes Bild behalten
    with Image.open(Path(sys.argv[1]) / datei) as i:
        i.convert("RGB").crop((x, y, x + b, y + b * 5 // 4)).resize((480, 600), Image.LANCZOS).save(ZIEL / f"{name}.webp", quality=82, method=6)
    print(name, (ZIEL / f"{name}.webp").stat().st_size // 1024, "KB")
