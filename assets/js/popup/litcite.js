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
    if (el) el.textContent = key ? t(key, vars, fall) : '';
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
    /* Alle direkten PDF/EPUB-Links der Seite (fuer Auswahl bei mehreren
       Angebot oder Volltext-Links hinter Paywalls). */
    const docLinks = [];
    const seen = {};
    document.querySelectorAll('a[href]').forEach(function (a) {
      let href = a.getAttribute('href') || '';
      if (!href || href.charAt(0) === '#') return;
      try { href = new URL(href, location.href).href; } catch (e) { return; }
      const kind = /\.epub(\?|#|$)/i.test(href) || /epub/i.test(a.getAttribute('type') || '') ? 'epub'
        : (/\.pdf(\?|#|$)/i.test(href) || /pdf/i.test(a.getAttribute('type') || '') ? 'pdf' : null);
      if (!kind || seen[href]) return;
      seen[href] = true;
      docLinks.push({ href: href, kind: kind, label: ((a.textContent || '').trim().slice(0, 80) || decodeURIComponent(href.split('/').pop() || href)) });
    });
    if (pdfUrl && !seen[pdfUrl]) {
      docLinks.unshift({ href: pdfUrl, kind: 'pdf', label: decodeURIComponent(pdfUrl.split('/').pop() || pdfUrl) });
      seen[pdfUrl] = true;
    }
    /* Paywall-Indiz: typische Volltext-Kauf-Hinweise im Seitentext. */
    const bodyText2 = bodyText || '';
    const paywall = /(add to cart|add to basket|buy this article|purchase|purchase pdf|buy pdf|subscribe|log in to|sign in to|rent this|access options|in den warenkorb|kaufen|volltext|zugang erhalten|einloggen|acheter|acheter l'article|comprar|acquistare)/i.test(bodyText2.slice(0, 20000));
    return {
      doi: dois[0] || null,
      title: meta(['citation_title', 'DC.title', 'dc.title']),
      container_title: meta(['citation_journal_title', 'og:site_name']),
      publisher: meta(['citation_publisher', 'DC.publisher', 'dc.publisher']),
      year: yearRaw ? (parseInt(String(yearRaw).slice(0, 4), 10) || null) : null,
      authors: authors,
      pdfUrl: pdfUrl,
      docLinks: docLinks,
      paywall: paywall,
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
    const links = pub.docLinks || [];
    if (links.length >= 1) {
      /* Auswahl ab dem ersten Dokument: auch bei nur einem Link sichtbar,
         damit der Benutzer immer sieht, was uebertragen wird, und auch bei
         reinen Abstract-Seiten zwischen angebotenen Dateien waehlen kann. */
      const wrap = document.createElement('label');
      wrap.className = 'rmx-litcite-pick';
      const span = document.createElement('span');
      span.textContent = t('litCitePickDoc', null, 'PDF/EPUB wählen');
      const sel = document.createElement('select');
      sel.className = 'ark-select';
      links.forEach(function (l, i) {
        const op = document.createElement('option');
        op.value = String(i);
        op.textContent = (l.kind === 'epub' ? '[EPUB] ' : '[PDF] ') + l.label;
        sel.appendChild(op);
      });
      const cur = links.findIndex(function (l) { return l.href === pub.pdfUrl; });
      sel.value = String(cur >= 0 ? cur : 0);
      pub.pdfUrl = links[Number(sel.value || 0)].href;
      pub.pdfKind = links[Number(sel.value || 0)].kind;
      sel.addEventListener('change', function () {
        const pick = links[Number(sel.value) || 0];
        pub.pdfUrl = pick.href;
        pub.pdfKind = pick.kind;
        /* Manuelles Auswaehlen = der Nutzer moechte dieses Dokument als
           wissenschaftliche Quelle nutzen; bereits vermerkte UUIDs der
           Vollversion gehoeren zum vorher gewaehlten Dokument. */
        pub.manualPick = true;
        pub.full = { uuid: null, name: null };
      });
      wrap.append(span, sel);
      card.appendChild(wrap);
    } else if (!pub.pdfUrl) {
      /* Kein Dokument verlinkt (z. B. nur Abstract): dezent hinweisen und
         auf den Upload-Button unten verweisen; Paywall-Seiten bekommen den
         Paywall-Hinweis statt des neutralen Texts. */
      const pw = document.createElement('div');
      pw.className = 'rmx-litcite-sub' + (pub.paywall ? ' rmx-litcite-paywall' : '');
      pw.textContent = pub.paywall
        ? t('litCitePaywall', null, 'Kein frei zugängliches PDF/EPUB gefunden.')
        : t('litCiteNoDoc', null, 'Kein PDF/EPUB auf der Seite verlinkt.');
      card.appendChild(pw);
    }
    const notes = [];
    if (pub.full && (pub.full.uuid || pub.full.name)) notes.push(t('litCiteFull', null, 'Vollversion') + ': ' + (pub.full.name || pub.full.uuid));
    if (pub.abstract && (pub.abstract.uuid || pub.abstract.name)) notes.push(t('litCiteAbstract', null, 'Abstract') + ': ' + (pub.abstract.name || pub.abstract.uuid));
    notes.forEach(function (ntx) {
      const nf = document.createElement('div');
      nf.className = 'rmx-litcite-sub';
      nf.textContent = '\u2713 ' + ntx;
      card.appendChild(nf);
    });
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
    /* Manueller Upload: PDF-/EPUB-Datei von diesem Geraet, wenn die Seite
       selbst keinen Volltext anbietet (Abstract, Paywall). */
    [['full', 'litCiteUploadFull'], ['abstract', 'litCiteUploadAbstract']].forEach(function (pair) {
      const slot = pair[0];
      const upInput = document.createElement('input');
      upInput.type = 'file';
      upInput.accept = '.pdf,.epub,application/pdf,application/epub+zip';
      upInput.addEventListener('change', function () {
        const f = upInput.files && upInput.files[0];
        if (f) uploadSlot(slot, f);
        upInput.value = '';
      });
      const upBtn = document.createElement('button');
      upBtn.type = 'button';
      upBtn.className = 'ark-button ark-button--secondary ark-button-small';
      upBtn.textContent = t(pair[1], null, slot === 'full' ? 'Vollversion hochladen' : 'Abstract hochladen');
      upBtn.addEventListener('click', function () { upInput.click(); });
      actions.appendChild(upBtn);
    });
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
      const ext = pub.pdfKind === 'epub' ? '.epub' : '.pdf';
      const name = sanitizeFilename(pub.title || pub.docTitle || (currentTabInfo ? currentTabInfo.title : '') || 'Publikation') + ext;
      const r = await uploadToAllServers(blob, name, targets);
      if (r.ok > 0) {
        pub.full = { uuid: await lookupUuid(name, r), name: name };
        setStatus('litCiteSentOk');
        return true;
      }
      setStatus('litCiteSentFail');
      return false;
    } catch (e) {
      setStatus('litCiteSentFail');
      return false;
    }
  }

  /* Hilfen fuer den Geraete-Abgleich nach dem Upload (runde 24): Der
     Upload-Endpunkt antwortet ohne Koerper, daher die UUID ueber das
     Root-Listing des ersten erfolgreichen Servers ermitteln. */
  function stripExt(name) { return String(name || '').replace(/\.(pdf|epub)$/i, ''); }
  async function findDeviceUuid(server, filename) {
    try {
      const headers = { Authorization: RMXServers.authHeaderFor(server) };
      const res = await fetch(server.url + '/documents/', { headers: headers, credentials: 'omit' });
      if (!res.ok) return null;
      const list = await res.json();
      const want = stripExt(filename).toLowerCase();
      let best = null;
      (Array.isArray(list) ? list : []).forEach(function (it) {
        if (!it || !it.ID) return;
        if (stripExt(it.VissibleName).toLowerCase() === want) {
          if (!best || new Date(it.ModifiedClient) > new Date(best.ModifiedClient)) best = it;
        }
      });
      return best ? best.ID : null;
    } catch (e) { return null; }
  }
  async function lookupUuid(filename, res) {
    const results = res && res.results;
    if (!results || !results.length) return null;
    for (let i = 0; i < results.length; i++) {
      if (results[i] && results[i].ok && results[i].server) {
        const uuid = await findDeviceUuid(results[i].server, filename);
        if (uuid) return uuid;
      }
    }
    return null;
  }

  /* Manuell gewaehlte Datei (PDF/EPUB) an alle bereiten Server senden und
     als Vollversion ODER Abstract vermerken (runde 24). */
  async function uploadSlot(slot, file) {
    const targets = readyServers();
    if (!targets.length) { setStatus('litCiteNoServer'); return; }
    setStatus('litCiteSending');
    try {
      const lower = (file.name || '').toLowerCase();
      const ext = lower.endsWith('.epub') ? '.epub' : '.pdf';
      const base = sanitizeFilename(pub && (pub.title || pub.docTitle || (currentTabInfo ? currentTabInfo.title : '')) || 'Publikation');
      const name = base + (slot === 'abstract' ? ' (Abstract)' : '') + ext;
      const r = await uploadToAllServers(file, name, targets);
      if (r.ok > 0) {
        const rec = { uuid: await lookupUuid(name, r), name: name };
        if (slot === 'abstract') pub.abstract = rec; else { pub.full = rec; pub.manualPick = true; }
        renderCard();
        setStatus('litCiteSentOk');
        return;
      }
      setStatus('litCiteSentFail');
    } catch (e) {
      setStatus('litCiteSentFail');
    }
  }

  /* Erkannte Angaben plus vermerkte Geraete-Dokumente (Vollversion und
     Abstract) per litbridge an die Literatur-Ansicht uebergeben. */
  function pubMeta() {
    const meta = {
      doi: pub.doi || '',
      title: pub.title || pub.docTitle || '',
      authors: (pub.authors || []).join(', '),
      year: pub.year ? String(pub.year) : '',
      container_title: pub.container_title || '',
      publisher: pub.publisher || ''
    };
    if (pub.full && pub.full.uuid) { meta.pdf_doc_id = pub.full.uuid; meta.pdf_doc_name = pub.full.name || ''; }
    if (pub.abstract && pub.abstract.uuid) { meta.abstract_doc_id = pub.abstract.uuid; meta.abstract_doc_name = pub.abstract.name || ''; }
    return meta;
  }
  function pubId() {
    return String(pub.doi || (currentTabInfo ? currentTabInfo.url : '') || (pub.title || pub.docTitle || ''));
  }
  async function handToLiterature() {
    const meta = pubMeta();
    const id = pubId();
    await BR.setMeta(id, meta);
    await BR.enqueue({ id: id, label: meta.title || id, folder: currentTabInfo ? currentTabInfo.hostname : '' });
  }
  async function addToLiterature() {
    if (!pub || !BR) return;
    await handToLiterature();
    setStatus('litSent');
  }

  /* Website-2-PDF: das Zitieren reist mit (runde 24). Nach dem Senden der
     Webseite als PDF wird das erzeugte Dokument auf dem Geraet gesucht und
     als Vollversion der Quelle vermerkt — nur wenn Literatur & Zitierung
     aktiv (Expander sichtbar) und eine Publikation erkannt wurde. */
  async function onWebsiteSent(filename, res) {
    if (!pub || !pub.detected || !BR) return;
    const grp = document.getElementById('grpLiterature');
    if (!grp || grp.hidden) return;
    pub.full = { uuid: await lookupUuid(filename, res), name: filename };
    await handToLiterature();
    setStatus('litSent');
  }

  /* Automatische Uebertragung, sobald ein Server bereit ist (max. ~12 s). */
  function maybeAutoTransfer() {
    if (autoTried || !pub || !pub.pdfUrl) return;
    if ((pub.docLinks || []).length > 1) return;  // Auswahl dem Nutzer ueberlassen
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

  /* Keine wissenschaftliche Quelle: der ganze Expander bleibt weg
     (manuelle Erfassung gibt es im Quellen-Tab der Literatur-Ansicht). */
  function hideGroup() {
    const g = document.getElementById('grpLiterature');
    if (g) { g.hidden = true; g.open = false; }
    setStatus(null, null, '');
  }
  function notDetected(raw) {
    hideGroup();
  }

  async function detectPublication() {
    if (!currentTabInfo || !currentTabInfo.url || !/^https?:\/\//.test(currentTabInfo.url)) {
      hideGroup();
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
    pub.full = { uuid: null, name: null };      // Vollversion (device doc)
    pub.abstract = { uuid: null, name: null };  // Abstract (device doc)
    const grp = document.getElementById('grpLiterature');
    if (grp) grp.hidden = false;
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
      const g = document.getElementById('grpLiterature');
      if (g && g.hidden) return;
      if (lastStatus) setStatus(lastStatus[0], lastStatus[1], lastStatus[2]);
      if (pub && pub.detected) renderCard();
    });
  }

  const RMXLitCite = (window.RMXLitCite = window.RMXLitCite || {});
  RMXLitCite.onWebsiteSent = onWebsiteSent;

  waitForTab(function () {
    try { setBadge($('litBadge'), 0); } catch (e) { /* Badge optional */ }
    detectPublication();
  });
})();
