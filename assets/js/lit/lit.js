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
    PR = R.project, HI = R.history, CK = R.check, EX = R.export;
  const LT = window.RMXLitT;
  const BR = window.RMXLitBridge || {};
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
    editorProfile: null,    // Profil im Editor (Stile-Tab)
    expanded: {}            // node_id -> bool (Gliederung auf/zu)
  };

  /* ------------------- Oberflaechensprache ------------------- */

  function lang() {
    return (window.RMX && window.RMX.lang) || LT.detectLang();
  }

  /** Sprachwahl im Header — identisches Muster wie im Dateimanager (app.js). */
  function renderLangsel() {
    const host = document.getElementById('langsel');
    if (!host) return;
    const langs = (window.RMX && window.RMX.langs) || LT.langs;
    host.innerHTML = '<div class="ark-select rmx-lang"><select id="lang-select" aria-label="Language" title="Language">' +
      langs.map(function (l) {
        return '<option value="' + l[0] + '"' + (l[0] === lang() ? ' selected' : '') + '>' + l[1] + '</option>';
      }).join('') + '</select></div>';
    host.querySelector('#lang-select').addEventListener('change', function (e) {
      if (window.RMX && window.RMX.setLang) window.RMX.setLang(e.target.value);
      LT.setLang(e.target.value);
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
    file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z|M14 2v6h6'
  };
  function ico(name, size) {
    const paths = (ICO_PATHS[name] || '').split('|').map(function (d) {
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
    (project.unassigned_pool[kind === 'document' ? 'documents' : 'images'] || []).forEach(function (id) {
      if (ids.indexOf(id) < 0) ids.push(id);
    });
    return ids;
  }

  /* ----------------------------- Laden ----------------------------- */

  async function loadAll() {
    const srcFiles = await S.listDir(S.SRC_DIR);
    state.sources = srcFiles.filter(function (f) { return f.data; }).map(function (f) { return f.data; });
    /* Bildquellen (runde 25): Bilder existieren auf dem reMarkable nicht,
       sie leben in einer eigenen Bibliothek mit Titel + Beschreibung. */
    const imgFiles = await S.listDir(S.IMG_DIR);
    state.images = imgFiles.filter(function (f) { return f.data; }).map(function (f) { return f.data; });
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
    state.litInbox = (BR && BR.listInbox) ? await BR.listInbox() : [];
  }

  async function openProject(id) {
    const p = await S.readFile(S.projectPath(id));
    if (!p) return;
    state.project = p;
    state.profile = profileOf(p);
    await refreshStatus();
    runChecks();
    if (!state.expanded[PR.ROOT_ID]) state.expanded[PR.ROOT_ID] = true;
    state.tab = 'projects';
    render();
  }

  function profileOf(project) {
    const want = (project.literature_list && project.literature_list.style_profile) || 'apa-7';
    const hit = state.profiles.filter(function (p) { return p.name === want; })[0];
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

  /** uuid -> Pfad (Ordner), aus dem Live-Baum des Geraets. */
  async function deviceIndex() {
    const cache = deviceIndex._c;
    if (cache) return cache;
    const idx = {};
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
        }
      }
    }
    await walk('', '');
    deviceIndex._c = idx;
    return idx;
  }
  async function deviceHas(uuid) { return !!(await deviceIndex())[uuid]; }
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
    state.consistency = CK.check(project, known);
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
    await S.writeFile(S.projectPath(state.project.id), state.project);
  }

  /** Eine aendernde Aktion: Op aufzeichnen, speichern, pruefen, neu zeichnen. */
  async function recordAndRender(op, fields) {
    if (!state.project) return;
    await HI.record(state.project, op, fields);
    await saveProject();
    runChecks();
    render();
  }

  /* ----------------------------- Tabs ----------------------------- */

  function render() {
    const tabs = document.getElementById('lit-tabs');
    clear(tabs);
    [['sources', 'tab_sources'], ['images', 'tab_images'], ['projects', 'tab_projects'], ['styles', 'tab_styles']].forEach(function (pair) {
      tabs.appendChild(el('button', {
        class: 'lit-tab' + (state.tab === pair[0] ? ' lit-tab--active' : ''),
        text: t(pair[1]),
        onclick: function () { state.tab = pair[0]; render(); }
      }));
    });
    const body = document.getElementById('lit-body');
    clear(body);
    if (state.tab === 'sources') renderSources(body);
    else if (state.tab === 'images') renderImages(body);
    else if (state.tab === 'projects') renderProjects(body);
    else renderStyles(body);
  }

  /* ============================= Quellen ============================= */

  function renderSources(body) {
    body.appendChild(el('p', { class: 'lit-hint', text: ht('hint_sources') }));
    body.appendChild(el('p', { class: 'lit-hint', text: ht('src_raw_saved') }));
    if (!state.srcType) state.srcType = 'all';
    if (!state.srcSort) state.srcSort = 'added';

    /* Uebernahmen aus dem Dateimanager: nach und nach zu Quellen machen. */
    if (state.litInbox && state.litInbox.length) {
      const imp = el('div', { class: 'lit-import' });
      imp.appendChild(el('h3', { class: 'lit-h3', text: t('imp_title') + ' (' + state.litInbox.length + ')' }));
      imp.appendChild(el('p', { class: 'lit-hint', text: ht('hint_imports') }));
      state.litInbox.forEach(function (entry) {
        const row = el('div', { class: 'lit-row' });
        row.appendChild(el('span', { class: 'lit-row-main', text: entry.label || entry.id }));
        row.appendChild(el('span', { class: 'lit-row-sub', text: entry.folder || '' }));
        const actions = el('span', { class: 'lit-row-actions' });
        actions.appendChild(el('button', { class: 'lit-btn lit-btn--sm', text: t('imp_add'), onclick: function () { openMetaDialog(entry); } }));
        actions.appendChild(el('button', { class: 'lit-btn lit-btn--sm lit-btn--danger', text: '\u00D7', onclick: async function () { await BR.removeFromInbox(entry.id); state.litInbox = await BR.listInbox(); render(); } }));
        row.appendChild(actions);
        imp.appendChild(row);
      });
      body.appendChild(imp);
    }

    /* Suche: filtert Titel, Autor:innen, DOI/ISBN/URL, Jahr. */
    const searchWrap = el('div', { class: 'lit-bar lit-searchbar' });
    const search = el('input', { class: 'lit-input lit-input--grow', type: 'search', placeholder: t('search_ph'), value: state.query, 'aria-label': t('search') });
    search.addEventListener('input', function () { state.query = search.value; renderSourceList(); });
    searchWrap.appendChild(search);
    body.appendChild(searchWrap);

    /* Filter wie im Dateimanager, zugeschnitten: Typ + Sortierung (ark-Design). */
    const filters = el('div', { class: 'lit-filters' });
    const mkSel = function (options, value, onSet, aria) {
      const wrap = el('div', { class: 'ark-select' });
      const sel = el('select', { 'aria-label': aria });
      options.forEach(function (o) {
        const op = document.createElement('option');
        op.value = o.value; op.textContent = o.label;
        if (o.value === value) op.selected = true;
        sel.appendChild(op);
      });
      sel.addEventListener('change', function () { onSet(sel.value); renderSourceList(); });
      wrap.appendChild(sel);
      return wrap;
    };
    filters.appendChild(mkSel([
      { value: 'all', label: t('src_type_all') },
      { value: 'article', label: t('src_type_article') },
      { value: 'book', label: t('src_type_book') }
    ], state.srcType, function (v) { state.srcType = v; }, t('src_filter_type')));
    filters.appendChild(mkSel([
      { value: 'added', label: t('src_sort_added') },
      { value: 'year_desc', label: t('src_sort_year_desc') },
      { value: 'year_asc', label: t('src_sort_year_asc') },
      { value: 'title', label: t('src_sort_title') }
    ], state.srcSort, function (v) { state.srcSort = v; }, t('src_filter_sort')));
    body.appendChild(filters);

    const bar = el('div', { class: 'lit-bar' });
    const input = el('input', { class: 'lit-input lit-input--grow', placeholder: t('src_search_ph') });
    const fetchBtn = el('button', { class: 'lit-btn', text: t('src_fetch'), onclick: function () { fetchMetadata(input.value); } });
    const manualBtn = el('button', { class: 'lit-btn lit-btn--ghost', text: t('src_manual'), onclick: function () { state.editorSource = DT.blankSource(); render(); } });
    const devBtn = el('button', { class: 'lit-btn lit-btn--ghost', text: t('src_from_device'), title: t('src_from_device'), onclick: function () { pickDocument(function (doc) { addDeviceSource(doc.id); }); } });
    bar.appendChild(input); bar.appendChild(fetchBtn); bar.appendChild(manualBtn); bar.appendChild(devBtn);
    body.appendChild(bar);
    const suggestBox = el('div', { class: 'lit-suggest' });
    suggestBox.setAttribute('style', 'display:none');
    body.appendChild(suggestBox);
    wireSuggestions(input, suggestBox);

    if (state.editorSource) {
      const existing = state.sources.some(function (x) { return x.id && x.id === state.editorSource.id; });
      const ed = renderSourceEditor();
      ed.insertBefore(el('h3', { class: 'lit-h3', text: existing ? t('src_edit') : t('src_add') }), ed.firstChild);
      body.appendChild(ed);
      /* Bearbeiten sichtbar machen (runde 25): der Editor steht ueber der
         Liste - dorthin scrollen, sonst wirkt der Klick wie "nichts passiert". */
      requestAnimationFrame(function () { try { ed.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { /* aeltere Browser */ } });
    }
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
    if (state.srcType && state.srcType !== 'all') filtered = filtered.filter(function (s) { return s.type === state.srcType; });
    if (state.srcSort === 'year_desc') filtered.sort(function (a, b) { return (b.year || 0) - (a.year || 0); });
    else if (state.srcSort === 'year_asc') filtered.sort(function (a, b) { return (a.year || 0) - (b.year || 0); });
    else if (state.srcSort === 'title') filtered.sort(function (a, b) { return String(a.title || '').localeCompare(String(b.title || '')); });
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
        class: 'lit-btn lit-btn--sm lit-btn--danger', html: ico('x') + '<span>' + t('src_unassign') + '</span>',
        onclick: async function () {
          s.pdf_doc_id = null; s.pdf_doc_name = null;
          await S.writeFile(S.sourcePath(s.id), s);
          await loadAll(); runChecks(); dlg.close(); render();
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
        class: 'lit-btn lit-btn--sm', html: ico('check') + '<span>' + t('src_assign') + '</span>',
        onclick: async function () {
          s.pdf_doc_id = m.id; s.pdf_doc_name = m.name;
          await S.writeFile(S.sourcePath(s.id), s);
          await loadAll(); runChecks(); dlg.close(); render();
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

  /** Bestehende Quellen, deren Titel zum uebergebenen Dokument passt (Modus A). */
  function matchingSources(entry) {
    const nt = normTitle(entry.label || '');
    if (!nt || nt.length < 8) return [];
    return state.sources.filter(function (s) {
      const st = normTitle(s.title);
      if (!st) return false;
      return (st.indexOf(nt) >= 0 || nt.indexOf(st) >= 0) && Math.min(st.length, nt.length) >= 8;
    });
  }

  /** Dokument vom Geraet als neue Quelle anlegen: Editor mit Geraete-Bezug. */
  async function addDeviceSource(uuid) {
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

  function renderSourceRow(s) {
    const label = s.authors && s.authors.length
      ? F.namesBibliography(s.authors, state.profiles[0] || ST.getBuiltin('apa-7'), 'apa')
      : F.shortTitle(s);
    const row = el('div', { class: 'lit-row' });
    row.appendChild(el('span', { class: 'lit-row-main', text: (label ? label + ' ' : '') + (s.year ? '(' + s.year + ')' : '') }));
    row.appendChild(el('span', { class: 'lit-row-sub', text: (s.doi ? 'DOI ' + s.doi : s.isbn ? 'ISBN ' + s.isbn : s.url || '') }));
    /* Gegenpruefung auf dem Geraet: Badge + Klick oeffnet Zuweisung. */
    const dev = el('button', {
      type: 'button', class: 'lit-btn lit-btn--sm lit-dev', title: t('src_assign'),
      onclick: function () { openAssignDialog(s); }
    });
    dev.innerHTML = ico('search') + '<span>' + t('dev_checking') + '</span>';
    sourceDeviceState(s).then(function (st) {
      if (st.onDevice) {
        dev.innerHTML = ico('check') + '<span>' + (s.pdf_doc_id ? (st.path ? String(st.path).split('/').pop() : (s.pdf_doc_name || t('src_dev_ok'))) : t('src_dev_found', { n: st.matches.length }));
        dev.classList.add('lit-dev--ok');
      } else {
        dev.innerHTML = ico('x') + '<span>' + t('src_dev_missing') + '</span>';
      }
    }).catch(function () { dev.innerHTML = ico('x') + '<span>' + t('src_dev_missing') + '</span>'; });
    row.appendChild(dev);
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
    row.appendChild(actions);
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

  /** "Nachname Vorname, Nachname Vorname ..." -> [{family, given}]. */
  function parseAuthors(str) {
    return String(str || '').split(',').map(function (part) {
      const words = part.trim().split(/\s+/).filter(Boolean);
      if (!words.length) return null;
      return { family: words[words.length - 1], given: words.slice(0, -1).join(' ') };
    }).filter(Boolean);
  }

  /* Metadaten-Dialog fuer Uebernahmen aus dem Dateimanager: fehlende
     Literaturangaben beim Hinzufuegen zu den Quellen abfragen — per DOI
     oder per Treffer aus einer wissenschaftlichen Datenbank (Crossref). */
  async function openMetaDialog(entry) {
    const dlg = document.getElementById('lit-dialog');
    clear(dlg);
    const stored = (BR && BR.getMeta) ? ((await BR.getMeta(entry.id)) || {}) : {};
    const m = { title: '', authors: '', year: '', container_title: '', publisher: '', doi: '', url: '', pdf_doc_id: '', pdf_doc_name: '', raw_json: stored.raw_json || null };
    Object.keys(m).forEach(function (k) { if (stored[k]) m[k] = stored[k]; });
    dlg.appendChild(el('h3', { class: 'lit-hero-head', text: t('imp_meta_title') }));
    dlg.appendChild(el('p', { class: 'lit-hint', text: (t('imp_linked') + ' ' + (entry.label || entry.id)).trim() }));
    /* Drei Wege (runde 25): A) passenden bestehenden Eintrag zuordnen,
       B) per DOI automatisch befuellen, C) manuell befuellen. */
    const matches = matchingSources(entry);
    const modeWrap = el('label', { class: 'lit-field' });
    modeWrap.appendChild(el('span', { class: 'lit-field-label', text: t('imp_mode') }));
    const modeSel = el('select', { class: 'lit-input' });
    [['assign', 'imp_mode_assign'], ['doi', 'imp_mode_doi'], ['manual', 'imp_mode_manual']].forEach(function (o) {
      const op = document.createElement('option');
      op.value = o[0];
      op.textContent = t(o[1]);
      modeSel.appendChild(op);
    });
    modeSel.value = matches.length ? 'assign' : 'doi';
    modeWrap.appendChild(modeSel);
    dlg.appendChild(modeWrap);
    const secAssign = el('div', { class: 'lit-list' });
    if (!matches.length) secAssign.appendChild(el('p', { class: 'lit-empty', text: t('imp_assign_none') }));
    matches.forEach(function (s) {
      const row = el('div', { class: 'lit-row' });
      row.appendChild(el('span', { class: 'lit-row-main', text: (s.title || s.id) + (s.year ? ' (' + s.year + ')' : '') }));
      row.appendChild(el('span', { class: 'lit-row-sub', text: s.doi ? 'DOI ' + s.doi : '' }));
      row.appendChild(el('button', {
        class: 'lit-btn lit-btn--sm', text: t('imp_assign_existing'),
        onclick: async function () {
          s.pdf_doc_id = entry.id;
          s.pdf_doc_name = entry.label || null;
          await S.writeFile(S.sourcePath(s.id), s);
          if (BR && BR.removeFromInbox) await BR.removeFromInbox(entry.id);
          if (BR && BR.listInbox) state.litInbox = await BR.listInbox();
          await loadAll();
          runChecks();
          toast(t('imp_saved'));
          dlg.close();
          render();
        }
      }));
      secAssign.appendChild(row);
    });
    dlg.appendChild(secAssign);
    const grid = el('div', { class: 'lit-grid' });
    const inputs = {};
    [['doi', 'litMetaDoi'], ['title', 'litMetaTitle'], ['authors', 'litMetaAuthors'],
     ['year', 'litMetaYear'], ['container_title', 'litMetaContainer'], ['publisher', 'litMetaPublisher']].forEach(function (pair) {
      const wrap = el('label', { class: 'lit-field' });
      wrap.appendChild(el('span', { class: 'lit-field-label', text: t(pair[1]) }));
      const inp = el('input', { class: 'lit-input', value: m[pair[0]] || '' });
      inp.addEventListener('input', function () { m[pair[0]] = inp.value; });
      wrap.appendChild(inp);
      inputs[pair[0]] = inp;
      grid.appendChild(wrap);
    });
    dlg.appendChild(grid);
    const sug = el('div', { class: 'lit-suggest' });
    sug.setAttribute('style', 'display:none');
    dlg.appendChild(sug);
    const applyResolved = function (src) {
      ['doi', 'title', 'container_title', 'publisher', 'year', 'url'].forEach(function (k) {
        if (src[k] != null && src[k] !== '') { m[k] = String(src[k]); if (inputs[k]) inputs[k].value = m[k]; }
      });
      if (src.authors && src.authors.length) {
        m.authors = src.authors.map(function (a) { return [a.given, a.family].filter(Boolean).join(' '); }).join(', ');
        inputs.authors.value = m.authors;
      }
      if (src.raw_json) m.raw_json = src.raw_json;
    };
    const resolveBar = el('div', { class: 'lit-bar' });
    resolveBar.appendChild(el('button', {
      class: 'lit-btn', text: t('imp_resolve'),
      onclick: async function () {
        const doi = String(m.doi || '').trim();
        if (!doi) return;
        toast(t('det_fetching'));
        try {
          const src = await DT.resolveDoi(doi);
          if (src) { applyResolved(src); toast(t('det_doi_found', { doi: doi })); }
          else toast(t('det_no_match'));
        } catch (e2) { toast(t('det_no_match')); }
      }
    }));
    resolveBar.appendChild(el('button', {
      class: 'lit-btn', text: t('imp_search_cr'),
      onclick: async function () {
        const q = String(m.title || '').trim();
        if (q.length < 3) return;
        sug.innerHTML = '';
        sug.style.display = '';
        sug.appendChild(el('p', { class: 'lit-suggest-sub', text: t('src_suggest_searching') }));
        let items = [];
        try { items = await crossrefQuery(q); } catch (e3) { items = []; }
        sug.innerHTML = '';
        if (!items.length) { sug.appendChild(el('p', { class: 'lit-suggest-sub', text: t('no_results') })); return; }
        items.forEach(function (itx) {
          const title = (itx.title && itx.title[0]) || itx.DOI;
          const authors = (itx.author || []).slice(0, 3).map(function (a) { return a.family || a.given || ''; }).filter(Boolean).join(', ');
          const year = itx.issued && itx.issued['date-parts'] && itx.issued['date-parts'][0] && itx.issued['date-parts'][0][0];
          const item = el('button', { type: 'button', class: 'lit-suggest-item' });
          item.appendChild(el('span', { class: 'lit-suggest-title', text: title }));
          const sub = [authors, year, (itx['container-title'] || [])[0]].filter(Boolean).join(' \u00B7 ');
          if (sub) item.appendChild(el('span', { class: 'lit-suggest-sub', text: sub }));
          item.addEventListener('click', function () {
            applyResolved({ doi: itx.DOI, title: title, container_title: (itx['container-title'] || [])[0] || null, year: year || null, authors: itx.author || [] });
            sug.style.display = 'none';
          });
          sug.appendChild(item);
        });
      }
    }));
    dlg.appendChild(resolveBar);
    const saveBar = el('div', { class: 'lit-bar' });
    saveBar.appendChild(el('button', { class: 'lit-btn lit-btn--ghost', text: t('imp_later'), onclick: function () { dlg.close(); } }));
    dlg.appendChild(saveBar);
    const showMode = function () {
      const mv = modeSel.value;
      secAssign.style.display = mv === 'assign' ? '' : 'none';
      resolveBar.style.display = mv === 'manual' ? 'none' : '';
    };
    modeSel.addEventListener('change', showMode);
    showMode();
    dlg.appendChild(el('button', {
      class: 'lit-btn lit-btn--primary', text: t('imp_add'),
      onclick: async function () {
        if (!String(m.title || '').trim() && !String(m.doi || '').trim()) { toast(t('imp_no_meta')); return; }
        await saveInboxSource(entry, m);
        dlg.close();
      }
    }));
    dlg.showModal();
  }

  async function saveInboxSource(entry, m) {
    const src = DT.blankSource();
    src.type = 'article';
    src.title = String(m.title || '').trim() || entry.label || null;
    src.doi = String(m.doi || '').trim() || null;
    src.container_title = m.container_title || null;
    src.publisher = m.publisher || null;
    src.year = m.year || null;
    src.url = m.url || null;
    src.authors = parseAuthors(m.authors);
    src.doc_uuid = entry.id;
    src.doc_label = entry.label || null;
    /* Geraete-Bezug aus der Uebergabe (Dateimanager): Badge/Zuweisung
       zeigt sofort "Auf dem Tablet". */
    src.pdf_doc_id = String(m.pdf_doc_id || entry.uuid || '').trim() || null;
    src.pdf_doc_name = String(m.pdf_doc_name || '').trim() || entry.label || null;
    /* Abstract (runde 24): zweites, separat uebergebenes Dokument vermerken
       (z. B. die Abstract-Seite neben der Vollversion). */
    src.abstract_doc_id = String(m.abstract_doc_id || '').trim() || null;
    src.abstract_doc_name = String(m.abstract_doc_name || '').trim() || null;
    if (m.raw_json) src.raw_json = m.raw_json;
    src.id = src.doi || PR.uuid();
    src.updated_at = new Date().toISOString().slice(0, 10);
    await S.writeFile(S.sourcePath(src.id), src);
    if (BR && BR.removeFromInbox) await BR.removeFromInbox(entry.id);
    if (BR && BR.listInbox) state.litInbox = await BR.listInbox();
    await loadAll();
    runChecks();
    toast(t('imp_saved'));
    render();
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
    box.appendChild(authorsWrap);

    box.appendChild(field('src_title', 'title'));
    box.appendChild(field('src_year', 'year'));
    box.appendChild(field('src_container', 'container_title'));
    box.appendChild(field('src_publisher', 'publisher'));
    const grid = el('div', { class: 'lit-grid' });
    grid.appendChild(field('src_volume', 'volume'));
    grid.appendChild(field('src_issue', 'issue'));
    grid.appendChild(field('src_pages', 'pages'));
    grid.appendChild(field('src_doi', 'doi'));
    grid.appendChild(field('src_isbn', 'isbn'));
    grid.appendChild(field('src_url', 'url'));
    box.appendChild(grid);

    /* PDF auf dem Geraet zuweisen: Treffer nach aktuellem Titel/DOI/ISBN. */
    const devBox = el('div', { class: 'lit-field' });
    devBox.appendChild(el('span', { class: 'lit-field-label', text: t('src_assign') }));
    const devList = el('div', { class: 'lit-list lit-devlist' });
    devList.appendChild(el('p', { class: 'lit-hint', text: t('dev_searching') }));
    devBox.appendChild(devList);
    box.appendChild(devBox);
    (async function () {
      let matches = [];
      try { matches = deviceMatches(s, await deviceIndex()); } catch (e) { matches = []; }
      clear(devList);
      if (s.pdf_doc_id) {
        const row = el('div', { class: 'lit-row lit-row--tight' });
        row.appendChild(el('span', { class: 'lit-row-main', text: s.pdf_doc_name || s.pdf_doc_id }));
        row.appendChild(el('button', {
          class: 'lit-btn lit-btn--sm lit-btn--danger', html: ico('x'),
          title: t('src_unassign'), 'aria-label': t('src_unassign'),
          onclick: function () { s.pdf_doc_id = null; s.pdf_doc_name = null; render(); }
        }));
        devList.appendChild(row);
      }
      /* Abstract-Dokument (runde 24): nur vermerkt, als eigene Zeile. */
      if (s.abstract_doc_id || s.abstract_doc_name) {
        const arow = el('div', { class: 'lit-row lit-row--tight' });
        arow.appendChild(el('span', { class: 'lit-row-main', text: t('abstract_doc') + ': ' + (s.abstract_doc_name || s.abstract_doc_id) }));
        arow.appendChild(el('button', {
          class: 'lit-btn lit-btn--sm lit-btn--danger', html: ico('x'),
          title: t('src_unassign'), 'aria-label': t('src_unassign'),
          onclick: function () { s.abstract_doc_id = null; s.abstract_doc_name = null; render(); }
        }));
        devList.appendChild(arow);
      }
      matches.forEach(function (m) {
        const row = el('div', { class: 'lit-row lit-row--tight' });
        row.appendChild(el('span', { class: 'lit-row-main', text: m.path }));
        row.appendChild(el('button', {
          class: 'lit-btn lit-btn--sm', html: ico('check'),
          title: t('src_assign'), 'aria-label': t('src_assign'),
          onclick: function () { s.pdf_doc_id = m.id; s.pdf_doc_name = m.name; render(); }
        }));
        devList.appendChild(row);
      });
      if (!matches.length && !s.pdf_doc_id) {
        devList.appendChild(el('p', { class: 'lit-empty', text: t('src_dev_none') }));
      }
    })();

    const actions = el('div', { class: 'lit-bar' });
    actions.appendChild(el('button', {
      class: 'lit-btn', text: t('src_save'),
      onclick: async function () {
        if (!s.id) s.id = s.doi || s.isbn || PR.uuid();
        s.updated_at = new Date().toISOString().slice(0, 10);
        await S.writeFile(S.sourcePath(s.id), s);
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
      actions.appendChild(el('button', { class: 'lit-btn lit-btn--sm', text: t('proj_open'), onclick: function () { openProject(p.id); } }));
      actions.appendChild(el('button', {
        class: 'lit-btn lit-btn--sm lit-btn--danger', text: t('proj_delete'),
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

    /* Titelhero: Projekttitel gross und zuerst — darunter Kurzinfos als
       Chips (Sprache, Zitierstil, Gliederungsumfang). */
    const hero = el('div', { class: 'lit-hero lit-hero--view' });
    hero.appendChild(el('span', { class: 'lit-field-label', text: t('proj_title') }));
    const titleInp = el('input', { class: 'lit-input lit-hero-input', value: p.title, 'aria-label': t('proj_title') });
    titleInp.addEventListener('change', function () {
      p.title = titleInp.value;
      p.titlepage.fields.title = p.titlepage.fields.title || titleInp.value;
      saveProject();
    });
    hero.appendChild(titleInp);
    const langName = ((((window.RMX && window.RMX.langs) || LT.langs) || []).filter(function (l) { return l[0] === p.language; })[0] || ['', p.language])[1];
    const chips = el('div', { class: 'lit-chips' });
    const chip = function (label, value) {
      chips.appendChild(el('span', { class: 'lit-chip', text: label + ': ' + value }));
    };
    chip(t('proj_language'), langName);
    if (state.profile) chip(t('lit_style'), state.profile.name);
    let chapters = 0;
    PR.allNodes(p).forEach(function (n) { if (n.id !== PR.ROOT_ID) chapters += 1; });
    chip(t('chap_add'), String(chapters));
    hero.appendChild(chips);
    body.appendChild(hero);

    const head = el('div', { class: 'lit-bar' });
    head.appendChild(el('button', { class: 'lit-btn lit-btn--ghost', text: '\u2190 ' + t('tab_projects'), onclick: function () { state.project = null; render(); } }));
    head.appendChild(el('span', { class: 'lit-flex' }));
    head.appendChild(el('button', { class: 'lit-btn lit-btn--ghost lit-btn--ico', html: ico('undo') + '<span>' + t('undo') + '</span>', 'aria-label': t('undo'), onclick: async function () { await HI.undo(p); await saveProject(); runChecks(); render(); } }));
    head.appendChild(el('button', { class: 'lit-btn lit-btn--ghost lit-btn--ico', html: ico('redo') + '<span>' + t('redo') + '</span>', 'aria-label': t('redo'), onclick: async function () { await HI.redo(p); await saveProject(); runChecks(); render(); } }));
    body.appendChild(head);

    body.appendChild(renderConsistency());
    body.appendChild(renderSettings());
    body.appendChild(renderOutline());
    body.appendChild(renderPool());
    body.appendChild(renderLitList());
    body.appendChild(renderExportBar());
  }

  function renderConsistency() {
    const c = state.consistency;
    if (!c) return el('div', {});
    const box = el('div', { class: 'lit-checks' + (c.ok ? ' lit-checks--ok' : ' lit-checks--err') });
    c.errors.forEach(function (e) {
      box.appendChild(el('p', { class: 'lit-check lit-check--err', text: t(e.kind === 'source_missing' ? 'ck_error_missing' : 'ck_error_cited', { ids: e.source_id }) }));
    });
    c.warnings.forEach(function (w) {
      const key = w.kind === 'listed_not_cited' ? 'ck_warn_listed'
        : w.kind === 'doc_missing' ? 'ck_warn_doc_missing'
          : w.kind === 'doc_moved' ? 'ck_warn_doc_moved' : 'ck_warn_listed';
      box.appendChild(el('p', { class: 'lit-check lit-check--warn', text: t(key, { ids: w.source_id }) }));
    });
    if (!c.errors.length && !c.warnings.length) {
      box.appendChild(el('p', { class: 'lit-check lit-check--ok', text: t('ck_ok') }));
    }
    return box;
  }

  function renderSettings() {
    const p = state.project;
    const box = el('details', { class: 'lit-settings' });
    box.appendChild(el('summary', { text: t('proj_settings') }));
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
    grid.appendChild(select('num_front', pn.front_matter_style, [
      { value: 'roman', label: t('num_roman') }, { value: 'arabic', label: t('num_arabic') }
    ], function (v) { p.page_numbering.front_matter_style = v; }));
    grid.appendChild(select('num_body', pn.body_style, [
      { value: 'arabic', label: t('num_arabic') }, { value: 'roman', label: t('num_roman') }
    ], function (v) { p.page_numbering.body_style = v; }));

    const visWrap = el('label', { class: 'lit-field lit-field--check' });
    const vis = el('input', { type: 'checkbox' });
    vis.checked = !!pn.titlepage_visible;
    vis.addEventListener('change', function () { p.page_numbering.titlepage_visible = vis.checked; saveProject(); });
    visWrap.appendChild(vis);
    visWrap.appendChild(el('span', { class: 'lit-field-label', text: t('num_titlepage_visible') }));
    grid.appendChild(visWrap);

    grid.appendChild(styleSelect());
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
      render();
    });
    wrap.appendChild(sel);
    return wrap;
  }

  /* --------------------------- Gliederung --------------------------- */

  /** Dropfeld: Einfuegepunkt am Rand derselben Liste (4.2). */
  function dropZone(node, index) {
    const z = el('div', { class: 'lit-dropzone', 'data-drop': '1', text: t('drop_here') });
    z.addEventListener('dragover', function (e) { e.preventDefault(); z.classList.add('lit-dropzone--over'); });
    z.addEventListener('dragleave', function () { z.classList.remove('lit-dropzone--over'); });
    z.addEventListener('drop', function (e) {
      e.preventDefault();
      z.classList.remove('lit-dropzone--over');
      const itemId = e.dataTransfer.getData('text/lit-item');
      const docId = e.dataTransfer.getData('text/lit-doc');
      if (itemId) {
        const loc = PR.findItemLocation(state.project, itemId);
        if (!loc || loc.node.id !== node.id) return;            // Listenwechsel bewusst nicht unterstuetzt
        recordAndRender('move_item', { item_id: itemId, node_id: node.id, from_order: loc.index, to_order: index });
      } else if (docId) {
        const item = PR.newItem('document', docId);
        recordAndRender('add_item', { node_id: node.id, item: item, order: index });
      }
    });
    return z;
  }

  function renderOutline() {
    const p = state.project;
    const box = el('div', { class: 'lit-outline' });
    const hint = ht('hint_outline');
    if (hint) box.appendChild(el('p', { class: 'lit-hint', text: hint }));
    const bar = el('div', { class: 'lit-bar' });
    const chapInput = el('input', { class: 'lit-input', placeholder: t('chap_title_ph') });
    bar.appendChild(chapInput);
    bar.appendChild(el('button', {
      class: 'lit-btn lit-btn--primary', text: t('chap_add'),
      onclick: function () {
        if (!chapInput.value.trim()) return;
        const root = PR.findNode(p, PR.ROOT_ID);
        recordAndRender('add_node', {
          node_id: 'node_' + PR.uuid().slice(0, 8),
          title: chapInput.value.trim(),
          level: 1,
          parent_id: PR.ROOT_ID,
          order: root.items.length
        });
      }
    }));
    box.appendChild(bar);
    box.appendChild(renderNode(p, PR.ROOT_ID, []));
    return box;
  }

  function renderNode(project, nodeId, indexPath) {
    const node = PR.findNode(project, nodeId);
    if (!node) return el('div', {});
    const box = el('div', { class: 'lit-node lit-node--level-' + Math.min(4, node.level) });

    if (nodeId !== PR.ROOT_ID) {
      const head = el('div', { class: 'lit-node-head' });
      head.appendChild(el('span', { class: 'lit-node-num', text: PR.decimalNumber(indexPath) }));
      const titleInp = el('input', { class: 'lit-input lit-input--inline', value: node.title, 'aria-label': t('chap_rename') });
      titleInp.addEventListener('change', function () {
        recordAndRender('rename_chapter', { node_id: node.id, old_title: node.title, new_title: titleInp.value });
      });
      head.appendChild(titleInp);
      const pbLab = el('label', { class: 'lit-node-pb' });
      const pcb = el('input', { type: 'checkbox' });
      pcb.checked = !!node.page_break;
      pcb.addEventListener('change', function () { node.page_break = pcb.checked; saveProject(); });
      pbLab.appendChild(pcb);
      pbLab.appendChild(el('span', { class: 'lit-field-label', text: t('chap_page_break') }));
      head.appendChild(pbLab);
      head.appendChild(el('button', {
        class: 'lit-btn lit-btn--sm lit-btn--danger lit-btn--ico', html: ico('trash'), title: t('chap_delete'), 'aria-label': t('chap_delete'),
        onclick: function () {
          if (!window.confirm(t('confirm_delete'))) return;
          recordAndRender('delete_node', {
            node_id: node.id,
            parent_id: (PR.findParentNode(project, node.id) || {}).id || PR.ROOT_ID,
            order: (PR.findParentNode(project, node.id) || { items: [] }).items.findIndex(function (it) { return it.type === 'subchapter' && it.ref === node.id; }),
            node: JSON.parse(JSON.stringify(node))     // Snapshot fuer Undo (13)
          });
        }
      }));
      box.appendChild(head);
    }

    const list = el('div', { class: 'lit-items' });
    list.appendChild(dropZone(node, 0));
    node.items.forEach(function (it, i) {
      list.appendChild(renderItem(project, node, it, i));
      list.appendChild(dropZone(node, i + 1));
    });
    box.appendChild(list);
    if (nodeId !== PR.ROOT_ID && !node.items.length) {
      const addbar = el('div', { class: 'lit-bar lit-addbar' });
      const add = function (type, ref) {
        const item = PR.newItem(type, ref);
        recordAndRender('add_item', { node_id: node.id, item: item, order: 0 });
      };
      addbar.appendChild(el('button', { class: 'lit-btn lit-btn--sm', text: '+ ' + t('item_add_text'), onclick: function () { add('text'); } }));
      addbar.appendChild(el('button', { class: 'lit-btn lit-btn--sm', text: '+ ' + t('item_add_doc'), onclick: function () { pickDocument(function (doc) { add('document', doc.id); }); } }));
      addbar.appendChild(el('button', { class: 'lit-btn lit-btn--sm', text: '+ ' + t('item_add_image'), onclick: function () { pickImage(function (ref) { add('image', ref); }); } }));
      addbar.appendChild(el('button', { class: 'lit-btn lit-btn--sm', title: t('item_upload_image'), text: '+ ' + t('item_upload_image'), onclick: function () { addUploadedImage(node, 0); } }));
      addbar.appendChild(el('button', { class: 'lit-btn lit-btn--sm', text: '+ ' + t('item_add_citation'), onclick: function () { if (state.sources.length) add('citation', state.sources[0].id); } }));
      addbar.appendChild(el('button', { class: 'lit-btn lit-btn--sm', text: '+ ' + t('item_add_sub'), onclick: function () { const id2 = 'node_' + PR.uuid().slice(0, 8); recordAndRender('add_node', { node_id: id2, title: t('chap_title_ph'), level: node.level + 1, parent_id: node.id, order: node.items.length }); } }));
      box.appendChild(addbar);
    }
    return box;
  }

  function renderItem(project, node, it, index) {
    const wrap = el('div', { class: 'lit-item lit-item--' + it.type, draggable: 'true' });
    wrap.addEventListener('dragstart', function (e) {
      e.dataTransfer.setData('text/lit-item', it.id);
      e.dataTransfer.effectAllowed = 'move';
    });

    let label = '';
    if (it.type === 'document') {
      const meta = project.documents[it.ref] || {};
      const st = it.status || 'ok';
      label = (meta.label || it.ref || '') + ' [' + t('status_' + st) + ']';
      wrap.classList.add(st === 'missing' ? 'lit-item--missing' : st === 'moved' ? 'lit-item--moved' : 'lit-item--ok');
    } else if (it.type === 'image') {
      const meta = project.images[it.ref] || {};
      if (meta.data) {
        /* Hochgeladenes Bild: direkt anzeigen (nicht auf dem Geraet). */
        const im = el('img', { class: 'lit-item-img', alt: meta.title || '' });
        im.src = meta.data;
        wrap.appendChild(im);
        wrap.classList.add('lit-item--img');
        label = meta.caption || meta.title || '';
      } else {
        label = meta.title || it.ref || '';
      }
    } else if (it.type === 'citation') {
      const src = sourcesById()[it.source_id];
      const prof = state.profile;
      label = src ? F.inText(src, prof, it.page_ref) : '?';
      if (it.quote_text) label += ' \u201E' + it.quote_text.slice(0, 60) + (it.quote_text.length > 60 ? '\u2026' : '') + '\u201C';
    } else if (it.type === 'text') {
      const ta = el('textarea', { class: 'lit-input lit-input--area lit-textblock', placeholder: t('text_ph'), rows: '3' });
      ta.value = it.text || '';
      ta.addEventListener('change', function () { it.text = ta.value; saveProject(); });
      wrap.appendChild(ta);
      appendItemButtons(wrap, node, it, index);
      return wrap;
    } else if (it.type === 'subchapter') {
      const child = PR.findNode(project, it.ref);
      wrap.appendChild(renderNode(project, it.ref, childIndexPath(project, it.ref)));
      appendItemButtons(wrap, node, it, index);
      return wrap;
    }

    wrap.appendChild(el('span', { class: 'lit-item-main', text: label }));
    if (it.type === 'citation') {
      const citeBox = el('div', { class: 'lit-cite' });
      const q = el('textarea', { class: 'lit-input lit-input--area', placeholder: t('quote_ph'), rows: '2' });
      q.value = it.quote_text || '';
      q.addEventListener('change', function () { it.quote_text = q.value; saveProject(); render(); });
      citeBox.appendChild(q);
      const page = el('input', { class: 'lit-input lit-input--sm', placeholder: t('page_ref_ph'), value: it.page_ref || '' });
      page.addEventListener('change', function () { it.page_ref = page.value; saveProject(); runChecks(); render(); });
      citeBox.appendChild(page);
      wrap.appendChild(citeBox);
    }
    appendItemButtons(wrap, node, it, index);
    return wrap;
  }

  function childIndexPath(project, nodeId) {
    let path = null;
    PR.walkItems(project, function (it, indexPath) {
      if (it.type === 'subchapter' && it.ref === nodeId) path = indexPath;
    });
    return path || [];
  }

  function appendItemButtons(wrap, node, it, index) {
    if (it.type === 'subchapter') return;
    const actions = el('span', { class: 'lit-row-actions' });
    const addAfter = function (type, ref) {
      const item = PR.newItem(type, ref);
      recordAndRender('add_item', { node_id: node.id, item: item, order: index + 1 });
    };
    actions.appendChild(el('button', { class: 'lit-btn lit-btn--sm', title: t('item_add_text'), text: '+ ' + t('item_add_text'), onclick: function () { addAfter('text'); } }));
    actions.appendChild(el('button', { class: 'lit-btn lit-btn--sm', title: t('item_add_doc'), text: '+ ' + t('item_add_doc'), onclick: function () { pickDocument(function (doc) { addAfter('document', doc.id); }); } }));
    actions.appendChild(el('button', { class: 'lit-btn lit-btn--sm', title: t('item_add_image'), text: '+ ' + t('item_add_image'), onclick: function () { pickImage(function (ref) { addAfter('image', ref); }); } }));
    actions.appendChild(el('button', { class: 'lit-btn lit-btn--sm', title: t('item_upload_image'), text: '+ ' + t('item_upload_image'), onclick: function () { addUploadedImage(node, index + 1); } }));
    actions.appendChild(el('button', {
      class: 'lit-btn lit-btn--sm', title: t('item_add_citation'), text: '+ ' + t('item_add_citation'),
      onclick: function () {
        if (!state.sources.length) return;
        const src = state.sources[0];
        addAfterCitation(node, index, src);
      }
    }));
    actions.appendChild(el('button', {
      class: 'lit-btn lit-btn--sm', title: t('item_add_sub'), text: '+ ' + t('item_add_sub'),
      onclick: function () {
        const newNodeId = 'node_' + PR.uuid().slice(0, 8);
        recordAndRender('add_node', { node_id: newNodeId, title: t('chap_title_ph'), level: node.level + 1, parent_id: node.id, order: node.items.length });
      }
    }));
    actions.appendChild(el('button', {
      class: 'lit-btn lit-btn--sm lit-btn--danger', title: t('item_delete'), text: '\u00D7',
      onclick: function () {
        if (!window.confirm(t('confirm_delete'))) return;
        recordAndRender('remove_item', { node_id: node.id, item_id: it.id, order: index });
      }
    }));
    wrap.appendChild(actions);
  }

  function addAfterCitation(node, index, src) {
    const item = PR.newItem('citation', src.id);
    recordAndRender('add_item', { node_id: node.id, item: item, order: index + 1 });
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
  function shrinkImage(file, cb) {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = function () {
      try {
        const MAX = 1400;
        const scale = Math.min(1, MAX / Math.max(img.width || 1, img.height || 1));
        const cv = document.createElement('canvas');
        cv.width = Math.max(1, Math.round((img.width || 1) * scale));
        cv.height = Math.max(1, Math.round((img.height || 1) * scale));
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url);
        cb(cv.toDataURL(/png/i.test(file.type) ? 'image/png' : 'image/jpeg', 0.85));
      } catch (e) { URL.revokeObjectURL(url); cb(null); }
    };
    img.onerror = function () { URL.revokeObjectURL(url); cb(null); };
    img.src = url;
  }
  function addUploadedImage(node, order) {
    pickImageFile(function (file) {
      shrinkImage(file, function (dataUrl) {
        if (!dataUrl) { toast(t('img_up_fail')); return; }
        const ref = 'img_' + PR.uuid().slice(0, 8);
        if (!state.project.images) state.project.images = {};
        state.project.images[ref] = { title: file.name || 'Bild', caption: '', data: dataUrl };
        recordAndRender('add_item', { node_id: node.id, item: PR.newItem('image', ref), order: order });
        toast(t('img_up_ok'));
      });
    });
  }

  /* ---------------------- Bildquellen (runde 25) ---------------------- */

  /** Bildquellen-Bibliothek: Bilder gibt es auf dem reMarkable nicht -
   *  sie werden hier als eigene Eintraege mit Titel + Beschreibung
   *  verwaltet und in Projekten verlinkt (srcId) statt kopiert. */
  function imageUsedCount(img) {
    let n = 0;
    state.projects.forEach(function (p) {
      Object.keys(p.images || {}).forEach(function (ref) {
        const m = p.images[ref];
        if (m && m.srcId === img.id) n++;
      });
    });
    return n;
  }

  function renderImages(body) {
    body.appendChild(el('p', { class: 'lit-hint', text: ht('hint_images') }));
    const bar = el('div', { class: 'lit-bar' });
    bar.appendChild(el('button', {
      class: 'lit-btn lit-btn--primary', text: t('img_add'),
      onclick: function () {
        pickImageFile(function (file) {
          shrinkImage(file, function (dataUrl) {
            if (!dataUrl) { toast(t('img_up_fail')); return; }
            const img = { id: 'img_' + PR.uuid(), title: String(file.name || 'Bild').replace(/\.(png|jpe?g|gif|webp|svg)$/i, ''), desc: '', data: dataUrl, added_at: new Date().toISOString().slice(0, 10) };
            S.writeFile(S.imagePath(img.id), img).then(async function () {
              await loadAll();
              toast(t('img_up_ok'));
              render();
            });
          });
        });
      }
    }));
    body.appendChild(bar);
    if (!state.images.length) {
      body.appendChild(el('p', { class: 'lit-empty', text: t('img_empty') }));
      return;
    }
    const grid = el('div', { class: 'lit-imggrid' });
    state.images.forEach(function (img) {
      const card = el('div', { class: 'lit-imgcard' });
      const th = el('div', { class: 'lit-imgcard-thumb' });
      if (img.data) {
        const im = el('img', { alt: img.title || '' });
        im.src = img.data;
        th.appendChild(im);
      }
      card.appendChild(th);
      card.appendChild(el('div', { class: 'lit-imgcard-title', text: img.title || '' }));
      if (img.desc) card.appendChild(el('div', { class: 'lit-imgcard-desc', text: img.desc }));
      const acts = el('div', { class: 'lit-bar' });
      acts.appendChild(el('button', { class: 'lit-btn lit-btn--sm', text: t('src_edit'), onclick: function () { openImageDialog(img); } }));
      acts.appendChild(el('button', {
        class: 'lit-btn lit-btn--sm lit-btn--danger', text: t('src_delete'),
        onclick: async function () {
          const used = imageUsedCount(img);
          if (used > 0) { toast(t('img_used', { n: used })); return; }
          if (!window.confirm(t('confirm_delete'))) return;
          await S.deleteFile(S.imagePath(img.id));
          await loadAll();
          render();
        }
      }));
      card.appendChild(acts);
      grid.appendChild(card);
    });
    body.appendChild(grid);
  }

  function openImageDialog(img) {
    const dlg = document.getElementById('lit-dialog');
    clear(dlg);
    dlg.appendChild(el('h3', { class: 'lit-hero-head', text: t('src_edit') }));
    const f1 = el('label', { class: 'lit-field' });
    f1.appendChild(el('span', { class: 'lit-field-label', text: t('img_title') }));
    const tIn = el('input', { class: 'lit-input', value: img.title || '' });
    f1.appendChild(tIn);
    dlg.appendChild(f1);
    const f2 = el('label', { class: 'lit-field' });
    f2.appendChild(el('span', { class: 'lit-field-label', text: t('img_desc') }));
    const dIn = el('textarea', { class: 'lit-input lit-input--area', rows: '3' });
    dIn.value = img.desc || '';
    f2.appendChild(dIn);
    dlg.appendChild(f2);
    const bar = el('div', { class: 'lit-bar' });
    bar.appendChild(el('button', {
      class: 'lit-btn lit-btn--primary', text: t('src_save'),
      onclick: async function () {
        img.title = tIn.value.trim() || img.title;
        img.desc = dIn.value;
        await S.writeFile(S.imagePath(img.id), img);
        await loadAll();
        dlg.close();
        render();
      }
    }));
    bar.appendChild(el('button', { class: 'lit-btn lit-btn--ghost', text: t('src_cancel'), onclick: function () { dlg.close(); } }));
    dlg.appendChild(bar);
    dlg.showModal();
  }

  /** Bild fuer ein Projekt auswaehlen: aus der Bibliothek oder neu hochladen.
   *  Der Upload landet automatisch auch in der Bibliothek (eine Quelle der
   *  Wahrheit, verlinkt ueber srcId statt kopiert). */
  function pickImage(onAdd) {
    const dlg = document.getElementById('lit-dialog');
    clear(dlg);
    dlg.appendChild(el('h3', { class: 'lit-hero-head', text: t('item_add_image') }));
    const list = el('div', { class: 'lit-list lit-list--pick' });
    if (state.images.length) {
      state.images.forEach(function (img) {
        const row = el('button', { class: 'lit-row lit-row--pick', type: 'button' });
        const th = el('span', { class: 'lit-row-thumb' });
        if (img.data) {
          const im = el('img', { alt: '' });
          im.src = img.data;
          th.appendChild(im);
        }
        row.appendChild(th);
        row.appendChild(el('span', { class: 'lit-row-main', text: img.title || '' }));
        if (img.desc) row.appendChild(el('span', { class: 'lit-row-sub', text: img.desc }));
        row.addEventListener('click', function () {
          dlg.close();
          const ref = 'img_' + PR.uuid().slice(0, 8);
          if (!state.project.images) state.project.images = {};
          state.project.images[ref] = { title: img.title, caption: img.desc || '', data: img.data, srcId: img.id };
          onAdd(ref);
        });
        list.appendChild(row);
      });
    } else {
      list.appendChild(el('p', { class: 'lit-empty', text: t('img_empty') }));
    }
    dlg.appendChild(list);
    const bar = el('div', { class: 'lit-bar' });
    bar.appendChild(el('button', {
      class: 'lit-btn', text: t('item_upload_image'),
      onclick: function () {
        pickImageFile(function (file) {
          shrinkImage(file, function (dataUrl) {
            if (!dataUrl) { toast(t('img_up_fail')); return; }
            const src = { id: 'img_' + PR.uuid(), title: String(file.name || 'Bild').replace(/\.(png|jpe?g|gif|webp|svg)$/i, ''), desc: '', data: dataUrl, added_at: new Date().toISOString().slice(0, 10) };
            S.writeFile(S.imagePath(src.id), src).then(async function () {
              await loadAll();
              const ref = 'img_' + PR.uuid().slice(0, 8);
              if (!state.project.images) state.project.images = {};
              state.project.images[ref] = { title: src.title, caption: '', data: src.data, srcId: src.id };
              dlg.close();
              onAdd(ref);
              toast(t('img_up_ok'));
            });
          });
        });
      }
    }));
    bar.appendChild(el('button', { class: 'lit-btn lit-btn--ghost', text: t('src_cancel'), onclick: function () { dlg.close(); } }));
    dlg.appendChild(bar);
    dlg.showModal();
  }

  /** Dokument vom Geraet waehlen (4.1): Live-Baum, kompakte Liste ohne
   *  Upload/Download, Details oder Vorschau — nur auswaehlen und einfuegen. */
  async function pickDocument(onCollect) {
    const dlg = document.getElementById('lit-dialog');
    clear(dlg);
    dlg.appendChild(el('h3', { class: 'lit-hero-head', text: t('pick_doc') }));
    dlg.appendChild(el('p', { class: 'lit-hint', text: t('pick_sub') }));
    const list = el('div', { class: 'lit-list lit-list--pick' });
    try {
      invalidateDeviceIndex();
      const idx = await deviceIndex();
      const ids = Object.keys(idx);
      if (!ids.length) list.appendChild(el('p', { class: 'lit-empty', text: t('pick_none') }));
      ids.sort(function (a, b) { return idx[a].localeCompare(idx[b]); }).forEach(function (id) {
        const parts = idx[id].split('/');
        const row = el('button', { class: 'lit-row lit-row--pick', type: 'button' });
        row.appendChild(el('span', { class: 'lit-row-main', text: parts[parts.length - 1] }));
        row.appendChild(el('span', { class: 'lit-row-sub', text: parts.slice(0, -1).join('/') || '/' }));
        row.addEventListener('click', function () {
          dlg.close();
          // {id:null}-Konvention: Item zuerst ohne Referenz anlegen lassen,
          // dann die UUID setzen — so wird der Status-Check nicht umgangen.
          onCollect({ id: id });
        });
        list.appendChild(row);
      });
    } catch (e) {
      list.appendChild(el('p', { class: 'lit-empty', text: t('pick_none') }));
    }
    dlg.appendChild(list);
    dlg.appendChild(el('button', { class: 'lit-btn lit-btn--ghost', text: t('src_cancel'), onclick: function () { dlg.close(); } }));
    dlg.showModal();
  }

  /* ------------------------ Unzugewiesene Elemente ------------------------ */

  function renderPool() {
    const p = state.project;
    const box = el('details', { class: 'lit-pool' });
    box.appendChild(el('summary', { text: t('pool_title') }));
    const hint = ht('hint_docs');
    if (hint) box.appendChild(el('p', { class: 'lit-hint', text: hint }));
    const docs = p.unassigned_pool.documents || [];
    const imgs = p.unassigned_pool.images || [];
    if (!docs.length && !imgs.length) {
      box.appendChild(el('p', { class: 'lit-empty', text: t('pool_empty') }));
      return box;
    }
    docs.forEach(function (id) {
      const row = el('div', { class: 'lit-row' });
      row.appendChild(el('span', { class: 'lit-row-main', text: id }));
      row.appendChild(el('button', {
        class: 'lit-btn lit-btn--sm', text: t('lit_add'),
        onclick: function () {
          const root = PR.findNode(p, PR.ROOT_ID);
          const item = PR.newItem('document', id);
          recordAndRender('add_item', { node_id: PR.ROOT_ID, item: item, order: root.items.length });
        }
      }));
      box.appendChild(row);
    });
    imgs.forEach(function (id) {
      const row = el('div', { class: 'lit-row' });
      row.appendChild(el('span', { class: 'lit-row-main', text: id }));
      row.appendChild(el('button', {
        class: 'lit-btn lit-btn--sm', text: t('lit_add'),
        onclick: function () {
          const root = PR.findNode(p, PR.ROOT_ID);
          const item = PR.newItem('image', id);
          recordAndRender('add_item', { node_id: PR.ROOT_ID, item: item, order: root.items.length });
        }
      }));
      box.appendChild(row);
    });
    return box;
  }

  /* --------------------------- Literaturliste --------------------------- */

  function renderLitList() {
    const p = state.project;
    const byId = sourcesById();
    const box = el('div', { class: 'lit-bib' });
    box.appendChild(el('h3', { class: 'lit-h3', text: t('lit_list') }));
    const bar = el('div', { class: 'lit-bar' });
    const sel = el('select', { class: 'lit-input' });
    state.sources.forEach(function (s) {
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
    const sortBtn = el('button', {
      class: 'lit-btn lit-btn--ghost',
      text: p.literature_list.manual_order ? t('lit_alpha') : t('lit_manual'),
      onclick: function () {
        // Umschalten: manuelle Reihenfolge beginnt als Kopie der alphabetischen.
        const included = p.literature_list.included_sources.slice();
        p.literature_list.manual_order = p.literature_list.manual_order ? null : included;
        saveProject();
        render();
      }
    });
    bar.appendChild(sortBtn);
    box.appendChild(bar);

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
        class: 'lit-btn lit-btn--sm', text: '\u2191 ' + t('lit_up'),
        onclick: function () {
          const arr = p.literature_list.included_sources;
          if (i <= 0) return;
          const tmp = arr[i - 1]; arr[i - 1] = arr[i]; arr[i] = tmp;
          p.literature_list.manual_order = arr.slice();
          saveProject(); render();
        }
      }));
      actions.appendChild(el('button', {
        class: 'lit-btn lit-btn--sm', text: '\u2193 ' + t('lit_down'),
        onclick: function () {
          const arr = p.literature_list.included_sources;
          if (i >= arr.length - 1) return;
          const tmp = arr[i + 1]; arr[i + 1] = arr[i]; arr[i] = tmp;
          p.literature_list.manual_order = arr.slice();
          saveProject(); render();
        }
      }));
      actions.appendChild(el('button', {
        class: 'lit-btn lit-btn--sm lit-btn--danger', text: t('lit_remove'),
        onclick: function () { recordAndRender('lit_list_remove', { source_id: e.source.id }); }
      }));
      row.appendChild(actions);
      box.appendChild(row);
    });
    return box;
  }

  /* ------------------------------ Export ------------------------------ */

  function renderExportBar() {
    const p = state.project;
    const box = el('div', { class: 'lit-bar' });
    box.appendChild(el('p', { class: 'lit-hint lit-hint--bar', text: ht('hint_export') }));
    box.appendChild(el('button', {
      class: 'lit-btn', html: ico('file') + '<span>' + t('export_md') + '</span>',
      onclick: function () {
        if (blockOnError()) return;
        const md = EX.toMarkdown(p, state.sources, state.profile);
        downloadBlob(new Blob([md], { type: 'text/markdown' }), safeName(p.title) + '.md');
        toast(t('export_done'));
      }
    }));
    box.appendChild(el('button', {
      class: 'lit-btn', html: ico('download') + '<span>' + t('export_pdf') + '</span>',
      onclick: async function () {
        if (blockOnError()) return;
        toast(t('export_started'));
        try {
          const res = await EX.toPdf(p, state.sources, state.profile, {
            consistency: state.consistency,
            loadDocumentPdf: function (uuid) { return window.RMX.api.download(uuid, 'pdf'); }
          });
          downloadBlob(res.blob, safeName(p.title) + '.pdf');
          toast(t('export_done'));
        } catch (e) {
          toast(t('det_no_match'));
        }
      }
    }));
    /* PDF direkt auf das reMarkable uebertragen (dieselbe Erzeugung wie
       export_pdf, nur Upload statt Download). */
    box.appendChild(el('button', {
      class: 'lit-btn', html: ico('upload') + '<span>' + t('export_rm') + '</span>',
      onclick: async function () {
        if (blockOnError()) return;
        if (document.body.classList.contains('rmx-nosrv')) { toast(t('lit_no_server')); return; }
        toast(t('export_started'));
        try {
          const res = await EX.toPdf(p, state.sources, state.profile, {
            consistency: state.consistency,
            loadDocumentPdf: function (uuid) { return window.RMX.api.download(uuid, 'pdf'); }
          });
          const file = new File([res.blob], safeName(p.title) + '.pdf', { type: 'application/pdf' });
          await window.RMX.api.upload(file, 'root', null);
          toast(t('export_rm_ok'));
        } catch (e) {
          toast(t('det_no_match'));
        }
      }
    }));
    return box;
  }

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
    const bar = el('div', { class: 'lit-bar' });
    bar.appendChild(el('button', {
      class: 'lit-btn', text: t('style_new'),
      onclick: function () {
        state.editorProfile = ST.defaultProfileFor((state.project && state.project.language) || 'de', 'custom-' + PR.uuid().slice(0, 4));
        render();
      }
    }));
    body.appendChild(bar);

    state.profiles.forEach(function (p) {
      const row = el('div', { class: 'lit-row' });
      row.appendChild(el('span', { class: 'lit-row-main', text: p.name + (p.version ? ' \u00B7 ' + p.version : '') }));
      row.appendChild(el('span', { class: 'lit-row-sub', text: p.built_in ? t('style_builtin') : t('style_custom') }));
      const actions = el('span', { class: 'lit-row-actions' });
      actions.appendChild(el('button', {
        class: 'lit-btn lit-btn--sm', text: t('src_edit'),
        onclick: function () { state.editorProfile = JSON.parse(JSON.stringify(p)); render(); }
      }));
      if (!p.built_in) {
        actions.appendChild(el('button', {
          class: 'lit-btn lit-btn--sm lit-btn--danger', text: t('style_delete'),
          onclick: async function () {
            if (!window.confirm(t('confirm_delete'))) return;
            await ST.remove(p.name);
            await loadAll();
            render();
          }
        }));
      }
      row.appendChild(actions);
      body.appendChild(row);
    });

    if (state.editorProfile) body.appendChild(renderProfileEditor());
  }

  function renderProfileEditor() {
    const p = state.editorProfile;
    const box = el('div', { class: 'lit-editor' });
    const nameWrap = el('label', { class: 'lit-field' });
    nameWrap.appendChild(el('span', { class: 'lit-field-label', text: t('style_name') }));
    const nameInp = el('input', { class: 'lit-input', value: p.name });
    nameInp.addEventListener('input', function () { p.name = nameInp.value; });
    nameWrap.appendChild(nameInp);
    box.appendChild(nameWrap);

    ST.EDITABLE_FIELDS.forEach(function (key) {
      const wrap = el('label', { class: 'lit-field' });
      wrap.appendChild(el('span', { class: 'lit-field-label', text: t('style_field') + ': ' + key }));
      const val = p[key];
      let inp;
      if (typeof val === 'boolean') {
        inp = el('select', { class: 'lit-input' });
        [['true', 'ja'], ['false', 'nein']].forEach(function (o) {
          const opt = el('option', { value: o[0], text: o[1] });
          if (String(val) === o[0]) opt.selected = true;
          inp.appendChild(opt);
        });
        inp.addEventListener('change', function () { p[key] = inp.value === 'true'; });
      } else if (typeof val === 'number') {
        inp = el('input', { class: 'lit-input', type: 'number', value: val });
        inp.addEventListener('input', function () { p[key] = parseInt(inp.value, 10) || 0; });
      } else {
        inp = el('input', { class: 'lit-input', value: val == null ? '' : val });
        inp.addEventListener('input', function () { p[key] = inp.value; });
      }
      wrap.appendChild(inp);
      box.appendChild(wrap);
    });

    const actions = el('div', { class: 'lit-bar' });
    actions.appendChild(el('button', {
      class: 'lit-btn', text: t('style_save'),
      onclick: async function () {
        await ST.save(p);
        state.editorProfile = null;
        await loadAll();
        if (state.project) { state.profile = profileOf(state.project); }
        toast(t('style_saved'));
        render();
      }
    }));
    actions.appendChild(el('button', { class: 'lit-btn lit-btn--ghost', text: t('src_cancel'), onclick: function () { state.editorProfile = null; render(); } }));
    box.appendChild(actions);
    return box;
  }

  /* ------------------------------ Start ------------------------------ */

  /* deep link: literature.html#doc=<uuid> aus den Datei-Details des
     Dateimanagers ("In Literatur bearbeiten/hinzufuegen"). */
  async function openDocHash() {
    const m = /^#doc=(.+)$/.exec(window.location.hash || '');
    if (!m) return;
    const uuid = decodeURIComponent(m[1]);
    state.tab = 'sources';
    /* 1. Quelle, die das Dokument schon referenziert. */
    const hit = state.sources.filter(function (s) { return s.pdf_doc_id === uuid; })[0];
    if (hit) {
      state.editorSource = JSON.parse(JSON.stringify(hit));
      render();
      return;
    }
    /* 2. Uebernahme aus dem Dateimanager/Popup (Warteschlange). */
    const entry = (state.litInbox || []).filter(function (en) { return en.id === uuid; })[0];
    if (entry) {
      render();
      openMetaDialog(entry);
      return;
    }
    /* 3. Neue Quelle mit Geraete-Bezug anlegen. */
    await addDeviceSource(uuid);
  }

  async function init() {
    if (!document.getElementById('lit-tabs')) return;
    await loadAll();
    renderLangsel();
    const wanted = new URLSearchParams(window.location.search).get('project');
    if (wanted) {
      const p = await S.readFile(S.projectPath(wanted));
      if (p) { state.project = p; state.profile = profileOf(p); await refreshStatus(); runChecks(); state.tab = 'projects'; }
    }
    render();
    await openDocHash();
    /* Hinweise neu zeichnen, wenn der Schalter im Header umgelegt wird. */
    document.addEventListener('rmx-lit-hints', function () { if (state.tab === 'projects' && state.project) render(); });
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

