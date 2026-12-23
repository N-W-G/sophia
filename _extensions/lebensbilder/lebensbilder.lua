-- lebensbilder.lua – Bausteine rund um Personenseiten. Daten: _daten/personen.json (aus scripts/build_daten.py).
--
--   ::: {.zeitstrahl}                        Zeitstrahl mit Filtern und Pop-up
--   ::: {.personenliste bereich="…"}         Karten aller Personen; Filter: bereich, epoche, richtung (alle optional)
--   ::: {.mehr titel="…"}                    Ausklappbarer Kasten für Vertiefungen
--   ::: {.bildquellen}                       Herkunft und Rechte der Porträts
--   ::: {.abitursuche}                     Durchsuchbare Übersicht der Abiturvorgaben (_daten/abitur.json)
--   ::: {.werke}                             Hauptwerke der Person dieser Seite, mit PDF-Leser und Download
--   ::: {.textquellen}                       Herkunft und Rechtslage aller Volltexte
--
-- Auf Seiten mit "person:" im Front-Matter steht oben automatisch ein Steckbrief, vor "Lückentext" der Abschnitt
-- "Ähnliche Denker und Kritiker" (aus person: verwandt:).

local function json(name)
  local pfad = pandoc.path.join({ quarto.project.directory or ".", "_daten", name })
  local f = assert(io.open(pfad, "r"), "lebensbilder: " .. pfad .. " fehlt (scripts/build_daten.py laufen lassen)")
  local d = quarto.json.decode(f:read("a"))
  f:close()
  return d
end
local daten
local function lade()
  daten = daten or json("personen.json")
  return daten
end

local function wurzel() return (quarto.project.offset or ".") .. "/" end
local function esc(s)
  return (tostring(s or ""):gsub("&", "&amp;"):gsub("<", "&lt;"):gsub(">", "&gt;"):gsub('"', "&quot;"))
end
local function roh(s) return pandoc.RawBlock("html", s) end
local function hat(liste, wert)
  for _, x in ipairs(liste) do if x == wert then return true end end
  return false
end

local function abhaengigkeiten()
  quarto.doc.add_html_dependency({
    name = "lebensbilder", version = "0.6.0",
    stylesheets = { "lebensbilder.css" },
    scripts = { { path = "lebensbilder.js", afterBody = true } },
  })
end

local function chips(p)
  local d, t = lade(), {}
  for _, r in ipairs(p.richtungen) do
    local x = d.richtungen[r]
    t[#t + 1] = '<a class="pe-chip" href="' .. wurzel() .. esc(x.seite) .. '">' .. esc(x.name) .. "</a>"
  end
  return table.concat(t, " ")
end

local function bild(p, klasse)
  if not p.bild then return "" end
  return '<img class="' .. klasse .. '" src="' .. wurzel() .. "bilder/" .. p.id .. '.webp" width="480" height="600" alt="Porträt: ' .. esc(p.name) .. '">'
end

local function bildrecht(b)
  local s = '<a href="' .. esc(b.url) .. '" target="_blank" rel="noopener">' .. b.text .. "</a>"
  if b.lizenz then s = s .. ', <a href="' .. esc(b.lizenz_url) .. '" target="_blank" rel="noopener">' .. esc(b.lizenz) .. "</a>" end
  return s
end

local KURS = { GK = "Grundkurs", LK = "Leistungskurs" }
local function kurse(l) return #l == 2 and "Grund- und Leistungskurs" or KURS[l[1]] end
local function jahre(l) return #l > 1 and l[1] .. "–" .. l[#l] or tostring(l[1]) end

local function abihinweis(p)
  local s = ""
  for _, a in ipairs(p.abitur) do
    s = s .. '<p class="pe-abi"><i class="bi bi-mortarboard" aria-hidden="true"></i> <span><a href="' .. wurzel() .. 'abitur.html">Zentralabitur ' .. jahre(a.jahre)
      .. "</a>, " .. esc(a.fach) .. " (" .. kurse(a.kurse) .. "): " .. a.fokus .. "</span></p>"
  end
  return s
end

local function verwandte(p)
  local s = '<div class="pe-verwandt">'
  for _, g in ipairs({ { "aehnlich", "Denkt ähnlich oder baut darauf auf" }, { "kritik", "Streit und Kritik" } }) do
    s = s .. '<div class="pe-gruppe pe-' .. g[1] .. '"><h3>' .. g[2] .. "</h3><ul>"
    for _, v in ipairs(p.verwandt) do
      if v.art == g[1] then
        local name = v.seite and '<a href="' .. wurzel() .. v.seite .. '">' .. esc(v.name) .. "</a>" or "<strong>" .. esc(v.name) .. "</strong>"
        s = s .. "<li>" .. name .. " " .. v.text .. "</li>"
      end
    end
    s = s .. "</ul></div>"
  end
  return s .. "</div>"
end

local function abitursuche()
  local s = quarto.json.encode(json("abitur.json")):gsub("</", "<\\/")
  return roh('<div class="ab-suche" data-wurzel="' .. wurzel() .. '"><script type="application/json">' .. s .. "</script></div>")
end

local function steckbrief(p)
  local s = '<div class="pe-kopf pe-' .. p.bereich .. '"><div class="pe-kopftext"><p class="pe-daten">' .. esc(p.lebensdaten)
  if p.orte then s = s .. " · " .. esc(p.orte) end
  s = s .. '</p><p class="pe-kurz">' .. p.kurz .. '</p><p class="pe-chips">' .. chips(p) .. "</p>"
  s = s .. abihinweis(p) .. "</div>"
  if p.bild then s = s .. '<figure class="pe-portraet">' .. bild(p, "pe-bild") .. "<figcaption>" .. bildrecht(p.bild) .. "</figcaption></figure>" end
  return roh(s .. "</div>")
end

local function mehr(el)
  local blocks = pandoc.Blocks({ roh('<details class="mehr"><summary>' .. esc(el.attributes.titel or "Genauer") .. "</summary>") })
  blocks:extend(el.content)
  blocks:insert(roh("</details>"))
  return blocks
end

local function textlinks(key)
  local t = lade().texte[key]
  local url = wurzel() .. "texte/" .. key .. ".pdf"
  local mb = string.format("%.1f", t.mb):gsub("%.", ",")
  local art = t.art == "scan" and "Scan der Ausgabe" or "neu gesetzt"
  if t.schrift then art = art .. ", " .. t.schrift end
  return '<div class="pe-text"><a class="pe-pdf" href="' .. url .. '" target="_blank" rel="noopener" data-pdf="' .. esc(t.titel) .. '">'
    .. '<i class="bi bi-file-earmark-pdf" aria-hidden="true"></i> Lesen</a>'
    .. '<a class="pe-laden" href="' .. url .. '" download><i class="bi bi-download" aria-hidden="true"></i> PDF, ' .. mb .. " MB</a>"
    .. '<span class="pe-ausgabe">' .. esc(t.ausgabe) .. " (" .. esc(art) .. ")</span></div>"
end

local function werke(p)
  local s = '<div class="pe-werke">'
  for _, w in ipairs(p.werke) do
    s = s .. '<section class="pe-werk"><h3 class="pe-werktitel anchored">' .. w.titel_html .. ' <span class="pe-jahr">' .. esc(w.jahr) .. "</span></h3>"
      .. "<p>" .. w.inhalt .. "</p>"
    if w.pdf then s = s .. textlinks(w.pdf) end
    if w.extern then
      s = s .. '<div class="pe-text"><a class="pe-extern" href="' .. esc(w.extern.url) .. '" target="_blank" rel="noopener">'
        .. '<i class="bi bi-box-arrow-up-right" aria-hidden="true"></i> ' .. esc(w.extern.name) .. "</a></div>"
    end
    s = s .. "</section>"
  end
  return roh(s .. "</div>")
end

local function liste(attr)
  local s = '<div class="pe-liste" data-sortierbar>'
  for _, p in ipairs(lade().personen) do
    if (not attr.bereich or p.bereich == attr.bereich) and (not attr.epoche or p.epoche == attr.epoche)
      and (not attr.richtung or hat(p.richtungen, attr.richtung)) then
      s = s .. '<a class="pe-karte" href="' .. wurzel() .. p.seite .. '" data-bekanntheit="' .. p.bekanntheit .. '" data-geboren="' .. p.geboren .. '" data-name="' .. esc(p.name) .. '" data-liste="' .. esc(p.listenname) .. '"' .. (#p.abitur > 0 and " data-abitur" or "") .. '>'
        .. bild(p, "pe-mini") .. '<span class="pe-kartentext"><strong>' .. esc(p.name) .. '</strong><span class="pe-daten">'
        .. esc(p.lebensdaten) .. (#p.abitur > 0 and ' <span class="pe-marke">Abitur</span>' or "") .. "</span><span class=\"pe-kurztext\">" .. p.kurz .. "</span></span></a>"
    end
  end
  return roh(s .. "</div>")
end

local function zeitstrahl()
  local json = quarto.json.encode(lade()):gsub("</", "<\\/")
  return roh('<div class="pe-zeitstrahl" data-wurzel="' .. wurzel() .. '"><script type="application/json">' .. json .. "</script></div>")
end

local function textquellen()
  local d, keys = lade(), {}
  for k in pairs(d.texte) do keys[#keys + 1] = k end
  table.sort(keys)
  local s = '<table class="table pe-quellen"><thead><tr><th>Text</th><th>Ausgabe</th><th>Gemeinfrei, weil</th></tr></thead><tbody>'
  for _, k in ipairs(keys) do
    local t = d.texte[k]
    s = s .. '<tr><td><a href="' .. wurzel() .. "texte/" .. k .. '.pdf">' .. esc(t.titel) .. "</a></td><td>" .. esc(t.ausgabe)
      .. ' (<a href="' .. esc(t.url) .. '" target="_blank" rel="noopener">Vorlage</a>)</td><td>' .. esc(t.rechte) .. "</td></tr>"
  end
  return roh(s .. "</tbody></table>")
end

local function bildquellen()
  local s = '<table class="table pe-quellen"><thead><tr><th>Person</th><th>Bild</th><th>Rechte</th></tr></thead><tbody>'
  for _, p in ipairs(lade().personen) do
    if p.bild then
      s = s .. "<tr><td>" .. esc(p.name) .. "</td><td>" .. bildrecht(p.bild) .. "</td><td>"
        .. (p.bild.lizenz and "frei nutzbar mit Namensnennung; der Ausschnitt steht unter derselben Lizenz" or "gemeinfrei, " .. esc(p.bild.rechte)) .. "</td></tr>"
    end
  end
  return roh(s .. "</tbody></table>")
end

function Pandoc(doc)
  if not quarto.doc.is_format("html:js") then return doc end
  local person
  if doc.meta.person then
    local id = pandoc.utils.stringify(doc.meta.person.id)
    for _, p in ipairs(lade().personen) do if p.id == id then person = p end end
    assert(person, "lebensbilder: " .. id .. " fehlt in personen.json")
  end
  local benutzt = person ~= nil
  local function ersetze(block)
    benutzt = true
    return block
  end
  doc = doc:walk({
    Div = function(el)
      local c = el.classes
      if c:includes("zeitstrahl") then return ersetze(zeitstrahl()) end
      if c:includes("personenliste") then return ersetze(liste(el.attributes)) end
      if c:includes("abitursuche") then return ersetze(abitursuche()) end
      if c:includes("bildquellen") then return ersetze(bildquellen()) end
      if c:includes("mehr") then return ersetze(mehr(el)) end
      if c:includes("textquellen") then return ersetze(textquellen()) end
      if c:includes("werke") then
        assert(person, "lebensbilder: .werke braucht person: im Front-Matter")
        return ersetze(werke(person))
      end
    end,
  })
  if person then
    if #person.verwandt > 0 then
      for i, b in ipairs(doc.blocks) do
        if b.t == "Header" and b.level == 2 and (b.identifier == "lückentext" or b.identifier == "karteikarten") then
          doc.blocks:insert(i, pandoc.Header(2, "Ähnliche Denker und Kritiker", { id = "ähnliche-denker-und-kritiker" }))
          doc.blocks:insert(i + 1, roh(verwandte(person)))
          break
        end
      end
    end
    doc.blocks:insert(1, steckbrief(person))
  end
  if benutzt then abhaengigkeiten() end
  return doc
end
