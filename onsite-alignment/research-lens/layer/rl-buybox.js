/* Idea 1 · Phone buy box: move, don't add (lens: Baymard product page; Fogg, Lee & Turban on credibility).
 * Phones only. Nothing new is written: production's own price, shipping line, add to cart and trust row
 * move up under the title, the size chooser follows them, and the offer bar and demand labels leave the page.
 *   arm b (default): moved
 *   arm c: moved + a bone bar docked on the bottom nav once add to cart scrolls away (needs LM-12055)
 * Leading measure: phone add to cart per artwork viewer. Event: mm_buybox_view.
 */
(function () {
  const B = window.MM;
  const R = window.RL;
  if (!B || !R) return;

  function build() {
    if (!B.on('buybox') || !B.mobile() || !R.isPdp()) return;
    const info = document.querySelector('.pdp-basic-info');
    const actions = info && info.querySelector('.pdp-actions');
    if (!info || !actions) return;
    document.documentElement.classList.add('rl-bb');

    // the size and finish the price belongs to, now that the chooser sits below
    const picked = B.el(`<div class="rl-bb-picked"><span class="rl-bb-picked-text"></span><button type="button" class="rl-bb-change">Andere Größe</button></div>`);
    const priceBox = info.querySelector('.pdp-price-container');
    priceBox.after(picked);
    const text = picked.querySelector('.rl-bb-picked-text');
    const refresh = () => {
      const ap = window.activeProduct;
      if (!ap) return;
      text.textContent = [`${B.cm(+ap.widthMm)} × ${B.cm(+ap.heightMm)} cm`, ap.header].filter(Boolean).join(' · ');
    };
    refresh();
    setInterval(refresh, 700);
    picked.querySelector('.rl-bb-change').addEventListener('click', () => {
      const sizes = info.querySelector('.pdp-products');
      const header = document.querySelector('site-header')?.getBoundingClientRect().height || 60;
      window.scrollTo({ top: scrollY + sizes.getBoundingClientRect().top - header - 12, behavior: 'smooth' });
      B.track('buybox_change_size');
    });

    // production's shipping line and trust row, moved (the originals stay in the DOM, hidden)
    const ship = document.querySelector('.pdp-more-info');
    if (ship) {
      const line = B.el('<div class="rl-bb-ship"></div>');
      ship.querySelectorAll('.shipment-estimation, .shipment').forEach(n => line.appendChild(n.cloneNode(true)));
      picked.after(line);
    }
    const trust = document.querySelector('.trust-elements-holder');
    if (trust) {
      const copy = trust.cloneNode(true);
      copy.classList.add('rl-bb-trust');
      actions.after(copy);
    }
    B.track('buybox_view', { mm_arm: B.arm() || 'b' });

    if (B.arm() === 'c') stickyBar(actions);
  }

  function stickyBar(actions) {
    const nav = document.querySelector('bottom-nav');
    const bar = B.el(`<div class="rl-bb-sticky" aria-hidden="true"><span class="rl-bb-sticky-text"></span><button type="button" class="rl-bb-sticky-atc" tabindex="-1">In den Warenkorb ${R.icon.arrow}</button></div>`);
    document.body.appendChild(bar);
    const label = bar.querySelector('.rl-bb-sticky-text');
    const place = () => { bar.style.bottom = (nav ? nav.getBoundingClientRect().height : 0) + 'px'; };
    const fill = () => {
      const ap = window.activeProduct;
      if (ap) label.textContent = `${document.querySelector('.pdp-price-container .price')?.textContent.trim() || ''} · ${B.cm(+ap.widthMm)} × ${B.cm(+ap.heightMm)} cm`;
    };
    new IntersectionObserver(([e]) => {
      const show = !e.isIntersecting && e.boundingClientRect.top < 0;
      place(); fill();
      bar.classList.toggle('is-on', show);
      bar.setAttribute('aria-hidden', String(!show));
      bar.querySelector('button').tabIndex = show ? 0 : -1;
    }).observe(actions);
    bar.querySelector('button').addEventListener('click', () => {
      actions.querySelector('button')?.click();
      B.track('buybox_sticky_atc');
    });
  }

  B.ready(() => setTimeout(build, 250));
})();
