"""Erzeugt die Pergament-Kacheln (hell/dunkel) und die gerissenen Kanten in theme/bild/. Selbst berechnet, also ohne fremde Bildrechte.

Aufruf: python tools/pergament.py   (braucht numpy und Pillow; nur nötig, wenn sich der Hintergrund ändern soll)
Gibt den schlechtesten Kontrast der Textfarben gegen die dunkelste/hellste Stelle aus.
"""
from pathlib import Path

import numpy as np
from PIL import Image

ZIEL = Path(__file__).resolve().parent.parent / "theme" / "bild"
N = 900
rng = np.random.default_rng(7)


def rauschen(exponent, dehnung=1.0):
    """Periodisches Rauschen: Die Kachel lässt sich ohne sichtbare Naht aneinanderlegen."""
    fx, fy = np.meshgrid(np.fft.fftfreq(N) * dehnung, np.fft.fftfreq(N))
    f = np.hypot(fx, fy)
    f[0, 0] = 1
    r = np.fft.ifft2(np.fft.fft2(rng.standard_normal((N, N))) / f**exponent).real
    return (r - r.mean()) / r.std()


wolken, fasern, korn = rauschen(1.9), rauschen(0.9, 5), rauschen(0.25)
flecken = np.clip(rauschen(1.5) - 1.5, 0, None)


def kachel(name, grund, wolke, faser, fleck):
    a = np.array(grund, float) + (wolken * faser[1] + fasern * faser[0] + korn * 1.1)[..., None] * np.array(wolke) + flecken[..., None] * np.array(fleck)
    a = np.clip(a, 0, 255).astype("uint8")
    Image.fromarray(a).save(ZIEL / name, quality=90, method=6)
    return a.reshape(-1, 3)


hell = kachel("pergament-hell.webp", (243, 232, 207), (1.0, 1.15, 1.6), (1.5, 3.6), (-9, -13, -20))
dunkel = kachel("pergament-dunkel.webp", (30, 28, 26), (1.0, .93, .83), (1.0, 2.3), (6, 5, 3))


BAHN = {"hell": ((166, 122, 58), .17), "dunkel": ((255, 228, 190), .07)}   # muss zu --bahn in theme/pergament.css passen
RISS = {"hell": "rgb(120,82,28)", "dunkel": "rgb(0,0,0)"}


def kante(oben):
    """Gerissener Rand als schmaler Streifen, 1200 px breit und periodisch. Ein kleines Bild statt
    einer CSS-Maske über den ganzen Abschnitt ist für den Browser weniger Arbeit."""
    x = np.linspace(0, 1, 151)
    y = sum(rng.uniform(.3, 1) / k**.55 * np.sin(2 * np.pi * (k * x + rng.uniform())) for k in range(2, 46))
    y = 3 + 11 * (y - y.min()) / (y.max() - y.min())
    p = " ".join(f"{1200 * a:.0f},{(b if oben else 18 - b):.1f}" for a, b in zip(x, y))
    ende = "1200,18 0,18" if oben else "1200,0 0,0"
    for modus, (farbe, deckung) in BAHN.items():
        (ZIEL / f"kante-{'oben' if oben else 'unten'}-{modus}.svg").write_text(
            f'<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="18"><polygon points="{p} {ende}" fill="rgb{farbe}" fill-opacity="{deckung}"/>'
            f'<polyline points="{p}" fill="none" stroke="{RISS[modus]}" stroke-opacity=".42" stroke-width="1.6"/></svg>\n', encoding="utf-8")


kante(True)
kante(False)


def leucht(c):
    c = np.asarray(c, float) / 255
    c = np.where(c <= .03928, c / 12.92, ((c + .055) / 1.055) ** 2.4)
    return c @ np.array([.2126, .7152, .0722])


def misch(a, farbe, anteil):
    return a * (1 - anteil) + np.array(farbe) * anteil


hexa = lambda h: [int(h[i:i + 2], 16) for i in (1, 3, 5)]
for name, bild, band, farben in [
    ("hell", hell, BAHN["hell"], ["#2a2118", "#5a4a37", "#1a5558", "#7f2346", "#2f4a86", "#3f5a1c", "#6b4a0b", "#22552f", "#8a2916", "#6d4604"]),
    ("dunkel", dunkel, BAHN["dunkel"], ["#efe9df", "#c6beb1", "#93d3c7", "#f2abc2", "#a9bff5", "#b9d58b", "#f0c36a", "#a0d6a5", "#f6aa96", "#edc47a"])]:
    for flaeche, b in (("Grund", bild), ("Bahn", misch(bild, *band))):
        l = np.quantile(leucht(b), [.0005, .9995])
        k = {h: round(min((max(leucht(hexa(h)), x) + .05) / (min(leucht(hexa(h)), x) + .05) for x in l), 1) for h in farben}
        print(name, flaeche, k)
