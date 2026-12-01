/* Idea 1 · Add to cart from the first screen (lens: Baymard product page).
 * The artwork page stays exactly as production builds it. A bar carries the work, the size its price belongs to,
 * the price and production's own add to cart, whenever the page's buy box is not on screen:
 *   phone: from the first screen (on a 390 px phone the buy box starts about 170 px below it), docked on the
 *          bottom navigation; it steps aside while the buy box is visible
 *   desktop: the buy box is in the first screen, so the bar only appears once it has scrolled away, docked at
 *          the bottom of the window
 * Add to cart clicks production's button, so the configuration on screen goes to the cart (and its cart layer
 * opens); tapping the size scrolls to the size chooser. Baymard: show the size, never a full-width button.
 * Leading measure: add to cart per artwork viewer, by device. Events: mm_buybox_*.
 */
(function () {
  const B = window.MM;
  const R = window.RL;
  if (!B || !R) return;

  function build() {
    if (!B.on('buybox') || !R.isPdp()) return;
    const actions = document.querySelector('.pdp-basic-info .pdp-actions');
    const sizes = document.querySelector('.pdp-basic-info .pdp-products');
    if (!actions) return;
    const nav = document.querySelector('bottom-nav');
    const c = B.currentConfig() || {};
    const bar = B.el(`
      <aside class="rl-bb" aria-label="Kaufen" aria-hidden="true">
        <div class="rl-bb-inner">
          <img class="rl-bb-art" src="${B.esc(B.asset(c.thumb || c.image || ''))}" alt="">
          <div class="rl-bb-work">
            <p class="rl-card-title">${B.esc(c.title || '')}</p>
            <p class="rl-card-artist">${B.esc(c.artist || '')}</p>
          </div>
          <button type="button" class="rl-bb-size" tabindex="-1"><span class="rl-bb-size-text"></span></button>
          <p class="rl-bb-price"></p>
          <button type="button" class="btn btn-primary rl-bb-atc" tabindex="-1">In den Warenkorb</button>
        </div>
      </aside>`);
    document.body.appendChild(bar);
    const sizeText = bar.querySelector('.rl-bb-size-text');
    const price = bar.querySelector('.rl-bb-price');
    const fill = () => {
      const ap = window.activeProduct;
      price.textContent = document.querySelector('.pdp-price-container .price')?.textContent.trim() || '';
      if (ap) sizeText.textContent = `${B.cm(+ap.widthMm)} × ${B.cm(+ap.heightMm)} cm`;
      bar.style.bottom = (B.mobile() && nav ? nav.getBoundingClientRect().height : 0) + 'px';
    };
    const show = on => {
      fill();
      bar.classList.toggle('is-on', on);
      bar.setAttribute('aria-hidden', String(!on));
      bar.querySelectorAll('button').forEach(b => { b.tabIndex = on ? 0 : -1; });
    };
    // phone: whenever the buy box is not on screen; desktop: only once it has scrolled away above
    new IntersectionObserver(([e]) => show(!e.isIntersecting && (B.mobile() || e.boundingClientRect.top < 0)),
      { root: document, rootMargin: '0px 0px -56px 0px' }).observe(actions);   // root: this page's own viewport, also inside a preview frame
    setInterval(fill, 800);

    bar.querySelector('.rl-bb-atc').addEventListener('click', () => {
      actions.querySelector('button')?.click();
      B.track('buybox_sticky_atc', { mm_scrolled: scrollY > 0 });
    });
    bar.querySelector('.rl-bb-size').addEventListener('click', () => {
      const header = document.querySelector('site-header')?.getBoundingClientRect().height || 60;
      window.scrollTo({ top: scrollY + (sizes || actions).getBoundingClientRect().top - header - 16, behavior: 'smooth' });
      B.track('buybox_sticky_size');
    });
    B.track('buybox_view');
  }

  B.ready(() => setTimeout(build, 300));
})();
