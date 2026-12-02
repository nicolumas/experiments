/* Idea 1a: Your works, on the homepage.
 * PROTO HEADER
 *   ID:          PROTO-2026-MM1
 *   Hypothesis:  [ASSUMPTION] If a returning visitor's homepage opens on the work they configured in an earlier
 *                visit (their size, frame and today's price, one tap to the cart), the share of returning visits that
 *                re-find an earlier work rises from 22% and revenue per returning visitor follows, because 51% of
 *                revenue comes from buyers who came back for a work they had already seen.
 *   Prior:       buyer paths 1-24 Nov 2026 (712 orders); returning sessions 8-24 Nov (41.4k, home re-find 22%).
 *   Goals:       primary ATC · secondary re-find rate [UNBOUND]
 *   Variants:    control = ?mm=none | homepage welcome (this) + header and listing entries (mm-works.js)
 *   Status:      exploration
 */
(function () {
  const B = window.MM;
  if (!B || !B.on('return') || B.path() !== '/') return;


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
  const thumb = (href, src, title, mm) => `<a class="mm-return-art" href="${B.esc(href)}" data-mm="${mm}" title="${B.esc(title)}"><img src="${B.esc(B.asset(src))}" alt="${B.esc(title)}"></a>`;

  // One short bar at the bottom of the screen; the homepage itself stays as it is.
  //   a  the last work in their size and frame, its price, one click to the cart (default)
  //   b  the works they viewed, one click to the recently viewed panel
  //   c  new works by an artist they viewed
  const arm = new URLSearchParams(location.search).get('mm-return') || 'a';   // from the link only, so arms sit side by side

  function markup(recent) {
    const c = recent[0];
    if (arm === 'b' && recent.length > 1) {
      const shown = recent.slice(0, 4);
      return { key: 'b:' + c.sku, sku: c.sku, html: `
        <div class="mm-return-arts">${shown.map(w => thumb(B.restoreUrl(w), w.thumb || w.image, w.title, 'recent')).join('')}</div>
        <a class="mm-return-copy" href="/lastseen/" data-mm="all">
          <span class="mm-return-label">Zuletzt angesehen</span>
          <span class="mm-return-title">${B.esc(c.title)} und ${recent.length - 1} weitere</span>
        </a>
        <a class="mm-return-link" href="/lastseen/" data-mm="all">Ansehen</a>` };
    }
    if (arm === 'c') {
      const artist = recent.map(w => w.artist).find(name => NEW_WORKS[name]);
      if (!artist) return null;
      const n = NEW_WORKS[artist];
      return { key: 'c:' + artist, sku: c.sku, html: `
        <div class="mm-return-arts">${n.works.slice(0, 3).map(w => thumb(w.url, w.thumb, w.title, 'new')).join('')}</div>
        <a class="mm-return-copy" href="${B.esc(n.href)}" data-mm="artist">
          <span class="mm-return-label">${n.works.length} neue Editionen</span>
          <span class="mm-return-title">Neue Werke von ${B.esc(artist).replace(/ /g, '\u00a0')}</span>
        </a>
        <a class="mm-return-link" href="${B.esc(n.href)}" data-mm="artist">Ansehen</a>` };
    }
    const href = B.restoreUrl(c);
    return { key: c.sku, sku: c.sku, html: `
      ${thumb(href, c.thumb || c.image, c.title, 'work')}
      <a class="mm-return-copy" href="${B.esc(href)}" data-mm="work">
        <span class="mm-return-label">Zuletzt angesehen</span>
        <span class="mm-return-title">${B.esc(c.title)}</span>
        <span class="mm-t-price mm-return-price">${B.euro(c.price)}</span>
      </a>
      <span class="mm-t-price mm-return-price">${B.euro(c.price)}</span>
      <button type="button" class="mm-return-atc">In den Warenkorb</button>` };
  }

  function render() {
    const recent = B.earlierWorks();
    if (!recent.length || B.mode === 'decided') return;
    const c = recent[0];
    const m = markup(recent);
    if (!m || B.store.get('mm-return-dismissed') === m.key) return;   // closed for this content; something newer brings the bar back
    const days = Math.max(0, Math.round((Date.now() - (c.ts || Date.now())) / 86400000));
    const section = B.el(`<aside class="mm-return mm-return--${arm}" aria-label="${arm === 'c' ? 'Neue Werke' : 'Zuletzt angesehen'}">${m.html}
      <button type="button" class="mm-return-x" aria-label="Ausblenden">×</button></aside>`);
    document.body.appendChild(section);
    document.documentElement.classList.add('mm-has-return');
    const dock = () => section.style.setProperty('--mm-bottom', bottomOffset() + 'px');
    dock(); setTimeout(dock, 600); setTimeout(dock, 1600);   // the bottom navigation mounts after the page
    addEventListener('resize', dock);
    B.track('return_view', { mm_arm: arm, mm_sku: c.sku, mm_days: days, mm_recent: recent.length });

    // Production's Vue app re-renders the page after mount and drops element listeners, so clicks are handled on the document.
    document.addEventListener('click', async e => {
      const row = e.target.closest('.mm-return');
      if (!row) return;
      if (e.target.closest('.mm-return-x')) {
        B.store.set('mm-return-dismissed', m.key);
        B.track('return_dismiss', { mm_arm: arm, mm_sku: c.sku });
        row.remove();
        document.documentElement.classList.remove('mm-has-return');
        return;
      }
      const btn = e.target.closest('.mm-return-atc');
      if (btn) {
        if (btn.disabled) return;
        btn.disabled = true;
        try { await fetch(`/cart/add/${encodeURIComponent(c.sku)}/`, { method: 'POST', body: 'quantity=1', headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }); } catch (err) { /* the clone swallows the post */ }
        B.addToCart(c, 'return');
        btn.textContent = 'Im Warenkorb';
        btn.classList.add('is-done');
        return;
      }
      const link = e.target.closest('[data-mm]');
      if (link && link.dataset.mm === 'all' && B.openWorks) { e.preventDefault(); B.openWorks('return'); }
      if (link) B.track('return_click', { mm_arm: arm, mm_target: link.dataset.mm, mm_sku: c.sku });
    });
  }

  B.ready(render);
})();
