/*
 * Literatur-Feature, Versionierung/History der Gliederung
 * (Anforderungsdokument Abschnitt 13).
 *
 * Ein Append-only-Aenderungsprotokoll ueber Sitzungen hinweg:
 *
 *   projects/<id>/project.json
 *   projects/<id>/history.jsonl   eine Zeile pro Aenderung
 *   projects/<id>/history/snapshot-<ts>.json
 *
 * - Undo = letzte aktive Zeile lesen, ihre Inverse anwenden, Zeiger senken
 *   (nicht aus der Datei loeschen — Redo bleibt moeglich, solange keine neue
 *   Aenderung dazwischenkommt; der Zeiger history_ptr lebt in project.json).
 * - Damit die Datei nicht unbegrenzt waechst: nach history_limit Eintraegen
 *   (Default 200) wird ein vollstaendiger Snapshot von project.json
 *   abgelegt und history.jsonl geleert. Undo geht dann nur bis zum Snapshot,
 *   Wiederherstellung auf einen Snapshot-Zeitpunkt bleibt aber moeglich.
 */
(function () {
  'use strict';
  const R = (window.RMXLit = window.RMXLit || {});

  const DEFAULT_LIMIT = 200;

  function parseHistory(text) {
    return String(text || '').split('\n')
      .map(function (l) { return l.trim(); })
      .filter(Boolean)
      .map(function (l) { return JSON.parse(l); });
  }

  function serializeHistory(ops) {
    return ops.map(function (o) { return JSON.stringify(o); }).join('\n') + (ops.length ? '\n' : '');
  }

  function newOp(op, fields) {
    return Object.assign({ ts: new Date().toISOString(), op: op }, fields);
  }

  /** Inverse eines Ops (reine Datentransformation, kein Projekt nötig). */
  function invert(op) {
    switch (op.op) {
      case 'add_node': return Object.assign({}, op, { op: 'delete_node' });
      case 'delete_node': return Object.assign({}, op, { op: 'add_node' });
      case 'rename_chapter': return Object.assign({}, op, { old_title: op.new_title, new_title: op.old_title });
      case 'add_item': return Object.assign({}, op, { op: 'remove_item' });
      case 'remove_item': return Object.assign({}, op, { op: 'add_item' });
      case 'move_item':
        // Kein Feldtausch: applyOp behandelt die Richtung selbst
        // (to_order = gerenderter Zielindex, from_order = Originalindex).
        return Object.assign({}, op);
      case 'move_item_node':
        /* Runde 61: Rueckweg - zurueck ins Ursprungskapitel an die
           gemerkte Position. */
        return Object.assign({}, op, { from_node_id: op.to_node_id, to_node_id: op.from_node_id, at_end: false });
      case 'settings': return Object.assign({}, op, { before: op.after, after: op.before });
      case 'lit_list_add': return Object.assign({}, op, { op: 'lit_list_remove' });
      case 'lit_list_remove': return Object.assign({}, op, { op: 'lit_list_add' });
      default: throw new Error('Unbekannter Op-Typ: ' + op.op);
    }
  }

  /** Wendet einen Op auf das Projekt an (forward = true) bzw. seine Inverse. */
  function applyOp(project, op, forward) {
    const P = R.project;
    const eff = forward ? op : invert(op);
    switch (eff.op) {
      case 'add_node': {
        // Aus dem Snapshot wiederherstellen (Undo eines delete_node) oder neu anlegen.
        const node = eff.node ? JSON.parse(JSON.stringify(eff.node)) : P.newNode(eff.title, eff.level || 1);
        node.id = eff.node_id;
        project.nodes[node.id] = node;
        const parent = P.findNode(project, eff.parent_id || P.ROOT_ID);
        if (parent) {
          const at = eff.order === undefined || eff.order === null ? parent.items.length : eff.order;
          parent.items.splice(at, 0, P.newItem('subchapter', node.id));
          P.normalizeOrder(parent.items);
        }
        break;
      }
      case 'delete_node': {
        const parent = P.findNode(project, eff.parent_id || P.ROOT_ID);
        if (parent) {
          const idx = parent.items.findIndex(function (it) { return it.type === 'subchapter' && it.ref === eff.node_id; });
          if (idx >= 0) parent.items.splice(idx, 1);
          P.normalizeOrder(parent.items);
        }
        delete project.nodes[eff.node_id];
        break;
      }
      case 'rename_chapter': {
        const node = P.findNode(project, eff.node_id);
        if (node) node.title = eff.new_title;
        break;
      }
      case 'add_item':
        P.insertItem(project, eff.node_id, eff.item, eff.order);
        break;
      case 'remove_item':
        P.removeItem(project, eff.node_id, eff.order);
        break;
      case 'move_item': {
        // to_order ist der gerenderte Zielindex (Dropfeld), from_order der
        // Originalindex. Undo setzt den Originalindex direkt ein.
        const loc = P.findItemLocation(project, eff.item_id);
        if (!loc) break;
        const moved = loc.node.items.splice(loc.index, 1)[0];
        const at = forward
          ? (eff.to_order > loc.index ? eff.to_order - 1 : eff.to_order)
          : eff.from_order;
        loc.node.items.splice(Math.max(0, Math.min(loc.node.items.length, at)), 0, moved);
        P.normalizeOrder(loc.node.items);
        break;
      }
      case 'move_item_node': {
        /* Runde 61: Element in ein anderes Kapitel (forward) bzw. zurueck
           an die gemerkte Position im Ursprungskapitel (undo). */
        const loc61 = P.findItemLocation(project, eff.item_id);
        if (!loc61) break;
        const moved61 = loc61.node.items.splice(loc61.index, 1)[0];
        P.normalizeOrder(loc61.node.items);
        const target61 = P.findNode(project, eff.to_node_id);
        if (target61) {
          const at61 = forward
            ? (eff.at_end ? target61.items.length : 0)
            : (eff.from_order == null ? 0 : Math.max(0, Math.min(eff.from_order, target61.items.length)));
          target61.items.splice(at61, 0, moved61);
          P.normalizeOrder(target61.items);
        }
        break;
      }
      case 'settings':
        Object.keys(eff.after || {}).forEach(function (k) { project[k] = eff.after[k]; });
        break;
      case 'lit_list_add':
        /* Runde 61: aeltere Projekte haben das Register noch nicht. */
        if (!project.literature_list) project.literature_list = { included_sources: [] };
        if (project.literature_list.included_sources.indexOf(eff.source_id) < 0) {
          project.literature_list.included_sources.push(eff.source_id);
        }
        break;
      case 'lit_list_remove': {
        /* Runde 61: aeltere Projekte haben das Register noch nicht. */
        if (!project.literature_list) project.literature_list = { included_sources: [] };
        const idx = project.literature_list.included_sources.indexOf(eff.source_id);
        if (idx >= 0) project.literature_list.included_sources.splice(idx, 1);
        break;
      }
      default:
        throw new Error('Unbekannter Op-Typ: ' + eff.op);
    }
    project.updated_at = new Date().toISOString().slice(0, 10);
  }

  /**
   * Aenderung aufzeichnen: Op anwenden, an history.jsonl anhaengen, Zeiger
   * setzen. Redo-Verlauf (Zeilen hinter dem Zeiger) verfaellt implizit, wenn
   * eine neue Aenderung dazwischenkommt — die Zeilen bleiben in der Datei,
   * der Zeiger springt aber ans Ende.
   */
  async function record(project, op, fields, limit) {
    const S = R.store;
    const full = newOp(op, fields);
    applyOp(project, full, true);
    const histPath = S.historyPath(project.id);
    const text = (await S.readFile(histPath)) || '';
    const ops = parseHistory(text);
    // Redo-Verlauf verwerfen: Zeilen hinter dem aktiven Zeiger werden nicht
    // mehr angesteuert; fuer die Begrenzung zaehlen nur aktive Eintraege.
    const active = ops.slice(0, project.history_ptr === undefined ? ops.length : project.history_ptr);
    active.push(full);
    project.history_ptr = active.length;
    await S.writeFile(histPath, serializeHistory(active));
    await maybeSnapshot(project, limit || DEFAULT_LIMIT);
    return full;
  }

  async function maybeSnapshot(project, limit) {
    const S = R.store;
    if (project.history_ptr < limit) return false;
    await S.writeFile(S.snapshotPath(project.id, new Date().toISOString().replace(/[:.]/g, '-')), project);
    await S.writeFile(S.historyPath(project.id), '');
    project.history_ptr = 0;
    return true;
  }

  /** Undo: Inverse der letzten aktiven Zeile anwenden. */
  async function undo(project) {
    const S = R.store;
    const ops = parseHistory((await S.readFile(S.historyPath(project.id))) || '');
    if (project.history_ptr === undefined || project.history_ptr > ops.length) project.history_ptr = ops.length;
    if (project.history_ptr <= 0) return null;
    const op = ops[project.history_ptr - 1];
    applyOp(project, op, false);
    project.history_ptr -= 1;
    await S.writeFile(S.projectPath(project.id), project);
    return op;
  }

  /** Redo: naechste Zeile erneut anwenden, falls vorhanden. */
  async function redo(project) {
    const S = R.store;
    const ops = parseHistory((await S.readFile(S.historyPath(project.id))) || '');
    if (project.history_ptr === undefined || project.history_ptr > ops.length) project.history_ptr = ops.length;
    if (project.history_ptr >= ops.length) return null;
    const op = ops[project.history_ptr];
    applyOp(project, op, true);
    project.history_ptr += 1;
    await S.writeFile(S.projectPath(project.id), project);
    return op;
  }

  R.history = {
    DEFAULT_LIMIT: DEFAULT_LIMIT,
    parseHistory: parseHistory,
    serializeHistory: serializeHistory,
    newOp: newOp,
    invert: invert,
    applyOp: applyOp,
    record: record,
    undo: undo,
    redo: redo
  };
})();

