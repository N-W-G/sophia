/* karteikarten.js – Leitner-Verfahren.
 *
 * Jede Karte liegt in einem Fach 0…ZIEL. Gewusst: ein Fach weiter, nächste Frage nach ABSTAND[Fach] Tagen.
 * Nicht gewusst: zurück auf 0. Im Zielfach gilt sie als gelernt und wird nicht mehr abgefragt.
 * Weil jede Stufe einen neuen Tag braucht, zählt nur verteiltes Wiederholen, nicht fünfmal hintereinander.
 *
 * Der Lernstand liegt nur im localStorage dieses Browsers und wird erst angelegt, wenn die erste Karte bewertet
 * oder eine Einstellung geändert wird. Alle Zugriffe laufen über `speicher`, damit der Ort austauschbar bleibt.
 */
(() => {
  const EINST = JSON.parse(document.getElementById('kk-einstellungen')?.textContent || '{}');
  const KEY = `karteikarten:${EINST.projekt}:v1`;
  const ABSTAND = [0, 1, 3, 7, 14, 30, 60, 90];
  const VORGABE = { ziel: 5, neu: 10 };

  /* ---------- Speicher ---------- */
  const speicher = {
    lies() {
      try {
        const s = JSON.parse(localStorage.getItem(KEY));
        return pruefe(s) ? s : { v: 1, karten: {}, einst: { ...VORGABE } };
      } catch { return { v: 1, karten: {}, einst: { ...VORGABE } }; }
    },
    schreibe(s) {
      try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; }
    },
    loesche() { localStorage.removeItem(KEY); },
  };
  // Auch für importierte Dateien: nur annehmen, was genau die erwartete Form hat
  function pruefe(s) {
    const ganz = (n, a, b) => Number.isInteger(n) && n >= a && n <= b;
    return !!s && s.v === 1 && s.karten && typeof s.karten === 'object' && !Array.isArray(s.karten)
      && ganz(s.einst?.ziel, 3, 7) && ganz(s.einst?.neu, 1, 999)
      && Object.values(s.karten).every((k) => k && ganz(k.f, 0, 7) && /^\d{4}-\d\d-\d\d$/.test(k.d) && ganz(k.n, 0, 1e6) && ganz(k.r, 0, 1e6)
        && (k.s === undefined || /^\d{4}-\d\d-\d\d$/.test(k.s)));
  }
  let stand = speicher.lies();
  // In einem zweiten Tab gelernt: Stand übernehmen, statt ihn später zu überschreiben
  addEventListener('storage', (e) => { if (e.key === KEY) { stand = speicher.lies(); zeigeZahl(); } });

  /* ---------- Leitner ---------- */
  const tag = (plus = 0) => {
    const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + plus); // 12 Uhr: unempfindlich gegen die Zeitumstellung
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const istNeu = (k) => !stand.karten[k.id];
  const gelernt = (k) => (stand.karten[k.id]?.f ?? 0) >= stand.einst.ziel;
  const faellig = (k) => !istNeu(k) && !gelernt(k) && stand.karten[k.id].d <= tag();

  function bewerte(karte, gewusst) {
    const heute = tag();
    const alt = stand.karten[karte.id] || { f: 0, d: heute, n: 0, r: 0, s: heute };
    const neu = { ...alt, n: alt.n + 1, r: alt.r + (gewusst ? 1 : 0) };
    if (!gewusst) { neu.f = 0; neu.d = tag(1); }
    else if (alt.d <= heute && alt.f < stand.einst.ziel) { neu.f = alt.f + 1; neu.d = tag(ABSTAND[neu.f]); }
    // sonst: außer der Reihe geübt – gewusst ändert den Plan nicht
    stand.karten[karte.id] = neu;
    speicher.schreibe(stand);
    zeigeZahl();
  }
  const neuHeute = () => Object.values(stand.karten).filter((k) => k.s === tag()).length;
  // Heute dran: alle fälligen, dazu neue bis zur Tagesgrenze
  function heuteDran(karten) {
    const platz = Math.max(0, stand.einst.neu - neuHeute());
    return [...karten.filter(faellig), ...karten.filter(istNeu).slice(0, platz)];
  }

  /* ---------- Oberfläche ---------- */
  const el = (tagname, attrs = {}, ...kinder) => {
    const e = document.createElement(tagname);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'html') e.innerHTML = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v);
    }
    e.append(...kinder.filter((x) => x != null));
    return e;
  };
  const knopf = (text, onclick, klasse = 'btn-outline-secondary', mehr = {}) => el('button', { type: 'button', class: `btn ${klasse}`, onclick, ...mehr }, text);
  const mische = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const karten = (n) => (n === 1 ? '1 Karte' : `${n} Karten`);

  // Zahl fälliger Karten am Link in der Navigationsleiste. Kommt ohne Kartendaten aus: neue Karten zählen nicht mit.
  function zeigeZahl() {
    if (!EINST.seite) return;
    const n = Object.values(stand.karten).filter((k) => k.f < stand.einst.ziel && k.d <= tag()).length;
    document.querySelectorAll('.navbar a.nav-link').forEach((a) => {
      if (!a.getAttribute('href')?.replace(/^(\.\.?\/)+/, '').startsWith(EINST.seite)) return;
      a.querySelector('.kk-zahl')?.remove();
      if (n) a.append(el('span', { class: 'kk-zahl', title: `${karten(n)} zum Wiederholen` }, String(n)));
    });
  }

  function starte(wurzel) {
    const alle = JSON.parse(wurzel.querySelector('script').textContent);
    const einzeln = !!wurzel.dataset.einzeln;
    const buehne = el('div', { class: 'kk-buehne' });
    wurzel.append(buehne);

    function leiste(menge) {
      const g = menge.filter(gelernt).length, a = menge.filter((k) => !istNeu(k) && !gelernt(k)).length;
      const p = (n) => `width:${(100 * n) / menge.length}%`;
      return el('div', { class: 'kk-leiste', role: 'img', 'aria-label': `${g} gelernt, ${a} in Arbeit, ${menge.length - g - a} neu` },
        el('span', { class: 'kk-gelernt', style: p(g) }), el('span', { class: 'kk-arbeit', style: p(a) }));
    }
    const standtext = (menge) => {
      const g = menge.filter(gelernt).length, a = menge.filter((k) => !istNeu(k) && !gelernt(k)).length;
      return `${g} gelernt, ${a} in Arbeit, ${menge.length - g - a} neu`;
    };

    function uebersicht() {
      const dran = heuteDran(alle);
      const teile = [];
      const naechste = alle.filter((k) => !istNeu(k) && !gelernt(k)).map((k) => stand.karten[k.id].d).sort()[0];
      const fertig = alle.every(gelernt) ? 'Alle Karten sind gelernt.'
        : naechste ? `Für heute ist alles erledigt. Die nächste Wiederholung ist am ${naechste.split('-').reverse().join('.')}.` : 'Für heute ist alles erledigt.';
      teile.push(el('div', { class: 'kk-kopf' },
        el('p', { class: 'kk-heute' }, dran.length ? `Heute: ${karten(dran.length)}` : fertig),
        leiste(alle), el('p', { class: 'kk-klein' }, standtext(alle)),
        el('div', { class: 'kk-knoepfe' },
          dran.length ? knopf('Heutige Karten lernen', () => runde(dran), 'btn-primary') : null,
          knopf('Alle abfragen', () => runde(alle)))));
      if (!einzeln) {
        const gruppen = [...new Set(alle.map((k) => k.gruppe || ''))];
        for (const g of gruppen) {
          const stapel = [...new Set(alle.filter((k) => (k.gruppe || '') === g).map((k) => k.stapel))];
          teile.push(g ? el('h2', {}, g) : null, el('div', { class: 'kk-stapel' }, ...stapel.map((s) => {
            const menge = alle.filter((k) => k.stapel === s), d = heuteDran(menge);
            return el('div', { class: 'kk-zeile' }, el('strong', {}, s), el('div', {}, leiste(menge), el('span', { class: 'kk-klein' }, standtext(menge))),
              el('div', { class: 'kk-knoepfe' }, knopf(d.length ? `Heute ${d.length}` : 'Heute 0', () => runde(d), 'btn-sm btn-primary', { disabled: !d.length, 'aria-label': `${s}: heutige Karten lernen` }),
                knopf('Alle', () => runde(menge), 'btn-sm btn-outline-secondary', { 'aria-label': `${s}: alle Karten abfragen` })));
          })));
        }
        teile.push(verwaltung());
      }
      buehne.replaceChildren(...teile.filter(Boolean));
    }

    function runde(menge) {
      let schlange = mische(menge), nr = 0, richtig = 0;
      const gesamt = schlange.length, falsch = new Set();
      const ende = () => {
        document.removeEventListener('keydown', taste);
        buehne.replaceChildren(el('div', { class: 'kk-ende' },
          el('p', { class: 'kk-heute' }, nr ? `Runde beendet: ${richtig} von ${nr} auf Anhieb gewusst.` : 'Runde abgebrochen.'),
          falsch.size ? el('p', {}, falsch.size === 1 ? 'Eine Karte beginnt wieder bei Fach 0 und kommt morgen erneut dran.' : `${falsch.size} Karten beginnen wieder bei Fach 0 und kommen morgen erneut dran.`) : null,
          el('div', { class: 'kk-knoepfe' }, knopf('Zurück zur Übersicht', uebersicht, 'btn-primary'))));
        buehne.querySelector('button').focus();
      };
      let offen = false, umdrehen, urteil;
      function taste(e) {
        if (e.target.closest('input, select, textarea, dialog') || e.ctrlKey || e.metaKey || e.altKey) return;
        if (!offen && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); umdrehen(); }
        else if (offen && e.key === '1') urteil(false);
        else if (offen && e.key === '2') urteil(true);
      }
      function zeige() {
        const k = schlange[0];
        if (!k) return ende();
        offen = false;
        const fach = Math.min(stand.karten[k.id]?.f ?? 0, stand.einst.ziel);
        const unten = el('div', { class: 'kk-knoepfe kk-urteil' });
        const hinten = el('div', { class: 'kk-hinten', hidden: true, html: k.r });
        umdrehen = () => {
          offen = true; hinten.hidden = false;
          unten.replaceChildren(knopf('Nicht gewusst', () => urteil(false), 'kk-nein'), knopf('Gewusst', () => urteil(true), 'kk-ja'));
          unten.lastChild.focus({ preventScroll: true });
        };
        urteil = (gewusst) => {
          const erneut = falsch.has(k.id);
          schlange.shift();
          if (gewusst) { if (!erneut) { richtig++; bewerte(k, true); } }  // nach einem Fehler zählt „gewusst“ erst am nächsten Tag
          else { bewerte(k, false); falsch.add(k.id); schlange.splice(Math.min(4, schlange.length), 0, k); }
          if (!erneut) nr++;
          zeige();
        };
        unten.append(knopf('Umdrehen', () => umdrehen(), 'btn-primary'));
        buehne.replaceChildren(
          el('div', { class: 'kk-oben' }, el('span', {}, falsch.has(k.id) ? 'Noch einmal' : `Karte ${Math.min(nr + 1, gesamt)} von ${gesamt}`),
            el('span', {}, `Fach ${fach} von ${stand.einst.ziel}`), knopf('Beenden', ende, 'btn-sm btn-outline-secondary')),
          el('div', { class: 'kk-karte', 'aria-live': 'polite' }, el('div', { class: 'kk-stapelname' }, k.stapel), el('div', { class: 'kk-vorne', html: k.v }), hinten),
          unten,
          el('p', { class: 'kk-klein kk-tasten' }, 'Tasten: Leertaste dreht um, 1 = nicht gewusst, 2 = gewusst.',
            k.seite && !einzeln ? el('a', { href: EINST.wurzel + k.seite, target: '_blank' }, 'Nachlesen') : null));
        unten.firstChild.focus({ preventScroll: true });
      }
      document.addEventListener('keydown', taste);
      zeige();
      buehne.scrollIntoView({ block: 'nearest' });
    }

    function verwaltung() {
      const meldung = el('p', { class: 'kk-klein', role: 'status' });
      const wahl = (name, werte, feld) => el('label', {}, name, el('select', { class: 'form-select form-select-sm', onchange: (e) => { stand.einst[feld] = +e.target.value; speicher.schreibe(stand); zeigeZahl(); uebersicht(); } },
        ...werte.map(([w, t]) => el('option', { value: w, selected: stand.einst[feld] === w }, t))));
      const datei = (name, typ, inhalt) => { const a = el('a', { href: URL.createObjectURL(new Blob([inhalt], { type: typ })), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
      let sicher = false;
      return el('details', { class: 'kk-verwaltung' }, el('summary', {}, 'Einstellungen, Erinnerung und Sicherung'),
        el('div', { class: 'kk-felder' },
          wahl('Gelernt nach', [3, 4, 5, 6, 7].map((n) => [n, `${n}-mal gewusst`]), 'ziel'),
          wahl('Neue Karten pro Tag', [[5, '5'], [10, '10'], [20, '20'], [50, '50'], [999, 'alle']], 'neu')),
        el('p', {}, 'Diese Seite kann dich nicht von selbst benachrichtigen. Der Kalendereintrag erinnert dich jeden Tag um 18 Uhr; die Uhrzeit änderst du im Kalender.'),
        knopf('Erinnerung für den Kalender', () => datei('karteikarten-erinnerung.ics', 'text/calendar', ics())),
        el('p', {}, 'Dein Lernstand liegt nur in diesem Browser. Mit der Sicherung nimmst du ihn auf ein anderes Gerät mit.'),
        el('div', { class: 'kk-knoepfe' },
          knopf('Lernstand sichern', () => datei(`${EINST.projekt}-lernstand-${tag()}.json`, 'application/json', JSON.stringify(stand))),
          el('label', { class: 'btn btn-outline-secondary' }, 'Sicherung laden', el('input', { type: 'file', accept: '.json,application/json', class: 'visually-hidden', onchange: async (e) => {
            try {
              const s = JSON.parse(await e.target.files[0].text());
              if (!pruefe(s)) throw 0;
              stand = { v: 1, karten: s.karten, einst: { ziel: s.einst.ziel, neu: s.einst.neu } };
              speicher.schreibe(stand); zeigeZahl(); uebersicht();
            } catch { meldung.textContent = 'Diese Datei ist keine gültige Sicherung. Dein Lernstand ist unverändert.'; }
          } })),
          knopf('Lernstand löschen', (e) => {
            if (!sicher) { sicher = true; e.target.textContent = 'Wirklich alles löschen?'; e.target.classList.add('kk-nein'); return; }
            speicher.loesche(); stand = speicher.lies(); zeigeZahl(); uebersicht();
          })),
        meldung);
    }

    function ics() {
      const jetzt = tag().replaceAll('-', '');
      const url = location.origin + location.pathname;
      return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//karteikarten//DE', 'BEGIN:VEVENT', `UID:karteikarten-${EINST.projekt}@lernen`, `DTSTAMP:${jetzt}T120000Z`,
        `DTSTART:${jetzt}T180000`, 'DURATION:PT15M', 'RRULE:FREQ=DAILY', `SUMMARY:${EINST.titel}: Karteikarten wiederholen`, `URL:${url}`,
        'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Karteikarten wiederholen', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
    }

    uebersicht();
  }

  const start = () => { zeigeZahl(); document.querySelectorAll('.kk').forEach(starte); };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', start) : start();
})();
