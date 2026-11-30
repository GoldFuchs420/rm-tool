/*
 * Literatur-Feature, schlanker Zitier-Formatter (Anforderungsdokument
 * Abschnitt 3.2/3.3). Eigener Formatter statt CSL-Import: reicht fuer alle
 * fuenf gewaehlten Autor-Jahr-Stile. Daten und Rendering getrennt — dieselbe
 * Quelle laesst sich je nach Profil anders formatieren.
 *
 *   (Hanebuechen & Gregor, 2012, S. 34)   APA 7
 *   (Hanebuechen and Gregor 2012, S. 34)  Harvard
 *   (Hanebuechen and Gregor 2012, 34)     Chicago Author-Date
 *   (Retino et al., 2002)                 ab et_al_threshold Autor:innen
 *   (Retino et al. 34)                    MLA 9 (kein Jahr im Text)
 *
 * Umfangreiche Fussnoten-/nummerierte Stile (Vancouver, IEEE, Chicago
 * Notes-Bibliography) sind bewusst nicht hier: sie waeren kein Profil-
 * Unterschied, sondern ein eigener Rendering-Pfad (Abschnitt 3.3).
 */
(function () {
  'use strict';
  const R = (window.RMXLit = window.RMXLit || {});

  function initialsOf(given) {
    return String(given || '')
      .split(/[\s.]+/)
      .filter(Boolean)
      .map(function (g) { return g.charAt(0).toUpperCase() + '.'; })
      .join(' ');
  }

  function authorLabel(a, withInitials) {
    if (!a || !a.family) return '';
    return withInitials && a.given ? a.family + ', ' + initialsOf(a.given) : a.family;
  }

  function shortTitle(source) {
    const t = String(source.title || 'o. Titel');
    const words = t.split(/\s+/).slice(0, 4).join(' ');
    return words + (t.split(/\s+/).length > 4 ? ' …' : '');
  }

  /** Namensteil einer In-Text-Quellenangabe. */
  function namesInText(authors, profile) {
    const list = (authors || []).filter(function (a) { return a && a.family; });
    if (!list.length) return null;                        // Faellt auf Titel zurueck
    if (list.length > profile.et_al_threshold) {
      return authorLabel(list[0], false) + ' ' + profile.et_al_label;
    }
    if (list.length === 1) return authorLabel(list[0], false);
    const head = list.slice(0, -1).map(function (a) { return authorLabel(a, false); });
    return head.join(', ') + ' ' + profile.two_author_connector + ' ' + authorLabel(list[list.length - 1], false);
  }

  /** Vollstaendige In-Text-Quellenangabe, z. B. "(Hanebuechen & Gregor, 2012, S. 34)". */
  function inText(source, profile, pageRef) {
    const p = R.styles.withDefaults(profile);
    let names = namesInText(source.authors, p);
    if (!names) names = shortTitle(source);
    let body = names;
    if (p.show_year_in_text && source.year) {
      body += p.author_year_separator + source.year;
    }
    if (pageRef) {
      const page = String(pageRef).replace(/^(S\.|p\.|pp\.)\s*/i, '');
      const sep = p.page_separator;
      const needSpace = sep === ' ' ? '' : ' ';
      body += sep + needSpace + (p.page_prefix ? p.page_prefix + ' ' : '') + page;
    }
    return '(' + body + ')';
  }

  /* ------------------------- Literaturliste ------------------------- */

  function namesBibliography(authors, profile, layout) {
    const list = (authors || []).filter(function (a) { return a && a.family; });
    if (!list.length) return null;
    const labels = list.map(function (a) { return authorLabel(a, true); });
    if (labels.length === 1) return labels[0];
    if (layout === 'mla') {
      return labels.slice(0, -1).join(', ') + ', and ' + labels[labels.length - 1];
    }
    return labels.slice(0, -1).join(', ') + ' ' + profile.two_author_connector + ' ' + labels[labels.length - 1];
  }

  function doiOrUrl(source) {
    if (source.doi) return 'https://doi.org/' + source.doi;
    return source.url || null;
  }

  /** Ein Literaturverzeichnis-Eintrag im Layout des Profils. */
  function bibliography(source, profile) {
    const p = R.styles.withDefaults(profile);
    const layout = p.bibliography_layout || 'apa';
    const names = namesBibliography(source.authors, p, layout) || shortTitle(source);
    const year = source.year ? String(source.year) : 'o. J.';
    const container = source.container_title || source.publisher || '';
    const vol = [source.volume, source.issue ? '(' + source.issue + ')' : null].filter(Boolean).join('');
    const doi = doiOrUrl(source);
    let out;
    if (layout === 'mla') {
      out = names + '. "' + (source.title || 'o. Titel') + '."';
      if (container) out += ' ' + container + ',';
      if (vol) out += ' ' + vol + ',';
      out += ' ' + year + (source.pages ? ', pp. ' + source.pages : '') + '.';
    } else if (layout === 'chicago') {
      out = names + '. ' + year + '. ' + (source.title || 'o. Titel') + '.';
      if (container) out += ' ' + container;
      if (vol) out += ' ' + vol;
      out += (source.pages ? ': ' + source.pages : '') + '.';
    } else {
      out = names + ' (' + year + '). ' + (source.title || 'o. Titel') + '.';
      if (container) out += ' ' + container + (vol ? ', ' + vol : '');
      out += (source.pages ? ', ' + source.pages : '') + '.';
    }
    if (doi) out += ' ' + doi + '.';
    return out.replace(/\s+/g, ' ').replace(' .', '.').trim();
  }

  /**
   * Aufzaehlungs-Labels fuer die Literaturliste (Abschnitt 4.3): projektweit
   * einheitlich A) B) C) … oder 1) 2) 3) … — alternative Sortierung bleibt
   * vom Zitierstil unabhaengig (manual_order, Abschnitt 4.5).
   */
  function enumerationLabel(n, enumerationStyle) {
    if (enumerationStyle === 'letters') {
      let s = '';
      let k = n;
      while (k > 0) {
        const rem = (k - 1) % 26;
        s = String.fromCharCode(65 + rem) + s;
        k = Math.floor((k - 1) / 26);
      }
      return s + ')';
    }
    return n + ')';
  }

  /** Roemische Zahl (Frontmatter-Seitenzahlen, Abschnitt 15). */
  function roman(n) {
    const table = [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'],
      [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']];
    let out = '';
    let k = Math.max(0, Math.floor(n));
    table.forEach(function (pair) {
      while (k >= pair[0]) { out += pair[1]; k -= pair[0]; }
    });
    return out;
  }

  /**
   * Liste formatieren: sources sortiert (alpha | manual), mit Aufzaehlungslabel
   * je Projektkonfiguration. Rueckgabe: [{ label, text, source }].
   */
  function bibliographyList(sources, profile, opts) {
    const o = opts || {};
    const list = (sources || []).slice();
    if (o.sort === 'manual' && Array.isArray(o.manual_order) && o.manual_order.length) {
      const pos = {};
      o.manual_order.forEach(function (id, i) { pos[id] = i; });
      list.sort(function (a, b) {
        const pa = pos[a.id] !== undefined ? pos[a.id] : 9999;
        const pb = pos[b.id] !== undefined ? pos[b.id] : 9999;
        return pa - pb || String(a.id).localeCompare(String(b.id));
      });
    } else {
      list.sort(function (a, b) {
        const na = namesBibliography(a.authors, profile, 'apa') || shortTitle(a);
        const nb = namesBibliography(b.authors, profile, 'apa') || shortTitle(b);
        return na.localeCompare(nb, 'de');
      });
    }
    return list.map(function (source, i) {
      return {
        source: source,
        label: enumerationLabel(i + 1, o.enumeration_style),
        text: bibliography(source, profile)
      };
    });
  }

  R.format = {
    inText: inText,
    namesInText: namesInText,
    namesBibliography: namesBibliography,
    bibliography: bibliography,
    bibliographyList: bibliographyList,
    enumerationLabel: enumerationLabel,
    roman: roman,
    shortTitle: shortTitle
  };
})();

