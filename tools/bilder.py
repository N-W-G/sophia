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
    "stoiker": ("stoa.img", 180, 50, 570),
    "machiavelli": ("machiavelli.img", 270, 70, 420),
    "bacon": ("bacon.img", 230, 0, 480),
    "spinoza": ("spinoza.img", 200, 30, 520),
    "pascal": ("pascal.img", 75, 25, 240),
    "leibniz": ("leibniz.img", 240, 40, 540),
    "bentham": ("bentham.img", 100, 40, 420),
    "hegel": ("hegel.img", 170, 130, 680),
    "kierkegaard": ("kierkegaard.img", 30, 15, 250),
    "schleiermacher": ("schleiermacher.img", 150, 80, 330),
    "soelle": ("soelle.img", 780, 40, 1700),
    "adorno": ("adorno.img", 45, 15, 245),
    "beauvoir": ("beauvoir.img", 10, 40, 480),
    "singer": ("singer.img", 90, 100, 640),
    "kueng": ("kueng.img", 90, 20, 470),
    "rahner": ("rahner.img", 0, 60, 440),
    "moltmann": ("moltmann.img", 400, 5, 320),
    "heidegger": ("heidegger.img", 62, 15, 195),
    "wittgenstein": ("wittgenstein.img", 25, 5, 235),
    "weber": ("weber.img", 290, 70, 330),
    "calvin": ("calvin.img", 260, 110, 440),
    "morus": ("morus.img", 240, 50, 540),
    "paulus": ("paulus.img", 245, 130, 377),
    "levinas": ("levinas.img", 155, 138, 570),
    "hildegard": ("hildegard.img", 253, 404, 560),
    "averroes": ("averroes.img", 88, 0, 176),
    "konfuzius": ("konfuzius.img", 56, 19, 200),
    "laozi": ("laozi.img", 300, 100, 348),
    "zhuangzi": ("zhuangzi.img", 366, 341, 427),
    "buddha": ("buddha.img", 238, 48, 470),
}
ZIEL.mkdir(exist_ok=True)
for name, (datei, x, y, b) in SCHNITT.items():
    if not (Path(sys.argv[1]) / datei).exists():
        continue   # Vorlage nicht in diesem Ordner: vorhandenes Bild behalten
    with Image.open(Path(sys.argv[1]) / datei) as i:
        i.convert("RGB").crop((x, y, x + b, y + b * 5 // 4)).resize((480, 600), Image.LANCZOS).save(ZIEL / f"{name}.webp", quality=82, method=6)
    print(name, (ZIEL / f"{name}.webp").stat().st_size // 1024, "KB")
