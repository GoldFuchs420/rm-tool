/*
 * Literatur-Feature, Metadaten-Erkennung (Anforderungsdokument Abschnitt 2).
 *
 * Ein Detektor mit zwei Eingaengen, die auf denselben Aufloesungs-Schritt laufen:
 *   Website -> citation_*-Meta-Tags (Google Scholar/Highwire), Dublin Core
 *              (DC.title, DC.creator), OpenGraph als Fallback
 *   PDF     -> DOI-Regex auf Seite 1 (10.\d{4,9}/\S+), ISBN-Regex, sonst
 *              Heuristik (in der Browser-Umgebung: Info-Dictionary der ersten
 *              PDF-Seite bzw. manuelle Eingabe)
 *
 * Aufloesung:
 *   DOI  -> Crossref API   (Titel, Autor:innen, Jahr, Journal, Band/Heft, Seiten)
 *   ISBN -> Open Library, Google Books als Fallback
 *   nichts -> manuelle Eingabe
 *
 * Die Rohantwort der API wird unter raw_json mit gespeichert, damit spaeter
 * ohne erneuten Download neu aufgeloest werden kann, falls sich die eigene
 * Parsing-Logik aendert (Abschnitt 2).
 */
(function () {
  'use strict';
  const R = (window.RMXLit = window.RMXLit || {});

  const DOI_RE = /10\.\d{4,9}\/[^\s"'<>]+/g;
  const ISBN_RE = /(?:ISBN[-:\s]?)((?:97[89][-–\s]?)?\d{1,5}[-–\s]?\d+[-–\s]?\d+[-–\s]?[\dX])/gi;

  function today() {
    return new Date().toISOString().slice(0, 10);
  }

  function blankSource() {
    return {
      id: null, type: 'article', doi: null, isbn: null,
      title: null, container_title: null, publisher: null, year: null,
      volume: null, issue: null, pages: null, url: null, accessed_date: null,
      authors: [], raw_json: null, created_at: today(), updated_at: today()
    };
  }

  function normAuthors(list) {
    return (list || []).map(function (a) {
      if (typeof a === 'string') {
        const parts = a.trim().split(/\s+/);
        return { family: parts.length ? parts[parts.length - 1] : a, given: parts.length > 1 ? parts.slice(0, -1).join(' ') : '' };
      }
      return { family: a.family || a.lastname || '', given: a.given || a.firstname || '' };
    }).filter(function (a) { return a.family; });
  }

  /** Alle DOI-Kandidaten in einem Rohtext (Seite 1 eines PDFs, Meta-Tags, URL). */
  function findDois(text) {
    const hits = [];
    const re = new RegExp(DOI_RE.source, 'g');
    let m;
    while ((m = re.exec(String(text || '')))) {
      const doi = m[0].replace(/[.,;)\]]+$/, '');
      if (hits.indexOf(doi) < 0) hits.push(doi);
    }
    return hits;
  }

  /** Alle ISBN-Kandidaten in einem Rohtext (normiert, nur Ziffern + X). */
  function findIsbns(text) {
    const hits = [];
    const re = new RegExp(ISBN_RE.source, 'gi');
    let m;
    while ((m = re.exec(String(text || '')))) {
      const isbn = m[1].replace(/[-–\s]/g, '');
      if (isbn.length >= 10 && hits.indexOf(isbn) < 0) hits.push(isbn);
    }
    return hits;
  }

  /** Metadaten aus dem HTML einer Website ziehen.
   *  CSP (runde 33): Inline-Event-Handler und Script-Elemente werden schon
   *  im Rohtext entfernt, BEVOR das HTML geparst wird - so kann beim
   *  Parsen (und bei jedem spaeteren Umgang mit den Knoten) nie ein
   *  on*-Handler der fremden Seite ausgefuehrt werden. */
  function detectFromHtml(html, baseUrl) {
    const clean = String(html || '')
      .replace(/<script\b[\s\S]*?<\/script\s*>/gi, '')
      .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
    const doc = new DOMParser().parseFromString(clean, 'text/html');
    const meta = function (names) {
      for (let i = 0; i < names.length; i++) {
        const el = doc.querySelector('meta[name="' + names[i] + '" i], meta[property="' + names[i] + '" i]');
        const c = el && (el.getAttribute('content') || '').trim();
        if (c) return c;
      }
      return null;
    };
    const src = blankSource();
    src.type = 'website';
    src.url = baseUrl || null;
    src.title = meta(['citation_title', 'DC.title', 'dc.title', 'og:title']);
    src.container_title = meta(['citation_journal_title', 'og:site_name']);
    src.publisher = meta(['citation_publisher', 'DC.publisher', 'dc.publisher']);
    const year = meta(['citation_publication_date', 'DC.date', 'dc.date', 'article:published_time', 'og:updated_time']);
    if (year) src.year = parseInt(String(year).slice(0, 4), 10) || null;
    const vol = meta(['citation_volume']);
    if (vol) src.volume = vol;
    const issue = meta(['citation_issue']);
    if (issue) src.issue = issue;
    const fp = meta(['citation_firstpage']);
    const lp = meta(['citation_lastpage']);
    if (fp) src.pages = lp && lp !== fp ? fp + '-' + lp : fp;
    const authors = [];
    doc.querySelectorAll('meta[name="citation_author" i], meta[name="DC.creator" i], meta[name="dc.creator" i]')
      .forEach(function (el) {
        const c = (el.getAttribute('content') || '').trim();
        if (c) authors.push(c);
      });
    src.authors = normAuthors(authors);
    const doiMeta = meta(['citation_doi', 'DC.identifier', 'dc.identifier']);
    const doiInMeta = doiMeta ? findDois(doiMeta) : [];
    const doiInBody = findDois(String(html || '').slice(0, 20000));
    src.doi = doiInMeta[0] || doiInBody[0] || null;
    const isbnMeta = meta(['citation_isbn', 'DC.isbn', 'dc.isbn']);
    src.isbn = isbnMeta ? (findIsbns(isbnMeta)[0] || null) : null;
    return src;
  }

  /** DOI/ISBN aus dem Text der ersten PDF-Seite (roher extrahierter Text) + Info-Dictionary. */
  function detectFromPdfText(text, infoDict) {
    const src = blankSource();
    src.type = 'article';
    const dois = findDois(text);
    if (dois.length) src.doi = dois[0];
    if (!src.isbn) {
      const isbns = findIsbns(text);
      if (isbns.length) src.isbn = isbns[0];
    }
    const info = infoDict || {};
    if (!src.title && info.Title) src.title = info.Title;
    if (!src.authors.length && info.Author) {
      src.authors = normAuthors(String(info.Author).split(/\s+and\s+|,\s*/));
    }
    if (!src.publisher && info.Publisher) src.publisher = info.Publisher;
    if (!src.year && info.CreationDate) {
      const y = parseInt(String(info.CreationDate).slice(0, 4), 10);
      if (y > 1400 && y < 2200) src.year = y;
    }
    return src;
  }

  /* ------------------------- Aufloesung (APIs) ------------------------- */

  async function fetchJson(url) {
    const res = await fetch(url, { credentials: 'omit' });
    if (!res.ok) throw new Error('HTTP ' + res.status + ' von ' + url);
    return res.json();
  }

  /** DOI -> Crossref. Feldnamen des Crossref-Schemas: family/given, issued, container-title. */
  async function resolveDoi(doi) {
    const data = await fetchJson('https://api.crossref.org/works/' + encodeURIComponent(doi));
    const msg = (data && data.message) || {};
    const src = blankSource();
    src.type = 'article';
    src.doi = doi;
    src.id = doi;
    src.title = Array.isArray(msg.title) ? msg.title[0] : (msg.title || null);
    src.container_title = Array.isArray(msg['container-title']) ? msg['container-title'][0] : (msg['container-title'] || null);
    src.publisher = msg.publisher || null;
    const issued = msg.issued && msg.issued['date-parts'] && msg.issued['date-parts'][0];
    src.year = issued ? issued[0] : null;
    src.volume = msg.volume || null;
    src.issue = msg.issue || null;
    src.pages = msg.page || null;
    src.url = msg.URL || ('https://doi.org/' + doi);
    src.authors = normAuthors((msg.author || []).map(function (a) {
      return a.name ? a.name : { family: a.family, given: a.given };
    }));
    src.raw_json = data;              // Rohantwort bleibt gespeichert (Abschnitt 2)
    return src;
  }

  /** ISBN -> Open Library, Fallback Google Books. */
  async function resolveIsbn(isbn) {
    const norm = String(isbn).replace(/[-–\s]/g, '');
    try {
      const data = await fetchJson('https://openlibrary.org/api/books?bibkeys=ISBN:' + norm + '&format=json&jscmd=data');
      const hit = data && data['ISBN:' + norm];
      if (hit) {
        const src = blankSource();
        src.type = 'book';
        src.isbn = norm;
        src.id = 'isbn-' + norm;
        src.title = hit.title || null;
        src.publisher = hit.publishers && hit.publishers[0] ? hit.publishers[0].name : null;
        src.year = hit.publish_date ? (parseInt(String(hit.publish_date).match(/\d{4}/), 10) || null) : null;
        src.url = hit.url || null;
        src.authors = normAuthors((hit.authors || []).map(function (a) { return a.name; }));
        src.raw_json = data;
        return src;
      }
    } catch (e) { /* Fallback unten */ }
    const gb = await fetchJson('https://www.googleapis.com/books/v1/volumes?q=isbn:' + norm);
    const item = gb && gb.items && gb.items[0] && gb.items[0].volumeInfo;
    if (!item) throw new Error('Kein Treffer für ISBN ' + norm);
    const src = blankSource();
    src.type = 'book';
    src.isbn = norm;
    src.id = 'isbn-' + norm;
    src.title = item.title || null;
    src.publisher = item.publisher || null;
    src.year = item.publishedDate ? parseInt(String(item.publishedDate).slice(0, 4), 10) || null : null;
    src.authors = normAuthors(item.authors || []);
    src.raw_json = gb;
    return src;
  }

  /** Website-URL laden und Metadaten ziehen (der Extension erlaubt via <all_urls>). */
  async function detectFromUrl(url) {
    const res = await fetch(url, { credentials: 'omit' });
    if (!res.ok) throw new Error('HTTP ' + res.status + ' beim Laden von ' + url);
    const html = await res.text();
    return detectFromHtml(html, url);
  }

  /**
   * Zentrale Aufloesung: einmal probieren, was angegeben ist. Rueckgabe
   * { source, resolved: 'doi'|'isbn'|'manual', error? }.
   * Ein mehrdeutiger Crossref-Treffer wird in Version 1 als manueller Fall
   * behandelt (Hinweis aus Abschnitt 11 zeigt die Vorschlagsliste im Dialog).
   */
  async function resolve(partial) {
    const src = Object.assign(blankSource(), partial || {});
    src.updated_at = today();
    if (src.doi) {
      try {
        const hit = await resolveDoi(src.doi);
        hit.id = src.id || hit.id;
        return { source: hit, resolved: 'doi' };
      } catch (e) {
        return { source: src, resolved: 'manual', error: e.message };
      }
    }
    if (src.isbn) {
      try {
        const hit = await resolveIsbn(src.isbn);
        hit.id = src.id || hit.id;
        return { source: hit, resolved: 'isbn' };
      } catch (e) {
        return { source: src, resolved: 'manual', error: e.message };
      }
    }
    return { source: src, resolved: 'manual' };
  }

  R.detect = {
    DOI_RE: DOI_RE,
    blankSource: blankSource,
    normAuthors: normAuthors,
    findDois: findDois,
    findIsbns: findIsbns,
    detectFromHtml: detectFromHtml,
    detectFromPdfText: detectFromPdfText,
    resolveDoi: resolveDoi,
    resolveIsbn: resolveIsbn,
    detectFromUrl: detectFromUrl,
    resolve: resolve
  };
})();

