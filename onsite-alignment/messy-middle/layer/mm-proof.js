/* Idea 5: Proof where explorers land.
 * PROTO HEADER
 *   ID:          PROTO-2026-MM5
 *   Hypothesis:  [ASSUMPTION] If an artist page opens on the four works collectors chose most in the last 30 days,
 *                above the biography, visitors from Paid Social (about 30k artist landings at €0.08 per visit vs €0.67
 *                on artwork-page landings) click through to an artwork page and add to cart more often, because social
 *                proof was a top-2 bias in 28 of 31 categories, and a rolling 30-day top 25 sold about 10x more per work
 *                than "Letzte Exemplare" in 17 of 17 campaign windows.
 *   Prior:       Funnel review round two (artist landings €0.64 vs €2.03 per session); artweek hot-25 backtest.
 *   Goals:       primary ATC · secondary proof_click (artwork page from the row) [UNBOUND]
 *   Variants:    control = ?mm=none | works first (this)
 *   Status:      exploration
 * Data: DWH lumas_product_all, B2C + B2B lines in the Tableau revenue universe, all channels, 26 Oct - 24 Nov 2026,
 * net revenue summed over every size of the work (decide-by-revenue). Production would compute this nightly per artist.
 * The product page already carries production's live Social Proof Bar ("N Sammler sehen es sich gerade an"); not repeated.
 */
(function () {
  const B = window.MM;
  if (!B || !B.on('proof')) return;

  const TOP = {
    '/artist/isabelle_menin/': [
      // ab = the shop's from-price: lowest framed price over the orderable sizes (DE feed, 2 Dec 2026)
      { title: 'Midnight 01', net: 28554, orders: 8, ab: 799 },
      { title: 'From a Dream 04', net: 16743, orders: 17, ab: 449 },
      { title: 'Only In Your Heart 03', net: 16581, orders: 9, ab: 950 },
      { title: 'Dew', net: 10207, orders: 5, ab: 549 },
    ],
  };
  const top = TOP[B.path()];
  if (!top) return;

  function cardFor(title) {
    return [...document.querySelectorAll('product-card')].find(c => {
      try { return JSON.parse(c.dataset.product || '{}').abstract_name === title; } catch (e) { return false; }
    });
  }

  function render() {
    if (B.mode === 'decided' || document.querySelector('.mm-proof')) return true;
    const cards = top.map(t => cardFor(t.title)).filter(Boolean);
    const anchor = document.querySelector('blockquote.artist-info-links');
    if (cards.length < 3 || !anchor || !cards[0].querySelector('img')) return false;   // wait for production's cards
    const section = B.el(`<section class="mm-proof" aria-label="Diesen Monat besonders gefragt">
      <div class="mm-proof-head"><p class="mm-eyebrow">Diesen Monat besonders gefragt</p>
      <p class="mm-proof-sub">Ausgewählt nach den Verkäufen der letzten 30 Tage, online und in unseren Galerien.</p></div>
      <div class="mm-proof-row"></div>
      <a class="mm-textlink mm-proof-all" href="#mm-all-works">Alle Werke ansehen</a>
    </section>`);
    // the work, its title and "ab" price: no badge, no campaign price, no frame around the image
    const row = section.querySelector('.mm-proof-row');
    cards.forEach((card, i) => {
      const img = card.querySelector('img');
      const href = card.querySelector('a[href]')?.getAttribute('href') || '#';
      // the proportion goes into the markup: production re-renders this part of the page and drops listeners
      const r = img.naturalWidth ? (img.naturalWidth / img.naturalHeight).toFixed(3) : '';
      const a = B.el(`<a class="mm-proof-card" href="${B.esc(href)}" data-mm-pos="${i}"${r ? ` style="--r:${r}"` : ''}><img src="${B.esc(img.currentSrc || img.src)}" alt="${B.esc(top[i].title)}">
        <span class="mm-proof-text"><span class="mm-t-title">${B.esc(top[i].title)}</span><span class="mm-proof-price">ab € ${top[i].ab.toLocaleString('de-DE')}</span></span></a>`);
      row.appendChild(a);
    });
    anchor.parentNode.insertBefore(section, anchor);
    const all = document.querySelector('.search-results.artist-otherworks');
    if (all) { all.id = 'mm-all-works'; section.querySelector('.mm-proof-all').addEventListener('click', e => { e.preventDefault(); all.scrollIntoView({ behavior: 'smooth', block: 'start' }); }); }
    B.track('proof_view', { mm_artist: B.path(), mm_count: cards.length });
    // works whose image was not loaded yet get their proportion once it is
    let n = 0;
    const fix = setInterval(() => {
      document.querySelectorAll('.mm-proof-card:not([style*="--r"]) img').forEach(im => { if (im.naturalWidth) im.parentElement.style.setProperty('--r', (im.naturalWidth / im.naturalHeight).toFixed(3)); });
      if (++n > 20) clearInterval(fix);
    }, 300);
    return true;
  }

  document.addEventListener('click', e => { const a = e.target.closest('.mm-proof-card'); if (a) B.track('proof_click', { mm_pos: +a.dataset.mmPos }); });

  B.ready(() => {
    let tries = 0;
    const t = setInterval(() => { if (render() || ++tries > 30) clearInterval(t); }, 300);
  });
})();
