/*
 * Shared pieces for "import / convert" and "PDF tools":
 *   - target folder + name-conflict fields
 *   - result list with rename, remove, thumbnail, download per file and upload all
 *   - naming options as in the export dialog (date prefix, plain characters)
 *   - upload naming: if a document with the same name already exists in the
 *     target folder, "yyyy-mm-dd name" (and "... 2", "... 3") is used, because the
 *     device interface can neither replace nor delete documents.
 */
(function () {
  'use strict';
  const R = (window.RMX = window.RMX || {});
  R.features = R.features || [];
  R.features.push(function (app) {
    const t = app.t, esc = app.esc, icon = app.icon, state = app.state;
    const out = (app.outputs = {});

    const chev = '<svg xmlns="http://www.w3.org/2000/svg" fill="currentColor" viewBox="0 0 256 256" aria-hidden="true"><path d="M213.66,101.66l-80,80a8,8,0,0,1-11.32,0l-80-80A8,8,0,0,1,53.66,90.34L128,164.69l74.34-74.35a8,8,0,0,1,11.32,11.32Z"/></svg>';

    /** HTML of the common fields. `p` is an id prefix, `current` the preselected folder. */
    out.fieldsHtml = function (p, current, withCreate) {
      const folders = [{ id: 'root', label: t('myFiles') }];
      app.allFolderIds().forEach(function (id) { folders.push({ id: id, label: app.pathLabel(id) }); });
      folders.sort(function (a, b) { return a.id === 'root' ? -1 : b.id === 'root' ? 1 : a.label.localeCompare(b.label, R.lang, { numeric: true }); });
      const target = current === 'root' || state.items.has(current) ? current : 'root';
      return '<div class="ark-field"><label for="' + p + '-target" class="responsive-body-md" style="font-weight:600">' + esc(t('target')) + '</label>' +
        '<div class="ark-select"><select id="' + p + '-target">' + folders.map(function (f) {
          return '<option value="' + esc(f.id) + '"' + (f.id === target ? ' selected' : '') + '>' + esc(f.label) + '</option>';
        }).join('') + '</select></div></div>' +
        (p === 'im' ? '<label class="rmx-choice" id="' + p + '-flatrow" hidden><input type="checkbox" class="ark-input-checkbox" id="' + p + '-flat"><span class="txt"><span class="responsive-body-md">' + esc(t('flatArchive')) + '</span><small>' + esc(t('flatArchiveHint')) + '</small></span></label>' : '');
    };
    out.fieldValues = function (p) {
      const c = app.$('#' + p + '-flat');
      const d = app.$('#' + p + '-date'), a = app.$('#' + p + '-ascii');
      const lr = document.querySelector('input[name="' + p + '-len"]:checked');
      const lm = document.querySelector('#' + p + '-lenmax');
      return { target: app.$('#' + p + '-target').value, flat: !!(c && c.checked), datePrefix: !!(d && d.checked), ascii: !!(a && a.checked), len: lr ? lr.value : 'hint', lenmax: lm ? (parseInt(lm.value, 10) || 50) : 50 };
    };

    /** Naming options like in the export dialog (date prefix, plain characters only). */
    out.namingFieldsHtml = function (p, vals) {
      return '<fieldset class="rmx-fieldset"><legend class="responsive-body-md">' + esc(t('nameTemplate')) + '</legend>' +
        '<label class="rmx-choice"><input type="checkbox" class="ark-input-checkbox" id="' + p + '-date"' + (vals.datePrefix ? ' checked' : '') + '><span class="txt"><span class="responsive-body-md">' + esc(t('datePrefix')) + '</span></span></label>' +
        '<label class="rmx-choice"><input type="checkbox" class="ark-input-checkbox" id="' + p + '-ascii"' + (vals.ascii ? ' checked' : '') + '><span class="txt"><span class="responsive-body-md">' + esc(t('asciiNames')) + '</span></span></label>' +
        '<div class="rmx-lengroup" role="radiogroup" aria-label="' + esc(t('nameLen')) + '">' +
        '<label class="rmx-choice"><input type="radio" name="' + p + '-len" value="strip"' + (vals.len === 'strip' ? ' checked' : '') + '><span class="txt"><span class="responsive-body-md">' + esc(t('nameLenStrip')) + '</span></span></label>' +
        '<label class="rmx-choice"><input type="radio" name="' + p + '-len" value="hint"' + (vals.len !== 'strip' && vals.len !== 'keep' ? ' checked' : '') + '><span class="txt"><span class="responsive-body-md">' + esc(t('nameLenHint')) + '</span></span></label>' +
        '<label class="rmx-choice"><input type="radio" name="' + p + '-len" value="keep"' + (vals.len === 'keep' ? ' checked' : '') + '><span class="txt"><span class="responsive-body-md">' + esc(t('nameLenKeep')) + '</span></span></label>' +
        '<div class="rmx-lenrow"><small class="rmx-muted responsive-body-sm" style="flex:none">' + esc(t('nameLenMax')) + '</small>' +
        '<input type="range" class="rmx-lenslider" id="' + p + '-lenmax" min="15" max="255" step="1" value="' + (vals.lenmax || 50) + '" aria-label="' + esc(t('nameLenMax')) + '" title="' + esc(t('nameLenMax')) + '"' + (vals.len === 'keep' ? ' disabled' : '') + '>' +
        '<span class="rmx-lenbadge">' + (vals.lenmax || 50) + '</span></div></div></fieldset>';
    };

    function cleanBase(s) { return window.RMXShared.sanitizeFilename(s); }

    /** Free name in the target folder: "Name", then "Name (1)", "Name (2)" ... (only copies are counted). */
    out.finalName = function (base, target, used) {
      base = cleanBase(base);
      const existing = new Set();
      app.children(target).forEach(function (x) { if (!app.isFolder(x)) existing.add(String(x.VissibleName).toLowerCase()); });
      used.forEach(function (u) { existing.add(u); });
      let name = base;
      if (existing.has(name.toLowerCase())) {
        const stem = base.replace(/ \(\d+\)$/, '');
        let n = 1;
        while (existing.has((stem + ' (' + n + ')').toLowerCase())) n++;
        name = stem + ' (' + n + ')';
      }
      used.add(name.toLowerCase());
      return name;
    };

    /** Liest das Textformat-Radio (remarkable/A4) nach vals.tfmt; Schriftgröße
     *  und Code-Schalter liegen seit Runde 38 pro Datei (import.js). */
    out.readTextOptions = function (root, vals) {
      const tf = root.querySelector('input[name="tfmt"]:checked'); if (tf) vals.tfmt = tf.value;
      const fsEl = root.querySelector('#im-font'); if (fsEl) vals.fsize = parseInt(fsEl.value, 10) || 16;
      const cs = root.querySelector('#im-code'); if (cs) vals.asCode = cs.checked;
      return { page: vals.tfmt, fontScale: Math.min(2.2, Math.max(0.6, (vals.fsize || 16) / 16)), asCode: !!vals.asCode };
    };

    const extOf = function (n) { const m = /\.([^.]+)$/.exec(n); return m ? m[1].toLowerCase() : ''; };
    const baseOf = function (n) { return n.replace(/\.[^.]+$/, ''); };
    const fmtSize = function (b) { return b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; };
    const lc = function (x) { return String(x).toLowerCase(); };

    /** Experimental: the device interface has no "new folder"; an .rmdoc with a folder metadata is tried. */
    async function createFolder(parentId, name, signal) {
      await R.load.jszip();
      const id = R.uuid();
      const zip = new window.JSZip();
      zip.file(id + '.metadata', JSON.stringify({ visibleName: name, type: 'CollectionType', parent: parentId === 'root' ? '' : parentId, version: 0, lastModified: String(Date.now()), pinned: false, synced: false, deleted: false, modified: false, metadatamodified: false }));
      zip.file(id + '.content', '{}');
      const blob = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
      await R.api.upload(new File([blob], name + '.rmdoc'), parentId, signal);
      await app.reloadFolder(parentId);
      const kids = app.children(parentId);
      const folder = kids.find(function (x) { return app.isFolder(x) && lc(x.VissibleName) === lc(name); });
      if (folder) return { id: folder.ID };
      return { junk: kids.some(function (x) { return !app.isFolder(x) && lc(x.VissibleName) === lc(name); }) };
    }

    /** Walks `parts` below `root`; missing folders are created only if asked for (and possible). */
    async function resolveFolder(root, parts, create, signal, memo) {
      const key = root + '/' + parts.join('/');
      if (memo.cache.has(key)) return memo.cache.get(key);
      let cur = root;
      const notes = [];
      for (let i = 0; i < parts.length; i++) {
        let f = app.children(cur).find(function (x) { return app.isFolder(x) && lc(x.VissibleName) === lc(parts[i]); });
        if (!f && create && !memo.noCreate) {
          const made = await createFolder(cur, parts[i], signal);
          if (made.id) f = app.state.items.get(made.id);
          else { memo.noCreate = true; notes.push(made.junk ? t('createJunk', { name: parts[i] }) : t('createFailed')); }
        }
        if (!f) {
          /* Runde 63: Fehlt ein Ordner der Zip-Struktur auf dem Gerät (oder
             ließ er sich nicht anlegen), landen die Dateien direkt im im
             Dialog gewählten Ziel (z. B. Root) statt im letzten vorhandenen
             Unterordner. */
          notes.push(t('foldersMissing', { path: parts.slice(i).join('/') }));
          cur = root;
          break;
        }
        cur = f.ID;
      }
      /* Runde 83: fehlende Ordner werden gemeldet und blockieren den Import. */
      const res = { id: cur, notes: notes, missing: notes.length > 0 };
      memo.cache.set(key, res);
      return res;
    }

    /**
     * Same document already in the folder? Compares by name and size (the existing document is exported
     * in the same format). Returns {same} to skip, or {stem} = existing name to number from.
     */
    async function findIdentical(folderId, base, ext, blob, signal) {
      // names an existing document may have: as is, without "(2)", without a leading backup date
      const names = [];
      const push = function (n) { if (n && names.indexOf(n) < 0) names.push(n); };
      const noNum = function (n) { return n.replace(/ \(\d+\)$/, ''); };
      push(base);
      push(noNum(base));
      [base, noNum(base)].forEach(function (n) { const m = /^\d{4}-\d{2}-\d{2}[ _](.+)$/.exec(n); if (m) { push(m[1]); push(noNum(m[1])); } });
      // archives store sanitised names ("a/b: c" -> "a_b_ c"), so compare sanitised
      const key = function (n) { return lc(R.archive.sanitizeSegment(n)); };
      const docs = app.children(folderId).filter(function (d) { return !app.isFolder(d); }).map(function (d) { return { d: d, k: key(d.VissibleName) }; });
      let firstStem = null;
      let budget = 6; // existing documents that may be downloaded for the size comparison
      for (let n = 0; n < names.length; n++) {
        const stem = key(names[n]);
        const cands = docs.filter(function (x) { return x.k === stem || (x.k.indexOf(stem + ' (') === 0 && /^ \(\d+\)$/.test(x.k.slice(stem.length))); });
        if (!cands.length) continue;
        if (firstStem === null) firstStem = noNum(cands[0].d.VissibleName);
        if (ext !== 'pdf' && ext !== 'rmdoc') break; // sizes of other formats cannot be compared
        for (let c = 0; c < cands.length && budget > 0; c++, budget--) {
          const existing = await R.api.download(cands[c].d.ID, ext, signal);
          if (existing.size === blob.size) return { same: cands[c].d };
        }
      }
      if (firstStem !== null) return { stem: firstStem };
      return {};
    }

    out.createList = function (host, items, getCtx) {
      const usedBy = {};   // folder id -> names taken during this run
      const memo = { cache: new Map(), noCreate: false };
      let abort = null;
      let skipped = 0;
      const pill = function (a, ico, text, title, cls) { return '<button type="button" class="rmx-pill rmx-pill--' + cls + '" data-o="' + a + '" aria-label="' + esc(title) + '" title="' + esc(title) + '">' + icon(ico, 16) + '<span class="rmx-btnlabel">' + esc(text) + '</span></button>'; };
      // Left next to the title: small preview; the eye badge sits inside the
      // tile and opens the PDF preview (same interaction as in the import list).
      const leadHtml = function (ext) {
        const pv = ext === 'pdf';
        return '<div class="olead' + (pv ? '" data-o="pv" role="button" tabindex="0" aria-label="' + esc(t('preview')) + '" title="' + esc(t('preview')) : '') + '">' +
          (pv ? '<span class="othumb" hidden></span>' : '<span class="ofallback">' + icon('notebook', 26) + '</span>') +
          '<span class="obadge">' + icon(pv ? 'eye' : 'notebook', 13) + '</span></div>';
      };
      // Result row: left preview + type icon, right the (long, wrapping) title;
      // below it size and actions as a bottom panel.
      const rowHtml = function (it, i) {
        const ext = extOf(it.name);
        const dlText = ext === 'pdf' ? 'PDF' : ext === 'rmdoc' ? 'RMDoc' : ext.toUpperCase();
        const dlTitle = ext === 'pdf' ? t('downloadPdf') : ext === 'rmdoc' ? t('downloadRmdoc') : t('download') + ' ' + dlText;
        const rmTitle = t('remove') + ': ' + baseOf(it.name);
        return '<li data-i="' + i + '" data-ext="' + esc(ext) + '" data-state="idle"><div class="orow">' +
          leadHtml(ext) +
          '<div class="obody">' +
          '<div class="opanel opanel--top">' +
          '<div class="oname"><input type="text" class="ark-input" value="' + esc(baseOf(it.name)) + '" aria-label="' + esc(t('renameField')) + '" spellcheck="false" autocomplete="off"></div>' +
          '</div>' +
          '<div class="opanel opanel--bot">' +
          (it.srcIcon ? '<span class="oicon">' + icon(it.srcIcon, 16) + '</span>' : '') +
          '<span class="osize rmx-muted responsive-body-sm">' + esc(fmtSize(it.blob.size)) + '</span>' +
          '<span class="rmx-flex"></span>' +
          pill('dl', 'importIcon', dlText, dlTitle, ext === 'pdf' ? 'pdf' : ext === 'rmdoc' ? 'rmdoc' : 'plain') +
          '<button type="button" class="rmx-iconbtn rmx-iconbtn--danger" data-o="rm" aria-label="' + esc(rmTitle) + '" title="' + esc(rmTitle) + '">' + icon('trash', 20) + '</button>' +
          '</div></div></div>' +
          (it.folderPath && it.folderPath.length ? '<div class="opath responsive-body-sm rmx-muted">' + icon('folderFull', 16) + '<span>' + esc(it.folderPath.join(' / ')) + '</span></div>' : '') +
          '<div class="onote responsive-body-sm" hidden></div>' +
          /* Runde 39: Text-Optionen bleiben bis zum Upload sichtbar und wirksam */
          (it.topts && !it._uploaded
            ? '<div class="rmx-iopts"><input type="range" class="rmx-fontslider" data-rfont="' + i + '" min="10" max="28" step="1" value="' + (it.topts.fsize || 16) + '" aria-label="' + esc(t('fontSize')) + '">' +
              '<span class="rmx-fontbadge">' + (it.topts.fsize || 16) + '</span>' +
              (it.topts.visual
                ? '<button type="button" class="rmx-typebtn rmx-typebtn--label" data-rcode="' + i + '" aria-pressed="' + (it.topts.asCode ? 'true' : 'false') + '" title="' + esc(t('asCode')) + '" aria-label="' + esc(t('asCode')) + '">' + icon('code', 18) + '<span class="responsive-body-sm">' + esc(t('asCode')) + '</span></button>'
                : '') +
              '</div>'
            : '') +
          '<div class="state responsive-body-sm"></div></li>';
      };
      const paintThumb = function (anchor, blob) {
        if (!anchor || !R.pdfview || !R.pdfview.firstPageCanvas) return;
        R.pdfview.firstPageCanvas(blob, 128).then(function (canvas) {
          canvas.className = 'rmx-thumb';
          anchor.hidden = false;
          anchor.innerHTML = '';
          anchor.appendChild(canvas);
        }).catch(function () { /* no preview for this file */ });
      };
      host.innerHTML = '<ul class="rmx-files rmx-outs">' + items.map(rowHtml).join('') + '</ul>';
      const listEl = host.querySelector('ul');
      const li = function (i) { return host.querySelector('li[data-i="' + i + '"]'); };
      items.forEach(function (it, i) {
        if (extOf(it.name) === 'pdf') paintThumb(li(i).querySelector('.othumb'), it.blob);
      });
      const nameOf = function (i) {
        const inp = li(i).querySelector('input');
        return cleanBase(inp.value) + '.' + extOf(items[i].name);
      };
      const setState = function (i, st, text, ico) {
        const el = li(i);
        el.setAttribute('data-state', st);
        el.querySelector('.state').innerHTML = (ico ? icon(ico, 18) : (st === 'working' ? '<span class="rmx-spinner" style="width:16px;height:16px"></span>' : '')) + (text ? '<span>' + esc(text) + '</span>' : '');
      };

      const ctrl = {
        get count() { return items.length; },
        removeItem: function (i) {
          items.splice(i, 1);
          const doomed = host.querySelector('li[data-i="' + i + '"]');
          if (doomed) doomed.remove();
          Array.prototype.forEach.call(host.querySelectorAll('li[data-i]'), function (el) {
            const n = parseInt(el.getAttribute('data-i'), 10);
            if (n > i) el.setAttribute('data-i', String(n - 1));
          });
        },
        get skipped() { return skipped; },
        abort: function () { if (abort) abort.abort(); },
        refreshNotes: function () { updateNotes(); },
        nameOf: nameOf,
        addBatch: function (additions) {
          additions.forEach(function (o) {
            const i = items.length;
            items.push(o);
            if (listEl) {
              listEl.insertAdjacentHTML('beforeend', rowHtml(o, i));
              if (extOf(o.name) === 'pdf') paintThumb(li(i).querySelector('.othumb'), o.blob);
            }
          });
          if (updateNotes) updateNotes();
        },
        async uploadOne(i) {
          const ctx = getCtx();
          const item = items[i];
          if (item._uploaded) return true;
          if (!abort || abort.signal.aborted) abort = new AbortController();
          const signal = abort.signal;
          try {
            setState(i, 'working', t('uploading'));
            // 1) target folder (archives keep their folder structure)
            let folder = ctx.target, notes = [];
            if (!ctx.flat && item.folderPath && item.folderPath.length) {
              const r = await resolveFolder(ctx.target, item.folderPath, false, signal, memo);
              folder = r.id; notes = r.notes;
              /* Runde 83: fehlende Ordner blockieren - kein Ausweichen in den Zielordner. */
              if (r.missing) {
                setState(i, 'error', t('foldersMissingTitle') + ': ' + item.folderPath.join('/'), 'warn');
                return false;
              }
            }
            await app.reloadFolder(folder);
            const ext = extOf(item.name);
            let base = baseOf(nameOf(i));
            // naming options like in the export dialog
            if (ctx.ascii) base = app.asciiName(base);
            if (ctx.datePrefix) base = app.ymd(new Date()) + ' ' + base;
            /* Runde 82: Namenslaengen-Option - Limit inkl. Datum, ohne Endung. */
            base = window.RMXShared.limitName(base, ctx.len, ctx.lenmax || 50);
            // 2) archive entries: identical documents are skipped, different ones are numbered
            if (item.fromArchive) {
              const found = await findIdentical(folder, cleanBase(base), ext, item.blob, signal);
              if (found.same) {
                item._uploaded = true; skipped++;
                setState(i, 'done', t('skippedSame', { name: found.same.VissibleName }), 'check');
                return true;
              }
              if (found.stem) base = found.stem;
            }
            const used = usedBy[folder] || (usedBy[folder] = new Set());
            const name = out.finalName(base, folder, used);
            const type = ext === 'pdf' ? 'application/pdf'
              : ext === 'epub' ? 'application/epub+zip'
              : (item.blob.type || 'application/octet-stream');
            const data = ext === 'rmdoc' ? await R.rmdoc.rename(item.blob, name) : item.blob;
            await R.api.upload(new File([data], name + '.' + ext, { type: type }), folder, signal);
            item._uploaded = true;
            /* Runde 39: nach dem Upload ist die Datei final - Regler weg */
            const done = li(i).querySelector('.rmx-iopts');
            if (done) done.remove();
            setState(i, 'done', t('uploadedAs', { name: name }) + (notes.length ? ' · ' + notes.join(' ') : ''), 'check');
            return true;
          } catch (e) {
            if (e.name === 'AbortError') setState(i, 'error', t('cancel'), 'warn');
            else { console.error(e); setState(i, 'error', t('importFailed', { msg: e.message }), 'warn'); }
            return false;
          }
        },
        async uploadAll() {
          /* Runde 83: Vorpruefung - fehlende Ordner blockieren den Import,
             bis sie auf dem Geraet angelegt und die Liste neu geladen wurde. */
          const ctx0 = getCtx();
          if (!ctx0.flat) {
            const memoPf = { cache: new Map() };
            const missing = new Set();
            for (let i = 0; i < items.length; i++) {
              const it = items[i];
              if (it._uploaded || !it.folderPath || !it.folderPath.length) continue;
              const r = await resolveFolder(ctx0.target, it.folderPath, false, undefined, memoPf);
              if (r.missing) missing.add(it.folderPath.join('/'));
            }
            if (missing.size) {
              for (let i = 0; i < items.length; i++) {
                const it = items[i];
                if (!it._uploaded && it.folderPath && it.folderPath.length && missing.has(it.folderPath.join('/')))
                  setState(i, 'error', t('foldersMissingTitle') + ': ' + it.folderPath.join('/'), 'warn');
              }
              if (ctrl.onBlocked) ctrl.onBlocked(Array.from(missing));
              return 0;
            }
          }
          let ok = 0;
          for (let i = 0; i < items.length; i++) {
            if (abort && abort.signal.aborted) break;
            if (await ctrl.uploadOne(i)) ok++;
          }
          await app.reloadFolder(getCtx().target);
          return ok;
        }
      };

      host.addEventListener('click', function (e) {
        const b = e.target.closest('[data-o]');
        if (!b) return;
        const i = parseInt(b.closest('li').getAttribute('data-i'), 10);
        const a = b.getAttribute('data-o');
        if (a === 'dl') app.saveBlob(items[i].blob, nameOf(i));
        else if (a === 'pv') {
          const it2 = items[i];
          /* Runde 40: Textergebnisse in der Vorschau mit Reglern oeffnen -
             Aenderungen konvertieren neu und landen zurueck in der Zeile. */
          if (it2.topts && !it2._uploaded) {
            const src = { fontSize: it2.topts.fsize || 16, asCode: !!it2.topts.asCode };
            app.previewBlob(it2.blob, nameOf(i), {
              textOpts: src,
              loader: function (signal, o) { return it2.topts.convert({ fsize: o.fontSize, asCode: o.asCode }); },
              onOpts: function (o) {
                it2.topts.fsize = o.fontSize || 16;
                it2.topts.asCode = !!o.asCode;
                const row = li(i);
                if (row) {
                  const fsIn = row.querySelector('[data-rfont]');
                  if (fsIn) {
                    fsIn.value = it2.topts.fsize;
                    const mn = Number(fsIn.min || 0), mx = Number(fsIn.max || 0);
                    fsIn.style.setProperty('--fill', (mx > mn ? ((Number(fsIn.value) - mn) / (mx - mn)) * 100 : 0) + '%');
                  }
                  const bd = row.querySelector('.rmx-fontbadge');
                  if (bd) bd.textContent = it2.topts.fsize;
                  const csIn = row.querySelector('[data-rcode]');
                  if (csIn) { csIn.classList.toggle('rmx-typebtn--on', it2.topts.asCode); csIn.setAttribute('aria-pressed', String(!!it2.topts.asCode)); }
                }
              }
            });
          } else app.previewBlob(it2.blob, nameOf(i));
        }
        else if (a === 'rm') ctrl.removeItem(i);
      });
      host.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        const pv = e.target.closest ? e.target.closest('[data-o="pv"]') : null;
        if (!pv) return;
        e.preventDefault();
        const i = parseInt(pv.closest('li').getAttribute('data-i'), 10);
        app.previewBlob(items[i].blob, nameOf(i));
      });
      /* Runde 39: Aenderungen an den Text-Optionen konvertieren das Ergebnis
         neu und ersetzen Blob, Groesse und Vorschaubild - bis zum Upload. */
      const reTimers = {};
      const reconvert = async function (i) {
        const it = items[i];
        if (!it || !it.topts || it._uploaded) return;
        setState(i, 'working', t('converting'));
        try {
          const blob = await it.topts.convert({ fsize: it.topts.fsize, asCode: !!it.topts.asCode });
          it.blob = blob;
          it._uploaded = false;
          const el = li(i);
          const sizeEl = el.querySelector('.osize');
          if (sizeEl) sizeEl.textContent = fmtSize(blob.size);
          const thumb = el.querySelector('.othumb');
          if (thumb && extOf(it.name) === 'pdf') paintThumb(thumb, blob);
          setState(i, 'idle', '');
        } catch (e) {
          console.error(e);
          setState(i, 'error', t('importFailed', { msg: e.message }), 'warn');
        }
      };
      host.addEventListener('input', function (e) {
        if (!e.target.hasAttribute || !e.target.hasAttribute('data-rfont')) return;
        const row = e.target.closest('li[data-i]');
        if (!row) return;
        const i = parseInt(row.getAttribute('data-i'), 10);
        const it = items[i];
        if (!it || !it.topts) return;
        it.topts.fsize = parseInt(e.target.value, 10) || 16;
        const badge = e.target.parentElement.querySelector('.rmx-fontbadge');
        if (badge) badge.textContent = it.topts.fsize;
        const min = Number(e.target.min || 0), max = Number(e.target.max || 0);
        e.target.style.setProperty('--fill', (max > min ? ((Number(e.target.value) - min) / (max - min)) * 100 : 0) + '%');
        if (reTimers[i]) clearTimeout(reTimers[i]);
        reTimers[i] = setTimeout(function () { reconvert(i); }, 450);
      });
      /* Runde 41: "als Code rendern" ist ein Schaltbutton */
      host.addEventListener('click', function (e) {
        const btn = e.target.closest('[data-rcode]');
        if (!btn) return;
        const row = btn.closest('li[data-i]');
        if (!row) return;
        const i = parseInt(row.getAttribute('data-i'), 10);
        const it = items[i];
        if (!it || !it.topts || it._uploaded) return;
        it.topts.asCode = !it.topts.asCode;
        btn.classList.toggle('rmx-typebtn--on', it.topts.asCode);
        btn.setAttribute('aria-pressed', String(!!it.topts.asCode));
        reconvert(i);
      });
      /* Runde 82: Hinweise zur Namenslaenge (Option B) und zu bereits
         vorhandenen Dateien direkt an der Namenseingabe. */
      const noteEl = function (i) { const r = li(i); return r ? r.querySelector('.onote') : null; };
      const finalBase = function (i) {
        const c0 = getCtx();
        let b = baseOf(nameOf(i));
        if (c0.ascii) b = app.asciiName(b);
        if (c0.datePrefix) b = app.ymd(new Date()) + ' ' + b;
        return b;
      };
      const updateNote = function (i) {
        const el = noteEl(i);
        if (!el) return;
        const c0 = getCtx();
        if (c0.len === 'strip' || c0.len === 'keep') { el.hidden = true; el.innerHTML = ''; return; }
        const max = c0.lenmax || 50;
        const b = finalBase(i);
        let msg = '';
        if (b.length > max) msg = t('nameTooLong', { n: max });
        else {
          const key = lc(R.archive.sanitizeSegment(b));
          const clash = app.children(c0.target).some(function (x) { return !app.isFolder(x) && lc(R.archive.sanitizeSegment(x.VissibleName)) === key; }) ||
            items.some(function (x, j) { return j !== i && lc(R.archive.sanitizeSegment(baseOf(nameOf(j)))) === key; });
          if (clash) msg = t('nameExists');
        }
        el.hidden = !msg;
        el.innerHTML = msg ? icon('warn', 16) + '<span>' + esc(msg) + '</span>' : '';
      };
      const updateNotes = function () { for (let i = 0; i < items.length; i++) updateNote(i); };
      host.addEventListener('input', function (e) {
        if (!e.target.closest || !e.target.closest('.oname')) return;
        const row = e.target.closest('li[data-i]');
        if (row) updateNote(parseInt(row.getAttribute('data-i'), 10));
      });
      updateNotes();
      return ctrl;
    };
  });
})();

