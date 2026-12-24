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
PFLICHT = ["id", "bekanntheit", "geboren", "lebensdaten", "epoche", "richtungen", "kurz", "abstract", "werke"]
# Ordner unter personen/ in der Reihenfolge der Karteikarten-Übersicht, dahinter die Themenseiten
BEREICHE = {"philosophie": "Philosophie", "christentum": "Christliche Theologie", "judentum": "Judentum", "islam": "Islam", "buddhismus": "Buddhismus"}
THEMEN = {"denkrichtungen": "Denkrichtungen", "religion": "Christliche Religion", "gottesbeweise": "Gottesbeweise und Gedankenexperimente",
          "gedankenexperimente": "Gottesbeweise und Gedankenexperimente"}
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
abitur = lade("abitur.yml")
for b in bilder.values():
    b["text"] = md(b["text"])
for key, t in texte.items():
    pdf = WURZEL / "texte" / f"{key}.pdf"
    if pdf.exists():
        t["mb"] = max(0.1, round(pdf.stat().st_size / 1e6, 1))
    else:
        fehler.append(f"texte.yml: texte/{key}.pdf fehlt")

personen, karten, ids = [], [], set()
fehler += [f"personen/{o.name}: Bereich fehlt in BEREICHE (build_daten.py)" for o in (WURZEL / "personen").iterdir() if o.is_dir() and o.name not in BEREICHE]


def pruefungen(pid):
    """Hinweise für den Kopf der Personenseite: Fach, Kurse, Jahre und verlangter Text."""
    liste = []
    for f in abitur["felder"]:
        for e in f["eintraege"]:
            if pid in e.get("personen", []):
                fach = next(x["name"] for x in abitur["faecher"] if x["id"] == f["fach"])
                neu = {"fach": fach, "fachid": f["fach"], "kurse": e["kurse"], "jahre": e["jahre"], "fokus": md(e["fokus"])}
                alt = next((x for x in liste if x["fach"] == fach and (x["fokus"] == neu["fokus"] or x["jahre"] == neu["jahre"])), None)
                if alt:   # gleicher Text in weiteren Jahren oder gleiche Jahre in einem weiteren Kurs
                    alt["jahre"] = sorted({*alt["jahre"], *neu["jahre"]})
                    alt["kurse"] = sorted({*alt["kurse"], *neu["kurse"]})
                    if len(neu["fokus"]) > len(alt["fokus"]):
                        alt["fokus"] = neu["fokus"]
                else:
                    liste.append(neu)
    return liste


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


for pfad in [q for b in BEREICHE for q in sorted((WURZEL / "personen" / b).glob("*.qmd"))]:
    quelle = pfad.relative_to(WURZEL).as_posix()
    meta = kopf(pfad)
    p = meta.get("person")
    if not p:
        continue
    # Kein Geburtsjahr veröffentlicht: Der Zeitstrahl beginnt dann mit dem ersten belegten Jahr (aktiv_ab)
    if "aktiv_ab" in p:
        p.setdefault("geboren", p["aktiv_ab"])
    fehlt = [f for f in PFLICHT if f not in p]
    if fehlt:
        fehler.append(f"{quelle}: es fehlt {', '.join(fehlt)}")
        continue
    if p["bekanntheit"] not in (1, 2, 3):
        fehler.append(f"{quelle}: bekanntheit muss 1, 2 oder 3 sein")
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
                     "kurz": md(p["kurz"]), "abstract": md(p["abstract"]), "abitur": pruefungen(p["id"]), "verwandt": p.get("verwandt", [])})
    sammle_karten(meta, meta["title"], BEREICHE[pfad.parent.name], seite, quelle)

for pfad in [q for o in THEMEN for q in sorted((WURZEL / o).glob("*.qmd"))]:
    quelle = pfad.relative_to(WURZEL).as_posix()
    meta = kopf(pfad)
    sammle_karten(meta, meta.get("kartenstapel", meta.get("title")), THEMEN[pfad.parent.name], quelle.replace(".qmd", ".html"), quelle)

# Verwandte und Kritiker mit eigener Seite verlinken; Abitur-Seite zusammenstellen
nach_name, nach_id = {p["name"]: p for p in personen}, {p["id"]: p for p in personen}
for p in personen:
    for v in p["verwandt"]:
        if v.get("art") not in ("aehnlich", "kritik"):
            fehler.append(f"{p['seite']}: verwandt „{v.get('name')}“ braucht art: aehnlich oder kritik")
        v["text"] = md(v["text"])
        if v.get("beleg"):   # Fundstelle der Kritik
            v["text"] += f' <span class="pe-beleg">({md(v["beleg"])})</span>'
        if v["name"] in nach_name:
            v["seite"] = nach_name[v["name"]]["seite"]
for f in abitur["felder"]:
    f["name"] = md(f["name"])
    for e in f["eintraege"]:
        for pid in e.get("personen", []):
            if pid not in nach_id:
                fehler.append(f"abitur.yml: Person {pid} hat keine Seite")
        e["personen"] = [{"id": i, "name": nach_id[i]["name"], "seite": nach_id[i]["seite"], "bild": bool(nach_id[i]["bild"])} for i in e.get("personen", []) if i in nach_id]
        e["punkt"], e["fokus"] = md(e["punkt"]), md(e.get("fokus", ""))

if fehler:
    sys.exit("build_daten.py:\n  - " + "\n  - ".join(fehler))

personen.sort(key=lambda p: p["geboren"])
# Oberthema jeder Richtung = Titel der Themenseite, auf der sie erklärt wird (Auswahl im Zeitstrahl)
for r in richtungen.values():
    seite = r["seite"].split("#")[0].replace(".html", ".qmd")
    r["thema"] = re.search(r'^title:\s*"?(.+?)"?\s*$', (WURZEL / seite).read_text(encoding="utf-8"), re.M).group(1)

schreibe("personen.json", {"epochen": epochen, "richtungen": richtungen, "texte": texte, "personen": personen})
schreibe("karten.json", karten)
schreibe("abitur.json", abitur)
print(f"build_daten.py: {len(personen)} Personen, {len(karten)} Karteikarten, {len(texte)} Volltexte")
