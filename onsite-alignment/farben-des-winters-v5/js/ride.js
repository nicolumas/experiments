/* Die Farben des Winters (v4): the sled ride.
   One continuous winter day on a sled, from the birch slope in the morning to the shore at last light, then the LUMAS
   gallery in the evening. One touch: tap to jump, hold to float. Flecks in the colours of the next work float over the
   hills; at each viewpoint the sled stops and the blank canvas on the hill fills with the real work.
   Plain JS, no dependencies. Music: js/audio.js. Data: data.js. */
(() => {
  'use strict';

  /* ------------------------------------------------------------ basics */

  const G = (window.GAL = window.GAL || {});
  const q = new URLSearchParams(location.search);
  let LANG = (G.LANG = q.get('lang') === 'en' ? 'en' : 'de');
  const RM = (G.RM = matchMedia('(prefers-reduced-motion: reduce)').matches);
  const SPEED = (G.SPEED = q.has('fast') ? 3 : 1);
  const AUTO = q.has('auto');
  const DATA = window.GAL_DATA;
  document.documentElement.lang = LANG;
  const $ = (s) => document.querySelector(s);
  const h = (tag, attrs = {}, ...kids) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style') el.style.cssText = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(kid));
    return el;
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const TAU = Math.PI * 2;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms / SPEED));
  const anim = (el, frames, opts = {}) => new Promise((resolve) => {
    const duration = RM ? 1 : (opts.duration ?? 400) / SPEED;
    const a = el.animate(frames, { easing: 'cubic-bezier(.23,1,.32,1)', ...opts, duration, delay: RM ? 0 : (opts.delay ?? 0) / SPEED, fill: 'forwards' });
    const last = frames[frames.length - 1];
    let done = false;
    const finish = () => { if (done) return; done = true; for (const [k, v] of Object.entries(last)) if (k !== 'offset') el.style[k] = v; a.cancel(); resolve(); };
    a.finished.then(finish, finish);
    setTimeout(finish, duration + (opts.delay ?? 0) / SPEED + 300);
  });

  /* ------------------------------------------------------------ copy */

  const COPIES = {
    de: {
      startEyebrow: 'Kunstvolle Weihnachten',
      title: 'Die Farben des Winters',
      startLede: 'Ein Wintertag auf dem Schlitten. Unterwegs stehen fünf Werke im Schnee, eines für jedes Gefühl, das sich schwer sagen lässt. Sammle ihre Farben ein. Am Abend wählst du in der Galerie das eine, das es für dich sagt: ein handsigniertes Werk.',
                  musicNote: 'Mit leiser Musik. Du kannst sie oben jederzeit ausschalten.',
      door: 'Tür {n}', toDoor: 'Direkt zur Tür', tCalendar: 'Kalender',
      calEyebrow: 'Kunstvolle Weihnachten · {date}', calToday: 'Tür {n} wartet auf dich.', calBefore: 'Tür 1 öffnet am 1. Dezember.',
      calOpensAt: 'Tür {n} öffnet heute um {time} Uhr.', byEdition: '{artist}. Edition von {n}.',
      calOpened: 'Tür {n} ist offen. Morgen öffnet Tür {m}.', calHint: 'Zieh an der Schleife, um sie zu öffnen.', allDoors: 'Alle Türen ansehen', allDoorsTitle: 'Alle Türen', close: 'Schließen', demoPrev: 'Einen Tag zurück', demoNext: 'Einen Tag weiter', demoReset: 'Neu starten', calAfter: 'Der Adventskalender ist vorbei.', direct: 'Direkt zum heutigen Werk',
      offerEyebrow: 'Tür {n} · Nur heute {pct}% off', offerEnded: 'Dieses Angebot ist vorbei.', signedLower: 'handsigniert',
      lastDelivery: 'Letzter Tag für die Lieferung bis Weihnachten', artWeekend: 'Passend zum Art Weekend am {date}',
      code: 'Code', copyCode: 'Code kopieren', copied: 'Kopiert', codeLater: 'Der Code folgt.',
      dropEyebrow: 'Tür {n} · Art Drop', dropEyebrowEarly: 'Tür {n} · Art Drop · Early Access', dropUntil: 'Nur bis {date}, {time} Uhr', dropEnded: 'Dieser Art Drop ist vorbei.',
      giftEyebrow: 'Tür {n} · Gutschein', giftTitle: 'Ein Gutschein für die Kunst', giftLine: 'Per E-Mail, sofort da, für jedes Werk bei LUMAS.', giftCta: 'Gutschein verschenken',
      tomorrow: 'Morgen öffnet Tür {n}.', remind: 'Erinner mich', newsletter: 'Zum Newsletter',
      notifyOffer: 'Melde dich an und erhalte 15\u00a0% Preisvorteil bis\u00a025.12.', notifyPlaceholder: 'Deine E-Mail-Adresse', notifyCta: 'Anmelden',
      notifyTerms: 'Gilt nicht für Art\u00a0Drops, Gutscheine und während des\u00a0Art\u00a0Weekends (4.\u00a0bis\u00a07.12.).', notifyFine: 'Ich möchte Art\u00a0News von LUMAS erhalten (jederzeit widerrufbar). Wir schützen deine\u00a0Daten; Details\u00a0in\u00a0der', privacy: 'Datenschutzerklärung', notifyInvalid: 'Bitte gib eine gültige E-Mail-Adresse ein.',
      notifyDone: 'Danke. Dein Preisvorteil kommt per E-Mail.', notifyFail: 'Das hat nicht geklappt. Bitte versuch es noch einmal.', tMusic: 'Musik', musicOn: 'Musik an', musicOff: 'Musik aus',
      howTo: 'Tippen zum Springen. Halten zum Schweben.',
      feel: { gratitude: 'Dankbarkeit', admiration: 'Bewunderung', memory: 'Erinnerung', hope: 'Hoffnung', love: 'Liebe' },
      place: { birch: 'Am Birkenhang, morgens', lake: 'Am See, vormittags', mountain: 'Am Berg, mittags', village: 'Im Dorf, zur blauen Stunde', shore: 'Am Meer, im letzten Licht' },
      ded: { birch: 'Für alles, was nie selbstverständlich war.', lake: 'Für einen Moment, der geblieben ist.', mountain: 'Für jemanden, zu dem du aufschaust.', village: 'Für alles, was noch kommt.', shore: 'Für das, was zwei Menschen verbindet.' },
            handsigned: 'Handsigniert', edition: 'Edition von {n}', from: 'ab', smallest: 'kleinste Größe', toWork: 'Zum Werk',       streetEyebrow: 'Am Abend', streetLine: 'Zu Hause brennt Licht.', streetSub: 'Deine fünf Werke warten drinnen.', enter: 'Eintreten',
      galleryEyebrow: 'Zu Hause', galleryLine: 'Welches Werk sagt es?', gallerySub: 'Tipp auf ein Werk.',
      choose: 'Dieses Werk sagt es', back: 'Zurück',
      found: { birch: 'Gefunden am Birkenhang, im ersten Licht des Tages.', lake: 'Gefunden am See, als das Eis in der Sonne lag.', mountain: 'Gefunden oben am Berg, in der Mittagssonne.', village: 'Gefunden im Dorf, als die Lichter angingen.', shore: 'Gefunden am Meer, im letzten Licht.' },
      signedBy: 'Handsigniert von {artist}. Edition von {n}.', tapMore: 'Tippen zum Weiterlesen',
      endEyebrow: 'Eine Nachricht ohne Worte', tagTo: 'Für {name}', tagNoName: 'Ohne Worte', secure: 'Werk sichern', again: 'Noch einmal fahren',
      yourDoors: 'Deine Türen', close: 'Schließen',
    },
    en: {
      startEyebrow: 'Artful Christmas',
      title: 'The Colours of Winter',
      startLede: 'One winter day on a sled. On the way, five works stand in the snow, one for each feeling that is hard to put into words. Gather their colours. In the evening, at the gallery, you choose the one that says it for you: a hand-signed work.',
                  musicNote: 'With quiet music. You can switch it off at the top at any time.',
      door: 'Door {n}', toDoor: 'Straight to the door', tCalendar: 'Calendar',
      calEyebrow: 'Artful Christmas · {date}', calToday: 'Door {n} is waiting for you.', calBefore: 'Door 1 opens on 1 December.',
      calOpensAt: 'Door {n} opens today at {time}.', byEdition: '{artist}. Edition of {n}.',
      calOpened: 'Door {n} is open. Tomorrow, door {m} opens.', calHint: 'Pull the ribbon to open it.', allDoors: 'See all doors', allDoorsTitle: 'All doors', close: 'Close', demoPrev: 'One day back', demoNext: 'One day on', demoReset: 'Start again', calAfter: 'The advent calendar has ended.', direct: "Straight to today's work",
      offerEyebrow: 'Door {n} · Today only {pct}% off', offerEnded: 'This offer has ended.', signedLower: 'hand-signed',
      lastDelivery: 'Last day for delivery by Christmas', artWeekend: 'For the Art Weekend on {date}',
      code: 'Code', copyCode: 'Copy code', copied: 'Copied', codeLater: 'The code follows.',
      dropEyebrow: 'Door {n} · Art Drop', dropEyebrowEarly: 'Door {n} · Art Drop · Early Access', dropUntil: 'Only until {date}, {time}', dropEnded: 'This art drop has ended.',
      giftEyebrow: 'Door {n} · Gift card', giftTitle: 'A gift card for art', giftLine: 'By email, instantly, for any work at LUMAS.', giftCta: 'Give a gift card',
      tomorrow: 'Tomorrow, door {n} opens.', remind: 'Remind me', newsletter: 'Newsletter',
      notifyOffer: 'Sign up for 15% off until 25\u00a0December.', notifyPlaceholder: 'Your email address', notifyCta: 'Sign up',
      notifyTerms: 'Not valid on Art\u00a0Drops, gift cards or during the\u00a0Art\u00a0Weekend (4\u00a0to\u00a07\u00a0December).', notifyFine: "I'd like to receive Art\u00a0News from LUMAS (unsubscribe at\u00a0any\u00a0time). We\u00a0protect your\u00a0data; details\u00a0in\u00a0our", privacy: 'Privacy\u00a0Policy', notifyInvalid: 'Please enter a valid email address.',
      notifyDone: 'Thank you. Your price advantage is on its way by email.', notifyFail: 'That did not work. Please try again.', tMusic: 'Music', musicOn: 'Music on', musicOff: 'Music off',
      howTo: 'Tap to jump. Hold to float.',
      feel: { gratitude: 'Gratitude', admiration: 'Admiration', memory: 'Memory', hope: 'Hope', love: 'Love' },
      place: { birch: 'The birch slope, morning', lake: 'The lake, late morning', mountain: 'The mountain, noon', village: 'The village, blue hour', shore: 'The sea, last light' },
      ded: { birch: 'For everything that was never a given.', lake: 'For a moment that stayed.', mountain: 'For someone you look up to.', village: 'For everything still to come.', shore: 'For what connects two people.' },
            handsigned: 'Hand-signed', edition: 'Edition of {n}', from: 'from', smallest: 'smallest size', toWork: 'View the work',       streetEyebrow: 'In the evening', streetLine: 'The lights are on at home.', streetSub: 'Your five works are waiting inside.', enter: 'Step inside',
      galleryEyebrow: 'At home', galleryLine: 'Which work says it?', gallerySub: 'Tap a work.',
      choose: 'This work says it', back: 'Back',
      found: { birch: 'Found on the birch slope, in the first light of the day.', lake: 'Found by the lake, while the ice lay in the sun.', mountain: 'Found high on the mountain, in the midday sun.', village: 'Found in the village, as the lights came on.', shore: 'Found by the sea, in the last light.' },
      signedBy: 'Hand-signed by {artist}. Edition of {n}.', tapMore: 'Tap to read on',
      endEyebrow: 'A message without words', tagTo: 'For {name}', tagNoName: 'Without words', secure: 'Secure your edition', again: 'Ride again',
      yourDoors: 'Your doors', close: 'Close',
    },
  };
  COPIES.de.langSwitch = 'EN'; COPIES.de.langLabel = 'English';
  COPIES.en.langSwitch = 'DE'; COPIES.en.langLabel = 'Deutsch';
  let COPY = COPIES[LANG];
  const t = (key, vars = {}) => String(key.split('.').reduce((o, k) => o?.[k], COPY) ?? key).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
  const keepTogether = (text) => {
    const words = String(text).split(' ');
    if (words.length < 3) return text;
    let out = '';
    let run = 0;
    words.forEach((word, i) => {
      if (i === 0) { out = word; run = word.length; return; }
      const glue = (i === words.length - 1 || words[i - 1].length <= 3) && run + word.length < 24;
      out += (glue ? ' ' : ' ') + word;
      run = glue ? run + 1 + word.length : word.length;
    });
    return out;
  };
  const fmtNum = (n) => n.toLocaleString(LANG === 'de' ? 'de-DE' : 'en-GB');
  const fromPrice = (n) => `${t('from')} € ${fmtNum(n)}`;
  const cm = (mm) => { const v = Math.round(mm) / 10; const s = Number.isInteger(v) ? String(v) : v.toFixed(1); return LANG === 'de' ? s.replace('.', ',') : s; };
  const size = (w) => `${cm(w.w)} × ${cm(w.h)} cm`;
  const pdp = (w) => G.advent.localUrl(DATA.config.pdpBase, w.path, LANG);

  window.dataLayer = window.dataLayer || [];
  const track = (event, payload = {}) => window.dataLayer.push({ event, gal_lang: LANG, gal_v: 'advent', ...payload });
  function workLink(w, where, { label = t('toWork'), cls = 'link', sameTab = false } = {}) {
    return h('a', {
      class: cls, href: pdp(w), target: sameTab ? null : '_blank', rel: sameTab ? null : 'noopener',
      onclick: () => {
        window.dataLayer.push({ ecommerce: null });
        window.dataLayer.push({ event: 'select_item', gal_where: where, ecommerce: { item_list_name: 'galerie_ride', items: [{ item_id: w.sku, item_name: w.title, item_brand: w.artist, price: w.ab }] } });
      },
    }, label);
  }
  const buzz = (pattern) => {
    if (RM || !navigator.vibrate) return;
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    try { navigator.vibrate(pattern); } catch (e) { /* not allowed */ }
  };
  const audio = () => G.audio || {};
  const sfx = (fn, ...a) => { try { const A = audio(); if (A[fn]) return A[fn](...a); } catch (e) { /* sound is never allowed to break the ride */ } return undefined; };

  /* ------------------------------------------------------------ the day */

  /* Each world: its plate, its feeling, how the snow behaves, what grows there, who is standing by its work. */
  const ALL_WORLDS = [
    { id: 'birch', feeling: 'gratitude', ride: 4600, slope: 0.1, mu: 0.045, hills: [[70, 1080, 0.3], [16, 420, 1.7]], props: ['birches', 'birches', 'firs', 'grass'], tint: [252, 246, 246], shade: [214, 207, 236], cast: ['winter-dog-walker', 'winter-photographer', 'playful-winter-child'],
      life: [{ id: 'cross-country-skier', depth: 'back', at: 0.15, vx: 55 }, { id: 'winter-dog-walker', depth: 'mid', at: 0.5, vx: -26 }, { id: 'snowshoe-walker', depth: 'back', at: 0.7, vx: -22 }] },
    { id: 'lake', feeling: 'memory', ride: 4400, slope: 0.035, mu: 0.007, hills: [[26, 880, 2.2], [9, 300, 0.6]], props: ['firs', 'fence', 'firs'], tint: [246, 250, 254], shade: [186, 206, 232], cast: ['snowball-thrower', 'catching-snowball', 'hot-drink-pause'],
      life: [{ id: 'cross-country-skier', depth: 'back', at: 0.1, vx: 70 }, { id: 'snowball-thrower', depth: 'mid', at: 0.42, vx: 0, pair: 'catching-snowball' }, { id: 'carrying-skis', depth: 'back', at: 0.75, vx: 24 }] },
    { id: 'mountain', feeling: 'admiration', ride: 5200, slope: 0.17, mu: 0.04, hills: [[92, 1250, 1.1], [20, 520, 2.9]], props: ['firs', 'firs', 'firs'], tint: [250, 252, 255], shade: [190, 208, 236], cast: ['downhill-skier', 'snowboarder', 'skier-resting'],
      life: [{ id: 'downhill-skier', depth: 'back', at: 0.05, vx: 150 }, { id: 'snowboarder', depth: 'back', at: 0.4, vx: 130 }, { id: 'carrying-skis', depth: 'mid', at: 0.62, vx: 22 }] },
    { id: 'village', feeling: 'hope', ride: 4600, slope: 0.085, mu: 0.045, hills: [[56, 960, 0.9], [14, 400, 2.4]], props: ['lamp', 'fence', 'firs', 'lamp'], tint: [226, 228, 246], shade: [168, 170, 214], cast: ['carrying-toboggan', 'hot-drink-pause', 'pulling-empty-sled'],
      life: [{ id: 'sledging-child', depth: 'back', at: 0.2, vx: 95 }, { id: 'carrying-toboggan', depth: 'mid', at: 0.46, vx: 28 }, { id: 'hot-drink-pause', depth: 'mid', at: 0.78, vx: 0 }] },
    { id: 'shore', feeling: 'love', ride: 4600, slope: 0.07, mu: 0.045, hills: [[52, 880, 1.6], [15, 360, 0.4]], props: ['grass', 'grass', 'fence'], tint: [252, 244, 236], shade: [214, 196, 206], cast: ['snowshoe-walker', 'winter-dog-walker', 'cross-country-skier'],
      life: [{ id: 'winter-dog-walker', depth: 'back', at: 0.15, vx: 30 }, { id: 'snowshoe-walker', depth: 'mid', at: 0.5, vx: -24 }, { id: 'playful-winter-child', depth: 'mid', at: 0.8, vx: 0 }] },
  ];
  const worldById = (id) => ALL_WORLDS.find((w) => w.id === id);
  /* the day: today's door (or the demo day); its course is one world. The 24th rides the village and runs on home;
     every other day stops at a door at the viewpoint. */
  const AD = G.advent;
  const SCHED = window.GAL_ADVENT.days;
  /* the pitch build before Advent: the plain link has no door to open yet, so it starts on door 1 with the day switcher
     (like demo/), and can be played now; the live build is never redirected */
  if (G.BUILD && G.BUILD.demo && !/[?&](day|now)=/.test(location.search) && Date.now() < AD.opensAtMs(SCHED[0])) {
    const lang = new URLSearchParams(location.search).get('lang');
    location.replace(`?day=1&demo${lang ? `&lang=${lang}` : ''}`);
  }
  const SIM_NOW = AD.simulatedNow(location.search, SCHED, !!(G.BUILD && G.BUILD.demo));
  const SIMULATED = SIM_NOW !== null;
  const NOW = SIMULATED ? SIM_NOW : Date.now();
  const DAY = AD.todayEntry(SCHED, NOW) || SCHED[0];
  const STREET_DAY = DAY.type === 'finale';
  function courseFor(e) {
    const w = worldById(STREET_DAY ? 'village' : e.world);
    w.door = !STREET_DAY;
    return [w];
  }
  const WORLDS = courseFor(DAY);
  const KIT = {};
  const PLATEAU = 1300;
  const LEAD = 420; /* the quiet start of each world before the hills begin */
  const STREET = 1500;
  const STEP = 4;
  let X = 0;
  for (const w of WORLDS) {
    w.x0 = X;
    w.rideEnd = X + LEAD + w.ride;
    w.canvasX = w.rideEnd + 640;
    w.stopX = w.canvasX - 300;
    w.x1 = w.rideEnd + PLATEAU;
    X = w.x1;
  }
  const COURSE_END = X + STREET;
  const worldAt = (x) => WORLDS.find((w) => x < w.x1) || WORLDS[WORLDS.length - 1];

  /* the snow line: a gentle downhill with hills, flat at every viewpoint and in the street */
  const N = Math.ceil(COURSE_END / STEP) + 2;
  const Y = new Float32Array(N);
  (function buildTerrain() {
    let base = 0;
    for (let i = 0; i < N; i++) {
      const x = i * STEP;
      const w = worldAt(x);
      const inRide = x >= w.x0 + LEAD * 0.4 && x < w.rideEnd;
      const env = inRide ? smooth((x - w.x0 - LEAD * 0.4) / 700) * smooth((w.rideEnd - x) / 600) : 0;
      base += w.slope * env * STEP;
      let hill = 0;
      for (const [A, L, ph] of w.hills) hill += A * Math.sin((TAU * x) / L + ph);
      /* the mountain has a couple of real kickers */
      if (w.id === 'mountain') for (const c of [0.32, 0.58, 0.82]) { const cx = w.x0 + LEAD + w.ride * c; const d = (x - cx) / 160; hill -= 48 * Math.exp(-d * d); }
      Y[i] = base + hill * env;
    }
  })();
  const groundY = (x) => {
    const f = clamp(x / STEP, 0, N - 2);
    const i = Math.floor(f);
    return Y[i] + (Y[i + 1] - Y[i]) * (f - i);
  };
  const slopeAt = (x) => (groundY(x + 6) - groundY(x - 6)) / 12;

  /* ------------------------------------------------------------ assets */

  const IMG = {};
  const loadImg = (key, src) => (IMG[key] = IMG[key] || new Promise((res) => { const i = new Image(); i.decoding = 'async'; i.onload = () => res(i); i.onerror = () => res(null); i.src = src; }));
  const ready = {};
  function want(key, src) { if (!(key in ready)) { ready[key] = null; loadImg(key, src).then((i) => { ready[key] = i; }); } return ready[key]; }
  const plateImg = (id) => want(`plate:${id}`, `assets/scenes/${id}-w.webp`);
  const layerImg = (id) => want(`layer:${id}`, `assets/layers/${id}.webp`);
  const kitImg = (id) => want(`kit:${id}`, `assets/people/kit/${id}.webp`);
  const artImg = (w) => (w.code ? want(`art:${w.code}`, `assets/art/${w.code}.webp`) : want(`img:${w.img}`, w.img));
  fetch('assets/people/kit/_meta.json').then((r) => r.json()).then((m) => Object.assign(KIT, m)).catch(() => {});
  const kitAr = (id) => (KIT[id] && KIT[id].ar) || 0.65;
  const MOVE = { 'cross-country-skier': 'ski', 'downhill-skier': 'ski', snowboarder: 'ski', 'skier-resting': 'ski', 'sledging-child': 'sled', 'snowball-thrower': 'stand', 'catching-snowball': 'stand', 'hot-drink-pause': 'stand', 'winter-photographer': 'stand' };
  const moveOf = (id) => MOVE[id] || 'walk';
  const FACES_LEFT = new Set(['winter-dog-walker', 'winter-photographer', 'pulling-empty-sled']);
  const sizeOf = (id) => (id === 'playful-winter-child' ? 0.78 : id === 'sledging-child' ? 0.8 : 1);
  const LAYER_AR = { birches: 684 / 1344, firs: 977 / 759, grass: 968 / 829, lamp: 481 / 1268, fence: 954 / 557, snowbank: 1344 / 257 };
  const LAYER_H = { birches: 360, firs: 170, grass: 96, lamp: 230, fence: 78 };

  /* a work's own colours, for the flecks that carry it (sampled once from the real image) */
  function paletteOf(img) {
    try {
      const c = document.createElement('canvas');
      c.width = 36; c.height = 36;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(img, 0, 0, 36, 36);
      const d = g.getImageData(0, 0, 36, 36).data;
      const bins = new Map();
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i]; const gg = d[i + 1]; const b = d[i + 2];
        const mx = Math.max(r, gg, b); const mn = Math.min(r, gg, b);
        const sat = mx ? (mx - mn) / mx : 0;
        if (mx < 95 || sat < 0.2 || (sat < 0.25 && mx > 215)) continue;
        const key = `${r >> 5},${gg >> 5},${b >> 5}`;
        const e = bins.get(key) || { n: 0, r: 0, g: 0, b: 0, s: 0 };
        e.n++; e.r += r; e.g += gg; e.b += b; e.s += sat;
        bins.set(key, e);
      }
      const list = [...bins.values()].map((e) => ({ c: [e.r / e.n, e.g / e.n, e.b / e.n].map(Math.round), w: e.n * (0.4 + e.s / e.n) })).sort((a, b) => b.w - a.w);
      const out = [];
      for (const e of list) { if (out.every((o) => Math.hypot(o[0] - e.c[0], o[1] - e.c[1], o[2] - e.c[2]) > 60)) out.push(e.c); if (out.length >= 5) break; }
      return out.length ? out : [[200, 120, 90]];
    } catch (e) { return [[200, 120, 90], [90, 120, 170]]; }
  }

  /* ------------------------------------------------------------ state */

  const S = {
    phase: 'start', found: [],
  };
  /* the sled */
  const sled = { x: 140, y: 0, vx: 0, vy: 0, ang: 0, ground: true, air: 0, lastGround: 0, sq: 1, sqv: 0, lean: 0, holding: false, holdT: 0, buffered: -9, moving: false, braking: false, stopAt: null, tumble: 0 };
  sled.y = groundY(sled.x);
  let H_SLED = 92;

  /* the world's things: props, flecks, cast, canvases */
  const props = [];
  const flecks = [];
  const cast = [];
  const life = [];
  const balls = [];
  const particles = [];
  const tracks = [];
  const flying = []; /* flecks on their way to the canvas */
  function populate() {
    for (const w of WORLDS) {
      /* props: some behind the snow line, some on it, a few in front of the camera */
      let x = w.x0 + 260;
      while (x < w.x1 - 200) {
        const kind = w.props[Math.floor(Math.random() * w.props.length)];
        const nearCanvas = Math.abs(x - w.canvasX) < 520;
        const depth = nearCanvas ? (Math.random() < 0.5 ? 'back' : 'mid') : Math.random() < 0.12 ? 'front' : Math.random() < 0.55 ? 'mid' : 'back';
        if (!(nearCanvas && depth === 'mid' && Math.abs(x - w.canvasX) < 360)) props.push({ kind, x, depth, s: depth === 'front' ? rnd(1.5, 2.1) : depth === 'back' ? rnd(0.42, 0.62) : rnd(0.8, 1.15), flip: Math.random() < 0.5, w });
        x += rnd(240, 620) * (kind === 'birches' ? 0.9 : 1);
      }
      /* flecks: a few low runs you meet anyway, and arcs over the crests that you only reach with a jump */
      const start = w.x0 + LEAD + 500;
      const end = w.rideEnd - 300;
      for (let fx = start; fx < end; fx += rnd(260, 380)) {
        const crest = slopeAt(fx - 60) < -0.05 && slopeAt(fx + 60) > 0.05;
        const high = crest || Math.random() < 0.38;
        const n = high ? 5 : 3;
        for (let k = 0; k < n; k++) {
          const xx = fx + k * 46;
          const arc = high ? Math.sin(((k + 0.5) / n) * Math.PI) : 0;
          flecks.push({ x: xx, y: groundY(xx) - (high ? 120 + arc * 80 : 44), w, got: false, ph: Math.random() * 6, ci: Math.floor(Math.random() * 5) });
        }
        fx += n * 46;
      }
      w.fleckTotal = flecks.filter((f) => f.w === w).length;
      w.fleckGot = 0;
      /* people waiting by the work */
      w.cast.forEach((id, i) => cast.push({ id, w, slot: i, x: null, state: 'away', hop: 0, hv: 0, ph: Math.random() * 6, delay: rnd(0, 0.9) + i * 0.35, flash: 0 }));
      for (const L of w.life) {
        const x = w.x0 + LEAD + w.ride * L.at;
        life.push({ ...L, w, x, ph: Math.random() * 6, hop: 0, hv: 0, cheered: false });
        if (L.pair) life.push({ id: L.pair, depth: L.depth, vx: 0, w, x: x + 120, ph: Math.random() * 6, hop: 0, hv: 0, cheered: false, catcher: true });
      }
    }
  }
  populate();

  /* ------------------------------------------------------------ view + camera */

  const cv = $('#ride');
  const g = cv.getContext('2d');
  let vw = 0;
  let vh = 0;
  let dpr = 1;
  let portrait = true;
  const cam = { x: 0, y: 0, z: 1, sx: 0, sy: 0, shake: 0 };
  function resize() {
    vw = innerWidth;
    vh = innerHeight;
    portrait = vw / vh < 0.9;
    dpr = Math.min(2, devicePixelRatio || 1);
    H_SLED = portrait ? 92 : 112;
    cv.width = Math.round(vw * dpr);
    cv.height = Math.round(vh * dpr);
    layoutScenes();
  }
  const baseZoom = () => (portrait ? clamp(vw / 520, 0.62, 0.86) : clamp(vh / 980, 0.78, 1.1));
  const toScreen = (x, y) => ({ x: (x - cam.x) * cam.z, y: (y - cam.y) * cam.z });

  /* ------------------------------------------------------------ input: one touch */

  const input = { down: false, any: false };
  function press() {
    if (S.phase === 'ride') {
      input.down = true;
      sled.holding = true;
      sled.holdT = 0;
      sled.buffered = now();
      if (!input.any) { input.any = true; hideHowTo(); }
    }
  }
  function release() { input.down = false; sled.holding = false; }
  const now = () => performance.now() / 1000;
  cv.addEventListener('pointerdown', (e) => { e.preventDefault(); press(); });
  addEventListener('pointerup', release);
  addEventListener('pointercancel', release);
  addEventListener('keydown', (e) => {
    if (e.target.closest && e.target.closest('input, textarea')) return;
    if (e.code === 'Space' || e.code === 'ArrowUp') { e.preventDefault(); if (!e.repeat) press(); }
  });
  addEventListener('keyup', (e) => { if (e.code === 'Space' || e.code === 'ArrowUp') release(); });

  /* ------------------------------------------------------------ physics */

  const GRAV = 1250;
  const JUMP = 560;
  const VMIN = 230;
  const VMAX = 760;
  const COYOTE = 0.11;
  const BUFFER = 0.13;
  function jump() {
    sled.ground = false;
    sled.bounced = false;
    sled.vy = Math.min(sled.vy, 0) - JUMP;
    sled.air = 0;
    sled.sqv -= 6;
    sled.buffered = -9;
    puff(sled.x - 10, groundY(sled.x), 10, 0.8);
    sfx('pluck', noteHz(4 + (S.jumps++ % 3)), { gain: 0.16 });
    buzz(6);
  }
  const noteHz = (i, oct = 1) => (audio().note ? audio().note(i, oct) : 440);
  function physics(dt) {
    const w = worldAt(sled.x);
    const gy = groundY(sled.x);
    const sl = slopeAt(sled.x);
    const ang = Math.atan(sl);
    const tnow = now();
    if (sled.ground) {
      /* gravity along the slope, a little friction, air drag, and an invisible push so the sled never stalls */
      let ax = GRAV * Math.sin(ang) * Math.cos(ang) - w.mu * GRAV * Math.cos(ang) * Math.sign(sled.vx) - 0.00042 * sled.vx * sled.vx;
      /* the child paddles with her hands: enough to beat any climb, so the sled never stalls */
      if (!sled.braking && sled.vx < VMIN) ax += 420 + Math.max(0, -GRAV * Math.sin(ang) * Math.cos(ang)) * 1.05;
      if (sled.braking) {
        const left = sled.stopAt - sled.x;
        const want = Math.max(0, Math.sqrt(Math.max(0, left) * 2 * 520));
        ax = (Math.min(want, sled.vx) - sled.vx) * 6;
        if (left < 2 || sled.vx < 4) { sled.vx = 0; ax = 0; }
      }
      sled.vx = clamp(sled.vx + ax * dt, sled.braking ? 0 : 150, VMAX);
      const nx = sled.x + sled.vx * dt;
      const ngy = groundY(nx);
      /* leave the snow when it drops away faster than you would fall */
      const fall = sled.y + sled.vy * dt + 0.5 * GRAV * dt * dt;
      const vyGround = (ngy - gy) / Math.max(dt, 1e-4);
      if (fall < ngy - 4 && sled.vx > 300 && !sled.braking) {
        sled.ground = false;
        sled.air = 0;
        sled.vy = Math.min(sled.vy, vyGround * 0.6);
      } else {
        sled.vy = vyGround;
        sled.y = ngy;
        sled.lastGround = tnow;
      }
      sled.x = nx;
      if (sled.ground && tnow - sled.buffered < BUFFER && !sled.braking) jump();
    } else {
      sled.air += dt;
      const floaty = sled.holding && sled.air < 1.05 && sled.vy > -240;
      sled.vy += GRAV * (floaty ? 0.4 : 1) * dt;
      sled.vx = clamp(sled.vx - 0.00018 * sled.vx * sled.vx * dt, 0, VMAX);
      sled.x += sled.vx * dt;
      sled.y += sled.vy * dt;
      const ng = groundY(sled.x);
      if (tnow - sled.lastGround < COYOTE && tnow - sled.buffered < 0.05 && sled.air < COYOTE) jump();
      if (sled.y >= ng) {
        /* landing: soft and springy. A real drop gives a little rebound before the runners settle, a squash that
           bounces back, a puff of powder, never a jolt */
        const impact = sled.vy - sled.vx * slopeAt(sled.x);
        sled.y = ng;
        sled.lastGround = tnow;
        sled.sqv += clamp(impact / 120, 0, 6.5);
        puff(sled.x, ng, clamp(Math.round(impact / 50), 3, 16), clamp(impact / 700, 0.5, 1.3));
        if (impact > 220) { sfx('pluck', noteHz(2, 0), { gain: clamp(impact / 6000, 0.04, 0.12) }); buzz(6); }
        if (impact > 170 && !sled.bounced && !sled.braking) {
          sled.bounced = true;
          sled.vy = -Math.min(impact * 0.26, 210);
          sled.air = 0.3;
        } else {
          sled.ground = true;
          sled.bounced = false;
          sled.vy = 0;
        }
        sled.vx = Math.max(sled.vx * 0.985, VMIN * 0.9);
        if (tnow - sled.buffered < BUFFER) jump();
      }
    }
    /* how the sled sits: along the snow on the ground, a slow nose-up or nose-down in the air */
    const height = sled.ground ? 0 : Math.max(0, groundY(sled.x) - sled.y);
    const landing = Math.atan(slopeAt(sled.x + sled.vx * 0.12));
    const near = clamp(1 - height / 90, 0, 1);
    const target = sled.ground ? ang : lerp(clamp(sled.vy / 2600, -0.18, 0.22) + landing * 0.4, landing, near);
    sled.ang = lerp(sled.ang, target, 1 - Math.exp(-(sled.ground ? 22 : 5 + near * 10) * dt));
    sled.sq += sled.sqv * dt;
    sled.sqv += (-(sled.sq - 1) * 170 - sled.sqv * 10) * dt;
    sled.lean = lerp(sled.lean, sled.holding && !sled.ground && near < 0.6 ? -0.1 : 0, 1 - Math.exp(-6 * dt));
    /* snow spray and the sled's track */
    if (sled.ground && sled.vx > 120) {
      if (Math.random() < sled.vx / 900) particles.push({ x: sled.x - 18, y: sled.y - 2, vx: -sled.vx * rnd(0.05, 0.25), vy: -rnd(40, 140), r: rnd(1.4, 3.2), life: rnd(0.4, 0.9), age: 0 });
      const lt = tracks[tracks.length - 1];
      if (!lt || sled.x - lt.x > 10) tracks.push({ x: sled.x, y: sled.y });
      if (tracks.length > 400) tracks.shift();
    }
    if (sled.braking && sled.vx > 20) for (let k = 0; k < 2; k++) particles.push({ x: sled.x + 16, y: sled.y - 2, vx: rnd(20, 160), vy: -rnd(60, 200), r: rnd(1.6, 3.6), life: rnd(0.5, 1), age: 0 });
  }
  function puff(x, y, n, k = 1) {
    if (RM) return;
    for (let i = 0; i < n; i++) particles.push({ x: x + rnd(-14, 14), y: y - 2, vx: rnd(-120, 120) * k, vy: -rnd(40, 220) * k, r: rnd(1.5, 3.6), life: rnd(0.5, 1.1), age: 0 });
  }

  /* ------------------------------------------------------------ flecks, collection */

  const W = (id) => WORLDS.find((w) => w.id === id);
  function collect(dt) {
    const cx = sled.x;
    const cy = sled.y - H_SLED * 0.55;
    for (const f of flecks) {
      if (f.got) continue;
      if (Math.abs(f.x - cx) > 60) continue;
      const fy = f.y + Math.sin(now() * 2.2 + f.ph) * 6;
      if (Math.hypot(f.x - cx, fy - cy) < 48) {
        f.got = true;
        f.w.fleckGot++;
        const k = f.w.fleckGot / Math.max(1, f.w.fleckTotal);
        S.chain = (S.chain || 0) + 1;
        sfx('pluck', noteHz(S.chain % 9, 1 + Math.floor(S.chain / 9) % 2), { gain: 0.14, pan: 0.2 });
        if (S.chain % 4 === 0) sfx('progress', k);
        flying.push({ x: f.x, y: fy, c: f.w.pal ? f.w.pal[f.ci % f.w.pal.length] : [220, 160, 90], t: 0, to: 'hud', w: f.w });
        updateRings();
      }
    }
  }

  /* ------------------------------------------------------------ drawing */

  const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  const mixc = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
  function look(x) {
    /* the snow's light changes through the day: blend each world's tint into the next across the viewpoint */
    const i = WORLDS.indexOf(worldAt(x));
    const w = WORLDS[i];
    const nx = WORLDS[i + 1];
    const k = nx ? smooth((x - (w.x1 - 700)) / 900) : 0;
    return { tint: nx ? mixc(w.tint, nx.tint, k) : w.tint, shade: nx ? mixc(w.shade, nx.shade, k) : w.shade, w, nx, k };
  }
  function drawBackdrop(L) {
    /* the painted plate of the world, drifting slowly (the far distance), crossfading into the next world's plate */
    const draw = (w, alpha) => {
      const img = plateImg(w.id);
      if (!img || alpha <= 0) return;
      const ar = img.width / img.height;
      let ph = vh * 1.08;
      let pw = ph * ar;
      if (pw < vw * 1.12) { pw = vw * 1.12; ph = pw / ar; }
      const prog = clamp((cam.x - w.x0 + vw / cam.z * 0.3) / (w.x1 - w.x0), 0, 1);
      const x = -(pw - vw) * prog;
      const y = (vh - ph) * 0.5 - vh * 0.06;
      g.globalAlpha = alpha;
      g.drawImage(img, x, y, pw, ph);
      g.globalAlpha = 1;
    };
    draw(L.w, 1);
    if (L.nx && L.k > 0) draw(L.nx, L.k);
  }
  function drawRidge(L) {
    /* a far snow ridge between the plate and the snow line: depth, and it hides where the plate's own snow begins */
    const z = cam.z;
    const base = (groundY(cam.x + vw / z * 0.5) - cam.y) * z - vh * 0.1;
    g.beginPath();
    g.moveTo(0, vh);
    for (let sx = 0; sx <= vw + 8; sx += 8) {
      const wx = cam.x * 0.45 + sx / z;
      const y = base + Math.sin(wx / 260) * 18 + Math.sin(wx / 97 + 1.3) * 7 - (sx / vw) * 6;
      g.lineTo(sx, y);
    }
    g.lineTo(vw, vh);
    g.closePath();
    const grd = g.createLinearGradient(0, base - 30, 0, vh);
    grd.addColorStop(0, rgba(mixc(L.tint, [255, 255, 255], 0.3), 0.96));
    grd.addColorStop(1, rgba(L.tint, 1));
    g.fillStyle = grd;
    g.fill();
  }
  function snowPath(x0, x1) {
    g.beginPath();
    const s0 = toScreen(x0, groundY(x0));
    g.moveTo(s0.x, s0.y);
    for (let x = x0; x <= x1; x += 6 / cam.z) { const s = toScreen(x, groundY(x)); g.lineTo(s.x, s.y); }
  }
  function drawSnow(L) {
    const x0 = cam.x - 20;
    const x1 = cam.x + vw / cam.z + 20;
    snowPath(x0, x1);
    g.lineTo(vw + 20, vh + 20);
    g.lineTo(-20, vh + 20);
    g.closePath();
    const top = toScreen(cam.x, groundY(cam.x + vw / cam.z * 0.5)).y;
    const grd = g.createLinearGradient(0, top - 40, 0, vh);
    grd.addColorStop(0, rgba(mixc(L.tint, [255, 255, 255], 0.7), 1));
    grd.addColorStop(1, rgba(L.tint, 1));
    g.fillStyle = grd;
    g.fill();
    /* gouache shadow strokes that follow the snow line */
    g.save();
    g.lineCap = 'round';
    for (const [off, wdt, a] of [[12, 16, 0.1], [38, 26, 0.045]]) {
      g.strokeStyle = rgba(L.shade, a);
      g.lineWidth = wdt * cam.z;
      g.beginPath();
      let first = true;
      for (let x = x0; x <= x1; x += 10 / cam.z) {
        const s = toScreen(x, groundY(x) + off + Math.sin(x / 140) * 4);
        if (first) { g.moveTo(s.x, s.y); first = false; } else g.lineTo(s.x, s.y);
      }
      g.stroke();
    }
    /* the bright lip of the snow */
    snowPath(x0, x1);
    g.strokeStyle = 'rgba(255,255,255,0.95)';
    g.lineWidth = 2.2 * cam.z;
    g.stroke();
    /* the sled's track */
    if (tracks.length > 2) {
      g.strokeStyle = rgba(L.shade, 0.45);
      g.lineWidth = 1.6 * cam.z;
      g.beginPath();
      tracks.forEach((p, i) => { const s = toScreen(p.x, p.y + 2); if (i === 0) g.moveTo(s.x, s.y); else g.lineTo(s.x, s.y); });
      g.stroke();
    }
    g.restore();
  }
  function drawProp(p, par) {
    const img = layerImg(p.kind);
    if (!img) return;
    const hh = LAYER_H[p.kind] * p.s;
    const ww = hh * LAYER_AR[p.kind];
    let sx;
    let sy;
    const mid = cam.x + vw / cam.z / 2;
    if (p.depth === 'front') {
      sx = vw / 2 + par * (p.x - mid) * cam.z;
      sy = vh + hh * 0.18 * cam.z;
    } else if (p.depth === 'back') {
      sx = vw / 2 + par * (p.x - mid) * cam.z;
      const base = (groundY(cam.x + vw / cam.z * 0.5) - cam.y) * cam.z - vh * 0.1;
      sy = base + Math.sin((cam.x * 0.45 + sx / cam.z) / 260) * 18 + 6;
    } else {
      const s = toScreen(p.x, groundY(p.x) + 6);
      sx = s.x;
      sy = s.y;
    }
    const W2 = ww * cam.z;
    const H2 = hh * cam.z;
    if (sx + W2 < -40 || sx - W2 > vw + 40) return;
    g.save();
    g.translate(sx, sy);
    if (p.flip) g.scale(-1, 1);
    if (p.shake) { g.rotate(Math.sin(p.shake * 40) * p.shake * 0.05); p.shake = Math.max(0, p.shake - 1 / 60); }
    g.drawImage(img, -W2 / 2, -H2, W2, H2);
    g.restore();
  }
  function drawFlecks() {
    const tt = now();
    for (const f of flecks) {
      if (f.got) continue;
      if (f.x < cam.x - 40 || f.x > cam.x + vw / cam.z + 40) continue;
      const s = toScreen(f.x, f.y + Math.sin(tt * 2.2 + f.ph) * 6);
      const c = f.w.pal ? f.w.pal[f.ci % f.w.pal.length] : [230, 190, 120];
      const r = (5.5 + Math.sin(tt * 3 + f.ph) * 0.8) * cam.z;
      const grd = g.createRadialGradient(s.x, s.y, 0, s.x, s.y, r * 3.2);
      grd.addColorStop(0, rgba(c, 0.55));
      grd.addColorStop(1, rgba(c, 0));
      g.fillStyle = grd;
      g.beginPath(); g.arc(s.x, s.y, r * 3.2, 0, TAU); g.fill();
      g.fillStyle = rgba(mixc(c, [255, 255, 255], 0.15), 1);
      g.beginPath();
      g.ellipse(s.x, s.y, r, r * 0.78, f.ph + tt * 0.6, 0, TAU);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.75)';
      g.beginPath(); g.arc(s.x - r * 0.3, s.y - r * 0.3, r * 0.28, 0, TAU); g.fill();
    }
  }
  function canvasBox(w) {
    /* the work stands on the hill at its true ratio; its size is set in screen terms at the viewpoint's zoom */
    const zStop = stopZoom(w);
    const targetH = (portrait ? vh * 0.3 : vh * 0.44) / zStop;
    let hh = targetH;
    let ww = hh * w.work.r;
    const maxW = (portrait ? vw * 0.66 : vw * 0.38) / zStop;
    if (ww > maxW) { ww = maxW; hh = ww / w.work.r; }
    const gy = groundY(w.canvasX);
    return { x: w.canvasX - ww / 2, y: gy - hh - 4, w: ww, h: hh, foot: gy };
  }
  const stopZoom = () => baseZoom() * (portrait ? 1.08 : 1.02);
  function drawCanvases() {
    for (const w of WORLDS) {
      if (!w.work) continue;
      const b = canvasBox(w);
      const s = toScreen(b.x, b.y);
      const W2 = b.w * cam.z;
      const H2 = b.h * cam.z;
      if (s.x > vw + 60 || s.x + W2 < -60) continue;
      /* the shadow on the snow and the thin side edge of the stretched canvas */
      const f = toScreen(w.canvasX, b.foot);
      const sh = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, W2 * 0.7);
      sh.addColorStop(0, 'rgba(90,110,150,0.28)');
      sh.addColorStop(1, 'rgba(90,110,150,0)');
      g.fillStyle = sh;
      g.save(); g.translate(f.x, f.y); g.scale(1, 0.12); g.beginPath(); g.arc(0, 0, W2 * 0.7, 0, TAU); g.restore(); g.fill();
      /* behind the canvas, the warm glow when it fills */
      if (w.glow > 0) {
        const cx = s.x + W2 / 2;
        const cy = s.y + H2 / 2;
        const gl = g.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W2, H2) * 1.1);
        gl.addColorStop(0, `rgba(255,236,200,${0.5 * w.glow})`);
        gl.addColorStop(1, 'rgba(255,236,200,0)');
        g.fillStyle = gl;
        g.fillRect(cx - W2 * 1.2, cy - H2 * 1.2, W2 * 2.4, H2 * 2.4);
      }
      /* the reveal: a rim of light round the work, then twinkles; drawn behind it, never over it */
      if (w.halo) drawRevealHalo(w, b);
      /* the work, bare at its true ratio: nothing is drawn over it */
      const img = artImg(w.work);
      if (img) g.drawImage(img, s.x, s.y, W2, H2);
    }
  }
  /* one kit figure, standing on the snow at world point (x, y), facing dir (1 right, -1 left), in its way of moving */
  function drawFigure(p, sx, sy, scale, dir) {
    const img = kitImg(p.id);
    if (!img) return;
    const hh = 84 * sizeOf(p.id) * scale;
    const ww = hh * kitAr(p.id);
    const mv = moveOf(p.id);
    const moving = Math.abs(p.speed || 0) > 4;
    const tt = now() + p.ph;
    let bob = 0;
    let rot = 0;
    let sq = 1;
    if (mv === 'walk' && moving) { const st = Math.sin(tt * 7.5); bob = -Math.abs(st) * hh * 0.035; rot = st * 0.03; }
    else if ((mv === 'ski' || mv === 'sled') && moving) { rot = (p.slope || 0) * 0.8 + 0.04 * dir; }
    else { sq = 1 + Math.sin(tt * 1.6) * 0.008; rot = Math.sin(tt * 0.55) * 0.012; }
    const flip = (dir < 0) !== FACES_LEFT.has(p.id);
    g.save();
    g.translate(sx, sy - p.hop * cam.z * scale);
    g.rotate(rot);
    g.scale(flip ? -1 : 1, sq);
    g.drawImage(img, (-ww / 2) * cam.z, (-hh + bob) * cam.z, ww * cam.z, hh * cam.z);
    g.restore();
    /* the photographer's flash */
    if (p.flash > 0) {
      const lx = sx + dir * ww * 0.28 * cam.z;
      const ly = sy - hh * 0.86 * cam.z;
      const r = 26 * cam.z * scale;
      const gl = g.createRadialGradient(lx, ly, 0, lx, ly, r);
      gl.addColorStop(0, `rgba(255,255,255,${p.flash})`);
      gl.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gl;
      g.beginPath(); g.arc(lx, ly, r, 0, TAU); g.fill();
    }
  }
  /* the people by each work: they come as you approach, then breathe, shift their weight and look at the work */
  function updateCast(dt) {
    for (const p of cast) {
      if (!p.w.work) continue;
      const bx = canvasBox(p.w);
      const spot = p.slot === 0 ? bx.x - 200 : bx.x + bx.w + (p.slot === 1 ? 52 : 132);
      const side = p.slot === 0 ? -1 : 1;
      if (p.x == null) p.x = spot + side * (moveOf(p.id) === 'ski' ? 760 : 420);
      if (p.state === 'away' && sled.x > bx.x - 1300) { p.state = 'coming'; p.t0 = now() + p.delay / SPEED; }
      if (p.state === 'coming' && now() > p.t0) {
        const mv = moveOf(p.id);
        const d = spot - p.x;
        const v = mv === 'ski' ? 260 : mv === 'sled' ? 200 : 70;
        p.speed = Math.sign(d) * Math.min(Math.abs(d) * (mv === 'ski' ? 2.2 : 3), v);
        p.x += p.speed * dt;
        p.slope = slopeAt(p.x);
        if (Math.abs(d) < 2) {
          p.state = 'here';
          p.speed = 0;
          if (mv === 'ski') puff(p.x + side * -10, groundY(p.x), 8, 0.7);
        }
      }
      p.hv += (-p.hop * 90 - p.hv * 9) * dt;
      p.hop += p.hv * dt;
      if (p.hop < 0 && p.hv < 0) { p.hop = 0; p.hv = 0; }
      p.flash = Math.max(0, p.flash - dt * 3);
    }
  }
  function drawCast() {
    for (const p of cast) {
      if (!p.w.work || p.x == null) continue;
      const s = toScreen(p.x, groundY(p.x) + 3);
      if (s.x < -90 || s.x > vw + 90) continue;
      const bx = canvasBox(p.w);
      const dir = p.state === 'coming' && Math.abs(p.speed) > 4 ? Math.sign(p.speed) : p.x < bx.x + bx.w / 2 ? 1 : -1;
      drawFigure(p, s.x, s.y, 1, dir);
    }
  }
  /* passers-by in the landscape: skiers and walkers going about their day, a snowball flying between two friends;
     the ones near the track hop and cheer as the sled goes by */
  function updateLife(dt) {
    for (const p of life) {
      p.x += p.vx * dt;
      p.speed = p.vx;
      p.slope = p.depth === 'mid' ? slopeAt(p.x) : 0;
      if (p.depth === 'mid' && !p.cheered && Math.abs(p.x - sled.x) < 90 && S.phase === 'ride') { p.cheered = true; p.hv = rnd(150, 210); }
      p.hv += (-p.hop * 90 - p.hv * 9) * dt;
      p.hop += p.hv * dt;
      if (p.hop < 0 && p.hv < 0) { p.hop = 0; p.hv = 0; }
      if (p.pair && (p.nextBall ?? 0) < now()) {
        const mate = life.find((m) => m.catcher && m.w === p.w);
        if (mate && Math.abs(p.x - cam.x - vw / cam.z / 2) < vw / cam.z) balls.push({ x0: p.x + 20, x1: mate.x - 18, t: 0, back: (p.balls = (p.balls || 0) + 1) % 2 === 0 });
        p.nextBall = now() + rnd(1.8, 2.8);
      }
    }
    for (let i = balls.length - 1; i >= 0; i--) { balls[i].t += dt / 0.85; if (balls[i].t >= 1) balls.splice(i, 1); }
  }
  function drawLife(depth) {
    const mid = cam.x + vw / cam.z / 2;
    for (const p of life) {
      if (p.depth !== depth) continue;
      let sx;
      let sy;
      let sc = 1;
      if (depth === 'back') {
        sx = vw / 2 + 0.45 * (p.x - mid) * cam.z;
        const base = (groundY(cam.x + vw / cam.z * 0.5) - cam.y) * cam.z - vh * 0.1;
        sy = base + Math.sin((cam.x * 0.45 + sx / cam.z) / 260) * 18 + 8;
        sc = 0.5;
      } else {
        const s = toScreen(p.x, groundY(p.x) + 3);
        sx = s.x;
        sy = s.y;
      }
      if (sx < -80 || sx > vw + 80) continue;
      const dir = p.vx ? Math.sign(p.vx) : p.catcher ? -1 : p.pair ? 1 : sled.x < p.x ? -1 : 1;
      drawFigure(p, sx, sy, sc, dir);
    }
    if (depth === 'mid') {
      for (const b of balls) {
        const a = b.back ? b.x1 : b.x0;
        const c = b.back ? b.x0 : b.x1;
        const x = lerp(a, c, b.t);
        const y = lerp(groundY(a), groundY(c), b.t) - 70 - Math.sin(b.t * Math.PI) * 60;
        const s = toScreen(x, y);
        g.fillStyle = '#fff';
        g.strokeStyle = 'rgba(150,170,205,0.7)';
        g.lineWidth = 1;
        g.beginPath(); g.arc(s.x, s.y, 4.2 * cam.z, 0, TAU); g.fill(); g.stroke();
      }
    }
  }
  /* where the runners touch the snow in the kit drawing, and the tilt they are drawn with */
  const RUNNER = { cx: 0.57, cy: 0.887, tilt: Math.atan(0.1029) };
  function drawSled() {
    const img = kitImg('sledging-child');
    if (!img) return;
    const hh = H_SLED / RUNNER.cy;
    const ww = hh * kitAr('sledging-child');
    const s = toScreen(sled.x, sled.y + 1);
    g.save();
    g.translate(s.x, s.y);
    g.rotate(sled.ang + sled.lean - RUNNER.tilt);
    g.scale(1 / Math.sqrt(sled.sq), sled.sq);
    g.drawImage(img, -RUNNER.cx * ww * cam.z, -RUNNER.cy * hh * cam.z, ww * cam.z, hh * cam.z);
    g.restore();
  }
  /* the screen rects of the works standing in view: nothing small is ever drawn over them */
  function artRects() {
    const out = [];
    for (const w of WORLDS) {
      if (!w.work) continue;
      const b = canvasBox(w);
      const s0 = toScreen(b.x, b.y);
      if (s0.x > vw || s0.x + b.w * cam.z < 0) continue;
      out.push({ x: s0.x - 2, y: s0.y - 2, w: b.w * cam.z + 4, h: b.h * cam.z + 4 });
    }
    return out;
  }
  const inRects = (rs, x, y) => rs.some((r) => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h);
  function drawParticles(dt) {
    const rs = artRects();
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.age += dt;
      if (p.age > p.life) { particles.splice(i, 1); continue; }
      p.vy += 520 * dt;
      p.vx *= 0.96;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const s = toScreen(p.x, p.y);
      if (inRects(rs, s.x, s.y)) continue;
      g.fillStyle = `rgba(255,255,255,${0.9 * (1 - p.age / p.life)})`;
      g.beginPath(); g.arc(s.x, s.y, p.r * cam.z, 0, TAU); g.fill();
    }
  }
  function drawFlying(dt) {
    for (let i = flying.length - 1; i >= 0; i--) {
      const f = flying[i];
      f.t += dt / (f.to === 'hud' ? 0.65 : 0.9);
      let sx;
      let sy;
      if (f.to === 'hud') {
        const ring = ringPos(f.w);
        const s0 = toScreen(f.x, f.y);
        const e = smooth(f.t);
        sx = lerp(s0.x, ring.x, e);
        sy = lerp(s0.y, ring.y, e) - Math.sin(e * Math.PI) * 60;
      } else {
        const e = smooth(f.t);
        const a = toScreen(f.x, f.y);
        const b = toScreen(f.tx, f.ty);
        sx = lerp(a.x, b.x, e);
        sy = lerp(a.y, b.y, e) - Math.sin(e * Math.PI) * f.arc;
      }
      if (f.t >= 1) { flying.splice(i, 1); continue; }
      g.fillStyle = rgba(f.c, 0.95);
      g.beginPath(); g.arc(sx, sy, 4.6 * (1 - f.t * 0.4), 0, TAU); g.fill();
    }
  }
  function drawFalling(dt) {
    /* gentle snowfall over the whole picture */
    if (RM) return;
    if (!drawFalling.p) drawFalling.p = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), d: Math.random(), ph: Math.random() * 6 }));
    for (const p of drawFalling.p) {
      p.y += (0.02 + p.d * 0.05) * dt;
      p.x += (Math.sin(now() * 0.6 + p.ph) * 0.004 - (sled.vx / 6000) * (0.4 + p.d)) * dt * 6;
      if (p.y > 1.02) { p.y = -0.02; p.x = Math.random(); }
      if (p.x < -0.02) p.x = 1.02;
      if (p.x > 1.02) p.x = -0.02;
      g.fillStyle = `rgba(255,255,255,${0.5 + p.d * 0.45})`;
      g.beginPath(); g.arc(p.x * vw, p.y * vh, 0.8 + p.d * 2, 0, TAU); g.fill();
    }
  }

  /* ------------------------------------------------------------ the camera */

  function updateCamera(dt) {
    let z = baseZoom() * (1 - 0.07 * clamp((sled.vx - VMIN) / (VMAX - VMIN), 0, 1));
    let tx = sled.x - (vw / z) * (portrait ? 0.3 : 0.32) + sled.vx * 0.16;
    let ty = sled.y - (vh / z) * (S.phase === 'start' && portrait ? 0.24 : portrait ? 0.6 : 0.62);
    if (S.view) {
      /* at a viewpoint: frame the work and the sled together */
      const w = S.view;
      const b = canvasBox(w);
      z = stopZoom(w);
      const left = Math.min(sled.x - 60, b.x - 40);
      const right = b.x + b.w + (portrait ? 40 : 260);
      tx = (left + right) / 2 - vw / z / 2;
      ty = S.cardUp
        /* the card is up: lift the work so its centre sits at 24% (phone) or 30% (desktop) of the screen, see revealedArtBottom */
        ? b.y + b.h * 0.5 - (vh / z) * (portrait ? 0.24 : 0.3)
        : b.y + b.h * (portrait ? 0.5 : 0.56) - (vh / z) * (portrait ? 0.4 : 0.46);
    }
    const k = 1 - Math.exp(-(S.view ? 2.4 : 5) * dt);
    cam.z = lerp(cam.z || z, z, 1 - Math.exp(-2.2 * dt));
    cam.x = lerp(cam.x, tx, k);
    cam.y = lerp(cam.y, ty, 1 - Math.exp(-(S.view ? 2.4 : 3.2) * dt));
    if (cam.shake > 0) {
      cam.shake = Math.max(0, cam.shake - dt * 18);
      cam.x += Math.sin(now() * 77) * cam.shake / cam.z;
      cam.y += Math.cos(now() * 59) * cam.shake / cam.z;
    }
  }

  /* straight to the target, for "Direkt zur Tür": the camera must not still be panning when the door opens */
  const snapCamera = () => updateCamera(60);

  /* ------------------------------------------------------------ the loop */

  let last = performance.now();
  let slow = 1;
  function frame(tms) {
    const raw = Math.min(0.05, (tms - last) / 1000);
    last = tms;
    const dt = raw * SPEED * slow;
    if (S.phase === 'ride' || S.phase === 'door' || S.phase === 'revealed' || S.phase === 'start' || S.phase === 'toStreet') {
      if (S.phase === 'ride') { physics(dt); collect(dt); checkViewpoint(); }
      if (S.phase === 'toStreet') physics(dt);
      updateCast(dt);
      updateLife(dt);
      updateCamera(raw * SPEED);
      const L = look(cam.x + vw / cam.z * 0.5);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.fillStyle = rgba(L.tint, 1);
      g.fillRect(0, 0, vw, vh);
      drawBackdrop(L);
      drawRidge(L);
      for (const p of props) if (p.depth === 'back') drawProp(p, 0.45);
      drawLife('back');
      drawSnow(L);
      drawFalling(raw * SPEED);
      for (const p of props) if (p.depth === 'mid') drawProp(p, 1);
      drawLife('mid');
      drawCanvases();
      drawCast();
      drawFlecks();
      drawSled();
      drawParticles(dt);
      for (const p of props) if (p.depth === 'front') drawProp(p, 1.35);
      drawFlying(raw * SPEED);
      placeTapHint();
      placeDoorHost();
    }
    requestAnimationFrame(frame);
  }

  /* ------------------------------------------------------------ viewpoints */

  function checkViewpoint() {
    const w = WORLDS[0];
    if (w.done) return;
    if (S.worldId !== w.id) { S.worldId = w.id; sfx('setScene', w.id); updateRings(); }
    if (!w.door) {
      /* a street day: the slope runs on into town */
      if (sled.x > w.rideEnd + 200) { w.done = true; S.phase = 'toStreet'; rideToStreet(); }
      return;
    }
    if (!w.work) return;
    if (sled.x > canvasBox(w).x - 640 && !sled.braking) {
      sled.braking = true;
      sled.stopAt = canvasBox(w).x - 70;
      sled.holding = false;
      sfx('air', { dur: 1.1, f: 1900, q: 0.6, gain: 0.04, attack: 0.08 });
    }
    if (sled.braking && sled.vx === 0 && sled.ground) arriveAtDoor(w, { skipped: false });
  }
  /* the sled stops in front of today's work: the door takes over (G.ride.onDoor, see the door module) */
  async function arriveAtDoor(w, info) {
    if (S.phase !== 'ride') return;
    w.done = true;
    S.phase = 'door';
    S.view = w;
    hideCaption();
    hideHowTo();
    showToDoor(false);
    track('gal_door_open', { gal_day: DAY.day, gal_world: w.id, gal_gesture: DAY.gesture, gal_path: info.skipped ? 'skip' : 'ride' });
    await G.ride.onDoor(w, info);
  }

  /* ------------------------------------------------------------ the door: today's covering on the work */

  /* the covering is mounted with the work and rides in with it; it takes input only once the sled has stopped */
  const doorLayer = $('#doorhost');
  const store = (() => { try { return window.localStorage; } catch (e) { return null; } })() || { getItem: () => null, setItem: () => {} };
  /* doors opened in this page session count even when storage is blocked */
  const sessionOpened = new Set();
  const openedNow = () => { const s = AD.loadOpened(store, SIMULATED); sessionOpened.forEach((d) => s.add(d)); return s; };
  const markOpened = (day) => { sessionOpened.add(day); AD.saveOpened(store, SIMULATED, day); };
  const nowMs = () => (SIMULATED ? SIM_NOW : Date.now());
  function mountDoor(w) {
    const host = h('div', { class: 'd-host' });
    doorLayer.replaceChildren(host);
    const b = canvasBox(w);
    const z = stopZoom();
    S.door = { w, host, gesture: G.gestures.prepare(DAY.gesture, { host, rect: { w: b.w * z, h: b.h * z }, palette: w.pal || [], boost: 0, lang: LANG }) };
  }
  function placeDoorHost() {
    const d = S.door;
    if (!d) return;
    const b = canvasBox(d.w);
    const s = toScreen(b.x, b.y);
    const W2 = b.w * cam.z;
    const H2 = b.h * cam.z;
    const near = s.x < vw * 2.5 && s.x + W2 > -vw * 1.5;
    d.host.style.display = near ? '' : 'none';
    if (near) {
      d.host.style.width = `${W2}px`;
      d.host.style.height = `${H2}px`;
      d.host.style.transform = `translate3d(${s.x}px, ${s.y}px, 0)`;
    }
  }
  /* at the door: the colours gathered on the way fly into the covering, then today's gesture opens it */
  async function openDoor(w, { skipped }) {
    if (!skipped && w.fleckGot) {
      const b = canvasBox(w);
      const n = Math.max(6, Math.min(26, w.fleckGot + 4));
      for (let i = 0; i < n; i++) {
        setTimeout(() => flying.push({ x: sled.x, y: sled.y - H_SLED * 0.6, tx: b.x + rnd(0.1, 0.9) * b.w, ty: b.y + rnd(0.1, 0.9) * b.h, arc: rnd(40, 120), c: w.pal ? w.pal[i % w.pal.length] : [220, 160, 90], t: 0, to: 'canvas' }), (i * 55) / SPEED);
      }
      await wait(900 + n * 55);
      for (let i = flying.length - 1; i >= 0; i--) if (flying[i].to === 'canvas') flying.splice(i, 1);
    }
    caption(() => ({ eyebrow: `${t('door', { n: DAY.day })} · ${t(`place.${w.id}`)}` }), { instant: true });
    doorLayer.classList.add('active');
    const how = await S.door.gesture.start({ skipped, rm: RM, ui: $('#capDoor'), boost: clamp((w.fleckGot || 0) / Math.max(1, w.fleckTotal || 1), 0, 1) });
    doorLayer.classList.remove('active');
    doorOpened(how, w.id);
  }
  /* every door ends the same way: counted once, a little music, the offer card */
  async function doorOpened(how, sceneId, artBottom = null) {
    track('gal_gesture', { gal_day: DAY.day, gal_how: how });
    markOpened(DAY.day);
    S.flyHome = { day: DAY.day };
    if (artBottom === null) {
      S.cardUp = true;
      artBottom = revealedArtBottom();
      WORLDS[0].halo = makeRevealHalo(WORLDS[0]);
      WORLDS[0].haloT0 = performance.now();
    }
    sfx('peak', sceneId);
    sfx('chime', 2);
    buzz([12, 50, 22]);
    hideCaption();
    S.phase = 'revealed';
    $('#btnCalendar').hidden = false;
    /* a beat with the work alone, then the card */
    await wait(1100);
    if (S.phase !== 'revealed' || G.calendar.visible()) return;
    G.offer.show(DAY, { from: 'door', top: Math.round(artBottom + 16) });
  }
  /* the reveal: a clean rim of light blooms round the work and fades, a few twinkles at its edges; after
     about two and a half seconds nothing of it is left */
  const RIM_PEAK = 0.35;
  const RIM_END = 1.8;
  function makeRevealHalo(w) {
    const b = canvasBox(w);
    const per = b.w + 2 * b.h;
    return Array.from({ length: 9 }, (_, i) => {
      let d = ((i + rnd(0.2, 0.8)) / 9) * per;
      let p;
      if (d < b.h) p = [b.x, b.y + b.h - d, -1, 0];
      else if ((d -= b.h) < b.w) p = [b.x + d, b.y, 0, -1];
      else p = [b.x + b.w, b.y + (d - b.w), 1, 0];
      const out = rnd(10, 22);
      return { x: p[0] + p[2] * out, y: p[1] + p[3] * out, at: rnd(0.15, 1.5), life: rnd(0.7, 1.0) };
    });
  }
  function drawRevealHalo(w, b) {
    w.haloDrawn = (w.haloDrawn || 0) + 1;
    const tt = RM ? RIM_END : ((performance.now() - w.haloT0) / 1000) * SPEED;
    if (tt < RIM_END) {
      const a = tt < RIM_PEAK ? smooth(tt / RIM_PEAK) : 1 - smooth((tt - RIM_PEAK) / (RIM_END - RIM_PEAK));
      const s = toScreen(b.x, b.y);
      g.save();
      g.shadowColor = `rgba(255,250,238,${0.9 * a})`;
      g.shadowBlur = 34 * Math.min(2, cam.z);
      g.fillStyle = `rgba(255,250,238,${a})`;
      g.fillRect(s.x, s.y, b.w * cam.z, b.h * cam.z);
      g.restore();
    }
    for (const t of w.halo) {
      const k = (tt - t.at) / t.life;
      if (k <= 0 || k >= 1) continue;
      const a = Math.sin(k * Math.PI);
      const s2 = toScreen(t.x, t.y);
      const L = 4 + 5 * a;
      g.strokeStyle = `rgba(255,255,255,${a})`;
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(s2.x - L, s2.y); g.lineTo(s2.x + L, s2.y);
      g.moveTo(s2.x, s2.y - L); g.lineTo(s2.x, s2.y + L);
      g.stroke();
    }
  }
  /* where the work's lower edge settles once the camera has lifted it for the card (see updateCamera) */
  function revealedArtBottom() {
    const b = canvasBox(WORLDS[0]);
    return b.h * stopZoom() * 0.5 + vh * (portrait ? 0.24 : 0.3);
  }
  /* "Direkt zur Tür": the sled is set down in front of the work (or the street, on a street day) */
  function showToDoor(on) {
    $('#btnToDoor').hidden = !on;
    $('#ui').classList.toggle('demo-on', on);
  }
  function toDoor() {
    if (S.phase !== 'ride') return;
    const w = WORLDS[0];
    track('gal_ride_skip', { gal_day: DAY.day });
    if (!w.door) { w.done = true; showToDoor(false); S.phase = 'toStreet'; rideToStreet(); return; }
    const b = canvasBox(w);
    sled.x = b.x - 70;
    sled.y = groundY(sled.x);
    sled.vx = 0;
    sled.vy = 0;
    sled.ground = true;
    sled.braking = true;
    sled.stopAt = sled.x;
    arriveAtDoor(w, { skipped: true });
    snapCamera();
  }

  /* ------------------------------------------------------------ the rings: what you have gathered */

  function buildRings() {
    const el = $('#rings');
    el.replaceChildren(...WORLDS.map((w) => h('i', { 'data-id': w.id })));
    el.hidden = false;
    updateRings();
  }
  function updateRings() {
    for (const w of WORLDS) {
      const i = document.querySelector(`#rings [data-id="${w.id}"]`);
      if (!i) continue;
      const c = w.pal ? w.pal[0] : [29, 29, 29];
      i.style.setProperty('--c', rgba(c, 1));
      i.style.setProperty('--p', String(w.done ? 1 : (w.fleckGot || 0) / Math.max(1, w.fleckTotal)));
      i.classList.toggle('now', S.worldId === w.id && !w.done);
      i.classList.toggle('done', !!w.done);
    }
  }
  function ringPos(w) {
    const i = document.querySelector(`#rings [data-id="${w.id}"]`);
    if (!i) return { x: 40, y: 60 };
    const r = i.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  /* ------------------------------------------------------------ the first slope: a hint that leaves once you jump */

  const tap = $('#taphint');
  let howToShown = false;
  function showHowTo() {
    if (S.phase !== 'ride') return;
    if (howToShown || input.any) return;
    howToShown = true;
    caption(() => ({ eyebrow: `${t('door', { n: DAY.day })} · ${t(`place.${WORLDS[0].id}`)}`, line: t('howTo') }));
    tap.classList.add('on');
  }
  function hideHowTo() { tap.classList.remove('on'); if (howToShown) hideCaption(); }
  function placeTapHint() {
    if (!tap.classList.contains('on')) return;
    const s = toScreen(sled.x + 10, sled.y - H_SLED * 0.5);
    tap.style.transform = `translate3d(${s.x}px, ${s.y}px, 0)`;
  }

  /* ------------------------------------------------------------ UI */

  const cap = $('#caption');
  let capT = null;
  let capSpec = null;
  /* a caption is given as a function, so a language switch can draw it again in the other language */
  function caption(spec, { instant = false } = {}) {
    capSpec = typeof spec === 'function' ? spec : () => spec;
    const { eyebrow = '', line = '', sub = '', row = [] } = capSpec();
    clearTimeout(capT);
    const apply = () => {
      $('#capEyebrow').textContent = eyebrow;
      $('#capLine').textContent = keepTogether(line);
      $('#capSub').textContent = keepTogether(sub);
      $('#capRow').replaceChildren(...row.filter(Boolean));
      cap.classList.remove('out');
    };
    if (instant || cap.classList.contains('out')) { apply(); return; }
    cap.classList.add('out');
    capT = setTimeout(apply, RM ? 0 : 260);
  }
  const hideCaption = () => { clearTimeout(capT); capSpec = null; cap.classList.add('out'); };
  /* ------------------------------------------------------------ home: the house in the evening and the living room
     (the phases keep their old names, 'street' and 'gallery') */

  const anchors = {
    street: { door: { w: [0.625, 0.447, 0.7, 0.726], t: [0.672, 0.476, 0.853, 0.7] } },
    gallery: {
      wall: { w: [0.2, 0.1, 0.74, 0.47], t: [0.12, 0.13, 0.88, 0.44] },
    },
    /* the calendar: the parcel in the snow (numbers from _build/opening/make_opening.py): where the painted parcel
       stood, where an opened work stands (between the couple and the skier, its foot on the snow line), the words */
    snow: {
      parcel: { w: [0.3533, 0.2744, 0.6548, 0.6256], t: [0.2658, 0.2285, 0.7473, 0.404] },
      stand: { w: [0.3295, 0, 0.5873, 0.6244], t: [0.2277, 0, 0.6394, 0.4034] },
      words: { w: [0.2203, 0.7634, 0.7797, 0.9268], t: [0.0534, 0.4729, 0.9466, 0.5545] },
    },
  };
  function plateBox(ar) {
    let pw;
    let ph;
    if (vw / vh > ar) { pw = vw; ph = vw / ar; } else { ph = vh; pw = vh * ar; }
    return { x0: (vw - pw) / 2, y0: (vh - ph) / 2, pw, ph };
  }
  const o = () => (portrait ? 't' : 'w');
  function rectOn(box, key, scene) {
    const [x1, y1, x2, y2] = anchors[scene][key][o()];
    return { x: box.x0 + x1 * box.pw, y: box.y0 + y1 * box.ph, w: (x2 - x1) * box.pw, h: (y2 - y1) * box.ph };
  }
  function hangLayout(works, rect, { gapK = 0.07, maxHK = 0.6, fill = 0.9 } = {}) {
    const n = works.length;
    const splits = { 5: [[5], [2, 3], [3, 2], [2, 2, 1], [1, 2, 2], [2, 1, 2]], 4: [[4], [2, 2]], 3: [[3], [1, 2]], 2: [[2]], 1: [[1]] }[n] || [[n]];
    const gap = rect.w * gapK * 0.6;
    let best = null;
    for (const split of splits) {
      let i = 0;
      const rows = split.map((k) => { const r = works.slice(i, i + k); i += k; return r; });
      let hs = rows.map((r) => Math.min(rect.h * maxHK, (rect.w * fill - gap * (r.length - 1)) / r.reduce((s, w) => s + w.r, 0)));
      const vg = gap * (rows.length - 1);
      const sum = hs.reduce((s, x) => s + x, 0);
      if (sum + vg > rect.h * fill) hs = hs.map((x) => (x * (rect.h * fill - vg)) / sum);
      const score = Math.min(...rows.flatMap((r, ri) => r.map((w) => hs[ri] * hs[ri] * w.r)));
      if (!best || score > best.score) best = { score, rows, hs };
    }
    const out = [];
    const totalH = best.hs.reduce((s, x) => s + x, 0) + gap * (best.rows.length - 1);
    let y = rect.y + (rect.h - totalH) / 2;
    best.rows.forEach((r, ri) => {
      const hh = best.hs[ri];
      const rowW = r.reduce((s, w) => s + hh * w.r, 0) + gap * (r.length - 1);
      let x = rect.x + (rect.w - rowW) / 2;
      for (const w of r) { out.push({ work: w, x: x + (hh * w.r) / 2, y: y + hh / 2, w: hh * w.r, h: hh }); x += hh * w.r + gap; }
      y += hh + gap;
    });
    return out;
  }
  /* the 24th hangs the five opened works with the best revenue rank */
  const wallEntries = () => AD.wallPicks(SCHED, [...openedNow()], 5, nowMs());
  const artSrc = (w) => (w.code ? `assets/art/${w.code}.webp` : w.img);

  /* the house in the evening: the window lit, the green door with its wreath; the sled stops at the door */
  function buildStreet() {
    const el = $('#street');
    const box = plateBox(portrait ? 752 / 1344 : 1344 / 752);
    const door = rectOn(box, 'door', 'street');
    const sledW = Math.min(vw * 0.2, door.h * 0.42);
    const sledH = sledW / kitAr('sledging-child');
    const doorBtn = h('button', { class: 'door call', type: 'button', 'aria-label': t('enter'), style: `left:${door.x}px;top:${door.y}px;width:${door.w}px;height:${door.h}px` });
    const sledder = h('div', { class: 'sledder', style: `width:${sledW}px;height:${sledH}px` }, h('img', { src: 'assets/people/kit/sledging-child.webp', alt: '' }));
    el.replaceChildren(
      h('img', { class: 'plate', src: 'assets/scenes/home-out-' + o() + '.webp', alt: '', style: `left:${box.x0}px;top:${box.y0}px;width:${box.pw}px;height:${box.ph}px` }),
      h('div', { class: 'layer' }, doorBtn, sledder));
    return { door, doorBtn, sledder, sledW, sledH, groundY: door.y + door.h + vh * 0.025 };
  }
  async function rideToStreet() {
    /* the last slope runs home: the snow brightens to white and the house is there */
    const wo = $('#whiteout');
    showToDoor(false);
    sfx('setScene', 'street');
    await anim(wo, [{ opacity: 0 }, { opacity: 1 }], { duration: 900, easing: 'ease-in' });
    S.phase = 'street';
    const st = buildStreet();
    S.street = st;
    $('#street').hidden = false;
    $('#rings').hidden = true;
    const from = -st.sledW;
    const to = st.door.x + st.door.w * 0.5 - st.sledW * 0.9;
    st.sledder.style.transform = `translate3d(${from}px, ${st.groundY - st.sledH}px, 0)`;
    anim(wo, [{ opacity: 1 }, { opacity: 0 }], { duration: 900, easing: 'ease-out' });
    track('gal_street');
    await anim(st.sledder, [{ transform: `translate3d(${from}px, ${st.groundY - st.sledH}px, 0)` }, { transform: `translate3d(${to}px, ${st.groundY - st.sledH}px, 0) rotate(-2deg)`, offset: 0.92 }, { transform: `translate3d(${to}px, ${st.groundY - st.sledH}px, 0)` }], { duration: 2600, easing: 'cubic-bezier(.2,.7,.25,1)' });
    await new Promise((resolve) => {
      S.enterGo = resolve;
      caption(() => ({ eyebrow: t('streetEyebrow'), line: t('streetLine'), sub: t('streetSub'), row: [h('button', { class: 'btn', type: 'button', onclick: () => S.enterGo && S.enterGo() }, t('enter'))] }));
      S.street.doorBtn.addEventListener('click', resolve, { once: true });
      if (AUTO) setTimeout(resolve, 900 / SPEED);
    });
    hideCaption();
    sfx('door');
    track('gal_door');
    await enterGallery(st.door);
  }
  async function enterGallery(door) {
    /* warm light from the door fills the screen; when it clears, you stand in the living room */
    const flash = $('#flash');
    if (door) { flash.style.setProperty('--fx', `${((door.x + door.w / 2) / vw) * 100}%`); flash.style.setProperty('--fy', `${((door.y + door.h * 0.5) / vh) * 100}%`); }
    await anim(flash, [{ opacity: 0 }, { opacity: 1 }], { duration: 900, easing: 'ease-in' });
    S.phase = 'gallery';
    $('#street').hidden = true;
    sfx('setScene', 'gallery');
    buildGallery();
    $('#gallery').hidden = false;
    anim($('#gallery'), [{ transform: 'scale(1.04)' }, { transform: 'scale(1)' }], { duration: 1600 });
    await anim(flash, [{ opacity: 1 }, { opacity: 0 }], { duration: 1100, easing: 'ease-out' });
    caption(() => ({ eyebrow: t('galleryEyebrow'), line: t('galleryLine'), sub: t('gallerySub') }));
    track('gal_gallery', { gal_found: S.found.length });
    if (AUTO && !q.has('hold')) setTimeout(() => choose(S.items[0]), 1200 / SPEED);
  }
  function buildGallery() {
    const el = $('#gallery');
    const box = plateBox(portrait ? 752 / 1344 : 1344 / 752);
    const wall = rectOn(box, 'wall', 'gallery');
    const layer = h('div', { class: 'layer' });
    el.replaceChildren(h('img', { class: 'plate', src: 'assets/scenes/home-in-' + o() + '.webp', alt: '', style: `left:${box.x0}px;top:${box.y0}px;width:${box.pw}px;height:${box.ph}px` }), layer);
    const entries = wallEntries();
    const laid = hangLayout(entries.map((e) => e.work), wall, { maxHK: portrait ? 0.36 : 0.6, gapK: portrait ? 0.14 : 0.08, fill: 0.88 });
    S.items = laid.map((it, i) => {
      const entry = entries.find((e) => e.work === it.work);
      const wld = worldById(entry.world);
      const pool = h('div', { class: 'pool', style: `left:${it.x - it.w * 0.9}px;top:${it.y - it.h * 0.95}px;width:${it.w * 1.8}px;height:${it.h * 1.9}px;opacity:0` });
      const btn = h('button', { class: 'hang', type: 'button', 'aria-label': `${it.work.title}, ${it.work.artist}`, style: `width:${it.w}px;height:${it.h}px;transform:translate3d(${it.x - it.w / 2}px, ${it.y - it.h / 2}px, 0)` }, h('img', { src: artSrc(it.work), alt: '', draggable: 'false' }));
      layer.append(pool, btn);
      const item = { ...it, f: wld.feeling, id: wld.id, entry, el: btn, pool };
      btn.addEventListener('click', () => focusItem(item));
      btn.addEventListener('pointerenter', () => pool.classList.add('warm'));
      btn.addEventListener('pointerleave', () => pool.classList.remove('warm'));
      /* the lights come on for you, one after another */
      setTimeout(() => { anim(pool, [{ opacity: 0 }, { opacity: 0.6, offset: 0.3 }, { opacity: 0.35, offset: 0.45 }, { opacity: 1 }], { duration: 700 }); sfx('pluck', noteHz(i + 3), { gain: 0.07 }); }, (500 + i * 220) / SPEED);
      return item;
    });
    S.galleryLayer = layer;
  }
  let label = null;
  function placeLabel(item, text, sub) {
    if (label) label.remove();
    label = h('div', { class: 'wall-label', style: 'opacity:0' }, h('p', { class: 'to' }, text), h('p', { class: 'f' }, sub));
    S.galleryLayer.append(label);
    const lw = label.offsetWidth;
    const lh = label.offsetHeight;
    const right = item.x + item.w / 2 + 16;
    const others = S.items.filter((x) => x !== item);
    const clash = (x, y) => others.some((o2) => x < o2.x + o2.w / 2 + 6 && x + lw > o2.x - o2.w / 2 - 6 && y < o2.y + o2.h / 2 + 6 && y + lh > o2.y - o2.h / 2 - 6);
    const spots = [[right, item.y + item.h / 2 - lh], [item.x - lw / 2, item.y + item.h / 2 + 14], [item.x - item.w / 2 - 16 - lw, item.y + item.h / 2 - lh], [item.x - lw / 2, item.y - item.h / 2 - 14 - lh]];
    const fits = (x, y) => x > 8 && y > 64 && x + lw < vw - 8 && y + lh < vh - 8;
    const [x, y] = spots.find(([a, b]) => fits(a, b) && !clash(a, b)) || spots.find(([a, b]) => fits(a, b)) || spots[1];
    label.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    anim(label, [{ opacity: 0, transform: `translate3d(${x}px, ${y + 6}px, 0)` }, { opacity: 1, transform: `translate3d(${x}px, ${y}px, 0)` }], { duration: 420 });
  }
  function focusItem(item) {
    if (S.phase !== 'gallery') return;
    S.focus = item;
    for (const it of S.items) it.el.classList.toggle('lifted', it === item);
    sfx('pluck', noteHz(5), { gain: 0.2 });
    placeLabel(item, item.work.title, item.work.signed ? `${item.work.artist} · ${t('handsigned')}` : item.work.artist);
    caption(() => ({ eyebrow: t(`feel.${item.f}`), line: item.work.title, sub: `${item.work.artist} · ${fromPrice(item.work.ab)}`, row: [h('button', { class: 'btn', type: 'button', onclick: () => choose(item) }, t('choose')), workLink(item.work, 'gallery')] }));
  }
  async function choose(item) {
    if (S.phase !== 'gallery' || !item) return;
    S.phase = 'moment';
    S.chosen = item;
    hideCaption();
    if (label) { label.remove(); label = null; }
    track('gal_choose', { gal_sku: item.work.sku, gal_day: item.entry.day });
    markOpened(DAY.day);
    try {
      sessionStorage.setItem('galRide.result', JSON.stringify({ sku: item.work.sku, name: S.name }));
    } catch (e) { /* storage blocked */ }
    const chord = sfx('finale') || 0;
    buzz([16, 60, 30]);
    await moment(item, chord);
    S.phase = 'end';
    showEnd(item);
    track('gal_end', { gal_sku: item.work.sku });
  }

  /* ------------------------------------------------------------ the moment: the chosen work comes to you */

  const M = { el: null };
  /* where the work rests: the upper part of the screen, whole and at its true ratio, above where the end panel rises */
  function momentRect(item) {
    const ar = item.w / item.h;
    const top = portrait ? 74 : 80;
    const bottom = vh * (portrait ? 0.56 : 0.64);
    const side = portrait ? 36 : vw * 0.12;
    const w = Math.min(vw - side * 2, (bottom - top) * ar);
    const hh = w / ar;
    return { x: (vw - w) / 2, y: top + (bottom - top - hh) / 2, w, h: hh };
  }
  function placeMoment() {
    if (!M.el) return;
    const R = (M.rect = momentRect(M.item));
    Object.assign(M.work.style, { left: `${R.x}px`, top: `${R.y}px`, width: `${R.w}px`, height: `${R.h}px` });
    M.text.style.top = `${R.y + R.h + (portrait ? 26 : 34)}px`;
    M.hush.style.setProperty('--sx', `${R.x + R.w / 2}px`);
    M.hush.style.setProperty('--sy', `${R.y + R.h / 2}px`);
    M.halo.width = Math.round(vw * dpr);
    M.halo.height = Math.round(vh * dpr);
  }
  /* a point on the frame's edge (s from 0 to 1 around it) and the way out of it */
  function edgePoint(R, s) {
    const per = 2 * (R.w + R.h);
    let d = (((s % 1) + 1) % 1) * per;
    if (d < R.w) return [R.x + d, R.y, 0, -1];
    d -= R.w;
    if (d < R.h) return [R.x + R.w, R.y + d, 1, 0];
    d -= R.h;
    if (d < R.w) return [R.x + R.w - d, R.y + R.h, 0, 1];
    d -= R.w;
    return [R.x, R.y + R.h - d, -1, 0];
  }
  /* every colour gathered today leaves its own work and comes to rest behind the chosen one, never on it */
  function momentFlecks(item) {
    const out = [];
    for (const it of S.items) {
      const wld = WORLDS.find((w) => w.work === it.work);
      const pal = (wld && wld.pal) || [[230, 190, 120]];
      const own = it === item;
      const n = own ? 30 : 13;
      for (let i = 0; i < n; i++) {
        out.push({
          c: pal[i % pal.length], sx: it.x + rnd(-0.4, 0.4) * it.w, sy: it.y + rnd(-0.4, 0.4) * it.h,
          s: rnd(0, 1), d: rnd(4, own ? 30 : 54), r: rnd(28, own ? 58 : 80),
          delay: rnd(200, 1300) + (own ? 500 : 0), dur: rnd(1500, 2300), arc: rnd(-0.45, 0.45), ph: rnd(0, TAU),
        });
      }
    }
    return out;
  }
  function drawHalo() {
    if (!M.el || M.el.hidden) return;
    const c = M.ctx;
    const R = M.rect;
    const now = (performance.now() - M.t0) * SPEED;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, vw, vh);
    c.globalCompositeOperation = 'lighter';
    for (const f of M.flecks) {
      const tt = RM ? 1 : clamp((now - f.delay) / f.dur, 0, 1);
      if (tt <= 0) continue;
      const [px, py, nx, ny] = edgePoint(R, f.s);
      const sway = Math.sin(now / 1400 + f.ph) * 3;
      const tx = px + nx * f.d + ny * sway;
      const ty = py + ny * f.d + nx * sway;
      const e = tt < 0.5 ? 4 * tt * tt * tt : 1 - Math.pow(-2 * tt + 2, 3) / 2;
      const mx = (f.sx + tx) / 2 - (ty - f.sy) * f.arc;
      const my = (f.sy + ty) / 2 + (tx - f.sx) * f.arc;
      const x = (1 - e) * (1 - e) * f.sx + 2 * (1 - e) * e * mx + e * e * tx;
      const y = (1 - e) * (1 - e) * f.sy + 2 * (1 - e) * e * my + e * e * ty;
      const bloom = smooth((tt - 0.78) / 0.22);
      const [r, g, b] = f.c;
      if (bloom < 1) {
        c.fillStyle = `rgba(${r},${g},${b},${0.95 * (1 - bloom)})`;
        c.beginPath();
        c.arc(x, y, 3.2, 0, TAU);
        c.fill();
      }
      if (bloom > 0) {
        const breathe = 0.8 + 0.2 * Math.sin(now / 900 + f.ph);
        const rad = f.r * (0.55 + 0.45 * bloom);
        const gr = c.createRadialGradient(x, y, 0, x, y, rad);
        gr.addColorStop(0, `rgba(${r},${g},${b},${0.32 * bloom * breathe})`);
        gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
        c.fillStyle = gr;
        c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
    }
    c.globalCompositeOperation = 'source-over';
    M.raf = requestAnimationFrame(drawHalo);
  }
  /* three quiet beats: where you found it, what it says, who it is for */
  function beatSpec(i) {
    const { item } = M;
    const w = item.work;
    if (i === 0) return { eyebrow: t(`feel.${item.f}`), line: t(`found.${item.id}`) };
    if (i === 1) return { eyebrow: t(`feel.${item.f}`), line: t(`ded.${item.id}`) };
    return { eyebrow: t('endEyebrow'), line: S.name ? t('tagTo', { name: S.name }) : t('tagNoName'), big: true, sub: t(w.signed ? 'signedBy' : 'byEdition', { artist: w.artist, n: fmtNum(w.ed) }) };
  }
  function fillBeat() {
    if (!M.el || M.beat < 0) return;
    const b = beatSpec(M.beat);
    M.beatEl.replaceChildren(...[
      h('p', { class: 'eyebrow' }, b.eyebrow),
      h('p', { class: b.big ? 'mline big' : 'mline' }, keepTogether(b.line)),
      b.sub ? h('p', { class: 'msub' }, keepTogether(b.sub)) : null].filter(Boolean));
    [...M.dots.children].forEach((d, k) => d.classList.toggle('on', k <= M.beat));
    M.dots.setAttribute('aria-label', t('tapMore'));
  }
  async function showBeat(i) {
    const el = M.beatEl;
    if (M.beat >= 0) await anim(el, [{ opacity: 1, filter: 'blur(0px)', transform: 'translateY(0px)' }, { opacity: 0, filter: 'blur(2px)', transform: 'translateY(-6px)' }], { duration: 280, easing: 'ease-in' });
    M.beat = i;
    fillBeat();
    await anim(el, [{ opacity: 0, filter: 'blur(3px)', transform: 'translateY(10px)' }, { opacity: 1, filter: 'blur(0px)', transform: 'translateY(0px)' }], { duration: 760 });
  }
  /* wait, unless the visitor taps on: the moment never holds anyone */
  function waitOrTap(ms) {
    return new Promise((resolve) => {
      const done = () => { clearTimeout(tm); M.el.removeEventListener('pointerdown', done); resolve(); };
      const tm = setTimeout(done, Math.max(0, ms) / SPEED);
      M.el.addEventListener('pointerdown', done);
    });
  }
  async function moment(item, chord) {
    const el = $('#moment');
    const src = item.el.querySelector('img');
    const from = src.getBoundingClientRect();
    const hush = h('div', { class: 'hush', style: 'opacity:0' });
    const halo = h('canvas', { class: 'halo', 'aria-hidden': 'true' });
    const work = h('div', { class: 'mwork' }, h('img', { src: src.src, alt: `${item.work.title}, ${item.work.artist}`, draggable: 'false' }));
    const beatEl = h('div', { class: 'mbeat', 'aria-live': 'polite' });
    const dots = h('div', { class: 'mdots', role: 'img' }, h('i', {}), h('i', {}), h('i', {}));
    const text = h('div', { class: 'mtext' }, beatEl, dots);
    el.replaceChildren(hush, halo, work, text);
    Object.assign(M, { el, item, hush, halo, work, text, beatEl, dots, beat: -1, ctx: halo.getContext('2d'), flecks: momentFlecks(item), t0: performance.now() });
    el.hidden = false;
    placeMoment();
    /* the chosen work leaves the wall; the others step back and their lights go out, then the room goes quiet */
    src.style.visibility = 'hidden';
    for (const it of S.items) {
      anim(it.pool, [{ opacity: getComputedStyle(it.pool).opacity }, { opacity: 0 }], { duration: 500 });
      if (it !== item) anim(it.el, [{ opacity: 1 }, { opacity: 0 }], { duration: 420 });
    }
    anim(hush, [{ opacity: 0 }, { opacity: 0.94 }], { duration: 1300, delay: 440, easing: 'ease' });
    const R = M.rect;
    const lifted = `translate(${from.left - R.x}px, ${from.top - R.y}px) scale(${from.width / R.w})`;
    work.style.transform = lifted;
    anim(work, [{ transform: lifted }, { transform: 'translate(0px, 0px) scale(1)' }], { duration: 1600, delay: 200, easing: 'cubic-bezier(.65,0,.35,1)' });
    M.raf = requestAnimationFrame(drawHalo);
    /* the beats follow the music to its last chord; without sound they keep their own time */
    const last = chord > 3000 ? chord : 7600;
    const first = 2000;
    const second = (first + last) / 2;
    const t0 = performance.now();
    const until = (ms) => ms - (performance.now() - t0) * SPEED;
    await waitOrTap(until(first));
    await showBeat(0);
    await waitOrTap(until(second));
    await showBeat(1);
    await waitOrTap(until(last));
    buzz([10, 50, 18]);
    await showBeat(2);
    await waitOrTap(2800);
    anim(text, [{ opacity: 1 }, { opacity: 0 }], { duration: 420 });
  }
  function facts(w) {
    return h('div', { class: 'facts' },
      h('div', { class: 'seal', 'aria-hidden': 'true' }, h('span', {}, w.signed ? h('b', {}, t('handsigned')) : null, t('edition', { n: fmtNum(w.ed) }))),
      h('div', { class: 'pricing' }, h('p', { class: 'p' }, fromPrice(w.ab)), h('p', { class: 'meta' }, `${size(w)}, ${t('smallest')}`)));
  }
  function showEnd(item) {
    const w = item.work;
    $('#end').replaceChildren(
      h('div', { class: 'end-space', style: 'pointer-events:none' }),
      h('div', { class: 'end-body' }, h('div', { class: 'end-cols' },
        h('div', { class: 'end-main' },
          h('p', { class: 'eyebrow' }, `${t('endEyebrow')} · ${t(`feel.${item.f}`)}`),
          h('h2', { class: 'display', id: 'endTitle' }, w.title),
          h('p', { class: 'by' }, w.year ? `${w.artist} · ${w.year}` : w.artist),
          w.story && w.story[LANG] ? h('p', { class: 'story' }, keepTogether(w.story[LANG])) : null,
          facts(w),
          h('div', { style: 'display:flex;flex-wrap:wrap;gap:12px 20px;align-items:center;margin-top:20px' },
            workLink(w, 'end_cta', { label: t('secure'), cls: 'btn', sameTab: true }),
            h('button', { class: 'link', type: 'button', onclick: () => { location.href = location.pathname + location.search; } }, t('again'))),
        ),
        h('div', {}, h('p', { class: 'eyebrow doors-title' }, t('yourDoors')), doorList()),
      )),
    );
    $('#end').classList.add('show');
  }

  /* ------------------------------------------------------------ sheets */

  /* the end of the 24th: every door opened this Advent, works and gift cards */
  function doorList() {
    const opened = openedNow();
    const list = SCHED.filter((e) => opened.has(e.day) && e.type !== 'finale');
    const ended = (e) => e.type === 'drop' && !AD.offerLive(e, nowMs());
    return h('ul', { class: 'book doors' }, list.map((e) => h('li', {},
      h('div', { class: 'th' }, h('img', { src: e.work ? artSrc(e.work) : e.image, alt: '', loading: 'lazy' })),
      h('div', {}, h('p', { class: 'eyebrow' }, t('door', { n: e.day })),
        h('p', { class: 'ti' }, e.work ? e.work.title : t('giftTitle')),
        h('p', { class: 'meta' }, ended(e) ? `${e.work.artist} · ${t('dropEnded')}` : e.work ? `${e.work.artist} · ${fromPrice(e.work.ab)}` : t('giftLine')),
        ended(e) ? null : e.work ? workLink(e.work, 'end_doors', { sameTab: true }) : h('a', { class: 'link', href: G.advent.forLang(window.GAL_ADVENT.config.giftcardUrl, LANG) }, t('giftCta'))))));
  }

  /* ------------------------------------------------------------ start */

  function fillText() {
    document.documentElement.lang = LANG;
    document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = keepTogether(t(el.dataset.t)); });
    document.title = `${t('title')} | LUMAS`;
    const lb = $('#btnLang');
    lb.textContent = t('langSwitch');
    lb.setAttribute('aria-label', t('langLabel'));
    lb.setAttribute('lang', LANG === 'de' ? 'en' : 'de');
  }
  /* switch language on the spot: static text, the caption, the sign, the gallery and the ending follow */
  function setLang(l) {
    if (l === LANG) return;
    LANG = G.LANG = l;
    COPY = COPIES[l];
    fillText();
    if (capSpec && !cap.classList.contains('out')) caption(capSpec, { instant: true });
    if (S.phase === 'street') layoutScenes();
    if (S.phase === 'gallery' && S.focus) focusItem(S.focus);
    if (S.phase === 'moment') fillBeat();
    if (G.calendar.visible()) G.calendar.show();
    G.offer.refresh();
    if (S.phase === 'end' && S.chosen && $('#end').classList.contains('show')) showEnd(S.chosen);
    try { const u = new URL(location.href); if (l === 'en') u.searchParams.set('lang', 'en'); else u.searchParams.delete('lang'); history.replaceState(null, '', u); } catch (e) { /* ignore */ }
    track('gal_lang', { gal_to: l });
  }
  function fillStatic() {
    fillText();
    $('#btnLang').addEventListener('click', () => setLang(LANG === 'de' ? 'en' : 'de'));
    const mb = $('#btnMusic');
    mb.setAttribute('aria-label', t('tMusic'));
    mb.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path class="w1" d="M15.5 8.5a5 5 0 0 1 0 7"/><path class="w2" d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>';
    $('#btnToDoor').addEventListener('click', toDoor);
    mb.addEventListener('click', () => {
      const A = audio();
      const on = !A.on;
      if (on) A.start?.(); else A.stop?.();
      S.muted = !on;
      mb.setAttribute('aria-pressed', String(on));
      track('gal_music', { gal_on: on ? 1 : 0 });
    });
  }
  /* the music starts with the first touch and plays on from there */
  /* the music plays the whole visit: the demo's day switcher, "Start again" and a door from another day all reload the
     page, so the band's place is kept for this tab and the new page carries on from it (at once where the browser
     allows it; otherwise with the first touch, still without starting the song again) */
  const MUSIC_KEY = 'lumasAdvent.music';
  const keptMusic = (() => { try { return JSON.parse(sessionStorage.getItem(MUSIC_KEY) || 'null'); } catch (e) { return null; } })();
  addEventListener('pagehide', () => {
    const A = audio();
    try { sessionStorage.setItem(MUSIC_KEY, JSON.stringify({ on: !!A.on, muted: !!S.muted, bar: A.bar ? A.bar() : null })); } catch (e) { /* storage blocked */ }
  });
  const START_EVENTS = ['pointerup', 'touchend', 'click', 'keydown'];
  function startMusic() {
    for (const ev of START_EVENTS) removeEventListener(ev, startMusic, true);
    if (S.muted) return;
    const A = audio();
    try { if (A.init && A.init()) A.ctx && A.ctx.resume && A.ctx.resume(); } catch (e) { /* no sound */ }
    sfx('start', keptMusic && keptMusic.on ? keptMusic.bar : null);
    $('#btnMusic').hidden = false;
    $('#btnMusic').setAttribute('aria-pressed', 'true');
  }
  function layoutScenes() {
    if (S.phase === 'street' && S.street) { const st = buildStreet(); S.street = st; if (S.enterGo) st.doorBtn.addEventListener('click', () => S.enterGo && S.enterGo(), { once: true }); st.sledder.style.transform = `translate3d(${st.door.x + st.door.w * 0.5 - st.sledW * 0.9}px, ${st.groundY - st.sledH}px, 0)`; }
    if (M.el) { placeMoment(); return; }
    if ((S.phase === 'gallery' || S.phase === 'end') && $('#gallery').hidden === false) { const f = S.focus; buildGallery(); for (const it of S.items) it.pool.style.opacity = '1'; if (f) { const it = S.items.find((x) => x.work === f.work); if (it) focusItem(it); } }
  }

  /* today's ride: the sled sets off down the day's one slope */
  function startRide() {
    if (S.phase !== 'start') return;
    startMusic();
    sfx('setScene', WORLDS[0].id);
    buildRings();
    S.jumps = 0;
    S.phase = 'ride';
    S.worldId = WORLDS[0].id;
    sled.vx = 60;
    sled.sqv -= 5;
    showToDoor(true);
    track('gal_ride', { gal_day: DAY.day, gal_world: WORLDS[0].id });
    setTimeout(showHowTo, 1500 / SPEED);
    if (AUTO) autoplay();
  }
  G.ride = { start: startRide, onDoor: openDoor };

  async function boot() {
    fillStatic();
    resize();
    addEventListener('resize', () => { clearTimeout(boot.rt); boot.rt = setTimeout(resize, 120); });
    const w0 = WORLDS[0];
    w0.work = DAY.type === 'giftcard' ? { code: null, img: DAY.image, r: DAY.r, sku: 'giftcard' } : DAY.work || null;
    if (w0.work && w0.door) mountDoor(w0);
    if (w0.work) {
      const key = w0.work.code ? `art:${w0.work.code}` : `img:${w0.work.img}`;
      loadImg(key, w0.work.code ? `assets/art/${w0.work.code}.webp` : w0.work.img).then((img) => { ready[key] = img; if (img) { w0.pal = paletteOf(img); updateRings(); } });
    }
    cam.z = baseZoom();
    cam.x = sled.x - (vw / cam.z) * 0.3;
    cam.y = sled.y - (vh / cam.z) * (portrait ? 0.32 : 0.6);
    requestAnimationFrame(frame);
    sfx('setScene', 'start');
    for (const ev of START_EVENTS) addEventListener(ev, startMusic, true);
    if (keptMusic && keptMusic.muted) {
      /* switched off on an earlier page: it stays off, but the speaker stays there to switch it back on */
      S.muted = true;
      $('#btnMusic').hidden = false;
      $('#btnMusic').setAttribute('aria-pressed', 'false');
    }
    else if (keptMusic && keptMusic.on) {
      /* carry on from where the band was; the first touch still unlocks the sound where the browser asks for one */
      const A = audio();
      try { if (A.init && A.init()) A.ctx.resume().catch(() => {}); } catch (e) { /* no sound */ }
      sfx('start', keptMusic.bar);
      $('#btnMusic').hidden = false;
      $('#btnMusic').setAttribute('aria-pressed', 'true');
    }
    G.calendar.init({
      sched: SCHED, t, track, lang: () => LANG, demo: !!(G.BUILD && G.BUILD.demo), search: location.search,
      now: nowMs,
      opened: openedNow,
      busy: () => ['ride', 'door', 'toStreet', 'street'].includes(S.phase),
      plate: () => `assets/scenes/snow-${o()}.webp`,
      room: () => {
        const box = plateBox(portrait ? 752 / 1344 : 1344 / 752);
        const stand = rectOn(box, 'stand', 'snow');
        return { parcel: rectOn(box, 'parcel', 'snow'), stand: { x: stand.x, w: stand.w, ground: stand.y + stand.h }, words: rectOn(box, 'words', 'snow') };
      },
      onRide: rideToday, onCard: showCard, onDirect: openDirect, onMissed: openMissed,
    });
    G.offer.init({ t, track, lang: () => LANG, now: nowMs, sched: SCHED, config: window.GAL_ADVENT.config, fmtNum, size, onCalendar: showCalendar });
    $('#btnCalendar').addEventListener('click', showCalendar);
    showCalendar();
    if (AUTO) setTimeout(() => { const d = document.querySelector(`#calendar .door.is-open[data-day="${DAY.day}"]`); if (d) d.click(); }, 300 / SPEED);
  }

  /* ------------------------------------------------------------ the calendar and its doors */

  function showCalendar() {
    if (S.phase === 'ride') slow = 0;
    const from = homeFrom();
    G.offer.hide();
    $('#btnCalendar').hidden = true;
    $('#ui').classList.add('cal-open');
    G.calendar.show();
    if (from) flyHome(from);
  }
  /* where the work is on screen right now, if a door was just opened: the card's image, the window, or the hill */
  function homeFrom() {
    const f = S.flyHome;
    S.flyHome = null;
    if (!f || RM) return null;
    const rectOf = (el) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
    const card = document.querySelector('#offer.show .offer-art');
    if (card && card.naturalWidth) return { day: f.day, src: card.getAttribute('src'), ...rectOf(card) };
    if (f.day !== DAY.day || S.phase !== 'revealed' || !WORLDS[0].work) return null;
    return { day: f.day, src: artSrc(WORLDS[0].work), ...artScreenRect() };
  }
  function flyHome(from) {
    const img = document.querySelector(`#calendar .door[data-day="${from.day}"] img`);
    if (!img) return;
    const to = img.getBoundingClientRect();
    img.style.opacity = '0';
    const fly = h('div', { class: 'fly-home', style: `left:${from.x}px;top:${from.y}px;width:${from.w}px;height:${from.h}px` }, h('img', { src: from.src, alt: '' }));
    $('#ui').append(fly);
    anim(fly, [{ transform: 'translate(0px, 0px) scale(1, 1)' }, { transform: `translate(${to.left - from.x}px, ${to.top - from.y}px) scale(${to.width / from.w}, ${to.height / from.h})` }], { duration: 820, delay: 120, easing: 'cubic-bezier(.65,0,.35,1)' })
      .then(() => {
        img.style.opacity = '';
        fly.remove();
        const d = img.closest('.door');
        if (d) { d.classList.add('home'); setTimeout(() => d.classList.remove('home'), 900); }
        sfx('pluck', noteHz(7), { gain: 0.12 });
      });
  }
  function hideCalendar() {
    G.calendar.hide();
    $('#ui').classList.remove('cal-open');
    $('#btnCalendar').hidden = false;
  }
  /* today's door: the ride. The course was built for the day the page loaded; past midnight a fresh load builds the next one */
  async function rideToday(entry, door) {
    if (entry.day !== DAY.day) { location.reload(); return; }
    if (S.phase !== 'start') { hideCalendar(); slow = 1; return; }
    /* through the door: its light fills the screen, the world starts close and pulls back as the light clears */
    if (door && !RM) {
      if (S.entering) return;
      S.entering = true;
      await G.calendar.throughDoor(door);
      cam.z = baseZoom() * 1.6;
    }
    hideCalendar();
    G.ride.start();
    G.calendar.clearPortal();
  }
  function showCard(entry, from) {
    hideCalendar();
    G.offer.show(entry, { from });
  }
  /* "Heutiges Angebot direkt ansehen": the door counts as opened, without ride or gesture */
  function openDirect(entry) {
    markOpened(entry.day);
    S.flyHome = { day: entry.day };
    track('gal_door_open', { gal_day: entry.day, gal_world: entry.world, gal_gesture: entry.gesture, gal_path: 'direct' });
    showCard(entry, 'direct');
  }
  /* a missed door, opened later from the overview: it counts as opened and shows its card (its offer has ended) */
  function openMissed(entry) {
    markOpened(entry.day);
    S.flyHome = { day: entry.day };
    track('gal_door_open', { gal_day: entry.day, gal_world: entry.world, gal_gesture: entry.gesture, gal_path: 'missed' });
    showCard(entry, 'calendar');
  }
  /* ?auto: rides by itself, hopping over every crest where flecks wait */
  function autoplay() {
    setInterval(() => {
      if (S.phase !== 'ride' || !sled.ground) return;
      const ahead = flecks.find((f) => !f.got && f.x > sled.x + 40 && f.x < sled.x + 260 && f.y < groundY(f.x) - 90);
      if (ahead) { press(); setTimeout(release, 380); }
    }, 120);
  }

  /* for tests: where the work is on screen right now */
  const artScreenRect = () => { const w = WORLDS[0]; if (!w.work) return null; const b = canvasBox(w); const s = toScreen(b.x, b.y); return { x: s.x, y: s.y, w: b.w * cam.z, h: b.h * cam.z }; };
  window.__ride = { S, sled, WORLDS, cam, artScreenRect, baseZoom };
  boot();
})();
