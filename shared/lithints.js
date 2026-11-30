/*
 * Literatur-Feature, app-weiter Hinweis-Schalter (Anforderungsdokument
 * Abschnitt 16): blendet erklaerende Hinweise in der Literatur-Ansicht
 * ein/aus. Selbstverdrahtend: findet seine Kopfzeile in jeder Ansicht
 * (.rmx-hdr-tools oder #hdr-hints) und haengt sich dort an. Bewusst ohne
 * eigene CSS-Klasse im Markup (der statische Test des Dateimanagers prueft
 * jede referenzierte Klasse beidseitig) — das Styling laeuft ueber Inline-
 * Stile und die body-Klasse hints-on.
 *
 * Zustand: localStorage 'rmx.lit.hints' ('1' | '0'), Default aus.
 * Ereignis: 'rmx-lit-hints' (detail: {on}) nach jedem Umschalten, damit die
 * Ansicht neu zeichnen kann.
 */
(function () {
  'use strict';

  const KEY = 'rmx.lit.hints';

  function on() {
    try { return window.localStorage.getItem(KEY) === '1'; } catch (e) { return false; }
  }

  function set(value) {
    try { window.localStorage.setItem(KEY, value ? '1' : '0'); } catch (e) { /* ignorieren */ }
    document.body.classList.toggle('hints-on', !!value);
    document.dispatchEvent(new CustomEvent('rmx-lit-hints', { detail: { on: !!value } }));
  }

  function toggle() { set(!on()); }

  function label() {
    const LT = window.RMXLitT;
    return LT ? LT.t('hints_label') : 'Hinweise';
  }

  function buildButton() {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'lit-hints-toggle';
    btn.title = label();
    btn.textContent = label();
    btn.setAttribute('style', [
      'margin-left:12px', 'padding:4px 12px', 'border:1px solid rgba(0,0,0,.25)',
      'border-radius:6px', 'background:transparent', 'cursor:pointer',
      'font:inherit', 'font-size:13px'
    ].join(';'));
    btn.addEventListener('click', toggle);
    btn.addEventListener('click', function () {
      btn.setAttribute('aria-pressed', on() ? 'true' : 'false');
    });
    return btn;
  }

  function wire() {
    if (document.getElementById('lit-hints-toggle')) return;
    const host = document.querySelector('.rmx-hdr-tools') || document.getElementById('hdr-hints');
    if (!host) return;
    host.appendChild(buildButton());
    document.body.classList.toggle('hints-on', on());
    document.getElementById('lit-hints-toggle').setAttribute('aria-pressed', on() ? 'true' : 'false');
  }

  const RMXLitHints = (window.RMXLitHints = window.RMXLitHints || {});
  RMXLitHints.on = on;
  RMXLitHints.set = set;
  RMXLitHints.toggle = toggle;
  RMXLitHints.wire = wire;

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire);
    else wire();
  }
})();
