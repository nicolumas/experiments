/* Idea 1 · Ein zweiter Blick.
 * On listings the site notices which works a visitor's eyes rested on (a card at least 60% in view for 1.5 s in
 * total) without opening them, and brings them back later as one natural row: "Noch einmal ansehen".
 * Shown on the next listing and on the homepage once three or more are collected. Opening a work removes it.
 * Demo: ?al-glance-seed puts six real works from the captured listings into the memory.
 */
(function () {
  const B = window.MM;
  const AL = window.AL;
  if (!B || !AL) return;
  const qs = new URLSearchParams(location.search);
  const KEY = 'al-glance';
  const DWELL = 1500;
  const MIN = 3;

  const list = () => B.store.get(KEY, []);
  const save = l => B.store.set(KEY, l.slice(0, 12));
  const opened = () => new Set(B.recent().map(w => w.url));

  function fromCard(el) {
    let d = {};
    try { d = JSON.parse(el.dataset.product); } catch (e) { return null; }
    const img = el.querySelector('img.catalog-product-image')?.getAttribute('src') || (d.image_urls?.full || '').replace('_full.jpg', '_desktop.webp');
    return { url: d.url, title: d.abstract_name, artist: d.artist, image: img, price: d.price };
  }

  if (qs.has('al-glance-seed')) {
    const pick = ['Isabelle Menin', 'Guachinarte', 'Wolfgang Uhlig', 'Marta Contreras Simó', 'Massimo Colonna', 'Claudio Gotsch'];
    save(pick.map(a => AL.CAT.find(w => w.artist === a && w.image)).filter(Boolean).map(w => ({ url: w.url, title: w.title, artist: w.artist, image: w.image, price: w.price })));
  }

  // Watching: only on listings, only with consent, in both arms (arm A collects, only arm B shows).
  function watch() {
    if (!AL.consent() || !document.querySelector('.search-results product-card')) return;
    const time = new Map();
    const since = new Map();
    const done = new Set(list().map(x => x.url));
    const flush = el => {
      if (!since.has(el)) return;
      const t = (time.get(el) || 0) + (performance.now() - since.get(el));
      time.set(el, t); since.delete(el);
      const w = fromCard(el);
      if (w && t >= DWELL && !done.has(w.url) && !opened().has(w.url)) {
        done.add(w.url);
        save([w, ...list().filter(x => x.url !== w.url)]);
        document.dispatchEvent(new CustomEvent('al-slots-change'));
      }
    };
    const io = new IntersectionObserver(entries => entries.forEach(e => {
      if (e.intersectionRatio >= 0.6) since.set(e.target, performance.now()); else flush(e.target);
    }), { threshold: [0, 0.6, 1] });
    document.querySelectorAll('.search-results product-card[data-product]').forEach(el => io.observe(el));
    setInterval(() => [...since.keys()].forEach(el => { flush(el); since.set(el, performance.now()); }), 500);
    document.addEventListener('click', e => {
      const card = e.target.closest('product-card[data-product]');
      const w = card && fromCard(card);
      if (w) save(list().filter(x => x.url !== w.url));
    }, true);
  }

  function strip(where) {
    const works = list().filter(w => !opened().has(w.url) && w.url !== B.path());
    if (works.length < MIN) return null;
    const s = B.el(`<section class="al-strip${where === 'home' ? ' container' : ''}" aria-label="Noch einmal ansehen">
      <div class="al-strip-head"><h2 class="al-strip-title">Noch einmal ansehen</h2><p class="al-strip-sub">Was dir beim Stöbern aufgefallen ist</p></div>
      <div class="al-strip-wrap">
        <button type="button" class="al-strip-nav is-prev" aria-label="Zurück"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" stroke-width="1.5"/></svg></button>
        <div class="al-strip-row">${works.map(w => `<a class="al-strip-item" href="${B.esc(w.url)}">
          <img src="${B.esc(w.image)}" alt="${B.esc(w.title)}" loading="lazy" onerror="this.closest('.al-strip-item').remove()">
          <span class="al-strip-name">${B.esc(w.title)}</span><span class="al-strip-artist">${B.esc(w.artist)}</span></a>`).join('')}</div>
        <button type="button" class="al-strip-nav is-next" aria-label="Weiter"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="m6 3 5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.5"/></svg></button>
      </div></section>`);
    const row = s.querySelector('.al-strip-row');
    s.querySelector('.is-prev').addEventListener('click', () => row.scrollBy({ left: -row.clientWidth * 0.8, behavior: 'smooth' }));
    s.querySelector('.is-next').addEventListener('click', () => row.scrollBy({ left: row.clientWidth * 0.8, behavior: 'smooth' }));
    s.addEventListener('click', e => { if (e.target.closest('.al-strip-item')) B.track('al_glance_select', { al_placement: where }); });
    B.track('al_glance_view', { al_placement: where, al_count: works.length });
    return s;
  }

  function show() {
    if (!AL.ideaOn('glance') || document.querySelector('.al-strip')) return;
    if (B.path() === '/') {
      const host = document.querySelector('main .container-fluid');
      const s = strip('home');
      if (!host || !s) return;
      const after = host.querySelector('.al-continue, .al-yourlight');
      host.insertBefore(s, after ? after.nextSibling : host.firstElementChild);
    } else {
      const grid = document.querySelector('.search-results');
      const s = grid && strip('listing');
      if (!s) return;
      const host = grid.closest('.row') || grid;
      host.parentNode.insertBefore(s, host);
    }
    document.dispatchEvent(new CustomEvent('al-slots-change'));
  }

  AL.glances = () => list().filter(w => !opened().has(w.url));
  B.ready(() => { setTimeout(watch, 800); setTimeout(show, 1200); });
})();
