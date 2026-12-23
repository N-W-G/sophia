"""Prüft die gerenderte Seite in _site: interne Links und Anker, nachgeladene Fremdressourcen, Namen der Anker in richtungen.yml.

Aufruf: python tools/check_site.py            schnell, läuft auch in der GitHub Action
        python tools/check_site.py --extern   zusätzlich alle externen Links abrufen
"""
import re
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit

SITE = Path(__file__).resolve().parent.parent / "_site"
fehler, extern, seiten = [], {}, {}
PER_SKRIPT = {"leisten", "einstellungen"}  # Menüeinträge, die rahmen.js und karteikarten.js bedienen


class Seite(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids, self.links, self.quellen = set(), [], []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if a.get("id"):
            self.ids.add(a["id"])
        if tag == "a" and a.get("href"):
            self.links.append(a["href"])
        if tag in ("script", "img", "iframe", "source") and a.get("src"):
            self.quellen.append(a["src"])
        if tag == "link" and a.get("rel") not in ("canonical",) and a.get("href"):
            self.quellen.append(a["href"])


for f in SITE.rglob("*.html"):
    if "site_libs" in f.parts:
        continue
    p = Seite()
    p.feed(f.read_text(encoding="utf-8"))
    seiten[f.relative_to(SITE).as_posix()] = p

for name, p in seiten.items():
    for q in p.quellen:
        if re.match(r"(https?:)?//", q):
            fehler.append(f"{name}: lädt Fremdressource {q}")
    for l in p.links:
        if re.match(r"https?://", l):
            extern.setdefault(l, name)
            continue
        if re.match(r"\w+:", l):
            continue
        ziel = urlsplit(urljoin("http://x/" + name, l))
        pfad = unquote(ziel.path).lstrip("/")
        if not pfad or pfad.endswith("/"):
            pfad += "index.html"
        if not (SITE / pfad).exists():
            fehler.append(f"{name}: toter Link {l}")
        elif ziel.fragment and ziel.fragment not in PER_SKRIPT and pfad in seiten and unquote(ziel.fragment) not in seiten[pfad].ids:
            fehler.append(f"{name}: Anker fehlt {l}")

for css in SITE.rglob("*.css"):
    for u in re.findall(r"(?:@import\s*(?:url\()?|url\()\s*[\"']?((?:https?:)?//[^\"')]+)", css.read_text(encoding="utf-8", errors="replace")):
        fehler.append(f"{css.relative_to(SITE)}: lädt {u}")


def ruf(url):
    try:
        r = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (Linkpruefung)"})
        with urllib.request.urlopen(r, timeout=15) as a:
            return url, a.status
    except Exception as e:
        return url, getattr(e, "code", None) or type(e).__name__


if "--extern" in sys.argv:
    with ThreadPoolExecutor(12) as pool:
        for url, status in pool.map(ruf, extern):
            if status != 200:
                print(f"extern {status}: {url}  ({extern[url]})")

print(f"{len(seiten)} Seiten, {sum(len(p.links) for p in seiten.values())} Links, {len(extern)} verschiedene externe Ziele")
if fehler:
    sys.exit("\n".join(sorted(set(fehler))))
print("Keine Fehler.")
