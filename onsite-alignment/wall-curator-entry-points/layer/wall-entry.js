/*
 * Wall Curator entry points on the lumas.de clone: product page and wish list.
 *
 * Product page: "An der Wand planen" as one more tool in production's gallery corner (desktop
 * and phone). It opens the curator with this work at the size the shopper has selected.
 * Wish list: one button under the heading, from two saved wall works, opens the curator with
 * the saved works.
 *
 * The curator opens over the page, full screen, in a same-origin frame. Its close button, Esc and
 * the browser's back button all return to the page where it was left. Nothing edits production
 * markup in place; serve.py adds this file to every page, ?pristine shows production alone.
 */
(() => {
  'use strict';

  const STATIC = window.aaStatic;   // set only in the published static copy
  const CURATOR = STATIC ? '../universal-wall-curator/index.html' : '/universal-wall-curator/index.html';
  const PAGE = STATIC?.page ? new URL(STATIC.page, location.origin) : location;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const el = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const ICON_WALL = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/></svg>';
  const COPY = { tool: 'An der Wand planen', wishButton: 'Wunschliste an der Wand ansehen', wishCta: 'Optionen ansehen', frame: 'Wandplaner' };

  // ---- the curator over the page ------------------------------------------------------------
  let overlay = null;
  let returnScroll = 0;
  let returnFocus = null;
  function openCurator(works, from, finish = '') {
    if (overlay || !works.length) return;
    returnScroll = window.scrollY;
    returnFocus = document.activeElement;
    const src = `${CURATOR}?works=${encodeURIComponent(works.join(','))}${finish ? '&finish=' + encodeURIComponent(finish) : ''}&embed&from=${from}`;
    overlay = el(`<div class="wce-overlay" role="dialog" aria-modal="true" aria-label="${COPY.frame}">
      <iframe class="wce-frame" title="${COPY.frame}" src="${esc(src)}"></iframe></div>`);
    document.body.append(overlay);
    document.documentElement.classList.add('wce-open');
    requestAnimationFrame(() => overlay.classList.add('is-in'));
    overlay.querySelector('iframe').addEventListener('load', e => e.target.focus(), { once: true });
    history.pushState({ wallCurator: true }, '');
  }
  function closeCurator() {
    if (!overlay) return;
    overlay.remove();
    overlay = null;
    document.documentElement.classList.remove('wce-open');
    window.scrollTo(0, returnScroll);
    returnFocus?.focus?.({ preventScroll: true });
  }
  // close = one step back, so the browser's back button and the curator's × do the same thing
  const requestClose = () => { if (overlay) history.back(); };
  window.addEventListener('popstate', closeCurator);
  window.addEventListener('message', e => {
    if (e.source === overlay?.querySelector('iframe').contentWindow && e.data?.type === 'wall-curator:close') requestClose();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && overlay) requestClose(); });

  // ---- product page: one more gallery tool --------------------------------------------------
  const isProductPage = /^\/pictures\/[^/]+\/[^/]+\/$/.test(PAGE.pathname);
  function selectedSku() {
    return document.querySelector('.pdp-edition.show[data-sku]')?.dataset.sku
      || document.querySelector('.add-to-cart[data-sku]')?.dataset.sku || '';
  }
  // the finish chosen in production's framing drawer, e.g. "Kaschierung unter Acrylglas"
  function selectedFinish() {
    const triggers = [...document.querySelectorAll('.framing-drawer .pdp-drawer-trigger')];
    const shown = triggers.find(t => t.getBoundingClientRect().width > 0) || triggers[0];
    return shown?.querySelector('span')?.textContent.trim() || '';
  }
  function addGalleryTool() {
    document.querySelectorAll('.gallery-corner-tools').forEach(tools => {
      if (tools.querySelector('.open-wall')) return;
      // production's scoped styles key on the component's data-v-* attribute
      const scope = [...tools.attributes].find(a => a.name.startsWith('data-v-'))?.name || '';
      const s = scope ? ` ${scope}=""` : '';
      tools.append(el(`<span${s} class="gallery-tool-slot"><button${s} type="button" class="gallery-tool open-wall" aria-label="${COPY.tool}">${ICON_WALL}</button><span${s} class="gallery-tool-name" aria-hidden="true">${COPY.tool}</span></span>`));
    });
  }
  if (isProductPage) {
    // production redraws the gallery after it starts: put the tool back whenever it is gone
    new MutationObserver(addGalleryTool).observe(document.body, { childList: true, subtree: true });
    addGalleryTool();
    document.addEventListener('click', e => {
      if (!e.target.closest('.open-wall')) return;
      e.preventDefault();
      openCurator([selectedSku()].filter(Boolean), 'pdp', selectedFinish());
    });
  }

  // ---- wish list: saved works and one button ------------------------------------------------
  // Stand-in: the clone never writes to the shop, so serve.py sets the saved works on every page
  // (window.wishlistItems for production, window.wceSaved with each work's curator id for this layer).
  // Their cards are production's, from the share link of that list (/artworks/?l=), made into
  // wish-list cards as Catalog/catalog/partials/product.twig does.
  const SAVED = window.wceSaved || [];
  const MIN_WALL_WORKS = 2;
  const isWishlistPage = PAGE.pathname === '/wishlist/';
  // in the published copy a shop path opens its captured page, or live lumas.de when there is none
  const shopHref = path => {
    if (!STATIC) return path;
    const file = STATIC.fileFor(path);
    return file !== path ? file : 'https://www.lumas.de' + path;
  };
  // the header's heart counts the stand-in list (production fills it from the account)
  const showSavedCount = () => document.querySelector('header-counter.wishlist-count')
    ?.dispatchEvent(new CustomEvent('set', { detail: { count: SAVED.length } }));
  if (SAVED.length) customElements.whenDefined('header-counter').then(showSavedCount);
  function asWishlistCard(card) {
    const product = JSON.parse(card.dataset.product || '{}');
    card.dataset.isWishlist = 'true';
    card.querySelectorAll('.top > :not(.image-container)').forEach(n => n.remove());   // status badges
    const heart = card.querySelector('.actions wishlist-button');
    const remove = document.createElement('wishlist-button');
    remove.className = 'wishlist-remove';
    ['sku', 'group-key', 'id-product-abstract'].forEach(a => heart?.hasAttribute(a) && remove.setAttribute(a, heart.getAttribute(a)));
    card.querySelector('.top').append(remove);
    card.querySelector('.bottom .info').innerHTML = `<div class="wishlist-artist">${esc(product.artist || '')}</div>
      <a href="${esc(product.url || '#')}" class="wishlist-title">${esc(product.abstract_name || '')}</a><div class="wishlist-added-date"></div>`;
    card.querySelector('.actions').innerHTML = '<button type="button" class="compare" hidden><span class="icon-check"></span></button>';
    card.querySelector('.more-artist-link')?.remove();
    card.querySelector('.bottom').append(el(`<a href="${esc(product.url || '#')}" class="wishlist-cta">${COPY.wishCta}</a>`));
    card.querySelectorAll('a[href^="/"]').forEach(a => a.setAttribute('href', shopHref(a.getAttribute('href'))));
    return card;
  }
  async function wishlistPage() {
    const path = '/artworks/?l=' + btoa(SAVED.map(w => w.abstract).join('|'));
    let html = '';
    try { html = await (await fetch(STATIC ? STATIC.fileFor(path) : path)).text(); } catch (e) { return; }
    const source = [...new DOMParser().parseFromString(html, 'text/html').querySelectorAll('product-card')];
    const wallWorks = SAVED.map(w => w.curator);
    // production's card script navigates to the shop path itself; in the published copy the card's
    // own link (captured page or live lumas.de) wins, caught before the card sees the click
    if (STATIC) document.addEventListener('click', e => {
      const card = e.target.closest('.wishlist-container product-card');
      if (!card || e.target.closest('wishlist-button, button') || e.metaKey || e.ctrlKey) return;
      const link = e.target.closest('a[href]') || card.querySelector('a.wishlist-title');
      if (!link) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const raw = link.getAttribute('href');
      const href = raw.startsWith('/') ? shopHref(raw) : raw;   // production may redraw a card's links
      if (href.startsWith('https://')) window.open(href, '_blank', 'noopener'); else location.href = href;
    }, true);
    document.addEventListener('click', e => {
      if (!e.target.closest('.wce-wish-open')) return;
      e.preventDefault();
      openCurator(wallWorks, 'wishlist');
    });
    // production's app redraws the saved-works section after it starts, so the cards and the
    // button are put back whenever they are gone
    const fill = () => {
      const section = document.querySelector('.wishlist-container section.wishlist');
      if (section && !section.querySelector('product-card')) source.forEach(c => section.append(asWishlistCard(document.importNode(c, true))));
      // under the heading, above production's share row
      const title = document.querySelector('.wishlist-container .wall .header h1');
      if (!title || wallWorks.length < MIN_WALL_WORKS || document.querySelector('.wce-wish')?.isConnected) return;
      title.after(el(`<div class="wce-wish"><button type="button" class="btn btn-secondary wce-wish-open">${ICON_WALL}<span>${COPY.wishButton}</span></button></div>`));
    };
    const container = document.querySelector('.wishlist-container');
    if (!container) return;
    new MutationObserver(fill).observe(container, { childList: true, subtree: true });
    fill();
  }
  if (isWishlistPage) wishlistPage();
})();
