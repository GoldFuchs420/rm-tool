/*
 * Testsuite des Literatur-Features (node tests/literature.js, ohne
 * Abhaengigkeiten). Ergaenzt tests/run.js, ohne sie zu veraendern: run.js
 * prueft die bestehenden Dateien mit hartcodierten Listen, hier kommen die
 * neuen Module, die neue Ansicht und die i18n-Paritaet der Literatur-Tabelle
 * dazu.
 *
 *   1.  Syntax aller Literatur-Module (node --check)
 *   2.  lit-store.js: Pfadregeln, atomares Schreiben, DOI-Dateinamen
 *   3.  lit-project.js: Modell, Gliederung, Drop-Semantik, Statuspruefung
 *   4.  lit-format.js: In-Text-Zitate in allen 5 Stilen, Literaturliste
 *   5.  lit-styles.js: eingebaute Profile, Sprach-Vorbelegung
 *   6.  lit-history.js: Undo/Redo, move_item-Richtung, Snapshot
 *   7.  lit-check.js: Konsistenz zitiert <-> Literaturliste
 *   8.  lit-export.js: Markdown-Export
 *   9.  lit-i18n.js: Paritaet (5 Sprachen, Platzhalter), t()
 *  10.  literature.html / filemanager.html / lit.css / manifest.json
 */
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { execFileSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
let pass = 0;
let failures = [];

function check(name, fn) {
  try {
    fn();
    pass++;
    console.log("  ok  " + name);
  } catch (e) {
    failures.push(name + " -> " + e.message);
    console.log("FAIL  " + name + "\n      " + e.message);
  }
}
const asyncTests = [];
async function checkAsync(name, fn) { asyncTests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || "Assertion fehlgeschlagen"); }
function read(file) { return fs.readFileSync(path.join(ROOT, file), "utf8"); }
function eq(actual, expected, label) {
  assert(actual === expected, (label ? label + ": " : "") + "erhalten " + JSON.stringify(actual) + ", erwartet " + JSON.stringify(expected));
}

/* ---------- 1. Syntax ---------- */
console.log("\n[1] Syntax (node --check)");
const LIT_FILES = [
  "assets/js/lit/lit-store.js", "assets/js/lit/lit-detect.js", "assets/js/lit/lit-styles.js",
  "assets/js/lit/lit-format.js", "assets/js/lit/lit-project.js", "assets/js/lit/lit-history.js",
  "assets/js/lit/lit-check.js", "assets/js/lit/lit-export.js", "assets/js/lit/lit-i18n.js",
  "assets/js/lit/lit.js", "assets/js/shared/lithints.js"
];
check("alle Literatur-Module sind gueltiges JavaScript", function () {
  LIT_FILES.forEach(function (f) {
    execFileSync(process.execPath, ["--check", path.join(ROOT, f)], { stdio: "pipe" });
  });
});

/* ---------- Sandbox: Module laden (In-Memory-Store, kein chrome) ---------- */
function loadSandbox() {
  const sandbox = { console: console, URLSearchParams: URLSearchParams, Blob: class Blob { }, URL: URL };
  sandbox.window = sandbox;
  sandbox.crypto = require("crypto").webcrypto;
  vm.createContext(sandbox);
  ["assets/js/lit/lit-i18n.js", "assets/js/lit/lit-store.js", "assets/js/lit/lit-detect.js",
    "assets/js/lit/lit-styles.js", "assets/js/lit/lit-format.js", "assets/js/lit/lit-project.js",
    "assets/js/lit/lit-history.js", "assets/js/lit/lit-check.js", "assets/js/lit/lit-export.js"
  ].forEach(function (f) {
    vm.runInContext(read(f), sandbox, { filename: f });
  });
  return sandbox;
}

/* ---------- 2. lit-store ---------- */
console.log("\n[2] lit-store");
const sbx = loadSandbox();
const S = sandbox_get(sbx, "RMXLit", "store");

function sandbox_get(sb, ns, key) { return sb[ns][key]; }

checkAsync("Pfadregeln: kein '..', kein Backslash", async function () {
  for (const bad of ["../etc/passwd", "a\\b", ""]) {
    let threw = false;
    try { await S.writeFile(bad, {}); } catch (e) { threw = true; }
    assert(threw, "kein Fehler bei " + JSON.stringify(bad));
  }
});

check("writeFile/readFile: Rundenreise atomar, Temp-Reste entfernt", async function () {
  await S.writeFile("literature/sources/test.json", { a: 1 });
  eq((await S.readFile("literature/sources/test.json")).a, 1, "Wert");
  const files = await S.listDir("literature/sources/");
  assert(files.every(function (f) { return f.name.indexOf(".tmp") < 0; }), "Temp-Datei ausgeliefert");
  await S.deleteFile("literature/sources/test.json");
  eq(await S.readFile("literature/sources/test.json"), null, "nach Loeschen");
});

check("sourceFileName: DOI-Schraegstriche werden zu '-'", function () {
  eq(S.sourceFileName("10.1234/abcd"), "10.1234-abcd", "doi");
  eq(S.sourcePath("10.1234/abcd"), "literature/sources/10.1234-abcd.json", "pfad");
});

/* ---------- 3. lit-project ---------- */
console.log("\n[3] lit-project");
const P = sandbox_get(sbx, "RMXLit", "project");

check("newProject: Wurzelknoten im flachen Register", function () {
  const p = P.newProject("Test");
  assert(p.nodes[P.ROOT_ID], "root fehlt");
  eq(p.outline.items, p.nodes[P.ROOT_ID].items, "outline.items ist die Wurzelliste");
  eq(p.page_numbering.front_matter_style, "roman", "front");
  eq(p.page_numbering.body_style, "arabic", "body");
  eq(p.page_numbering.titlepage_visible, false, "titlepage");
});

check("Gliederung: Knoten, Unterkapitel, dezimale Nummerierung", function () {
  const p = P.newProject("Test");
  const k1 = P.addNode(p, "Kapitel 1", P.ROOT_ID);
  P.addNode(p, "Kapitel 2", P.ROOT_ID);
  const k11 = P.addNode(p, "Unterkapitel", k1.id);
  const nums = [];
  P.walkItems(p, function (it, indexPath) {
    if (it.type === "subchapter") nums.push(P.decimalNumber(indexPath));
  });
  eq(JSON.stringify(nums), JSON.stringify(["1", "1.1", "2"]), "Nummern (Tiefendurchlauf)");
  eq(k11.level, 2, "Level");
});

check("Jedes Item hat eine eigene ID (DnD/History)", function () {
  const p = P.newProject("Test");
  const a = P.newItem("document", "uuid-a");
  const b = P.newItem("citation", "10.1/x");
  assert(a.id && b.id && a.id !== b.id, "IDs fehlen oder doppelt");
  eq(a.align, "center", "document align");
  eq(b.align, "left", "citation align (abweichender Default)");
  eq(b.indent, true, "citation indent");
});

check("moveItem: Dropfeld-Semantik (to_order = gerenderter Zielindex)", function () {
  const p = P.newProject("Test");
  const node = P.findNode(p, P.ROOT_ID);
  ["A", "B", "C"].forEach(function (t) { P.insertItem(p, P.ROOT_ID, P.newItem("document", t)); });
  // B (Index 1) ins Dropfeld nach C ziehen (Dropfeld 3) -> [A, C, B]
  P.moveItem(p, node.items[1].id, 3);
  eq(node.items.map(function (i) { return i.ref; }).join(""), "ACB", "nach vor");
  // B (jetzt Index 2) ins Dropfeld zwischen A und C ziehen (Dropfeld 1) -> [B, A, C]
  P.moveItem(p, node.items[2].id, 0);
  eq(node.items.map(function (i) { return i.ref; }).join(""), "BAC", "nach zurueck");
});

checkAsync("checkReferences: ok / moved / missing", async function () {
  const p = P.newProject("Test");
  P.insertItem(p, P.ROOT_ID, P.newItem("document", "doc-1"));
  P.insertItem(p, P.ROOT_ID, P.newItem("document", "doc-2"));
  p.documents["doc-1"] = { last_known_folder: "/" };
  const statuses = await P.checkReferences(p, {
    exists: async function (id) { return id !== "doc-2"; },
    folderOf: async function () { return "Neu"; }
  });
  eq(statuses["doc-1"], "moved", "doc-1");
  eq(statuses["doc-2"], "missing", "doc-2");
  const it0 = P.findNode(p, P.ROOT_ID).items[0];
  eq(it0.status, "moved", "status am Item");
});

/* ---------- 4. lit-format ---------- */
console.log("\n[4] lit-format");
const F = sandbox_get(sbx, "RMXLit", "format");
const ST = sandbox_get(sbx, "RMXLit", "styles");

const SRC_TWO = {
  id: "10.1/two", title: "Eine Studie", year: 2012,
  authors: [{ family: "Hanebuechen", given: "Anna" }, { family: "Gregor", given: "Bob" }]
};
const SRC_MANY = {
  id: "10.1/many", title: "Viele Autoren", year: 2002, container_title: "J. of Things",
  authors: [{ family: "Retino", given: "C" }, { family: "Daus", given: "D" }, { family: "Emil", given: "E" }, { family: "Franz", given: "F" }]
};
const SRC_NOAUTH = { id: "10.1/no", title: "Ein langer Titel mit vielen Worten", year: 2020, authors: [] };

check("APA 7: (Hanebuechen & Gregor, 2012, S. 34)", function () {
  eq(F.inText(SRC_TWO, ST.getBuiltin("apa-7"), "34"), "(Hanebuechen & Gregor, 2012, S. 34)", "apa");
});
check("Harvard 13: (Hanebuechen and Gregor 2012, S. 34)", function () {
  eq(F.inText(SRC_TWO, ST.getBuiltin("harvard-13"), "34"), "(Hanebuechen and Gregor 2012, S. 34)", "harvard");
});
check("Chicago 18: (Hanebuechen and Gregor 2012, 34)", function () {
  eq(F.inText(SRC_TWO, ST.getBuiltin("chicago-18"), "34"), "(Hanebuechen and Gregor 2012, 34)", "chicago");
});
check("MLA 9: kein Jahr im Text, Seitenpraefix entfaellt", function () {
  eq(F.inText(SRC_TWO, ST.getBuiltin("mla-9"), "34"), "(Hanebuechen and Gregor 34)", "mla");
  eq(F.inText(SRC_MANY, ST.getBuiltin("mla-9"), "3"), "(Retino et al. 3)", "mla et al.");
});
check("ISO 690: wie APA strukturiert", function () {
  eq(F.inText(SRC_TWO, ST.getBuiltin("iso-690"), "12"), "(Hanebuechen and Gregor 2012, S. 12)", "iso");
});
check("et-al-Schwelle: 4 Autor:innen -> 'et al.'", function () {
  eq(F.inText(SRC_MANY, ST.getBuiltin("apa-7")), "(Retino et al., 2002)", "apa");
});
check("Ohne Autor:innen faellt die Angabe auf den Titel zurueck", function () {
  eq(F.inText(SRC_NOAUTH, ST.getBuiltin("apa-7")), "(Ein langer Titel mit …, 2020)", "kurztitel");
});
check("Seitenpraefix wird beim Formatieren nur einfach gesetzt", function () {
  eq(F.inText(SRC_TWO, ST.getBuiltin("apa-7"), "S. 9"), "(Hanebuechen & Gregor, 2012, S. 9)", "doppelt");
});
check("Literaturliste: alphabetische Sortierung + Aufzaehlungslabels", function () {
  const list = F.bibliographyList([SRC_MANY, SRC_TWO, SRC_NOAUTH], ST.getBuiltin("apa-7"), { enumeration_style: "letters" });
  eq(list[0].label, "A)", "label");
  eq(list.length, 3, "laenge");
  assert(list[0].text.indexOf("(") > 0, "autor-Jahr-Layout");
});
check("Aufzaehlungs-Labels: A) B) ... Z) AA)", function () {
  eq(F.enumerationLabel(1, "letters"), "A)", "1");
  eq(F.enumerationLabel(26, "letters"), "Z)", "26");
  eq(F.enumerationLabel(27, "letters"), "AA)", "27");
  eq(F.enumerationLabel(3, "numbers"), "3)", "3");
});
check("roman(): Frontmatter-Nummerierung", function () {
  eq(F.roman(4), "iv", "4");
  eq(F.roman(9), "ix", "9");
  eq(F.roman(14), "xiv", "14");
});

/* ---------- 5. lit-styles ---------- */
console.log("\n[5] lit-styles");
check("Fuenf eingebaute Profile (APA/Harvard/Chicago/MLA/ISO)", function () {
  eq(ST.builtinProfiles().length, 5, "anzahl");
  ["apa-7", "harvard-13", "chicago-18", "mla-9", "iso-690"].forEach(function (n) {
    assert(ST.getBuiltin(n), n + " fehlt");
  });
});
check("Sprach-Vorbelegung: de 'u. a.'/'und'/'S.', en 'et al.'/'&'/'p.'", function () {
  const de = ST.defaultProfileFor("de");
  eq(de.et_al_label, "u. a.", "de et_al");
  eq(de.two_author_connector, "und", "de connector");
  eq(de.page_prefix, "S.", "de prefix");
  const en = ST.defaultProfileFor("en");
  eq(en.et_al_label, "et al.", "en et_al");
  eq(en.two_author_connector, "&", "en connector");
});
check("withDefaults ergaenzt fehlende Felder", function () {
  const p = ST.withDefaults({ name: "alt", built_in: false });
  assert(p.et_al_threshold === 3, "threshold");
  assert(typeof p.show_year_in_text === "boolean", "bool");
});
check("EDITABLE_FIELDS deckt die Stil-Unterschiede ab", function () {
  ["page_separator", "show_year_in_text", "author_year_separator", "page_prefix"].forEach(function (k) {
    assert(ST.EDITABLE_FIELDS.indexOf(k) >= 0, k + " fehlt");
  });
});

/* ---------- 6. lit-history ---------- */
console.log("\n[6] lit-history");
const H = sandbox_get(sbx, "RMXLit", "history");

async function freshProject() {
  const p = P.newProject("Hist");
  await S.writeFile(S.projectPath(p.id), p);
  return p;
}

checkAsync("record + undo + redo: Gliederung kehrt exakt zurueck", async function () {
  const p = await freshProject();
  await H.record(p, "add_node", { node_id: "node_a1", title: "Eins", level: 1, parent_id: P.ROOT_ID, order: 0 });
  await H.record(p, "rename_chapter", { node_id: "node_a1", old_title: "Eins", new_title: "Eins!" });
  eq(P.findNode(p, "node_a1").title, "Eins!", "nach rename");
  await H.undo(p);
  eq(P.findNode(p, "node_a1").title, "Eins", "nach undo");
  await H.redo(p);
  eq(P.findNode(p, "node_a1").title, "Eins!", "nach redo");
  eq(p.history_ptr, 2, "zeiger");
});

checkAsync("move_item: Undo nutzt from_order direkt", async function () {
  const p = await freshProject();
  ["A", "B", "C"].forEach(function (t) { P.insertItem(p, P.ROOT_ID, P.newItem("document", t)); });
  const list = P.findNode(p, P.ROOT_ID).items;
  await H.record(p, "move_item", { item_id: list[1].id, node_id: P.ROOT_ID, from_order: 1, to_order: 3 });
  eq(list.map(function (i) { return i.ref; }).join(""), "ACB", "nach move");
  await H.undo(p);
  eq(list.map(function (i) { return i.ref; }).join(""), "ABC", "nach undo");
});

checkAsync("Undo und neue Aenderung: aktive Zeilen = 2 (Redo-Zweig verfaellt)", async function () {
  const p = await freshProject();
  await H.record(p, "add_node", { node_id: "node_b1", title: "X", level: 1, parent_id: P.ROOT_ID, order: 0 });
  await H.record(p, "add_node", { node_id: "node_b2", title: "Y", level: 1, parent_id: P.ROOT_ID, order: 1 });
  await H.undo(p);
  await H.record(p, "add_node", { node_id: "node_b3", title: "Z", level: 1, parent_id: P.ROOT_ID, order: 1 });
  const text = await S.readFile(S.historyPath(p.id));
  eq(H.parseHistory(text).length, 2, "dateizeilen");
  eq(p.history_ptr, 2, "aktive zeilen");
});

checkAsync("Snapshot: nach history_limit Eintraegen wird geleert", async function () {
  const p = await freshProject();
  await H.record(p, "add_node", { node_id: "node_c1", title: "A", level: 1, parent_id: P.ROOT_ID, order: 0 }, 2);
  await H.record(p, "add_node", { node_id: "node_c2", title: "B", level: 1, parent_id: P.ROOT_ID, order: 1 }, 2);
  eq(await S.readFile(S.historyPath(p.id)), "", "history geleert");
  eq(p.history_ptr, 0, "zeiger null");
  const snaps = await S.listDir(S.PROJ_DIR + p.id + "/history/");
  eq(snaps.length, 1, "snapshot vorhanden");
  await H.undo(p);
  eq(p.history_ptr, 0, "undo bis Snapshot nicht moeglich (null)");
});

/* ---------- 7. lit-check ---------- */
console.log("\n[7] lit-check");
const CK = sandbox_get(sbx, "RMXLit", "check");

check("zitiert + nicht gelistet = Fehler; gelistet + nicht zitiert = Warnung", function () {
  const p = P.newProject("C");
  P.insertItem(p, P.ROOT_ID, P.newItem("citation", "10.1/a"));
  p.literature_list.included_sources = ["10.1/a", "10.1/b"];
  const res = CK.check(p, ["10.1/a", "10.1/b"]);
  eq(res.errors.length, 0, "keine Fehler");
  eq(res.warnings.length, 1, "eine Warnung");
  eq(res.warnings[0].kind, "listed_not_cited", "warnung");
  eq(res.ok, true, "ok");
});

check("zitierte Quelle ohne Listeneintrag blockiert (ok=false)", function () {
  const p = P.newProject("C2");
  P.insertItem(p, P.ROOT_ID, P.newItem("citation", "10.1/x"));
  const res = CK.check(p, ["10.1/x"]);
  eq(res.errors.length, 1, "fehler");
  eq(res.errors[0].kind, "cited_not_listed", "art");
  eq(res.ok, false, "ok");
});

check("fehlende Quelldatei ist ein eigener Fehler", function () {
  const p = P.newProject("C3");
  P.insertItem(p, P.ROOT_ID, P.newItem("citation", "10.1/gone"));
  p.literature_list.included_sources = ["10.1/gone"];
  const res = CK.check(p, []);
  eq(res.errors[0].kind, "source_missing", "art");
});

/* ---------- 8. lit-export ---------- */
console.log("\n[8] lit-export");
const EX = sandbox_get(sbx, "RMXLit", "export");

function sampleProject() {
  const p = P.newProject("Abschlussarbeit");
  const k1 = P.addNode(p, "Einleitung", P.ROOT_ID);
  P.insertItem(p, k1.id, P.newItem("citation", "10.1/two"));
  const cite = P.findNode(p, k1.id).items[0];
  cite.quote_text = "Zitierte Ansicht des Textes";
  cite.page_ref = "34";
  p.literature_list.included_sources = ["10.1/two"];
  p.literature_list.style_profile = "apa-7";
  p.titlepage.fields.title = "Abschlussarbeit";
  p.titlepage.fields.author = "Richard Moritz";
  return p;
}

checkAsync("Markdown: Titel, Gliederung, Zitat, Literaturverzeichnis", async function () {
  const p = sampleProject();
  const md = EX.toMarkdown(p, [SRC_TWO], ST.getBuiltin("apa-7"));
  assert(md.indexOf("# Abschlussarbeit") > 0, "titel fehlt: " + md.slice(0, 40));
  assert(md.indexOf("1 Einleitung") > 0, "gliederung fehlt");
  assert(md.indexOf("(Hanebuechen & Gregor, 2012, S. 34)") > 0, "zitat fehlt");
  assert(md.indexOf("## Literaturverzeichnis") > 0, "verzeichnis fehlt");
  assert(md.indexOf("A)") > 0, "aufzaehlung fehlt");
});

checkAsync("Markdown: manuelle Reihenfolge wird respektiert", async function () {
  const p = sampleProject();
  p.literature_list.included_sources = ["10.1/two", "10.1/many"];
  p.literature_list.manual_order = ["10.1/many", "10.1/two"];
  const md = EX.toMarkdown(p, [SRC_TWO, SRC_MANY], ST.getBuiltin("apa-7"));
  const bibStart = md.indexOf("Literaturverzeichnis");
  const posMany = md.indexOf("Retino", bibStart);
  const posTwo = md.indexOf("Hanebuechen", bibStart);
  assert(posMany > 0 && posTwo > posMany, "reihenfolge falsch");
});

/* ---------- 9. lit-i18n ---------- */
console.log("\n[9] lit-i18n");
const LT = sbx.RMXLitT;

check("Paritaet: 5 Sprachen und identische Platzhalter pro Schluessel", function () {
  const ph = function (s) { return (s.match(/\{[A-Za-z0-9_]+\}/g) || []).sort().join("|"); };
  Object.keys(LT.table).forEach(function (k) {
    const row = LT.table[k];
    eq(row.length, 5, k + " Sprachanzahl");
    const first = ph(row[0]);
    row.forEach(function (v, i) {
      eq(ph(v), first, k + " (Sprache " + i + ")");
      assert(v && v.length, k + " leer in Sprache " + i);
    });
  });
});
check("t(): Platzhalter + Sprach-Override (Projektsprache)", function () {
  eq(LT.t("src_count", { n: 3 }), "3 Quellen", "de");
  eq(LT.t("src_count", { n: 3 }, "en"), "3 sources", "en override");
  eq(LT.t("ck_error_cited", { ids: "10.1/x" }, "en"), "Cited, but not in the bibliography: 10.1/x", "vars en");
  eq(LT.t("unbekannter_schluessel"), "unbekannter_schluessel", "fallback");
});

/* ---------- 10. Ansichten + Manifest ---------- */
console.log("\n[10] literature.html / filemanager.html / lit.css / manifest.json");

check("literature.html: Skripte in sinnvoller Reihenfolge, IDs eindeutig", function () {
  const html = read("literature.html");
  const i18nPos = html.indexOf("lit-i18n.js");
  const litPos = html.indexOf("lit.js\"");
  assert(i18nPos > 0 && litPos > i18nPos, "lit-i18n.js muss vor lit.js geladen werden");
  ["lit-store.js", "lit-detect.js", "lit-styles.js", "lit-format.js", "lit-project.js",
    "lit-history.js", "lit-check.js", "lit-export.js", "lithints.js"].forEach(function (f) {
    assert(html.indexOf(f) > 0, f + " nicht eingebunden");
  });
  const ids = html.match(/\bid="([^"]+)"/g) || [];
  assert(new Set(ids).size === ids.length, "doppelte IDs: " + ids.join(", "));
  assert(html.indexOf("/assets/css/lit.css") > 0, "lit.css fehlt");
  assert(html.indexOf("/assets/css/shared.css") > 0, "servers.css fehlt (Serververwaltung)");
  assert(html.indexOf("/assets/js/shared/i18n.js") > 0, "i18n.js fehlt (RMX.lang / Sprachwechsel)");
});

check("popup.html: Literatur-Button neben Dateimanager", function () {
  const html = read("popup.html");
  assert(html.indexOf("openLiterature") > 0, "openLiterature-Button fehlt");
  assert(html.indexOf("literature.html") === -1 || html.indexOf("openManager") > 0, "inkonsistentes Markup");
  assert(html.indexOf("data-i18n-title=\"literature\"") > 0, "i18n-Titel fehlt");
  const js = read("assets/js/popup/popup.js");
  assert(js.indexOf("openLiterature") > 0, "popup.js: Listener fehlt");
  assert(js.indexOf("literature.html") > 0, "popup.js: literature.html-URL fehlt");
  assert(read("assets/js/shared/i18n.js").indexOf("literature:") > 0, "i18n.js: literature-Key fehlt");
});

check("filemanager.html: Literatur-Link + neue Includes vorhanden", function () {
  const html = read("filemanager.html");
  assert(html.indexOf("/literature.html") > 0, "Literatur-Link fehlt");
  assert(html.indexOf("lit-i18n.js") > 0, "lit-i18n.js fehlt");
  assert(html.indexOf("lithints.js") > 0, "lithints.js fehlt");
  assert(html.indexOf("lit.css") > 0, "lit.css fehlt");
  assert(html.indexOf("/assets/js/file/app.js") > 0, "app.js fehlt (Regression)");
});

check("lit.css: Klammerbalance und lit- Praefix", function () {
  const css = read("assets/css/lit.css");
  const open = (css.match(/\{/g) || []).length;
  const close = (css.match(/\}/g) || []).length;
  eq(open, close, "Klammern");
  assert(css.indexOf(".lit-tab") > 0, "Klassen fehlen");
});

check("assets/js/shared/lithints.js: On/Off-Switch, localStorage-Key und body-Klasse", function () {
  const src = read("assets/js/shared/lithints.js");
  assert(src.indexOf("rmx.lit.hints") > 0, "localStorage-Key fehlt");
  assert(src.indexOf("hints-on") > 0, "body-Klasse fehlt");
  assert(src.indexOf("rmx-hdr-tools") > 0, "Anbindung an Kopfzeile fehlt");
  assert(src.indexOf('type') >= 0 && src.indexOf("checkbox") > 0, "Switch-Input fehlt");
  assert(src.indexOf("lit-switch-track") > 0 && src.indexOf("lit-switch-thumb") > 0, "Switch-Track/Thumb fehlen");
  assert(src.indexOf("langsel") > 0, "Switch muss vor dem Sprachwechsel (#langsel) eingefuegt werden");
  assert(read("assets/css/lit.css").indexOf(".lit-switch-track") > 0, "lit.css: Switch-Styles fehlen");
});

check("manifest.json: Version 1.3.0, gueltiges JSON", function () {
  const man = JSON.parse(read("manifest.json"));
  eq(man.version, "1.3.0", "version");
  assert(man.manifest_version === 3, "MV3");
  assert(String(man.description).indexOf("Literatur") >= 0, "description");
});

/* ---------- Ergebnis ---------- */
(async function () {
  for (let i = 0; i < asyncTests.length; i++) {
    const name = asyncTests[i][0], fn = asyncTests[i][1];
    try {
      await fn();
      pass++;
      console.log("  ok  " + name);
    } catch (e) {
      failures.push(name + " -> " + e.message);
      console.log("FAIL  " + name + "\n      " + e.message);
    }
  }
  console.log("\n" + pass + " bestanden, " + failures.length + " fehlgeschlagen");
  if (failures.length) {
    console.log("\nFehler:");
    failures.forEach(function (f) { console.log("  - " + f); });
    process.exit(1);
  }
})();

