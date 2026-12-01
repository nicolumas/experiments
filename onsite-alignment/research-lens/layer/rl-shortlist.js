/* Idea 2 · Shortlist to decision (lens: Iyengar & Lepper, too much choice stops the purchase).
 * The wish list narrows to one: two saved works at a time, at true relative size on one wall, keep one;
 * winners meet each other later (a bracket), until one is left with its size and price on the cart button. Nothing is deleted from the list.
 * Today (?mm=none): the wish list as production renders it with works saved, including its AI Advisor banner.
 * With the idea, that banner's slot holds the entry line instead.
 * Demo: the saved works are the five configurations in MM.SEED (real buyer picks, captured 24 Nov).
 *   ?rl-open=duel | final   opens the flow (overview previews)
 * Leading measure: wish list visitors who add to cart within 7 days. Events: mm_shortlist_*.
 */
(function () {
  const B = window.MM;
  const R = window.RL;
  if (!B || !R || !R.isWishlist()) return;

  const works = () => B.SEED.map(w => ({ ...w, img: B.asset(w.framed || w.image), thumb: B.asset(w.thumb || w.image) }));
  const priceText = w => B.euro(w.price);

  // production's populated-list banner (wishlist page, Vue v-if items > 0), copied from the 1 Dec 2026 capture
  const ADVISOR = `
    <advisor-wishlist class="advisor-banner" data-advisor-variant="" data-placement="wishlist" data-standin="production markup, shown when the list has works">
      <div>
        <span class="advisor-mark"><svg aria-hidden="true" fill="none" height="15" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" viewBox="0 0 24 24" width="15"><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"></path><path d="M20 3v4"></path><path d="M22 5h-4"></path><path d="M4 17v2"></path><path d="M5 18H3"></path></svg> AI Advisor</span>
        <p class="advisor-banner-title">Welches soll es werden?</p>
        <p class="advisor-banner-text">Der AI Advisor hängt deine gemerkten Werke maßstabsgetreu an deine Wand, damit du sie nebeneinander vergleichen kannst.</p>
      </div>
      <div class="advisor-banner-action"><button class="btn advisor-compare" type="button">An meiner Wand vergleichen</button></div>
    </advisor-wishlist>`;

  function card(w, i) {
    const href = B.esc(B.restoreUrl(w));
    return `
      <article class="rl-card" style="--i:${i}">
        <a class="rl-card-art" href="${href}" tabindex="-1"><img src="${B.esc(w.thumb)}" alt="${B.esc(w.title)} von ${B.esc(w.artist)}" loading="lazy"></a>
        <a class="rl-card-title" href="${href}">${B.esc(w.title)}</a>
        <p class="rl-card-artist">${B.esc(w.artist)}</p>
        <p class="rl-card-meta">${B.esc(B.sizeText(w))}</p>
        <p class="rl-card-price">${priceText(w)}</p>
      </article>`;
  }

  function render() {
    const host = document.querySelector('.wishlist-container');
    if (!host) return;
    const list = works();
    const idea = B.on('shortlist');
    [...host.children].forEach(n => { if (n.tagName !== 'TEMPLATE') n.hidden = true; });
    const section = B.el(`
      <section class="rl-wl" data-standin="list rendered by the layer; production fills it from the visitor's saved works">
        <header class="rl-wl-head">
          <h1 class="rl-wl-h">Deine Wunschliste</h1>
          <p class="rl-wl-count">${list.length} Werke gemerkt</p>
        </header>
        <div class="rl-wl-slot"></div>
        <div class="rl-wl-grid">${list.map(card).join('')}</div>
      </section>`);
    host.appendChild(section);
    const slot = section.querySelector('.rl-wl-slot');
    if (!idea) { slot.innerHTML = ADVISOR; return; }
    slot.appendChild(B.el(`
      <div class="rl-wl-entry">
        <div class="rl-wl-entry-copy">
          <p class="rl-wl-entry-h">Schwer zu entscheiden?</p>
          <p class="rl-wl-entry-p">Je zwei Werke nebeneinander, an einer Wand, im selben Maßstab. Bis eins bleibt.</p>
        </div>
        <button type="button" class="btn btn-secondary rl-wl-entry-btn">Eins auswählen</button>
      </div>`));
    slot.querySelector('button').addEventListener('click', () => { B.track('shortlist_open'); duel(list); });
    B.track('shortlist_view', { mm_count: list.length });
    const open = R.qs.get('rl-open');
    if (open === 'duel') setTimeout(() => duel(list), 400);
    if (open === 'final') setTimeout(() => duel(list, list[2]), 400);
  }

  /* ---- the pick-one flow ---- */
  function duel(list, finalPick) {
    // A bracket, not "keep the winner and meet the next one": pairs meet, winners move to the back of the queue
    // and meet each other later (Besedeš et al. 2015: tournaments help; comparing each option with the current
    // favourite does not, because of status quo bias).
    let queue = list.slice();
    let done = 0;
    const rounds = list.length - 1;
    const dlg = B.el(`
      <dialog class="rl-duel" aria-labelledby="rl-duel-title">
        <header class="rl-duel-head">
          <div>
            <p class="rl-duel-step" aria-live="polite"></p>
            <h2 id="rl-duel-title" class="rl-duel-title">Welches bleibt?</h2>
          </div>
          <div class="rl-duel-progress" aria-hidden="true"></div>
          <button type="button" class="rl-duel-x" aria-label="Schließen">${R.icon.close}</button>
        </header>
        <div class="rl-duel-body"></div>
      </dialog>`);
    document.body.appendChild(dlg);
    const body = dlg.querySelector('.rl-duel-body');
    const step = dlg.querySelector('.rl-duel-step');
    const title = dlg.querySelector('.rl-duel-title');
    const progress = dlg.querySelector('.rl-duel-progress');
    progress.innerHTML = Array.from({ length: rounds }, () => '<i></i>').join('');
    const close = () => { dlg.close(); dlg.remove(); };
    dlg.querySelector('.rl-duel-x').addEventListener('click', close);
    dlg.addEventListener('cancel', e => { e.preventDefault(); close(); });
    // inside the overview's preview frames a modal would pull focus and scroll the overview; open it in place
    if (window.top !== window) { dlg.classList.add('rl-inframe'); dlg.setAttribute('open', ''); } else dlg.showModal();
    const swap = html => {
      body.classList.add('is-swapping');
      setTimeout(() => { body.innerHTML = html(); body.classList.remove('is-swapping'); wire(); }, body.childElementCount ? 160 : 0);
    };
    let wire = () => {};

    function pair() {
      const a = queue[0], b = queue[1];
      title.textContent = 'Welches bleibt?';
      step.textContent = `Vergleich ${done + 1} von ${rounds}`;
      progress.querySelectorAll('i').forEach((n, k) => n.classList.toggle('is-done', k < done));
      swap(() => `
        <div class="rl-wall" data-wall>
          ${[a, b].map((w, i) => `<button type="button" class="rl-wall-slot" data-i="${i}" aria-label="${B.esc(w.title)} behalten"><span class="rl-wall-work"><img src="${B.esc(w.img)}" alt=""></span></button>`).join('')}
          <span class="rl-wall-ruler"><i></i><b>1 m</b></span>
        </div>
        <div class="rl-duel-pair">
          ${[a, b].map((w, i) => `
            <div class="rl-duel-col">
              <p class="rl-card-title">${B.esc(w.title)}</p>
              <p class="rl-card-artist">${B.esc(w.artist)}</p>
              <p class="rl-card-meta">${B.esc(B.sizeText(w))} · ${priceText(w)}</p>
              <button type="button" class="btn btn-secondary rl-duel-keep" data-i="${i}">Behalten</button>
            </div>`).join('')}
        </div>
        <p class="rl-duel-note">Was du weglässt, bleibt auf deiner Wunschliste.</p>`);
      wire = () => {
        layoutWall(body.querySelector('[data-wall]'), [a, b]);
        body.querySelectorAll('[data-i]').forEach(btn => btn.addEventListener('click', () => {
          const kept = btn.dataset.i === '0' ? a : b;
          B.track('shortlist_keep', { mm_sku: kept.sku });
          queue = queue.slice(2).concat(kept);
          done += 1;
          if (queue.length > 1) pair(); else final(kept);
        }));
      };
    }

    function final(w) {
      step.textContent = `Nach ${rounds} Vergleichen`;
      title.textContent = 'Deine Wahl';
      progress.querySelectorAll('i').forEach(n => n.classList.add('is-done'));
      swap(() => `
        <div class="rl-final">
          <div class="rl-final-wall"><img src="${B.esc(w.img)}" alt="${B.esc(w.title)} von ${B.esc(w.artist)}"></div>
          <div class="rl-final-info">
            <p class="rl-card-artist">${B.esc(w.artist)}</p>
            <p class="rl-final-title">${B.esc(w.title)}</p>
            <p class="rl-final-config">${B.esc(B.configText(w))}</p>
            <p class="rl-final-price">${priceText(w)}</p>
            <button type="button" class="btn btn-primary rl-final-atc">In den Warenkorb</button>
            <div class="rl-final-links">
              <a class="rl-action" href="${B.esc(B.restoreUrl(w))}">Größe oder Rahmen ändern</a>
              <button type="button" class="rl-action rl-final-again">Noch einmal vergleichen</button>
            </div>
          </div>
        </div>`);
      wire = () => {
        const atc = body.querySelector('.rl-final-atc');
        atc.addEventListener('click', () => {
          if (atc.dataset.done) { R.go(R.CHECKOUT); return; }
          B.addToCart(w, 'shortlist');   // ABLYFT-GOAL: ATC
          atc.dataset.done = '1';
          atc.textContent = 'Zur Kasse';
          B.toast(`${w.title} liegt im Warenkorb`);
        });
        body.querySelector('.rl-final-again').addEventListener('click', () => { queue = list.slice(); done = 0; pair(); });
      };
      B.track('shortlist_final', { mm_sku: w.sku });
    }

    if (finalPick) final(finalPick); else pair();
  }

  /** Both works at one scale (outer size in mm), centred on one eye line, never cropped; ruler = 1 m at that scale. */
  function layoutWall(wall, pairWorks) {
    const place = () => {
      const W = wall.clientWidth, H = wall.clientHeight;
      if (!W || !H) return;
      const half = W / 2;
      const scale = Math.min((half * 0.78) / Math.max(pairWorks[0].w, pairWorks[1].w), (H * 0.66) / Math.max(pairWorks[0].h, pairWorks[1].h));
      wall.querySelectorAll('.rl-wall-work').forEach((el, i) => {
        el.style.width = Math.round(pairWorks[i].w * scale) + 'px';
        el.style.height = Math.round(pairWorks[i].h * scale) + 'px';
      });
      wall.querySelector('.rl-wall-ruler i').style.width = Math.round(1000 * scale) + 'px';
    };
    place();
    new ResizeObserver(place).observe(wall);
  }

  B.ready(() => setTimeout(render, 300));
})();
