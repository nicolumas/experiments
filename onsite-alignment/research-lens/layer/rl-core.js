/* Research lens × lumas.de (1 Dec 2026): shared helpers for the six shop prototypes.
 * Builds on mm-core (MM): storage, switches (?mm=none = today's shop, ?mm=<idea> = one idea only, ?arm=), cart, config.
 * Idea names: buybox (1), shortlist (2), paidreturn (3), sizehelp (4), since (5), clear (8).
 * The shop's own header links to the wish list and the cart point at live lumas.de; here they open the captured copies.
 */
(function () {
  const B = window.MM;
  if (!B) return;
  const qs = new URLSearchParams(location.search);
  const WISHLIST = '/wishlist/';
  const CHECKOUT = '/checkout/single-page/empty/';

  /** Opens a shop path: the captured copy on GitHub Pages, the clone server locally. Prototype switches stay on. */
  function go(path) {
    const keep = [...qs].filter(([k]) => k === 'mm' || k.startsWith('mm-ns') || k === 'arm');
    const url = new URL(path, location.origin);
    keep.forEach(([k, v]) => { if (!url.searchParams.has(k)) url.searchParams.set(k, v); });
    const target = url.pathname + url.search + url.hash;
    if (window.aaStatic && window.aaStatic.go) window.aaStatic.go(target);
    else location.href = target;
  }

  const page = () => B.path();
  const isPdp = () => !!document.querySelector('.pdp-container');
  const isWishlist = () => page() === WISHLIST;
  const isCheckout = () => page() === CHECKOUT;

  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a.wishlist-link, a.cart-link, .spc-empty-cart a[href*="/cart"]');
    if (!a || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    go(a.classList.contains('wishlist-link') ? WISHLIST : CHECKOUT);
  }, true);

  /** Inline SVG icons drawn in production's stroke style. */
  const icon = {
    arrow: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>',
    close: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" stroke-width="1.4"/></svg>',
  };

  // Inside the overview's preview frames, production's scrollIntoView (size picker, dialogs) would also scroll the
  // overview around the frame; keep it to the frame's own page.
  if (window.top !== window) {
    Element.prototype.scrollIntoView = function () {
      const r = this.getBoundingClientRect();
      window.scrollTo(scrollX, Math.max(0, scrollY + r.top - innerHeight / 3));
    };
  }

  // overview previews: ?rl-scroll=<px> scrolls the page once it has settled
  if (qs.has('rl-scroll')) B.ready(() => setTimeout(() => window.scrollTo(0, +qs.get('rl-scroll') || 0), 2200));

  window.RL = { go, page, isPdp, isWishlist, isCheckout, icon, qs, WISHLIST, CHECKOUT };
})();
