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

  function card(w) {
    return `
      <article class="rl-wl-card">
        <a class="rl-wl-art" href="${B.esc(B.restoreUrl(w))}"><img src="${B.esc(w.thumb)}" alt="${B.esc(w.title)} von ${B.esc(w.artist)}" loading="lazy"></a>
        <div class="rl-wl-info">
          <a class="rl-wl-title" href="${B.esc(B.restoreUrl(w))}">${B.esc(w.title)}</a>
          <span class="rl-wl-artist">${B.esc(w.artist)}</span>
          <span class="rl-wl-meta">${B.esc(B.sizeText(w))} · ${priceText(w)}</span>
        </div>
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
        <h1 class="title">Deine Wunschliste</h1>
        <p class="rl-wl-count">${list.length} Werke</p>
        <div class="rl-wl-slot"></div>
        <div class="rl-wl-grid">${list.map(card).join('')}</div>
      </section>`);
    host.appendChild(section);
    const slot = section.querySelector('.rl-wl-slot');
    if (!idea) { slot.innerHTML = ADVISOR; return; }
    slot.appendChild(B.el(`
      <div class="rl-wl-entry">
        <span class="rl-wl-entry-text">Schwer zu entscheiden?</span>
        <button type="button" class="rl-wl-entry-btn">Eins auswählen ${R.icon.arrow}</button>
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
        <div class="rl-duel-inner">
          <header class="rl-duel-head">
            <p class="rl-duel-step" aria-live="polite"></p>
            <h2 id="rl-duel-title" class="rl-duel-title">Welches bleibt?</h2>
            <button type="button" class="rl-duel-x" aria-label="Schließen">${R.icon.close}</button>
          </header>
          <div class="rl-duel-body"></div>
        </div>
      </dialog>`);
    document.body.appendChild(dlg);
    const body = dlg.querySelector('.rl-duel-body');
    const step = dlg.querySelector('.rl-duel-step');
    const title = dlg.querySelector('.rl-duel-title');
    const close = () => { dlg.close(); dlg.remove(); };
    dlg.querySelector('.rl-duel-x').addEventListener('click', close);
    dlg.addEventListener('cancel', e => { e.preventDefault(); close(); });
    dlg.showModal();

    function pair() {
      const a = queue[0], b = queue[1];
      title.textContent = 'Welches bleibt?';
      step.textContent = `Vergleich ${done + 1} von ${rounds}`;
      body.innerHTML = `
        <div class="rl-wall" data-wall>
          ${[a, b].map((w, i) => `<figure class="rl-wall-work" data-i="${i}"><img src="${B.esc(w.img)}" alt="${B.esc(w.title)}"></figure>`).join('')}
          <span class="rl-wall-scale">Gleicher Maßstab</span>
        </div>
        <div class="rl-duel-pair">
          ${[a, b].map((w, i) => `
            <div class="rl-duel-col">
              <p class="rl-duel-name">${B.esc(w.title)}</p>
              <p class="rl-duel-artist">${B.esc(w.artist)}</p>
              <p class="rl-duel-meta">${B.esc(B.sizeText(w))} · ${priceText(w)}</p>
              <button type="button" class="rl-duel-keep" data-i="${i}">Behalten</button>
            </div>`).join('')}
        </div>
        <p class="rl-duel-note">Was du hier weglässt, bleibt auf deiner Wunschliste.</p>`;
      layoutWall(body.querySelector('[data-wall]'), [a, b]);
      body.querySelectorAll('.rl-duel-keep').forEach(btn => btn.addEventListener('click', () => {
        const kept = btn.dataset.i === '0' ? a : b;
        B.track('shortlist_keep', { mm_sku: kept.sku });
        queue = queue.slice(2).concat(kept);
        done += 1;
        if (queue.length > 1) pair(); else final(kept);
      }));
    }

    function final(w) {
      step.textContent = 'Deine Wahl';
      title.textContent = w.title;
      body.innerHTML = `
        <div class="rl-final">
          <figure class="rl-final-art"><img src="${B.esc(w.img)}" alt="${B.esc(w.title)} von ${B.esc(w.artist)}"></figure>
          <div class="rl-final-info">
            <p class="rl-duel-artist">${B.esc(w.artist)}</p>
            <p class="rl-final-config">${B.esc(B.configText(w))}</p>
            <button type="button" class="rl-final-atc">${B.esc(B.sizeText(w))} · ${priceText(w)} · In den Warenkorb</button>
            <a class="rl-final-link" href="${B.esc(B.restoreUrl(w))}">Größe oder Rahmen ändern</a>
            <button type="button" class="rl-final-again">Noch einmal vergleichen</button>
          </div>
        </div>`;
      const atc = body.querySelector('.rl-final-atc');
      atc.addEventListener('click', () => {
        if (atc.dataset.done) { R.go(R.CHECKOUT); return; }
        B.addToCart(w, 'shortlist');   // ABLYFT-GOAL: ATC
        atc.dataset.done = '1';
        atc.textContent = 'Im Warenkorb · Zur Kasse';
      });
      body.querySelector('.rl-final-again').addEventListener('click', () => { queue = list.slice(); done = 0; pair(); });
      B.track('shortlist_final', { mm_sku: w.sku });
    }

    if (finalPick) final(finalPick); else pair();
  }

  /** Both works at one scale (outer size in mm), standing on one line, never cropped. */
  function layoutWall(wall, pairWorks) {
    const place = () => {
      const W = wall.clientWidth, H = wall.clientHeight;
      if (!W || !H) return;
      const gap = 0.12;   // of the wall width
      const totalMm = pairWorks[0].w + pairWorks[1].w;
      const tallMm = Math.max(pairWorks[0].h, pairWorks[1].h);
      const scale = Math.min((W * (1 - gap) * 0.86) / totalMm, (H * 0.72) / tallMm);
      wall.querySelectorAll('.rl-wall-work').forEach((fig, i) => {
        fig.style.width = Math.round(pairWorks[i].w * scale) + 'px';
        fig.style.height = Math.round(pairWorks[i].h * scale) + 'px';
      });
    };
    place();
    new ResizeObserver(place).observe(wall);
  }

  B.ready(() => setTimeout(render, 300));
})();
