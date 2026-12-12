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
    /* Runde 46: erst drehen, dann zuschneiden - Rotation und Rahmen
       beziehen sich auf dasselbe gedrehte Bild wie im Editor. */
    return R.cropCanvas(R.rotateCanvas(cv, rotate, bg), crop);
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

  /** Weisse Zeilen oberhalb/unterhalb des Inhalts abschneiden; die
   *  Seitenraender links/rechts bleiben (runde 60). */
  R.trimWhiteTopBottom = function (cv) {
    try {
      const ctx = cv.getContext('2d');
      if (!ctx || !cv.width || !cv.height) return cv;
      const W = cv.width, H = cv.height;
      const d = ctx.getImageData(0, 0, W, H).data;
      const whiteRow = function (y) {
        for (let x = 0; x < W; x++) {
          const i = (y * W + x) * 4;
          if (d[i] < 246 || d[i + 1] < 246 || d[i + 2] < 246) return false;
        }
        return true;
      };
      let top = 0;
      while (top < H - 1 && whiteRow(top)) top++;
      let bot = H - 1;
      while (bot > top && whiteRow(bot)) bot--;
      const h = bot - top + 1;
      if (h >= H) return cv;
      const out = document.createElement('canvas');
      out.width = W;
      out.height = h;
      out.getContext('2d').drawImage(cv, 0, top, W, h, 0, 0, W, h);
      return out;
    } catch (e) { return cv; }
  };

  /** Wirksame Werte fuer Seite n eines Items (runde 44): Ueberschrei-
   *  bung aus it.pages[n] (pro Seite) oder die Item-weiten Werte. */
  R.effective = function (it, n) {
    if (!it) return { crop: null, rotate: 0 };
    const ov = it.pages && it.pages[String(n)];
    if (ov) return { crop: ov.crop || null, rotate: Number(ov.rotate) || 0 };
    return { crop: it.crop || null, rotate: Number(it.rotate) || 0 };
  };

  /** Editor-Dialog. o: { src: canvas (bereits gedreht), title, hint,
   *  crop, t(key),
   *  onDone({x,y,w,h}) }. */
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
    /* Runde 46: heller Hintergrund - abgedunkelt wird nur der ungenutzte
       Teil des Bildes (Schatten des Rahmens). */
    dlg.className = 'lit-dialog lit-dialog--crop';
    /* Runde 60: Kopf mit Titel & ID (50/50) wie in den anderen Editoren. */
    const headRow = mk('div', 'lit-dlg-head');
    headRow.appendChild(mk('span', 'lit-dlg-title', o.title || t('crop_title')));
    headRow.appendChild(mk('span', 'lit-dlg-id', (o && o.id) || ''));
    dlg.appendChild(headRow);
    if (o.hint) dlg.appendChild(mk('p', 'lit-hint', o.hint));

    /* Runde 54: optionale Tabs Bearbeiten/Vorschau - o.previewBuild(box,
       crop) baut die Vorschau frisch bei jedem Tab-Wechsel. */
    const editWrap = mk('div', 'lit-tabedit');
    const prevWrap = mk('div', 'lit-tabprev');
    prevWrap.hidden = true;
    if (typeof o.previewBuild === 'function') {
      /* Runde 60: echte Tabs wie in der Hauptansicht (50/50, unterm Kopf). */
      const tbar = mk('div', 'lit-dlg-tabs');
      const bE = mk('button', 'lit-dlg-tab lit-tab--active', t('tab_edit') || 'Bearbeiten');
      const bP = mk('button', 'lit-dlg-tab', t('tab_preview') || 'Vorschau');
      bE.type = 'button';
      bP.type = 'button';
      bE.addEventListener('click', function () { prevWrap.hidden = true; editWrap.hidden = false; bE.classList.add('lit-tab--active'); bP.classList.remove('lit-tab--active'); });
      bP.addEventListener('click', function () { editWrap.hidden = true; prevWrap.hidden = false; bP.classList.add('lit-tab--active'); bE.classList.remove('lit-tab--active'); try { o.previewBuild(prevWrap, crop); } catch (e) { /* still */ } });
      tbar.appendChild(bE);
      tbar.appendChild(bP);
      dlg.appendChild(tbar);
    }
    dlg.appendChild(editWrap);
    dlg.appendChild(prevWrap);

    /* Quell-Canvas 1:1 uebernehmen (Rotation steckt bereits darin). */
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
    editWrap.appendChild(stage);

    let crop = o.crop
      ? { x: clamp(Number(o.crop.x) || 0, 0, 1), y: clamp(Number(o.crop.y) || 0, 0, 1),
          w: clamp(o.crop.w == null ? 1 : Number(o.crop.w), 0.02, 1), h: clamp(o.crop.h == null ? 1 : Number(o.crop.h), 0.02, 1) }
      : { x: 0, y: 0, w: 1, h: 1 };

    function update() {
      rect.style.left = (crop.x * 100) + '%';
      rect.style.top = (crop.y * 100) + '%';
      rect.style.width = (crop.w * 100) + '%';
      rect.style.height = (crop.h * 100) + '%';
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

    /* Runde 49: optionale Felder - der eigene Bild-Editor kombiniert
       Rahmen und Angaben in einem Dialog. */
    if (typeof o.buildFields === 'function') {
      const host = mk('div', 'lit-imgfields');
      o.buildFields(host);
      editWrap.appendChild(host);
    }

    /* Runde 46: nur Abbrechen und Uebernehmen. */
    const bar = mk('div', 'lit-bar');
    const cancel = mk('button', 'lit-btn lit-btn--ghost', t('src_cancel'));
    cancel.type = 'button';
    cancel.addEventListener('click', function () { dlg.close(); });
    const apply = mk('button', 'lit-btn', t('crop_done'));
    apply.type = 'button';
    apply.addEventListener('click', function () {
      const res = { x: crop.x, y: crop.y, w: crop.w, h: crop.h };
      if (typeof o.collect === 'function') {
        try { Object.assign(res, o.collect() || {}); } catch (e) { /* Felder nicht auswerten */ }
      }
      dlg.close();
      o.onDone(res);
    });
    bar.appendChild(cancel); bar.appendChild(apply);
    editWrap.appendChild(bar);

    if (!dlg._litBackdrop) {
      dlg._litBackdrop = true;
      dlg.addEventListener('click', function (ev) { if (ev.target === dlg) dlg.close(); });
    }
    if (!dlg.open && typeof dlg.showModal === 'function') dlg.showModal();
    update();
  };
})();
