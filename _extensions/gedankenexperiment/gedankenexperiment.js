/* gedankenexperiment.js – macht aus .wahl-Abschnitten Knöpfe. Speichert nichts. */
(() => {
  function starte(box) {
    const wahlen = [...box.querySelectorAll('.wahl')];
    const reihe = Object.assign(document.createElement('div'), { className: 'ge-knoepfe' });
    const ausgabe = document.createElement('div');
    ausgabe.setAttribute('aria-live', 'polite');
    const hinweis = Object.assign(document.createElement('p'), { className: 'ge-hinweis', textContent: 'Entscheide dich zuerst. Dann siehst du, was für und gegen deine Antwort spricht.' });
    const knoepfe = wahlen.map((w) => {
      const k = Object.assign(document.createElement('button'), { type: 'button', className: 'ge-knopf', textContent: w.querySelector('.ge-titel').textContent.trim() });
      k.setAttribute('aria-pressed', 'false');
      k.addEventListener('click', () => {
        wahlen.forEach((x) => { x.hidden = x !== w; });
        knoepfe.forEach((x) => x.setAttribute('aria-pressed', String(x === k)));
        hinweis.textContent = 'Sieh dir auch die andere Antwort an.';
      });
      w.hidden = true;
      return k;
    });
    reihe.append(...knoepfe);
    wahlen[0].before(reihe, ausgabe);
    ausgabe.append(...wahlen);
    box.append(hinweis);
    box.classList.add('ge-an');
  }
  const start = () => document.querySelectorAll('.entscheidung').forEach(starte);
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', start) : start();
})();
