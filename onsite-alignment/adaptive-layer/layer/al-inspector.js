/* Adaptive layer: demo panel for the proof of concept. Shows what the site knows about this visitor and
 * lets the viewer switch between today's site and the adaptive one, withdraw consent or step into a persona.
 * Demo chrome only: it would not exist on lumas.de.
 */
(function () {
  const B = window.MM;
  const AL = window.AL;
  if (!B || !AL || /^mmns:/.test(window.name)) return;   // no panel inside the overview's phone previews

  const MODES = {
    none: ['Keine Einwilligung', 'Ohne Präferenz-Einwilligung merkt sich die Seite nichts und zeigt die heutige Version.'],
    new: ['Neu', 'Noch kein Muster. Die Seite bleibt wie heute.'],
    exploring: ['Stöbert', 'Sieht sich verschiedene Werke an. Listen lehnen sich an die Vorlieben, die Werkseite zeigt Werke in diese Richtung.'],
    evaluating: ['Vergleicht', 'Kommt auf dieselben Werke zurück oder ändert Größe und Rahmen. Die Werkseite zeigt die Auswahl im Vergleich.'],
    decided: ['Entschieden', 'Hat etwas im Warenkorb. Die Seite hält sich zurück.'],
  };
  const PERSONAS = [['new', 'Neu'], ['exploring', 'Stöbert'], ['evaluating', 'Vergleicht'], ['returning', 'Kommt zurück'], ['decided', 'Entschieden']];
  const LABEL = { blackwhite: 'Schwarz-Weiß', black: 'Schwarz', blue: 'Blau', green: 'Grün', red: 'Rot', yellow: 'Gelb', brown: 'Braun', white: 'Weiß', grey: 'Grau', orange: 'Orange', pink: 'Rosa', beige: 'Beige', purple: 'Lila' };

  function slotsHere() {
    const p = B.path();
    const out = [];
    if (p === '/') out.push(['Willkommen zurück auf der Startseite', !!document.querySelector('.mm-return'), 'nur wer wiederkommt']);
    if (!B.mobile()) out.push(['Zuletzt angesehen im Header', !!document.querySelector('.mm-works-entry'), 'ab einem angesehenen Werk']);
    if (document.querySelector('.search-results')) {
      const n = +(document.querySelector('.search-results')?.dataset.alLeaned || 0);
      out.push([`Liste nach Vorlieben${n ? `, ${n} Werke weiter oben` : ''}`, n > 0, 'erste vier bleiben']);
    }
    if (document.querySelector('.pdp-container')) {
      out.push(['Werkseite passend zum Modus', !!document.querySelector('.al-pdp'), 'Stöbert oder Vergleicht']);
      if (B.mobile()) out.push(['Deine Werke unter dem Kaufbereich', !!document.querySelector('.al-pdp-works'), 'nur wer wiederkommt']);
    }
    return out;
  }

  function bars() {
    const rows = [...AL.top('ar', 3).map(([k, v]) => [k, v]), ...AL.top('tp', 3).map(([k, v]) => [k, v]), ...AL.top('co', 2).map(([k, v]) => [LABEL[k] || k, v])]
      .sort((a, b) => b[1] - a[1]).slice(0, 6);
    if (!rows.length) return '<p class="al-insp-empty">Noch keine Vorlieben.</p>';
    return `<ul class="al-insp-bars">${rows.map(([k, v]) => `<li><span>${B.esc(k)}</span><i style="--v:${v}%"></i></li>`).join('')}</ul>`;
  }

  let root;
  function render(open) {
    const m = AL.mode();
    const [label, text] = MODES[m] || MODES.new;
    const works = AL.consent() ? B.recent().slice(0, 6) : [];
    const html = `<div class="al-insp${open ? ' is-open' : ''}" data-al-arm="${AL.arm()}">
      <button type="button" class="al-insp-pill" aria-expanded="${open}">
        <span class="al-insp-dot"></span>${AL.arm() === 'A' ? 'Heute' : 'Adaptiv'} · ${B.esc(label)}${AL.returning() ? ' · kommt zurück' : ''}
      </button>
      <div class="al-insp-panel" role="dialog" aria-label="Was die Seite über dich weiß">
        <div class="al-insp-head"><p>Was die Seite über dich weiß</p><button type="button" class="al-insp-x" aria-label="Schließen">×</button></div>
        <div class="al-insp-seg" role="group" aria-label="Version">
          <button type="button" data-arm="A" aria-pressed="${AL.arm() === 'A'}">Heute</button>
          <button type="button" data-arm="B" aria-pressed="${AL.arm() === 'B'}">Adaptiv</button>
        </div>
        <section><h4>Modus</h4><p class="al-insp-mode"><b>${B.esc(label)}</b>${AL.returning() ? '<em>kommt zurück</em>' : ''}</p><p class="al-insp-text">${B.esc(text)}</p></section>
        <section><h4>Vorlieben</h4>${AL.consent() ? bars() : '<p class="al-insp-empty">Nichts gespeichert.</p>'}</section>
        <section><h4>Zuletzt angesehen</h4>${works.length ? `<div class="al-insp-works">${works.map(w => `<img src="${B.esc(B.asset(w.thumb || w.image))}" alt="${B.esc(w.title)}" title="${B.esc(w.title)}">`).join('')}</div>` : '<p class="al-insp-empty">Noch nichts.</p>'}</section>
        <section><h4>Auf dieser Seite</h4><ul class="al-insp-slots">${slotsHere().map(([n, on, when]) => `<li class="${on ? 'is-on' : ''}"><span>${B.esc(n)}</span><small>${on ? 'angepasst' : B.esc(when)}</small></li>`).join('') || '<li><span>Hier passt sich nichts an</span></li>'}</ul></section>
        <section><h4>Als wer ansehen</h4><div class="al-insp-personas">${PERSONAS.map(([k, n]) => `<button type="button" data-preset="${k}">${n}</button>`).join('')}</div></section>
        <div class="al-insp-toggles">
          <label><input type="checkbox" data-consent ${AL.consent() ? 'checked' : ''}> Präferenz-Einwilligung</label>
          <label><input type="checkbox" data-mark ${AL.marked() ? 'checked' : ''}> Anpassungen markieren</label>
        </div>
      </div></div>`;
    const next = B.el(html);
    if (root) root.replaceWith(next); else document.body.appendChild(next);
    root = next;
    wire();
  }

  function wire() {
    const reload = () => location.reload();
    root.querySelector('.al-insp-pill').addEventListener('click', () => render(!root.classList.contains('is-open')));
    root.querySelector('.al-insp-x').addEventListener('click', () => render(false));
    root.querySelectorAll('[data-arm]').forEach(b => b.addEventListener('click', () => { AL.setArm(b.dataset.arm); B.session.set('al-open', '1'); reload(); }));
    root.querySelectorAll('[data-preset]').forEach(b => b.addEventListener('click', () => { if (!AL.consent()) AL.setConsent(true); AL.preset(b.dataset.preset); B.session.set('al-open', '1'); reload(); }));
    root.querySelector('[data-consent]').addEventListener('change', e => { AL.setConsent(e.target.checked); B.session.set('al-open', '1'); reload(); });
    root.querySelector('[data-mark]').addEventListener('change', e => AL.setMark(e.target.checked));
  }

  B.ready(() => {
    const open = B.session.get('al-open') === '1';
    B.session.del('al-open');
    render(open);
    let t;
    const refresh = () => { clearTimeout(t); t = setTimeout(() => render(root?.classList.contains('is-open')), 120); };
    ['al-mode-change', 'al-slots-change', 'mm-recent-change'].forEach(ev => document.addEventListener(ev, refresh));
    [1600, 3200].forEach(ms => setTimeout(refresh, ms));
  });
})();
