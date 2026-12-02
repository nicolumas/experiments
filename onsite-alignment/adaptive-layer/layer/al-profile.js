/* Adaptive layer, proof of concept (spec docs/superpowers/specs/2026-11-26-adaptive-layer-design.md).
 * Stands in for the server-read lm_profile cookie: what the visitor viewed (mm-recent, from mm-core),
 * how often and whether they changed size or frame (al-views), and what they lean towards (al-int:
 * artists, topics, colours). Works out the mode with the spec's rules and decides whether slots render:
 *   only with preferences consent, only in the adaptive arm (B); arm A is today's site.
 * Demo switches: ?al-preset=new|exploring|evaluating|returning|decided, ?al-arm=A|B.
 */
(function () {
  const B = window.MM;
  if (!B) return;
  const qs = new URLSearchParams(location.search);
  const DAY = 86400000;
  const RECENT_DAYS = 7;

  // Topics for captured works that no captured listing carries.
  const EXTRA = {
    '/pictures/axel_crieger/rive_gauche/': { topic: ['Architektur / City'], colors: ['colorful'] },
    '/pictures/marta_contreras_simo/nina/': { topic: ['Portrait', 'Konzept / Kreation'], colors: ['colorful'] },
    '/pictures/alessandro_puccinelli/intersections_22/': { topic: ['Wasser', 'Landschaft'], colors: ['blue'] },
  };
  const CAT = (window.AL_CATALOG || []).map(w => ({ ...w, ...(EXTRA[w.url] || {}) }));
  const byUrl = new Map(CAT.map(w => [w.url, w]));
  Object.entries(EXTRA).forEach(([url, extra]) => { if (!byUrl.has(url)) byUrl.set(url, { url, ...extra }); });
  const catalogueFor = url => byUrl.get(url) || null;

  const S = B.store;
  const arm = () => (S.get('al-arm', 'B') === 'A' ? 'A' : 'B');
  const consent = () => S.get('al-consent', true) !== false;
  const marked = () => S.get('al-mark', false) === true;
  if (qs.has('al-arm')) S.set('al-arm', qs.get('al-arm').toUpperCase() === 'A' ? 'A' : 'B');
  if (qs.has('al-mark')) S.set('al-mark', true);

  const views = () => S.get('al-views', {});
  const interests = () => S.get('al-int', { ar: {}, tp: {}, co: {} });

  function addInterest(work, artist, factor = 1) {
    if (!consent()) return;
    const int = interests();
    const bump = (k, key, n) => { if (!key) return; int[k][key] = Math.min(100, (int[k][key] || 0) + n * factor); };
    bump('ar', artist || work?.artist, 20);
    (work?.topic || []).forEach(t => bump('tp', t, 10));
    (work?.colors || []).filter(c => c !== 'colorful').forEach(c => bump('co', c, 10));
    S.set('al-int', int);
  }

  function recordView(c) {
    if (!consent() || !c) return;
    const v = views();
    const cur = v[c.abstractId] || { n: 0, cfg: false };
    v[c.abstractId] = { ...cur, n: cur.n + 1, last: Date.now() };
    S.set('al-views', v);
    addInterest(catalogueFor(c.url), c.artist);
  }
  function recordConfigured(id) {
    if (!consent()) return;
    const v = views();
    if (!v[id]) return;
    v[id] = { ...v[id], cfg: true, last: Date.now() };
    S.set('al-views', v);
  }
  function recordFilters() {
    if (!consent()) return;
    const colors = qs.get('colors');
    if (colors) { const int = interests(); int.co[colors] = Math.min(100, (int.co[colors] || 0) + 5); S.set('al-int', int); }
  }

  /** Spec 6.3, first match wins. */
  function mode() {
    if (!consent()) return 'none';
    if (B.cart().length) return 'decided';
    const since = Date.now() - RECENT_DAYS * DAY;
    const v = views();
    const recent = B.recent().filter(w => (w.ts || 0) >= since);
    if (recent.some(w => (v[w.abstractId]?.n || 0) >= 2 || v[w.abstractId]?.cfg)) return 'evaluating';
    if (recent.length >= 2) return 'exploring';
    return 'new';
  }
  const returning = () => consent() && B.earlierWorks().length > 0;
  const adaptive = () => consent() && arm() === 'B';

  function top(k, n) {
    return Object.entries(interests()[k] || {}).sort((a, b) => b[1] - a[1]).slice(0, n);
  }

  // Demo personas: each writes the profile a visitor in that mode would carry, then the rules decide.
  function preset(name) {
    B.resetAll();
    ['al-views', 'al-int', 'al-glance', 'al-skip'].forEach(B.store.del);
    const now = Date.now();
    B.session.set('mm-visit', String(now - 30 * 60000));
    const put = (works, earlier) => {
      B.store.set('mm-recent', works.map((w, i) => {
        const ts = earlier ? now - (i + 2) * DAY : now - (i + 1) * 5 * 60000;
        return { ...w, ts, first: ts };
      }));
    };
    const seed = B.SEED;
    const viewAll = (works, n, cfg = []) => {
      const v = {};
      works.forEach(w => { v[w.abstractId] = { n, cfg: cfg.includes(w.abstractId), last: now }; addInterest(catalogueFor(w.url), w.artist, n); });
      S.set('al-views', v);
    };
    if (name === 'exploring') { const w = [seed[1], seed[3], seed[4]]; put(w, false); viewAll(w, 1); }
    if (name === 'evaluating') {
      const w = [seed[0], seed[2]]; put(w, false); viewAll(w, 1);
      const v = views(); v[seed[0].abstractId] = { n: 3, cfg: true, last: now }; v[seed[2].abstractId] = { n: 2, cfg: false, last: now }; S.set('al-views', v);
      addInterest(catalogueFor(seed[0].url), seed[0].artist, 2);
    }
    if (name === 'returning') { put(seed, true); viewAll(seed, 1); }
    if (name === 'decided') { const w = [seed[0]]; put(w, false); viewAll(w, 1); B.store.set('mm-cart', [{ ...seed[0], ts: now }]); }
  }

  const want = qs.get('al-preset');
  if (want) {
    if (!S.get('al-consent', true)) S.set('al-consent', true);
    if (!qs.has('al-arm')) S.set('al-arm', 'B');   // a persona link shows the adaptive site unless it asks for today's
    preset(want);
  }

  // Which pieces run: ?al-only=glance,rehang (sticks for the tab), ?al-only=all brings everything back.
  // Pieces: continue, lean, rec (the proof of concept) and glance, rehang, light, night, yourlight (the five ideas).
  if (qs.has('al-only')) { if (qs.get('al-only') === 'all') B.session.del('al-only'); else B.session.set('al-only', qs.get('al-only')); }
  const only = () => (B.session.get('al-only') || '').split(',').filter(Boolean);
  const ideaOn = name => adaptive() && (!only().length || only().includes(name));

  // arm A and no consent switch every adaptive piece off
  const baseOn = B.on;
  B.on = name => ((name === 'return' || name === 'works') ? adaptive() && baseOn(name) : baseOn(name));

  function applyMode() {
    const m = mode();
    B.mode = m;
    document.documentElement.dataset.alMode = m;
    document.documentElement.dataset.alArm = arm();
    document.documentElement.toggleAttribute('data-al-mark', marked());
    return m;
  }
  applyMode();
  // stands in for the GA4 push before GTM (spec 6.8); arm A carries the same mode for the counterfactual
  (window.dataLayer = window.dataLayer || []).push({ visitor_mode: B.mode, visitor_returning: returning(), ab_adaptive_v1: arm() });

  // Product pages: count the view once per page load; a change of size or frame marks the work as configured.
  B.ready(() => {
    if (!document.querySelector('.pdp-container')) { recordFilters(); return; }
    setTimeout(() => {
      const c = B.currentConfig();
      if (!c) return;
      recordView(c);
      const startKey = [c.sku, c.w, c.colorId].join('.');
      setInterval(() => {
        const now = B.currentConfig();
        if (now && [now.sku, now.w, now.colorId].join('.') !== startKey) recordConfigured(now.abstractId);
        const was = B.mode;
        if (applyMode() !== was) document.dispatchEvent(new CustomEvent('al-mode-change'));
      }, 900);
      applyMode();
      document.dispatchEvent(new CustomEvent('al-mode-change'));
    }, 700);
  });
  document.addEventListener('mm-cart-add', () => { applyMode(); document.dispatchEvent(new CustomEvent('al-mode-change')); });

  // Production's homepage carousel module (h2.like-h3 row + product-carousel-container), filled with our works.
  // Injected after load, so production's script never wires its arrows: we do it here.
  function carouselItem(w) {
    const price = w.price ? `<div class="carousel-price"><div class="price"><span class="no-wrap">from <strong>${B.euro(w.price)}</strong></span></div></div>` : '';
    return `<div class="item"><a href="${B.esc(w.href || w.url)}">
      <picture class="image-container"><img alt="${B.esc(w.title)}" src="${B.esc(w.image)}" style="aspect-ratio: ${w.ratio || 1}" onload="this.style.aspectRatio = this.naturalWidth / this.naturalHeight" onerror="this.closest('.item')?.remove()"></picture>
      <div class="artwork-container"><div><p class="artwork">${B.esc(w.title)}</p><p class="artist">${B.esc(w.artist)}</p>${price}</div></div>
    </a></div>`;
  }
  function carouselModule({ cls, heading, sub, works, label }) {
    const s = B.el(`<section class="al-module ${cls}" aria-label="${B.esc(label || heading)}">
      <div class="row mb-3 mx-1"><div class="col-md-12 text-center text-wrap-balance"><h2 class="like-h3">${B.esc(heading)}</h2>${sub ? `<p class="al-module-sub">${B.esc(sub)}</p>` : ''}</div></div>
      <div class="row mb-1 mx-1"><div class="col-md-12"><section class="product-carousel-container has-nav">
        <button type="button" class="prev" disabled aria-label="Previous"><div class="icon-left-arrow"></div></button>
        <div aria-label="${B.esc(heading)}" class="product-carousel" role="region" tabindex="0" style="white-space: nowrap; overflow-x: auto; width: 100%;">${works.map(carouselItem).join(' ')}</div>
        <button type="button" class="next" aria-label="Next"><div class="icon-right-arrow"></div></button>
      </section></div></div>
    </section>`);
    const row = s.querySelector('.product-carousel');
    const prev = s.querySelector('.prev');
    const next = s.querySelector('.next');
    const step = () => (row.querySelector('.item')?.getBoundingClientRect().width || row.clientWidth * 0.8) + 16;
    const sync = () => {
      prev.disabled = row.scrollLeft <= 2;
      const end = row.scrollLeft + row.clientWidth >= row.scrollWidth - 2;
      next.disabled = end; next.setAttribute('aria-disabled', String(end));
    };
    prev.addEventListener('click', () => row.scrollBy({ left: -step(), behavior: 'smooth' }));
    next.addEventListener('click', () => row.scrollBy({ left: step(), behavior: 'smooth' }));
    row.addEventListener('scroll', sync, { passive: true });
    row.querySelectorAll('img').forEach(img => img.addEventListener('load', sync));
    requestAnimationFrame(sync);
    return s;
  }

  window.AL = {
    carouselModule,
    arm, consent, marked, mode, returning, adaptive, interests, views, top, catalogueFor, CAT, preset, applyMode, ideaOn, only,
    setArm: a => S.set('al-arm', a), setConsent: on => {
      S.set('al-consent', !!on);
      if (!on) { B.resetAll(); ['al-views', 'al-int'].forEach(B.store.del); }   // withdrawal expires the profile
    },
    setMark: on => { S.set('al-mark', !!on); document.documentElement.toggleAttribute('data-al-mark', !!on); },
  };
})();
