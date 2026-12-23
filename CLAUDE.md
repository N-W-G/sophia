# Sophia – Lernseite Philosophie und Theologie

Quarto-**Website** (GitHub Pages), Sprache Deutsch. Zielgruppe: angehende Lehrkräfte und Oberstufe, Schwerpunkt deutscher Sprachraum und NRW.

## Aufbau

| Pfad | Inhalt |
|---|---|
| `personen/<bereich>/<id>.qmd` | eine Seite pro Person; Bereiche bisher `philosophie`, `christentum`. Weitere Religionen = neuer Ordner |
| `denkrichtungen/`, `gottesbeweise/`, `quiz/` | Themenseiten |
| `_daten/epochen.yml`, `richtungen.yml`, `texte.yml` | Epochen, Denkrichtungen (mit Zielanker), Volltexte mit Herkunft und Rechten |
| `_daten/personen.json`, `karten.json` | **erzeugt** von `scripts/build_daten.py` (pre-render), nicht im Git |
| `texte/*.pdf` | Volltexte; neu gesetzte und geschnittene PDFs baut `tools/texte_bauen.py` aus heruntergeladenen Vorlagen |
| `_extensions/lebensbilder/` | Zeitstrahl, Pop-up, Personenliste, Steckbrief, Werke, PDF-Leser. Heißt nicht `personen`, weil Quarto sonst den gleichnamigen Ordner als Filter ausführen will |
| `_extensions/karteikarten/` | Karteikarten nach Leitner, unabhängig von dieser Seite nutzbar (Doku im Kopf der `.lua`) |
| `_extensions/lueckentext/` | Lückentexte: `[Lösung]{.luecke auch="x\|y"}` |

## Person hinzufügen

1. `personen/<bereich>/<id>.qmd` nach dem Muster von `kant.qmd` anlegen (Front Matter `person:` und `karten:`). Zeitstrahl, Listen, Pop-up und Karteikarten entstehen daraus von selbst.
2. Neue Denkrichtung: Eintrag in `richtungen.yml` **und** Überschrift mit passendem Anker in `denkrichtungen/`.
3. Neuer Volltext: Eintrag in `texte.yml`, PDF nach `texte/`.
4. Name in den Tabellen unter `denkrichtungen/` und `gottesbeweise/` verlinken.

Karten-IDs nie umbenennen: An ihnen hängt der Lernstand (`localStorage`, Schlüssel `karteikarten:sophia:v1`).

Nächste sinnvolle Personen (Zentralabitur Philosophie NRW 2029): Hume, Rousseau, Sartre, Nussbaum, Feyerabend, Habermas. Außerdem Descartes, Anselm, Mill, Feuerbach, Bonhoeffer, Barth.

## Recht

- **Volltexte:** Nur, was in Deutschland gemeinfrei ist: Autor **und** Übersetzer seit über 70 Jahren tot (§ 64 UrhG). Bei Wikisource gilt für Transkriptionen CC BY-SA. Sonst nur verlinken. Beispiel: Platons *Gastmahl* von Kassner († 1959) ist bis Ende 2029 geschützt.
- **Zitate** wörtlich am Original prüfen, mit Fundstelle.
- **Keine Fremdressourcen** laden (Schriften, Skripte, MathJax). `tools/check_site.py` bricht sonst ab. Deshalb kein `$…$` in Texten.
- **Speichern** dürfen nur die Karteikarten, und erst wenn jemand lernt. Darauf beruhen `datenschutz.qmd` und der Verzicht auf ein Cookie-Banner. Quartos Reiter-Skript wird deshalb von `scripts/ohne_speicher.py` (post-render) geleert; Quarto-Tabsets funktionieren hier nicht.
- Impressum: Name und Anschrift trägt der Nutzer selbst ein, nie ungefragt einsetzen.
- Kein Zugriff aufs NAS oder Heimnetz (Entscheidung des Nutzers). Lernstand wandert per Sicherungsdatei.

## Befehle

```bash
quarto render
python tools/check_site.py [--extern]     # Links, Anker, Fremdressourcen; mit --extern auch fremde Links
python tools/serve.py 8770                # Testserver (http.server verliert bei parallelen Tests Anfragen)
node tools/headless-check.mjs <url> <skript.js|-> [bild.png] [breite]
```
