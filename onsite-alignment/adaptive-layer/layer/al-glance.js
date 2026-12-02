/* Idea · It notices what you didn't click (linger and skip).
 * On listings the shop reads how a visitor's eyes move without asking for a click:
 *   held    a card at least 60% in view while the page is nearly still, 1.5 s in total (on desktop, pointer resting
 *           on the card counts too). Interest without a click.
 *   skipped a card that crossed the screen in under 0.35 s while the visitor was flicking past (scroll speed above
 *           1.2 px/ms). Seen and passed.
 * Next time a listing or the homepage loads: held works that were never opened come back in the shop's own carousel
 * ("Take another look"), works like the held ones move up, skipped works and their close look-alikes sink to the end.
 * One line in the results toolbar says so and turns it back. Nothing changes under the cursor.
 * How: IntersectionObserver for visibility, scroll position over time for speed (both browser built-ins, no extra
 * library), kept in the consented profile (lm_profile, spec 6.2) as up to 12 held and 40 skipped abstract ids;
 * the listing applies them as a boost / demote in its Elasticsearch query. With no consent nothing is recorded.
 * Demo: ?al-glance-seed fills a held-and-skipped history; ?al-glance-show shows what the shop measures, live.
 */
(function () {
  const B = window.MM;
  const AL = window.AL;
  if (!B || !AL) return;
  const qs = new URLSearchParams(location.search);
  const HELD = 'al-glance';
  const SKIP = 'al-skip';
  const DWELL = 1500;
  const STILL = 0.6;          // px/ms: below this the page counts as at rest
  const FLICK = 1.2;          // px/ms: above this the visitor is flicking past
  const SKIP_MS = 350;
  const MIN = 3;

  const held = () => B.store.get(HELD, []);
  const skipped = () => B.store.get(SKIP, []);
  const saveHeld = l => B.store.set(HELD, l.slice(0, 12));
  const saveSkip = l => B.store.set(SKIP, l.slice(0, 40));
  const opened = () => new Set(B.recent().map(w => w.url));
  const dataOf = el => { try { return JSON.parse(el.dataset.product); } catch (e) { return {}; } };

  function fromCard(el) {
    const d = dataOf(el);
    if (!d.url) return null;
    const img = el.querySelector('img.catalog-product-image')?.getAttribute('src') || (d.image_urls?.full || '').replace('_full.jpg', '_desktop.webp');
    return { url: d.url, title: d.abstract_name, artist: d.artist, image: img, price: d.price, topic: d.topic || [] };
  }

  if (qs.has('al-glance-seed')) {
    // a visitor who slowed down for portraits and florals and flicked past seascapes, mountains and cities
    const heldUrls = ['/pictures/marta_contreras_simo/sade/', '/pictures/isabelle_menin/up_to_the_sky_03/', '/pictures/marta_contreras_simo/alikasiara/',
      '/pictures/ramona_waldner/helena/', '/pictures/isabelle_menin/tondo_3/', '/pictures/carol_muthiga_oyekunle/osun/'];
    const skipUrls = ['/pictures/wolfgang_uhlig/seesaw_seascape_xv/', '/pictures/wolfgang_uhlig/cordoama_ii/', '/pictures/wolfgang_uhlig/cordoama/',
      '/pictures/wolfgang_uhlig/seesaw_seascape_xiv/', '/pictures/stephanie_kloss/ot_matterhorn-2/', '/pictures/claudio_gotsch/bergwelt/',
      '/pictures/rudolf_rother/lechtaler_alpen/', '/pictures/bernhard_lang/adria_iii/', '/pictures/wolfgang_uhlig/mouranitos/', '/pictures/wolfgang_uhlig/saint_raphael/',
      '/pictures/horst_daniel_zielske/hamburg_speicherstadt_ii/', '/pictures/sabine_wild/ny_projection_lxxi/'];
    saveHeld(heldUrls.map(u => AL.CAT.find(w => w.url === u)).filter(Boolean)
      .map(w => ({ url: w.url, title: w.title, artist: w.artist, image: w.image, price: w.price, topic: w.topic || [], ms: 1600 + Math.round(Math.random() * 2400) })));
    saveSkip(skipUrls.map(u => { const w = AL.CAT.find(x => x.url === u); return { url: u, artist: w?.artist || '', topic: w?.topic || [], n: 1 }; }));
  }

  // ---------------- watching ----------------
  const show = qs.has('al-glance-show') || B.session.get('al-glance-show') === '1';
  if (qs.has('al-glance-show')) B.session.set('al-glance-show', qs.get('al-glance-show') === '0' ? '0' : '1');

  function watch() {
    if (!AL.consent() || !document.querySelector('.search-results product-card')) return;
    let lastY = scrollY; let lastT = performance.now(); let speed = 0;
    addEventListener('scroll', () => {
      const t = performance.now(); const dt = Math.max(16, t - lastT);
      speed = speed * 0.55 + (Math.abs(scrollY - lastY) / dt) * 0.45;
      lastY = scrollY; lastT = t;
    }, { passive: true });

    const st = new Map();       // card -> { dwell, shownAt, ratio, fastest, hoverAt }
    const state = el => { if (!st.has(el)) st.set(el, { dwell: 0, shownAt: 0, ratio: 0, fastest: 0, hoverAt: 0, done: '' }); return st.get(el); };
    const known = new Set([...held().map(x => x.url), ...opened()]);
    const hud = show ? meter() : null;

    const io = new IntersectionObserver(entries => entries.forEach(e => {
      const s = state(e.target);
      if (e.isIntersecting && !s.shownAt) { s.shownAt = performance.now(); s.fastest = speed; }
      if (!e.isIntersecting && s.shownAt) {
        const seen = performance.now() - s.shownAt; s.shownAt = 0;
        if (seen < SKIP_MS && s.fastest > FLICK && s.dwell < 200 && !s.done) mark(e.target, 'skipped');
      }
      s.ratio = e.intersectionRatio;
    }), { threshold: [0, 0.6, 1] });
    document.querySelectorAll('.search-results product-card[data-product]').forEach(el => io.observe(el));

    if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
      document.addEventListener('pointerover', e => { const c = e.target.closest?.('.search-results product-card'); if (c) state(c).hoverAt = performance.now(); });
      document.addEventListener('pointerout', e => { const c = e.target.closest?.('.search-results product-card'); if (c && !c.contains(e.relatedTarget)) state(c).hoverAt = 0; });
    }

    let last = performance.now();
    setInterval(() => {
      const t = performance.now(); const dt = t - last; last = t;
      if (performance.now() - lastT > 120) speed *= 0.6;          // no scroll events: the page is coming to rest
      // eyes can't rest on every card at once: weight by closeness to the middle of the screen, and on desktop
      // the card under the pointer takes most of it
      const hovering = [...st.values()].some(x => x.hoverAt);
      const mid = innerHeight / 2;
      st.forEach((s, el) => {
        if (s.shownAt) s.fastest = Math.max(s.fastest, speed);
        const resting = s.ratio >= 0.6 && speed < STILL;
        if (resting || s.hoverAt) {
          const r = el.getBoundingClientRect();
          const centre = Math.max(0, 1 - Math.abs((r.top + r.bottom) / 2 - mid) / (innerHeight * 0.55));
          const weight = s.hoverAt ? 1 : (hovering ? 0.15 : 0.5) * centre;
          s.dwell += dt * weight;
        }
        if (s.dwell >= DWELL && !s.done) mark(el, 'held');
        if (hud) badge(el, s);
      });
      if (hud) hud(speed);
    }, 100);

    function mark(el, kind) {
      const s = state(el); s.done = kind;
      const w = fromCard(el); if (!w) return;
      if (kind === 'held' && !known.has(w.url)) { known.add(w.url); saveHeld([{ ...w, ms: Math.round(s.dwell) }, ...held().filter(x => x.url !== w.url)]); }
      if (kind === 'skipped') saveSkip([{ url: w.url, artist: w.artist, topic: w.topic, n: (skipped().find(x => x.url === w.url)?.n || 0) + 1 }, ...skipped().filter(x => x.url !== w.url)]);
      if (hud) badge(el, s);
    }
    document.addEventListener('click', e => {
      const card = e.target.closest('product-card[data-product]');
      const w = card && fromCard(card);
      if (w) saveHeld(held().filter(x => x.url !== w.url));
    }, true);
  }

  // demo only: what the shop measures, drawn on the cards
  function badge(el, s) {
    let b = el.querySelector('.al-gl-badge');
    if (!b) { b = B.el('<span class="al-gl-badge"><b></b><i></i></span>'); el.querySelector('.product-container')?.appendChild(b); }
    b.dataset.kind = s.done || (s.dwell > 0 ? 'counting' : 'idle');
    b.querySelector('b').textContent = s.done === 'skipped' ? 'Skipped' : s.done === 'held' ? `Held · ${(s.dwell / 1000).toFixed(1)} s` : `${(s.dwell / 1000).toFixed(1)} s`;
    b.style.setProperty('--p', Math.min(1, s.dwell / DWELL));
  }
  function meter() {
    const m = B.el('<div class="al-gl-meter" aria-hidden="true"><span>Scroll speed</span><b></b><i><em></em></i></div>');
    document.body.appendChild(m);
    return v => {
      m.querySelector('b').textContent = v < STILL ? 'at rest' : v > FLICK ? 'flicking past' : 'browsing';
      m.dataset.kind = v < STILL ? 'rest' : v > FLICK ? 'fast' : 'mid';
      m.querySelector('em').style.transform = `scaleX(${Math.min(1, v / 3).toFixed(3)})`;
    };
  }

  // ---------------- next visit ----------------
  function strip(where) {
    const works = held().filter(w => !opened().has(w.url) && w.url !== B.path());
    if (works.length < MIN) return null;
    const s = AL.carouselModule({ cls: 'al-strip al-strip-' + where, heading: 'Take another look', sub: 'Works you lingered on while browsing', works });
    s.addEventListener('click', e => { if (e.target.closest('.item a')) B.track('al_glance_select', { al_placement: where }); });
    B.track('al_glance_view', { al_placement: where, al_count: works.length });
    return s;
  }

  // works like the held ones move up, skipped ones and their look-alikes sink; everything else keeps its place
  function rerank() {
    const grid = document.querySelector('.search-results');
    const H = held(); const S = skipped();
    if (!grid || !AL.gridOrder || grid.dataset.alRehung || (H.length < MIN && S.length < 4)) return;
    const hArtist = new Map(); const hTopic = new Map(); const sArtist = new Map();
    H.forEach(w => { hArtist.set(w.artist, (hArtist.get(w.artist) || 0) + 1); (w.topic || []).forEach(t => hTopic.set(t, (hTopic.get(t) || 0) + 1)); });
    S.forEach(w => sArtist.set(w.artist, (sArtist.get(w.artist) || 0) + 1));
    const skipSet = new Set(S.map(w => w.url)); const heldSet = new Set(H.map(w => w.url));
    const before = AL.gridOrder(grid);
    const score = el => {
      const d = dataOf(el); let v = 0;
      if (skipSet.has(d.url)) v -= 6;
      if ((sArtist.get(d.artist) || 0) >= 2 && !hArtist.has(d.artist)) v -= 3;
      if (!heldSet.has(d.url)) { v += (hArtist.get(d.artist) || 0) * 1.5; (d.topic || []).forEach(t => { v += (hTopic.get(t) || 0) * 0.6; }); }
      return v;
    };
    const ranked = before.map((el, i) => ({ el, i, s: score(el) }));
    const after = [...ranked].sort((a, b) => (b.s - a.s) || (a.i - b.i)).map(x => x.el);
    if (after.every((el, i) => el === before[i])) return;
    const pos = el => { const r = el.getBoundingClientRect(); return { left: r.left + scrollX, top: r.top + scrollY }; };
    const first = new Map(before.map(el => [el, pos(el)]));
    AL.reflow(grid, after);
    grid.dataset.alRehung = '1';
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches && !document.hidden) {
      after.forEach((el, i) => {
        const a = first.get(el); const b = pos(el); const dx = a.left - b.left; const dy = Math.max(-innerHeight, Math.min(innerHeight, a.top - b.top));
        if ((dx || dy) && b.top - scrollY < innerHeight * 2) el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 900, delay: 100 + Math.min(i, 16) * 30, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'backwards' });
      });
    }
    const sunk = before.filter(el => skipSet.has(dataOf(el).url)).length;
    const note = B.el(`<div class="al-rehang-note" role="status"><span>Ordered by what held your eye${sunk ? ` · ${sunk} you passed sit further down` : ''}</span><button type="button">Bestseller order</button></div>`);
    note.querySelector('button').addEventListener('click', () => { AL.reflow(grid, before); note.remove(); B.track('al_glance_undo', {}); });
    const count = document.querySelector('.filters-toolbar.is-desktop .results-count');
    const toolbar = document.querySelector('.filters-toolbar');
    if (count) count.after(note); else if (toolbar) toolbar.after(note);
    B.track('al_glance_rerank', { al_held: H.length, al_skipped: S.length });
  }

  function nextVisit() {
    if (!AL.ideaOn('glance') || show || document.querySelector('.al-strip')) return;
    if (B.path() === '/') {
      const s = strip('home');
      const claims = document.querySelectorAll('main .container-fluid > .claim');
      const after = claims[claims.length - 1]?.nextElementSibling;
      if (s && after) after.parentNode.insertBefore(s, after);
    } else {
      const grid = document.querySelector('.search-results');
      const s = grid && strip('listing');
      if (s) { const host = grid.closest('.row') || grid; host.parentNode.insertBefore(s, host); }
      rerank();
    }
    document.dispatchEvent(new CustomEvent('al-slots-change'));
  }

  AL.glances = () => held().filter(w => !opened().has(w.url));
  B.ready(() => { setTimeout(nextVisit, 1200); setTimeout(watch, 1500); });
})();
