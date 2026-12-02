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


  // Above whatever production keeps at the bottom of the screen: the phone's bottom navigation, the desktop service strip.
  function bottomOffset() {
    let top = innerHeight;
    document.querySelectorAll('.bottom-nav, bottom-nav, #bottom-nav, .mobile-bottom-navigation, .sticky-footer.show').forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.height && r.top < innerHeight && r.bottom > innerHeight - 4) top = Math.min(top, r.top);
    });
    return Math.max(0, innerHeight - top);
  }

  // One short bar at the bottom of the screen: the last work in their size and frame, its price, one click to the
  // cart. The homepage itself stays as it is.
  function render() {
    const recent = B.earlierWorks();
    if (!recent.length || B.mode === 'decided') return;
    const c = recent[0];
    if (B.store.get('mm-return-dismissed') === c.sku) return;   // closed for this work; a newer work brings the bar back
    const days = Math.max(0, Math.round((Date.now() - (c.ts || Date.now())) / 86400000));
    const href = B.esc(B.restoreUrl(c));
    const section = B.el(`
      <aside class="mm-return" aria-label="Zuletzt angesehen">
        <a class="mm-return-art" href="${href}" data-mm="work"><img src="${B.esc(B.asset(c.thumb || c.image))}" alt=""></a>
        <a class="mm-return-copy" href="${href}" data-mm="work">
          <span class="mm-return-label">Zuletzt angesehen</span>
          <span class="mm-return-title">${B.esc(c.title)}</span>
          <span class="mm-t-price mm-return-price">${B.euro(c.price)}</span>
        </a>
        <span class="mm-t-price mm-return-price">${B.euro(c.price)}</span>
        <button type="button" class="mm-return-atc">In den Warenkorb</button>
        <button type="button" class="mm-return-x" aria-label="Ausblenden">×</button>
      </aside>`);
    document.body.appendChild(section);
    const dock = () => section.style.setProperty('--mm-bottom', bottomOffset() + 'px');
    dock(); setTimeout(dock, 600); setTimeout(dock, 1600);   // the bottom navigation mounts after the page
    addEventListener('resize', dock);
    addEventListener('scroll', dock, { passive: true });   // the service strip comes and goes with scrolling
    B.track('return_view', { mm_sku: c.sku, mm_days: days, mm_recent: recent.length });

    // Production's Vue app re-renders this part of the page after mount and drops element listeners,
    // so the row's clicks are handled on the document.
    document.addEventListener('click', async e => {
      const row = e.target.closest('.mm-return');
      if (!row) return;
      if (e.target.closest('.mm-return-x')) {
        B.store.set('mm-return-dismissed', c.sku);
        B.track('return_dismiss', { mm_sku: c.sku });
        row.remove();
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
      if (link) B.track('return_click', { mm_target: link.dataset.mm, mm_sku: c.sku });
    });
  }

  B.ready(render);
})();
