-- lueckentext.lua – Lückentexte. Ohne JavaScript steht einfach die Lösung im Text.
--
--   ::: {.lueckentext extra="Hegel|Hume"}                 extra: falsche Wörter für den Wortkasten (optional)
--   Kant schrieb die [Kritik der reinen Vernunft]{.luecke auch="KrV"}.
--   :::
--
-- auch="…|…" sind weitere richtige Antworten. Groß-/Kleinschreibung, Akzente und kleine Tippfehler werden verziehen.

function Pandoc(doc)
  if not quarto.doc.is_format("html:js") then return doc end
  local benutzt = false
  doc = doc:walk({
    Div = function(el)
      if not el.classes:includes("lueckentext") then return end
      benutzt = true
      return el:walk({
        Span = function(s)
          if not s.classes:includes("luecke") then return end
          local loesung = pandoc.utils.stringify(s.content)
          if s.attributes.auch then loesung = loesung .. "|" .. s.attributes.auch end
          s.attributes = { loesung = loesung }
          return s
        end,
      })
    end,
  })
  if benutzt then
    quarto.doc.add_html_dependency({
      name = "lueckentext", version = "0.2.0",
      stylesheets = { "lueckentext.css" },
      scripts = { { path = "lueckentext.js", afterBody = true } },
    })
  end
  return doc
end
