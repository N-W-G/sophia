"""Kontaktbogen zur Sichtprüfung: python tools/bogen.py <ziel.png> name:seite name:seite …  (Seiten aus texte/)"""
import sys

import pymupdf

ziel, *stellen = sys.argv[1:]
B, H = 230, 340
spalten = (len(stellen) + 1) // 2
bogen = pymupdf.open()
blatt = bogen.new_page(width=B * spalten, height=H * 2)
for k, stelle in enumerate(stellen):
    name, seite = stelle.split(":")
    d = pymupdf.open(f"texte/{name}.pdf")
    n = min(int(seite), len(d))
    x, y = (k % spalten) * B, (k // spalten) * H
    blatt.insert_image(pymupdf.Rect(x, y, x + B, y + H), pixmap=d[n - 1].get_pixmap(dpi=80))
    blatt.insert_text((x + 5, y + 12), f"{name} {n}/{len(d)}", color=(1, 0, 0))
blatt.get_pixmap(dpi=110).save(ziel)
