/* rahmen.js – verschiebt Hell/Dunkel, Suche und ☰ in ein schwebendes Feld und macht die Seitenleisten einklappbar.
 * Merkt sich eingeklappte Leisten erst nach einem Klick (localStorage "sophia:leisten"). */
(() => {
  const KEY = 'sophia:leisten';
  const body = document.body, $ = (s) => document.querySelector(s);
  const knopf = (klasse, icon, klick) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = klasse; b.innerHTML = `<i class="bi bi-${icon}" aria-hidden="true"></i>`;
    b.addEventListener('click', klick);
    return b;
  };
  const benenne = (b, text) => { b.title = text; b.setAttribute('aria-label', text); };

  /* Werkzeugfeld */
  const kopf = $('#quarto-header .navbar-container');
  const feld = document.createElement('div');
  feld.className = 'ra-feld';
  const schalter = $('.quarto-color-scheme-toggle'), suche = $('#quarto-search'), menue = $('.navbar .dropdown-toggle .bi-list')?.closest('li');
  const leiste = $('#quarto-sidebar .sidebar-menu-container') && $('#quarto-sidebar'), toc = $('#quarto-margin-sidebar nav#TOC');
  if (schalter) feld.append(schalter);
  if (suche) feld.append(suche);
  if (menue) {
    const ul = document.createElement('ul');
    ul.className = 'ra-menue'; ul.append(menue); feld.append(ul);
    benenne(menue.querySelector('.dropdown-toggle'), 'Menü');
  }
  kopf?.append(feld);
  const lupe = () => { const b = suche?.querySelector('button'); if (b) benenne(b, 'Suchen'); };
  lupe(); addEventListener('load', lupe);
  if (schalter) {
    const text = () => benenne(schalter, body.classList.contains('quarto-dark') ? 'Zur hellen Ansicht wechseln' : 'Zur dunklen Ansicht wechseln');
    text(); new MutationObserver(text).observe(body, { attributes: true, attributeFilter: ['class'] });
  }

  /* Leisten auf breiten Bildschirmen */
  let zu = {};
  try { zu = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* ohne Speicher: beide offen */ }
  const laschen = {};
  const zeige = () => {
    body.classList.toggle('ra-ohne-links', !!zu.links);
    body.classList.toggle('ra-ohne-rechts', !!zu.rechts || !toc);
    for (const [seite, b] of Object.entries(laschen)) {
      b.firstChild.className = `bi bi-chevron-${(seite === 'links') === !zu[seite] ? 'left' : 'right'}`;
      b.setAttribute('aria-expanded', String(!zu[seite]));
      benenne(b, `${seite === 'links' ? 'Inhaltsleiste' : 'Seitenübersicht'} ${zu[seite] ? 'ausklappen' : 'einklappen'}`);
    }
    window.dispatchEvent(new Event('resize'));
  };
  const setze = (neu) => { zu = { ...zu, ...neu }; try { localStorage.setItem(KEY, JSON.stringify(zu)); } catch { /* egal */ } zeige(); };
  for (const [seite, da] of [['links', leiste], ['rechts', toc]]) {
    if (!da) continue;
    laschen[seite] = knopf(`ra-lasche ra-${seite}`, 'chevron-left', () => setze({ [seite]: !zu[seite] }));
    body.append(laschen[seite]);
  }
  zeige();

  /* Inhaltsleiste als Schublade auf schmalen Bildschirmen */
  if (leiste) {
    const schleier = document.createElement('div');
    schleier.className = 'ra-schleier';
    const auf = (an) => { body.classList.toggle('ra-offen', an); b.setAttribute('aria-expanded', String(an)); (an ? leiste.querySelector('a') : b).focus(); };
    const b = knopf('ra-schublade', 'layout-sidebar', () => auf(!body.classList.contains('ra-offen')));
    benenne(b, 'Inhalt'); b.setAttribute('aria-expanded', 'false');
    schleier.addEventListener('click', () => auf(false));
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && body.classList.contains('ra-offen')) auf(false); });
    feld.prepend(b); body.append(schleier);
  }

  document.addEventListener('click', (e) => {
    if (!e.target.closest?.('a[href$="#leisten"]')) return;
    e.preventDefault();
    const alleZu = !(zu.links && zu.rechts);
    setze({ links: alleZu, rechts: alleZu });
  });
  if (!leiste && !toc) $('a[href$="#leisten"]')?.closest('li').remove();
})();
