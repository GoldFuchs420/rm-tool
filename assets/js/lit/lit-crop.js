/*
 * Literaturmanager, Ausschneiden-Editor (runde 42).
 * Eine PDF-Seite oder ein Bild als Quelle nehmen, einen Rahmen ziehen
 * (verschieben, an Ecken und Kanten ziehen), um 90-Grad-Schritte drehen
 * und live sehen, was ins Projekt kommt. Das Ergebnis sind Bruchteile
 * (0-1) der Quellgroesse plus Drehung; der Export rastert den Bereich
 * (300 dpi bzw. Bildaufloesung) und bettet ihn ein.
 */
(function () {
  'use strict';
  const R = (window.RMXLitCrop = window.RMXLitCrop || {});
  const MIN = 0.05;

  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }

  /** Canvas auf Bruchteil-Ausschnitt zurechtschneiden (x/y/w/h 0-1). */
  R.cropCanvas = function (cv, crop) {
    if (!crop) return cv;
    const W = cv.width, H = cv.height;
    const x = clamp(Number(crop.x) || 0, 0, 1), y = clamp(Number(crop.y) || 0, 0, 1);
    const w = clamp(crop.w == null ? 1 : Number(crop.w), 0.02, 1);
    const h = clamp(crop.h == null ? 1 : Number(crop.h), 0.02, 1);
    if (x <= 0 && y <= 0 && w >= 1 && h >= 1) return cv;
    const out = document.createElement('canvas');
    out.width = Math.max(1, Math.round(w * W));
    out.height = Math.max(1, Math.round(h * H));
    out.getContext('2d').drawImage(cv, x * W, y * H, w * W, h * H, 0, 0, out.width, out.height);
    return out;
  };

  /** Canvas drehen (90/180/270 im Uhrzeigersinn); bg = Fuellfarbe
   *  (null = transparent, fuer PNG), sonst weiss wie im Export. */
  R.rotateCanvas = function (cv, deg, bg) {
    const d = ((Number(deg) || 0) % 360 + 360) % 360;
    if (!d) return cv;
    const w = cv.width, h = cv.height;
    const out = document.createElement('canvas');
    out.width = (d === 90 || d === 270) ? h : w;
    out.height = (d === 90 || d === 270) ? w : h;
    const ctx = out.getContext('2d');
    if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, out.width, out.height); }
    ctx.translate(out.width / 2, out.height / 2);
    ctx.rotate(d * Math.PI / 180);
    ctx.drawImage(cv, -w / 2, -h / 2);
    return out;
  };

  /** Canvas + Bruchteile + Drehung -> fertiges Canvas. */
  R.applyCrop = function (cv, crop, rotate, bg) {
    return R.rotateCanvas(R.cropCanvas(cv, crop), rotate, bg);
  };

  /** Data-URL (Bild) laden und zuschneiden/drehen. */
  R.applyCropFromUrl = function (src, crop, rotate, bg) {
    return new Promise(function (resolve, reject) {
      const img = new Image();
      img.onload = function () {
        const cv = document.createElement('canvas');
        cv.width = img.naturalWidth || img.width || 1;
        cv.height = img.naturalHeight || img.height || 1;
        cv.getContext('2d').drawImage(img, 0, 0);
        resolve(R.applyCrop(cv, crop, rotate, bg));
      };
      img.onerror = function () { reject(new Error('image load failed')); };
      img.src = src;
    });
  };

  /** Wirksame Werte fuer Seite n eines Items (runde 44): Ueberschrei-
   *  bung aus it.pages[n] (pro Seite) oder die Item-weiten Werte. */
  R.effective = function (it, n) {
    if (!it) return { crop: null, rotate: 0 };
    const ov = it.pages && it.pages[String(n)];
    if (ov) return { crop: ov.crop || null, rotate: Number(ov.rotate) || 0 };
    return { crop: it.crop || null, rotate: Number(it.rotate) || 0 };
  };

  /** Editor-Dialog. o: { src: canvas, title, hint, crop, rotate,
   *  scope: { value: 'all'|'page', page }, t(key),
   *  onDone({x,y,w,h,rotate,scope}) }. */
  R.open = function (o) {
    const dlg = document.getElementById('lit-dialog');
    if (!dlg || !o || !o.src || typeof o.onDone !== 'function') return;
    const t = o.t || function (k) { return k; };
    const mk = function (tag, cls, text) {
      const el = document.createElement(tag);
      if (cls) el.className = cls;
      if (text != null) el.textContent = text;
      return el;
    };
    while (dlg.firstChild) dlg.removeChild(dlg.firstChild);
    dlg.className = 'lit-dialog';
    dlg.appendChild(mk('h3', 'lit-hero-head', o.title || t('crop_title')));
    if (o.hint) dlg.appendChild(mk('p', 'lit-hint', o.hint));

    /* Quell-Canvas 1:1 uebernehmen */
    const base = document.createElement('canvas');
    base.width = o.src.width; base.height = o.src.height;
    base.getContext('2d').drawImage(o.src, 0, 0);

    const stage = mk('div', 'lit-cropstage');
    stage.appendChild(base);
    const rect = mk('div', 'lit-croprect');
    ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].forEach(function (hname) {
      const hd = mk('span', null, null);
      hd.setAttribute('data-h', hname);
      rect.appendChild(hd);
    });
    stage.appendChild(rect);
    dlg.appendChild(stage);

    let rotate = ((Number(o.rotate) || 0) % 360 + 360) % 360;
    let scope = (o.scope && o.scope.value === 'page') ? 'page' : 'all';
    let crop = o.crop
      ? { x: clamp(Number(o.crop.x) || 0, 0, 1), y: clamp(Number(o.crop.y) || 0, 0, 1),
          w: clamp(o.crop.w == null ? 1 : Number(o.crop.w), 0.02, 1), h: clamp(o.crop.h == null ? 1 : Number(o.crop.h), 0.02, 1) }
      : { x: 0, y: 0, w: 1, h: 1 };

    const previewWrap = mk('div', 'lit-cropprevwrap');
    previewWrap.appendChild(mk('span', 'lit-hint', t('crop_result')));
    const preview = document.createElement('canvas');
    preview.className = 'lit-cropprev';
    previewWrap.appendChild(preview);
    dlg.appendChild(previewWrap);

    const tools = mk('div', 'lit-croptools');
    const mkBtn = function (label, fn, title) {
      const b = mk('button', 'lit-btn lit-btn--sm', label);
      b.type = 'button';
      if (title) { b.title = title; b.setAttribute('aria-label', title); }
      b.addEventListener('click', fn);
      return b;
    };
    tools.appendChild(mkBtn('\u21BA ' + t('crop_rotate'), function () { rotate = (rotate + 270) % 360; update(); }, t('crop_rotate')));
    tools.appendChild(mkBtn('\u21BB ' + t('crop_rotate'), function () { rotate = (rotate + 90) % 360; update(); }, t('crop_rotate')));
    tools.appendChild(mkBtn(t('crop_reset'), function () { crop = { x: 0, y: 0, w: 1, h: 1 }; rotate = 0; update(); }, t('crop_reset')));
    /* Runde 44: Geltungsbereich - alle Seiten oder nur die geoeffnete. */
    if (o.scope) {
      const scopeSel = document.createElement('select');
      scopeSel.className = 'lit-input lit-input--sm';
      scopeSel.setAttribute('aria-label', t('crop_scope'));
      [['all', t('scope_all')], ['page', t('scope_page') + (o.scope.page ? ' (' + o.scope.page + ')' : '')]].forEach(function (so) {
        const op = document.createElement('option');
        op.value = so[0];
        op.textContent = so[1];
        if (scope === so[0]) op.selected = true;
        scopeSel.appendChild(op);
      });
      scopeSel.addEventListener('change', function () { scope = scopeSel.value; });
      tools.appendChild(scopeSel);
    }
    dlg.appendChild(tools);

    function update() {
      rect.style.left = (crop.x * 100) + '%';
      rect.style.top = (crop.y * 100) + '%';
      rect.style.width = (crop.w * 100) + '%';
      rect.style.height = (crop.h * 100) + '%';
      const rotCv = R.applyCrop(base, crop, rotate, '#fff');
      const sc = Math.min(1, 300 / Math.max(rotCv.width, rotCv.height));
      preview.width = Math.max(1, Math.round(rotCv.width * sc));
      preview.height = Math.max(1, Math.round(rotCv.height * sc));
      preview.getContext('2d').drawImage(rotCv, 0, 0, preview.width, preview.height);
    }

    /* Zeiger: Rahmen verschieben oder an Ecken/Kanten ziehen */
    let mode = null, startX = 0, startY = 0, st = null;
    rect.addEventListener('pointerdown', function (ev) {
      const h = ev.target.getAttribute('data-h');
      mode = h || 'move';
      const r = base.getBoundingClientRect();
      startX = (ev.clientX - r.left) / r.width;
      startY = (ev.clientY - r.top) / r.height;
      st = { x: crop.x, y: crop.y, w: crop.w, h: crop.h };
      try { stage.setPointerCapture(ev.pointerId); } catch (e) { /* egal */ }
      ev.preventDefault();
    });
    stage.addEventListener('pointermove', function (ev) {
      if (!mode) return;
      const r = base.getBoundingClientRect();
      const cx = clamp((ev.clientX - r.left) / r.width, 0, 1);
      const cy = clamp((ev.clientY - r.top) / r.height, 0, 1);
      if (mode === 'move') {
        crop.x = clamp(st.x + cx - startX, 0, 1 - crop.w);
        crop.y = clamp(st.y + cy - startY, 0, 1 - crop.h);
      } else {
        if (mode.indexOf('w') >= 0) { const x2 = st.x + st.w; crop.x = clamp(Math.min(cx, x2 - MIN), 0, 1); crop.w = x2 - crop.x; }
        if (mode.indexOf('e') >= 0) { crop.w = clamp(Math.max(cx, st.x + MIN), st.x + MIN, 1) - st.x; }
        if (mode.indexOf('n') >= 0) { const y2 = st.y + st.h; crop.y = clamp(Math.min(cy, y2 - MIN), 0, 1); crop.h = y2 - crop.y; }
        if (mode.indexOf('s') >= 0) { crop.h = clamp(Math.max(cy, st.y + MIN), st.y + MIN, 1) - st.y; }
      }
      update();
    });
    ['pointerup', 'pointercancel'].forEach(function (evn) {
      stage.addEventListener(evn, function () { mode = null; });
    });

    const bar = mk('div', 'lit-bar');
    const cancel = mk('button', 'lit-btn lit-btn--ghost', t('src_cancel'));
    cancel.type = 'button';
    cancel.addEventListener('click', function () { dlg.close(); });
    const apply = mk('button', 'lit-btn', t('crop_done'));
    apply.type = 'button';
    apply.addEventListener('click', function () {
      const res = { x: crop.x, y: crop.y, w: crop.w, h: crop.h, rotate: rotate, scope: scope };
      dlg.close();
      o.onDone(res);
    });
    bar.appendChild(cancel); bar.appendChild(apply);
    dlg.appendChild(bar);

    if (!dlg._litBackdrop) {
      dlg._litBackdrop = true;
      dlg.addEventListener('click', function (ev) { if (ev.target === dlg) dlg.close(); });
    }
    if (!dlg.open && typeof dlg.showModal === 'function') dlg.showModal();
    update();
  };
})();
