/* Checkout scaffolding on the captured checkout page (/checkout/single-page/empty/), shared by ideas 3 and 8,
 * plus idea 3 · A payment return that says paid (lens: Nielsen, visibility of system status).
 *
 * ?rl-step=address | payment | provider | return  walks a simplified checkout. The address and payment steps are
 * stand-ins drawn with production's form and button styles (the real checkout needs a session); the provider
 * step is a neutral payment page; "return" is where a redirect payment comes back.
 * Today (?mm=none, or idea 3 off): the return lands on the captured page exactly as production shows it when the
 * session lost the order: "Dein Warenkorb ist leer". With idea 3: the order, or a calm "still pending" state
 * (?arm=pending).
 * Leading measure: success-page views per DWH order. Events: mm_paidreturn_*.
 */
(function () {
  const B = window.MM;
  const R = window.RL;
  if (!B || !R || !R.isCheckout()) return;
  const step = R.qs.get('rl-step');
  if (!step) return;

  const work = () => B.cart()[0] || B.SEED[2];
  const method = () => B.session.get('rl-method') || 'PayPal';
  const email = () => B.session.get('rl-email') || '';
  const link = s => { const u = new URL(location.href); u.searchParams.set('rl-step', s); return u.pathname + u.search; };

  function summary(w, open) {
    return `
      <aside class="rl-co-summary${open ? ' is-open' : ''}">
        <p class="rl-co-label">Deine Bestellung</p>
        <div class="rl-co-item">
          <img src="${B.esc(B.asset(w.thumb || w.image))}" alt="">
          <div><p class="rl-co-item-title">${B.esc(w.title)}</p><p class="rl-co-item-meta">${B.esc(w.artist)}<br>${B.esc(B.configText(w))}</p></div>
          <span class="rl-co-item-price">${B.euro(w.price)}</span>
        </div>
        <dl class="rl-co-sum">
          <div><dt>Zwischensumme</dt><dd>${B.euro(w.price)}</dd></div>
          <div><dt>Versand</dt><dd>€ 14,90</dd></div>
          <div class="rl-co-total"><dt>Gesamt</dt><dd>${B.euro(w.price + 1490)}</dd></div>
        </dl>
      </aside>`;
  }

  function field(id, label, value, type = 'text', auto = '') {
    return `<div class="rl-co-field"><label for="${id}">${label}</label><input id="${id}" name="${id}" type="${type}" value="${B.esc(value)}" ${auto ? `autocomplete="${auto}"` : ''}></div>`;
  }

  function address(main) {
    main.innerHTML = `
      <div class="rl-co" data-standin="simplified checkout step drawn with production styles">
        <div class="rl-co-main">
          <ol class="rl-co-steps"><li aria-current="step">Adresse</li><li>Zahlung</li><li>Prüfen</li></ol>
          <h2 class="rl-co-h">Lieferadresse</h2>
          <form class="rl-co-form" novalidate>
            ${field('rl-email', 'E-Mail', email() || 'anna.berger@example.de', 'email', 'email')}
            <div class="rl-co-row">${field('rl-first', 'Vorname', 'Anna', 'text', 'given-name')}${field('rl-last', 'Nachname', 'Berger', 'text', 'family-name')}</div>
            ${field('rl-street', 'Straße und Hausnummer', 'Lindenallee 12', 'text', 'street-address')}
            <div class="rl-co-row">${field('rl-zip', 'PLZ', '10115', 'text', 'postal-code')}${field('rl-city', 'Ort', 'Berlin', 'text', 'address-level2')}</div>
            ${field('rl-country', 'Land', 'Deutschland', 'text', 'country-name')}
            <button class="btn btn-primary rl-co-next" type="submit">Weiter zur Zahlung</button>
          </form>
        </div>
        ${summary(work())}
      </div>`;

  }

  function payment(main) {
    const methods = ['PayPal', 'Kreditkarte', 'Klarna'];   // the redirect payments; invoice never leaves the shop
    main.innerHTML = `
      <div class="rl-co" data-standin="simplified checkout step drawn with production styles">
        <div class="rl-co-main">
          <ol class="rl-co-steps"><li class="is-done">Adresse</li><li aria-current="step">Zahlung</li><li>Prüfen</li></ol>
          <h2 class="rl-co-h">Zahlungsart</h2>
          <form class="rl-co-form" novalidate>
            <fieldset class="rl-co-methods"><legend class="sr-only">Zahlungsart</legend>
              ${methods.map((m, i) => `<label class="rl-co-method"><input type="radio" name="rl-method" value="${m}" ${m === method() || (!B.session.get('rl-method') && i === 0) ? 'checked' : ''}><strong class="rl-co-m-name">${m}</strong><small>${m === 'Klarna' ? 'Rechnung oder Raten' : m === 'Kreditkarte' ? 'Visa, Mastercard, American Express' : 'Mit deinem PayPal-Konto'}</small></label>`).join('')}
            </fieldset>
            <button class="btn btn-primary rl-co-next" type="submit">Kaufen</button>
          </form>
        </div>
        ${summary(work())}
      </div>`;

  }

  function provider() {
    document.documentElement.classList.add('rl-provider');
    const w = work();
    const page = B.el(`
      <div class="rl-prov" data-standin="neutral stand-in for the payment provider's own page">
        <div class="rl-prov-card">
          <p class="rl-prov-brand">${B.esc(method())}</p>
          <p class="rl-prov-line">Zahlung an LUMAS bestätigen</p>
          <p class="rl-prov-amount">${B.euro(w.price + 1490)}</p>
          <button type="button" class="rl-prov-btn">Bestätigen</button>
        </div>
      </div>`);
    document.body.appendChild(page);

  }

  function returned(main) {
    B.track('paidreturn_landing', { mm_idea: B.on('paidreturn') });
    if (!B.on('paidreturn')) return;   // today: production's empty cart stays, which is what these buyers see
    const w = work();
    const pending = B.arm() === 'pending';
    main.innerHTML = `
      <div class="rl-done">
        <div class="row">
          <div class="col-md-12 text-center mb-3"><p class="uppercase">${pending ? 'Zahlung in Prüfung' : 'Bestellung eingegangen'}</p></div>
          <div class="col-md-12 text-center mb-3 text-wrap-balance"><h2>${pending ? 'Deine Zahlung wird noch bestätigt.' : 'Danke. Deine Bestellung ist eingegangen.'}</h2></div>
          <div class="col-md-12 text-center mb-3 text-wrap-balance"><p>${pending
            ? 'Sobald sie bestätigt ist, schicken wir dir eine E-Mail. Bitte bestelle nicht noch einmal.'
            : `Die Bestätigung kommt per E-Mail${email() ? ' an ' + B.esc(email()) : ''}.`}</p></div>
        </div>
        <div class="rl-done-order">
          <img src="${B.esc(B.asset(w.thumb || w.image))}" alt="">
          <div>
            <p class="rl-co-item-title">${B.esc(w.title)}</p>
            <p class="rl-co-item-meta">${B.esc(w.artist)} · ${B.esc(B.configText(w))}</p>
            <p class="rl-co-item-meta">${pending ? '' : '<span data-standin="demo order number">Bestellnummer DE-4817362</span> · '}${B.esc(method())} · ${B.euro(w.price + 1490)}</p>
          </div>
        </div>
        <div class="text-center mt-3"><a class="btn btn-secondary" href="/">Weiter einkaufen</a></div>
      </div>`;
    B.track(pending ? 'paidreturn_pending_view' : 'paidreturn_success_view');
  }

  // Production's Vue app can re-render the page after the layer draws, which drops listeners on drawn nodes,
  // so the steps listen on the document.
  document.addEventListener('submit', e => {
    const form = e.target.closest && e.target.closest('.rl-co-form');
    if (!form) return;
    e.preventDefault();
    if (step === 'address') {
      B.session.set('rl-email', form.querySelector('#rl-email').value);
      location.href = link('payment');
    } else if (step === 'payment') {
      B.session.set('rl-method', form.querySelector('input[name="rl-method"]:checked').value);
      location.href = link('provider');
    }
  }, true);
  document.addEventListener('click', e => {
    const btn = e.target.closest && e.target.closest('.rl-prov-btn');
    if (!btn) return;
    btn.textContent = 'Wird bestätigt';
    setTimeout(() => { location.href = link('return'); }, 900);
  });

  B.ready(() => setTimeout(() => {
    const main = document.querySelector('.spc-empty-cart');
    if (!main) return;
    document.documentElement.classList.add('rl-co-page');
    if (step === 'address') address(main);
    else if (step === 'payment') payment(main);
    else if (step === 'provider') provider();
    else if (step === 'return') returned(main);
  }, 300));
})();
