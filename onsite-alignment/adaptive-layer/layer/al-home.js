/* Adaptive layer: homepage for returning visitors (spec 6.4.1), in its simplest form.
 * One slim row above the campaign stage: the work they left, in their size and frame, today's price.
 * The whole row opens the work as configured; desktop also gets "In den Warenkorb". Dismissible for the visit.
 */
(function () {
  const B = window.MM;
  const AL = window.AL;
  if (!B || !AL || B.path() !== '/') return;

  function render() {
    if (!AL.ideaOn('continue') || (AL.ideaOn('yourlight') && AL.only().length !== 1) || !AL.returning() || B.mode === 'decided' || B.session.get('al-continue-hidden')) return;
    const c = B.earlierWorks()[0];
    const host = document.querySelector('main .container-fluid');
    if (!c || !host) return;
    const href = B.esc(B.restoreUrl(c));
    const row = B.el(`
      <section class="al-continue" aria-label="Weiter mit ${B.esc(c.title)}">
        <div class="container al-continue-inner">
          <a class="al-continue-link" href="${href}">
            <img class="al-continue-art" src="${B.esc(B.asset(c.thumb || c.image))}" alt="">
            <span class="al-continue-text">
              <span class="al-continue-title">Weiter mit ${B.esc(c.title)}</span>
              <span class="al-continue-meta">${B.esc(c.artist)} · ${B.esc(B.sizeText(c))}${c.header ? ' · ' + B.esc(c.header) : ''}</span>
            </span>
            <span class="al-continue-price">${B.euro(c.price)}</span>
          </a>
          <button type="button" class="al-continue-atc">In den Warenkorb</button>
          <button type="button" class="al-continue-x" aria-label="Ausblenden"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" stroke-width="1.4"/></svg></button>
        </div>
      </section>`);
    host.insertBefore(row, host.firstElementChild);
    B.track('al_resume_view', { al_placement: 'home', mm_sku: c.sku });

    row.querySelector('.al-continue-link').addEventListener('click', () => B.track('al_resume_select', { al_placement: 'home' }));
    row.querySelector('.al-continue-atc').addEventListener('click', async e => {
      const btn = e.currentTarget;
      if (btn.disabled) return;
      btn.disabled = true;
      try { await fetch(`/cart/add/${encodeURIComponent(c.sku)}/`, { method: 'POST', body: 'quantity=1', headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }); } catch (err) { /* the clone swallows the post */ }
      B.addToCart(c, 'home');
      btn.textContent = 'Im Warenkorb';
    });
    row.querySelector('.al-continue-x').addEventListener('click', () => {
      B.session.set('al-continue-hidden', '1');
      row.classList.add('is-leaving');
      setTimeout(() => row.remove(), 220);
    });
  }

  B.ready(render);
})();
