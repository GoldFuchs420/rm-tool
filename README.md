# reMarkable Toolkit

[![tests](https://github.com/GoldFuchs420/rm-tool/actions/workflows/tests.yml/badge.svg)](https://github.com/GoldFuchs420/rm-tool/actions/workflows/tests.yml)

**reMarkable Toolkit** ist eine Chrome-Erweiterung (Manifest V3), die Web-Artikel
im Lesemodus und Bilder einer Webseite als sauber formatierte PDFs direkt an ein
reMarkable-Tablet sendet — plus eine vollwertige Dateiverwaltung für das Gerät,
in der Optik von reMarkables eigenem Ark-Design.

---

## Funktionen

### Popup — senden mit einem Klick
Kopfzeile (runde 28/30): Modul-Buttons (Dateiverwaltung, Literatur) links,
die Sprachwahl ganz rechts oben und darunter rechts der Hinweis-Schalter —
die beiden Kopfzeilen stapeln sich sauber untereinander (Fix für die
überlappenden Headerelemente). Leere Bereiche verschwinden jetzt vollständig:
„Bilder“ nur wenn auswählbare Bilder übrig bleiben, „Dokumente“ nur bei
verlinkten PDF/EPUBs, „Literature & Citation“ nur bei erkannten
wissenschaftlichen Quellen — auch beim Start, bevor der Scan fertig ist.
- **Artikel als PDF im Lesemodus**: Werbung, Navigation und Sidebars werden
  entfernt; echtes Kapitel-Umbrechen (keine Überschrift allein am Seitenende),
  Aufzählungen, Zitate, Fußzeile mit Quelle und Bild-Umfluss inkl. Orphan-Schutz.
- **Bilder sammeln**: Alle echten Bilder der Seite (keine Werbe-/Schmuckbilder)
  als durchscrollbarer Streifen — zusammenhängend als ein PDF oder, per Schalter
  „Ein Bild pro PDF", als Einzeldateien. Bildnamen aus dem Alt-Text, sonst
  „Bilder von {Titel} – n". Minimalbreiten-Slider filtert Icons und Zierbilder.
- **Literatur: nur Informationen im Popup** (Runde 27): Erkennt das Popup eine wissenschaftliche Quelle (DOI, Meta-Tags), erscheint die Karte mit Titel, Autoren, Jahr und DOI; „An Literatur senden“ übermittelt die Informationen an die Literatur-Ansicht und öffnet sie in einem neuen Tab (`literature.html#src=<id>`, auf diesen Eintrag gefiltert) — die Dateizuordnung (Vollversion/Abstract/weitere Dokumente) passiert ausschließlich dort im Quellen-Editor. Existiert bereits ähnliche Literatur (gleicher DOI oder ähnlicher Titel), wird die bestehende Quelle aktualisiert statt doppelt angelegt. Keine wissenschaftliche Quelle: der ganze Expander bleibt weg.
- **Kombinierbar**: Webseite, Dokumente und Bilder gehen mit einem Klick gemeinsam an alle
  erreichbaren Server; der Status-Expander zeigt je Datei ✓/✗ je Server. Die
  Expander erscheinen nur, wenn es etwas zu tun gibt: „Literature & Citation“
  nur bei wissenschaftlichen Quellen, „Bilder“ nur bei gefundenen Bildern,
  „Dokumente“ nur bei verlinkten PDF-/EPUB-Dateien.
- **Dokumente-Expander**: Neben „Webseite als PDF“ listet ein eigener Expander (wie beim Bilder-Streifen) alle verlinkten PDF-/EPUB-Dokumente der Seite. Auswählen und gemeinsam mit dem Senden-Button übertragen — ganz ohne Literatur-Bezug; EPUBs behalten ihre Endung. Der Expander erscheint nur, wenn es verlinkte Dokumente gibt.
- **Schriftgröße pro Website und Dokumenttyp** (Artikel, PDF, Code, Markdown)
  gespeichert; der letzte Wert gilt als Default. 5 Sprachen (de, en, it, es, fr)
  direkt im Popup umschaltbar.
- **Code-/Markdown-Links**: sources mit Endung `.js`, `.ts`, `.py`, `.sh`, ...
  landen als formatierter Code im PDF (Zeilennummern, GitHub-artiges
  Syntax-Highlighting, Klassen/Blöcke werden nicht zerteilt, kompakte Ränder
  mit Zeilennummern am Seitenrand); der Dateiname trägt die Endung (z. B.
  `widgets.js.pdf`) und `.md` wird weiter als lesbares Dokument gerendert.
  Die Schriftgröße kommt aus dem Popup-Slider. `.html`-URLs gelten seit
  Runde 30 NICHT mehr als Code — eine Webseite (z. B. tagesschau.de) wird
  immer als lesbares, visuelles PDF gerendert; nur hochgeladene HTML-Dateien
  werden weiterhin als Code formatiert.
- **EPUB-Durchreichung**: `.epub`-Dateien und EPUB-Links werden unverändert
  an das Tablet gesendet — der Geräteimport unterstützt EPUB nativ, eine
  PDF-Umwandlung entfällt.
- **Verbindungs-Gating**: Ohne erreichbaren Server wird nur die Serverliste
  gezeigt — kein Senden-Button, der ins Leere läuft.

### Dateimanager — das reMarkable im Browser
- Ordner-Navigation, Favoriten, Suche und Filter (Zeitraum 30/14/7 Tage mit
  Kalender-Icon, Dateitypen PDF/EPUB/Notebook je Checkbox).
- **Header mit 5px Rand** (runde 29): Sprache und Hinweis-Schalter liegen in Dateimanager und Literatur ganz rechts am Rand — kein Überhang mehr, der Rand ist auf 5px begrenzt.
- **Info- und Vorschau-Button neu sortiert** (runde 29/30): Das Info-Icon sitzt oben rechts neben dem Dateititel (5px Abstand, der Titeltext umfließt es), der Vorschau-Button liegt bei aktiven Vorschaubildern in einem eigenen Element unten rechts auf der Ecke DES BILDES (wie beim Upload/Import); ohne Vorschaubilder sitzt er bündig unter dem Dateityp-Icon.
- **Literatur-Buch-Button** (runde 28/29, je Dokumentzeile): Eintrag vorhanden = weißes Icon mit weißer Umrandung auf brauner Fläche, fehlt = graues Icon mit grauer Umrandung auf weißem Grund — ein Klick öffnet die Literatur-Ansicht mit dem Eintrag zur Datei in einem neuen Tab (`literature.html#doc=<uuid>`); fehlt noch kein Eintrag, wird der Datensatz sofort angelegt und automatisch in den Bearbeiten-Modus geschaltet. Die Details-Ansicht zeigt die Literaturangaben rein informativ an.
- **Import** von PDF, EPUB, RMDoc, JPG/PNG/SVG, Markdown, Text, Code-Dateien
  (JS/TS/PY/SH ... werden als formatiertes PDF mit Zeilennummern umgewandelt,
  HTML ebenfalls als Code) sowie ZIP/TAR-Archiven: Vorschau entsteht
  automatisch, Einträge sind jederzeit ergänz- und entfernbar, ein Klick lädt
  die ganze Liste hoch; Namensoptionen (Datumspräfix, nur einfache Zeichen)
  wie im Export.
- **Export** als PDF oder RMDoc, einzeln oder als ZIP/TAR.GZ mit Ordnerstruktur.
- Inline-PDF-Vorschau, Details-Dialog, Mini-Vorschaubilder in der Dateiliste.

### Literatur — wissenschaftliches Arbeiten (neu in 1.3.0)
Eigene Ansicht `literature.html` (Link im Dateimanager-Header). **Projekte sind
das Zentrum** (runde 30): der Projekte-Tab steht vorn; Quellen und Stile sind
als abgesetzte Verwaltung (kleiner, gedämpfter, hinter einem Trennstrich)
angeordnet und bleiben voll nutzbar.

- **Quellen**: Metadaten-Erkennung über DOI (Crossref), ISBN (Open Library,
  Fallback Google Books) und Website-Meta-Tags (Google Scholar/Highwire,
  Dublin Core, OpenGraph); PDF-Erkennung über DOI-/ISBN-Regex auf Seite 1.
  Nicht erkanntes wird manuell ergänzt; die Rohantwort der API bleibt als
  `raw_json` gespeichert, damit später ohne erneuten Download neu aufgelöst
  werden kann. Jede Quelle ist eine eigene JSON-Datei
  (`literature/sources/<id>.json`, Schrägstriche im DOI werden zu `-`), alle
  Schreibvorgänge laufen atomar (Temp-Datei → ersetzen → aufräumen).
- **Projekte**: Jedes Projekt beginnt mit einem eigenen Titel-Schritt
  (großer Titel-Dialog, Enter = Erstellen); im Projekt steht der Titel als
  Hero mit Kurzinfo-Chips (Sprache, Zitierstil, Kapitelzahl). Dokument-/Bild-
  referenzen per UUID (Inhalte bleiben auf dem Tablet, Status ok / verschoben /
  fehlt wird live geprüft), gemischte Gliederungslisten aus Handschrift,
  Bildern, Zitat-Karten und Unterkapiteln mit Drag & Drop über gemeinsame
  Dropfelder, dezimal-hierarchische Nummerierung, projektweite Aufzählungen
  A)/1), Titelseite, Literaturliste mit alphabetischer oder manueller
  Reihenfolge und Aufzählungs-Labels, Konsistenzcheck (zitiert, aber nicht
  gelistet = Fehler, der den Export blockiert; gelistet, aber nicht zitiert =
  Warnung) sowie Undo/Redo über ein append-only-Änderungsprotokoll
  (`history.jsonl` + Snapshots nach 200 Ops).
- **Export**: Markdown vollständig; PDF mit pdf-lib inkl. Titelseite,
  römisch/arabischer Seitennummerierung, eingebetteten Handschrift-PDFs (live
  vom Gerät geladen) , hochgeladene Bilder und Literaturliste am Ende. „Kapitel hinzufügen“ nutzt die volle Zeilenbreite; alle Einfügen-Buttons (Text, Dokument, Bild, Zitat, Unterkapitel) tragen Texteditor-Icons. Neben den Export-Buttons
  überträgt **„Übertragen“** das Projekt-PDF direkt auf das reMarkable
  (fehlt kein Server, erscheint ein Hinweis statt eines Fehlers).
- **Bilder hochladen**: „Bild einfügen“ akzeptiert auch lokale Dateien (PNG/JPG, automatisch auf 1400px verkleinert); sie erscheinen direkt in der Projektansicht, zählen nicht als fehlende Geräte-Dateien und werden beim PDF-Export mittig eingebettet.
- **Bildquellen-Tab**: Bilder gibt es auf dem reMarkable technisch nicht — sie leben in einer eigenen Bibliothek (Titel + Beschreibung, Thumbnail-Kacheln) und werden in Projekten verlinkt statt kopiert; „Bild einfügen“ wählt aus der Bibliothek oder lädt neu hoch (Uploads landen automatisch in der Bibliothek). Die `unlimitedStorage`-Berechtigung behebt den `kQuotaBytes`-Fehler beim Bild-Hochladen (Data-URLs konnten das 10-MB-Limit von `chrome.storage.local` füllen).
- **Quellen-Editor in Sektionen** (Runde 26/27): Vollversion, Abstract und weitere zugehörige Dokumente (`src.related`) werden getrennt gepflegt und sind aus-/einklappbar — offen nur bei vorhandener Zuweisung; fehlende Dateien sind direkt ersichtlich („fehlt“). Basisdaten stehen offen, Seltenes (Band, Seiten, DOI, ISBN, URL) ist zugeklappt; beim Bearbeiten wird nur der aktuelle Eintrag gezeigt. **Dokument wählen** ist vorgeladen (kein Warten), mit Refresh-Knopf und den zehn letzten Uploads oben. Beim Speichern schreibt der Editor die Literaturdaten inklusive `lit_id` in die Geräte-Metadaten, sodass der Dateimanager den Eintrag direkt öffnen kann. Seit Runde 28 ohne den Abschnitt „Letzte Uploads“ — die Liste ist standardmäßig absteigend nach Änderungsdatum sortiert (frische Uploads stehen automatisch oben); Titel und Pfad stehen je in einer eigenen, abgeschnittenen Zeile (vollständiger Text bei Hover/Berühren), und der Dialog lässt sich auch ohne Auswahl über den Backdrop schließen. Sektionen und Falt-Gruppen zeigen über ihre Outline den Zustand: braun = belegt, grau = leer.
- **Seitenbereiche für Dokumente** (runde 32): Beim Einfügen eines Dokuments in ein Projekt lässt sich im zweiten Dialogschritt ein Seitenbereich (von/bis, leer = ganzes Dokument) wählen — z. B. für Kapitel 1 S. 3–5 eines Dokuments und S. 2 eines anderen. Dieselbe Datei kann mehrfach mit unterschiedlichen Bereichen referenziert werden; der Bereich lässt sich auch später direkt am Item ändern (von/bis-Felder). Vorschau und PDF-/Markdown-Export berücksichtigen den Bereich.
- **Literaturverzeichnis ohne Dubletten**: Im Projekt werden Quellen, die bereits im Verzeichnis stehen, in der Auswahl nicht erneut angeboten — jede Quelle erscheint genau einmal.
- **Löschen mit Schutz**: Quellen und Bildquellen lassen sich nur löschen, wenn sie in keinem Projekt verwendet werden (Hinweis nennt die Zahl; Verweise werden nie automatisch mitgelöscht).
- **Datei-Details sind read-only**: Die Literaturangaben im Detail-Dialog des Dateimanagers zeigen nur noch Informationen (Runde 28) — Bearbeiten und Anlegen passieren in der Literatur-Ansicht, erreichbar über den Buch-Button in der Dateiliste (`literature.html#doc=<uuid>`).
- **Fortschrittsanzeige** (runde 29): Ladebalken mit Klartext, was gerade passiert — Geräte-Dateiliste laden, Quelle anlegen, Export bauen — auch bei Vorgängen, die nicht direkt sichtbar sind.
- **Projekt: Bearbeiten- und Vorschaumodus** (runde 29/31): Umschaltbar in der Gliederung. Die Vorschau blendet unnötige Elemente aus (Eingaben, Plus-Buttons, Drag-Bereiche, Seitenumbruch-Checkbox) und gibt Texte und Dokumente strukturiert untereinander aus. Kapitel sind in beiden Modi über ihre Überschrift ein-/ausklappbar; Dokumente werden inline gerendert — seit Runde 31 ALLE Seiten untereinander im Papier-Stil (weißer Grund als Kontrast, nur für das Dokument). Die Vorschau zeigt wie der Export Titelseite, Gliederung und fertiges Quellenverzeichnis.
- **Export-Fehler behoben** (runde 30): Der PDF-Export brach mit “cannot access pageHasContent before initialization” ab — behoben; Bilder im Export erhalten Bildunterschrift und Quellenangabe unter dem Bild.
- **Offene Punkte vor dem Export** (runde 29): Der Abschnitt „Offene Punkte“ nennt je zitierter Quelle, WELCHE Metadaten fehlen (Titel, Autor:innen, Jahr) und welche Geräte-Dokumente fehlen oder verschoben wurden — mit dem Hinweis, dass der Export trotzdem möglich ist (Platzhalter). Fehlgeschlagene Exporte zeigen die echte Fehlermeldung statt eines generischen Hinweises.
- **Quellenzeilen neu geordnet** (runde 31): Alles liegt im Container der Zeile — oben Titel mit Bearbeiten/Löschen, unten die Zitate im gewählten **Standard-Zitierstil** (In-Text **|** Literaturverzeichnis), dann die Geräte-Box (volle Breite, der **Eintragstitel** steht immer am oberen Rand; seit runde 33 braun mit blassbraunem Grund = Dokument auf dem Tablet, rot = fehlt, gestrichelt = Tablet nicht erreichbar) und ganz unten der klickbare DOI/Link (braun, fett, unterstrichen, mit Öffnen-Pfeil — kein Kopieren). Die Filter (Dateitypen/Sortierung) sind entfallen; die DOI/ISBN/URL-Suche sitzt nur noch ganz oben im Quellen-Editor und füllt dort die Felder. Ohne Serververbindung sagt die Oberfläche, dass Zuweisung und Gegenprüfung gerade nicht möglich sind — Bearbeiten bleibt nutzbar. Beim Bild-Upload werden kleine PNG/JPEG-Dateien **verlustfrei** übernommen (byte-genau, ohne Neukodierung); nur übergroße Bilder werden verkleinert (PNG bleibt PNG mit Transparenz).
- **Standard-Zitierstil wählen** (runde 31): Im Stile-Tab lässt sich ein Profil als Standard aktivieren (Kennzeichnung am Eintrag); Quellenzeilen zeigen ihre Zitate in diesem Stil.
- **Zitate nur aus hinzugefügter Literatur** (runde 33): Der Zitat-Button öffnet statt eines Dropdowns (das auch nicht hinzugefügte Quellen anbot) eine **Suche**, die ausschließlich die Quellen der Projekt-Literaturliste anbietet — maximal 3 Treffer, dargestellt exakt wie im Quellenverzeichnis (Nummer + formatierter Eintrag). Das Quellenverzeichnis selbst bleibt unbegrenzt.
- **Quellenzeilen: Titel zuerst** (runde 33): Quellenzeilen zeigen den **Titel** (nicht Autoren/Jahr) — auch bei über DOI hinzugefügten Einträgen. Die Geräte-Box zeigt Dokumenttitel statt „Auf dem Tablet (1)“; braune Outline + blassbrauner Grund = vorhanden, rot = fehlt (nur rote Boxen öffnen beim Klick „PDF zuweisen“), gestrichelt = offline.
- **Quellen-Editor schlanker** (runde 33): Die Sektion „Weitere Dokumente“ entfällt — Vollversion und Abstract reichen, je genau ein Dokument.
- **Sprachwechsel aktualisiert alles** (runde 33): Im Literatur-Manager lädt ein Sprachwechsel die statischen Texte sofort neu (wie im Dateimanager); auch die Beschriftungen des Hinweis-Schalters folgen.
- **CSP-Fehler behoben** (runde 33): `detectFromHtml` entfernt vor dem Parsen `<script>`-Blöcke und Inline-Event-Handler (`on…=`) aus dem Seiten-HTML — kein „Executing inline event handler violates CSP“ mehr.
- **Beschriftungen dem Hinweis-Schalter unterstellt** (runde 31): Der Hinweis-Schalter blendet auch die Beschriftungen der Inline-Buttons im Projekt (Text, Dokument, Bild, Zitat, Unterkapitel, Undo/Redo, Export) ein und aus — aus bleiben Icons plus Titel/aria-Label für die Barrierefreiheit.
- **Gegenprüfung mit dem Gerät**: Jede Quelle zeigt eine Status-Box, ob ein
  passendes Dokument auf dem reMarkable liegt (Titel-, DOI- und ISBN-Abgleich,
  Umlaute/Diakritika werden normalisiert). Nicht zugeordnet? Der Badge öffnet
  einen Zuweisungs-Dialog mit allen Treffern; im Quellen-Editor lässt sich
  jedem Eintrag gezielt ein Geräte-PDF zuweisen oder die Zuweisung lösen.
- **Kompakte, mobilefreundliche Oberfläche**: engere Gliederungs-Einzüge,
  bekannte Editor-Icons (Bearbeiten, Löschen, Hoch-/Runterladen, Undo/Redo),
  scrollbare Tabs und kompaktere Abstände auf kleinen Bildschirmen.
- **Bilder nur im Projekt** (runde 30): Der eigene „Bildquellen“-Tab entfällt — Bilder werden im Projekt hochgeladen und nur dort gespeichert; sie werden mit dem Projekt exportiert bzw. als eine PDF zusammengefasst. Bilder werden beim Upload verkleinert und als JPEG eingebettet (deutlich weniger Speicher; behebt die „Speicherplatz voll“-Fehler). Jedes Bild hat Titel, Beschreibung und **Quellenangabe** (z. B. „Screenshot von …“, Archivfoto) — gepflegt direkt am Bild im Bearbeiten-Modus, in der Vorschau als Bildunterschrift mit Quellenzeile, im PDF-Export unter dem Bild.
- **Stile**: APA 7, Harvard (Cite Them Right) 13, Chicago 18 (Author-Date),
  MLA 9 und ISO 690 als editierbare Profile (Autor-Jahr-Stile mit
  `et_al`-Schwelle, Seitenpräfix „S."/"p.", Jahr im Text ja/nein und
  Literaturlisten-Layout); eigene Profile sind sprachabhängig vorbelegt
  („u. a."/"und"/„S." auf Deutsch) und bleiben frei überarbeitbar.
- Ein **Hinweis-Schalter** als On/Off-Switch in allen drei Fenstern (Popup-Header, Dateimanager- und Literatur-Kopfzeile) schaltet zwischen ausführlichem Handbuch-Modus und kompaktem Expertenmodus: eingeblendet werden erklärende Hinweise zu Seiten-Export, Literatur-Erkennung, Bildern, Serververwaltung, Suche/Filter und Import-Dialog; die Hinweissprache folgt der eingestellten Oberflächensprache. Der Popup-Header hat einen eigenen Literatur-Button (Buch-Symbol) neben der Dateiverwaltung (Ordner-Symbol statt Emoji); die Literatur-Ansicht durchsucht Quellen über ein Suchfeld und verwaltet Server exakt wie der Dateimanager.

### Server-Verwaltung — bei beiden Ansichten
- Burger-Menü und eingeklapptes Navigationsmenü sitzen mit nur 5px Abstand am linken
  Fensterrand (Dateimanager und Literatur).
- Mehrere Server (Standard `https://10.11.99.1`), Erreichbarkeits-Check mit
  Ampel-Status (grün / pulsierend = verbinde / gelb = Basic-Auth nötig / rot). Alle 30 Sekunden prüft ein stiller Hintergrund-Check alle Server erneut; bei Verbindungsproblemen zeigt der Server die konkrete Ursache an.
- **Basic-Auth-Login inline in der Serverliste** (alternativ der Browser-Dialog);
  die Verwaltungs-Knöpfe — Adresse öffnen und kopieren, entfernen, hinzufügen —
  erscheinen nur im Verwaltungsmodus, also bei geöffnetem Zahnrad.
- Eine gemeinsame Komponente (`assets/js/shared/servers.js`) für Popup und Dateimanager —
  identisches Verhalten ohne doppelten Code.

---

## Systemvoraussetzungen

| Bestandteil | Anforderung |
|---|---|
| Browser | Chrome, Edge oder Brave mit Manifest-V3-Unterstützung; das PDF-Vorschaubild nutzt pdf.js |
| Gerät | reMarkable-Tablet mit erreichbarem REST-Proxy (`/upload`-Endpunkt), alternativ direkt `https://10.11.99.1` |
| Authentifizierung | optional Basic-Auth (Zugangsdaten im Browser gespeichert, `chrome.storage.local`) |
| Internet | keine — außer für das Herunterladen der Bilder der aktuellen Webseite und das Auflösen von DOI/ISBN-Metadaten |

Es werden keine Daten an Dritte gesendet; alles bleibt zwischen Browser und den
selbst konfigurierten Servern.

---

## Installation

1. Repository herunterladen oder klonen:
   `git clone https://github.com/GoldFuchs420/rm-tool.git`
2. `chrome://extensions` öffnen.
3. **Entwicklermodus** rechts oben aktivieren.
4. **Entpackte Erweiterung laden** und den geklonten Ordner auswählen.
5. Popup-Icon anklicken, Serverkonfiguration prüfen (Standard
   `https://10.11.99.1`), ggf. Zugangsdaten hinterlegen — sobald ein Server
   grün ist, erscheinen Senden-Button und Dateimanager (Ablage-Symbol 🗂).

Die Testsuiten laufen ohne Abhängigkeiten direkt mit Node:
`node tests/run.js` (46 Checks) und `node tests/literature.js` (Literatur-
Feature: Modelle, Formatter, History, Export, i18n-Parität); automatisch auch
in CI bei jedem Push/PR.

---

## FAQ

**Funktioniert das ohne extra Software auf dem reMarkable?**
Das Tablet braucht einen kleinen REST-Proxy mit `/upload`-Endpunkt (z. B. von
eines der bekannten Community-Projekte); die Extension spricht simple
HTTP-POSTs. Direkt per USB-Adresse `https://10.11.99.1` geht es ohne Proxy,
sofern die Weboberfläche ergänzt wurde.

**Kann ich mehrere Server parallel nutzen?**
Ja — der Senden-Klick lädt an alle aktuell erreichbaren Server. Der Status
wird je Datei und Server im Status-Expander aufgeschlüsselt.

**Wo landen meine Bilder/Artikel-Namen?**
Bilder heißen nach ihrem Alt-Text, sonst „Bilder von {Seitentitel} – 1, 2, …".
Artikel heißen wie der Seitentitel; `\ : * ? " < > |` werden bereinigt, auf
Wunsch (Import/Export) ä → ae, é → e.

**Warum sehe ich im Popup nur die Serverliste?**
Bis mindestens ein Server als erreichbar geprüft ist, sind Senden und weitere
Bereiche bewusst ausgeblendet — genau so im Dateimanager (dort Dateiliste und
Filter).

**Welche Sprachen gibt es?**
Deutsch, Englisch, Italienisch, Spanisch, Französisch — umschaltbar im Popup
(neben dem Dateimanager-Icon) und im Dateimanager-Header; ein Test stellt sicher,
dass alle Sprachen dieselben Schlüssel und Platzhalter haben.

**Wie wird eine neue Version erzeugt?**
`node tools/bump-version.js [patch|minor|major]` erhöht die Version in
`manifest.json` (ein 1-Zeilen-Diff).

**Welche Bibliotheken sind im Paket?**
pdf-lib, PDF.js, JSZip, pako, marked, tslib (alle `assets/vendor/licenses/`),
dazu Lizenztexte für Bibliotheken, die beim Austausch vorgesehener Komponenten
relevant werden. reMarkables Ark-Design-System, Logo und Schriften stammen aus
der Geräte-Firmware und sind Eigentum der reMarkable AG.

---

## Fazit

reMarkable Toolkit schließt die Lücke zwischen „im Browser lesen" und „auf dem
Tablet weiterhin lesen": der Lesemodus erzeugt Dokumente, die wirklich gut
aussehen statt einer rohen Druckseite, die Dateiverwaltung ersetzt den Umweg
über den Datei-Explorer, und die gemeinsame Serverkomponente hält alle
Zielgeräte an einem Ort. Mit dem Literatur-Feature kommt das Schreiben dazu:
Quellen sammeln, gliedern, zitieren und exportieren — ohne Datenverlust und
ohne dass die Handschrift das Tablet verlassen muss. Der Code ist
weitestgehend `const`/`let`-modern, ohne Build-Schritt und mit zwei
selbstlaufenden Testsuiten gesichert — zum Ausprobieren genügen Ordner laden
und Entwicklermodus.

