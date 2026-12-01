/*
 * Gemeinsame Bruecke Dateimanager/Popup -> Literatur: Literaturangaben je
 * Geraete-Datei liegen unter 'rmx.lit.meta' in chrome.storage.local. Der
 * fruehere Uebernahme-Pool ('rmx.lit.inbox') ist entfallen (runde 26) -
 * Uebergaben passieren direkt: Dateimanager und Popup oeffnen bzw.
 * beschreiben die Quelle in der Literatur-Ansicht (literature.html#doc=).
 */
(function () {
  'use strict';
  const R = (window.RMXLitBridge = window.RMXLitBridge || {});
  const META = 'rmx.lit.meta';

  async function readAll(key, fallback) {
    try { const d = await chrome.storage.local.get(key); return d && d[key] !== undefined ? d[key] : fallback; }
    catch (e) { return fallback; }
  }
  async function writeAll(key, value) {
    try { await chrome.storage.local.set({ [key]: value }); } catch (e) { /* ignorieren */ }
  }

  /** Literaturangaben je Datei (doi, title, authors, year, ...). */
  R.getMeta = async function (id) { const m = await readAll(META, {}); return m[id] || null; };
  /** Ganze Metadaten-Map auf einmal (Dateimanager fuellt damit alle
   *  Buch-Buttons in einem Read, runde 28). */
  R.getAllMeta = async function () { return readAll(META, {}); };
  R.setMeta = async function (id, meta) {
    const m = await readAll(META, {});
    if (meta) m[id] = meta; else delete m[id];
    await writeAll(META, m);
  };
})();
