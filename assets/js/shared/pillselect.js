/*
 * Runde 76: Pill-Select - Dropdown im Pill-Button-Stil.
 * Ersetzt ein bestehendes <select> visuell: das Select bleibt im DOM
 * (unsichtbar, 1px) und behaelt value, Optionen und change-Events, sodass
 * vorhandene Listener unveraendert weiterarbeiten.
 *   RMX.pillSelect(selectEl)  - Einzelauswahl; Mehrfachauswahl, wenn das
 *     Select `multiple` ist (Auswahl per Klick umschalten). Default = die
 *     vorbelegte Option. Runde 78: keine Checkboxen mehr - die aktuelle
 *     Auswahl wird hellbraun hervorgehoben. Optionen mit data-icon zeigen
 *     ein Symbol, auch im geschlossenen Button (statt Text).
 */
(function () {
  'use strict';
  const R = (window.RMX = window.RMX || {});
  const CHEV = '<svg xmlns="http://www.w3.org/2000/svg" fill="currentColor" viewBox="0 0 256 256" aria-hidden="true"><path d="M213.66,101.66l-80,80a8,8,0,0,1-11.32,0l-80-80A8,8,0,0,1,53.66,90.34L128,164.69l74.34-74.35a8,8,0,0,1,11.32,11.32Z"/></svg>';
  let openOne = null;
  function close(wrap) { wrap.classList.remove('pill-select--open'); if (openOne === wrap) openOne = null; }
  document.addEventListener('click', function (e) { if (openOne && !openOne.contains(e.target)) close(openOne); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && openOne) close(openOne); });
  R.pillSelect = function (sel) {
    if (!sel || sel._pillSel) return sel._pillSel;
    const multi = !!sel.multiple;
    const wrap = document.createElement('span');
    wrap.className = 'pill-select';
    sel.parentNode.insertBefore(wrap, sel);
    wrap.appendChild(sel);
    sel.classList.add('pill-select__input');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pill-select__btn';
    btn.setAttribute('aria-haspopup', 'listbox');
    const lab = document.createElement('span');
    lab.className = 'pill-select__label';
    btn.appendChild(lab);
    const chev = document.createElement('span');
    chev.className = 'pill-select__chev';
    chev.innerHTML = CHEV;
    btn.appendChild(chev);
    const panel = document.createElement('span');
    panel.className = 'pill-select__panel';
    panel.setAttribute('role', 'listbox');
    wrap.appendChild(btn);
    wrap.appendChild(panel);
    function rows() {
      panel.innerHTML = '';
      Array.prototype.forEach.call(sel.options, function (o) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'pill-select__opt';
        b.setAttribute('role', 'option');
        b.setAttribute('aria-selected', o.selected ? 'true' : 'false');
        const ico = o.getAttribute('data-icon');
        if (ico) {
          const ic = document.createElement('span');
          ic.className = 'pill-select__optico';
          ic.innerHTML = ico;
          b.appendChild(ic);
        }
        if (o.textContent) {
          const txt = document.createElement('span');
          txt.textContent = o.textContent;
          b.appendChild(txt);
        }
        if (o.disabled) { b.disabled = true; b.classList.add('pill-select__opt--off'); }
        b.addEventListener('click', function () {
          if (multi) o.selected = !o.selected;
          else {
            Array.prototype.forEach.call(sel.options, function (x) { x.selected = false; });
            o.selected = true;
            close(wrap);
          }
          sel.dispatchEvent(new Event('change', { bubbles: true }));
          sync();
        });
        panel.appendChild(b);
      });
    }
    function labelText() {
      const picked = Array.prototype.filter.call(sel.options, function (o) { return o.selected; });
      if (!picked.length) return sel.getAttribute('data-placeholder') || '';
      return picked.map(function (o) { return o.textContent; }).join(', ');
    }
    function sync() {
      const picked = Array.prototype.filter.call(sel.options, function (o) { return o.selected; });
      const pico = picked.length === 1 ? picked[0].getAttribute('data-icon') : null;
      if (pico) lab.innerHTML = pico; else lab.textContent = labelText();
      const off = sel.disabled;
      wrap.classList.toggle('pill-select--disabled', off);
      btn.disabled = off;
      btn.setAttribute('aria-expanded', wrap.classList.contains('pill-select--open') ? 'true' : 'false');
      rows();
    }
    btn.addEventListener('click', function () {
      if (sel.disabled) return;
      if (openOne && openOne !== wrap) close(openOne);
      const open = wrap.classList.toggle('pill-select--open');
      if (open) openOne = wrap;
      btn.setAttribute('aria-expanded', String(open));
    });
    sel.addEventListener('change', function () { sync(); });
    sync();
    sel._pillSel = { refresh: sync, wrap: wrap };
    return sel._pillSel;
  };
})();
