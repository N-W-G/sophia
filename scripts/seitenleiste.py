"""post-render: schreibt die Personen in der Seitenleiste als „Nachname, Vorname“, weil sie dort auch so sortiert sind.

Quarto nimmt für die Seitenleiste immer den Seitentitel („Immanuel Kant“). Der Titel soll aber auf der Seite selbst,
in der Suche und auf den Karteikarten bleiben, deshalb wird nur der Text in der Leiste ersetzt.
"""
import html
import json
import os
import re
from pathlib import Path

WURZEL = Path(__file__).resolve().parent.parent
SITE = Path(os.environ.get("QUARTO_PROJECT_OUTPUT_DIR", WURZEL / "_site"))
personen = json.loads((WURZEL / "_daten" / "personen.json").read_text(encoding="utf-8"))["personen"]
name = {p["seite"].removeprefix("personen/"): html.escape(p["listenname"], quote=False) for p in personen}
LINK = re.compile(r'(<a href="[^"]*?([\w-]+/[\w-]+\.html)" class="sidebar-item-text[^"]*">\s*<span class="menu-text">)[^<]*(</span>)')

for f in SITE.rglob("*.html"):
    if "site_libs" in f.parts:
        continue
    alt = f.read_text(encoding="utf-8")
    a = alt.find('id="quarto-sidebar"')
    e = alt.find("</nav>", a)
    if a < 0 or e < 0:
        continue
    leiste = LINK.sub(lambda m: m[1] + name[m[2]] + m[3] if m[2] in name else m[0], alt[a:e])
    if leiste != alt[a:e]:
        f.write_text(alt[:a] + leiste + alt[e:], encoding="utf-8", newline="\n")
