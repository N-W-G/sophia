"""Baut die PDFs in texte/ aus heruntergeladenen, gemeinfreien Vorlagen.

Aufruf:  python tools/texte_bauen.py <ordner-mit-vorlagen> [name …]

Muss nur laufen, wenn ein neuer Text dazukommt; die fertigen PDFs liegen im Repo.
Woher jede Vorlage stammt und warum sie gemeinfrei ist, steht in _daten/texte.yml.

Zwei Wege:
  SCANS  – Seitenbereiche aus einem Scan ausschneiden (Vorlage: scans/<id>.pdf)
  SATZ   – Text neu setzen (Vorlage: HTML), über pandoc + Typst, beides in Quarto enthalten
"""
import html
import re
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ZIEL = Path(__file__).resolve().parent.parent / "texte"

# Ziel: (Scan, Seitenbereiche ab 1 einschließlich, PDF-Titel, Autor)
SCANS = {
    "platon-apologie-kriton": ("platonswerke12plat", [(185, 264)], "Des Sokrates Verteidigung (Apologie) und Kriton", "Platon"),
    "platon-gastmahl": ("platonswerke22plat", [(361, 458)], "Das Gastmahl (Symposion)", "Platon"),
    "platon-phaidon": ("platonswerke23plat", [(7, 128)], "Phaidon", "Platon"),
    "aristoteles-nikomachische-ethik": ("nikomachischeeth00arisuoft", [(5, 318)], "Nikomachische Ethik", "Aristoteles"),
    "augustinus-bekenntnisse": ("diebekenntnisse00hertgoog", None, "Die Bekenntnisse, Buch I–X", "Augustinus"),
    "luther-freiheit": ("sendbriefpapstle03luthuoft", [(3, 3), (29, 53)], "Von der Freiheit eines Christenmenschen", "Martin Luther"),
    "kant-grundlegung": ("immanuelkantsgru00kant", [(5, 105)], "Grundlegung zur Metaphysik der Sitten", "Immanuel Kant"),
    "hume-untersuchung": ("eineuntersuchung00hume_0", [(5, 5), (13, 205)], "Eine Untersuchung über den menschlichen Verstand", "David Hume"),
    "rousseau-gesellschaftsvertrag": ("bub_gb_msI_AAAAYAAJ", [(5, 157)], "Über den Gesellschaftsvertrag", "Jean-Jacques Rousseau"),
    "nietzsche-genealogie": ("zurgenealogieder00niet", None, "Zur Genealogie der Moral", "Friedrich Nietzsche"),
}

# Ziel: (Vorlagen, Autor, Titel, Untertitel, Hinweis zur Ausgabe)
SATZ = {
    "kant-aufklaerung": (["pgtxt/30821.html"], "Immanuel Kant", "Beantwortung der Frage: Was ist Aufklärung?", "1784", "Text nach: Immanuel Kants Werke, Band IV, hg. von A. Buchenau und E. Cassirer, Berlin 1913."),
    "kant-ewiger-frieden": (["pgtxt/46873.html"], "Immanuel Kant", "Zum ewigen Frieden", "Ein philosophischer Entwurf (1795)", "Text nach einer gemeinfreien Ausgabe, neu gesetzt."),
    "kant-praktische-vernunft": (["pgtxt/49543.html"], "Immanuel Kant", "Kritik der praktischen Vernunft", "1788", "Text nach: Kant’s gesammelte Schriften (Akademie-Ausgabe), Band V."),
    "nietzsche-zarathustra": (["pgtxt/7205.html"], "Friedrich Nietzsche", "Also sprach Zarathustra", "Ein Buch für Alle und Keinen (1883–1885)", "Text nach einer gemeinfreien Ausgabe, neu gesetzt."),
    "thomas-dasein-gottes": ([f"misc/sum{n}.html" for n in (16, 17, 18, 19)], "Thomas von Aquin", "Das Dasein Gottes", "Summa theologiae, Teil I, Frage 2 – mit den „fünf Wegen“", "Übersetzung: Ceslaus Maria Schneider, Regensburg 1886."),
    "luther-95-thesen": ([f"misc/th{n}.txt" for n in range(1, 9)], "Martin Luther", "95 Thesen", "Propositiones wider das Ablass (1517)", "Frühneuhochdeutsche Übersetzung von Justus Jonas nach dem Druck Wittenberg 1557. Transkription: Wikisource-Mitwirkende."),
}

VORLAGE = r"""
#set document(title: "$title$", author: "$author$")
#set page(paper: "a5", margin: (x: 18mm, top: 18mm, bottom: 20mm), numbering: none)
#set text(font: ("Libertinus Serif",), size: 10.5pt, lang: "de", hyphenate: true)
#set smartquote(enabled: false)
#set par(justify: true, leading: 0.68em, first-line-indent: 1.1em, spacing: 0.68em)
#show heading: it => block(above: 1.6em, below: 0.9em, text(weight: "semibold", hyphenate: false, it.body))
#let horizontalrule = align(center, block(above: 1em, below: 1em, sym.ast.op + h(1em) + sym.ast.op + h(1em) + sym.ast.op))
#align(center)[
  #v(28%)
  #text(size: 12pt, tracking: 0.06em)[$author$]
  #v(0.8em)
  #par(leading: 0.75em, justify: false, text(size: 21pt, weight: "semibold", hyphenate: false)[$title$])
  #v(0.6em)
  #text(size: 11.5pt, style: "italic")[$untertitel$]
  #v(1fr)
  #par(justify: false, text(size: 8.5pt)[$hinweis$ \ Das Werk ist gemeinfrei.])
]
#pagebreak()
#set page(numbering: "1")
#counter(page).update(1)
$body$
"""


def scan(name, quelle):
    import pymupdf
    vorlage, bereiche, titel, autor = SCANS[name]
    d = pymupdf.open(quelle / "scans" / f"{vorlage}.pdf")
    if bereiche:
        # In ein neues Dokument kopieren und je Seite nur die wirklich benutzten Bilder mitnehmen
        neu = pymupdf.open()
        for a, b in bereiche:
            neu.insert_pdf(d, from_page=a - 1, to_page=b - 1)
        neu.scrub(attached_files=False, clean_pages=True, embedded_files=False, hidden_text=False, javascript=False, metadata=False,
                  redactions=False, remove_links=False, reset_fields=False, reset_responses=False, thumbnails=False, xml_metadata=False)
        d = neu
    d.set_toc([])
    d.set_metadata({"title": titel, "author": autor})
    d.save(ZIEL / f"{name}.pdf", garbage=4, deflate=True)
    return len(d)


# Schnittmarken (regulärer Ausdruck): Beginn und Ende des eigentlichen Werktexts in der Vorlage
SCHNITT = {
    "kant-aufklaerung": (r"(?<=</h1>)", r"<h2>\s*<a id=\"Lesarten\""),
    "kant-ewiger-frieden": (r'<div class="chapter">\s*<p class="center"><span class="pb" id="Pg003">', r'<hr>\s*<p class="center"><span class="pb" id="Pg105">'),
    "kant-praktische-vernunft": (r"<h3>Vorrede", r"<h2>(?:(?!</h2>).)*Anmerkungen"),
    "nietzsche-zarathustra": (r'<h2><a id="part01">', r"<footer"),
}


def html_kern(t, name):
    """Nur den Werktext behalten: Vor-/Nachspann, Seiten- und Zeilenzahlen, Tabellen und Bilder entfallen."""
    anfang, ende = SCHNITT[name]
    a = re.search(anfang, t, re.S).start()
    e = a + re.search(ende, t[a:], re.S).start()
    kern = t[a:e]
    # Fußnoten stehen am Ende der Vorlage: nur die behalten, auf die der Werktext verweist
    nummern = set(re.findall(r'href="#(Footnote_[\w]+)"', kern))
    noten = [n for n in re.findall(r'<div class="(?:footnotes )?footnote">.*?</div>', t[e:], re.S) if any(f'id="{x}"' in n for x in nummern)]
    t = kern + ("<h3>Fußnoten</h3>" + "".join(noten) if noten else "")
    t = re.sub(r'<span class="(?:pb|ln|opn)"[^>]*>.*?</span>', "", t, flags=re.S)
    t = re.sub(r'<div id="tnote">.*?</div>', "", t, flags=re.S)
    t = re.sub(r'<span class="pagenum">.*?</span>', "", t, flags=re.S)
    t = re.sub(r"<table.*?</table>|<img[^>]*>|<pre></pre>|<style.*?</style>", "", t, flags=re.S)
    t = re.sub(r"</?a\b[^>]*>", "", t)
    return t


def bkv_kern(t):
    t = html.unescape(re.sub(r"<script.*?</script>|<style.*?</style>", "", t, flags=re.S))
    m = re.search(r'<div class="">\s*(<h4>.*?)</div>', t, re.S)
    if not m:
        raise ValueError("Textblock der BKV-Seite nicht gefunden")
    return m[1]


def wiki_kern(t):
    t = re.sub(r"<noinclude>.*?</noinclude>", "", t, flags=re.S)
    t = re.sub(r"\[\[Datei:.*?\]\]", "", t)
    t = re.sub(r"<ref.*?</ref>|<ref[^>]*/>", "", t, flags=re.S)
    t = re.sub(r"\{\{(?:SperrSchrift|Sperrschrift)\|(.*?)\}\}", r"\1", t)
    t = re.sub(r"\{\{.*?\}\}", "", t, flags=re.S)
    t = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]*)\]\]", r"\1", t)
    return re.sub(r"<[^>]+>", "", t).replace("'''", "").replace("''", "")


def satz(name, quelle):
    vorlagen, autor, titel, unter, hinweis = SATZ[name]
    teile = [(quelle / v).read_text(encoding="utf-8") for v in vorlagen]
    if name.startswith("luther"):
        body = "\n\n".join(f"<p>{html.escape(a.strip())}</p>" for a in re.split(r"\n\s*\n", "\n".join(map(wiki_kern, teile))) if a.strip())
    elif name.startswith("thomas"):
        body = "\n".join(map(bkv_kern, teile))
    else:
        body = "\n".join(html_kern(x, name) for x in teile)
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        (tmp / "t.typ").write_text(VORLAGE, encoding="utf-8")
        (tmp / "in.html").write_text(f"<html><body>{body}</body></html>", encoding="utf-8")
        subprocess.run(["quarto.exe" if sys.platform == "win32" else "quarto", "pandoc", "in.html", "-f", "html-native_divs-native_spans", "-t", "typst-smart", "-s", "--template", "t.typ",
                        "-M", f"title={titel}", "-M", f"author={autor}", "-V", f"untertitel={unter}", "-V", f"hinweis={hinweis}", "-o", "out.typ"],
                       cwd=tmp, check=True, capture_output=True)
        r = subprocess.run(["quarto.exe" if sys.platform == "win32" else "quarto", "typst", "compile", "out.typ", str(ZIEL / f"{name}.pdf")], cwd=tmp, capture_output=True, text=True, encoding="utf-8")
        if r.returncode:
            raise RuntimeError(r.stderr[-1500:])


def baue(name, quelle):
    try:
        (scan if name in SCANS else satz)(name, quelle)
        return f"ok   {name}  {(ZIEL / f'{name}.pdf').stat().st_size / 1e6:.1f} MB"
    except Exception as e:  # ein Fehler soll die anderen Texte nicht aufhalten
        return f"FEHLER {name}: {e}"


if __name__ == "__main__":
    quelle = Path(sys.argv[1]).resolve()
    namen = sys.argv[2:] or [*SCANS, *SATZ]
    ZIEL.mkdir(exist_ok=True)
    with ThreadPoolExecutor(4) as pool:
        ergebnisse = list(pool.map(lambda n: baue(n, quelle), namen))
    print("\n".join(ergebnisse))
    sys.exit(any(e.startswith("FEHLER") for e in ergebnisse))
