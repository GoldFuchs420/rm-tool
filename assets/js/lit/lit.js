/*
 * Literatur-Feature, Ansicht literature.html (Anforderungsdokument Abschnitte
 * 4-15). Drei Tabs: Quellen, Projekte, Stile — analog zum Dateimanager eine
 * eigene Seite, damit die bestehenden Ansichten unangetastet bleiben.
 *
 * Alle aendernden Aktionen laufen ueber recordAndRender(): Op aufzeichnen
 * (History, Abschnitt 13), Projekt atomar speichern, Konsistenzcheck
 * (Abschnitt 12) und Neuzeichnen. Undo/Redo sind Buttons in der Kopfzeile
 * des Projekt-Tabs.
 *
 * Bewusst so gehalten wie der Rest der Erweiterung: Vanilla JS, IIFE,
 * keine Abhaenigkeiten ausser den eigenen Modulen und RMX.api/util.
 */
(function () {
  'use strict';
  const R = (window.RMXLit = window.RMXLit || {});
  const S = R.store, F = R.format, DT = R.detect, ST = R.styles,
    PR = R.project, HI = R.history, CK = R.check, EX = R.export, VH = R.versions;
  const LT = window.RMXLitT;
  const t = function (key, vars, langOverride) { return LT.t(key, vars, langOverride); };
  /** Hinweis: erscheint nur, wenn der Hinweis-Schalter aktiv ist (Abschnitt 16). */
  const ht = function (key, vars) {
    if (!window.RMXLitHints || !window.RMXLitHints.on()) return '';
    return LT.t(key, vars, hintLang());
  };
  function hintLang() {
    return state.project ? state.project.language : null;
  }

  const state = {
    tab: 'sources',
    sources: [],
    query: '',              // Suchbegriff im Quellen-Tab
    projects: [],
    profiles: [],
    profile: null,
    project: null,          // geoeffnetes Projekt
    consistency: null,      // Ergebnis des Konsistenzchecks
    refStatus: {},          // uuid -> ok | moved | missing
    editorSource: null,     // Quelle im Editor
    styleQuery: '',         // Suchbegriff im Stile-Tab (runde 36)
    expanded: {},           // node_id -> bool (Gliederung auf/zu, runde 29)
  };

  /* ------------------- Oberflaechensprache ------------------- */

  function lang() {
    return (window.RMX && window.RMX.lang) || LT.detectLang();
  }

  /** Sprachwahl im Header — identisches Muster wie im Dateimanager (app.js):
   *  Kuerzel (DE/EN/IT/ES/FR) im Select, der volle Name als Titel, dazu
   *  derselbe Chevron (runde 36). */
  const LANG_CHEV = '<svg xmlns="http://www.w3.org/2000/svg" fill="currentColor" viewBox="0 0 256 256" aria-hidden="true"><path d="M213.66,101.66l-80,80a8,8,0,0,1-11.32,0l-80-80A8,8,0,0,1,53.66,90.34L128,164.69l74.34-74.35a8,8,0,0,1,11.32,11.32Z"/></svg>';
  function renderLangsel() {
    const host = document.getElementById('langsel');
    if (!host) return;
    const langs = (window.RMX && window.RMX.langs) || LT.langs;
    host.innerHTML = '<div class="ark-select rmx-lang"><select id="lang-select" aria-label="Language" title="Language">' +
      langs.map(function (l) {
        return '<option value="' + l[0] + '" title="' + l[1] + '"' + (l[0] === lang() ? ' selected' : '') + '>' + l[0].toUpperCase() + '</option>';
      }).join('') + '</select></div>';
    /* Runde 81: Sprachwahl als Pill-Select - identisch zum Dateimanager. */
    if (window.RMX && RMX.pillSelect) RMX.pillSelect(host.querySelector('#lang-select'));
    host.querySelector('#lang-select').addEventListener('change', function (e) {
      if (window.RMX && window.RMX.setLang) window.RMX.setLang(e.target.value);
      LT.setLang(e.target.value);
      /* Statische Kopfzeilen-Texte (Modul-Buttons, Handbuch-Ueberschriften)
         und die Beschriftung des Hinweis-Schalters mitziehen (runde 33) -
         wie im Dateimanager, der applyI18n nach dem Wechsel aufruft. */
      if (window.RMX && window.RMX.applyI18n) window.RMX.applyI18n();
      if (window.RMXLitHints && window.RMXLitHints.relabel) window.RMXLitHints.relabel();
      render();
    });
  }

  /* ----------------------------- Hilfen ----------------------------- */

  function el(tag, attrs, children) {
    const e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'class') e.className = attrs[k];
      else if (k === 'text') e.textContent = attrs[k];
      else if (k === 'html') e.innerHTML = attrs[k];
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), attrs[k]);
      else e.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  }

  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }

  /* Bekannte Texteditor-Icons (Feather-Stil, 24er-Raster, stroke) fuer
     kompakte Schaltflaechen. ico(name) liefert das SVG-Markup. */
  const ICO_PATHS = {
    edit: 'M12 20h9|M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z',
    trash: 'M3 6h18|M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6|m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2|M10 11v6|M14 11v6',
    download: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4|M7 10l5 5 5-5|M12 15V3',
    upload: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4|M17 8l-5-5-5 5|M12 3v12',
    undo: 'M9 14L4 9l5-5|M20 20v-7a4 4 0 0 0-4-4H4',
    redo: 'M15 14l5-5-5-5|M4 20v-7a4 4 0 0 1 4-4h12',
    plus: 'M12 5v14|M5 12h14',
    search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z|M21 21l-4.35-4.35',
    check: 'M20 6L9 17l-5-5',
    x: 'M18 6L6 18|M6 6l12 12',
    file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z|M14 2v6h6',
    image: 'M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2z|M8.5 11a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z|M21 15l-5-5L5 21',
    quotes: 'M10 11H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v7a3 3 0 0 1-3 3|M19 11h-4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v7a3 3 0 0 1-3 3',
    text: 'M17 6.1H3|M21 12.1H3|M15.9 18.1H3',
    up: 'M18 15L12 9L6 15',
    down: 'M6 9L12 15L18 9',
    rotl: 'M1 4v6h6|M3.51 15a9 9 0 1 0 2.13-9.36L1 10',
    rotr: 'M23 4v6h-6|M20.49 15a9 9 0 1 1-2.12-9.36L23 10',
    pagebreak: '<path d="M4 3h10"/><path d="M4 6h10"/><path d="M4 9h7"/><path d="M3 12h18" stroke-dasharray="2.5 2.5"/><path d="M8 15h10"/><path d="M8 18h10"/><path d="M8 21h7"/><path d="M20.5 6v5"/><path d="M18.5 9l2 2 2-2"/>',
    pdf: '<rect x="4" y="2" width="16" height="20" rx="2"/><text x="12" y="15.5" font-size="7" font-weight="700" text-anchor="middle" fill="currentColor" stroke="none" font-family="inherit">PDF</text>',
    md: '<rect x="2.5" y="5" width="19" height="14" rx="2"/><text x="7.5" y="15.5" font-size="8" font-weight="700" text-anchor="middle" fill="currentColor" stroke="none" font-family="inherit">M</text><path d="M16.5 9v6"/><path d="M14 12.5l2.5 2.5 2.5-2.5"/>',
    tablet: '<rect x="5" y="2" width="14" height="20" rx="2"/><text x="12" y="13.5" font-size="6.5" font-weight="700" text-anchor="middle" fill="currentColor" stroke="none" font-family="inherit">RM</text><circle cx="12" cy="18" r="1" fill="currentColor" stroke="none"/>',
    chev: 'M6 9l6 6 6-6',
    eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z|M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    copy: 'M20 9H11a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-9a2 2 0 0 0-2-2z|M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1',
    move: 'M5 9l-3 3 3 3|M9 5l3-3 3 3|M15 19l-3 3-3-3|M19 9l3 3-3 3|M2 12h20|M12 2v20',
    crop: 'M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6z|M6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6z|M20 4L8.12 15.88|M14.47 14.48L20 20|M8.12 8.12L12 12',
    imgref: '<rect x="3" y="3" width="13" height="13" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="7.5" cy="7.5" r="1.3" fill="currentColor"/><path d="M3.5 13.5l3.5-3.5 3 3 2.5-2.5 3.5 3.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><g transform="translate(11 11) scale(0.55)" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></g>'
  };
  function ico(name, size) {
    const raw = ICO_PATHS[name] || '';
    /* Rohe SVG-Fragmente (z. B. PDF/MD/RM-Schriftzuege) bleiben unangetastet. */
    const paths = raw.indexOf('<') >= 0
      ? raw
      : raw.split('|').map(function (d) {
        return '<path d="' + d + '"/>';
      }).join('');
    return '<svg class="lit-ico" width="' + (size || 14) + '" height="' + (size || 14) + '" viewBox="0 0 24 24" fill="none" ' +
      'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths + '</svg>';
  }

  function toast(msg) {
    const box = document.getElementById('lit-toast');
    if (!box) return;
    const item = el('div', { class: 'lit-toast-item', text: msg });
    box.appendChild(item);
    setTimeout(function () { item.remove(); }, 4000);
  }

  /* ------------------- Fortschrittsanzeige (runde 29) ------------------- */
  /* Ladebalken mit Klartext, WAS gerade gemacht wird - auch fuer Vorgaenge,
     die nicht direkt sichtbar sind (Geraete-Liste laden, Quelle anlegen,
     Export bauen). Mehrere gleichzeitige Vorgaenge zaehlen hoch. */
  let progressDepth = 0;
  function progressShow(key, vars, fallback) {
    const box = document.getElementById('lit-progress');
    if (!box) return;
    progressDepth += 1;
    const lbl = box.querySelector('.lit-progress-label');
    if (lbl) lbl.textContent = t(key, vars, fallback);
    box.hidden = false;
  }
  function progressHide() {
    progressDepth = Math.max(0, progressDepth - 1);
    if (progressDepth === 0) {
      const box = document.getElementById('lit-progress');
      if (box) box.hidden = true;
    }
  }
  async function withProgress(key, vars, fallback, fn) {
    progressShow(key, vars, fallback);
    try { return await fn(); } finally { progressHide(); }
  }

  function sourcesById() {
    const map = {};
    state.sources.forEach(function (s) { map[s.id] = s; });
    return map;
  }

  /** Alle document-/image-UUIDs, die ein Projekt referenziert (4.1/4.2). */
  function collectDocIds(project, kind) {
    const ids = [];
    PR.walkItems(project, function (it) {
      if (it.type === kind && it.ref && ids.indexOf(it.ref) < 0) ids.push(it.ref);
    });
    return ids;
  }

  /* ----------------------------- Laden ----------------------------- */

  async function loadAll() {
    const srcFiles = await S.listDir(S.SRC_DIR);
    state.sources = srcFiles.filter(function (f) { return f.data; }).map(function (f) { return f.data; });
    state.profiles = await ST.loadAll();
    const projDirs = await S.listDir(S.PROJ_DIR);
    const seen = {};
    state.projects = [];
    for (let i = 0; i < projDirs.length; i++) {
      const m = projDirs[i].name.match(/^([^/]+)\/project\.json$/);
      if (!m || seen[m[1]]) continue;
      seen[m[1]] = true;
      state.projects.push(projDirs[i].data);
    }
    state.projects.sort(function (a, b) { return String(b.updated_at || '').localeCompare(String(a.updated_at || '')); });
  }

  async function openProject(id) {
    const p = await S.readFile(S.projectPath(id));
    if (!p) return;
    state.project = p;
    /* Runde 61: aeltere Projekte haben das Register noch nicht. */
    if (!state.project.literature_list) state.project.literature_list = { included_sources: [] };
    state.profile = profileOf(p);
    await refreshStatus();
    runChecks();
    state.tab = 'projects';
    render();
  }

  function profileOf(project) {
    const want = (project.literature_list && project.literature_list.style_profile) || 'apa-7';
    const hit = state.profiles.filter(function (p) { return p.name === want; })[0];
    return hit || state.profiles[0] || ST.getBuiltin('apa-7');
  }

  /** Standard-Zitierstil (runde 31): im Stile-Tab aktivierbar, gilt fuer die
   *  Zitat-Anzeige in den Quellenzeilen. Ohne Wahl gilt der erste gefundene
   *  Profil bzw. APA 7. */
  function defaultProfileName() {
    try { return window.localStorage.getItem('rmx.lit.defaultStyle') || ''; }
    catch (e) { return ''; }
  }
  function setDefaultProfileName(name) {
    try {
      if (name) window.localStorage.setItem('rmx.lit.defaultStyle', name);
      else window.localStorage.removeItem('rmx.lit.defaultStyle');
    } catch (e) { /* private mode */ }
  }
  function defaultProfile() {
    const name = defaultProfileName();
    const hit = name && state.profiles.filter(function (p) { return p.name === name; })[0];
    return hit || state.profiles[0] || ST.getBuiltin('apa-7');
  }

  /** Statuspruefung der Dokument-Referenzen live am Geraet (4.1). */
  async function refreshStatus() {
    const project = state.project;
    if (!project) return;
    const ids = collectDocIds(project, 'document').concat(collectDocIds(project, 'image'));
    if (!ids.length) { state.refStatus = {}; return; }
    const provider = {
      exists: async function (uuid) {
        try { return await deviceHas(uuid); } catch (e) { return false; }
      },
      folderOf: async function (uuid) {
        try { return await folderOf(uuid); } catch (e) { return null; }
      }
    };
    state.refStatus = await PR.checkReferences(project, provider);
  }

  /** uuid -> Pfad (Ordner), aus dem Live-Baum des Geraets. Parallele
   *  Aufrufe teilen sich EINEN Baum-Lauf (In-Flight-Memoization, runde 28):
   *  ohne das liefen beim Oeffnen des Quellen-Editors mehrere Walks
   *  gleichzeitig und der Baum wurde mehrfach hintereinander geladen. */
  async function deviceIndex() {
    if (deviceIndex._c) return deviceIndex._c;
    if (!deviceIndex._p) {
      deviceIndex._p = (async function () {
        const idx = {};
        const items = [];
        async function walk(folderId, path) {
          const entries = await window.RMX.api.listFolder(folderId || '');
          for (let i = 0; i < entries.length; i++) {
            const e = entries[i];
            // The proxy API returns ID / VissibleName / Type ('CollectionType') -
            // see assets/js/api.js rawList() and the file manager (app.js).
            const nm = e.VissibleName || e.name || e.visible_name || '';
            const p = path ? path + '/' + nm : nm;
            if (e.Type === 'CollectionType') {
              await walk(e.ID, p);
            } else if (e.ID) {
              idx[e.ID] = p;
              items.push({ id: e.ID, path: p, name: nm, modified: e.ModifiedClient || '' });
            }
          }
        }
        /* Ladebalken mit Beschreibung (runde 29): der Baum-Lauf ist der
           langsamste Vorgang in der Literatur - sichtbar machen. */
        progressShow('progress_device');
        try { await walk('', ''); }
        finally { progressHide(); }
        deviceIndex._items = items;
        deviceIndex._c = idx;
        return idx;
      })();
      try { return await deviceIndex._p; } finally { deviceIndex._p = null; }
    }
    return deviceIndex._p;
  }

  async function deviceHas(uuid) { return !!(await deviceIndex())[uuid]; }

  /** Servererreichbarkeit (runde 31): kurze Cache-Phase, damit nicht jede
   *  Zeile einen eigenen Fehlversuch startet. Fehlgeschlagene Baum-Laeufe
   *  setzen den Cache nicht - ein spaeterer Versuch bleibt moeglich. */
  const _srvOnline = { at: 0, ok: false };
  async function serverOnline() {
    if (Date.now() - _srvOnline.at < 60000) return _srvOnline.ok;
    try { await deviceIndex(); _srvOnline.ok = true; }
    catch (e) { _srvOnline.ok = false; }
    _srvOnline.at = Date.now();
    return _srvOnline.ok;
  }
  async function folderOf(uuid) {
    const idx = await deviceIndex();
    const p = idx[uuid];
    return p ? p.split('/').slice(0, -1).join('/') || '/' : null;
  }
  function invalidateDeviceIndex() { deviceIndex._c = null; }

  /* ----------------------- Konsistenz + Speichern ----------------------- */

  function runChecks() {
    const project = state.project;
    if (!project) return;
    const known = state.sources.map(function (s) { return s.id; });
    /* Runde 61: Handschriften im Baum referenzieren ihre Literaturquelle
       ebenfalls - Dokument-Items zaehlen als Bezug (uuid -> Quelle). */
    const docSrc = {};
    state.sources.forEach(function (s2) {
      if (s2.pdf_doc_id) docSrc[s2.pdf_doc_id] = s2.id;
      if (s2.abstract_doc_id) docSrc[s2.abstract_doc_id] = s2.id;
    });
    const extraCited = [];
    PR.walkItems(project, function (it2) {
      if (it2.type === 'document' && it2.ref && docSrc[it2.ref] && extraCited.indexOf(docSrc[it2.ref]) < 0) extraCited.push(docSrc[it2.ref]);
    });
    state.consistency = CK.check(project, known, extraCited);
    // Dokument-Status in die Warnungen mischen (Hinweise bei moved, Warnung bei missing)
    const moved = [], missing = [];
    Object.keys(state.refStatus || {}).forEach(function (uuid) {
      if (state.refStatus[uuid] === 'missing') missing.push(uuid);
      if (state.refStatus[uuid] === 'moved') moved.push(uuid);
    });
    if (moved.length) state.consistency.warnings.push({ kind: 'doc_moved', source_id: moved.join(', ') });
    if (missing.length) state.consistency.warnings.push({ kind: 'doc_missing', source_id: missing.join(', ') });
    return state.consistency;
  }

  async function saveProject() {
    try {
      await S.writeFile(S.projectPath(state.project.id), state.project);
      /* Runde 52: jede gespeicherte Aenderung wird zur Version (v1, v2, ...),
         sofern sich der Inhalt gegenueber der letzten Version geaendert hat. */
      if (!state._restoring && VH && typeof VH.capture === 'function') await VH.capture(state.project);
    } catch (e) {
      /* Projekte tragen eingebettete Bilder; bei vollem Storage-Kontingent
         (Resource::kQuotaBytes) wenigstens eine Klartext-Meldung (runde 28). */
      toast(t('img_up_quota'));
    }
  }

  /** Eine aendernde Aktion: Op aufzeichnen, speichern, pruefen, neu zeichnen. */
  async function recordAndRender(op, fields) {
    if (!state.project) return;
    if (HI && typeof HI.record === 'function') await HI.record(state.project, op, fields);
    await saveProject();
    runChecks();
    /* Runde 55: inkrementelles Rendering - Struktur-Aenderungen bauen nur
       die Elementliste des betroffenen Kapitels neu statt des ganzen Tabs
       (der bisherige Neuaufbau liess die Seite beim Hinzufuegen von
       Kapiteln nach oben springen). Umbenennen braucht gar kein
       Neuzeichnen, alles andere faellt auf den ganzen Tab mit gehaltener
       Scrollposition zurueck. */
    let patched = false;
    if (op === 'add_item' || op === 'remove_item' || op === 'move_item') {
      patched = patchNodeList(fields.node_id);
    } else if (op === 'add_node' || op === 'delete_node') {
      patched = patchNodeList(fields.parent_id || PR.ROOT_ID);
    } else if (op === 'move_item_node') {
      /* Runde 61: Kapitelwechsel - beide betroffene Listen neu aufbauen. */
      patchNodeList(fields.from_node_id);
      patchNodeList(fields.to_node_id);
      patched = true;
    } else if (op === 'rename_chapter') {
      patched = true;   /* der neue Titel steckt bereits im Eingabefeld */
    }
    if (!patched) renderKeepScroll();
    refreshHeadBoxes();
  }

  /* Runde 55: Helfer fuer inkrementelles Rendering. Der DOM wird zur
     Quelle der Reihenfolge: Indizes werden erst zur Klick-/Drop-Zeit aus
     der Elementanordnung gelesen, nicht mehr beim Aufbau eingeschlossen -
     damit koennen einzelne Listen und Elemente neu gebaut werden, ohne
     dass Nachbar-Elemente veraltete Indizes behalten. */

  /** Index eines Elements innerhalb seiner Liste aus dem DOM lesen. */
  function domItemIndex(wrap) {
    let n = 0, sib = wrap.previousElementSibling;
    while (sib) { if (sib.classList && sib.classList.contains('lit-item')) n++; sib = sib.previousElementSibling; }
    return n;
  }

  /** Nur die Elementliste eines Kapitels neu aufbauen (true = gelungen). */
  function patchNodeList(nodeId) {
    const q = '[data-lit-node="' + String(nodeId == null ? '' : nodeId).replace(/"/g, '') + '"]';
    const box = document.querySelector(q);
    const node = PR.findNode(state.project, nodeId);
    if (!box || !node) return false;
    let list = null;
    for (let i = 0; i < box.children.length; i++) {
      if (box.children[i].classList && box.children[i].classList.contains('lit-items')) { list = box.children[i]; break; }
    }
    if (!list) return false;
    clear(list);
    node.items.forEach(function (it, i) {
      list.appendChild(renderItem(state.project, node, it, i));
    });
    return true;
  }

  /** Ein einzelnes Element im Baum ersetzen (true = gelungen); Checks und
   *  die Kopf-Boxen laufen fuer kleine Aenderungen gleich mit. */
  function patchItem(node, it) {
    const q = '[data-lit-item="' + String(it.id == null ? '' : it.id).replace(/"/g, '') + '"]';
    const old = document.querySelector(q);
    if (!old || !old.parentNode) return false;
    const fresh = renderItem(state.project, node, it, domItemIndex(old));
    old.parentNode.replaceChild(fresh, old);
    runChecks();
    refreshHeadBoxes();
    return true;
  }

  /** Element anhand seiner ID ersetzen - der Kapitel-Ort wird gesucht. */
  function patchItemById(it) {
    if (!it || !it.id) return false;
    const loc = PR.findItemLocation(state.project, it.id);
    if (!loc) return false;
    return patchItem(loc.node, it);
  }

  /* ----------------------------- Tabs ----------------------------- */

  function render() {
    /* Runde 53: Hinweise-Modus als Body-Klasse - ohne Hinweise icons only. */
    document.body.classList.toggle('hints-on', !!(window.RMXLitHints && window.RMXLitHints.on()));
    /* Untertitel nur bei aktiven Hinweisen zeigen (runde 36); der Text
       selbst steht uebersetzt in der HTML (data-i18n, shared i18n). */
    const sub = document.getElementById('lit-subtitle');
    if (sub) sub.hidden = !(window.RMXLitHints && window.RMXLitHints.on());
    const tabs = document.getElementById('lit-tabs');
    clear(tabs);
    /* Projekte sind das Zentrum (runde 30): eigener Primaer-Tab vorn.
       Quellen und Stile gehoeren zur Verwaltung und sind visuell abgesetzt
       (kleiner, gedämpfter, mit Trennstrich). */
    [['projects', 'tab_projects', 'lit-tab lit-tab--primary']].concat(
      [['sources', 'tab_sources', 'lit-tab lit-tab--sec'], ['styles', 'tab_styles', 'lit-tab lit-tab--sec']]
    ).forEach(function (pair, idx) {
      if (idx === 1) tabs.appendChild(el('span', { class: 'lit-tabsep', 'aria-hidden': 'true' }));
      tabs.appendChild(el('button', {
        class: pair[2] + (state.tab === pair[0] ? ' lit-tab--active' : ''),
        text: t(pair[1]),
        onclick: function () { state.tab = pair[0]; render(); }
      }));
    });
    const body = document.getElementById('lit-body');
    clear(body);
    if (state.tab === 'sources') renderSources(body);
    else if (state.tab === 'projects') renderProjects(body);
    else renderStyles(body);
  }

  /* Runde 55: ganzer Tab-Neuaufbau, aber mit gehaltener Scrollposition
     (Fallback, wenn keine gezielte Teil-Aktualisierung moeglich ist). */
  function renderKeepScroll() {
    const y = window.pageYOffset || 0;
    render();
    requestAnimationFrame(function () { window.scrollTo(0, y); });
  }

  /* Runde 55: Offene-Punkte- und Einstellungen-Box auffrischen, ohne den
     Gliederungsbaum anzufassen; der Auf-/Zuklapp-Zustand der Boxen bleibt
     gespeichert und setzt sich beim Neuaufbau wieder zusammen. */
  function refreshHeadBoxes() {
    const host = document.getElementById('lit-headboxes');
    if (!host) return;
    clear(host);
    host.appendChild(renderIssues());
    host.appendChild(renderSettings());
  }

  /* ============================= Quellen ============================= */

  function renderSources(body) {
    /* Editor-Modus (runde 27): beim Bearbeiten/Anlegen nur den aktuellen
       Eintrag zeigen - Suche, Filter und Liste bleiben ausgeblendet.
       Schliessen (Speichern/Abbrechen) kehrt zur Liste zurueck. */
    if (state.editorSource) {
      const existing = state.sources.some(function (x) { return x.id && x.id === state.editorSource.id; });
      const ed = renderSourceEditor();
      ed.insertBefore(el('h3', { class: 'lit-h3', text: existing ? t('src_edit') : t('src_add') }), ed.firstChild);
      body.appendChild(ed);
      requestAnimationFrame(function () { try { ed.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { /* aeltere Browser */ } });
      return;
    }

    body.appendChild(el('p', { class: 'lit-hint', text: ht('hint_sources') }));
    body.appendChild(el('p', { class: 'lit-hint', text: ht('src_raw_saved') }));

    /* Suche: filtert Titel, Autor:innen, DOI/ISBN/URL, Jahr. */
    const searchWrap = el('div', { class: 'lit-bar lit-searchbar' });
    const search = el('input', { class: 'lit-input lit-input--grow', type: 'search', placeholder: t('search_ph'), value: state.query, 'aria-label': t('search') });
    search.addEventListener('input', function () { state.query = search.value; renderSourceList(); });
    searchWrap.appendChild(search);
    body.appendChild(searchWrap);

    /* Neue Eintraege (runde 31): Die DOI/ISBN/URL-Suche ist in den Editor
       gewandert (ganz oben) - hier bleiben nur die zwei Einstiege, die
       wirklich einen neuen Datensatz erzeugen. */
    const bar = el('div', { class: 'lit-bar' });
    const manualBtn = el('button', { class: 'lit-btn lit-btn--ghost', text: t('src_manual'), onclick: function () { state.editorSource = DT.blankSource(); render(); } });
    const devBtn = el('button', { class: 'lit-btn lit-btn--ghost', text: t('src_from_device'), title: t('src_from_device'), onclick: function () { pickDocument(function (doc) { addDeviceSource(doc.id); }); } });
    bar.appendChild(manualBtn); bar.appendChild(devBtn);
    body.appendChild(bar);

    body.appendChild(el('div', { id: 'lit-source-list' }));
    renderSourceList();
  }

  /** Nur die Quellenliste neu zeichnen (Suche ohne Aufbau des ganzen Tabs). */
  function renderSourceList() {
    const host = document.getElementById('lit-source-list');
    if (!host) return;
    clear(host);
    const q = state.query.trim().toLowerCase();
    let filtered = !q ? state.sources.slice() : state.sources.filter(function (s) {
      const hay = [
        s.title, s.year, s.doi, s.isbn, s.url, s.container_title, s.publisher,
        (s.authors || []).map(function (a) { return a.family + ' ' + a.given; }).join(' ')
      ].filter(Boolean).join(' ').toLowerCase();
      return hay.indexOf(q) >= 0;
    });
    if (!state.sources.length) {
      host.appendChild(el('p', { class: 'lit-empty', text: t('src_empty') }));
    } else if (!filtered.length) {
      host.appendChild(el('p', { class: 'lit-empty', text: t('no_results') }));
    }
    const list = el('div', { class: 'lit-list' });
    filtered.forEach(function (s) { list.appendChild(renderSourceRow(s)); });
    host.appendChild(list);
    host.appendChild(el('p', { class: 'lit-count', text: t('src_count', { n: filtered.length }) }));
  }

  /** Device-Beleg fuer eine Quelle: zugewiesenes Dokument noch vorhanden? */
  async function sourceDeviceState(s) {
    const idx = await deviceIndex();
    if (s.pdf_doc_id) {
      const p = idx[s.pdf_doc_id];
      return { onDevice: !!p, path: p || null, matches: [] };
    }
    const matches = deviceMatches(s, idx);
    return { onDevice: matches.length > 0, path: matches.length ? matches[0].path : null, matches: matches };
  }
  function normTitle(x) {
    return String(x || '').toLowerCase().normalize('NFD').replace(new RegExp('[' + String.fromCharCode(0x300) + '-' + String.fromCharCode(0x36f) + ']', 'g'), '').replace(/[^a-z0-9]+/g, ' ').trim();
  }
  function deviceMatches(s, idx) {
    const nt = normTitle(s.title);
    if (!nt) return [];
    const ndoi = String(s.doi || '').toLowerCase();
    const ndoiN = ndoi.replace(/[^a-z0-9]+/g, '');
    const nisbn = String(s.isbn || '').toLowerCase().replace(/[-\s]/g, '');
    const out = [];
    Object.keys(idx).forEach(function (uuid) {
      const path = idx[uuid];
      const name = path.split('/').pop() || '';
      const nn = normTitle(name.replace(/\.(pdf|epub)$/i, ''));
      const nd = String(name).toLowerCase();
      const hit = (nt.length > 8 && (nn.indexOf(nt) >= 0 || nt.indexOf(nn) >= 0 && nn.length > 8)) ||
        ((ndoiN.length > 7) && nd.replace(/[^a-z0-9]+/g, '').indexOf(ndoiN) >= 0) ||
        (nisbn && nd.replace(/[-\s]/g, '').indexOf(nisbn) >= 0);
      if (hit) out.push({ id: uuid, path: path, name: name });
    });
    return out;
  }
  /** Zuweisungs-Dialog: gefundene Geraet-Dokumente zuweisen / Zuweisung loesen. */
  async function openAssignDialog(s) {
    const dlg = document.getElementById('lit-dialog');
    dlg.className = 'lit-dialog';
    clear(dlg);
    dlg.appendChild(el('h3', { class: 'lit-hero-head', text: t('src_assign') }));
    dlg.appendChild(el('p', { class: 'lit-hint', text: s.title || '' }));
    dlg.appendChild(el('p', { class: 'lit-hint', text: ht('hint_assign') }));
    const box = el('div', { class: 'lit-list' });
    dlg.appendChild(box);
    box.appendChild(el('p', { class: 'lit-hint', text: t('dev_searching') }));
    let matches = [];
    try { matches = deviceMatches(s, await deviceIndex()); } catch (e) { matches = []; }
    clear(box);
    if (s.pdf_doc_id) {
      const idx = await deviceIndex();
      const row = el('div', { class: 'lit-row' });
      row.appendChild(el('span', { class: 'lit-row-main', text: (idx[s.pdf_doc_id] || s.pdf_doc_name || s.pdf_doc_id) + (idx[s.pdf_doc_id] ? '' : ' (' + t('status_missing') + ')') }));
      row.appendChild(el('button', {
        class: 'lit-btn lit-btn--sm lit-btn--danger', html: ico('x') + '<span class="lit-btn-lbl">' + t('src_unassign') + '</span>',
        onclick: function () {
          /* Runde 35: Aenderung landet im Editor-Entwurf - gespeichert wird
             erst ueber "Speichern". */
          const draft = JSON.parse(JSON.stringify(s));
          draft.pdf_doc_id = null; draft.pdf_doc_name = null;
          state.editorSource = draft;
          dlg.close(); render();
        }
      }));
      box.appendChild(row);
    }
    if (!matches.length && !s.pdf_doc_id) {
      box.appendChild(el('p', { class: 'lit-empty', text: t('src_dev_none') }));
    }
    matches.forEach(function (m) {
      const row = el('div', { class: 'lit-row' });
      row.appendChild(el('span', { class: 'lit-row-main', text: m.path }));
      row.appendChild(el('button', {
        class: 'lit-btn lit-btn--sm', html: ico('check') + '<span class="lit-btn-lbl">' + t('src_assign') + '</span>',
        onclick: function () {
          /* Runde 35: Zuweisung landet im Editor-Entwurf - gespeichert wird
             erst ueber "Speichern". */
          const draft = JSON.parse(JSON.stringify(s));
          draft.pdf_doc_id = m.id; draft.pdf_doc_name = m.name;
          state.editorSource = draft;
          dlg.close(); render();
        }
      }));
      box.appendChild(row);
    });
    const bar = el('div', { class: 'lit-bar' });
    bar.appendChild(el('button', { class: 'lit-btn lit-btn--ghost', text: t('src_cancel'), onclick: function () { dlg.close(); } }));
    dlg.appendChild(bar);
    if (typeof dlg.showModal === 'function') dlg.showModal();
  }
  /** In wie vielen Projekten wird diese Quelle zitiert? (Loesch-Sperre) */
  function sourceUsedCount(s) {
    let n = 0;
    state.projects.forEach(function (p) {
      PR.walkItems(p, function (it) { if (it.type === 'citation' && it.source_id === s.id) n++; });
    });
    return n;
  }

  /** Dokument vom Geraet als neue Quelle anlegen: Editor mit Geraete-Bezug. */
  /** Quelle speichern inkl. Meta-Bruecke (runde 29 aus dem Editor-Button
   *  herausgezogen): schreibt die Datei atomar und spiegelt die Literatur-
   *  daten (inkl. lit_id) in die Geraete-Metadaten. */
  async function persistSource(s) {
    if (!s.id) s.id = s.doi || s.isbn || PR.uuid();
    s.updated_at = new Date().toISOString().slice(0, 10);
    await S.writeFile(S.sourcePath(s.id), s);
    const BR = window.RMXLitBridge;
    if (BR && BR.setMeta && (s.pdf_doc_id || s.abstract_doc_id)) {
      const meta = {
        lit_id: s.id,
        title: s.title || null,
        doi: s.doi || null,
        authors: (s.authors || []).map(function (a) { return [a.family, a.given].filter(Boolean).join(' '); }).filter(Boolean).join(', '),
        year: s.year ? String(s.year) : null,
        container_title: s.container_title || null,
        publisher: s.publisher || null
      };
      if (s.pdf_doc_id) await BR.setMeta(s.pdf_doc_id, meta);
      if (s.abstract_doc_id) await BR.setMeta(s.abstract_doc_id, meta);
    }
    return s;
  }

  async function addDeviceSource(uuid) {
    /* Runde 35: der Datensatz wird NICHT mehr sofort angelegt - es entsteht
       ein Entwurf im offenen Editor; gespeichert wird erst ueber den
       "Speichern"-Button (dann inkl. Meta-Bruecke zum Geraet). */
    let name = null;
    try { const idx = await deviceIndex(); name = (idx[uuid] || '').split('/').pop() || null; } catch (e) { name = null; }
    const src = DT.blankSource();
    src.type = 'article';
    src.title = name ? String(name).replace(/\.(pdf|epub)$/i, '') : null;
    src.pdf_doc_id = uuid;
    src.pdf_doc_name = name || uuid;
    state.editorSource = src;
    render();
  }

  /** Eine Quellenzeile (runde 31): alles liegt im Container der Zeile,
   *  ohne Ueberlappungen - oben Titel + Aktionen, darunter die Zitate im
   *  Standard-Stil (In-Text | Literaturverzeichnis), darunter die
   *  Geraete-Box (Titel am oberen Rand, volle Breite) und ganz unten der
   *  klickbare DOI/Link. */
  function renderSourceRow(s) {
    const prof = defaultProfile();
    /* Titel zuerst (runde 33): die Zeile zeigt den Dokumenttitel, nicht
       die Autoren - die stehen im Zitat darunter. */
    const title = s.title || F.shortTitle(s);
    const row = el('div', { class: 'lit-row lit-row--src' });
    const main = el('div', { class: 'lit-row-main' });

    /* Kopf: Titel + Aktionen (Bearbeiten/Loeschen) in einer Zeile. */
    const top = el('div', { class: 'lit-row-top' });
    top.appendChild(el('span', { class: 'lit-row-title', text: title }));
    const actions = el('span', { class: 'lit-row-actions' });
    actions.appendChild(el('button', { class: 'lit-btn lit-btn--sm', html: ico('edit'), title: t('src_edit'), 'aria-label': t('src_edit'), onclick: function () { state.editorSource = JSON.parse(JSON.stringify(s)); render(); } }));
    actions.appendChild(el('button', {
      class: 'lit-btn lit-btn--sm lit-btn--danger', html: ico('trash'), title: t('src_delete'), 'aria-label': t('src_delete'),
      onclick: async function () {
        /* Loeschen nur, wenn die Quelle in keinem Projekt zitiert wird -
           Verweise werden niemals automatisch mitgeloescht (runde 25). */
        const used = sourceUsedCount(s);
        if (used > 0) { toast(t('src_used_in', { n: used })); return; }
        if (!window.confirm(t('confirm_delete'))) return;
        await S.deleteFile(S.sourcePath(s.id));
        await loadAll();
        runChecks();
        render();
      }
    }));
    top.appendChild(actions);
    main.appendChild(top);

    /* Zitate im Standard-Stil: In-Text | Literaturverzeichnis. */
    const cite = el('div', { class: 'lit-row-cite' });
    cite.appendChild(el('span', { class: 'lit-cite-part', text: F.inText(s, prof) }));
    cite.appendChild(el('span', { class: 'lit-cite-sep', text: '|' }));
    cite.appendChild(el('span', { class: 'lit-cite-part', text: F.bibliography(s, prof) }));
    main.appendChild(cite);

    /* Gegenpruefung auf dem Geraet (runde 33): Oben in der Box steht IMMER
       der Titel des Eintrags, darunter die Dokumenttitel auf dem Tablet.
       Vorhanden = braune Outline, blassbrauner Hintergrund; fehlt = rot.
       Zuweisen (Klick) ist nur bei roten Boxen moeglich. */
    const dev = el('button', {
      type: 'button', class: 'lit-devbox',
      onclick: function () { if (dev._missing) openAssignDialog(s); }
    });
    const devTitle = el('span', { class: 'lit-devbox-title', text: title });
    const devBody = el('span', { class: 'lit-devbox-body', text: t('dev_checking') });
    dev.appendChild(devTitle);
    dev.appendChild(devBody);
    sourceDeviceState(s).then(function (st) {
      if (!dev.isConnected) return;
      if (st.onDevice) {
        const names = [];
        if (s.pdf_doc_id) names.push(st.path ? String(st.path).split('/').pop() : (s.pdf_doc_name || s.pdf_doc_id));
        else (st.matches || []).forEach(function (m) { names.push(m.path); });
        devBody.textContent = names.join(', ') || t('src_dev_ok');
        dev.classList.add('lit-devbox--ok');
        dev.title = title; dev.setAttribute('aria-label', title);
      } else {
        devBody.textContent = t('src_dev_missing');
        dev._missing = true;
        dev.classList.add('lit-devbox--miss');
        dev.title = t('src_assign'); dev.setAttribute('aria-label', t('src_assign'));
      }
    }).catch(function () {
      if (!dev.isConnected) return;
      devBody.textContent = t('dev_offline');
      dev.classList.add('lit-devbox--off');
    });
    main.appendChild(dev);

    /* DOI/Link klickbar, ganz unten (runde 31): braun, fett, unterstrichen,
       Pfeil wie in der Serverliste - kein Kopieren. */
    const href = s.doi ? 'https://doi.org/' + s.doi : (s.url || null);
    if (href) {
      const link = el('a', { class: 'lit-srclink', href: href, target: '_blank', rel: 'noopener', title: href });
      link.appendChild(el('span', { class: 'lit-srclink-text', text: s.doi ? 'DOI: ' + s.doi : s.url }));
      link.appendChild(el('span', { class: 'lit-linkarrow', text: '\u2197', 'aria-hidden': 'true' }));
      main.appendChild(link);
    }

    row.appendChild(main);
    return row;
  }
  R.normTitle = normTitle;
  R.deviceMatches = deviceMatches;

  /** DOI/ISBN/URL erkennen und die Metadaten in den Editor uebernehmen. */
  /* Live-Vorschläge: freie Titelsuche über die Crossref-API (DOI/ISBN/URL
     werden weiterhin direkt aufgelöst). */
  let suggestTimer = null, suggestAbort = null;
  function wireSuggestions(input, box) {
    input.addEventListener('input', function () {
      const q = input.value.trim();
      if (suggestTimer) clearTimeout(suggestTimer);
      if (suggestAbort) { try { suggestAbort.abort(); } catch (e) { /* ignorieren */ } suggestAbort = null; }
      if (q.length < 3 || /^https?:\/\//i.test(q) || DT.findDois(q).length || DT.findIsbns(q).length) { box.style.display = 'none'; return; }
      suggestTimer = setTimeout(function () { runSuggestions(q, box, input); }, 450);
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); box.style.display = 'none'; fetchMetadata(input.value); }
    });
  }

  async function runSuggestions(q, box, input) {
    box.innerHTML = '';
    box.style.display = '';
    box.appendChild(el('p', { class: 'lit-suggest-sub', text: t('src_suggest_searching') }));
    try {
      suggestAbort = new AbortController();
      const items = await crossrefQuery(q, suggestAbort.signal);
      box.innerHTML = '';
      if (!items.length) { box.appendChild(el('p', { class: 'lit-suggest-sub', text: t('no_results') })); return; }
      items.forEach(function (it) {
        const title = (it.title && it.title[0]) || it.DOI;
        const authors = (it.author || []).slice(0, 3).map(function (a) { return a.family || a.given || ''; }).filter(Boolean).join(', ');
        const year = it.issued && it.issued['date-parts'] && it.issued['date-parts'][0] && it.issued['date-parts'][0][0];
        const sub = [authors, year, (it['container-title'] || [])[0]].filter(Boolean).join(' · ');
        const item = el('button', { type: 'button', class: 'lit-suggest-item' });
        item.appendChild(el('span', { class: 'lit-suggest-title', text: title }));
        if (sub) item.appendChild(el('span', { class: 'lit-suggest-sub', text: sub }));
        item.addEventListener('click', async function () {
          box.style.display = 'none';
          input.value = it.DOI;
          toast(t('det_doi_found', { doi: it.DOI }));
          try {
            state.editorSource = await DT.resolveDoi(it.DOI);
          } catch (err) {
            state.editorSource = DT.blankSource();
            state.editorSource.title = title;
            state.editorSource.doi = it.DOI;
          }
          render();
        });
        box.appendChild(item);
      });
    } catch (e) {
      box.innerHTML = '';
      box.style.display = 'none';
    }
  }

  /** Crossref-Bibliografiesuche (Titel, Autor:innen, ...). */
  async function crossrefQuery(q, signal) {
    const url = 'https://api.crossref.org/works?rows=6&select=DOI,title,author,issued,container-title&query.bibliographic=' + encodeURIComponent(q);
    const res = await fetch(url, { signal: signal, headers: { Accept: 'application/json' } });
    const data = await res.json();
    return (data && data.message && data.message.items) || [];
  }

  async function fetchMetadata(input) {
    const value = String(input || '').trim();
    if (!value) return;
    toast(t('det_fetching'));
    try {
      let source;
      if (/^https?:\/\//i.test(value)) {
        source = await DT.detectFromUrl(value);
      } else {
        const dois = DT.findDois(value);
        const isbns = DT.findIsbns(value);
        if (dois.length) {
          toast(t('det_doi_found', { doi: dois[0] }));
          source = await DT.resolveDoi(dois[0]);
        } else if (isbns.length) {
          toast(t('det_isbn_found', { isbn: isbns[0] }));
          source = await DT.resolveIsbn(isbns[0]);
        } else {
          toast(t('det_no_match'));
          return;
        }
      }
      if (source) {
        state.editorSource = source;
        render();
      } else {
        toast(t('det_no_match'));
      }
    } catch (e) {
      toast(t('det_no_match'));
    }
  }

  function renderSourceEditor() {
    const s = state.editorSource;
    const box = el('div', { class: 'lit-editor' });

    /* DOI/ISBN/URL-Suche ganz oben (runde 31): Metadaten werden hier
       geladen und direkt in die Felder uebernommen - die Liste selbst
       bleibt frei von Such-Eingaben. */
    const metaBox = el('div', { class: 'lit-metafetch' });
    metaBox.appendChild(el('span', { class: 'lit-field-label', text: t('src_search_ph') }));
    const metaRow = el('div', { class: 'lit-bar' });
    const metaInput = el('input', { class: 'lit-input lit-input--grow', placeholder: t('src_search_ph'), 'aria-label': t('src_search_ph') });
    metaRow.appendChild(metaInput);
    metaRow.appendChild(el('button', { class: 'lit-btn', text: t('src_fetch'), onclick: function () { fetchMetadata(metaInput.value); } }));
    metaBox.appendChild(metaRow);
    const suggestBox = el('div', { class: 'lit-suggest' });
    suggestBox.setAttribute('style', 'display:none');
    metaBox.appendChild(suggestBox);
    wireSuggestions(metaInput, suggestBox);
    box.appendChild(metaBox);

    const field = function (labelKey, key, ph) {
      const wrap = el('label', { class: 'lit-field' });
      wrap.appendChild(el('span', { class: 'lit-field-label', text: t(labelKey) }));
      const inp = el('input', { class: 'lit-input', value: s[key] == null ? '' : s[key] });
      inp.addEventListener('input', function () { s[key] = inp.value || null; });
      if (ph) inp.setAttribute('placeholder', ph);
      wrap.appendChild(inp);
      return wrap;
    };
    const authorsWrap = el('label', { class: 'lit-field' });
    authorsWrap.appendChild(el('span', { class: 'lit-field-label', text: t('src_authors') }));
    const authorsInp = el('textarea', { class: 'lit-input lit-input--area', placeholder: t('src_authors_ph'), rows: '3' });
    authorsInp.value = (s.authors || []).map(function (a) { return a.family + ', ' + (a.given || ''); }).join('\n');
    authorsInp.addEventListener('input', function () { s.authors = DT.normAuthors(authorsInp.value.split('\n')); });
    authorsWrap.appendChild(authorsInp);

    /* Aus-/einklappbare Abschnitte (runde 27, mobile-freundlich): die
       Basisdaten stehen offen, alles Seltenere ist zugeklappt. Die Outline
       zeigt den Zustand (runde 28): braun = Felder belegt, grau = leer. */
    const anyOf = function (keys) { return keys.some(function (k) { return s[k] != null && String(s[k]) !== ''; }); };
    const fold = function (titleKey, open, filled) {
      const d = el('details', { class: 'lit-fold' + (filled ? ' lit-fold--filled' : '') });
      if (open) d.setAttribute('open', 'open');
      d.appendChild(el('summary', { text: t(titleKey) }));
      return d;
    };

    const basic = fold('sec_basic', true,
      anyOf(['title', 'year', 'container_title', 'publisher']) || (s.authors || []).length > 0);
    basic.appendChild(authorsWrap);
    basic.appendChild(field('src_title', 'title'));
    basic.appendChild(field('src_year', 'year'));
    basic.appendChild(field('src_container', 'container_title'));
    basic.appendChild(field('src_publisher', 'publisher'));
    box.appendChild(basic);

    const grid = el('div', { class: 'lit-grid' });
    grid.appendChild(field('src_volume', 'volume'));
    grid.appendChild(field('src_issue', 'issue'));
    grid.appendChild(field('src_pages', 'pages'));
    grid.appendChild(field('src_doi', 'doi'));
    grid.appendChild(field('src_isbn', 'isbn'));
    grid.appendChild(field('src_url', 'url'));
    box.appendChild(fold('sec_details', false, anyOf(['volume', 'issue', 'pages', 'doi', 'isbn', 'url']))).appendChild(grid);

    /* Geraete-Dokumente (runde 33): nur noch zwei Sektionen - Vollversion
       und Abstract, je genau ein Dokument. "Weitere Dokumente" gibt es
       nicht mehr; ein Zuweisungsplatz pro Rolle reicht aus. Fehlende
       Dateien sind direkt ersichtlich (Hinweis "fehlt" hinter dem Namen). */
    const applyDoc = function (kind, id) {
      deviceIndex().then(function (idx) {
        const name = idx[id] ? String(idx[id]).split('/').pop() : id;
        if (kind === 'abstract') { s.abstract_doc_id = id; s.abstract_doc_name = name; }
        else { s.pdf_doc_id = id; s.pdf_doc_name = name; }
        render();
      });
    };
    const unassignDoc = function (kind) {
      if (kind === 'full') { s.pdf_doc_id = null; s.pdf_doc_name = null; }
      else { s.abstract_doc_id = null; s.abstract_doc_name = null; }
      render();
    };
    const docSection = function (titleKey, kind) {
      /* Jede Dokument-Rolle ist ein eigener Abschnitt, der nur bei
         vorhandener Zuweisung aufgeklappt startet. */
      const assigned = !!(kind === 'full' ? s.pdf_doc_id : s.abstract_doc_id);
      /* Outline zeigt den Zustand (runde 28): braun = Dokument zugewiesen,
         grau = leer (CSS-Klassen .lit-sec--filled / default). */
      const sec = el('details', { class: 'lit-sec' + (assigned ? ' lit-sec--filled' : '') });
      if (assigned) sec.setAttribute('open', 'open');
      sec.appendChild(el('summary', { class: 'lit-sec-title', text: t(titleKey) }));
      const list = el('div', { class: 'lit-list lit-devlist' });
      list.appendChild(el('p', { class: 'lit-hint', text: t('dev_searching') }));
      const bar = el('div', { class: 'lit-bar' });
      bar.appendChild(el('button', {
        class: 'lit-btn lit-btn--sm', html: ico('search') + '<span class="lit-btn-lbl">' + t('src_pick_doc') + '</span>',
        title: t('pick_doc'), 'aria-label': t('pick_doc'),
        onclick: function () { pickDocument(function (doc) { applyDoc(kind, doc.id); }); }
      }));
      sec.appendChild(list);
      sec.appendChild(bar);
      (async function () {
        /* Ohne Serververbindung (runde 31): klar sagen, dass Zuweisung und
           Gegenpruefung gerade nicht moeglich sind - Bearbeiten bleibt
           trotzdem voll nutzbar. */
        let idx = {};
        let offline = !(await serverOnline());
        if (!offline) { try { idx = await deviceIndex(); } catch (e) { offline = true; } }
        const cur = kind === 'full' ? s.pdf_doc_id : kind === 'abstract' ? s.abstract_doc_id : null;
        const curName = kind === 'full' ? s.pdf_doc_name : kind === 'abstract' ? s.abstract_doc_name : null;
        clear(list);
        if (offline && !cur) {
          list.appendChild(el('p', { class: 'lit-hint', text: t('dev_offline') }));
          return;
        }
        const rows = cur ? [{ id: cur, name: curName }] : [];
        rows.forEach(function (r) {
          const missing = !idx[r.id];
          const row = el('div', { class: 'lit-row lit-row--tight' });
          row.appendChild(el('span', { class: 'lit-row-main', text: (idx[r.id] ? String(idx[r.id]).split('/').pop() : (r.name || r.id)) + (missing ? ' (' + t('status_missing') + ')' : '') }));
          row.appendChild(el('button', {
            class: 'lit-btn lit-btn--sm lit-btn--danger', html: ico('x'),
            title: t('src_unassign'), 'aria-label': t('src_unassign'),
            onclick: function () { unassignDoc(kind); }
          }));
          list.appendChild(row);
        });
        if (!rows.length) list.appendChild(el('p', { class: 'lit-empty', text: t('src_dev_none') }));
        /* Vorschlaege passend zu Titel/DOI/ISBN. */
        let matches = [];
          try { matches = deviceMatches(s, idx); } catch (e2) { matches = []; }
          matches.filter(function (m) { return m.id !== cur; }).forEach(function (m) {
            const row = el('div', { class: 'lit-row lit-row--tight' });
            row.appendChild(el('span', { class: 'lit-row-main', text: m.path }));
            row.appendChild(el('button', {
              class: 'lit-btn lit-btn--sm', html: ico('check'),
              title: t('src_assign'), 'aria-label': t('src_assign'),
              onclick: function () { applyDoc(kind, m.id); }
            }));
            list.appendChild(row);
          });
      })();
      return sec;
    };
    box.appendChild(docSection('sec_full', 'full'));
    box.appendChild(docSection('sec_abstract', 'abstract'));

    const actions = el('div', { class: 'lit-bar' });
    actions.appendChild(el('button', {
      class: 'lit-btn', text: t('src_save'),
      onclick: async function () {
        await persistSource(s);
        state.editorSource = null;
        await loadAll();
        runChecks();
        toast(t('source_saved'));
        render();
      }
    }));
    actions.appendChild(el('button', { class: 'lit-btn lit-btn--ghost', text: t('src_cancel'), onclick: function () { state.editorSource = null; render(); } }));
    box.appendChild(actions);
    return box;
  }

  /* ============================= Projekte ============================= */

  /* Buch-Symbol (Phosphor-Stil, wie die uebrigen Icons der Erweiterung). */
  const BOOK_SVG = '<svg aria-hidden="true" width="28" height="28" viewBox="0 0 256 256" fill="currentColor">' +
    '<path d="M232,208V64a8,8,0,0,0-8-8H160a32,32,0,0,0-32,32,32,32,0,0,0-32-32H32a8,8,0,0,0-8,8V208a8,8,0,0,0,8,8H120a8,8,0,0,0,8-8V96a16,16,0,0,1,32,0V208a8,8,0,0,0,8,8h56A8,8,0,0,0,232,208Z"/>' +
    '</svg>';

  function renderProjects(body) {
    if (!state.project) return renderProjectList(body);
    renderProjectView(body);
  }

  /** Neues Projekt beginnt IMMER mit dem Titel (eigener Titel-Schritt). */
  function newProjectDialog() {
    const dlg = document.getElementById('lit-dialog');
    dlg.className = 'lit-dialog';
    clear(dlg);
    const hero = el('div', { class: 'lit-hero' });
    hero.appendChild(el('div', { class: 'lit-hero-ico', html: BOOK_SVG }));
    hero.appendChild(el('h3', { class: 'lit-hero-head', text: t('proj_new') }));
    hero.appendChild(el('p', { class: 'lit-hero-sub', text: t('hint_title') }));
    const inp = el('input', { class: 'lit-input lit-hero-input', placeholder: t('proj_title'), 'aria-label': t('proj_title') });
    hero.appendChild(inp);
    const err = el('p', { class: 'lit-check lit-check--err', style: 'display:none' });
    hero.appendChild(err);
    dlg.appendChild(hero);
    const actions = el('div', { class: 'lit-bar lit-bar--center' });
    actions.appendChild(el('button', { class: 'lit-btn lit-btn--ghost', text: t('src_cancel'), onclick: function () { dlg.close(); } }));
    const create = async function () {
      const title = inp.value.trim();
      if (!title) {
        err.textContent = t('proj_title') + ' \u2026';
        err.style.display = 'block';
        inp.focus();
        return;
      }
      const p = PR.newProject(title);
      p.titlepage.fields.title = title;
      await S.writeFile(S.projectPath(p.id), p);
      dlg.close();
      await loadAll();
      openProject(p.id);
    };
    actions.appendChild(el('button', { class: 'lit-btn lit-btn--primary', text: t('src_save'), onclick: create }));
    dlg.appendChild(actions);
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') create(); });
    dlg.showModal();
    inp.focus();
  }

  function renderProjectList(body) {
    body.appendChild(el('p', { class: 'lit-hint', text: ht('hint_projects') }));
    const bar = el('div', { class: 'lit-bar' });
    bar.appendChild(el('button', { class: 'lit-btn lit-btn--primary', text: t('proj_new'), onclick: function () { newProjectDialog(); } }));
    body.appendChild(bar);
    const list = el('div', { class: 'lit-list' });
    if (!state.projects.length) list.appendChild(el('p', { class: 'lit-empty', text: t('proj_empty') }));
    state.projects.forEach(function (p) {
      const row = el('div', { class: 'lit-row' });
      row.appendChild(el('span', { class: 'lit-row-main', text: p.title }));
      row.appendChild(el('span', { class: 'lit-row-sub', text: p.updated_at || '' }));
      const actions = el('span', { class: 'lit-row-actions' });
      actions.appendChild(el('button', { class: 'lit-btn lit-btn--sm lit-btn--ico lit-btn--round', title: t('proj_open'), 'aria-label': t('proj_open'), html: ico('edit'), onclick: function () { openProject(p.id); } }));
      /* Runde 53: Export/RM auch in der Projektliste (icons, ohne Hinweise ohne Text). */
      actions.appendChild(el('button', { class: 'lit-btn lit-btn--sm lit-btn--ico lit-btn--round', title: t('export_md'), 'aria-label': t('export_md'), html: ico('md'), onclick: function () {
        const md = EX.toMarkdown(p, state.sources, profileOf(p));
        downloadBlob(new Blob([md], { type: 'text/markdown' }), safeName(p.title) + '.md');
        toast(t('export_done'));
      } }));
      actions.appendChild(el('button', { class: 'lit-btn lit-btn--sm lit-btn--ico lit-btn--round', title: t('export_pdf'), 'aria-label': t('export_pdf'), html: ico('pdf'), onclick: async function () {
        try {
          const res = await EX.toPdf(p, state.sources, profileOf(p), {
            consistency: CK.check(p, state.sources.map(function (s) { return s.id; })),
            loadDocumentPdf: function (uuid) { return window.RMX.api.download(uuid, 'pdf'); }
          });
          downloadBlob(res.blob, safeName(p.title) + '.pdf');
          toast(t('export_done'));
        } catch (e) { toast(t('export_failed', { msg: (e && e.message) ? e.message : String(e) })); }
      } }));
      actions.appendChild(el('button', { class: 'lit-btn lit-btn--sm lit-btn--ico lit-btn--round', title: t('export_rm'), 'aria-label': t('export_rm'), html: ico('tablet'), onclick: async function () {
        if (document.body.classList.contains('rmx-nosrv')) { toast(t('lit_no_server')); return; }
        try {
          const res = await EX.toPdf(p, state.sources, profileOf(p), {
            consistency: CK.check(p, state.sources.map(function (s) { return s.id; })),
            loadDocumentPdf: function (uuid) { return window.RMX.api.download(uuid, 'pdf'); }
          });
          const file = new File([res.blob], safeName(p.title) + '.pdf', { type: 'application/pdf' });
          await window.RMX.api.upload(file, 'root', null);
          toast(t('export_rm_ok'));
        } catch (e) { toast(t('export_failed', { msg: (e && e.message) ? e.message : String(e) })); }
      } }));
      actions.appendChild(el('button', {
        class: 'lit-btn lit-btn--sm lit-btn--danger lit-btn--ico lit-btn--round', title: t('proj_delete'), 'aria-label': t('proj_delete'), html: ico('trash'),
        onclick: async function () {
          if (!window.confirm(t('confirm_delete'))) return;
          await S.deleteFile(S.projectPath(p.id));
          await S.deleteFile(S.historyPath(p.id));
          await loadAll();
          render();
        }
      }));
      row.appendChild(actions);
      list.appendChild(row);
    });
    body.appendChild(list);
  }

  function renderProjectView(body) {
    const p = state.project;
    applyBaseFont(p); /* Runde 61: normale Schriftgroesse */

    /* Runde 47: Titel-First ohne Label und ohne Chips. Der Titel oben ist
       der Master: Aenderungen laufen in die Projektliste, die Titelseite
       (Export-PDF und Vorschau) und automatisch nach kurzer Pause durch. */
    const hero = el('div', { class: 'lit-hero lit-hero--view' });
    const titleInp = el('input', { class: 'lit-input lit-hero-input', value: p.title, 'aria-label': t('proj_title'), title: t('proj_title') });
    titleInp.setAttribute('data-lit-hero-title', '1');
    const applyTitle = function (raw) {
      const v = String(raw == null ? '' : raw).trim();
      if (!v || v === p.title) return;
      p.title = v;
      if (p.titlepage && p.titlepage.fields) p.titlepage.fields.title = v;
      const rowp = state.projects.filter(function (x) { return x.id === p.id; })[0];
      if (rowp) rowp.title = v;
      saveProject();
      render();
    };
    let titleTimer = null;
    titleInp.addEventListener('input', function () {
      /* Runde 47: nach wenigen Sekunden Pause automatisch uebernehmen. */
      if (titleTimer) window.clearTimeout(titleTimer);
      titleTimer = window.setTimeout(function () {
        titleTimer = null;
        const inp = document.querySelector('[data-lit-hero-title]');
        if (!inp) return;
        const pos = inp.selectionStart;
        applyTitle(inp.value);
        /* Fokus und Cursorstelle halten, damit weitgetippt werden kann. */
        const again = document.querySelector('[data-lit-hero-title]');
        if (again && document.activeElement !== again) {
          again.focus();
          try { again.setSelectionRange(pos, pos); } catch (e) { /* aeltere Browser */ }
        }
      }, 2000);
    });
    titleInp.addEventListener('change', function () {
      if (titleTimer) { window.clearTimeout(titleTimer); titleTimer = null; }
      applyTitle(titleInp.value);
    });
    hero.appendChild(titleInp);
    /* Runde 60: kein globaler Bearbeiten-Modus mehr - es gibt eine
       Ansicht, in der alles direkt bearbeitet wird (Kopfzeilen, Stift,
       Dialoge). */
    /* ... und Import/Upload rechts unten (bisher Export-Leiste unten). */
    const foot = el('div', { class: 'lit-hero-foot' });
    foot.appendChild(el('button', {
      class: 'lit-btn', html: ico('md') + '<span class="lit-btn-lbl">' + t('export_md') + '</span>',
      onclick: function () {
        if (blockOnError()) return;
        const md = EX.toMarkdown(p, state.sources, state.profile);
        downloadBlob(new Blob([md], { type: 'text/markdown' }), safeName(p.title) + '.md');
        toast(t('export_done'));
      }
    }));
    foot.appendChild(el('button', {
      class: 'lit-btn', html: ico('pdf') + '<span class="lit-btn-lbl">' + t('export_pdf') + '</span>',
      onclick: async function () {
        if (blockOnError()) return;
        try {
          const res = await withProgress('export_started', null, null, function () {
            return EX.toPdf(p, state.sources, state.profile, {
              consistency: state.consistency,
              loadDocumentPdf: function (uuid) { return window.RMX.api.download(uuid, 'pdf'); }
            });
          });
          downloadBlob(res.blob, safeName(p.title) + '.pdf');
          toast(t('export_done'));
        } catch (e) {
          toast(t('export_failed', { msg: (e && e.message) ? e.message : String(e) }));
        }
      }
    }));
    foot.appendChild(el('button', {
      class: 'lit-btn', html: ico('tablet') + '<span class="lit-btn-lbl">' + t('export_rm') + '</span>',
      onclick: async function () {
        if (blockOnError()) return;
        if (document.body.classList.contains('rmx-nosrv')) { toast(t('lit_no_server')); return; }
        try {
          const res = await withProgress('export_started', null, null, function () {
            return EX.toPdf(p, state.sources, state.profile, {
              consistency: state.consistency,
              loadDocumentPdf: function (uuid) { return window.RMX.api.download(uuid, 'pdf'); }
            });
          });
          const file = new File([res.blob], safeName(p.title) + '.pdf', { type: 'application/pdf' });
          await window.RMX.api.upload(file, 'root', null);
          toast(t('export_rm_ok'));
        } catch (e) {
          toast(t('export_failed', { msg: (e && e.message) ? e.message : String(e) }));
        }
      }
    }));
    hero.appendChild(foot);
    body.appendChild(hero);

    /* Runde 46: Zurueck zu den Projekten ganz oben; Rueckgaengig und
       Wiederholen als echte Buttons in der eigenen Zeile. */
    const backRow = el('div', { class: 'lit-bar' });
    backRow.appendChild(el('button', { class: 'lit-btn lit-btn--ghost', text: '\u2190 ' + t('tab_projects'), onclick: function () { state.project = null; render(); } }));
    body.appendChild(backRow);

    const head = el('div', { class: 'lit-bar' });
    head.appendChild(el('span', { class: 'lit-flex' }));
    head.appendChild(el('button', { class: 'lit-btn lit-btn--ico', html: ico('undo') + '<span class="lit-btn-lbl">' + t('undo') + '</span>', 'aria-label': t('undo'), onclick: async function () { if (HI && HI.undo) await HI.undo(p); await saveProject(); runChecks(); renderKeepScroll(); } }));
    head.appendChild(el('button', { class: 'lit-btn lit-btn--ico', html: ico('redo') + '<span class="lit-btn-lbl">' + t('redo') + '</span>', 'aria-label': t('redo'), onclick: async function () { if (HI && HI.redo) await HI.redo(p); await saveProject(); runChecks(); renderKeepScroll(); } }));
    body.appendChild(head);

    /* Runde 45: Fehler und Hinweise leben in der Offene-Punkte-Box,
     Projekteinstellungen sind ein gleich aussehender Expander daneben. */
    /* Runde 55: eigener Host, damit Punkte und Einstellungen inkrementell
       aufgefrischt werden koennen, ohne den Gliederungsbaum neu zu bauen. */
    const headBoxes = el('div', { id: 'lit-headboxes' });
    headBoxes.appendChild(renderIssues());
    headBoxes.appendChild(renderSettings());
    body.appendChild(headBoxes);
    /* Vorschau (runde 31): Titelblatt und Gliederung stehen vor dem Text,
       das fertige Quellenverzeichnis hinter der Literaturliste - wie im
       spaeteren Export. */
    /* Runde 60: ein Modus - Titelblatt, Gliederung und Verzeichnisse wie
       im Export stehen immer da, dazu alle Bearbeitungs-Container. */
    body.appendChild(renderTitlePagePreview(p));
    body.appendChild(renderTocPreview(p));
    body.appendChild(renderOutline());
    body.appendChild(renderLitList());
    body.appendChild(renderBibliographyPreview(p));
    /* Bildverweise, Zitatverweise (je Zeile Stift/Papierkorb) und
       Versionshistorie; renderVersions laedt asynchron. */
    body.appendChild(renderImgRefs());
    body.appendChild(renderQuoteRefs());
    renderVersions().then(function (vb) { if (vb) body.appendChild(vb); });
  }

  /* Papier-Ansichten der Vorschau (runde 31): weisser Grund als Kontrast,
     nur fuer das Dokument - Titelseite, Gliederung und Quellenverzeichnis
     zeigen, was der Export spaeter erzeugt. */
  function renderTitlePagePreview(p) {
    const tp = p.titlepage && p.titlepage.fields ? p.titlepage.fields : {};
    const page = el('div', { class: 'lit-paper lit-paper--title' });
    /* Runde 48: Titel mittig mit viel Raum, darunter unter einem
       Trennstrich die Angaben als Untertitel-Block (wie im Export). */
    page.appendChild(el('div', { class: 'lit-paper-title', text: tp.title || p.title }));
    page.appendChild(el('div', { class: 'lit-paper-rule', 'aria-hidden': 'true' }));
    const sub = el('div', { class: 'lit-paper-sub' });
    if (tp.author) sub.appendChild(el('p', { class: 'lit-paper-line lit-paper-line--lead', text: tp.author }));
    ['course', 'advisor', 'date'].forEach(function (k) {
      if (tp[k]) sub.appendChild(el('p', { class: 'lit-paper-line', text: tp[k] }));
    });
    page.appendChild(sub);
    return page;
  }
  /** Kapitel in Baum-Reihenfolge (ueber die subchapter-Verweise). */
  function tocEntries(p) {
    const out = [];
    const visit = function (nodeId, depth) {
      const node = PR.findNode(p, nodeId);
      if (!node) return;
      (node.items || []).forEach(function (it) {
        if (it.type !== 'subchapter' || !it.ref) return;
        const child = PR.findNode(p, it.ref);
        if (!child) return;
        out.push({ title: child.title || '', level: depth });
        visit(it.ref, depth + 1);
      });
    };
    visit(PR.ROOT_ID, 1);
    return out;
  }
  function renderTocPreview(p) {
    const page = el('div', { class: 'lit-paper' });
    page.appendChild(el('h3', { class: 'lit-h3', text: t('toc_title') }));
    const entries = tocEntries(p);
    if (!entries.length) {
      page.appendChild(el('p', { class: 'lit-empty', text: t('no_results') }));
      return page;
    }
    entries.forEach(function (e) {
      page.appendChild(el('p', { class: 'lit-toc-row', style: 'padding-left:' + ((e.level - 1) * 16) + 'px', text: e.title }));
    });
    return page;
  }
  function renderBibliographyPreview(p) {
    const byId = sourcesById();
    const included = ((p.literature_list && p.literature_list.included_sources) || [])
      .map(function (id) { return byId[id]; }).filter(Boolean);
    if (!included.length) return el('div', {});
    const page = el('div', { class: 'lit-paper' });
    page.appendChild(el('h3', { class: 'lit-h3', text: t('bib_title') }));
    const entries = F.bibliographyList(included, state.profile || defaultProfile(), {
      sort: p.literature_list.manual_order ? 'manual' : 'alpha',
      manual_order: p.literature_list.manual_order,
      enumeration_style: p.enumeration_style
    });
    entries.forEach(function (e) {
      page.appendChild(el('p', { class: 'lit-bib-row', text: e.label + ' ' + e.text }));
    });
    return page;
  }

  /* Offene Punkte (runde 29/45): WELCHE Daten fehlen WO - Konsistenz-
     Fehler und -Hinweise, fehlende Metafelder je zitaus Quelle und
     fehlende Geraete-Dokumente beim Namen genannt, alles in EINEM
     Expander, damit keine zweite, teils leere Box uebrig bleibt.
     Der Export ist trotzdem moeglich (Platzhalter + Hinweis). */
  /* Runde 47: Box-Zustaende pro Projekt merken (letzter Zustand gewinnt).
     Bewusst im localStorage statt im Projekt: Undo/Redo soll die
     Ansichtszustaende nicht mit zuruecksetzen. */
  function boxesState() {
    const p = state.project;
    if (!p || !p.id) return {};
    try { return JSON.parse(window.localStorage.getItem('rmx.lit.boxes.' + p.id) || '{}') || {}; }
    catch (e) { return {}; }
  }
  function setBoxState(name, open) {
    const p = state.project;
    if (!p || !p.id) return;
    const s = boxesState();
    s[name] = !!open;
    try { window.localStorage.setItem('rmx.lit.boxes.' + p.id, JSON.stringify(s)); } catch (e) { /* egal */ }
  }

  function renderIssues() {
    const p = state.project;
    const items = [];
    /* Runde 45: Konsistenz-Fehler und -Hinweise oben in derselben Box. */
    const c = state.consistency;
    if (c) {
      c.errors.forEach(function (e) {
        items.push({ cls: 'err', text: t(e.kind === 'source_missing' ? 'ck_error_missing' : 'ck_error_cited', { ids: e.source_id }) });
      });
      c.warnings.forEach(function (w) {
        const key = w.kind === 'listed_not_cited' ? 'ck_warn_listed'
          : w.kind === 'doc_missing' ? 'ck_warn_doc_missing'
            : w.kind === 'doc_moved' ? 'ck_warn_doc_moved' : 'ck_warn_listed';
        items.push({ cls: 'warn', text: t(key, { ids: w.source_id }) });
      });
    }
    /* Zitierte Quellen einsammeln (Runde 56: ueber collectCitations, damit
       auch Quellen aus Zitatverweisen und die aus Bildverweisen geerbten
       Dokument-Quellen geprueft werden) + Literaturliste. */
    const cited = {};
    PR.collectCitations(p).forEach(function (sid) { cited[sid] = true; });
    /* Runde 61: Handschriften im Baum zaehlen ebenfalls als Bezug. */
    const docSrc61 = {};
    state.sources.forEach(function (s61) {
      if (s61.pdf_doc_id) docSrc61[s61.pdf_doc_id] = s61.id;
      if (s61.abstract_doc_id) docSrc61[s61.abstract_doc_id] = s61.id;
    });
    PR.walkItems(p, function (it61) {
      if (it61.type === 'document' && it61.ref && docSrc61[it61.ref]) cited[docSrc61[it61.ref]] = true;
    });
    ((p.literature_list && p.literature_list.included_sources) || []).forEach(function (e2) {
      if (e2.source && e2.source.id) cited[e2.source.id] = true;
    });
    state.sources.forEach(function (s) {
      if (!cited[s.id]) return;
      const missing = [];
      if (!s.title) missing.push(t('src_title'));
      if (!s.authors || !s.authors.length) missing.push(t('src_authors'));
      if (!s.year) missing.push(t('src_year'));
      if (missing.length) items.push({ cls: 'warn', text: t('issue_src_meta', { src: F.shortTitle(s) || s.id, fields: missing.join(', ') }) });
    });
    /* Handschrift-Dokumente, die auf dem Geraet fehlen oder verschoben sind. */
    PR.walkItems(p, function (it) {
      if (it.type !== 'document' || !it.ref) return;
      const st = it.status || state.refStatus[it.ref] || 'ok';
      if (st !== 'ok') {
        const meta = p.documents[it.ref] || {};
        items.push({ cls: 'warn', text: t(st === 'moved' ? 'issue_doc_moved' : 'issue_doc_missing', { doc: meta.label || it.ref }) });
      }
    });
    /* Runde 49: Bildverweise - eigene Regeln, unabhaengig vom Quellen-Check:
       jedes Bild braucht einen Verweis, der Dokument-Fall muss in der
       Literaturliste stehen, der eigene Fall braucht Autor/Jahr/Titel. */
    let nNoRef = 0, nIncomplete = 0, nNotListed = 0;
    PR.walkItems(p, function (it) {
      if (it.type !== 'image') return;
      const ir = it.imgref && p.imgrefs ? p.imgrefs[it.imgref] : null;
      if (!ir) { nNoRef += 1; return; }
      if (ir.kind === 'doc') {
        const inc = (p.literature_list && p.literature_list.included_sources) || [];
        if (!ir.src || inc.indexOf(ir.src) < 0) nNotListed += 1;
      } else if (!ir.title || !ir.authors || !ir.year) {
        nIncomplete += 1;
      }
    });
    if (nNoRef) items.push({ cls: 'warn', text: t('imgref_no_ref', { n: nNoRef }) });
    if (nIncomplete) items.push({ cls: 'warn', text: t('imgref_incomplete', { n: nIncomplete }) });
    if (nNotListed) items.push({ cls: 'warn', text: t('imgref_doc_not_listed', { n: nNotListed }) });
    /* Runde 51: Zitatverweise - Verweis muss existieren, der Text-Fall
       braucht Text + Quelle, der Bild-Fall einen Bildverweis. */
    let qMissing = 0, qIncomplete = 0, qNoImg = 0;
    PR.walkItems(p, function (it) {
      if (it.type !== 'citation' || !it.quoteref) return;
      const qr = p.quoterefs ? p.quoterefs[it.quoteref] : null;
      if (!qr) { qMissing += 1; return; }
      if (qr.kind === 'image') {
        const irQ = qr.imgref && p.imgrefs ? p.imgrefs[qr.imgref] : null;
        if (!irQ) { qNoImg += 1; return; }
        /* Runde 56: geerbte Angaben (Dokument-Quelle bzw. Autor/Jahr/Titel
           des Bildverweises) zaehlen als vollstaendig. */
        const hasData = qr.src || qr.authors || qr.title || irQ.src || irQ.authors || irQ.title;
        if (!hasData) qIncomplete += 1;
      } else if (!qr.text || !(qr.src || (qr.authors && qr.year))) {
        qIncomplete += 1;
      }
    });
    if (qMissing) items.push({ cls: 'warn', text: t('quote_no_ref', { n: qMissing }) });
    if (qIncomplete) items.push({ cls: 'warn', text: t('quote_incomplete', { n: qIncomplete }) });
    if (qNoImg) items.push({ cls: 'warn', text: t('quote_no_img', { n: qNoImg }) });
    const box = el('details', { class: 'lit-issues' + (items.length ? ' lit-issues--open' : '') });
    box.appendChild(el('summary', { text: t('issues_title') + ' (' + items.length + ')' }));
    if (!items.length) {
      box.appendChild(el('p', { class: 'lit-check lit-check--ok', text: t('issues_none') }));
    } else {
      items.forEach(function (i2) { box.appendChild(el('p', { class: 'lit-check lit-check--' + i2.cls, text: i2.text })); });
      box.appendChild(el('p', { class: 'lit-hint', text: t('issues_export_hint') }));
    }
    /* Runde 47: letzter Box-Zustand gewinnt; ohne gespeicherten Zustand
       oeffnet die Box nur, wenn tatsaechlich Punkte offen sind. */
    const savedOpen = boxesState().issues;
    if (savedOpen == null ? items.length > 0 : !!savedOpen) box.setAttribute('open', 'open');
    box.addEventListener('toggle', function () { setBoxState('issues', box.open); });
    return box;
  }

  function renderSettings() {
    const p = state.project;
    /* Runde 45: gleiche Optik wie "Offene Punkte" (Rahmen, Pfeil, Hoehe)
       durch dieselbe Klasse - der Block steht im Kopfbereich des Projekts. */
    const box = el('details', { class: 'lit-issues' });
    /* Runde 47: der eingeklappte Kopf zeigt, welcher Zitierstil aktiv ist. */
    box.appendChild(el('summary', { text: t('proj_settings') + (state.profile ? ' \u00b7 ' + state.profile.name : '') }));
    const grid = el('div', { class: 'lit-grid' });

    const select = function (labelKey, value, options, onSet) {
      const wrap = el('label', { class: 'lit-field' });
      wrap.appendChild(el('span', { class: 'lit-field-label', text: t(labelKey) }));
      const sel = el('select', { class: 'lit-input' });
      options.forEach(function (o) {
        const opt = el('option', { value: o.value, text: o.label });
        if (o.value === value) opt.selected = true;
        sel.appendChild(opt);
      });
      sel.addEventListener('change', function () { onSet(sel.value); saveProject(); });
      wrap.appendChild(sel);
      return wrap;
    };

    grid.appendChild(select('proj_enum', p.enumeration_style, [
      { value: 'letters', label: t('proj_enum_letters') },
      { value: 'numbers', label: t('proj_enum_numbers') }
    ], function (v) { p.enumeration_style = v; }));
    grid.appendChild(select('proj_language', p.language,
      LT.LANGS.map(function (l) { return { value: l[0], label: l[1] }; }),
      function (v) { p.language = v; }));
    grid.appendChild(select('proj_font', p.font, [
      { value: 'EB Garamond', label: 'EB Garamond' },
      { value: 'Times New Roman', label: 'Times New Roman' },
      { value: 'Arial', label: 'Arial' },
      { value: 'Courier New', label: 'Courier New' }
    ], function (v) { p.font = v; }));

    const pn = p.page_numbering || {};
    /* Runde 48: durchgehende Seitennummerierung im Export (Titelseite = 1,
       Gliederung ab 2, Fusszeile unten rechts Seite/Gesamt) - die alten
       Stil-Wahlen (roemisch/arabisch je Bereich) sind entfallen. */

    const visWrap = el('label', { class: 'lit-field lit-field--check' });
    const vis = el('input', { type: 'checkbox' });
    vis.checked = !!pn.titlepage_visible;
    vis.addEventListener('change', function () { p.page_numbering.titlepage_visible = vis.checked; saveProject(); });
    visWrap.appendChild(vis);
    visWrap.appendChild(el('span', { class: 'lit-field-label', text: t('num_titlepage_visible') }));
    grid.appendChild(visWrap);

    grid.appendChild(styleSelect());
    /* Runde 52: Versionslimit pro Projekt (0 = unbegrenzt). */
    const vlWrap = el('label', { class: 'lit-field' });
    vlWrap.appendChild(el('span', { class: 'lit-field-label', text: t('version_limit') }));
    const vlInp = el('input', { class: 'lit-input', type: 'number', min: '0', step: '1', value: String(Math.max(0, Number(p.version_limit) || 0)) });
    vlInp.addEventListener('change', function () { p.version_limit = Math.max(0, parseInt(vlInp.value, 10) || 0); saveProject(); });
    vlWrap.appendChild(vlInp);
    grid.appendChild(vlWrap);
    /* Runde 61: normale Schriftgroesse - Vorschau und Export folgen. */
    const bfWrap = el('label', { class: 'lit-field' });
    bfWrap.appendChild(el('span', { class: 'lit-field-label', text: t('proj_base_font') }));
    const bfInp = el('input', { class: 'lit-input', type: 'number', min: '8', max: '14', step: '1', value: String(Math.min(14, Math.max(8, Number(p.base_font_px) || 10))) });
    bfInp.addEventListener('change', function () {
      p.base_font_px = Math.min(14, Math.max(8, parseInt(bfInp.value, 10) || 10));
      applyBaseFont(p);
      saveProject();
    });
    bfWrap.appendChild(bfInp);
    grid.appendChild(bfWrap);
    box.appendChild(grid);

    /* Titelseite (14) */
    const tpBox = el('fieldset', { class: 'lit-titlepage' });
    tpBox.appendChild(el('legend', { text: t('proj_titlepage') }));
    const tp = p.titlepage.fields;
    [['tp_title', 'title'], ['tp_author', 'author'], ['tp_course', 'course'], ['tp_advisor', 'advisor'], ['tp_date', 'date']].forEach(function (pair) {
      const wrap = el('label', { class: 'lit-field' });
      wrap.appendChild(el('span', { class: 'lit-field-label', text: t(pair[0]) }));
      const inp = el('input', { class: 'lit-input', value: tp[pair[1]] || '' });
      inp.addEventListener('change', function () { tp[pair[1]] = inp.value; saveProject(); });
      wrap.appendChild(inp);
      tpBox.appendChild(wrap);
    });
    box.appendChild(tpBox);
    /* Runde 47: zuletzt gewaehlter Zustand bleibt erhalten. */
    if (boxesState().settings) box.setAttribute('open', 'open');
    box.addEventListener('toggle', function () { setBoxState('settings', box.open); });
    return box;
  }

  function styleSelect() {
    const p = state.project;
    const wrap = el('label', { class: 'lit-field' });
    wrap.appendChild(el('span', { class: 'lit-field-label', text: t('lit_style') }));
    const sel = el('select', { class: 'lit-input' });
    state.profiles.forEach(function (prof) {
      const opt = el('option', { value: prof.name, text: prof.name + (prof.built_in ? ' (' + t('style_builtin') + ')' : '') });
      if (state.profile && prof.name === state.profile.name) opt.selected = true;
      sel.appendChild(opt);
    });
    sel.addEventListener('change', function () {
      p.literature_list.style_profile = sel.value;
      state.profile = profileOf(p);
      saveProject();
      renderKeepScroll();
    });
    wrap.appendChild(sel);
    return wrap;
  }

  /* --------------------------- Gliederung --------------------------- */

  /** Dropfeld: Einfuegepunkt am Rand derselben Liste (4.2). */
  /* ------------------- Elementkopf (runde 59) ------------------- */

  /** Titel im Elementkopf: Quelle des Dokuments, Bildes bzw. Zitats
   *  oder der Textanfang. */
  function itemHeadTitle(project, it) {
    if (it.type === 'document') {
      const meta = project.documents[it.ref] || {};
      const st = it.status || 'ok';
      return (meta.label || it.ref || '') + ' [' + t('status_' + st) + ']' + docRangeLabel(it);
    }
    if (it.type === 'image') {
      const ir = it.imgref && project.imgrefs ? project.imgrefs[it.imgref] : null;
      const meta = project.images[it.ref] || {};
      return (ir ? (ir.title || imgrefLabel(ir)) : (meta.title || it.ref || '')) || t('item_add_imgref');
    }
    if (it.type === 'citation') {
      const qr = it.quoteref && project.quoterefs ? project.quoterefs[it.quoteref] : null;
      if (qr) return quoteRefLabel(qr);
      const src = sourcesById()[it.source_id];
      const qtext = it.quote_text || '';
      return (src ? F.inText(src, state.profile, it.page_ref) : '?') +
        (qtext ? ' \u201E' + qtext.slice(0, 60) + (qtext.length > 60 ? '\u2026' : '') + '\u201C' : '');
    }
    if (it.type === 'text') {
      const s0 = String(it.text || '').replace(/\s+/g, ' ').trim();
      return s0 ? s0.slice(0, 60) + (s0.length > 60 ? '\u2026' : '') : t('item_add_text');
    }
    return '';
  }

  /** Kopfzeile eines Elements: runde Pfeil-Buttons vorn, dann Titel,
   *  rechts Stift und Papierkorb. Der Stift oeffnet je nach Typ den
   *  passenden Editor (PDF inline, Bild/Zitat als Dialog) bzw. schaltet
   *  bei Text das Inline-Feld ein. */
  function itemHeader(project, node, it, index) {
    const head = el('div', { class: 'lit-item-head' });
    const moveBtn = function (dir) {
      const up = dir < 0;
      return el('button', {
        type: 'button', class: 'lit-btn lit-btn--sm lit-btn--ico lit-btn--round', html: ico(up ? 'up' : 'down'),
        title: t(up ? 'item_move_up' : 'item_move_down'), 'aria-label': t(up ? 'item_move_up' : 'item_move_down'),
        onclick: function () {
          /* Runde 55: Index erst beim Klick aus der DOM-Anordnung lesen. */
          const idx = domItemIndex(head.parentNode);
          /* Runde 61: an der Kapitelgrenze fragen, wohin das Element soll
             (uebergeordnetes Kapitel oder vorheriges/naechstes Kapitel). */
          if (up ? idx <= 0 : idx >= node.items.length - 1) {
            openMoveItemDialog(project, node, it, up ? -1 : 1, idx);
            return;
          }
          recordAndRender('move_item', { item_id: it.id, node_id: node.id, from_order: idx, to_order: up ? idx - 1 : idx + 2 });
        }
      });
    };
    head.appendChild(moveBtn(-1));
    head.appendChild(moveBtn(1));
    head.appendChild(el('span', { class: 'lit-item-head-title', text: itemHeadTitle(project, it) }));
    const pencilFn = function () {
      if (it.type === 'document') { openPdfEditor(it); return; }
      if (it.type === 'image') {
        const ir = it.imgref && project.imgrefs ? project.imgrefs[it.imgref] : null;
        openImageEditor(ir, { fromItem: it, dataUrl: (project.images[it.ref] || {}).data });
        return;
      }
      if (it.type === 'citation') {
        const qrC = it.quoteref && project.quoterefs ? project.quoterefs[it.quoteref] : null;
        if (qrC) { openQuoteEditor(qrC); return; }
        openQuoteEditor(null, { onSaved: function (saved) { it.quoteref = saved.id; saveProject(); patchItem(node, it); } });
        return;
      }
      if (it.type === 'text') {
        state.editItem = state.editItem === it.id ? null : it.id;
        patchItem(node, it);
      }
    };
    head.appendChild(el('button', {
      type: 'button', class: 'lit-btn lit-btn--sm lit-btn--ico lit-btn--round' + (it.type === 'text' && state.editItem === it.id ? ' lit-btn--primary' : ''),
      html: ico('edit'), title: t('edit'), 'aria-label': t('edit'), onclick: pencilFn
    }));
    /* Runde 61: Zuordnung im Baum frei aenderbar - Zielkapitel waehlen. */
    head.appendChild(el('button', {
      type: 'button', class: 'lit-btn lit-btn--sm lit-btn--ico lit-btn--round', html: ico('move'),
      title: t('move_item_title'), 'aria-label': t('move_item_title'),
      onclick: function () { openMoveItemDialog(project, node, it, 0, domItemIndex(head.parentNode)); }
    }));
    head.appendChild(el('button', {
      type: 'button', class: 'lit-btn lit-btn--sm lit-btn--danger lit-btn--ico lit-btn--round', html: ico('trash'),
      title: t('item_delete'), 'aria-label': t('item_delete'),
      onclick: function () {
        if (!window.confirm(t('confirm_delete'))) return;
        recordAndRender('remove_item', { node_id: node.id, item_id: it.id, order: domItemIndex(head.parentNode) });
      }
    }));
    return head;
  }

  function renderOutline() {
    const p = state.project;
    const preview = false; /* Runde 60: ein Modus - Kopfzeilen/Aktionen immer sichtbar, Inhalt in Vorschau-Optik. */
    const box = el('div', { class: 'lit-outline' });
    const hint = ht('hint_outline');
    if (hint && !preview) box.appendChild(el('p', { class: 'lit-hint', text: hint }));

    box.appendChild(renderNode(p, PR.ROOT_ID, []));
    return box;
  }

  /** Neues Kapitel unter 'node' anlegen (runde 45: Root und Unterkapitel). */
  function addChapterTo(node) {
    recordAndRender('add_node', {
      node_id: 'node_' + PR.uuid().slice(0, 8),
      title: t('chap_title_ph'),
      level: node.level + 1,
      parent_id: node.id,
      order: node.items.length
    });
  }

  function renderNode(project, nodeId, indexPath) {
    const node = PR.findNode(project, nodeId);
    if (!node) return el('div', {});
    const preview = false; /* Runde 60: ein Modus - Kopfzeilen/Aktionen immer sichtbar, Inhalt in Vorschau-Optik. */
    /* Kapitel sind aus-/einklappbar (runde 29): <details> mit Summary-Kopf,
       der Zustand lebt in state.expanded und uebersteht Re-Renders. */
    /* Runde 47: die Wurzel ("Inhalt") merkt ihren Zustand wie die
       uebrigen Boxen (Offene Punkte, Einstellungen, Literaturliste). */
    const isRoot = nodeId === PR.ROOT_ID;
    const bsRoot = isRoot ? boxesState() : null;
    const rootOpen = bsRoot ? (bsRoot.root == null ? true : !!bsRoot.root) : false;
    const collapsed = isRoot ? !rootOpen : (state.expanded[nodeId] === false);
    /* Runde 46: die Wurzel ("Inhalt") nutzt dieselbe Optik wie die
       uebrigen Expander (Rahmen, Pfeil, Hoehe). */
    const box = el('details', { class: 'lit-node lit-node--level-' + Math.min(4, node.level), 'data-lit-node': nodeId });
    if (!collapsed) box.setAttribute('open', 'open');
    box.addEventListener('toggle', function () {
      if (isRoot) setBoxState('root', box.open);
      else state.expanded[nodeId] = box.open;
    });

    if (nodeId === PR.ROOT_ID) {
      /* Runde 45: die Wurzel sieht aus wie jedes andere Element - Kopf mit
         Pfeil und Titel, einklappbar - nimmt aber nur Kapitel auf. */
      const head = el('summary', { class: 'lit-node-head' });
      head.addEventListener('click', function (e) {
        if (e.target.closest('input, button, label, textarea, select, a')) e.preventDefault();
      });
      head.appendChild(el('span', { class: 'lit-node-title', text: t('root_title') }));
      box.appendChild(head);
    } else {
      /* Runde 61: der Inhaltsbaum ist schlicht - nur Nummer, Titel und
         Auf-/Zuklappen. Umsortieren, Umbenennen, Seitenumbruch und
         Loeschen der Kapitel sind bewusst entfernt. */
      const head = el('summary', { class: 'lit-node-head' });
      head.addEventListener('click', function (e) {
        if (e.target.closest('input, button, label, textarea, select, a')) e.preventDefault();
      });
      head.appendChild(el('span', { class: 'lit-node-num', text: PR.decimalNumber(indexPath) }));
      head.appendChild(el('span', { class: 'lit-node-title', text: node.title }));
      box.appendChild(head);
    }

    const list = el('div', { class: 'lit-items' });
    node.items.forEach(function (it, i) {
      list.appendChild(renderItem(project, node, it, i));
    });
    box.appendChild(list);
    /* Runde 45: die Hinzufuegen-Leiste haengt immer unten dran - so kann
     auch in gefuellten Kapiteln z. B. zuerst ein Bild ergaenzt werden;
     die Wurzel bietet nur "Kapitel hinzufuegen". */
    if (!preview) {
      const addbar = el('div', { class: 'lit-bar lit-addbar' });
      if (nodeId === PR.ROOT_ID) {
        addbar.appendChild(el('button', { class: 'lit-btn lit-btn--sm', title: t('chap_add'), 'aria-label': t('chap_add'), html: ico('plus') + '<span class="lit-btn-lbl">' + t('chap_add') + '</span>', onclick: function () { addChapterTo(node); } }));
        box.appendChild(addbar);
        return box;
      }
      const add = function (type, ref, extra) {
        const item = PR.newItem(type, ref, extra);
        /* Runde 61: Freitext oeffnet direkt das Eingabefeld und haengt
           unten an - neue Elemente sind sofort sichtbar. */
        if (type === 'text') state.editItem = item.id;
        recordAndRender('add_item', { node_id: node.id, item: item, order: node.items.length });
      };
      /* Runde 53: Dropdown-Expander statt Button-Reihe; Bild aus den
         Bildverweisen, Upload nur beim manuellen Anlegen von Verweisen. */
      /* Runde 58: als Trennlinie - im Ruhezustand nur die Haarlinie mit
         kleinem Plus; Beruehren/Oeffnen klappt die Button-Leiste aus. */
      const ddN = el('details', { class: 'lit-dd lit-dd--line' });
      ddN.appendChild(el('summary', { class: 'lit-btn lit-btn--sm', title: t('dd_add'), 'aria-label': t('dd_add'), html: ico('plus') + '<span class="lit-btn-lbl">' + t('dd_add') + '</span>' }));
      ddN.addEventListener('mouseenter', function () { ddN.open = true; });
      ddN.addEventListener('mouseleave', function () { ddN.open = false; });
      const ddNBox = el('span', { class: 'lit-dd-box' });
      const ddNBtn = function (titleKey, iconName, fn) {
        ddNBox.appendChild(el('button', { class: 'lit-btn lit-btn--sm', title: t(titleKey), 'aria-label': t(titleKey), html: ico(iconName) + '<span class="lit-btn-lbl">' + t(titleKey) + '</span>', onclick: function () { ddN.open = false; fn(); } }));
      };
      ddNBtn('item_add_text', 'text', function () { add('text'); });
      ddNBtn('item_add_doc', 'file', function () { pickDocument(function (doc) { add('document', doc.id, pageExtra(doc)); }); });
      ddNBtn('item_add_imgref', 'imgref', function () { pickImgref(function (rid) { add('image', rid); }); });
      ddNBtn('item_add_citation', 'quotes', function () { pickCitation(function (src) { add('citation', src.id); }); });
      /* Runde 61: max. Tiefe root + 4 Ebenen (bis 99.99.99.99). */
      if (node.level < 4) {
        ddNBtn('item_add_sub', 'plus', function () { addChapterTo(node); });
      } else {
        ddNBox.appendChild(el('span', { class: 'lit-row-sub', text: t('chap_max_depth') }));
      }
      ddN.appendChild(ddNBox);
      addbar.appendChild(ddN);
      box.appendChild(addbar);
    }
    return box;
  }

  /* ----------------- Runde 61: Elemente im Baum umziehen ----------------- */

  /** Alle Kapitel als Auswahlliste (Nummer, Titel, Ebene). */
  function chapterOptions(project) {
    const out = [];
    const visit = function (nodeId, depth, path) {
      const node = PR.findNode(project, nodeId);
      if (!node) return;
      let n = 0;
      (node.items || []).forEach(function (itx) {
        if (itx.type !== 'subchapter' || !itx.ref) return;
        n += 1;
        const child = PR.findNode(project, itx.ref);
        if (!child) return;
        const p = path.concat([n]);
        out.push({ id: child.id, label: p.join('.') + ' ' + (child.title || ''), level: depth + 1 });
        visit(itx.ref, depth + 1, p);
      });
    };
    visit(PR.ROOT_ID, 0, []);
    return out;
  }

  /** Vorheriges/nachfolgendes Schwester-Kapitel (fuer Grenz-Faelle). */
  function siblingChapterId(project, nodeId, dir) {
    const parent = PR.findParentNode(project, nodeId);
    if (!parent) return null;
    const subs = parent.items.filter(function (x) { return x.type === 'subchapter' && x.ref; });
    const i = subs.findIndex(function (x) { return x.ref === nodeId; });
    const j = i + dir;
    return j >= 0 && j < subs.length ? subs[j].ref : null;
  }

  function doMoveItemNode(itemId, fromNodeId, toNodeId, atEnd, fromOrder) {
    if (!toNodeId || toNodeId === fromNodeId) return;
    recordAndRender('move_item_node', {
      item_id: itemId, from_node_id: fromNodeId, to_node_id: toNodeId,
      at_end: !!atEnd, from_order: fromOrder == null ? 0 : fromOrder
    });
  }

  /** Zielkapitel waehlen und das Element an den Anfang oder ans Ende
   *  setzen; dir -1/+1 schlaegt beim Ueberschreiten einer Kapitelgrenze
   *  das uebergeordnete bzw. das vorherige/naechste Kapitel vor. */
  function openMoveItemDialog(project, node, it, dir, idx) {
    const dlg = document.getElementById('lit-dialog');
    if (!dlg) return;
    dlg.className = 'lit-dialog';
    clear(dlg);
    dlg.appendChild(el('h3', { class: 'lit-hero-head', text: t('move_item_title') }));
    dlg.appendChild(el('p', { class: 'lit-hint', text: itemHeadTitle(project, it) }));
    const opts = chapterOptions(project).filter(function (o5) { return o5.id !== node.id; });
    const sel = el('select', { class: 'lit-input', 'aria-label': t('move_item_target') });
    sel.appendChild(el('option', { value: PR.ROOT_ID, text: t('root_title') }));
    opts.forEach(function (o5) {
      sel.appendChild(el('option', { value: o5.id, text: '\u00a0'.repeat(Math.max(0, o5.level - 1) * 3) + o5.label }));
    });
    let sugg = null;
    if (dir < 0) {
      sugg = (PR.findParentNode(project, node.id) || {}).id || siblingChapterId(project, node.id, -1) || PR.ROOT_ID;
    } else if (dir > 0) {
      sugg = siblingChapterId(project, node.id, 1) || (PR.findParentNode(project, node.id) || {}).id || PR.ROOT_ID;
    }
    if (sugg) sel.value = sugg;
    dlg.appendChild(sel);
    const bar = el('div', { class: 'lit-bar' });
    bar.appendChild(el('button', { class: 'lit-btn', text: t('move_item_start'), onclick: function () { dlg.close(); doMoveItemNode(it.id, node.id, sel.value, false, idx); } }));
    bar.appendChild(el('button', { class: 'lit-btn', text: t('move_item_end'), onclick: function () { dlg.close(); doMoveItemNode(it.id, node.id, sel.value, true, idx); } }));
    bar.appendChild(el('button', { class: 'lit-btn', text: t('src_cancel'), onclick: function () { dlg.close(); } }));
    dlg.appendChild(bar);
    if (!dlg.open && typeof dlg.showModal === 'function') dlg.showModal();
  }

  /** Bild aus der Literaturliste (runde 61): Quelle mit PDF waehlen,
   *  Seitenzahl angeben, dann wie ueber das Dokument anlegen. */
  function openImgRefFromLit() {
    const inc = (state.project.literature_list && state.project.literature_list.included_sources) || [];
    const withPdf = inc.map(function (sid) { return sourcesById()[sid]; }).filter(function (s) { return s && s.pdf_doc_id; });
    const dlg = document.getElementById('lit-dialog');
    if (!dlg) return;
    if (!withPdf.length) {
      dlg.className = 'lit-dialog';
      clear(dlg);
      dlg.appendChild(el('h3', { class: 'lit-hero-head', text: t('imgref_add_lit') }));
      dlg.appendChild(el('p', { class: 'lit-hint', text: t('imgref_no_docs') }));
      dlg.appendChild(el('button', { class: 'lit-btn', text: t('src_cancel'), onclick: function () { dlg.close(); } }));
      if (!dlg.open && typeof dlg.showModal === 'function') dlg.showModal();
      return;
    }
    loadPdfview().then(function () {
      dlg.className = 'lit-dialog';
      clear(dlg);
      dlg.appendChild(el('h3', { class: 'lit-hero-head', text: t('imgref_add_lit') }));
      const list = el('div', { class: 'lit-list' });
      withPdf.forEach(function (s) {
        const row = el('button', { class: 'lit-row lit-row--pick', type: 'button' });
        row.appendChild(el('span', { class: 'lit-row-main', text: F.shortTitle(s) + (s.year ? ' (' + s.year + ')' : '') }));
        row.addEventListener('click', function () {
          dlg.close();
          const dlg2 = document.getElementById('lit-dialog');
          dlg2.className = 'lit-dialog';
          clear(dlg2);
          dlg2.appendChild(el('h3', { class: 'lit-hero-head', text: t('imgref_add_lit') }));
          const bar = el('div', { class: 'lit-bar' });
          const pIn = el('input', { class: 'lit-input lit-input--sm', type: 'number', min: '1', step: '1', value: '1', 'aria-label': t('imgref_page_q') });
          bar.appendChild(pIn);
          bar.appendChild(el('button', { class: 'lit-btn', text: t('crop_done'), onclick: function () {
            const page = Math.max(1, parseInt(pIn.value, 10) || 1);
            dlg2.close();
            renderImgRefFromPdf(s, page);
          } }));
          dlg2.appendChild(bar);
          if (!dlg2.open && typeof dlg2.showModal === 'function') dlg2.showModal();
          pIn.focus();
        });
        list.appendChild(row);
      });
      dlg.appendChild(list);
      if (!dlg.open && typeof dlg.showModal === 'function') dlg.showModal();
    }).catch(function () { /* still */ });
  }

  /** Text-Ausrichtung in der Ansicht (Freitext, Zitate, runde 61). */
  function styleTextAlign(elm, align) {
    elm.style.textAlign = align === 'center' ? 'center' : align === 'right' ? 'right' : 'left';
  }

  /** Normale Schriftgroesse als CSS-Variable - die Vorschau folgt sofort. */
  function applyBaseFont(p) {
    document.documentElement.style.setProperty('--lit-base-fs', Math.min(14, Math.max(8, Number(p && p.base_font_px) || 10)) + 'px');
  }

  /** Eine manuell gespeicherte Version als JSON-Datei exportieren. */
  async function exportVersion(v) {
    const p = state.project;
    const snap = VH && typeof VH.readSnapshot === 'function' ? await VH.readSnapshot(p.id, v) : null;
    if (!snap) { toast(t('version_none_short')); return; }
    const blob = new Blob([JSON.stringify(snap, null, 2)], { type: 'application/json' });
    downloadBlob(blob, safeName((p.title || 'projekt') + '-v' + v) + '.json');
  }

  function renderItem(project, node, it, index) {
    const preview = false; /* Runde 60: ein Modus - Kopfzeilen/Aktionen immer sichtbar, Inhalt in Vorschau-Optik. */
    /* Runde 59: Kopfzeile mit runden Aktionen (Pfeile, Titel, Stift,
       Papierkorb); der Inhalt bleibt immer in der Vorschau-Optik.
       Bearbeiten laeuft ueber den Stift - je nach Typ als Dialog
       (PDF, Bild, Zitat) oder als Inline-Feld (Text). */
    const wrap = el('div', { class: 'lit-item lit-item--' + it.type, 'data-lit-item': it.id });
    const body = el('div', {});
    const head = preview ? null : itemHeader(project, node, it, index);
    const finish = function () {
      if (head) wrap.appendChild(head);
      wrap.appendChild(body);
      return wrap;
    };
    if (it.type === 'document') {
      const meta = project.documents[it.ref] || {};
      const st = it.status || 'ok';
      wrap.classList.add(st === 'missing' ? 'lit-item--missing' : st === 'moved' ? 'lit-item--moved' : 'lit-item--ok');
      /* Inline-Vorschau (runde 29/32, runde 58 als Galerie): nur die
         gewaehlten Seiten des Dokuments. */
      const prev = el('div', { class: 'lit-docprev lit-gallery' });
      prev.appendChild(el('span', { class: 'rmx-spinner' }));
      body.appendChild(prev);
      renderDocPreview(prev, it);
      return finish();
    }
    if (it.type === 'image') {
      /* Runde 49: Bildverweise - Bild und Quelle leben in project.imgrefs
         (it.imgref); alte Items weiterhin unter project.images. */
      const meta = project.images[it.ref] || {};
      const ir = it.imgref && project.imgrefs ? project.imgrefs[it.imgref] : null;
      const imgData = (ir && ir.data) || meta.data || '';
      const imgCrop = ir ? (ir.crop || null) : (it.crop || null);
      const imgRot = ir ? (Number(ir.rotate) || 0) : (Number(it.rotate) || 0);
      if (imgData) {
        wrap.classList.add('lit-item--img');
        /* Runde 59: Bild wie in der Vorschau - der Titel steht im Kopf,
           Beschreibung und Quelle darunter. */
        const pct = Math.min(100, Math.max(5, Number(it.width_pct) || 100));
        if ((imgCrop || imgRot) && window.RMXLitCrop) {
          const cvHost = el('div', { class: 'lit-item-img' });
          cvHost.style.width = pct + '%';
          styleItemAlign(cvHost, it.align);
          window.RMXLitCrop.applyCropFromUrl(imgData, imgCrop, imgRot, null).then(function (cv) {
            cv.className = 'lit-item-img lit-cropview';
            if (cvHost.isConnected) { cvHost.innerHTML = ''; cvHost.appendChild(cv); }
          }).catch(function () { /* still */ });
          body.appendChild(cvHost);
        } else {
          const im = el('img', { class: 'lit-item-img', alt: (ir ? ir.title : meta.title) || '' });
          im.src = imgData;
          im.style.width = pct + '%';
          styleItemAlign(im, it.align);
          body.appendChild(im);
        }
        const capShow = ir ? ir.caption : meta.caption;
        if (capShow) body.appendChild(el('p', { class: 'lit-imgcap', text: capShow }));
        const srcShow = ir ? imgrefLabel(ir) : meta.source;
        if (srcShow) body.appendChild(el('p', { class: 'lit-imgsrc', text: t('img_src_line', { src: srcShow }) }));
      } else {
        body.appendChild(el('span', { class: 'lit-item-main', text: meta.title || it.ref || '' }));
      }
      return finish();
    }
    if (it.type === 'citation') {
      const prof = state.profile;
      /* Runde 51: Zitatverweis - Text oder Bild aus der eigenen Liste;
         die Vorschau verbindet das Element mit dem Eintrag. */
      const qr = it.quoteref && project.quoterefs ? project.quoterefs[it.quoteref] : null;
      if (qr) {
        const qv = el('div', { class: 'lit-citeview lit-citeview--' + (it.quote_style || 'box') });
        /* Runde 61: Buendigkeit des Zitatverweises in der Ansicht. */
        styleTextAlign(qv, qr.align || it.align || 'left');
        if (qr.kind === 'image') {
          const irQ = qr.imgref && project.imgrefs ? project.imgrefs[qr.imgref] : null;
          if (irQ && irQ.data) {
            const isPng = /^data:image\/png/i.test(irQ.data);
            const imgQ = el('img', { class: 'lit-citeview-img', alt: qr.title || '' });
            window.RMXLitCrop.applyCropFromUrl(irQ.data, irQ.crop || null, Number(irQ.rotate) || 0, isPng ? null : '#fff').then(function (cvQ) {
              imgQ.src = cvQ.toDataURL(isPng ? 'image/png' : 'image/jpeg', 0.92);
            }).catch(function () { /* still */ });
            qv.appendChild(imgQ);
          }
          qv.appendChild(el('p', { class: 'lit-citeview-c', text: quoteCiteLine(qr, prof) }));
        } else {
          qv.appendChild(el('p', { class: 'lit-citeview-q', text: '\u201E' + (qr.text || '') + '\u201C' }));
          qv.appendChild(el('p', { class: 'lit-citeview-c', text: quoteCiteLine(qr, prof) }));
        }
        body.appendChild(qv);
        return finish();
      }
      /* Alt-Element ohne Verweis: Freitext-Zitat als Vorschau zeigen;
         der Stift legt daraus einen Zitatverweis an. */
      const src = sourcesById()[it.source_id];
      const qtext = it.quote_text || '';
      if (qtext) {
        const qv = el('div', { class: 'lit-citeview lit-citeview--' + (it.quote_style || 'box') });
        styleTextAlign(qv, it.align || 'left');
        qv.appendChild(el('p', { class: 'lit-citeview-q', text: '\u201E' + qtext + '\u201C' }));
        if (src) qv.appendChild(el('p', { class: 'lit-citeview-c', text: F.inText(src, prof, it.page_ref) }));
        body.appendChild(qv);
      } else {
        body.appendChild(el('span', { class: 'lit-item-main', text: src ? F.inText(src, prof, it.page_ref) : '?' }));
      }
      return finish();
    }
    if (it.type === 'text') {
      if (state.editItem === it.id) {
        /* Runde 59: Stift am Element - das Inline-Feld nur auf Wunsch. */
        const ta = el('textarea', { class: 'lit-input lit-input--area lit-textblock', placeholder: t('text_ph'), rows: '3' });
        ta.value = it.text || '';
        ta.addEventListener('change', function () {
          state.editItem = null;
          it.text = ta.value;
          saveProject();
          patchItem(node, it);
        });
        body.appendChild(ta);
        /* Runde 61: Buendigkeit auch fuer Freitext. */
        const alRow = el('div', { class: 'lit-imgfields-row' });
        const alSel = el('select', { class: 'lit-input lit-input--sm', 'aria-label': t('img_align'), title: t('img_align') });
        [['left', 'img_align_left'], ['center', 'img_align_center'], ['right', 'img_align_right']].forEach(function (pairA) {
          const opA = el('option', { value: pairA[0], text: t(pairA[1]) });
          if ((it.align || 'left') === pairA[0]) opA.selected = true;
          alSel.appendChild(opA);
        });
        alSel.addEventListener('change', function () { it.align = alSel.value; saveProject(); patchItem(node, it); });
        alRow.appendChild(el('span', { class: 'lit-row-sub', text: t('img_align') }));
        alRow.appendChild(alSel);
        body.appendChild(alRow);
        return finish();
      }
      /* Standard: Vorschau - Absaetze zeigen; ein leerer Freitext bleibt
         sichtbar (Platzhalter), damit neue Elemente nicht verschwinden. */
      const paras61 = String(it.text || '').split(/\n+/).filter(function (para) { return para.trim(); });
      if (!paras61.length) body.appendChild(el('p', { class: 'lit-empty', text: t('item_add_text') }));
      paras61.forEach(function (para) {
        body.appendChild(el('p', { class: 'lit-textblock-view', text: para }));
      });
      styleTextAlign(body, it.align || 'left');
      return finish();
    }
    if (it.type === 'subchapter') {
      const child = PR.findNode(project, it.ref);
      body.appendChild(renderNode(project, it.ref, childIndexPath(project, it.ref)));
      return finish();
    }
    return finish();
  }

  function childIndexPath(project, nodeId) {
    let path = null;
    PR.walkItems(project, function (it, indexPath) {
      if (it.type === 'subchapter' && it.ref === nodeId) path = indexPath;
    });
    return path || [];
  }

  /** Inline-Dokumentvorschau (runde 29, erweitert in runde 31): ALLE Seiten
   *  des Geraete-Dokuments, gerendert wie im Dateimanager (pdfview-Wrapper,
   *  lazy ueber IntersectionObserver). Papier-Stil: weisser Grund als
   *  Kontrast, nur fuer das Dokument. Das PDF wird pro UUID nur einmal
   *  geladen. */
  const docPreviewBlobs = {};
  function loadPdfview() {
    if (window.RMX.pdfview) return Promise.resolve();
    return new Promise(function (resolve, reject) {
      const s = document.createElement('script');
      s.src = '/assets/js/file/pdfview.js';
      s.onload = function () { resolve(); };
      s.onerror = function () { reject(new Error('pdfview not loaded'));
      };
      document.head.appendChild(s);
    });
  }
  const docPreviewViews = {};

  /** Extra-Objekt aus der Dokumentauswahl: Seitenbereich nur, wenn der
   *  Nutzer einen angegeben hat (runde 32). */
  function pageExtra(doc) {
    if (!doc || !doc.page_from && !doc.page_to) return null;
    return { page_from: doc.page_from || 1, page_to: doc.page_to || doc.page_from };
  }

  /** Lesbarer Seitenzusatz, z. B. " [S. 3–5]" - nur wenn ein Bereich
   *  gesetzt ist (runde 32). */
  function docRangeLabel(it) {
    if (!it || !it.page_from && !it.page_to) return '';
    const from = it.page_from || 1;
    const to = it.page_to || from;
    return ' [' + t('page_range_short', { from: from, to: to }) + ']';
  }
  /** von/bis-Felder fuer den Seitenbereich eines Dokument-Items. */
  /* ----------------- Ausschneiden-Editor (runde 42) ----------------- */

  /** PDF-Seite (page_from) im Ausschneiden-Editor oeffnen. Ergebnis sind
   *  Bruchteile + Drehung am Item; der Export rastert dann mit 300 dpi. */
  function openDocCrop(it, pageOverride, reopen) {
    const uuid = it && it.ref;
    if (!uuid || !window.RMX || !window.RMX.api || !window.RMXLitCrop) return;
    loadPdfview().then(function () {
      if (!docPreviewBlobs[uuid]) docPreviewBlobs[uuid] = window.RMX.api.download(uuid, 'pdf');
      return docPreviewBlobs[uuid];
    }).then(function (blob) {
      const page = Math.max(1, Number(pageOverride) || Number(it.page_from) || 1);
      return window.RMX.pdfview.pageCanvas(blob, page, 150).then(function (cv) {
        /* Runde 46: die Drehung des Elements steckt bereits in der
           gezeigten Seite; der Rahmen bezieht sich auf das Gedrehte. */
        const eff = window.RMXLitCrop.effective(it, page);
        const src = window.RMXLitCrop.applyCrop(cv, null, eff.rotate, '#fff');
        return { cv: src, page: page, crop: eff.crop };
      });
    }).then(function (r) {
      window.RMXLitCrop.open({
        src: r.cv, title: t('crop_title'), hint: t('crop_hint'),
        crop: r.crop,
        t: function (k) { return t(k); },
        onDone: function (c) {
          if (!c) return;
          applyDocCrop(it, c, r.page);
          if (reopen) openPdfEditor(it);
        }
      });
    }).catch(function () { /* still */ });
  }

  /** Ergebnis des Editors am Item speichern (runde 44): scope 'all'
   *  setzt die Item-weiten Werte, scope 'page' eine Ueberschreibung fuer
   *  genau diese Seite in it.pages. */
  function applyDocCrop(it, c, page) {
    const full = c.w >= 0.999 && c.h >= 0.999;
    /* Runde 46: der Editor aendert nur den Rahmen; die Drehung bleibt,
       wie sie am Item bzw. an der Seite steht. */
    /* Runde 60: der Rahmen gilt immer nur fuer die bearbeitete Seite -
       die Auswahl "alle Seiten" ist entfallen. */
    const eff = window.RMXLitCrop.effective(it, page);
    it.pages = it.pages || {};
    if (full) delete it.pages[String(page)];
    else it.pages[String(page)] = { crop: { x: c.x, y: c.y, w: c.w, h: c.h }, rotate: eff.rotate };
    if (!Object.keys(it.pages).length) it.pages = null;
    /* Runde 57: nur dieses Element neu zeichnen, Scrollposition bleibt. */
    saveProject(); if (!patchItemById(it)) renderKeepScroll();
  }

  /* ------------------- Editor-Tabs (runde 54) ------------------- */

  /** Tab-Leiste fuer Editoren (runde 54): Bearbeiten/Vorschau umschalten.
   *  onPrev wird beim Wechsel auf Vorschau aufgerufen (Inhalt frisch bauen). */
  function litEditorTabs(editBox, prevBox, onPrev) {
    /* Runde 60: echte Tabs wie in der Hauptansicht (Projekte, Quellen,
       Stile) - beide gleich breit (50/50), direkt unter dem Dialogkopf. */
    const bar = el('div', { class: 'lit-dlg-tabs' });
    const bE = el('button', { type: 'button', class: 'lit-dlg-tab lit-tab--active', text: t('tab_edit') });
    const bP = el('button', { type: 'button', class: 'lit-dlg-tab', text: t('tab_preview') });
    bE.addEventListener('click', function () { prevBox.hidden = true; editBox.hidden = false; bE.classList.add('lit-tab--active'); bP.classList.remove('lit-tab--active'); });
    bP.addEventListener('click', function () { editBox.hidden = true; prevBox.hidden = false; bP.classList.add('lit-tab--active'); bE.classList.remove('lit-tab--active'); if (onPrev) onPrev(); });
    bar.appendChild(bE);
    bar.appendChild(bP);
    return bar;
  }

  /* ------------------- PDF-Editor (runde 50) ------------------- */

  /** PDF-Editor: alles, was die DARSTELLUNG eines Dokuments im Projekt
   *  betrifft, in einem Dialog - die PDF selbst bleibt unveraendert.
   *  Seitenbereich, Miniaturansicht aller Seiten mit Drehen/Zuschneiden
   *  je Seite, Drehung/Skalierung fuer den Einbettungsmodus. */
  function openPdfEditor(it) {
    const uuid = it && it.ref;
    if (!uuid || !window.RMX || !window.RMX.api) return;
    loadPdfview().then(function () {
      if (!docPreviewBlobs[uuid]) docPreviewBlobs[uuid] = window.RMX.api.download(uuid, 'pdf');
      return docPreviewBlobs[uuid];
    }).then(function (blob) {
      return window.RMX.load.pdfLib().then(function () { return blob.arrayBuffer(); })
        .then(function (ab) { return PDFLib.PDFDocument.load(ab); })
        .then(function (inner) { return { blob: blob, n: inner.getPageCount() }; });
    }).then(function (r) {
      const dlg = document.getElementById('lit-dialog');
      if (!dlg) return;
      dlg.className = 'lit-dialog';
      clear(dlg);
      const meta = state.project.documents[it.ref] || {};
      const headRowP = el('div', { class: 'lit-dlg-head' });
      headRowP.appendChild(el('span', { class: 'lit-dlg-title', text: meta.label || it.ref || t('pdf_editor_title') }));
      headRowP.appendChild(el('span', { class: 'lit-dlg-id', text: it.ref || '' }));
      dlg.appendChild(headRowP);
      /* Runde 54: Tabs - Bearbeiten (Felder/Aktionen) vs. Vorschau
         (Ergebnis, wie es ins Projekt kommt). */
      const editBoxP = el('div', { class: 'lit-tabedit' });
      const prevBoxP = el('div', { class: 'lit-tabprev' });
      prevBoxP.hidden = true;
      dlg.appendChild(litEditorTabs(editBoxP, prevBoxP, function () { drawPrevP(); }));
      dlg.appendChild(editBoxP);
      dlg.appendChild(prevBoxP);
      var drawPrevP = function () {
        clear(prevBoxP);
        const fromP = Math.max(1, Math.floor(Number(it.page_from)) || 1);
        const toP = Math.min(r.n, Math.max(fromP, Math.floor(Number(it.page_to)) || r.n));
        let chainP = Promise.resolve();
        for (let pp = fromP; pp <= toP; pp++) {
          chainP = chainP.then(function () {
            if (!dlg.isConnected) return null;
            return window.RMX.pdfview.pageCanvas(r.blob, pp, 120);
          }).then(function (cvP) {
            if (!cvP || !dlg.isConnected) return;
            const effP = window.RMXLitCrop.effective(it, pp);
            const shownP = window.RMXLitCrop.applyCrop(cvP, effP.crop, effP.rotate, '#fff');
            /* Runde 60: weisse Bereiche oben/unten abgeschnitten, Seiten-
               raender links/rechts bleiben; Bild-Modus skaliert. */
            const styledP = window.RMXLitCrop.trimWhiteTopBottom(shownP);
            styledP.style.maxWidth = '100%';
            styledP.style.maxHeight = '320px';
            if ((it.embed || 'pdf') === 'image' && it.img_w != null) {
              styledP.style.width = Math.round(Math.min(1, Math.max(0.05, Number(it.img_w) || 1)) * 100) + '%';
            }
            prevBoxP.appendChild(styledP);
            prevBoxP.appendChild(el('span', { class: 'lit-pdfpage-num', text: t('imgref_page_q') + ' ' + pp }));
          });
        }
      };
      /* Seitenbereich (leer = ganzes Dokument). */
      const rangeBar = el('div', { class: 'lit-bar' });
      const mkInp = function (labelKey, val) {
        return el('input', { class: 'lit-input lit-input--sm lit-pageinp', type: 'number', min: '1', value: val == null ? '' : String(val), placeholder: t(labelKey), 'aria-label': t(labelKey) });
      };
      const fromInp = mkInp('page_from', it.page_from);
      const toInp = mkInp('page_to', it.page_to);
      const applyRange = function () {
        const rawFrom = fromInp.value.trim();
        const rawTo = toInp.value.trim();
        if (!rawFrom && !rawTo) { it.page_from = null; it.page_to = null; saveProject(); openPdfEditor(it); return; }
        const from = parseInt(rawFrom || '1', 10);
        const to = parseInt(rawTo || rawFrom, 10);
        if (!from || !to || from < 1 || to < from) { toast(t('page_bad')); return; }
        it.page_from = from; it.page_to = to;
        saveProject(); openPdfEditor(it);
      };
      fromInp.addEventListener('change', applyRange);
      toInp.addEventListener('change', applyRange);
      rangeBar.appendChild(fromInp);
      rangeBar.appendChild(el('span', { class: 'lit-pagefields-dash', text: '\u2013', 'aria-hidden': 'true' }));
      rangeBar.appendChild(toInp);
      editBoxP.appendChild(rangeBar);

      /* Miniaturansichten: jede Seite mit Drehen, Zuschneiden, Zurueck-
         setzen und Uebernahme als Bildverweis. */
      const rows = el('div', { class: 'lit-pdfrows' });
      editBoxP.appendChild(rows);
      /* Runde 61: Vorschau ausserhalb des Zuschneidens auf 50 % verkleinern. */
      rangeBar.appendChild(el('button', { class: 'lit-btn lit-btn--sm', text: '50 %', title: t('pdf_prev_half'), 'aria-label': t('pdf_prev_half'), 'aria-pressed': 'false', onclick: function () {
        const on = rows.classList.toggle('lit-pdfrows--half');
        this.setAttribute('aria-pressed', on ? 'true' : 'false');
      } }));
      const from = Math.max(1, Math.floor(Number(it.page_from)) || 1);
      const to = Math.min(r.n, Math.max(from, Math.floor(Number(it.page_to)) || r.n));
      let chain = Promise.resolve();
      for (let pi = from; pi <= to; pi++) {
        chain = chain.then(function () {
          if (!dlg.isConnected) return null;
          return window.RMX.pdfview.pageCanvas(r.blob, pi, 120);
        }).then(function (cv) {
          if (!cv || !dlg.isConnected) return;
          const eff = window.RMXLitCrop && typeof window.RMXLitCrop.effective === 'function'
            ? window.RMXLitCrop.effective(it, pi)
            : { crop: it.crop || null, rotate: Number(it.rotate) || 0 };
          /* Runde 61: Reihenfolge je Seite - Vorschau, Seitennummer, Buttons. */
          const row = el('div', { class: 'lit-pdfrow' });
          const shown = window.RMXLitCrop && typeof window.RMXLitCrop.applyCrop === 'function'
            ? window.RMXLitCrop.applyCrop(cv, eff.crop, eff.rotate, '#fff')
            : cv;
          row.appendChild(shown);
          row.appendChild(el('span', { class: 'lit-pdfpage-num', text: t('imgref_page_q') + ' ' + pi }));
          const act = el('div', { class: 'lit-bar lit-pdfrow-actions' });
          act.appendChild(el('button', { class: 'lit-btn lit-btn--sm', text: '\u21BA', title: t('crop_rot_left'), 'aria-label': t('crop_rot_left'), onclick: function () {
            it.pages = it.pages || {};
            it.pages[String(pi)] = { crop: eff.crop, rotate: ((Number(eff.rotate) || 0) + 270) % 360 };
            saveProject(); openPdfEditor(it);
          } }));
          act.appendChild(el('button', { class: 'lit-btn lit-btn--sm', text: '\u21BB', title: t('crop_rot_right'), 'aria-label': t('crop_rot_right'), onclick: function () {
            it.pages = it.pages || {};
            it.pages[String(pi)] = { crop: eff.crop, rotate: ((Number(eff.rotate) || 0) + 90) % 360 };
            saveProject(); openPdfEditor(it);
          } }));
          act.appendChild(el('button', { class: 'lit-btn lit-btn--sm lit-btn--ico', html: ico('crop'), title: t('crop_open'), 'aria-label': t('crop_open'), onclick: function () { openDocCrop(it, pi, true); } }));
          if (it.pages && it.pages[String(pi)]) {
            act.appendChild(el('button', { class: 'lit-btn lit-btn--sm', text: t('crop_reset_item'), title: t('crop_reset_item'), 'aria-label': t('crop_reset_item'), onclick: function () {
              delete it.pages[String(pi)];
              if (!Object.keys(it.pages).length) it.pages = null;
              saveProject(); openPdfEditor(it);
            } }));
          }
          act.appendChild(el('button', { class: 'lit-btn lit-btn--sm', text: t('pdf_to_imgref'), title: t('pdf_to_imgref'), 'aria-label': t('pdf_to_imgref'), onclick: function () { pageToImgref(it, pi); } }));
          row.appendChild(act);
          rows.appendChild(row);
        });
      }

      /* Runde 60: Drehung aller Seiten entfernt - Rotation gibt es je
         Seite in den Miniaturansichten. Skalierung im Bild-Modus bleibt. */
      const tail = el('div', { class: 'lit-bar' });
      if ((it.embed || 'pdf') === 'image') {
        const mkDim = function (key, val) {
          const rowD = el('div', { class: 'lit-bar' });
          const sl = el('input', {
            class: 'lit-slider', type: 'range', min: '5', max: '100', step: '5',
            value: String(Math.round(Math.min(1, Math.max(0.05, val == null ? 1 : Number(val))) * 100)),
            'aria-label': t(key), title: t(key)
          });
          const sval = el('span', { class: 'lit-slider-val', text: sl.value + '%' });
          sl.addEventListener('input', function () { sval.textContent = sl.value + '%'; });
          rowD.appendChild(sl);
          rowD.appendChild(sval);
          return { row: rowD, sl: sl };
        };
        const wD = mkDim('embed_width', it.img_w);
        const hD = mkDim('embed_height', it.img_h);
        const applyDim = function () {
          it.img_w = (parseInt(wD.sl.value, 10) || 100) / 100;
          it.img_h = (parseInt(hD.sl.value, 10) || 100) / 100;
          saveProject();
        };
        wD.sl.addEventListener('change', applyDim);
        hD.sl.addEventListener('change', applyDim);
        tail.appendChild(wD.row);
        tail.appendChild(hD.row);
      }
      editBoxP.appendChild(tail);

      const doneBar = el('div', { class: 'lit-bar' });
      doneBar.appendChild(el('button', { class: 'lit-btn', text: t('crop_done'), onclick: function () { dlg.close(); saveProject(); if (!patchItemById(it)) renderKeepScroll(); } }));
      dlg.appendChild(doneBar);

      if (!dlg._litBackdrop) {
        dlg._litBackdrop = true;
        dlg.addEventListener('click', function (ev) { if (ev.target === dlg) dlg.close(); });
      }
      if (!dlg.open && typeof dlg.showModal === 'function') dlg.showModal();
    }).catch(function () { /* still */ });
  }

  /** Seite als Bildverweis uebernehmen (runde 50): die PDF bleibt
   *  unveraendert - aus der Seite wird ein eigenes Bild gerendert und im
   *  Bild-Editor zugeschnitten. Gehoert die PDF zu einer Literaturquelle,
   *  wird der Verweis direkt verknuepft. */
  async function pageToImgref(it, pi) {
    try {
      const uuid = it.ref;
      if (!docPreviewBlobs[uuid]) docPreviewBlobs[uuid] = window.RMX.api.download(uuid, 'pdf');
      const blob = await docPreviewBlobs[uuid];
      const cv = await window.RMX.pdfview.pageCanvas(blob, pi, 300);
      const MAX = 2000;
      let out = cv;
      if (Math.max(cv.width, cv.height) > MAX) {
        const sc = MAX / Math.max(cv.width, cv.height);
        const cv2 = document.createElement('canvas');
        cv2.width = Math.max(1, Math.round(cv.width * sc));
        cv2.height = Math.max(1, Math.round(cv.height * sc));
        cv2.getContext('2d').drawImage(cv, 0, 0, cv2.width, cv2.height);
        out = cv2;
      }
      const src = state.sources.filter(function (s) { return s.pdf_doc_id === uuid; })[0] || null;
      openImageEditor(null, {
        srcCanvas: out,
        src: src ? src.id : '',
        page: pi,
        title: src ? '' : ((state.project.documents[uuid] || {}).label || ''),
        onSaved: function () { openPdfEditor(it); }
      });
    } catch (e) { /* still */ }
  }

  /** Hochgeladenes Bild im Editor oeffnen; das Original im Projekt bleibt
   *  unangetastet, der Ausschnitt liegt nicht-destruktiv am Item. */
  /** Einbettungs-Optionen fuer Dokument-Items (runde 35): ganze PDF-Seiten
   *  oder Raster-Bild (300 dpi), Drehung, Breite/Hoehe als Anteil der
   *  Dokumentbreite/-hoehe (1 = maximal, Proportionen bleiben erhalten). */
  function renderDocPreview(host, it) {
    const uuid = it && it.ref;
    if (!uuid || !window.RMX || !window.RMX.api) { host.innerHTML = ''; return; }
    /* Runde 58: Seiten immer als Bildergalerie - bis zu drei nebeneinander,
       zentriert, horizontal scrollbar, sobald der Container zu schmal ist.
       PDF-Seiten werden einfach als Bilder gerastert; Zuschnitt/Drehung
       gelten pro Seite wie im Export (wirksame Werte, Runde 44). */
    loadPdfview().then(function () {
      if (!docPreviewBlobs[uuid]) docPreviewBlobs[uuid] = window.RMX.api.download(uuid, 'pdf');
      return docPreviewBlobs[uuid];
    }).then(function (blob) {
      return window.RMX.load.pdfLib().then(function () { return blob.arrayBuffer(); })
        .then(function (ab) { return PDFLib.PDFDocument.load(ab); })
        .then(function (inner) { return { blob: blob, n: inner.getPageCount() }; });
    }).then(function (r) {
      if (!host.isConnected) return;
      host.innerHTML = '';
      const from = Math.max(1, Math.floor(Number(it.page_from)) || 1);
      const to = Math.min(r.n, Math.max(from, Math.floor(Number(it.page_to)) || r.n));
      let chain = Promise.resolve();
      for (let pi = from; pi <= to; pi++) {
        chain = chain.then(function () {
          if (!host.isConnected) return null;
          return window.RMX.pdfview.pageCanvas(r.blob, pi, 120);
        }).then(function (cv) {
          if (!cv || !host.isConnected) return;
          const cell = el('div', { class: 'lit-gallery-cell' });
          const eff = window.RMXLitCrop && typeof window.RMXLitCrop.effective === 'function'
            ? window.RMXLitCrop.effective(it, pi)
            : { crop: it.crop || null, rotate: Number(it.rotate) || 0 };
          let shown = cv;
          if (window.RMXLitCrop && (eff.crop || (Number(eff.rotate) || 0))) {
            shown = window.RMXLitCrop.applyCrop(cv, eff.crop, eff.rotate, '#fff');
          }
          shown.className = 'lit-gallery-img';
          cell.appendChild(shown);
          host.appendChild(cell);
        });
      }
      return chain;
    }).catch(function () { if (host.isConnected) host.innerHTML = ''; });
  }


  /** Lokales Bild hochladen (runde 23): Datei waehlen, verkleinern und als
   *  Data-URL im Projekt speichern (Bilder gibt es auf dem reMarkable
   *  selbst nicht - darum wird das Bild direkt in der Ansicht gezeigt und
   *  beim PDF-Export eingebettet). */
  function pickImageFile(onPicked) {
    const inp = el('input', { type: 'file', accept: 'image/*' });
    inp.addEventListener('change', function () {
      const f = inp.files && inp.files[0];
      if (f) onPicked(f);
    });
    inp.click();
  }
  /* Verlustfreie Uebernahme (runde 31): kleine PNG/JPEG-Dateien wandern
     byte-genau als Data-URL ins Projekt (FileReader, ohne Neukodierung).
     Nur uebergrosse Bilder werden verkleinert - PNG bleibt PNG (mit
     Transparenz, PDF-Export kann beides einbetten), Fotos bleiben JPEG in
     hoher Qualitaet. Fremdformate (WebP/GIF/SVG) werden fuer den PDF-Export
     nach JPEG (weisser Grund) bzw. PNG konvertiert. */
  const IMG_MAX_DIM = 2000;      // laengste Kante fuer den Durchlauf
  const IMG_MAX_BYTES = 500000;  // und max. Dateigroesse (Speicher-Schutz)
  function shrinkImage(file, cb) {
    const type = String(file.type || '').toLowerCase();
    const direct = (type === 'image/png' || type === 'image/jpeg') && file.size <= IMG_MAX_BYTES;
    const url = URL.createObjectURL(file);
    const img = new Image();
    const readDirect = function () {
      const fr = new FileReader();
      fr.onload = function () { cb(String(fr.result)); };
      fr.onerror = function () { cb(null); };
      fr.readAsDataURL(file);
    };
    img.onload = function () {
      try {
        const w = img.width || 1, h = img.height || 1;
        /* Verlustfrei: im Rahmen von Groesse und Kantenlaenge wird die
           Originaldatei 1:1 uebernommen. */
        if (direct && Math.max(w, h) <= IMG_MAX_DIM) {
          URL.revokeObjectURL(url);
          readDirect();
          return;
        }
        const MAX = IMG_MAX_DIM;
        const scale = Math.min(1, MAX / Math.max(w, h));
        const cv = document.createElement('canvas');
        cv.width = Math.max(1, Math.round(w * scale));
        cv.height = Math.max(1, Math.round(h * scale));
        const ctx = cv.getContext('2d');
        const keepAlpha = type === 'image/png' || type === 'image/gif';
        /* Weisser Grund fuer alles, was JPEG wird: transparente Flaechen
           wuerden sonst schwarz. PNG-Behandlung behaelt Transparenz. */
        if (!keepAlpha) {
          ctx.fillStyle = '#fff';
          ctx.fillRect(0, 0, cv.width, cv.height);
        }
        ctx.drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url);
        if (keepAlpha) cb(cv.toDataURL('image/png'));
        else cb(cv.toDataURL('image/jpeg', 0.92));
      } catch (e) { URL.revokeObjectURL(url); cb(null); }
    };
    img.onerror = function () { URL.revokeObjectURL(url); cb(null); };
    img.src = url;
  }
  /** Bild-Upload (runde 35): EINE Funktion fuer beide Einstiege - der
   *  fruehere Doppel-Code (addUploadedImage/pickImage) ist zusammengelegt.
   *  Datei waehlen, verkleinern und nur im Projekt ablegen; Titel,
   *  Beschreibung und Quellenangabe pflegt man direkt am Bild. */
  /** Dokument vom Geraet waehlen (4.1): Live-Baum, kompakte Liste ohne
   *  Upload/Download, Details oder Vorschau — nur auswaehlen und einfuegen.
   *  Runde 27: der Baum wird beim Start vorgeladen und im Cache gehalten
   *  (schnell, ohne Wartezeit); ein Refresh-Knopf laedt bei Bedarf neu,
   *  die zuletzt veraenderten Dateien stehen oben. */
  async function pickDocument(onCollect) {
    const dlg = document.getElementById('lit-dialog');
    dlg.className = 'lit-dialog';
    clear(dlg);
    dlg.appendChild(el('h3', { class: 'lit-hero-head', text: t('pick_doc') }));
    dlg.appendChild(el('p', { class: 'lit-hint', text: t('pick_sub') }));
    /* Kompakte Suche (runde 26): filtert Name und Pfad, ohne die grosse
       Dateimanager-Suche nachzubauen. */
    const bar = el('div', { class: 'lit-bar' });
    const q = el('input', { class: 'lit-input lit-input--grow', type: 'search', placeholder: t('pick_search'), 'aria-label': t('search') });
    bar.appendChild(q);
    const list = el('div', { class: 'lit-list lit-list--pick' });
    const refresh = el('button', {
      class: 'lit-btn lit-btn--sm', html: ico('undo') + '<span class="lit-btn-lbl">' + t('pick_refresh') + '</span>',
      title: t('pick_refresh'), 'aria-label': t('pick_refresh'),
      onclick: async function () {
        clear(list);
        list.appendChild(el('p', { class: 'lit-hint', text: t('dev_searching') }));
        invalidateDeviceIndex();
        try { await deviceIndex(); } catch (e) { /* leere Liste genuegt */ }
        buildEntries(); drawRows();
      }
    });
    bar.appendChild(refresh);
    dlg.appendChild(bar);
    dlg.appendChild(list);
    dlg.appendChild(el('button', { class: 'lit-btn lit-btn--ghost', text: t('src_cancel'), onclick: function () { dlg.close(); } }));
    /* Auch ohne Auswahl schliessen: Klick neben den Dialog (Backdrop). */
    if (!dlg._litBackdrop) {
      dlg._litBackdrop = true;
      dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
    }
    let entries = [];
    /* Absteigend nach Aenderungsdatum (runde 28): frische Uploads stehen
       automatisch oben, naeher an dem, was man gerade gesendet hat. */
    const buildEntries = function () {
      const items = deviceIndex._items || [];
      entries = items.slice().sort(function (a, b) { return String(b.modified || '').localeCompare(String(a.modified || '')); }).map(function (it) {
        const parts = String(it.path).split('/');
        return { id: it.id, name: parts[parts.length - 1], folder: parts.slice(0, -1).join('/') || '/', modified: it.modified || '' };
      });
    };
    const mkRow = function (en) {
      const row = el('button', { class: 'lit-row lit-row--pick', type: 'button' });
      /* Titel und Pfad je eigene Zeile, zu lange Eintraege werden
         abgeschnitten (CSS); vollstaendig sichtbar bei Hover/Beruehren. */
      row.appendChild(el('span', { class: 'lit-row-main', text: en.name }));
      row.appendChild(el('span', { class: 'lit-row-sub', text: en.folder }));
      row.title = en.folder && en.folder !== '/' ? en.folder + '/' + en.name : en.name;
      row.addEventListener('click', function () {
        /* Zweiter Schritt (runde 32): Seitenbereich waehlen - leer bedeutet
           das ganze Dokument. Dieselbe Datei kann mehrfach mit unter-
           schiedlichen Bereichen referenziert werden. */
        showPageStep(en);
      });
      return row;
    };
    const showPageStep = function (en) {
      clear(list);
      const box = el('div', { class: 'lit-pages' });
      box.appendChild(el('span', { class: 'lit-row-main', text: en.name }));
      box.appendChild(el('p', { class: 'lit-hint', text: t('page_hint') }));
      const row = el('div', { class: 'lit-bar' });
      const fromInp = el('input', { class: 'lit-input lit-pageinp', type: 'number', min: '1', placeholder: t('page_from'), 'aria-label': t('page_from') });
      const toInp = el('input', { class: 'lit-input lit-pageinp', type: 'number', min: '1', placeholder: t('page_to'), 'aria-label': t('page_to') });
      row.appendChild(fromInp);
      row.appendChild(el('span', { class: 'lit-pagefields-dash', text: '\u2013', 'aria-hidden': 'true' }));
      row.appendChild(toInp);
      row.appendChild(el('button', {
        class: 'lit-btn lit-btn--primary', text: t('lit_add'),
        onclick: function () {
          const rawFrom = fromInp.value.trim();
          const rawTo = toInp.value.trim();
          let pageFrom = null, pageTo = null;
          if (rawFrom || rawTo) {
            pageFrom = parseInt(rawFrom || '1', 10);
            pageTo = parseInt(rawTo || rawFrom, 10);
            if (!pageFrom || !pageTo || pageFrom < 1 || pageTo < pageFrom) {
              toast(t('page_bad'));
              return;
            }
          }
          dlg.close();
          // {id:null}-Konvention: Item zuerst ohne Referenz anlegen lassen,
          // dann die UUID setzen — so wird der Status-Check nicht umgangen.
          onCollect({ id: en.id, page_from: pageFrom, page_to: pageTo });
        }
      }));
      box.appendChild(row);
      box.appendChild(el('button', { class: 'lit-btn lit-btn--ghost', text: t('src_cancel'), onclick: function () { drawRows(); } }));
      list.appendChild(box);
      fromInp.focus();
    };
    const drawRows = function () {
      clear(list);
      const needle = q.value.trim().toLowerCase();
      const shown = !needle ? entries : entries.filter(function (en) {
        return (en.name + ' ' + en.folder).toLowerCase().indexOf(needle) >= 0;
      });
      if (!entries.length) { list.appendChild(el('p', { class: 'lit-empty', text: t('pick_none') })); return; }
      if (!shown.length) { list.appendChild(el('p', { class: 'lit-empty', text: t('no_results') })); return; }
      shown.forEach(function (en) { list.appendChild(mkRow(en)); });
    };
    q.addEventListener('input', drawRows);
    /* Cache verwenden: deviceIndex() wurde beim Start vorgeladen. */
    try { await deviceIndex(); } catch (e) { /* entries bleibt leer */ }
    buildEntries(); drawRows();
    dlg.showModal();
    q.focus();
  }

  /** Zitat auswaehlen (runde 33): NUR aus der Literaturliste des Projekts
   *  (hinzugefuegte Quellen) - Suche statt Dropdown, max. 3 Treffer, je
   *  angezeigt wie im Quellenverzeichnis (Nummer + formatierter Eintrag). */
  function pickCitation(onPick) {
    const dlg = document.getElementById('lit-dialog');
    dlg.className = 'lit-dialog';
    clear(dlg);
    dlg.appendChild(el('h3', { class: 'lit-hero-head', text: t('cite_pick') }));
    dlg.appendChild(el('p', { class: 'lit-hint', text: t('cite_pick_hint') }));
    const bar = el('div', { class: 'lit-bar' });
    const q = el('input', { class: 'lit-input lit-input--grow', type: 'search', placeholder: t('search_ph'), 'aria-label': t('search') });
    bar.appendChild(q);
    dlg.appendChild(bar);
    const list = el('div', { class: 'lit-list lit-list--pick' });
    dlg.appendChild(list);
    /* Genau die Darstellung des Quellenverzeichnisses: dieselbe Liste,
       dieselbe Reihenfolge (alpha/manuell), dieselben Nummern. */
    const p = state.project;
    const included = ((p.literature_list && p.literature_list.included_sources) || [])
      .map(function (id) { return sourcesById()[id]; }).filter(Boolean);
    const entries = F.bibliographyList(included, state.profile || defaultProfile(), {
      sort: p.literature_list && p.literature_list.manual_order ? 'manual' : 'alpha',
      manual_order: p.literature_list && p.literature_list.manual_order,
      enumeration_style: p.enumeration_style
    });
    const draw = function () {
      clear(list);
      if (!entries.length) { list.appendChild(el('p', { class: 'lit-empty', text: t('cite_none') })); return; }
      const needle = q.value.trim().toLowerCase();
      let shown = entries;
      if (needle) {
        shown = entries.filter(function (e) {
          const s = e.source;
          const hay = [s.title, s.year, s.doi, s.isbn, s.container_title, s.publisher, e.text,
            (s.authors || []).map(function (a) { return a.family + ' ' + a.given; }).join(' ')
          ].filter(Boolean).join(' ').toLowerCase();
          return hay.indexOf(needle) >= 0;
        });
      }
      if (!shown.length) { list.appendChild(el('p', { class: 'lit-empty', text: t('no_results') })); return; }
      shown.slice(0, 3).forEach(function (e) {
        const row = el('button', { class: 'lit-row lit-row--pick', type: 'button' });
        row.appendChild(el('span', { class: 'lit-row-main', text: e.label + ' ' + e.text }));
        row.addEventListener('click', function () { dlg.close(); onPick(e.source); });
        list.appendChild(row);
      });
    };
    q.addEventListener('input', draw);
    if (!dlg._litBackdrop) {
      dlg._litBackdrop = true;
      dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
    }
    dlg.showModal();
    q.focus();
    draw();
  }

  /** Bild aus den Bildverweisen waehlen (runde 53): legt ein Bild-Item an,
   *  das einen bestehenden Bildverweis referenziert. Upload passiert nur
   *  beim manuellen Anlegen von Verweisen (Container Bildverweise). */
  function pickImgref(onPick) {
    const dlg = document.getElementById('lit-dialog');
    if (!dlg) return;
    const refs = state.project.imgrefs || {};
    const ids = Object.keys(refs);
    dlg.className = 'lit-dialog';
    clear(dlg);
    dlg.appendChild(el('h3', { class: 'lit-hero-head', text: t('item_add_imgref') }));
    if (!ids.length) {
      dlg.appendChild(el('p', { class: 'lit-hint', text: t('imgref_none_hint') }));
      const bar0 = el('div', { class: 'lit-bar' });
      bar0.appendChild(el('button', { class: 'lit-btn', text: t('src_cancel'), onclick: function () { dlg.close(); } }));
      dlg.appendChild(bar0);
    } else {
      const listP = el('div', { class: 'lit-list lit-list--pick' });
      ids.forEach(function (rid) {
        const rowP = el('button', { class: 'lit-row lit-row--pick', type: 'button' });
        rowP.appendChild(el('span', { class: 'lit-row-main', text: imgrefLabel(refs[rid]) }));
        rowP.addEventListener('click', function () { dlg.close(); onPick(rid); });
        listP.appendChild(rowP);
      });
      dlg.appendChild(listP);
    }
    if (!dlg._litBackdrop) {
      dlg._litBackdrop = true;
      dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
    }
    dlg.showModal();
  }

  /* ------------------------- Bildverweise (runde 49) ------------------------- */

  function imgrefList() {
    const p = state.project;
    if (!p.imgrefs) p.imgrefs = {};
    return p.imgrefs;
  }

  /** Quellzeile eines Bildverweises: Dokument-Fall ueber die Literatur-
   *  quelle, eigener Fall aus den gepflegten Angaben. */
  function imgrefLabel(ir) {
    if (!ir) return '';
    if (ir.kind === 'doc') {
      const s = sourcesById()[ir.src];
      if (!s) return ir.title || '';
      return F.shortTitle(s) + (s.year ? ' (' + s.year + ')' : '') + (ir.page ? ', ' + t('imgref_page_short') + ' ' + ir.page : '');
    }
    return (ir.authors ? ir.authors + ' ' : '') + (ir.year ? '(' + ir.year + ') ' : '') + (ir.title || '');
  }

  /** Bild-Editor (runde 49): Rahmen (lit-crop) und Angaben in EINEM Dialog.
   *  entry: existierender Bildverweis oder null (neu). o: { srcCanvas,
   *  dataUrl, src, page, fromItem } - neu angelegte Eintraege landen erst
   *  beim Uebernehmen im Projekt. */
  /** Buendigkeit in der Ansicht: links/mittig/rechts. */
  function styleItemAlign(elm, align) {
    elm.style.display = 'block';
    if (align === 'left') { elm.style.marginLeft = '0'; elm.style.marginRight = 'auto'; }
    else if (align === 'right') { elm.style.marginLeft = 'auto'; elm.style.marginRight = '0'; }
    else { elm.style.marginLeft = 'auto'; elm.style.marginRight = 'auto'; }
  }

  /** Teil als PDF vorrendern (weisse Seite, Seitenraender links/rechts,
   *  Breite und Buendigkeit wie im Export), als Bild zeigen und weisse
   *  Raender oberhalb/unterhalb des Teils abschneiden. */
  function buildStyledPreview(host, partCv, o) {
    const ready = (window.RMX && window.RMX.load && window.RMX.load.pdfLib && window.RMX.pdfview)
      ? window.RMX.load.pdfLib() : Promise.reject(new Error('pdf-lib fehlt'));
    ready.then(function () { return PDFLib.PDFDocument.create(); }).then(function (doc) {
      const dataUrl = partCv.toDataURL('image/jpeg', 0.92);
      const b64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let bi = 0; bi < bin.length; bi++) bytes[bi] = bin.charCodeAt(bi);
      return doc.embedJpg(bytes).then(function (emb) { return { doc: doc, emb: emb }; });
    }).then(function (rI) {
      const PW = 595.28, PH = 841.89, MG = 72;
      const page = rI.doc.addPage([PW, PH]);
      const textW = PW - MG * 2;
      const w = textW * Math.min(100, Math.max(5, Number(o.width_pct) || 100)) / 100;
      const h = rI.emb.height * (w / rI.emb.width);
      const x = o.align === 'left' ? MG : o.align === 'right' ? PW - MG - w : MG + (textW - w) / 2;
      page.drawImage(rI.emb, { x: x, y: PH - MG - h, width: w, height: h });
      return Promise.resolve(rI.doc.save());
    }).then(function (bytes) {
      return window.RMX.pdfview.pageCanvas(new Blob([bytes], { type: 'application/pdf' }), 1, 150);
    }).then(function (cvFull) {
      if (!host.isConnected) return;
      host.innerHTML = '';
      host.appendChild(window.RMXLitCrop.trimWhiteTopBottom(cvFull));
    }).catch(function () {
      /* Fallback ohne PDF: Teil direkt zeigen. */
      if (!host.isConnected) return;
      host.innerHTML = '';
      partCv.style.maxWidth = '100%';
      partCv.style.maxHeight = '320px';
      host.appendChild(partCv);
    });
  }

  function openImageEditor(entry, o) {
    const opts = o || {};
    if (!window.RMXLitCrop) return;
    const isNew = !entry;
    const draft = entry
      ? JSON.parse(JSON.stringify(entry))
      : {
          id: 'ir_' + PR.uuid().slice(0, 8), kind: opts.src ? 'doc' : 'own',
          title: opts.title || '', caption: '', data: opts.dataUrl || '', src: opts.src || '',
          page: opts.page || null, authors: '', year: '', rotate: 0, crop: null
        };
    if (isNew && opts.fromItem && opts.dataUrl) {
      /* Alt-Item: Zuschnitt/Drehung wandern beim Uebernehmen in den Verweis. */
      draft.rotate = Number(opts.fromItem.rotate) || 0;
    }
    /* Runde 59: Elementbreite und Buendigkeit im Bild-Editor pflegen -
       Anfangswert vom ersten verwendenden Element uebernehmen. */
    draft.width_pct = 100;
    draft.align = 'center';
    (function () {
      let foundI = null;
      PR.walkItems(state.project, function (w) {
        if (foundI || w.type !== 'image' || w.imgref !== draft.id) return;
        foundI = w;
      });
      if (opts.fromItem) foundI = opts.fromItem;
      if (foundI) {
        if (foundI.width_pct != null) draft.width_pct = Number(foundI.width_pct) || 100;
        if (foundI.align) draft.align = foundI.align;
      }
    })();
    const start = function (cv) {
      /* Runde 57: aus einer PDF-Seite gezogene Bildverweise merken sich das
         gerenderte Bild als Data-URL (wie Uploads, laengste Kante 2000) -
         so erscheinen sie in der Ansicht und im Export, nicht nur hier. */
      if (!draft.data && cv && typeof cv.toDataURL === 'function') {
        const MAXC = 2000;
        let outC = cv;
        if (Math.max(cv.width, cv.height) > MAXC) {
          const scC = MAXC / Math.max(cv.width, cv.height);
          const cv2C = document.createElement('canvas');
          cv2C.width = Math.max(1, Math.round(cv.width * scC));
          cv2C.height = Math.max(1, Math.round(cv.height * scC));
          cv2C.getContext('2d').drawImage(cv, 0, 0, cv2C.width, cv2C.height);
          outC = cv2C;
        }
        draft.data = outC.toDataURL('image/jpeg', 0.92);
      }
      window.RMXLitCrop.open({
        src: cv, title: draft.title || t('imgref_editor'), hint: '',
        id: draft.id,
        crop: draft.crop || null,
        /* Runde 54: Vorschau-Tab im Ausschneiden-Editor. */
        previewBuild: function (boxP, cropP) {
          clear(boxP);
          const cvP2 = window.RMXLitCrop.applyCrop(cv, cropP || null, 0, null);
          /* Runde 60: stilgetreue Vorschau - der Teil wird als PDF mit
             Seitenraendern vorgerendert (Breite/Buendigkeit angewendet),
             als Bild gezeigt; weiss oben/unten wird abgeschnitten. */
          const pvHost = el('div', { class: 'lit-styledprev-host' });
          boxP.appendChild(pvHost);
          buildStyledPreview(pvHost, cvP2, { width_pct: draft.width_pct, align: draft.align });
          if (draft.title) boxP.appendChild(el('div', { class: 'lit-imgtitle', text: draft.title }));
          if (draft.caption) boxP.appendChild(el('p', { class: 'lit-hint', text: draft.caption }));
          boxP.appendChild(el('p', { class: 'lit-citeview-c', text: imgrefLabel({ kind: draft.kind === 'doc' ? 'doc' : 'own', src: draft.src, page: draft.page, authors: draft.authors, year: draft.year, title: draft.title }) }));
        },
        t: function (k) { return t(k); },
        buildFields: function (host) {
          const tIn = el('input', { class: 'lit-input', value: draft.title || '', placeholder: t('img_title'), 'aria-label': t('img_title') });
          tIn.addEventListener('input', function () { draft.title = tIn.value; });
          host.appendChild(tIn);
          const cIn = el('input', { class: 'lit-input', value: draft.caption || '', placeholder: t('img_desc'), 'aria-label': t('img_desc') });
          cIn.addEventListener('input', function () { draft.caption = cIn.value; });
          host.appendChild(cIn);
          const own = el('div', {});
          const aIn = el('input', { class: 'lit-input', value: draft.authors || '', placeholder: t('src_authors'), 'aria-label': t('src_authors') });
          aIn.addEventListener('input', function () { draft.authors = aIn.value; });
          const yIn = el('input', { class: 'lit-input', value: draft.year || '', placeholder: t('src_year'), 'aria-label': t('src_year') });
          yIn.addEventListener('input', function () { draft.year = yIn.value; });
          own.appendChild(aIn);
          own.appendChild(yIn);
          host.appendChild(own);
          /* Runde 59: Elementbreite (Slider) und Buendigkeit (links/
             mittig/rechts) - beide Felder ueber die volle Breite. */
          const wRow59 = el('div', { class: 'lit-imgfields-row' });
          const wSl59 = el('input', { class: 'lit-slider', type: 'range', min: '5', max: '100', step: '5', value: String(Math.min(100, Math.max(5, Number(draft.width_pct) || 100))), 'aria-label': t('img_width'), title: t('img_width') });
          const wVal59 = el('span', { class: 'lit-slider-val', text: wSl59.value + '%' });
          wSl59.addEventListener('input', function () { wVal59.textContent = wSl59.value + '%'; });
          wSl59.addEventListener('change', function () { draft.width_pct = parseInt(wSl59.value, 10) || 100; });
          wRow59.appendChild(wSl59);
          wRow59.appendChild(wVal59);
          host.appendChild(wRow59);
          const aSel59 = el('select', { class: 'lit-input lit-input--full', 'aria-label': t('img_align'), title: t('img_align') });
          [['left', 'img_align_left'], ['center', 'img_align_center'], ['right', 'img_align_right']].forEach(function (oA) {
            const opA = el('option', { value: oA[0], text: t(oA[1]) });
            if ((draft.align || 'center') === oA[0]) opA.selected = true;
            aSel59.appendChild(opA);
          });
          aSel59.addEventListener('change', function () { draft.align = aSel59.value; });
          host.appendChild(aSel59);
        },
        collect: function () {
          return { title: draft.title, caption: draft.caption, kind: draft.kind, authors: draft.authors, year: draft.year, src: draft.src, page: draft.page, width_pct: parseInt(draft.width_pct, 10) || 100, align: draft.align || 'center' };
        },
        onDone: function (c) {
          if (!c) return;
          draft.crop = c.w >= 0.999 && c.h >= 0.999 ? null : { x: c.x, y: c.y, w: c.w, h: c.h };
          imgrefList()[draft.id] = draft;
          if (opts.fromItem && isNew) {
            opts.fromItem.imgref = draft.id;
            opts.fromItem.crop = null;
            opts.fromItem.rotate = 0;
          }
          /* Runde 59: Breite und Buendigkeit auf alle Elemente uebernehmen,
             die diesen Bildverweis verwenden. */
          PR.walkItems(state.project, function (w) {
            if (w.type === 'image' && w.imgref === draft.id) { w.width_pct = c.width_pct; w.align = c.align; }
          });
          saveProject(); renderKeepScroll();
          if (opts.onSaved) opts.onSaved(draft);
        }
      });
    };
    if (opts.srcCanvas) { start(opts.srcCanvas); return; }
    if (!draft.data) return;
    /* Das gezeigte Bild ist bereits gedreht; der Rahmen bezieht sich darauf. */
    window.RMXLitCrop.applyCropFromUrl(draft.data, null, Number(draft.rotate) || 0, null).then(start).catch(function () { /* still */ });
  }

  /** Bildverweis aus einer PDF-Seite (runde 49): Quelle mit Geraete-PDF
   *  waehlen, Seite angeben, Seite als Bild rendern und im Bild-Editor
   *  zuschneiden - abgelegt wird der Verweis mit Literaturverweis. */
  function openImgRefFromDoc() {
    const docs = state.sources.filter(function (s) { return s.pdf_doc_id; });
    const dlg = document.getElementById('lit-dialog');
    if (!dlg) return;
    if (!docs.length) {
      dlg.className = 'lit-dialog';
      clear(dlg);
      dlg.appendChild(el('h3', { class: 'lit-hero-head', text: t('imgref_add_doc') }));
      dlg.appendChild(el('p', { class: 'lit-hint', text: t('imgref_no_docs') }));
      const cl = el('button', { class: 'lit-btn', text: t('src_cancel'), onclick: function () { dlg.close(); } });
      dlg.appendChild(cl);
      if (!dlg.open && typeof dlg.showModal === 'function') dlg.showModal();
      return;
    }
    loadPdfview().then(function () {
      dlg.className = 'lit-dialog';
      clear(dlg);
      dlg.appendChild(el('h3', { class: 'lit-hero-head', text: t('imgref_pick_doc') }));
      const list = el('div', { class: 'lit-list' });
      docs.forEach(function (s) {
        const row = el('button', { class: 'lit-row lit-row--pick', type: 'button' });
        row.appendChild(el('span', { class: 'lit-row-main', text: F.shortTitle(s) + (s.year ? ' (' + s.year + ')' : '') }));
        row.addEventListener('click', function () {
          dlg.close();
          const dlg2 = document.getElementById('lit-dialog');
          dlg2.className = 'lit-dialog';
          clear(dlg2);
          dlg2.appendChild(el('h3', { class: 'lit-hero-head', text: t('imgref_add_doc') }));
          const bar = el('div', { class: 'lit-bar' });
          const pIn = el('input', { class: 'lit-input lit-input--sm', type: 'number', min: '1', step: '1', value: '1', 'aria-label': t('imgref_page_q') });
          bar.appendChild(pIn);
          bar.appendChild(el('button', { class: 'lit-btn', text: t('crop_done'), onclick: function () {
            const page = Math.max(1, parseInt(pIn.value, 10) || 1);
            dlg2.close();
            renderImgRefFromPdf(s, page);
          } }));
          dlg2.appendChild(bar);
          if (!dlg2.open && typeof dlg2.showModal === 'function') dlg2.showModal();
          pIn.focus();
        });
        list.appendChild(row);
      });
      dlg.appendChild(list);
      if (!dlg.open && typeof dlg.showModal === 'function') dlg.showModal();
    }).catch(function () { /* still */ });
  }

  async function renderImgRefFromPdf(s, page) {
    try {
      const blob = await window.RMX.api.download(s.pdf_doc_id, 'pdf');
      const cv = await window.RMX.pdfview.pageCanvas(blob, page, 300);
      /* Längste Kante begrenzen (wie beim Upload, Speicher-Schutz). */
      const MAX = 2000;
      let out = cv;
      if (Math.max(cv.width, cv.height) > MAX) {
        const sc = MAX / Math.max(cv.width, cv.height);
        const cv2 = document.createElement('canvas');
        cv2.width = Math.max(1, Math.round(cv.width * sc));
        cv2.height = Math.max(1, Math.round(cv.height * sc));
        cv2.getContext('2d').drawImage(cv, 0, 0, cv2.width, cv2.height);
        out = cv2;
      }
      openImageEditor(null, { srcCanvas: out, src: s.id, page: page });
    } catch (e) { /* still */ }
  }

  /** Bildverweise-Container (runde 49): eigene Verweisliste mit denselben
   *  Regeln wie die Literaturliste (jeder Eintrag genau einmal), eigener
   *  Check und eigene Verwaltung. */
  function renderImgRefs() {
    const p = state.project;
    const refs = p.imgrefs || {};
    const ids = Object.keys(refs);
    const box = el('details', { class: 'lit-issues' });
    box.appendChild(el('summary', { text: t('imgrefs_title') + ' (' + ids.length + ')' }));
    const inner = el('div', {});
    if (boxesState().imgrefs) box.setAttribute('open', 'open');
    box.addEventListener('toggle', function () { setBoxState('imgrefs', box.open); });
    const bar = el('div', { class: 'lit-bar' });
    bar.appendChild(el('button', { class: 'lit-btn', text: t('imgref_add_own'), onclick: function () {
      pickImageFile(function (file) {
        shrinkImage(file, function (dataUrl) {
          if (!dataUrl) { toast(t('img_up_fail')); return; }
          openImageEditor(null, { dataUrl: dataUrl });
        });
      });
    } }));
    bar.appendChild(el('button', { class: 'lit-btn', text: t('imgref_add_doc'), onclick: function () { openImgRefFromDoc(); } }));
    /* Runde 61: Bild direkt aus einem Literatur-Eintrag (PDF-Seite). */
    bar.appendChild(el('button', { class: 'lit-btn', text: t('imgref_add_lit'), onclick: function () { openImgRefFromLit(); } }));
    inner.appendChild(bar);
    /* Nutzung zaehlen: wie viele Bild-Items diesen Verweis verwenden. */
    const useCount = {};
    PR.walkItems(p, function (it) { if (it.type === 'image' && it.imgref) useCount[it.imgref] = (useCount[it.imgref] || 0) + 1; });
    if (!ids.length) inner.appendChild(el('p', { class: 'lit-empty', text: t('no_results') }));
    ids.forEach(function (rid) {
      const ir = refs[rid];
      const row = el('div', { class: 'lit-row' });
      row.appendChild(el('span', { class: 'lit-row-main', text: (ir.title || t('imgref_editor')) + ' - ' + imgrefLabel(ir) + (useCount[rid] ? ' (' + useCount[rid] + 'x)' : '') }));
      const actions = el('span', { class: 'lit-row-actions' });
      actions.appendChild(el('button', { class: 'lit-btn lit-btn--sm lit-btn--ico lit-btn--round', title: t('crop_rot_left'), 'aria-label': t('crop_rot_left'), html: ico('rotl'), onclick: function () { ir.rotate = ((Number(ir.rotate) || 0) + 270) % 360; saveProject(); renderKeepScroll(); } }));
      actions.appendChild(el('button', { class: 'lit-btn lit-btn--sm lit-btn--ico lit-btn--round', title: t('crop_rot_right'), 'aria-label': t('crop_rot_right'), html: ico('rotr'), onclick: function () { ir.rotate = ((Number(ir.rotate) || 0) + 90) % 360; saveProject(); renderKeepScroll(); } }));
      actions.appendChild(el('button', { class: 'lit-btn lit-btn--sm lit-btn--ico lit-btn--round', title: t('edit'), 'aria-label': t('edit'), html: ico('edit'), onclick: function () { openImageEditor(ir); } }));
      actions.appendChild(el('button', {
        class: 'lit-btn lit-btn--sm lit-btn--danger lit-btn--ico lit-btn--round', title: t('lit_remove'), 'aria-label': t('lit_remove'), html: ico('trash'),
        onclick: function () {
          const n = useCount[rid] || 0;
          if (n && !window.confirm(t('imgref_used_warn', { n: n }))) return;
          delete p.imgrefs[rid];
          /* Verweise im Text bleiben - ohne Referenz (der Check warnt). */
          PR.walkItems(p, function (it) { if (it.type === 'image' && it.imgref === rid) it.imgref = null; });
          saveProject(); renderKeepScroll();
        }
      }));
      row.appendChild(actions);
      inner.appendChild(row);
    });
    box.appendChild(inner);
    return box;
  }
  /* ------------------------- Zitatverweise (runde 51) ------------------------- */

  function quoteList() {
    const p = state.project;
    if (!p.quoterefs) p.quoterefs = {};
    return p.quoterefs;
  }

  /** Anzeigetext eines Zitatverweises: Textkuerzel bzw. Bild + Quelle. */
  function quoteRefLabel(qr) {
    if (!qr) return '';
    const d = quoteCiteData(qr);
    const src = d.src ? sourcesById()[d.src] : null;
    const srcTxt = src
      ? F.shortTitle(src) + (src.year ? ' (' + src.year + ')' : '')
      : ((d.authors ? d.authors + ' ' : '') + (d.year ? '(' + d.year + ') ' : '') + (d.title || ''));
    if (qr.kind === 'image') {
      const ir = qr.imgref && state.project.imgrefs ? state.project.imgrefs[qr.imgref] : null;
      return t('quote_kind_image') + (ir ? ' - ' + (ir.title || t('imgref_editor')) : '') + (srcTxt ? ' - ' + srcTxt : '');
    }
    const tx = (qr.text || '').trim();
    const excerpt = tx.slice(0, 60) + (tx.length > 60 ? '\u2026' : '');
    return (excerpt ? '\u201E' + excerpt + '\u201C - ' : '') + srcTxt;
  }

  /** Quellzeile eines Zitatverweises fuer Vorschau und PDF. */
  /* Runde 56: effektive Angaben eines Zitatverweises - fehlen Quelle oder
     eigene Angaben, werden sie vom Bildverweis geerbt (Dokument-Verweis:
     Quelle + Seite, eigener Fall: Autor/Jahr/Titel). So zieht ein Zitat
     nachtraeglich nach, wenn dem Bildverweis spaeter erst eine Quelle
     zugeordnet wird; von Hand gesetzte Angaben im Zitat gewinnen. */
  function quoteCiteData(qr) {
    const d = {
      src: (qr && qr.src) || '',
      page: (qr && qr.page) || '',
      authors: (qr && qr.authors) || '',
      year: (qr && qr.year) || '',
      title: (qr && qr.title) || ''
    };
    const ir = qr && qr.kind === 'image' && qr.imgref && state.project.imgrefs ? state.project.imgrefs[qr.imgref] : null;
    if (ir) {
      if (!d.src && ir.kind === 'doc') {
        d.src = ir.src || '';
        if (!d.page && ir.page) d.page = String(ir.page);
      } else if (!d.src && !d.authors && !d.title) {
        d.authors = ir.authors || '';
        d.year = ir.year || '';
        d.title = ir.title || '';
      }
    }
    return d;
  }

  function quoteCiteLine(qr, prof) {
    if (!qr) return '';
    const d = quoteCiteData(qr);
    const src = d.src ? sourcesById()[d.src] : null;
    if (src) return F.inText(src, prof || state.profile || defaultProfile(), d.page);
    return (d.authors ? d.authors + ' ' : '') + (d.year ? '(' + d.year + ') ' : '') + (d.title || '') + (d.page ? ', ' + t('imgref_page_short') + ' ' + d.page : '');
  }

  /** Zitat-Editor (runde 51): Art (Freitext/Bild), Inhalt und Quelle in
   *  EINEM Dialog. Neue Eintraege landen beim Uebernehmen in der Liste. */
  function openQuoteEditor(entry, o) {
    const opts = o || {};
    const draft = entry
      ? JSON.parse(JSON.stringify(entry))
      : {
          id: 'qr_' + PR.uuid().slice(0, 8), kind: 'text',
          text: '', imgref: null, src: opts.src || '', page: opts.page || '',
          authors: '', year: '', title: ''
        };
    const dlg = document.getElementById('lit-dialog');
    if (!dlg) return;
    dlg.className = 'lit-dialog';
    clear(dlg);
    const headRowQ = el('div', { class: 'lit-dlg-head' });
    headRowQ.appendChild(el('span', { class: 'lit-dlg-title', text: t('quote_editor_title') }));
    headRowQ.appendChild(el('span', { class: 'lit-dlg-id', text: draft.id || '' }));
    dlg.appendChild(headRowQ);
    /* Runde 54/60: Tabs - Bearbeiten vs. Vorschau, direkt unterm Kopf. */
    const editBoxQ = el('div', { class: 'lit-tabedit' });
    const prevBoxQ = el('div', { class: 'lit-tabprev' });
    prevBoxQ.hidden = true;
    dlg.appendChild(litEditorTabs(editBoxQ, prevBoxQ, function () { drawPrevQ(); }));
    dlg.appendChild(editBoxQ);
    dlg.appendChild(prevBoxQ);
    const kindSel = el('select', { class: 'lit-input', 'aria-label': t('quote_kind'), title: t('quote_kind') });
    [['text', 'quote_kind_text'], ['image', 'quote_kind_image']].forEach(function (pair) {
      const op = el('option', { value: pair[0], text: t(pair[1]) });
      if (draft.kind === pair[0]) op.selected = true;
      kindSel.appendChild(op);
    });
    editBoxQ.appendChild(kindSel);
    /* Bild-Fall: Bildverweis waehlen, Quelle daraus uebernehmen. */
    const imgBox = el('div', {});
    const imgSel = el('select', { class: 'lit-input', 'aria-label': t('quote_pick_imgref'), title: t('quote_pick_imgref') });
    imgSel.appendChild(el('option', { value: '', text: t('quote_ref_none') }));
    Object.keys(state.project.imgrefs || {}).forEach(function (rid) {
      const opt = el('option', { value: rid, text: imgrefLabel(state.project.imgrefs[rid]) });
      if (draft.imgref === rid) opt.selected = true;
      imgSel.appendChild(opt);
    });
    /* Runde 56: Vererbung aus dem Bildverweis - Quelle (Dokument-Fall) bzw.
       Autor/Jahr/Titel (eigener Fall) werden uebernommen und bei jedem
       Bildwechsel neu angezogen; gemerkte geerbte Werte werden dabei frei-
       gegeben, von Hand gesetzte Angaben bleiben erhalten. */
    let inh = { src: null, page: null, authors: null, year: null, title: null };
    const inheritFromImgref = function () {
      const ir = draft.imgref && state.project.imgrefs ? state.project.imgrefs[draft.imgref] : null;
      if (inh.src !== null && draft.src === inh.src) draft.src = '';
      if (inh.page !== null && (draft.page || '') === inh.page) draft.page = '';
      if (inh.authors !== null && (draft.authors || '') === inh.authors) draft.authors = '';
      if (inh.year !== null && (draft.year || '') === inh.year) draft.year = '';
      if (inh.title !== null && (draft.title || '') === inh.title) draft.title = '';
      inh = { src: null, page: null, authors: null, year: null, title: null };
      if (!ir) return;
      if (ir.kind === 'doc' && ir.src && !draft.src) {
        draft.src = ir.src;
        inh.src = ir.src;
        if (ir.page) { draft.page = String(ir.page); inh.page = draft.page; }
      } else if (!(ir.kind === 'doc' && ir.src) && !draft.authors && !draft.title) {
        draft.authors = ir.authors || '';
        draft.year = ir.year || '';
        draft.title = ir.title || '';
        inh.authors = draft.authors; inh.year = draft.year; inh.title = draft.title;
      }
    };
    imgSel.addEventListener('change', function () {
      draft.imgref = imgSel.value || null;
      inheritFromImgref();
      draw2();
    });
    imgBox.appendChild(imgSel);
    editBoxQ.appendChild(imgBox);
    /* Text-Fall: Freitext-Zitat. */
    const textBox = el('div', {});
    const tIn = el('textarea', { class: 'lit-input lit-input--area', rows: '4', placeholder: t('quote_ph'), 'aria-label': t('quote_ph') });
    tIn.value = draft.text || '';
    tIn.addEventListener('input', function () { draft.text = tIn.value; });
    textBox.appendChild(tIn);
    editBoxQ.appendChild(textBox);
    /* Quelle: aus der Literaturliste oder eigene Angaben. */
    editBoxQ.appendChild(el('p', { class: 'lit-hint', text: t('quote_src_hint') }));
    const p = state.project;
    const srcSel = el('select', { class: 'lit-input', 'aria-label': t('quote_src_from_list'), title: t('quote_src_from_list') });
    srcSel.appendChild(el('option', { value: '', text: t('quote_src_manual') }));
    ((p.literature_list && p.literature_list.included_sources) || []).forEach(function (sid) {
      const s = sourcesById()[sid];
      if (!s) return;
      const op = el('option', { value: sid, text: F.shortTitle(s) + (s.year ? ' (' + s.year + ')' : '') });
      if (draft.src === sid) op.selected = true;
      srcSel.appendChild(op);
    });
    srcSel.addEventListener('change', function () { draft.src = srcSel.value; draw2(); });
    editBoxQ.appendChild(srcSel);
    /* Runde 61: Buendigkeit des Zitats - gilt fuer alle Verwendungsstellen. */
    const qAlRow = el('div', { class: 'lit-imgfields-row' });
    const qAlSel = el('select', { class: 'lit-input lit-input--sm', 'aria-label': t('img_align'), title: t('img_align') });
    [['left', 'img_align_left'], ['center', 'img_align_center'], ['right', 'img_align_right']].forEach(function (pairQ) {
      const opQ = el('option', { value: pairQ[0], text: t(pairQ[1]) });
      if ((draft.align || 'left') === pairQ[0]) opQ.selected = true;
      qAlSel.appendChild(opQ);
    });
    qAlSel.addEventListener('change', function () { draft.align = qAlSel.value; draw2(); });
    qAlRow.appendChild(el('span', { class: 'lit-row-sub', text: t('img_align') }));
    qAlRow.appendChild(qAlSel);
    editBoxQ.appendChild(qAlRow);
    const pageIn = el('input', { class: 'lit-input lit-input--sm', placeholder: t('page_ref_ph'), value: draft.page || '', 'aria-label': t('page_ref_ph') });
    pageIn.addEventListener('input', function () { draft.page = pageIn.value; });
    editBoxQ.appendChild(pageIn);
    const own = el('div', {});
    const aIn = el('input', { class: 'lit-input', value: draft.authors || '', placeholder: t('src_authors'), 'aria-label': t('src_authors') });
    aIn.addEventListener('input', function () { draft.authors = aIn.value; });
    const yIn = el('input', { class: 'lit-input', value: draft.year || '', placeholder: t('src_year'), 'aria-label': t('src_year') });
    yIn.addEventListener('input', function () { draft.year = yIn.value; });
    const tiIn = el('input', { class: 'lit-input', value: draft.title || '', placeholder: t('img_title'), 'aria-label': t('img_title') });
    tiIn.addEventListener('input', function () { draft.title = tiIn.value; });
    own.appendChild(aIn);
    own.appendChild(yIn);
    own.appendChild(tiIn);
    editBoxQ.appendChild(own);
    var drawPrevQ = function () {
      if (prevBoxQ.hidden) return;
      clear(prevBoxQ);
      if (draft.kind === 'image') {
        const irQ = draft.imgref && state.project.imgrefs ? state.project.imgrefs[draft.imgref] : null;
        if (irQ && irQ.data) {
          window.RMXLitCrop.applyCropFromUrl(irQ.data, irQ.crop || null, Number(irQ.rotate) || 0, null).then(function (cvQ2) {
            cvQ2.style.maxWidth = '100%';
            cvQ2.style.maxHeight = '320px';
            prevBoxQ.appendChild(cvQ2);
          }).catch(function () { /* still */ });
        } else {
          prevBoxQ.appendChild(el('p', { class: 'lit-hint', text: t('quote_ref_none') }));
        }
      } else {
        prevBoxQ.appendChild(el('p', { class: 'lit-citeview-q', text: '\u201E' + (draft.text || '') + '\u201C' }));
      }
      prevBoxQ.appendChild(el('p', { class: 'lit-citeview-c', text: quoteCiteLine(draft) }));
    };
    var draw2 = function () {
      draft.kind = kindSel.value;
      imgBox.hidden = draft.kind !== 'image';
      textBox.hidden = draft.kind !== 'text';
      own.hidden = !!draft.src;
      /* Runde 56: Felder mit den (geerbten) Angaben synchron halten. */
      srcSel.value = draft.src || '';
      pageIn.value = draft.page || '';
      aIn.value = draft.authors || '';
      yIn.value = draft.year || '';
      tiIn.value = draft.title || '';
      drawPrevQ();
    };
    kindSel.addEventListener('change', draw2);
    const doneBar = el('div', { class: 'lit-bar' });
    doneBar.appendChild(el('button', { class: 'lit-btn', text: t('crop_done'), onclick: function () {
      quoteList()[draft.id] = draft;
      dlg.close();
      saveProject();
      if (opts.onSaved) opts.onSaved(draft);
      renderKeepScroll();
    } }));
    dlg.appendChild(doneBar);
    if (!dlg._litBackdrop) {
      dlg._litBackdrop = true;
      dlg.addEventListener('click', function (ev) { if (ev.target === dlg) dlg.close(); });
    }
    if (!dlg.open && typeof dlg.showModal === 'function') dlg.showModal();
    draw2();
  }

  /** Verwaltung der Zitatverweise (runde 51): manuelle Eintraege,
   *  Bearbeiten, Loeschen mit Warnung bei Verwendung. */
  function renderQuoteRefs() {
    const p = state.project;
    const refs = p.quoterefs || {};
    const ids = Object.keys(refs);
    const box = el('details', { class: 'lit-issues' });
    box.appendChild(el('summary', { text: t('quote_refs_title') + ' (' + ids.length + ')' }));
    const inner = el('div', {});
    if (boxesState().quoterefs) box.setAttribute('open', 'open');
    box.addEventListener('toggle', function () { setBoxState('quoterefs', box.open); });
    const bar = el('div', { class: 'lit-bar' });
    bar.appendChild(el('button', { class: 'lit-btn', text: t('quote_add_manual'), onclick: function () { openQuoteEditor(null); } }));
    /* Runde 61: Zitat direkt aus der Literaturliste anlegen. */
    bar.appendChild(el('button', { class: 'lit-btn', text: t('quote_add_lit'), onclick: function () { pickCitation(function (s61) { openQuoteEditor(null, { src: s61.id }); }); } }));
    inner.appendChild(bar);
    /* Nutzung zaehlen: wie viele Zitat-Items diesen Verweis verwenden. */
    const useCount = {};
    PR.walkItems(p, function (it) { if (it.type === 'citation' && it.quoteref) useCount[it.quoteref] = (useCount[it.quoteref] || 0) + 1; });
    if (!ids.length) inner.appendChild(el('p', { class: 'lit-empty', text: t('no_results') }));
    ids.forEach(function (rid) {
      const qr = refs[rid];
      const row = el('div', { class: 'lit-row' });
      row.appendChild(el('span', { class: 'lit-row-main', text: quoteRefLabel(qr) + (useCount[rid] ? ' (' + useCount[rid] + 'x)' : '') }));
      const actions = el('span', { class: 'lit-row-actions' });
      actions.appendChild(el('button', { class: 'lit-btn lit-btn--sm lit-btn--ico lit-btn--round', title: t('edit'), 'aria-label': t('edit'), html: ico('edit'), onclick: function () { openQuoteEditor(qr); } }));
      actions.appendChild(el('button', {
        class: 'lit-btn lit-btn--sm lit-btn--danger lit-btn--ico lit-btn--round', title: t('lit_remove'), 'aria-label': t('lit_remove'), html: ico('trash'),
        onclick: function () {
          const n = useCount[rid] || 0;
          if (n && !window.confirm(t('quoteref_used_warn', { n: n }))) return;
          delete p.quoterefs[rid];
          /* Verweise im Text bleiben - ohne Referenz (der Check warnt). */
          PR.walkItems(p, function (it) { if (it.type === 'citation' && it.quoteref === rid) it.quoteref = null; });
          saveProject(); renderKeepScroll();
        }
      }));
      row.appendChild(actions);
      inner.appendChild(row);
    });
    box.appendChild(inner);
    return box;
  }
  /* ------------------------- Versionen (runde 52) ------------------------- */

  /** Versionsliste laden (Metadaten: Zaehler + Eintraege). */
  async function versionsMeta() {
    const p = state.project;
    return VH && typeof VH.list === 'function' ? VH.list(p.id) : { seq: 0, list: [] };
  }

  function versionTs(ts) {
    return String(ts || '').slice(0, 16).replace('T', ' ');
  }

  /** Alte Version wiederherstellen: Inhalt ersetzen, speichern; die
   *  naechste Aenderung wird als neue Version (Zaehler laeuft weiter)
   *  abgelegt - nichts geht verloren. */
  async function restoreVersion(v) {
    const p = state.project;
    if (!window.confirm(t('version_restore_warn', { n: v }))) return;
    const snap = VH && typeof VH.readSnapshot === 'function' ? await VH.readSnapshot(p.id, v) : null;
    if (!snap) { toast(t('version_none_short')); return; }
    state.project = snap;
    state.profile = profileOf(state.project);
    /* Runde 61: das Abrufen einer Version erzeugt noch keine neue - erst
       die naechste echte Aenderung wird wieder als Version erfasst. */
    state._restoring = true;
    try { await saveProject(); } finally { state._restoring = false; }
    runChecks();
    renderKeepScroll();
    toast(t('version_restored', { n: v }));
  }

  /* Runde 61: "Eine Version zurueck" und "aktuellste exportieren" entfallen -
     Versionen werden manuell gespeichert und je Eintrag verwaltet
     (Export, Wiederherstellen, Loeschen - siehe renderVersions). */

  /** Verwaltung der Versionen (runde 52): Liste mit Zeitstempel,
   *  Zurueck-Button, Export, Wiederherstellen je Eintrag. */
  async function renderVersions() {
    const box = el('details', { class: 'lit-issues' });
    let meta = { seq: 0, list: [] };
    try { meta = await versionsMeta(); } catch (e) { /* leer */ }
    const ids = meta.list || [];
    box.appendChild(el('summary', { text: t('versions_title') + ' (' + ids.filter(function (en) { return en.manual !== false; }).length + ')' }));
    const inner = el('div', {});
    if (boxesState().versions) box.setAttribute('open', 'open');
    box.addEventListener('toggle', function () { setBoxState('versions', box.open); });
    const bar = el('div', { class: 'lit-bar' });
    /* Runde 61: Versionen manuell speichern; der Baum zeigt nur manuelle
       Versionen, je Eintrag Export, Wiederherstellen, Loeschen. */
    bar.appendChild(el('button', { class: 'lit-btn', text: t('version_save'), title: t('version_save'), 'aria-label': t('version_save'), onclick: async function () {
      if (VH && typeof VH.capture === 'function') await VH.capture(state.project, true);
      renderKeepScroll();
    } }));
    inner.appendChild(bar);
    /* Runde 61: nur manuell gespeicherte Versionen zeigen (Bestand vor
       runde 61 zaehlt als manuell); die neueste davon ist die aktuelle. */
    const manual = ids.filter(function (en) { return en.manual !== false; });
    manual.slice().reverse().forEach(function (en) {
      const row = el('div', { class: 'lit-row' });
      row.appendChild(el('span', {
        class: 'lit-row-main',
        text: 'v' + en.v + ' \u00b7 ' + versionTs(en.ts) + (en.v === manual[manual.length - 1].v ? ' \u00b7 ' + t('version_current') : '')
      }));
      const actions = el('span', { class: 'lit-row-actions' });
      actions.appendChild(el('button', { class: 'lit-btn lit-btn--sm', text: t('version_export'), title: t('version_export'), 'aria-label': t('version_export'), onclick: function () { exportVersion(en.v); } }));
      actions.appendChild(el('button', { class: 'lit-btn lit-btn--sm', text: t('version_restore'), title: t('version_restore'), 'aria-label': t('version_restore'), onclick: function () { restoreVersion(en.v); } }));
      actions.appendChild(el('button', {
        class: 'lit-btn lit-btn--sm lit-btn--danger lit-btn--ico lit-btn--round', html: ico('trash'),
        title: t('lit_remove'), 'aria-label': t('lit_remove'),
        onclick: async function () {
          if (!window.confirm(t('confirm_delete'))) return;
          if (VH && typeof VH.remove === 'function') await VH.remove(state.project.id, en.v);
          renderKeepScroll();
        }
      }));
      row.appendChild(actions);
      inner.appendChild(row);
    });
    if (!manual.length) inner.appendChild(el('p', { class: 'lit-empty', text: t('version_none') }));
    box.appendChild(inner);
    return box;
  }

  /* --------------------------- Literaturliste --------------------------- */

  function renderLitList() {
    const p = state.project;
    const byId = sourcesById();
    /* Runde 46: gleiche Optik wie "Offene Punkte" (Rahmen, Pfeil, Hoehe).
       Runde 47: standardmaessig ausgeklappt, letzter Zustand bleibt. */
    const box = el('details', { class: 'lit-issues' });
    box.appendChild(el('summary', { text: t('lit_list') }));
    const inner = el('div', {});
    if (boxesState().lit == null ? true : !!boxesState().lit) box.setAttribute('open', 'open');
    box.addEventListener('toggle', function () { setBoxState('lit', box.open); });
    /* Bereits hinzugefuegte Literatur nicht erneut anbieten (runde 26):
       Das Verzeichnis listet jede Quelle genau einmal. */
    const bar = el('div', { class: 'lit-bar' });
    const sel = el('select', { class: 'lit-input' });
    const already = p.literature_list.included_sources || [];
    const addable = state.sources.filter(function (s) { return already.indexOf(s.id) < 0; });
    if (!addable.length) {
      bar.appendChild(el('span', { class: 'lit-row-sub', text: t('lit_all_added') }));
    } else {
      addable.forEach(function (s) {
        sel.appendChild(el('option', { value: s.id, text: F.shortTitle(s) }));
      });
      bar.appendChild(sel);
      bar.appendChild(el('button', {
        class: 'lit-btn', text: t('lit_add'),
        onclick: function () {
          if (!sel.value) return;
          recordAndRender('lit_list_add', { source_id: sel.value });
        }
      }));
    }
    const sortBtn = el('button', {
      class: 'lit-btn lit-btn--ghost',
      text: p.literature_list.manual_order ? t('lit_alpha') : t('lit_manual'),
      onclick: function () {
        // Umschalten: manuelle Reihenfolge beginnt als Kopie der alphabetischen.
        const included = p.literature_list.included_sources.slice();
        p.literature_list.manual_order = p.literature_list.manual_order ? null : included;
        saveProject();
        renderKeepScroll();
      }
    });
    bar.appendChild(sortBtn);
    inner.appendChild(bar);

    const entries = F.bibliographyList(
      (p.literature_list.included_sources || []).map(function (id) { return byId[id]; }).filter(Boolean),
      state.profile,
      {
        sort: p.literature_list.manual_order ? 'manual' : 'alpha',
        manual_order: p.literature_list.manual_order,
        enumeration_style: p.enumeration_style
      }
    );
    entries.forEach(function (e, i) {
      const row = el('div', { class: 'lit-row' });
      row.appendChild(el('span', { class: 'lit-row-main', text: e.label + ' ' + e.text }));
      const actions = el('span', { class: 'lit-row-actions' });
      actions.appendChild(el('button', {
        class: 'lit-btn lit-btn--sm lit-btn--ico lit-btn--round', html: ico('up'),
        title: t('lit_up'), 'aria-label': t('lit_up'),
        onclick: function () {
          const arr = p.literature_list.included_sources;
          if (i <= 0) return;
          const tmp = arr[i - 1]; arr[i - 1] = arr[i]; arr[i] = tmp;
          p.literature_list.manual_order = arr.slice();
          saveProject(); renderKeepScroll();
        }
      }));
      actions.appendChild(el('button', {
        class: 'lit-btn lit-btn--sm lit-btn--ico lit-btn--round', html: ico('down'),
        title: t('lit_down'), 'aria-label': t('lit_down'),
        onclick: function () {
          const arr = p.literature_list.included_sources;
          if (i >= arr.length - 1) return;
          const tmp = arr[i + 1]; arr[i + 1] = arr[i]; arr[i] = tmp;
          p.literature_list.manual_order = arr.slice();
          saveProject(); renderKeepScroll();
        }
      }));
      /* Runde 46: Entfernen einheitlich als Papierkorb. */
      actions.appendChild(el('button', {
        class: 'lit-btn lit-btn--sm lit-btn--danger lit-btn--ico lit-btn--round', title: t('lit_remove'), 'aria-label': t('lit_remove'), html: ico('trash'),
        onclick: function () { recordAndRender('lit_list_remove', { source_id: e.source.id }); }
      }));
      row.appendChild(actions);
      inner.appendChild(row);
    });
    box.appendChild(inner);
    return box;
  }

  /* ------------------------------ Export ------------------------------ */

  function blockOnError() {
    runChecks();
    if (state.consistency && !state.consistency.ok) {
      toast(t('export_blocked'));
      render();
      return true;
    }
    return false;
  }

  function safeName(title) {
    return String(title || 'export').replace(/[\\/:*?"<>|]/g, '-').slice(0, 80);
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = el('a', { href: url, download: filename });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  /* =============================== Stile =============================== */

  function renderStyles(body) {
    body.appendChild(el('p', { class: 'lit-hint', text: ht('hint_styles') }));
    /* Suche (runde 36): filtert Name, Version und Art - gleiches Muster wie
       im Quellen-Tab, es rendert nur die Liste neu, nicht die ganze Seite. */
    const searchWrap = el('div', { class: 'lit-bar lit-searchbar' });
    const search = el('input', { class: 'lit-input lit-input--grow', type: 'search', placeholder: t('style_search_ph'), value: state.styleQuery || '', 'aria-label': t('search') });
    search.addEventListener('input', function () { state.styleQuery = search.value; renderStyleList(); });
    searchWrap.appendChild(search);
    body.appendChild(searchWrap);

    const bar = el('div', { class: 'lit-bar' });
    bar.appendChild(el('button', {
      class: 'lit-btn', html: ico('plus') + '<span class="lit-btn-lbl">' + t('style_new') + '</span>',
      onclick: function () {
        openStyleDialog(ST.defaultProfileFor((state.project && state.project.language) || 'de', 'custom-' + PR.uuid().slice(0, 4)));
      }
    }));
    body.appendChild(bar);

    const listHost = el('div', {});
    body.appendChild(listHost);
    renderStyleList(listHost);
  }

  function styleFiltered() {
    const q = String(state.styleQuery || '').trim().toLowerCase();
    if (!q) return state.profiles.slice();
    return state.profiles.filter(function (p) {
      return [p.name, p.version, p.built_in ? t('style_builtin') : t('style_custom')]
        .filter(Boolean).join(' ').toLowerCase().indexOf(q) >= 0;
    });
  }

  function renderStyleList(host) {
    clear(host);
    const shown = styleFiltered();
    if (!shown.length) { host.appendChild(el('p', { class: 'lit-hint', text: t('style_none') })); return; }
    shown.forEach(function (p) {
      const row = el('div', { class: 'lit-row' });
      const main = el('span', { class: 'lit-row-main', text: p.name + (p.version ? ' \u00B7 ' + p.version : '') });
      if (defaultProfileName() && defaultProfileName() === p.name) {
        main.appendChild(el('span', { class: 'lit-chip lit-chip--def', text: t('style_is_default') }));
      }
      row.appendChild(main);
      row.appendChild(el('span', { class: 'lit-row-sub', text: p.built_in ? t('style_builtin') : t('style_custom') }));
      const actions = el('span', { class: 'lit-row-actions' });
      if (defaultProfileName() !== p.name) {
        actions.appendChild(el('button', {
          class: 'lit-btn lit-btn--sm lit-btn--ico lit-btn--round', title: t('style_default'), 'aria-label': t('style_default'), html: ico('check'),
          onclick: function () { setDefaultProfileName(p.name); render(); }
        }));
      }
      actions.appendChild(el('button', {
        class: 'lit-btn lit-btn--sm lit-btn--ico lit-btn--round', html: ico('edit'),
        title: t('src_edit'), 'aria-label': t('src_edit'), onclick: function () { openStyleDialog(JSON.parse(JSON.stringify(p))); }
      }));
      /* Runde 37: Stil als Vorlage duplizieren - gerade fuer eingebaute
         Profile der Weg zu eigenen Varianten ohne Schreibarbeit. */
      actions.appendChild(el('button', {
        class: 'lit-btn lit-btn--sm lit-btn--ico lit-btn--round', html: ico('copy'),
        title: t('style_duplicate'), 'aria-label': t('style_duplicate'),
        onclick: function () {
          const copy = JSON.parse(JSON.stringify(p));
          copy.built_in = false;
          const suffix = t('style_copy_suffix');
          let n = p.name + suffix, k = 2;
          while (state.profiles.some(function (x) { return x.name === n; })) { n = p.name + suffix + k; k++; }
          copy.name = n;
          openStyleDialog(copy, true);
        }
      }));
      if (!p.built_in) {
        actions.appendChild(el('button', {
          class: 'lit-btn lit-btn--sm lit-btn--danger lit-btn--ico lit-btn--round', title: t('style_delete'), 'aria-label': t('style_delete'), html: ico('trash'),
          onclick: async function () {
            if (!window.confirm(t('confirm_delete'))) return;
            try { await ST.remove(p.name); } catch (e) { toast(t('style_delete_fail', { msg: (e && e.message) ? e.message : String(e) })); return; }
            if (defaultProfileName() === p.name) setDefaultProfileName('');
            await loadAll();
            render();
          }
        }));
      }
      row.appendChild(actions);
      host.appendChild(row);
    });
  }

  /* --------- Unterfenster Hinzufuegen/Aendern (runde 36) --------- */

  /* Gleiche Struktur wie die Import/Export-Dialoge des Dateimanagers
     (Kopf, Inhalt, Fussleiste, ark-Eingaben). Wie bei den Quellen gilt:
     Aenderungen werden erst mit "Speichern" uebernommen, "Abbrechen"
     verwirft den Entwurf. */
  function openStyleDialog(p, isNew) {
    const dlg = document.getElementById('lit-dialog');
    dlg.innerHTML = '';
    dlg.className = 'lit-dialog lit-dialog--form';
    let updatePreview = null;
    const origName = p.name;
    const form = el('form', { method: 'dialog', novalidate: true, onsubmit: function (e) { e.preventDefault(); } });
    const head = el('div', { class: 'lit-dlg-head' });
    head.appendChild(el('h2', { class: 'responsive-heading-sm', text: (origName && !isNew) ? t('src_edit') : t('style_new') }));
    head.appendChild(el('button', {
      type: 'button', class: 'ark-button ark-button--tertiary-neutral ark-button-medium lit-dlg-close',
      html: ico('x', 20), 'aria-label': t('src_cancel'),
      onclick: function () { dlg.close(); }
    }));
    form.appendChild(head);

    const bodyBox = el('div', { class: 'lit-dlg-body' });
    const mkField = function (host, labelKey, key, opts) {
      const o = opts || {};
      const val = p[key];
      if (o.check) {
        const wrap = el('label', { class: 'lit-dlg-check' });
        const inp = el('input', { class: 'ark-input-checkbox', type: 'checkbox', id: 'style-f-' + key });
        inp.checked = !!val;
        inp.addEventListener('change', function () { p[key] = inp.checked; if (updatePreview) updatePreview(); });
        wrap.appendChild(inp);
        wrap.appendChild(el('span', { class: 'responsive-body-md', text: t(labelKey) }));
        host.appendChild(wrap);
        return;
      }
      const wrap = el('div', { class: 'ark-field' });
      wrap.appendChild(el('label', { class: 'responsive-body-md', style: 'font-weight:600', for: 'style-f-' + key, text: t(labelKey) }));
      let inp;
      if (o.choices) {
        inp = el('select', { class: 'ark-input', id: 'style-f-' + key });
        o.choices.forEach(function (c) {
          const opt = el('option', { value: c[0], text: c[1] });
          if (String(val) === c[0]) opt.selected = true;
          inp.appendChild(opt);
        });
        inp.addEventListener('change', function () { p[key] = o.num ? (parseInt(inp.value, 10) || 0) : inp.value; if (updatePreview) updatePreview(); });
      } else {
        inp = el('input', { class: 'ark-input', type: o.num ? 'number' : 'text', id: 'style-f-' + key, value: val == null ? '' : val, autocomplete: 'off', spellcheck: 'false' });
        inp.addEventListener('input', function () { p[key] = o.num ? (parseInt(inp.value, 10) || 0) : inp.value; if (updatePreview) updatePreview(); });
      }
      wrap.appendChild(inp);
      host.appendChild(wrap);
    };

    mkField(bodyBox, 'style_name', 'name');
    mkField(bodyBox, 'style_f_version', 'version');
    const grid = el('div', { class: 'lit-dlg-grid' });
    bodyBox.appendChild(grid);
    mkField(grid, 'style_f_et_al_threshold', 'et_al_threshold', { num: true });
    mkField(grid, 'style_f_et_al_label', 'et_al_label');
    mkField(grid, 'style_f_two_author_connector', 'two_author_connector');
    mkField(grid, 'style_f_page_separator', 'page_separator');
    mkField(grid, 'style_f_author_year_separator', 'author_year_separator');
    mkField(grid, 'style_f_page_prefix', 'page_prefix');
    mkField(grid, 'style_f_name_format', 'name_format');
    mkField(grid, 'style_f_style', 'style');
    mkField(bodyBox, 'style_f_show_year_in_text', 'show_year_in_text', { check: true });
    mkField(bodyBox, 'style_f_bibliography_layout', 'bibliography_layout', { choices: [['apa', 'APA'], ['chicago', 'Chicago'], ['mla', 'MLA']] });
    /* Beispielvorschau (runde 37): In-Text und Listeneintrag mit einem
       Musterbeleg, live bei jeder Eingabe im Unterfenster. */
    /* Runde 57: Vorschau als eigener Tab (wie in den anderen Editoren);
       die Tab-Leiste landet wie dort unterhalb des Inhalts. */
    const prevBox = el('div', { class: 'lit-styleprev lit-tabprev' });
    prevBox.hidden = true;
    form.appendChild(prevBox);
    form.insertBefore(litEditorTabs(bodyBox, prevBox, function () { updatePreview(); }), prevBox);
    updatePreview = function () {
      clear(prevBox);
      prevBox.appendChild(el('span', { class: 'lit-field-label', text: t('style_preview') }));
      const sample = { id: 'beispiel', authors: [{ family: 'Musterfrau', given: 'Anna' }, { family: 'Mustermann', given: 'Ben' }], year: '2024', title: 'Wissenschaftliches Arbeiten mit dem reMarkable', container_title: 'Journal fuer Digitales Lernen', publisher: 'Beispiel Verlag' };
      try {
        /* Runde 57: Beispielseite - Absatz mit In-Text-Zitat, direktes
           Zitat im Box-Stil und der Listeneintrag, alles im gewaehlten
           Stil und im Papier-Look wie in der Projektvorschau. */
        const paper = el('div', { class: 'lit-paper' });
        const row1 = el('p', { class: 'lit-styleprev-row' });
        row1.appendChild(el('span', { class: 'lit-field-label', text: t('style_preview_intext') }));
        row1.appendChild(el('span', { class: 'lit-styleprev-text', text: F.inText(sample, p, '34') }));
        paper.appendChild(row1);
        const qv = el('div', { class: 'lit-citeview lit-citeview--box' });
        qv.appendChild(el('p', { class: 'lit-citeview-q', text: '\u201EDas direkte Zitat erscheint im gewaehlten Seitenstil.\u201C' }));
        qv.appendChild(el('p', { class: 'lit-citeview-c', text: F.inText(sample, p, '34') }));
        paper.appendChild(qv);
        (F.bibliographyList([sample], p, {}) || []).forEach(function (e) {
          paper.appendChild(el('p', { class: 'lit-bib-row', text: e.label + ' ' + e.text }));
        });
        prevBox.appendChild(paper);
      } catch (e) { /* ungueltige Entwurfswerte: Vorschau bleibt leer */ }
    };
    updatePreview();
    form.appendChild(bodyBox);

    const foot = el('div', { class: 'lit-dlg-foot' });
    foot.appendChild(el('button', { type: 'button', class: 'ark-button ark-button--secondary ark-button-large', text: t('src_cancel'), onclick: function () { dlg.close(); } }));
    foot.appendChild(el('button', {
      type: 'button', class: 'ark-button ark-button-large', text: t('style_save'),
      onclick: async function () {
        const name = String(p.name || '').trim();
        if (!name) { toast(t('style_need_name')); return; }
        if (name !== origName && state.profiles.some(function (x) { return x.name === name; })) { toast(t('style_dupe')); return; }
        try {
          p.name = name;
          await ST.save(p);
          if (origName && origName !== name) { try { await ST.remove(origName); } catch (e) { /* alter Name blieb liegen - nicht kritisch */ } }
        } catch (e) { toast(t('style_save_fail', { msg: (e && e.message) ? e.message : String(e) })); return; }
        await loadAll();
        if (state.project && state.project.literature_list && state.project.literature_list.style_profile === origName) {
          state.project.literature_list.style_profile = name;
        }
        if (state.project) state.profile = profileOf(state.project);
        if (defaultProfileName() === origName) setDefaultProfileName(name);
        toast(t('style_saved'));
        dlg.close();
        render();
      }
    }));
    form.appendChild(foot);
    dlg.appendChild(form);
    if (typeof dlg.showModal === 'function') dlg.showModal();
    const first = dlg.querySelector('input');
    if (first) first.focus();
  }

  /* ------------------------------ Start ------------------------------ */

  /* deep links (runde 27):
     - literature.html#doc=<uuid> aus den Datei-Details des Dateimanagers
       ("In Literatur bearbeiten/hinzufuegen")
     - literature.html#src=<id> springt direkt auf EINEN Literatureintrag:
       die Quellenliste ist auf diesen Eintrag gefiltert und der Editor
       steht offen (Popup-Uebergabe und Dateimanager-Metadaten). */
  async function openDocHash() {
    const mDoc = /^#doc=(.+)$/.exec(window.location.hash || '');
    const mSrc = /^#src=(.+)$/.exec(window.location.hash || '');
    if (mSrc) {
      const id = decodeURIComponent(mSrc[1]);
      state.tab = 'sources';
      const hit = state.sources.filter(function (s) { return s.id === id; })[0];
      if (hit) {
        /* Auf diesen Eintrag gefiltert: Suche vorausfuellen, Editor offen. */
        state.query = hit.title || hit.id;
        state.editorSource = JSON.parse(JSON.stringify(hit));
        render();
        return;
      }
    }
    if (!mDoc) return;
    const uuid = decodeURIComponent(mDoc[1]);
    state.tab = 'sources';
    /* 1. Quelle, die das Dokument schon referenziert: inline bearbeiten. */
    const hit = state.sources.filter(function (s) { return s.pdf_doc_id === uuid; })[0];
    if (hit) {
      state.query = hit.title || hit.id;
      state.editorSource = JSON.parse(JSON.stringify(hit));
      render();
      return;
    }
    /* 2. Insert = neu anlegen, nur mit der Geraete-UUID bereits hinterlegt
       (kein Extrafenster, keine Warteschlange - runde 26). */
    await addDeviceSource(uuid);
  }

  async function init() {
    if (!document.getElementById('lit-tabs')) return;
    await loadAll();
    renderLangsel();
    /* Statische Texte (Nav, Ueberschrift, Untertitel) schon beim Start
       uebersetzen (runde 36) - vorher geschah das erst beim manuellen
       Sprachwechsel. */
    if (window.RMX && window.RMX.applyI18n) window.RMX.applyI18n();
    const wanted = new URLSearchParams(window.location.search).get('project');
    if (wanted) {
      const p = await S.readFile(S.projectPath(wanted));
      if (p) { state.project = p; state.profile = profileOf(p); await refreshStatus(); runChecks(); state.tab = 'projects'; }
    }
    render();
    await openDocHash();
    /* Geraete-Baum im Hintergrund vorladen (runde 27): der Dokument-Wahl-
       dialog oeffnet dadurch ohne Wartezeit; deviceIndex() nutzt den Cache. */
    deviceIndex().catch(function () { /* offline: Dialog zeigt leere Liste */ });
    /* Hinweise neu zeichnen, wenn der Schalter im Header umgelegt wird. */
    document.addEventListener('rmx-lit-hints', function () { render(); });
  }

  R.ui = {
    init: init,
    state: state,
    render: render,
    runChecks: runChecks,
    recordAndRender: recordAndRender,
    collectDocIds: collectDocIds,
    refreshStatus: refreshStatus
  };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})();

