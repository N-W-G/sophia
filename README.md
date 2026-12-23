# Sophia

Lernseite zu Philosophie und Theologie: Zeitstrahl, Personenseiten mit Werken und gemeinfreien Volltexten, Denkrichtungen, Gottesbeweise, Lückentexte und Karteikarten. Schwerpunkt sind der deutsche Sprachraum und die Vorgaben für Nordrhein-Westfalen.

## Bauen

Nötig sind [Quarto](https://quarto.org) ab 1.11 und Python 3 mit `pyyaml`.

```bash
quarto preview                 # lokal ansehen
quarto render                  # nach _site/
python tools/check_site.py     # Links, Anker, Fremdressourcen
```

Jeder Push auf `main` veröffentlicht die Seite über GitHub Pages.

## Quellen

Herkunft und Rechte der Volltexte stehen in `_daten/texte.yml` und auf der Seite *Quellen*.
