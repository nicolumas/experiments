/* Adaptive layer: the artwork page answers the mode (spec 6.4.1 and 6.4.3), with production's own module.
 * Nothing is added inside or around the buy box except one quiet line for returning visitors.
 * Below the fold, next to production's "Weitere Werke von …", one carousel in production's markup:
 *   returning or comparing  "Zuletzt angesehen": their works in the size and frame they chose
 *   exploring               "In diese Richtung": works close to this one and to their taste
 *   new or decided          nothing; the page stays as today
 */
(function () {
  const B = window.MM;
  const AL = window.AL;
  if (!B || !AL) return;

  function similar() {
    const here = AL.catalogueFor(B.path());
    const int = AL.interests();
    const seen = new Set(B.recent().map(w => w.url));
    const ht = new Set(here?.topic || []);
    const hc = new Set((here?.colors || []).filter(c => c !== 'colorful'));
    return AL.CAT.filter(w => w.url !== B.path() && !seen.has(w.url) && w.image && (!here || w.artist !== here.artist))
      .map(w => {
        let s = 0;
        w.topic.forEach(t => { if (ht.has(t)) s += 1; s += (int.tp[t] || 0) / 100; });
        w.colors.forEach(c => { if (hc.has(c)) s += 0.5; s += (int.co[c] || 0) / 200; });
        s += (int.ar[w.artist] || 0) / 100;
        return { w, s };
      })
      .filter(x => x.s > 0.9)
      .sort((a, b) => b.s - a.s)
      .slice(0, 10)
      .map(x => x.w);
  }

  // production's carousel item, filled with our work
  function item(href, img, title, line) {
    return `<div class="item"><a href="${B.esc(href)}">
      <picture class="image-container"><img alt="${B.esc(title)}" src="${B.esc(img)}" style="aspect-ratio: 1" onload="this.style.aspectRatio = this.naturalWidth / this.naturalHeight"></picture>
      <div class="artwork-container"><div><p class="artwork">${B.esc(title)}</p><p class="motive-group">${B.esc(line)}</p></div></div>
    </a></div>`;
  }

  function carousel() {
    const m = AL.mode();
    const mine = B.recent().filter(w => w.url !== B.path());
    let heading;
    let items;
    if ((AL.returning() || m === 'evaluating') && mine.length) {
      heading = 'Zuletzt angesehen';
      items = mine.map(w => item(B.restoreUrl(w), B.asset(w.thumb || w.image), w.title, `${B.sizeText(w)} · ${B.euro(w.price)}`));
    } else if (m === 'exploring') {
      const works = similar();
      if (works.length < 4) return null;
      heading = 'In diese Richtung';
      items = works.map(w => item(w.url, w.image, w.title, w.artist));
    } else return null;
    return B.el(`<section class="recommendations other-works container al-rec">
      <div class="like-h2">${heading}</div>
      <div aria-label="${heading}" class="product-carousel" role="region" style="white-space: nowrap; overflow-x: auto; width: 100%;" tabindex="0">${items.join('')}</div>
    </section>`);
  }

  function wayBack(rec) {
    if (!rec || !AL.returning()) return null;
    const mine = B.recent().filter(w => w.url !== B.path());
    if (!mine.length) return null;
    const rest = mine.length - 1;
    const a = B.el(`<a class="al-wayback" href="#al-rec">Zuletzt angesehen: ${B.esc(mine[0].title)}${rest ? ` und ${rest} ${rest === 1 ? 'weiteres Werk' : 'weitere'}` : ''}</a>`);
    a.addEventListener('click', e => {
      e.preventDefault();
      const target = document.getElementById('al-rec');
      const header = document.querySelector('site-header')?.getBoundingClientRect().height || 60;
      window.scrollTo({ top: scrollY + target.getBoundingClientRect().top - header - 16, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      B.track('al_resume_select', { al_placement: 'pdp_wayback' });
    });
    return a;
  }

  function render() {
    document.querySelectorAll('.al-rec, .al-rec-divider, .al-wayback').forEach(n => n.remove());
    const anchor = document.querySelector('.pdp-content section.other-works');
    if (anchor && AL.ideaOn('rec')) {
      const rec = carousel();
      if (rec) {
        rec.id = 'al-rec';
        anchor.parentNode.insertBefore(rec, anchor);
        anchor.parentNode.insertBefore(B.el('<hr class="divider al-rec-divider">'), anchor);
        const back = wayBack(rec);
        const meta = document.querySelector('.pdp-container .pdp-more-info');
        if (back && meta) meta.appendChild(back);
        B.track('al_pdp_view', { al_kind: rec.querySelector('.like-h2').textContent });
      }
    }
    document.dispatchEvent(new CustomEvent('al-slots-change'));
  }

  let lastKey = '';
  const key = () => [AL.mode(), AL.returning()].join('.');
  B.ready(() => setTimeout(() => { lastKey = key(); render(); }, 900));
  document.addEventListener('al-mode-change', () => { if (key() !== lastKey) { lastKey = key(); render(); } });
})();
