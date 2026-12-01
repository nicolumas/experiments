/* Idea 6: Urgency only where the data holds.
 * PROTO HEADER
 *   ID:          PROTO-2026-MM6
 *   Hypothesis:  [ASSUMPTION] If the demand indicator keeps production's real data (stage, share sold, copies left
 *                at this price) but takes one compact line, and appears only on sizes where its claim comes true
 *                within 12 months at the last 12 months' sales pace, revenue per product-page visitor holds or
 *                rises, because 501 sizes say "bald ausverkauft" with a median of 15 years left to sell out, and a
 *                claim that doesn't come true costs trust with returning collectors.
 *   Prior:       PDP urgency indicator red-team 17 Nov 2026 (never tested, live 100%); brandbook s14: no "!".
 *   Goals:       primary ATC, revenue per PDP visitor · secondary demand_view [UNBOUND]
 *   Variants:    ?mm-scar=a today (control) | b compact, every size | c compact, only where it holds (default)
 *                | d no indicator (holdback)
 *   Status:      exploration
 *
 * The rule needs two numbers per size that the shop feed already carries: copies available (copies_available_sap)
 * and copies sold in the last 365 days (soldCounter365days). In production it would be a flag computed with the
 * indicator in FrontendProductBuilder; here the values for the captured pages are copied from the DE feed.
 */
(function () {
  const B = window.MM;
  if (!B || !B.on('scarcity')) return;
  const qs = new URLSearchParams(location.search);
  const variant = qs.get('mm-scar') || 'c';   // from the link only, so arms can sit side by side
  if (variant === 'a') return;

  // DE feed, 1 Dec 2026: [copies available, sold in the last 365 days, edition size]
  const PACE = {
    LDR12: [60, 3, 150], LDR11: [66, 4, 150], LDR19: [52, 0, 75],
    IME112: [74, 22, 150], IME111: [36, 40, 150], IME110: [27, 30, 150], IME109: [70, 3, 75],
    MCS54: [96, 4, 100], MCS53: [90, 10, 100], MCS52: [97, 3, 100], ACR30: [97, 3, 100], APU03: [114, 1, 150],
  };
  const HORIZON = 12;   // months within which the claim has to come true

  // Months until the claim comes true at the current pace: sell-out for "high" and "last" (their copy promises a
  // sell-out), the next price step for "discovery" and "popular" (copies left at this price).
  function monthsToClaim(di) {
    const pace = PACE[di.dataset.sku];
    if (!pace || !pace[1]) return Infinity;
    const stage = di.querySelector('.active')?.classList;
    const left = stage && (stage.contains('high') || stage.contains('last')) ? pace[0] : +di.dataset.copiesLeft || pace[0];
    return (left / pace[1]) * 12;
  }

  // The compact line opens into production's full ladder plus the facts behind it, all from the indicator's own data.
  function expandable(di) {
    if (di.dataset.mmExpand) return;
    di.dataset.mmExpand = '1';
    // the edition's share sold, from the feed (data-percentage-sold is progress within the price stage, not the
    // edition); no copy counts, per the Edition Register decision
    const pace = PACE[di.dataset.sku];
    const sold = pace ? `${Math.round((1 - pace[0] / pace[2]) * 100)} % der Auflage sind verkauft. ` : '';
    di.appendChild(B.el(`<div class="mm-di-more"><p>${sold}Der Preis einer LUMAS Edition steigt in vier Stufen, je mehr Exemplare verkauft sind. Ist die Auflage ausverkauft, wird sie nicht nachgedruckt.</p></div>`));
    di.setAttribute('role', 'button');
    di.setAttribute('tabindex', '0');
    di.setAttribute('aria-expanded', 'false');
  }
  // On the document: production re-renders the indicators and drops element listeners.
  const toggle = di => { const open = di.classList.toggle('is-open'); di.setAttribute('aria-expanded', String(open)); B.track('demand_expand', { mm_sku: di.dataset.sku, mm_open: open }); };
  document.addEventListener('click', e => { const di = e.target.closest('html.mm-di-compact demand-indicator'); if (di) toggle(di); });
  document.addEventListener('keydown', e => { const di = e.target.closest?.('html.mm-di-compact demand-indicator'); if (di && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggle(di); } });

  function apply() {
    const root = document.documentElement;
    root.classList.toggle('mm-scar-hidden', variant === 'd');
    root.classList.add('mm-di-compact');
    document.querySelectorAll('demand-indicator').forEach(di => {
      const p = di.querySelector('p');
      if (p && !p.dataset.mmText) { p.dataset.mmText = '1'; p.textContent = p.textContent.replace(/\s*!+\s*$/, ''); }
      expandable(di);
      di.classList.toggle('mm-di-off', variant === 'c' && monthsToClaim(di) > HORIZON);
    });
  }

  B.ready(() => {
    if (!document.querySelector('demand-indicator')) return;
    apply();
    // production renders one indicator per size and shows the selected one
    new MutationObserver(apply).observe(document.querySelector('.pdp-container') || document.body, { childList: true, subtree: true });
    const di = document.querySelector('demand-indicator:not([hidden])');
    // overview preview: ?mm-open=indicator shows it opened, as after a tap
    if (qs.get('mm-open') === 'indicator') setTimeout(() => { const d = [...document.querySelectorAll('demand-indicator')].find(x => x.offsetParent && !x.classList.contains('mm-di-off')); if (d && !d.classList.contains('is-open')) toggle(d); }, 2000);
    B.track('demand_view', { mm_variant: variant, mm_sku: di?.dataset.sku, mm_shown: !!di && !di.classList.contains('mm-di-off') });
  });
})();
