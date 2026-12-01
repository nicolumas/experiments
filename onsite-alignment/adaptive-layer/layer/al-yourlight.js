/* Idea 5 · Dein Licht, jetzt.
 * A returning visitor's last work, hung at true scale in a real room photograph, lit the way a room is lit at the
 * hour of their visit (morning, midday, evening, night) and in today's weather. Only the room's light changes; the
 * work is never re-coloured. At night a picture light is what lights it. Takes the place of the "Weiter mit" row.
 * Room: design team's empty-wall plate (Grafik/LUMAS-rooms, XPO01 living room, wall centre and cm/px from its tags).
 * Weather: Open-Meteo, current conditions (prototype: Berlin; production would use the shipping city or consent).
 * Demo: ?al-phase=morning|midday|evening|night and ?al-weather=clear|cloudy|rain.
 */
(function () {
  const B = window.MM;
  const AL = window.AL;
  if (!B || !AL || B.path() !== '/') return;
  const qs = new URLSearchParams(location.search);

  const ROOM = { src: 'assets/al-room-living.jpg', w: 1920, h: 1080, cmPerPx: 0.38, cx: 964, bottom: 548, lamp: [1368, 582], pendant: [588, 423] };
  const PHASES = { morning: 'Morgen', midday: 'Mittag', evening: 'Abend', night: 'Nacht' };
  const WHEN = { morning: 'heute Morgen', midday: 'heute Mittag', evening: 'heute Abend', night: 'heute Nacht' };
  const WEATHER = { clear: 'Sonne', cloudy: 'Wolken', rain: 'Regen' };
  const hour = new Date().getHours();
  const nowPhase = hour >= 6 && hour < 11 ? 'morning' : hour >= 11 && hour < 16 ? 'midday' : hour >= 16 && hour < 20 ? 'evening' : 'night';

  function weatherFrom(code) {
    if (code == null) return 'clear';
    if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95) return 'rain';
    if (code >= 2) return 'cloudy';
    return 'clear';
  }
  const tabs = (k, map) => `<div class="al-yl-tabs" role="group" aria-label="${k === 'phase' ? 'Tageszeit' : 'Wetter'}" data-k="${k}">${Object.entries(map).map(([v, t]) => `<button type="button" data-v="${v}">${t}</button>`).join('')}</div>`;

  function render() {
    if (!AL.ideaOn('yourlight') || !AL.returning() || B.mode === 'decided') return;
    const c = B.earlierWorks()[0];
    const host = document.querySelector('main .container-fluid');
    if (!c || !host || document.querySelector('.al-yourlight')) return;
    let phase = qs.get('al-phase') || nowPhase;
    let weather = qs.get('al-weather') || 'clear';
    const href = B.esc(B.restoreUrl(c));
    const pct = (v, of) => (v / of * 100).toFixed(3) + '%';
    const s = B.el(`<section class="al-yourlight" aria-label="${B.esc(c.title)}, so hängt es bei dir">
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
        <div class="al-yl-controls">${tabs('phase', PHASES)}${tabs('weather', WEATHER)}</div>
      </div>
      <div class="al-yl-copy">
        <h2 class="al-yl-title"><a href="${href}">${B.esc(c.title)}</a>, <span class="al-yl-when"></span> bei dir</h2>
        <p class="al-yl-artist">${B.esc(c.artist)}</p>
        <p class="al-yl-meta">${B.esc(B.sizeText(c))}${c.header ? ' · ' + B.esc(c.header) : ''}</p>
        <p class="al-yl-price">${B.euro(c.price)}</p>
        <div class="al-yl-actions"><button type="button" class="btn btn-primary al-yl-atc">In den Warenkorb</button><a class="al-yl-link" href="${href}">Zur Werkseite</a></div>
      </div>
    </section>`);
    const apply = () => {
      s.dataset.phase = phase; s.dataset.weather = weather;
      s.querySelector('.al-yl-when').textContent = WHEN[phase];
      s.querySelectorAll('.al-yl-tabs button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === (b.parentNode.dataset.k === 'phase' ? phase : weather))));
    };
    s.querySelectorAll('.al-yl-tabs button').forEach(b => b.addEventListener('click', () => {
      if (b.parentNode.dataset.k === 'phase') phase = b.dataset.v; else weather = b.dataset.v;
      apply(); B.track('al_yourlight_try', { al_phase: phase, al_weather: weather });
    }));
    s.querySelector('.al-yl-atc').addEventListener('click', async e => {
      const btn = e.currentTarget; if (btn.disabled) return; btn.disabled = true;
      try { await fetch(`/cart/add/${encodeURIComponent(c.sku)}/`, { method: 'POST', body: 'quantity=1', headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }); } catch (err) { /* swallowed */ }
      B.addToCart(c, 'yourlight'); btn.textContent = 'Im Warenkorb';
    });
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
      room.style.setProperty('--wx', ((cx) / W * 100).toFixed(2) + '%');
      room.style.setProperty('--wy', ((bottom - hPx / 2) / H * 100).toFixed(2) + '%');
    };
    host.insertBefore(s, host.firstElementChild);
    place();
    new ResizeObserver(place).observe(room);

    if (!qs.get('al-weather')) {
      fetch('https://api.open-meteo.com/v1/forecast?latitude=52.52&longitude=13.41&current=weather_code')
        .then(r => r.json()).then(j => { weather = weatherFrom(j?.current?.weather_code); apply(); }).catch(() => {});
    }
    B.track('al_yourlight_view', { al_phase: phase });
    document.dispatchEvent(new CustomEvent('al-slots-change'));
  }

  B.ready(render);
})();
