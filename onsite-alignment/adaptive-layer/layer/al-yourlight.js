/* Idea 5 · Dein Licht, jetzt.
 * A returning visitor's last work, hung at true scale on a wall lit the way their room is lit right now: the hour of
 * their visit (morning, midday, evening, night) and the weather outside. Only the room's light changes; the work is
 * never re-coloured, it only gets the shadow that light would cast. Takes the place of the "Weiter mit" row.
 * Weather: Open-Meteo, current conditions (prototype: Berlin; production would use the shipping city or consent).
 * Demo: ?al-phase=morning|midday|evening|night and ?al-weather=clear|cloudy|rain.
 */
(function () {
  const B = window.MM;
  const AL = window.AL;
  if (!B || !AL || B.path() !== '/') return;
  const qs = new URLSearchParams(location.search);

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

  function render() {
    if (!AL.ideaOn('yourlight') || !AL.returning() || B.mode === 'decided') return;
    const c = B.earlierWorks()[0];
    const host = document.querySelector('main .container-fluid');
    if (!c || !host || document.querySelector('.al-yourlight')) return;
    let phase = qs.get('al-phase') || nowPhase;
    let weather = qs.get('al-weather') || 'clear';
    const href = B.esc(B.restoreUrl(c));
    const s = B.el(`<section class="al-yourlight" aria-label="${B.esc(c.title)}, so hängt es bei dir">
      <div class="al-yl-room" aria-hidden="true">
        <div class="al-yl-wall"><i class="al-yl-sun"></i><i class="al-yl-lamp"></i><i class="al-yl-rain"></i></div>
        <div class="al-yl-floor"></div>
        <a class="al-yl-work" href="${href}" tabindex="-1"><img src="${B.esc(B.asset(c.framed || c.image))}" alt="" onerror="if(this.src.indexOf('image-with-frame')>-1){this.src='${B.esc(B.asset(c.image))}'}"></a>
      </div>
      <div class="al-yl-copy">
        <h2 class="al-yl-title"><a href="${href}">${B.esc(c.title)}</a>, <span class="al-yl-when"></span> bei dir</h2>
        <p class="al-yl-meta">${B.esc(c.artist)} · ${B.esc(B.sizeText(c))}${c.header ? ' · ' + B.esc(c.header) : ''}</p>
        <p class="al-yl-price">${B.euro(c.price)}</p>
        <div class="al-yl-actions"><button type="button" class="btn btn-primary al-yl-atc">In den Warenkorb</button><a class="al-yl-link" href="${href}">Zur Werkseite</a></div>
        <div class="al-yl-try">
          <p>In anderem Licht</p>
          <div class="al-yl-seg" data-k="phase">${Object.entries(PHASES).map(([k, v]) => `<button type="button" data-v="${k}">${v}</button>`).join('')}</div>
          <div class="al-yl-seg" data-k="weather">${Object.entries(WEATHER).map(([k, v]) => `<button type="button" data-v="${k}">${v}</button>`).join('')}</div>
        </div>
      </div>
    </section>`);
    const apply = () => {
      s.dataset.phase = phase; s.dataset.weather = weather;
      s.querySelector('.al-yl-when').textContent = WHEN[phase];
      s.querySelectorAll('.al-yl-seg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === (b.parentNode.dataset.k === 'phase' ? phase : weather))));
    };
    s.querySelectorAll('.al-yl-seg button').forEach(b => b.addEventListener('click', () => {
      if (b.parentNode.dataset.k === 'phase') phase = b.dataset.v; else weather = b.dataset.v;
      apply(); B.track('al_yourlight_try', { al_phase: phase, al_weather: weather });
    }));
    s.querySelector('.al-yl-atc').addEventListener('click', async e => {
      const btn = e.currentTarget; if (btn.disabled) return; btn.disabled = true;
      try { await fetch(`/cart/add/${encodeURIComponent(c.sku)}/`, { method: 'POST', body: 'quantity=1', headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }); } catch (err) { /* swallowed */ }
      B.addToCart(c, 'yourlight'); btn.textContent = 'Im Warenkorb';
    });
    apply();

    // true scale: the view shows 170 cm of wall, centred on the hanging height (145 cm)
    const room = s.querySelector('.al-yl-room');
    const work = s.querySelector('.al-yl-work');
    const SPAN = 1700;
    const scale = () => {
      const H = room.clientHeight;
      const hPx = (c.h || 700) / SPAN * H;
      work.style.height = Math.round(hPx) + 'px';
      work.style.bottom = Math.round(H / 2 - hPx / 2 + H * 0.02) + 'px';
    };
    host.insertBefore(s, host.firstElementChild);
    scale();
    addEventListener('resize', scale);

    if (!qs.get('al-weather')) {
      fetch('https://api.open-meteo.com/v1/forecast?latitude=52.52&longitude=13.41&current=weather_code')
        .then(r => r.json()).then(j => { weather = weatherFrom(j?.current?.weather_code); apply(); }).catch(() => {});
    }
    B.track('al_yourlight_view', { al_phase: phase });
    document.dispatchEvent(new CustomEvent('al-slots-change'));
  }

  B.ready(render);
})();
