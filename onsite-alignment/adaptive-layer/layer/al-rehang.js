/* Idea 2 · Die Wand hängt um.
 * A visitor opens a work from a listing and comes back. The wall has been re-hung while they were away: works that
 * rhyme with the one they opened (artist, subject, colour) glide into the places right after it, and settle.
 * One line above the grid says so and offers to undo. Changes happen when the page loads, never under the cursor.
 * Demo: ?al-rehang=<work path on this listing> pretends the visitor just came back from that work.
 */
(function () {
  const B = window.MM;
  const AL = window.AL;
  if (!B || !AL) return;
  const qs = new URLSearchParams(location.search);
  const KEY = 'al-rehang-from';
  const COUNT = 6;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const dataOf = el => { try { return JSON.parse(el.dataset.product); } catch (e) { return {}; } };

  // remember which work was opened from which listing
  document.addEventListener('click', e => {
    const card = e.target.closest('.search-results product-card[data-product]');
    if (card) B.session.set(KEY, JSON.stringify({ path: B.path(), url: dataOf(card).url }));
  }, true);

  function rhyme(a, b) {
    if (!a || !b || a.url === b.url) return 0;
    let s = a.artist === b.artist ? 2 : 0;
    (b.topic || []).forEach(t => { if ((a.topic || []).includes(t)) s += 1; });
    (b.colors || []).forEach(c => { if (c !== 'colorful' && (a.colors || []).includes(c)) s += 0.5; });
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
    const anchorEl = before.find(el => dataOf(el).url === from);
    const anchor = anchorEl ? dataOf(anchorEl) : AL.catalogueFor(from);
    if (!anchor) return;
    const at = anchorEl ? before.indexOf(anchorEl) : -1;
    const near = new Set(before.slice(at + 1, at + 1 + COUNT));
    const picks = before.filter(el => el !== anchorEl && !near.has(el) && before.indexOf(el) > at)
      .map(el => ({ el, s: rhyme(anchor, dataOf(el)) }))
      .filter(x => x.s >= 1)
      .sort((a, b) => b.s - a.s)
      .slice(0, COUNT)
      .map(x => x.el);
    if (picks.length < 3) return;

    const rest = before.filter(el => !picks.includes(el));
    const insertAt = at < 0 ? 4 : rest.indexOf(anchorEl) + 1;
    const after = [...rest.slice(0, insertAt), ...picks, ...rest.slice(insertAt)];

    // FLIP: measure, re-hang, then play each card from where it was to where it is
    const first = new Map(before.map(el => [el, el.getBoundingClientRect()]));
    AL.reflow(grid, after);
    grid.dataset.alRehung = '1';
    const target = anchorEl || picks[0];
    const header = document.querySelector('site-header')?.getBoundingClientRect().height || 60;
    window.scrollTo(0, Math.max(0, scrollY + target.getBoundingClientRect().top - header - 140));
    if (!reduce) {
      after.forEach(el => {
        const a = first.get(el); const b = el.getBoundingClientRect();
        const dx = a.left - b.left; const dy = a.top - b.top;
        if (!dx && !dy) return;
        const moved = picks.includes(el);
        el.animate([
          { transform: `translate(${dx}px, ${moved ? Math.min(dy, 260) : dy}px)`, opacity: moved ? 0 : 1 },
          { transform: 'none', opacity: 1 },
        ], { duration: moved ? 1100 : 700, delay: moved ? 260 + picks.indexOf(el) * 90 : 0, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'backwards' });
      });
    }
    picks.forEach(el => el.setAttribute('data-al-rehung', ''));
    setTimeout(() => picks.forEach(el => el.removeAttribute('data-al-rehung')), 3200);

    const note = B.el(`<p class="al-rehang-note" role="status"><span>Neu gehängt nach <em>${B.esc(anchor.abstract_name || anchor.title || '')}</em></span><button type="button">Rückgängig</button></p>`);
    note.querySelector('button').addEventListener('click', () => {
      const f2 = new Map(after.map(el => [el, el.getBoundingClientRect()]));
      AL.reflow(grid, before);
      if (!reduce) before.forEach(el => { const a = f2.get(el); const b = el.getBoundingClientRect(); el.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)` }, { transform: 'none' }], { duration: 600, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }); });
      note.remove();
      B.track('al_rehang_undo', {});
    });
    const host = grid.closest('.row') || grid;
    host.parentNode.insertBefore(note, host);
    B.track('al_rehang', { al_moved: picks.length });
    document.dispatchEvent(new CustomEvent('al-slots-change'));
  }

  B.ready(() => setTimeout(rehang, 2000));
})();
