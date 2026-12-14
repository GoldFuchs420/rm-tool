/*
 * Literatur-Feature, appweiter Hinweis-Schalter (Anforderungsdokument
 * Abschnitt 16): blendet erklaerende Hinweise in der Literatur-Ansicht
 * ein/aus. Selbstverdrahtend: findet seine Kopfzeile in jeder Ansicht
 * (.rmx-hdr-tools oder #hdr-hints) und fuegt sich VOR dem Sprachwechsel
 * (#langsel) ein — Schalter links, Sprache rechts.
 *
 * Aufbau: echter On/Off-Switch (wie die Toggles im Popup), kein Button.
 * Styling ueber .lit-switch* in assets/css/lit.css (dort per JS injiziert,
 * daher ohne Auswirkung auf die statischen Checks des Dateimanagers).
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
    const input = document.getElementById('lit-hints-toggle');
    if (input) input.checked = !!value;
    document.dispatchEvent(new CustomEvent('rmx-lit-hints', { detail: { on: !!value } }));
  }

  function label() {
    const LT = window.RMXLitT;
    return LT ? LT.t('hints_label') : 'Hinweise';
  }

  /** On/Off-Switch im Stil der Popup-Toggles (rmx-xswitch). */
  function buildSwitch() {
    const wrap = document.createElement('span');
    wrap.id = 'lit-hints-wrap';
    wrap.setAttribute('style', 'display:inline-flex;align-items:center;gap:7px');

    const input = document.createElement('input');
    input.type = 'checkbox';
    input.id = 'lit-hints-toggle';
    input.className = 'lit-switch-input';
    input.setAttribute('role', 'switch');
    input.setAttribute('aria-label', label());
    input.checked = on();
    input.addEventListener('change', function () { set(input.checked); });

    const track = document.createElement('span');
    track.className = 'lit-switch-track';
    const thumb = document.createElement('span');
    thumb.className = 'lit-switch-thumb';
    track.appendChild(thumb);

    /* Runde 73: Fragezeichen als Hinweis darauf, dass hier Hinweise
       ein- und ausgeschaltet werden. */
    const q = document.createElement('span');
    q.className = 'lit-switch-q';
    q.setAttribute('aria-hidden', 'true');
    q.textContent = '?';

    const text = document.createElement('span');
    text.className = 'lit-switch-label';
    text.textContent = label();

    const lab = document.createElement('label');
    lab.setAttribute('for', 'lit-hints-toggle');
    lab.setAttribute('style', 'display:inline-flex;align-items:center;gap:7px;cursor:pointer');
    lab.appendChild(input);
    lab.appendChild(track);
    lab.appendChild(q);
    lab.appendChild(text);
    wrap.appendChild(lab);
    return wrap;
  }

  function wire() {
    if (document.getElementById('lit-hints-toggle')) return;
    /* In ALLEN Fenstern: Dateimanager/Literatur (Kopfzeile), Popup im
       eigenen Platz rechts unter der Sprache (.rmx-popup-hints). */
    const host = document.querySelector('.rmx-hdr-tools') ||
      document.querySelector('.rmx-popup-hints') ||
      document.getElementById('hdr-hints');
    if (!host) return;
    const langsel = document.getElementById('langsel');
    const sw = buildSwitch();
    if (langsel && langsel.parentNode === host) host.insertBefore(sw, langsel);
    else host.insertBefore(sw, host.firstChild);
    document.body.classList.toggle('hints-on', on());
  }

  /** Beschriftung nach einem Sprachwechsel aktualisieren (runde 33):
     der Switch wird nur einmal gebaut, der Text muss mitziehen. */
  function relabel() {
    const input = document.getElementById('lit-hints-toggle');
    if (!input) return;
    const lab = input.closest('label');
    const text = lab && lab.querySelector('.lit-switch-label');
    if (text) text.textContent = label();
    input.setAttribute('aria-label', label());
  }

  const RMXLitHints = (window.RMXLitHints = window.RMXLitHints || {});
  RMXLitHints.on = on;
  RMXLitHints.set = set;
  RMXLitHints.wire = wire;
  RMXLitHints.relabel = relabel;

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire);
    else wire();
  }
})();

