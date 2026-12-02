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

  // One component in place of production's markup, built from the indicator's own data: closed, the message and a
  // small ladder on one line; open, the four stages by name under a full ladder, then the facts.
  function build(di) {
    if (di.querySelector(':scope > .mm-di')) return;
    const p = di.querySelector(':scope > p');
    const stages = [...di.querySelectorAll(':scope > div:not(.mm-di)')];
    if (!p || !stages.length) return;
    const message = p.textContent.replace(/\s*!+\s*$/, '').trim();
    const activeIx = Math.max(0, stages.findIndex(d => d.classList.contains('active')));
    const offset = (stages[activeIx].style.getPropertyValue('--offset') || '50%').trim();
    // the edition's share sold, from the feed (data-percentage-sold is progress within the price stage, not the
    // edition); no copy counts, per the Edition Register decision
    const pace = PACE[di.dataset.sku];
    const sold = pace ? `${Math.round((1 - pace[0] / pace[2]) * 100)} % der Auflage sind verkauft. ` : '';
    const ladder = cls => `<span class="${cls}" aria-hidden="true">${stages.map((d, i) => `<i class="${i === activeIx ? 'is-on' : ''}"${i === activeIx ? ` style="--at:${offset}"` : ''}></i>`).join('')}</span>`;
    di.appendChild(B.el(`<div class="mm-di">
      <button type="button" class="mm-di-head" aria-expanded="false">
        <span class="mm-di-msg">${B.esc(message)}</span>${ladder('mm-di-ladder')}<span class="mm-di-chev" aria-hidden="true"></span>
      </button>
      <div class="mm-di-body" hidden>
        <div class="mm-di-stages">${ladder('mm-di-ladder mm-di-ladder-full')}
          <ol>${stages.map((d, i) => `<li class="${i === activeIx ? 'is-on' : ''}">${B.esc(d.textContent.trim())}</li>`).join('')}</ol></div>
        <p>${sold}Der Preis einer LUMAS Edition steigt in vier Stufen, je mehr Exemplare verkauft sind. Ist die Auflage ausverkauft, wird sie nicht nachgedruckt.</p>
      </div></div>`));
  }
  const toggle = head => {
    const body = head.nextElementSibling;
    const open = head.getAttribute('aria-expanded') !== 'true';
    head.setAttribute('aria-expanded', String(open));
    body.hidden = !open;
    head.closest('demand-indicator').classList.toggle('is-open', open);
    B.track('demand_expand', { mm_sku: head.closest('demand-indicator').dataset.sku, mm_open: open });
  };
  // capture phase on the document: production re-renders the indicators, drops element listeners, and may stop
  // a click before it bubbles
  document.addEventListener('click', e => { const head = e.target.closest('.mm-di-head'); if (head) { e.stopPropagation(); toggle(head); } }, true);

  function apply() {
    const root = document.documentElement;
    root.classList.toggle('mm-scar-hidden', variant === 'd');
    root.classList.add('mm-di-compact');
    document.querySelectorAll('demand-indicator').forEach(di => {
      build(di);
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
    if (qs.get('mm-open') === 'indicator') setTimeout(() => { const d = [...document.querySelectorAll('demand-indicator')].find(x => x.offsetParent && !x.classList.contains('mm-di-off')); const h = d && d.querySelector('.mm-di-head'); if (h && h.getAttribute('aria-expanded') !== 'true') toggle(h); }, 2000);
    B.track('demand_view', { mm_variant: variant, mm_sku: di?.dataset.sku, mm_shown: !!di && !di.classList.contains('mm-di-off') });
  });
})();
