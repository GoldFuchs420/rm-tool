/*
 * popup/litcite.js — Popup-Modul "Literature & Citation" (eigener Expander
 * zwischen "Seite als PDF" und "Bilder").
 *
 * Ablauf (runde 25):
 *   1. Der aktive Tab wird auf eine wissenschaftliche Publikation geprueft
 *      (citation-, Highwire- und Dublin-Core-Meta-Tags, DOI im Seitentext, PDF-URL).
 *   2. Treffer: Metadaten werden automatisch geladen (DOI -> Crossref) und
 *      zwei Slots (Vollversion / Abstract) werden angezeigt. Direkt
 *      downloadbare PDF/EPUB-Links der Seite werden - soweit eindeutig
 *      erkennbar - automatisch vorgeschlagen; bei Unsicherheit waehlt der
 *      Benutzer selbst (Dropdown) oder laedt eine Datei von diesem Geraet.
 *   3. Gesendet wird AUSSCHLIESSLICH ueber den vorhandenen Senden-Button des
 *      Popups (Label "Senden & Zitieren", solange der Expander aktiv ist).
 *      Es gibt keinen separaten Sende-Button und keine automatische
 *      Uebertragung mehr.
 *   4. Nach dem Senden loest popup.js onSendCompleted() aus: die UUID jedes
 *      gesendeten Dokuments wird ermittelt und die Quelle DIREKT in der
 *      Literatur-Ansicht gespeichert (lit-store; runde 26, kein Uebernahme-
 *      Pool mehr). Ist der Expander nicht aktiv, wird nichts angelegt.
 *      Existiert bereits aehnliche Literatur (DOI oder Titel), werden nur
 *      fehlende Angaben ergaenzt - oder auf Wunsch neu angelegt.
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

  /* ------------------------- Slots (runde 25) ------------------------- */

  function emptySlot() { return { kind: null, href: null, blob: null, name: null, ext: '.pdf', uuid: null, sentName: null }; }
  function emptySlots() { return { full: emptySlot(), abstract: emptySlot() }; }

  /* Automatische Vorbelegung: Beide Dokumente werden vorgeschlagen, wenn
     sie auf der Seite direkt zum Download stehen und sich Vollversion und
     Abstract eindeutig unterscheiden lassen. Bei Unsicherheit bleibt der
     Slot leer - der Nutzer waehlt (Dropdown) oder laedt selbst. */
  function suggestSlots() {
    pub.slots = emptySlots();
    const links = pub.docLinks || [];
    if (!links.length) return;
    const isAbstract = function (l) { return /abstract|zusammenfassung/i.test((l.label || '') + ' ' + (l.href || '')); };
    const absIdx = links.findIndex(isAbstract);
    if (absIdx >= 0) {
      const a = links[absIdx];
      pub.slots.abstract.kind = 'link';
      pub.slots.abstract.href = a.href;
      pub.slots.abstract.ext = a.kind === 'epub' ? '.epub' : '.pdf';
    }
    let fullIdx = links.findIndex(function (l) { return l.href === pub.pdfUrl; });
    if (fullIdx === absIdx) fullIdx = -1;
    if (fullIdx < 0) fullIdx = links.findIndex(function (l, i) { return i !== absIdx && l.kind === 'pdf'; });
    if (fullIdx < 0) fullIdx = links.findIndex(function (l, i) { return i !== absIdx; });
    const nonAbs = links.filter(function (l, i) { return i !== absIdx; });
    /* Eindeutig: genau ein Kandidat, oder citation_pdf_url passt, oder
       Abstract ist markiert und es bleibt genau ein weiterer Kandidat. */
    const clear = fullIdx >= 0 && (links.length === 1 || (pub.pdfUrl && pub.pdfUrl === links[fullIdx].href) || nonAbs.length === 1);
    if (clear && fullIdx >= 0) {
      const f = links[fullIdx];
      pub.slots.full.kind = 'link';
      pub.slots.full.href = f.href;
      pub.slots.full.ext = f.kind === 'epub' ? '.epub' : '.pdf';
    }
  }

  function slotLabel(slotKey) {
    return slotKey === 'abstract' ? t('litCiteAbstract', null, 'Abstract') : t('litCiteFull', null, 'Vollversion');
  }

  function slotRow(slotKey) {
    const s = pub.slots[slotKey];
    const links = pub.docLinks || [];
    const row = document.createElement('div');
    row.className = 'rmx-litcite-slot';
    const lbl = document.createElement('span');
    lbl.className = 'rmx-litcite-slot-label';
    lbl.textContent = slotLabel(slotKey);
    const sel = document.createElement('select');
    sel.className = 'ark-select rmx-litcite-slot-sel';
    const prompt = document.createElement('option');
    prompt.value = '';
    prompt.textContent = t('litCitePickPrompt', null, 'Ausw\u00e4hlen \u2026');
    sel.appendChild(prompt);
    links.forEach(function (l, i) {
      const op = document.createElement('option');
      op.value = 'l:' + i;
      op.textContent = (l.kind === 'epub' ? '[EPUB] ' : '[PDF] ') + l.label;
      sel.appendChild(op);
    });
    const fileOp = document.createElement('option');
    fileOp.value = 'file';
    fileOp.textContent = t('litCitePickFile', null, 'Datei von diesem Ger\u00e4t \u2026');
    sel.appendChild(fileOp);
    if (s.kind === 'link') {
      const idx = links.findIndex(function (l) { return l.href === s.href; });
      sel.value = idx >= 0 ? 'l:' + idx : '';
    } else if (s.kind === 'file') {
      fileOp.textContent = '\u2713 ' + (s.name || fileOp.textContent);
      sel.value = 'file';
    } else {
      sel.value = '';
    }
    const fileInp = document.createElement('input');
    fileInp.type = 'file';
    fileInp.accept = '.pdf,.epub,application/pdf,application/epub+zip';
    fileInp.setAttribute('hidden', '');
    fileInp.addEventListener('change', function () {
      const f = fileInp.files && fileInp.files[0];
      if (f) {
        s.kind = 'file';
        s.blob = f;
        s.name = f.name || 'Datei';
        s.ext = /\.epub$/i.test(s.name) ? '.epub' : '.pdf';
        renderCard();
      }
      fileInp.value = '';
    });
    sel.addEventListener('change', function () {
      const v = sel.value;
      if (v === 'file') { fileInp.click(); return; }
      if (!v) {
        pub.slots[slotKey] = emptySlot();
        renderCard();
        return;
      }
      const pick = links[Number(String(v).slice(2))];
      if (pick) {
        s.kind = 'link';
        s.href = pick.href;
        s.ext = pick.kind === 'epub' ? '.epub' : '.pdf';
        s.blob = null;
        s.name = null;
        renderCard();
      }
    });
    row.append(lbl, sel, fileInp);
    return row;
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
    /* Zwei Slots: Vollversion und Abstract. Gesendet wird nur ueber den
       Senden-Button des Popups - hier wird nur gewaehlt/hochgeladen. */
    card.appendChild(slotRow('full'));
    card.appendChild(slotRow('abstract'));
    const links = pub.docLinks || [];
    if (!links.length) {
      /* Kein Dokument verlinkt (z. B. nur Abstract): dezent hinweisen. */
      const pw = document.createElement('div');
      pw.className = 'rmx-litcite-sub' + (pub.paywall ? ' rmx-litcite-paywall' : '');
      pw.textContent = pub.paywall
        ? t('litCitePaywall', null, 'Kein frei zug\u00e4ngliches PDF/EPUB gefunden.')
        : t('litCiteNoDoc', null, 'Kein PDF/EPUB auf der Seite verlinkt.');
      card.appendChild(pw);
    }
    const notes = [];
    ['full', 'abstract'].forEach(function (key) {
      const s = pub.slots && pub.slots[key];
      if (s && s.sentName) notes.push('\u2713 ' + slotLabel(key) + ': ' + s.sentName);
    });
    notes.forEach(function (ntx) {
      const nf = document.createElement('div');
      nf.className = 'rmx-litcite-sub';
      nf.textContent = ntx;
      card.appendChild(nf);
    });
    /* Aehnliche Quelle vorhanden (runde 26): Meldung mit Wahl - bestaehige
       Quelle aktualisieren oder trotzdem neu anlegen. */
    if (pub.similar) {
      const notice = document.createElement('div');
      notice.className = 'rmx-litcite-sub rmx-litcite-paywall';
      notice.textContent = t('litSimilarFound', { title: pub.similar.title || pub.similar.id });
      card.appendChild(notice);
      const toggle = document.createElement('div');
      toggle.className = 'rmx-litcite-actions';
      [['update', 'litSimilarUpdate'], ['new', 'litSimilarNew']].forEach(function (pair) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'ark-button ark-button-small' + ((pub.mergeMode || 'update') === pair[0] ? '' : ' ark-button--secondary');
        b.textContent = t(pair[1]);
        b.addEventListener('click', function () { pub.mergeMode = pair[0]; renderCard(); });
        toggle.appendChild(b);
      });
      card.appendChild(toggle);
    }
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

  /* ------------------- Senden nur ueber popup.js ------------------- */

  /* Aktiv = Publikation erkannt UND Expander ausgewaehlt (geoeffnet). */
  function isCiteActive() {
    const grp = $('grpLiterature');
    return !!(pub && pub.detected && grp && !grp.hidden && grp.open);
  }

  /* popup.js fragt kurz vor dem Senden ab, welche Slot-Dateien mit sollen. */
  function getPending() {
    if (!isCiteActive() || !pub || !pub.slots) return { active: false, slots: [] };
    const slots = [];
    ['full', 'abstract'].forEach(function (key) {
      const s = pub.slots[key];
      if (s && s.kind === 'link' && s.href) slots.push({ slot: key, kind: 'link', url: s.href, ext: s.ext });
      else if (s && s.kind === 'file' && s.blob) slots.push({ slot: key, kind: 'file', blob: s.blob, ext: s.ext });
    });
    return { active: true, slots: slots, meta: pubMeta() };
  }

  /* Hilfen fuer den Geraete-Abgleich nach dem Senden: Der Upload-Endpunkt
     antwortet ohne Koerper, daher die UUID ueber das Root-Listing des
     ersten erfolgreichen Servers ermitteln. */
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

  /* Nach dem Senden (popup.js): UUIDs der gesendeten Dokumente ermitteln und
     die Quelle EINMAL an die Literatur uebergeben. Ist der Expander nicht
     ausgewaehlt, wird nichts angelegt. Ohne gewaehlte Slots dient das
     Artikel-PDF (Website-2-PDF) als Vollversion. */
  async function onSendCompleted(payload) {
    if (!pub || !pub.detected) return;
    if (!isCiteActive()) return;
    payload = payload || {};
    const slots = Array.isArray(payload.slots) ? payload.slots : [];
    for (let i = 0; i < slots.length; i++) {
      const r = slots[i];
      const s = pub.slots && pub.slots[r.slot];
      if (!s || !r.res || !(r.res.ok > 0)) continue;
      s.uuid = r.uuid || (await lookupUuid(r.filename, r.res));
      s.sentName = r.filename;
    }
    const art = payload.article;
    if (art && art.res && art.res.ok > 0) {
      const fx = pub.slots && pub.slots.full;
      if (fx && !fx.sentName) {
        fx.uuid = art.uuid || (await lookupUuid(art.filename, art.res));
        fx.sentName = art.filename;
      }
    }
    await handToLiterature();
    setStatus('litSent');
    renderCard();
  }

  /* Erkannte Angaben plus gesendete Dokumente (Vollversion und Abstract)
     landen DIREKT in der Literatur-Ansicht (runde 26): der fruehere
     Uebernahme-Pool ist entfallen. Ist aehnliche Literatur vorhanden
     (DOI oder aehnlicher Titel), werden fehlende Angaben ergaenzt statt
     doppelt anzulegen. */
  function pubMeta() {
    const meta = {
      doi: pub.doi || '',
      title: pub.title || pub.docTitle || '',
      authors: (pub.authors || []).join(', '),
      year: pub.year ? String(pub.year) : '',
      container_title: pub.container_title || '',
      publisher: pub.publisher || ''
    };
    const fx = pub.slots && pub.slots.full;
    if (fx && (fx.uuid || fx.sentName)) { meta.pdf_doc_id = fx.uuid || ''; meta.pdf_doc_name = fx.sentName || fx.name || ''; }
    const ab = pub.slots && pub.slots.abstract;
    if (ab && (ab.uuid || ab.sentName)) { meta.abstract_doc_id = ab.uuid || ''; meta.abstract_doc_name = ab.sentName || ab.name || ''; }
    return meta;
  }
  function pubId() {
    return String(pub.doi || (currentTabInfo ? currentTabInfo.url : '') || (pub.title || pub.docTitle || ''));
  }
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
  async function handToLiterature() {
    const S = litStore();
    if (!S) return;
    const meta = pubMeta();
    if (BR && BR.setMeta) await BR.setMeta(pubId(), meta);
    const similar = pub.similar || (await findSimilar(meta));
    const today = new Date().toISOString().slice(0, 10);
    if (similar && pub.mergeMode !== 'new') {
      /* Bestehende Quelle aktualisieren: nur Luecken fuellen, UUIDs der
         gesendeten Dokumente uebernehmen (zwei Geraete-Dokumente bleiben
         bestehen, bis das im Dateimanager geloest wird). */
      ['doi', 'title', 'container_title', 'publisher', 'year', 'url'].forEach(function (k) {
        if ((!similar[k] || similar[k] === '') && meta[k]) similar[k] = meta[k];
      });
      if (meta.pdf_doc_id && !similar.pdf_doc_id) { similar.pdf_doc_id = meta.pdf_doc_id; similar.pdf_doc_name = meta.pdf_doc_name || null; }
      if (meta.abstract_doc_id && !similar.abstract_doc_id) { similar.abstract_doc_id = meta.abstract_doc_id; similar.abstract_doc_name = meta.abstract_doc_name || null; }
      similar.updated_at = today;
      await S.writeFile(S.sourcePath(similar.id), similar);
      setStatus('litSimilarUpdated');
      return;
    }
    const src = {
      id: String(meta.doi || '').trim() || uuid4(),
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
      pdf_doc_id: meta.pdf_doc_id || null,
      pdf_doc_name: meta.pdf_doc_name || null,
      abstract_doc_id: meta.abstract_doc_id || null,
      abstract_doc_name: meta.abstract_doc_name || null,
      created_at: today,
      updated_at: today
    };
    await S.writeFile(S.sourcePath(src.id), src);
  }
  async function addToLiterature() {
    if (!pub) return;
    await handToLiterature();
    setStatus('litSent');
    renderCard();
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
    pub.slots = emptySlots();
    const grp = document.getElementById('grpLiterature');
    if (grp) grp.hidden = false;
    if (raw.doi && DT) {
      try {
        const src = await DT.resolveDoi(raw.doi);
        pub = mergePub(raw, src);
        pub.slots = emptySlots();
      } catch (e) { /* Seitenangaben behalten */ }
    }
    suggestSlots();
    pub.detected = !!(pub.doi || (pub.title && pub.container_title) || (pub.title && pub.authors && pub.authors.length));
    if (pub.detected) {
      pub.mergeMode = 'update';
      try { pub.similar = await findSimilar({ doi: pub.doi, title: pub.title || pub.docTitle }); } catch (e) { pub.similar = null; }
      if (!pub.similar) pub.mergeMode = null;
    }
    if (pub.detected) {
      setStatus('litCiteDetected');
      renderCard();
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
  RMXLitCite.isCiteActive = isCiteActive;
  RMXLitCite.getPending = getPending;
  RMXLitCite.onSendCompleted = onSendCompleted;

  waitForTab(function () {
    try { setBadge($('litBadge'), 0); } catch (e) { /* Badge optional */ }
    detectPublication();
  });
})();
