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

  const priceHtml = c => c.old
    ? `<strong>${B.euro(c.price)}</strong> <s>${B.euro(c.old)}</s>`
    : `<strong>${B.euro(c.price)}</strong>`;

  // One slim row above the campaign stage: the last work in their size and frame, one click to the cart, and
  // the other works they viewed as small thumbnails. The homepage itself stays as it is.
  function render() {
    const recent = B.earlierWorks();
    const host = document.querySelector('main .container-fluid');
    if (!recent.length || !host || B.mode === 'decided') return;
    const c = recent[0];
    if (B.store.get('mm-return-dismissed') === c.sku) return;   // closed for this work; a newer work brings the row back
    const days = Math.max(0, Math.round((Date.now() - (c.ts || Date.now())) / 86400000));
    const when = days === 0 ? 'heute' : days === 1 ? 'gestern' : `vor ${days} Tagen`;
    const rest = recent.slice(1, 6);
    const section = B.el(`
      <section class="mm-return" aria-label="Willkommen zurück">
        <a class="mm-return-art" href="${B.esc(B.restoreUrl(c))}" data-mm="work"><img src="${B.esc(B.asset(c.thumb || c.image))}" alt="${B.esc(c.title)} von ${B.esc(c.artist)}"></a>
        <div class="mm-return-copy">
          <p class="mm-return-label">Willkommen zurück<span class="mm-return-when"> · zuletzt angesehen ${when}</span></p>
          <a class="mm-return-work" href="${B.esc(B.restoreUrl(c))}" data-mm="work"><span class="mm-return-title">${B.esc(c.title)}</span> <span class="mm-return-artist">${B.esc(c.artist)}</span></a>
          <p class="mm-return-config"><span class="mm-return-size">${B.esc(B.sizeText(c))} · </span><span class="mm-return-price">${priceHtml(c)}</span></p>
        </div>
        <button type="button" class="mm-return-atc">In den Warenkorb</button>
        ${rest.length ? `<div class="mm-return-more"><p class="mm-return-label">Ebenfalls angesehen</p>
          <div class="mm-return-thumbs">${rest.map((w, i) => `<a href="${B.esc(B.restoreUrl(w))}" data-mm="recent" title="${B.esc(w.title)}, ${B.esc(w.artist)}"><img src="${B.esc(B.asset(w.thumb || w.image))}" alt="${B.esc(w.title)}" loading="lazy"></a>`).join('')}</div></div>` : ''}
        <button type="button" class="mm-close" aria-label="Ausblenden">×</button>
      </section>`);
    host.insertBefore(section, host.firstElementChild);
    B.track('return_view', { mm_sku: c.sku, mm_days: days, mm_recent: recent.length });

    // Production's Vue app re-renders this part of the page after mount and drops element listeners,
    // so the row's clicks are handled on the document.
    document.addEventListener('click', async e => {
      const row = e.target.closest('.mm-return');
      if (!row) return;
      if (e.target.closest('.mm-close')) {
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
