/* Idea 5 · Your light, now.
 * A returning visitor's last work, hung at true scale in a real room photograph and lit the way that room would be
 * lit at this minute: the sun's real position over Berlin (it falls through the window and throws the mullions'
 * shadows across the floor), the sky, today's weather, and after dark the table lamp, the pendant and a picture light.
 * The light is computed per pixel from the photo's depth (al-relight.js); the work itself is never re-coloured, it
 * only casts the shadow those lights would. A time scrubber lets the visitor run the day. Replaces the "continue" row.
 * Room: design team's empty-wall plate (Grafik/LUMAS-rooms, TRN905 Milanese living room). Weather: Open-Meteo, Berlin.
 * Fallback without WebGL 2: CSS light layers. Demo: ?al-time=HH:MM, ?al-weather=clear|cloudy|rain.
 */
(function () {
  const B = window.MM;
  const AL = window.AL;
  if (!B || !AL || B.path() !== '/') return;
  const qs = new URLSearchParams(location.search);

  // Room: design team's empty-wall plate TRN905 (Milanese living room); wall scale and hanging point from its tags
  const ROOM = { name: 'al-room-milan', src: 'assets/al-room-milan.jpg', w: 1920, h: 1080, cmPerPx: 0.2631, cx: 932, bottom: 520, lamp: [1365, 392], pendant: [1365, 392] };
  const WEATHER = { clear: 'Sun', cloudy: 'Clouds', rain: 'Rain' };
  const pad = n => String(n).padStart(2, '0');
  const hhmm = m => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
  const when = m => { const h = m / 60; return h < 5 ? 'tonight' : h < 11 ? 'this morning' : h < 16 ? 'this afternoon' : h < 21 ? 'this evening' : 'tonight'; };
  const phaseOf = m => { const h = m / 60; return h < 6 ? 'night' : h < 11 ? 'morning' : h < 16 ? 'midday' : h < 20 ? 'evening' : 'night'; };
  const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
  const dateAt = m => { const d = new Date(); d.setHours(0, 0, 0, 0); return new Date(d.getTime() + m * 60000); };

  function weatherFrom(code) {
    if (code == null) return 'clear';
    if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95) return 'rain';
    if (code >= 2) return 'cloudy';
    return 'clear';
  }

  function render() {
    if (!AL.ideaOn('yourlight') || !AL.returning() || B.mode === 'decided') return;
    // the largest of the works they came back for: the one that would change their wall the most
    const c = B.earlierWorks().slice(0, 3).sort((a, b) => (b.w || 0) * (b.h || 0) - (a.w || 0) * (a.h || 0))[0];
    const host = document.querySelector('main .container-fluid');
    if (!c || !host) return;
    // the shop's Vue app remounts <main> shortly after load and copies our markup without its canvas and listeners
    document.querySelectorAll('.al-yourlight').forEach(n => { if (!n.alLive) n.remove(); });
    if (document.querySelector('.al-yourlight')) return;
    const asked = /^\d{1,2}:\d{2}$/.test(qs.get('al-time') || '') ? qs.get('al-time').split(':').map(Number) : null;
    let minutes = asked ? asked[0] * 60 + asked[1] : nowMin();
    let weather = qs.get('al-weather') || 'clear';
    const href = B.esc(B.restoreUrl(c));
    const pct = (v, of) => (v / of * 100).toFixed(3) + '%';
    const s = B.el(`<section class="al-yourlight" aria-label="${B.esc(c.title)} at your place">
      <div class="al-yl-stage">
        <div class="al-yl-room">
          <img class="al-yl-photo" src="${ROOM.src}" alt="" width="${ROOM.w}" height="${ROOM.h}">
          <i class="al-yl-light al-yl-window" aria-hidden="true"></i>
          <i class="al-yl-light al-yl-dusk" aria-hidden="true"></i>
          <i class="al-yl-light al-yl-dark" aria-hidden="true"></i>
          <i class="al-yl-light al-yl-lamps" aria-hidden="true" style="--lx:${pct(ROOM.lamp[0], ROOM.w)};--ly:${pct(ROOM.lamp[1], ROOM.h)};--px:${pct(ROOM.pendant[0], ROOM.w)};--py:${pct(ROOM.pendant[1], ROOM.h)}"></i>
          <i class="al-yl-light al-yl-grey" aria-hidden="true"></i>
          <i class="al-yl-light al-yl-picture" aria-hidden="true"></i>
          <a class="al-yl-work" href="${href}" tabindex="-1" aria-hidden="true"><img src="${B.esc(B.asset(c.framed || c.image))}" alt="" onerror="if(this.src.indexOf('image-with-frame')>-1){this.src='${B.esc(B.asset(c.image))}'}"></a>
        </div>
        <div class="al-yl-controls">
          <div class="al-yl-clock">
            <output class="al-yl-time" aria-live="off"></output>
            <div class="al-yl-scrub"><input type="range" min="0" max="1439" step="1" aria-label="Time of day"><div class="al-yl-ticks" aria-hidden="true"><span>0</span><span>6</span><span>12</span><span>18</span><span>24</span></div></div>
            <button type="button" class="al-yl-now">Now</button>
          </div>
          <div class="al-yl-tabs" role="group" aria-label="Weather">${Object.entries(WEATHER).map(([v, t]) => `<button type="button" data-v="${v}">${t}</button>`).join('')}</div>
        </div>
      </div>
      <div class="al-yl-copy">
        <h2 class="al-yl-title"><a href="${href}">${B.esc(c.title)}</a> at your place, <span class="al-yl-when"></span></h2>
        <p class="al-yl-artist">${B.esc(c.artist)}</p>
        <p class="al-yl-meta">${B.esc(B.sizeText(c))}${c.header ? ' · ' + B.esc(c.header) : ''}</p>
        <p class="al-yl-price">${B.euro(c.price)}</p>
        <div class="al-yl-actions"><button type="button" class="btn btn-primary al-yl-atc">Add to cart</button><a class="al-yl-link" href="${href}">View the work</a></div>
      </div>
    </section>`);
    s.alLive = true;
    const range = s.querySelector('input[type=range]');
    const out = s.querySelector('.al-yl-time');
    let gl = null;

    const apply = () => {
      s.dataset.phase = phaseOf(minutes); s.dataset.weather = weather;
      s.querySelector('.al-yl-when').textContent = when(minutes);
      range.value = String(minutes);
      out.textContent = hhmm(minutes);
      s.querySelector('.al-yl-now').hidden = Math.abs(minutes - nowMin()) < 2;
      s.querySelectorAll('.al-yl-tabs button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === weather)));
      if (gl) gl.set(window.ALRelight.lightAt(dateAt(minutes), weather));
    };
    // the scrubber's track is today's daylight in Berlin, sampled every half hour
    const paintTrack = () => {
      if (!window.ALRelight) return;
      const stops = [];
      for (let m = 0; m <= 1440; m += 30) {
        const L = window.ALRelight.lightAt(dateAt(m), weather);
        const t = Math.min(1, L.sky[1] / 0.9);
        const col = `rgb(${Math.round(28 + (234 - 28) * t)},${Math.round(26 + (226 - 26) * t)},${Math.round(24 + (216 - 24) * t)})`;
        stops.push(`${col} ${(m / 1440 * 100).toFixed(2)}%`);
      }
      range.style.setProperty('--track', `linear-gradient(90deg, ${stops.join(',')})`);
    };
    range.addEventListener('input', () => { minutes = +range.value; apply(); });
    range.addEventListener('change', () => B.track('al_yourlight_try', { al_time: hhmm(minutes), al_weather: weather }));
    s.querySelector('.al-yl-now').addEventListener('click', () => { minutes = nowMin(); apply(); });
    s.querySelectorAll('.al-yl-tabs button').forEach(b => b.addEventListener('click', () => {
      weather = b.dataset.v; paintTrack(); apply(); B.track('al_yourlight_try', { al_time: hhmm(minutes), al_weather: weather });
    }));
    s.querySelector('.al-yl-atc').addEventListener('click', async e => {
      const btn = e.currentTarget; if (btn.disabled) return; btn.disabled = true;
      try { await fetch(`/cart/add/${encodeURIComponent(c.sku)}/`, { method: 'POST', body: 'quantity=1', headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }); } catch (err) { /* swallowed */ }
      B.addToCart(c, 'yourlight'); btn.textContent = 'In your cart';
    });
    paintTrack();
    apply();

    // True scale: the photo is cover-fitted into the room box; map the wall point and cm/px into box pixels.
    const room = s.querySelector('.al-yl-room');
    const work = s.querySelector('.al-yl-work');
    const place = () => {
      const W = room.clientWidth; const H = room.clientHeight;
      if (!W || !H) return;
      const k = Math.max(W / ROOM.w, H / ROOM.h);
      const ox = (W - ROOM.w * k) / 2; const oy = (H - ROOM.h * k) / 2;
      const hPx = (c.h || 700) / 10 / ROOM.cmPerPx * k;
      const wPx = (c.w || 500) / 10 / ROOM.cmPerPx * k;
      const cx = ROOM.cx * k + ox; const bottom = ROOM.bottom * k + oy;
      work.style.cssText = `left:${(cx - wPx / 2).toFixed(1)}px;top:${(bottom - hPx).toFixed(1)}px;width:${wPx.toFixed(1)}px;height:${hPx.toFixed(1)}px`;
      room.style.setProperty('--wx', (cx / W * 100).toFixed(2) + '%');
      room.style.setProperty('--wy', ((bottom - hPx / 2) / H * 100).toFixed(2) + '%');
    };
    host.insertBefore(s, host.firstElementChild);
    place();
    new ResizeObserver(place).observe(room);

    if (window.ALRelight) {
      window.ALRelight.create(room, { base: 'assets/', room: ROOM.name, work: { w: c.w || 500, h: c.h || 700 } })
        .then(r => { gl = r; room.insertBefore(r.canvas, work); s.classList.add('al-yl-gl'); apply(); })
        .catch(() => { /* no WebGL 2: the CSS light layers stay */ });
    }
    if (!qs.get('al-weather')) {
      fetch('https://api.open-meteo.com/v1/forecast?latitude=52.52&longitude=13.41&current=weather_code')
        .then(r => r.json()).then(j => { weather = weatherFrom(j?.current?.weather_code); paintTrack(); apply(); }).catch(() => {});
    }
    // the clock keeps running while the visitor isn't scrubbing
    setInterval(() => { if (Math.abs(+range.value - minutes) < 1 && !asked && Math.abs(minutes - nowMin()) <= 1) { minutes = nowMin(); apply(); } }, 60000);
    B.track('al_yourlight_view', { al_time: hhmm(minutes) });
    document.dispatchEvent(new CustomEvent('al-slots-change'));
  }

  B.ready(() => {
    render();
    if (!document.querySelector('.al-yourlight')) return;
    let t = 0;
    new MutationObserver(() => {
      const live = [...document.querySelectorAll('.al-yourlight')].some(n => n.alLive);
      if (!live && !t) t = setTimeout(() => { t = 0; render(); }, 60);
    }).observe(document.body, { childList: true, subtree: true });
  });
})();
