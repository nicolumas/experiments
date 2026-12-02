/* Idea 3 · Galerielicht.
 * When a visitor is clearly deciding (back on this work a third time, or they changed size or frame), the page
 * turns the lights to the work: the stage becomes a lit gallery wall and the work lifts off it, while the campaign
 * box, ratings, social proof and thumbnails step back. Price, sizes and add to cart stay exactly where they are.
 * One quiet control brings the normal page back; once left, it stays off for this work in this visit.
 * Demo: ?al-light=1 switches it on for the page.
 */
(function () {
  const B = window.MM;
  const AL = window.AL;
  if (!B || !AL) return;
  const qs = new URLSearchParams(location.search);

  function deciding() {
    const c = B.currentConfig();
    if (!c) return false;
    if (qs.get('al-light') === '1') return true;
    const v = AL.views()[c.abstractId];
    return AL.mode() === 'evaluating' && !!v && (v.n >= 3 || v.cfg);
  }

  function on() {
    const html = document.documentElement;
    if (html.classList.contains('al-gallery')) return;
    const c = B.currentConfig();
    if (!AL.ideaOn('light') || !c || B.session.get('al-light-off-' + c.abstractId) || !deciding()) return;
    html.classList.add('al-gallery');
    // production's own links that aren't part of the decision (similar works, about this work) step out too
    document.querySelectorAll('.pdp-container a, .pdp-container button').forEach(el => {
      if (/^\s*Ähnliche Werke\s*$/i.test(el.textContent || '')) (el.closest('.similar-works, [class*=similar]') || el).classList.add('al-quiet');
    });
    // the control sits on the lit stage itself: desktop image wall, phone artwork slide
    const stage = document.querySelector('.pdp-preview-desktop .image-wrapper') || document.querySelector('.pdp-mobile-preview-container .artwork-stage');
    if (stage && !document.querySelector('.al-gallery-exit')) {
      const exit = B.el('<button type="button" class="al-gallery-exit">Normal view</button>');
      exit.addEventListener('click', e => {
        e.stopPropagation();
        html.classList.remove('al-gallery');
        document.querySelectorAll('.al-quiet').forEach(n => n.classList.remove('al-quiet'));
        B.session.set('al-light-off-' + c.abstractId, '1');
        exit.remove();
        B.track('al_light_exit', {});
        document.dispatchEvent(new CustomEvent('al-slots-change'));
      });
      stage.appendChild(exit);
    }
    B.track('al_light_on', { mm_sku: c.sku });
    document.dispatchEvent(new CustomEvent('al-slots-change'));
  }

  // wait for the view to be counted, then decide; size or frame changes can switch it on later
  B.ready(() => setTimeout(on, 400));
  document.addEventListener('al-mode-change', () => setTimeout(on, 50));
  setInterval(on, 1500);
})();
