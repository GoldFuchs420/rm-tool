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
    img_up_quota: ["Speicherplatz voll: das Bild wurde nicht gespeichert. Bitte vorhandene Bilder l\u00f6schen oder kleinere Dateien verwenden.", "Storage is full: the image was not saved. Please delete existing images or use smaller files.", "Spazio esaurito: l\u2019immagine non \u00e8 stata salvata. Elimina le immagini esistenti o usa file pi\u00f9 piccoli.", "Almacenamiento lleno: la imagen no se guard\u00f3. Elimina im\u00e1genes existentes o usa archivos m\u00e1s peque\u00f1os.", "Stockage plein : l\u2019image n\u2019a pas \u00e9t\u00e9 enregistr\u00e9e. Supprimez des images existantes ou utilisez des fichiers plus petits."],
    hint_sources: ["Quellen sind die Basis für Zitate und die Literaturliste. Jeder Eintrag lässt sich über DOI oder eine Crossref-Suche vervollständigen; der Tablet-Badge zeigt, ob das Dokument auf dem reMarkable liegt, und öffnet bei Klick die Zuweisung.", "Sources are the basis for citations and the bibliography. Each entry can be completed via DOI or a Crossref search; the tablet badge shows whether the document is on the reMarkable and opens the assignment on click.", "Le fonti sono la base per citazioni e bibliografia. Ogni voce si completa via DOI o ricerca Crossref; il badge del tablet mostra se il documento è sul reMarkable e apre l'assegnazione al click.", "Las fuentes son la base de las citas y la bibliografía. Cada entrada se completa vía DOI o búsqueda en Crossref; la insignia de la tablet muestra si el documento está en el reMarkable y abre la asignación al pulsar.", "Les sources sont la base des citations et de la bibliographie. Chaque entrée se complète par DOI ou une recherche Crossref ; le badge tablette montre si le document est sur le reMarkable et ouvre l'attribution au clic."],
    hint_projects: ["Projekte bündeln Kapitel mit Textblöcken, Handschrift-Seiten, Dokumenten, Bildern und Zitaten — inklusive Undo/Redo, Konsistenzprüfung und Export als Markdown oder PDF.", "Projects bundle chapters with text blocks, handwritten pages, documents, images and citations — including undo/redo, consistency checks and export as Markdown or PDF.", "I progetti raggruppano capitoli con blocchi di testo, pagine manoscritte, documenti, immagini e citazioni — con annulla/ripeti, controllo di coerenza ed esportazione in Markdown o PDF.", "Los proyectos agrupan capítulos con bloques de texto, páginas manuscritas, documentos, imágenes y citas — con deshacer/rehacer, control de coherencia y exportación a Markdown o PDF.", "Les projets regroupent des chapitres avec blocs de texte, pages manuscrites, documents, images et citations — avec annuler/rétablir, contrôle de cohérence et export Markdown ou PDF."],
    hint_styles: ["Zitierprofile steuern, wie im Text und in der Literaturliste zitiert wird. Alle fünf Vorlagen (APA 7, Harvard 13, Chicago 18, MLA 9, ISO 690) sind editierbar; eigene Profile bleiben frei überarbeitbar.", "Citation profiles control how in-text citations and the bibliography are formatted. All five templates (APA 7, Harvard 13, Chicago 18, MLA 9, ISO 690) are editable; custom profiles remain freely editable.", "I profili di citazione controllano come vengono formattate citazioni nel testo e bibliografia. Tutti e cinque i modelli (APA 7, Harvard 13, Chicago 18, MLA 9, ISO 690) sono modificabili; i profili personalizzati restano liberamente editabili.", "Los perfiles de citación controlan cómo se formatean las citas en el texto y la bibliografía. Las cinco plantillas (APA 7, Harvard 13, Chicago 18, MLA 9, ISO 690) son editables; los perfiles propios se pueden editar libremente.", "Les profils de citation contrôlent le format des citations dans le texte et de la bibliographie. Les cinq modèles (APA 7, Harvard 13, Chicago 18, MLA 9, ISO 690) sont modifiables ; les profils personnalisés restent librement éditables."],
    hint_export: ["Export erzeugt Markdown oder ein formatiertes PDF mit Titelseite, Gliederung und Literaturliste; „Übertragen“ legt das PDF direkt auf dem reMarkable ab.", "Export produces Markdown or a formatted PDF with title page, outline and bibliography; Transfer saves the PDF directly on the reMarkable.", "L'esportazione produce Markdown o un PDF formattato con frontespizio, indice e bibliografia; Trasferisci salva il PDF direttamente sul reMarkable.", "La exportación genera Markdown o un PDF formateado con portada, índice y bibliografía; Transferir guarda el PDF directamente en el reMarkable.", "L'export produit du Markdown ou un PDF formaté avec page de titre, plan et bibliographie ; Transférer dépose le PDF directement sur le reMarkable."],
    img_title: ["Titel", "Title", "Titolo", "Título", "Titre"],
    img_desc: ["Beschreibung", "Description", "Descrizione", "Descripción", "Description"],
    img_source: ["Quellenangabe", "Source attribution", "Fonte", "Fuente", "Source"],
    img_src_line: ["Quelle: {src}", "Source: {src}", "Fonte: {src}", "Fuente: {src}", "Source : {src}"],
    src_from_device: ["Vom Gerät …", "From device …", "Dal dispositivo …", "Del dispositivo …", "De l'appareil …"],
    src_used_in: ["In {n} Projekt(en) zitiert — bitte zuerst die Verweise dort entfernen.", "Cited in {n} project(s) — please remove the references there first.", "Citata in {n} progetto/i — rimuovi prima i riferimenti là.", "Citada en {n} proyecto(s) — elimina primero las referencias allí.", "Citée dans {n} projet(s) — supprimez d'abord les références à cet endroit."],
    src_pick_doc: ["Dokument wählen …", "Pick document …", "Scegli documento …", "Elegir documento …", "Choisir un document …"],
    pick_search: ["Suchen (Name oder Ordner) …", "Search (name or folder) …", "Cerca (nome o cartella) …", "Buscar (nombre o carpeta) …", "Rechercher (nom ou dossier) …"],
    sec_basic: ["Basisdaten", "Basic details", "Dati di base", "Datos básicos", "Données de base"],
    sec_details: ["Weitere Angaben", "Further details", "Altri dati", "Otros datos", "Autres données"],
    pick_refresh: ["Liste neu laden", "Reload list", "Ricarica elenco", "Recargar lista", "Recharger la liste"],
    sec_full: ["Vollversion", "Full version", "Versione completa", "Versión completa", "Version intégrale"],
    sec_abstract: ["Abstract", "Abstract", "Abstract", "Resumen", "Résumé"],
    lit_all_added: ["Alle Quellen sind im Verzeichnis enthalten.", "All sources are already in the list.", "Tutte le fonti sono già nell’elenco.", "Todas las fuentes ya están en la lista.", "Toutes les sources figurent déjà dans la liste."],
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
    page_from: ["Seite von", "Page from", "Pagina da", "Página desde", "Page de"],
    page_to: ["Seite bis", "Page to", "Pagina a", "Página hasta", "Page à"],
    item_move_up: ["Element nach oben", "Move item up", "Sposta elemento in su", "Mover elemento arriba", "Déplacer l'élément vers le haut"],
    item_move_down: ["Element nach unten", "Move item down", "Sposta elemento in giù", "Mover elemento abajo", "Déplacer l'élément vers le bas"],
    cite_style: ["Darstellung", "Style", "Stile", "Estilo", "Style"],
    cite_style_inline: ["Inline im Text", "Inline in text", "Inline nel testo", "En línea en el texto", "Dans le texte"],
    cite_style_center: ["Zentriert", "Centered", "Centrato", "Centrado", "Centré"],
    cite_style_box: ["Box", "Box", "Riquadro", "Cuadro", "Encadré"],
    embed_mode: ["Einbetten als", "Embed as", "Incorpora come", "Insertar como", "Insérer comme"],
    embed_pdf: ["Ganze PDF-Seiten", "Full PDF pages", "Pagine PDF intere", "Páginas PDF completas", "Pages PDF entières"],
    embed_image: ["Bild (300 dpi)", "Image (300 dpi)", "Immagine (300 dpi)", "Imagen (300 ppp)", "Image (300 ppp)"],
    embed_rotate: ["Drehung", "Rotation", "Rotazione", "Rotación", "Rotation"],
    embed_width: ["Breite (0-1)", "Width (0-1)", "Larghezza (0-1)", "Ancho (0-1)", "Largeur (0-1)"],
    embed_height: ["Höhe (0-1)", "Height (0-1)", "Altezza (0-1)", "Alto (0-1)", "Hauteur (0-1)"],
    crop_open: ["Ausschnitt wählen", "Select snippet", "Scegli ritaglio", "Elegir recorte", "Choisir un extrait"],
    crop_title: ["Zuschneiden & drehen", "Crop & rotate", "Ritaglia e ruota", "Recortar y rotar", "Rogner et faire pivoter"],
    crop_hint: ["Rahmen ziehen oder verschieben, an Ecken und Kanten ziehen, um 90° drehen. Übernommen wird der Ausschnitt als Bild (300 dpi bzw. Bildauflösung); die Größe im Projekt stellst du wie bisher über Breite/Höhe bzw. Bildbreite ein.", "Drag or move the frame, pull corners and edges, rotate in 90° steps. The snippet is embedded as an image (300 dpi or image resolution); size it in the project via width/height or image width as before.", "Trascina o sposta la cornice, tira angoli e bordi, ruota a passi di 90°. Il ritaglio viene incorporato come immagine (300 dpi o risoluzione dell'immagine); le dimensioni si impostano come prima tramite larghezza/altezza.", "Arrastra o mueve el marco, tira de esquinas y bordes, rota en pasos de 90°. El recorte se incrusta como imagen (300 ppp o resolución de la imagen); el tamaño se ajusta como antes mediante ancho/alto.", "Déplacez le cadre, tirez les coins et bords, pivotez par pas de 90°. L'extrait est intégré comme image (300 dpi ou résolution de l'image) ; la taille se règle comme auparavant via largeur/hauteur."],
    crop_rotate: ["Drehen", "Rotate", "Ruota", "Rotar", "Pivoter"],
    crop_reset: ["Zurücksetzen", "Reset", "Azzera", "Restablecer", "Réinitialiser"],
    crop_done: ["Übernehmen", "Apply", "Applica", "Aplicar", "Appliquer"],
    crop_result: ["Ergebnis", "Result", "Risultato", "Resultado", "Résultat"],
    crop_badge: ["Ausschnitt aktiv", "Snippet active", "Ritaglio attivo", "Recorte activo", "Extrait actif"],
    img_align: ["Bündigkeit", "Alignment", "Allineamento", "Alineación", "Alignement"],
    img_align_left: ["links", "left", "sinistra", "izquierda", "à gauche"],
    img_align_center: ["mittig", "center", "centrato", "centrado", "centré"],
    img_align_right: ["rechts", "right", "destra", "derecha", "à droite"],
    img_width: ["Bildbreite (%)", "Image width (%)", "Larghezza immagine (%)", "Ancho de imagen (%)", "Largeur de l'image (%)"],
    crop_scope: ["Gültig für", "Applies to", "Si applica a", "Se aplica a", "S'applique à"],
    scope_all: ["Alle Seiten", "All pages", "Tutte le pagine", "Todas las páginas", "Toutes les pages"],
    scope_page: ["Nur diese Seite", "Only this page", "Solo questa pagina", "Solo esta página", "Seulement cette page"],
    crop_rot_left: ["Um 90° nach links drehen", "Rotate 90° left", "Ruota di 90° a sinistra", "Rotar 90° a la izquierda", "Pivoter de 90° à gauche"],
    crop_rot_right: ["Um 90° nach rechts drehen", "Rotate 90° right", "Ruota di 90° a destra", "Rotar 90° a la derecha", "Pivoter de 90° à droite"],
    crop_reset_item: ["Ausschnitt zurücksetzen", "Reset snippet", "Azzera il ritaglio", "Restablecer el recorte", "Réinitialiser l'extrait"],
    embed_dim_hint: ["1 = Dokumentbreite/-höhe maximal, Proportionen bleiben erhalten", "1 = full document width/height, proportions kept", "1 = larghezza/altezza massima del documento, proporzioni mantenute", "1 = ancho/alto máximo del documento, se mantienen las proporciones", "1 = largeur/hauteur max. du document, proportions conservées"],
    style_search_ph: ["Stile durchsuchen …", "Search styles …", "Cerca stili …", "Buscar estilos …", "Rechercher des styles …"],
    style_none: ["Keine Stile gefunden.", "No styles found.", "Nessuno stile trovato.", "No se encontraron estilos.", "Aucun style trouvé."],
    style_need_name: ["Bitte einen Namen angeben.", "Please enter a name.", "Inserisci un nome.", "Introduce un nombre.", "Veuillez saisir un nom."],
    style_dupe: ["Es gibt bereits einen Stil mit diesem Namen.", "A style with this name already exists.", "Esiste già uno stile con questo nome.", "Ya existe un estilo con este nombre.", "Un style portant ce nom existe déjà."],
    style_save_fail: ["Speichern fehlgeschlagen: {msg}", "Saving failed: {msg}", "Salvataggio non riuscito: {msg}", "No se pudo guardar: {msg}", "Échec de l'enregistrement : {msg}"],
    style_delete_fail: ["Löschen fehlgeschlagen: {msg}", "Deleting failed: {msg}", "Eliminazione non riuscita: {msg}", "No se pudo eliminar: {msg}", "Échec de la suppression : {msg}"],
    style_f_version: ["Version", "Version", "Versione", "Versión", "Version"],
    style_f_two_author_connector: ["Trennzeichen bei zwei Autor:innen", "Separator for two authors", "Separatore per due autori", "Separador para dos autores", "Séparateur pour deux auteurs"],
    style_f_et_al_threshold: ["„u. a.“ ab n Autor:innen", "'et al.' from n authors", "«et al.» da n autori", "«et al.» desde n autores", "« et al. » à partir de n auteurs"],
    style_f_et_al_label: ["Kürzel bei vielen Autor:innen", "Label for many authors", "Etichetta per molti autori", "Etiqueta para muchos autores", "Étiquette pour de nombreux auteurs"],
    style_f_name_format: ["Namensformat", "Name format", "Formato del nome", "Formato del nombre", "Format du nom"],
    style_f_style: ["Zitierweise im Text", "In-text style", "Stile nel testo", "Estilo en el texto", "Style dans le texte"],
    style_f_page_separator: ["Trennzeichen vor der Seite", "Separator before the page", "Separatore prima della pagina", "Separador antes de la página", "Séparateur avant la page"],
    style_f_show_year_in_text: ["Jahr im Text zeigen", "Show year in text", "Mostra l'anno nel testo", "Mostrar el año en el texto", "Afficher l'année dans le texte"],
    style_f_author_year_separator: ["Trennung Name/Jahr", "Name/year separator", "Separazione nome/anno", "Separación nombre/año", "Séparateur nom/année"],
    style_f_page_prefix: ["Präfix vor der Seite", "Prefix before the page", "Prefisso prima della pagina", "Prefijo antes de la página", "Préfixe avant la page"],
    style_f_bibliography_layout: ["Layout Literaturverzeichnis", "Bibliography layout", "Layout della bibliografia", "Diseño de la bibliografía", "Mise en page de la bibliographie"],
    style_duplicate: ["Duplizieren", "Duplicate", "Duplica", "Duplicar", "Dupliquer"],
    style_copy_suffix: ["-kopie", "-copy", "-copia", "-copia", "-copie"],
    style_preview: ["Beispiel", "Example", "Esempio", "Ejemplo", "Exemple"],
    style_preview_intext: ["Im Text", "In text", "Nel testo", "En el texto", "Dans le texte"],
    page_hint: ["Seitenbereich wählen – leer bedeutet das ganze Dokument. Dieselbe Datei kann mehrfach mit unterschiedlichen Bereichen referenziert werden.", "Choose a page range – empty means the whole document. The same file can be referenced multiple times with different ranges.", "Scegli un intervallo di pagine – vuoto significa l'intero documento. Lo stesso file può essere referenziato più volte con intervalli diversi.", "Elige un rango de páginas – vacío significa el documento completo. El mismo archivo puede referenciarse varias veces con rangos distintos.", "Choisir une plage de pages – vide signifie le document entier. Le même fichier peut être référencé plusieurs fois avec des plages différentes."],
    page_bad: ["Ungültiger Seitenbereich.", "Invalid page range.", "Intervallo di pagine non valido.", "Rango de páginas no válido.", "Plage de pages invalide."],
    page_range_short: ["S. {from}–{to}", "pp. {from}–{to}", "pagg. {from}–{to}", "págs. {from}–{to}", "p. {from}–{to}"],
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
    cite_pick: ["Zitat einfügen", "Insert citation", "Inserisci citazione", "Insertar cita", "Insérer une citation"],
    cite_pick_hint: ["Nur hinzugefügte Literatur – oben suchen, maximal 3 Treffer.", "Only added literature – search above, at most 3 matches.", "Solo letteratura aggiunta – cerca sopra, al massimo 3 risultati.", "Solo literatura añadida – busca arriba, como máximo 3 resultados.", "Littérature ajoutée uniquement – recherchez ci-dessus, 3 résultats au maximum."],
    cite_none: ["Keine hinzugefügten Quellen. Fügen Sie zuerst Literatur zum Projekt hinzu.", "No added sources. Add literature to the project first.", "Nessuna fonte aggiunta. Aggiungi prima letteratura al progetto.", "No hay fuentes añadidas. Añade primero literatura al proyecto.", "Aucune source ajoutée. Ajoutez d’abord de la littérature au projet."],
    src_dev_none: ["Kein passendes Dokument auf dem Tablet.", "No matching document on the tablet.", "Nessun documento corrispondente sul tablet.", "Ningún documento coincidente en la tablet.", "Aucun document correspondant sur la tablette."],
    dev_offline: ["Tablet nicht erreichbar – Prüfung und Zuweisung brauchen eine Verbindung.", "Tablet not reachable – checking and assigning need a connection.", "Tablet non raggiungibile – verifica e assegnazione richiedono una connessione.", "Tableta no accesible – comprobar y asignar requieren conexión.", "Tablette injoignable – vérification et attribution nécessitent une connexion."],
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
    style_default: ["Als Standard", "Set as default", "Come predefinito", "Como estándar", "Définir par défaut"],
    style_is_default: ["Standardstil", "Default style", "Stile predefinito", "Estilo estándar", "Style par défaut"],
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
    src_meta_hint: ["DOI, ISBN oder URL eingeben und laden – die Felder werden ausgefüllt.", "Enter a DOI, ISBN or URL and load it – the fields are filled in.", "Inserisci DOI, ISBN o URL e carica – i campi vengono compilati.", "Introduce DOI, ISBN o URL y carga – los campos se rellenan.", "Saisir DOI, ISBN ou URL et charger – les champs sont remplis."],
    src_suggest_searching: ["Suche in Crossref …", "Searching Crossref …", "Ricerca in Crossref …", "Buscando en Crossref …", "Recherche dans Crossref …"],
    item_add_text: ["Text", "Text", "Testo", "Texto", "Texte"],
    chap_page_break: ["Seitenumbruch davor", "Page break before", "Interruzione di pagina prima", "Salto de página antes", "Saut de page avant"],
    text_ph: ["Text schreiben … (Absätze mit Leerzeile trennen)", "Write text … (separate paragraphs with a blank line)", "Scrivi testo … (paragrafi separati da riga vuota)", "Escribe texto … (separa párrafos con línea en blanco)", "Rédiger le texte … (paragraphes séparés par une ligne vide)"],
    toc_title: ["Gliederung", "Table of Contents", "Indice", "Índice", "Table des matières"],
    bib_title: ["Quellenverzeichnis", "Bibliography", "Bibliografia", "Bibliografía", "Bibliographie"],
    back_files: ["Zurück zum Dateimanager", "Back to file manager", "Torna al gestore file", "Volver al gestor de archivos", "Retour au gestionnaire de fichiers"],
    hint_title: ["Jedes Projekt beginnt mit dem Titel — den kannst du später jederzeit ändern.", "Every project starts with its title — you can change it later at any time.", "Ogni progetto inizia con il titolo — potrai modificarlo in qualsiasi momento.", "Cada proyecto empieza con el título — podrás cambiarlo en cualquier momento.", "Chaque projet commence par le titre — modifiable à tout moment."],
    proj_title: ["Titel des Projekts", "Project title", "Titolo del progetto", "Título del proyecto", "Titre du projet"],
    hint_outline: ["Gliederung: Kapitel im Feld oben anlegen, mit den +-Buttons Abschnitte, Dokumente, Bilder und Zitate einfügen, per Drag & Drop umordnen.", "Outline: create chapters in the field above, use the + buttons to add sections, documents, images and citations, reorder by drag & drop.", "Struttura: crea i capitoli nel campo qui sopra, aggiungi sezioni, documenti, immagini e citazioni con i pulsanti +, riordina con il trascinamento.", "Esquema: crea capítulos en el campo de arriba, añade secciones, documentos, imágenes y citas con los botones +, reordena arrastrando.", "Plan : créez les chapitres dans le champ ci-dessus, ajoutez sections, documents, images et citations avec les boutons +, réorganisez par glisser-déposer."],
    hint_docs: ["Dokumente und Bilder kommen direkt von deinem reMarkable: mit „+ Dokument“ bzw. „+ Bild“ den Tablet-Ordner öffnen und auswählen — verknüpft, nicht kopiert.", "Documents and images come straight from your reMarkable: open the tablet folder with “+ Document” or “+ Image” and pick one — linked, not copied.", "Documenti e immagini arrivano direttamente dal tuo reMarkable: apri la cartella del tablet con “+ Documento” o “+ Immagine” e scegli — collegato, non copiato.", "Los documentos e imágenes vienen directamente de tu reMarkable: abre la carpeta del tablet con «+ Documento» o «+ Imagen» y elige — vinculado, no copiado.", "Documents et images viennent directement de votre reMarkable : ouvrez le dossier de la tablette avec « + Document » ou « + Image » et choisissez — lié, pas copié."],
    pick_sub: ["Dokumente aus den Ordnern deines reMarkable.", "Documents from your reMarkable folders.", "Documenti dalle cartelle del tuo reMarkable.", "Documentos de las carpetas de tu reMarkable.", "Documents des dossiers de votre reMarkable."],
    /* Runde 29: Fortschritt, Offene Punkte, Bearbeiten/Vorschau. */
    progress_device: ["Dateiliste vom reMarkable wird geladen \u2026", "Loading device file list \u2026", "Caricamento elenco file dal reMarkable \u2026", "Cargando la lista de archivos del reMarkable \u2026", "Chargement de la liste de fichiers du reMarkable \u2026"],
    progress_create: ["Quelle wird angelegt \u2026", "Creating source \u2026", "Creazione della fonte \u2026", "Creando la fuente \u2026", "Cr\u00e9ation de la source \u2026"],
    export_failed: ["Export fehlgeschlagen: {msg}", "Export failed: {msg}", "Esportazione non riuscita: {msg}", "Error al exportar: {msg}", "\u00c9chec de l'export : {msg}"],
    issues_title: ["Offene Punkte", "Open issues", "Punti aperti", "Puntos pendientes", "Points \u00e0 traiter"],
    issues_none: ["Keine offenen Punkte.", "No open issues.", "Nessun punto aperto.", "Sin puntos pendientes.", "Aucun point \u00e0 traiter."],
    issues_export_hint: ["Der Export ist trotzdem m\u00f6glich \u2014 fehlende Daten erscheinen als Platzhalter.", "Export is still possible \u2014 missing data appears as placeholders.", "L'esportazione resta possibile \u2014 i dati mancanti appaiono come segnaposto.", "La exportaci\u00f3n sigue siendo posible \u2014 los datos que falten aparecen como marcadores.", "L'export reste possible \u2014 les donn\u00e9es manquantes apparaissent comme espaces r\u00e9serv\u00e9s."],
    issue_src_meta: ["{src}: {fields} fehlen.", "{src}: missing {fields}.", "{src}: mancano {fields}.", "{src}: faltan {fields}.", "{src} : {fields} manquent."],
    issue_doc_missing: ["Dokument fehlt auf dem reMarkable: {doc}", "Document missing on the reMarkable: {doc}", "Documento mancante sul reMarkable: {doc}", "Documento que falta en el reMarkable: {doc}", "Document manquant sur le reMarkable : {doc}"],
    issue_doc_moved: ["Dokument wurde verschoben: {doc}", "Document was moved: {doc}", "Documento spostato: {doc}", "Documento movido: {doc}", "Document d\u00e9plac\u00e9 : {doc}"],
    view_edit: ["Bearbeiten", "Edit", "Modifica", "Editar", "Modifier"],
    view_preview: ["Vorschau", "Preview", "Anteprima", "Vista previa", "Aper\u00e7u"],
    imgrefs_title: ["Bildverweise", "Figure references", "Riferimenti figure", "Referencias de figuras", "Références de figures"],
    imgref_add_own: ["Eigenes Bild", "Own image", "Immagine propria", "Imagen propia", "Image propre"],
    imgref_add_doc: ["Aus PDF-Seite", "From PDF page", "Da pagina PDF", "De página PDF", "Depuis une page PDF"],
    imgref_none: ["Kein Verweis", "No reference", "Nessun riferimento", "Sin referencia", "Aucune référence"],
    imgref_editor: ["Bild bearbeiten", "Edit figure", "Modifica immagine", "Editar imagen", "Modifier l'image"],
    imgref_used_warn: ["Dieser Bildverweis wird in {n} Stelle(n) verwendet. Diese Stellen erscheinen danach ohne Referenz. Wirklich löschen?", "This figure reference is used in {n} place(s). These places will appear without a reference afterwards. Delete anyway?", "Questo riferimento figura è usato in {n} punto/i. Dopo appariranno senza riferimento. Eliminare comunque?", "Esta referencia de figura se usa en {n} lugar(es). Después aparecerán sin referencia. ¿Eliminar igualmente?", "Cette référence de figure est utilisée en {n} endroit(s). Ces endroits apparaîtront ensuite sans référence. Supprimer quand même ?"],
    imgref_no_ref: ["Bild ohne Verweis ({n})", "Figure without reference ({n})", "Immagine senza riferimento ({n})", "Imagen sin referencia ({n})", "Figure sans référence ({n})"],
    imgref_incomplete: ["Bildverweis unvollständig, Autor/Jahr/Titel fehlen ({n})", "Incomplete figure reference, author/year/title missing ({n})", "Riferimento figura incompleto, autore/anno/titolo mancanti ({n})", "Referencia de figura incompleta, faltan autor/año/título ({n})", "Référence de figure incomplète, auteur/année/titre manquants ({n})"],
    imgref_doc_not_listed: ["Bildverweis bezieht sich auf ein Dokument außerhalb der Literaturliste ({n})", "Figure reference points to a document outside the bibliography ({n})", "Riferimento figura a un documento fuori dalla bibliografia ({n})", "Referencia de figura a un documento fuera de la bibliografía ({n})", "Référence de figure vers un document hors bibliographie ({n})"],
    imgref_page_short: ["S.", "p.", "p.", "p.", "p."],
    imgref_pick_doc: ["Dokument für den Bildverweis wählen", "Choose document for the figure reference", "Scegli documento per il riferimento figura", "Elegir documento para la referencia de figura", "Choisir le document pour la référence de figure"],
    imgref_no_docs: ["Kein Dokument zugewiesen. Weise zuerst ein Geräte-PDF in den Quellen zu.", "No document assigned. Assign a device PDF to a source first.", "Nessun documento assegnato. Assegna prima un PDF del dispositivo a una fonte.", "Ningún documento asignado. Asigna primero un PDF del dispositivo a una fuente.", "Aucun document assigné. Assigne d'abord un PDF d'appareil à une source."],
    imgref_reload_page: ["Bild aus Seite neu laden", "Reload image from page", "Ricarica immagine dalla pagina", "Recargar imagen desde la p\u00e1gina", "Recharger l'image depuis la page"],
  imgref_page_q: ["Seite", "Page", "Pagina", "Página", "Page"],
    tab_edit: ["Bearbeiten", "Edit", "Modifica", "Editar", "Modifier"],
    tab_preview: ["Vorschau", "Preview", "Anteprima", "Vista previa", "Aper\u00e7u"],
    dd_add: ["Element hinzuf\u00fcgen", "Add element", "Aggiungi elemento", "A\u00f1adir elemento", "Ajouter un \u00e9l\u00e9ment"],
    item_add_imgref: ["Bild aus Verweisen", "Picture from references", "Immagine dai riferimenti", "Imagen de referencias", "Image depuis les r\u00e9f\u00e9rences"],
    imgref_none_hint: ["Noch keine Bildverweise - lege zuerst ein Bild im Container Bildverweise an.", "No figure references yet - add a picture in the figure references section first.", "Ancora nessun riferimento figura: crea prima una immagine nella sezione Riferimenti figura.", "A\u00fan no hay referencias de figura: crea primero una imagen en la secci\u00f3n Referencias de figura.", "Pas encore de r\u00e9f\u00e9rences de figure : cr\u00e9e d'abord une image dans la section R\u00e9f\u00e9rences de figure."],
    versions_title: ["Versionen", "Versions", "Versioni", "Versiones", "Versions"],
    version_current: ["aktuell", "current", "attuale", "actual", "actuelle"],
    version_export: ["Aktuelle Version exportieren", "Export current version", "Esporta versione attuale", "Exportar versi\u00f3n actual", "Exporter la version actuelle"],
    version_back: ["Zur\u00fcck (letzte Version)", "Back (previous version)", "Indietro (versione precedente)", "Atr\u00e1s (versi\u00f3n anterior)", "Retour (version pr\u00e9c\u00e9dente)"],
    version_restore: ["Wiederherstellen", "Restore", "Ripristina", "Restaurar", "Restaurer"],
    version_restore_warn: ["Auf Version v{n} zur\u00fccksetzen? Die n\u00e4chste \u00c4nderung wird als neue Version gespeichert, nichts geht verloren.", "Reset to version v{n}? The next change will be saved as a new version - nothing is lost.", "Tornare alla versione v{n}? La prossima modifica viene salvata come nuova versione, non si perde nulla.", "\u00bfRestablecer a la versi\u00f3n v{n}? El pr\u00f3ximo cambio se guardar\u00e1 como nueva versi\u00f3n, no se pierde nada.", "Revenir \u00e0 la version v{n} ? La prochaine modification sera enregistr\u00e9e comme nouvelle version, rien ne se perd."],
    version_restored: ["Version v{n} wiederhergestellt", "Version v{n} restored", "Versione v{n} ripristinata", "Versi\u00f3n v{n} restaurada", "Version v{n} restaur\u00e9e"],
    version_limit: ["Versionslimit (0 = unbegrenzt)", "Version limit (0 = unlimited)", "Limite di versioni (0 = illimitate)", "L\u00edmite de versiones (0 = ilimitado)", "Limite de versions (0 = illimit\u00e9)"],
    version_none: ["Noch keine Versionen", "No versions yet", "Ancora nessuna versione", "A\u00fan no hay versiones", "Aucune version pour le moment"],
    version_none_short: ["Version nicht gefunden", "Version not found", "Versione non trovata", "Versi\u00f3n no encontrada", "Version introuvable"],
    quote_refs_title: ["Zitate", "Quotes", "Citazioni", "Citas", "Citations"],
    quote_editor_title: ["Zitat-Editor", "Quote editor", "Editor di citazioni", "Editor de citas", "\u00c9diteur de citation"],
    quote_add_manual: ["Manuell eintragen", "Add manually", "Aggiungi manualmente", "A\u00f1adir manualmente", "Ajouter manuellement"],
    quote_kind: ["Zitatart", "Quote type", "Tipo di citazione", "Tipo de cita", "Type de citation"],
    quote_kind_text: ["Freitext", "Free text", "Testo libero", "Texto libre", "Texte libre"],
    quote_kind_image: ["Bild aus Bildverweisen", "Picture from figure refs", "Immagine dai riferimenti figura", "Imagen de referencias de figura", "Image depuis les r\u00e9f\u00e9rences de figure"],
    quote_pick_imgref: ["Bildverweis w\u00e4hlen", "Choose figure reference", "Scegli riferimento figura", "Elegir referencia de figura", "Choisir une r\u00e9f\u00e9rence de figure"],
    quote_ref_none: ["Kein Verweis", "No reference", "Nessun riferimento", "Sin referencia", "Aucune r\u00e9f\u00e9rence"],
    quote_src_from_list: ["Quelle (Literaturliste)", "Source (bibliography)", "Fonte (bibliografia)", "Fuente (bibliograf\u00eda)", "Source (bibliographie)"],
    quote_src_manual: ["Eigene Angaben", "Own details", "Dati propri", "Datos propios", "Propres indications"],
    quote_src_hint: ["Quelle: aus der Literaturliste w\u00e4hlen oder eigene Angaben machen.", "Source: pick from the bibliography or add your own details.", "Fonte: scegli dalla bibliografia o inserisci dati propri.", "Fuente: elige de la bibliograf\u00eda o a\u00f1ade datos propios.", "Source : choisis dans la bibliographie ou saisis tes propres indications."],
    quote_take_over: ["Als Zitatverweis \u00fcbernehmen", "Use as quote reference", "Usa come riferimento citazione", "Usar como referencia de cita", "Utiliser comme r\u00e9f\u00e9rence de citation"],
    quote_no_ref: ["{n} Zitat ohne g\u00fcltigen Verweis", "{n} quote(s) without a valid reference", "{n} citazioni senza riferimento valido", "{n} citas sin referencia v\u00e1lida", "{n} citation(s) sans r\u00e9f\u00e9rence valide"],
    quote_incomplete: ["{n} Zitatverweis unvollst\u00e4ndig (Text oder Quelle fehlt)", "{n} incomplete quote reference(s) (text or source missing)", "{n} riferimenti citazione incompleti (testo o fonte mancanti)", "{n} referencias de cita incompletas (falta texto o fuente)", "{n} r\u00e9f\u00e9rence(s) de citation incompl\u00e8te(s) (texte ou source manquant)"],
    quote_no_img: ["{n} Bild-Zitatverweis ohne Bildverweis", "{n} picture quote reference(s) without a figure reference", "{n} riferimenti citazione immagine senza figura", "{n} referencias de cita de imagen sin figura", "{n} r\u00e9f\u00e9rence(s) de citation image sans figure"],
    quoteref_used_warn: ["Dieser Verweis wird in {n} Zitat(en) verwendet. Wirklich l\u00f6schen? Die Stellen bleiben ohne Referenz.", "Used in {n} quote(s). Really delete? Those places remain without a reference.", "Usato in {n} citazioni. Eliminare davvero? I punti restano senza riferimento.", "Se usa en {n} cita(s). \u00bfEliminar de todos modos? Los lugares quedan sin referencia.", "Utilis\u00e9 dans {n} citation(s). Supprimer quand m\u00eame ? Les endroits restent sans r\u00e9f\u00e9rence."],
    pdf_editor: ["PDF bearbeiten", "Edit PDF", "Modifica PDF", "Editar PDF", "Modifier le PDF"],
    pdf_editor_title: ["PDF-Editor", "PDF editor", "Editor PDF", "Editor de PDF", "Éditeur PDF"],
    pdf_to_imgref: ["Als Bildverweis übernehmen", "Use as figure reference", "Usa come riferimento figura", "Usar como referencia de figura", "Utiliser comme référence de figure"],
    root_title: ["Inhalt", "Contents", "Contenuto", "Contenido", "Contenu"],
    chap_max_depth: ["Mehr Unterkapitel gibt es nicht (bis 99.99.99.99).", "No deeper sub-chapters (up to 99.99.99.99).", "Più sottocapitoli non ci sono (fino a 99.99.99.99).", "No hay más subcapítulos (hasta 99.99.99.99).", "Pas de sous-chapitres supplémentaires (jusqu'à 99.99.99.99)."],
    pdf_prev_half: ["Seitenvorschau 50 %", "Page preview 50 %", "Anteprima pagina 50 %", "Vista previa de página 50 %", "Aperçu de page 50 %"],
    move_item_title: ["Element in Kapitel verschieben", "Move element to chapter", "Sposta elemento nel capitolo", "Mover elemento al capítulo", "Déplacer l'élément vers le chapitre"],
    move_item_target: ["Zielkapitel", "Target chapter", "Capitolo di destinazione", "Capítulo de destino", "Chapitre cible"],
    move_item_start: ["An den Anfang", "To the beginning", "All'inizio", "Al principio", "Au début"],
    move_item_end: ["Ans Ende", "To the end", "Alla fine", "Al final", "À la fin"],
    version_save: ["Version speichern", "Save version", "Salva versione", "Guardar versión", "Enregistrer la version"],
    quote_add_lit: ["Zitat aus Literatur", "Quote from literature", "Citazione dalla bibliografia", "Cita de la bibliografía", "Citation depuis la bibliographie"],
    imgref_add_lit: ["Bild aus Literatur", "Image from literature", "Immagine dalla bibliografia", "Imagen de la bibliografía", "Image depuis la bibliographie"],
    proj_base_font: ["Normale Schriftgröße (px)", "Base font size (px)", "Dimensione base del font (px)", "Tamaño base de fuente (px)", "Taille de police de base (px)"]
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

