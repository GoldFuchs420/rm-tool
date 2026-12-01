# reMarkable Toolkit

[![tests](https://github.com/GoldFuchs420/rm-tool/actions/workflows/tests.yml/badge.svg)](https://github.com/GoldFuchs420/rm-tool/actions/workflows/tests.yml)

**reMarkable Toolkit** ist eine Chrome-Erweiterung (Manifest V3), die Web-Artikel
im Lesemodus und Bilder einer Webseite als sauber formatierte PDFs direkt an ein
reMarkable-Tablet sendet — plus eine vollwertige Dateiverwaltung für das Gerät,
in der Optik von reMarkables eigenem Ark-Design.

---

## Funktionen

### Popup — senden mit einem Klick
- **Artikel als PDF im Lesemodus**: Werbung, Navigation und Sidebars werden
  entfernt; echtes Kapitel-Umbrechen (keine Überschrift allein am Seitenende),
  Aufzählungen, Zitate, Fußzeile mit Quelle und Bild-Umfluss inkl. Orphan-Schutz.
- **Bilder sammeln**: Alle echten Bilder der Seite (keine Werbe-/Schmuckbilder)
  als durchscrollbarer Streifen — zusammenhängend als ein PDF oder, per Schalter
  „Ein Bild pro PDF", als Einzeldateien. Bildnamen aus dem Alt-Text, sonst
  „Bilder von {Titel} – n". Minimalbreiten-Slider filtert Icons und Zierbilder.
- **Zitieren reist mit**: Wird eine wissenschaftliche Quelle erkannt und „Literature & Citation“ ausgewählt (Expander geöffnet), heißt der Senden-Button „Senden & Zitieren“ — gesendet wird ausschließlich über diesen einen Button. Ist der Expander nicht ausgewählt, wird nichts angelegt und der Badge bleibt leer. Das Seiten-PDF dient automatisch als Vollversion, wenn kein eigener Slot gewählt wurde.
- **Kombinierbar**: Webseite und Bilder gehen mit einem Klick gemeinsam an alle
  erreichbaren Server; der Status-Expander zeigt je Datei ✓/✗ je Server. Die
  Expander erscheinen nur, wenn es etwas zu tun gibt: „Literature & Citation“
  nur bei wissenschaftlichen Quellen, „Bilder“ nur bei gefundenen Bildern.
- **PDF/EPUB-Auswahl bei Literatur**: Bietet die Seite mehrere Dokumente an,
  erscheint eine Auswahl (Standard: `citation_pdf_url`); ein einzelnes
  Dokument wird direkt übernommen. Sieht die Seite nach Paywall/Vollversion
  aus (Kaufen/Abonnieren/Einloggen-Hinweise), gibt es einen dezenten Hinweis
  statt eines unsichtbaren Fehlschlags; EPUBs behalten ihre Endung. Runde 25: **Vollversion** und **Abstract** sind zwei Dropdown-Slots — eindeutig erkennbare Downloads (z. B. `citation_pdf_url`, Abstract-Link) werden automatisch vorgeschlagen, bei Unsicherheit wählt der Nutzer (oder lädt über „Datei von diesem Gerät …“ eine PDF/EPUB hoch). Gesendet wird alles gemeinsam über den Senden-Button; danach ermittelt die Erweiterung die UUID jedes Dokuments auf dem Tablet und speichert die Quelle **direkt in der Literatur-Ansicht** (kein Zwischen-Pool). Existiert bereits ähnliche Literatur (gleicher DOI oder ähnlicher Titel), meldet das Popup das und ergänzt nur fehlende Angaben in der bestehenden Quelle — oder legt auf Wunsch trotzdem neu an. Die beiden Geräte-Dokumente bleiben so lange bestehen, bis die Zuordnung im Quellen-Editor gelöst wird.
- **Schriftgröße pro Website und Dokumenttyp** (Artikel, PDF, Code, Markdown)
  gespeichert; der letzte Wert gilt als Default. 5 Sprachen (de, en, it, es, fr)
  direkt im Popup umschaltbar.
- **Code-/Markdown-Links**: sources mit Endung `.js`, `.ts`, `.py`, `.sh`, ...
  oder `.html` landen als formatierter Code im PDF (Zeilennummern,
  GitHub-artiges Syntax-Highlighting, Klassen/Blöcke werden nicht zerteilt,
  kompakte Ränder mit Zeilennummern am Seitenrand); der Dateiname trägt die
  Endung (z. B. `widgets.js.pdf`) und `.md` wird weiter als lesbares Dokument
  gerendert. Die Schriftgröße kommt aus dem Popup-Slider.
- **EPUB-Durchreichung**: `.epub`-Dateien und EPUB-Links werden unverändert
  an das Tablet gesendet — der Geräteimport unterstützt EPUB nativ, eine
  PDF-Umwandlung entfällt.
- **Verbindungs-Gating**: Ohne erreichbaren Server wird nur die Serverliste
  gezeigt — kein Senden-Button, der ins Leere läuft.

### Dateimanager — das reMarkable im Browser
- Ordner-Navigation, Favoriten, Suche und Filter (Zeitraum 30/14/7 Tage mit
  Kalender-Icon, Dateitypen PDF/EPUB/Notebook je Checkbox).
- **Zu Quellen** (Literatur-Button in der Auswahlleiste): bei genau einem markierten Dokument öffnet die Literatur-Ansicht in einem neuen Tab (`literature.html#doc=<uuid>`) — bestehende Quelle wird inline geladen, sonst neu mit hinterlegter Geräte-UUID („Insert“).
- **Import** von PDF, EPUB, RMDoc, JPG/PNG/SVG, Markdown, Text, Code-Dateien
  (JS/TS/PY/SH ... werden als formatiertes PDF mit Zeilennummern umgewandelt,
  HTML ebenfalls als Code) sowie ZIP/TAR-Archiven: Vorschau entsteht
  automatisch, Einträge sind jederzeit ergänz- und entfernbar, ein Klick lädt
  die ganze Liste hoch; Namensoptionen (Datumspräfix, nur einfache Zeichen)
  wie im Export.
- **Export** als PDF oder RMDoc, einzeln oder als ZIP/TAR.GZ mit Ordnerstruktur.
- Inline-PDF-Vorschau, Details-Dialog, Mini-Vorschaubilder in der Dateiliste.

### Literatur — wissenschaftliches Arbeiten (neu in 1.3.0)
Eigene Ansicht `literature.html` (Link im Dateimanager-Header) mit drei Tabs:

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
- **Quellen-Editor in Sektionen** (Runde 26): Vollversion, Abstract und weitere zugehörige Dokumente (`src.related`) werden getrennt gepflegt; fehlende Dateien sind in jeder Sektion direkt ersichtlich („fehlt“ hinter dem Namen). **Letzte Uploads**: die 10 zuletzt geänderten Tablet-Dokumente als Quick-Zuweisung (Vollversion / Abstract / weiteres Dokument) — und der Dokument-Wahldialog hat ein kompaktes Suchfeld. Der frühere Übernahme-Pool („Imports“-Warteschlange) ist entfallen; Dateimanager und Popup schreiben die Quelle direkt.
- **Literaturverzeichnis ohne Dubletten**: Im Projekt werden Quellen, die bereits im Verzeichnis stehen, in der Auswahl nicht erneut angeboten — jede Quelle erscheint genau einmal.
- **Löschen mit Schutz**: Quellen und Bildquellen lassen sich nur löschen, wenn sie in keinem Projekt verwendet werden (Hinweis nennt die Zahl; Verweise werden nie automatisch mitgelöscht).
- **Datei-Details sind read-only**: Die Literaturangaben im Detail-Dialog des Dateimanagers zeigen nur noch Informationen; „In Literatur bearbeiten“ bzw. „Als wissenschaftliche Quelle hinzufügen“ öffnet die Literatur-Ansicht mit dem Dokument (`literature.html#doc=<uuid>`).
- **Gegenprüfung mit dem Gerät**: Jede Quelle zeigt einen Status-Badge, ob ein
  passendes Dokument auf dem reMarkable liegt (Titel-, DOI- und ISBN-Abgleich,
  Umlaute/Diakritika werden normalisiert). Nicht zugeordnet? Der Badge öffnet
  einen Zuweisungs-Dialog mit allen Treffern; im Quellen-Editor lässt sich
  jedem Eintrag gezielt ein Geräte-PDF zuweisen oder die Zuweisung lösen.
- **Kompakte, mobilefreundliche Oberfläche**: engere Gliederungs-Einzüge,
  bekannte Editor-Icons (Bearbeiten, Löschen, Hoch-/Runterladen, Undo/Redo),
  scrollbare Tabs und kompaktere Abstände auf kleinen Bildschirmen.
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
  Ampel-Status (grün / pulsierend = verbinde / gelb = Basic-Auth nötig / rot). Alle 30 Sekunden prüft ein stiller Hintergrund-Check alle Server erneut; unter der Liste steht „Zuletzt geprüft“ mit Uhrzeit, bei Verbindungsproblemen die konkrete Ursache je Server.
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

