/*
 * Literatur-Feature, Export (Anforderungsdokument Abschnitt 6, 15).
 *
 * Markdown: vollstaendiges Dokument inkl. Titelseiten-Feldern, Gliederung
 * (dezimal-hierarchisch), Inhalten (Dokumente als Referenz, Bilder mit
 * Beschriftung, Zitat-Karten als Blockzitat), Literaturliste.
 *
 * PDF: vollstaendiges, formatiertes Dokument mit pdf-lib: Titelseite (zaehlt
 * als Seite 1, Zahl standardmaessig unsichtbar, titlepage_visible),
 * durchgehende arabische Nummerierung ab der Gliederung (Seite 2), Fusszeile
 * unten rechts im Format Seite/Gesamt, keine Kopfzeile (runde 48).
 * Handgeschriebene Dokumente werden als gerenderte PDF-Seiten vom Geraet
 * geladen und eingebettet (live, 4.1); ist das Dokument missing, erscheint
 * ein Warnhinweis.
 *
 * Die projektweite Schriftart gilt nur fuer generierten/getippten Inhalt
 * (4.6); PDF-eingebettete Standardschriften unterstuetzen keine Webfonts,
 * daher faellt der Export auf Times-Roman (Serif) zurueck.
 */
(function () {
  'use strict';
  const R = (window.RMXLit = window.RMXLit || {});

  /* ------------------------- gemeinsamer Block-Stream ------------------------- */

  /**
   * Zerlegt das Projekt in gerenderte Bloecke. Rueckgabe:
   * { titlepage: [...], toc: [...], body: [...], errors: [], warnings: [] }
   * Block: { kind: 'h'|'p'|'quote'|'ref'|'doc', level?, text, item?, cite? }
   */
  /** Runde 49: Quelltext eines Bildverweises - Dokument-Fall ueber die
   *  Literaturquelle, eigener Fall aus den gepflegten Angaben. */
  function imgRefText(ir, byId, lang) {
    if (!ir) return '';
    if (ir.kind === 'doc') {
      const s = byId ? byId[ir.src] : null;
      if (!s) return ir.title || '';
      let pageTxt = 'S.';
      try {
        const ps = window.RMXLitT.t('imgref_page_short', null, lang || null);
        if (ps && ps !== 'imgref_page_short') pageTxt = ps;
      } catch (e) { /* Fallback oben */ }
      return R.format.shortTitle(s) + (s.year ? ' (' + s.year + ')' : '') + (ir.page ? ', ' + pageTxt + ' ' + ir.page : '');
    }
    return (ir.authors ? ir.authors + ' ' : '') + (ir.year ? '(' + ir.year + ') ' : '') + (ir.title || '');
  }

  /** Quellzeile eines Zitatverweises (runde 51): Literaturquelle ueber
   *  F.inText, eigener Fall aus den gepflegten Angaben. */
  /* Runde 56: Vererbung - Bild-Zitate uebernehmen Quelle (Dokument-Fall)
     bzw. Autor/Jahr/Titel (eigener Fall) aus ihrem Bildverweis, solange
     sie keine eigenen Angaben haben. */
  function quoteInheritedImgref(qr, project) {
    if (!qr || qr.kind !== 'image' || !qr.imgref || !project || !project.imgrefs) return null;
    return project.imgrefs[qr.imgref] || null;
  }

  function quoteRefText(qr, byId, profile, project) {
    if (!qr) return '';
    let srcId = qr.src || '', page = qr.page || '';
    let authors = qr.authors || '', year = qr.year || '', title = qr.title || '';
    const irQ = quoteInheritedImgref(qr, project);
    if (irQ) {
      if (!srcId && irQ.kind === 'doc') {
        srcId = irQ.src || '';
        if (!page && irQ.page) page = String(irQ.page);
      } else if (!srcId && !authors && !title) {
        authors = irQ.authors || '';
        year = irQ.year || '';
        title = irQ.title || '';
      }
    }
    if (srcId) {
      const s = byId ? byId[srcId] : null;
      if (s) return R.format.inText(s, profile, page);
    }
    let txt = (authors ? authors + ' ' : '') + (year ? '(' + year + ') ' : '') + (title || '');
    if (page) {
      let pageTxt = 'S.';
      try {
        const ps = window.RMXLitT.t('imgref_page_short', null, (profile && profile.language) || null);
        if (ps && ps !== 'imgref_page_short') pageTxt = ps;
      } catch (e) { /* Fallback oben */ }
      txt += ', ' + pageTxt + ' ' + page;
    }
    return txt;
  }

  function collectBlocks(project, sourcesById, profile, opts) {
    const o = opts || {};
    const F = R.format;
    const P = R.project;
    const blocks = { titlepage: [], toc: [], body: [], errors: [], warnings: [] };

    const fields = (project.titlepage && project.titlepage.fields) || {};
    blocks.titlepage.push({ kind: 'h', level: 0, text: fields.title || project.title });
    ['author', 'course', 'advisor', 'date'].forEach(function (k) {
      if (fields[k]) blocks.titlepage.push({ kind: 'p', text: fields[k] });
    });

    const toc = [];
    P.walkItems(project, function (it, indexPath) {
      if (it.type === 'subchapter') {
        const node = P.findNode(project, it.ref);
        if (!node) return;
        const num = P.decimalNumber(indexPath);
        const line = num + ' ' + node.title;
        toc.push(line);
        blocks.body.push({ kind: 'h', level: node.level, text: line, page_break: !!node.page_break });
      } else if (it.type === 'document') {
        const meta = project.documents[it.ref] || {};
        const label = meta.label || it.ref;
        const status = it.status || 'ok';
        if (status === 'missing') {
          blocks.warnings.push({ kind: 'doc_missing', ref: it.ref });
        } else if (status === 'moved') {
          blocks.warnings.push({ kind: 'doc_moved', ref: it.ref });
        }
        blocks.body.push({ kind: 'doc', text: label, item: it, status: status });
      } else if (it.type === 'image') {
        /* Runde 49: Bildverweise - Bild und Quelle leben in project.imgrefs
           (it.imgref); alte Items weiterhin unter project.images. */
        const meta = project.images[it.ref] || {};
        const ir = it.imgref && project.imgrefs ? project.imgrefs[it.imgref] : null;
        const imgData = (ir && ir.data) || meta.data || '';
        const imgCrop = ir ? (ir.crop || null) : (it.crop || null);
        const imgRot = ir ? (Number(ir.rotate) || 0) : (Number(it.rotate) || 0);
        const srcText = ir ? imgRefText(ir, sourcesById, project.language) : (meta.source || '');
        if (imgData) blocks.body.push({
          kind: 'image', data: imgData,
          item: { align: it.align, width_pct: it.width_pct, crop: imgCrop, rotate: imgRot },
          caption: ir ? (ir.caption || '') : (meta.caption || ''),
          source: srcText
        });
      } else if (it.type === 'citation') {
        /* Runde 51: Zitatverweis - Textzitat oder Bild aus der eigenen
           Zitatliste; ohne Verweis faellt das Item auf Freitext zurueck. */
        const qr = it.quoteref && project.quoterefs ? project.quoterefs[it.quoteref] : null;
        if (qr && qr.kind === 'image') {
          const irQ = qr.imgref && project.imgrefs ? project.imgrefs[qr.imgref] : null;
          if (irQ && irQ.data) {
            blocks.body.push({
              kind: 'image', data: irQ.data,
              item: { crop: irQ.crop || null, rotate: Number(irQ.rotate) || 0 },
              caption: qr.title || (irQ ? (irQ.title || '') : ''),
              source: quoteRefText(qr, byId, profile, project)
            });
          }
          return;
        }
        if (qr) {
          blocks.body.push({ kind: 'quote', text: qr.text || '', item: it, cite: quoteRefText(qr, byId, profile, project), align: qr.align || null });
          return;
        }
        const source = sourcesById[it.source_id];
        if (!source) {
          blocks.errors.push({ kind: 'source_missing', source_id: it.source_id });
          return;
        }
        const cite = F.inText(source, profile, it.page_ref);
        if (it.quote_text) {
          blocks.body.push({ kind: 'quote', text: it.quote_text, item: it, cite: cite });
        } else {
          blocks.body.push({ kind: 'p', text: cite, item: it });
        }
      } else if (it.type === 'text') {
        /* Text-Block: Absaetze durch Leerzeile getrennt, ohne Einrueckung. */
        String(it.text || '').split(/\n\n+/).forEach(function (para) {
          const trimmed = para.trim();
          if (trimmed) blocks.body.push({ kind: 'p', text: trimmed, item: it });
        });
      }
    });

    if (o.consistency && !o.consistency.ok) {
      o.consistency.errors.forEach(function (e) { blocks.errors.push(e); });
    }
    if (o.consistency) {
      o.consistency.warnings.forEach(function (w) { blocks.warnings.push(w); });
    }

    blocks.toc = toc;
    return blocks;
  }

  /* ------------------------- Markdown ------------------------- */

  function mdQuote(text) {
    return String(text || '').split('\n').map(function (l) { return '> ' + l; }).join('\n');
  }

  /** Canvas drehen (runde 35): 90/180/270 Grad im Uhrzeigersinn, weisser
   *  Grund; bei 90/270 tauschen sich die Kanten. */
  function rotateCanvas(cv, deg) {
    const d = ((Number(deg) || 0) % 360 + 360) % 360;
    if (!d) return cv;
    const w = cv.width, h = cv.height;
    const out = document.createElement('canvas');
    out.width = (d === 90 || d === 270) ? h : w;
    out.height = (d === 90 || d === 270) ? w : h;
    const ctx = out.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, out.width, out.height);
    ctx.translate(out.width / 2, out.height / 2);
    ctx.rotate(d * Math.PI / 180);
    ctx.drawImage(cv, -w / 2, -h / 2);
    return out;
  }

  function toMarkdown(project, sources, profile) {
    const F = R.format;
    const tp = (project.titlepage && project.titlepage.fields) || {};
    const byId = {};
    (sources || []).forEach(function (s) { byId[s.id] = s; });
    const b = collectBlocks(project, byId, profile, {});
    const out = [];

    out.push('---');
    out.push('title: ' + (tp.title || project.title));
    if (tp.author) out.push('author: ' + tp.author);
    if (tp.course) out.push('course: ' + tp.course);
    if (tp.date) out.push('date: ' + tp.date);
    out.push('---');
    out.push('');

    out.push('# ' + (tp.title || project.title));
    out.push('');
    ['author', 'course', 'advisor', 'date'].forEach(function (k) {
      if (tp[k]) out.push(tp[k]);
    });

    if (b.toc.length) {
      out.push('');
      out.push('## Gliederung');
      out.push('');
      b.toc.forEach(function (line) { out.push('- ' + line); });
    }

    b.body.forEach(function (blk) {
      if (blk.kind === 'h') {
        out.push('');
        out.push('#'.repeat(Math.min(6, (blk.level || 1) + 1)) + ' ' + blk.text);
        out.push('');
      } else if (blk.kind === 'quote') {
        /* Runde 35: Darstellung folgen - inline laeuft im Absatz,
           zentriert und Box bleiben Blockzitat. */
        const qst = (blk.item && blk.item.quote_style) || 'box';
        out.push('');
        if (qst === 'inline') {
          out.push(blk.text + (blk.cite ? ' (' + blk.cite + ')' : ''));
        } else {
          out.push(mdQuote(blk.text));
          out.push('');
          if (blk.cite) out.push('> ' + blk.cite);
        }
        out.push('');
      } else if (blk.kind === 'image') {
        out.push('![Bild](img_' + (blk.item ? blk.item.ref : '') + ')');   /* Data-URL zu gross fuer Markdown */
        if (blk.caption) out.push('_' + blk.caption + '_');
        if (blk.source) out.push('Quelle: ' + blk.source);
        out.push('');
      } else if (blk.kind === 'doc') {
        const statusNote = blk.status === 'moved' ? ' (verschoben)' :
          blk.status === 'missing' ? ' (fehlt auf dem reMarkable)' : '';
        const range = blk.item && (blk.item.page_from || blk.item.page_to)
          ? ' (S. ' + (blk.item.page_from || 1) + '\u2013' + (blk.item.page_to || blk.item.page_from || 1) + ')' : '';
        out.push('');
        out.push('*[Handschrift: ' + blk.text + range + statusNote + ']*');
        out.push('');
      } else if (blk.kind === 'ref') {
        out.push('*' + blk.text + '*');
      } else if (blk.text) {
        out.push(blk.text);
        out.push('');
      }
    });

    const included = (project.literature_list.included_sources || [])
      .map(function (id) { return byId[id]; })
      .filter(Boolean);
    if (included.length) {
      out.push('');
      out.push('## Literaturverzeichnis');
      out.push('');
      F.bibliographyList(included, profile, {
        sort: project.literature_list.manual_order ? 'manual' : 'alpha',
        manual_order: project.literature_list.manual_order,
        enumeration_style: project.enumeration_style
      }).forEach(function (e) {
        out.push(e.label + ' ' + e.text);
      });
    }
    return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
  }

  /* ------------------------- PDF ------------------------- */

  /** Text auf WinAnsi (eingebaute PDF-Schriften) reduzieren. */
  function pdfText(s) {
    return String(s == null ? '' : s)
      .replace(/\u2026/g, '...')
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/\u201E/g, '"')
      .replace(/\u2013|\u2014/g, '-')
      .replace(/[^\x00-\xFF]/g, '?');
  }

  function wrap(text, font, size, maxWidth) {
    const words = pdfText(text).split(/\s+/).filter(Boolean);
    const lines = [];
    let line = '';
    words.forEach(function (w) {
      const tryLine = line ? line + ' ' + w : w;
      if (font.widthOfTextAtSize(tryLine, size) > maxWidth && line) {
        lines.push(line);
        line = w;
      } else {
        line = tryLine;
      }
    });
    if (line) lines.push(line);
    return lines.length ? lines : [''];
  }

  /**
   * PDF-Export. opts: { consistency, loadDocumentPdf(uuid) -> Blob|null }
   * laedt handgeschriebene Dokumente live vom Geraet (Abschnitt 4.1/8).
   */
  async function toPdf(project, sources, profile, opts) {
    const o = opts || {};
    await window.RMX.load.pdfLib();
    const F = R.format;
    const byId = {};
    (sources || []).forEach(function (s) { byId[s.id] = s; });
    const b = collectBlocks(project, byId, profile, { consistency: o.consistency });

    const doc = await PDFLib.PDFDocument.create();
    doc.setTitle(pdfText(project.title));
    const serif = await doc.embedFont(PDFLib.StandardFonts.TimesRoman);
    const serifBold = await doc.embedFont(PDFLib.StandardFonts.TimesRomanBold);
    const PAGE_W = 595.28, PAGE_H = 841.89;
    const MARGIN = 72;
    /* Runde 61: normale Schriftgroesse aus den Projekteinstellungen. */
    const baseFs61 = Math.min(14, Math.max(8, Number(project.base_font_px) || 10));
    const BODY = 11 * (baseFs61 / 10), LEAD = 15.5 * (baseFs61 / 10);

    const pn = project.page_numbering || {};
    let page = null, y = 0;
    /* Fix (runde 30): MUSS vor dem ersten newPage()-Aufruf deklariert sein
       (Titelseite) - sonst ReferenceError "pageHasContent before
       initialization" beim PDF-Export. */
    let pageHasContent = false;

    function newPage() {
      page = doc.addPage([PAGE_W, PAGE_H]);
      y = PAGE_H - MARGIN;
      pageHasContent = false;
    }
    function ensure(h) {
      if (!page || y - h < MARGIN + 24) newPage();
    }
    function drawLines(lines, font, size, x, indent) {
      lines.forEach(function (l) {
        ensure(LEAD);
        page.drawText(l, { x: x + (indent || 0), y: y - size, size: size, font: font, color: PDFLib.rgb(0.1, 0.1, 0.1) });
        y -= LEAD;
      });
      pageHasContent = true;
    }

    /* Runde 48: Deckblatt - Titel mittig mit viel Raum, darunter unter
       einem Trennstrich die Angaben als Untertitel-Block (Anmutung wie
       bei wissenschaftlichen Papers). Zaehlt als Seite, Zahl unsichtbar (15). */
    newPage();
    const titlepageIdx = 0;
    const tpTitle = b.titlepage.filter(function (x) { return x.kind === 'h'; })[0] || { text: '' };
    const tpInfos = b.titlepage.filter(function (x) { return x.kind !== 'h'; });
    y = PAGE_H * 0.68;
    wrap(tpTitle.text, serifBold, 26, PAGE_W - MARGIN * 2).forEach(function (l) {
      const w = serifBold.widthOfTextAtSize(l, 26);
      page.drawText(l, { x: (PAGE_W - w) / 2, y: y - 26, size: 26, font: serifBold, color: PDFLib.rgb(0.1, 0.1, 0.1) });
      y -= 36;
    });
    y -= 6;
    const ruleW = 180;
    page.drawLine({ start: { x: (PAGE_W - ruleW) / 2, y: y }, end: { x: (PAGE_W + ruleW) / 2, y: y }, thickness: 1, color: PDFLib.rgb(0.45, 0.45, 0.45) });
    y -= 36;
    tpInfos.forEach(function (blk, ii) {
      const size = ii === 0 ? 14 : 12;
      wrap(blk.text, serif, size, PAGE_W - MARGIN * 2).forEach(function (l) {
        const w = serif.widthOfTextAtSize(l, size);
        page.drawText(l, { x: (PAGE_W - w) / 2, y: y - size, size: size, font: serif, color: PDFLib.rgb(0.25, 0.25, 0.25) });
        y -= size + 9;
      });
      y -= 3;
    });

    /* Fließtext ab Kapitel 1: arabisch ab 1 (15). Die Gliederung wird
       NACH dem Fließtext eingefuegt — so kennt jedes Kapitel seine
       Seitenzahl fuer die automatische Gliederung (15). */
    const titlePages = 1; // Titelseite
    const chapterPages = {};
    newPage();
    for (let i = 0; i < b.body.length; i++) {
      const blk = b.body[i];
      if (blk.kind === 'h') {
        if (blk.page_break && pageHasContent) newPage(); // Kapitel-Seitenumbruch
        /* Runde 43: ggf. jetzt schon umbrechen, DAMIT die Kapitelseitenzahl
           zur Seite passt, auf die die Ueberschrift tatsaechlich kommt
           (wichtig direkt nach eingebetteten Dokumentseiten). */
        ensure(60);
        if (chapterPages[blk.text] === undefined) chapterPages[blk.text] = doc.getPageCount() - titlePages;
        y -= 8;
        /* Runde 61: Kapitel-Ebenen 18/16/14/12 px (skaliert mit der
           normalen Schriftgroesse). */
        const hSize61 = [18, 16, 14, 12][Math.min(3, Math.max(0, (blk.level || 1) - 1))] * (baseFs61 / 10);
        drawLines(wrap(blk.text, serifBold, hSize61, PAGE_W - MARGIN * 2),
          serifBold, hSize61, MARGIN, 0);
        y -= 2;
      } else if (blk.kind === 'quote') {
        /* Runde 35: Zitat-Darstellung - inline (normaler Absatz, Verweis
           in Klammern), zentriert oder Box (wie bisher plus Rahmen). */
        const qst = (blk.item && blk.item.quote_style) || 'box';
        if (qst === 'inline') {
          /* Runde 61: Buendigkeit des Zitats. */
          const alQ61 = blk.align || (blk.item && blk.item.align) || 'left';
          const inLines61 = wrap(blk.text + (blk.cite ? ' (' + blk.cite + ')' : ''), serif, BODY, PAGE_W - MARGIN * 2);
          if (alQ61 === 'center' || alQ61 === 'right') {
            inLines61.forEach(function (l61) {
              const w61 = serif.widthOfTextAtSize(l61, BODY);
              const x61 = alQ61 === 'right' ? PAGE_W - MARGIN - w61 : MARGIN + ((PAGE_W - MARGIN * 2) - w61) / 2;
              ensure(LEAD);
              page.drawText(l61, { x: x61, y: y - BODY, size: BODY, font: serif, color: PDFLib.rgb(0.25, 0.25, 0.25) });
              y -= LEAD;
            });
            pageHasContent = true;
          } else {
            drawLines(inLines61, serif, BODY, MARGIN, 0);
          }
          y -= 6;
        } else if (qst === 'center') {
          const qLines = wrap(blk.text, serif, BODY, PAGE_W - MARGIN * 2);
          ensure(qLines.length * LEAD + 24);
          qLines.forEach(function (l) {
            const wq = serif.widthOfTextAtSize(l, BODY);
            ensure(LEAD);
            page.drawText(l, { x: (PAGE_W - wq) / 2, y: y - BODY, size: BODY, font: serif, color: PDFLib.rgb(0.25, 0.25, 0.25) });
            y -= LEAD;
          });
          if (blk.cite) {
            wrap('(' + blk.cite + ')', serifBold, BODY, PAGE_W - MARGIN * 2).forEach(function (l) {
              const wq = serifBold.widthOfTextAtSize(l, BODY);
              ensure(LEAD);
              page.drawText(l, { x: (PAGE_W - wq) / 2, y: y - BODY, size: BODY, font: serifBold, color: PDFLib.rgb(0.25, 0.25, 0.25) });
              y -= LEAD;
            });
          }
          y -= 6;
        } else {
          const cLines = blk.cite ? wrap('(' + blk.cite + ')', serifBold, BODY, PAGE_W - MARGIN * 2 - 48) : [];
          const qLines = wrap(blk.text, serif, BODY, PAGE_W - MARGIN * 2 - 48);
          const boxH = qLines.length * LEAD + cLines.length * LEAD + 20;
          ensure(boxH);
          const boxTop = y + 4;
          qLines.forEach(function (l) {
            ensure(LEAD);
            page.drawText(l, { x: MARGIN + 24, y: y - BODY, size: BODY, font: serif, color: PDFLib.rgb(0.25, 0.25, 0.25) });
            y -= LEAD;
          });
          cLines.forEach(function (l) {
            ensure(LEAD);
            page.drawText(l, { x: MARGIN + 24, y: y - BODY, size: BODY, font: serifBold, color: PDFLib.rgb(0.25, 0.25, 0.25) });
            y -= LEAD;
          });
          y -= 6;
          page.drawRectangle({ x: MARGIN + 10, y: boxTop - boxH, width: PAGE_W - MARGIN * 2 - 20, height: boxH, borderWidth: 0.8, borderColor: PDFLib.rgb(0.6, 0.6, 0.6) });
        }
      } else if (blk.kind === 'image') {
        /* Hochgeladenes Bild (Data-URL, runde 23): direkt einbetten. */
        try {
          /* Runde 42: Zuschnitt/Drehung am Item (nicht-destruktiv) vor dem
             Einbetten anwenden; PNG bleibt PNG (Transparenz), sonst JPEG. */
          let data = blk.data;
          if (blk.item && (blk.item.crop || (Number(blk.item.rotate) || 0)) && window.RMXLitCrop && typeof window.RMXLitCrop.applyCropFromUrl === 'function') {
            const isPng = /^data:image\/png/i.test(data);
            const cvI = await window.RMXLitCrop.applyCropFromUrl(data, blk.item.crop, Number(blk.item.rotate) || 0, isPng ? null : '#fff');
            data = cvI.toDataURL(isPng ? 'image/png' : 'image/jpeg', 0.92);
          }
          const b64 = data.slice(data.indexOf(',') + 1);
          const bin = atob(b64);
          const bytes = new Uint8Array(bin.length);
          for (let bi = 0; bi < bin.length; bi++) bytes[bi] = bin.charCodeAt(bi);
          const emb = /^data:image\/png/i.test(data) ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
          ensure(Math.min(emb.height, PAGE_H - MARGIN * 2 - 20) + 12);
          const maxW = (PAGE_W - MARGIN * 2) * ((blk.item.width_pct || 100) / 100);
          const maxH = PAGE_H - MARGIN * 2 - 40;
          const sc = Math.min(maxW / emb.width, maxH / emb.height, 1);
          const w = emb.width * sc, h = emb.height * sc;
          /* Runde 59: Buendigkeit - links, zentriert (Standard), rechts. */
          const al59 = blk.item && blk.item.align ? blk.item.align : 'center';
          const xImg59 = al59 === 'left' ? MARGIN : al59 === 'right' ? PAGE_W - MARGIN - w : MARGIN + ((PAGE_W - MARGIN * 2) - w) / 2;
          page.drawImage(emb, { x: xImg59, y: y - h, width: w, height: h });
          y -= h + 6;
          /* Bildunterschrift + Quellenangabe (runde 30): saubere Angaben
             auch fuer externe Bilder (Screenshot, Archivfoto ...). */
          if (blk.caption) {
            const capLines = wrap(blk.caption, serif, 9, PAGE_W - MARGIN * 2);
            capLines.forEach(function (l) {
              ensure(12);
              page.drawText(l, { x: MARGIN, y: y - 9, size: 9, font: serif, color: PDFLib.rgb(0.35, 0.35, 0.35) });
              y -= 12;
            });
          }
          if (blk.source) {
            const srcText = 'Quelle: ' + blk.source;
            const srcLines = wrap(srcText, serif, 8.5, PAGE_W - MARGIN * 2);
            srcLines.forEach(function (l) {
              ensure(11);
              page.drawText(l, { x: MARGIN, y: y - 8.5, size: 8.5, font: serif, color: PDFLib.rgb(0.45, 0.45, 0.45) });
              y -= 11;
            });
          }
          y -= 8;
          pageHasContent = true;
        } catch (e2) {
          drawLines(wrap('[Bild konnte nicht eingebettet werden]', serif, BODY, PAGE_W - MARGIN * 2), serif, BODY, MARGIN, 0);
        }
      } else if (blk.kind === 'doc') {
        let blob = null;
        if (o.loadDocumentPdf && blk.status !== 'missing') {
          try { blob = await o.loadDocumentPdf(blk.item.ref); } catch (e) { blob = null; }
        }
        if (blob) {
          try {
            const bytes = new Uint8Array(await blob.arrayBuffer());
            const inner = await PDFLib.PDFDocument.load(bytes);
            const pages = await doc.embedPdf(inner);
            /* Seitenbereich (runde 32): von/bis inklusive - leer bedeutet
               das ganze Dokument. */
            const from = Math.max(1, Math.floor(Number(blk.item.page_from)) || 1);
            const to = Math.min(pages.length, Math.floor(Number(blk.item.page_to)) || pages.length);
            /* Runde 35: 'pdf' = ganze Seiten randlos eingebettet (wie in
               Vorschau und Editor), drehbar; 'image' = PDF als Bild mit
               300 dpi und Breite/Hoehe (1 = Dokumentbreite/-hoehe
               maximal, Proportionen bleiben erhalten). */
            const emb = (blk.item && blk.item.embed) || 'pdf';
            const rot = ((Number(blk.item && blk.item.rotate) || 0) % 360 + 360) % 360;
            const wu = Math.min(1, Math.max(0.05, Number(blk.item && blk.item.img_w) || 1));
            const hu = Math.min(1, Math.max(0.05, Number(blk.item && blk.item.img_h) || 1));
            /* Runde 42: Ausschnitt (Bruchteile der Seite) - erzwingt den
               Raster-Pfad, da pdf-lib Vektorseiten nicht beschneiden kann. */
            const crop = blk.item && blk.item.crop;
            const LC = window.RMXLitCrop || null;
            const canRaster = window.RMX && window.RMX.pdfview && typeof window.RMX.pdfview.pageCanvas === 'function';
            for (let pi = from - 1; pi <= to - 1; pi++) {
              newPage();
              /* Runde 44: pro Seite gelten Ueberschreibungen (it.pages) oder
                 die Item-weiten Werte - so lassen sich einzelne Seiten
                 drehen/zuschneiden, alle anderen bleiben unveraendert. */
              const eff = LC && typeof LC.effective === 'function' ? LC.effective(blk.item, pi + 1) : { crop: crop, rotate: rot };
              if ((emb === 'image' || eff.crop) && canRaster) {
                const cv0 = await window.RMX.pdfview.pageCanvas(blob, pi + 1, 300);
                /* Runde 46: erst drehen, dann zuschneiden - der Editor zeigt
                   die bereits gedrehte Seite, der Rahmen bezieht sich darauf. */
                const cvr = rotateCanvas(cv0, eff.rotate);
                const cv1 = eff.crop && LC && typeof LC.cropCanvas === 'function' ? LC.cropCanvas(cvr, eff.crop) : cvr;
                const jpg = cv1.toDataURL('image/jpeg', 0.92);
                const emb2 = await doc.embedJpg(jpg);
                const sc2 = Math.min(PAGE_W * wu / emb2.width, PAGE_H * hu / emb2.height);
                const w2 = emb2.width * sc2, h2 = emb2.height * sc2;
                page.drawImage(emb2, { x: (PAGE_W - w2) / 2, y: (PAGE_H - h2) / 2, width: w2, height: h2 });
              } else {
                /* pdf-lib dreht gegen den Uhrzeigersinn - rot ist im
                   Uhrzeigersinn gemeint (wie die Bildrotation). */
                const rr = (360 - eff.rotate) % 360;
                if (rr === 90) {
                  page.drawPage(pages[pi], { x: PAGE_W, y: 0, width: PAGE_H, height: PAGE_W, rotate: PDFLib.degrees(90) });
                } else if (rr === 180) {
                  page.drawPage(pages[pi], { x: PAGE_W, y: PAGE_H, width: PAGE_W, height: PAGE_H, rotate: PDFLib.degrees(180) });
                } else if (rr === 270) {
                  page.drawPage(pages[pi], { x: 0, y: PAGE_H, width: PAGE_H, height: PAGE_W, rotate: PDFLib.degrees(270) });
                } else {
                  page.drawPage(pages[pi], { x: 0, y: 0, width: PAGE_W, height: PAGE_H });
                }
              }
            }
            /* Runde 43: Dokumentseiten sind randlose Vollseiten - der
               folgende Inhalt darf nicht auf der letzten Seite
               weiterlaufen (Vorher ueberlagerte er sie). */
            page = null;
          } catch (e) {
            drawLines(wrap('[Dokument konnte nicht eingebettet werden: ' + blk.text + ']', serif, BODY, PAGE_W - MARGIN * 2), serif, BODY, MARGIN, 0);
          }
        } else {
          /* Runde 43: Grund sichtbar machen, wenn das PDF nicht ladbar war
             (z. B. Geraet nicht verbunden) statt stummer Placeholder. */
          const note = blk.status === 'missing' ? ' (fehlt auf dem reMarkable)'
            : blk.status === 'moved' ? ' (verschoben)' : ' (PDF konnte nicht geladen werden - ist das Geraet verbunden?)';
          drawLines(wrap('[Handschrift: ' + blk.text + note + ']', serif, BODY, PAGE_W - MARGIN * 2), serif, BODY, MARGIN, 0);
        }
      } else if (blk.kind === 'ref') {
        drawLines(wrap(blk.text, serif, 9, PAGE_W - MARGIN * 2), serif, 9, MARGIN, 0);
      } else if (blk.text) {
        /* Runde 61: Buendigkeit fuer Freitext und Zitat-Inline. */
        const alP61 = (blk.item && blk.item.align) || blk.align || 'left';
        if (alP61 === 'center' || alP61 === 'right') {
          wrap(blk.text, serif, BODY, PAGE_W - MARGIN * 2).forEach(function (l61) {
            const w61 = serif.widthOfTextAtSize(l61, BODY);
            const x61 = alP61 === 'right' ? PAGE_W - MARGIN - w61 : MARGIN + ((PAGE_W - MARGIN * 2) - w61) / 2;
            ensure(LEAD);
            page.drawText(l61, { x: x61, y: y - BODY, size: BODY, font: serif, color: PDFLib.rgb(0.1, 0.1, 0.1) });
            y -= LEAD;
          });
          pageHasContent = true;
        } else {
          drawLines(wrap(blk.text, serif, BODY, PAGE_W - MARGIN * 2), serif, BODY, MARGIN, 0);
        }
        y -= 4;
      }
    }

    /* Gliederung mit automatischen Seitenzahlen einfuegen (nach dem
       Fließtext, vor der Literaturliste) (15). */
    if (b.toc.length) {
      /* Runde 48: mehr Zeilen pro Gliederungsseite (engere Zeilenhoehe). */
      const tocCap = Math.max(1, Math.floor((PAGE_H - 2 * MARGIN - 60) / 20));
      const tocPages = Math.max(1, Math.ceil(b.toc.length / tocCap));
      let tocTitle = 'Gliederung';
      try {
        const tv = window.RMXLitT.t('toc_title', null, project.language);
        if (tv && tv !== 'toc_title') tocTitle = tv;
      } catch (err) { /* Fallback unten */ }
      for (let pi = 0; pi < tocPages; pi++) doc.insertPage(1 + pi, [PAGE_W, PAGE_H]);
      const allPages = doc.getPages();
      b.toc.forEach(function (line, li) {
        const pg = allPages[1 + Math.floor(li / tocCap)];
        if (!pg) return;
        const yy = PAGE_H - MARGIN - (li % tocCap) * 20 - 46;
        if (li % tocCap === 0) {
          pg.drawText(tocTitle, { x: MARGIN, y: yy + 30, size: 16, font: serifBold, color: PDFLib.rgb(0.1, 0.1, 0.1) });
        }
        /* Runde 48: Einrueckung nach Gliederungsebene (Tiefe der Nummer),
           Punktfuellung zur Seitenzahl - Anmutung wie in Papers. */
        const m = /^((?:\d+\.)+\d*|\d+)\s+/.exec(line);
        const depth = m ? m[1].split('.').filter(Boolean).length : 1;
        const indent = Math.max(0, depth - 1) * 16;
        pg.drawText(line, { x: MARGIN + indent, y: yy, size: BODY, font: serif, color: PDFLib.rgb(0.1, 0.1, 0.1) });
        /* Runde 48: durchgehende Nummerierung - die Gliederungsseiten werden
           NACH dem Aufzeichnen der Kapitelseiten eingefuegt, also zaehlt die
           finale Seitenzahl Titelseite (1) plus Gliederungsseiten dazu. */
        const num = chapterPages[line] === undefined ? '' : String(chapterPages[line] + tocPages + 1);
        if (num) {
          const w = serif.widthOfTextAtSize(num, BODY);
          const rightX = PAGE_W - MARGIN - w;
          const startX = MARGIN + indent + serif.widthOfTextAtSize(line, BODY) + 6;
          if (rightX - startX > 14) {
            const dotW = serif.widthOfTextAtSize('.', BODY);
            const nDots = Math.floor((rightX - startX - 6) / dotW);
            if (nDots > 0) {
              pg.drawText(new Array(nDots + 1).join('.'), { x: startX, y: yy, size: BODY, font: serif, color: PDFLib.rgb(0.55, 0.55, 0.55) });
            }
          }
          pg.drawText(num, { x: rightX, y: yy, size: BODY, font: serif, color: PDFLib.rgb(0.35, 0.35, 0.35) });
        }
      });
    }

    /* Literaturliste: immer am Ende (4.5) */
    const included = (project.literature_list.included_sources || [])
      .map(function (id) { return byId[id]; })
      .filter(Boolean);
    if (included.length) {
      newPage();
      drawLines(['Literaturverzeichnis'], serifBold, 16, MARGIN, 0);
      y -= 10;
      F.bibliographyList(included, profile, {
        sort: project.literature_list.manual_order ? 'manual' : 'alpha',
        manual_order: project.literature_list.manual_order,
        enumeration_style: project.enumeration_style
      }).forEach(function (e) {
        drawLines(wrap(e.label + ' ' + e.text, serif, BODY - 0.5, PAGE_W - MARGIN * 2), serif, BODY - 0.5, MARGIN, 12);
        y -= 3;
      });
    }

    /* Runde 49: Bildverweise - dieselben Regeln wie die Literaturliste
       (jeder verwendete Verweis genau einmal, alphabetisch), eigene
       Implementierung. */
    const usedRefs = [];
    const refSeen = {};
    R.project.walkItems(project, function (it2) {
      if (it2.type !== 'image' || !it2.imgref) return;
      const ir2 = (project.imgrefs || {})[it2.imgref];
      if (!ir2 || refSeen[ir2.id]) return;
      refSeen[ir2.id] = true;
      usedRefs.push(ir2);
    });
    if (usedRefs.length) {
      newPage();
      let refTitle = 'Bildverweise';
      try {
        const rv = window.RMXLitT.t('imgrefs_title', null, project.language);
        if (rv && rv !== 'imgrefs_title') refTitle = rv;
      } catch (err) { /* Fallback oben */ }
      drawLines([refTitle], serifBold, 16, MARGIN, 0);
      y -= 10;
      usedRefs.sort(function (a, b2) { return imgRefText(a, byId, project.language).localeCompare(imgRefText(b2, byId, project.language)); });
      usedRefs.forEach(function (ir2) {
        drawLines(wrap(imgRefText(ir2, byId, project.language), serif, BODY - 0.5, PAGE_W - MARGIN * 2), serif, BODY - 0.5, MARGIN, 12);
        y -= 3;
      });
    }

    /* Runde 51: Zitatverweise - verwendete Eintraege als eigene Liste
       hinter den Bildverweisen (dieselben Regeln). */
    const usedQuotes = [];
    const qSeen = {};
    R.project.walkItems(project, function (it3) {
      if (it3.type !== 'citation' || !it3.quoteref) return;
      const qr3 = (project.quoterefs || {})[it3.quoteref];
      if (!qr3 || qSeen[qr3.id]) return;
      qSeen[qr3.id] = true;
      usedQuotes.push(qr3);
    });
    if (usedQuotes.length) {
      newPage();
      let qTitle = 'Zitate';
      try {
        const rvQ = window.RMXLitT.t('quote_refs_title', null, project.language);
        if (rvQ && rvQ !== 'quote_refs_title') qTitle = rvQ;
      } catch (errQ) { /* Fallback oben */ }
      drawLines([qTitle], serifBold, 16, MARGIN, 0);
      y -= 10;
      usedQuotes.sort(function (a3, b3) { return quoteRefText(a3, byId, profile, project).localeCompare(quoteRefText(b3, byId, profile, project)); });
      usedQuotes.forEach(function (qr3) {
        drawLines(wrap(quoteRefText(qr3, byId, profile, project), serif, BODY - 0.5, PAGE_W - MARGIN * 2), serif, BODY - 0.5, MARGIN, 12);
        y -= 3;
      });
    }

    /* Runde 48: Fusszeile unten rechts im Format Seite/Gesamt - durchgehend
       arabisch: Titelseite zaehlt als 1 (Zahl unsichtbar ausser
       titlepage_visible), die Gliederung beginnt bei 2. */
    const pages = doc.getPages();
    const totalPages = pages.length;
    for (let i = 0; i < pages.length; i++) {
      let label = null;
      if (i === titlepageIdx) {
        if (pn.titlepage_visible) label = '1/' + totalPages;
      } else {
        label = (i + 1) + '/' + totalPages;
      }
      if (label) {
        const size = 9;
        const w = serif.widthOfTextAtSize(label, size);
        pages[i].drawText(label, { x: PAGE_W - MARGIN - w, y: 32, size: size, font: serif, color: PDFLib.rgb(0.35, 0.35, 0.35) });
      }
    }

    const bytes = await doc.save();
    return { blob: new Blob([bytes], { type: 'application/pdf' }), errors: b.errors, warnings: b.warnings };
  }

  R.export = {
    collectBlocks: collectBlocks,
    toMarkdown: toMarkdown,
    toPdf: toPdf
  };
})();

