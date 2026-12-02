/* Idea 8 · Keep the art screen clear (lens: Kurosu & Kashimura and Fogg, looks earn trust; Hassenzahl, beauty).
 * Today: the "10% auf deine erste Bestellung · Jetzt sichern" bar runs above the art on every page, checkout
 * included, and its button opens a Klaviyo sign-up (form VwHPfM) wherever it is clicked. The clone strips Klaviyo,
 * so in "today" frames the layer shows a stand-in of that sign-up step so the interruption can be seen.
 * With the idea: no offer bar on artwork pages or in checkout; home page and listings keep it.
 * Leading measure: revenue per artwork-page visitor; newsletter sign-ups as the guardrail. Events: mm_clear_*.
 */
(function () {
  const B = window.MM;
  const R = window.RL;
  if (!B || !R) return;
  const quiet = () => R.isPdp() || R.isCheckout();

  function apply() {
    if (!quiet()) return;
    if (B.on('clear')) {
      document.documentElement.classList.add('rl-clear');
      B.track('clear_view', { mm_page: R.isCheckout() ? 'checkout' : 'pdp' });
      return;
    }
    // today: the sign-up opens over the page (stand-in for Klaviyo's form)
    document.addEventListener('click', e => {
      const a = e.target.closest('[data-klaviyo-banner]');
      if (!a) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      signup();
    }, true);
    if (R.qs.get('rl-open') === 'signup') setTimeout(signup, 900);
  }

  function signup() {
    if (document.querySelector('.rl-kl')) return;
    const dlg = B.el(`
      <dialog class="rl-kl" aria-labelledby="rl-kl-h" data-standin="stand-in for Klaviyo form VwHPfM; wording approximated">
        <button type="button" class="rl-kl-x" aria-label="Schließen">${R.icon.close}</button>
        <div class="rl-kl-step">
          <p class="rl-kl-eyebrow">Art Insider</p>
          <h2 id="rl-kl-h" class="rl-kl-h" tabindex="-1" autofocus>10% auf deine erste Bestellung</h2>
          <p class="rl-kl-p">Melde dich an, und dein Code kommt per E&#8209;Mail.</p>
          <form class="rl-kl-form" novalidate>
            <label class="sr-only" for="rl-kl-mail">E-Mail</label>
            <input id="rl-kl-mail" type="email" placeholder="E-Mail-Adresse" autocomplete="email">
            <button type="submit" class="btn">Anmelden</button>
          </form>
        </div>
      </dialog>`);
    document.body.appendChild(dlg);
    const close = () => { dlg.close(); dlg.remove(); };
    dlg.querySelector('.rl-kl-x').addEventListener('click', close);
    dlg.addEventListener('cancel', close);
    dlg.querySelector('form').addEventListener('submit', e => {
      e.preventDefault();
      dlg.querySelector('.rl-kl-step').innerHTML = `
        <p class="rl-kl-eyebrow">Art Insider</p>
        <h2 class="rl-kl-h">Fast geschafft</h2>
        <p class="rl-kl-p">Bestätige deine Anmeldung in deinem Postfach. Dein Code kommt danach.</p>
        <button type="button" class="btn rl-kl-inbox">Zum Postfach</button>`;
      dlg.querySelector('.rl-kl-inbox').addEventListener('click', close);
    });
    // inside the overview's preview frames a modal would pull focus and scroll the overview; open it in place
    if (window.top !== window) { dlg.classList.add('rl-inframe'); dlg.setAttribute('open', ''); } else dlg.showModal();
    B.track('clear_signup_open', { mm_page: R.isCheckout() ? 'checkout' : 'pdp' });
  }

  B.ready(apply);
})();
