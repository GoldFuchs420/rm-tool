/*
 * Literatur-Feature, Speicher-Schicht (Anforderungsdokument Abschnitt 3):
 * Datei-basierte JSON-Speicherung ohne SQLite. Jede Quelle, jedes Projekt,
 * jede Stil-Datei ist ein eigener Eintrag unter einem pfadartigen Schluessel:
 *
 *   literature/sources/<id>.json
 *   literature/styles/<name>.json
 *   literature/projects/<id>/project.json
 *   literature/projects/<id>/history.jsonl
 *   literature/projects/<id>/history/snapshot-<ts>.json
 *
 * Atomares Schreiben ist Pflicht (Abschnitt 3): immer zuerst in eine
 * Temp-Datei schreiben, dann die Zieldatei ersetzen, dann die Temp-Datei
 * entfernen — das ersetzt die Transaktionssicherheit, die SQLite sonst
 * liefern wuerde. In chrome.storage.local ist jeder Schreibvorgang fuer sich
 * bereits unteilbar; die Temp-Datei stellt zusaetzlich sicher, dass die
 * Zieldatei nie einen halben Zustand traegt, falls der Vorgang mitten im
 * Schreiben abbricht.
 *
 * Backend: chrome.storage.local, wenn vorhanden (Extension-Kontext),
 * sonst ein In-Memory-Store (Tests, Node-Sandbox).
 */
(function () {
  'use strict';
  const R = (window.RMXLit = window.RMXLit || {});

  const SRC_DIR = 'literature/sources/';
  const IMG_DIR = 'literature/images/';
  const STYLE_DIR = 'literature/styles/';
  const PROJ_DIR = 'literature/projects/';
  const TMP_SUFFIX = '.tmp';

  function backend() {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) return chrome.storage.local;
    return null;
  }

  /* In-Memory-Store als Fallback (Tests): gleiche API, kein Persistenz-Versprechen. */
  let mem = null;
  function memory() {
    if (!mem) mem = new Map();
    return mem;
  }

  /** Gueltige Pfadform: kein führender/abschließender Schraegstrich, kein Backslash, kein '..'. */
  function normalizePath(path) {
    const p = String(path || '').replace(/^\/+|\/+$/g, '');
    if (!p || p.split('/').indexOf('..') >= 0 || p.indexOf('\\') >= 0) {
      throw new Error('Ungueltiger Speicherpfad: ' + path);
    }
    return p;
  }

  /**
   * Liest eine Datei. Rueckgabe: geparstes JSON oder null, wenn nicht vorhanden.
   * history.jsonl wird als Rohstring geliefert (eine Zeile pro Aenderung,
   * Abschnitt 13) — der Aufrufer entscheidet, wie er sie zerlegt.
   */
  async function readFile(path) {
    const p = normalizePath(path);
    const b = backend();
    if (!b) {
      const m = memory();
      if (m.has(p)) return m.get(p);
      return m.has('lit:' + p) ? m.get('lit:' + p) : null;
    }
    const key = 'lit:' + p;
    return new Promise(function (resolve) {
      b.get(key, function (obj) {
        if (chrome.runtime.lastError || !obj || !(key in obj)) return resolve(null);
        resolve(obj[key]);
      });
    });
  }

  /**
   * Schreibt ein Objekt atomar: Temp-Schluessel, dann Ziel ersetzen, dann
   * Temp entfernen (Abschnitt 3). Rohobjekte (inkl. raw_json) werden unveraendert
   * gespeichert, damit spaeteres Neu-Aufloesen ohne erneuten API-Download
   * moeglich bleibt (Abschnitt 2).
   */
  async function writeFile(path, data) {
    const p = normalizePath(path);
    const b = backend();
    if (!b) { memory().set('lit:' + p, data); return; }
    const tmp = 'lit:' + p + TMP_SUFFIX;
    await new Promise(function (resolve, reject) {
      b.set({ [tmp]: data }, function () {
        if (chrome.runtime.lastError) return reject(new Error(chrome.runtime.lastError.message));
        resolve();
      });
    });
    await new Promise(function (resolve, reject) {
      b.set({ ['lit:' + p]: data }, function () {
        if (chrome.runtime.lastError) return reject(new Error(chrome.runtime.lastError.message));
        resolve();
      });
    });
    await new Promise(function (resolve) { b.remove(tmp, function () { resolve(); }); });
  }

  async function deleteFile(path) {
    const p = normalizePath(path);
    const b = backend();
    if (!b) { memory().delete('lit:' + p); memory().delete(p); return; }
    const keys = ['lit:' + p, 'lit:' + p + TMP_SUFFIX];
    await new Promise(function (resolve) { b.remove(keys, function () { resolve(); }); });
  }

  /** Liste aller Dateien unter einem Praefix: [{ path, name, data }] */
  async function listDir(prefix) {
    let pre = normalizePath(prefix);
    if (!pre.endsWith('/')) pre += '/';
    const b = backend();
    let all = null;
    if (!b) {
      all = {};
      memory().forEach(function (v, k) { all[k] = v; });
    } else {
      all = await new Promise(function (resolve) {
        b.get(null, function (obj) { resolve(obj || {}); });
      });
    }
    const out = [];
    Object.keys(all).forEach(function (k) {
      if (!k.startsWith('lit:' + pre)) return;
      const rel = k.slice(('lit:' + pre).length);
      if (rel.endsWith(TMP_SUFFIX)) return;         // Temp-Dateien nie ausliefern
      out.push({ path: pre + rel, name: rel, data: all[k] });
    });
    out.sort(function (a, c) { return a.name < c.name ? -1 : a.name > c.name ? 1 : 0; });
    return out;
  }

  /**
   * Dateiname fuer eine Quelle (Abschnitt 3.1): DOI/ISBN/eigene ID.
   * Schraegstriche im DOI werden zu '-', wie in der Ordnerskizze
   * (10.1234-abcd.json) vorgesehen.
   */
  function sourceFileName(id) {
    return String(id || '').replace(/\//g, '-').replace(/[\\:*?"<>|]/g, '').replace(/\s+/g, ' ').trim() || 'quelle';
  }

  function sourcePath(id) { return SRC_DIR + sourceFileName(id) + '.json'; }
  function imagePath(id) { return IMG_DIR + String(id || '').replace(/[\\/:*?"<>|]/g, '') + '.json'; }
  function stylePath(name) { return STYLE_DIR + String(name || '').replace(/[\\/:*?"<>|]/g, '') + '.json'; }
  function projectPath(id) { return PROJ_DIR + id + '/project.json'; }
  function historyPath(id) { return PROJ_DIR + id + '/history.jsonl'; }
  function snapshotPath(id, ts) { return PROJ_DIR + id + '/history/snapshot-' + ts + '.json'; }

  R.store = {
    SRC_DIR: SRC_DIR,
    IMG_DIR: IMG_DIR,
    STYLE_DIR: STYLE_DIR,
    PROJ_DIR: PROJ_DIR,
    readFile: readFile,
    writeFile: writeFile,
    deleteFile: deleteFile,
    listDir: listDir,
    sourceFileName: sourceFileName,
    sourcePath: sourcePath,
    imagePath: imagePath,
    stylePath: stylePath,
    projectPath: projectPath,
    historyPath: historyPath,
    snapshotPath: snapshotPath
  };
})();

