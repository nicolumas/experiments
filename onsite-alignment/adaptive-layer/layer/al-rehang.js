/* Idea · The wall re-hangs while you're away.
 * A visitor opens a work from a listing and comes back. The listing has been re-hung around that work while they were
 * away: the work they opened leads, its closest neighbours follow (the shop's own image-and-subject similarity index,
 * "Lumas AI similarity service"; works not on this listing are hung in as production cards), then works that share its
 * subject, then the listing's own order. Cards glide from where they were to where they now hang. One line in the
 * results toolbar says so and turns it back. Changes happen when the page loads, never under the cursor.
 * Production: the same list comes from the similarity service per anchor and is applied as a boost in the listing's
 * Elasticsearch query (function_score on abstract ids), keyed by the last work opened from that listing.
 * Demo: open the listing, open MINA&SENA (or any work), come back. ?al-rehang=<work path> skips straight to the return.
 */
(function () {
  const B = window.MM;
  const AL = window.AL;
  if (!B || !AL) return;
  const qs = new URLSearchParams(location.search);
  const KEY = 'al-rehang-from';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dataOf = el => { try { return JSON.parse(el.dataset.product); } catch (e) { return {}; } };

  // Nearest neighbours by the similarity service (find_similar, DE, 2 Dec 2026), best first.
  // Works already on the listing are matched by path; the rest are hung in. price = framed "ab" price in cents.
  const W = (title, path, img, abstractId, sku, group, price) => ({ title, path, img, abstractId, sku, group, price, artist: 'Marta Contreras Simó' });
  const NEIGHBOURS = {
    '/pictures/marta_contreras_simo/minasena/': [
      W('XUAN', '/pictures/marta_contreras_simo/xuan/', 'mcs32', '6437870', 'MCS33', '19297', 44900),
      W('Gi', '/pictures/marta_contreras_simo/sena/', 'mcs46', '6631271', 'MCS48', '19679', 44900),
      W('YON', '/pictures/marta_contreras_simo/yon/', 'mcs22', '6323232', 'MCS24', '18861', 44900),
      { path: '/pictures/marta_contreras_simo/bo-ra/' },
      W('CHAN MI', '/pictures/marta_contreras_simo/chan_mi/', 'mcs25', '6323235', 'MCS27', '18862', 44900),
      W('WULAN', '/pictures/marta_contreras_simo/wulan/', 'mcs29', '6437861', 'MCS30', '19294', 44900),
      W('Hwan', '/pictures/marta_contreras_simo/hwan/', 'mcs61', '6762887', 'MCS63', '19897', 44900),
      W('Ornella', '/pictures/marta_contreras_simo/ornella/', 'mcs49', '6631274', 'MCS51', '19680', 44900),
      { path: '/pictures/marta_contreras_simo/liu/' },
      W('Eunae', '/pictures/marta_contreras_simo/eunae/', 'mcs19', '6242155', 'MCS21', '18687', 44900),
      { path: '/pictures/marta_contreras_simo/alikasiara/' },
      { title: 'The Swan Whisper', artist: 'Patrizia Burra', path: '/pictures/patrizia_burra/the_swan_whisper/', img: 'pbu10', abstractId: '6672991', sku: 'PBU12', group: '19799', price: 44900 },
      { title: 'Ginger Haired Frida with Blue Macaws', artist: 'Efren Isaza', path: '/pictures/efren_isaza/ginger_haired_frida_with_blue_macaws/', img: 'eis28', abstractId: '10854', sku: 'EIS29', group: '7946', price: 69900 },
    ],
  };

  // remember which work was opened from which listing
  document.addEventListener('click', e => {
    const card = e.target.closest('.search-results product-card[data-product]');
    if (!card) return;
    const url = dataOf(card).url;
    B.session.set(KEY, JSON.stringify({ path: B.path(), url }));
    // production's card navigates to the shop path itself; in this copy send it through the page map instead
    if (window.aaStatic?.go && url && !e.metaKey && !e.ctrlKey && !e.target.closest('button, wishlist-button, product-card-art-cloud')) {
      e.preventDefault(); e.stopPropagation(); window.aaStatic.go(url);
    }
  }, true);

  // a production card for a work that isn't on this listing: a clone of one that is, with its data swapped
  function cardFor(w, template) {
    const el = template.cloneNode(true);
    const d = { ...dataOf(template), abstract_name: w.title, artist: w.artist, url: w.path, id_product_abstract: Number(w.abstractId) };
    const img = `https://img.lumas.com/showimg_${w.img}_desktop.webp`;
    d.image_urls = { ...(d.image_urls || {}), full: img };
    el.dataset.product = JSON.stringify(d);
    el.dataset.productUrl = w.path;
    el.querySelectorAll('a').forEach(a => { a.href = a.classList.contains('catalog-product-link') ? 'https://www.lumas.de' + w.path : w.path; });
    const im = el.querySelector('img.catalog-product-image');
    if (im) { im.src = img; im.alt = `  ${w.title} von ${w.artist}`; im.style.aspectRatio = '1 / 1'; }
    el.querySelector('.name').textContent = w.title;
    el.querySelector('.artist span').textContent = w.artist;
    el.querySelector('product-card-art-cloud')?.setAttribute('data-sku', w.sku);
    const wb = el.querySelector('wishlist-button');
    if (wb) { wb.setAttribute('sku', w.sku); wb.setAttribute('id-product-abstract', w.abstractId); wb.setAttribute('group-key', w.group); }
    const now = el.querySelector('price-product-card strong'); const was = el.querySelector('price-product-card s');
    if (now) now.textContent = B.euro(Math.round(w.price * 0.8 / 100) * 100);
    if (was) was.textContent = B.euro(w.price);
    el.setAttribute('data-al-hung-in', '');
    return el;
  }

  function rhyme(a, b) {
    if (!a || !b || a.url === b.url) return 0;
    let s = a.artist === b.artist ? 2 : 0;
    (b.topic || []).forEach(t => { if ((a.topic || []).includes(t)) s += 1; });
    return s;
  }

  function rehang() {
    if (!AL.ideaOn('rehang') || !AL.gridOrder) return;
    let from = qs.get('al-rehang');
    if (!from) {
      try { const r = JSON.parse(B.session.get(KEY) || 'null'); if (r && r.path === B.path()) from = r.url; } catch (e) { /* none */ }
    }
    const grid = document.querySelector('.search-results');
    if (!from || !grid || grid.dataset.alRehung) return;
    B.session.del(KEY);
    const before = AL.gridOrder(grid);
    const byPath = new Map(before.map(el => [dataOf(el).url, el]));
    const anchorEl = byPath.get(from);
    const anchor = anchorEl ? dataOf(anchorEl) : AL.catalogueFor(from);
    if (!anchor) return;

    // 1 the work they opened, 2 its nearest neighbours, 3 works on the same subject, 4 everything else as before
    const lead = anchorEl ? [anchorEl] : [];
    const template = anchorEl || before[0];
    const hungIn = [];
    const near = (NEIGHBOURS[from] || []).map(w => {
      const el = byPath.get(w.path);
      if (el) return el;
      const c = cardFor(w, template); hungIn.push(c); return c;
    });
    if (!near.length) {
      before.filter(el => el !== anchorEl).map(el => ({ el, s: rhyme(anchor, dataOf(el)) })).filter(x => x.s >= 2)
        .sort((a, b) => b.s - a.s).slice(0, 8).forEach(x => near.push(x.el));
    }
    const placed = new Set([...lead, ...near]);
    const subject = before.filter(el => !placed.has(el) && (dataOf(el).topic || []).some(t => (anchor.topic || []).includes(t) && t !== 'Konzept / Kreation'));
    subject.forEach(el => placed.add(el));
    const rest = before.filter(el => !placed.has(el));
    const after = [...lead, ...near, ...subject, ...rest];

    // FLIP: measure, re-hang, then play each card from where it was to where it is (page coordinates)
    const pos = el => { const r = el.getBoundingClientRect(); return { left: r.left + scrollX, top: r.top + scrollY }; };
    const first = new Map(before.map(el => [el, pos(el)]));
    AL.reflow(grid, after);
    grid.dataset.alRehung = '1';
    const header = document.querySelector('site-header')?.getBoundingClientRect().height || 60;
    const toolbar = document.querySelector('.filters-toolbar');
    const top = (toolbar || grid).getBoundingClientRect().top + scrollY - header - 24;
    window.scrollTo(0, Math.max(0, top));
    // transform only: if the tab is paused mid-animation the cards are displaced, never invisible
    if (!reduce && !document.hidden) {
      const vh = innerHeight;
      after.forEach((el, i) => {
        const b = pos(el);
        if (b.top - scrollY > vh * 1.6) return;          // only what the visitor can see moves
        if (hungIn.includes(el)) {
          el.animate([{ transform: 'translateY(28px) scale(.97)' }, { transform: 'none' }],
            { duration: 900, delay: 240 + i * 45, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'backwards' });
          return;
        }
        const a = first.get(el); const dx = a.left - b.left; const dy = Math.max(-vh, Math.min(vh, a.top - b.top));
        if (!dx && !dy) return;
        el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }],
          { duration: 950, delay: 120 + Math.min(i, 16) * 35, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'backwards' });
      });
    }

    // one line in the listing's own toolbar, next to the result count (its own line on phones)
    const name = anchor.abstract_name || anchor.title || '';
    const thumb = anchorEl?.querySelector('img.catalog-product-image')?.getAttribute('src') || '';
    const note = B.el(`<div class="al-rehang-note" role="status">${thumb ? `<img class="al-rehang-thumb" src="${B.esc(thumb)}" alt="">` : ''}<span>Re-hung after <span class="al-rehang-name">${B.esc(name)}</span></span><button type="button">Bestseller order</button></div>`);
    note.querySelector('button').addEventListener('click', () => {
      const f2 = new Map(after.map(el => [el, pos(el)]));
      hungIn.forEach(el => el.remove());
      AL.reflow(grid, before);
      if (!reduce) before.forEach(el => { const a = f2.get(el); const b = pos(el); if (a.left === b.left && a.top === b.top) return; el.animate([{ transform: `translate(${a.left - b.left}px, ${Math.max(-innerHeight, Math.min(innerHeight, a.top - b.top))}px)` }, { transform: 'none' }], { duration: 600, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }); });
      note.remove();
      B.track('al_rehang_undo', {});
    });
    const count = document.querySelector('.filters-toolbar.is-desktop .results-count');
    if (count) count.after(note);
    else if (toolbar) toolbar.after(note);
    else { const host = grid.closest('.row') || grid; host.parentNode.insertBefore(note, host); }
    B.track('al_rehang', { al_neighbours: near.length, al_hung_in: hungIn.length });
    document.dispatchEvent(new CustomEvent('al-slots-change'));
  }

  B.ready(() => setTimeout(rehang, 1600));
  // coming back: the back button may restore this page from memory without running scripts again, and works that
  // aren't in this copy open live lumas.de in a new tab, so also re-hang when the visitor returns to this tab
  addEventListener('pageshow', e => { if (e.persisted) setTimeout(rehang, 250); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(rehang, 250); });
})();
