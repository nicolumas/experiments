/* Idea 1a: Your works, pick up where you left off.
 * PROTO HEADER
 *   ID:          PROTO-2026-MM1
 *   Hypothesis:  [ASSUMPTION] If a visitor who has looked at several works is offered the last one back (in their
 *                size and frame) and a way to all of them, the share of visits that re-find an earlier work rises
 *                from 22% and revenue per returning visitor follows, because 51% of revenue comes from buyers who
 *                came back for a work they had already seen.
 *   Prior:       buyer paths 1-24 Nov 2026 (712 orders); returning sessions 8-24 Nov (41.4k, home re-find 22%).
 *   Goals:       primary ATC · secondary re-find rate [UNBOUND]
 *   Variants:    control = ?mm=none | bubble (this) + heart mark, wish list tab (mm-works.js, mm-wishlist.js)
 *   Status:      exploration
 *
 * When: once per visit, on any page that is not a product page or the wish list. Two versions:
 *   - coming back (works from an earlier visit; production's last-seen cookie): on the first page, straight away,
 *     the one work to pick up ("Weiter, wo du aufgehört hast")
 *   - in this visit: on the first page after the B.VIEWS_FOR_RECENT-th product page, the row of works viewed
 * The bubble flies in, and after a few seconds (or on ×) flies into the wish list heart, where the works now wait.
 * ?mm-hold keeps it in place (demo captures).
 */
(function () {
  const B = window.MM;
  if (!B || !B.on('return') || document.querySelector('.pdp-container') || /^\/wishlist\//.test(B.path())) return;
  const qs = new URLSearchParams(location.search);
  const STAY_MS = 9000;

  // Above the phone's bottom navigation.
  function bottomOffset() {
    let top = innerHeight;
    document.querySelectorAll('.bottom-nav, bottom-nav, #bottom-nav, .mobile-bottom-navigation').forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.height && r.top < innerHeight && r.bottom > innerHeight - 4) top = Math.min(top, r.top);
    });
    return Math.max(0, innerHeight - top);
  }

  // Isabelle Menin's works marked new in the DE feed (is_new, online), 2 Dec 2026.
  const NEW_WORKS = {
    'Isabelle Menin': {
      href: '/artist/isabelle_menin/',
      works: [
        { title: 'Underwater Love 01', url: '/pictures/isabelle_menin/underwater_love_01/', thumb: '/img_lumas_com/showimg_ime183_search.jpg' },
        { title: 'Underwater Love 03', url: '/pictures/isabelle_menin/underwater_love_03/', thumb: '/img_lumas_com/showimg_ime191_search.jpg' },
        { title: 'Moments enchantés', url: '/pictures/isabelle_menin/moments_enchantes/', thumb: '/img_lumas_com/showimg_ime192_search.jpg' },
        { title: 'I must be dreaming', url: '/pictures/isabelle_menin/i_must_be_dreaming/', thumb: '/img_lumas_com/showimg_ime208_search.jpg' },
      ],
    },
  };
  const thumb = (href, src, title, mm) => `<a class="mm-bubble-art" href="${B.esc(href)}" data-mm="${mm}" title="${B.esc(title)}"><img src="${B.esc(B.asset(src))}" alt="${B.esc(title)}"></a>`;

  //   (default)  the last work, back in their size and frame, and the way to all works viewed
  //   ?mm-return=c  new works by an artist they viewed (an alternative case)
  const arm = qs.get('mm-return') === 'c' ? 'c' : 'a';

  function markup(works, returning) {
    const c = works[0];
    if (arm === 'c') {
      const artist = works.map(w => w.artist).find(name => NEW_WORKS[name]);
      if (!artist) return null;
      const n = NEW_WORKS[artist];
      return { label: 'Neue Werke', html: `
        <div class="mm-bubble-arts">${n.works.slice(0, 3).map(w => thumb(w.url, w.thumb, w.title, 'new')).join('')}</div>
        <a class="mm-bubble-copy" href="${B.esc(n.href)}" data-mm="artist">
          <span class="mm-bubble-title">Neue Werke von ${B.esc(artist).replace(/ /g, ' ')}</span>
          <span class="mm-bubble-label">${n.works.length} neue Editionen</span>
        </a>
        <a class="mm-bubble-link" href="${B.esc(n.href)}" data-mm="artist">Ansehen</a>` };
    }
    const all = `<a class="mm-bubble-link" href="/wishlist/?mm-tab=recent" data-mm="recent">Zuletzt angesehen (${works.length})</a>`;
    // in this visit: the works viewed so far, last first; each opens in the size and frame chosen last
    if (!returning) {
      const others = works.length - 1;
      return { label: 'Zuletzt angesehen', html: `
        <div class="mm-bubble-arts">${works.slice(0, 4).map((w, i) => thumb(B.restoreUrl(w), w.thumb || w.image, w.title, i ? 'recent_thumb' : 'work')).join('')}</div>
        <a class="mm-bubble-copy" href="/wishlist/?mm-tab=recent" data-mm="recent">
          <span class="mm-bubble-title">Deine zuletzt angesehenen Werke</span>
          <span class="mm-bubble-label">${B.esc(c.title)}${others ? ` und ${others} ${others === 1 ? 'weiteres' : 'weitere'}` : ''}</span>
        </a>
        ${all}` };
    }
    // coming back: the one work to pick up, in their size and frame
    const href = B.restoreUrl(c);
    return { label: 'Weiter, wo du aufgehört hast', html: `
      <div class="mm-bubble-arts">${thumb(href, c.thumb || c.image, c.title, 'work')}</div>
      <a class="mm-bubble-copy" href="${B.esc(href)}" data-mm="work">
        <span class="mm-bubble-title">Weiter, wo du aufgehört hast</span>
        <span class="mm-bubble-label">${B.esc(c.title)}, ${B.esc(c.artist)}</span>
      </a>
      ${all}` };
  }

  // the visible wish list heart: desktop and phones have their own header
  const heartLink = () => [...document.querySelectorAll('site-header .wishlist-link')].find(a => a.getClientRects().length && a.getBoundingClientRect().width);

  function flyOut(bubble, why) {
    if (bubble.dataset.out) return;
    bubble.dataset.out = why;
    clearTimeout(bubble._stay);
    B.track('return_out', { mm_arm: arm, mm_why: why });
    const heart = heartLink();
    const done = () => {
      bubble.remove();
      document.documentElement.classList.remove('mm-has-return');
      if (heart) { heart.classList.remove('mm-heart-pulse'); void heart.offsetWidth; heart.classList.add('mm-heart-pulse'); }
    };
    if (!heart || matchMedia('(prefers-reduced-motion: reduce)').matches) { bubble.animate([{ opacity: 1 }, { opacity: 0 }], 200).onfinish = done; return; }
    const b = bubble.getBoundingClientRect();
    const h = heart.getBoundingClientRect();
    const dx = (h.left + h.width / 2) - (b.left + b.width / 2);
    const dy = (h.top + h.height / 2) - (b.top + b.height / 2);
    const base = getComputedStyle(bubble).transform === 'none' ? '' : getComputedStyle(bubble).transform;
    bubble.style.animation = 'none';
    bubble.animate([
      { transform: `${base} translate(0, 0) scale(1)`, opacity: 1 },
      { transform: `${base} translate(${dx * 0.55}px, ${dy * 0.35}px) scale(.55)`, opacity: 0.9, offset: 0.55 },
      { transform: `${base} translate(${dx}px, ${dy}px) scale(.06)`, opacity: 0 },
    ], { duration: 720, easing: 'cubic-bezier(.55, 0, .3, 1)', fill: 'forwards' }).onfinish = done;
  }

  function render() {
    if (!B.recentReady() || B.mode === 'decided' || B.session.get('mm-bubble')) return;
    const works = B.recent().filter(x => x.url !== B.path());
    if (!works.length) return;
    const returning = B.earlierWorks().length > 0;
    const m = markup(works, returning);
    if (!m) return;
    B.session.set('mm-bubble', arm);   // once per visit; the heart keeps the way back
    const bubble = B.el(`<aside class="mm-bubble mm-bubble--${arm}" aria-label="${m.label}">${m.html}
      <button type="button" class="mm-bubble-x" aria-label="Ausblenden">×</button></aside>`);
    document.body.appendChild(bubble);
    document.documentElement.classList.add('mm-has-return');
    const dock = () => bubble.style.setProperty('--mm-bottom', bottomOffset() + 'px');
    dock(); setTimeout(dock, 600); setTimeout(dock, 1600);   // the bottom navigation mounts after the page
    addEventListener('resize', dock);
    B.track('return_view', { mm_arm: arm, mm_sku: works[0].sku, mm_recent: works.length, mm_trigger: returning ? 'returning' : 'visit_views' });

    const stay = () => { clearTimeout(bubble._stay); if (!qs.has('mm-hold')) bubble._stay = setTimeout(() => flyOut(bubble, 'timeout'), STAY_MS); };
    stay();
    bubble.addEventListener('pointerenter', () => clearTimeout(bubble._stay));
    bubble.addEventListener('pointerleave', stay);
    bubble.addEventListener('focusin', () => clearTimeout(bubble._stay));
    // Production's Vue app re-renders the page after mount and drops element listeners, so clicks are handled on the document.
    document.addEventListener('click', e => {
      if (!e.target.closest('.mm-bubble')) return;
      if (e.target.closest('.mm-bubble-x')) { flyOut(bubble, 'close'); return; }
      const link = e.target.closest('[data-mm]');
      if (link) B.track('return_click', { mm_arm: arm, mm_target: link.dataset.mm, mm_sku: works[0].sku });
    });
  }

  // the homepage stage settles first, so the bubble arrives on a quiet page
  B.ready(() => setTimeout(render, 400));
})();
