/*
 * Literatur-Feature, Konsistenzcheck: Zitate im Text <-> Literaturliste
 * (Anforderungsdokument Abschnitt 12).
 *
 * Grundlage ist der Item-Typ citation aus 4.2: jedes tatsaechlich verwendete
 * Zitat ist ein eigenes, auffindbares Item mit source_id. Der Check laeuft
 * rekursiv durch alle items-Listen und vergleicht die Menge der gefundenen
 * source_ids mit literature_list.included_sources:
 *
 *   zitiert, aber nicht in der Liste -> FEHLER (blockiert Export)
 *   in der Liste, aber nirgends zitiert -> WARNUNG (blockiert nicht)
 *
 * Der Check laeuft bei jedem Oeffnen des Projekts sowie unmittelbar vor jedem
 * Export.
 */
(function () {
  'use strict';
  const R = (window.RMXLit = window.RMXLit || {});

  /**
   * project: Projektobjekt. knownSources: Array der existierenden Quellen-IDs
   * (aus literature/sources/*.json) — eine zitierte Quelle, deren Datei
   * fehlt, ist ebenfalls ein Fehler.
   */
  function check(project, knownSources, extraCited) {
    const cited = R.project.collectCitations(project);
    /* Runde 61: Handschriften im Baum referenzieren ihre Quelle ebenfalls. */
    (extraCited || []).forEach(function (id) {
      if (cited.indexOf(id) < 0) cited.push(id);
    });
    const included = (project.literature_list && project.literature_list.included_sources) || [];
    const known = knownSources || included;

    const errors = [];
    const warnings = [];

    cited.forEach(function (id) {
      if (included.indexOf(id) < 0) {
        errors.push({ kind: 'cited_not_listed', source_id: id });
      } else if (known.indexOf(id) < 0) {
        errors.push({ kind: 'source_missing', source_id: id });
      }
    });
    included.forEach(function (id) {
      if (cited.indexOf(id) < 0) {
        warnings.push({ kind: 'listed_not_cited', source_id: id });
      }
    });
    return { errors: errors, warnings: warnings, ok: errors.length === 0 };
  }

  R.check = { check: check };
})();

