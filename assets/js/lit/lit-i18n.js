/*
 * Literatur-Feature, eigene i18n-Tabelle (Anforderungsdokument Abschnitt 16).
 *
 * Bewusst getrennt von assets/js/shared/i18n.js: Die Texte der Literatur-Ansicht
 * folgen der Projektsprache (Hinweise zu Zitierstilen etc.), nicht der
 * Oberflaechensprache des Dateimanagers. t() nimmt daher optional einen
 * Sprach-Override; ohne Override gilt die UI-Sprache.
 *
 * Tabellenformat wie im Rest der Erweiterung: key: [de, en, it, es, fr],
 * Platzhalter {n}, {ids}, {doi} ... in allen Sprachen identisch.
 */
(function () {
  'use strict';
  const R = (window.RMXLit = window.RMXLit || {});

  R.langs = [['de', 'Deutsch'], ['en', 'English'], ['it', 'Italiano'], ['es', 'Español'], ['fr', 'Français']];
  const LANGS = ['de', 'en', 'it', 'es', 'fr'];

  const T = {
    lit_title: ["Literatur", "Literature", "Bibliografia", "Bibliografía", "Bibliographie"],
    tab_images: ["Bildquellen", "Image sources", "Fonti immagine", "Fuentes de imagen", "Sources d'images"],
    tab_sources: [
"Quellen", "Sources", "Fonti", "Fuentes", "Sources"],
    tab_projects: ["Projekte", "Projects", "Progetti", "Proyectos", "Projets"],
    tab_styles: ["Stile", "Styles", "Stili", "Estilos", "Styles"],
    src_add: ["Quelle hinzufügen", "Add source", "Aggiungi fonte", "Añadir fuente", "Ajouter une source"],
    src_search_ph: ["DOI, ISBN oder URL eingeben …", "Enter DOI, ISBN or URL …", "Inserisci DOI, ISBN o URL …", "Introduce DOI, ISBN o URL …", "Saisir DOI, ISBN ou URL …"],
    src_fetch: ["Metadaten laden", "Fetch metadata", "Carica metadati", "Cargar metadatos", "Récupérer les métadonnées"],
    src_manual: ["Manuelle Eingabe", "Manual entry", "Inserimento manuale", "Entrada manual", "Saisie manuelle"],
    src_edit: ["Bearbeiten", "Edit", "Modifica", "Editar", "Modifier"],
    src_delete: ["Löschen", "Delete", "Elimina", "Eliminar", "Supprimer"],
    src_save: ["Speichern", "Save", "Salva", "Guardar", "Enregistrer"],
    src_cancel: ["Abbrechen", "Cancel", "Annulla", "Cancelar", "Annuler"],
    src_empty: ["Noch keine Quellen.", "No sources yet.", "Ancora nessuna fonte.", "Aún no hay fuentes.", "Aucune source pour l'instant."],
    src_count: ["{n} Quellen", "{n} sources", "{n} fonti", "{n} fuentes", "{n} sources"],
    src_type: ["Typ", "Type", "Tipo", "Tipo", "Type"],
    src_title: ["Titel", "Title", "Titolo", "Título", "Titre"],
    src_authors: ["Autor:innen", "Authors", "Autori", "Autores", "Auteurs"],
    src_authors_ph: ["Nachname, Vorname (eine pro Zeile)", "Family, given (one per line)", "Cognome, nome (uno per riga)", "Apellido, nombre (uno por línea)", "Nom, prénom (un par ligne)"],
    src_year: ["Jahr", "Year", "Anno", "Año", "Année"],
    src_container: ["Zeitschrift/Sammelwerk", "Journal/Collection", "Rivista/Raccolta", "Revista/colección", "Revue/recueil"],
    src_publisher: ["Verlag", "Publisher", "Editore", "Editorial", "Éditeur"],
    src_volume: ["Band", "Volume", "Volume", "Volumen", "Volume"],
    src_issue: ["Heft", "Issue", "Fascicolo", "Número", "Fascicule"],
    src_pages: ["Seiten", "Pages", "Pagine", "Páginas", "Pages"],
    src_doi: ["DOI", "DOI", "DOI", "DOI", "DOI"],
    src_isbn: ["ISBN", "ISBN", "ISBN", "ISBN", "ISBN"],
    src_url: ["URL", "URL", "URL", "URL", "URL"],
    src_raw_saved: ["Rohdaten gespeichert — Neu-Auflösen möglich.", "Raw data saved — can be re-resolved.", "Dati grezzi salvati — si possono risolvere di nuovo.", "Datos brutos guardados — se pueden resolver de nuevo.", "Données brutes enregistrées — résolution possible."],
    det_no_match: ["Keine Metadaten erkannt — bitte manuell ergänzen.", "No metadata detected — please fill in manually.", "Nessun metadato rilevato — compilare manualmente.", "No se detectaron metadatos — complételos manualmente.", "Aucune métadonnée détectée — à compléter manuellement."],
    det_fetching: ["Metadaten werden geladen …", "Fetching metadata …", "Caricamento dei metadati …", "Cargando metadatos …", "Récupération des métadonnées …"],
    det_doi_found: ["DOI erkannt: {doi}", "DOI detected: {doi}", "DOI rilevato: {doi}", "DOI detectado: {doi}", "DOI détecté : {doi}"],
    det_isbn_found: ["ISBN erkannt: {isbn}", "ISBN detected: {isbn}", "ISBN rilevato: {isbn}", "ISBN detectado: {isbn}", "ISBN détecté : {isbn}"],
    proj_new: ["Neues Projekt", "New project", "Nuovo progetto", "Nuevo proyecto", "Nouveau projet"],
    proj_open: ["Öffnen", "Open", "Apri", "Abrir", "Ouvrir"],
    proj_delete: ["Projekt löschen", "Delete project", "Elimina progetto", "Eliminar proyecto", "Supprimer le projet"],
    proj_empty: ["Noch keine Projekte.", "No projects yet.", "Ancora nessun progetto.", "Aún no hay proyectos.", "Aucun projet pour l'instant."],
    proj_settings: ["Projekteinstellungen", "Project settings", "Impostazioni progetto", "Ajustes del proyecto", "Paramètres du projet"],
    proj_font: ["Schriftart (generierter Text)", "Font (generated text)", "Carattere (testo generato)", "Fuente (texto generado)", "Police (texte généré)"],
    proj_language: ["Projektsprache", "Project language", "Lingua del progetto", "Idioma del proyecto", "Langue du projet"],
    proj_enum: ["Aufzählungen", "Enumerations", "Elenchi", "Enumeraciones", "Énumérations"],
    proj_enum_letters: ["A) B) C)", "A) B) C)", "A) B) C)", "A) B) C)", "A) B) C)"],
    proj_enum_numbers: ["1) 2) 3)", "1) 2) 3)", "1) 2) 3)", "1) 2) 3)", "1) 2) 3)"],
    proj_titlepage: ["Titelseite", "Title page", "Pagina del titolo", "Página de título", "Page de titre"],
    tp_title: ["Titel", "Title", "Titolo", "Título", "Titre"],
    tp_author: ["Autor:in", "Author", "Autore", "Autor", "Auteur"],
    tp_course: ["Kurs/Studiengang", "Course/Programme", "Corso/Studio", "Curso/Programa", "Cours/Filière"],
    tp_advisor: ["Betreuung", "Supervisor", "Relatore", "Tutor", "Encadrant"],
    tp_date: ["Datum", "Date", "Data", "Fecha", "Date"],
    proj_numbering: ["Seitenzahlen", "Page numbers", "Numeri di pagina", "Números de página", "Numéros de page"],
    num_front: ["Vorspann (Titelseite, Gliederung)", "Front matter (title page, outline)", "Preliminari (titolo, indice)", "Preliminares (portada, índice)", "Pages liminaires (titre, plan)"],
    num_body: ["Fließtext", "Body", "Corpo", "Cuerpo", "Corps"],
    num_roman: ["römisch", "roman", "romano", "romano", "romain"],
    num_arabic: ["arabisch", "arabic", "arabo", "arábigo", "arabe"],
    num_titlepage_visible: ["Titelseite mitzählen", "Count title page", "Contare la pagina del titolo", "Contar la portada", "Compter la page de titre"],
    chap_add: ["Kapitel hinzufügen", "Add chapter", "Aggiungi capitolo", "Añadir capítulo", "Ajouter un chapitre"],
    chap_rename: ["Umbenennen", "Rename", "Rinomina", "Renombrar", "Renommer"],
    chap_delete: ["Kapitel löschen", "Delete chapter", "Elimina capitolo", "Eliminar capítulo", "Supprimer le chapitre"],
    chap_title_ph: ["Kapiteltitel", "Chapter title", "Titolo del capitolo", "Título del capítulo", "Titre du chapitre"],
    item_add_doc: ["Handschrift einfügen", "Insert handwriting", "Inserisci scrittura", "Insertar manuscrito", "Insérer un manuscrit"],
    item_upload_image: ["Bild hochladen", "Upload image", "Carica immagine", "Subir imagen", "Téléverser l'image"],
    img_up_ok: ["Bild eingefügt.", "Image added.", "Immagine inserita.", "Imagen insertada.", "Image insérée."],
    img_up_fail: ["Bild konnte nicht gelesen werden.", "The image could not be read.", "Impossibile leggere l'immagine.", "No se pudo leer la imagen.", "Impossible de lire l'image."],
    hint_sources: ["Quellen sind die Basis für Zitate und die Literaturliste. Jeder Eintrag lässt sich über DOI oder eine Crossref-Suche vervollständigen; der Tablet-Badge zeigt, ob das Dokument auf dem reMarkable liegt, und öffnet bei Klick die Zuweisung.", "Sources are the basis for citations and the bibliography. Each entry can be completed via DOI or a Crossref search; the tablet badge shows whether the document is on the reMarkable and opens the assignment on click.", "Le fonti sono la base per citazioni e bibliografia. Ogni voce si completa via DOI o ricerca Crossref; il badge del tablet mostra se il documento è sul reMarkable e apre l'assegnazione al click.", "Las fuentes son la base de las citas y la bibliografía. Cada entrada se completa vía DOI o búsqueda en Crossref; la insignia de la tablet muestra si el documento está en el reMarkable y abre la asignación al pulsar.", "Les sources sont la base des citations et de la bibliographie. Chaque entrée se complète par DOI ou une recherche Crossref ; le badge tablette montre si le document est sur le reMarkable et ouvre l'attribution au clic."],
    hint_projects: ["Projekte bündeln Kapitel mit Textblöcken, Handschrift-Seiten, Dokumenten, Bildern und Zitaten — inklusive Undo/Redo, Konsistenzprüfung und Export als Markdown oder PDF.", "Projects bundle chapters with text blocks, handwritten pages, documents, images and citations — including undo/redo, consistency checks and export as Markdown or PDF.", "I progetti raggruppano capitoli con blocchi di testo, pagine manoscritte, documenti, immagini e citazioni — con annulla/ripeti, controllo di coerenza ed esportazione in Markdown o PDF.", "Los proyectos agrupan capítulos con bloques de texto, páginas manuscritas, documentos, imágenes y citas — con deshacer/rehacer, control de coherencia y exportación a Markdown o PDF.", "Les projets regroupent des chapitres avec blocs de texte, pages manuscrites, documents, images et citations — avec annuler/rétablir, contrôle de cohérence et export Markdown ou PDF."],
    hint_styles: ["Zitierprofile steuern, wie im Text und in der Literaturliste zitiert wird. Alle fünf Vorlagen (APA 7, Harvard 13, Chicago 18, MLA 9, ISO 690) sind editierbar; eigene Profile bleiben frei überarbeitbar.", "Citation profiles control how in-text citations and the bibliography are formatted. All five templates (APA 7, Harvard 13, Chicago 18, MLA 9, ISO 690) are editable; custom profiles remain freely editable.", "I profili di citazione controllano come vengono formattate citazioni nel testo e bibliografia. Tutti e cinque i modelli (APA 7, Harvard 13, Chicago 18, MLA 9, ISO 690) sono modificabili; i profili personalizzati restano liberamente editabili.", "Los perfiles de citación controlan cómo se formatean las citas en el texto y la bibliografía. Las cinco plantillas (APA 7, Harvard 13, Chicago 18, MLA 9, ISO 690) son editables; los perfiles propios se pueden editar libremente.", "Les profils de citation contrôlent le format des citations dans le texte et de la bibliographie. Les cinq modèles (APA 7, Harvard 13, Chicago 18, MLA 9, ISO 690) sont modifiables ; les profils personnalisés restent librement éditables."],
    hint_export: ["Export erzeugt Markdown oder ein formatiertes PDF mit Titelseite, Gliederung und Literaturliste; „Übertragen“ legt das PDF direkt auf dem reMarkable ab.", "Export produces Markdown or a formatted PDF with title page, outline and bibliography; Transfer saves the PDF directly on the reMarkable.", "L'esportazione produce Markdown o un PDF formattato con frontespizio, indice e bibliografia; Trasferisci salva il PDF direttamente sul reMarkable.", "La exportación genera Markdown o un PDF formateado con portada, índice y bibliografía; Transferir guarda el PDF directamente en el reMarkable.", "L'export produit du Markdown ou un PDF formaté avec page de titre, plan et bibliographie ; Transférer dépose le PDF directement sur le reMarkable."],
    img_add: ["Bild hochladen", "Upload image", "Carica immagine", "Subir imagen", "T\u00e9l\u00e9verser une image"],
    img_empty: ["Noch keine Bildquellen — Bilder liegen nie auf dem reMarkable selbst.", "No image sources yet — images never live on the reMarkable itself.", "Ancora nessuna fonte immagine — le immagini non risiedono mai sul reMarkable.", "Aún no hay fuentes de imagen — las imágenes nunca están en el reMarkable.", "Aucune source d'image pour l'instant — les images ne sont jamais sur le reMarkable."],
    img_title: ["Titel", "Title", "Titolo", "Título", "Titre"],
    img_desc: ["Beschreibung", "Description", "Descrizione", "Descripción", "Description"],
    img_used: ["In {n} Projekt(en) verwendet — bitte zuerst dort entfernen.", "Used in {n} project(s) — remove it there first.", "Usata in {n} progetto/i — rimuovila prima là.", "Usada en {n} proyecto(s) — elimínala primero allí.", "Utilisée dans {n} projet(s) — supprimez-la d'abord là-bas."],
    src_from_device: ["Vom Gerät …", "From device …", "Dal dispositivo …", "Del dispositivo …", "De l'appareil …"],
    imp_mode: ["Vorgehen", "Approach", "Approccio", "Enfoque", "Approche"],
    imp_mode_assign: ["Bestehende Quelle zuordnen", "Assign existing source", "Assegna fonte esistente", "Asignar fuente existente", "Attribuer une source existante"],
    imp_mode_doi: ["Per DOI befüllen", "Fill via DOI", "Compila via DOI", "Rellenar por DOI", "Remplir via DOI"],
    imp_mode_manual: ["Manuell befüllen", "Fill in manually", "Compila manualmente", "Rellenar manualmente", "Remplir manuellement"],
    imp_assign_none: ["Keine passende bestehende Quelle gefunden — DOI oder manuell verwenden.", "No matching existing source found — use DOI or manual entry.", "Nessuna fonte esistente corrispondente — usa DOI o inserimento manuale.", "No se encontró una fuente existente coincidente — usa DOI o entrada manual.", "Aucune source existante correspondante — utilisez DOI ou saisie manuelle."],
    imp_assign_existing: ["Zuordnen", "Assign", "Assegna", "Asignar", "Attribuer"],
    src_used_in: ["In {n} Projekt(en) zitiert — bitte zuerst die Verweise dort entfernen.", "Cited in {n} project(s) — please remove the references there first.", "Citata in {n} progetto/i — rimuovi prima i riferimenti là.", "Citada en {n} proyecto(s) — elimina primero las referencias allí.", "Citée dans {n} projet(s) — supprimez d'abord les références à cet endroit."],
    hint_imports: ["Übernahmen sind Dateien, die aus dem Dateimanager oder dem Popup an die Literatur übergeben wurden. Ergänzen Sie die Angaben (oder lösen Sie einen DOI auf) und fügen Sie den Eintrag den Quellen hinzu.", "Imports are files handed over from the file manager or the popup. Complete the details (or resolve a DOI) and add the entry to your sources.", "Le importazioni sono file consegnati dal gestore file o dal popup. Completa i dati (o risolvi un DOI) e aggiungi la voce alle fonti.", "Las importaciones son archivos entregados desde el gestor de archivos o el popup. Completa los datos (o resuelve un DOI) y añade la entrada a las fuentes.", "Les importations sont des fichiers remis par le gestionnaire de fichiers ou le popup. Complétez les informations (ou résolvez un DOI) et ajoutez l'entrée aux sources."],
    hint_images: ["Bildquellen sind Bilder, die es auf dem reMarkable nicht geben kann (technisch): Sie leben in dieser Bibliothek mit Titel und Beschreibung und werden in Projekten verlinkt — beim PDF-Export eingebettet, beim Einfügen direkt angezeigt.", "Image sources are pictures that cannot live on the reMarkable (technically): they live in this library with a title and description and are linked in projects — embedded in the PDF export, shown inline when inserted.", "Le fonti immagine sono immagini che non possono risiedere sul reMarkable (per motivi tecnici): vivono in questa libreria con titolo e descrizione e sono collegate nei progetti — incorporate nell'esportazione PDF e mostrate al momento dell'inserimento.", "Las fuentes de imagen son imágenes que no pueden estar en el reMarkable (técnicamente): viven en esta biblioteca con título y descripción y se vinculan en los proyectos — incrustadas en la exportación PDF y mostradas al insertarlas.", "Les sources d'images sont des images qui ne peuvent pas résider sur le reMarkable (techniquement) : elles vivent dans cette bibliothèque avec un titre et une description et sont liées dans les projets — intégrées à l'export PDF et affichées lors de l'insertion."],
    hint_assign: ["Der Badge prüft, ob ein passendes Dokument auf dem Tablet liegt (Titel, DOI oder ISBN). Treffer können Sie direkt zuweisen; im Quellen-Editor weisen Sie gezielt ein Geräte-PDF zu.", "The badge checks whether a matching document exists on the tablet (title, DOI or ISBN). You can assign a match directly; the source editor lets you assign a specific device PDF.", "Il badge verifica se sul tablet esiste un documento corrispondente (titolo, DOI o ISBN). Puoi assegnare direttamente un risultato; nell'editor della fonte assegni un PDF specifico del dispositivo.", "La insignia comprueba si hay un documento coincidente en la tablet (título, DOI o ISBN). Puedes asignar un resultado directamente; en el editor de la fuente asignas un PDF concreto del dispositivo.", "Le badge vérifie si un document correspondant existe sur la tablette (titre, DOI ou ISBN). Vous pouvez attribuer directement un résultat ; l'éditeur de source permet d'attribuer un PDF précis de l'appareil."],
    item_add_image: ["Bild einfügen", "Insert image", "Inserisci immagine", "Insertar imagen", "Insérer une image"],
    item_add_citation: ["Zitat einfügen", "Insert citation", "Inserisci citazione", "Insertar cita", "Insérer une citation"],
    item_add_sub: ["Unterkapitel einfügen", "Insert subchapter", "Inserisci sottocapitolo", "Insertar subcapítulo", "Insérer un sous-chapitre"],
    item_before: ["davor", "before", "prima", "antes", "avant"],
    item_after: ["danach", "after", "dopo", "después", "après"],
    item_delete: ["Entfernen", "Remove", "Rimuovi", "Quitar", "Retirer"],
    drop_here: ["Hierher ziehen", "Drop here", "Trascina qui", "Soltar aquí", "Déposer ici"],
    undo: ["Rückgängig", "Undo", "Annulla", "Deshacer", "Annuler"],
    redo: ["Wiederholen", "Redo", "Ripeti", "Rehacer", "Rétablir"],
    status_ok: ["ok", "ok", "ok", "ok", "ok"],
    status_moved: ["verschoben", "moved", "spostato", "movido", "déplacé"],
    status_missing: ["fehlt", "missing", "mancante", "falta", "manquant"],
    quote_ph: ["Zitattext …", "Quote text …", "Testo della citazione …", "Texto de la cita …", "Texte de la citation …"],
    page_ref_ph: ["Seite, z. B. 34 oder 120-125", "Page, e.g. 34 or 120-125", "Pagina, es. 34 o 120-125", "Página, p. ej. 34 o 120-125", "Page, p. ex. 34 ou 120-125"],
    lit_list: ["Literaturliste", "Bibliography", "Bibliografia", "Bibliografía", "Bibliographie"],
    lit_add: ["Hinzufügen", "Add", "Aggiungi", "Añadir", "Ajouter"],
    lit_remove: ["Entfernen", "Remove", "Rimuovi", "Quitar", "Retirer"],
    lit_up: ["nach oben", "up", "su", "arriba", "haut"],
    lit_down: ["nach unten", "down", "giù", "abajo", "bas"],
    lit_manual: ["Manuelle Reihenfolge", "Manual order", "Ordine manuale", "Orden manual", "Ordre manuel"],
    lit_alpha: ["Alphabetisch", "Alphabetical", "Alfabetico", "Alfabético", "Alphabétique"],
    lit_style: ["Zitierstil", "Citation style", "Stile di citazione", "Estilo de cita", "Style de citation"],
    ck_ok: ["Konsistenzprüfung bestanden.", "Consistency check passed.", "Verifica di coerenza superata.", "Verificación de coherencia superada.", "Vérification de cohérence réussie."],
    ck_error_cited: ["Zitiert, aber nicht in der Literaturliste: {ids}", "Cited, but not in the bibliography: {ids}", "Citato, ma non in bibliografia: {ids}", "Citado, pero no en la bibliografía: {ids}", "Cité, mais absent de la bibliographie : {ids}"],
    ck_error_missing: ["Zitierte Quelldatei fehlt: {ids}", "Cited source file is missing: {ids}", "File della fonte citata mancante: {ids}", "Falta el archivo de la fuente citada: {ids}", "Fichier de la source citée manquant : {ids}"],
    ck_warn_listed: ["In der Literaturliste, aber nirgends zitiert: {ids}", "In the bibliography, but never cited: {ids}", "In bibliografia, ma mai citato: {ids}", "En la bibliografía, pero nunca citado: {ids}", "Dans la bibliographie, mais jamais cité : {ids}"],
    ck_warn_doc_missing: ["Referenziertes Dokument fehlt auf dem reMarkable: {ids}", "Referenced document is missing on the reMarkable: {ids}", "Documento referenziato mancante sul reMarkable: {ids}", "Documento referenciado falta en el reMarkable: {ids}", "Document référencé absent du reMarkable : {ids}"],
    ck_warn_doc_moved: ["Referenziertes Dokument wurde verschoben: {ids}", "Referenced document was moved: {ids}", "Documento referenziato spostato: {ids}", "Documento referenciado fue movido: {ids}", "Document référencé a été déplacé : {ids}"],
    export_rm: ["Übertragen", "Send to reMarkable", "Trasferisci", "Enviar", "Transférer"],
    export_rm_ok: ["Auf dem reMarkable gespeichert.", "Saved on the reMarkable.", "Salvato sul reMarkable.", "Guardado en el reMarkable.", "Enregistré sur le reMarkable."],
    lit_no_server: ["Kein Server erreichbar.", "No server reachable.", "Nessun server raggiungibile.", "Ningún servidor accesible.", "Aucun serveur accessible."],
    dev_searching: ["Suche auf dem Tablet …", "Searching the tablet …", "Ricerca sul tablet …", "Buscando en la tablet …", "Recherche sur la tablette …"],
    dev_checking: ["Prüfe Tablet …", "Checking tablet …", "Verifica tablet …", "Comprobando tablet …", "Vérification de la tablette …"],
    src_assign: ["PDF zuweisen", "Assign PDF", "Assegna PDF", "Asignar PDF", "Attribuer le PDF"],
    src_unassign: ["Zuweisung entfernen", "Remove assignment", "Rimuovi assegnazione", "Quitar asignación", "Retirer l'attribution"],
    src_dev_ok: ["Auf dem Tablet", "On the tablet", "Sul tablet", "En la tablet", "Sur la tablette"],
    src_dev_missing: ["Nicht auf dem Tablet", "Not on the tablet", "Non sul tablet", "No está en la tablet", "Absent de la tablette"],
    src_dev_found: ["Auf dem Tablet ({n})", "On the tablet ({n})", "Sul tablet ({n})", "En la tablet ({n})", "Sur la tablette ({n})"],
    abstract_doc: ["Abstract-Dokument", "Abstract document", "Documento abstract", "Documento de abstract", "Document abstrait"],
    src_dev_none: ["Kein passendes Dokument auf dem Tablet.", "No matching document on the tablet.", "Nessun documento corrispondente sul tablet.", "Ningún documento coincidente en la tablet.", "Aucun document correspondant sur la tablette."],
    export_md: ["Markdown exportieren", "Export Markdown", "Esporta Markdown", "Exportar Markdown", "Exporter Markdown"],
    export_pdf: ["PDF exportieren", "Export PDF", "Esporta PDF", "Exportar PDF", "Exporter PDF"],
    export_blocked: ["Export blockiert: Konsistenzfehler beheben.", "Export blocked: fix consistency errors.", "Esportazione bloccata: correggere gli errori di coerenza.", "Exportación bloqueada: corrija los errores de coherencia.", "Export bloqué : corrigez les erreurs de cohérence."],
    export_started: ["Export wird erstellt …", "Building export …", "Creazione dell'esportazione …", "Creando la exportación …", "Création de l'export …"],
    export_done: ["Export abgeschlossen.", "Export finished.", "Esportazione completata.", "Exportación terminada.", "Export terminé."],
    style_new: ["Neues Profil", "New profile", "Nuovo profilo", "Nuevo perfil", "Nouveau profil"],
    style_name: ["Name", "Name", "Nome", "Nombre", "Nom"],
    style_version: ["Version", "Version", "Versione", "Versión", "Version"],
    style_field: ["Feld", "Field", "Campo", "Campo", "Champ"],
    style_value: ["Wert", "Value", "Valore", "Valor", "Valeur"],
    style_save: ["Profil speichern", "Save profile", "Salva profilo", "Guardar perfil", "Enregistrer le profil"],
    style_delete: ["Profil löschen", "Delete profile", "Elimina profilo", "Eliminar perfil", "Supprimer le profil"],
    style_builtin: ["eingebaut", "built-in", "integrato", "integrado", "intégré"],
    style_custom: ["eigen", "custom", "personalizzato", "personalizado", "personnalisé"],
    pool_title: ["Unzugewiesene Elemente", "Unassigned items", "Elementi non assegnati", "Elementos sin asignar", "Éléments non assignés"],
    pool_empty: ["Keine unzugewiesenen Elemente.", "No unassigned items.", "Nessun elemento non assegnato.", "No hay elementos sin asignar.", "Aucun élément non assigné."],
    pick_doc: ["Dokument wählen", "Pick document", "Scegli documento", "Elegir documento", "Choisir un document"],
    pick_none: ["Keine Dokumente gefunden.", "No documents found.", "Nessun documento trovato.", "No se encontraron documentos.", "Aucun document trouvé."],
    hints_label: ["Hinweise", "Hints", "Suggerimenti", "Sugerencias", "Astuces"],
    confirm_delete: ["Wirklich löschen?", "Really delete?", "Eliminare davvero?", "¿Eliminar de verdad?", "Supprimer vraiment ?"],
    project_saved: ["Projekt gespeichert.", "Project saved.", "Progetto salvato.", "Proyecto guardado.", "Projet enregistré."],
    source_saved: ["Quelle gespeichert.", "Source saved.", "Fonte salvata.", "Fuente guardada.", "Source enregistrée."],
    style_saved: ["Profil gespeichert.", "Profile saved.", "Profilo salvato.", "Perfil guardado.", "Profil enregistré."],
    search: ["Suche", "Search", "Ricerca", "Buscar", "Recherche"],
    search_ph: ["Quellen durchsuchen …", "Search sources …", "Cerca fonti …", "Buscar fuentes …", "Rechercher des sources …"],
    no_results: ["Keine Treffer.", "No results.", "Nessun risultato.", "Sin resultados.", "Aucun résultat."],
    src_filter_type: ["Typ", "Type", "Tipo", "Tipo", "Type"],
    src_type_all: ["Alle Typen", "All types", "Tutti i tipi", "Todos los tipos", "Tous les types"],
    src_type_article: ["Artikel", "Articles", "Articoli", "Artículos", "Articles"],
    src_type_book: ["Bücher", "Books", "Libri", "Libros", "Livres"],
    src_filter_sort: ["Sortierung", "Sort", "Ordinamento", "Orden", "Tri"],
    src_sort_added: ["Zuletzt hinzugefügt", "Recently added", "Aggiunti di recente", "Añadidos recientemente", "Ajoutés récemment"],
    src_sort_year_desc: ["Neueste zuerst", "Newest first", "Più recenti prima", "Más recientes primero", "Plus récents d\u2019abord"],
    src_sort_year_asc: ["Älteste zuerst", "Oldest first", "Più vecchi prima", "Más antiguos primero", "Plus anciens d\u2019abord"],
    src_sort_title: ["Titel A–Z", "Title A–Z", "Titolo A–Z", "Título A–Z", "Titre A–Z"],
    src_suggest_searching: ["Suche in Crossref …", "Searching Crossref …", "Ricerca in Crossref …", "Buscando en Crossref …", "Recherche dans Crossref …"],
    item_add_text: ["Text", "Text", "Testo", "Texto", "Texte"],
    chap_page_break: ["Seitenumbruch davor", "Page break before", "Interruzione di pagina prima", "Salto de página antes", "Saut de page avant"],
    text_ph: ["Text schreiben … (Absätze mit Leerzeile trennen)", "Write text … (separate paragraphs with a blank line)", "Scrivi testo … (paragrafi separati da riga vuota)", "Escribe texto … (separa párrafos con línea en blanco)", "Rédiger le texte … (paragraphes séparés par une ligne vide)"],
    toc_title: ["Gliederung", "Table of Contents", "Indice", "Índice", "Table des matières"],
    imp_title: ["Übernommen aus dem Dateimanager", "Transferred from the file manager", "Trasferiti dal gestore file", "Transferidos del gestor de archivos", "Transférés depuis le gestionnaire de fichiers"],
    imp_add: ["Zu Quellen hinzufügen", "Add to sources", "Aggiungi alle fonti", "Añadir a las fuentes", "Ajouter aux sources"],
    imp_meta_title: ["Metadaten prüfen", "Check the metadata", "Verifica i metadati", "Comprobar los metadatos", "Vérifier les métadonnées"],
    imp_resolve: ["DOI auflösen", "Resolve DOI", "Risolvi DOI", "Resolver DOI", "Résoudre le DOI"],
    imp_search_cr: ["In Crossref suchen", "Search Crossref", "Cerca in Crossref", "Buscar en Crossref", "Chercher dans Crossref"],
    imp_later: ["Später", "Later", "Più tardi", "Más tarde", "Plus tard"],
    imp_saved: ["Quelle gespeichert.", "Source saved.", "Fonte salvata.", "Fuente guardada.", "Source enregistrée."],
    imp_no_meta: ["Bitte Titel oder DOI angeben.", "Please provide a title or DOI.", "Indica un titolo o un DOI.", "Indica un título o un DOI.", "Indique un titre ou un DOI."],
    imp_linked: ["Datei:", "File:", "File:", "Archivo:", "Fichier :"],
    back_files: ["Zurück zum Dateimanager", "Back to file manager", "Torna al gestore file", "Volver al gestor de archivos", "Retour au gestionnaire de fichiers"],
    hint_title: ["Jedes Projekt beginnt mit dem Titel — den kannst du später jederzeit ändern.", "Every project starts with its title — you can change it later at any time.", "Ogni progetto inizia con il titolo — potrai modificarlo in qualsiasi momento.", "Cada proyecto empieza con el título — podrás cambiarlo en cualquier momento.", "Chaque projet commence par le titre — modifiable à tout moment."],
    proj_title: ["Titel des Projekts", "Project title", "Titolo del progetto", "Título del proyecto", "Titre du projet"],
    hint_outline: ["Gliederung: Kapitel im Feld oben anlegen, mit den +-Buttons Abschnitte, Dokumente, Bilder und Zitate einfügen, per Drag & Drop umordnen.", "Outline: create chapters in the field above, use the + buttons to add sections, documents, images and citations, reorder by drag & drop.", "Struttura: crea i capitoli nel campo qui sopra, aggiungi sezioni, documenti, immagini e citazioni con i pulsanti +, riordina con il trascinamento.", "Esquema: crea capítulos en el campo de arriba, añade secciones, documentos, imágenes y citas con los botones +, reordena arrastrando.", "Plan : créez les chapitres dans le champ ci-dessus, ajoutez sections, documents, images et citations avec les boutons +, réorganisez par glisser-déposer."],
    hint_docs: ["Dokumente und Bilder kommen direkt von deinem reMarkable: mit „+ Dokument“ bzw. „+ Bild“ den Tablet-Ordner öffnen und auswählen — verknüpft, nicht kopiert.", "Documents and images come straight from your reMarkable: open the tablet folder with “+ Document” or “+ Image” and pick one — linked, not copied.", "Documenti e immagini arrivano direttamente dal tuo reMarkable: apri la cartella del tablet con “+ Documento” o “+ Immagine” e scegli — collegato, non copiato.", "Los documentos e imágenes vienen directamente de tu reMarkable: abre la carpeta del tablet con «+ Documento» o «+ Imagen» y elige — vinculado, no copiado.", "Documents et images viennent directement de votre reMarkable : ouvrez le dossier de la tablette avec « + Document » ou « + Image » et choisissez — lié, pas copié."],
    pick_sub: ["Dokumente aus den Ordnern deines reMarkable.", "Documents from your reMarkable folders.", "Documenti dalle cartelle del tuo reMarkable.", "Documentos de las carpetas de tu reMarkable.", "Documents des dossiers de votre reMarkable."]
  };

  let currentLang = null;

  function detectLang() {
    if (currentLang) return currentLang;
    /* App-Sprache hat Vorrang (RMX.lang wird vom Sprachwechsel im Header gesetzt). */
    const rmx = window.RMX;
    if (rmx && rmx.lang && LANGS.indexOf(rmx.lang) >= 0) { currentLang = rmx.lang; return currentLang; }
    try {
      const qs = new URLSearchParams((window.location || {}).search || '').get('lang');
      if (qs && LANGS.indexOf(qs) >= 0) { currentLang = qs; return currentLang; }
      const saved = (window.localStorage || {}).getItem;
      if (saved) {
        const v = window.localStorage.getItem('rmx.lang');
        if (v && LANGS.indexOf(v) >= 0) { currentLang = v; return currentLang; }
      }
    } catch (e) { /* localStorage kann fehlen (Tests) */ }
    const nav = ((typeof navigator !== 'undefined' && navigator.language) || 'de').slice(0, 2);
    currentLang = LANGS.indexOf(nav) >= 0 ? nav : 'de';
    return currentLang;
  }

  function setLang(lang) {
    if (LANGS.indexOf(lang) >= 0) currentLang = lang;
    return currentLang;
  }

  /**
   * Uebersetzung holen. vars: { name: wert } fuer {name}-Platzhalter.
   * langOverride: Projektsprache fuer Hinweise (Abschnitt 16), sonst UI-Sprache.
   */
  function t(key, vars, langOverride) {
    const row = T[key];
    if (!row) return key;
    const lang = langOverride && LANGS.indexOf(langOverride) >= 0 ? langOverride : detectLang();
    let out = row[LANGS.indexOf(lang)] || row[0];
    Object.keys(vars || {}).forEach(function (k) {
      out = out.split('{' + k + '}').join(String(vars[k]));
    });
    return out;
  }

  const RMXLitT = (window.RMXLitT = window.RMXLitT || {});
  RMXLitT.t = t;
  RMXLitT.setLang = setLang;
  RMXLitT.detectLang = detectLang;
  RMXLitT.LANGS = LANGS;
  RMXLitT.table = T;
  RMXLitT.langs = R.langs;
})();

