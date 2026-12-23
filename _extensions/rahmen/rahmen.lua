-- rahmen.lua – Seitenrahmen ohne Kopfbalken: schwebendes Werkzeugfeld (Hell/Dunkel, Suche, ☰) und einklappbare Leisten.
-- Erwartet in _quarto.yml eine Navbar mit `collapse: false` und einem Menü mit `icon: list`; Menüeintrag "#leisten" klappt beide Leisten.
function Pandoc(doc)
  if quarto.doc.is_format("html:js") then
    quarto.doc.add_html_dependency({
      name = "rahmen", version = "0.1.0", stylesheets = { "rahmen.css" }, scripts = { { path = "rahmen.js", afterBody = true } },
    })
  end
end
