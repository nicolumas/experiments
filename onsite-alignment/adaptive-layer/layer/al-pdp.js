/* Adaptive layer: the artwork page answers the mode (spec 6.4.3), below the buy box, never inside it.
 *   exploring   "In diese Richtung": works close to this one and to what the visitor leans towards
 *   evaluating  the works they keep coming back to, side by side at true relative size, plus the room view
 *   decided/new nothing extra
 * Phones also get the way back to "Deine Werke" for returning visitors (spec 6.4.1).
 */
(function () {
  const B = window.MM;
  const AL = window.AL;
  if (!B || !AL) return;

  const fromCents = c => (c ? 'ab ' + B.euro(c) : '');

  function similar(here) {
    const int = AL.interests();
    const seen = new Set(B.recent().map(w => w.url));
    const ht = new Set(here?.topic || []);
    const hc = new Set((here?.colors || []).filter(c => c !== 'colorful'));
    return AL.CAT.filter(w => w.url !== B.path() && !seen.has(w.url) && w.image)
      .map(w => {
        let s = 0;
        if (here && w.artist === here.artist) s += 1.2;
        w.topic.forEach(t => { if (ht.has(t)) s += 1; s += (int.tp[t] || 0) / 100; });
        w.colors.forEach(c => { if (hc.has(c)) s += 0.5; s += (int.co[c] || 0) / 200; });
        s += (int.ar[w.artist] || 0) / 100;
        return { w, s };
      })
      .filter(x => x.s > 0.9)
      .sort((a, b) => b.s - a.s)
      .slice(0, 6)
      .map(x => x.w);
  }

  function exploringBlock() {
    const here = AL.catalogueFor(B.path());
    const works = similar(here);
    if (works.length < 4) return null;
    return B.el(`<section class="al-pdp al-pdp-similar" aria-label="In diese Richtung">
      <p class="al-pdp-eyebrow">In diese Richtung</p>
      <ul class="al-pdp-grid">${works.map(w => `<li><a href="${B.esc(w.url)}">
        <span class="al-pdp-img"><img src="${B.esc(w.image)}" alt="" loading="lazy"></span>
        <span class="al-pdp-title">${B.esc(w.title)}</span><span class="al-pdp-artist">${B.esc(w.artist)}</span>
        <span class="al-pdp-price">${B.esc(fromCents(w.price))}</span></a></li>`).join('')}</ul>
    </section>`);
  }

  function evaluatingBlock() {
    const here = B.currentConfig();
    if (!here) return null;
    const v = AL.views();
    const others = B.recent().filter(w => w.abstractId !== here.abstractId).sort((a, b) => (v[b.abstractId]?.n || 0) - (v[a.abstractId]?.n || 0)).slice(0, 2);
    if (!others.length) return null;
    const set = [here, ...others];
    const maxW = Math.max(...set.map(w => w.w || 0)) || 1;
    const roomBtn = document.querySelector('.pdp-container use[href="#room"]')?.closest('button, a');
    return B.el(`<section class="al-pdp al-pdp-compare" aria-label="Deine Auswahl im Vergleich">
      <p class="al-pdp-eyebrow">Deine Auswahl im Vergleich</p>
      <p class="al-pdp-sub">In den Größen, die du gewählt hast, maßstabsgetreu zueinander.</p>
      <ul class="al-pdp-compare-row">${set.map((w, i) => `<li style="--al-w:${Math.max(28, Math.round((w.w || maxW) / maxW * 100))}%">
        <a href="${B.esc(i === 0 ? '#' : B.restoreUrl(w))}" ${i === 0 ? 'aria-current="page"' : ''}>
          <span class="al-pdp-img"><img src="${B.esc(B.asset(w.thumb || w.image))}" alt=""></span>
          <span class="al-pdp-title">${B.esc(w.title)}</span>
          <span class="al-pdp-artist">${B.esc(B.sizeText(w))}</span>
          <span class="al-pdp-price">${B.esc(B.euro(w.price))}</span></a></li>`).join('')}</ul>
      ${roomBtn ? '<button type="button" class="al-pdp-room mm-textlink">In deinem Raum ansehen</button>' : ''}
    </section>`);
  }

  function worksEntry() {
    if (!B.mobile() || !AL.returning()) return null;
    const n = B.recent().filter(w => w.url !== B.path()).length;
    if (!n) return null;
    const thumbs = B.recent().filter(w => w.url !== B.path()).slice(0, 3);
    const btn = B.el(`<button type="button" class="al-pdp-works">
      <span class="mm-works-thumbs">${thumbs.map(w => `<img src="${B.esc(B.asset(w.thumb || w.image))}" alt="">`).join('')}</span>
      <span class="al-pdp-works-text"><strong>Deine Werke</strong><span>${n} ${n === 1 ? 'Werk' : 'Werke'} in deiner Größe und Rahmung</span></span>
      <span aria-hidden="true">→</span></button>`);
    btn.addEventListener('click', () => B.openWorks && B.openWorks('pdp'));
    return btn;
  }

  function render() {
    document.querySelectorAll('.al-pdp, .al-pdp-works').forEach(n => n.remove());
    const anchor = document.querySelector('.pdp-container .pdp-more-info');
    if (!anchor || !AL.adaptive()) { document.dispatchEvent(new CustomEvent('al-slots-change')); return; }
    const parts = [];
    const entry = worksEntry();
    if (entry) parts.push(entry);
    const m = AL.mode();
    const block = m === 'exploring' ? exploringBlock() : m === 'evaluating' ? evaluatingBlock() : null;
    if (block) parts.push(block);
    let after = anchor;
    parts.forEach(p => { after.insertAdjacentElement('afterend', p); after = p; });
    const room = document.querySelector('.al-pdp-room');
    if (room) room.addEventListener('click', () => document.querySelector('.pdp-container use[href="#room"]')?.closest('button, a')?.click());
    if (block) B.track('al_pdp_view', { al_kind: m });
    document.dispatchEvent(new CustomEvent('al-slots-change'));
  }

  let lastMode = '';
  function maybeRender() { const m = AL.mode(); if (m !== lastMode) { lastMode = m; render(); } }
  B.ready(() => setTimeout(() => { lastMode = AL.mode(); render(); }, 1000));
  document.addEventListener('al-mode-change', maybeRender);
})();
