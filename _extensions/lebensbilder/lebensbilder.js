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

  // Auswahl nach Bekanntheit (1 = bekannteste, 3 = weniger bekannt): zeigt alle bis zur gewählten Stufe
  const STUFEN = ['Bekannteste', 'Mehr', 'Alle'];
  function stufenwahl(setze) {
    const feld = el('div', { class: 'pe-sortieren pe-stufen', role: 'group', 'aria-label': 'Auswahl nach Bekanntheit' },
      ...STUFEN.map((text, i) => el('button', { type: 'button', onclick: () => setze(i + 1) }, text)));
    // alle = Suche oder Filter zeigt gerade ohnehin jede Stufe
    feld.zeige = (stufe, alle) => feld.querySelectorAll('button').forEach((b, i) => {
      b.setAttribute('aria-pressed', i + 1 === (alle ? STUFEN.length : stufe));
      b.disabled = alle;
    });
    return feld;
  }

  // Knopf mit an/aus, z. B. „Nur Abitur“
  const schalter = (text, tun) => el('button', { type: 'button', class: 'pe-schalter', 'aria-pressed': 'false', onclick: (e) => {
    const an = e.currentTarget.getAttribute('aria-pressed') !== 'true';
    e.currentTarget.setAttribute('aria-pressed', an);
    tun(an);
  } }, text);

  // Reihenfolge nach Name oder Lebenszeit
  function reihenfolge(ordne) {
    const feld = el('div', { class: 'pe-sortieren', role: 'group', 'aria-label': 'Reihenfolge' }, ...[['Name', true, 'sort-alpha-down'], ['Lebenszeit', false, 'clock-history']].map(([text, wert, bild]) =>
      el('button', { type: 'button', onclick: () => { feld.zeige(wert); ordne(wert); } }, el('i', { class: `bi bi-${bild}`, 'aria-hidden': 'true' }), text)));
    feld.zeige = (nachName) => feld.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', nachName === (i === 0)));
    return feld;
  }

  // Ein Knopf „Filter“, darunter ein Feld mit beschrifteten Zeilen. Die Zahl am Knopf nennt die aktiven Filter.
  let filterNr = 0;
  function filterfeld(zeilen, leeren) {
    const id = `pe-filterfeld-${++filterNr}`;
    const zahl = el('span', { class: 'pe-zahl', hidden: true });
    const zurueck = el('button', { type: 'button', class: 'pe-schalter pe-zuruecksetzen', hidden: true, onclick: () => { leeren(); knopf.focus(); } }, 'Filter zurücksetzen');
    const feld = el('div', { class: 'pe-filterfeld', id, role: 'group', 'aria-label': 'Filter', hidden: true },
      ...zeilen.map(([name, inhalt]) => el('div', { class: 'pe-filterzeile' }, el('span', { class: 'pe-filtername', 'aria-hidden': 'true' }, name), inhalt)), zurueck);
    const knopf = el('button', { type: 'button', class: 'pe-schalter pe-filterknopf', 'aria-expanded': 'false', 'aria-controls': id, onclick: () => {
      feld.hidden = !feld.hidden;
      knopf.setAttribute('aria-expanded', String(!feld.hidden));
    } }, el('i', { class: 'bi bi-funnel', 'aria-hidden': 'true' }), 'Filter', zahl, el('i', { class: 'bi bi-chevron-down', 'aria-hidden': 'true' }));
    const zeige = (aktiv) => {
      zahl.textContent = aktiv; zahl.hidden = zurueck.hidden = !aktiv;
      zahl.setAttribute('aria-label', `${aktiv} aktiv`);
    };
    return { knopf, feld, zeige };
  }

  /* ---------- Zeitstrahl ---------- */
  const jahr = (j) => (j < 0 ? `${-j} v. Chr.` : `${j}`);
  const BEREICH = { philosophie: 'Philosophie', christentum: 'Christliche Theologie', judentum: 'Judentum', islam: 'Islam', buddhismus: 'Buddhismus' };

  function zeitstrahl(wurzelEl) {
    const { epochen, richtungen, personen } = JSON.parse(wurzelEl.querySelector('script').textContent);
    const pfad = wurzelEl.dataset.wurzel;
    personen.forEach((p) => { p.ende = p.gestorben ?? new Date().getFullYear(); });
    let nurAbi = false, schritt = 0, gezeigt = new Set(), bereich = '', thema = '', suche = '', nachName = false, alsListe = innerWidth < 700;

    // Wie bei einer Landkarte: Jeder Schritt zeigt mehr Namen, danach wird vergrößert. [Vergrößerung, Stufe, Mindestbreite]
    const ZOOM = [[1, 1, 860], [1, 2, 1050], [1, 3, 1250], [1.6, 3, 1250], [2.6, 3, 1250]];
    const stufe = () => ZOOM[schritt][1];
    const jedeStufe = () => Boolean(nurAbi || thema || suche);

    // Jede Epoche bekommt so viel Breite, wie sie Personen hat. Zusammen füllen sie genau die Bühne.
    const RAND = 22;
    epochen.forEach((e) => { e.teil = 2.3 + personen.filter((p) => p.epoche === e.id).length ** .8; });
    const teile = epochen.reduce((s, e) => s + e.teil, 0);
    const breite = () => Math.floor(Math.max(buehne.clientWidth, ZOOM[schritt][2]) * ZOOM[schritt][0]);
    const px = (e) => (breite() - RAND) * e.teil / teile / (e.bis - e.von);
    const x = (j) => {
      let s = 0;
      for (const e of epochen) {
        if (j <= e.bis) return s + (Math.max(j, e.von) - e.von) * px(e);
        s += (e.bis - e.von) * px(e);
      }
      return s;
    };
    const passt = (p) => (jedeStufe() || p.bekanntheit <= stufe()) && (!nurAbi || p.abitur.length) && (!bereich || p.bereich === bereich) && (!thema || p.richtungen.some((r) => richtungen[r].thema === thema))
      && (!suche || `${p.name} ${p.werke.map((w) => w.titel).join(' ')} ${p.richtungen.map((r) => richtungen[r].name).join(' ')}`.toLowerCase().includes(suche));

    function popup(p) {
      dialog('pe-popup', p.name,
        el('p', { class: 'pe-daten' }, `${p.lebensdaten} · ${BEREICH[p.bereich] || p.bereich}`),
        ...(p.bild ? [el('img', { class: 'pe-popbild', src: `${pfad}bilder/${p.id}.webp`, alt: '' })] : []),
        el('h2', {}, p.name),
        el('p', { html: p.abstract }),
        el('p', { class: 'pe-klein' }, el('strong', {}, 'Hauptwerke: '), el('span', { html: p.werke.map((w) => w.titel_html).join(' · ') })),
        el('p', {}, ...p.richtungen.flatMap((r) => [el('a', { class: 'pe-chip', href: pfad + richtungen[r].seite }, richtungen[r].name), ' '])),
        el('a', { class: 'btn btn-primary pe-weiter', href: pfad + p.seite, autofocus: true }, `Zur Seite: ${p.name} →`));
    }

    const buehne = el('div', { class: 'pe-buehne' });
    const anzahl = el('span', { class: 'pe-anzahl', 'aria-live': 'polite' });

    // Eine Spur je Bereich, darin nach Geburtsjahr von oben nach unten
    function zeichneStrahl(liste) {
      const gesamt = breite(), gross = stufe() < 3 && !jedeStufe(), hoehe = gross ? 42 : 29;
      const flaeche = el('div', { class: `pe-flaeche${gross ? ' pe-gross' : ''}`, style: `width:${gesamt}px` });
      for (const e of epochen) {
        flaeche.append(el('div', { class: 'pe-epoche', style: `left:${x(e.von)}px;${e === epochen.at(-1) ? 'right:0' : `width:${(e.bis - e.von) * px(e)}px`}` }, el('span', {}, e.name)));
        const s = [10, 25, 50, 100, 200].find((n) => n * px(e) >= 66) || 500;
        for (let j = Math.ceil(e.von / s) * s; j < e.bis; j += s) {
          if (x(e.bis) - x(j) < 40) continue;   // sonst stößt die Zahl an die der nächsten Epoche
          flaeche.append(el('div', { class: 'pe-tick', style: `left:${x(j)}px` }, el('span', {}, j === 0 ? '1' : jahr(j))));
        }
      }
      let oben = 66;
      for (const b of Object.keys(BEREICH)) {
        const hier = liste.filter((p) => p.bereich === b).sort((a, c) => a.geboren - c.geboren);
        if (!hier.length) continue;
        const spur = el('section', { class: `pe-spur pe-${b}`, 'aria-label': BEREICH[b] }, el('h3', {}, el('span', {}, BEREICH[b])));
        const zeilen = [];
        for (const p of hier) {
          const mitBild = gross && p.bild, leben = Math.max(gross ? 36 : 6, x(p.ende) - x(p.geboren));
          const platz = Math.ceil(p.name.length * (gross ? 8.9 : p.bekanntheit === 1 ? 8.3 : 7.6)) + (mitBild ? 50 : 24);
          // Am rechten Rand rückt der Name nach links, damit nichts abgeschnitten wird
          const links = x(p.geboren), rechts = Math.max(links + leben, links + platz), schub = Math.max(0, rechts - gesamt + 6);
          let z = zeilen.findIndex((bis) => bis + 10 <= links - schub);
          if (z < 0) z = zeilen.length;
          zeilen[z] = rechts - schub;
          spur.append(el('button', {
            type: 'button', class: `pe-person pe-stufe${p.bekanntheit}${zeichne.schon && !gezeigt.has(p.id) ? ' pe-neu' : ''}`, title: `${p.name}, ${p.lebensdaten}`,
            style: `left:${links - schub}px;top:${z * hoehe + 30}px;width:${rechts - links}px;--leben:${leben}px;--schub:${schub}px`,
            onclick: () => popup(p),
          }, el('span', { class: 'pe-leben' }), mitBild ? el('img', { src: `${pfad}bilder/${p.id}.webp`, alt: '', loading: 'lazy' }) : null, el('span', { class: 'pe-name' }, p.name)));
        }
        const h = zeilen.length * hoehe + 40;
        spur.style.cssText = `top:${oben}px;height:${h}px`;
        oben += h;
        flaeche.append(spur);
      }
      flaeche.style.height = `${oben + 30}px`;
      return flaeche;
    }

    function zeichneListe(liste) {
      const box = el('div', { class: 'pe-alsliste' });
      const zeile = (p) => el('button', { type: 'button', class: `pe-zeile pe-${p.bereich}`, onclick: () => popup(p) },
        el('span', { class: 'pe-daten' }, p.lebensdaten), el('strong', {}, nachName ? p.listenname : p.name), el('span', { html: p.kurz }));
      if (nachName) {
        box.append(...[...liste].sort((a, b) => a.listenname.localeCompare(b.listenname, 'de')).map(zeile));
        return box;
      }
      for (const e of epochen) {
        const hier = liste.filter((p) => p.epoche === e.id);
        if (!hier.length) continue;
        box.append(el('h3', {}, e.name), ...hier.map(zeile));
      }
      return box;
    }

    function zeichne() {
      const liste = personen.filter(passt);
      const mitte = (buehne.scrollLeft + buehne.clientWidth / 2) / (buehne.scrollWidth || 1);
      anzahl.textContent = `${liste.length} von ${personen.length} Personen`;
      buehne.replaceChildren(liste.length ? (alsListe ? zeichneListe(liste) : zeichneStrahl(liste)) : el('p', { class: 'pe-leer' }, 'Keine Person passt zu diesen Filtern.'));
      wurzelEl.classList.toggle('pe-listenansicht', alsListe);
      if (!alsListe && zeichne.schon) buehne.scrollLeft = mitte * buehne.scrollWidth - buehne.clientWidth / 2;
      gezeigt = new Set(liste.map((p) => p.id));
      stufen.zeige(stufe(), jedeStufe());
      filter.zeige([bereich, thema, nurAbi].filter(Boolean).length);
      ordnung.parentNode.hidden = !alsListe; // Der Strahl ist immer nach der Zeit geordnet
      minus.disabled = schritt === 0;
      plus.disabled = schritt === ZOOM.length - 1;
      zeichne.schon = true;
    }

    const auswahl = (name, alle, paare, setze) => el('select', { class: 'form-select form-select-sm', 'aria-label': name, onchange: (e) => { setze(e.target.value); zeichne(); } },
      el('option', { value: '' }, alle), ...paare.map(([v, t]) => el('option', { value: v }, t)));
    const themen = [...new Set(personen.flatMap((p) => p.richtungen.map((r) => richtungen[r].thema)))].sort((a, b) => a.localeCompare(b, 'de'));
    const lupe = (richtungsschritt, zeichen, name) => el('button', { type: 'button', class: 'pe-zoom', 'aria-label': name, title: name, onclick: () => { schritt = Math.min(ZOOM.length - 1, Math.max(0, schritt + richtungsschritt)); zeichne(); } }, zeichen);
    const minus = lupe(-1, '−', 'Verkleinern, weniger Namen'), plus = lupe(1, '+', 'Vergrößern, mehr Namen');
    const stufen = stufenwahl((s) => { schritt = s - 1; zeichne(); });
    const symbol = (name) => el('i', { class: `bi bi-${name}`, 'aria-hidden': 'true' });
    const ansichten = el('div', { class: 'pe-sortieren', role: 'group', 'aria-label': 'Ansicht' }, ...[['bar-chart-steps', 'Strahl', false], ['list-ul', 'Liste', true]].map(([bild, text, wert]) =>
      el('button', { type: 'button', 'aria-pressed': String(alsListe === wert), onclick: (e) => {
        alsListe = wert;
        ansichten.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b === e.currentTarget));
        zeichne();
      } }, symbol(bild), text)));
    const ordnung = reihenfolge((n) => { nachName = n; zeichne(); });
    ordnung.zeige(false);
    const abi = schalter('Nur Abitur', (an) => { nurAbi = an; zeichne(); });
    const bereichWahl = auswahl('Bereich', 'Alle Bereiche', Object.entries(BEREICH).filter(([b]) => personen.some((p) => p.bereich === b)), (v) => { bereich = v; });
    const themaWahl = auswahl('Denkrichtung', 'Alle Denkrichtungen', themen.map((t) => [t, t]), (v) => { thema = v; });
    const filter = filterfeld([['Bereich', bereichWahl], ['Denkrichtung', themaWahl], ['Reihenfolge', ordnung], ['Wie viele', stufen], ['Prüfung', abi]], () => {
      bereich = thema = bereichWahl.value = themaWahl.value = '';
      nurAbi = false; abi.setAttribute('aria-pressed', 'false');
      zeichne();
    });
    wurzelEl.append(
      el('div', { class: 'pe-filter' },
        el('input', { type: 'search', class: 'form-control form-control-sm', placeholder: 'Name, Werk, Richtung', 'aria-label': 'Name, Werk oder Denkrichtung suchen', oninput: (e) => { suche = e.target.value.trim().toLowerCase(); zeichne(); } }),
        filter.knopf, anzahl,
        el('div', { class: 'pe-ansicht' }, el('div', { class: 'pe-lupen', role: 'group', 'aria-label': 'Vergrößerung' }, minus, plus), ansichten)),
      filter.feld, buehne);
    zeichne();
    let zuletzt = buehne.clientWidth, warte;
    new ResizeObserver(() => { clearTimeout(warte); warte = setTimeout(() => {
      if (alsListe || Math.abs(buehne.clientWidth - zuletzt) < 4) return;
      zuletzt = buehne.clientWidth; zeichne();
    }, 120); }).observe(buehne);
  }

  /* ---------- Personenliste: Reihenfolge umschalten, gilt für alle Listen der Seite ---------- */
  function sortierung(listen) {
    const ordne = (nachName) => {
      for (const liste of listen) {
        liste.append(...[...liste.children].sort((a, b) => (nachName ? a.dataset.liste.localeCompare(b.dataset.liste, 'de') : a.dataset.geboren - b.dataset.geboren)));
        liste.querySelectorAll('.pe-karte').forEach((k) => { k.querySelector('strong').textContent = nachName ? k.dataset.liste : k.dataset.name; });
      }
      ordnung.zeige(nachName);
    };
    const ordnung = reihenfolge(ordne);
    const abi = (listen.some((l) => l.querySelector('[data-abitur]')) ? schalter('Nur Abitur', (an) => { nurAbi = an; filtere(); }) : null);
    // „Nur Abitur“ geht vor: Prüfungspersonen sollen nie an der Bekanntheit scheitern
    let nurAbi = false, stufe = 3, wort = '';
    const stufen = stufenwahl((s) => { stufe = s; filtere(); });
    const filtere = () => {
      for (const l of listen) {
        const karten = [...l.querySelectorAll('.pe-karte')];
        karten.forEach((k) => { k.hidden = (nurAbi && !('abitur' in k.dataset)) || (wort ? !k.textContent.toLowerCase().includes(wort) && !k.dataset.name.toLowerCase().includes(wort) : !nurAbi && k.dataset.bekanntheit > stufe); });
        (l.closest('section') || l).hidden = karten.every((k) => k.hidden);
      }
      stufen.zeige(stufe, nurAbi || Boolean(wort));
      filter.zeige(nurAbi + (stufe < STUFEN.length));
      nichts.hidden = listen.some((l) => l.querySelector('.pe-karte:not([hidden])'));
    };
    stufen.zeige(stufe, false);
    const nichts = el('p', { class: 'pe-leer', role: 'status', hidden: true }, 'Keine Person gefunden.');
    const sucheFeld = el('input', { type: 'search', class: 'form-control form-control-sm pe-suche', placeholder: 'Name oder Stichwort', 'aria-label': 'Personen durchsuchen', oninput: (e) => { wort = e.target.value.trim().toLowerCase(); filtere(); } });
    const filter = filterfeld([['Reihenfolge', ordnung], ['Wie viele', stufen], ...(abi ? [['Prüfung', abi]] : [])], () => {
      nurAbi = false; stufe = STUFEN.length; abi?.setAttribute('aria-pressed', 'false'); filtere();
    });
    (listen[0].closest('section') || listen[0]).before(el('div', { class: 'pe-listenkopf' }, sucheFeld, filter.knopf), filter.feld, nichts);
    ordne(true);
  }

  /* ---------- Vertiefungen einer Seite gemeinsam öffnen und schließen ---------- */
  function allesAufklappen() {
    const alle = [...document.querySelectorAll('main details.mehr')];
    if (alle.length < 2) return;
    const offen = () => alle.every((d) => d.open);
    const knopf = el('button', { type: 'button', class: 'pe-schalter pe-alles', onclick: () => { const auf = !offen(); alle.forEach((d) => { d.open = auf; }); } });
    const beschrifte = () => { knopf.textContent = offen() ? 'Alle Vertiefungen zuklappen' : `Alle ${alle.length} Vertiefungen aufklappen`; };
    alle.forEach((d) => d.addEventListener('toggle', beschrifte));
    beschrifte();
    const ziel = alle[0].closest('section.level2') || alle[0];
    ziel.before(el('p', { class: 'pe-alleszeile' }, knopf));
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
          // Derselbe Schwerpunkt mit verschiedenen Texten je Jahr oder Kurs wird eine Karte
          const punkte = [...new Set(treffer.map((e) => e.punkt))].map((p) => treffer.filter((e) => e.punkt === p));
          n += punkte.length;
          const fassung = (e) => [
            el('p', { class: 'pe-daten' }, `${spanne(e.jahre)} · ${e.kurse.length > 1 ? 'Grund- und Leistungskurs' : e.kurse[0] === 'LK' ? 'nur Leistungskurs' : 'Grundkurs'}`),
            e.fokus ? el('p', { class: 'ab-fokus', html: e.fokus }) : null,
            el('p', { class: 'ab-links' }, ...e.personen.map((p) => el('a', { class: 'ab-person', href: pfad + p.seite },
              p.bild ? el('img', { src: `${pfad}bilder/${p.id}.webp`, alt: '', width: 28, height: 35 }) : null, p.name)),
            ...(e.links || []).map((l) => el('a', { class: 'pe-chip', href: pfad + l.seite }, l.name)))];
          return punkte.length ? [el('h3', { class: 'ab-feld' }, `Inhaltsfeld ${f.nr}: ${text(f.name)}`), ...punkte.map((g) => el('article', { class: 'ab-eintrag' },
            el('h4', { html: g[0].punkt }),
            ...(g.length === 1 ? fassung(g[0]) : g.map((e) => el('div', { class: 'ab-fassung' }, ...fassung(e))))))] : [];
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
    allesAufklappen();
  };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', start) : start();
})();
