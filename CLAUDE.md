# Sophia – Lernseite Philosophie und Theologie

Quarto-**Website** (GitHub Pages), Sprache Deutsch. Zielgruppe: angehende Lehrkräfte und Oberstufe, Schwerpunkt deutscher Sprachraum und NRW.

## Aufbau

| Pfad | Inhalt |
|---|---|
| `personen/<bereich>/<id>.qmd` | eine Seite pro Person; Bereiche: `philosophie`, `christentum`, `judentum`, `islam`, `buddhismus`. Weitere Religionen = neuer Ordner, Eintrag in `_quarto.yml`, `personen/index.qmd`, `BEREICHE` in `scripts/build_daten.py` und `BEREICH` in `lebensbilder.js`, Farbe `--so-<bereich>` in `hell.scss`, `dunkel.scss` und `lebensbilder.css` |
| `denkrichtungen/`, `gottesbeweise/`, `quiz/` | Themenseiten |
| `gedankenexperimente/` | neun Entscheidungsfragen mit Gegenargument zu jeder Antwort |
| `religion/` | sechs Themenseiten zum Religionsabitur, geordnet nach den Inhaltsfeldern |
| `abitur.qmd`, `_daten/abitur.yml` | Suche nach Abiturvorgaben NRW. Aus der YAML-Datei kommen auch die Hinweise auf den Personenseiten und der Schalter „Nur Abitur“ |
| `_daten/epochen.yml`, `richtungen.yml`, `texte.yml` | Epochen, Denkrichtungen (mit Zielanker), Volltexte mit Herkunft und Rechten |
| `_daten/personen.json`, `karten.json` | **erzeugt** von `scripts/build_daten.py` (pre-render), nicht im Git |
| `texte/*.pdf` | Volltexte; neu gesetzte und geschnittene PDFs baut `tools/texte_bauen.py` aus heruntergeladenen Vorlagen |
| `_extensions/lebensbilder/` | Zeitstrahl, Pop-up, Personenliste (sortierbar nach Name oder Lebenszeit), Kopf der Personenseite mit Porträt, Werke, PDF-Leser, Vertiefungen zum Ausklappen (`::: {.mehr titel="…"}`), ab zweien mit Knopf „Alle aufklappen“. Heißt nicht `personen`, weil Quarto sonst den gleichnamigen Ordner als Filter ausführen will |
| `scripts/seitenleiste.py` | post-render: Personen in der Seitenleiste als „Nachname, Vorname“ |
| `_extensions/rahmen/` | Rahmen ohne Kopfbalken: Werkzeugfeld (Sonne/Mond, Suche, ☰), einklappbare Leisten, Schublade am Handy |
| `_extensions/karteikarten/` | Karteikarten nach Leitner, unabhängig von dieser Seite nutzbar (Doku im Kopf der `.lua`) |
| `_extensions/gedankenexperiment/` | `::: {.entscheidung frage="…"}` mit `::: {.wahl titel="…"}`, speichert nichts |
| `_extensions/lueckentext/` | Lückentexte: `[Lösung]{.luecke auch="x\|y"}` |

## Person hinzufügen

1. `personen/<bereich>/<id>.qmd` nach dem Muster von `kant.qmd` anlegen (Front Matter `person:`, `karten:` = Stufe 1 Grundlagen, `karten2:` = Stufe 2 Vertiefung). `nachname:` nur angeben, wenn danach sortiert werden soll (bei „Thomas von Aquin“ nicht). Der Dateiname bestimmt die Reihenfolge in der Seitenleiste. Optional Porträt `bilder/<id>.webp` mit Eintrag in `_daten/bilder.yml`. Zeitstrahl, Listen, Pop-up und Karteikarten entstehen daraus von selbst.
2. Neue Denkrichtung: Eintrag in `richtungen.yml` **und** Überschrift mit passendem Anker in `denkrichtungen/`.
3. Neuer Volltext: Eintrag in `texte.yml`, PDF nach `texte/`.
4. `verwandt:` unter `person:` mit `art: aehnlich` oder `kritik` ergibt den Abschnitt „Ähnliche Denker und Kritiker“. Hat die genannte Person eine Seite, wird sie verlinkt (gleicher Name wie im Titel). Bei lebenden Personen `gestorben:` weglassen. Ist das Geburtsjahr nicht veröffentlicht, statt `geboren:` das erste belegte Jahr als `aktiv_ab:` angeben (Brandt, Bray), dort beginnt der Balken im Zeitstrahl. Bei `kritik` möglichst `beleg:` mit der Fundstelle angeben.
5. Am Seitenende `## Zum Weiterlesen` mit Einführung, zitierfähiger Ausgabe und Online-Link. Buchtitel im DNB-Katalog prüfen, englische Quellen kennzeichnen.
6. Name in den Tabellen unter `denkrichtungen/` und `gottesbeweise/` verlinken.

Karten-IDs nie umbenennen: An ihnen hängt der Lernstand (`localStorage`, Schlüssel `karteikarten:sophia:v1`). Dasselbe gilt für Dateinamen von Seiten mit Karten, denn daraus entsteht der Themenschlüssel. In einen anderen Ordner verschieben ist erlaubt, dann `aliases:` für die alte Adresse setzen. Karten dürfen die Stufe wechseln. Eine Antwort nennt nicht nur das Stichwort, sondern auch den Grund oder ein Beispiel (Wunsch des Nutzers, 24.12.2026). Dasselbe gilt für `kurz`, `abstract` und die Standpunkte in `denkrichtungen/`: für Lesende ohne Vorwissen verständlich.

Abgefragt wird nur, was jemand aufnimmt (Wunsch des Nutzers, damit es nicht zu viele werden). Aufbau des Lernstands: Kopf von `karteikarten.js`.

## Gestaltung

`theme/sophia.scss` gilt für beide Ansichten, Farben stehen nur in `hell.scss` und `dunkel.scss` (`--so-*`). In Extensions immer diese Variablen benutzen, für Text auf Akzentfarbe `--so-auf-akzent`. Vorgaben des Nutzers: Pergament-Hintergrund mit abwechselnden Bahnen (`theme/pergament.css`, Kacheln aus `tools/pergament.py`, das auch die Kontraste prüft), weiche Kanten, **kein** dicker Kopfbalken, Startseite als reine Auswahl wie bei `../mathe`, Einstellungen im ☰-Menü, Schalter mit erkennbaren Symbolen. Schrift Figtree liegt im Repo. Nach CSS-/JS-Änderungen an einer Extension deren Version in `.lua` und `_extension.yml` erhöhen, sonst liefert der Browser-Cache die alte Datei.

**Pflicht (Vorgabe des Nutzers):** Alles, was in den Abiturvorgaben NRW steht, muss hier vorkommen, in Philosophie und beiden Religionslehren. Jedes Jahr die neuen Vorgaben prüfen und `abitur.yml` ergänzen; der Build bricht ab, wenn dort eine Person ohne Seite steht.

Der Nutzer will möglichst viele im Unterricht behandelte Philosophen und Theologen. Die Vorsokratiker haben bewusst eine gemeinsame Seite, darin aber je einen Abschnitt mit Leben, Lehre und Legenden (Wunsch des Nutzers, 24.12.2026). Ebenso die Stoiker. Nächste sinnvolle Personen: Plotin, Fichte, Apel, Gutiérrez, Ratzinger, Zwingli, Montesquieu, Voltaire, Husserl, Gadamer, Horkheimer, Avicenna, Maimonides, Mengzi.

`bekanntheit:` (Pflichtfeld unter `person:`) ist 1 (bekannteste), 2 oder 3 (weniger bekannt). Danach richtet sich, was Zeitstrahl und Personenliste in welcher Stufe zeigen. Wie auf einer Landkarte bringt Hineinzoomen im Zeitstrahl mehr Namen. Der Zeitstrahl hat eine Spur je Bereich und füllt immer genau die Breite der Bühne; wie breit eine Epoche ist, ergibt sich aus der Zahl ihrer Personen (keine Pixelwerte in `epochen.yml`). Suche, Denkrichtung und „Nur Abitur“ gehen immer über alle Stufen. Die Auswahl „Denkrichtung“ zeigt nur die sieben Oberthemen (= Titel der Seiten in `denkrichtungen/`, Wunsch des Nutzers); einzelne Richtungen findet die Suche. Alle Einstellungen liegen hinter einem Knopf „Filter“ (`filterfeld()` in `lebensbilder.js`, auch für die Personenliste). Nicht „asiatisches Denken“ schreiben, sondern Länder oder Lehren nennen (Hinweis des Nutzers).

Ohne Porträt, weil kein in Deutschland sicher freies Bild bekannt ist: Rawls, Popper, Anselm, Camus, Kuhn, Gehlen, Plessner, Bultmann, Tillich, Metz, Buber, Foucault, Nozick, Jaspers, Nagarjuna. Bei Meister Eckhart ist gar kein echtes Bildnis überliefert.

## Textstil

Vorgabe des Nutzers: Texte sollen ausgefeilt wirken. Also keine aneinandergereihten Kurzsätze, sondern ein Gedankengang: Welches Problem hatte die Person, was ist die These, ein Beispiel, was folgt daraus. Leben und Denken verbinden. Einfaches Deutsch, Du-Form, Sätze um 12 bis 16 Wörter. Unter „Kritik und Wirkung“ Argumente mit möglicher Antwort statt Schlagworten. Nichts wiederholen, was in einer Vertiefung (`.mehr`) derselben Seite steht.

## Recht

- **Volltexte:** Nur, was in Deutschland gemeinfrei ist: Autor **und** Übersetzer seit über 70 Jahren tot (§ 64 UrhG). Bei Wikisource gilt für Transkriptionen CC BY-SA. Sonst nur verlinken. Beispiel: Platons *Gastmahl* von Kassner († 1959) ist bis Ende 2029 geschützt.
- **Zitate** wörtlich am Original prüfen, mit Fundstelle.
- **Keine Fremdressourcen** laden (Schriften, Skripte, MathJax). `tools/check_site.py` bricht sonst ab. Deshalb kein `$…$` in Texten.
- **Speichern** dürfen nur die Karteikarten (erst nach einer eigenen Aktion), Quartos Hell/Dunkel-Schalter (erst beim Umschalten) und eingeklappte Leisten (erst beim Klick). Darauf beruhen `datenschutz.qmd` und der Verzicht auf ein Cookie-Banner. Quartos Reiter-Skript wird deshalb von `scripts/ohne_speicher.py` (post-render) geleert; Quarto-Tabsets funktionieren hier nicht.
- Impressum: Kontakt ist `lernwebseiten@gmx.de` (vom Nutzer dafür eingerichtet). Name und Anschrift fehlen bewusst; der Nutzer besorgt sich eine Anschrift, die er nennen kann. Nicht ungefragt einsetzen.
- **Bilder:** Porträts nur gemeinfrei oder CC BY/BY-SA, Herkunft in `_daten/bilder.yml`, Zuschnitt mit `tools/bilder.py`. Bei CC-Lizenzen erscheint die Namensnennung unter dem Bild.
- Kein Zugriff aufs NAS oder Heimnetz (Entscheidung des Nutzers). Lernstand wandert per Sicherungsdatei.

## Befehle

```bash
quarto render
python tools/check_site.py [--extern]     # Links, Anker, Fremdressourcen; mit --extern auch fremde Links
python tools/serve.py 8770                # Testserver (http.server verliert bei parallelen Tests Anfragen)
node tools/headless-check.mjs <url> <skript.js|-> [bild.png] [breite]
```
