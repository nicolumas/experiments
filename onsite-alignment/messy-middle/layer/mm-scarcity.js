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

  // DE feed, 1 Dec 2026: [copies available, sold in the last 365 days]
  const PACE = {
    LDR12: [60, 3], LDR11: [66, 4], LDR19: [52, 0],
    IME112: [74, 22], IME111: [36, 40], IME110: [27, 30], IME109: [70, 3],
    MCS54: [96, 4], MCS53: [90, 10], MCS52: [97, 3], ACR30: [97, 3], APU03: [114, 1],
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

  function apply() {
    const root = document.documentElement;
    root.classList.toggle('mm-scar-hidden', variant === 'd');
    root.classList.add('mm-di-compact');
    document.querySelectorAll('demand-indicator').forEach(di => {
      const p = di.querySelector('p');
      if (p && !p.dataset.mmText) { p.dataset.mmText = '1'; p.textContent = p.textContent.replace(/\s*!+\s*$/, ''); }
      di.classList.toggle('mm-di-off', variant === 'c' && monthsToClaim(di) > HORIZON);
    });
  }

  B.ready(() => {
    if (!document.querySelector('demand-indicator')) return;
    apply();
    // production renders one indicator per size and shows the selected one
    new MutationObserver(apply).observe(document.querySelector('.pdp-container') || document.body, { childList: true, subtree: true });
    const di = document.querySelector('demand-indicator:not([hidden])');
    B.track('demand_view', { mm_variant: variant, mm_sku: di?.dataset.sku, mm_shown: !!di && !di.classList.contains('mm-di-off') });
  });
})();
