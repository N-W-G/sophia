/* lueckentext.js – macht aus .luecke-Stellen Eingabefelder. Speichert nichts. */
(() => {
  const norm = (s) => s.toLowerCase().replace(/ß/g, 'ss').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  function abstand(a, b) {
    let v = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const n = [i];
      for (let j = 1; j <= b.length; j++) n[j] = Math.min(v[j] + 1, n[j - 1] + 1, v[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      v = n;
    }
    return v[b.length];
  }
  // Tippfehler verzeihen: ab 6 Zeichen einer, ab 12 zwei. Zahlen müssen genau stimmen.
  // `andere`: Lösungen der übrigen Lücken und falsche Wörter – wer genau so eines eintippt, hat sich nicht vertippt.
  function richtig(eingabe, loesungen, andere) {
    const e = norm(eingabe);
    if (!e) return false;
    if (loesungen.some((l) => norm(l) === e)) return true;
    if (andere.has(e)) return false;
    return loesungen.some((l) => { const x = norm(l); return !/\d/.test(x) && x.length >= 6 && abstand(e, x) <= (x.length >= 12 ? 2 : 1); });
  }
  const mische = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  function starte(box) {
    const felder = [...box.querySelectorAll('.luecke')].map((s, i) => {
      const loesungen = s.getAttribute('data-loesung').split('|');
      const f = document.createElement('input');
      Object.assign(f, { type: 'text', autocomplete: 'off', spellcheck: false, className: 'lt-feld' });
      f.setAttribute('aria-label', `Lücke ${i + 1}`);
      f.style.width = `${Math.min(28, Math.max(7, loesungen[0].length + 2))}ch`;
      s.replaceWith(f);
      return { f, loesungen };
    });
    const extra = (box.getAttribute('data-extra') || '').split('|').filter(Boolean);
    const woerter = [...new Set([...felder.map((x) => x.loesungen[0]), ...extra])];
    const meldung = Object.assign(document.createElement('p'), { className: 'lt-meldung' });
    meldung.setAttribute('role', 'status');
    const kasten = Object.assign(document.createElement('div'), { className: 'lt-kasten', hidden: true });
    const knopf = (text, fn, art = 'btn-outline-secondary') => { const b = Object.assign(document.createElement('button'), { type: 'button', className: `btn btn-sm ${art}`, textContent: text }); b.addEventListener('click', fn); return b; };
    let aktiv = null;

    for (const x of felder) {
      x.f.addEventListener('focus', () => { aktiv = x.f; });
      x.f.addEventListener('input', () => { x.f.classList.remove('lt-ja', 'lt-nein'); x.f.removeAttribute('aria-invalid'); });
      x.f.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); const n = felder[felder.indexOf(x) + 1]; n ? n.f.focus() : pruefe(); } });
    }
    for (const w of mische(woerter)) {
      kasten.append(knopf(w, () => {
        const ziel = aktiv && !aktiv.classList.contains('lt-ja') ? aktiv : felder.find((x) => !x.f.value)?.f;
        if (!ziel) return;
        ziel.value = w; ziel.dispatchEvent(new Event('input'));
        aktiv = felder.find((x) => !x.f.value)?.f || null;
      }));
    }
    function pruefe() {
      let n = 0;
      for (const { f, loesungen } of felder) {
        const andere = new Set(woerter.filter((w) => !loesungen.includes(w)).map(norm));
        const ok = richtig(f.value, loesungen, andere);
        n += ok;
        f.classList.toggle('lt-ja', ok);
        f.classList.toggle('lt-nein', !ok && !!f.value.trim());
        f.setAttribute('aria-invalid', String(!ok));
      }
      const leer = felder.filter((x) => !x.f.value.trim()).length;
      meldung.textContent = n === felder.length ? 'Alles richtig.' : `${n} von ${felder.length} richtig${leer ? `, ${leer} noch leer` : ''}.`;
    }
    const leiste = Object.assign(document.createElement('div'), { className: 'lt-leiste' });
    const wk = knopf('Wortkasten zeigen', () => { kasten.hidden = !kasten.hidden; wk.textContent = kasten.hidden ? 'Wortkasten zeigen' : 'Wortkasten ausblenden'; });
    leiste.append(knopf('Prüfen', pruefe, 'btn-primary'), wk,
      knopf('Lösung', () => { for (const { f, loesungen } of felder) { if (f.classList.contains('lt-ja')) continue; f.value = loesungen[0]; f.classList.remove('lt-nein'); f.removeAttribute('aria-invalid'); } meldung.textContent = 'Lösung eingetragen.'; }),
      knopf('Neu beginnen', () => { for (const { f } of felder) { f.value = ''; f.classList.remove('lt-ja', 'lt-nein'); f.removeAttribute('aria-invalid'); } meldung.textContent = ''; aktiv = null; }));
    box.append(kasten, leiste, meldung);
  }
  const start = () => document.querySelectorAll('.lueckentext').forEach(starte);
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', start) : start();
})();
