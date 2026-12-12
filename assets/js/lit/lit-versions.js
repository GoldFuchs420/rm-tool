/*
 * Literatur-Feature, Versionshistorie (runde 52): jede gespeicherte
 * Aenderung am Projekt erzeugt eine Version mit durchgehendem Zaehler
 * pro Projekt (v1, v2, ...). Die Metadaten liegen getrennt vom Projekt
 * in versions.json, damit das Wiederherstellen einer alten Version den
 * Zaehler nicht zuruecksetzt - die naechste Aenderung nach einer
 * Wiederherstellung wird als neue Version gespeichert.
 *
 * Das Limit (project.version_limit, 0 = unbegrenzt, in den Projekt-
 * einstellungen) duennt die Liste: aelteste Snapshots werden geloescht.
 * Snapshots: literature/projects/<id>/history/snapshot-v<n>.json
 */
(function () {
  'use strict';
  const R = (window.RMXLit = window.RMXLit || {});
  const S = R.store;

  function metaPath(id) { return S.PROJ_DIR + id + '/versions.json'; }
  function snapPath(id, v) { return S.PROJ_DIR + id + '/history/snapshot-v' + Number(v) + '.json'; }

  /* Billiger Digest statt Voll-Hash: versions.json bleibt klein. */
  function digest(s) {
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return String(h) + ':' + s.length;
  }

  async function readMeta(id) {
    const m = await S.readFile(metaPath(id));
    return m && typeof m === 'object' ? m : { seq: 0, list: [], last_hash: null };
  }

  /* Serialisierung: saveProject kann schnell hintereinander laufen. */
  let busy = null;
  function queue(fn) {
    const run = busy ? busy.then(fn) : fn();
    busy = run.catch(function () { /* still */ });
    return run;
  }

  /** Nach jedem Speichern aufrufen: legt eine neue Version an, wenn
   *  sich der Projektinhalt gegenueber der letzten Version geaendert
   *  hat. Rueckgabe: der neue Eintrag oder null (keine Aenderung). */
  function capture(project, manual) {
    if (!project || !project.id) return Promise.resolve(null);
    return queue(async function () {
      const meta = await readMeta(project.id);
      const hash = digest(JSON.stringify(project));
      /* Runde 61: manuelle Versionen immer ablegen; automatische nur bei
         Aenderung gegenueber der letzten Version. */
      if (!manual && meta.last_hash === hash) return null;
      meta.seq = (Number(meta.seq) || 0) + 1;
      const entry = { v: meta.seq, ts: new Date().toISOString(), manual: !!manual };
      await S.writeFile(snapPath(project.id, entry.v), project);
      meta.list.push(entry);
      meta.last_hash = hash;
      const limit = Math.max(0, Number(project.version_limit) || 0);
      while (limit > 0 && meta.list.length > limit) {
        const old = meta.list.shift();
        try { await S.deleteFile(snapPath(project.id, old.v)); } catch (e) { /* still */ }
      }
      await S.writeFile(metaPath(project.id), meta);
      return entry;
    });
  }

  async function list(id) { return readMeta(id); }

  async function readSnapshot(id, v) {
    return S.readFile(snapPath(id, v));
  }

  /** Manuell gespeicherte Version loeschen (runde 61). */
  async function remove(id, v) {
    return queue(async function () {
      const meta = await readMeta(id);
      const i = meta.list.findIndex(function (e) { return Number(e.v) === Number(v); });
      if (i < 0) return false;
      meta.list.splice(i, 1);
      try { await S.deleteFile(snapPath(id, v)); } catch (e) { /* still */ }
      await S.writeFile(metaPath(id), meta);
      return true;
    });
  }

  R.versions = {
    capture: capture,
    list: list,
    readSnapshot: readSnapshot,
    remove: remove
  };
})();
