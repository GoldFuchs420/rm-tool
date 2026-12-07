/*
 * Literatur-Feature, Zitierstil-Profile (Anforderungsdokument Abschnitt 3.2/3.3/16).
 *
 * Trennung von Daten und Rendering: dieselbe Quelle laesst sich je nach Profil
 * anders formatieren. Alle fuenf gewaehlten Stile sind Autor-Jahr-Stile und
 * passen in dasselbe Profil-Schema; nur drei Felder unterscheiden sie
 * strukturell:
 *   - page_separator: Trennzeichen vor der Seitenangabe (Komma/Doppelpunkt/Leerzeichen)
 *   - show_year_in_text: ja/nein (MLA zeigt das Jahr nur in der Literaturliste)
 *   - author_year_separator: Trennung Name/Jahr im Text (APA ",", Harvard/Chicago " ")
 *     (in der Anforderung implizit in "(Nachname Jahr, S. X)" enthalten, hier
 *     explizit benannt wie page_prefix)
 *
 * page_prefix (Abschnitt 16): "S." vs. "p." — wird sprachabhaengig vorbelegt,
 * bleibt aber pro Profil editierbar. Chicago Author-Date setzt die Seite ohne
 * Praefix, MLA ebenfalls.
 *
 * Die Versionsnummern (Chicago 18. Ed., Harvard/Cite Them Right 13. Ed. ...)
 * sind konfigurierbarer Teil des Profils, kein hart kodierter Code — ein
 * Versionswechsel erfordert kein Code-Update.
 */
(function () {
  'use strict';
  const R = (window.RMXLit = window.RMXLit || {});

  /* Sprachabhaengige Vorbelegung neuer Profile (Abschnitt 16). */
  const LANG_DEFAULTS = {
    de: { et_al_label: 'u. a.', two_author_connector: 'und', page_prefix: 'S.' },
    en: { et_al_label: 'et al.', two_author_connector: '&', page_prefix: 'p.' },
    it: { et_al_label: 'et al.', two_author_connector: 'e', page_prefix: 'p.' },
    es: { et_al_label: 'et al.', two_author_connector: 'y', page_prefix: 'p.' },
    fr: { et_al_label: 'et al.', two_author_connector: 'et', page_prefix: 'p.' }
  };

  const BUILTIN = [
    {
      name: 'apa-7', version: '7th edition (2019)', built_in: true,
      two_author_connector: '&', et_al_threshold: 3, et_al_label: 'et al.',
      name_format: 'family_only', style: 'parenthetical', page_separator: ',',
      show_year_in_text: true, author_year_separator: ', ', page_prefix: 'S.',
      bibliography_layout: 'apa'
    },
    {
      name: 'harvard-13', version: 'Cite Them Right, 13th edition (2025)', built_in: true,
      two_author_connector: 'and', et_al_threshold: 3, et_al_label: 'et al.',
      name_format: 'family_only', style: 'parenthetical', page_separator: ',',
      show_year_in_text: true, author_year_separator: ' ', page_prefix: 'S.',
      bibliography_layout: 'apa'
    },
    {
      name: 'chicago-18', version: '18th edition (2024), author-date', built_in: true,
      two_author_connector: 'and', et_al_threshold: 3, et_al_label: 'et al.',
      name_format: 'family_only', style: 'parenthetical', page_separator: ',',
      show_year_in_text: true, author_year_separator: ' ', page_prefix: '',
      bibliography_layout: 'chicago'
    },
    {
      name: 'mla-9', version: '9th edition (2021)', built_in: true,
      two_author_connector: 'and', et_al_threshold: 3, et_al_label: 'et al.',
      name_format: 'family_only', style: 'parenthetical', page_separator: ' ',
      show_year_in_text: false, author_year_separator: ' ', page_prefix: '',
      bibliography_layout: 'mla'
    },
    {
      name: 'iso-690', version: 'ISO 690:2021-06, author-date', built_in: true,
      two_author_connector: 'and', et_al_threshold: 3, et_al_label: 'et al.',
      name_format: 'family_only', style: 'parenthetical', page_separator: ',',
      show_year_in_text: true, author_year_separator: ' ', page_prefix: 'S.',
      bibliography_layout: 'apa'
    }
  ];

  const EDITABLE_FIELDS = [
    'version', 'two_author_connector', 'et_al_threshold', 'et_al_label',
    'name_format', 'style', 'page_separator', 'show_year_in_text',
    'author_year_separator', 'page_prefix', 'bibliography_layout'
  ];

  function clone(p) {
    return JSON.parse(JSON.stringify(p));
  }

  function builtinProfiles() {
    return BUILTIN.map(clone);
  }

  function getBuiltin(name) {
    const hit = BUILTIN.filter(function (p) { return p.name === name; })[0];
    return hit ? clone(hit) : null;
  }

  /**
   * Neues, sprachabhaengig vorbelegtes Profil (Abschnitt 16): et_al_label,
   * two_author_connector und page_prefix folgen der Projektsprache, bleiben
   * aber pro Profil frei ueberschreibbar.
   */
  function defaultProfileFor(lang, name) {
    const d = LANG_DEFAULTS[lang] || LANG_DEFAULTS.en;
    return {
      name: name || 'custom',
      version: '',
      built_in: false,
      two_author_connector: d.two_author_connector,
      et_al_threshold: 3,
      et_al_label: d.et_al_label,
      name_format: 'family_only',
      style: 'parenthetical',
      page_separator: ',',
      show_year_in_text: true,
      author_year_separator: ', ',
      page_prefix: d.page_prefix,
      bibliography_layout: 'apa'
    };
  }

  /** Fehlende Felder ergaenzen (aeltere Profil-Dateien bleiben ladbar). */
  function withDefaults(profile) {
    const base = defaultProfileFor('en', profile && profile.name);
    const out = Object.assign(base, profile || {});
    out.built_in = !!out.built_in;
    return out;
  }

  /** Alle Profile: eingebaute + eigene aus literature/styles/*.json.
   *  Runde 36: gespeicherte Profile mit gleichem Namen ueberschreiben die
   *  eingebauten - so bleibt eine Aenderung an einem Standard-Stil
   *  erhalten (vorher wurde sie stillschweigend ignoriert). */
  async function loadAll() {
    const S = R.store;
    const files = await S.listDir(S.STYLE_DIR);
    const byName = {};
    files.forEach(function (f) {
      if (!f.data) return;
      const p = withDefaults(f.data);
      if (!byName[p.name]) byName[p.name] = p;
    });
    const list = [];
    builtinProfiles().forEach(function (b) {
      if (byName[b.name]) { list.push(byName[b.name]); delete byName[b.name]; }
      else list.push(b);
    });
    Object.keys(byName).forEach(function (n) { list.push(byName[n]); });
    return list;
  }

  async function save(profile) {
    const S = R.store;
    const p = withDefaults(profile);
    if (!p.name) throw new Error('Profil ohne Namen');
    await S.writeFile(S.stylePath(p.name), p);
    return p;
  }

  /* Runde 36: Dateien lassen sich immer loeschen - die eingebauten
     Profile entstehen erneut aus dem Code, ein Loeschen kann sie also
     nicht verlieren. So funktioniert auch das Umbenennen bearbeiteter
     Profile. */
  async function remove(name) {
    const S = R.store;
    await S.deleteFile(S.stylePath(name));
  }

  R.styles = {
    EDITABLE_FIELDS: EDITABLE_FIELDS,
    LANG_DEFAULTS: LANG_DEFAULTS,
    builtinProfiles: builtinProfiles,
    getBuiltin: getBuiltin,
    defaultProfileFor: defaultProfileFor,
    withDefaults: withDefaults,
    loadAll: loadAll,
    save: save,
    remove: remove
  };
})();

