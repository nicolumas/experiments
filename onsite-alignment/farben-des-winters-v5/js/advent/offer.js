/* The offer card behind a door: a work at today's price (or ended), the art drop, or a gift card; then tomorrow's
   door with a reminder file, the newsletter and the way back to the calendar. GAL.offer.init(deps), show(entry, { from }). */
(function (root) {
  'use strict';

  const G = (root.GAL = root.GAL || {});
  let D = null;
  let el = null;
  let current = null;
  let timer = null;

  const h = (tag, attrs = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) e.append(kid.nodeType ? kid : document.createTextNode(kid));
    return e;
  };

  /* deps: { t, track, lang(), now(), sched, config, fmtNum(n), size(work), onCalendar() } */
  function init(deps) {
    D = deps;
    el = document.getElementById('offer');
    /* a card left open (over midnight, past a drop's end) is redrawn when the tab comes back */
    document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'hidden') refresh(); });
  }

  const dayOf = (iso, lang) => new Intl.DateTimeFormat(lang === 'de' ? 'de-DE' : 'en-GB', lang === 'de' ? { day: '2-digit', month: '2-digit', timeZone: 'Europe/Berlin' } : { day: 'numeric', month: 'long', timeZone: 'Europe/Berlin' })
    .format(new Date(`${iso.slice(0, 10)}T12:00:00+01:00`)).replace(/(\d\d)\.(\d\d)\.?$/, '$1.$2.');

  function art(entry) {
    const src = entry.work ? `assets/art/${entry.work.code}.webp` : entry.image;
    if (!src) return null;
    const img = h('img', { class: 'offer-art', src, alt: entry.work ? `${entry.work.title}, ${entry.work.artist}` : '', draggable: 'false' });
    img.addEventListener('error', () => img.remove());
    return img;
  }

  function body(entry, from) {
    const A = G.advent;
    const { t, config } = D;
    const lang = D.lang();
    const now = D.now();
    const live = A.offerLive(entry, now);
    /* config.discount false (for now): the work at its normal price, without "today only", struck price or code */
    const deal = live && config.discount !== false;
    /* the Art Weekend: the shop takes its percentage off every edition, so the card shows that price, the regular one struck
       (user, 2 Dec 2026: "Should the cards show the Art Weekend price instead of the regular one? -> yes") */
    const awPct = !deal && entry.type === 'work' && A.artWeekendOn(config.artWeekend, now) ? config.artWeekend.pct : null;
    const w = entry.work;
    const pdp = w ? A.localUrl(config.pdpBase, w.path, lang) : null;
    const click = (type) => () => D.track('gal_offer_click', { gal_day: entry.day, gal_type: type });
    const by = w ? `${w.artist}${w.signed ? ` · ${t('signedLower')}` : ''}` : null;
    const parts = [from === 'door' ? null : art(entry)];

    if (entry.type === 'work') {
      const note = !live ? t('offerEnded') : entry.date === config.orderDeadline ? t('lastDelivery') : null;
      parts.push(
        h('p', { class: 'eyebrow' }, deal ? t('offerEyebrow', { n: entry.day, pct: entry.offerPct }) : t('door', { n: entry.day })),
        h('h2', { class: 'display', id: 'offerTitle' }, w.title),
        h('p', { class: 'by' }, by),
        note ? h('p', { class: 'offer-note' }, note) : null,
        deal || awPct ? h('p', { class: 'price' }, `${t('from')} ${A.fmtPrice(A.offerPrice(w.ab, deal ? entry.offerPct : awPct), lang)} `, h('s', {}, A.fmtPrice(w.ab, lang)))
          : h('p', { class: 'price' }, `${t('from')} ${A.fmtPrice(w.ab, lang)}`),
        deal ? code(entry) : null,
        live ? h('a', { class: 'btn offer-cta', href: pdp, onclick: click('work') }, t('secure'))
          : h('a', { class: 'link offer-cta', href: pdp, onclick: click('work_ended') }, t('toWork')));
    } else if (entry.type === 'drop') {
      const [date, time] = entry.endsAt.split('T');
      parts.push(
        h('p', { class: 'eyebrow' }, t(live && A.earlyAccess(entry, now) ? 'dropEyebrowEarly' : 'dropEyebrow', { n: entry.day })),
        h('h2', { class: 'display', id: 'offerTitle' }, w.title),
        h('p', { class: 'by' }, by),
        h('p', { class: 'meta' }, `${t('edition', { n: D.fmtNum(w.ed) })} · ${D.size(w)}`),
        h('p', { class: 'offer-note' }, live ? t('dropUntil', { date: dayOf(date, lang), time }) : t('dropEnded')),
        live ? h('p', { class: 'price' }, A.fmtPrice(w.ab, lang)) : null,
        live ? h('a', { class: 'btn offer-cta', href: pdp, onclick: click('drop') }, t('secure')) : null);
    } else if (entry.type === 'giftcard') {
      parts.push(
        h('p', { class: 'eyebrow' }, t('giftEyebrow', { n: entry.day })),
        h('h2', { class: 'display', id: 'offerTitle' }, t('giftTitle')),
        h('p', { class: 'by' }, t('giftLine')),
        h('a', { class: 'btn offer-cta', href: A.forLang(config.giftcardUrl, lang), onclick: click('giftcard') }, t('giftCta')));
    }
    parts.push(foot(now, lang, entry));
    return parts;
  }

  function code(entry) {
    const { t } = D;
    if (!entry.voucher) return h('p', { class: 'offer-code' }, t('codeLater'));
    const btn = h('button', { class: 'link', type: 'button' }, t('copyCode'));
    btn.addEventListener('click', () => {
      const done = () => { btn.textContent = t('copied'); };
      try { navigator.clipboard.writeText(entry.voucher).then(done, done); } catch (e) { done(); }
      D.track('gal_code_copy', { gal_day: entry.day });
    });
    return h('p', { class: 'offer-code' }, `${t('code')} `, h('b', {}, entry.voucher), ' ', btn);
  }

  /* the sign-up goes straight from the page to Klaviyo with the public site key (config.notify.companyId; no private key
     ever reaches the browser), twice at once (user, 1.12.2026: events, "its just one list in general"):
     - onto the general newsletter list (config.notify.listId) with consent, so Klaviyo's double opt-in follows and the
       Art News promised in the consent line arrive once confirmed;
     - as the event config.notify.event, which CRM's flow sends the code on.
     The live build shows the form only once config.notify.live is set (the flow is live). The demo always shows it but
     sends to Klaviyo only with ?klaviyo in its address, the deliberate test send. */
  const NOTIFIED = () => ((G.BUILD && G.BUILD.demo) ? 'lumasAdvent.demo.notify' : 'lumasAdvent.notify');
  const notified = () => { try { return localStorage.getItem(NOTIFIED()) === '1'; } catch (e) { return false; } };
  const markNotified = () => { try { localStorage.setItem(NOTIFIED(), '1'); } catch (e) { /* the thank-you still shows */ } };
  const KLAVIYO_REVISION = '2026-10-15';
  const klaviyo = (path, n, data) => fetch(`https://a.klaviyo.com/client/${path}?company_id=${encodeURIComponent(n.companyId)}`, {
    method: 'POST',
    headers: { 'content-type': 'application/vnd.api+json', accept: 'application/vnd.api+json', revision: KLAVIYO_REVISION },
    body: JSON.stringify({ data }),
  }).then((res) => { if (!res.ok) throw new Error(`klaviyo ${path} ${res.status}`); });
  async function sendSignup(email, n, props, source) {
    const subscription = {
      type: 'subscription',
      attributes: {
        custom_source: source,
        profile: { data: { type: 'profile', attributes: { email, subscriptions: { email: { marketing: { consent: 'SUBSCRIBED' } } } } } },
      },
      relationships: { list: { data: { type: 'list', id: n.listId } } },
    };
    const event = {
      type: 'event',
      attributes: {
        properties: props,
        metric: { data: { type: 'metric', attributes: { name: n.event } } },
        profile: { data: { type: 'profile', attributes: { email, properties: { advent_lang: props.advent_lang } } } },
      },
    };
    await Promise.all([klaviyo('subscriptions', n, subscription), klaviyo('events', n, event)]);
  }
  /* the sign-up is for a general price advantage (user, 1.12.2026: no daily emails, "just sign up to get a discount",
     "a general discount code, it doesnt need to be tied to the works"); CRM sends the code. It sits under the works
     only: under the drop (not discountable) or a gift card it would promise what the code does not cover. One per
     visitor: once signed up, later cards name the next door. advent_2026_offer_sku/door say which work it came from. */
  function notifyForm(next, lang, today, entry) {
    const { t, config } = D;
    const demo = !!(G.BUILD && G.BUILD.demo);
    const n = config.notify || {};
    if (!demo && !(n.companyId && n.listId && n.event && n.live)) return null;
    const send = n.companyId && n.listId && n.event && (!demo || /[?&]klaviyo\b/.test(location.search));
    if (!entry || entry.type !== 'work' || notified()) return null;
    const done = () => h('p', { class: 'offer-notified' }, t('notifyDone'));
    const input = h('input', { type: 'email', id: 'notifyEmail', name: 'email', autocomplete: 'email', inputmode: 'email', placeholder: t('notifyPlaceholder'), required: true });
    const btn = h('button', { class: 'btn', type: 'submit' }, t('notifyCta'));
    const msg = h('p', { class: 'msg', role: 'status', 'aria-live': 'polite' });
    const privacy = (config.privacyUrl || {})[lang];
    const form = h('form', { class: 'offer-notify', novalidate: true },
      h('label', { for: 'notifyEmail' }, t('notifyOffer')),
      h('div', { class: 'row' }, input, btn),
      msg,
      h('p', { class: 'fine' }, `${t('notifyTerms')} ${t('notifyFine')}`, privacy ? ['\u00a0', h('a', { class: 'link', href: privacy }, t('privacy')), '.'] : null));
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = input.value.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        msg.textContent = t('notifyInvalid');
        input.setAttribute('aria-invalid', 'true');
        input.focus();
        return;
      }
      input.removeAttribute('aria-invalid');
      msg.textContent = '';
      btn.disabled = true;
      try {
        if (send) {
          await sendSignup(email, n, {
            advent_2026_notify: true, advent_2026_next_door: next.day, advent_2026_signup_door: today ? today.day : null,
            advent_lang: lang, advent_source: demo ? 'pitch demo' : 'advent calendar',
            advent_2026_offer_door: entry.day, advent_2026_offer_sku: entry.work.sku,
            /* for CRM's email: the shop's own JPEG of the work (its og:image code; the CDN sends JPEG to clients that do
               not ask for WebP) and the product page in the visitor's language */
            image_url: `https://img.lumas.com/showimg_${entry.work.code}_desktop.jpg`,
            product_url: G.advent.localUrl(config.pdpBase, entry.work.path, lang),
            artwork_name: entry.work.title, artist_name: entry.work.artist,
          }, demo ? 'LUMAS Adventskalender (demo)' : 'LUMAS Adventskalender');
        }
        markNotified();
        D.track('gal_notify', { gal_day: entry.day });
        form.replaceWith(done());
      } catch (err) {
        btn.disabled = false;
        msg.textContent = t('notifyFail');
      }
    });
    return form;
  }

  /* tomorrow's door (as seen from today): the sign-up; the way back to the calendar is in the top bar. During the Art
     Weekend (20% off every edition) the works name it instead: the sign-up's code does not apply then (user, 2 Dec 2026:
     "for these dates we should exclude the newsletter sign up and just mention Art Weekend") */
  function foot(now, lang, entry) {
    const A = G.advent;
    const { t } = D;
    if (entry && entry.type === 'work' && A.artWeekendOn(D.config.artWeekend, now)) {
      return h('div', { class: 'offer-foot' }, h('p', { class: 'offer-aw' }, t('artWeekendNow')));
    }
    /* the drop and the gift cards take no code, so their own cards say what they are (user, 2 Dec 2026: "Art Drop, you
       can mention its the Last Edition before Christmas at a special price. Gutschein you can mention its Last Minute
       Gifts") */
    if (entry && entry.type === 'drop' && A.offerLive(entry, now)) return h('div', { class: 'offer-foot' }, h('p', { class: 'offer-aw' }, t('dropLast')));
    if (entry && entry.type === 'giftcard') return h('div', { class: 'offer-foot' }, h('p', { class: 'offer-aw' }, t('giftLast')));
    const today = A.todayEntry(D.sched, now);
    const next = today ? A.nextEntry(D.sched, today) : null;
    if (!next) return null;
    /* the sign-up only on days whose door is a work: none on the drop and gift card days ("they are not eligible for
       discounts") */
    const form = today.type === 'work' ? notifyForm(next, lang, today, entry) : null;
    return h('div', { class: 'offer-foot' }, form || h('p', {}, t('tomorrow', { n: next.day })));
  }

  /* top: where the card starts, just under the revealed work, so the card never covers it */
  function show(entry, { from = 'calendar', top = null } = {}) {
    current = { entry, from, top };
    const space = h('div', { class: `offer-space${from === 'door' && top === null ? ' tall' : ''}` });
    if (top !== null) space.style.height = `${top}px`;
    const card = h('div', { class: 'offer-body' }, body(entry, from));
    /* the card arrives line by line */
    [...card.children].forEach((c, i) => c.style.setProperty('--i', i));
    el.replaceChildren(space, card);
    el.scrollTop = 0;
    el.classList.add('show');
    /* when the offer ends while the card is open, it shows as ended */
    clearTimeout(timer);
    const left = G.advent.endsAtMs(entry) - D.now() + 1000;
    if (G.advent.offerLive(entry, D.now()) && left < 2147483647) timer = setTimeout(refresh, left);
  }
  function hide() { current = null; clearTimeout(timer); if (el) el.classList.remove('show'); }
  const refresh = () => { if (current) show(current.entry, { from: current.from, top: current.top }); };

  G.offer = { init, show, hide, refresh, visible: () => !!current };
})(window);
