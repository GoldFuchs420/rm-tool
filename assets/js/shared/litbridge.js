/*
 * Gemeinsame Bruecke Dateimanager -> Literatur: Uebergebene Dateien landen
 * in einer Warteschlange (chrome.storage.local 'rmx.lit.inbox'); Literatur-
 * angaben je Datei liegen unter 'rmx.lit.meta'. Beide Seiten (Dateimanager,
 * Literatur, spaeter auch das Popup) nutzen dieselbe API.
 */
(function () {
  'use strict';
  const R = (window.RMXLitBridge = window.RMXLitBridge || {});
  const INBOX = 'rmx.lit.inbox';
  const META = 'rmx.lit.meta';

  async function readAll(key, fallback) {
    try { const d = await chrome.storage.local.get(key); return d && d[key] !== undefined ? d[key] : fallback; }
    catch (e) { return fallback; }
  }
  async function writeAll(key, value) {
    try { await chrome.storage.local.set({ [key]: value }); } catch (e) { /* ignorieren */ }
  }

  /** Alle auf die Literatur wartenden Dateien. */
  R.listInbox = function () { return readAll(INBOX, []); };

  /** Datei uebergeben (doppelt uebergebene bleiben aussen vor). */
  R.enqueue = async function (entry) {
    const list = await readAll(INBOX, []);
    if (list.some(function (x) { return x.id === entry.id; })) return list.length;
    list.push(Object.assign({ sent_at: new Date().toISOString() }, entry));
    await writeAll(INBOX, list);
    return list.length;
  };

  R.removeFromInbox = async function (id) {
    const list = await readAll(INBOX, []);
    await writeAll(INBOX, list.filter(function (x) { return x.id !== id; }));
  };

  /** Literaturangaben je Datei (doi, title, authors, year, ...). */
  R.getMeta = async function (id) { const m = await readAll(META, {}); return m[id] || null; };
  R.setMeta = async function (id, meta) {
    const m = await readAll(META, {});
    if (meta) m[id] = meta; else delete m[id];
    await writeAll(META, m);
  };
})();
