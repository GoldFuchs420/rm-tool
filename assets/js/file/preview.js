/*
 * Preview (PDF in an embedded viewer) and details dialog.
 *  - documents on the device: the device renders /download/{id}/pdf
 *  - generated files: the blob is shown before upload
 *  - downloads live only in the file list and the import upload list,
 *    the preview shows and nothing else
 */
(function () {
  'use strict';
  const R = (window.RMX = window.RMX || {});
  R.features = R.features || [];
  R.features.push(function (app) {
    const t = app.t, esc = app.esc, icon = app.icon, $ = app.$, state = app.state;

    /* small LRU of downloaded PDFs: details, preview and thumbnails share one download */
    const pdfCache = new Map();
    app.getPdf = async function (id, signal, opts) {
      const it = state.items.get(id);
      const key = id + '|' + (it ? it.ModifiedClient : '') + '|' + (it && it.Version != null ? it.Version : '');
      if (pdfCache.has(key)) { const hit = pdfCache.get(key); pdfCache.delete(key); pdfCache.set(key, hit); return hit; }
      const blob = await R.api.download(id, 'pdf', signal, { low: !!(opts && opts.low) });
      pdfCache.set(key, blob);
      if (pdfCache.size > 4) pdfCache.delete(pdfCache.keys().next().value);
      return blob;
    };

    /* ---------- preview ---------- */
    let cur = null;
    const dlgP = $('#dlg-preview');

    function cleanup() {
      if (!cur) return;
      cur.ctrl.abort();
      if (cur.viewer) cur.viewer.destroy();
      cur = null;
      dlgP.innerHTML = '';
    }
    dlgP.addEventListener('close', cleanup);
    dlgP.addEventListener('click', function (e) {
      const b = e.target.closest('[data-pv]');
      if (b && cur && b.getAttribute('data-pv') === 'close') dlgP.close();
    });

    /** o: {title, name, loader(signal) -> Promise<Blob>} */
    app.openPreview = async function (o) {
      cleanup();
      const ctrl = new AbortController();
      cur = { ctrl: ctrl, viewer: null, name: o.name || 'preview.pdf' };
      const mine = cur;
      dlgP.innerHTML = app.dlgHead('dlg-preview-title', o.title || t('preview'), 'data-pv="close"') +
        '<div class="rmx-dialog__body rmx-pv-body"><div class="rmx-pv-status responsive-body-sm" id="pv-msg" role="status"><span class="rmx-spinner"></span><span>' + esc(t('previewLoading')) + '</span></div>' +
        '<div class="rmx-pv-pages" id="pv-pages" hidden></div></div>';
      dlgP.setAttribute('aria-labelledby', 'dlg-preview-title');
      if (!dlgP.open) dlgP.showModal();
      try {
        const blob = await o.loader(ctrl.signal);
        if (cur !== mine) return;
        const host = $('#pv-pages');
        host.hidden = false;
        mine.viewer = await R.pdfview.show(host, blob);
        if (cur !== mine) { mine.viewer.destroy(); return; }
        $('#pv-msg').hidden = true;
      } catch (e) {
        if (cur !== mine || e.name === 'AbortError') return;
        $('#pv-msg').innerHTML = '<span>' + esc(t('previewFailed', { msg: e.message })) + '</span>';
      }
    };

    app.previewDocument = function (id) {
      const it = state.items.get(id);
      if (!it) return;
      app.openPreview({
        title: it.VissibleName,
        name: R.archive.sanitizeSegment(it.VissibleName) + '.pdf',
        loader: function (signal) { return app.getPdf(id, signal); }
      });
    };
    app.downloadDocument = async function (id, btn, fmt) {
      const it = state.items.get(id);
      if (!it || btn.disabled) return;
      const html = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = '<span class="rmx-spinner" style="width:14px;height:14px"></span><span>' + (fmt === 'rmdoc' ? 'RMDoc' : 'PDF') + '</span>';
      try {
        const blob = fmt === 'rmdoc' ? await R.api.download(id, 'rmdoc') : await app.getPdf(id);
        app.saveBlob(blob, R.archive.sanitizeSegment(it.VissibleName) + '.' + (fmt === 'rmdoc' ? 'rmdoc' : 'pdf'));
      } catch (e) { app.toast(it.VissibleName + ': ' + e.message, true); }
      btn.innerHTML = html;
      btn.disabled = false;
    };
    app.previewBlob = function (blob, name, extra) {
      app.openPreview(Object.assign({ title: name, name: name, loader: function () { return Promise.resolve(blob); } }, extra || {}));
    };

    /* ---------- details ---------- */
    const dlgD = $('#dlg-detail');
    dlgD.addEventListener('click', async function (e) {
      const b = e.target.closest('[data-dt]');
      if (!b) return;
      const a = b.getAttribute('data-dt');
      if (a === 'close') dlgD.close();
      else if (a === 'prev') app.previewDocument(dlgD.getAttribute('data-id'));
      else if (a === 'lit-edit' || a === 'lit-open') {
        /* Bearbeiten/Anlegen von Literatureintraegen passiert in der
           Literatur-Ansicht. Mit lit_id (runde 27) oeffnet der Button den
           Eintrag direkt (#src= und damit auf ihn gefiltert), sonst wird
           die Quelle per Geraete-UUID gesucht bzw. angelegt (#doc=). */
        const id = dlgD.getAttribute('data-id');
        const target = dlgD.getAttribute('data-lit-src');
        if (target) {
          window.open(chrome.runtime.getURL('literature.html') + '#src=' + encodeURIComponent(target), '_blank');
        } else if (id) {
          window.open(chrome.runtime.getURL('literature.html') + '#doc=' + encodeURIComponent(id), '_blank');
        }
      }
    });

    let detailTok = 0;
    dlgD.addEventListener('close', function () { detailTok++; });
    app.openDetails = async function (id) {
      const it = state.items.get(id);
      if (!it) return;
      const doc = !app.isFolder(it);
      /* Literaturangaben (falls vorhanden) fuer den Details-Dialog laden. */
      const litMeta = doc && window.RMXLitBridge ? ((await window.RMXLitBridge.getMeta(id)) || {}) : null;
      const d = new Date(it.ModifiedClient);
      const rows = [
        [t('dName'), it.VissibleName],
        [t('dPath'), app.pathLabel(app.pk(it))],
        [t('dType'), app.typeLabel(it)],
        [t('dModified'), isNaN(d.getTime()) ? '' : d.toLocaleString(R.lang) + ' (' + app.ago(it.ModifiedClient) + ')']
      ];
      if (doc) {
        rows.push([t('dFav'), it.Bookmarked ? t('dYes') : t('dNo')]);
        rows.push([t('dPage'), it.CurrentPage > 0 ? String(it.CurrentPage + 1) : '1']);
        if (it.Version != null) rows.push([t('dVersion'), String(it.Version)]);
      } else {
        const lv = app.leaves(id).filter(function (x) { return !app.isFolder(state.items.get(x)); }).length;
        const sub = app.children(id).filter(app.isFolder).length;
        rows.push([t('dContains'), t('dDocs', { n: lv }) + ', ' + t('dFolders', { n: sub })]);
      }
      rows.push([t('dId'), it.ID]);
      dlgD.setAttribute('data-id', id);
      /* Runde 27: Literaturangaben hier nur ANZEIGEN. Kennt die Datei ihren
         Literatureintrag (lit_id), oeffnet der Button genau diesen Eintrag
         in der Literatur-Ansicht; sonst sucht/legt #doc= die Quelle an. */
      const litRows = (doc && litMeta) ? [['doi', 'litMetaDoi'], ['title', 'litMetaTitle'], ['authors', 'litMetaAuthors'],
        ['year', 'litMetaYear'], ['container_title', 'litMetaContainer'], ['publisher', 'litMetaPublisher']]
        .filter(function (f) { return litMeta[f[0]]; }) : [];
      const litSrc = (doc && litMeta && litMeta.lit_id) ? String(litMeta.lit_id) : '';
      dlgD.setAttribute('data-lit-src', litSrc);
      const litBtnLabel = litSrc ? t('litOpenEntry') : (litRows.length ? t('litEditInLiterature') : t('litEditInLiteratureAdd'));
      const litHtml = doc ? '<fieldset class="rmx-litmeta"><legend>' + esc(t('litMetaLegend')) + '</legend>' +
        (litRows.length
          ? '<dl class="rmx-dl">' + litRows.map(function (f) {
              return '<div><dt class="responsive-body-sm rmx-muted">' + esc(t(f[1])) + '</dt><dd class="responsive-body-md">' + esc(litMeta[f[0]]) + '</dd></div>';
            }).join('') + '</dl>'
          : '<p class="responsive-body-sm rmx-muted">' + esc(t('litNoMeta')) + '</p>') +
        '<div class="rmx-litmeta__send">' +
        app.btn(litBtnLabel, 'data-dt="' + (litSrc ? 'lit-open' : 'lit-edit') + '" type="button"') + '</div></fieldset>' : '';
      dlgD.innerHTML = app.dlgHead('dlg-detail-title', t('detailTitle'), 'data-dt="close"') +
        '<div class="rmx-dialog__body">' +
        (doc ? '<div class="rmx-dpv" id="dt-prev" data-dt="prev" role="button" tabindex="0" aria-label="' + esc(t('preview')) + '"><span class="rmx-spinner"></span></div>' : '') +
        '<dl class="rmx-dl">' + rows.map(function (r) {
          return '<div><dt class="responsive-body-sm rmx-muted">' + esc(r[0]) + '</dt><dd class="responsive-body-md">' + esc(r[1]) + (r[0] === t('dFav') && it.Bookmarked ? ' ' + icon('starFill', 16, 'class="rmx-starinl"') : '') + '</dd></div>';
        }).join('') + '</dl>' + (litHtml || '') + '</div>';
      dlgD.setAttribute('aria-labelledby', 'dlg-detail-title');
      if (!dlgD.open) dlgD.showModal();
      if (doc) {
        const tok = ++detailTok;
        app.getPdf(id).then(function (pdf) { return R.pdfview.firstPageCanvas(pdf, 560); }).then(function (canvas) {
          const host = $('#dt-prev');
          if (tok !== detailTok || !host) return;
          host.innerHTML = '';
          host.appendChild(canvas);
          /* Augen-Badge als Klick-Hinweis: das Bild ist die Vorschau */
          const hint = document.createElement('span');
          hint.className = 'rmx-dpv-eye';
          hint.setAttribute('aria-hidden', 'true');
          hint.innerHTML = icon('eye', 16);
          host.appendChild(hint);
          host.classList.add('is-ready');
        }).catch(function (e) {
          const host = $('#dt-prev');
          if (tok === detailTok && host) { host.textContent = t('previewFailed', { msg: e.message }); host.classList.add('is-failed'); }
        });
      }
    };
  });
})();

