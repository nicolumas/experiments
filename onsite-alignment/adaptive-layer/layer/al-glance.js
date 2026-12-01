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
    const s = AL.carouselModule({ cls: 'al-strip al-strip-' + where, heading: 'Take another look', sub: 'Works you lingered on while browsing', works });
    s.addEventListener('click', e => { if (e.target.closest('.item a')) B.track('al_glance_select', { al_placement: where }); });
    B.track('al_glance_view', { al_placement: where, al_count: works.length });
    return s;
  }

  function show() {
    if (!AL.ideaOn('glance') || document.querySelector('.al-strip')) return;
    if (B.path() === '/') {
      // straight after the stage and the claim: the first module of the page
      const s = strip('home');
      const claims = document.querySelectorAll('main .container-fluid > .claim');
      const after = claims[claims.length - 1]?.nextElementSibling;
      if (!s || !after) return;
      after.parentNode.insertBefore(s, after);
    } else {
      // between the listing's intro and its toolbar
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
