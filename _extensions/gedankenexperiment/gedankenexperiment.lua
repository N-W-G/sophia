-- gedankenexperiment.lua – Erst entscheiden, dann den Einwand gegen die eigene Antwort lesen. Speichert nichts.
--
--   ::: {.entscheidung frage="Stellst du die Weiche um?"}
--   ::: {.wahl titel="Ja"}
--   Text, der nach dieser Wahl erscheint
--   :::
--   ::: {.wahl titel="Nein"}
--   …
--   :::
--   :::
--
-- Ohne JavaScript stehen alle Antworten untereinander.

local function zeile(klasse, text)
  return pandoc.Div({ pandoc.Para({ pandoc.Strong(pandoc.Inlines(text)) }) }, pandoc.Attr("", { klasse }))
end

function Pandoc(doc)
  if not quarto.doc.is_format("html:js") then return doc end
  local benutzt = false
  doc = doc:walk({
    Div = function(el)
      if el.classes:includes("wahl") then
        el.content:insert(1, zeile("ge-titel", assert(el.attributes.titel, "gedankenexperiment: .wahl braucht titel=")))
        el.attributes.titel = nil
        return el
      elseif el.classes:includes("entscheidung") then
        benutzt = true
        el.content:insert(1, zeile("ge-frage", assert(el.attributes.frage, "gedankenexperiment: .entscheidung braucht frage=")))
        el.attributes.frage = nil
        return el
      end
    end,
  })
  if benutzt then
    quarto.doc.add_html_dependency({
      name = "gedankenexperiment", version = "0.1.0",
      stylesheets = { "gedankenexperiment.css" },
      scripts = { { path = "gedankenexperiment.js", afterBody = true } },
    })
  end
  return doc
end
