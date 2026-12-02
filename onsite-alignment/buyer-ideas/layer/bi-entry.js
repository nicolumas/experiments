/* Artworks first on mobile.
 * On phones the homepage opens on a compact carousel of bestsellers with their prices, built from the
 * items of production's own bestseller carousel further down the page; the campaign stage still starts
 * on the first screen and everything else follows unchanged. Desktop is untouched.
 * Evidence: phones lose people before the first product page (product page to cart 2.3% vs 3.2%, Sep-Nov).
 */
(function () {
  const B = window.BI;
  if (!B || !B.on('entry') || B.path() !== '/') return;
  const SKIP = /^(gun)$/i; // no weapon motifs at the top of the page

  /** The price a visitor pays today, without "Jetzt nur" and the struck-through price. */
  function currentPrice(item) {
    const box = item.querySelector('.carousel-price');
    if (!box) return '';
    const strong = box.querySelector('strong');
    return (strong ? strong.textContent : box.textContent).trim().replace(/\s+/g, ' ');
  }

  function render() {
    if (!B.mobile() || document.querySelector('.bi-entry')) return;
    const host = document.querySelector('main .container-fluid');
    const source = document.querySelector('#bestseller .product-carousel');
    if (!host || !source) return;
    const items = [...source.querySelectorAll('.item')]
      .filter(it => it.querySelector('picture img') && !SKIP.test(it.querySelector('.artwork')?.textContent.trim() || ''))
      .slice(0, 10);
    if (items.length < 3) return;
    const section = B.el(`<section class="bi-entry" aria-label="Bestseller">
      <div class="bi-entry-head"><h2 class="like-h3">Bestseller</h2><a class="bi-textlink" href="/highlights/bestseller/" data-bi="all">Alle ansehen</a></div>
      <div class="bi-entry-row" role="region" aria-label="Bestseller" tabindex="0"></div></section>`);
    const row = section.querySelector('.bi-entry-row');
    items.forEach((it, i) => {
      const a = it.querySelector('a');
      const img = it.querySelector('picture img');
      row.appendChild(B.el(`<a class="bi-entry-item" href="${B.esc(a.getAttribute('href'))}" data-bi="card" data-pos="${i + 1}">
        <img alt="${B.esc(img.alt)}" src="${B.esc(img.getAttribute('src'))}" loading="${i < 3 ? 'eager' : 'lazy'}">
        <span class="bi-entry-title">${B.esc(it.querySelector('.artwork')?.textContent.trim() || '')}</span>
        <span class="bi-entry-artist">${B.esc(it.querySelector('.artist')?.textContent.trim() || '')}</span>
        <span class="bi-entry-price">${B.esc(currentPrice(it))}</span></a>`));
    });
    host.insertBefore(section, host.firstElementChild);
    // the row runs to the screen edge on the right so the next work peeks in; the left edge stays on the heading
    const edge = () => row.style.setProperty('--bi-edge', Math.max(0, document.documentElement.clientWidth - section.getBoundingClientRect().right) + 'px');
    edge(); addEventListener('resize', edge);
    B.track('entry_view', { bi_items: items.length });
    section.querySelectorAll('[data-bi]').forEach(a => a.addEventListener('click', () => B.track('entry_click', { bi_target: a.dataset.bi, bi_pos: +(a.dataset.pos || 0) })));
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', render); else render();
})();
