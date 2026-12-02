/* Idea 4 · Help when someone is stuck (lens: AI for UX, Stige et al.: help at the moment of need).
 * After three size changes on one work, one question opens inside the buy box, under the sizes:
 * how wide is the wall? The answer selects a size with production's own size button, so price and add to cart
 * follow, and a small drawing shows the work on that wall at true proportion. Nothing over the art, no modal,
 * dismissible for the visit.
 * The sizing rule (at most about 60% of the wall width and 140 cm high) is a stand-in for the galleries' own rule.
 *   ?rl-stuck=1   opens it at once, ?rl-wall=<cm> also answers it (overview previews)
 * Leading measure: add to cart among visitors with 3+ size changes. Events: mm_sizehelp_*.
 */
(function () {
  const B = window.MM;
  const R = window.RL;
  if (!B || !R) return;
  const RATIO = 0.6;          // of the wall width
  const MAX_HEIGHT_CM = 140;  // above a sofa or sideboard, under a 250 cm ceiling
  const WALL_HEIGHT_CM = 160;   // the band of wall drawn, 70 to 230 cm
  const DRAWING_MAX_PX = 200;   // keeps price and add to cart near the answer

  function sizes() {
    const seen = new Map();
    document.querySelectorAll('.pdp-products .sizes .size').forEach(b => {
      const w = +b.dataset.widthMm, h = +b.dataset.heightMm;
      if (w && !seen.has(w)) seen.set(w, { w, h, btn: b, price: b.dataset.price || '' });
    });
    return [...seen.values()].sort((a, b) => a.w - b.w);
  }

  function build() {
    if (!B.on('sizehelp') || !R.isPdp() || B.session.get('rl-sizehelp-off')) return;
    const products = document.querySelector('.pdp-products');
    if (!products || sizes().length < 2) return;
    let changes = 0, last = null, shown = false;
    const open = () => {
      if (shown) return;
      shown = true;
      const el = panel(products);
      products.after(el);
      placeInGrid(products.parentElement, el);
      B.track('sizehelp_view', { mm_changes: changes });
      const wall = R.qs.get('rl-wall');   // overview previews: answer straight away
      if (wall) { el.querySelector('#rl-sh-wall').value = wall; setTimeout(() => el.querySelector('form').requestSubmit(), 300); }
    };
    products.addEventListener('click', e => {
      const b = e.target.closest('.size');
      if (!b || b.dataset.rlOwn) return;
      const key = b.dataset.widthMm;
      if (key !== last) { changes += last === null ? 0 : 1; last = key; }
      if (changes >= 3) open();
    });
    last = document.querySelector('.pdp-products .size.active')?.dataset.widthMm || null;
    if (R.qs.has('rl-stuck')) setTimeout(open, 600);
  }

  // The desktop buy box is a grid of named areas; a new child would fall into an empty area near the top,
  // so the panel gets its own row straight under the sizes.
  function placeInGrid(box, el) {
    const areas = getComputedStyle(box).gridTemplateAreas;
    if (!areas.includes('"products"')) return;
    box.style.gridTemplateAreas = areas.replace('"products"', '"products" "rl-sizehelp"');
    el.style.gridArea = 'rl-sizehelp';
  }

  function panel(products) {
    const el = B.el(`
      <div class="rl-sh" role="region" aria-label="Hilfe bei der Größe">
        <form class="rl-sh-ask" novalidate>
          <p class="rl-sh-q" id="rl-sh-q">Wie breit ist die Wand, an die es soll?</p>
          <p class="rl-sh-sub">Wir wählen die Größe, die dort am besten wirkt.</p>
          <div class="rl-sh-row">
            <div class="rl-sh-field">
              <label class="sr-only" for="rl-sh-wall">Wandbreite in cm</label>
              <div class="rl-sh-input-wrap"><input id="rl-sh-wall" class="rl-sh-input" type="number" inputmode="numeric" min="60" max="1200" placeholder="240" aria-describedby="rl-sh-q"><i class="rl-sh-unit">cm</i></div>
            </div>
            <button type="submit" class="btn btn-secondary rl-sh-go">Vorschlagen</button>
          </div>
          <button type="button" class="rl-action rl-sh-no">Nein danke</button>
        </form>
        <div class="rl-sh-answer" hidden aria-live="polite"></div>
      </div>`);
    const form = el.querySelector('form');
    const answer = el.querySelector('.rl-sh-answer');
    el.querySelector('.rl-sh-no').addEventListener('click', () => {
      B.session.set('rl-sizehelp-off', '1');
      B.track('sizehelp_dismiss');
      el.remove();
    });
    form.addEventListener('submit', e => {
      e.preventDefault();
      const wallCm = parseInt(el.querySelector('#rl-sh-wall').value || el.querySelector('#rl-sh-wall').placeholder, 10);
      if (!wallCm || wallCm < 60) { el.querySelector('#rl-sh-wall').focus(); return; }
      const list = sizes();
      const fit = list.filter(s => s.w / 10 <= wallCm * RATIO && s.h / 10 <= MAX_HEIGHT_CM);
      const pick = fit.length ? fit[fit.length - 1] : list[0];
      pick.btn.dataset.rlOwn = '1';
      pick.btn.click();
      delete pick.btn.dataset.rlOwn;
      B.track('sizehelp_suggest', { mm_wall_cm: wallCm, mm_width_mm: pick.w });
      setTimeout(() => show(answer, form, wallCm, pick), 350);
    });
    return el;
  }

  function show(answer, form, wallCm, pick) {
    const wCm = pick.w / 10, hCm = pick.h / 10;
    const price = document.querySelector('.pdp-price-container .price')?.textContent.trim() || pick.price;
    const c = B.currentConfig() || {};
    const img = B.asset(c.framed || c.image || c.thumb || '');
    // a 160 cm band of the wall (70 to 230 cm), the work centred at 150 cm eye height, all at one scale
    const band = Math.max(WALL_HEIGHT_CM, hCm + 20);
    const top = Math.max(0, ((230 - 150) - hCm / 2) / band * 100);
    answer.innerHTML = `
      <p class="rl-sh-q">Für ${wallCm} cm Wand: ${B.sizeText(pick)}</p>
      <figure class="rl-sh-wall" style="aspect-ratio:${wallCm} / ${band};max-width:${Math.round(DRAWING_MAX_PX * wallCm / band)}px" data-standin="proportional drawing of a wall band 70 to 230 cm; eye height 150 cm">
        <img class="rl-sh-work" src="${B.esc(img)}" alt="" style="width:${(wCm / wallCm) * 100}%;height:${(hCm / band) * 100}%;top:${top}%">
        <figcaption class="rl-ruler rl-sh-dim"><i></i><b>${wallCm} cm</b></figcaption>
      </figure>
      <p class="rl-sh-note">In der Größenwahl ausgewählt${price ? ', ' + B.esc(price) : ''}.</p>
      <button type="button" class="rl-action rl-sh-again">Andere Wandbreite</button>`;
    form.hidden = true;
    answer.hidden = false;
    answer.querySelector('.rl-sh-again').addEventListener('click', () => { answer.hidden = true; form.hidden = false; form.querySelector('input').focus(); });
  }

  B.ready(() => setTimeout(build, 300));
})();
