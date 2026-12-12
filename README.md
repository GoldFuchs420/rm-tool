# reMarkable Toolkit

[![tests](https://github.com/GoldFuchs420/rm-tool/actions/workflows/tests.yml/badge.svg)](https://github.com/GoldFuchs420/rm-tool/actions/workflows/tests.yml)

**reMarkable Toolkit** ist eine Chrome-Erweiterung (Manifest V3), die Web-Artikel
im Lesemodus und Bilder einer Webseite als sauber formatierte PDFs direkt an ein
reMarkable-Tablet sendet, dazu eine vollwertige Dateiverwaltung für das Gerät und
eine Literatur-Verwaltung mit Zitierstilen, Gliederungsprojekten und Export.
Die Oberfläche folgt dem Ark-Design des reMarkable und ist in fünf Sprachen
verfügbar (Deutsch, Englisch, Italienisch, Spanisch, Französisch).

Dieses Dokument ist ein Handbuch und in vier Teile gegliedert:

1. **Einführung** - was die Erweiterung tut, Installation, erste Schritte
2. **Funktionsbeschreibung im Detail** - alle Bereiche im Überblick
3. **Technische Beschreibung** - Module, Datenmodelle, Tests
4. **FAQ** - die wichtigsten Fragen kurz beantwortet

---

# Teil 1: Einführung

## Was kann die Erweiterung?

reMarkable Toolkit verbindet den Browser mit dem reMarkable-Tablet und deckt
drei Bereiche ab:

- **Senden (Popup):** Mit einem Klick landet die aktuelle Webseite als gut
  lesbares PDF im Lesemodus auf dem Tablet, zusammen mit ausgewählten Bildern
  und verlinkten PDF-/EPUB-Dokumenten.
- **Dateimanager:** Ordner, Favoriten, Suche, Filter, Import und Export. Das
  Gerät wird im Browser verwaltet, ohne Umweg über den Datei-Explorer.
- **Literatur:** Quellen sammeln (automatisch über DOI/ISBN oder von Webseiten),
  wissenschaftliche Projekte gliedern, zitieren und als Markdown oder PDF
  exportieren, inklusive Titelseite, Gliederung und Literaturverzeichnis.

## Systemvoraussetzungen

| Bestandteil | Anforderung |
|---|---|
| Browser | Chrome, Edge oder Brave mit Manifest-V3-Unterstützung |
| Gerät | reMarkable-Tablet mit erreichbarem REST-Proxy (`/upload`-Endpunkt), alternativ direkt `https://10.11.99.1` |
| Authentifizierung | optional Basic-Auth (Zugangsdaten werden im Browser gespeichert) |
| Internet | nur für den Download der Bilder der aktuellen Webseite und das Auflösen von DOI/ISBN-Metadaten |

Es werden keine Daten an Dritte gesendet; alles bleibt zwischen Browser und den
selbst konfigurierten Servern.

## Installation

1. Repository herunterladen oder klonen:
   `git clone https://github.com/GoldFuchs420/rm-tool.git`
2. `chrome://extensions` öffnen.
3. **Entwicklermodus** rechts oben aktivieren.
4. **Entpackte Erweiterung laden** und den Ordner auswählen.
5. Popup-Icon anklicken, Serverkonfiguration prüfen (Standard
   `https://10.11.99.1`), ggf. Zugangsdaten hinterlegen.

Sobald ein Server grün ist, erscheinen der Senden-Button im Popup und der
Dateimanager (Ablage-Symbol). Aktualisieren lässt sich die Erweiterung, indem
der Ordner per `git pull` erneuert und in `chrome://extensions` über den
Aktualisieren-Knopf neu geladen wird.

## Erste Schritte

1. **Verbindung:** Beim Öffnen verbindet die Erweiterung sich automatisch
   mit dem ersten erreichbaren Server; wechseln kannst du jederzeit über
   den „Verbinden“-Knopf in der Serverliste. Ohne erreichbaren Server
   bleiben Senden und weitere Bereiche bewusst ausgeblendet.
2. **Senden:** Webseite öffnen, Popup öffnen, gewünschte Bereiche (Webseite,
   Bilder, Dokumente) ankreuzen, Senden klicken. Der Status-Expander zeigt je
   Datei, ob es geklappt hat.
3. **Verwalten:** Über das Ablage-Symbol öffnet sich der Dateimanager mit
   Ordner-Navigation, Import, Export und Vorschau.
4. **Literatur:** Über das Buch-Symbol öffnet sich die Literatur-Ansicht. Ein
   Projekt anlegen, Quellen hinzufügen (per DOI/ISBN-Suche oder aus dem Popup),
   gliedern und exportieren.

Ein **Hinweis-Schalter** in allen drei Fenstern (Popup, Dateimanager,
Literatur) schaltet zwischen ausführlichem Handbuch-Modus mit eingeblendeten
Erklärungen und kompaktem Expertenmodus.

---

# Teil 2: Funktionsbeschreibung im Detail

## Popup: Senden mit einem Klick

- **Artikel als PDF im Lesemodus:** Werbung, Navigation und Sidebars werden
  entfernt; echtes Kapitel-Umbrechen (keine Überschrift allein am Seitenende),
  Aufzählungen, Zitate, Fußzeile mit Quelle und Bild-Umfluss inkl.
  Orphan-Schutz.
- **Bilder sammeln:** Alle echten Bilder der Seite (keine Werbe- oder
  Schmuckbilder) als durchscrollbarer Streifen, zusammenhängend als ein PDF
  oder per Schalter „Ein Bild pro PDF" als Einzeldateien. Ein
  Minimalbreiten-Slider filtert Icons und Zierbilder. Bildnamen kommen aus dem
  Alt-Text, sonst „Bilder von {Titel} - n".
- **Dokumente:** Ein eigener Expander listet alle verlinkten PDF-/EPUB-Dateien
  der Seite; EPUBs werden unverändert durchgereicht (der Geräteimport
  unterstützt EPUB nativ).
- **Code- und Markdown-Links:** Dateien mit Endung `.js`, `.ts`, `.py`,
  `.sh` usw. landen als formatierter Code im PDF (Zeilennummern,
  Syntax-Highlighting); `.md` wird als lesbares Dokument gerendert. Eine
  Webseite wird immer als lesbares PDF gerendert, nur hochgeladene HTML-Dateien
  gelten als Code.
- **Literatur erkennen:** Erkennt das Popup eine wissenschaftliche Quelle
  (DOI, Meta-Tags), erscheint eine Karte mit Titel, Autoren, Jahr und DOI.
  „An Literatur senden" übergibt die Angaben an die Literatur-Ansicht; dort
  erfolgt auch die Dateizuordnung. Existiert bereits ähnliche Literatur (gleicher
  DOI oder ähnlicher Titel), wird die bestehende Quelle aktualisiert statt
  doppelt angelegt.
- **Schriftgröße pro Website und Dokumenttyp** (Artikel, PDF, Code, Markdown)
  wird gespeichert, der letzte Wert gilt als Default.
- **Kombinierbar:** Webseite, Dokumente und Bilder gehen mit einem Klick
  gemeinsam an den verbundenen Server; der Status-Expander zeigt je Datei,
  ob es geklappt hat. Leere Bereiche verschwinden vollständig.
- **Verbindungs-Gating:** Ohne erreichbaren Server wird nur die Serverliste
  gezeigt, es gibt keinen Senden-Button, der ins Leere läuft.

## Dateimanager: das reMarkable im Browser

- **Navigation:** Ordner, Favoriten, Suche und Filter (Zeitraum 30/14/7 Tage,
  Dateitypen PDF/EPUB/Notebook je Checkbox).
- **Import:** PDF, EPUB, RMDoc, JPG/PNG/SVG, Markdown, Text, Code-Dateien
  (werden als formatiertes PDF mit Zeilennummern umgewandelt) sowie ZIP/TAR-
  Archive. Vorschauen entstehen automatisch, Einträge sind jederzeit ergänz-
  und entfernbar, ein Klick lädt die ganze Liste hoch.
- **Export:** Als PDF oder RMDoc, einzeln oder als ZIP/TAR.GZ mit
  Ordnerstruktur. Namensoptionen (Datumspräfix, nur einfache Zeichen) wie beim
  Import.
- **Vorschau und Details:** Inline-PDF-Vorschau, Details-Dialog und
  Mini-Vorschaubilder in der Dateiliste.
- **Literatur-Buch-Button** je Dokumentzeile: Eintrag vorhanden = weißes Icon
  auf brauner Fläche, fehlt = graues Icon. Ein Klick öffnet die
  Literatur-Ansicht mit dem Eintrag zur Datei; fehlt noch kein Eintrag, wird
  der Datensatz sofort angelegt und in den Bearbeiten-Modus geschaltet. Der
  Detail-Dialog zeigt Literaturangaben rein informativ an, Bearbeiten passiert
  in der Literatur-Ansicht.

## Literatur: wissenschaftliches Arbeiten

Die Literatur-Ansicht (`literature.html`, Link im Dateimanager-Header) hat
drei Tabs: **Projekte** (vorn), **Quellen** und **Stile**.

### Quellen

- **Erkennung:** Metadaten über DOI (Crossref), ISBN (Open Library, Fallback
  Google Books) und Website-Meta-Tags (Google Scholar/Highwire, Dublin Core,
  OpenGraph). PDF-Erkennung über DOI-/ISBN-Regex auf Seite 1. Nicht erkanntes
  wird manuell ergänzt; die Rohantwort der API bleibt gespeichert, damit später
  ohne erneuten Download neu aufgelöst werden kann.
- **Zuordnung zum Gerät:** Jede Quelle zeigt eine Status-Box, ob ein passendes
  Dokument auf dem reMarkable liegt (Titel-, DOI- und ISBN-Abgleich, Umlaute
  und Diakritika werden normalisiert). Braune Box = vorhanden, rot = fehlt,
  gestrichelt = Tablet nicht erreichbar. Nicht Zugeordnetes lässt sich im
  Quellen-Editor gezielt einem Geräte-PDF zuweisen (Vollversion und Abstract,
  je genau ein Dokument).
- **Schutz vor Verlust:** Quellen und Bildquellen lassen sich nur löschen,
  wenn sie in keinem Projekt verwendet werden (Hinweis nennt die Zahl).
- **Standard-Zitierstil:** Im Stile-Tab lässt sich ein Profil als Standard
  aktivieren; Quellenzeilen zeigen ihre Zitate in diesem Stil.

### Projekte

- **Gliederung:** Jedes Projekt beginnt mit einem eigenen Titel-Schritt. Die
  Gliederung ist ein Baum aus Kapiteln mit dezimal-hierarchischer Nummerierung
  (bis `99.99.99.99`, also maximal vier Kapitel-Ebenen unterhalb der Wurzel),
  Schriftgrößen 18/16/14/12 px je Ebene. Der Inhaltsbaum selbst ist schlicht:
  kein Rahmen, nicht umbenennbar oder löschbar, nur auf- und zuklappbar.
- **Elemente:** Kapitel nehmen gemischte Listen auf aus Handschrift
  (Geräte-Dokumente, optional mit Seitenbereich), Bildverweisen, Zitat-Karten
  und Freitext. Elemente sind kapitelübergreifend verschiebbar: An den
  Kapitelgrenzen fragt ein Dialog nach dem Zielkapitel (Vorschlag:
  übergeordnetes oder vorheriges/nächstes Kapitel, „An den Anfang"/„Ans Ende"),
  zusätzlich gibt es an jedem Element einen Zielkapitel-Button. Undo/Redo
  funktioniert auch über Kapitelwechsel hinweg.
- **Freitext und Bündigkeit:** Neuer Freitext ist sofort sichtbar und wird
  direkt im Eingabefeld bearbeitet. Zitate, Bilder und Freitext haben eine
  Bündigkeit (links/zentriert/rechts), einstellbar in den Editoren und wirksam
  in Vorschau und PDF-Export.
- **Schriftgröße:** Die normale Schriftgröße (Standard 10 px) ist in den
  Projekteinstellungen einstellbar (8-14 px); die Vorschau folgt sofort, der
  Export beim Erzeugen. Überschriften skalieren mit.
- **Bearbeiten und Vorschau:** Umschaltbar in der Gliederung. Die Vorschau
  blendet Eingaben und Buttons aus und gibt Texte, Dokumente (alle Seiten im
  Papier-Stil) und Bilder strukturiert untereinander aus, wie der Export
  inklusive Titelseite, Gliederung und Quellenverzeichnis.
- **Bilder:** „Bild einfügen" wählt aus der Bildbibliothek (Titel,
  Beschreibung, Quellenangabe, Thumbnail-Kacheln) oder lädt lokal hoch
  (PNG/JPG, automatisch verkleinert). Der **Ausschneiden-Editor** nimmt eine
  PDF-Seite oder ein Bild als Quelle, Rahmen ziehen, drehen, live sehen, was
  ins Projekt kommt; im PDF-Editor lässt sich die Seitenvorschau außerhalb des
  Zuschneidens auf 50 % verkleinern.
- **Zitate:** Der Zitat-Button bietet ausschließlich Quellen der
  Projekt-Literaturliste (Suche, maximal 3 Treffer). Zitate lassen sich auch
  direkt „aus der Literatur" anlegen, ebenso Bildverweise (dort mit
  PDF-Seitenangabe). Ein Konsistenzcheck vergleicht Zitate im Text mit der
  Literaturliste: zitiert, aber nicht gelistet = Fehler (blockiert den Export),
  gelistet, aber nicht zitiert = Warnung. Handschriften im Baum, die auf ein
  Dokument aus der Literatur verweisen, zählen ebenfalls als Referenz.
- **Versionen:** Neue Versionen entstehen nur bei echten Änderungen. „Version
  speichern" legt eine manuelle Version an; der Versionsbaum zeigt nur
  manuelle Versionen, je Eintrag mit Export (JSON), Wiederherstellen und
  Löschen. Das Wiederherstellen einer Version erzeugt selbst keine neue.
- **Offene Punkte:** Vor dem Export nennt der gleichnamige Abschnitt je
  zitierter Quelle, welche Metadaten fehlen, und welche Geräte-Dokumente fehlen
  oder verschoben wurden. Fehlgeschlagene Exporte zeigen die echte
  Fehlermeldung.

### Stile und Export

- **Stile:** APA 7, Harvard (Cite Them Right) 13, Chicago 18 (Author-Date),
  MLA 9 und ISO 690 als editierbare Profile (Autor-Jahr-Stile mit
  `et_al`-Schwelle, Seitenpräfix „S."/"p.", Jahr im Text ja/nein,
  Literaturlisten-Layout). Eigene Profile sind sprachabhängig vorbelegt
  („u. a.", „und", „S." auf Deutsch) und bleiben frei überarbeitbar.
- **Export:** Markdown vollständig; PDF mit pdf-lib inklusive Titelseite,
  Seitennummerierung, eingebetteten Handschrift-PDFs (live vom Gerät geladen),
  hochgeladenen Bildern und Literaturliste am Ende. **„Übertragen"** lädt das
  Projekt-PDF direkt auf das reMarkable.

## Server-Verwaltung

- Mehrere Geräte lassen sich hinterlegen (Standard `https://10.11.99.1`),
  verbunden ist immer genau eines: Beim Start wird automatisch der erste
  erreichbare Server verbunden, der Wechsel erfolgt per „Verbinden“-Knopf;
  fällt der verbundene Server aus, schaltet die Erweiterung automatisch auf
  den ersten erreichbaren um. Erreichbarkeits-Check mit Ampel-Status
  (grün / pulsierend = verbinde / gelb = Basic-Auth nötig / rot). Alle 30
  Sekunden prüft ein stiller Hintergrund-Check alle Server erneut; bei
  Verbindungsproblemen zeigt der Server die konkrete Ursache an.
- **Basic-Auth-Login** inline in der Serverliste (alternativ der
  Browser-Dialog); die Verwaltungs-Knöpfe (Adresse öffnen und kopieren,
  entfernen, hinzufügen) erscheinen nur bei geöffnetem Zahnrad.
- Eine gemeinsame Komponente wird von Popup, Dateimanager und Literatur
  genutzt: identisches Verhalten ohne doppelten Code.

---

# Teil 3: Technische Beschreibung

## Architektur

Chrome-Erweiterung nach Manifest V3, ohne Build-Schritt: alle Dateien werden
direkt geladen. Der Code ist in IIFEs organisiert und teilt Funktionen über
drei globale Namensräume am `window`-Objekt:

- `window.RMX` - Geräte-API, Server, i18n, Dateimanager und Popup
- `window.RMXLit` - Literatur-Feature (Store, Modelle, Export, ...)
- `window.RMXLitCrop` - Ausschneiden-Editor

Die HTML-Einstiegspunkte sind `popup.html` (Popup), `filemanager.html`
(Dateimanager), `literature.html` (Literatur); `background.js` ist ein
minimaler Service Worker.

## Module

**Gemeinsam (`assets/js/shared/`):**

- `api.js` - Client für die HTTP-API des Geräts (`GET /documents/`,
  `GET /documents/{id}`, `GET /download/{id}/{fmt}`, `POST /upload`).
  Alle Aufrufe laufen streng nacheinander, das Gerät behält Zustand (ein Upload
  landet im zuletzt gelisteten Ordner). Server-URL und Basic-Auth-Header
  kommen aus der Serverwahl (`rmx-bridge.js`).
- `servers.js` - Serververwaltung (mehrere Geräte, genau eine aktive
  Verbindung mit Auto-Connect), geteilt von allen drei Fenstern.
- `i18n.js` - Übersetzungstabelle `key: [de, en, it, es, fr]`, Sprache aus
  URL-Parameter, gespeicherter Wahl oder Browsersprache.
- `filename.js` - Dateinamen-Aufbereitung (`sanitizeFilename`,
  `asciiName`, `ymd`).
- `litbridge.js` - Übergabe von Quellen-Metadaten vom Popup an die
  Literatur-Ansicht; `lithints.js` - Hinweistexte des
  Hinweis-Schalters; `util.js` - Helfer.

**Popup (`assets/js/popup/`):** `popup.js` (Lesemodus, Bilder,
Dokumente, Senden, Status) und `litcite.js` (Erkennung wissenschaftlicher
Quellen auf der Seite).

**Dateimanager (`assets/js/file/`):** `app.js` (Ansicht, Ordner, Suche,
Filter), `import.js` und `archive.js` (ZIP/TAR), `outputs.js` und
`rmdoc.js` (Export), `convert.js` und `textpdf.js` (Code/Markdown zu
PDF), `pdfview.js`, `preview.js` und `thumbs.js` (Vorschauen).

**Literatur (`assets/js/lit/`):**

- `lit-store.js` - Speicher-Schicht: dateibasierte JSON-Einträge in
  `chrome.storage.local` unter pfadartigen Schlüsseln, atomares Schreiben
  (Temp-Datei, ersetzen, aufräumen). Fallback: In-Memory-Store für Tests.
- `lit-project.js` - Projekt-Modell: Knoten, Items, Gliederung, Nummerierung,
  Statusprüfung der Geräte-Referenzen.
- `lit-history.js` - Undo/Redo über ein append-only-Änderungsprotokoll.
- `lit-versions.js` - manuelle Versionshistorie mit Zähler pro Projekt.
- `lit-check.js` - Konsistenzcheck Zitate ↔ Literaturliste.
- `lit-format.js` - Zitier-Formatter (In-Text und Literaturliste).
- `lit-styles.js` - Zitierstil-Profile und sprachabhängige Vorbelegung.
- `lit-detect.js` - Metadaten-Erkennung (DOI/ISBN/Meta-Tags) und Auflösung
  über Crossref, Open Library, Google Books.
- `lit-crop.js` - Ausschneiden-Editor (Rahmen in Bruchteilen 0-1 plus
  Drehung; der Export rastert mit 300 dpi).
- `lit-export.js` - Markdown- und PDF-Export (gemeinsamer Block-Stream,
  PDF mit pdf-lib).
- `lit-i18n.js` - Übersetzungstabelle des Literatur-Features;
  `lit.js` - Oberfläche der Literatur-Ansicht.

## Datenmodell

Alles liegt in `chrome.storage.local` (Berechtigung
`unlimitedStorage`). Die pfadartigen Schlüssel des Literatur-Features:

    literature/sources/<id>.json                      eine Quelle pro Datei
    literature/images/<id>.json                       Bildbibliothek (mit Data-URL)
    literature/styles/<name>.json                     Zitierstil-Profile
    literature/projects/<id>/project.json             das Projekt
    literature/projects/<id>/history.jsonl            Änderungsprotokoll (eine Zeile je Op)
    literature/projects/<id>/history/snapshot-*.json  Snapshots
    literature/projects/<id>/versions.json            Versionsliste { seq, list, last_hash }

**Projekt-Modell (`lit-project.js`):**

- Dokumente werden nur als UUID referenziert (plus optional Seitenbereich
  `page_from`/`page_to` und je Seite Ausschnitt/Drehung); Inhalte werden
  nie dupliziert, sondern live vom Gerät geladen. Status `ok`/`moved`/
  `missing` wird beim Öffnen geprüft.
- Die Gliederung ist ein flaches Register `project.nodes`; jedes Kapitel
  (Knoten) trägt `{ id, title, level, items[], page_break }`. Ein Knoten
  enthält EINE gemischte, geordnete Liste aus Items: `document`,
  `image`, `citation`, `text`, `subchapter` (referenziert einen
  Knoten per ID). `project.outline.items` ist die Liste des Wurzelknotens
  (`root`). Drag & Drop, Einfügen und kapitelübergreifendes Verschieben sind
  dadurch einfache Listenoperationen.
- Zitate (`quoterefs`) und Bildverweise (`imgrefs`) leben in eigenen
  Registern am Projekt und werden aus den Items heraus referenziert; die
  Literaturliste ist `project.literature_list.included_sources`.

**Undo/Redo (`lit-history.js`):** Jede Änderung ist eine Zeile in
`history.jsonl` (Op-Typen wie `add_item`, `move_item`,
`move_item_node`, `rename_chapter`, `settings`, ...). Undo liest die
letzte aktive Zeile, wendet ihre Inverse an und senkt den Zeiger
(`history_ptr` in `project.json`), Redo bleibt möglich, solange keine
neue Änderung dazwischenkommt. Nach `history_limit` Einträgen (Default 200)
wird ein vollständiger Snapshot abgelegt und das Protokoll geleert.

**Versionen (`lit-versions.js`):** `versions.json` hält einen
durchgehenden Zähler (`v1`, `v2`, ...) getrennt vom Projekt, damit
Wiederherstellen den Zähler nicht zurücksetzt. Jede Version trägt ein
`manual`-Flag; der Baum zeigt nur manuelle Versionen, das Limit
(`project.version_limit`, 0 = unbegrenzt) löscht die ältesten Snapshots.
Ein billiger Digest (Länge + Hash) entscheidet, ob sich gegenüber der letzten
Version etwas geändert hat.

**Zitier-Formatter (`lit-format.js`):** Eigener Formatter statt
CSL-Import. Daten und Rendering sind getrennt; dieselbe Quelle lässt sich je
nach Profil anders formatieren. Die fünf Stile sind Autor-Jahr-Stile und
unterscheiden sich strukturell nur in drei Feldern (Seiten-Präfix und
-Trenner, Jahr im Text ja/nein, Trennung Name/Jahr). Fußnoten- und
nummerierte Stile (Vancouver, IEEE) sind bewusst nicht enthalten.

**Export (`lit-export.js`):** Ein gemeinsamer Block-Stream
`{ titlepage, toc, body }` speist Markdown und PDF. Das PDF entsteht mit
pdf-lib: Titelseite (Seite 1, Zahl standardmäßig unsichtbar), durchgehende
Nummerierung, Fußzeile Seite/Gesamt, eingebettete Handschrift-Seiten (live vom
Gerät geladen), Schrift Times-Roman (PDF-Standardschriften unterstützen keine
Webfonts), Schriftgröße und Überschriften folgen `project.base_font_px`.

## Tests

Drei Suiten ohne externe Abhängigkeiten, direkt mit Node:

- `node tests/run.js` - Grundintegrität des Pakets in 18 Kategorien:
  Filename-Helfer, i18n-Tabellenintegrität, Referenzauflösung aller
  i18n-Schlüssel, Dateireferenzen (HTML, manifest, `R.load`-Pfade),
  JSON-Gültigkeit, Syntax aller eigenen Dateien (`node --check`), keine
  Referenzen auf entfernte Dateien, ungenutzte und fehlende Funktionen,
  doppelte Deklarationen, ungenutzte und fehlende CSS-Klassen, fehlende und
  ungenutzte Dateien, doppelte HTML-IDs, CSS-Klammerbalance, i18n-Parität
  (Platzhalter und Sprachliste), CSP des Manifests.
- `node tests/usage.js` - statische Funktions-Nutzungsanalyse über alle
  eigenen Dateien: ungenutzte Deklarationen (toter Code) und Aufrufe ohne
  Deklaration (Tippfehler). Cross-File-Referenzen über die
  `window`-Namensräume werden aufgelöst.
- `node tests/literature.js` - die Literatur-Module: Syntax, Store (Pfad-
  regeln, atomares Schreiben, DOI-Dateinamen), Projekt-Modell und
  Drop-Semantik, Zitier-Formatter in allen Stilen, eingebaute Profile,
  Undo/Redo und Snapshots, Konsistenzcheck, Markdown-Export, i18n-Parität der
  Literatur-Tabelle, Ansichts-Dateien.

Alle drei laufen automatisch in CI (GitHub Actions) bei jedem Push und Pull
Request. Die Paketversion wird mit `node tools/bump-version.js
[patch|minor|major]` in `manifest.json` erhöht.

**Gebündelte Bibliotheken:** pdf-lib, PDF.js, JSZip, pako, marked, tslib
(Lizenztexte unter `assets/vendor/licenses/`). Das Ark-Design-System,
Logo und Schriften stammen aus der Geräte-Firmware und sind Eigentum der
reMarkable AG.

---

# Teil 4: FAQ

**Brauche ich Zusatzsoftware auf dem reMarkable?**
Das Tablet braucht einen kleinen REST-Proxy mit `/upload`-Endpunkt (aus
einem der bekannten Community-Projekte); die Extension spricht simple
HTTP-POSTs. Direkt per USB-Adresse `https://10.11.99.1` geht es ohne Proxy,
sofern die Weboberfläche ergänzt wurde.

**Kann ich mehrere reMarkables verwalten?**
Ja. Mehrere Server lassen sich hinterlegen, verbunden ist aber immer genau
eines: automatisch der erste erreichbare beim Start, Wechsel jederzeit per
„Verbinden“-Knopf in der Serverliste.

**Warum sehe ich im Popup nur die Serverliste?**
Bis mindestens ein Server als erreichbar geprüft ist, sind Senden und weitere
Bereiche bewusst ausgeblendet, damit nichts ins Leere läuft.

**Wo landen meine Daten?**
Alles bleibt lokal im Browser (`chrome.storage.local`) und auf den selbst
konfigurierten Servern. Internetzugriff gibt es nur für Bilder der aktuellen
Webseite und für DOI-/ISBN-Metadaten.

**Welche Sprachen gibt es?**
Deutsch, Englisch, Italienisch, Spanisch, Französisch, umschaltbar im Popup
und im Kopf der beiden Ansichten. Tests stellen sicher, dass alle Sprachen
dieselben Schlüssel und Platzhalter haben.

**Wie wird eine neue Version erzeugt?**
`node tools/bump-version.js [patch|minor|major]` erhöht die Version in
`manifest.json`.
