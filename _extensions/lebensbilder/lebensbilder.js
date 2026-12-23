/* lebensbilder.js – Zeitstrahl mit Filtern und Pop-up, PDF-Leser. Speichert nichts und lädt nichts nach. */
(() => {
  const el = (tag, attrs = {}, ...kinder) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'html') e.innerHTML = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v);
    }
    e.append(...kinder.filter((x) => x != null));
    return e;
  };

  // <dialog> mit Schließen-Knopf; Klick auf den Hintergrund schließt ebenfalls
  function dialog(klasse, titel, ...inhalt) {
    const d = el('dialog', { class: `pe-dialog ${klasse}`, 'aria-label': titel });
    const zu = el('button', { type: 'button', class: 'pe-zu', 'aria-label': 'Schließen', onclick: () => d.close() }, '×');
    d.append(el('div', { class: 'pe-innen' }, zu, ...inhalt));
    d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
    d.addEventListener('close', () => d.remove());
    document.body.append(d);
    d.showModal();
    return d;
  }

  /* ---------- PDF-Leser: auf breiten Bildschirmen im Dialog, sonst neuer Tab (Handys zeigen PDFs nicht im Rahmen) ---------- */
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-pdf]');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey || innerWidth < 800 || navigator.pdfViewerEnabled === false) return;
    e.preventDefault();
    dialog('pe-leser', a.dataset.pdf,
      el('div', { class: 'pe-leiste' }, el('strong', {}, a.dataset.pdf),
        el('a', { href: a.href, target: '_blank', rel: 'noopener' }, 'Im neuen Tab öffnen'),
        el('a', { href: a.href, download: true }, 'Herunterladen')),
      el('iframe', { src: a.href, title: a.dataset.pdf }));
  });

  // Knopf mit an/aus, z. B. „Nur Abitur“
  const schalter = (text, tun) => el('button', { type: 'button', class: 'pe-schalter', 'aria-pressed': 'false', onclick: (e) => {
    const an = e.currentTarget.getAttribute('aria-pressed') !== 'true';
    e.currentTarget.setAttribute('aria-pressed', an);
    tun(an);
  } }, text);

  /* ---------- Zeitstrahl ---------- */
  const jahr = (j) => (j < 0 ? `${-j} v. Chr.` : `${j}`);
  const BEREICH = { philosophie: 'Philosophie', christentum: 'Christliche Theologie', judentum: 'Judentum', islam: 'Islam', buddhismus: 'Buddhismus' };

  function zeitstrahl(wurzelEl) {
    const { epochen, richtungen, personen } = JSON.parse(wurzelEl.querySelector('script').textContent);
    const pfad = wurzelEl.dataset.wurzel;
    personen.forEach((p) => { p.ende = p.gestorben ?? new Date().getFullYear(); });
    let nurAbi = false, zoom = 1, bereich = '', richtung = '', suche = '', alsListe = innerWidth < 700;

    const breite = () => epochen.reduce((s, e) => s + (e.bis - e.von) * e.px * zoom, 0);
    const x = (j) => {
      let s = 0;
      for (const e of epochen) {
        if (j <= e.bis) return s + (Math.max(j, e.von) - e.von) * e.px * zoom;
        s += (e.bis - e.von) * e.px * zoom;
      }
      return s;
    };
    const passt = (p) => (!nurAbi || p.abitur.length) && (!bereich || p.bereich === bereich) && (!richtung || p.richtungen.includes(richtung))
      && (!suche || `${p.name} ${p.werke.map((w) => w.titel).join(' ')}`.toLowerCase().includes(suche));

    function popup(p) {
      dialog('pe-popup', p.name,
        el('p', { class: 'pe-daten' }, `${p.lebensdaten} · ${BEREICH[p.bereich] || p.bereich}`),
        ...(p.bild ? [el('img', { class: 'pe-popbild', src: `${pfad}bilder/${p.id}.webp`, alt: '' })] : []),
        el('h2', {}, p.name),
        el('p', { html: p.abstract }),
        el('p', { class: 'pe-klein' }, el('strong', {}, 'Hauptwerke: '), el('span', { html: p.werke.map((w) => w.titel_html).join(' · ') })),
        el('p', {}, ...p.richtungen.flatMap((r) => [el('a', { class: 'pe-chip', href: pfad + richtungen[r].seite }, richtungen[r].name), ' '])),
        el('a', { class: 'btn btn-primary pe-weiter', href: pfad + p.seite, autofocus: true }, `Zur Seite von ${p.name} →`));
    }

    const buehne = el('div', { class: 'pe-buehne' });
    const anzahl = el('span', { class: 'pe-anzahl', 'aria-live': 'polite' });

    function zeichneStrahl(liste) {
      const flaeche = el('div', { class: 'pe-flaeche', style: `width:${breite()}px` });
      const schritt = (e) => [10, 25, 50, 100, 200].find((s) => s * e.px * zoom >= 62) || 500;
      for (const e of epochen) {
        flaeche.append(el('div', { class: 'pe-epoche', style: `left:${x(e.von)}px;width:${(e.bis - e.von) * e.px * zoom}px` }, el('span', {}, e.name)));
        const s = schritt(e);
        for (let j = Math.ceil(e.von / s) * s; j < e.bis; j += s) {
          if (x(j) > breite() - 30) continue;
          flaeche.append(el('div', { class: 'pe-tick', style: `left:${x(j)}px` }, el('span', {}, j === 0 ? '1' : jahr(j))));
        }
      }
      // Zeilen belegen: erste Zeile, in der Balken und Beschriftung Platz haben
      const zeilen = [];
      for (const p of liste) {
        const links = x(p.geboren), rechts = Math.max(x(p.ende), links + p.name.length * 8.2 + 26);
        let z = zeilen.findIndex((ende) => ende + 8 <= links);
        if (z < 0) z = zeilen.push(0) - 1;
        zeilen[z] = rechts;
        flaeche.append(el('button', {
          type: 'button', class: `pe-person pe-${p.bereich}`, title: `${p.name}, ${p.lebensdaten}`,
          style: `left:${links}px;top:${z * 58 + 74}px;width:${rechts - links}px;--leben:${Math.max(4, x(p.ende) - links)}px`,
          onclick: () => popup(p),
        }, el('span', { class: 'pe-name' }, p.name), el('span', { class: 'pe-leben' })));
      }
      flaeche.style.height = `${Math.max(3, zeilen.length) * 58 + 100}px`;
      return flaeche;
    }

    function zeichneListe(liste) {
      const box = el('div', { class: 'pe-alsliste' });
      for (const e of epochen) {
        const hier = liste.filter((p) => p.epoche === e.id);
        if (!hier.length) continue;
        box.append(el('h3', {}, e.name), ...hier.map((p) => el('button', { type: 'button', class: `pe-zeile pe-${p.bereich}`, onclick: () => popup(p) },
          el('span', { class: 'pe-daten' }, p.lebensdaten), el('strong', {}, p.name), el('span', { html: p.kurz }))));
      }
      return box;
    }

    function zeichne() {
      const liste = personen.filter(passt);
      const mitte = (buehne.scrollLeft + buehne.clientWidth / 2) / (buehne.scrollWidth || 1);
      anzahl.textContent = liste.length === 1 ? '1 Person' : `${liste.length} Personen`;
      buehne.replaceChildren(liste.length ? (alsListe ? zeichneListe(liste) : zeichneStrahl(liste)) : el('p', { class: 'pe-leer' }, 'Keine Person passt zu diesen Filtern.'));
      wurzelEl.classList.toggle('pe-listenansicht', alsListe);
      if (!alsListe && zeichne.schon) buehne.scrollLeft = mitte * buehne.scrollWidth - buehne.clientWidth / 2;
      zeichne.schon = true;
    }

    const auswahl = (name, alle, paare, setze) => el('select', { class: 'form-select form-select-sm', 'aria-label': name, onchange: (e) => { setze(e.target.value); zeichne(); } },
      el('option', { value: '' }, alle), ...paare.map(([v, t]) => el('option', { value: v }, t)));
    const da = new Set(personen.flatMap((p) => p.richtungen));
    const lupe = (faktor, zeichen, name) => el('button', { type: 'button', class: 'btn btn-sm btn-outline-secondary pe-zoom', 'aria-label': name, onclick: () => { zoom = Math.min(4, Math.max(0.3, zoom * faktor)); zeichne(); } }, zeichen);
    const ansicht = el('button', { type: 'button', class: 'btn btn-sm btn-outline-secondary', onclick: () => { alsListe = !alsListe; ansicht.textContent = alsListe ? 'Als Zeitstrahl' : 'Als Liste'; zeichne(); } }, alsListe ? 'Als Zeitstrahl' : 'Als Liste');
    wurzelEl.append(
      el('div', { class: 'pe-filter' },
        el('input', { type: 'search', class: 'form-control form-control-sm', placeholder: 'Name oder Werk', 'aria-label': 'Name oder Werk suchen', oninput: (e) => { suche = e.target.value.trim().toLowerCase(); zeichne(); } }),
        auswahl('Bereich', 'Alle Bereiche', [...new Set(personen.map((p) => p.bereich))].map((b) => [b, BEREICH[b] || b]), (v) => { bereich = v; }),
        auswahl('Denkrichtung', 'Alle Denkrichtungen', Object.entries(richtungen).filter(([k]) => da.has(k)).map(([k, r]) => [k, r.name]), (v) => { richtung = v; }),
        schalter('Nur Abitur', (an) => { nurAbi = an; zeichne(); }),
        lupe(1 / 1.4, '−', 'Verkleinern'), lupe(1.4, '+', 'Vergrößern'), ansicht, anzahl),
      buehne,
      el('p', { class: 'pe-legende' }, ...[...new Set(personen.map((p) => p.bereich))].map((b) => el('span', { class: `pe-${b}` }, BEREICH[b] || b))));
    // Zu Beginn so zoomen, dass möglichst alles sichtbar ist, aber lesbar bleibt
    zoom = Math.max(0.36, Math.min(1.2, (buehne.clientWidth - 4) / breite()));
    zeichne();
  }

  /* ---------- Personenliste: Reihenfolge umschalten, gilt für alle Listen der Seite ---------- */
  function sortierung(listen) {
    const ordne = (nachName) => {
      for (const liste of listen) {
        liste.append(...[...liste.children].sort((a, b) => (nachName ? a.dataset.liste.localeCompare(b.dataset.liste, 'de') : a.dataset.geboren - b.dataset.geboren)));
        liste.querySelectorAll('.pe-karte').forEach((k) => { k.querySelector('strong').textContent = nachName ? k.dataset.liste : k.dataset.name; });
      }
      knoepfe.forEach((b, i) => b.setAttribute('aria-pressed', nachName === (i === 0)));
    };
    const knoepfe = [['Name', true], ['Lebenszeit', false]].map(([text, wert]) => el('button', { type: 'button', onclick: () => ordne(wert) }, text));
    const feld = el('div', { class: 'pe-sortieren', role: 'group', 'aria-label': 'Sortieren nach' }, 'Sortieren nach', ...knoepfe,
      listen.some((l) => l.querySelector('[data-abitur]')) ? schalter('Nur Abitur', (an) => {
        for (const l of listen) {
          l.querySelectorAll('.pe-karte').forEach((k) => { k.hidden = an && !('abitur' in k.dataset); });
          (l.closest('section') || l).hidden = an && !l.querySelector('[data-abitur]');
        }
      }) : null);
    (listen[0].closest('section') || listen[0]).before(feld);
    ordne(true);
  }

  /* ---------- Abitur-Suche: Fach, Jahr, Kurs und Stichwort ---------- */
  function abitursuche(box) {
    const { faecher, felder } = JSON.parse(box.querySelector('script').textContent);
    const pfad = box.dataset.wurzel;
    const jahreAlle = [...new Set(felder.flatMap((f) => f.eintraege.flatMap((e) => e.jahre)))].sort();
    const wahl = { fach: '', jahr: '', kurs: '', wort: '' };
    const text = (h) => el('div', { html: h }).textContent;
    const ergebnis = el('div', { class: 'ab-ergebnis' });
    const anzahl = el('p', { class: 'pe-anzahl', 'aria-live': 'polite' });
    const spanne = (l) => (l.length > 1 ? `${l[0]}–${l[l.length - 1]}` : `${l[0]}`);

    function zeichne() {
      const wort = wahl.wort.toLowerCase();
      let n = 0;
      ergebnis.replaceChildren(...faecher.filter((f) => !wahl.fach || f.id === wahl.fach).flatMap((fach) => {
        const teile = felder.filter((f) => f.fach === fach.id).flatMap((f) => {
          const treffer = f.eintraege.filter((e) => (!wahl.jahr || e.jahre.includes(+wahl.jahr)) && (!wahl.kurs || e.kurse.includes(wahl.kurs))
            && (!wort || text(`${f.name} ${e.punkt} ${e.fokus} ${e.personen.map((p) => p.name).join(' ')} ${(e.links || []).map((l) => l.name).join(' ')}`).toLowerCase().includes(wort)));
          n += treffer.length;
          return treffer.length ? [el('h3', { class: 'ab-feld' }, `Inhaltsfeld ${f.nr}: ${text(f.name)}`), ...treffer.map((e) => el('article', { class: 'ab-eintrag' },
            el('p', { class: 'pe-daten' }, `${spanne(e.jahre)} · ${e.kurse.length > 1 ? 'Grund- und Leistungskurs' : e.kurse[0] === 'LK' ? 'nur Leistungskurs' : 'Grundkurs'}`),
            el('h4', { html: e.punkt }),
            e.fokus ? el('p', { class: 'ab-fokus', html: e.fokus }) : null,
            el('p', { class: 'ab-links' }, ...e.personen.map((p) => el('a', { class: 'ab-person', href: pfad + p.seite },
              p.bild ? el('img', { src: `${pfad}bilder/${p.id}.webp`, alt: '', width: 28, height: 35 }) : null, p.name)),
            ...(e.links || []).map((l) => el('a', { class: 'pe-chip', href: pfad + l.seite }, l.name)))))] : [];
        });
        if (!teile.length) return [];
        return [el('section', { class: 'ab-fach' }, el('h2', {}, fach.name), ...teile,
          el('p', { class: 'pe-klein' }, 'Amtliche Vorgaben: ', ...jahreAlle.flatMap((j) => [el('a', { href: fach.datei.replace('JAHR', j), target: '_blank', rel: 'noopener' }, `${j}`), ' '])))];
      }));
      anzahl.textContent = n ? `${n} ${n === 1 ? 'Schwerpunkt' : 'Schwerpunkte'}` : 'Nichts gefunden. Nimm einen Filter heraus oder suche ein anderes Wort.';
    }
    const gruppe = (name, feld, paare) => {
      const g = el('div', { class: 'pe-sortieren', role: 'group', 'aria-label': name }, ...paare.map(([wert, t]) => el('button', { type: 'button', 'aria-pressed': String(wahl[feld] === wert), onclick: (e) => {
        wahl[feld] = wert;
        g.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b === e.currentTarget));
        zeichne();
      } }, t)));
      return g;
    };
    box.append(el('div', { class: 'ab-filter' },
      el('input', { type: 'search', class: 'form-control', placeholder: 'Stichwort, Person oder Werk', 'aria-label': 'Abiturvorgaben durchsuchen', oninput: (e) => { wahl.wort = e.target.value.trim(); zeichne(); } }),
      gruppe('Fach', 'fach', [['', 'Alle Fächer'], ...faecher.map((f) => [f.id, f.name.replace('Evangelische Religionslehre', 'Evangelische Religion').replace('Katholische Religionslehre', 'Katholische Religion')])]),
      gruppe('Abiturjahr', 'jahr', [['', 'Alle Jahre'], ...jahreAlle.map((j) => [`${j}`, `${j}`])]),
      gruppe('Kurs', 'kurs', [['', 'Beide Kurse'], ['GK', 'Grundkurs'], ['LK', 'Leistungskurs']])), anzahl, ergebnis);
    zeichne();
  }

  const start = () => {
    document.querySelectorAll('.ab-suche').forEach(abitursuche);
    document.querySelectorAll('.pe-zeitstrahl').forEach(zeitstrahl);
    const listen = [...document.querySelectorAll('.pe-liste[data-sortierbar]')];
    if (listen.length) sortierung(listen);
  };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', start) : start();
})();
