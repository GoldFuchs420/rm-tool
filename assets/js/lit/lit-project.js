/*
 * Literatur-Feature, Projekt-Modell (Anforderungsdokument Abschnitt 4).
 *
 * - Dokument-Referenzen speichern nur die UUID (+ optional letzten Ordnerpfad
 *   als Hinweis, 4.1); Inhalte werden nie dupliziert, sondern live vom
 *   reMarkable geladen. Statuspruefung ok / moved / missing (Hinweis bei
 *   moved, Warnung bei missing).
 * - Gliederung: ein Knoten = EINE gemischte, geordnete Liste aus Items
 *   (document / image / citation / subchapter, 4.2) — dadurch sind Drag &
 *   Drop und "vor/nach Unterkapitel einfuegen" trivial, weil es immer nur
 *   eine Reihenfolge pro Ebene gibt. Dropfelder zwischen den Items sind
 *   Einfuegepunkte am Rand derselben Liste, kein Sonderfall.
 *   Knoten liegen in einem flachen Register (project.nodes); subchapter-
 *   Items referenzieren sie per ID, project.outline.items ist die Liste des
 *   Wurzelknotens ('root'). Unterkapitel innerhalb der Liste erscheinen an
 *   ihrer Listenposition — vor/nach Dokumenten, Bildern und Zitaten.
 * - Nummerierung: Gliederung immer dezimal-hierarchisch, Aufzaehlungen in
 *   generierten Inhalten projektweit A) oder 1) (4.3). Handschrift bleibt
 *   von beidem unberuehrt.
 */
(function () {
  'use strict';
  const R = (window.RMXLit = window.RMXLit || {});

  const ROOT_ID = 'root';

  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      const r = (Math.random() * 16) | 0;
      return (c === 'x' ? r : (r & 3) | 8).toString(16);
    });
  }

  function today() { return new Date().toISOString().slice(0, 10); }

  function newNode(title, level) {
    return { id: 'node_' + uuid().slice(0, 8), title: title || '', level: level === undefined || level === null ? 1 : level, items: [], page_break: false };
  }

  function newItem(type, ref, extra) {
    const item = Object.assign({ id: 'item_' + uuid().slice(0, 8), type: type, order: 0 }, extra || {});
    if (type === 'document' || type === 'image' || type === 'subchapter') item.ref = ref || null;
    if (type === 'citation') item.source_id = ref || null;
    if (type === 'document' || type === 'image') {
      item.align = 'center';           // Standard: volle Breite, zentriert (Abschnitt 5)
      item.width_pct = 100;
    }
    if (type === 'citation') {
      item.align = 'left';             // Zitat-Karten: abweichender Default (Abschnitt 5)
      item.width_pct = 100;
      item.indent = true;              // eingerueckter Blocksatz wie im Fließtext
      item.page_ref = item.page_ref || '';
      item.quote_text = item.quote_text || '';
      item.quote_style = item.quote_style || 'box';   // inline | center | box (runde 35)
    }
    if (type === 'document') {
      item.embed = 'pdf';              // 'pdf' = ganze Seiten | 'image' = 300-dpi-Raster (runde 35)
      item.rotate = 0;
    }
    if (type === 'text') {
      item.text = (extra && extra.text) || '';
      item.align = 'left'; /* Runde 61: Buendigkeit fuer Freitext */
    }
    return item;
  }

  function newProject(title) {
    const root = newNode('', 0);
    root.id = ROOT_ID;
    return {
      id: uuid(),
      title: title || 'Neues Projekt',
      font: 'EB Garamond',
      language: 'de',
      enumeration_style: 'letters',      // Aufzaehlungen A)/1), projektweit (4.3)
      page_numbering: {                  // Abschnitt 15
        front_matter_style: 'roman',
        body_style: 'arabic',
        titlepage_visible: false
      },
      titlepage: { fields: { title: title || '', author: '', course: '', date: today(), advisor: '' } },
      outline: { items: root.items },    // Items des Wurzelknotens (4.4)
      nodes: { [ROOT_ID]: root },        // flaches Knoten-Register
      documents: {},                     // doc_uuid -> { last_known_folder, label, status }
      images: {},                        // img_uuid -> { title, caption, added_at }
      literature_list: {
        included_sources: [],
        manual_order: null,
        style_profile: 'apa-7'
      },
      history_ptr: 0,                    // aktive Laenge von history.jsonl (13)
      created_at: today(),
      updated_at: today()
    };
  }

  /* ----------------------- Gliederung: Baum-Operationen ----------------------- */

  /** Alle Knoten, Wurzel zuerst. */
  function allNodes(project) {
    return Object.keys(project.nodes || {}).map(function (id) { return project.nodes[id]; });
  }

  function findNode(project, nodeId) {
    return (project.nodes || {})[nodeId] || null;
  }

  function findParentNode(project, nodeId) {
    let parent = null;
    allNodes(project).forEach(function (n) {
      (n.items || []).forEach(function (it) {
        if (it.type === 'subchapter' && it.ref === nodeId) parent = n;
      });
    });
    return parent;
  }

  /** Liste, in der ein Item liegt: { node, index }; null, wenn nicht gefunden. */
  function findItemLocation(project, itemId) {
    const nodes = allNodes(project);
    for (let i = 0; i < nodes.length; i++) {
      const list = nodes[i].items || [];
      for (let k = 0; k < list.length; k++) {
        if (list[k].id === itemId) return { node: nodes[i], index: k };
      }
    }
    return null;
  }

  function normalizeOrder(list) {
    list.forEach(function (it, i) { it.order = i; });
  }

  /** Neues Kapitel: Knoten im Register + subchapter-Item an der Zielposition. */
  function addNode(project, title, parentId, atOrder) {
    const parent = findNode(project, parentId || ROOT_ID);
    if (!parent) throw new Error('Knoten nicht gefunden: ' + parentId);
    const node = newNode(title, parent.level + 1);
    project.nodes[node.id] = node;
    const item = newItem('subchapter', node.id);
    const at = atOrder === undefined || atOrder === null ? parent.items.length : Math.max(0, Math.min(parent.items.length, atOrder));
    parent.items.splice(at, 0, item);
    normalizeOrder(parent.items);
    return node;
  }

  function deleteNode(project, nodeId) {
    if (nodeId === ROOT_ID) throw new Error('Der Wurzelknoten kann nicht gelöscht werden.');
    const parent = findParentNode(project, nodeId);
    if (!parent) return false;
    const idx = parent.items.findIndex(function (it) { return it.type === 'subchapter' && it.ref === nodeId; });
    if (idx >= 0) parent.items.splice(idx, 1);
    normalizeOrder(parent.items);
    delete project.nodes[nodeId];
    return true;
  }

  function renameNode(project, nodeId, title) {
    const node = findNode(project, nodeId);
    if (!node) throw new Error('Knoten nicht gefunden: ' + nodeId);
    node.title = title;
    return node;
  }

  /** Item in die Item-Liste eines Knotens einsortieren; order neu verdichten. */
  function insertItem(project, nodeId, item, atOrder) {
    const node = findNode(project, nodeId);
    if (!node) throw new Error('Knoten nicht gefunden: ' + nodeId);
    const at = atOrder === undefined || atOrder === null ? node.items.length : Math.max(0, Math.min(node.items.length, atOrder));
    node.items.splice(at, 0, item);
    normalizeOrder(node.items);
    return item;
  }

  function removeItem(project, nodeId, order) {
    const node = findNode(project, nodeId);
    if (!node) return null;
    const removed = node.items.splice(order, 1)[0] || null;
    normalizeOrder(node.items);
    return removed;
  }

  function removeItemById(project, itemId) {
    const loc = findItemLocation(project, itemId);
    if (!loc) return null;
    const removed = loc.node.items.splice(loc.index, 1)[0];
    normalizeOrder(loc.node.items);
    return removed;
  }

  /**
   * Item innerhalb derselben Liste verschieben (Drop zwischen Items, 4.2).
   * toOrder ist der gerenderte Zielindex (Einfuegepunkt), also der Index im
   * sichtbaren Zustand inklusive des gezogenen Items.
   */
  function moveItem(project, itemId, toOrder) {
    const loc = findItemLocation(project, itemId);
    if (!loc) throw new Error('Item nicht gefunden: ' + itemId);
    const list = loc.node.items;
    const at = toOrder > loc.index ? toOrder - 1 : toOrder;
    const moved = list.splice(loc.index, 1)[0];
    list.splice(Math.max(0, Math.min(list.length, at)), 0, moved);
    normalizeOrder(list);
    return moved;
  }

  /* ----------------------- Rekursive Durchlaeufe ----------------------- */

  /**
   * Laeuft rekursiv durch alle items-Listen und ruft fuer jedes Item
   * visit(item, indexPath) auf. indexPath ist der Pfad der subchapter-
   * Positionen (z. B. [1, 2] = '1.2') — Grundlage fuer die dezimale
   * Gliederungsnummerierung.
   */
  function walkItems(project, visit) {
    const root = findNode(project, ROOT_ID);
    if (!root) return;
    function walk(list, indexPath) {
      let subIdx = 0;
      list.forEach(function (it) {
        if (it.type === 'subchapter') {
          subIdx += 1;
          visit(it, indexPath.concat([subIdx]));
          const child = findNode(project, it.ref);
          if (child) walk(child.items, indexPath.concat([subIdx]));
        } else {
          visit(it, indexPath);
        }
      });
    }
    walk(root.items, []);
  }

  /**
   * Dezimale Gliederungsnummer fuer einen subchapter-Item-Pfad (4.3):
   * immer fest, nicht frei waehlbar pro Ebene. indexPath [1,2] -> '1.2'.
   */
  function decimalNumber(indexPath) {
    return indexPath.join('.');
  }

  /* ----------------------- Statuspruefung (4.1) ----------------------- */

  /**
   * Prueft UUID-Referenzen gegen die aktuell auf dem reMarkable auffindbaren
   * Dokumente. provider: { exists(uuid) -> bool, folderOf(uuid) -> string|null }.
   * Rueckgabe je Referenz: 'ok' | 'moved' | 'missing' — moved nur Hinweis in
   * Gliederung und Literaturliste, missing Warnung.
   */
  async function checkReferences(project, provider) {
    const statuses = {};
    const ids = [];
    const seen = {};
    walkItems(project, function (it) {
      if ((it.type === 'document' || it.type === 'image') && it.ref && !seen[it.ref]) {
        seen[it.ref] = true;
        /* Hochgeladene Bilder (Data-URL) liegen nicht auf dem Geraet. */
        if (it.type === 'image' && project.images && project.images[it.ref] && project.images[it.ref].data) return;
        ids.push(it.ref);
      }
    });
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      const exists = await provider.exists(id);
      if (!exists) { statuses[id] = 'missing'; continue; }
      const folder = await provider.folderOf(id);
      const meta = project.documents[id] || {};
      const known = meta.last_known_folder || null;
      statuses[id] = known && folder !== null && folder !== known ? 'moved' : 'ok';
      if (!project.documents[id]) project.documents[id] = {};
      project.documents[id].last_known_folder = folder;
    }
    walkItems(project, function (it) {
      if ((it.type === 'document' || it.type === 'image') && it.ref) {
        if (it.type === 'image' && project.images && project.images[it.ref] && project.images[it.ref].data) { it.status = 'ok'; return; }
        it.status = statuses[it.ref] || 'missing';
      }
    });
    return statuses;
  }

  /**
   * Sammelt alle im Gliederungsbaum verwendeten source_ids (rekursiv durch
   * alle items-Listen) — Grundlage des Konsistenzchecks in lit-check.js.
   */
  function collectCitations(project) {
    const used = [];
    walkItems(project, function (it) {
      if (it.type === 'citation' && it.source_id && used.indexOf(it.source_id) < 0) used.push(it.source_id);
      /* Runde 51: Zitatverweise - deren Quelle zaehlt ebenfalls als zitiert. */
      const qr = it.type === 'citation' && it.quoteref && project.quoterefs ? project.quoterefs[it.quoteref] : null;
      if (qr && qr.src && used.indexOf(qr.src) < 0) used.push(qr.src);
      /* Runde 56: Bild-Zitate erben die Dokument-Quelle ihres Bildverweises. */
      const irQ = qr && !qr.src && qr.kind === 'image' && qr.imgref && project.imgrefs ? project.imgrefs[qr.imgref] : null;
      if (irQ && irQ.kind === 'doc' && irQ.src && used.indexOf(irQ.src) < 0) used.push(irQ.src);
    });
    return used;
  }

  R.project = {
    ROOT_ID: ROOT_ID,
    newNode: newNode,
    newItem: newItem,
    newProject: newProject,
    allNodes: allNodes,
    findNode: findNode,
    findParentNode: findParentNode,
    findItemLocation: findItemLocation,
    normalizeOrder: normalizeOrder,
    addNode: addNode,
    deleteNode: deleteNode,
    renameNode: renameNode,
    insertItem: insertItem,
    removeItem: removeItem,
    removeItemById: removeItemById,
    moveItem: moveItem,
    walkItems: walkItems,
    decimalNumber: decimalNumber,
    checkReferences: checkReferences,
    collectCitations: collectCitations,
    uuid: uuid
  };
})();

