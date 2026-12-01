/* Idea 1 · Phone buy box: a sticky add to cart from the first screen (lens: Baymard product page).
 * Phones only. The artwork page stays exactly as production builds it. A bone bar docked on the bottom nav shows
 * the price and the size it belongs to, with add to cart, from the moment the page opens; it steps aside while
 * production's own buy box is on screen and comes back once it scrolls away.
 * Difference to LM-12055 (Backlog): that spec only shows its bar after scrolling past the button, which about half
 * of phone visitors never reach; on a 390 px phone the button starts about 170 px below the first screen.
 * Tapping add to cart clicks production's own button, so the configuration on screen goes to the cart;
 * tapping the price and size scrolls to the size chooser.
 * Leading measure: phone add to cart per artwork viewer. Events: mm_buybox_*.
 */
(function () {
  const B = window.MM;
  const R = window.RL;
  if (!B || !R) return;

  function build() {
    if (!B.on('buybox') || !B.mobile() || !R.isPdp()) return;
    const actions = document.querySelector('.pdp-basic-info .pdp-actions');
    const sizes = document.querySelector('.pdp-basic-info .pdp-products');
    if (!actions) return;
    const nav = document.querySelector('bottom-nav');
    const bar = B.el(`
      <div class="rl-bb-sticky" aria-hidden="true">
        <button type="button" class="rl-bb-sticky-info" tabindex="-1"><span class="rl-bb-sticky-price"></span><span class="rl-bb-sticky-size"></span></button>
        <button type="button" class="rl-bb-sticky-atc" tabindex="-1">In den Warenkorb ${R.icon.arrow}</button>
      </div>`);
    document.body.appendChild(bar);
    const price = bar.querySelector('.rl-bb-sticky-price');
    const size = bar.querySelector('.rl-bb-sticky-size');
    const fill = () => {
      const ap = window.activeProduct;
      price.textContent = document.querySelector('.pdp-price-container .price')?.textContent.trim() || '';
      if (ap) size.textContent = `${B.cm(+ap.widthMm)} × ${B.cm(+ap.heightMm)} cm`;
      bar.style.bottom = (nav ? nav.getBoundingClientRect().height : 0) + 'px';
    };
    const show = on => {
      fill();
      bar.classList.toggle('is-on', on);
      bar.setAttribute('aria-hidden', String(!on));
      bar.querySelectorAll('button').forEach(b => { b.tabIndex = on ? 0 : -1; });
    };
    // visible whenever production's own button is not on screen, above or below
    new IntersectionObserver(([e]) => show(!e.isIntersecting), { rootMargin: '0px 0px -56px 0px' }).observe(actions);
    setInterval(fill, 800);

    bar.querySelector('.rl-bb-sticky-atc').addEventListener('click', () => {
      actions.querySelector('button')?.click();
      B.track('buybox_sticky_atc', { mm_scrolled: scrollY > 0 });
    });
    bar.querySelector('.rl-bb-sticky-info').addEventListener('click', () => {
      const header = document.querySelector('site-header')?.getBoundingClientRect().height || 60;
      window.scrollTo({ top: scrollY + (sizes || actions).getBoundingClientRect().top - header - 12, behavior: 'smooth' });
      B.track('buybox_sticky_size');
    });
    B.track('buybox_view');
  }

  B.ready(() => setTimeout(build, 250));
})();
