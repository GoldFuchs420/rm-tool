/*
 * Import dialog: PDF / EPUB / RMDOC are uploaded as they are, everything else is
 * converted to PDF first (images, Markdown, text, source code and HTML as code).
 * Flow: add files -> previews are created automatically -> remove or rename
 * entries if needed -> upload the whole list at once.
 */
(function () {
  'use strict';
  const R = (window.RMX = window.RMX || {});
  R.features = R.features || [];
  R.features.push(function (app) {
    const t = app.t, esc = app.esc, icon = app.icon, $ = app.$, state = app.state;
    const dlg = $('#dlg-import');

    let items = [];        // {id, file, kind: native|image|text, fromUrl}
    let uid = 0;
    let adding = Promise.resolve();   // serialises late additions in the results view
    let mode = 'setup';    // setup | working | results
    let ctrl = null;       // result list controller
    let abort = null;
    const vals = { page: 'remarkable', merge: false, mergeName: '', tfmt: 'remarkable', fsize: 16, asCode: false, datePrefix: false, ascii: false };
    const NATIVE = ['pdf', 'epub', 'rmdoc'];
    const extOf = function (n) { const m = /\.([^.]+)$/.exec(n); return m ? m[1].toLowerCase() : ''; };

    function kindOf(file) {
      if (NATIVE.indexOf(extOf(file.name)) >= 0) return 'native';
      if (R.convert.isImage(file)) return 'image';
      if (R.textpdf.kindOf(file)) return 'text';
      return null;
    }

    /* ---------- Vorschauleiste links vom Titel (Auge ueber Canvas) ---------- */
    function leadHtml(it) {
      const previewable = it.kind !== 'native' || extOf(it.file.name) === 'pdf';
      const ico = it.kind === 'native' ? (extOf(it.file.name) === 'pdf' ? 'pdf' : 'notebook') : (it.kind === 'image' ? 'notebook' : 'pdf');
      return '<span class="ilead' + (previewable ? '" data-im-pv="' + it.id + '" role="button" tabindex="0" aria-label="' + esc(t('preview')) + '" title="' + esc(t('preview')) + '"' : '"') + '>' +
        '<span class="ihost" hidden></span><span class="ifallback">' + icon(ico, 24) + '</span>' +
        (previewable ? '<span class="obadge">' + icon('eye', 13) + '</span>' : '') + '</span>';
    }
    function imageCanvas(file, height) {
      return new Promise(function (resolve, reject) {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = function () {
          const w = Math.max(1, Math.round(height * (img.naturalWidth / (img.naturalHeight || 1))));
          const c = document.createElement('canvas');
          c.width = w; c.height = height;
          c.getContext('2d').drawImage(img, 0, 0, w, height);
          URL.revokeObjectURL(url); resolve(c);
        };
        img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('preview')); };
        img.src = url;
      });
    }
    function showLeadCanvas(id, canvas) {
      const host = dlg.querySelector('li[data-id="' + id + '"] .ilead');
      if (!host) return;
      host.querySelector('.ihost').hidden = false;
      host.querySelector('.ihost').innerHTML = '';
      host.querySelector('.ihost').appendChild(canvas);
      host.classList.add('is-ready');
    }
    function paintLeads() {
      items.forEach(function (it) {
        if (it.kind === 'native') {
          R.pdfview.firstPageCanvas(it.file, 72).then(function (canvas) {
            showLeadCanvas(it.id, canvas);
          }).catch(function () { /* keine Vorschau */ });
        } else if (it.kind === 'image') {
          imageCanvas(it.file, 72).then(function (canvas) {
            showLeadCanvas(it.id, canvas);
          }).catch(function () { /* keine Vorschau */ });
        }
      });
    }
    async function openItemPreview(it) {
      try {
        readOptions();
        if (it.kind !== 'text') {
          const blob = it.kind === 'native' ? it.file : await R.convert.imageToPdf(it.file, { pageMode: vals.page });
          app.previewBlob(blob, it.file.name);
          return;
        }
        /* Runde 34/38: Schriftgröße + Code-Schalter in der Vorschau, mit den
           Werten dieser Datei; Änderungen im Vorschaudialog werden über onOpts
           zurückgeschrieben und als Vorgabe gesichert. */
        const t3 = itemTextOpts(it);
        const src = { file: it.file, tfmt: t3.page, fontSize: it.fsize || 16, asCode: !!it.asCode, codeOnly: !hasVisual(it) };
        const convertText = function (signal, to) {
          const o = to || src;
          return R.textpdf.convert(o.file, { page: o.tfmt, fontScale: Math.min(2.2, Math.max(0.6, (o.fontSize || 16) / 16)), asCode: !!o.asCode });
        };
        app.previewBlob(await convertText(null, src), it.file.name, {
          textOpts: src,
          loader: convertText,
          onOpts: function (o) {
            it.fsize = o.fontSize || 16;
            it.asCode = !!o.asCode;
            saveFontFor(it);
            /* Runde 40/41: Regler in der Liste mitziehen */
            const row = dlg.querySelector('li[data-id="' + it.id + '"]');
            if (row) {
              const fsIn = row.querySelector('[data-ifont]');
              if (fsIn) {
                fsIn.value = it.fsize;
                const mn = Number(fsIn.min || 0), mx = Number(fsIn.max || 0);
                fsIn.style.setProperty('--fill', (mx > mn ? ((Number(fsIn.value) - mn) / (mx - mn)) * 100 : 0) + '%');
              }
              const bd = row.querySelector('.rmx-fontbadge');
              if (bd) bd.textContent = it.fsize;
              const csIn = row.querySelector('[data-icode]');
              if (csIn) csIn.checked = it.asCode;
            }
          }
        });
      } catch (e) { app.toast(t('importFailed', { msg: e.message }), true); }
    }
    const NOISE = /(^|\/)_(export-fehler|export-errors|errori-esportazione|errores-exportacion|erreurs-exportation)\.txt$/i;
    /** Already in the list (same name and size)? Repeated file selection then
     *  only refreshes the existing entries instead of piling up duplicates. */
    function indexOfExisting(file) {
      return items.findIndex(function (x) {
        return x.file && x.file.name === file.name && x.file.size === file.size;
      });
    }

    /** Adds files; zip / tar.gz archives are opened and their entries keep the folder path. */
    async function addFiles(files) {
      let skippedEntries = 0;
      let duplicates = 0;
      for (let n = 0; n < files.length; n++) {
        const f = files[n];
        if (R.archive.isArchive(f)) {
          const sum = $('#im-summary');
          sum.hidden = false; sum.textContent = t('archiveReading', { name: f.name });
          try {
            const entries = await R.archive.read(f);
            entries.forEach(function (e) {
              const parts = e.path.split('/');
              const file = new File([e.blob], parts.pop());
              const k = NOISE.test(e.path) ? null : kindOf(file);
              if (!k) { skippedEntries++; return; }
              if (indexOfExisting(file) >= 0) { duplicates++; return; }
              items.push({ id: ++uid, file: file, kind: k, folderPath: parts, fromArchive: true });
            });
          } catch (e) { console.error(e); app.toast(t('archiveFailed', { name: f.name, msg: e.message }), true); }
          sum.hidden = true;
          continue;
        }
        const kind = kindOf(f);
        if (!kind) { app.toast(t('unsupported', { name: f.name }), true); continue; }
        const at = indexOfExisting(f);
        if (at >= 0) { items[at].file = f; items[at].kind = kind; duplicates++; continue; }
        items.push({ id: ++uid, file: f, kind: kind });
      }
      if (skippedEntries) app.toast(t('archiveSkipped', { n: skippedEntries }));
      if (duplicates) app.toast(t('alreadyList', { n: duplicates }));
      /* Runde 41: gespeicherte Schriftgroesse je Typ laden (Standard 16) */
      const pend = items.filter(function (i) { return i.kind === 'text' && i.fsize == null; });
      for (let p = 0; p < pend.length; p++) await loadFontFor(pend[p]);
    }

    app.openImport = async function (files) {
      if (!dlg.open) {
        items = []; mode = 'setup'; ctrl = null; fails = [];
        vals.mergeName = '';
        vals.fsize = parseInt(app.store('rmx.im.fsize'), 10) || 16;
        vals.asCode = app.store('rmx.im.code') === '1';
        vals.datePrefix = app.store('rmx.im.date') === '1';
        vals.ascii = app.store('rmx.im.ascii') !== '0';
        vals.len = app.store('rmx.im.len') || 'hint';
        vals.lenmax = parseInt(app.store('rmx.im.lenmax'), 10) || 50;
        buildShell();
        dlg.showModal();
        renderMain();   /* also with an empty dialog: this creates the "Add files" button */
      } else if (mode === 'working') {
        return; /* while converting, queued files are completed first */
      }
      if (!files.length) return;
      if (mode === 'setup') {
        await addFiles(files);
        if (!items.length) return;
        renderMain();
        run();
      } else {
        /* results: fold the new files in at any time and append them to the list */
        adding = adding.then(async function () {
          const from = items.length;
          await addFiles(files);
          await runMore(items.slice(from));
        });
        await adding;
      }
    };

    function buildShell() {
      dlg.innerHTML = app.dlgHead('dlg-import-title', t('importTitle'), 'data-im="close"') +
        '<div class="rmx-dialog__body"><p class="rmx-handbook">' + esc(t('hintFmImport')) + '</p><div id="im-main" style="display:flex;flex-direction:column;gap:28px"></div>' +
        '<div id="im-common" style="display:flex;flex-direction:column;gap:28px">' + app.outputs.fieldsHtml('im', state.folder, true) + app.outputs.namingFieldsHtml('im', vals) + '</div>' +
        '<div id="im-summary" class="responsive-body-sm" aria-live="polite" hidden></div></div>' +
        '<div class="rmx-dialog__foot" id="im-foot"></div>';
      dlg.setAttribute('aria-labelledby', 'dlg-import-title');
    if (R.pillSelect) R.pillSelect($('#im-target'));
    }

    function readOptions() {
      const g = function (n) { const el = dlg.querySelector('input[name="' + n + '"]:checked'); return el ? el.value : null; };
      vals.page = g('page') || vals.page;
      const mg = $('#im-merge'); if (mg) vals.merge = mg.checked;
      const mn = $('#im-mergename'); if (mn) vals.mergeName = mn.value;
      const d = $('#im-date'); if (d) vals.datePrefix = d.checked;
      const a = $('#im-ascii'); if (a) vals.ascii = a.checked;
      /* Runde 82: Namenslaengen-Option (A strippen / B Hinweis / C belassen) */
      const fl = $('#im-flat'); if (fl) vals.flat = fl.checked;
      const lr = dlg.querySelector('input[name="im-len"]:checked'); if (lr) vals.len = lr.value;
      const lm = $('#im-lenmax'); if (lm) vals.lenmax = parseInt(lm.value, 10) || 50;
    }

    function renderMain() {
      readOptions();
      const main = $('#im-main');
      const images = items.filter(function (i) { return i.kind === 'image' && !i.fromArchive; });
      const texts = items.filter(function (i) { return i.kind === 'text'; });
      const mergeable = images.length > 1;
      const defName = vals.mergeName || (images.length ? images[0].file.name.replace(/\.[^.]+$/, '') : '');

      const list = '<ul class="rmx-files" id="im-files">' + items.map(function (it, idx) {
        const label = it.kind === 'native' ? '' : t('toPdf');
        /* Runde 38/41: Text-Regler pro Datei; der Code-Button nur bei Arten
           mit visueller Darstellung (md/txt/html) - reiner Code braucht ihn
           nicht, die Schriftgroesse bleibt immer dabei. */
        if (it.kind === 'text' && it.fsize == null) it.fsize = 16;
        const iopts = it.kind === 'text'
          ? '<div class="rmx-iopts"><input type="range" class="rmx-fontslider" data-ifont="' + it.id + '" min="10" max="28" step="1" value="' + (it.fsize || 16) + '" aria-label="' + esc(t('fontSize')) + '">' +
            '<span class="rmx-fontbadge">' + (it.fsize || 16) + '</span>' +
            (hasVisual(it)
              ? '<button type="button" class="rmx-typebtn rmx-typebtn--label" data-icode="' + it.id + '" aria-pressed="' + (it.asCode ? 'true' : 'false') + '" title="' + esc(t('asCode')) + '" aria-label="' + esc(t('asCode')) + '">' + icon('code', 18) + '<span class="responsive-body-sm">' + esc(t('asCode')) + '</span></button>'
              : '') +
            '</div>'
          : '';
        return '<li data-id="' + it.id + '" data-state="idle">' + leadHtml(it) + '<span class="fname responsive-body-sm">' + (it.folderPath && it.folderPath.length ? '<span class="rmx-muted">' + esc(it.folderPath.join(' / ')) + ' / </span>' : '') + esc(it.file.name) + '</span>' +
          '<span class="state responsive-body-sm">' + esc(label) + '</span>' +
          (it.kind === 'image' && mergeable && vals.merge
            ? '<button type="button" class="rmx-iconbtn" data-im-up="' + it.id + '" aria-label="' + esc(t('moveUp')) + '" title="' + esc(t('moveUp')) + '"' + (idx === 0 ? ' disabled' : '') + '>' + icon('up', 20) + '</button>' +
              '<button type="button" class="rmx-iconbtn" data-im-down="' + it.id + '" aria-label="' + esc(t('moveDown')) + '" title="' + esc(t('moveDown')) + '"' + (idx === items.length - 1 ? ' disabled' : '') + '>' + icon('down', 20) + '</button>' : '') +
          '<button type="button" class="rmx-iconbtn rmx-iconbtn--danger" data-im-rm="' + it.id + '" aria-label="' + esc(t('remove')) + '" title="' + esc(t('remove')) + '">' + icon('trash', 20) + '</button>' + iopts + '</li>';
      }).join('') + '</ul>';

      const add = addRowHtml();

      /* Optionen, die nur eine Art von Datei betreffen (Seitenformat für
         Bilder), erscheinen nur, wenn die ganze Liste aus dieser Art besteht -
         bei mehreren gemischten Dateien bleiben sie weg. Schriftgröße und
         Code-Schalter stehen seit Runde 38 an jeder Textdatei selbst. */
      let opts = '';
      if (images.length && images.length === items.length) {
        opts += '<fieldset class="rmx-fieldset"><legend class="responsive-body-md">' + esc(t('pageSize')) + '</legend>' +
          app.choice('radio', 'page', 'original', t('pageOriginal'), t('pageOriginalHint'), vals.page === 'original') +
          app.choice('radio', 'page', 'remarkable', t('pageRm'), t('pageRmHint'), vals.page === 'remarkable') + '</fieldset>';
        if (mergeable) {
          opts += '<div class="rmx-switchrow"><span class="ark-switch"><input type="checkbox" role="switch" class="ark-switch--input" id="im-merge"' + (vals.merge ? ' checked' : '') + '><span class="ark-switch--track"><span class="ark-switch--thumb"></span></span></span>' +
            '<label for="im-merge" class="txt" style="cursor:pointer"><span class="responsive-body-md">' + esc(t('mergeImages')) + '</span></label></div>' +
            (vals.merge ? '<div class="ark-field"><label for="im-mergename" class="responsive-body-md" style="font-weight:600">' + esc(t('mergeName')) + '</label><input id="im-mergename" class="ark-input" type="text" value="' + esc(defName) + '" autocomplete="off"></div>' : '');
        }
      }
      if (texts.length) {
        /* Runde 38: global bleibt nur das Textformat (remarkable/A4);
           Slider und Code-Schalter liegen direkt an den Dateien. */
        opts += '<fieldset class="rmx-fieldset"><legend class="responsive-body-md">' + esc(t('textFormat')) + '</legend><div class="rmx-inline">' +
          app.choice('radio', 'tfmt', 'remarkable', t('pageRmShort'), '', vals.tfmt === 'remarkable') +
          app.choice('radio', 'tfmt', 'a4', t('pageA4'), '', vals.tfmt === 'a4') + '</div></fieldset>';
      }
      main.innerHTML = list + add + opts;
      paintLeads();
      /* Flatten option (missing folders are created or not) only makes sense with
         several files that bring folder structures with them */
      /* Runde 83: Flat-Option statt "fehlende Ordner anlegen". */
      const fr = $('#im-flatrow');
      if (fr) fr.hidden = !(items.some(function (i) { return i.fromArchive && i.folderPath && i.folderPath.length; }));
      const fl = $('#im-flat');
      if (fl) fl.checked = app.store('rmx.im.flat') === '1';
      syncFontSlider();
      renderFoot();
    }

    /** Braune Fuelllinie eines Range-Sliders bis zum Daumen (Optik wie im Popup). */
    function fillRange(el) {
      const min = Number(el.min || 0), max = Number(el.max || 0);
      el.style.setProperty('--fill', (max > min ? ((Number(el.value) - min) / (max - min)) * 100 : 0) + '%');
    }
    /** Fuellstand + Badge des globalen Schriftgroesse-Sliders. */
    function syncFontSlider() {
      const fs = $('#im-font');
      if (!fs) return;
      const badge = fs.parentElement.querySelector('.rmx-fontbadge');
      if (badge) badge.textContent = fs.value;
      fillRange(fs);
    }
    /** Hat die Datei eine visuelle Darstellung, zu der "als Code" umschalten
     *  kann? Reiner Code (js, json, css, ...) braucht keinen Button. */
    function hasVisual(it) {
      const k = R.textpdf.kindOf(it.file);
      if (k === 'md' || k === 'txt' || k === 'epub') return true;
      if (k === 'code') { const m = /\.([a-z0-9]+)$/i.exec(it.file.name || ''); return !!m && /^(html?|xhtml)$/i.test(m[1]); }
      return false;
    }
    /** Runde 41: Schriftgroesse je Dokumenttyp merken - gleiche Logik wie im
     *  Popup (chrome.storage.local, pageSettings pro Host und Typ); Datei-
     *  Importe haben keine Adresse, daher dient der Platzhalter-Host
     *  "import" als Speicherort. Standard ist 16. */
    function fontType(it) {
      const k = R.textpdf.kindOf(it.file);
      if (k === 'md') return 'md';
      if (k === 'code') { const m = /\.([a-z0-9]+)$/i.exec(it.file.name || ''); return m && /^(html?|xhtml)$/i.test(m[1]) ? 'html' : 'code'; }
      if (k === 'epub') return 'epub';
      return 'txt';
    }
    function fontStore() { return (typeof chrome !== 'undefined' && window.chrome && chrome.storage && chrome.storage.local) || null; }
    async function loadFontFor(it) {
      let v = null;
      try {
        const st = fontStore() ? await chrome.storage.local.get('pageSettings') : null;
        const ps = st && st.pageSettings && st.pageSettings['import'];
        if (ps && Number.isFinite(ps[fontType(it)])) v = ps[fontType(it)];
      } catch (e) { /* Speicher nicht verfuegbar */ }
      if (v == null) {
        const s = app.store('rmx.font.import.' + fontType(it));
        v = s != null && Number.isFinite(parseInt(s, 10)) ? parseInt(s, 10) : 16;
      }
      it.fsize = Math.min(28, Math.max(10, v));
    }
    function saveFontFor(it) {
      const type = fontType(it), v = Math.min(28, Math.max(10, it.fsize || 16));
      app.store('rmx.font.import.' + type, String(v));
      const st = fontStore();
      if (!st) return;
      st.get('pageSettings').then(function (s) {
        const next = s.pageSettings || {};
        if (!next['import'] || typeof next['import'] !== 'object') next['import'] = {};
        next['import'][type] = v;
        return st.set({ pageSettings: next });
      }).catch(function () { /* egal */ });
    }
    /** Optionen eines einzelnen Text-Uploads (Runde 38): jede Datei hat
     *  eigene Werte, Unbekanntes wird auf den Standard 16 belegt. */
    function itemTextOpts(it) {
      if (it.fsize == null) it.fsize = 16;
      return { page: vals.tfmt, fontScale: Math.min(2.2, Math.max(0.6, (it.fsize || 16) / 16)), asCode: !!it.asCode };
    }
    function itemById(id) {
      return items.filter(function (x) { return String(x.id) === String(id); })[0];
    }

    /* Runde 63: Quelldateityp als Icon in der Ergebnisliste (links der
       Groesse): PDF nativ, EPUB als Buch, RMDoc/Notebook als Heft, Bilder
       und Text mit eigenem Icon-Typ. */
    function srcIconOf(it) {
      if (it.kind === 'image') return 'image';
      if (it.kind === 'text') return 'code';
      const ext = extOf(it.file.name);
      return ext === 'pdf' ? 'pdf' : ext === 'epub' ? 'litIcon' : 'notebook';
    }

    function addRowHtml() {
      return '<div class="rmx-addblock"><div class="rmx-addrow"><button type="button" class="rmx-pill rmx-pill--full" data-im="add">' + icon('plus', 16) + '<span>' + esc(t('addFiles')) + '</span></button></div>' +
        '<div class="rmx-typeshint responsive-body-sm rmx-muted" id="im-types">' + esc(t('importTypes')) + '</div></div>';
    }

    function renderFoot() {
      const f = $('#im-foot');
      f.innerHTML = mode === 'working'
        ? app.btn(t('cancel'), 'data-im="stop"')
        : mode === 'results'
          ? '<button type="button" class="ark-button ark-button-large rmx-btn rmx-btn--upload" data-im="uploadall">' + icon('exportIcon', 18) + '<span>' + esc(t('uploadAll')) + '</span></button>'
          : '';
    }

    /* ---------- build / upload ---------- */
    function setItemState(id, st, text, ico) {
      const li = dlg.querySelector('li[data-id="' + id + '"]');
      if (!li) return;
      li.setAttribute('data-state', st);
      li.querySelector('.state').innerHTML = (ico ? icon(ico, 18) : (st === 'working' ? '<span class="rmx-spinner" style="width:16px;height:16px"></span>' : '')) + '<span>' + esc(text || '') + '</span>';
    }

    let fails = [];
    async function build(subset) {
      readOptions();
      const list = subset || items;
      const outs = [];
      const images = list.filter(function (i) { return i.kind === 'image' && !i.fromArchive; });
      const merge = images.length > 1 && vals.merge;
      let mergedDone = false;
      const page = vals.page;
      app.outputs.readTextOptions(dlg, vals); /* liest das Textformat-Radio -> vals.tfmt */
      for (let k = 0; k < list.length; k++) {
        const it = list[k];
        if (abort.signal.aborted) break;
        try {
          const meta = { folderPath: it.folderPath, fromArchive: it.fromArchive, srcIcon: srcIconOf(it) };
          if (it.kind === 'native') {
            outs.push(Object.assign({ name: it.file.name, blob: it.file }, meta));
          } else if (it.kind === 'image' && merge && !it.fromArchive) {
            if (!mergedDone) {
              images.forEach(function (im) { setItemState(im.id, 'working', t('converting')); });
              const f = await R.convert.imagesToPdf(images.map(function (x) { return x.file; }), { pageMode: page, name: (vals.mergeName || images[0].file.name.replace(/\.[^.]+$/, '')).trim() });
              outs.push({ name: f.name, blob: f, srcIcon: 'image' });
              mergedDone = true;
              images.forEach(function (im) { setItemState(im.id, 'done', '', 'check'); });
            }
          } else {
            setItemState(it.id, 'working', t('converting'));
            const pdf = it.kind === 'image' ? await R.convert.imageToPdf(it.file, { pageMode: page }) : await R.textpdf.convert(it.file, itemTextOpts(it));
            const res = { name: pdf.name, blob: pdf };
            if (it.kind === 'text') {
              /* Runde 39: Textergebnisse bleiben bis zum Upload aenderbar -
                 der Regler in der Ergebnisliste konvertiert neu; erst der
                 Upload macht die Datei final. */
              const tf = vals.tfmt;
              res.topts = {
                fsize: it.fsize || 16,
                asCode: !!it.asCode,
                visual: hasVisual(it),
                convert: function (o) {
                  it.fsize = o.fsize;
                  it.asCode = !!o.asCode;
                  saveFontFor(it);
                  return R.textpdf.convert(it.file, { page: tf, fontScale: Math.min(2.2, Math.max(0.6, (o.fsize || 16) / 16)), asCode: !!o.asCode });
                }
              };
            }
            outs.push(Object.assign(res, meta));
            setItemState(it.id, 'done', '', 'check');
          }
        } catch (e) {
          console.error(e);
          fails.push(it.file.name + ': ' + e.message);
          setItemState(it.id, 'error', t('importFailed', { msg: e.message }), 'warn');
        }
      }
      return outs;
    }

    async function run() {
      mode = 'working';
      abort = new AbortController();
      renderFoot();
      fails = [];
      const outs = await build();
      if (abort.signal.aborted) { dlg.close(); return; }
      if (!outs.length) { mode = 'setup'; renderMain(); return; }
      mode = 'results';
      const main = $('#im-main');
      main.innerHTML = '<h3 class="responsive-body-md" style="font-weight:600;margin:0">' + esc(t('results')) + '</h3><div id="im-results"></div>' +
        addRowHtml() +
        (fails.length ? '<ul class="rmx-errlist">' + fails.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul>' : '');
      ctrl = app.outputs.createList($('#im-results'), outs, function () { return app.outputs.fieldValues('im'); });
      renderFoot();
    }
    /* nachgereicht: nur die neuen Einträge umwandeln und an die Liste anhängen */
    async function runMore(newItems) {
      abort = new AbortController();
      const sum = $('#im-summary');
      const btn = dlg.querySelector('[data-im="uploadall"]');
      if (btn) btn.disabled = true;
      sum.hidden = false;
      sum.textContent = t('converting');
      const before = fails.length;
      const outs = await build(newItems);
      if (!abort.signal.aborted && outs.length && ctrl) ctrl.addBatch(outs);
      sum.hidden = fails.length === before;
      sum.textContent = fails.length > before ? fails[fails.length - 1] : '';
      if (btn) btn.disabled = false;
    }
    /* Runde 83: fehlende Ordner - Zusammenfassung mit Hinweis + Reload-Knopf. */
    function showBlocked(missing) {
      const sum = $('#im-summary');
      if (!sum) return;
      sum.hidden = false;
      sum.innerHTML = '<strong>' + esc(t('foldersMissingTitle')) + '</strong><br>' +
        esc(t('foldersMissingFiles', { n: missing.length })) + '<br>' +
        missing.map(function (m) { return '\u2022 ' + esc(m); }).join('<br>') + '<br>' +
        esc(t('foldersMissingFix')) + ' ' +
        '<button type="button" class="ark-button ark-button--secondary ark-button-small" data-im="reloadfolders">' + esc(t('reloadList')) + '</button>';
    }
    async function reloadAfterBlocked() {
      const tv = $('#im-target');
      await app.reloadFolder(tv ? tv.value : state.folder);
      if (ctrl && ctrl.refreshNotes) ctrl.refreshNotes();
      const sum = $('#im-summary');
      if (sum) { sum.hidden = true; sum.textContent = ''; }
    }
    async function uploadAll() {
      const sum = $('#im-summary');
      const btn = dlg.querySelector('[data-im="uploadall"]');
      if (btn) btn.disabled = true;
      if (ctrl) ctrl.onBlocked = showBlocked;
      const ok = await ctrl.uploadAll();
      sum.hidden = false;
      sum.textContent = t('importDone', { ok: ok, n: ctrl.count }) + (ctrl.skipped ? ' ' + t('skippedCount', { n: ctrl.skipped }) : '');
      if (btn) btn.disabled = false;
    }

    dlg.addEventListener('click', function (e) {
      /* Runde 41: "als Code rendern" ist ein Schaltbutton */
      const icode = e.target.closest('[data-icode]');
      if (icode) {
        const itc = itemById(icode.getAttribute('data-icode'));
        if (itc) {
          itc.asCode = !itc.asCode;
          icode.classList.toggle('rmx-typebtn--on', itc.asCode);
          icode.setAttribute('aria-pressed', String(!!itc.asCode));
          saveFontFor(itc);
        }
        return;
      }
      const pv = e.target.closest('[data-im-pv]');
      if (pv) {
        const cur = items.filter(function (x) { return String(x.id) === pv.getAttribute('data-im-pv'); })[0];
        if (cur) openItemPreview(cur);
        return;
      }
      const rm = e.target.closest('[data-im-rm]');
      if (rm) { items = items.filter(function (i) { return String(i.id) !== rm.getAttribute('data-im-rm'); }); renderMain(); return; }
      const mv = e.target.closest('[data-im-up],[data-im-down]');
      if (mv) {
        const up = mv.hasAttribute('data-im-up');
        const id = parseInt(mv.getAttribute(up ? 'data-im-up' : 'data-im-down'), 10);
        const i = items.findIndex(function (x) { return x.id === id; });
        const j = up ? i - 1 : i + 1;
        if (i >= 0 && j >= 0 && j < items.length) { const tmp = items[i]; items[i] = items[j]; items[j] = tmp; renderMain(); }
        return;
      }
      const b = e.target.closest('[data-im]');
      if (!b) return;
      switch (b.getAttribute('data-im')) {
        case 'close': if (ctrl) ctrl.abort(); if (abort) abort.abort(); dlg.close(); break;
        case 'stop': if (ctrl) ctrl.abort(); if (abort) abort.abort(); dlg.close(); break;
        case 'add': $('#import-input').click(); break;
        case 'uploadall': uploadAll(); break;
        case 'reloadfolders': reloadAfterBlocked(); break;
      }
    });
    dlg.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const pv = e.target.closest ? e.target.closest('[data-im-pv]') : null;
      if (!pv) return;
      e.preventDefault();
      const cur = items.filter(function (x) { return String(x.id) === pv.getAttribute('data-im-pv'); })[0];
      if (cur) openItemPreview(cur);
    });
    dlg.addEventListener('input', function (e) {
      if (e.target.id === 'im-font') { readOptions(); syncFontSlider(); app.store('rmx.im.fsize', vals.fsize); return; }
      /* Runde 38: Schriftgrößen-Slider direkt an der Datei */
      if (e.target.hasAttribute && e.target.hasAttribute('data-ifont')) {
        const it = itemById(e.target.getAttribute('data-ifont'));
        if (!it) return;
        it.fsize = parseInt(e.target.value, 10) || 16;
        const badge = e.target.parentElement.querySelector('.rmx-fontbadge');
        if (badge) badge.textContent = it.fsize;
        fillRange(e.target);
      }
    });
    dlg.addEventListener('input', function (e) {
      if (e.target.id === 'im-lenmax') {
        const b = e.target.parentElement.querySelector('.rmx-lenbadge');
        if (b) b.textContent = e.target.value;
      }
    });
    dlg.addEventListener('change', function (e) {
      if (e.target.id === 'im-date' || e.target.id === 'im-ascii') {
        readOptions();
        app.store('rmx.im.date', vals.datePrefix ? '1' : '0');
        app.store('rmx.im.ascii', vals.ascii ? '1' : '0');
        return;
      }
      /* Runde 82: Namenslaengen-Option merken und Hinweise auffrischen */
      if (e.target.name === 'im-len' || e.target.id === 'im-lenmax') {
        readOptions();
        app.store('rmx.im.len', vals.len || 'hint');
        app.store('rmx.im.lenmax', String(vals.lenmax || 50));
        const lms = $('#im-lenmax');
        if (lms && e.target.name === 'im-len') lms.disabled = vals.len === 'keep';
        if (ctrl && ctrl.refreshNotes) ctrl.refreshNotes();
        return;
      }
      /* Runde 83: Flat-Option fuer die Sitzung merken. */
      if (e.target.id === 'im-flat') {
        readOptions();
        app.store('rmx.im.flat', vals.flat ? '1' : '0');
        return;
      }
      if (e.target.id === 'im-code') {
        readOptions();
        app.store('rmx.im.code', vals.asCode ? '1' : '0');
        return;
      }
      /* Runde 41: Schriftgroesse beim Loslassen je Typ merken */
      if (e.target.hasAttribute && e.target.hasAttribute('data-ifont')) {
        const it = itemById(e.target.getAttribute('data-ifont'));
        if (it) saveFontFor(it);
        return;
      }
      if (e.target.id === 'im-merge' || e.target.name === 'page') renderMain();
    });
    dlg.addEventListener('cancel', function (e) { if (mode === 'working') { e.preventDefault(); abort.abort(); } });
    dlg.addEventListener('close', function () { if (ctrl) ctrl.abort(); items = []; ctrl = null; });

    /* ---------- drag & drop anywhere ---------- */
    const zone = $('#dropzone');
    let depth = 0;
    const hasFiles = function (e) { return e.dataTransfer && Array.from(e.dataTransfer.types || []).indexOf('Files') >= 0; };
    window.addEventListener('dragenter', function (e) { if (hasFiles(e)) { depth++; zone.firstElementChild.textContent = t('dropHint'); zone.hidden = false; e.preventDefault(); } });
    window.addEventListener('dragover', function (e) { if (hasFiles(e)) e.preventDefault(); });
    window.addEventListener('dragleave', function () { depth = Math.max(0, depth - 1); if (!depth) zone.hidden = true; });
    window.addEventListener('drop', function (e) {
      if (!hasFiles(e)) return;
      e.preventDefault(); depth = 0; zone.hidden = true;
      const files = Array.from(e.dataTransfer.files);
      if (!$('#dlg-export').open && !$('#dlg-preview').open) app.openImport(files);
    });
  });
})();

