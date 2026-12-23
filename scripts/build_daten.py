"""pre-render: liest das Front-Matter aller Personenseiten und erzeugt _daten/personen.json und _daten/karten.json.

Daraus bauen die Extensions Zeitstrahl, Steckbrief, Werkliste und Karteikarten. Bricht mit einer klaren
Meldung ab, wenn Angaben fehlen, ein PDF nicht existiert oder eine Karten-ID doppelt ist (die ID ist der
Schlüssel für den Lernstand und darf sich deshalb auch später nicht ändern).
"""
import html
import json
import re
import sys
from pathlib import Path

import yaml

WURZEL = Path(__file__).resolve().parent.parent
DATEN = WURZEL / "_daten"
PFLICHT = ["id", "geboren", "gestorben", "lebensdaten", "epoche", "richtungen", "kurz", "abstract", "werke"]
fehler = []


def md(text):
    """Kleine Auswahl an Markdown (*kursiv*, **fett**) nach HTML – reicht für kurze Datenfelder."""
    t = html.escape(str(text).strip(), quote=False)
    t = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", t)
    return re.sub(r"\*(.+?)\*", r"<em>\1</em>", t)


def kopf(pfad):
    m = re.match(r"---\n(.*?)\n---", pfad.read_text(encoding="utf-8"), re.S)
    return yaml.safe_load(m[1]) if m else {}


def lade(name):
    return yaml.safe_load((DATEN / name).read_text(encoding="utf-8"))


def schreibe(name, daten):
    """Nur bei Änderung schreiben, damit quarto preview nicht in einer Schleife neu baut."""
    neu = json.dumps(daten, ensure_ascii=False, indent=1)
    ziel = DATEN / name
    if not ziel.exists() or ziel.read_text(encoding="utf-8") != neu:
        ziel.write_text(neu, encoding="utf-8", newline="\n")


epochen, richtungen, texte, bilder = lade("epochen.yml"), lade("richtungen.yml"), lade("texte.yml"), lade("bilder.yml")
for b in bilder.values():
    b["text"] = md(b["text"])
for key, t in texte.items():
    pdf = WURZEL / "texte" / f"{key}.pdf"
    if pdf.exists():
        t["mb"] = max(0.1, round(pdf.stat().st_size / 1e6, 1))
    else:
        fehler.append(f"texte.yml: texte/{key}.pdf fehlt")

personen, karten, ids = [], [], set()


def sammle_karten(meta, stapel, gruppe, seite, quelle):
    """`karten:` ist Stufe 1 (Grundlagen), `karten2:` Stufe 2 (Vertiefung)."""
    thema = Path(seite).stem if Path(seite).stem != "index" else Path(seite).parent.name
    for stufe, feld in ((1, "karten"), (2, "karten2")):
        for kid, (vorne, hinten) in (meta.get(feld) or {}).items():
            if kid in ids:
                fehler.append(f"{quelle}: Karten-ID „{kid}“ gibt es schon")
            ids.add(kid)
            karten.append({"id": kid, "v": md(vorne), "r": md(hinten), "thema": thema, "stufe": stufe,
                           "stapel": stapel, "gruppe": gruppe, "seite": seite})


for pfad in sorted((WURZEL / "personen").glob("*/*.qmd")):
    quelle = pfad.relative_to(WURZEL).as_posix()
    meta = kopf(pfad)
    p = meta.get("person")
    if not p:
        continue
    fehlt = [f for f in PFLICHT if f not in p]
    if fehlt:
        fehler.append(f"{quelle}: es fehlt {', '.join(fehlt)}")
        continue
    if p["id"] in bilder and not (WURZEL / "bilder" / f"{p['id']}.webp").exists():
        fehler.append(f"{quelle}: bilder/{p['id']}.webp fehlt")
    if p["epoche"] not in {e["id"] for e in epochen}:
        fehler.append(f"{quelle}: unbekannte Epoche {p['epoche']}")
    fehler += [f"{quelle}: unbekannte Richtung {r}" for r in p["richtungen"] if r not in richtungen]
    for w in p["werke"]:
        if w.get("pdf") and w["pdf"] not in texte:
            fehler.append(f"{quelle}: PDF {w['pdf']} steht nicht in texte.yml")
        w["inhalt"], w["titel_html"] = md(w["inhalt"]), md(w["titel"])
    seite = quelle.replace(".qmd", ".html")
    # „Kant, Immanuel“ für die alphabetische Liste; ohne nachname: gilt der ganze Name (Thomas von Aquin)
    nach = p.get("nachname")
    listenname = f"{nach}, {meta['title'].removesuffix(nach).strip()}" if nach else meta["title"]
    personen.append({**p, "name": meta["title"], "listenname": listenname, "bild": bilder.get(p["id"]), "bereich": pfad.parent.name, "seite": seite,
                     "kurz": md(p["kurz"]), "abstract": md(p["abstract"]), "abitur": md(p.get("abitur", ""))})
    sammle_karten(meta, meta["title"], "Personen", seite, quelle)

for pfad in sorted([*(WURZEL / "denkrichtungen").glob("*.qmd"), *(WURZEL / "gottesbeweise").glob("*.qmd")]):
    quelle = pfad.relative_to(WURZEL).as_posix()
    meta = kopf(pfad)
    sammle_karten(meta, meta.get("kartenstapel", meta.get("title")), "Themen", quelle.replace(".qmd", ".html"), quelle)

if fehler:
    sys.exit("build_daten.py:\n  - " + "\n  - ".join(fehler))

personen.sort(key=lambda p: p["geboren"])
schreibe("personen.json", {"epochen": epochen, "richtungen": richtungen, "texte": texte, "personen": personen})
schreibe("karten.json", karten)
print(f"build_daten.py: {len(personen)} Personen, {len(karten)} Karteikarten, {len(texte)} Volltexte")
