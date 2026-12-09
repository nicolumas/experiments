/* Idea 1c: Your works, on the wish list page.
 * PROTO HEADER
 *   ID:          PROTO-2026-MM1 (with mm-return.js, mm-works.js)
 *   Hypothesis:  [ASSUMPTION] If the works a visitor viewed sit on the wish list page as a second tab, one heart away
 *                from being kept and one click from their own wall, more viewed works are kept and compared, and
 *                re-find (51% of revenue comes back for a seen work) moves from memory to the shop.
 *   Goals:       primary ATC · secondary wish_add from the tab, wall_open [UNBOUND]
 *   Variants:    control = ?mm=none (production's wish list page) | two tabs (this)
 *   Status:      exploration
 *
 * /wishlist/ in the static copy is the homepage shell with an empty main; this fills it the way production's page
 * looks with works on it (cards from Catalog/catalog/partials/product.twig, isWishlist). ?mm-tab=recent opens the
 * "Zuletzt angesehen" tab. Both tabs open their works on the wall in the Wall Curator, a separate tool (?works=);
 * both share their works with production's sharing row (WishlistShare.vue); the kept tab keeps the AI Advisor banner.
 */
(function () {
  const B = window.MM;
  // production's Vue app re-renders the page after mount: find the container afresh and handle clicks on the document
  const root = () => document.querySelector('[data-mm-wishlist]');
  if (!B || !root() || !B.on('works')) return;
  const qs = new URLSearchParams(location.search);
  // the Wall Curator hangs the works it knows from ?works=; start=recent covers a list it knows none of
  const curator = works => 'https://nicolumas.github.io/experiments/onsite-alignment/universal-wall-curator/?works='
    + works.map(c => encodeURIComponent(c.sku)).join(',') + '&start=recent';
  const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.3-9.4C1.4 7.6 3.6 4 7.2 4c2 0 3.6 1.1 4.8 2.8C13.2 5.1 14.8 4 16.8 4c3.6 0 5.8 3.6 4.5 7.1-1.8 4.8-9.3 9.4-9.3 9.4z"/></svg>';
  let tab = qs.get('mm-tab') === 'recent' ? 'recent' : 'list';

  const recent = () => B.recent().slice(0, 12);
  const days = ts => Math.max(0, Math.round((Date.now() - ts) / 86400000));
  const ago = ts => { const d = days(ts); return d === 0 ? 'heute' : d === 1 ? 'gestern' : `vor ${d} Tagen`; };
  const shape = c => (c.w > c.h * 1.05 ? 'across' : c.h > c.w * 1.05 ? 'upright' : 'square');

  function card(c, i, kind) {
    const href = B.esc(B.restoreUrl(c));
    const kept = B.inWish(c);
    const when = kind === 'recent' ? `Angesehen ${ago(c.ts)}` : `Gemerkt ${ago(c.added || c.ts)}`;
    return `<product-card class="product-wrapper ${shape(c)}" style="display:block;">
      <article class="product-container">
        <section class="top">
          <a href="${href}" class="product-link image-container" tabindex="-1" data-mm-pos="${i}">
            <product-card-image><picture><img src="${B.esc(B.asset(c.image || c.thumb))}" class="catalog-product-image" style="aspect-ratio: ${(c.w / c.h).toFixed(3)}" alt="${B.esc(c.title)} von ${B.esc(c.artist)}" onload="this.style.aspectRatio = this.naturalWidth / this.naturalHeight"></picture></product-card-image>
          </a>
          <button type="button" class="mm-wl-heart" data-mm-pos="${i}" aria-pressed="${kept}" aria-label="${B.esc(c.title)} ${kept ? 'von der Wunschliste nehmen' : 'auf die Wunschliste'}">${HEART}</button>
        </section>
        <section class="bottom">
          <div class="info">
            <div class="wishlist-artist">${B.esc(c.artist)}</div>
            <a href="${href}" class="wishlist-title" data-mm-pos="${i}">${B.esc(c.title)}</a>
            <div class="wishlist-added-date">${when}</div>
          </div>
          <div class="product-meta">
            <price-product-card><div class="no-wrap">${B.euro(c.price)}</div></price-product-card>
            <div class="product-count">${B.esc(B.sizeText(c))}</div>
          </div>
          <a href="${href}" class="wishlist-cta" data-mm-pos="${i}">${kind === 'recent' ? 'Weiter ansehen' : 'Optionen ansehen'}</a>
        </section>
      </article>
    </product-card>`;
  }

  const ADVISOR = `<div class="advisor-banner mm-wl-wall">
    <div>
      <span class="advisor-mark"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4"/><path d="M22 5h-4"/><path d="M4 17v2"/><path d="M5 18H3"/></svg> AI Advisor</span>
      <p class="advisor-banner-title">Welches soll es werden?</p>
      <p class="advisor-banner-text">Der AI Advisor hängt deine gemerkten Werke maßstabsgetreu an deine Wand, damit du sie nebeneinander vergleichen kannst.</p>
    </div>
    <div class="advisor-banner-action"><button class="btn advisor-compare" type="button">An meiner Wand vergleichen</button></div>
  </div>`;

  // production's sharing row under the title (WishlistShare.vue + ShareUrl.vue), for the works of the open tab;
  // the same /artworks/?l= list link production shares for the wish list
  const tabWorks = () => (tab === 'recent' ? recent() : B.wish());
  const shareText = () => (tab === 'recent' ? 'Gerade angesehen: Werke bei LUMAS' : 'Von mir kuratiert: Meine LUMAS Highlights');
  const shareUrl = () => 'https://www.lumas.de/artworks/?l=' + btoa(tabWorks().map(c => c.sku).join('|'));
  const share = () => `<div class="wishlist-share"><div class="actions">
      <p class="sub-title">${tab === 'recent' ? 'Zuletzt angesehen teilen:' : 'Deine Favoriten teilen:'}</p>
      <div class="share-buttons-wrapper"><div class="share-buttons-holder">
        <button type="button" class="st-custom-button facebook" data-mm-share="facebook" title="Facebook"><span class="sr-only">Facebook teilen</span></button>
        <button type="button" class="st-custom-button email" data-mm-share="email" title="Email"><span class="sr-only">Email teilen</span></button>
        <button type="button" class="st-custom-button whatsapp" data-mm-share="whatsapp" title="WhatsApp"><span class="sr-only">WhatsApp teilen</span></button>
        <button type="button" class="st-custom-button link" data-mm-share="link" title="Link kopieren"><svg viewBox="0 0 20 20" fill="none"><path d="M3.25 10a2.59 2.59 0 0 1 2.58-2.58h3.34V5.83H5.83a4.17 4.17 0 0 0 0 8.34h3.34v-1.59H5.83A2.59 2.59 0 0 1 3.25 10Zm3.42.83h6.66V9.17H6.67v1.66Zm7.5-5h-3.34v1.59h3.34a2.59 2.59 0 0 1 0 5.16h-3.34v1.59h3.34a4.17 4.17 0 0 0 0-8.34Z" fill="#1A1814"/></svg><span class="sr-only">Link kopieren</span></button>
      </div></div>
      ${tab === 'list' ? `      <button class="btn btn-secondary" type="button" data-mm-share="save"><svg viewBox="0 0 20 20" fill="none"><path d="M14.1667 2.5H4.16667C3.24167 2.5 2.5 3.25 2.5 4.16667V15.8333C2.5 16.75 3.24167 17.5 4.16667 17.5H15.8333C16.75 17.5 17.5 16.75 17.5 15.8333V5.83333L14.1667 2.5ZM10 15.8333C8.61667 15.8333 7.5 14.7167 7.5 13.3333C7.5 11.95 8.61667 10.8333 10 10.8333C11.3833 10.8333 12.5 11.95 12.5 13.3333C12.5 14.7167 11.3833 15.8333 10 15.8333ZM12.5 7.5H4.16667V4.16667H12.5V7.5Z" fill="#1A1814"/></svg><span>Wunschliste speichern</span></button>` : ''}
    </div></div>`;

  const wallRow = (note, works) => `<div class="mm-wl-intro">
      <p class="mm-wl-note">${note}</p>
      <a class="btn btn-secondary mm-wl-curator" href="${B.esc(curator(works))}" target="_blank" rel="noopener">Deine Wand kuratieren</a>
    </div>`;

  function panel() {
    if (tab === 'recent') {
      const works = recent();
      if (!works.length) return '<p class="mm-wl-empty">Hier erscheinen die Werke, die du dir ansiehst.</p>';
      return `${wallRow('In der Größe und Rahmung, die du zuletzt gewählt hast. Mit dem Herz merkst du dir ein Werk.', works)}
        <section class="wishlist">${works.map((c, i) => card(c, i, 'recent')).join('')}</section>`;
    }
    const kept = B.wish();
    if (!kept.length) return '<p class="mm-wl-empty">Deine Wunschliste ist leer. Mit dem Herz an einem Werk merkst du es dir hier.</p>';
    return `${wallRow('Stell aus deinen gemerkten Werken eine Wand zusammen, maßstabsgetreu nebeneinander.', kept)}
      <section class="wishlist">${kept.map((c, i) => card(c, i, 'list')).join('')}</section>${ADVISOR}`;
  }

  function render() {
    const nRecent = recent().length;
    const nKept = B.wish().length;
    const tabBtn = (key, label, n) => `<button type="button" role="tab" class="mm-wl-tab" data-mm-tab="${key}" aria-selected="${tab === key}">${label} <span class="mm-wl-count" data-mm-count="${key}">${n}</span></button>`;
    const el = root();
    if (!el) return;
    el.innerHTML = `<section class="header mm-wl-head"><h1>Wunschliste</h1>${(tab === 'list' ? nKept : nRecent) ? share() : ''}</section>
      <div class="mm-wl-tabs" role="tablist" aria-label="Wunschliste">${tabBtn('list', 'Gemerkt', nKept)}${tabBtn('recent', 'Zuletzt angesehen', nRecent)}</div>
      <div class="mm-wl-panel" role="tabpanel" data-mm-panel="${tab}">${panel()}</div>`;
  }

  document.addEventListener('click', e => {
    if (!e.target.closest('[data-mm-wishlist]')) return;
    const t = e.target.closest('[data-mm-tab]');
    if (t) {
      tab = t.dataset.mmTab;
      render();
      const url = new URL(location.href);
      if (tab === 'recent') url.searchParams.set('mm-tab', 'recent'); else url.searchParams.delete('mm-tab');
      history.replaceState(null, '', url);
      B.track('wish_tab', { mm_tab: tab });
      return;
    }
    const heart = e.target.closest('.mm-wl-heart');
    if (heart) {
      const list = tab === 'recent' ? recent() : B.wish();
      const c = list[+heart.dataset.mmPos];
      if (!c) return;
      const on = B.toggleWish(c);
      if (tab === 'recent') {   // stays in place on this tab; only the counts move
        heart.setAttribute('aria-pressed', String(on));
        root().querySelector('[data-mm-count="list"]').textContent = String(B.wish().length);
      } else render();
      return;
    }
    if (e.target.closest('.mm-wl-curator')) { B.track('wall_open', { mm_source: tab, mm_count: (tab === 'recent' ? recent() : B.wish()).length }); return; }
    const share = e.target.closest('[data-mm-share]');
    if (share) { shareWith(share); return; }
    const link = e.target.closest('a[data-mm-pos]');
    if (link) B.track('works_click', { mm_source: 'wish_' + tab, mm_pos: +link.dataset.mmPos });
  });

  // as ShareUrl.vue: the share pages open in a new window, the link is copied with a short note
  function shareWith(btn) {
    const how = btn.dataset.mmShare;
    const url = shareUrl();
    B.track('wish_share', { mm_how: how, mm_tab: tab, mm_count: tabWorks().length });
    if (how === 'facebook') window.open(`https://www.facebook.com/sharer.php?t=${encodeURIComponent(shareText())}&u=${encodeURIComponent(url)}`, '_blank', 'noopener');
    if (how === 'whatsapp') window.open(`https://wa.me/?text=${encodeURIComponent(shareText())} ${encodeURIComponent(url)}`, '_blank', 'noopener');
    if (how === 'email') location.href = `mailto:?subject=${encodeURIComponent(shareText())}&body=${encodeURIComponent(url)}`;
    if (how === 'link') {
      navigator.clipboard?.writeText(url).catch(() => {});
      const wrap = btn.closest('.share-buttons-wrapper');
      wrap.querySelector('aside')?.remove();
      wrap.insertAdjacentHTML('beforeend', '<aside role="status">Link kopiert</aside>');
      setTimeout(() => wrap.querySelector('aside')?.remove(), 3600);
    }
  }

  B.ready(render);
})();
