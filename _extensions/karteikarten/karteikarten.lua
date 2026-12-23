-- karteikarten.lua – Karteikarten mit Leitner-Verfahren. Unabhängig vom Fach, in jedem Quarto-Website-Projekt nutzbar.
--
-- 1) Übersicht über alle Stapel (Karten aus einer JSON-Datei im Projekt):
--      ::: {.karteikarten quelle="_daten/karten.json"}
--      :::
-- 2) Nur ein Stapel, z. B. am Ende einer Lektion:
--      ::: {.karteikarten quelle="_daten/karten.json" stapel="Immanuel Kant"}
--      :::
-- 3) Karten direkt in der Seite. Die ID ist der Schlüssel des Lernstands, sie darf sich nicht ändern:
--      ::: {.karteikarten stapel="Vokabeln"}
--      ::: {.karte #vok-haus}
--      Vorderseite
--
--      ---
--
--      Rückseite
--      :::
--      :::
--
-- Stufen: {.karte #vok-haus stufe=2}. Abgefragt werden nur Themen, die man aufgenommen hat, zuerst Stufe 1.
--
-- JSON-Format: [{"id", "v" (HTML vorne), "r" (HTML hinten), "stapel", "thema"? (fester Schlüssel, sonst stapel),
--               "stufe"? (1, 2 …), "gruppe"?, "seite"? (Link ab Projektwurzel)}]
--
-- Einstellungen in _quarto.yml:
--   karteikarten:
--     projekt: sophia              # Teil des Speicherschlüssels (nötig, weil alle Seiten einer Domain sich den Speicher teilen)
--     seite: karteikarten.html     # Übersichtsseite; ihr Link in der Navigationsleiste zeigt die Zahl fälliger Karten
--     titel: Sophia                # Name im Kalendereintrag

local einst = {}

local function text(x) return x and pandoc.utils.stringify(x) or nil end
local function html(blocks) return (pandoc.write(pandoc.Pandoc(blocks), "html"):gsub("%s+$", "")) end

local function lies(quelle)
  local pfad = pandoc.path.join({ quarto.project.directory or ".", quelle })
  local f = assert(io.open(pfad, "r"), "karteikarten: Datei " .. pfad .. " nicht gefunden")
  local d = quarto.json.decode(f:read("a"))
  f:close()
  return d
end

local function aus_seite(el, stapel)
  local karten = {}
  el:walk({
    Div = function(k)
      if not k.classes:includes("karte") then return end
      assert(k.identifier ~= "", "karteikarten: jede .karte braucht eine feste #id")
      local vorne, hinten, ziel = pandoc.Blocks({}), pandoc.Blocks({}), nil
      ziel = vorne
      for _, b in ipairs(k.content) do
        if b.t == "HorizontalRule" and ziel == vorne then ziel = hinten else ziel:insert(b) end
      end
      karten[#karten + 1] = { id = k.identifier, v = html(vorne), r = html(hinten), stapel = stapel or "Karten", stufe = tonumber(k.attributes.stufe) or 1 }
    end,
  })
  return karten
end

function Pandoc(doc)
  if not quarto.doc.is_format("html:js") then return doc end
  local m = doc.meta.karteikarten or {}
  einst = { projekt = text(m.projekt) or "karten", seite = text(m.seite) or "", titel = text(m.titel) or "Karteikarten", wurzel = (quarto.project.offset or ".") .. "/" }
  doc = doc:walk({
    traverse = "topdown",
    Div = function(el)
      if not el.classes:includes("karteikarten") then return end
      local stapel, karten = el.attributes.stapel, nil
      if el.attributes.quelle then
        karten = {}
        for _, k in ipairs(lies(el.attributes.quelle)) do
          if not stapel or k.stapel == stapel then karten[#karten + 1] = k end
        end
        assert(#karten > 0, "karteikarten: keine Karten für Stapel " .. (stapel or "(alle)"))
      else
        karten = aus_seite(el, stapel)
      end
      local json = quarto.json.encode(karten):gsub("</", "<\\/")
      return pandoc.RawBlock("html", '<div class="kk"' .. (stapel and ' data-einzeln="1"' or "") .. '><script type="application/json">' .. json
        .. "</script><noscript>Die Karteikarten brauchen JavaScript.</noscript></div>"), false
    end,
  })
  -- Auf jeder Seite laden: die Navigationsleiste zeigt überall, wie viele Karten fällig sind
  quarto.doc.add_html_dependency({
    name = "karteikarten", version = "0.2.0",
    stylesheets = { "karteikarten.css" },
    scripts = { { path = "karteikarten.js", afterBody = true } },
  })
  quarto.doc.include_text("in-header", '<script type="application/json" id="kk-einstellungen">' .. quarto.json.encode(einst):gsub("</", "<\\/") .. "</script>")
  return doc
end
