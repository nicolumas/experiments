/* Idea 1b: Your works, everywhere.
 * PROTO HEADER
 *   ID:          PROTO-2026-MM1 (with mm-return.js)
 *   Hypothesis:  [ASSUMPTION] If every page carries a way back to the works a visitor viewed (a header entry with a
 *                count, and on listings a slim strip above the grid), returning visitors who land on a listing re-find
 *                an earlier work more often than today's 15%, because coming back for a seen work is 51% of revenue.
 *   Prior:       returning sessions 8-24 Nov 2026: listing landings 28% of returning visits, 15% re-find.
 *   Goals:       primary ATC · secondary works_open, works_click (re-find) [UNBOUND]
 *   Variants:    control = ?mm=none | header entry + listing strip + panel (this)
 *   Status:      exploration
 *
 * Production already writes a last-seen cookie (1 year, 20 works) on every product page and has a /lastseen/
 * page nobody links to; this layer stands in for both with the visitor's remembered configurations.
 * A work opened from here arrives in the size and frame the visitor chose (?mm-restore), without a note.
 */
(function () {
  const B = window.MM;
  if (!B || !B.on('works')) return;

  const CLOCK = '<svg style="max-width: var(--icon-max-size); max-height: var(--icon-max-size)" viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M8 .9a7.1 7.1 0 1 1 0 14.2A7.1 7.1 0 0 1 8 .9zm0 .84a6.26 6.26 0 1 0 0 12.52A6.26 6.26 0 0 0 8 1.74zm-.42 2.3h.84v4.1l2.86 1.7-.43.72-3.27-1.95z" fill="currentColor"/></svg>';
  let panel = null;

  const list = () => B.recent().filter(x => x.url !== B.path()).slice(0, 8);

  // one quiet row per work: the work, its title and artist, the chosen size, the price and one small action
  function itemHtml(c, i) {
    const href = B.esc(B.restoreUrl(c));
    return `<li class="mm-works-item">
      <a class="mm-works-img" href="${href}" data-mm-pos="${i}"><img src="${B.esc(B.asset(c.thumb || c.image))}" alt="" loading="lazy"></a>
      <a class="mm-works-text" href="${href}" data-mm-pos="${i}">
        <span class="mm-works-title">${B.esc(c.title)}</span>
        <span class="mm-works-by">${B.esc(c.artist)}</span>
        <span class="mm-works-size">${B.esc(B.sizeText(c).toLowerCase())}</span>
      </a>
      <div class="mm-works-buy">
        <span class="mm-t-price">${B.euro(c.price)}</span>
        <button type="button" class="mm-works-atc" data-mm-pos="${i}" aria-label="${B.esc(c.title)} in den Warenkorb">In den Warenkorb</button>
      </div>
    </li>`;
  }

  function openPanel(source) {
    const works = list();
    if (!works.length) return;
    closePanel();
    panel = B.el(`<div class="mm-works-layer" role="dialog" aria-modal="true" aria-label="Zuletzt angesehen">
      <div class="mm-works-panel"><div class="mm-works-top">
        <div class="mm-works-head"><p class="mm-works-heading">Zuletzt angesehen</p><button type="button" class="mm-works-close" aria-label="Schließen">×</button></div>
        <p class="mm-works-sub">In deiner Größe und Rahmung</p></div>
        <ul class="mm-works-list">${works.map(itemHtml).join('')}</ul>
      </div></div>`);
    document.body.appendChild(panel);
    document.documentElement.classList.add('mm-lock');
    requestAnimationFrame(() => panel && panel.classList.add('is-on'));
    B.track('works_open', { mm_source: source, mm_count: works.length });
    panel.addEventListener('click', e => { if (e.target === panel) closePanel(); });
    panel.querySelector('.mm-works-close').addEventListener('click', closePanel);
    panel.querySelectorAll('a[data-mm-pos]').forEach(a => a.addEventListener('click', () => B.track('works_click', { mm_source: source, mm_pos: +a.dataset.mmPos, mm_sku: works[+a.dataset.mmPos].sku })));
    panel.querySelectorAll('.mm-works-atc').forEach(btn => btn.addEventListener('click', async () => {
      const c = works[+btn.dataset.mmPos];
      if (btn.disabled) return;
      btn.disabled = true;
      try { await fetch(`/cart/add/${encodeURIComponent(c.sku)}/`, { method: 'POST', body: 'quantity=1', headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }); } catch (err) { /* the clone swallows the post */ }
      B.addToCart(c, 'works_' + source);
      btn.textContent = 'Im Warenkorb';
      btn.classList.add('is-done');
    }));
    document.addEventListener('keydown', escClose);
    panel.querySelector('.mm-works-close').focus({ preventScroll: true });
  }
  B.openWorks = openPanel;   // the homepage bar opens the same panel
  function escClose(e) { if (e.key === 'Escape') closePanel(); }
  function closePanel() {
    if (!panel) return;
    const p = panel; panel = null;
    p.classList.remove('is-on');
    document.documentElement.classList.remove('mm-lock');
    document.removeEventListener('keydown', escClose);
    setTimeout(() => p.remove(), 260);
  }

  // Header: a sibling of production's wish list icon, cloned so production's header styles apply.
  function header() {
    const n = B.recent().filter(x => x.url !== B.path()).length;
    document.querySelectorAll('.mm-works-entry').forEach(e => e.remove());
    if (!n || B.mode === 'decided') return;
    document.querySelectorAll('site-header .wishlist-wrapper').forEach(wrap => {
      const entry = wrap.cloneNode(true);
      entry.classList.add('mm-works-entry');
      const a = entry.querySelector('a');
      a.className = 'wishlist-link mm-works-link';
      a.setAttribute('href', '/lastseen/');
      a.setAttribute('aria-label', `Zuletzt angesehen, ${n} ${n === 1 ? 'Werk' : 'Werke'}`);
      a.querySelector('svg').outerHTML = CLOCK;
      const count = entry.querySelector('header-counter, .wishlist-count');
      if (count) { count.textContent = String(n); count.removeAttribute('hidden'); count.classList.add('mm-works-count'); }
      a.addEventListener('click', e => { e.preventDefault(); openPanel('header'); });
      wrap.parentNode.insertBefore(entry, wrap);
    });
  }

  // Listings: one more control in production's results toolbar, for visitors coming back with works from an
  // earlier visit. Desktop: beside "Sortieren nach", in its outline; phones: the first of the shortcut pills.
  function strip() {
    if (!B.earlierWorks().length || B.mode === 'decided' || document.querySelector('.pdp-container')) return;
    const works = list();
    if (!works.length || document.querySelector('.mm-works-tool:not([hidden])')) return;
    const thumbs = `<span class="mm-works-thumbs" aria-hidden="true">${works.slice(0, 3).map(c => `<img src="${B.esc(B.asset(c.thumb || c.image))}" alt="">`).join('')}</span>`;
    const label = `Zuletzt angesehen <span class="mm-works-tool-count">${works.length}</span>`;
    const desk = document.querySelector('.toolbar-controls .sort-control');
    const pills = document.querySelector('.toolbar-pills-row .shortcut-pills');
    if (B.mobile() && pills) pills.insertBefore(B.el(`<button type="button" class="shortcut-pill mm-works-tool">${thumbs}${label}</button>`), pills.firstChild);
    else if (desk) desk.parentNode.insertBefore(B.el(`<button type="button" class="sort-desktop-trigger mm-works-tool">${thumbs}${label}</button>`), desk);
    else return;
    B.track('works_strip_view', { mm_count: works.length });
  }
  // production's Vue app re-renders the toolbar and drops element listeners, so the click is handled on the document
  document.addEventListener('click', e => { if (e.target.closest('.mm-works-tool')) openPanel('listing'); });

  function init() {
    header();
    // listings render late and production re-renders the toolbar; strip() adds itself once and again if it went
    let n = 0; const t = setInterval(() => { strip(); if (++n > 12) clearInterval(t); }, 700);
    // production's Vue mount can re-render the header; put the entry back if it goes
    setTimeout(() => { if (!document.querySelector('.mm-works-entry')) header(); }, 1500);
    document.addEventListener('mm-recent-change', header);
    if (new URLSearchParams(location.search).get('mm-open') === 'works') setTimeout(() => openPanel('preview'), 1500);
  }
  B.ready(init);
})();
