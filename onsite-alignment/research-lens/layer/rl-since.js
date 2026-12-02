/* Idea 5 · Seit deinem letzten Besuch (lens: Hassenzahl, the stimulation side of UX).
 * A returning visitor sees what is new from the artists they looked at last time.
 *   homepage: one slim row above the stage (the adaptive layer's slot), only when something is new
 *   artist page: the new works first, in a short row above the grid; in the grid below they are labelled "Neu für dich"
 * Demo data: the visitor's earlier visit is MM.SEED (Isabelle Menin among the works); "new" are Menin's four
 * editions published in 2026, read from the artist page captured on 1 Dec 2026. Production would compare the
 * release date with the last visit (lm_profile), and show nothing when nothing is new.
 *   ?rl-returning=1   seeds the earlier visit (overview previews); the overview's "today" frames use ?mm=none
 * Leading measure: returning visitors who open a product page. Events: mm_since_*.
 */
(function () {
  const B = window.MM;
  const R = window.RL;
  if (!B || !R) return;

  const ARTIST = { name: 'Isabelle Menin', url: '/artist/isabelle_menin/' };
  const NEW = [
    { id: '6783451', title: 'I must be dreaming', url: '/pictures/isabelle_menin/i_must_be_dreaming/', price: 419000, img: 'ime208' },
    { id: '6760844', title: 'Underwater Love 03', url: '/pictures/isabelle_menin/underwater_love_03/', price: 95000, img: 'ime191' },
    { id: '6783435', title: 'Moments enchantés', url: '/pictures/isabelle_menin/moments_enchantes/', price: 529000, img: 'ime192' },
    { id: '6760836', title: 'Underwater Love 01', url: '/pictures/isabelle_menin/underwater_love_01/', price: 95000, img: 'ime183' },
  ];
  const src = (code, size) => (window.aaStatic ? 'https://img.lumas.com/' : '/img_lumas_com/') + `showimg_${code}_${size}.jpg`;
  const from = cents => 'ab ' + B.euro(cents);
  const THUMBS = [NEW[1], NEW[0], NEW[2]];   // a single work leads: on a phone only the first shows

  if (R.qs.has('rl-returning') && !B.earlierWorks().length) B.seedHistory();
  const returning = () => B.earlierWorks().some(w => w.artist === ARTIST.name);

  function home() {
    if (B.path() !== '/' || !B.on('since') || !returning() || B.session.get('rl-since-hidden')) return;
    const host = document.querySelector('main .container-fluid') || document.querySelector('main');
    if (!host) return;
    const href = ARTIST.url + '?rl-new=1';
    const row = B.el(`
      <section class="rl-since" aria-label="Seit deinem letzten Besuch">
        <div class="container rl-since-inner">
          <a class="rl-since-link" href="${href}">
            <span class="rl-since-thumbs">${THUMBS.map(w => `<img src="${src(w.img, 'search')}" alt="">`).join('')}</span>
            <span class="rl-since-text">
              <span class="rl-since-title">Neu von ${ARTIST.name}</span>
              <span class="rl-card-meta">${NEW.length} Werke seit deinem letzten Besuch</span>
            </span>
            <span class="rl-action rl-since-go">Ansehen</span>
          </a>
          <button type="button" class="rl-since-x" aria-label="Ausblenden">${R.icon.close}</button>
        </div>
      </section>`);
    host.insertBefore(row, host.firstElementChild);
    row.querySelector('.rl-since-x').addEventListener('click', () => { B.session.set('rl-since-hidden', '1'); row.remove(); });
    row.querySelector('.rl-since-link').addEventListener('click', () => B.track('since_select', { mm_placement: 'home' }));
    B.track('since_view', { mm_placement: 'home', mm_count: NEW.length });
  }

  function artist() {
    if (B.path() !== ARTIST.url || !B.on('since') || !(returning() || R.qs.has('rl-new'))) return;
    const grid = document.querySelector('product-card')?.closest('section, .row, .container, div[class*="grid"]');
    const anchor = grid || document.querySelector('main');
    if (!anchor) return;
    const strip = B.el(`
      <section class="rl-since-strip" aria-labelledby="rl-since-h">
        <h2 class="rl-since-h" id="rl-since-h">Neu seit deinem letzten Besuch</h2>
        <div class="rl-since-grid">${NEW.map((w, i) => `
          <article class="rl-card" style="--i:${i}">
            <a class="rl-card-art" href="${w.url}" tabindex="-1"><img src="${src(w.img, 'desktop')}" alt="${B.esc(w.title)} von ${ARTIST.name}" loading="lazy"></a>
            <a class="rl-card-title" href="${w.url}">${B.esc(w.title)}</a>
            <p class="rl-card-artist">${ARTIST.name}</p>
            <p class="rl-card-price">${from(w.price)}</p>
          </article>`).join('')}</div>
      </section>`);
    anchor.parentElement.insertBefore(strip, anchor);
    // the same works further down the grid get the label too
    document.querySelectorAll('product-card').forEach(card => {
      const url = card.getAttribute('data-product-url');
      if (NEW.some(w => w.url === url)) card.querySelector('.status span, .status')?.replaceChildren(document.createTextNode('Neu für dich'));
    });
    B.track('since_view', { mm_placement: 'artist', mm_count: NEW.length });
  }

  B.ready(() => setTimeout(() => { home(); artist(); }, 300));
})();
