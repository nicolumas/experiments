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
    // white-ground works read as a lit box on charcoal, so they stay out of the night hang
    return AL.CAT.filter(w => w.image && w.artist !== 'Michael Levin').map(w => ({ w, s: score(w) })).filter(x => x.s >= 1.5).sort((a, b) => b.s - a.s).slice(0, 5).map(x => x.w);
  }

  // Takes the campaign stage's place at the stage's own size (desktop 620 px tall, phone 560 px).
  function home() {
    const host = document.querySelector('main .container-fluid');
    if (!host || document.querySelector('.al-night')) return;
    const ws = works().slice(0, 3);
    if (ws.length < 3) return;
    const band = B.el(`<section class="al-night" aria-label="Nach Ladenschluss">
      <div class="al-night-copy">
        <h2 class="al-night-title">Nach Ladenschluss</h2>
        <p class="al-night-text">Die Galerie gehört jetzt dir. Werke für die Nacht, gehängt nach deinem Blick.</p>
        <a class="btn btn-primary-inverse al-night-cta" href="search-q-new-20york-colors-blackwhite.html">Werke für die Nacht</a>
      </div>
      <div class="al-night-wall">${ws.map((w, i) => `<a class="al-night-work n${i}" href="${B.esc(w.url)}">
        <span class="al-night-frame"><img src="${B.esc(w.image)}" alt="${B.esc(w.title)} von ${B.esc(w.artist)}" onerror="this.closest('a').remove()"></span>
        <span class="al-night-label"><span class="al-night-name">${B.esc(w.title)}</span><span class="al-night-artist">${B.esc(w.artist)}</span></span></a>`).join('')}</div>
    </section>`);
    [...host.children].slice(0, 2).forEach(el => { if (/hidden-(md|xs)/.test(el.className)) el.classList.add('al-night-hidden'); });
    host.insertBefore(band, host.firstElementChild);
    // the lights come up one work after another; skipped when the tab is hidden or motion is reduced
    if (!document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      band.querySelectorAll('.al-night-frame').forEach((f, i) => f.animate(
        [{ filter: 'brightness(.18)' }, { filter: 'brightness(1)' }],
        { duration: 1400, delay: 250 + i * 320, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'backwards' }));
    }
    B.track('al_night_view', { al_hour: h });
    document.dispatchEvent(new CustomEvent('al-slots-change'));
  }

  document.documentElement.classList.add('al-is-night');
  B.ready(() => { if (B.path() === '/') setTimeout(home, 200); });
})();
