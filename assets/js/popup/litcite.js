/*
 * popup/litcite.js — Popup-Modul "Literature & Citation" (Expander).
 *
 * Ablauf (runde 27):
 *   1. Der aktive Tab wird auf eine wissenschaftliche Publikation geprueft
 *      (citation-, Highwire- und Dublin-Core-Meta-Tags, DOI im Seitentext).
 *   2. Treffer: Metadaten werden automatisch geladen (DOI -> Crossref) und
 *      als Karte angezeigt. Das Popup uebermittelt NUR DIE INFORMATIONEN an
 *      die Literatur-Ansicht - Dateizuordnung (PDF/EPUB zu einer Quelle)
 *      passiert ausschliesslich dort. Nach der Uebergabe oeffnet sich die
 *      Literatur-Ansicht in einem neuen Tab.
 *   3. Dokumente der Seite (verlinkte PDF/EPUBs) waehlt der Nutzer im
 *      separaten "Dokumente"-Expander aus und sendet sie ueber den
 *      Haupt-Senden-Button - ganz ohne Literatur-Bezug.
 *   4. Direkte PDF/EPUB-Uploads aus dem Popup sind entfallen: das
 *      manuelle Auswaehlen schliesst das Popup (Browser-Verhalten) und die
 *      Zuordnung gehoert in die Literatur-Ansicht.
 */
(function () {
  'use strict';
  const DT = (window.RMXLit && window.RMXLit.detect) ? window.RMXLit.detect : null;
  const BR = window.RMXLitBridge || null;

  let pub = null;         // erkannte bzw. per Dialog erfasste Publikation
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
    /* Alle direkten PDF/EPUB-Links der Seite (fuer den Dokumente-Expander). */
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
    const paywall = /(add to cart|add to basket|buy this article|purchase|purchase pdf|buy pdf|subscribe|log in to|sign in to|rent this|access options|in den warenkorb|kaufen|volltext|zugang erhalten|einloggen|acheter|acheter l'article|comprar|acquistare)/i.test(bodyText.slice(0, 20000));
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

  /* ---------------- Karte: nur Informationen, keine Datei-Slots ---------------- */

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
    /* Aehnliche Quelle vorhanden (runde 26): Meldung - bei der Uebergabe
       werden nur fehlende Angaben der bestehenden Quelle ergaenzt. */
    if (pub.similar) {
      const notice = document.createElement('div');
      notice.className = 'rmx-litcite-sub rmx-litcite-paywall';
      notice.textContent = t('litSimilarFound', { title: pub.similar.title || pub.similar.id });
      card.appendChild(notice);
    }
    /* Nur die Informationen uebergeben; die Literatur-Ansicht oeffnet sich
       danach in einem neuen Tab. Dateien werden dort zugeordnet. */
    const actions = document.createElement('div');
    actions.className = 'rmx-litcite-actions';
    const litBtn = document.createElement('button');
    litBtn.type = 'button';
    litBtn.className = 'ark-button ark-button--secondary ark-button-small';
    litBtn.textContent = t('litSend');
    litBtn.addEventListener('click', function () { addToLiterature(); });
    actions.appendChild(litBtn);
    card.appendChild(actions);
    body.appendChild(card);
  }

  /* ---------------- Uebergabe an die Literatur-Ansicht ---------------- */

  function litStore() { return window.RMXLit && window.RMXLit.store ? window.RMXLit.store : null; }
  function normTitle(x) {
    return String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  }
  function uuid4() {
    try { if (crypto.randomUUID) return crypto.randomUUID(); } catch (e) { /* aeltere Browser */ }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      const r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
  }
  /* Aehnliche Quelle suchen: DOI exakt, sonst aehnlicher Titel. */
  async function findSimilar(meta) {
    const S = litStore();
    if (!S) return null;
    const files = await S.listDir(S.SRC_DIR);
    const sources = files.filter(function (f) { return f.data; }).map(function (f) { return f.data; });
    const ndoi = String(meta.doi || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
    if (ndoi.length > 7) {
      const hit = sources.filter(function (s) {
        return String(s.doi || '').toLowerCase().replace(/[^a-z0-9]+/g, '') === ndoi;
      })[0];
      if (hit) return hit;
    }
    const nt = normTitle(meta.title);
    if (!nt || nt.length < 8) return null;
    return sources.filter(function (s) {
      const st = normTitle(s.title);
      if (!st || st.length < 8) return false;
      return (st.indexOf(nt) >= 0 || nt.indexOf(st) >= 0) && Math.min(st.length, nt.length) >= 8;
    })[0] || null;
  }
  function metaOf() {
    return {
      doi: pub.doi || '',
      title: pub.title || pub.docTitle || '',
      authors: (pub.authors || []).join(', '),
      year: pub.year ? String(pub.year) : '',
      container_title: pub.container_title || '',
      publisher: pub.publisher || ''
    };
  }
  async function handToLiterature() {
    const S = litStore();
    if (!S) return null;
    const meta = metaOf();
    const similar = pub.similar || (await findSimilar(meta));
    const today = new Date().toISOString().slice(0, 10);
    let id;
    if (similar) {
      /* Bestehende Quelle aktualisieren: nur Luecken fuellen. Die Datei-
         zuordnung (Vollversion/Abstract/weitere Dokumente) passiert in der
         Literatur-Ansicht. */
      ['doi', 'title', 'container_title', 'publisher', 'year', 'url'].forEach(function (k) {
        if ((!similar[k] || similar[k] === '') && meta[k]) similar[k] = meta[k];
      });
      similar.updated_at = today;
      id = similar.id;
      await S.writeFile(S.sourcePath(similar.id), similar);
      setStatus('litSimilarUpdated');
    } else {
      id = String(meta.doi || '').trim() || uuid4();
      const src = {
        id: id,
        type: 'article',
        doi: String(meta.doi || '').trim() || null,
        isbn: null,
        title: String(meta.title || '').trim() || null,
        container_title: meta.container_title || null,
        publisher: meta.publisher || null,
        year: meta.year ? parseInt(meta.year, 10) || null : null,
        volume: null, issue: null, pages: null,
        url: currentTabInfo ? currentTabInfo.url : null,
        accessed_date: today,
        authors: String(meta.authors || '').split(',').map(function (part) {
          const words = part.trim().split(/\s+/).filter(Boolean);
          if (!words.length) return null;
          return { family: words[words.length - 1], given: words.slice(0, -1).join(' ') };
        }).filter(Boolean),
        raw_json: pub.raw_json || null,
        pdf_doc_id: null,
        pdf_doc_name: null,
        abstract_doc_id: null,
        abstract_doc_name: null,
        created_at: today,
        updated_at: today
      };
      await S.writeFile(S.sourcePath(src.id), src);
      setStatus('litSent');
    }
    if (BR && BR.setMeta) await BR.setMeta(pub.doi || (currentTabInfo ? currentTabInfo.url : '') || id, meta);
    return id;
  }
  async function addToLiterature() {
    if (!pub) return;
    const id = await handToLiterature();
    renderCard();
    /* Literatur-Ansicht in einem neuen Tab - gefiltert auf den Eintrag. */
    try {
      chrome.tabs.create({ url: chrome.runtime.getURL('literature.html') + (id ? '#src=' + encodeURIComponent(id) : '') });
    } catch (e) { /* Popup-Kontext ohne Tabs-API */ }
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
    if (raw.doi && DT) {
      try {
        const src = await DT.resolveDoi(raw.doi);
        pub = mergePub(raw, src);
      } catch (e) { /* Seitenangaben behalten */ }
    }
    pub.detected = !!(pub.doi || (pub.title && pub.container_title) || (pub.title && pub.authors && pub.authors.length));
    if (pub.detected) {
      try { pub.similar = await findSimilar(metaOf()); } catch (e) { pub.similar = null; }
      const grp = document.getElementById('grpLiterature');
      if (grp) grp.hidden = false;
      setStatus('litCiteDetected');
      renderCard();
      const g = document.getElementById('grpLiterature');
      if (g && window.RMXLitCite && window.RMXLitCite.onDetected) window.RMXLitCite.onDetected();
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
  RMXLitCite.docLinks = function () { return (pub && pub.docLinks) || []; };
  RMXLitCite.scanDone = false; /* popup.js pollt dieses Flag (Timeout 15 s) */
  /* onDetected setzt popup.js VOR diesem Skript (Badge-Callback) - hier
     nicht anfassen, sonst wuerde der Callback verloren gehen. */
  RMXLitCite.handToLiterature = handToLiterature;

  waitForTab(async function () {
    try { setBadge($('litBadge'), 0); } catch (e) { /* Badge optional */ }
    await detectPublication();
    /* popup.js wartet auf dieses Signal, um die Dokument-Links zu uebernehmen. */
    RMXLitCite.scanDone = true;
  });
})();
