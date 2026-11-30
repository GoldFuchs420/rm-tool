/*
 * popup/litcite.js — Popup-Modul "Literature & Citation" (eigener Expander
 * zwischen "Seite als PDF" und "Bilder").
 *
 * Ablauf:
 *   1. Der aktive Tab wird auf eine wissenschaftliche Publikation geprueft
 *      (citation-, Highwire- und Dublin-Core-Meta-Tags, DOI im Seitentext, PDF-URL).
 *   2. Treffer: Metadaten werden automatisch geladen (DOI -> Crossref) und
 *      das PDF automatisch auf das reMarkable uebertragen.
 *   3. Kein Treffer: Dialog zur manuellen Eingabe (DOI aufloesen, an die
 *      Literatur senden). Die Angaben landen ueber die litbridge in der
 *      Literatur-Ansicht und werden dort beim Hinzufuegen zu den Quellen
 *      vorausgefuellt.
 */
(function () {
  'use strict';
  const DT = (window.RMXLit && window.RMXLit.detect) ? window.RMXLit.detect : null;
  const BR = window.RMXLitBridge || null;

  let pub = null;         // erkannte bzw. per Dialog erfasste Publikation
  let autoTried = false;  // automatische Uebertragung nur einmal versuchen
  let lastStatus = null;  // fuer Sprachwechsel: letzter Status-Schluessel

  function $(id) { return document.getElementById(id); }

  function setStatus(key, vars, fall) {
    lastStatus = [key, vars, fall];
    const el = $('litCiteStatus');
    if (el) el.textContent = t(key, vars, fall);
  }

  /* Laeuft im Kontext des aktiven Tabs (muss in sich abgeschlossen sein):
     citation-, Highwire- und Dublin-Core-Meta-Tags, DOI-Regex auf Kopf und
     Fliesstext, citation_pdf_url bzw. die Seite selbst, falls sie ein PDF ist. */
  function extractPubMetaInPage() {
    const meta = function (names) {
      for (let i = 0; i < names.length; i++) {
        const el = document.querySelector('meta[name="' + names[i] + '" i], meta[property="' + names[i] + '" i]');
        const c = el && (el.getAttribute('content') || '').trim();
        if (c) return c;
      }
      return null;
    };
    const dois = [];
    const pushDoi = function (text) {
      if (!text) return;
      const re = /10\.\d{4,9}\/[^\s"'<>]+/g;
      let m;
      while ((m = re.exec(text))) {
        const doi = m[0].replace(/[.,;)\]]+$/, '');
        if (dois.indexOf(doi) < 0) dois.push(doi);
      }
    };
    pushDoi(meta(['citation_doi', 'DC.identifier', 'dc.identifier']));
    const headHtml = document.head ? document.head.innerHTML : '';
    const bodyText = (document.body && document.body.innerText) || '';
    if (dois.length < 1) pushDoi(headHtml.slice(0, 20000));
    if (dois.length < 1) pushDoi(bodyText.slice(0, 20000));
    const authors = [];
    document.querySelectorAll('meta[name="citation_author" i], meta[name="DC.creator" i], meta[name="dc.creator" i]').forEach(function (el) {
      const c = (el.getAttribute('content') || '').trim();
      if (c) authors.push(c);
    });
    const yearRaw = meta(['citation_publication_date', 'DC.date', 'dc.date', 'article:published_time']);
    const pdfMeta = meta(['citation_pdf_url']);
    let pdfUrl = null;
    try { pdfUrl = pdfMeta ? new URL(pdfMeta, location.href).href : null; } catch (e) { pdfUrl = null; }
    const isPdf = /application\/pdf/i.test(document.contentType || '') || /\.pdf(\?|#|$)/i.test(location.href);
    if (!pdfUrl && isPdf) pdfUrl = location.href;
    return {
      doi: dois[0] || null,
      title: meta(['citation_title', 'DC.title', 'dc.title']),
      container_title: meta(['citation_journal_title', 'og:site_name']),
      publisher: meta(['citation_publisher', 'DC.publisher', 'dc.publisher']),
      year: yearRaw ? (parseInt(String(yearRaw).slice(0, 4), 10) || null) : null,
      authors: authors,
      pdfUrl: pdfUrl,
      docTitle: document.title || ''
    };
  }

  /* Seitenbefund mit der Crossref-Antwort anreichern (nur Luecken fuellen). */
  function mergePub(raw, src) {
    const out = Object.assign({}, raw);
    if (src) {
      ['title', 'container_title', 'publisher', 'doi', 'url'].forEach(function (k) { if (!out[k] && src[k]) out[k] = src[k]; });
      if (!out.year && src.year) out.year = src.year;
      if ((!out.authors || !out.authors.length) && src.authors && src.authors.length) {
        out.authors = src.authors.map(function (a) { return [a.given, a.family].filter(Boolean).join(' '); });
      }
    }
    return out;
  }

  function renderCard() {
    const body = $('litCiteBody');
    if (!body || !pub) return;
    body.innerHTML = '';
    const card = document.createElement('div');
    card.className = 'rmx-litcite-card';
    const title = document.createElement('div');
    title.className = 'rmx-litcite-title';
    title.textContent = pub.title || pub.docTitle || (currentTabInfo ? currentTabInfo.title : '') || '';
    card.appendChild(title);
    const subParts = [(pub.authors || []).slice(0, 4).join(', '), pub.year ? String(pub.year) : '', pub.container_title || ''].filter(Boolean);
    if (subParts.length) {
      const sub = document.createElement('div');
      sub.className = 'rmx-litcite-sub';
      sub.textContent = subParts.join(' \u00B7 ');
      card.appendChild(sub);
    }
    if (pub.doi) {
      const doi = document.createElement('div');
      doi.className = 'rmx-litcite-doi';
      doi.textContent = 'DOI: ' + pub.doi;
      card.appendChild(doi);
    }
    const actions = document.createElement('div');
    actions.className = 'rmx-litcite-actions';
    const sendBtn = document.createElement('button');
    sendBtn.type = 'button';
    sendBtn.className = 'ark-button ark-button--secondary ark-button-small';
    sendBtn.textContent = t('litCiteSendRm');
    sendBtn.addEventListener('click', function () { transferToRemarkable(); });
    actions.appendChild(sendBtn);
    const litBtn = document.createElement('button');
    litBtn.type = 'button';
    litBtn.className = 'ark-button ark-button--secondary ark-button-small';
    litBtn.textContent = t('litSend');
    litBtn.addEventListener('click', function () { addToLiterature(); });
    actions.appendChild(litBtn);
    card.appendChild(actions);
    body.appendChild(card);
    try { setBadge($('litBadge'), 1); } catch (e) { /* Badge optional */ }
  }

  /* PDF der Publikation laden und an alle bereiten Server senden. */
  async function transferToRemarkable() {
    if (!pub) return false;
    const targets = readyServers();
    if (!targets.length) { setStatus('litCiteNoServer'); return false; }
    if (!pub.pdfUrl) { setStatus('litCiteNoPdf'); return false; }
    setStatus('litCiteSending');
    try {
      const res = await fetch(pub.pdfUrl, { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const blob = await res.blob();
      const name = sanitizeFilename(pub.title || pub.docTitle || (currentTabInfo ? currentTabInfo.title : '') || 'Publikation') + '.pdf';
      const r = await uploadToAllServers(blob, name, targets);
      if (r.ok > 0) { setStatus('litCiteSentOk'); return true; }
      setStatus('litCiteSentFail');
      return false;
    } catch (e) {
      setStatus('litCiteSentFail');
      return false;
    }
  }

  /* Erkannte Angaben per litbridge an die Literatur-Ansicht uebergeben. */
  async function addToLiterature() {
    if (!pub || !BR) return;
    const meta = {
      doi: pub.doi || '',
      title: pub.title || pub.docTitle || '',
      authors: (pub.authors || []).join(', '),
      year: pub.year ? String(pub.year) : '',
      container_title: pub.container_title || '',
      publisher: pub.publisher || ''
    };
    const id = String(pub.doi || (currentTabInfo ? currentTabInfo.url : '') || meta.title);
    await BR.setMeta(id, meta);
    await BR.enqueue({ id: id, label: meta.title || id, folder: currentTabInfo ? currentTabInfo.hostname : '' });
    setStatus('litSent');
  }

  /* Automatische Uebertragung, sobald ein Server bereit ist (max. ~12 s). */
  function maybeAutoTransfer() {
    if (autoTried || !pub || !pub.pdfUrl) return;
    autoTried = true;
    let tries = 0;
    const tick = function () {
      if (!pub) return;
      if (readyServers().length > 0) { transferToRemarkable(); return; }
      tries += 1;
      if (tries <= 8) setTimeout(tick, 1500);
    };
    tick();
  }

  function notDetected(raw) {
    setStatus('litCiteNotDetected');
    const body = $('litCiteBody');
    if (!body) return;
    body.innerHTML = '';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ark-button ark-button--secondary ark-button-small';
    btn.textContent = t('litSend');
    btn.addEventListener('click', function () { openManualDialog(raw || {}); });
    body.appendChild(btn);
  }

  /* Manueller Dialog, wenn keine wissenschaftliche Publikation erkannt wurde:
     Literaturangaben erfassen, per DOI aufloesen oder an die Literatur geben. */
  function openManualDialog(raw) {
    const old = document.getElementById('litCiteDlg');
    if (old) old.remove();
    const dlg = document.createElement('dialog');
    dlg.id = 'litCiteDlg';
    dlg.className = 'rmx-dialog rmx-litcite-dlg';
    const head = document.createElement('p');
    head.className = 'responsive-body-md';
    head.style.margin = '0';
    head.textContent = t('litMetaLegend');
    dlg.appendChild(head);
    const hint = document.createElement('p');
    hint.className = 'responsive-body-sm rmx-muted';
    hint.textContent = t('litCiteManualHint');
    dlg.appendChild(hint);
    const m = {
      doi: raw.doi || '',
      title: raw.title || raw.docTitle || (currentTabInfo ? currentTabInfo.title : '') || '',
      authors: (raw.authors || []).join(', '),
      year: raw.year ? String(raw.year) : '',
      container_title: raw.container_title || '',
      publisher: raw.publisher || ''
    };
    const inputs = {};
    const grid = document.createElement('div');
    grid.className = 'rmx-litcite-grid';
    [['doi', 'litMetaDoi'], ['title', 'litMetaTitle'], ['authors', 'litMetaAuthors'],
     ['year', 'litMetaYear'], ['container_title', 'litMetaContainer'], ['publisher', 'litMetaPublisher']].forEach(function (pair) {
      const label = document.createElement('label');
      const span = document.createElement('span');
      span.textContent = t(pair[1]);
      const input = document.createElement('input');
      input.type = 'text';
      input.value = m[pair[0]] || '';
      input.addEventListener('input', function () { m[pair[0]] = input.value; });
      label.append(span, input);
      inputs[pair[0]] = input;
      grid.appendChild(label);
    });
    dlg.appendChild(grid);
    function fill(k, v) { m[k] = v == null ? '' : String(v); if (inputs[k]) inputs[k].value = m[k]; }
    const actions = document.createElement('div');
    actions.className = 'rmx-litcite-actions';
    const resolveBtn = document.createElement('button');
    resolveBtn.type = 'button';
    resolveBtn.className = 'ark-button ark-button--secondary ark-button-small';
    resolveBtn.textContent = t('litCiteResolve');
    resolveBtn.addEventListener('click', async function () {
      if (!DT || !String(m.doi || '').trim()) return;
      try {
        const src = await DT.resolveDoi(String(m.doi).trim());
        if (!src) return;
        fill('title', src.title);
        fill('authors', (src.authors || []).map(function (a) { return [a.given, a.family].filter(Boolean).join(' '); }).join(', '));
        fill('year', src.year);
        fill('container_title', src.container_title);
        fill('publisher', src.publisher);
      } catch (e) { /* Felder bleiben; Nutzer kann von Hand ergaenzen */ }
    });
    actions.appendChild(resolveBtn);
    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'ark-button ark-button--primary ark-button-small';
    saveBtn.textContent = t('litSend');
    saveBtn.addEventListener('click', async function () {
      if (!BR) return;
      const id = String(m.doi || '').trim() || (currentTabInfo ? currentTabInfo.url : '') || m.title;
      await BR.setMeta(id, m);
      await BR.enqueue({ id: id, label: m.title || (currentTabInfo ? currentTabInfo.title : '') || id, folder: currentTabInfo ? currentTabInfo.hostname : '' });
      setStatus('litSent');
      dlg.close();
    });
    actions.appendChild(saveBtn);
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'ark-button ark-button--tertiary-neutral ark-button-small';
    closeBtn.textContent = t('close');
    closeBtn.addEventListener('click', function () { dlg.close(); });
    actions.appendChild(closeBtn);
    dlg.appendChild(actions);
    document.body.appendChild(dlg);
    dlg.showModal();
  }

  async function detectPublication() {
    if (!currentTabInfo || !currentTabInfo.url || !/^https?:\/\//.test(currentTabInfo.url)) {
      setStatus('stNotWebpage', null, 'Aktueller Tab ist keine Webseite.');
      return;
    }
    setStatus('litCiteChecking');
    let raw = null;
    try {
      const [{ result }] = await chrome.scripting.executeScript({ target: { tabId: currentTabInfo.id }, func: extractPubMetaInPage });
      raw = result;
    } catch (e) { raw = null; }
    if (!raw) { notDetected({}); return; }
    pub = raw;
    if (raw.doi && DT) {
      try {
        const src = await DT.resolveDoi(raw.doi);
        pub = mergePub(raw, src);
      } catch (e) { /* Seitenangaben behalten */ }
    }
    pub.detected = !!(pub.doi || (pub.title && pub.container_title) || (pub.title && pub.authors && pub.authors.length));
    if (pub.detected) {
      setStatus('litCiteDetected');
      renderCard();
      maybeAutoTransfer();
    } else {
      notDetected(raw);
    }
  }

  /* popup.js setzt currentTabInfo asynchron; kurz darauf warten. */
  function waitForTab(cb) {
    let tries = 0;
    const waitTick = function () {
      if (currentTabInfo) { cb(); return; }
      tries += 1;
      if (tries <= 20) setTimeout(waitTick, 250);
    };
    waitTick();
  }

  /* Sprachwechsel: Statuszeile und Karte neu uebersetzen. */
  const langSel = $('lang-select');
  if (langSel) {
    langSel.addEventListener('change', function () {
      if (lastStatus) setStatus(lastStatus[0], lastStatus[1], lastStatus[2]);
      if (pub && pub.detected) renderCard();
    });
  }

  waitForTab(function () {
    try { setBadge($('litBadge'), 0); } catch (e) { /* Badge optional */ }
    detectPublication();
  });
})();
