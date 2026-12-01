/* Adaptive layer: listings lean towards the visitor's interests (spec 6.4.2).
 * Category and search listings only; the first four works keep today's order; a work moves up at most
 * 12 places, by how well it matches the artists, topics and colours the visitor keeps choosing.
 * An explicit sort in the URL wins. Curated grids are not touched (none on these captured pages).
 */
(function () {
  const B = window.MM;
  const AL = window.AL;
  if (!B || !AL) return;
  const qs = new URLSearchParams(location.search);
  const LISTING = /^\/(highlights|search|format|technik|collections|kunst)\b/.test(B.path());
  const MAX_MOVE = 12;
  const PINNED = 4;

  function score(d) {
    const int = AL.interests();
    let s = (int.ar[d.artist] || 0) / 100;
    (d.topic || []).forEach(t => { s += (int.tp[t] || 0) / 200; });
    (d.colors || []).forEach(c => { s += (int.co[c] || 0) / 200; });
    return Math.min(s, 1);
  }

  function lean() {
    if (!LISTING || qs.has('sort') || !AL.adaptive()) return;
    const int = AL.interests();
    if (!Object.keys(int.ar).length && !Object.keys(int.tp).length && !Object.keys(int.co).length) return;
    const grid = document.querySelector('.search-results');
    if (!grid || grid.dataset.alLeaned) return;
    // Production's masonry spreads the cards over columns; today's order is the visual reading order.
    const cols = [...grid.querySelectorAll(':scope > .masonry-col')];
    const cards = [...grid.querySelectorAll('product-card[data-product]')]
      .map(el => ({ el, r: el.getBoundingClientRect() }))
      .sort((a, b) => (Math.round(a.r.top / 40) - Math.round(b.r.top / 40)) || (a.r.left - b.r.left))
      .map(x => x.el);
    if (cards.length < PINNED + 2) return;
    const ranked = cards.map((el, i) => {
      let d = {};
      try { d = JSON.parse(el.dataset.product); } catch (e) { /* keep today's place */ }
      const s = i < PINNED ? 0 : score(d);
      return { el, i, s, pos: i < PINNED ? i : i - s * MAX_MOVE };
    });
    ranked.sort((a, b) => (a.pos - b.pos) || (a.i - b.i));
    let moved = 0;
    const heights = cols.map(() => 0);
    ranked.forEach((r, k) => {
      if (cols.length) {
        // refill the columns the way a masonry does: each card goes to the shortest column
        const c = heights.indexOf(Math.min(...heights));
        cols[c].appendChild(r.el);
        heights[c] += r.el.getBoundingClientRect().height || 300;
      } else grid.appendChild(r.el);
      if (k < r.i) { r.el.setAttribute('data-al-boost', ''); moved++; }
    });
    grid.dataset.alLeaned = String(moved);
    window.dispatchEvent(new Event('resize'));   // let the masonry grid re-lay
    B.track('al_listing_lean', { al_moved: moved });
    document.dispatchEvent(new CustomEvent('al-slots-change'));
  }

  B.ready(() => [600, 1500].forEach(t => setTimeout(lean, t)));
})();
