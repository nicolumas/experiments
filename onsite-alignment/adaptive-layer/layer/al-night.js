/* Idea 4 · Nach Ladenschluss.
 * From 20:00 to 6:00 local time the gallery turns its lights down. The homepage stage is re-hung for the night on a
 * charcoal ground: lit cities, moon and lamplight, ordered by the visitor's taste, each work softly lit. On artwork
 * pages the image stage goes dark so the work glows. Evidence: 20-24h = 27% of DE online revenue (GA4 Sep-Nov 2026).
 * Demo: ?al-night=1 forces night, ?al-night=0 forces day.
 */
(function () {
  const B = window.MM;
  const AL = window.AL;
  if (!B || !AL) return;
  const qs = new URLSearchParams(location.search);
  if (qs.has('al-night')) B.session.set('al-night', qs.get('al-night'));
  const forced = B.session.get('al-night');
  const h = new Date().getHours();
  const night = forced ? forced === '1' : (h >= 20 || h < 6);
  if (!night || !AL.ideaOn('night')) return;

  const NIGHT = /night|nacht|midnight|moon|mond|twilight|light|evening|dark|glow/i;
  function works() {
    const int = AL.interests();
    const score = w => (NIGHT.test(w.title) ? 3 : 0) + ((w.colors || []).some(c => c === 'black' || c === 'blackwhite') ? 1 : 0)
      + ((w.topic || []).includes('Architektur / City') ? 0.5 : 0) + (int.ar[w.artist] || 0) / 50 + (w.topic || []).reduce((s, t) => s + (int.tp[t] || 0) / 100, 0);
    return AL.CAT.filter(w => w.image).map(w => ({ w, s: score(w) })).filter(x => x.s >= 1.5).sort((a, b) => b.s - a.s).slice(0, 5).map(x => x.w);
  }

  function home() {
    const host = document.querySelector('main .container-fluid');
    if (!host || document.querySelector('.al-night')) return;
    const ws = works();
    if (ws.length < 3) return;
    const band = B.el(`<section class="al-night" aria-label="Nach Ladenschluss">
      <div class="al-night-copy">
        <h2 class="al-night-title">Nach Ladenschluss</h2>
        <p class="al-night-text">Die Galerie gehört jetzt dir. Werke für die Nacht, gehängt nach deinem Blick.</p>
        <a class="al-night-cta" href="/search/?q=new%20york&amp;colors=blackwhite">Werke für die Nacht</a>
      </div>
      <div class="al-night-wall">${ws.map((w, i) => `<a class="al-night-work n${i}" href="${B.esc(w.url)}" style="--d:${i * 1.3}s">
        <img src="${B.esc(w.image)}" alt="${B.esc(w.title)} von ${B.esc(w.artist)}" onerror="this.closest('a').remove()">
        <span class="al-night-cap"><span>${B.esc(w.title)}</span><span>${B.esc(w.artist)}</span></span></a>`).join('')}</div>
    </section>`);
    [...host.children].slice(0, 2).forEach(el => { if (/hidden-(md|xs)/.test(el.className)) el.classList.add('al-night-hidden'); });
    const before = host.querySelector('.al-night-hidden') || host.firstElementChild;
    host.insertBefore(band, before);
    B.track('al_night_view', { al_hour: h });
    document.dispatchEvent(new CustomEvent('al-slots-change'));
  }

  document.documentElement.classList.add('al-is-night');
  B.ready(() => { if (B.path() === '/') setTimeout(home, 200); });
})();
