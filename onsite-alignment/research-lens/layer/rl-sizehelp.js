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
  const WALL_HEIGHT_CM = 250;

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

  function panel(products) {
    const el = B.el(`
      <div class="rl-sh" role="region" aria-label="Hilfe bei der Größe">
        <form class="rl-sh-ask" novalidate>
          <label class="rl-sh-q" for="rl-sh-wall">Wie breit ist die Wand, an die es soll?</label>
          <div class="rl-sh-row">
            <input id="rl-sh-wall" class="rl-sh-input" type="number" inputmode="numeric" min="60" max="1200" placeholder="240" aria-describedby="rl-sh-unit">
            <span id="rl-sh-unit" class="rl-sh-unit">cm</span>
            <button type="submit" class="rl-sh-go">Größe vorschlagen</button>
          </div>
          <button type="button" class="rl-sh-no">Nein danke</button>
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
    const share = Math.round((wCm / wallCm) * 100);
    const price = document.querySelector('.pdp-price-container .price')?.textContent.trim() || pick.price;
    answer.innerHTML = `
      <p class="rl-sh-result">Für eine ${wallCm} cm breite Wand: <b>${B.cm(pick.w)} × ${B.cm(pick.h)} cm</b></p>
      <div class="rl-sh-wall" style="aspect-ratio:${wallCm} / ${WALL_HEIGHT_CM * 0.62}" data-standin="proportional drawing; eye height assumed at 150 cm">
        <span class="rl-sh-work" style="width:${(wCm / wallCm) * 100}%;aspect-ratio:${wCm} / ${hCm}"></span>
        <span class="rl-sh-dim">${wallCm} cm</span>
      </div>
      <p class="rl-sh-note">Etwa ${share}% der Wandbreite. Ausgewählt: ${B.cm(pick.w)} × ${B.cm(pick.h)} cm${price ? ' · ' + B.esc(price) : ''}</p>
      <button type="button" class="rl-sh-again">Andere Wandbreite</button>`;
    form.hidden = true;
    answer.hidden = false;
    answer.querySelector('.rl-sh-again').addEventListener('click', () => { answer.hidden = true; form.hidden = false; form.querySelector('input').focus(); });
  }

  B.ready(() => setTimeout(build, 300));
})();
