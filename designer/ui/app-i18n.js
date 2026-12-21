'use strict';
/* Local Designer chrome language. Independent of the site's configured publication languages
   and of the language selected for content editing/preview. */
(()=>{
 const STORAGE_KEY='cbpm-designer-ui-language';
 const supported=['no','en','es'];
 const serverProfileMessages={
  "Skjul valgte boliger":["Hide selected properties","Ocultar inmuebles seleccionados"],
  "Slett valgte boliger permanent":["Permanently delete selected properties","Eliminar permanentemente los inmuebles seleccionados"],
  "Slett bolig permanent":["Permanently delete property","Eliminar inmueble permanentemente"],
  "Behandlingen er endret. Oppdater køen og velg på nytt.":["The review has changed. Refresh the queue and select again.","La revisión ha cambiado. Actualice la cola y vuelva a seleccionar."],
  "Direkte oppgradering støttes fra v0.4.7–v0.4.19.":["Direct upgrades are supported from v0.4.7–v0.4.19.","Se admite la actualización directa desde v0.4.7–v0.4.19."],
  "Oppgrader til 0.4.20":["Upgrade to 0.4.20", "Actualizar a 0.4.20"],
  "Oppgrader til 1.2.3":["Upgrade to 1.2.3", "Actualizar a 1.2.3"],
  "Installasjon krever verifisert SFTP-profil.":["Installation requires a verified SFTP profile.", "La instalación requiere un perfil SFTP verificado."],
  "Kun verifisert serverprofil. Ingen cron-jobber.":["Verified server profile only. No cron jobs.", "Solo perfil de servidor verificado. Sin tareas cron."],
  "Furniture Service v1.2.3 og Rental Service v1.2.3 kan installeres i verifisert serverprofil. Ingen automatisk import eller cron-jobber.":["Furniture Service v1.2.3 and Rental Service v1.2.3 can be installed on a verified server profile. No automatic import or cron jobs.", "Furniture Service v1.2.3 y Rental Service v1.2.3 se pueden instalar en un perfil de servidor verificado. Sin importación automática ni tareas cron."],
  "Konfigurer HTTPS API-adressen først.":["Configure the HTTPS API address first.", "Configure primero la dirección HTTPS de la API."],
  "Konfigurer databaseprofil først.":["Configure the database profile first.", "Configure primero el perfil de base de datos."],
  "Ugyldig databaseprofil.":["Invalid database profile.", "Perfil de base de datos no válido."],
  "Installer eller oppgrader Furniture Service på valgt server?":["Install or upgrade Furniture Service on the selected server?", "¿Instalar o actualizar Furniture Service en el servidor seleccionado?"],
  "Installer eller oppgrader Rental Service på valgt server?":["Install or upgrade Rental Service on the selected server?", "¿Instalar o actualizar Rental Service en el servidor seleccionado?"],
  "Direkte oppgradering støttes fra v0.4.7–v0.4.16.":["Direct upgrades are supported from v0.4.7–v0.4.16.", "Se admite la actualización directa desde v0.4.7–v0.4.16."],
  "Valgt server: v0.4.7–0.4.19 → v0.4.20. Pause cron-jobber og lukk andre WSET-klienter før du fortsetter. Ta databasebackup først. Eksisterende runtime sikkerhetskopieres; database og konfigurasjon beholdes.":["Selected server: v0.4.7–0.4.19 → v0.4.20. Pause cron jobs and close other WSET clients before proceeding. Back up the database first. The existing runtime is backed up; the database and configuration are retained.", "Servidor seleccionado: v0.4.7–0.4.19 → v0.4.20. Pause las tareas cron y cierre otros clientes WSET antes de continuar. Realice primero una copia de seguridad de la base de datos. Se guarda una copia del runtime existente; se conservan la base de datos y la configuración."],

  "Generelt":["General","General"],
  "Funksjoner":["Features","Funciones"],
 "XML & eiendomsfeeder":["XML & property feeds","XML y feeds inmobiliarios"],
  "Serverinstallasjon":["Server installation","Instalación en servidor"],
  "Nettstedsspråk for samtaletekster":["Website language for conversation texts","Idioma del sitio para los textos de conversación"],
  "Velg fra forslag":["Choose a suggestion","Elegir una sugerencia"],
  "Legg til hurtigvalg":["Add quick option","Añadir opción rápida"],
  "Flytt opp":["Move up","Mover arriba"],
  "Flytt ned":["Move down","Mover abajo"],
  "Opptil fire hurtigvalg per nettstedsspråk i denne modulversjonen.":["Up to four quick options per website language in this module version.","Hasta cuatro opciones rápidas por idioma del sitio en esta versión del módulo."],
  "Individuell funksjonsstyring er ikke tilgjengelig i ordinær driftsmodus med denne modulversjonen. Eksisterende funksjonalitet er beholdt.":["Individual feature controls are not available in normal operation with this module version. Existing functionality is preserved.","Los controles individuales de funciones no están disponibles en el modo normal de esta versión del módulo. Se conserva la funcionalidad existente."],
  "Velg en identitetsprofil under Generelt for å konfigurere samtaletekster og hurtigvalg.":["Choose an identity profile under General to configure conversation texts and quick options.","Elija un perfil de identidad en General para configurar los textos de conversación y las opciones rápidas."],
  "Serverinstallasjon er tilgjengelig når en kompatibel, godkjent modul er aktivert.":["Server installation is available when a compatible, approved module is enabled.","La instalación en servidor está disponible cuando se activa un módulo compatible y aprobado."],

  "Rediger serverprofil":["Edit server profile", "Editar perfil de servidor"],
  "Ny serverprofil":["New server profile", "Nuevo perfil de servidor"],
  "Profilnavn":["Profile name", "Nombre del perfil"],
  "Protokoll":["Protocol", "Protocolo"],
  "Server / vertsnavn":["Server / hostname", "Servidor / nombre de host"],
  "Brukernavn":["Username", "Usuario"],
  "Passord":["Password", "Contraseña"],
  "Tomt beholder tidligere passord":["Leave blank to keep the previous password", "Deje vacío para conservar la contraseña anterior"],
  "TLS-modus":["TLS mode", "Modo TLS"],
  "Eksplisitt TLS":["Explicit TLS", "TLS explícito"],
  "Implisitt TLS":["Implicit TLS", "TLS implícito"],
  "Privat SSH-nøkkel (valgfritt)":["Private SSH key (optional)", "Clave SSH privada (opcional)"],
  "Passordfrase for nøkkel":["Key passphrase", "Frase de contraseña de la clave"],
  "Velg":["Choose", "Elegir"],
  "Lagre passord sikkert på denne PC-en":["Save password securely on this PC", "Guardar la contraseña de forma segura en este PC"],
  "Fjern tidligere lagret passord og passordfrase":["Remove previously saved password and passphrase", "Eliminar contraseña y frase guardadas anteriormente"],
  "FTP er ukryptert. Bruk SFTP eller FTPS hvis mulig.":["FTP is unencrypted. Use SFTP or FTPS if possible.", "FTP no está cifrado. Use SFTP o FTPS si es posible."],
  "Mapper":["Directories", "Carpetas"],
  "Lokal startmappe":["Local start directory", "Carpeta inicial local"],
  "Mappen som åpnes lokalt i filbehandleren.":["Directory opened locally in the file manager.", "Carpeta que se abre localmente en el gestor de archivos."],
  "SMTP og webrot":["SMTP and web root", "SMTP y raíz web"],
  "Status og validering":["Status and validation", "Estado y validación"],
  "Tilkoblingstype":["Connection type", "Tipo de conexión"],
  "SMTP-installasjon":["SMTP installation", "Instalación SMTP"],
  "Krever SFTP eller FTPS.":["Requires SFTP or FTPS.", "Requiere SFTP o FTPS."],
  "Kontomappe ikke angitt.":["Account directory not specified.", "Carpeta de cuenta no indicada."],
  "Kontroller kontomappen.":["Check the account directory.", "Compruebe la carpeta de cuenta."],
  "Mapper angitt – ikke verifisert på serveren.":["Directories specified – not verified on the server.", "Carpetas indicadas – no verificadas en el servidor."],
  "Lagre profilen før testing.":["Save the profile before testing.", "Guarde el perfil antes de probar."],
  "Serverprofilen er ikke tilgjengelig.":["Server profile is unavailable.", "El perfil de servidor no está disponible."],
  "Bruk Test under Tilkoblinger for å oppgi passord.":["Use Test under Connections to enter the password.", "Use Probar en Conexiones para introducir la contraseña."],
  "Test den lagrede serverprofilen.":["Test the saved server profile.", "Pruebe el perfil de servidor guardado."],
  "Tester tilkobling …":["Testing connection …", "Probando conexión …"],
  "Testen kontrollerer lagret profil, ikke SMTP eller webrot.":["The test checks the saved profile, not SMTP or the web root.", "La prueba comprueba el perfil guardado, no SMTP ni la raíz web."],
  "Tilkoblingen kunne ikke verifiseres.":["Connection could not be verified.", "No se pudo verificar la conexión."],
  "Tilkoblingen er verifisert.":["Connection verified.", "Conexión verificada."],
  "Test tilkobling":["Test connection", "Probar conexión"],
  "Lagre profil":["Save profile", "Guardar perfil"],
  "Avbryt":["Cancel", "Cancelar"],
  "Lukk":["Close", "Cerrar"],
  "Server":["Server", "Servidor"],
 };
 const messages={
  "Importstatus": ["Import status", "Estado de importación"],
  "Totalt": ["Total", "Total"],
  "Upubliserte": ["Unpublished", "Sin publicar"],
  "Underfiltre": ["Subfilters", "Subfiltros"],
  "Arkiv": ["Archive", "Archivo"],
  "Krever behandling": ["Needs review", "Requiere revisión"],
  "Endringer": ["Changes", "Cambios"],
  "Flere endringer i dette feltet er ikke vist.":["Additional changes in this field are not displayed.","No se muestran otros cambios de este campo."],
  "Publiseringssperret":["Publication restricted", "Publicación restringida"],
  "Publisering er sperret. Oppføringen kan avvises eller fjernes fra importkøen.":["Publication is blocked. The item can be rejected or removed from the import queue.", "La publicación está bloqueada. Puede rechazar o retirar el registro de la cola de importación."],
  "Detaljert årsak er ikke tilgjengelig.":["Detailed reason is unavailable.", "El motivo detallado no está disponible."],
  "Tidligere publiseringssperre":["Previous publication restriction", "Restricción de publicación anterior"],
  "Påkrevd restriksjonsfelt mangler":["Required restriction field missing", "Falta un campo de restricción obligatorio"],
  "Ugyldig restriksjonsfelt":["Invalid restriction field", "Campo de restricción no válido"],
  "Avtalekrav må avklares":["Contract requirement needs clarification", "Debe aclararse el requisito contractual"],
  "Nettsidepublisering er sperret etter gjeldende regel":["Website publication is blocked by the current rule", "La publicación web está bloqueada por la regla vigente"],
  "Kundebegrensning må avklares":["Customer restriction needs clarification", "Debe aclararse la restricción de clientes"],
  "Uavklart restriksjon":["Unresolved restriction", "Restricción sin aclarar"],
  "En eksisterende annonse påvirkes ikke ved fjerning fra køen.":["Removing from the queue does not affect an existing listing.", "Retirar de la cola no afecta a un anuncio existente."],
  "Forskjeller i leverandørdata":["Differences in supplier data", "Diferencias en datos del proveedor"],
  "Endret innhold":["Changed content", "Contenido modificado"],
  "Tidligere leverandørgrunnlag mangler. Full sammenligning er ikke tilgjengelig.":["Previous supplier data missing. Full comparison unavailable.", "Faltan datos anteriores del proveedor. Comparación completa no disponible."],
  "Manuelle feltendringer beholdes.":["Manual field edits are preserved.", "Se conservan las modificaciones manuales."],
  "Godkjenn leverandørendringer":["Approve supplier changes", "Aprobar cambios del proveedor"],
  "Godkjenn prisendring":["Approve price change", "Aprobar cambio de precio"],
  "Publisert pris":["Published price", "Precio publicado"],
  "Ny leverandørpris":["New supplier price", "Nuevo precio del proveedor"],
  "Pris eller valuta er beskyttet eller avviker. Prisendringen kan ikke godkjennes automatisk.":["Price or currency is protected or differs. Price change cannot be approved automatically.", "El precio o la moneda están protegidos o difieren. No se puede aprobar automáticamente el cambio de precio."],
  "Slett fra importkø":["Remove from import queue", "Retirar de la cola de importación"],
  "Slett valgte fra importkø":["Remove selected from import queue", "Retirar selección de la cola de importación"],
  "Slette valgte oppføringer fra importkøen? Eksisterende annonser beholdes.":["Remove selected entries from the import queue? Existing listings are preserved.", "¿Retirar las entradas seleccionadas de la cola de importación? Se conservan los anuncios existentes."],

  "Skjul markører":["Hide markers", "Ocultar marcadores"],
  "Vis markører":["Show markers", "Mostrar marcadores"],
  "Solgt og reservert vises som statusmerker. Endringene publiseres først når du velger Publiser endringer.":["Sold and reserved are shown as status badges. Changes are published only when you select Publish changes.", "Vendido y reservado se muestran como indicadores de estado. Los cambios solo se publican al seleccionar Publicar cambios."],
  "Solgt og reservert vises som statusmerker. Endringene følger neste klargjøring og eksport.":["Sold and reserved are shown as status badges. Changes are included in the next preparation and export.", "Vendido y reservado se muestran como indicadores de estado. Los cambios se incluyen en la próxima preparación y exportación."],
  "Feedadressen lagres automatisk på serveren. Bruk øyet for å vise lagret adresse.":["The feed address is saved automatically on the server. Use the eye icon to show the saved address.", "La dirección del feed se guarda automáticamente en el servidor. Use el icono del ojo para mostrar la dirección guardada."],
  "Feedadressen lagres automatisk på serveren. Tomt felt beholder eksisterende adresse. Bruk øyet for å vise lagret adresse.":["The feed address is saved automatically on the server. Leaving the field blank keeps the existing address. Use the eye icon to show the saved address.", "La dirección del feed se guarda automáticamente en el servidor. Dejar el campo vacío conserva la dirección existente. Use el icono del ojo para mostrar la dirección guardada."],
  "Prisreduksjonsmerke og visningsperiode er beholdt, men avventer serverstøtte. Prisautomatikk må bekreftes på nytt etter endret leverandøroppsett.":["The reduced-price badge and display period are retained but await server support. Automatic pricing must be confirmed again after the supplier configuration changes.", "Se conservan la etiqueta de precio reducido y el periodo de visualización, a la espera de compatibilidad del servidor. Debe volver a confirmarse la automatización de precios tras cambiar la configuración del proveedor."],
  "Prisreduksjonsmerke og visningsperiode er beholdt, men avventer serverstøtte.":["The reduced-price badge and display period are retained but await server support.", "Se conservan la etiqueta de precio reducido y el periodo de visualización, a la espera de compatibilidad del servidor."],
  "For Smart Assistant 2.2 oppdateres også lagrede assistentinnstillinger via samme knapp. Kun denne modulens kompatible serverfiler oppdateres. Krever SFTP. Manglende eierskapsmanifest kan gjenopprettes fra en verifisert lokal publiseringsbackup. Endret nettsideintegrasjon kan kreve ordinær publisering.":["For Smart Assistant 2.2, the same button also updates saved assistant settings. Only compatible server files for this module are updated. Requires SFTP. A missing ownership manifest can be restored from a verified local publication backup. Changed website integration may require normal publication.", "Para Smart Assistant 2.2, el mismo botón también actualiza los ajustes guardados del asistente. Solo se actualizan los archivos de servidor compatibles de este módulo. Requiere SFTP. Un manifiesto de propiedad ausente puede restaurarse desde una copia de publicación local verificada. Los cambios de integración web pueden requerir una publicación normal."],
  "Ingen bekreftelse av live nettsted. Lokal prosjektvalidering bestått.":["No confirmation of the live website. Local project validation passed.", "No hay confirmación del sitio web activo. Validación local del proyecto superada."],
  "Ja":["Yes","Sí"],
  "Nei":["No","No"],
  "Property Service · Ikke kontrollert":["Property Service · Not checked", "Property Service · Sin comprobar"],
  "Property Service · Henter …":["Property Service · Retrieving …", "Property Service · Obteniendo …"],
  "Skrivebeskyttet · Siste verifiserte serverkopi":["Read-only · Last verified server copy", "Solo lectura · Última copia del servidor verificada"],
  "Webhotellet · Oppdaterer … · sist hentet":["Web host · Refreshing … · last retrieved", "Alojamiento web · Actualizando … · última consulta"],
  "Property Service · Sist lest":["Property Service · Last read", "Property Service · Última lectura"],
  // APP-WP04: reviewed application messages, including main-process IPC diagnostics.
  "Rapporttilgangen må gjenopprettes. Lesenøkkelen endres aldri automatisk.":["Report access must be restored. The read key is never changed automatically.", "Debe restaurarse el acceso a los informes. La clave de lectura nunca se cambia automáticamente."],
  "Kontroller / reparer Analytics":["Check / repair Analytics", "Comprobar / reparar Analytics"],
  "Installer / reparer Analytics":["Install / repair Analytics", "Instalar / reparar Analytics"],
  "Oppdater Analytics":["Update Analytics", "Actualizar Analytics"],
  "Kontrollerer Analytics-tilkobling":["Checking Analytics connection", "Comprobando la conexión de Analytics"],
  "Installerer / oppdaterer Website Analytics":["Installing / updating Website Analytics", "Instalando / actualizando Website Analytics"],
  "Analytics-installasjon og vedlikehold krever manuell godkjenning.":["Analytics installation and maintenance require manual approval.", "La instalación y el mantenimiento de Analytics requieren aprobación manual."],
  "Godkjenn første Analytics-installasjon for servermålet.":["Approve the first Analytics installation for the server target.", "Apruebe la primera instalación de Analytics para el destino del servidor."],
  "Kontroller HTTPS-domene og serverprofil under Server Manager.":["Check the HTTPS domain and server profile in Server Manager.", "Compruebe el dominio HTTPS y el perfil del servidor en Server Manager."],
  "Serveren er opptatt. Prøv igjen etter pågående operasjon.":["The server is busy. Try again after the current operation.", "El servidor está ocupado. Inténtelo de nuevo cuando termine la operación."],
  "Analytics-installasjon ikke godkjent.":["Analytics installation not approved.", "Instalación de Analytics no aprobada."],
  "Fullfør tekstredigeringen med Enter eller Escape.":["Finish editing the text with Enter or Escape.", "Termine de editar el texto con Enter o Escape."],
  "Kunne ikke fortsette redigeringen. Kontroller eventuelle ulagrede endringer.":["Could not resume editing. Check for unsaved changes.", "No se pudo reanudar la edición. Compruebe si hay cambios sin guardar."],
  "Fant ikke bildeplasseringen.":["Image location not found.", "No se encontró la ubicación de la imagen."],
  "Redigeringsmodus er låst. Lås opp igjen for å fullføre tekstredigeringen.":["Editing mode is locked. Unlock it to finish editing the text.", "El modo de edición está bloqueado. Desbloquéelo para terminar de editar el texto."],
  "Redigeringsmodus låst etter inaktivitet.":["Editing mode locked due to inactivity.", "Modo de edición bloqueado por inactividad."],
  "Redigeringsmodus er låst. Lagrede og registrerte prosjektendringer er beholdt.":["Editing mode is locked. Saved and recorded project changes are preserved.", "El modo de edición está bloqueado. Se conservan los cambios guardados y registrados del proyecto."],
  "Funksjonen er ikke tildelt kontoen.":["This feature is not assigned to the account.", "Esta función no está asignada a la cuenta."],
  "Video importert. Velg den i hero-seksjonen.":["Video imported. Select it in the hero section.", "Vídeo importado. Selecciónelo en la sección principal."],
  "Fjern video fra mediebiblioteket? Filen beholdes slik at endringen kan angres.":["Remove the video from the media library? The file is kept so the change can be undone.", "¿Eliminar el vídeo de la biblioteca multimedia? Se conserva el archivo para poder deshacer el cambio."],
  "Bildet er fjernet fra biblioteket.":["The image has been removed from the library.", "Se ha eliminado la imagen de la biblioteca."],
  "Bildet er fjernet fra plasseringen.":["The image has been removed from its location.", "Se ha eliminado la imagen de su ubicación."],
  "Fant ikke bildet i mediebiblioteket.":["Image not found in the media library.", "No se encontró la imagen en la biblioteca multimedia."],
  "Fyll ut både knappetekst og melding, eller tøm begge feltene.":["Complete both the button text and message, or clear both fields.", "Rellene el texto del botón y el mensaje, o vacíe ambos campos."],
  "Generer og publiser på nytt med WSET for å deaktivere innsamling på serveren. Eksisterende statistikk beholdes.":["Generate and publish again with WSET to disable collection on the server. Existing statistics are preserved.", "Genere y publique de nuevo con WSET para desactivar la recopilación en el servidor. Se conservan las estadísticas existentes."],
  "Domene.no-profil valgt. Kontroller servernavn mot ditt abonnement. Lagre prosjektet.":["Domene.no profile selected. Check the server name against your subscription. Save the project.", "Perfil de Domene.no seleccionado. Compruebe el nombre del servidor según su suscripción. Guarde el proyecto."],
  "Lagre først nettsideprosjektet.":["Save the website project first.", "Guarde primero el proyecto web."],
  "SMTP-passord lagret kryptert på denne PC-en.":["SMTP password saved encrypted on this PC.", "Contraseña SMTP guardada de forma cifrada en este PC."],
  "Analytics-tilgang gjenopprettet. Historiske data er tilgjengelige. Oppdater statistikken under Analyse.":["Analytics access restored. Historical data is available. Refresh statistics in Analytics.", "Acceso a Analytics restaurado. Los datos históricos están disponibles. Actualice las estadísticas en Análisis."],
  "Erstatt eksisterende oversettelser for dette dokumentet / denne bunnteksten på valgt språk?":["Replace existing translations for this document or footer in the selected language?", "¿Sustituir las traducciones existentes de este documento o pie de página en el idioma seleccionado?"],
  "Ingen manglende tekster å oversette.":["No missing texts to translate.", "No hay textos pendientes de traducción."],
  "Oversettelse lagret. Kontroller innholdet før publisering.":["Translation saved. Review the content before publishing.", "Traducción guardada. Revise el contenido antes de publicar."],
  "Ingen manglende assistenttekster å oversette.":["No missing assistant texts to translate.", "No hay textos del asistente pendientes de traducción."],
  "Assistenttekstene er oversatt. Kontroller og lagre prosjektet.":["Assistant texts translated. Review and save the project.", "Textos del asistente traducidos. Revise y guarde el proyecto."],
  "Lagre kladden før du bruker Angre eller Gjør om.":["Save the draft before using Undo or Redo.", "Guarde el borrador antes de usar Deshacer o Rehacer."],
  "Valgt modulversjon mangler.":["The selected module version is missing.", "Falta la versión del módulo seleccionado."],
  "Velg overføringsmetode eller importer lokal utleiekatalog.":["Select a transfer method or import a local rental catalogue.", "Seleccione un método de transferencia o importe un catálogo local de alquileres."],
  "Velg databasehandling.":["Select a database action.", "Seleccione una acción de base de datos."],
  "Eksportens webrot samsvarer ikke med serverprofilen. Velg samme webrot ved generering eller korriger serverprofilen.":["The export web root does not match the server profile. Select the same web root when generating or correct the server profile.", "La raíz web de la exportación no coincide con el perfil del servidor. Seleccione la misma raíz web al generar o corrija el perfil."],
  "Åpne et nettsted for å generere nettsiden.":["Open a website to generate it.", "Abra un sitio web para generarlo."],
  "Eksportere komplett prosjekt er ikke inkludert i lisensen.":["Exporting a complete project is not included in the licence.", "La exportación de un proyecto completo no está incluida en la licencia."],
  "Åpne et prosjekt først.":["Open a project first.", "Abra primero un proyecto."],
  "Prosjekt oppdatert. Generer nettsiden på nytt før publisering.":["Project updated. Generate the website again before publishing.", "Proyecto actualizado. Genere de nuevo el sitio web antes de publicarlo."],
  "Malversjonen er endret eller ikke lenger tilgjengelig. Synkroniser og velg på nytt.":["The template version has changed or is no longer available. Synchronize and select it again.", "La versión de la plantilla ha cambiado o ya no está disponible. Sincronice y vuelva a seleccionarla."],
  "Fullfør redigeringen før sletting.":["Finish editing before deleting.", "Termine la edición antes de eliminar."],
  "Lagre prosjektet før sletting.":["Save the project before deleting.", "Guarde el proyecto antes de eliminar."],
  "Lagre møbelpakken før bildeimport.":["Save the furniture package before importing images.", "Guarde el paquete de muebles antes de importar imágenes."],
  "Aktiver siden Møbler & interiør før du åpner den i Designer.":["Enable the Furniture & interior page before opening it in Designer.", "Active la página Muebles e interiorismo antes de abrirla en Designer."],
  "Skriv inn navn på den ansatte først.":["Enter the employee name first.", "Introduzca primero el nombre del empleado."],
  "Demoansatte lagt til. Husk å lagre.":["Demo employees added. Remember to save.", "Empleados de demostración añadidos. Recuerde guardar."],
  "Tekstfeltet støtter ikke automatisk oversettelse. Bruk Språk.":["This text field does not support automatic translation. Use Languages.", "Este campo de texto no admite traducción automática. Use Idiomas."],
  "Fiktive eksempelprofiler lagt til. De vises kun i forhåndsvisning. Husk å lagre.":["Fictional sample profiles added. They appear only in preview. Remember to save.", "Perfiles ficticios de ejemplo añadidos. Solo aparecen en la vista previa. Recuerde guardar."],
  "Fjern siden og dens seksjoner?":["Remove the page and its sections?", "¿Eliminar la página y sus secciones?"],
  "Fullfør pågående operasjon før oppdatering.":["Finish the current operation before updating.", "Termine la operación en curso antes de actualizar."],
  "Autentisering er ikke tilgjengelig.":["Authentication is unavailable.", "La autenticación no está disponible."],
  "Oppdater WSET for førstegangsinnlogging.":["Update WSET for first-time sign-in.", "Actualice WSET para iniciar sesión por primera vez."],
  "Økten er avsluttet.":["The session has ended.", "La sesión ha terminado."],
  "En moduloperasjon pågår allerede.":["A module operation is already in progress.", "Ya hay una operación de módulo en curso."],
  "Forkaste ulagrede endringer i møbeljobben?":["Discard unsaved changes in the furniture job?", "¿Descartar los cambios sin guardar del trabajo de muebles?"],
  "Fjern romgruppen og produktene?":["Remove the room group and its products?", "¿Eliminar el grupo de habitaciones y sus productos?"],
  "Pakken er lagret, men lokal språkstatus kunne ikke lagres.":["The package was saved, but the local language status could not be saved.", "Se guardó el paquete, pero no se pudo guardar el estado local del idioma."],
  "Vent til lagring eller oversettelse er ferdig.":["Wait until saving or translation is complete.", "Espere a que termine el guardado o la traducción."],
  "Du har ulagrede endringer i møbelpakker. Vil du forkaste dem?":["You have unsaved changes in furniture packages. Discard them?", "Tiene cambios sin guardar en paquetes de muebles. ¿Descartarlos?"],
  "Gi pakken et navn før du lagrer.":["Give the package a name before saving.", "Asigne un nombre al paquete antes de guardar."],
  "Gi alle rom et navn før du lagrer.":["Give every room a name before saving.", "Asigne un nombre a cada habitación antes de guardar."],
  "Alle produkter trenger navn og gyldig antall (1–999).":["All products need a name and valid quantity (1–999).", "Todos los productos necesitan un nombre y una cantidad válida (1–999)."],
  "Pakken ble lagret, men kunne ikke identifiseres i prosjektet.":["The package was saved but could not be identified in the project.", "Se guardó el paquete, pero no se pudo identificar en el proyecto."],
  "Møbelpakken er lagret i prosjektet. Husk Lagre prosjektet.":["The furniture package is saved in the project. Remember to save the project.", "El paquete de muebles está guardado en el proyecto. Recuerde guardar el proyecto."],
  "Lokal status oppdatert. Lagre arbeidskopien til database og distribuer fra Pågående jobber.":["Local status updated. Save the working copy to the database and deploy from Jobs in progress.", "Estado local actualizado. Guarde la copia de trabajo en la base de datos y distribuya desde Trabajos en curso."],
  "Leverandøren er lagret.":["The supplier has been saved.", "Se ha guardado el proveedor."],
  "Åpne en nettside for å se pakken i Designer.":["Open a website to view the package in Designer.", "Abra un sitio web para ver el paquete en Designer."],
  "Kun publiserte pakker fra aktive leverandører kan vises offentlig.":["Only published packages from active suppliers can be displayed publicly.", "Solo pueden mostrarse públicamente paquetes publicados de proveedores activos."],
  "Slette denne leverandøren?":["Delete this supplier?", "¿Eliminar este proveedor?"],
  "Fjerne rommet og alle produktene i det?":["Remove the room and all its products?", "¿Eliminar la habitación y todos sus productos?"],
  "Velg hvordan møbelregisteret skal overføres.":["Select how to transfer the furniture register.", "Seleccione cómo transferir el registro de muebles."],
  "Velg minst én publisert møbelpakke.":["Select at least one published furniture package.", "Seleccione al menos un paquete de muebles publicado."],
  "HTTPS-adresse til møbelfeed (XML eller JSON):":["HTTPS address for the furniture feed (XML or JSON):", "Dirección HTTPS del feed de muebles (XML o JSON):"],
  "Fjerne alle demopakkene fra dette prosjektet?":["Remove all demo packages from this project?", "¿Eliminar todos los paquetes de demostración de este proyecto?"],
  "Arkivere møbelpakken?":["Archive the furniture package?", "¿Archivar el paquete de muebles?"],
  "Slette møbelpakken permanent?":["Permanently delete the furniture package?", "¿Eliminar permanentemente el paquete de muebles?"],
  "Kunne ikke lagre manuelle endringer.":["Could not save manual changes.", "No se pudieron guardar los cambios manuales."],
  "Kunne ikke lagre oversettelsen.":["Could not save the translation.", "No se pudo guardar la traducción."],
  "Originalteksten er endret. Kontroller eksisterende oversettelser.":["The original text has changed. Review existing translations.", "El texto original ha cambiado. Revise las traducciones existentes."],
  "Publisere endringene på denne boligen? Gjeldende serverregister oppdateres.":["Publish the changes to this property? The current server register will be updated.", "¿Publicar los cambios de esta propiedad? Se actualizará el registro del servidor actual."],
  "Slette dette upubliserte utkastet permanent? Handlingen kan ikke angres.":["Permanently delete this unpublished draft? This action cannot be undone.", "¿Eliminar permanentemente este borrador sin publicar? Esta acción no se puede deshacer."],
  "Kontroller tallfeltene.":["Check the numeric fields.", "Compruebe los campos numéricos."],
  "Slette prosjektet og frigjøre alle boligkoblinger? Alle boliger, priser og salgsstatuser beholdes.":["Delete the development and release all property associations? All properties, prices and sales statuses are preserved.", "¿Eliminar la promoción y desvincular todas las propiedades? Se conservan las propiedades, los precios y los estados de venta."],
  "Oppretter plan – ingen publisering":["Creating plan – no publication", "Creando plan – sin publicación"],
  "Endre status?":["Change status?", "¿Cambiar el estado?"],
  "Innstillingene er ikke lagret. Forkaste endringene og fortsette?":["The settings have not been saved. Discard changes and continue?", "Los ajustes no se han guardado. ¿Descartar los cambios y continuar?"],
  "Forkaste ulagrede endringer og hente serverinnstillinger på nytt?":["Discard unsaved changes and retrieve server settings again?", "¿Descartar los cambios sin guardar y volver a obtener los ajustes del servidor?"],
  "Installasjonsdialog kunne ikke åpnes.":["The installation dialog could not be opened.", "No se pudo abrir el diálogo de instalación."],
  "Rettigheter eller prosjekttilgang er endret. Logg inn på nytt.":["Permissions or project access have changed. Sign in again.", "Los permisos o el acceso al proyecto han cambiado. Inicie sesión de nuevo."],
  "Prosjektet er ikke tildelt kontoen.":["The project is not assigned to the account.", "El proyecto no está asignado a la cuenta."],
  "Tildelt modul er ikke ferdig verifisert. Se Oversikt → Moduler.":["The assigned module has not been fully verified. See Overview → Modules.", "El módulo asignado no se ha verificado por completo. Consulte Resumen → Módulos."],
  "Prosjektet er endret. Prøv igjen.":["The project has changed. Try again.", "El proyecto ha cambiado. Inténtelo de nuevo."],
  "Fullfør pågående prosjektoperasjon.":["Finish the current project operation.", "Termine la operación del proyecto en curso."],
  "Logg inn lokalt først.":["Sign in locally first.", "Inicie sesión localmente primero."],
  "Prosjektregisteret må kontrolleres før et nytt prosjekt opprettes.":["The project register must be checked before creating a new project.", "Debe comprobarse el registro de proyectos antes de crear uno nuevo."],
  "Prosjektet er ikke tildelt denne kontoen.":["The project is not assigned to this account.", "El proyecto no está asignado a esta cuenta."],
  "Prosjektet må ligge i Projects. Gjenopprett arkiverte prosjekter eller importer en ekstern prosjektmappe først.":["The project must be in Projects. Restore archived projects or import an external project folder first.", "El proyecto debe estar en Projects. Restaure los proyectos archivados o importe primero una carpeta externa."],
  "Du har endringer som ikke er lagret.":["You have unsaved changes.", "Tiene cambios sin guardar."],
  "Maltransaksjonen krever gjenåpning. Avslutt og start WSET på nytt før videre redigering.":["The template transaction requires reopening. Quit and restart WSET before editing further.", "La transacción de plantilla requiere volver a abrir el proyecto. Cierre y reinicie WSET antes de seguir editando."],
  "Maloperasjon pågår.":["A template operation is in progress.", "Hay una operación de plantilla en curso."],
  "Velg et prosjekt først.":["Select a project first.", "Seleccione primero un proyecto."],
  "Kontroller Property Service i Server Manager.":["Check Property Service in Server Manager.", "Compruebe Property Service en Server Manager."],
  "Prosjektet kan ikke endres under aktiv eksport eller oppstart av oversettelsesmotor.":["The project cannot be changed during an active export or translation engine startup.", "No se puede cambiar el proyecto durante una exportación activa o el inicio del motor de traducción."],
  "WSET-vinduet er ikke tilgjengelig.":["The WSET window is unavailable.", "La ventana de WSET no está disponible."],
  "Lisensen er ikke gyldig. Ulagrede endringer kunne ikke sikkerhetskopieres; ikke avslutt programmet.":["The licence is invalid. Unsaved changes could not be backed up; do not quit the application.", "La licencia no es válida. No se pudo hacer una copia de los cambios sin guardar; no cierre la aplicación."],
  "Ulagret prosjekt fra tidligere økt er låst. Kontakt administrator for gjenoppretting.":["An unsaved project from a previous session is locked. Contact the administrator for recovery.", "Un proyecto sin guardar de una sesión anterior está bloqueado. Contacte con el administrador para recuperarlo."],
  "Fullfør pågående operasjoner før brukerbytte.":["Finish current operations before switching users.", "Termine las operaciones en curso antes de cambiar de usuario."],
  "Universell lisens krever lokal aktivering med passord og betrodd offentlig lisensnøkkel.":["The universal licence requires local activation with a password and a trusted public licence key.", "La licencia universal requiere activación local con contraseña y una clave pública de licencia de confianza."],
  "Fullfør pågående operasjoner eller logg ut først.":["Finish current operations or sign out first.", "Termine las operaciones en curso o cierre sesión primero."],
  "Start førstegangsinnlogging på nytt.":["Restart first-time sign-in.", "Reinicie el primer inicio de sesión."],
  "Logg ut først.":["Sign out first.", "Cierre sesión primero."],
  "Logg inn med passord for å aktivere lokal PIN.":["Sign in with a password to enable a local PIN.", "Inicie sesión con contraseña para activar un PIN local."],
  "Logg inn eller fullfør pågående operasjoner.":["Sign in or finish current operations.", "Inicie sesión o termine las operaciones en curso."],
  "Lagre prosjektendringer før du endrer passord.":["Save project changes before changing your password.", "Guarde los cambios del proyecto antes de cambiar la contraseña."],
  "Passordene er ikke like.":["The passwords do not match.", "Las contraseñas no coinciden."],
  "Kontoen kunne ikke bekreftes.":["The account could not be verified.", "No se pudo verificar la cuenta."],
  "Vent til innloggingen er ferdig.":["Wait until sign-in is complete.", "Espere a que termine el inicio de sesión."],
  "Lokal PIN må fjernes med kontoeierens passord.":["The local PIN must be removed with the account owner's password.", "El PIN local debe eliminarse con la contraseña del titular de la cuenta."],
  "Lisens eller rettigheter er endret. Logg inn på nytt.":["The licence or permissions have changed. Sign in again.", "La licencia o los permisos han cambiado. Inicie sesión de nuevo."],
  "Fullfør pågående operasjoner før du logger ut.":["Finish current operations before signing out.", "Termine las operaciones en curso antes de cerrar sesión."],
  "Lagre prosjektendringer før du logger ut.":["Save project changes before signing out.", "Guarde los cambios del proyecto antes de cerrar sesión."],
  "Fullfør pågående dialog eller operasjon og prøv igjen.":["Finish the current dialog or operation and try again.", "Termine el diálogo o la operación en curso e inténtelo de nuevo."],
  "Den manglende arbeidsmappen er opprettet på nytt.":["The missing workspace folder has been recreated.", "Se ha vuelto a crear la carpeta de trabajo que faltaba."],
  "Logg inn først.":["Sign in first.", "Inicie sesión primero."],
  "Dette prosjektet inneholder kode som WSET må kjøre på PC-en din.":["This project contains code that WSET must run on your PC.", "Este proyecto contiene código que WSET debe ejecutar en su PC."],
  "Brukerøkten er endret.":["The user session has changed.", "La sesión del usuario ha cambiado."],
  "Kryptert passordlagring krever operativsystemets sikre nøkkellager.":["Encrypted password storage requires the operating system's secure key store.", "El almacenamiento cifrado de contraseñas requiere el almacén seguro de claves del sistema operativo."],
  "Passordhvelvet er låst.":["The password vault is locked.", "La bóveda de contraseñas está bloqueada."],
  "Password Vault er ikke tildelt, installert eller godkjent.":["Password Vault is not assigned, installed or approved.", "Password Vault no está asignado, instalado o aprobado."],
  "Ugyldig oppføring.":["Invalid entry.", "Entrada no válida."],
  "Oppføringen er ikke tilgjengelig.":["The entry is unavailable.", "La entrada no está disponible."],
  "Ingen lagret passordverdi.":["No saved password value.", "No hay una contraseña guardada."],
  "Dette erstatter alle egne oppføringer. WSETs eksisterende server- og SMTP-profiler endres ikke.":["This replaces all custom entries. WSET's existing server and SMTP profiles are unchanged.", "Esto sustituye todas las entradas propias. No se modifican los perfiles de servidor y SMTP existentes de WSET."],
  "SMTP-server mangler. Fullfør SMTP-innstillingene eller bruk et eksisterende serveradministrert oppsett uten lokale SMTP-verdier.":["SMTP server missing. Complete the SMTP settings or use an existing server-managed setup without local SMTP values.", "Falta el servidor SMTP. Complete los ajustes SMTP o utilice una configuración gestionada por el servidor sin valores SMTP locales."],
  "SMTP-oppsettet mangler et lagret passord i WSET. Åpne Innstillinger → Kontaktskjema.":["The SMTP setup has no saved password in WSET. Open Settings → Contact form.", "La configuración SMTP no tiene una contraseña guardada en WSET. Abra Ajustes → Formulario de contacto."],
  "Lagre SMTP-passordet før testing.":["Save the SMTP password before testing.", "Guarde la contraseña SMTP antes de probar."],
  "Aktiver SMTP-modus først.":["Enable SMTP mode first.", "Active primero el modo SMTP."],
  "Fyll inn komplett SMTP-oppsett i WSET først.":["Complete the SMTP setup in WSET first.", "Complete primero la configuración SMTP en WSET."],
  "Koble til riktig SFTP- eller FTPS-profil først.":["Connect to the correct SFTP or FTPS profile first.", "Conéctese primero al perfil SFTP o FTPS correcto."],
  "Serverprofilens mapper er endret. Oppdater status før installasjon.":["The server profile directories have changed. Refresh status before installation.", "Las carpetas del perfil del servidor han cambiado. Actualice el estado antes de instalar."],
  "Overføringen er avsluttet, men lokal publiseringshistorikk kunne ikke lagres.":["The transfer has ended, but local publication history could not be saved.", "La transferencia ha terminado, pero no se pudo guardar el historial local de publicación."],
  "Sikker passordlagring er ikke tilgjengelig. Fjern avhukingen for lagring av passord.":["Secure password storage is unavailable. Clear the save password checkbox.", "El almacenamiento seguro de contraseñas no está disponible. Desmarque la opción de guardar la contraseña."],
  "Sikker passordlagring er ikke tilgjengelig.":["Secure password storage is unavailable.", "El almacenamiento seguro de contraseñas no está disponible."],
  "Databaseadministrasjon krever prosjektadministrator og Server Manager.":["Database administration requires a project administrator and Server Manager.", "La administración de bases de datos requiere un administrador del proyecto y Server Manager."],
  "Koble til en verifisert SFTP-profil først.":["Connect to a verified SFTP profile first.", "Conéctese primero a un perfil SFTP verificado."],
  "Ugyldig diagnostikkforespørsel.":["Invalid diagnostics request.", "Solicitud de diagnóstico no válida."],
  "Fjern kun den lokale API-nøkkelen?":["Remove only the local API key?", "¿Eliminar solo la clave API local?"],
  "Konfigurer oppgaveforbindelsen først.":["Configure the task connection first.", "Configure primero la conexión de tareas."],
  "SSH-brukeren finnes ikke i valgt Alwaysdata-konto.":["The SSH user does not exist in the selected Alwaysdata account.", "El usuario SSH no existe en la cuenta de Alwaysdata seleccionada."],
  "Klargjør webrot, CBPM-database og API-forbindelse først.":["Prepare the web root, CBPM database and API connection first.", "Prepare primero la raíz web, la base de datos CBPM y la conexión API."],
  "Kontroller og bind API-registeret før vedlikehold.":["Check and bind the API register before maintenance.", "Compruebe y vincule el registro API antes del mantenimiento."],
  "Installer eller oppgrader Property Service først.":["Install or upgrade Property Service first.", "Instale o actualice primero Property Service."],
  "Direkte oppgradering støttes fra v0.4.7–v0.4.14.":["Direct upgrades are supported from v0.4.7–v0.4.14.", "Se admite la actualización directa desde v0.4.7–v0.4.14."],
  "CBPM: v0.4.7–0.4.15 → v0.4.16. Pause cron-jobber og lukk andre WSET-klienter før du fortsetter. Ta databasebackup først. Eksisterende runtime sikkerhetskopieres; database og konfigurasjon beholdes.":["CBPM: v0.4.7–0.4.15 → v0.4.16. Pause cron jobs and close other WSET clients before continuing. Back up the database first. The existing runtime is backed up; the database and configuration are preserved.", "CBPM: v0.4.7–0.4.15 → v0.4.16. Pause las tareas cron y cierre otros clientes WSET antes de continuar. Haga primero una copia de la base de datos. Se realiza una copia del runtime existente; se conservan la base de datos y la configuración."],
  "Mellomoppgradering ikke verifisert.":["Intermediate upgrade not verified.", "Actualización intermedia no verificada."],
  "Oppgraderingsskript fullført, men API-versjon ikke bekreftet. Kontroller server før nytt forsøk.":["Upgrade script completed, but API version not confirmed. Check the server before retrying.", "Script de actualización completado, pero la versión de la API no está confirmada. Compruebe el servidor antes de reintentar."],
  "Delt prosjektkonfigurasjon krever et tildelt prosjekt og prosjektadministrator.":["Shared project configuration requires an assigned project and a project administrator.", "La configuración compartida requiere un proyecto asignado y un administrador del proyecto."],
  "Velg en eksisterende serverprofil.":["Select an existing server profile.", "Seleccione un perfil de servidor existente."],
  "Online-innlogging samsvarer ikke med lokal konto og enhet.":["Online sign-in does not match the local account and device.", "El inicio de sesión en línea no coincide con la cuenta local y el dispositivo."],
  "Online-rettigheter samsvarer ikke med lokal konto.":["Online permissions do not match the local account.", "Los permisos en línea no coinciden con la cuenta local."],
  "Lisensserveren avviste status. Kontroller prosjekttildeling, rettigheter og ULS v1.0.5.":["The licence server rejected the status. Check project assignment, permissions and ULS v1.0.5.", "El servidor de licencias rechazó el estado. Compruebe la asignación del proyecto, los permisos y ULS v1.0.5."],
  "Kunne ikke kontrollere prosjektkonfigurasjon. Kontroller lisensserver og innlogging.":["Could not check project configuration. Check the licence server and sign-in.", "No se pudo comprobar la configuración del proyecto. Compruebe el servidor de licencias y el inicio de sesión."],
  "Hent ny status fra lisensserveren først.":["Retrieve updated status from the licence server first.", "Obtenga primero el estado actualizado del servidor de licencias."],
  "Velg den godkjente CBPM-utviklingsdatabasen og API-adressen.":["Select the approved CBPM development database and API address.", "Seleccione la base de datos de desarrollo CBPM y la dirección API aprobadas."],
  "API-token må være 64 små heksadesimale tegn.":["The API token must consist of 64 lowercase hexadecimal characters.", "El token API debe contener 64 caracteres hexadecimales en minúscula."],
  "Kun egne profiler kan fjernes.":["Only your own profiles can be removed.", "Solo se pueden eliminar los perfiles propios."],
  "Fjern kun den lokale tilkoblingsprofilen?":["Remove only the local connection profile?", "¿Eliminar solo el perfil de conexión local?"],
  "Endre lokal tjenestebinding?":["Change the local service binding?", "¿Cambiar la vinculación local del servicio?"],
  "Lagre databaseforbindelsen først.":["Save the database connection first.", "Guarde primero la conexión a la base de datos."],
  "Ingen godkjent runtime for denne tjenesten.":["No approved runtime for this service.", "No hay un runtime aprobado para este servicio."],
  "Konfigurer database og API i Server Manager først.":["Configure the database and API in Server Manager first.", "Configure primero la base de datos y la API en Server Manager."],
  "Databaseprofilen samsvarer ikke med CBPM-utviklingspakken.":["The database profile does not match the CBPM development package.", "El perfil de base de datos no coincide con el paquete de desarrollo CBPM."],
  "Prosjektet har et annet aktivt API-endepunkt. Avklar tilkoblingen først.":["The project has a different active API endpoint. Resolve the connection first.", "El proyecto tiene otro endpoint API activo. Resuelva primero la conexión."],
  "Property Service v0.4.16 kan kun installeres på CBPM-utviklingsmiljøet.":["Property Service v0.4.16 can only be installed in the CBPM development environment.", "Property Service v0.4.16 solo se puede instalar en el entorno de desarrollo CBPM."],
  "Eksisterende tjeneste krever en konfigurert API-forbindelse før reparasjon.":["The existing service requires a configured API connection before repair.", "El servicio existente requiere una conexión API configurada antes de la reparación."],
  "Velg et tildelt prosjekt.":["Select an assigned project.", "Seleccione un proyecto asignado."],
  "Lokal filtilgang er begrenset til tildelt prosjekt.":["Local file access is restricted to the assigned project.", "El acceso a archivos locales está limitado al proyecto asignado."],
  "Importer bare moduler fra en kilde du stoler på.":["Only import modules from a source you trust.", "Importe módulos únicamente de fuentes de confianza."],
  "Modulversjonen kunne ikke verifiseres.":["The module version could not be verified.", "No se pudo verificar la versión del módulo."],
  "Modulen kunne ikke verifiseres.":["The module could not be verified.", "No se pudo verificar el módulo."],
  "Moduloperasjonen pågår allerede.":["The module operation is already in progress.", "La operación del módulo ya está en curso."],
  "Koble til riktig nettsted under Server / FTP først.":["Connect to the correct website in Server / FTP first.", "Conéctese primero al sitio web correcto en Server / FTP."],
  "Aktiv serverprofil er endret. Kontroller installasjonsmålet på nytt.":["The active server profile has changed. Check the installation target again.", "El perfil de servidor activo ha cambiado. Compruebe de nuevo el destino de instalación."],
  "Serverprofilens mapper er endret. Hent serverprofil på nytt.":["The server profile directories have changed. Retrieve the server profile again.", "Las carpetas del perfil del servidor han cambiado. Vuelva a obtener el perfil del servidor."],
  "Generer og publiser gjeldende nettsted før privat serveroppsett.":["Generate and publish the current website before private server setup.", "Genere y publique el sitio web actual antes de la configuración privada del servidor."],
  "Registrering avbrutt. Ingen filer endret.":["Registration cancelled. No files changed.", "Registro cancelado. No se modificaron archivos."],
  "Programmodulen kunne ikke verifiseres.":["The application module could not be verified.", "No se pudo verificar el módulo de la aplicación."],
  "Modularkivet finnes ikke lenger. Synkroniser biblioteket.":["The module archive no longer exists. Synchronize the library.", "El archivo del módulo ya no existe. Sincronice la biblioteca."],
  "Prosjektet finnes ikke i prosjektregisteret.":["The project does not exist in the project register.", "El proyecto no existe en el registro de proyectos."],
  "Økten er endret.":["The session has changed.", "La sesión ha cambiado."],
  "Ugyldig bildeforespørsel.":["Invalid image request.", "Solicitud de imagen no válida."],
  "Prosjektet finnes ikke.":["The project does not exist.", "El proyecto no existe."],
  "Lagre prosjektet før du oppretter sikkerhetskopi.":["Save the project before creating a backup.", "Guarde el proyecto antes de crear una copia de seguridad."],
  "Åpne et annet nettsted før du rydder i dette prosjektet.":["Open a different website before cleaning up this project.", "Abra otro sitio web antes de limpiar este proyecto."],
  "Lukk prosjektet før gjenoppretting.":["Close the project before restoring.", "Cierre el proyecto antes de restaurarlo."],
  "Kontroller og reparer avbrutt lagring?":["Check and repair interrupted saving?", "¿Comprobar y reparar el guardado interrumpido?"],
  "Åpne et annet prosjekt eller start WSET på nytt før arkivering.":["Open another project or restart WSET before archiving.", "Abra otro proyecto o reinicie WSET antes de archivar."],
  "Avslutt maloperasjonen og koble fra serveren før sletting.":["Finish the template operation and disconnect from the server before deleting.", "Termine la operación de plantilla y desconéctese del servidor antes de eliminar."],
  "Prosjektet er endret. Oppdater oversikten.":["The project has changed. Refresh the overview.", "El proyecto ha cambiado. Actualice el resumen."],
  "Lagre det åpne prosjektet før du sletter det.":["Save the open project before deleting it.", "Guarde el proyecto abierto antes de eliminarlo."],
  "Vent til synkroniseringen er ferdig før arbeidsområdet endres.":["Wait for synchronization to finish before changing the workspace.", "Espere a que termine la sincronización antes de cambiar el área de trabajo."],
  "Alle undermapper følger hovedmappen.":["All subfolders follow the main folder.", "Todas las subcarpetas siguen a la carpeta principal."],
  "Avslutt maloperasjonen og koble fra serveren først.":["Finish the template operation and disconnect from the server first.", "Termine primero la operación de plantilla y desconéctese del servidor."],
  "Lagre prosjektet før arbeidsområdet endres.":["Save the project before changing the workspace.", "Guarde el proyecto antes de cambiar el área de trabajo."],
  "Prosjektet er endret under kartleggingen. Kjør kontrollen på nytt.":["The project has changed during mapping. Run the check again.", "El proyecto ha cambiado durante el análisis. Vuelva a ejecutar la comprobación."],
  "Fullfør pågående operasjoner og koble fra eiendomsserveren først.":["Finish current operations and disconnect from the property server first.", "Termine las operaciones en curso y desconéctese primero del servidor inmobiliario."],
  "Lagre prosjektet før malbytte eller tilbakeføring.":["Save the project before switching or reverting the template.", "Guarde el proyecto antes de cambiar o revertir la plantilla."],
  "Klargjør malbyttet på nytt.":["Prepare the template switch again.", "Prepare de nuevo el cambio de plantilla."],
  "Prosjektet eller brukerøkten er endret.":["The project or user session has changed.", "El proyecto o la sesión del usuario han cambiado."],
  "Sikkerhetskopien finnes ikke.":["The backup does not exist.", "La copia de seguridad no existe."],
  "Importer bare maler fra kilder du stoler på.":["Only import templates from sources you trust.", "Importe plantillas únicamente de fuentes de confianza."],
  "Importer bare prosjekt-ZIP fra kilder du stoler på.":["Only import project ZIP files from sources you trust.", "Importe archivos ZIP de proyectos únicamente de fuentes de confianza."],
  "Velg prosjekt eller mal.":["Select a project or template.", "Seleccione un proyecto o una plantilla."],
  "Prosjektet har ingen tildelt serverpakke.":["The project has no assigned server package.", "El proyecto no tiene un paquete de servidor asignado."],
  "Prosjektpakken er ikke tilgjengelig på lisensserveren.":["The project package is unavailable on the licence server.", "El paquete del proyecto no está disponible en el servidor de licencias."],
  "Velg en lagringsplass utenfor prosjektmappen.":["Select a storage location outside the project folder.", "Seleccione una ubicación fuera de la carpeta del proyecto."],
  "Prosjektbytte eller oppdatering pågår.":["A project switch or update is in progress.", "Hay un cambio de proyecto o una actualización en curso."],
  "Koble til Property Service.":["Connect to Property Service.", "Conéctese a Property Service."],
  "Registrer gyldig HTTPS-domene og feednavn først.":["Register a valid HTTPS domain and feed name first.", "Registre primero un dominio HTTPS válido y un nombre de feed."],
  "Velg en ZIP-fil utenfor WSET-arbeidsområdet.":["Select a ZIP file outside the WSET workspace.", "Seleccione un archivo ZIP fuera del área de trabajo de WSET."],
  "Bildene kan bare lastes opp til en egen, aktiv annonse eller et utkast med gjeldende revisjon.":["Images can only be uploaded to an active listing of your own or a draft with the current revision.", "Solo se pueden subir imágenes a un anuncio propio activo o a un borrador con la revisión actual."],
  "Velg et bilde under 30 MB.":["Select an image under 30 MB.", "Seleccione una imagen de menos de 30 MB."],
  "Prosjektet er endret; kontroller bildene på serveren.":["The project has changed; check the images on the server.", "El proyecto ha cambiado; compruebe las imágenes en el servidor."],
  "Prosjektet er endret; resultat må kontrolleres i serverregisteret.":["The project has changed; the result must be checked in the server register.", "El proyecto ha cambiado; debe comprobarse el resultado en el registro del servidor."],
  "Eiendomsendringer må gå via Property Service.":["Property changes must go through Property Service.", "Los cambios de propiedades deben pasar por Property Service."],
  "Denne handlingen krever en åpen nettside.":["This action requires an open website.", "Esta acción requiere un sitio web abierto."],
  "Legg prosjektets originale malversjon i Malbibliotek for å hente demoansatte.":["Add the project's original template version to the template library to retrieve demo employees.", "Añada la versión original de la plantilla del proyecto a la biblioteca de plantillas para obtener empleados de demostración."],
  "Prosjektet er endret. Prøv på nytt.":["The project has changed. Try again.", "El proyecto ha cambiado. Inténtelo de nuevo."],
  "Assistentvalg må være boolsk.":["Assistant options must be Boolean.", "Las opciones del asistente deben ser booleanas."],
  "Språkfilen er for stor (maks 1 MB).":["The language file is too large (max 1 MB).", "El archivo de idioma es demasiado grande (máx. 1 MB)."],
  "Språkfilen inneholder ugyldig JSON.":["The language file contains invalid JSON.", "El archivo de idioma contiene JSON no válido."],
  "Velg hovedseksjonen i en nettsidemal med videostøtte.":["Select the main section in a website template that supports video.", "Seleccione la sección principal de una plantilla web compatible con vídeo."],
  "Ugyldig møbeldatabasehandling.":["Invalid furniture database action.", "Acción de base de datos de muebles no válida."],
  "Åpne CBPM-nettstedsprosjektet med installert Furniture Service.":["Open the CBPM website project with Furniture Service installed.", "Abra el proyecto web CBPM con Furniture Service instalado."],
  "Møbelregisteret krever prosjektadministrator med møbel- og serverrettigheter.":["The furniture register requires a project administrator with furniture and server permissions.", "El registro de muebles requiere un administrador del proyecto con permisos de muebles y servidor."],
  "Slett upublisert utkast":["Delete unpublished draft", "Eliminar borrador sin publicar"],
  "Kun valgt upublisert møbelpakke slettes. Publiserte pakker og andre oppføringer beholdes.":["Only the selected unpublished furniture package is deleted. Published packages and other entries are preserved.", "Solo se elimina el paquete de muebles sin publicar seleccionado. Se conservan los paquetes publicados y las demás entradas."],
  "Registeret er endret. Oppdater før distribusjon.":["The register has changed. Refresh before deployment.", "El registro ha cambiado. Actualícelo antes de distribuir."],
  "Valget kan ikke distribueres eller avpubliseres.":["The selection cannot be deployed or unpublished.", "La selección no se puede distribuir ni retirar de publicación."],
  "Hent møbelregister fra database":["Retrieve furniture register from database", "Obtener registro de muebles de la base de datos"],
  "Velg publiseringsklare pakker uten DEMO-status.":["Select packages ready for publication without DEMO status.", "Seleccione paquetes listos para publicar sin estado DEMO."],
  "Avpubliser pakken i publisert register før sletting.":["Unpublish the package in the published register before deleting it.", "Retire el paquete del registro publicado antes de eliminarlo."],
  "Utleiekatalogen krever aktiv utleieside, prosjektadministrator, eiendoms- og serverrettigheter.":["The rental catalogue requires an active rental page, a project administrator, and property and server permissions.", "El catálogo de alquileres requiere una página de alquiler activa, un administrador del proyecto y permisos inmobiliarios y de servidor."],
  "Kun valgt upublisert utleiebolig slettes. Publiserte boliger og andre oppføringer beholdes.":["Only the selected unpublished rental property is deleted. Published properties and other entries are preserved.", "Solo se elimina la propiedad de alquiler sin publicar seleccionada. Se conservan las propiedades publicadas y las demás entradas."],
  "Hent utleieregister fra database":["Retrieve rental register from database", "Obtener registro de alquileres de la base de datos"],
  "Ingen publiseringsklare utleieboliger uten DEMO-status. Endre status i lokal katalog først.":["No rental properties ready for publication without DEMO status. Change the status in the local catalogue first.", "No hay propiedades de alquiler listas para publicar sin estado DEMO. Cambie primero el estado en el catálogo local."],
  "Avpubliser boligen i publisert register før sletting.":["Unpublish the property in the published register before deleting it.", "Retire la propiedad del registro publicado antes de eliminarla."],
  "Database lagret, men lokal revisjon kunne ikke lagres. Hent database før ny lagring.":["Database saved, but the local revision could not be saved. Retrieve the database before saving again.", "Base de datos guardada, pero no se pudo guardar la revisión local. Obtenga la base de datos antes de volver a guardar."],
  "Importer møbelpakker med originale ID-er?":["Import furniture packages with original IDs?", "¿Importar paquetes de muebles con los ID originales?"],
  "Møbelarkivet må ha en gyldig kilde-ID.":["The furniture archive must have a valid source ID.", "El archivo de muebles debe tener un ID de origen válido."],
  "Velg en gyldig møbelpakke før bildeimport.":["Select a valid furniture package before importing images.", "Seleccione un paquete de muebles válido antes de importar imágenes."],
  "Bildet finnes ikke i prosjektet.":["The image does not exist in the project.", "La imagen no existe en el proyecto."],
  "Velg en gyldig bildeplassering.":["Select a valid image location.", "Seleccione una ubicación de imagen válida."],
  "Velg et annet kompatibelt bilde.":["Select another compatible image.", "Seleccione otra imagen compatible."],
  "Foto og logo må erstattes separat.":["Photo and logo must be replaced separately.", "La foto y el logotipo deben sustituirse por separado."],
  "Ingen lagret original.":["No saved original.", "No hay un original guardado."],
  "Fant ikke bildet.":["Image not found.", "No se encontró la imagen."],
  "Denne handlingen støtter ikke ekstra parametere.":["This action does not support additional parameters.", "Esta acción no admite parámetros adicionales."],
  "Kun tildelte prosjekter kan åpnes.":["Only assigned projects can be opened.", "Solo se pueden abrir proyectos asignados."],
  "Administrere prosjektet er ikke inkludert i lisensen.":["Project administration is not included in the licence.", "La administración del proyecto no está incluida en la licencia."],
  "Gjenopprett prosjektet fra Arkiv under Mine prosjekter.":["Restore the project from Archive in My projects.", "Restaure el proyecto desde Archivo en Mis proyectos."],
  "Prosjekt-ID finnes allerede. Åpne det registrerte prosjektet eller velg Opprett kopi.":["Project ID already exists. Open the registered project or select Create copy.", "El ID del proyecto ya existe. Abra el proyecto registrado o seleccione Crear copia."],
  "Velg en ny mappe direkte under Projects.":["Select a new folder directly under Projects.", "Seleccione una carpeta nueva directamente en Projects."],
  "Aktiver Website Security først.":["Enable Website Security first.", "Active primero Website Security."],
  "Velg eksisterende SFTP-profil.":["Select an existing SFTP profile.", "Seleccione un perfil SFTP existente."],
  "Koble til serveren under Server / FTP først.":["Connect to the server in Server / FTP first.", "Conéctese primero al servidor en Server / FTP."],
  "Analytics er AV.":["Analytics is OFF.", "Analytics está desactivado."],
  "Aktiver Website Analytics først.":["Enable Website Analytics first.", "Active primero Website Analytics."],
  "Prosjektet er allerede knyttet til et annet domene.":["The project is already linked to a different domain.", "El proyecto ya está vinculado a otro dominio."],
  "Velg en eksisterende SFTP- eller FTPS-serverprofil.":["Select an existing SFTP or FTPS server profile.", "Seleccione un perfil de servidor SFTP o FTPS existente."],
  "Serverprofilen mangler passord. Koble til under Server / FTP først.":["The server profile has no password. Connect in Server / FTP first.", "El perfil del servidor no tiene contraseña. Conéctese primero en Server / FTP."],
  "Lokal lesenøkkel kan ikke åpnes. Bruk Koble til eksisterende Analytics.":["The local read key cannot be opened. Use Connect to existing Analytics.", "No se puede abrir la clave de lectura local. Use Conectar con Analytics existente."],
  "Nettstedet er allerede knyttet til et annet domene.":["The website is already linked to a different domain.", "El sitio web ya está vinculado a otro dominio."],
  "Analytics krever godkjenning av servermålet eller gjenoppretting av rapporttilgang.":["Analytics requires approval of the server target or restoration of report access.", "Analytics requiere aprobar el destino del servidor o restaurar el acceso a los informes."],
  "Serverprofilen mangler lagret passord. Koble til under Server / FTP først.":["The server profile has no saved password. Connect in Server / FTP first.", "El perfil del servidor no tiene una contraseña guardada. Conéctese primero en Server / FTP."],
  "Analytics: servermålet er endret.":["Analytics: the server target has changed.", "Analytics: el destino del servidor ha cambiado."],
  "Analytics: tidligere MySQL-lagring må avklares før ny database opprettes.":["Analytics: previous MySQL storage must be resolved before creating a new database.", "Analytics: debe resolverse el almacenamiento MySQL anterior antes de crear una base de datos nueva."],
  "Privat Analytics-lagring mangler på serveren.":["Private Analytics storage is missing on the server.", "Falta el almacenamiento privado de Analytics en el servidor."],
  "Analytics-installasjon må godkjennes første gang.":["The first Analytics installation must be approved.", "Debe aprobarse la primera instalación de Analytics."],
  "Kun én samtykkeprovider kan være aktiv.":["Only one consent provider may be active.", "Solo puede estar activo un proveedor de consentimiento."],
  "Gjenopprettet rapporttilgang kan ikke opprette en ny installasjon.":["Restored report access cannot create a new installation.", "El acceso a informes restaurado no puede crear una instalación nueva."],
  "Analytics: godkjent servermål er endret.":["Analytics: the approved server target has changed.", "Analytics: el destino aprobado del servidor ha cambiado."],
  "Aktiver Smart Assistant først.":["Enable Smart Assistant first.", "Active primero Smart Assistant."],
  "Gjenopprett eksisterende Analytics-tilgang først.":["Restore existing Analytics access first.", "Restaure primero el acceso existente a Analytics."],
  "Deaktiver innsamling i eksisterende serverkonfigurasjon; ikke erstatt den.":["Disable collection in the existing server configuration; do not replace it.", "Desactive la recopilación en la configuración existente del servidor; no la sustituya."],
  "Generer nettstedet først.":["Generate the website first.", "Genere primero el sitio web."],
  "Lagre konfigurasjonen utenfor WSET-arbeidsområdet.":["Save the configuration outside the WSET workspace.", "Guarde la configuración fuera del área de trabajo de WSET."],
  "Valgt statistikkområde er AV.":["The selected statistics area is OFF.", "El área de estadísticas seleccionada está desactivada."],
  "Velg Analytics v1.1.0.":["Select Analytics v1.1.0.", "Seleccione Analytics v1.1.0."],
  "Velg Analytics v1.2.0.":["Select Analytics v1.2.0.", "Seleccione Analytics v1.2.0."],
  "Velg Analytics v1.3.0.":["Select Analytics v1.3.0.", "Seleccione Analytics v1.3.0."],
  "Velg Analytics med støtte for møbelstatistikk.":["Select Analytics with support for furniture statistics.", "Seleccione Analytics con compatibilidad con estadísticas de muebles."],
  "Kjør Installer / reparer Analytics med en godkjent modul først.":["Run Install / repair Analytics with an approved module first.", "Ejecute primero Instalar / reparar Analytics con un módulo aprobado."],
  "Koble til serverprofilen under Server / FTP først.":["Connect to the server profile in Server / FTP first.", "Conéctese primero al perfil del servidor en Server / FTP."],
  "Slette denne eksakte søkefrasen fra alle perioder?":["Delete this exact search phrase from all periods?", "¿Eliminar esta frase de búsqueda exacta de todos los periodos?"],
  "Oppdater siste 24 timer først.":["Refresh the last 24 hours first.", "Actualice primero las últimas 24 horas."],
  "Lagre rapporten utenfor WSET-arbeidsområdet.":["Save the report outside the WSET workspace.", "Guarde el informe fuera del área de trabajo de WSET."],
  "Velg en CSV-fil.":["Select a CSV file.", "Seleccione un archivo CSV."],
  "Hendelsen finnes ikke.":["The event does not exist.", "El evento no existe."],
  "Oppdater analysen først.":["Refresh the analytics first.", "Actualice primero el análisis."],
  "Lagre rapportkopien utenfor WSET-arbeidsområdet.":["Save the report copy outside the WSET workspace.", "Guarde la copia del informe fuera del área de trabajo de WSET."],
  "Velg riktig filformat.":["Select the correct file format.", "Seleccione el formato de archivo correcto."],
  "Klargjør Publish og Backup …":["Preparing Publish and Backup …", "Preparando Publish y Backup …"],
  "Velg en tilgjengelig, konfigurert serverprofil.":["Select an available, configured server profile.", "Seleccione un perfil de servidor disponible y configurado."],
  "Serverprofilen mangler lagret passord. Kontakt administrator.":["The server profile has no saved password. Contact the administrator.", "El perfil del servidor no tiene una contraseña guardada. Contacte con el administrador."],
  "En eksport pågår.":["An export is in progress.", "Hay una exportación en curso."],
  "Lagre endringer før filklargjøring?":["Save changes before preparing files?", "¿Guardar los cambios antes de preparar archivos?"],
  "Aktiver Møbler & interiør før overføring.":["Enable Furniture & interior before transferring.", "Active Muebles e interiorismo antes de transferir."],
  "Koble til riktig serverprofil først.":["Connect to the correct server profile first.", "Conéctese primero al perfil del servidor correcto."],
  "Nettstedseksporten mangler eller er utdatert. Generer nettsiden på nytt.":["The website export is missing or outdated. Generate the website again.", "Falta la exportación del sitio web o está desactualizada. Genere el sitio web de nuevo."],
  "Modulversjon endret. Generer på nytt.":["Module version changed. Generate again.", "La versión del módulo ha cambiado. Genere de nuevo."],
  "Dette prosjektet har kun gjenopprettet rapporttilgang. Gjenopprett originalprosjektet før nettstedet publiseres.":["This project only has restored report access. Restore the original project before publishing the website.", "Este proyecto solo tiene acceso restaurado a informes. Restaure el proyecto original antes de publicar el sitio web."],
  "Lokal Analytics-nøkkel kan ikke åpnes. Gjenopprett Analytics-tilgang før publisering.":["The local Analytics key cannot be opened. Restore Analytics access before publishing.", "No se puede abrir la clave local de Analytics. Restaure el acceso a Analytics antes de publicar."],
  "Nettsiden er publisert, men Analytics kunne ikke verifiseres.":["The website was published, but Analytics could not be verified.", "Se publicó el sitio web, pero no se pudo verificar Analytics."],
  "Nettsiden er publisert, men Analytics-status kunne ikke lagres.":["The website was published, but Analytics status could not be saved.", "Se publicó el sitio web, pero no se pudo guardar el estado de Analytics."],
  "Aktiver utleiekatalogen i nettsideprosjektet først.":["Enable the rental catalogue in the website project first.", "Active primero el catálogo de alquileres en el proyecto web."],
  "Lagre prosjektet før utleieoverføring.":["Save the project before transferring rentals.", "Guarde el proyecto antes de transferir alquileres."],
  "Lagre prosjektet før møbeloverføring?":["Save the project before transferring furniture?", "¿Guardar el proyecto antes de transferir muebles?"],
  "Klargjør møbeloverføringen med valgt målprosjekt først.":["Prepare the furniture transfer with the selected target project first.", "Prepare primero la transferencia de muebles con el proyecto de destino seleccionado."],
  "Møbelinnholdet er endret siden klargjøring. Klargjør filene på nytt.":["Furniture content has changed since preparation. Prepare the files again.", "El contenido de muebles ha cambiado desde la preparación. Prepare los archivos de nuevo."],
  "Nettsiden er publisert, men serverbeskyttelsen er ikke verifisert.":["The website was published, but server protection has not been verified.", "Se publicó el sitio web, pero no se ha verificado la protección del servidor."],
  "HTTPS-kontroll ikke fullført. Kontroller domenet og nettverket.":["HTTPS check incomplete. Check the domain and network.", "Comprobación HTTPS incompleta. Compruebe el dominio y la red."],
  "Velg en backup fra dette prosjektets Backup-mappe.":["Select a backup from this project's Backup folder.", "Seleccione una copia de seguridad de la carpeta Backup de este proyecto."],
  "Arbeidsområdet er opptatt.":["The workspace is busy.", "El área de trabajo está ocupada."],
  "Prosjektet er ikke tildelt denne økten.":["The project is not assigned to this session.", "El proyecto no está asignado a esta sesión."],
  "Fullfør pågående operasjoner, malbytte og koble fra eiendomsserveren før oppdatering.":["Finish current operations and template switching, and disconnect from the property server before updating.", "Termine las operaciones y el cambio de plantilla, y desconéctese del servidor inmobiliario antes de actualizar."],
  "Prosjektet er endret. Kontroller oppdateringen på nytt.":["The project has changed. Check the update again.", "El proyecto ha cambiado. Compruebe de nuevo la actualización."],
  "Fullfør lagring eller forkast ulagrede endringer før du avslutter WSET.":["Finish saving or discard unsaved changes before quitting WSET.", "Termine de guardar o descarte los cambios sin guardar antes de cerrar WSET."],
  "WSET kunne ikke starte":["WSET could not start", "WSET no pudo iniciarse"],
  "Meglere":["Agents", "Agentes inmobiliarios"],
  "Rediger meglere":["Edit agents", "Editar agentes"],
  "Bruk standardmeglere":["Use default agents", "Usar agentes predeterminados"],
  "Velg meglere for denne eiendommen":["Choose agents for this property", "Elegir agentes para esta propiedad"],
  "Utilgjengelig megler":["Unavailable agent", "Agente no disponible"],
  "Bedriftens kontaktinformasjon vises.":["Company contact information is shown.", "Se muestra la información de contacto de la empresa."],
  "+ Legg til megler":["+ Add agent", "+ Añadir agente"],
  "Velg megler …":["Choose agent …", "Elegir agente …"],
  "Velg megler":["Choose agent", "Elegir agente"],
  "Fjern megler":["Remove agent", "Eliminar agente"],
  "Oppgrader Property Service til v0.4.14.":["Upgrade Property Service to v0.4.14.", "Actualice Property Service a v0.4.14."],
  "Standardmeglere på boligannonser":["Default agents for property listings", "Agentes predeterminados de los anuncios"],
  "Velg medarbeidere i ønsket rekkefølge. Valget gjelder boligannonser som bruker standardmeglere. Ingen valgte viser bedriftens kontaktinformasjon.":["Choose employees in the desired order. Applies to listings using default agents. Select none to show company contact information.", "Seleccione empleados en el orden deseado. Se aplica a anuncios con agentes predeterminados. Sin selección, se muestra el contacto de la empresa."],
  "Meglertildeling støttes ikke for denne tjenesteversjonen.":["Agent assignment is not supported by this service version.", "Esta versión del servicio no admite la asignación de agentes."],
  "Velg kun tilgjengelige medarbeidere fra nettstedets register.":["Select only available employees from the website register.", "Seleccione únicamente empleados disponibles del registro web."],

  "Kontoinformasjon":["Account information","Información de la cuenta"],
  "Lisens og tilgang":["License and access","Licencia y acceso"],
  "Administrer konto, lisens og sikkerhet.":["Manage your account, license and security.","Administra tu cuenta, licencia y seguridad."],
  "Synkroniser":["Synchronize","Sincronizar"],
  "Oppstart og bakgrunnskjøring":["Startup and background operation","Inicio y ejecución en segundo plano"],
  "Start WSET automatisk med Windows":["Start WSET automatically with Windows","Iniciar WSET automáticamente con Windows"],
  "Starter når du logger inn i Windows.":["Starts when you sign in to Windows.","Se inicia al iniciar sesión en Windows."],
  "Start minimert i systemstatusfeltet":["Start minimized to the system tray","Iniciar minimizado en la bandeja del sistema"],
  "Vis ikke vinduet ved automatisk oppstart.":["Hide the window on automatic startup.","Ocultar la ventana en el inicio automático."],
  "Fortsett i bakgrunnen når vinduet lukkes":["Keep running in the background when the window closes","Seguir ejecutando en segundo plano al cerrar la ventana"],
  "X skjuler WSET. Avslutt via ikonet ved klokken.":["X hides WSET. Quit from the system tray icon.","X oculta WSET. Sal desde el icono de la bandeja del sistema."],
  "Oppstart med Windows og systemstatusfelt krever installert Windows-utgave.":["Windows startup and system tray require the installed Windows edition.","El inicio con Windows y la bandeja requieren la edición instalada para Windows."],
  "Brukerkonto":["User account", "Cuenta de usuario"],
  "Brukerinfo":["User information", "Información del usuario"],
  "Bruker":["User", "Usuario"],
  "Aktiv lisens":["Active license", "Licencia activa"],
  "Lisenstype":["License type", "Tipo de licencia"],
  "Gyldig til":["Valid until", "Válida hasta"],
  "Prøvelisens":["Trial license", "Licencia de prueba"],
  "Månedslisens":["Monthly license", "Licencia mensual"],
  "Årslisens":["Annual license", "Licencia anual"],
  "Permanent lisens":["Perpetual license", "Licencia permanente"],
  "Intern utviklerlisens":["Internal developer license", "Licencia interna de desarrollo"],
  "Min profil":["My profile", "Mi perfil"],
  "Min lisens":["My license", "Mi licencia"],
  "Bytt bruker":["Switch user", "Cambiar usuario"],
  "Logg ut":["Sign out", "Cerrar sesión"],
  "Logg inn":["Sign in", "Iniciar sesión"],
  "Velkommen til WSET":["Welcome to WSET", "Bienvenido a WSET"],
  "Logg inn på din brukerkonto":["Sign in to your account", "Inicia sesión en tu cuenta"],
  "E-postadresse":["Email address", "Correo electrónico"],
  "E-post eller brukernavn":["Email or username", "Correo electrónico o nombre de usuario"],
  "Brukernavn":["Username", "Nombre de usuario"],
  "Glemt passord?":["Forgot password?", "¿Olvidaste tu contraseña?"],
  "Jeg har en kode":["I have a code", "Tengo un código"],
  "Logg inn med PIN":["Sign in with PIN", "Iniciar sesión con PIN"],
  "Innlogging og sikkerhet":["Sign-in and security", "Inicio de sesión y seguridad"],
  "Endre ditt personlige passord":["Change your personal password", "Cambia tu contraseña personal"],
  "Personlig PIN":["Personal PIN", "PIN personal"],
  "Rask innlogging på denne PC-en":["Quick sign-in on this PC", "Inicio rápido en este equipo"],
  "Opprett ditt passord":["Create your password", "Crea tu contraseña"],
  "Førstegangspassordet må erstattes før du kan åpne WSET. Bruk minst 8 tegn.":["Replace your temporary password before opening WSET. Use at least 8 characters.", "Cambia tu contraseña temporal antes de abrir WSET. Usa al menos 8 caracteres."],
  "Nytt passord":["New password", "Nueva contraseña"],
  "Gjenta nytt passord":["Repeat new password", "Repite la nueva contraseña"],
  "Opprett passord":["Create password", "Crear contraseña"],
  "Gjeldende passord":["Current password", "Contraseña actual"],
  "Bruk minst 8 tegn. Etter passordbyttet må du logge inn på nytt.":["Use at least 8 characters. Sign in again after changing your password.", "Usa al menos 8 caracteres. Vuelve a iniciar sesión después de cambiar la contraseña."],
  "Opprett PIN-kode":["Create PIN", "Crear PIN"],
  "Endre PIN-kode":["Change PIN", "Cambiar PIN"],
  "Seks sifre. Gjelder bare denne kontoen på denne PC-en. Passordet beholdes som alternativ.":["Six digits. Applies only to this account on this PC. Password sign-in remains available.", "Seis dígitos. Solo para esta cuenta en este equipo. Puedes seguir usando tu contraseña."],
  "Gjenta PIN":["Repeat PIN", "Repite el PIN"],
  "Lagre PIN":["Save PIN", "Guardar PIN"],
  "Fjern PIN-innlogging":["Remove PIN sign-in", "Eliminar inicio con PIN"],
  "Du vil fortsatt kunne logge inn med passord.":["You can still sign in with your password.", "Podrás seguir iniciando sesión con tu contraseña."],
  "Fjern PIN":["Remove PIN", "Eliminar PIN"],
  "Glemt passord":["Forgot password", "Contraseña olvidada"],
  "Oppgi e-postadresse eller brukernavn. Dersom kontoen finnes, sendes en gjenopprettingskode eller lenke til registrert e-post.":["Enter your email or username. If the account exists, a recovery code or link will be sent to its registered email.", "Indica tu correo o usuario. Si la cuenta existe, se enviará un código o enlace de recuperación al correo registrado."],
  "Send gjenoppretting":["Send recovery request", "Enviar solicitud de recuperación"],
  "Opprett nytt passord":["Create a new password", "Crear nueva contraseña"],
  "Lim inn engangskoden eller gjenopprettingslenken fra e-posten. Bruk minst 8 tegn.":["Paste the one-time code or recovery link from your email. Use at least 8 characters.", "Pega el código de un solo uso o el enlace del correo. Usa al menos 8 caracteres."],
  "Engangskode eller lenke":["One-time code or link", "Código de un solo uso o enlace"],
  "Tilbakestill passord":["Reset password", "Restablecer contraseña"],
  "Aktiv på denne PC-en":["Active on this PC", "Activo en este equipo"],
  "PIN sperret. Logg inn med passord.":["PIN locked. Sign in with your password.", "PIN bloqueado. Inicia sesión con tu contraseña."],
  "PIN sperret – opprett en ny.":["PIN locked – create a new one.", "PIN bloqueado: crea uno nuevo."],
  "PIN tilhører en annen konto på denne PC-en.":["PIN belongs to another account on this PC.", "El PIN pertenece a otra cuenta en este equipo."],
  "Fjern lokal PIN":["Remove local PIN", "Eliminar PIN local"],
  "Sikker lagring ikke tilgjengelig":["Secure storage unavailable", "Almacenamiento seguro no disponible"],
  "Passordet er endret. Logg inn med nytt passord.":["Password changed. Sign in with your new password.", "Contraseña cambiada. Inicia sesión con la nueva contraseña."],
  "Passord endret. Logg inn på nytt.":["Password changed. Sign in again.", "Contraseña cambiada. Vuelve a iniciar sesión."],
  "Førstegangsinnlogging avbrutt.":["First sign-in cancelled.", "Primer inicio de sesión cancelado."],

  "Vis passord":["Show password", "Mostrar contraseña"],
  "Skjul passord":["Hide password", "Ocultar contraseña"],
  "Husk innlogging":["Remember sign-in", "Recordar sesión"],
  "Husk e-postadresse":["Remember email address", "Recordar correo electrónico"],
  "Administrator · denne PC-en":["Administrator · this PC", "Administrador · este equipo"],
  "Eksisterende lokale prosjekter beholdes.":["Existing local projects are retained.", "Se conservan los proyectos locales existentes."],
  "Testinnstillinger":["Test settings", "Ajustes de prueba"],
  "Lisensserver (test)":["License server (test)", "Servidor de licencias (prueba)"],
  "Lisensserver – testinnstillinger":["License server – test settings", "Servidor de licencias – ajustes de prueba"],
  "Lisensserver":["License server", "Servidor de licencias"],
  "Adresse til lokal testserver eller kompatibel ekstern HTTPS-server. Innstillingen lagres på denne PC-en.":["Address of the local test server or compatible external HTTPS server. Stored on this PC.", "Dirección del servidor local de prueba o del servidor HTTPS externo compatible. Se guarda en este equipo."],
  "Aktiv WSET-lisens":["Active WSET license", "Licencia WSET activa"],
  "Ingen utløpsdato":["No expiration date", "Sin fecha de caducidad"],
  "Kontrollerer lisens …":["Checking license …", "Comprobando licencia …"],
  "Systemadministrator":["System administrator", "Administrador del sistema"],
  "Administrer nettsted og innhold på ett sted.":["Manage your website and content in one place.", "Gestiona tu sitio web y contenido en un solo lugar."],
  "Eiendommer og prosjekter":["Properties and projects", "Propiedades y proyectos"],
  "Møbelpakker og medier":["Furniture packages and media", "Paquetes de muebles y medios"],
  "Publisering og moduler":["Publishing and modules", "Publicación y módulos"],
  "Administreres i Universal License Manager.":["Managed in Universal License Manager.", "Se administra en Universal License Manager."],
  "eller":["or", "o"],
  "Maks. brukere":["Max. users", "Máx. usuarios"],
  "Maks. enheter":["Max. devices", "Máx. dispositivos"],
  "Maks. prosjekter":["Max. projects", "Máx. proyectos"],
  "Utløpsdato":["Expiration date", "Fecha de caducidad"],
  "Rolle":["Role", "Rol"],
  "Lisens":["License", "Licencia"],
  "Lagre prosjektendringer før brukerbytte.":["Save project changes before switching users.", "Guarda los cambios del proyecto antes de cambiar de usuario."],
  "Standard servermappe":["Default server directory", "Carpeta predeterminada del servidor"],
  "Mappen som åpnes ved tilkobling. Påvirker ikke SMTP-installasjonsmålet.":["Directory opened on connection. Does not affect the SMTP installation target.", "Carpeta que se abre al conectar. No afecta al destino de instalación SMTP."],
  "Kontomappe utenfor webrot":["Account directory outside web root", "Carpeta de cuenta fuera de la raíz web"],
  "Offentlig webrot":["Public web root", "Raíz web pública"],
  "Kontomappe og webrot brukes av SMTP. La kontomappen stå tom hvis SMTP ikke skal installeres fra denne profilen.":["SMTP uses the account directory and web root. Leave the account directory blank if this profile will not install SMTP.", "SMTP usa la carpeta de cuenta y la raíz web. Deje la carpeta vacía si no va a instalar SMTP desde este perfil."],
  "Oppdater serverstatus":["Refresh server status", "Actualizar estado del servidor"],
  "Kontrollerer status …":["Checking status …", "Comprobando estado …"],
  "Ukjent serverprofil":["Unknown server profile", "Perfil de servidor desconocido"],
  "Koble til serveren under Server / FTP.":["Connect to the server under Server / FTP.", "Conecte al servidor en Servidor / FTP."],
  "SMTP-installasjon krever SFTP eller FTPS.":["SMTP installation requires SFTP or FTPS.", "La instalación SMTP requiere SFTP o FTPS."],
  "Serveroperasjon pågår.":["Server operation in progress.", "Operación del servidor en curso."],
  "Definer kontomappe og offentlig webrot under Server / FTP → Tilkoblinger.":["Set account directory and public web root under Server / FTP → Connections.", "Configure la carpeta de cuenta y la raíz web pública en Servidor / FTP → Conexiones."],
  "Serverprofil klar. Installasjonsmål kontrolleres før overføring.":["Server profile ready. Installation target is checked before transfer.", "Perfil listo. Se comprueba el destino antes de transferir."],
  "Serverstatus utilgjengelig":["Server status unavailable", "Estado del servidor no disponible"],
  "Kunne ikke hente serverstatus. Prøv Oppdater serverstatus.":["Could not retrieve server status. Try Refresh server status.", "No se pudo obtener el estado. Pruebe Actualizar estado del servidor."],
  "Kunne ikke hente verifikasjonsstatus.":["Could not retrieve verification status.", "No se pudo obtener el estado de verificación."],
  "Registrer HTTPS-domene i prosjektinformasjonen.":["Register the HTTPS domain in project information.", "Registre el dominio HTTPS en la información del proyecto."],
  "Ikke verifisert":["Not verified", "No verificado"],
  "Styrer kontaktskjemaer og SMTP-innstillinger for nettsiden.":["Manage the website contact forms and SMTP settings.", "Gestiona los formularios de contacto y la configuración SMTP del sitio web."],
  "1. Skjema og personvern":["1. Form and privacy", "1. Formulario y privacidad"],
  "2. SMTP-innstillinger":["2. SMTP settings", "2. Configuración SMTP"],
  "3. Testing og verifisering":["3. Testing and verification", "3. Pruebas y verificación"],
  "4. Installasjon på webhotellet":["4. Web hosting installation", "4. Instalación en el alojamiento web"],
  "Bedriftens e-post":["Company email", "Correo electrónico de la empresa"],
  "Leverandørprofil (kun server, port og kryptering)":["Provider preset (server, port and encryption only)", "Perfil del proveedor (solo servidor, puerto y cifrado)"],
  "Lokal test fra denne PC-en":["Local test from this PC", "Prueba local desde este PC"],
  "Lokal test kan kjøres i demomodus uten å lagre prosjektet. Lagre før testing fra webhotellet.":["A local test can run in demo mode without saving the project. Save before testing from the web host.", "La prueba local puede ejecutarse en modo demo sin guardar el proyecto. Guarde antes de probar desde el alojamiento web."],
  "Kontrollerer SMTP-tilkobling og autentisering fra denne PC-en, ikke fra webhotellet.":["Checks SMTP connection and authentication from this PC, not from the web host.", "Comprueba la conexión SMTP y la autenticación desde este PC, no desde el alojamiento web."],
  "Publisert kontaktskjema – webhotellet":["Published contact form – web host", "Formulario de contacto publicado – alojamiento web"],
  "Publisering og sikkerhet":["Publication and security", "Publicación y seguridad"],
  "Starter …":["Starting …", "Iniciando …"],
  "Fullførte kontrollpunkter":["Completed checkpoints", "Puntos de control completados"],
  "Venter":["Waiting", "En espera"],
  "Ikke avslutt WSET mens operasjonen pågår.":["Do not close WSET while the operation is running.", "No cierres WSET mientras se realiza la operación."],
  "Operasjonen er fullført.":["The operation is complete.", "La operación ha finalizado."],
  "Operasjonen er avsluttet. Les feilmeldingen før du prøver igjen.":["The operation has ended. Read the error before trying again.", "La operación ha terminado. Lee el error antes de volver a intentarlo."],
  "Avbrutt":["Interrupted", "Interrumpido"],
  "Kontrollerer prosjekt og mal":["Checking project and template", "Comprobando proyecto y plantilla"],
  "Kopierer og verifiserer prosjektfiler":["Copying and verifying project files", "Copiando y verificando archivos del proyecto"],
  "Oppdaterer kandidatens malfiler":["Updating candidate template files", "Actualizando archivos de la plantilla candidata"],
  "Validerer at prosjektinnholdet er bevart":["Validating preserved project content", "Validando la conservación del contenido"],
  "Åpner forhåndsvisning":["Opening preview", "Abriendo vista previa"],
  "Kontrollerer godkjent kandidat":["Checking approved candidate", "Comprobando candidato aprobado"],
  "Kopierer isolert byggemappe":["Copying isolated build directory", "Copiando directorio de compilación aislado"],
  "Installerer avhengigheter og bygger nettsiden":["Installing dependencies and building website", "Instalando dependencias y compilando el sitio web"],
  "Validerer kandidat og prosjekt på nytt":["Revalidating candidate and project", "Revalidando candidato y proyecto"],
  "Forbereder sikkerhetskopi og historikk":["Preparing backup and history", "Preparando copia de seguridad e historial"],
  "Aktiverer ny mal og beholder originalen":["Activating new template and retaining original", "Activando nueva plantilla y conservando el original"],
  "Oppdaterer malfiler i prosjektmappen":["Updating template files in the project folder", "Actualizando archivos de plantilla en la carpeta del proyecto"],
  "Prosjektmappen er beholdt. Originalfilene er sikkerhetskopiert. Ingen filer er sendt til webhotellet.":["The project folder has been retained. Original files have been backed up. No files have been sent to the web host.", "Se conserva la carpeta del proyecto. Se ha realizado una copia de los archivos originales. No se han enviado archivos al alojamiento web."],
  "Laster inn oppdatert prosjekt":["Loading updated project", "Cargando proyecto actualizado"],
  "Klargjør nettsidemal":["Preparing website template", "Preparando plantilla web"],
  "Oppdaterer nettsidemal":["Updating website template", "Actualizando plantilla web"],
  "Bytter nettsidemal":["Switching website template", "Cambiando plantilla web"],
  "Nettsidemalen er oppdatert.":["The website template has been updated.", "La plantilla web se ha actualizado."],
  "Originalprosjektet er beholdt som sikkerhetskopi. Ingen filer er sendt til webhotellet.":["The original project is retained as a backup. No files have been uploaded.", "El proyecto original se conserva como copia de seguridad. No se han subido archivos."],
  "Kartlegging ferdig. Avklaringer er kontrollpunkter du gjennomgår i kandidaten, ikke tekniske blokkeringer.":["Mapping complete. Review items are checks in the candidate, not technical blockers.", "Mapeo completo. Las aclaraciones son comprobaciones del candidato, no bloqueos técnicos."],
  "Kartlegging ferdig. Ingen avklaringer eller blokkeringer.":["Mapping complete. No review items or blockers.", "Mapeo completo. Sin aclaraciones ni bloqueos."],
  "Ingen filer er endret. Ved «Må avklares»: klargjør kandidaten, kontroller punktene i forhåndsvisningen og bekreft samlet. Ved «Blokkerer»: rett avviket før ny kontroll.":["No files have changed. For review items, prepare the candidate, check the preview and confirm together. For blockers, correct the issue before checking again.", "No se han modificado archivos. Para aclaraciones, prepara el candidato, comprueba la vista previa y confirma en conjunto. Para bloqueos, corrige el problema antes de volver a comprobar."],
  "Klargjør midlertidig kandidat. Originalprosjektet endres ikke.":["Preparing temporary candidate. The original project is unchanged.", "Preparando candidato temporal. El proyecto original no cambia."],
  "Midlertidig kandidat med ditt lagrede innhold. Gjennomgå design, avklaringer og filendringer før godkjenning. Egne innstillinger beholdes.":["Temporary candidate with your saved content. Review design, review items and file changes before approval. Your settings are retained.", "Candidato temporal con tu contenido guardado. Revisa diseño, aclaraciones y cambios antes de aprobar. Se conservan tus ajustes."],
  "Vis avklaringer":["Show review items", "Ver aclaraciones"],
  "Slik avklarer du:":["How to review:", "Cómo revisar:"],
  "Slik retter du:":["How to resolve:", "Cómo resolver:"],
  "Oppgavetittel *":["Task title *", "Título de la tarea *"],
  "Skriv oppgavetittel":["Enter task title", "Escribe el título"],
  "Legg til notater eller instruksjoner":["Add notes or instructions", "Añade notas o instrucciones"],
  "Prioritet":["Priority", "Prioridad"],
  "Status":["Status", "Estado"],
  "Lav":["Low", "Baja"],
  "Middels":["Medium", "Media"],
  "Høy":["High", "Alta"],
  "Ikke startet":["Not started", "Sin iniciar"],
  "Pågår":["In progress", "En curso"],
  "Fullført":["Completed", "Completada"],
  "Forfallsdato":["Due date", "Fecha de vencimiento"],
  "Tildelt":["Assigned to", "Asignada a"],
  "Påminnelse":["Reminder", "Recordatorio"],
  "På forfallsdagen":["On due date", "En la fecha de vencimiento"],
  "Dagen før":["Day before", "El día anterior"],
  "Viktig":["Important", "Importante"],
  "Vis på oversikt":["Show on overview", "Mostrar en resumen"],
  "Hurtigvalg":["Quick options", "Opciones rápidas"],
  "I dag":["Today", "Hoy"],
  "I morgen":["Tomorrow", "Mañana"],
  "Denne uken":["This week", "Esta semana"],
  "Deloppgaver":["Subtasks", "Subtareas"],
  "Legg til deloppgave":["Add subtask", "Añadir subtarea"],
  "Skriv deloppgave …":["Enter subtask …", "Escribe una subtarea …"],
  "Aktivitet":["Activity", "Actividad"],
  "Sist oppdatert":["Last updated", "Última actualización"],
  "Ikke registrert":["Not recorded", "No registrado"],
  "Oppgave":["Task", "Tarea"],
  "Rediger oppgave":["Edit task", "Editar tarea"],
  "Legg til oppgave i prosjektet":["Add a task to the project", "Añadir una tarea al proyecto"],
  "Legg til oppgave":["Add task", "Añadir tarea"],
  "Legg til ny oppgave …":["Add new task …", "Añadir nueva tarea …"],
  "Hurtighandlinger":["Quick actions", "Acciones rápidas"],
  "Snarveier til vanlige oppgaver":["Shortcuts to common tasks", "Accesos directos a tareas habituales"],
  "Ingen oppgaver i dette utvalget.":["No tasks in this view.", "No hay tareas en esta vista."],
  "Siste publisering":["Last publication", "Última publicación"],
  "Ikke bekreftet":["Not confirmed", "Sin confirmar"],
  "Ingen bekreftet publisering":["No confirmed publication", "No hay publicación confirmada"],
  "Bekreftet overføring · live ikke kontrollert":["Confirmed transfer · live site not checked", "Transferencia confirmada · sitio en vivo sin verificar"],
  "Åpne Publish":["Open Publish","Abrir Publish"],
  "Åpne Backup":["Open Backup","Abrir Backup"],
  "Gå til Server / FTP":["Go to Server / FTP","Ir a Servidor / FTP"],
  "Vis separate ZIP-filer":["Show separate ZIP files","Ver archivos ZIP separados"],
  "Gjenopprett Publish":["Restore Publish","Restaurar Publish"],
  "Nettsiden genereres til prosjektets Publish-mappe. En komplett, datert ZIP lagres automatisk i Backup. Ingen filer overføres til serveren.":["The website is generated in the project's Publish folder. A complete dated ZIP is automatically saved in Backup. No files are transferred to the server.","El sitio web se genera en la carpeta Publish del proyecto. Se guarda automáticamente un ZIP completo con fecha en Backup. No se transfieren archivos al servidor."],
  "Velg offentlig mappe og generer nettsiden.":["Select the public folder and generate the website.","Selecciona la carpeta pública y genera el sitio web."],
  "Genererer Publish og Backup …":["Generating Publish and Backup …","Generando Publish y Backup …"],
  "Publish er tom. Generer nettsiden først.":["Publish is empty. Generate the website first.","Publish está vacía. Genera primero el sitio web."],
  "Publish – siste vellykkede generering. Backup – komplette daterte ZIP-filer.":["Publish – latest successful generation. Backup – complete dated ZIP files.","Publish – última generación correcta. Backup – archivos ZIP completos con fecha."],
  "Manuell FTP er ikke transaksjonssikker. Bruk direkte publisering for å bevare eksisterende serverdata.":["Manual FTP is not transactional. Use direct publication to preserve existing server data.","El FTP manual no es transaccional. Usa la publicación directa para conservar los datos existentes del servidor."],

  "Velg video":["Select video","Seleccionar vídeo"],
  "Bytt video":["Change video","Cambiar vídeo"],
  "Bruk valgt bilde":["Use selected image","Usar imagen seleccionada"],
  "Bruk valgt video":["Use selected video","Usar vídeo seleccionado"],
  "Ingen medier valgt":["No media selected","Ningún medio seleccionado"],
  "Fjern valg":["Clear selection","Quitar selección"],
  "Velg et medie for å se forhåndsvisning.":["Select media to preview.","Selecciona un medio para previsualizarlo."],
  "Importert til mediebiblioteket. Velg Bruk for å knytte til feltet.":["Imported into the media library. Select Use to assign it.","Importado a la biblioteca. Selecciona Usar para asignarlo."],

  "Valgt nettsideversjon":["Selected website version","Versión web seleccionada"],
  "Velg global versjon":["Select global version","Seleccionar versión global"],
  "Identitet og personlighet":["Identity and personality","Identidad y personalidad"],
  "Språk og samtale":["Language and conversation","Idioma y conversación"],
  "Avanserte innstillinger":["Advanced settings","Configuración avanzada"],
  "Bruk hurtigvalg":["Apply quick actions","Aplicar accesos rápidos"],
  "Knappetekst":["Button label","Texto del botón"],
  "Velg en Smart Assistant-versjon under Oversikt → Moduler.":["Select a Smart Assistant version under Overview → Modules.","Selecciona una versión de Smart Assistant en Resumen → Módulos."],

  "Programmodul":["Application module", "Módulo de aplicación"],
  "Nettsidemodul":["Website module", "Módulo web"],
  "Valgt programversjon":["Selected application version", "Versión de aplicación seleccionada"],
  "Velg programversjon":["Select application version", "Seleccionar versión de aplicación"],
  "Fjern versjonsvalg":["Clear version selection", "Quitar selección de versión"],
  "Ikke valgt":["Not selected", "No seleccionado"],
  "Lokal oversettelsesmotor":["Local translation engine", "Motor de traducción local"],
  "Integrasjon kommer i v1.0.29. Eksisterende oversettelse er uendret.":["Integration follows in v1.0.29. Existing translation is unchanged.", "La integración llegará en v1.0.29. La traducción actual no cambia."],
  "Nyeste versjon":["Latest version", "Última versión"],
  "Importerte versjoner":["Imported versions", "Versiones importadas"],
  "Åpne modulbibliotek":["Open module library", "Abrir biblioteca de módulos"],
  "Rediger nettsted":["Edit website", "Editar sitio web"],
  "Prosjektets moduler":["Project modules", "Módulos del proyecto"],
  "Aktivt prosjekt":["Active project", "Proyecto activo"],
  "Modulbibliotek":["Module library", "Biblioteca de módulos"],
  "Importer modul-ZIP":["Import module ZIP", "Importar ZIP del módulo"],
  "Synkroniser":["Synchronize", "Sincronizar"],
  "Administrer modulbiblioteket og modulene i valgt prosjekt.":["Manage the module library and modules in the selected project.", "Gestiona la biblioteca de módulos y los módulos del proyecto seleccionado."],
  "Ingen moduler tilknyttet prosjektet.":["No modules assigned to the project.", "No hay módulos asignados al proyecto."],
  "Ingen moduler importert. Importer en modul-ZIP for å komme i gang.":["No imported modules. Import a module ZIP to get started.", "No hay módulos importados. Importa un ZIP de módulo para empezar."],
  "Arkiverte modulversjoner":["Archived module versions", "Versiones de módulos archivadas"],
  "Arkiver versjon":["Archive version", "Archivar versión"],
  "Gjenopprett versjon":["Restore version", "Restaurar versión"],
  "Tilknyttet prosjektet":["Assigned to project", "Asignado al proyecto"],
  "Ikke kompatibel":["Incompatible", "No compatible"],
  "Modulversjon mangler":["Module version missing", "Falta la versión del módulo"],
  "Velg versjon":["Select version", "Seleccionar versión"],
  "Bytt versjon":["Change version", "Cambiar versión"],
  "Konfigurer":["Configure", "Configurar"],
  "Bruk i prosjekt":["Use in project", "Usar en proyecto"],
  "Aktivert":["Enabled", "Activado"],
  "Deaktivert":["Disabled", "Desactivado"],
  "Aktiver":["Enable", "Activar"],
  "Deaktiver":["Disable", "Desactivar"],
  "+ Legg til modul":["+ Add module", "+ Añadir módulo"],
  "Fjern modul fra prosjekt":["Remove module from project", "Eliminar módulo del proyecto"],
  "Fjern fra prosjekt":["Remove from project", "Eliminar del proyecto"],
  "Arkiver modulversjon":["Archive module version", "Archivar versión del módulo"],
  "Modulfiler som må kontrolleres":["Module files requiring review", "Archivos de módulo que requieren revisión"],
  "Modul-ZIP i arbeidsområdet":["Module ZIPs in workspace", "ZIP de módulos en el espacio de trabajo"],
  "Kontrollerer modulbiblioteket …":["Checking module library …", "Comprobando biblioteca de módulos …"],

  "Administrer alle nettsteder i arbeidsområdet.":["Manage all websites in your workspace.", "Gestiona todos los sitios web del espacio de trabajo."],
  "Nytt nettsted":["New website", "Nuevo sitio web"],
  "Åpne nettsted":["Open website","Abrir sitio web"],
  "Åpne prosjektmappe":["Open project folder","Abrir carpeta del proyecto"],
  "Opprett sikkerhetskopi":["Create backup","Crear copia de seguridad"],
  "Gjenopprett sikkerhetskopi":["Restore backup","Restaurar copia de seguridad"],
  "Åpne et eksisterende prosjekt":["Open an existing project","Abrir un proyecto existente"],
  "Lagre en komplett prosjektbackup":["Save a complete project backup","Guardar una copia completa del proyecto"],
  "Gjenopprett et eksisterende prosjekt":["Restore an existing project","Restaurar un proyecto existente"],
  "Velg nettsted":["Select website","Seleccionar sitio web"],
  "Velg lagringsmappe":["Choose destination folder","Elegir carpeta de destino"],
  "Ingen tilgjengelige prosjekter å sikkerhetskopiere.":["No projects available for backup.","No hay proyectos disponibles para la copia de seguridad."],
  "Sikkerhetskopien inneholder lagrede prosjektdata og oppgaver. Velg en mappe utenfor prosjektet. Serverdata og passord er ikke inkludert.":["The backup contains saved project data and tasks. Choose a folder outside the project. Server data and passwords are not included.","La copia contiene los datos y las tareas guardados. Elige una carpeta fuera del proyecto. No incluye datos del servidor ni contraseñas."],
  "Importer ZIP":["Import ZIP", "Importar ZIP"],
  "Nettsteder":["Websites", "Sitios web"],
  "Åpent prosjekt":["Open project", "Proyecto abierto"],
  "Med domene":["With domain", "Con dominio"],
  "Uten domene":["Without domain", "Sin dominio"],
  "Maler i bruk":["Templates in use", "Plantillas en uso"],
  "Søk etter nettsted, kunde eller domene":["Search website, customer or domain", "Buscar sitio web, cliente o dominio"],
  "Filtrer prosjekter":["Filter projects", "Filtrar proyectos"],
  "Sorter prosjekter":["Sort projects", "Ordenar proyectos"],
  "Alle prosjekter":["All projects", "Todos los proyectos"],
  "Lesefeil":["Read error", "Error de lectura"],
  "Sist lagret":["Last saved", "Último guardado"],
  "Prosjektnavn A–Å":["Project name A–Z", "Nombre del proyecto A–Z"],
  "Nyeste opprettet":["Newest created", "Más recientes"],
  "Nettsidenavn":["Website name", "Nombre del sitio web"],
  "Malversjon":["Template version", "Versión de plantilla"],
  "Opprettet":["Created", "Creado"],
  "Prosjekt-ID":["Project ID", "ID de proyecto"],
  "Prosjektmappe":["Project folder", "Carpeta del proyecto"],
  "Prosjektnavn":["Project name", "Nombre del proyecto"],
  "Kunde":["Customer", "Cliente"],
  "Domene":["Domain", "Dominio"],
  "Dette er lokal prosjektinformasjon. Nettsidens bedriftsprofil og publiseringsinnstillinger endres ikke.":["This is local project information. Website identity and publishing settings remain unchanged.", "Esta información es local. La identidad del sitio y los ajustes de publicación no cambian."],
  "Vis prosjektmappe":["Show project folder", "Mostrar carpeta del proyecto"],
  "Kopier prosjekt":["Copy project", "Copiar proyecto"],
  "Eksporter prosjekt-ZIP":["Export project ZIP", "Exportar ZIP de proyecto"],
  "Forsidebilde":["Homepage cover image", "Imagen de portada"],
  "Henter prosjektregister …":["Loading project registry …", "Cargando registro de proyectos …"],
  "Ingen prosjekter samsvarer med filteret.":["No projects match the filter.", "Ningún proyecto coincide con el filtro."],
  "Ingen nettsteder ennå.":["No websites yet.", "Aún no hay sitios web."],
  "Velg en mal":["Choose a template", "Elegir una plantilla"],
  "Mal ikke registrert":["Template not registered", "Plantilla no registrada"],
  "Malbibliotek":["Template library", "Biblioteca de plantillas"],
  "Malbibliotek …":["Template library …", "Biblioteca de plantillas …"],
  "Installer maler og opprett nye nettsteder. Malbytte på eksisterende prosjekter er ikke tilgjengelig ennå.":["Install templates and create new websites. Switching templates on existing projects is not yet available.", "Instala plantillas y crea sitios web nuevos. Todavía no se pueden cambiar las plantillas de proyectos existentes."],
  "Søk etter mal":["Search templates", "Buscar plantillas"],
  "Importer mal-ZIP":["Import template ZIP", "Importar ZIP de plantilla"],
  "Maldetaljer":["Template details", "Detalles de plantilla"],
  "Alle kategorier":["All categories", "Todas las categorías"],
  "Eiendom":["Property", "Inmuebles"],
  "Håndverk og service":["Trades and services", "Oficios y servicios"],
  "Reiseliv":["Travel", "Turismo"],
  "Restaurant":["Restaurant", "Restaurante"],
  "Ingen maler samsvarer med filteret.":["No templates match the filter.", "Ninguna plantilla coincide con el filtro."],
  "Ingen maler installert. Importer en mal-ZIP.":["No templates installed. Import a template ZIP.", "No hay plantillas instaladas. Importa un ZIP de plantilla."],
  "Kan brukes":["Ready to use", "Disponible"],
  "Kun bibliotek":["Catalogue only", "Solo catálogo"],
  "Velg en mal for å se detaljer.":["Select a template to see details.", "Selecciona una plantilla para ver los detalles."],
  "Underkategori":["Subcategory", "Subcategoría"],
  "Versjon":["Version", "Versión"],
  "Nettsidemotor":["Website engine", "Motor web"],
  "Malkontrakt":["Template contract", "Contrato de plantilla"],
  "Ingen forhåndsvisningsbilder i denne malen.":["No preview images in this template.", "Esta plantilla no contiene imágenes de vista previa."],
  "Opprett nytt prosjekt":["Create new project", "Crear proyecto nuevo"],
  "Fjern malversjon":["Remove template version", "Eliminar versión de plantilla"],
  "Malversjon fjernet.":["Template version removed.", "Versión de plantilla eliminada."],
  "Denne malen er registrert, men renderer støttes ikke i denne WSET-versjonen.":["This template is catalogued, but its renderer is not supported in this WSET version.", "La plantilla está registrada, pero su renderizador no es compatible con esta versión de WSET."],
  "Noen bibliotekoppføringer kunne ikke leses.":["Some library entries could not be read.", "No se pudieron leer algunas entradas de la biblioteca."],
  "Malversjonen er allerede installert.":["Template version is already installed.", "La versión de la plantilla ya está instalada."],
  "Mal importert til biblioteket.":["Template imported into the library.", "Plantilla importada a la biblioteca."],
  "Vis boligkategorier":["Show property categories","Mostrar categorías de inmuebles"],
  "Menynavn":["Menu labels","Nombres del menú"],
  "Standardnavn":["Default label","Nombre predeterminado"],
  "Navigasjon":["Navigation","Navegación"],
  "Eget menypunkt – Nybygg":["Separate menu item – New builds","Elemento de menú propio – Obra nueva"],
  "Eget menypunkt – Bruktboliger":["Separate menu item – Resales","Elemento de menú propio – Segunda mano"],
  "Forhåndsvis nybygg":["Preview new builds","Vista previa de obra nueva"],
  "Forhåndsvis bruktboliger":["Preview resales","Vista previa de segunda mano"],
  "Lokalt eiendomsregister og XML-kilder.":["Local property register and XML sources.","Registro local de inmuebles y fuentes XML."],
  "XML-kilder":["XML sources","Fuentes XML"],
  "Bruktboliger":["Resales","Segunda mano"],
  "Importer XML":["Import XML","Importar XML"],
  "Importerer …":["Importing …","Importando …"],
  "Importer nybygg":["Import new builds","Importar obra nueva"],
  "Importer bruktboliger":["Import resales","Importar segunda mano"],
  "Alle boligtyper":["All property types","Todos los tipos"],
  "Alle steder":["All locations","Todas las ubicaciones"],
  "Søk referanse, sted eller boligtype":["Search reference, location or property type","Buscar referencia, lugar o tipo"],
  "Søk i eiendommer":["Search properties","Buscar inmuebles"],
  "Listevisning":["List view","Vista de lista"],
  "Kortvisning":["Card view","Vista de tarjetas"],
  "Rader":["Rows","Filas"],
  "Informasjon":["Information","Información"],
  "Lukk eiendomsdetaljer":["Close property details","Cerrar detalles del inmueble"],
  "Serverregister":["Server register","Registro del servidor"],
  "Tilkobling":["Connection","Conexión"],
  "Lokale XML-kilder":["Local XML sources","Fuentes XML locales"],
  "Serveroppdatering":["Server updates","Actualización del servidor"],
  "Ingen nybygg importert":["No new builds imported","No se ha importado obra nueva"],
  "Ingen bruktboliger importert":["No resales imported","No se han importado inmuebles de segunda mano"],
  "Importer XML for å komme i gang.":["Import XML to get started.","Importa XML para empezar."],
  "Nullstill filtre":["Reset filters","Restablecer filtros"],
  "Endre søk eller filter.":["Change the search or filter.","Cambia la búsqueda o el filtro."],
  "Koble til eksisterende":["Connect to existing","Conectar con existente"],
  "Kontroller tilkobling":["Verify connection","Verificar conexión"],
  "Installer / reparer":["Install / repair","Instalar / reparar"],
  "Rediger tilkobling":["Edit connection","Editar conexión"],
  "Slett tilkobling":["Delete connection","Eliminar conexión"],
  "Slett kilde":["Delete source","Eliminar fuente"],
  "Filhåndtering":["File management","Gestión de archivos"],
  "XML-kilder i prosjektet":["Project XML sources","Fuentes XML del proyecto"],
  "Åpne bildemappen":["Open image folder","Abrir carpeta de imágenes"],
  "XML-innstillinger på webhotell":["Server XML settings","Ajustes XML del servidor"],
  "Lokalt XML-register · skrivebeskyttet. Publisering på serveren er ikke kontrollert.":["Local XML register · read-only. Server publication has not been checked.","Registro XML local · solo lectura. No se ha comprobado la publicación en el servidor."],
  "Rediger knapp":["Edit button","Editar botón"],
  "‹ Hele seksjonen":["‹ Entire section","‹ Toda la sección"],
  "Formatering":["Formatting","Formato"],
  "Understreking":["Underline","Subrayado"],
  "Flere tekstinnstillinger":["More text settings","Más ajustes de texto"],
  "Tilbakestill formatering":["Reset formatting","Restablecer formato"],
  "Formatering styres av malen eller seksjonen.":["Formatting is controlled by the template or section.","El formato lo controla la plantilla o la sección."],
  "Utseende":["Appearance", "Apariencia"],
  "Globalt utseende":["Global appearance", "Apariencia global"],
  "Teksttype":["Text type", "Tipo de texto"],
  "Overskrifter":["Headings", "Encabezados"],
  "Brødtekst":["Body text", "Texto principal"],
  "Knapper":["Buttons", "Botones"],
  "Valgt tekstelement":["Selected text element", "Elemento de texto seleccionado"],
  "Skrifttype":["Font family", "Tipografía"],
  "Størrelse (px)":["Size (px)", "Tamaño (px)"],
  "Linjehøyde":["Line height", "Interlineado"],
  "Tekstfarge":["Text color", "Color del texto"],
  "Tekstfarge (HEX)":["Text color (HEX)", "Color del texto (HEX)"],
  "Bakgrunnsfarge (HEX)":["Background color (HEX)", "Color de fondo (HEX)"],
  "Skriftvekt":["Font weight", "Peso de fuente"],
  "Skriftstil":["Font style", "Estilo de fuente"],
  "Tekstjustering":["Text alignment", "Alineación del texto"],
  "Arv / standard":["Inherit / default", "Heredar / predeterminado"],
  "Normal":["Normal", "Normal"],
  "Medium":["Medium", "Medio"],
  "Halvfet":["Semibold", "Seminegrita"],
  "Fet":["Bold", "Negrita"],
  "Ekstra fet":["Extra bold", "Extra negrita"],
  "Kursiv":["Italic", "Cursiva"],
  "Venstre":["Left", "Izquierda"],
  "Midtstilt":["Centered", "Centrado"],
  "Høyre":["Right", "Derecha"],
  "Bakgrunnsfarge":["Background color", "Color de fondo"],
  "Seksjonsskille":["Section divider", "Separador de sección"],
  "Seksjonsbakgrunn":["Section background", "Fondo de sección"],
  "Vis dekorasjon":["Show decoration", "Mostrar decoración"],
  "Olivengrønn":["Olive green", "Verde oliva"],
  "Mørkegrønn":["Dark green", "Verde oscuro"],
  "Lys olivengrønn":["Light olive green", "Verde oliva claro"],
  "Høyde":["Height", "Altura"],
  "Gull":["Gold", "Dorado"],
  "Hvit":["White", "Blanco"],
  "Krem":["Cream", "Crema"],
  "Sand":["Sand", "Arena"],
  "Malens standard":["Template default", "Predeterminado de la plantilla"],
  "Avrunding (px)":["Corner radius (px)", "Radio de borde (px)"],
  "Tilbakestill til standard":["Reset to default", "Restablecer valores"],
  "Alle statiske innholdssider · Alle språk":["All static content pages · All languages", "Todas las páginas estáticas · Todos los idiomas"],
  "Valgt seksjon · Alle språk":["Selected section · All languages", "Sección seleccionada · Todos los idiomas"],
  "Velg farge":["Choose color", "Elegir color"],

  'Klikk for å velge · Dobbeltklikk på tekst for å redigere':['Click to select · Double-click text to edit','Haz clic para seleccionar · Doble clic para editar texto'],
  'Seksjonsinnhold':['Section content','Contenido de la sección'],
  'Overtittel':['Eyebrow','Antetítulo'],
  'Fremhevet tekst':['Highlighted text','Texto destacado'],

  'Innholdstype':['Content type','Tipo de contenido'],
  'Søk i sider og seksjoner':['Search pages and sections','Buscar páginas y secciones'],
  'Sidehandlinger':['Page actions','Acciones de página'],
  'Prosjektdetaljer':['Project details','Detalles del proyecto'],
  'Mine oppgaver':['My tasks','Mis tareas'],
  'Sist brukte prosjekt':['Last used project','Último proyecto utilizado'],
  'Forhåndsvis':['Preview','Vista previa'],
  'Medier i biblioteket':['Library media','Medios en biblioteca'],

  'Mine prosjekter':['My projects','Mis proyectos'],
  'Velg prosjekt':['Select project','Seleccionar proyecto'],
  'Valgt prosjekt':['Selected project','Proyecto seleccionado'],
  'VALGT PROSJEKT':['SELECTED PROJECT','PROYECTO SELECCIONADO'],
  'Ingen nettsted valgt':['No website selected','Ningún sitio web seleccionado'],
  'Velg et nettsted for å se prosjektstatus og oppgaver.':['Select a website to see project status and tasks.','Selecciona un sitio web para ver el estado y las tareas del proyecto.'],
  'Lukk ×':['Close ×','Cerrar ×'],
  'Fortsett redigering':['Continue editing','Continuar edición'],
  'XML – Eiendommer':['XML – Properties','XML – Inmuebles'],
  'Server / FTP':['Server / FTP','Servidor / FTP'],
  'Kommer senere':['Coming later','Próximamente'],
  'Moduler':['Modules','Módulos'],
  'Legg til huskelisteoppgave':['Add a task','Añadir una tarea'],
  'Ny oppgave':['New task','Nueva tarea'],
  'Slett oppgave':['Delete task','Eliminar tarea'],

  'Nettside – levende forhåndsvisning':['Website – live preview','Sitio web – vista previa en vivo'],
  'Nettsidemal':['Website template','Plantilla web'],
  'Mal 01 · beholdes uendret':['Template 01 · layout preserved','Plantilla 01 · diseño conservado'],
  'Prosjektets nettsidemal':['Project website template','Plantilla web del proyecto'],
  'Prosjektoversikt og snarveier.':['Project overview and shortcuts.','Resumen y accesos directos del proyecto.'],
  'Velg side, seksjon eller innhold.':['Choose a page, section or content.','Selecciona página, sección o contenido.'],
  'Boligkategorier og XML på webhotellet.':['Property categories and XML on the web server.','Categorías de inmuebles y XML en el servidor.'],
  'Bilder og filvalg for nettstedet.':['Website images and media choices.','Imágenes y archivos del sitio web.'],
  'Språk og oversettelser på nettstedet.':['Website languages and translations.','Idiomas y traducciones del sitio web.'],
  'Prosjektets bedriftsprofil, kontaktskjema og eksport.':['Project business profile, contact form and export.','Perfil de empresa, formulario y exportación del proyecto.'],
  'Prosjekt':['Project','Proyecto'],
  'Velg eller åpne prosjekt':['Choose or open project','Elegir o abrir proyecto'],
  'NYLIGE PROSJEKTER':['RECENT PROJECTS','PROYECTOS RECIENTES'],
  'Nylig åpnede prosjekter':['Recently opened projects','Proyectos recientes'],
  'Åpne prosjekt …':['Open project …','Abrir proyecto …'],
  'Ingen nylige prosjekter.':['No recent projects.','No hay proyectos recientes.'],
  'Oversikt':['Overview','Resumen'],
  'Undersider':['Subpages','Subpáginas'],
  'Områdekort':['Area card','Tarjeta de zona'],
  'Områdeside':['Area page','Página de zona'],
  'Presentasjonskort':['Overview card','Tarjeta de presentación'],
  'Detaljside':['Detail page','Página de detalle'],
  'Nettsider':['Website pages','Páginas web'],
  'Innstillinger og publisering':['Settings and publishing','Ajustes y publicación'],
  'Hovedmeny':['Main navigation','Navegación principal'],
  'Valg innen arbeidsområdet':['Workspace options','Opciones del área de trabajo'],
  'Kompakt meny':['Compact menu','Menú compacto'],
  'Utvid meny':['Expand menu','Ampliar menú'],
  'Vis eller skjul navigasjon':['Show or hide navigation','Mostrar u ocultar navegación'],
  'Skjul tekst':['Hide labels','Ocultar texto'],
  'Fokusmodus':['Focus mode','Modo de enfoque'],
  'Avslutt fokusmodus':['Exit focus mode','Salir del modo de enfoque'],
  'Maksimal arbeidsflate':['Maximum workspace','Área de trabajo máxima'],
  'PROSJEKTOVERSIKT':['PROJECT OVERVIEW','RESUMEN DEL PROYECTO'],
  'Fortsett der du slapp, eller velg en oppgave.':['Continue where you left off, or choose a task.','Continúa donde lo dejaste o elige una tarea.'],
  'ÅPENT PROSJEKT':['OPEN PROJECT','PROYECTO ABIERTO'],
  'Rediger nettsider':['Edit website pages','Editar páginas web'],
  'XML og boligkategorier':['XML and property categories','XML y categorías de inmuebles'],
  'Bilder i prosjektet':['Project images','Imágenes del proyecto'],
  'Publiseringsspråk':['Publication languages','Idiomas de publicación'],
  'Prosjektstatus':['Project status','Estado del proyecto'],
  'Nettstedsprosjektet er lagret':['Website project saved','Proyecto web guardado'],
  'Ulagrede endringer i nettstedsprosjektet':['Unsaved website project changes','Cambios sin guardar en el proyecto web'],
  'Prosjektendringer lagres lokalt. XML-eiendommer administreres separat på webhotellet.':['Project changes are stored locally. XML properties are managed separately on the web server.','Los cambios del proyecto se guardan localmente. Los inmuebles XML se administran por separado en el servidor.'],

  'LOKALT REDIGERINGSVERKTØY':['LOCAL WEBSITE EDITOR','EDITOR LOCAL DE SITIOS WEB'],
  'Grensesnittspråk':['Interface language','Idioma de la aplicación'],
  'Synkroniser lisens':['Sync license','Sincronizar licencia'],
  'Tildelte prosjekter lastes ned automatisk. Ved behov, velg Synkroniser lisens i brukermenyen.':['Assigned projects are downloaded automatically. If needed, select Sync license in the user menu.','Los proyectos asignados se descargan automáticamente. Si es necesario, selecciona Sincronizar licencia en el menú de usuario.'],
  'Ingen aktive prosjekter':['No active project','Ningún proyecto activo'],
  'Programoppdateringer':['Application updates','Actualizaciones de la aplicación'],
  'Arbeidsområde':['Workspace','Espacio de trabajo'],
  'Oversettelse':['Translation','Traducción'],
  'Lagre som mal-ZIP':['Save as template ZIP','Guardar como ZIP de plantilla'],
  'Programinnstillinger':['Application settings','Configuración de la aplicación'],
  'NETTSIDESPRÅK':['WEBSITE LANGUAGE','IDIOMA DEL SITIO WEB'],
  'REDIGERER SIDE':['EDITING PAGE','EDITANDO PÁGINA'],
  'NETTSIDE':['WEBSITE','SITIO WEB'],
  'Lys bakgrunn':['Light background','Fondo claro'],
  'Mørk bakgrunn':['Dark background','Fondo oscuro'],
  'XML-FORHÅNDSVISNING':['XML PREVIEW','VISTA PREVIA XML'],
  'Språkfil lagret: ':['Language file saved: ','Archivo de idioma guardado: '],
  'Laster prosjekt …':['Loading project …','Cargando proyecto …'],
  'Ulagret':['Unsaved','Sin guardar'],
  'Angre':['Undo','Deshacer'],'Gjør om':['Redo','Rehacer'],
  'Åpne prosjekt':['Open project','Abrir proyecto'],
  'Lagre som …':['Save as …','Guardar como …'],
  'Lagre prosjekt':['Save project','Guardar proyecto'],
  'Generer nettside':['Generate website','Generar sitio web'],
  'ARBEIDSOMRÅDE':['WORKSPACE','ÁREA DE TRABAJO'],
  'Nettstedet':['Website','Sitio web'],
  'Velg en side, seksjon eller oppføring. Dra for å endre rekkefølge, eller klikk direkte i forhåndsvisningen.':['Choose a page, section or record. Drag to reorder, or click directly in the preview.','Elige una página, sección o registro. Arrastra para reordenar o haz clic en la vista previa.'],
  'Redigeringsområder':['Editing areas','Áreas de edición'],
  'Sider':['Pages','Páginas'],'Kategorier':['Categories','Categorías'],
  'Tjenester':['Services','Servicios'],'Prosjekter':['Projects','Proyectos'],
  'Ansatte':['Team','Equipo'],'Omtaler':['Reviews','Reseñas'],
  'Kundeomtaler':['Customer reviews','Opiniones de clientes'],
  'Medier':['Media','Medios'],'Språk':['Languages','Idiomas'],
  'Bedrift':['Business','Empresa'],
  'Boligkategorier':['Property categories','Categorías de inmuebles'],
  'Eiendomsregister':['Property register','Registro de inmuebles'],
 'Publiserte eiendommer':['Published properties','Inmuebles publicados'],
 'Eiendomsfeed':['Property feed','Feed inmobiliario'],
 'Brukte boliger':['Resale properties','Viviendas de segunda mano'],
 'Nye boliger':['New properties','Obra nueva'],
 'Egne annonser':['Own listings','Anuncios propios'],
 'Opprett boligannonse':['Create property listing','Crear anuncio inmobiliario'],
 'Boligkategori':['Property category','Categoría de inmueble'],
  'NETTSIDER':['WEBSITE PAGES','PÁGINAS WEB'],
  'Legg til side':['Add page','Añadir página'],
  'Skjulte sider blir ikke inkludert ved publisering.':['Hidden pages are excluded from publication.','Las páginas ocultas no se publican.'],
  'INNHOLD':['CONTENT','CONTENIDO'],
  'Nytt innhold':['New content','Nuevo contenido'],
  'BILDEBIBLIOTEK':['IMAGE LIBRARY','BIBLIOTECA DE IMÁGENES'],
  'Importer bilde':['Import image','Importar imagen'],
  'SPRÅK':['LANGUAGES','IDIOMAS'],
  'Legg til språk':['Add language','Añadir idioma'],
  'Nye språk er utkast til alle nødvendige oversettelser er på plass.':['New languages remain drafts until the required translations are complete.','Los nuevos idiomas quedan en borrador hasta completar las traducciones necesarias.'],
  'EIENDOMSKATEGORIER':['PROPERTY CATEGORIES','CATEGORÍAS DE INMUEBLES'],
  'Styr boliger til salgs og nybygg her. Vis/skjul hele Eiendommer-siden under Sider. Ingen eiendomsdata slettes.':['Control resale and new-build categories here. Show or hide the Properties page under Pages. No listing data is deleted.','Configura aquí las categorías de segunda mano y obra nueva. Muestra u oculta la página Inmuebles en Páginas. No se eliminan anuncios.'],
  'BEDRIFTSPROFIL':['BUSINESS PROFILE','PERFIL DE EMPRESA'],
  'Felles opplysninger brukes over hele nettstedet.':['Shared details are used throughout the website.','Los datos comunes se utilizan en todo el sitio web.'],
  'Designbaseline':['Approved design','Diseño aprobado'],
  'v0.2.1 · uendret visuell profil':['v0.2.1 · visual layout unchanged','v0.2.1 · diseño visual sin cambios'],
  'FORHÅNDSVISNING':['PREVIEW','VISTA PREVIA'],
  'Forsiden':['Home page','Página de inicio'],
  'Skjermstørrelse':['Screen size','Tamaño de pantalla'],
  'Nettbrett':['Tablet','Tableta'],'Mobil':['Mobile','Móvil'],
  'Språk for forhåndsvisning':['Website preview language','Idioma de vista previa del sitio'],
  'CBPM-nettside – levende forhåndsvisning':['CBPM website – live preview','Sitio web CBPM – vista previa en vivo'],
  'Levende forhåndsvisning':['Live preview','Vista previa en vivo'],
  'Oppdater':['Refresh','Actualizar'],
  'REDIGERING':['EDITING','EDICIÓN'],
  'Sider og seksjoner':['Pages and sections','Páginas y secciones'],
  'Velg en side eller seksjon for å redigere.':['Select a page or section to edit.','Selecciona una página o sección para editar.'],
  'Rediger valgt innhold':['Edit selected content','Editar contenido seleccionado'],
  'Innhold':['Content','Contenido'],'Bilder':['Images','Imágenes'],
  'Publisering':['Publishing','Publicación'],'Mer':['More','Más'],
  'Kontroller prosjekt':['Validate project','Validar proyecto'],
  'Eksporter prosjekt':['Export project','Exportar proyecto'],
  '🔒 Eksporter prosjekt':['🔒 Export project','🔒 Exportar proyecto'],
  'Eksporterer prosjekt':['Exporting project','Exportando proyecto'],
  'Importerer prosjekt':['Importing project','Importando proyecto'],
  'Ingen kontroll utført.':['No validation performed.','No se ha realizado ninguna validación.'],
  'Nettsidedesign lokalt · Eiendommer på webhotell':['Website design locally · Property data on the server','Diseño web local · Inmuebles en el servidor'],
  'NY NETTSIDE':['NEW PAGE','NUEVA PÁGINA'],
  'Navn på siden':['Page name','Nombre de la página'],
  'Adresse (slug)':['URL slug','Dirección (slug)'],
  'Eksempel: Områder vi dekker':['Example: Areas we cover','Ejemplo: Zonas que cubrimos'],
  'Siden får et hovedbilde og en enkel tekstseksjon som kan redigeres og flyttes.':['The page starts with a hero image and an editable text section.','La página tendrá una imagen principal y una sección de texto editable.'],
  'Avbryt':['Cancel','Cancelar'],'Opprett side':['Create page','Crear página'],
  'PUBLISERING':['PUBLISHING','PUBLICACIÓN'],
  'Velg hvor ZIP-filen skal lagres.':['Choose where to save the ZIP file.','Elige dónde guardar el archivo ZIP.'],
  'Nettsiden er generert.':['Website generated.','Sitio web generado.'],
  'Kontroller SMTP-oppsett, personvernerklæring og noindex før offentlig lansering.':['Check SMTP settings, privacy policy and noindex before going live.','Comprueba SMTP, privacidad y noindex antes de publicar.'],
  'Vis ZIP i mappe':['Show ZIP in folder','Ver ZIP en carpeta'],
  'Lukk':['Close','Cerrar'],
  'SPRÅKADMINISTRASJON':['LANGUAGE MANAGEMENT','GESTIÓN DE IDIOMAS'],
  'Språk fra REDsp (valgfritt)':['REDsp language (optional)','Idioma de REDsp (opcional)'],
  'Velg språk eller angi selv':['Choose a language or enter your own','Selecciona un idioma o introduce uno'],
  'Språkkode (f.eks. de eller fr)':['Language code (e.g. de or fr)','Código de idioma (p. ej. de o fr)'],
  'Språkets navn':['Language name','Nombre del idioma'],
  'Flagg eller symbol':['Flag or symbol','Bandera o símbolo'],
  'Språket opprettes som upublisert utkast. Eksporter JSON-filen, oversett og importer tilbake.':['The language is created as an unpublished draft. Export the JSON, translate, and import it again.','El idioma se crea como borrador sin publicar. Exporta el JSON, tradúcelo y vuelve a importarlo.'],
  'Opprett språk':['Create language','Crear idioma'],
  'Språk og oversettelser':['Languages and translations','Idiomas y traducciones'],
  'Oversettelser, språkstatus og JSON-filer.':['Translations, language status and JSON files.','Traducciones, estado de idiomas y archivos JSON.'],
  'Språknavn':['Language name','Nombre del idioma'],
  'Undertittel':['Subtitle','Subtítulo'],
  'Flagg / symbol':['Flag / symbol','Bandera / símbolo'],
  'Publiser dette språket':['Publish this language','Publicar este idioma'],
  'Alle nødvendige tekster er fylt ut':['All required translations are complete','Todas las traducciones necesarias están completas'],
  'Eksporter JSON':['Export JSON','Exportar JSON'],
  'Importer JSON':['Import JSON','Importar JSON'],
  'Eksporten inneholder både faste grensesnitttekster og redaksjonelt innhold. Feltet «reference» viser oversettelseskilden; oversett verdiene under «messages».':['The export contains website interface text and editorial content. “reference” shows the source text; translate values under “messages”.','La exportación incluye la interfaz del sitio y su contenido. «reference» muestra el texto original; traduce «messages».'],
  'OVERSETTELSER':['TRANSLATIONS','TRADUCCIONES'],
  'Søk etter nøkkel eller tekst …':['Search keys or text …','Buscar clave o texto …'],
  'Søk i oversettelser':['Search translations','Buscar traducciones'],
  'Mangler oversettelse':['Translation missing','Falta traducción'],
  'Laster oversettelseskatalogen …':['Loading translation catalogue …','Cargando catálogo de traducciones …'],
  'Opp':['Up','Arriba'],'Ned':['Down','Abajo'],
  'Fjern språk fra prosjektet':['Remove language from project','Quitar idioma del proyecto'],
  'Sidetittel':['Page title','Título de página'],
  'Sidetekst':['Page text','Texto de página'],
  'Seksjoner':['Sections','Secciones'],
  'SEKSJONER':['SECTIONS','SECCIONES'],
  'Dra for å endre rekkefølge':['Drag to reorder','Arrastra para reordenar'],
  'Vis hele seksjonen':['Show entire section','Mostrar sección completa'],
  'Vis på forsiden':['Show on home page','Mostrar en inicio'],
  'Vis under Tjenester':['Show on Services page','Mostrar en Servicios'],
  'Velg hvor tjenesten vises. Hovedbryteren må være aktiv.':['Choose where the service appears. The main visibility switch must be on.','Elige dónde aparece el servicio. El interruptor principal debe estar activo.'],
  'Vis denne oppføringen på nettsiden':['Show this entry on the website','Mostrar esta entrada en el sitio web'],
  'Valgt bilde':['Selected image','Imagen seleccionada'],
  'Bilde på tjenestekort':['Service card image','Imagen de tarjeta de servicio'],
  'Tjenestepunkter':['Service items','Puntos del servicio'],
  'Tjenestepunkt':['Service item','Punto del servicio'],
  'Slett tjenestepunkt':['Delete service item','Eliminar punto del servicio'],
  '+ Legg til tjenestepunkt':['+ Add service item','+ Añadir punto del servicio'],
  'Teksten gjelder valgt språk. Sletting fjerner punktet på alle språk.':['Text applies to the selected language. Deleting removes the item in all languages.','El texto corresponde al idioma seleccionado. Al eliminar, se borra el punto en todos los idiomas.'],
  'Slett tjenestepunktet på alle språk?':['Delete this service item in all languages?','¿Eliminar este punto del servicio en todos los idiomas?'],
  'Maksimalt 12 tjenestepunkter.':['Maximum 12 service items.','Máximo de 12 puntos del servicio.'],
  'Tjenestepunktet er endret. Prøv på nytt.':['The service item has changed. Try again.','El punto del servicio ha cambiado. Inténtelo de nuevo.'],
  'Tjenestenavn':['Service name','Nombre del servicio'],
  'Beskrivelse':['Description','Descripción'],
  'Legg til seksjon':['Add section','Añadir sección'],
  '+ Legg til seksjon fra mal':['+ Add section from template','+ Añadir sección de la plantilla'],
  '+ Legg til tjeneste fra mal':['+ Add service from template','+ Añadir servicio de la plantilla'],
  'Legg til fra aktiv mal':['Add from active template','Añadir de la plantilla activa'],
  'Velg malinnhold':['Select template content','Seleccionar contenido de la plantilla'],
  'Henter malinnhold …':['Loading template content …','Cargando contenido de la plantilla …'],
  'Aktiv malversjon må finnes entydig i malbiblioteket.':['The active template version must exist uniquely in the template library.','La versión activa de la plantilla debe existir de forma inequívoca en la biblioteca de plantillas.'],
  'Malinnholdet er endret. Åpne velgeren på nytt.':['Template content has changed. Open the picker again.','El contenido de la plantilla ha cambiado. Vuelve a abrir el selector.'],
  'Oppføringen finnes allerede eller er ikke tilgjengelig i aktiv mal.':['The entry already exists or is not available in the active template.','La entrada ya existe o no está disponible en la plantilla activa.'],

  'Ingen nye oppføringer fra aktiv mal er tilgjengelige.':['No new entries from the active template are available.','No hay nuevas entradas de la plantilla activa disponibles.'],
  'Malinnhold lagt til. Husk å lagre.':['Template content added. Remember to save.','Contenido de plantilla añadido. Recuerda guardar.'],
  'Malinnhold lagt til som utkast.':['Template content added as a draft.','Contenido de plantilla añadido como borrador.'],

  'Kunne ikke åpne seksjonsvelgeren.':['Could not open the section selector.','No se pudo abrir el selector de secciones.'],
  'Velg en seksjonstype.':['Select a section type.','Selecciona un tipo de sección.'],
  'Legg til oppføring':['Add record','Añadir registro'],
  'Rediger valgt oppføring uten å endre seksjonsoppsettet.':['Edit the selected entry without changing the section layout.','Edita el registro seleccionado sin cambiar el diseño de la sección.'],
  'Bilder for hele nettstedet.':['Images for the whole website.','Imágenes de todo el sitio web.'],
  'Bedriftsprofil':['Business profile','Perfil de empresa'],
  'Felles opplysninger for hele nettstedet.':['Shared details for the whole website.','Datos comunes para todo el sitio web.'],
  'Eiendommer lagres direkte på webhotellet.':['Properties are stored directly on the web server.','Los inmuebles se guardan directamente en el servidor web.'],
  'Eiendomskategorier':['Property categories','Categorías de inmuebles'],
  'Kategorier i Eiendommer; siden styres under Sider.':['Property categories; the page is managed under Pages.','Categorías de inmuebles; la página se gestiona en Páginas.'],
  'Eiendommer':['Properties','Inmuebles'],
  'Nybygg':['New builds','Obra nueva'],
  'Bruktboliger og utleie':['Resales and rentals','Segunda mano y alquiler'],
  'Prosjekter og boliger fra utbyggere':['Developments and developer properties','Promociones y viviendas de promotores'],
  'Vis kategorilenke i menyen':['Show category link in navigation','Mostrar enlace de categoría en el menú'],
  'Aktiver kategori og tilhørende annonser (krever at Eiendommer-siden er aktiv)':['Enable category and its listings (requires the Properties page)','Activar categoría y anuncios (requiere la página Inmuebles)'],
  'Se modulsiden i forhåndsvisning':['Preview category page','Vista previa de categoría'],
  'Ingen MySQL. XML-filene ligger på webhotellet i XML/. Manuell opplasting og automatisk REDsp-synk bruker samme serverbaserte XML-motor.':['No MySQL. XML files are on the web server in XML/. Manual upload and automatic REDsp updates use the same XML engine.','Sin MySQL. Los XML están en el servidor en XML/. La carga manual y las actualizaciones REDsp utilizan el mismo motor.'],
  'XML på webhotellet · ingen database':['XML on the web server · no database','XML en el servidor · sin base de datos'],
  'XML-MODUS':['XML MODE','MODO XML'],
  'Manuell oppdatering':['Manual updates','Actualización manual'],
  'Automatisk oppdatering':['Automatic updates','Actualización automática'],
  'Manuell':['Manual','Manual'],
  'Automatisk':['Automatic','Automático'],
  'Koble til sentralt XML-arkiv':['Connect to XML archive','Conectar al archivo XML'],
  'Tilkoblet XML-arkiv':['Connected to XML archive','Archivo XML conectado'],
  'Koble til XML-arkivet først.':['Connect to the XML archive first.','Conecta primero al archivo XML.'],
  'Nybygg og eksisterende eiendommer hentes fra hver sin XML-mappe.':['New builds and resales are read from separate XML folders.','Obra nueva y segunda mano se leen de carpetas XML separadas.'],
  'XML-filene ligger på webhotellet.':['XML files are stored on the web server.','Los archivos XML se guardan en el servidor web.'],
  'Oppdateringer':['Updates','Actualizaciones'],
  'Koble til':['Connect','Conectar'],'Koble fra':['Disconnect','Desconectar'],
  'Lagre endringer':['Save changes','Guardar cambios'],
  'Forrige':['Previous','Anterior'],'Neste':['Next','Siguiente'],
  'Pris':['Price','Precio'],'Sted':['Location','Ubicación'],
  'Referanse':['Reference','Referencia'],
  'Handling':['Action','Acción'],
  'Godkjenn':['Approve','Aprobar'],
  'Fjern':['Remove','Eliminar'],
  'Velg et språk for å administrere det.':['Select a language to manage.','Selecciona un idioma para gestionarlo.'],
  'Prosjektdata er gyldige':['Project data is valid','Los datos del proyecto son válidos'],
  'Siden er skjult i publisering':['This page is hidden from publication','Esta página no se publica'],
  'Levende forhåndsvisning – klikk en seksjon for å velge den':['Live preview – click a section to select it','Vista previa – haz clic en una sección para seleccionarla'],
  "+ Legg til":["Add","Añadir"],
  "+ Legg til i galleri":["Add to gallery","Añadir a galería"],
  "+ Legg til seksjon":["Add section","Añadir sección"],
  "ANSATTPORTRETT":["STAFF PORTRAIT","RETRATO DEL EMPLEADO"],
  "Administrator-token fra privat serverinstallasjon":["Administrator token from the private server installation","Token de administrador de la instalación privada"],
  "Adresse til administrator-API (HTTPS, eller HTTP på localhost)":["Administrator API URL (HTTPS, or HTTP on localhost)","URL de la API de administración (HTTPS o HTTP en localhost)"],
  "Aktiv kategori":["Active category","Categoría activa"],
  "Aktiver den og generer nettstedet én gang for å vise annonser fra XML/.":["Enable it and regenerate the site once to display XML listings.","Actívala y genera el sitio una vez para mostrar los anuncios XML."],
  "Alle eiendomsfiler lagres på webhotellet. Web Designer trenger kun tilgang mens du administrerer.":["All listing files are stored on the web server. Web Designer only needs access while you are editing.","Los anuncios se almacenan en el servidor web. Web Designer solo necesita acceso al administrarlos."],
  "Alternativtekst":["Alternative text","Texto alternativo"],
  "Ansattprofilen er skjult. Aktiver den her for å vise portrett og profil på nettsiden.":["This employee profile is hidden. Enable it here to display the portrait and profile.","Este perfil está oculto. Actívalo aquí para mostrar el retrato y el perfil."],
  "Arkiver":["Archive","Archivar"],
  "BESKRIVELSER":["DESCRIPTIONS","DESCRIPCIONES"],
  "BILDE":["IMAGE","IMAGEN"],
  "Basseng":["Pool","Piscina"],
  "Bekreftet samtykke fra kunde":["Customer consent confirmed","Consentimiento del cliente confirmado"],
  "Beskjær med valgt fokus":["Crop using selected focal point","Recortar con el punto focal elegido"],
  "Bilde importert og optimalisert. Lagre prosjektet for å beholde referansen.":["Image imported and optimized. Save the project to retain the reference.","Imagen importada y optimizada. Guarda el proyecto para conservar la referencia."],
  "Bildetekst":["Image caption","Pie de foto"],
  "Bildevariant":["Image variant","Variante de imagen"],
  "Bruk dette bare første gang. Ikke overskriv eksisterende serverdata med en ny installasjonspakke.":["Use this only for the first installation. Never overwrite existing server data with a new setup package.","Úsalo solo en la primera instalación. Nunca sobrescribas datos existentes con un nuevo paquete de instalación."],
  "Bruk i valgt bildeplass":["Use in selected image slot","Usar en el espacio de imagen seleccionado"],
  "Bytt global bildeplass (Mal 01)":["Change global image slot (Template 01)","Cambiar imagen global (Plantilla 01)"],
  "Dekningsområde":["Service area","Zona de servicio"],
  "Denne Mal 01-seksjonen har faste tekster. Åpne Avansert for å redigere tekstoverstyringer uten å endre layouten.":["This Template 01 section has fixed copy. Open Advanced to override text without changing the layout.","Esta sección de Plantilla 01 tiene texto fijo. Abre Avanzado para cambiar textos sin modificar el diseño."],
  "Denne oppføringen har ingen egne bildefelt.":["This record has no image fields.","Este registro no tiene campos de imagen."],
  "Dette er katalogsiden. Boliger og nybygg administreres separat; her redigerer du sidetittel, plassering og synlighet.":["This is the catalogue page. Resales and new builds are managed separately; edit the page title, position and visibility here.","Esta es la página del catálogo. Segunda mano y obra nueva se gestionan aparte; aquí editas título, posición y visibilidad."],
  "Dupliser seksjon som utkast":["Duplicate section as draft","Duplicar sección como borrador"],
  "Dupliser som utkast":["Duplicate as draft","Duplicar como borrador"],
  "E-post":["Email","Correo electrónico"],
  "EIENDOMSFELT":["PROPERTY FIELDS","CAMPOS DEL INMUEBLE"],
  "EKSTERNE BILDER":["EXTERNAL IMAGES","IMÁGENES EXTERNAS"],
  "Eiendommer-siden er skjult under Sider.":["The Properties page is hidden under Pages.","La página Inmuebles está oculta en Páginas."],
  "Eiendomskatalogen administreres under Boligkategorier.":["The property catalogue is managed under Property categories.","El catálogo se gestiona en Categorías de inmuebles."],
  "Eiendomsregister på webhotellet":["Property register on the web server","Registro de inmuebles en el servidor"],
  "Eksisterende nettsted leser XML direkte. Ingen MySQL, og ingen ny generering ved eiendomsoppdateringer.":["The website reads XML directly. No MySQL or site rebuild is needed for XML updates.","El sitio lee XML directamente. No se necesita MySQL ni regenerar el sitio al actualizar los XML."],
  "Ekte kundeomtaler kan bare publiseres når samtykke er bekreftet. Eksempelomtaler merkes som demo.":["Genuine reviews can only be published after consent is confirmed. Examples are marked as demos.","Las reseñas auténticas solo se publican con consentimiento. Los ejemplos se marcan como demostraciones."],
  "Endre kun tekst. Malens oppsett, klasser og design er låst.":["Change text only. Template layout, classes and design are locked.","Cambia solo el texto. La estructura, clases y diseño de la plantilla están bloqueados."],
  "Endres":["Updated","Modificados"],
  "FASILITETER":["FEATURES","CARACTERÍSTICAS"],
  "Finn":["Search","Buscar"],
  "Firmanavn":["Company name","Nombre comercial"],
  "Fjern hele seksjonen":["Remove entire section","Eliminar sección completa"],
  "Fjern side og alle seksjoner":["Remove page and all sections","Eliminar página y todas las secciones"],
  "Fokus X:":["Focal point X:","Punto focal X:"],
  "Fokus Y:":["Focal point Y:","Punto focal Y:"],
  "Fokuspunkt oppdatert, bilder generert på nytt.":["Focal point updated; images regenerated.","Punto focal actualizado; imágenes regeneradas."],
  "Forhåndsvis eiendomskatalogen":["Preview property catalogue","Vista previa del catálogo de inmuebles"],
  "Fremhev på forsiden":["Feature on home page","Destacar en inicio"],
  "GALLERIBILDER":["GALLERY IMAGES","IMÁGENES DE GALERÍA"],
  "Galleriet er tomt. Legg til bilder under Bilder.":["Gallery empty. Add images under Images.","Galería vacía. Añade imágenes en Imágenes."],
  "Godkjenn bildebruksrettigheter enkeltvis. XML-endringer oppdaterer bildene videre så lenge du ikke overstyrer selve bildelisten.":["Approve image usage rights individually. XML changes continue updating images unless you override the image list.","Aprueba los derechos de uso de cada imagen. Los cambios XML siguen actualizándolas salvo que sustituyas la lista."],
  "Godkjenn bruksrett til alle bilder for denne eiendommen":["Confirm image rights for every photo of this property","Confirmar derechos de todas las imágenes de este inmueble"],
  "Godkjenn opplasting":["Approve upload","Aprobar carga"],
  "Godkjent bruksrett":["Image rights approved","Derechos de uso aprobados"],
  "Ingen egne bilder i denne seksjonen. Velg et tjenestekort eller en oppføring for å redigere tilhørende bilder.":["No images in this section. Select a service card or record to edit its images.","No hay imágenes en esta sección. Selecciona una tarjeta o registro para editar sus imágenes."],
  "Ingen eiendommer importert ennå.":["No properties imported yet.","Todavía no se han importado inmuebles."],
  "Ingen oppføringer ennå.":["No records yet.","Todavía no hay registros."],
  "Ingen portrett er valgt for denne ansatte.":["No portrait selected for this employee.","No hay retrato seleccionado para este empleado."],
  "Ingen side valgt.":["No page selected.","Ninguna página seleccionada."],
  "Juridisk og personvern":["Legal and privacy", "Aviso legal y privacidad"],
  "Juridiske dokumenter og synlighet":["Legal documents and visibility", "Documentos legales y visibilidad"],
  "Topptekst og bunntekst":["Header and footer", "Cabecera y pie de página"],
  "Felles tekster og visningsvalg":["Global text and visibility", "Textos globales y visibilidad"],
  "Juridiske dokumenter":["Legal documents", "Documentos legales"],
  "Juridisk informasjon":["Legal information", "Información legal"],
  "Personvernerklæring":["Privacy policy", "Política de privacidad"],
  "Informasjonskapsler":["Cookies", "Cookies"],
  "Vilkår og betingelser":["Terms and conditions", "Términos y condiciones"],
  "Ansvarsfraskrivelse":["Disclaimer", "Aviso de responsabilidad"],
  "Dokument":["Document", "Documento"],
  "Dokumentinnhold":["Document content", "Contenido del documento"],
  "Vis dokument på nettstedet":["Show document on website", "Mostrar documento en el sitio web"],
  "Vis bedriftsopplysninger fra Bedriftsprofil":["Show company profile details", "Mostrar datos de empresa"],
  "Topptekst":["Header", "Cabecera"],
  "Bunntekst":["Footer", "Pie de página"],
  "Vis kontaktknapp i toppmeny":["Show header contact button", "Mostrar botón de contacto"],
  "Vis flytende kontaktknapp":["Show floating contact button", "Mostrar botón de contacto flotante"],
  "Vis copyright":["Show copyright", "Mostrar copyright"],
  "Vis årstall (oppdateres ved generering)":["Show year (updated on build)", "Mostrar año (actualizado al generar)"],
  "Vis tilleggsinformasjon / demotekst":["Show additional information / demo text", "Mostrar información adicional / texto de demo"],
  "Tilleggsinformasjon":["Additional information", "Información adicional"],
  "Vis introduksjonstekst":["Show introduction", "Mostrar introducción"],
  "Introduksjonstekst":["Introduction", "Introducción"],
  "Bruk dekningsområde fra Bedriftsprofil":["Use service area from company profile", "Usar zona de servicio del perfil de empresa"],
  "Vis kontakttekst":["Show contact text", "Mostrar texto de contacto"],
  "Kontakttekst":["Contact text", "Texto de contacto"],
  "Oversett manglende fra standardspråket":["Translate missing from default language", "Traducir lo que falta desde el idioma predeterminado"],
  "Oversett valgte språk på nytt":["Retranslate selected language", "Volver a traducir el idioma seleccionado"],
  "Juridisk navn":["Registered company name","Razón social"],
  "KONTAKTSKJEMA":["CONTACT FORM","FORMULARIO DE CONTACTO"],
  "Kategori":["Category","Categoría"],
  "Kategori bestemmes av storage/imports/Property/New eller storage/imports/Property/Existing.":["Category is determined by storage/imports/Property/New or storage/imports/Property/Existing.","La categoría depende de storage/imports/Property/New o storage/imports/Property/Existing."],
  "Klikk på en seksjon eller en enkelt oppføring i sidetreet til venstre. Forhåndsvisningen følger valget.":["Click a section or record in the page tree on the left. The preview follows your selection.","Haz clic en una sección o registro del árbol de páginas de la izquierda. La vista previa seguirá la selección."],
  "Knappen åpner side":["Button links to page","El botón abre la página"],
  "Kortnavn":["Short name","Nombre corto"],
  "Krever PHP-cron på serveren. Oppdateres hver 6. time. Filene lagres i de samme XML-mappene.":["Requires PHP cron on the server. Updates every six hours and writes to the same XML folders.","Requiere cron PHP en el servidor. Se actualiza cada seis horas y guarda en las mismas carpetas XML."],
  "LEGG TIL SEKSJON":["ADD SECTION","AÑADIR SECCIÓN"],
  "LOGO OG PROFIL":["LOGO AND PROFILE","LOGO Y PERFIL"],
  "Lagre XML-innstillinger":["Save XML settings","Guardar ajustes XML"],
  "Lagre XML-mal":["Save XML template","Guardar plantilla XML"],
  "Logo-tekst":["Logo text","Texto del logotipo"],
  "Manuell: Legg .xml-filer direkte i storage/imports/Property/New/ eller storage/imports/Property/Existing/ via SFTP, eller last dem opp her. Ingen ny nettsidegenerering.":["Manual: place .xml files directly in storage/imports/Property/New/ or storage/imports/Property/Existing/ via SFTP, or upload them here. No site regeneration.","Manual: añade archivos .xml en storage/imports/Property/New/ o storage/imports/Property/Existing/ por SFTP, o súbelos aquí. No hay que regenerar el sitio."],
  "Merket som eksempelinnhold":["Marked as sample content","Marcado como contenido de ejemplo"],
  "Navnet må inneholde bokstaver.":["Name must contain letters.","El nombre debe contener letras."],
  "Nettadresse (slug)":["URL address (slug)","Dirección web (slug)"],
  "New = Nybygg. Existing = Boliger til salgs. Kategoriene avgjøres utelukkende av hvilken XML-mappe filen ligger i.":["New = new builds. Existing = resales. Only the XML folder determines the category.","New = obra nueva. Existing = segunda mano. Solo la carpeta XML determina la categoría."],
  "Nye":["New","Nuevos"],
  "Nye eiendommer registreres ved XML-import, ikke manuelt i en egen database.":["New properties are created by XML import, not manually in a separate database.","Los inmuebles se crean mediante XML, no manualmente en una base de datos."],
  "OPPFØRING":["RECORD","REGISTRO"],
  "Original XML + private publiseringsvalg":["Original XML + private publication choices","XML original + decisiones privadas de publicación"],
  "Originale XML-filer beholdes på webhotellet, uavhengig av PC-en. Ingen MySQL.":["Original XML files remain on the web server independently of the PC. No MySQL.","Los archivos XML originales permanecen en el servidor independientemente del ordenador. Sin MySQL."],
  "PROSJEKTGALLERI":["PROJECT GALLERY","GALERÍA DE PROYECTOS"],
  "Personvernerklæring (HTTPS-adresse)":["Privacy policy (HTTPS URL)","Política de privacidad (URL HTTPS)"],
  "Plassering":["Placement","Ubicación"],
  "Privat XML-arkiv på webhotellet":["Private XML archive on the web server","Archivo XML privado en el servidor"],
  "Prosjekt lagret og sikkerhetskopiert.":["Project saved and backed up.","Proyecto guardado y respaldado."],
  "Prosjekt åpnet.":["Project opened.","Proyecto abierto."],
  "Rediger språk":["Edit language","Editar idioma"],
  "Redigerte felt er beskyttet mot senere import. Nye eiendommer skal alltid opprettes fra XML.":["Edited fields are protected during later imports. New properties must always originate in XML.","Los campos editados están protegidos ante nuevas importaciones. Los nuevos inmuebles deben venir del XML."],
  "Serverens XML-eiendomsregister":["Server XML property register","Registro XML de inmuebles del servidor"],
  "SEO-beskrivelse · ":["SEO description · ","Descripción SEO · "],
  "SEO-tittel · ":["SEO title · ","Título SEO · "],
  "SEKSJONSHANDLINGER":["SECTION ACTIONS","ACCIONES DE SECCIÓN"],
  "SIDEHANDLINGER":["PAGE ACTIONS","ACCIONES DE PÁGINA"],
  "SIDEINFORMASJON":["PAGE INFORMATION","INFORMACIÓN DE LA PÁGINA"],
  "SIDEx":["PAGES","PÁGINAS"],
  "Skjult":["Hidden","Oculto"],
  "Skjemamodus":["Form mode","Modo del formulario"],
  "Språkfil importert. Husk å lagre prosjektet.":["Language pack imported. Remember to save the project.","Archivo de idioma importado. Recuerda guardar el proyecto."],
  "Telefon":["Phone","Teléfono"],
  "Tittel":["Title","Título"],
  "Tjenestekategori":["Service category","Categoría de servicio"],
  "Uendret":["Unchanged","Sin cambios"],
  "Ulagrede endringer":["Unsaved changes","Cambios sin guardar"],
  "Velg XML-fil":["Choose XML file","Seleccionar archivo XML"],
  "Velg bilde":["Choose image","Seleccionar imagen"],
  "Velg en seksjon i sidetreet for å redigere bildene som hører til den.":["Select a section in the page tree to edit its images.","Selecciona una sección en el árbol de páginas para editar sus imágenes."],
  "Velg et bilde for å se det og knytte det til nettsiden. Bruk + for å importere et nytt foto.":["Select an image to preview and associate it with the website. Use + to import a photo.","Selecciona una imagen para verla y vincularla al sitio. Usa + para importar una foto."],
  "Vis i hovedmeny":["Show in main menu","Mostrar en menú principal"],
  "Vis side på nettsiden":["Show page on website","Mostrar página en el sitio web"],
  "Visning på nettsiden":["Website visibility","Visibilidad en el sitio web"],
  "WEBHOTELL":["WEB SERVER","SERVIDOR WEB"],
  "Webhotell":["Web server","Servidor web"],
  "XML-ARKIV PÅ WEBHOTELL":["XML ARCHIVE ON SERVER","ARCHIVO XML EN SERVIDOR"],
  "XML-adresse – Eksisterende (storage/imports/Property/Existing/)":["XML URL – Resales (storage/imports/Property/Existing/)","URL XML – Segunda mano (storage/imports/Property/Existing/)"],
  "XML-adresse – Nybygg (storage/imports/Property/New/)":["XML URL – New builds (storage/imports/Property/New/)","URL XML – Obra nueva (storage/imports/Property/New/)"],
  "storage/imports/Property/Existing/ – Boliger til salgs":["storage/imports/Property/Existing/ – Resales","storage/imports/Property/Existing/ – Segunda mano"],
  "storage/imports/Property/New/ – Nybygg":["storage/imports/Property/New/ – New builds","storage/imports/Property/New/ – Obra nueva"],
  "storage/imports/Property/New/ = Nybygg. storage/imports/Property/Existing/ = eksisterende boliger. Begge mappene opprettes ved nettsideeksport.":["storage/imports/Property/New/ = new builds. storage/imports/Property/Existing/ = resales. Both folders are created during website export.","storage/imports/Property/New/ = obra nueva. storage/imports/Property/Existing/ = segunda mano. Ambas carpetas se crean al exportar."],
  "Én oppdateringsmetode":["One update method","Un método de actualización"],
  "Én per linje":["One per line","Uno por línea"],
 };
 Object.assign(messages,{
  'Språkoversikt':['Language overview','Resumen de idiomas'],
  'Oversettelser':['Translations','Traducciones'],
  'Utfylt':['Filled','Completado'],
  'Original':['Original','Original'],
  'Kildespråk':['Source language','Idioma de origen'],
  'Referansespråk':['Reference language','Idioma de referencia'],
  'Oversett til':['Translate to','Traducir a'],
  'Utfylte tekster':['Filled texts','Textos completados'],
  'Utfylte tekster · aktive målspråk':['Filled texts · active target languages','Textos completados · idiomas activos'],
  'Utfylte tekster i aktive målspråk':['Filled texts in active target languages','Textos completados en idiomas activos'],
  'Laster språkstatus …':['Loading language status …','Cargando estado de idiomas …'],
  'Laster oversettelser …':['Loading translations …','Cargando traducciones …'],
  'Alle sider':['All pages','Todas las páginas'],
  'Felles maltekster':['Shared template texts','Textos comunes de plantilla'],
  'Maltekster og navigasjon':['Template texts and navigation','Textos de plantilla y navegación'],
  'Innholdstype':['Content type','Tipo de contenido'],
  'Sideinnhold':['Page content','Contenido de página'],
  'Alle statuser':['All statuses','Todos los estados'],
  'Mangler oversettelse':['Missing translation','Falta traducción'],
  'Skjult innhold':['Hidden content','Contenido oculto'],
  'Tom tekst':['Empty text','Texto vacío'],
  'Søk i tekster …':['Search texts …','Buscar textos …'],
  'Søk i tekster':['Search texts','Buscar textos'],
  'Skriv oversettelse …':['Write translation …','Escribir traducción …'],
  'Ingen tekster samsvarer med filteret.':['No texts match the filter.','Ningún texto coincide con el filtro.'],
  'Språkinnstillinger':['Language settings','Ajustes de idioma'],
  'Fjern språk':['Remove language','Eliminar idioma'],
  'Bruk endringer':['Apply changes','Aplicar cambios'],
  'Velg språk (valgfritt)':['Choose language (optional)','Elegir idioma (opcional)'],
  'Dra for å endre rekkefølge':['Drag to reorder','Arrastrar para reordenar'],
  'Referansespråket brukes bare til sammenligning. JSON og språkstatus bruker prosjektets kildespråk.':['The reference language is only for comparison. JSON and status use the project source language.','El idioma de referencia solo se usa para comparar. JSON y el estado usan el idioma de origen del proyecto.'],
 });
 Object.assign(messages,{
  "Nettstedinnstillinger": [
    "Website settings",
    "Configuración del sitio web"
  ],
  "Administrer nettstedets identitet, kontaktinformasjon og globale innstillinger.": [
    "Manage website identity, contact information and global settings.",
    "Gestiona la identidad, los datos de contacto y los ajustes globales del sitio."
  ],
  "INNSTILLINGSKATEGORIER": [
    "SETTINGS CATEGORIES",
    "CATEGORÍAS DE AJUSTES"
  ],
  "Innstillingsfaner": [
    "Settings tabs",
    "Pestañas de ajustes"
  ],
  "Innstillingskategorier": [
    "Settings categories",
    "Categorías de ajustes"
  ],
  "Grunnopplysninger om virksomheten": [
    "Basic company information",
    "Datos básicos de la empresa"
  ],
  "Kontaktinformasjon": [
    "Contact information",
    "Datos de contacto"
  ],
  "Telefon, e-post og WhatsApp": [
    "Phone, email and WhatsApp",
    "Teléfono, correo y WhatsApp"
  ],
  "Logo og identitet": [
    "Logo and identity",
    "Logotipo e identidad"
  ],
  "Logo, favicon og visuell profil": [
    "Logo, favicon and visual identity",
    "Logotipo, favicon e identidad visual"
  ],
  "Farger og typografi": [
    "Colors and typography",
    "Colores y tipografía"
  ],
  "SEO og metadata": [
    "SEO and metadata",
    "SEO y metadatos"
  ],
  "Titler og beskrivelser per side": [
    "Titles and descriptions by page",
    "Títulos y descripciones por página"
  ],
  "Kontaktskjema": [
    "Contact form",
    "Formulario de contacto"
  ],
  "Innstillinger for henvendelser": [
    "Enquiry settings",
    "Ajustes de consultas"
  ],
  "AI-chat": [
    "AI chat",
    "Chat de IA"
  ],
  "Smart Assistant-modulen": [
    "Smart Assistant module",
    "Módulo Smart Assistant"
  ],
  "Grunnopplysninger": [
    "Basic information",
    "Datos básicos"
  ],
  "Organisasjonsnummer / CIF": [
    "Registration number / CIF",
    "Número de registro / CIF"
  ],
  "Forretningsadresse": [
    "Business address",
    "Dirección comercial"
  ],
  "Gateadresse": [
    "Street address",
    "Dirección"
  ],
  "Postnummer": [
    "Postal code",
    "Código postal"
  ],
  "Sted / by": [
    "Town / city",
    "Localidad / ciudad"
  ],
  "Land": [
    "Country",
    "País"
  ],
  "Adresse og registreringsnummer lagres i prosjektet. Malen bestemmer om de vises på nettstedet.": [
    "Address and registration number are stored in the project. The template controls whether they appear on the website.",
    "La dirección y el número de registro se guardan en el proyecto. La plantilla determina si aparecen en el sitio."
  ],
  "Ikke angitt": [
    "Not specified",
    "No indicado"
  ],
  "Rediger kontaktinformasjon": [
    "Edit contact information",
    "Editar datos de contacto"
  ],
  "Kontaktopplysningene brukes av eksisterende mal og kontaktskjema der det støttes.": [
    "Contact information is used by the existing template and contact form where supported.",
    "La plantilla y el formulario existentes utilizan los datos de contacto cuando lo admiten."
  ],
  "Metadata per side": [
    "Metadata by page",
    "Metadatos por página"
  ],
  "Nettside": [
    "Page",
    "Página"
  ],
  "SEO-tittel": [
    "SEO title",
    "Título SEO"
  ],
  "SEO-beskrivelse": [
    "SEO description",
    "Descripción SEO"
  ],
  "Tomme felt bruker malens standardmetadata. Nettstedets eksisterende noindex-policy endres ikke.": [
    "Empty fields use template defaults. The existing noindex policy remains unchanged.",
    "Los campos vacíos usan los valores de la plantilla. No se cambia la política noindex."
  ],
  "Oversett manglende SEO-tekst": [
    "Translate missing SEO text",
    "Traducir texto SEO faltante"
  ],
  "Endre logoer": [
    "Edit logos",
    "Editar logotipos"
  ],
  "Bytt favicon": [
    "Change favicon",
    "Cambiar favicon"
  ],
  "Nettstedets ikon i nettleserfanen": [
    "Website browser tab icon",
    "Icono del sitio en la pestaña del navegador"
  ],
  "Firmanavn og kortnavn": [
    "Company and short name",
    "Nombre de empresa y nombre corto"
  ],
  "Telefon og e-post": [
    "Phone and email",
    "Teléfono y correo"
  ],
  "Opplastet logo": [
    "Uploaded logo",
    "Logotipo cargado"
  ],
  "Eget favicon": [
    "Custom favicon",
    "Favicon personalizado"
  ],
  "Egne SEO-felter på forsiden": [
    "Custom home page SEO fields",
    "Campos SEO personalizados de inicio"
  ],
  "SMTP valgt (levering ikke testet)": [
    "SMTP selected (delivery not tested)",
    "SMTP seleccionado (entrega no probada)"
  ],
  "Kun lokale opplysninger. Ingen kontroll av live nettsted.": [
    "Local information only. Live website not checked.",
    "Solo datos locales. Sitio web publicado no verificado."
  ],
  "Ingen bildefil er valgt.": [
    "No image file selected.",
    "No se ha seleccionado ninguna imagen."
  ],
  "Angitt": [
    "Specified",
    "Indicado"
  ],
  "Prosjekt lagret": [
    "Project saved",
    "Proyecto guardado"
  ],
  "Ingen manglende SEO-tekster å oversette.": [
    "No missing SEO texts to translate.",
    "No faltan textos SEO por traducir."
  ]
});
 Object.assign(messages,{
  'Kontaktkanaler':['Contact channels','Canales de contacto'],
  'Aktiver Smart Assistant':['Enable Smart Assistant','Activar Smart Assistant'],
  'Aktivering':['Activation','Activación'],
  'Identitetsprofil':['Identity profile','Perfil de identidad'],
  'Fjern Smart Assistant':['Remove Smart Assistant','Quitar Smart Assistant'],
  'Erstatt oversettelser':['Replace translations','Reemplazar traducciones'],
  'Hvis en logovariant mangler, brukes den andre som reserve. Originalfilene lagres lokalt.':['If one logo variant is missing, the other is used as a fallback. Originals are stored locally.','Si falta una variante del logotipo, se utiliza la otra. Los originales se guardan localmente.']
 });
 Object.assign(messages,{
  "Siste generering": [
    "Last generation",
    "Última generación"
  ],
  "Siste bekreftede serverpublisering": [
    "Last confirmed server publication",
    "Última publicación confirmada en servidor"
  ],
  "Servertilkobling": [
    "Server connection",
    "Conexión al servidor"
  ],
  "Publiseringsstatus": [
    "Publication status",
    "Estado de publicación"
  ],
  "Kontrollerer …": [
    "Checking …",
    "Comprobando …"
  ],
  "Opprett en lokal publiseringsklar versjon av nettstedet.": [
    "Create a local version of the website ready for publication.",
    "Crea una versión local del sitio web lista para publicar."
  ],
  "Siste vellykkede generering": [
    "Last successful generation",
    "Última generación correcta"
  ],
  "Datert ZIP opprettes automatisk": [
    "Dated ZIP created automatically",
    "ZIP con fecha creado automáticamente"
  ],
  "Publiser til server": [
    "Publish to server",
    "Publicar en servidor"
  ],
  "Overfør siste kontrollerte eksport til den aktive serveren.": [
    "Transfer the latest validated export to the active server.",
    "Transfiere la última exportación validada al servidor activo."
  ],
  "Serverprofil": [
    "Server profile",
    "Perfil del servidor"
  ],
  "Eksportstatus": [
    "Export status",
    "Estado de exportación"
  ],
  "Sikkerhetskopier og eksportfiler": [
    "Backups and export files",
    "Copias de seguridad y archivos de exportación"
  ],
  "Komplette sikkerhetskopier": [
    "Complete backups",
    "Copias de seguridad completas"
  ],
  "Automatisk opprettede ZIP-arkiver.": [
    "Automatically created ZIP archives.",
    "Archivos ZIP creados automáticamente."
  ],
  "Separate eksportfiler": [
    "Separate export files",
    "Archivos de exportación separados"
  ],
  "Offentlige og private ZIP-filer.": [
    "Public and private ZIP files.",
    "Archivos ZIP públicos y privados."
  ],
  "Gjenopprett lokal Publish-mappe.": [
    "Restore the local Publish folder.",
    "Restaura la carpeta Publish local."
  ],
  "Bruk direkte publisering for å bevare eksisterende serverdata. Manuell FTP er ikke transaksjonssikker.": [
    "Use direct publication to preserve existing server data. Manual FTP is not transactional.",
    "Usa la publicación directa para conservar los datos existentes del servidor. El FTP manual no es transaccional."
  ],
  "Oppdater status": [
    "Refresh status",
    "Actualizar estado"
  ],
  "Ikke kontrollert": [
    "Not checked",
    "Sin comprobar"
  ],
  "Klar for overføring": [
    "Ready to transfer",
    "Listo para transferir"
  ],
  "Ny generering kreves": [
    "Regeneration required",
    "Se requiere regeneración"
  ],
  "Generering kreves": [
    "Generation required",
    "Se requiere generación"
  ],
  "Ingen registrert generering": [
    "No generation recorded",
    "Ninguna generación registrada"
  ],
  "Publisering mislyktes": [
    "Publication failed",
    "Error de publicación"
  ],
  "Publisering delvis fullført": [
    "Publication partially completed",
    "Publicación completada parcialmente"
  ],
  "Publisering avbrutt": [
    "Publication cancelled",
    "Publicación cancelada"
  ],
  "Publisering ikke fullført": [
    "Publication not completed",
    "Publicación no completada"
  ],
  "Live nettsted ikke kontrollert": [
    "Live website not checked",
    "Sitio web en vivo sin comprobar"
  ],
  "Ikke tilkoblet": [
    "Not connected",
    "Sin conexión"
  ],
  "Ingen aktiv server": [
    "No active server",
    "Sin servidor activo"
  ],
  "Serverarbeid pågår": [
    "Server operation in progress",
    "Operación del servidor en curso"
  ],
  "Koble til server": [
    "Connect to server",
    "Conectar al servidor"
  ],
  "Status utilgjengelig": [
    "Status unavailable",
    "Estado no disponible"
  ],
  "Kunne ikke kontrollere eksportstatus. Oppdater status for å prøve igjen.": [
    "Could not check export status. Refresh to try again.",
    "No se pudo comprobar la exportación. Actualiza el estado para reintentar."
  ],
  "Tilkoblet · FTP": [
    "Connected · FTP",
    "Conectado · FTP"
  ],
  "Tilkoblet · FTPS": [
    "Connected · FTPS",
    "Conectado · FTPS"
  ],
  "Tilkoblet · SFTP": [
    "Connected · SFTP",
    "Conectado · SFTP"
  ]
});
 Object.assign(messages,{
  'Sosiale medier':['Social media','Redes sociales'],
  'Google-vurderinger':['Google reviews','Reseñas de Google'],
  'Google-vurderingslenke':['Google review link','Enlace de reseñas de Google'],
  'Bruk HTTPS-lenker til virksomhetens profiler. Tomme felt skjules i maler som støtter dem.':['Use HTTPS links to the business profiles. Empty fields are hidden by supporting templates.','Usa enlaces HTTPS a los perfiles de empresa. Los campos vacíos se ocultan en las plantillas compatibles.'],
  'Lenke til vurdering av virksomheten. Dette aktiverer ikke automatisk import av Google-anmeldelser.':['Link to review the business. This does not enable automatic Google review import.','Enlace para reseñar la empresa. No activa la importación automática de reseñas de Google.'],
  'Ingen sider funnet.':['No pages found.','No se encontraron páginas.']
 });
 Object.assign(messages,{
  "Analyse": [
    "Analytics",
    "Análisis"
  ],
  "Statistikk": [
    "Statistics",
    "Estadísticas"
  ],
  "Trafikk": [
    "Traffic",
    "Tráfico"
  ],
  "Områder": [
    "Areas",
    "Zonas"
  ],
  "Søkeanalyse": [
    "Search analytics",
    "Análisis de búsquedas"
  ],
  "AI-analyse": [
    "AI analytics",
    "Análisis de IA"
  ],
  "Henvendelser": [
    "Enquiries",
    "Consultas"
  ],
  "Møbler & interiør": [
    "Furniture & interiors",
    "Muebles e interiorismo"
  ],
  "Sammendrag": [
    "Summary",
    "Resumen"
  ],
  "Rapporter": [
    "Reports",
    "Informes"
  ],
  "Siste 7 dager": [
    "Last 7 days",
    "Últimos 7 días"
  ],
  "Siste 30 dager": [
    "Last 30 days",
    "Últimos 30 días"
  ],
  "Siste 90 dager": [
    "Last 90 days",
    "Últimos 90 días"
  ],
  "Forrige periode": [
    "Previous period",
    "Periodo anterior"
  ],
  "Periodesammenligning": [
    "Period comparison",
    "Comparación de periodos"
  ],
  "Valgt periode": [
    "Selected period",
    "Periodo seleccionado"
  ],
  "Endring": [
    "Change",
    "Cambio"
  ],
  "Måltall": [
    "Metric",
    "Métrica"
  ],
  "Estimerte besøk": [
    "Estimated visits",
    "Visitas estimadas"
  ],
  "Sidevisninger": [
    "Page views",
    "Páginas vistas"
  ],
  "Boligvisninger": [
    "Property views",
    "Visualizaciones de inmuebles"
  ],
  "Boligsøk": [
    "Property searches",
    "Búsquedas de inmuebles"
  ],
  "Bekreftede skjemainnsendinger": [
    "Confirmed form submissions",
    "Envíos de formulario confirmados"
  ],
  "Kontaktklikk": [
    "Contact clicks",
    "Clics de contacto"
  ],
  "AI-meldinger": [
    "AI messages",
    "Mensajes de IA"
  ],
  "Møbelpakkevisninger": [
    "Furniture package views",
    "Visualizaciones de paquetes de muebles"
  ],
  "Besøk og sidevisninger per dag": [
    "Visits and page views per day",
    "Visitas y páginas vistas por día"
  ],
  "Besøk": [
    "Visits",
    "Visitas"
  ],
  "Mest etterspurte områder": [
    "Most searched areas",
    "Zonas más buscadas"
  ],
  "Datastatus per analyseområde": [
    "Data status by analytics scope",
    "Estado de datos por área de análisis"
  ],
  "Utvidet statistikk": [
    "Extended statistics",
    "Estadísticas ampliadas"
  ],
  "Nye besøkende": [
    "New visitors",
    "Visitantes nuevos"
  ],
  "Tilbakevendende besøkende": [
    "Returning visitors",
    "Visitantes recurrentes"
  ],
  "Besøk (økter)": [
    "Visits (sessions)",
    "Visitas (sesiones)"
  ],
  "Andel tilbakevendende besøkende": [
    "Returning visitor share",
    "Proporción de visitantes recurrentes"
  ],
  "Besøk per unik besøkende": [
    "Visits per unique visitor",
    "Visitas por visitante único"
  ],
  "Tallene omfatter registrerte besøk etter samtykke. Besøksøkter er estimater. Besøkende er gjenkjente nettlesere, ikke personer. Nye og tilbakevendende kan overlappe i samme periode. Delvis målt betyr at ikke alle besøksøkter har besøksidentitet.": [
    "Figures cover consented visits. Sessions are estimates. Visitors are recognized browsers, not people. New and returning visitors may overlap in the same period. Partial measurement means not all sessions have a visitor identifier.",
    "Las cifras incluyen visitas con consentimiento. Las sesiones son estimaciones. Los visitantes son navegadores reconocidos, no personas. Los visitantes nuevos y recurrentes pueden coincidir en un mismo periodo. La medición parcial significa que no todas las sesiones tienen identificador de visitante."
  ],
  "Unike besøkende": [
    "Unique visitors",
    "Visitantes únicos"
  ],
  "Gj.snitt aktiv besøkstid": [
    "Average active visit duration",
    "Duración activa media de visita"
  ],
  "Detaljerte trafikkilder": [
    "Detailed traffic sources",
    "Fuentes de tráfico detalladas"
  ],
  "Kampanjekanaler": [
    "Campaign channels",
    "Canales de campaña"
  ],
  "Besøkendes land": [
    "Visitor countries",
    "Países de los visitantes"
  ],
  "Landingssider": [
    "Landing pages",
    "Páginas de entrada"
  ],
  "Avslutningssider": [
    "Exit pages",
    "Páginas de salida"
  ],
  "Bygningsareal på viste boliger (m²)": [
    "Floor area of viewed properties (m²)",
    "Superficie construida de inmuebles vistos (m²)"
  ],
  "Tomteareal på viste boliger (m²)": [
    "Plot area of viewed properties (m²)",
    "Superficie de parcela de inmuebles vistos (m²)"
  ],
  "Gj.snitt søkeresultater": [
    "Average search results",
    "Media de resultados de búsqueda"
  ],
  "Antall søkeresultater": [
    "Search result count",
    "Número de resultados"
  ],
  "Kartbaserte søk": [
    "Map-based searches",
    "Búsquedas en mapa"
  ],
  "Gj.snitt målt responstid": [
    "Average measured response time",
    "Tiempo medio de respuesta medido"
  ],
  "Økter med innsending": [
    "Sessions with submission",
    "Sesiones con envío"
  ],
  "Kvalifiserte økter": [
    "Eligible sessions",
    "Sesiones elegibles"
  ],
  "Besøksbasert konverteringsrate": [
    "Session-based conversion rate",
    "Tasa de conversión por sesión"
  ],
  "Verifiserte boligforespørsler": [
    "Verified property enquiries",
    "Consultas de inmuebles verificadas"
  ],
  "Bekreftede møbelhenvendelser": [
    "Confirmed furniture enquiries",
    "Consultas de muebles confirmadas"
  ],
  "Bekreftede henvendelser per pakke": [
    "Confirmed enquiries by package",
    "Consultas confirmadas por paquete"
  ],
  "Målt": [
    "Measured",
    "Medido"
  ],
  "Delvis målt": [
    "Partially measured",
    "Medición parcial"
  ],
  "Ikke tilgjengelig": [
    "Unavailable",
    "No disponible"
  ],
  "Ingen måling tilgjengelig.": [
    "No measurement available.",
    "No hay mediciones disponibles."
  ],
  "Ingen registrerte hendelser.": [
    "No recorded events.",
    "No hay eventos registrados."
  ],
  "CSV-rapporter": [
    "CSV reports",
    "Informes CSV"
  ],
  "Rapportkategori": [
    "Report category",
    "Categoría del informe"
  ],
  "Lagre CSV": [
    "Save CSV",
    "Guardar CSV"
  ],
  "Organisk søk": [
    "Organic search",
    "Búsqueda orgánica"
  ],
  "Betalt søk": [
    "Paid search",
    "Búsqueda de pago"
  ],
  "Organiske sosiale medier": [
    "Organic social",
    "Redes sociales orgánicas"
  ],
  "Betalte sosiale medier": [
    "Paid social",
    "Redes sociales de pago"
  ],
  "Henvisning": [
    "Referral",
    "Referencia"
  ],
  "Med kartavgrensning": [
    "With map boundary",
    "Con límite de mapa"
  ],
  "Uten kartavgrensning": [
    "Without map boundary",
    "Sin límite de mapa"
  ],
  "Ingen treff": [
    "No results",
    "Sin resultados"
  ],
  "Mest besøkte eiendommer": [
    "Most viewed properties",
    "Inmuebles más vistos"
  ],
  "Trafikkilder": [
    "Traffic sources",
    "Fuentes de tráfico"
  ],
  "Mest besøkte sider": [
    "Most visited pages",
    "Páginas más visitadas"
  ],
  "Enheter": [
    "Devices",
    "Dispositivos"
  ],
  "Kataloginformasjon viser dagens lokale opplysninger, ikke historiske priser. Ukjente ID-er beholdes.": [
    "Catalogue information reflects current local records, not historical prices. Unknown IDs are retained.",
    "La información del catálogo corresponde a los datos locales actuales, no a precios históricos. Se conservan los ID desconocidos."
  ]
});
 Object.assign(messages,{"Dra for å endre rekkefølge": ["Drag to reorder", "Arrastrar para reordenar"], "Aktiver hurtigvalg": ["Enable quick option", "Activar opción rápida"], "Tilknyttet funksjon:": ["Linked feature:", "Función vinculada:"], "Skjult – funksjonen er deaktivert": ["Hidden – feature disabled", "Oculto – función desactivada"], "Hurtigvalg er ferdige knapper kunden kan bruke for å starte en samtale.": ["Quick options are buttons customers can use to start a conversation.", "Las opciones rápidas son botones para iniciar una conversación."], "hurtigvalg opprettet": ["quick options created", "opciones rápidas creadas"], "Legg til fra forslag": ["Add from suggestions", "Añadir desde sugerencias"], "Opprett eget hurtigvalg": ["Create custom quick option", "Crear opción rápida propia"], "Hurtigvalg er skjult for dette språket.": ["Quick options are hidden for this language.", "Las opciones rápidas están ocultas para este idioma."], "Standard / reservevalg brukes for dette språket.": ["Default / fallback options are used for this language.", "Se utilizan opciones predeterminadas o de reserva para este idioma."], "Ingen egne hurtigvalg ennå.": ["No custom quick options yet.", "Todavía no hay opciones rápidas propias."], "Hurtigvalg lagres med Lagre endringer.": ["Quick options are saved with Save changes.", "Las opciones rápidas se guardan con Guardar cambios."], "Rediger hurtigvalg": ["Edit quick option", "Editar opción rápida"], "Teksten kunden ser på knappen.": ["The text customers see on the button.", "El texto que el cliente ve en el botón."], "Meldingen som sendes til assistenten.": ["The message sent to the assistant.", "El mensaje que se envía al asistente."], "Tilknyttet funksjon": ["Linked feature", "Función vinculada"], "Hurtigvalget skjules hvis funksjonen er deaktivert.": ["The quick option is hidden if the feature is disabled.", "La opción rápida se oculta si la función está desactivada."], "Bruk endringer": ["Apply changes", "Aplicar cambios"], "Ingen": ["None", "Ninguna"], "Knappetekst": ["Button text", "Texto del botón"], "Melding": ["Message", "Mensaje"]});
 Object.assign(messages,{"Visning av hurtigvalg":["Quick option display","Visibilidad de opciones rápidas"],"Feltet inneholder ugyldige tegn.":["The field contains invalid characters.","El campo contiene caracteres no válidos."],"Eiendomssøk":["Property search","Búsqueda de propiedades"],"Eiendomsdetaljer":["Property details","Detalles de la propiedad"],"Sammenligning":["Comparison","Comparación"],"Katalogsøk":["Catalogue search","Búsqueda en catálogo"],"Detaljvisning":["Details","Detalles"],"Kontakt":["Contact","Contacto"],"Rediger":["Edit","Editar"],"Fjern":["Remove","Eliminar"],"Bruk standard / reserve":["Use default / fallback","Usar valores predeterminados o de reserva"],"Egne hurtigvalg":["Custom quick options","Opciones rápidas propias"],"Skjul alle":["Hide all","Ocultar todo"],"Fyll ut feltet.":["Complete this field.","Rellene este campo."],"Nettsideinformasjon":["Website information","Información del sitio"],"Tjenester":["Services","Servicios"],"Ansatte":["Staff","Personal"],"Navigasjon":["Navigation","Navegación"],"Anbefalinger":["Recommendations","Recomendaciones"],"Kart":["Map","Mapa"],"Forespørsler":["Enquiries","Consultas"],"Alternative søk":["Alternative searches","Búsquedas alternativas"]});
 Object.assign(messages,{"Administrer alle prosjekter i arbeidsområdet.": ["Manage all projects in your workspace.", "Gestiona todos los proyectos del espacio de trabajo."], "Ingen prosjekter ennå.": ["No projects yet.", "Aún no hay proyectos."], "Aktive prosjekter": ["Active projects", "Proyectos activos"], "Prosjektversjon": ["Project version", "Versión del proyecto"], "Versjonen følger prosjektpakken til lisensserveren. Velg en ny versjon når en endret pakke skal distribueres.": ["The version accompanies the project package to the license server. Choose a new version when distributing a changed package.", "La versión acompaña al paquete al servidor de licencias. Elige una nueva versión para distribuir un paquete modificado."], "Tildelte prosjekter": ["Assigned projects", "Proyectos asignados"], "Avventer synkronisering": ["Waiting for synchronization", "Pendiente de sincronización"], "Laster ned": ["Downloading", "Descargando"], "Installerer": ["Installing", "Instalando"], "Installert": ["Installed", "Instalado"], "Prosjektpakke mangler": ["Project package unavailable", "Paquete de proyecto no disponible"], "Installasjonsfeil": ["Installation error", "Error de instalación"], "Ny prosjektversjon tilgjengelig": ["New project version available", "Nueva versión del proyecto disponible"], "Installert versjon:": ["Installed version:", "Versión instalada:"], "Tilgjengelig versjon:": ["Available version:", "Versión disponible:"], "Lokal prosjektkopi beholdes.": ["Local project copy is preserved.", "Se conserva la copia local del proyecto."], "Synkroniser nå": ["Sync now", "Sincronizar ahora"], "Synkroniserer …": ["Synchronizing …", "Sincronizando …"], "Fortsett": ["Continue", "Continuar"]});
 Object.assign(messages,{"Manuell innholdspublisering": ["Manual content publishing", "Publicación manual de contenido"], "Publisering er ikke inkludert i lisensen.": ["Publishing is not included in the license.", "La publicación no está incluida en la licencia."], "Publiser XML-filer med nybyggprosjekter.": ["Publish XML files with new development projects.", "Publica archivos XML de proyectos de obra nueva."], "Publiser egne boliger og importerte bruktboliger.": ["Publish your own listings and imported resale properties.", "Publica propiedades propias y de segunda mano importadas."], "Publiser møbelpakker og tilhørende bilder.": ["Publish furniture packages and related images.", "Publica paquetes de muebles e imágenes asociadas."], "Publiser utleieobjekter og tilhørende innhold.": ["Publish rental properties and related content.", "Publica propiedades de alquiler y contenido asociado."]});
 Object.assign(messages,{"Server / FTP – ikke tildelt kontoen.": ["Server / FTP – not assigned to this account.", "Servidor / FTP – no asignado a esta cuenta."], "Koble til en lagret serverprofil på Publisering først.": ["Connect to a saved server profile on the Publication page first.", "Conecta primero con un perfil de servidor guardado en Publicación."]});
 Object.assign(messages,{"Publiser innhold og administrer nettstedseksport.": ["Publish content and manage website exports.", "Publica contenido y administra las exportaciones del sitio."], "Siste nettstedspublisering": ["Last website publication", "Última publicación del sitio"], "Innholdspublisering": ["Content publication", "Publicación de contenido"], "Oppdater innhold uten å endre nettstedet.": ["Update content without changing the website.", "Actualiza el contenido sin modificar el sitio."], "Publiser nye og oppdaterte nybyggprosjekter.": ["Publish new and updated developments.", "Publica promociones nuevas y actualizadas."], "Publiser nye og oppdaterte brukte eiendommer.": ["Publish new and updated resale properties.", "Publica propiedades de reventa nuevas y actualizadas."], "Publiser møbelpakker og tilknyttet innhold.": ["Publish furniture packages and related content.", "Publica paquetes de muebles y contenido relacionado."], "Publiser utleieobjekter og tilgjengelighet.": ["Publish rental properties and availability.", "Publica inmuebles en alquiler y disponibilidad."], "Full nettstedspublisering": ["Full website publication", "Publicación completa del sitio"], "Generer og publiser hele nettstedet.": ["Generate and publish the entire website.", "Genera y publica todo el sitio."], "Krever redigeringsmodus.": ["Requires editing mode.", "Requiere el modo de edición."], "Redigering er ikke tildelt kontoen.": ["Editing is not assigned to this account.", "La edición no está asignada a esta cuenta."], "Ingen tilgang": ["No access", "Sin acceso"], "Generer": ["Generate", "Generar"], "Administrer genererte pakker og sikkerhetskopier.": ["Manage generated packages and backups.", "Administra paquetes generados y copias de seguridad."], "Ikke aktivert": ["Not enabled", "No activado"], "Koble til lagret serverprofil": ["Connect to saved server profile", "Conectar al perfil de servidor guardado"], "Ingen serverprofil er konfigurert. Kontakt administrator.": ["No server profile configured. Contact your administrator.", "No hay un perfil de servidor configurado. Contacta al administrador."], "Tilbake til publisering": ["Back to publication", "Volver a publicación"], "Vis klargjorte filer": ["View prepared files", "Ver archivos preparados"], "Prosjektet er endret. Klargjør publiseringen på nytt.": ["The project has changed. Prepare the publication again.", "El proyecto ha cambiado. Prepara la publicación de nuevo."], "Overføringsjobb startet. Følg status i publiseringsoversikten.": ["Transfer started. Follow progress in the publication overview.", "Transferencia iniciada. Consulta el progreso en la vista de publicación."]});
 Object.assign(messages,{"Sist redigert:":["Last edited:","Última edición:"],"Overskrift":["Title","Título"],"Boligbeskrivelse":["Property description","Descripción del inmueble"],"Klargjøring":["Preparation","Preparación"]});
 // APP-WP01: reviewed WSET chrome strings; do not route through content translation.
 Object.assign(messages, {
  "Importer prosjekt eller mal (ZIP)": [
    "Import project or template (ZIP)",
    "Importar proyecto o plantilla (ZIP)"
  ],
  "Prosjektets nøkkeltall": [
    "Project key metrics",
    "Indicadores clave del proyecto"
  ],
  "Status per område": [
    "Status by area",
    "Estado por área"
  ],
  "Språk og publisering": [
    "Languages and publication",
    "Idiomas y publicación"
  ],
  "Fullførte oppgaver": [
    "Completed tasks",
    "Tareas completadas"
  ],
  "Aktivitetssammendrag – siste 7 dager": [
    "Activity summary – last 7 days",
    "Resumen de actividad – últimos 7 días"
  ],
  "Ikke påbegynt": [
    "Not started",
    "No iniciado"
  ],
  "Til gjennomgang": [
    "For review",
    "Pendiente de revisión"
  ],
  "Klar for publisering": [
    "Ready for publication",
    "Listo para publicar"
  ],
  "Søk etter nettsted eller domene": [
    "Search for website or domain",
    "Buscar sitio web o dominio"
  ],
  "Sikkerhetskopien er gjenopprettet.": [
    "The backup has been restored.",
    "Se ha restaurado la copia de seguridad."
  ],
  "Ingen annonser i utvalget": [
    "No listings in the selection",
    "No hay anuncios en la selección"
  ],
  "Publiseringssperret": [
    "Publication blocked",
    "Publicación bloqueada"
  ],
  "Rediger status": [
    "Edit status",
    "Editar estado"
  ],
  "Grunnleggende boligopplysninger": [
    "Basic property information",
    "Información básica del inmueble"
  ],
  "Prosjekttilknytning": [
    "Development association",
    "Asociación a la promoción"
  ],
  "Bilder og plantegninger": [
    "Photos and floor plans",
    "Fotos y planos"
  ],
  "Godkjenn og publiser": [
    "Approve and publish",
    "Aprobar y publicar"
  ],
  "Tilbake til importkø": [
    "Back to import queue",
    "Volver a la cola de importación"
  ],
  "Forskjeller fra registeret": [
    "Differences from the register",
    "Diferencias con el registro"
  ],
  "Merk som kontrollert": [
    "Mark as reviewed",
    "Marcar como revisado"
  ],
  "Oversettelsesdetaljer": [
    "Translation details",
    "Detalles de traducción"
  ],
  "Originalspråk": [
    "Source language",
    "Idioma original"
  ],
  "Oversett": [
    "Translate",
    "Traducir"
  ],
  "Høydepunkter": [
    "Highlights",
    "Aspectos destacados"
  ],
  "Ingen plantegninger.": [
    "No floor plans.",
    "No hay planos."
  ],
  "Legg til / administrer plantegninger": [
    "Add / manage floor plans",
    "Añadir / gestionar planos"
  ],
  "Oversett felt på nytt": [
    "Retranslate field",
    "Volver a traducir el campo"
  ],
  "Publiser bolig": [
    "Publish property",
    "Publicar inmueble"
  ],
  "Property Service er ikke tilkoblet": [
    "Property Service is not connected",
    "Property Service no está conectado"
  ],
  "Eiendomsadministrasjon": [
    "Property management",
    "Gestión inmobiliaria"
  ],
  "Eiendomstype": [
    "Property type",
    "Tipo de inmueble"
  ],
  "Søk": [
    "Search",
    "Buscar"
  ],
  "Oversettelsesstatus per innholdstype": [
    "Translation status by content type",
    "Estado de traducción por tipo de contenido"
  ],
  "Møbelpakker": [
    "Furniture packages",
    "Paquetes de mobiliario"
  ],
  "Importer fra URL": [
    "Import from URL",
    "Importar desde URL"
  ],
  "Eksporter overførings-ZIP": [
    "Export transfer ZIP",
    "Exportar ZIP de transferencia"
  ],
  "Møbeladministrasjon": [
    "Furniture management",
    "Gestión de mobiliario"
  ],
  "Hent database": [
    "Retrieve database",
    "Recuperar base de datos"
  ],
  "Lagre arbeidskopi til database": [
    "Save working copy to database",
    "Guardar copia de trabajo en la base de datos"
  ],
  "Ingen produktbilder": [
    "No product images",
    "No hay imágenes de productos"
  ],
  "Ingen opplysninger.": [
    "No information.",
    "No hay información."
  ],
  "Ingen spørsmål.": [
    "No questions.",
    "No hay preguntas."
  ],
  "Pris og betingelser": [
    "Price and terms",
    "Precio y condiciones"
  ],
  "+ Legg til bilder": [
    "+ Add images",
    "+ Añadir imágenes"
  ],
  "Ingen fasiliteter valgt.": [
    "No amenities selected.",
    "No se han seleccionado servicios."
  ],
  "Bilder og bilderekkefølge lagres med utkastet.": [
    "Images and their order are saved with the draft.",
    "Las imágenes y su orden se guardan con el borrador."
  ],
  "Ferdig": [
    "Done",
    "Hecho"
  ],
  "Utleieboliger": [
    "Rental properties",
    "Inmuebles en alquiler"
  ],
  "Velg alle i utvalget": [
    "Select all in selection",
    "Seleccionar todos los de la selección"
  ],
  "Velg alle på siden": [
    "Select all on page",
    "Seleccionar todos los de la página"
  ],
  "Antall rom": [
    "Number of rooms",
    "Número de habitaciones"
  ],
  "Leverandør": [
    "Supplier",
    "Proveedor"
  ],
  "Aktiv": [
    "Active",
    "Activo"
  ],
  "Oversett denne teksten": [
    "Translate this text",
    "Traducir este texto"
  ],
  "Oversett manglende": [
    "Translate missing",
    "Traducir faltantes"
  ],
  "Oversett viste tekster": [
    "Translate displayed texts",
    "Traducir textos mostrados"
  ],
  "Alle aktive språk · manglende": [
    "All active languages · missing",
    "Todos los idiomas activos · faltantes"
  ],
  "Nyeste først": [
    "Newest first",
    "Más recientes primero"
  ],
  "Største først": [
    "Largest first",
    "Más grandes primero"
  ],
  "Logoplassering på hele nettstedet": [
    "Logo placement across the website",
    "Ubicación del logotipo en todo el sitio"
  ],
  "Slett side": [
    "Delete page",
    "Eliminar página"
  ],
  "Språk for innhold": [
    "Content language",
    "Idioma del contenido"
  ],
  "Søk etter medier": [
    "Search media",
    "Buscar contenido multimedia"
  ],
  "Endre navn": [
    "Rename",
    "Cambiar nombre"
  ],
  "Lagre original som …": [
    "Save original as …",
    "Guardar original como …"
  ],
  "Velg plasseringer": [
    "Choose placements",
    "Seleccionar ubicaciones"
  ],
  "Skriv navn på ansatt": [
    "Enter employee name",
    "Introducir nombre del empleado"
  ],
  "Oversett tekstfelt": [
    "Translate text fields",
    "Traducir campos de texto"
  ],
  "Lagre nytt passord": [
    "Save new password",
    "Guardar contraseña nueva"
  ],
  "Test lokal SMTP-tilkobling": [
    "Test local SMTP connection",
    "Probar conexión SMTP local"
  ],
  "Kontroller PHP-endepunkt": [
    "Check PHP endpoint",
    "Comprobar punto de acceso PHP"
  ],
  "Domene (fra Prosjektinformasjon)": [
    "Domain (from Project information)",
    "Dominio (de Información del proyecto)"
  ],
  "Søk …": [
    "Search …",
    "Buscar …"
  ],
  "Velg alle": [
    "Select all",
    "Seleccionar todo"
  ],
  "Ingen treff.": [
    "No results.",
    "No hay resultados."
  ],
  "Nettstedets språk": [
    "Website languages",
    "Idiomas del sitio web"
  ],
  "Åpne malmappe": [
    "Open template folder",
    "Abrir carpeta de plantillas"
  ],
  "Søk etter mal, kategori eller versjon": [
    "Search by template, category or version",
    "Buscar por plantilla, categoría o versión"
  ],
  "Ingen nyere malversjon funnet.": [
    "No newer template version found.",
    "No se ha encontrado una versión más reciente de la plantilla."
  ],
  "Kontroller oppdatering": [
    "Check for update",
    "Comprobar actualización"
  ],
  "Må avklares": [
    "Needs review",
    "Requiere revisión"
  ],
  "Kartlegger aktivt prosjekt. Ingen filer endres.": [
    "Mapping the active project. No files are changed.",
    "Analizando el proyecto activo. No se modifican archivos."
  ],
  "Rapporten inkluderer ulagrede endringer i det aktive prosjektet.": [
    "The report includes unsaved changes in the active project.",
    "El informe incluye los cambios no guardados del proyecto activo."
  ],
  "Søk i kartleggingen": [
    "Search mapping results",
    "Buscar en los resultados del análisis"
  ],
  "Ingen kontrollpunkter samsvarer.": [
    "No matching checkpoints.",
    "No hay puntos de control coincidentes."
  ],
  "Egne tekster, bilder og individuelle stiler beholdes. Lagre prosjektet før klargjøring.": [
    "Custom texts, images and individual styles are preserved. Save the project before preparing the update.",
    "Se conservan los textos, imágenes y estilos personalizados. Guarde el proyecto antes de preparar la actualización."
  ],
  "Tilkoblinger": [
    "Connections",
    "Conexiones"
  ],
  "Databaser og tjenester": [
    "Databases and services",
    "Bases de datos y servicios"
  ],
  "Planlagte oppgaver": [
    "Scheduled tasks",
    "Tareas programadas"
  ],
  "Server og FTP": [
    "Server and FTP",
    "Servidor y FTP"
  ],
  "Henter oppgaver …": [
    "Retrieving tasks …",
    "Obteniendo tareas …"
  ],
  "Oppgave / kommando": [
    "Task / command",
    "Tarea / comando"
  ],
  "Koble til en verifisert SFTP-profil for å hente serverdiagnostikk.": [
    "Connect to a verified SFTP profile to retrieve server diagnostics.",
    "Conéctese a un perfil SFTP verificado para obtener los diagnósticos del servidor."
  ],
  "Databaseforbindelse og versjon": [
    "Database connection and version",
    "Conexión y versión de la base de datos"
  ],
  "Øvrige Property Service-workere": [
    "Other Property Service workers",
    "Otros procesos de Property Service"
  ],
  "Koble til en verifisert SFTP-profil og åpne en terminal.": [
    "Connect to a verified SFTP profile and open a terminal.",
    "Conéctese a un perfil SFTP verificado y abra un terminal."
  ],
  "Velg hendelse": [
    "Select event",
    "Seleccionar evento"
  ],
  "Rediger markør": [
    "Edit marker",
    "Editar marcador"
  ],
  "Før": [
    "Before",
    "Antes"
  ],
  "Utvikling rundt hendelsen, ikke dokumentert årsak.": [
    "Trend around the event, not documented causation.",
    "Evolución en torno al evento, no causalidad demostrada."
  ],
  "Statistikkområde": [
    "Statistics area",
    "Área de estadísticas"
  ],
  "Fullfør oppgave": [
    "Complete task",
    "Completar tarea"
  ],
  "Fullfør deloppgave": [
    "Complete subtask",
    "Completar subtarea"
  ],
  "Kunne ikke lese oppgavene. Eksisterende data er ikke endret.": [
    "Could not read tasks. Existing data has not been changed.",
    "No se han podido leer las tareas. Los datos existentes no se han modificado."
  ],
  "Velg en forfallsdato for påminnelsen.": [
    "Select a due date for the reminder.",
    "Seleccione una fecha de vencimiento para el recordatorio."
  ],
  "Pågående operasjoner": [
    "Ongoing operations",
    "Operaciones en curso"
  ],
  "Avbryt avslutning": [
    "Cancel shutdown",
    "Cancelar cierre"
  ],
  "Pågående jobber": [
    "Ongoing jobs",
    "Trabajos en curso"
  ],
  "Opprett nytt nettsted": [
    "Create new website",
    "Crear nuevo sitio web"
  ],
  "Prosjektnavn *": [
    "Project name *",
    "Nombre del proyecto *"
  ],
  "Skriv inn prosjektnavn": [
    "Enter project name",
    "Introduzca el nombre del proyecto"
  ],
  "Jeg stoler på kilden til denne malen.": [
    "I trust the source of this template.",
    "Confío en el origen de esta plantilla."
  ],
  "Flytt arbeidsområde": [
    "Move workspace",
    "Mover espacio de trabajo"
  ],
  "Arbeidsområdet er kopiert. WSET starter på nytt.": [
    "The workspace has been copied. WSET is restarting.",
    "Se ha copiado el espacio de trabajo. WSET se reiniciará."
  ],
  "Kontroller integritet": [
    "Check integrity",
    "Comprobar integridad"
  ],
  "Kontroller tilgjengelig ny versjon.": [
    "Check for a new version.",
    "Compruebe si hay una nueva versión."
  ],
  "Kontrollerer GitHub Releases …": [
    "Checking GitHub Releases …",
    "Comprobando GitHub Releases …"
  ],
  "Du har nyeste publiserte versjon.": [
    "You have the latest released version.",
    "Tiene la última versión publicada."
  ],
  "Installerer og starter WSET på nytt …": [
    "Installing and restarting WSET …",
    "Instalando y reiniciando WSET …"
  ],
  "Oppdater WSET": [
    "Update WSET",
    "Actualizar WSET"
  ],
  "Kontrollerer modul og motor …": [
    "Checking module and engine …",
    "Comprobando módulo y motor …"
  ],
  "Laster modell i minnet …": [
    "Loading model into memory …",
    "Cargando el modelo en memoria …"
  ],
  "Starter modellnedlasting …": [
    "Starting model download …",
    "Iniciando descarga del modelo …"
  ],
  "Venter på lokal modell / oversettelse …": [
    "Waiting for local model / translation …",
    "Esperando el modelo local / la traducción …"
  ],
  "Verdiene er ikke like.": [
    "The values do not match.",
    "Los valores no coinciden."
  ],
  "Endre passord": [
    "Change password",
    "Cambiar contraseña"
  ],
  "Sikker nøkkellagring er ikke tilgjengelig.": [
    "Secure key storage is unavailable.",
    "El almacenamiento seguro de claves no está disponible."
  ],
  "Ingen oppføringer.": [
    "No entries.",
    "No hay entradas."
  ],
  "Oppføringen er lagret.": [
    "The entry has been saved.",
    "Se ha guardado la entrada."
  ],
  "Slette denne oppføringen permanent?": [
    "Permanently delete this entry?",
    "¿Eliminar esta entrada permanentemente?"
  ],
  "Bekreft sletting": [
    "Confirm deletion",
    "Confirmar eliminación"
  ],
  "↑ Oppdatering": [
    "↑ Update",
    "↑ Actualización"
  ],
  "Gjør om (Ctrl+Y)": [
    "Redo (Ctrl+Y)",
    "Rehacer (Ctrl+Y)"
  ],
  "WSET · PROSJEKTBIBLIOTEK": [
    "WSET · PROJECT LIBRARY",
    "WSET · BIBLIOTECA DE PROYECTOS"
  ],
  "Ingen nettsted er åpnet. Importer en redigerbar WSET-prosjektfil, åpne en eksisterende prosjektmappe eller bruk en lagret mal som utgangspunkt.": [
    "No website is open. Import an editable WSET project file, open an existing project folder or use a saved template as a starting point.",
    "No hay ningún sitio web abierto. Importe un archivo de proyecto WSET editable, abra una carpeta de proyecto existente o utilice una plantilla guardada como punto de partida."
  ],
  "Velg side → velg seksjon → endre innhold til høyre. Du kan også klikke direkte i forhåndsvisningen.": [
    "Select a page → select a section → edit content on the right. You can also click directly in the preview.",
    "Seleccione una página → seleccione una sección → edite el contenido a la derecha. También puede hacer clic directamente en la vista previa."
  ],
  "Søk i mediebiblioteket": [
    "Search media library",
    "Buscar en la biblioteca multimedia"
  ],
  "Bredde på sidetre": [
    "Page tree width",
    "Anchura del árbol de páginas"
  ],
  "Vis eller skjul sidetre (Ctrl+Shift+1)": [
    "Show or hide page tree (Ctrl+Shift+1)",
    "Mostrar u ocultar árbol de páginas (Ctrl+Shift+1)"
  ],
  "Vis eller skjul redigering (Ctrl+Shift+2)": [
    "Show or hide editor (Ctrl+Shift+2)",
    "Mostrar u ocultar editor (Ctrl+Shift+2)"
  ],
  "Forhåndsvis uten redigeringsmarkeringer": [
    "Preview without editing markers",
    "Vista previa sin marcas de edición"
  ],
  "Laster prosjektstatus …": [
    "Loading project status …",
    "Cargando estado del proyecto …"
  ],
  "Legg til": [
    "Add",
    "Añadir"
  ],
  "Filtrer oppgaver": [
    "Filter tasks",
    "Filtrar tareas"
  ],
  "Åpne modulbibliotek ›": [
    "Open module library ›",
    "Abrir biblioteca de módulos ›"
  ],
  "Krever oppfølging": [
    "Requires follow-up",
    "Requiere seguimiento"
  ],
  "Vis alle ›": [
    "View all ›",
    "Ver todo ›"
  ],
  "Åpne eiendommer": [
    "Open properties",
    "Abrir inmuebles"
  ],
  "Vis og rediger eiendomsregisteret": [
    "View and edit the property register",
    "Ver y editar el registro inmobiliario"
  ],
  "Gå til medier": [
    "Go to media",
    "Ir a multimedia"
  ],
  "Administrer bilder og videoer": [
    "Manage images and videos",
    "Gestionar imágenes y vídeos"
  ],
  "Administrer språk og tekster": [
    "Manage languages and texts",
    "Gestionar idiomas y textos"
  ],
  "Generer og publiser nettstedet": [
    "Generate and publish the website",
    "Generar y publicar el sitio web"
  ],
  "Filbehandling og tilkoblinger": [
    "File management and connections",
    "Gestión de archivos y conexiones"
  ],
  "Eiendomsdata og faktisk publisering på webhotellet bekreftes ikke av lokal prosjektvalidering. Eksport betyr at ZIP-filen er generert, ikke at nettstedet er publisert.": [
    "Local project validation does not verify property data or actual deployment on the web host. Export means the ZIP file was generated, not that the website was published.",
    "La validación local del proyecto no verifica los datos inmobiliarios ni la publicación real en el alojamiento web. Exportar significa que se ha generado el archivo ZIP, no que el sitio se haya publicado."
  ],
  "Vis pågående jobber": [
    "Show ongoing jobs",
    "Mostrar trabajos en curso"
  ],
  "Bredde på redigeringspanel": [
    "Editor panel width",
    "Anchura del panel de edición"
  ],
  "Lokalt nettsted · Eiendomsregister på server": [
    "Local website · Property register on server",
    "Sitio local · Registro inmobiliario en el servidor"
  ],
  "Viktige hendelser, endringer og systemvarsler.": [
    "Important events, changes and system notifications.",
    "Eventos importantes, cambios y avisos del sistema."
  ],
  "Aktivitetslogg": [
    "Activity log",
    "Registro de actividad"
  ],
  "Merk alle som lest": [
    "Mark all as read",
    "Marcar todo como leído"
  ],
  "Slett leste": [
    "Delete read notifications",
    "Eliminar notificaciones leídas"
  ],
  "Slett alle": [
    "Delete all",
    "Eliminar todo"
  ],
  "Lås opp redigeringsmodus": [
    "Unlock editing mode",
    "Desbloquear modo de edición"
  ],
  "Oppgi PIN-koden for å fortsette.": [
    "Enter the PIN to continue.",
    "Introduzca el PIN para continuar."
  ],
  "Låses automatisk etter 15 minutters inaktivitet.": [
    "Automatically locks after 15 minutes of inactivity.",
    "Se bloquea automáticamente tras 15 minutos de inactividad."
  ],
  "Kun WSET-programmet installeres på nytt. Nettsider, maler og moduler oppdateres ikke.": [
    "Only WSET is reinstalled. Websites, templates and modules are not updated.",
    "Solo se reinstala WSET. Los sitios web, plantillas y módulos no se actualizan."
  ],
  "Kun WSET-programmet oppdateres og startes på nytt. Arbeidsområdet, maler, moduler og publiserte nettsteder endres ikke av installasjonsprogrammet.": [
    "Only WSET is updated and restarted. The installer does not change the workspace, templates, modules or published websites.",
    "Solo se actualiza y reinicia WSET. El instalador no modifica el espacio de trabajo, las plantillas, los módulos ni los sitios publicados."
  ],
  "Oppdater nå": [
    "Update now",
    "Actualizar ahora"
  ],
  "Ikke lagre": [
    "Don't save",
    "No guardar"
  ],
  "En ny side arver designet fra den aktive nettsidemalen og starter uten innholdsseksjoner.": [
    "A new page inherits the design of the active website template and starts without content sections.",
    "Una página nueva hereda el diseño de la plantilla activa y comienza sin secciones de contenido."
  ],
  "Offentlig mappe på webhotellet": [
    "Public folder on web host",
    "Carpeta pública del alojamiento web"
  ],
  "Kontrollerer tilgjengelig modul …": [
    "Checking available module …",
    "Comprobando módulo disponible …"
  ],
  "Gå til Server Manager": [
    "Go to Server Manager",
    "Ir a Server Manager"
  ],
  "Overfør til server": [
    "Transfer to server",
    "Transferir al servidor"
  ],
  "Åpne Server Manager": [
    "Open Server Manager",
    "Abrir Server Manager"
  ],
  "Kontroller og overfør": [
    "Check and transfer",
    "Comprobar y transferir"
  ],
  "Hvor skal bildet byttes?": [
    "Where should the image be replaced?",
    "¿Dónde se debe sustituir la imagen?"
  ],
  "Velg nytt bilde fra": [
    "Choose a new image from",
    "Seleccionar una nueva imagen desde"
  ],
  "Last opp en ny bildefil": [
    "Upload a new image file",
    "Subir un nuevo archivo de imagen"
  ],
  "Søk etter bilde …": [
    "Search for image …",
    "Buscar imagen …"
  ],
  "Originalbildet beholdes. Endringen kan angres.": [
    "The original image is preserved. The change can be undone.",
    "Se conserva la imagen original. El cambio se puede deshacer."
  ],
  "Velg bildefil": [
    "Choose image file",
    "Seleccionar archivo de imagen"
  ],
  "Maler leses automatisk fra arbeidsområdets malmappe. Opprett et selvstendig nettsted fra en mal.": [
    "Templates are read automatically from the workspace template folder. Create an independent website from a template.",
    "Las plantillas se leen automáticamente de la carpeta de plantillas del espacio de trabajo. Cree un sitio web independiente a partir de una plantilla."
  ],
  "Oppdater liste": [
    "Refresh list",
    "Actualizar lista"
  ],
  "Én hovedmappe for alle WSET-prosjekter, maler, moduler og lokale data.": [
    "One main folder for all WSET projects, templates, modules and local data.",
    "Una carpeta principal para todos los proyectos, plantillas, módulos y datos locales de WSET."
  ],
  "Alle undermapper følger hovedmappen. Ved flytting kopieres og kontrolleres data før WSET starter på nytt. Originalene beholdes.": [
    "All subfolders follow the main folder. When moving, data is copied and verified before WSET restarts. Originals are preserved.",
    "Todas las subcarpetas siguen a la carpeta principal. Al moverla, los datos se copian y verifican antes de reiniciar WSET. Se conservan los originales."
  ],
  "Innstillinger": [
    "Settings",
    "Configuración"
  ],
  "Velg kategori": [
    "Choose category",
    "Elegir categoría"
  ],
  "Oversettelsesmotor": [
    "Translation engine",
    "Motor de traducción"
  ],
  "Uten tidsgrense": [
    "No time limit",
    "Sin límite de tiempo"
  ],
  "Prøv alternativ maskinvare ved modellfeil": [
    "Try alternative hardware if the model fails",
    "Probar hardware alternativo si falla el modelo"
  ],
  "Forhåndslast ved oppstart av WSET": [
    "Preload on WSET startup",
    "Precargar al iniciar WSET"
  ],
  "Gjenbruk identiske oversettelser i denne økten": [
    "Reuse identical translations in this session",
    "Reutilizar traducciones idénticas en esta sesión"
  ],
  "Last modell i minnet": [
    "Load model into memory",
    "Cargar modelo en memoria"
  ],
  "Avbryt nedlasting": [
    "Cancel download",
    "Cancelar descarga"
  ],
  "Kontroller status": [
    "Check status",
    "Comprobar estado"
  ],
  "Last ned modell": [
    "Download model",
    "Descargar modelo"
  ],
  "Modellen installeres én gang per PC. Teksten oversettes lokalt, uten API-nøkkel. Ingen modellfiler eller motorinnstillinger eksporteres.": [
    "The model is installed once per PC. Text is translated locally without an API key. No model files or engine settings are exported.",
    "El modelo se instala una vez por ordenador. El texto se traduce localmente, sin clave API. No se exportan archivos del modelo ni ajustes del motor."
  ],
  "Test og diagnostikk": [
    "Test and diagnostics",
    "Pruebas y diagnóstico"
  ],
  "Test oversettelse": [
    "Test translation",
    "Probar traducción"
  ],
  "Fra": [
    "From",
    "Desde"
  ],
  "Til": [
    "To",
    "Hasta"
  ],
  "Endre": [
    "Edit",
    "Modificar"
  ],
  "Sikker administrasjon av passord og tilgangsnøkler": [
    "Secure management of passwords and access keys",
    "Gestión segura de contraseñas y claves de acceso"
  ],
  "Beskyttet med separat PIN-kode": [
    "Protected by a separate PIN",
    "Protegido con un PIN independiente"
  ],
  "Lås opp": [
    "Unlock",
    "Desbloquear"
  ],
  "Lagre": [
    "Save",
    "Guardar"
  ],
  "Slett": [
    "Delete",
    "Eliminar"
  ],
  "Søk i passord og nøkler": [
    "Search passwords and keys",
    "Buscar contraseñas y claves"
  ],
  "+ Ny oppføring": [
    "+ New entry",
    "+ Nueva entrada"
  ],
  "Endre PIN": [
    "Change PIN",
    "Cambiar PIN"
  ],
  "Lås": [
    "Lock",
    "Bloquear"
  ],
  "Gjeldende PIN-kode": [
    "Current PIN",
    "PIN actual"
  ],
  "Kryptert sikkerhetskopi": [
    "Encrypted backup",
    "Copia de seguridad cifrada"
  ],
  "Bruk en egen kode på minst 12 tegn for å kunne gjenopprette sikkerhetskopien på en annen PC. Oppbevar koden separat.": [
    "Use a separate code of at least 12 characters to restore the backup on another PC. Keep the code separately.",
    "Utilice un código independiente de al menos 12 caracteres para restaurar la copia en otro ordenador. Guarde el código por separado."
  ],
  "Kode for sikkerhetskopi": [
    "Backup code",
    "Código de copia de seguridad"
  ],
  "Kode for sikkerhetskopien": [
    "Backup code",
    "Código de la copia de seguridad"
  ],
  "Velg fil": [
    "Choose file",
    "Seleccionar archivo"
  ],
  "Navn": [
    "Name",
    "Nombre"
  ],
  "Velg en oppføring eller opprett en ny.": [
    "Select an entry or create a new one.",
    "Seleccione una entrada o cree una nueva."
  ],
  "API-nøkler": [
    "API keys",
    "Claves API"
  ],
  "Egne oppføringer": [
    "Custom entries",
    "Entradas propias"
  ],
  "Vis": [
    "Show",
    "Mostrar"
  ],
  "ⓘ Hvelvet låses automatisk etter 15 minutters inaktivitet. Tilknyttede WSET-passord vises for aktivt prosjekt; egne oppføringer er globale.": [
    "ⓘ The vault locks automatically after 15 minutes of inactivity. Linked WSET passwords are displayed for the active project; custom entries are global.",
    "ⓘ La caja se bloquea automáticamente tras 15 minutos de inactividad. Las contraseñas WSET vinculadas se muestran para el proyecto activo; las entradas propias son globales."
  ],
  "Footer endres ikke.": [
    "The footer is unchanged.",
    "El pie de página no cambia."
  ],
  "Footer på alle sider. Header endres ikke.": [
    "Footer on all pages. The header is unchanged.",
    "Pie de página en todas las páginas. La cabecera no cambia."
  ],
  "Ingen videoer i denne visningen. Velg Importer video for å legge til en fil.": [
    "No videos in this view. Choose Import video to add a file.",
    "No hay vídeos en esta vista. Seleccione Importar vídeo para añadir un archivo."
  ],
  "Behandlet / ikke lenger aktiv": [
    "Processed / no longer active",
    "Procesado / ya no activo"
  ],
  "Ingen varsler.": [
    "No notifications.",
    "No hay avisos."
  ],
  "Ingen registrert aktivitet.": [
    "No recorded activity.",
    "No hay actividad registrada."
  ],
  "Slett varsel": [
    "Delete notification",
    "Eliminar aviso"
  ],
  "Ingen registrert boligaktivitet tilgjengelig.": [
    "No recorded property activity available.",
    "No hay actividad inmobiliaria registrada disponible."
  ],
  "Registrert boligaktivitet per dag": [
    "Recorded property activity per day",
    "Actividad inmobiliaria registrada por día"
  ],
  "Registrerte handlinger i WSET, inkludert lokale arbeidsendringer. Serveraktivitet utenfor WSET er ikke inkludert.": [
    "Recorded actions in WSET, including local working changes. Server activity outside WSET is not included.",
    "Acciones registradas en WSET, incluidos cambios de trabajo locales. No se incluye la actividad del servidor fuera de WSET."
  ],
  "Henter prosjekter …": [
    "Retrieving projects …",
    "Obteniendo proyectos …"
  ],
  "Mine prosjekter …": [
    "My projects …",
    "Mis proyectos …"
  ],
  "Ingen moduler importert.": [
    "No modules imported.",
    "No se han importado módulos."
  ],
  "Ingen avvik funnet i de tilgjengelige lokale kontrollene.": [
    "No discrepancies found in the available local checks.",
    "No se han detectado discrepancias en las comprobaciones locales disponibles."
  ],
  "Skjul detaljer": [
    "Hide details",
    "Ocultar detalles"
  ],
  "Laster kontrollpunkter …": [
    "Loading checkpoints …",
    "Cargando puntos de control …"
  ],
  "Ingen aktive språk.": [
    "No active languages.",
    "No hay idiomas activos."
  ],
  "Kontrollpunktene kunne ikke hentes.": [
    "Could not retrieve checkpoints.",
    "No se han podido obtener los puntos de control."
  ],
  "Ingen bilder samsvarer med søket.": [
    "No images match the search.",
    "No hay imágenes que coincidan con la búsqueda."
  ],
  "+ Hent eksempelansatte fra malen": [
    "+ Retrieve sample employees from template",
    "+ Obtener empleados de ejemplo de la plantilla"
  ],
  "INGEN ANSATTPROFIL ER OPPRETTET": [
    "NO EMPLOYEE PROFILE CREATED",
    "NO SE HA CREADO NINGÚN PERFIL DE EMPLEADO"
  ],
  "Ingen ansattprofil er opprettet ennå. Opprett en ansattprofil, legg inn kontaktinformasjon og språk, og velg et portrett.": [
    "No employee profile has been created yet. Create a profile, enter contact information and languages, and select a portrait.",
    "Aún no se ha creado ningún perfil de empleado. Cree un perfil, introduzca la información de contacto y los idiomas, y seleccione un retrato."
  ],
  "Illustrasjonsbilde for personell på forsiden": [
    "Staff illustration on the home page",
    "Imagen ilustrativa del personal en la portada"
  ],
  "Dette er det store bildet i Team-seksjonen på forsiden. Det er ikke et portrett knyttet til en ansatt.": [
    "This is the large image in the Team section on the home page. It is not a portrait associated with an employee.",
    "Esta es la imagen grande de la sección Equipo en la portada. No es un retrato asociado a un empleado."
  ],
  "VIDEO OG BEVEGELSE": [
    "VIDEO AND MOTION",
    "VÍDEO Y MOVIMIENTO"
  ],
  "Velg eller last opp et bilde direkte her. Dette er portrettet som vises på ansattkortet på Om oss-siden, ikke illustrasjonen på forsiden.": [
    "Select or upload an image directly here. This is the portrait on the employee card on the About us page, not the illustration on the home page.",
    "Seleccione o suba una imagen aquí. Es el retrato de la tarjeta del empleado en la página Sobre nosotros, no la ilustración de la portada."
  ],
  "Søk etter medier …": [
    "Search media …",
    "Buscar contenido multimedia …"
  ],
  "Ingen medier i denne visningen.": [
    "No media in this view.",
    "No hay contenido multimedia en esta vista."
  ],
  "Organiser eksisterende møbelmedier uten å slette eldre filer": [
    "Organize existing furniture media without deleting older files",
    "Organizar contenido multimedia de mobiliario sin eliminar archivos antiguos"
  ],
  "Fjern fra mediebiblioteket": [
    "Remove from media library",
    "Quitar de la biblioteca multimedia"
  ],
  "Størrelse": [
    "Size",
    "Tamaño"
  ],
  "Oppløsning": [
    "Resolution",
    "Resolución"
  ],
  "Brukes på": [
    "Used on",
    "Utilizado en"
  ],
  "Ingen registrert bruk": [
    "No recorded use",
    "No hay uso registrado"
  ],
  "Åpne i redigering": [
    "Open in editor",
    "Abrir en el editor"
  ],
  "Oppdater utsnitt": [
    "Update crop",
    "Actualizar recorte"
  ],
  "Krever et bilde – bruk Bytt bilde": [
    "Requires an image – use Replace image",
    "Requiere una imagen – utilice Sustituir imagen"
  ],
  "Ingen kompatible bilder.": [
    "No compatible images.",
    "No hay imágenes compatibles."
  ],
  "Kontrollerer modulbibliotek …": [
    "Checking module library …",
    "Comprobando biblioteca de módulos …"
  ],
  "Åpne i Medier": [
    "Open in Media",
    "Abrir en Multimedia"
  ],
  "Logoplasseringene er uavhengige og gjelder hele nettstedet. Logoene vises uten beskjæring.": [
    "Logo placements are independent and apply across the website. Logos are displayed without cropping.",
    "Las ubicaciones del logotipo son independientes y se aplican a todo el sitio. Los logotipos se muestran sin recorte."
  ],
  "Nettstedsspråk": [
    "Website language",
    "Idioma del sitio web"
  ],
  "Dokumenter med tom tittel eller tom tekst vises ikke. Kontroller juridiske tekster og oversettelser før publisering. Kontaktskjemaets personvernlenke administreres fortsatt under Kontaktskjema.": [
    "Documents with an empty title or text are not displayed. Check legal texts and translations before publishing. The contact form privacy link is still managed under Contact form.",
    "No se muestran documentos con título o texto vacío. Revise los textos legales y las traducciones antes de publicar. El enlace de privacidad del formulario de contacto se sigue gestionando en Formulario de contacto."
  ],
  "Skjul tilleggsinformasjon for å fjerne hele mal- og demoteksten i alle språk. Tomt tekstfelt skjuler den valgte teksten på dette språket.": [
    "Hide additional information to remove all template and demo text in every language. An empty text field hides the selected text in this language.",
    "Oculte la información adicional para quitar todo el texto de plantilla y demostración en todos los idiomas. Un campo vacío oculta el texto seleccionado en este idioma."
  ],
  "Bruk SMTP fra valgfritt webhotell eller e-postleverandør. Innstillingene lagres per nettsted, mens passordet krypteres lokalt og er aldri en del av prosjekt-ZIP eller offentlig nettside.": [
    "Use SMTP from any web host or email provider. Settings are saved per website, while the password is encrypted locally and is never included in the project ZIP or public website.",
    "Utilice SMTP de cualquier alojamiento web o proveedor de correo. La configuración se guarda por sitio, mientras que la contraseña se cifra localmente y nunca forma parte del ZIP del proyecto ni del sitio público."
  ],
  "Kontrollerer lokal kryptert lagring …": [
    "Checking local encrypted storage …",
    "Comprobando almacenamiento cifrado local …"
  ],
  "Lagre passord sikkert": [
    "Save password securely",
    "Guardar contraseña de forma segura"
  ],
  "Fjern lagret passord": [
    "Remove saved password",
    "Quitar contraseña guardada"
  ],
  "Test fra nettsiden er en ekte innsending. Bekreft mottak i innboksen. En lokal SMTP-test bekrefter ikke webhotellet.": [
    "A test from the website is a real submission. Confirm receipt in the inbox. A local SMTP test does not verify the web host.",
    "Una prueba desde el sitio web es un envío real. Confirme la recepción en la bandeja de entrada. Una prueba SMTP local no verifica el alojamiento web."
  ],
  "Send test fra nettsiden": [
    "Send test from website",
    "Enviar prueba desde el sitio web"
  ],
  "Koble til nettstedets SFTP/FTPS-profil under Server Manager først. Kun privat SMTP-konfigurasjon oppdateres; nettsiden må være publisert.": [
    "First connect to the website's SFTP/FTPS profile in Server Manager. Only the private SMTP configuration is updated; the website must be published.",
    "Conéctese primero al perfil SFTP/FTPS del sitio en Server Manager. Solo se actualiza la configuración SMTP privada; el sitio debe estar publicado."
  ],
  "Aktiv serverprofil": [
    "Active server profile",
    "Perfil de servidor activo"
  ],
  "Direkte publisering over SFTP/FTPS installerer konfigurasjonen sikkert i kontomappen utenfor webrot. Manuell ZIP-eksport tar aldri med passord. Malen må inneholde komplett PHPMailer-bibliotek. WSET kontrollerer dette før generering. Test det publiserte skjemaet etter installasjon. Kontroll av PHP-endepunktet er ikke en SMTP-test. OAuth/API-leverandører krever egen integrasjon.": [
    "Direct publication via SFTP/FTPS securely installs the configuration in the account folder outside the web root. Manual ZIP export never includes passwords. The template must contain the complete PHPMailer library. WSET checks this before generation. Test the published form after installation. Checking the PHP endpoint is not an SMTP test. OAuth/API providers require separate integration.",
    "La publicación directa por SFTP/FTPS instala la configuración de forma segura en la carpeta de la cuenta fuera de la raíz web. La exportación manual ZIP nunca incluye contraseñas. La plantilla debe contener la biblioteca PHPMailer completa. WSET lo comprueba antes de generar. Pruebe el formulario publicado tras la instalación. Comprobar el punto de acceso PHP no es una prueba SMTP. Los proveedores OAuth/API requieren una integración independiente."
  ],
  "Aktiver Website Security": [
    "Enable Website Security",
    "Activar Website Security"
  ],
  "Kontrollerer publiseringspakken ved Generer nettside. WSET eier cacheversjonering fra Security 1.7.0. Serverbeskyttelse installeres separat.": [
    "Checks the publication package when generating the website. WSET handles cache versioning from Security 1.7.0. Server protection is installed separately.",
    "Comprueba el paquete de publicación al generar el sitio. WSET gestiona las versiones de caché desde Security 1.7.0. La protección del servidor se instala por separado."
  ],
  "Installer eller reparer separat, også før første publisering. Sikkerhetsheadere og blokkering av sensitive filer kontrolleres via HTTPS. Signert policy kan inkludere HSTS og CSP i rapportmodus; rapportmodus håndhever ikke CSP. Deaktivering av modulen fjerner ikke installerte serverregler; bruk Tilbakefør.": [
    "Install or repair separately, including before the first publication. Security headers and sensitive-file blocking are checked via HTTPS. Signed policy may include HSTS and CSP in report-only mode; report-only does not enforce CSP. Disabling the module does not remove installed server rules; use Roll back.",
    "Instale o repare por separado, incluso antes de la primera publicación. Las cabeceras de seguridad y el bloqueo de archivos sensibles se comprueban por HTTPS. La política firmada puede incluir HSTS y CSP en modo de informe; este modo no aplica CSP. Desactivar el módulo no elimina las reglas instaladas del servidor; utilice Revertir."
  ],
  "Tilbakefør serverregler": [
    "Roll back server rules",
    "Revertir reglas del servidor"
  ],
  "Ikke kontrollert.": [
    "Not checked.",
    "No comprobado."
  ],
  "Siste lokale kontroll": [
    "Last local check",
    "Última comprobación local"
  ],
  "Publisert nettsted": [
    "Published website",
    "Sitio web publicado"
  ],
  "Kontroller publisert nettsted": [
    "Check published website",
    "Comprobar sitio web publicado"
  ],
  "Kontrollerer modul …": [
    "Checking module …",
    "Comprobando módulo …"
  ],
  "Aktiver Website Analytics": [
    "Enable Website Analytics",
    "Activar Website Analytics"
  ],
  "Eiendomsstatistikk": [
    "Property statistics",
    "Estadísticas inmobiliarias"
  ],
  "Aktiver eiendomsstatistikk": [
    "Enable property statistics",
    "Activar estadísticas inmobiliarias"
  ],
  "Krever Analytics v1.1.0. Generer og publiser på nytt for å aktivere.": [
    "Requires Analytics v1.1.0. Generate and publish again to enable.",
    "Requiere Analytics v1.1.0. Genere y publique de nuevo para activar."
  ],
  "Aktiver AI-analyse": [
    "Enable AI analytics",
    "Activar análisis de IA"
  ],
  "Krever Analytics v1.2.0 og aktiv Smart Assistant. Generer og publiser på nytt.": [
    "Requires Analytics v1.2.0 and an active Smart Assistant. Generate and publish again.",
    "Requiere Analytics v1.2.0 y Smart Assistant activo. Genere y publique de nuevo."
  ],
  "Henvendelser og engasjement": [
    "Enquiries and engagement",
    "Consultas e interacción"
  ],
  "Aktiver henvendelser": [
    "Enable enquiries",
    "Activar consultas"
  ],
  "Krever Analytics v1.3.0. Generer og publiser på nytt.": [
    "Requires Analytics v1.3.0. Generate and publish again.",
    "Requiere Analytics v1.3.0. Genere y publique de nuevo."
  ],
  "Møbler & interiør – statistikk": [
    "Furniture & interiors – statistics",
    "Mobiliario e interiores – estadísticas"
  ],
  "Aktiver møbelstatistikk": [
    "Enable furniture statistics",
    "Activar estadísticas de mobiliario"
  ],
  "Krever Website Analytics med støtte for møbelstatistikk. Sporer katalog, pakkevisninger, karusellklikk og klikk på tilbudsknappen etter samtykke.": [
    "Requires Website Analytics with furniture statistics support. Tracks the catalogue, package views, carousel clicks and offer button clicks after consent.",
    "Requiere Website Analytics compatible con estadísticas de mobiliario. Registra el catálogo, las vistas de paquetes, los clics del carrusel y del botón de oferta tras el consentimiento."
  ],
  "Kontrollerer serverstatus …": [
    "Checking server status …",
    "Comprobando estado del servidor …"
  ],
  "Serveroppsett og gjenoppretting": [
    "Server setup and recovery",
    "Configuración y recuperación del servidor"
  ],
  "Installer og etabler tilkobling / reparer": [
    "Install and connect / repair",
    "Instalar y conectar / reparar"
  ],
  "Opprett ny Analytics-installasjon": ["Create new Analytics installation","Crear una nueva instalación de Analytics"],
  "Ny Analytics-installasjon krever manuell godkjenning.": ["A new Analytics installation requires manual approval.","Una nueva instalación de Analytics requiere aprobación manual."],
  "Velg et ikon fra den aktive malen.": ["Choose an icon from the active template.","Elige un icono de la plantilla activa."],
  "Ikon": ["Icon","Icono"],
  "Velg ikon": ["Choose icon","Elegir icono"],
  "Koble til eksisterende Analytics": [
    "Connect to existing Analytics",
    "Conectar a Analytics existente"
  ],
  "Kontroller servertilkobling": [
    "Check server connection",
    "Comprobar conexión al servidor"
  ],
  "Installer eller reparer Analytics separat før eller etter nettstedspublisering. Kun nye eller endrede Analytics-filer og nødvendig privat konfigurasjon overføres. SQLite initialiseres via HTTPS. Eksisterende database beholdes. Etter PC-bytte eller tapt lesenøkkel: velg Koble til eksisterende Analytics for å gjenopprette rapporttilgang uten å publisere nettsiden. Ved manuell ZIP-publisering kan privat konfigurasjon fortsatt lagres under Avanserte innstillinger etter generering. Ved sentral samtykkeprovider er innsamling blokkert inntil gyldig samtykke på publisert nettsted. Gjennomgå samtykke og personvernerklæring før produksjon.": [
    "Install or repair Analytics separately before or after website publication. Only new or modified Analytics files and the required private configuration are transferred. SQLite is initialized via HTTPS. The existing database is preserved. After changing PCs or losing the read key, choose Connect to existing Analytics to restore report access without publishing the website. For manual ZIP publication, private configuration can still be saved under Advanced settings after generation. With a central consent provider, collection is blocked until valid consent on the published website. Review consent and the privacy policy before production.",
    "Instale o repare Analytics por separado antes o después de publicar el sitio. Solo se transfieren los archivos de Analytics nuevos o modificados y la configuración privada necesaria. SQLite se inicializa por HTTPS. Se conserva la base de datos existente. Tras cambiar de ordenador o perder la clave de lectura, seleccione Conectar a Analytics existente para recuperar el acceso a informes sin publicar el sitio. En la publicación manual ZIP, la configuración privada puede guardarse en Configuración avanzada tras generar. Con un proveedor central de consentimiento, se bloquea la recopilación hasta que exista un consentimiento válido en el sitio publicado. Revise el consentimiento y la política de privacidad antes de producción."
  ],
  "Lagre privat serverkonfigurasjon": [
    "Save private server configuration",
    "Guardar configuración privada del servidor"
  ],
  "Aktiver på nettstedet": [
    "Enable on website",
    "Activar en el sitio web"
  ],
  "Velg en identitetsprofil for å konfigurere avatar, stil og samtaletekster.": [
    "Choose an identity profile to configure the avatar, style and conversation texts.",
    "Elija un perfil de identidad para configurar el avatar, el estilo y los textos de conversación."
  ],
  "Bruk {name} for assistentens navn. Tomme felt bruker reserveteksten.": [
    "Use {name} for the assistant's name. Empty fields use the fallback text.",
    "Utilice {name} para el nombre del asistente. Los campos vacíos utilizan el texto alternativo."
  ],
  "Oversett manglende assistenttekster": [
    "Translate missing assistant texts",
    "Traducir textos del asistente faltantes"
  ],
  "Lokal illustrasjon, ingen live API-kall.": [
    "Local illustration, no live API calls.",
    "Ilustración local, sin llamadas a la API en directo."
  ],
  "Forhåndsvisning": [
    "Preview",
    "Vista previa"
  ],
  "Velg serverprofil": [
    "Choose server profile",
    "Seleccionar perfil de servidor"
  ],
  "Vis oversettelser": [
    "Show translations",
    "Mostrar traducciones"
  ],
  "Filtrer oversettelser": [
    "Filter translations",
    "Filtrar traducciones"
  ],
  "Meglere på boligannonser": [
    "Agents on property listings",
    "Agentes en los anuncios inmobiliarios"
  ],
  "Velg medarbeidere i ønsket rekkefølge. Valget gjelder alle boligannonser. Ingen valgte viser bedriftens kontaktinformasjon.": [
    "Select employees in the desired order. The selection applies to all property listings. With none selected, company contact information is displayed.",
    "Seleccione empleados en el orden deseado. La selección se aplica a todos los anuncios inmobiliarios. Si no se selecciona ninguno, se muestran los datos de contacto de la empresa."
  ],
  "Automatisk valg (første synlige medarbeider).": [
    "Automatic selection (first visible employee).",
    "Selección automática (primer empleado visible)."
  ],
  "Ingen synlige medarbeidere. Opprett eller aktiver dem under Ansatte.": [
    "No visible employees. Create or enable them under Staff.",
    "No hay empleados visibles. Créalos o actívalos en Personal."
  ],
  "Ingen prosjekt valgt": [
    "No project selected",
    "Ningún proyecto seleccionado"
  ],
  "Velg et prosjekt for å starte arbeidet.": [
    "Choose a project to start working.",
    "Seleccione un proyecto para empezar a trabajar."
  ],
  "Publiser": [
    "Publish",
    "Publicar"
  ],
  "Åpne et nettsted under Mine prosjekter for å se statistikk.": [
    "Open a website under My projects to view statistics.",
    "Abra un sitio en Mis proyectos para ver las estadísticas."
  ],
  "Website Analytics er ikke aktivert for dette nettstedet.": [
    "Website Analytics is not enabled for this website.",
    "Website Analytics no está activado para este sitio."
  ],
  "Åpne innstillinger": [
    "Open settings",
    "Abrir configuración"
  ],
  "Oppdater prosjektregister": [
    "Refresh project register",
    "Actualizar registro de proyectos"
  ],
  "Åpne": [
    "Open",
    "Abrir"
  ],
  "Ingen prosjekter.": [
    "No projects.",
    "No hay proyectos."
  ],
  "Navn på ansatt": [
    "Employee name",
    "Nombre del empleado"
  ],
  "Oversett manglende felt og utdaterte automatiske oversettelser": [
    "Translate missing fields and outdated automatic translations",
    "Traducir campos faltantes y traducciones automáticas desactualizadas"
  ],
  "Tekstfelt": [
    "Text field",
    "Campo de texto"
  ],
  "Ingen originaltekst": [
    "No source text",
    "No hay texto original"
  ],
  "Lagret tekst avviker fra registrert oversettelse": [
    "Saved text differs from the registered translation",
    "El texto guardado difiere de la traducción registrada"
  ],
  "Skriv én fasilitet som vanlig tekst.": [
    "Enter one amenity as plain text.",
    "Introduzca una prestación en texto sin formato."
  ],
  "Fasiliteten er allerede lagt til.": [
    "The amenity has already been added.",
    "La prestación ya se ha añadido."
  ],
  "Arbeider i bakgrunnen": [
    "Working in the background",
    "Trabajando en segundo plano"
  ],
  "Avslutter WSET …": [
    "Closing WSET …",
    "Cerrando WSET …"
  ],
  "Fullfører programavslutning …": [
    "Finishing application shutdown …",
    "Finalizando el cierre de la aplicación …"
  ],
  "Ingen aktive operasjoner.": [
    "No active operations.",
    "No hay operaciones activas."
  ],
  "Må fullføres sikkert": [
    "Must finish safely",
    "Debe finalizar de forma segura"
  ],
  "Ingen ny fremdriftsrapport på": [
    "No new progress report for",
    "Sin nuevo informe de progreso durante"
  ],
  "Under utvikling": [
    "Under development",
    "En desarrollo"
  ],
  "Til godkjenning": [
    "For approval",
    "Pendiente de aprobación"
  ],
  "Under vedlikehold": [
    "Under maintenance",
    "En mantenimiento"
  ],
  "Ikke forespurt": [
    "Not requested",
    "No solicitado"
  ],
  "Avventer godkjenning": [
    "Awaiting approval",
    "Pendiente de aprobación"
  ],
  "Endringer ønsket": [
    "Changes requested",
    "Cambios solicitados"
  ],
  "Ikke nødvendig": [
    "Not required",
    "No necesario"
  ],
  "Bilder og medier": [
    "Images and media",
    "Imágenes y contenido multimedia"
  ],
  "Juridisk innhold": [
    "Legal content",
    "Contenido legal"
  ],
  "Prosjektet er endret.": [
    "The project has changed.",
    "El proyecto ha cambiado."
  ],
  "Skriv en oppgavetittel.": [
    "Enter a task title.",
    "Introduzca un título para la tarea."
  ],
  "Oppgaven finnes ikke lenger.": [
    "The task no longer exists.",
    "La tarea ya no existe."
  ],
  "Vil du slette denne oppgaven og tilhørende deloppgaver?": [
    "Delete this task and its subtasks?",
    "¿Eliminar esta tarea y sus subtareas?"
  ],
  "Maks 50 deloppgaver per oppgave.": [
    "Maximum 50 subtasks per task.",
    "Máximo 50 subtareas por tarea."
  ],
  "Sist redigert": [
    "Last edited",
    "Última edición"
  ],
  "Prosjektet er lagret lokalt": [
    "The project is saved locally",
    "El proyecto está guardado localmente"
  ],
  "Manglende oversettelse": [
    "Missing translation",
    "Traducción faltante"
  ]
});
 // APP-WP02: application-owned property, furniture, rental and editor labels.
 Object.assign(messages,{
  "Annonsen vises etter publisering.": ["The listing will be visible after publishing.","El anuncio será visible tras la publicación."],
  "Annonsen skjules etter publisering.": ["The listing will be hidden after publishing.","El anuncio se ocultará tras la publicación."],
  "Nyhet": ["New","Novedad"],
  "Eksklusiv": ["Exclusive","Exclusiva"],
  "Anbefalt": ["Recommended","Recomendado"],
  "Redusert pris": ["Reduced price","Precio reducido"],
  "Merker": [
    "Labels",
    "Etiquetas"
  ],
  "Vis annonsen på nettstedet": [
    "Show listing on website",
    "Mostrar anuncio en el sitio web"
  ],
  "Legg til fasilitet …": [
    "Add amenity …",
    "Añadir servicio …"
  ],
  "Dra i håndtaket eller bruk pilene for å endre rekkefølgen. Første foto er hovedbildet. Bilder i kladden lagres på serveren og er ikke publisert.": [
    "Drag the handle or use the arrows to change the order. The first photo is the main image. Draft images are stored on the server and are not published.",
    "Arrastre el control o use las flechas para cambiar el orden. La primera foto es la imagen principal. Las imágenes del borrador se guardan en el servidor y no están publicadas."
  ],
  "Dra for å endre bilderekkefølge": [
    "Drag to reorder images",
    "Arrastre para reordenar las imágenes"
  ],
  "Dra for å endre bilderekkefølge. Bruk pilknappene med tastatur.": [
    "Drag to reorder images. Use the arrow buttons with the keyboard.",
    "Arrastre para reordenar las imágenes. Use los botones de flecha con el teclado."
  ],
  "Flytt tilbake": [
    "Move back",
    "Mover atrás"
  ],
  "Ingen boligbilder. Legg til foto eller plantegninger fra PC-en.": [
    "No property images. Add photos or floor plans from your PC.",
    "No hay imágenes de la vivienda. Añada fotos o planos desde su PC."
  ],
  "Forhåndsvis annonse": [
    "Preview listing",
    "Vista previa del anuncio"
  ],
  "Tilbake til redigering": [
    "Back to editing",
    "Volver a la edición"
  ],
  "Lokal annonsevisning – ikke en kontroll av publisert nettside.": [
    "Local listing preview – not a check of the published website.",
    "Vista local del anuncio; no verifica el sitio web publicado."
  ],
  "Søk etter adresse eller sted": [
    "Search for address or place",
    "Buscar dirección o lugar"
  ],
  "Klikk i kartet eller flytt nålen for å hente nærmeste adresse. Kart og adresseoppslag krever internett.": [
    "Click the map or move the pin to find the nearest address. Maps and address lookup require internet access.",
    "Haga clic en el mapa o mueva el marcador para buscar la dirección más cercana. El mapa y la búsqueda requieren internet."
  ],
  "Velg boligposisjon": [
    "Select property location",
    "Seleccionar ubicación de la vivienda"
  ],
  "Kartet er utilgjengelig. Registrer adressen og koordinatene manuelt.": [
    "The map is unavailable. Enter the address and coordinates manually.",
    "El mapa no está disponible. Introduzca la dirección y las coordenadas manualmente."
  ],
  "Adresseoppslag i Spania · © Instituto Geográfico Nacional – CartoCiudad. Adresse eller koordinater sendes ved søk eller kartvalg.": [
    "Address lookup in Spain · © Instituto Geográfico Nacional – CartoCiudad. Address or coordinates are sent when searching or selecting on the map.",
    "Búsqueda de direcciones en España · © Instituto Geográfico Nacional – CartoCiudad. La dirección o las coordenadas se envían al buscar o seleccionar en el mapa."
  ],
  "Trekk tilbake": [
    "Withdraw",
    "Retirar"
  ],
  "Ingen hovedbilde": [
    "No main image",
    "Sin imagen principal"
  ],
  "Neste bilde": [
    "Next image",
    "Siguiente imagen"
  ],
  "Ingen boligbilder": [
    "No property images",
    "Sin imágenes de la vivienda"
  ],
  "Utilgjengelig megler – standard på nettstedet": [
    "Unavailable agent – website default",
    "Agente no disponible; opción predeterminada del sitio"
  ],
  "Visning på nettstedet krever at aktiv MAL støtter meglertildeling.": [
    "Display on the website requires the active template to support agent assignment.",
    "La visualización en el sitio requiere que la plantilla activa admita la asignación de agentes."
  ],
  "Individuelt meglervalg er ikke tilgjengelig for denne boligen eller tjenesteversjonen.": [
    "Individual agent selection is unavailable for this property or service version.",
    "La selección individual de agentes no está disponible para esta vivienda o versión del servicio."
  ],
  "Administrer bilder og plantegninger": [
    "Manage images and floor plans",
    "Gestionar imágenes y planos"
  ],
  "Endringer i bilderekkefølge, bildetype og fjerning lagres med utkastet. Ved opplasting lagres utkastet først, som tidligere.": [
    "Changes to image order, type and removal are saved with the draft. Uploading saves the draft first, as before.",
    "Los cambios de orden, tipo y eliminación de imágenes se guardan con el borrador. Al subir imágenes, se guarda primero el borrador, como antes."
  ],
  "Boliginformasjon": [
    "Property information",
    "Información de la vivienda"
  ],
  "Om boligen": [
    "About the property",
    "Sobre la vivienda"
  ],
  "Trekk tilbake lokal klargjøring": [
    "Withdraw local preparation",
    "Retirar preparación local"
  ],
  "Velg siden": [
    "Select page",
    "Seleccionar página"
  ],
  "Henter utkast fra server …": [
    "Loading drafts from server …",
    "Cargando borradores del servidor …"
  ],
  "Rediger annonse": [
    "Edit listing",
    "Editar anuncio"
  ],
  "Administrativ visning av lagret kildegrunnlag. Offentlig salgsannonse påvirkes ikke.": [
    "Administrative view of saved source data. The public sales listing is unaffected.",
    "Vista administrativa de los datos de origen guardados. No afecta al anuncio público de venta."
  ],
  "Originale leverandørdata er ikke tilgjengelige for denne oppføringen.": [
    "Original supplier data is unavailable for this record.",
    "Los datos originales del proveedor no están disponibles para este registro."
  ],
  "Originale kildefelter (lagret struktur)": [
    "Original source fields (saved structure)",
    "Campos originales (estructura guardada)"
  ],
  "Rediger prosjekttilknytning": [
    "Edit project association",
    "Editar vinculación al proyecto"
  ],
  "Ingen beskrivelser i XML-filen.": [
    "No descriptions in the XML file.",
    "No hay descripciones en el archivo XML."
  ],
  "Rediger bolig": [
    "Edit property",
    "Editar vivienda"
  ],
  "Flere eiendomsopplysninger": [
    "More property information",
    "Más información de la vivienda"
  ],
  "Mer ▾": [
    "More ▾",
    "Más ▾"
  ],
  "Areal og rom": [
    "Area and rooms",
    "Superficie y habitaciones"
  ],
  "Salgsstatus og synlighet": [
    "Sales status and visibility",
    "Estado de venta y visibilidad"
  ],
  "Viser godkjente serverbilder. Ingen bilder endres ved lagring i denne visningen.": [
    "Showing approved server images. Saving in this view does not change images.",
    "Se muestran imágenes aprobadas del servidor. Guardar en esta vista no modifica imágenes."
  ],
  "Lukk prosjektdetaljer": [
    "Close project details",
    "Cerrar detalles del proyecto"
  ],
  "Slett prosjekt": [
    "Delete project",
    "Eliminar proyecto"
  ],
  "Antall oppføringer er ikke nødvendigvis antall fysiske boenheter.": [
    "The number of records is not necessarily the number of physical units.",
    "El número de registros no equivale necesariamente al número de viviendas físicas."
  ],
  "Felles beskrivelse": [
    "Shared description",
    "Descripción común"
  ],
  "Felles prosjektbilder": [
    "Shared project images",
    "Imágenes comunes del proyecto"
  ],
  "Velg egne prosjektbilder eller bilder fra prosjektets synlige boliger. Første valgte bilde i listen blir hovedbildet.": [
    "Choose project images or images from visible properties in the project. The first selected image becomes the main image.",
    "Seleccione imágenes del proyecto o de sus viviendas visibles. La primera imagen seleccionada será la principal."
  ],
  "Rediger prosjekt": [
    "Edit project",
    "Editar proyecto"
  ],
  "Last opp prosjektbilder": [
    "Upload project images",
    "Subir imágenes del proyecto"
  ],
  "Henter eiendommer direkte fra server …": [
    "Loading properties directly from server …",
    "Cargando propiedades directamente del servidor …"
  ],
  "Søk referanse, sted, prosjekt eller boligtype": [
    "Search reference, location, project or property type",
    "Buscar referencia, ubicación, proyecto o tipo de vivienda"
  ],
  "Velg bolig": [
    "Select property",
    "Seleccionar vivienda"
  ],
  "Vis oppføringer": [
    "Show records",
    "Mostrar registros"
  ],
  "Kunne ikke hente eiendommer": [
    "Could not load properties",
    "No se pudieron cargar las propiedades"
  ],
  "Eiendom / prosjekt": [
    "Property / development",
    "Propiedad / promoción"
  ],
  "Overfør lokale boligprosjekter til server": [
    "Transfer local developments to server",
    "Transferir promociones locales al servidor"
  ],
  "Serverbasert eiendomsregister": [
    "Server-based property register",
    "Registro inmobiliario en servidor"
  ],
  "Henter boligdetaljer …": [
    "Loading property details …",
    "Cargando detalles de la vivienda …"
  ],
  "Ingen bilder tilgjengelig.": [
    "No images available.",
    "No hay imágenes disponibles."
  ],
  "Norsk beskrivelse": [
    "Norwegian description",
    "Descripción en noruego"
  ],
  "Bolig i importkø": [
    "Property in import queue",
    "Vivienda en cola de importación"
  ],
  "Denne kilden kan ikke behandles før ny serverkontroll.": [
    "This source cannot be processed until the server is checked again.",
    "No se puede procesar esta fuente hasta realizar una nueva comprobación del servidor."
  ],
  "Publisering er sperret av leverandørens rettigheter eller tidligere publiseringssperre.": [
    "Publication is blocked by supplier rights or a previous publication restriction.",
    "La publicación está bloqueada por los derechos del proveedor o una restricción anterior."
  ],
  "Leverandørdata er eldre eller har uavklart format. Oppdatering er sperret.": [
    "Supplier data is older or its format is unresolved. Updating is blocked.",
    "Los datos del proveedor son anteriores o tienen un formato sin resolver. La actualización está bloqueada."
  ],
  "Leverandørdata er endret siden utkastet ble lagret. Kontroller før godkjenning.": [
    "Supplier data has changed since the draft was saved. Review before approval.",
    "Los datos del proveedor han cambiado desde que se guardó el borrador. Revise antes de aprobar."
  ],
  "Mulige duplikater i importkø": [
    "Possible duplicates in import queue",
    "Posibles duplicados en la cola de importación"
  ],
  "Avklar de andre oppføringene før godkjenning.": [
    "Resolve the other records before approval.",
    "Resuelva los demás registros antes de aprobar."
  ],
  "Mulige eksisterende boliger": [
    "Possible existing properties",
    "Posibles viviendas existentes"
  ],
  "Koble til eksisterende bolig": [
    "Link to existing property",
    "Vincular a una vivienda existente"
  ],
  "Bruk leverandørpris": [
    "Use supplier price",
    "Usar precio del proveedor"
  ],
  "Avvist i dette prosjektet. Ingen publisering.": [
    "Rejected in this project. Not published.",
    "Rechazado en este proyecto. Sin publicación."
  ],
  "Rediger beskrivelse": [
    "Edit description",
    "Editar descripción"
  ],
  "Lagre som utkast": [
    "Save as draft",
    "Guardar como borrador"
  ],
  "Søk i importkø": [
    "Search import queue",
    "Buscar en la cola de importación"
  ],
  "Alle leverandører": [
    "All suppliers",
    "Todos los proveedores"
  ],
  "Boligtype": [
    "Property type",
    "Tipo de vivienda"
  ],
  "Prøv igjen": [
    "Try again",
    "Reintentar"
  ],
  "Oppdaterer importkø …": [
    "Refreshing import queue …",
    "Actualizando la cola de importación …"
  ],
  "Neste ›": [
    "Next ›",
    "Siguiente ›"
  ],
  "Importkø": [
    "Import queue",
    "Cola de importación"
  ],
  "Åpne Server Manager → Databaser og tjenester for å konfigurere og kontrollere Property Service.": [
    "Open Server Manager → Databases and services to configure and check Property Service.",
    "Abra Server Manager → Bases de datos y servicios para configurar y comprobar Property Service."
  ],
  "Velg alle synlige boliger": [
    "Select all visible properties",
    "Seleccionar todas las viviendas visibles"
  ],
  "Sist gyldige data kan vises, men antall og nye handlinger er ikke bekreftet.": [
    "Last valid data may be shown, but counts and new actions are not confirmed.",
    "Pueden mostrarse los últimos datos válidos, pero los recuentos y las nuevas acciones no están confirmados."
  ],
  "Oppføringer": [
    "Records",
    "Registros"
  ],
  "Flere prosjektmedlemmer finnes på serveren. Medlemspaginering gjenstår i denne kandidaten.": [
    "More development members exist on the server. Pagination is not yet available in this candidate.",
    "Hay más viviendas de la promoción en el servidor. La paginación aún no está disponible en esta versión candidata."
  ],
  "Boligopplysninger": [
    "Property details",
    "Datos de la vivienda"
  ],
  "Privat mediefil – direkte visning gjenstår.": [
    "Private media file – direct display is not yet available.",
    "Archivo multimedia privado; visualización directa aún no disponible."
  ],
  "Ingen medier.": [
    "No media.",
    "Sin archivos multimedia."
  ],
  "Ingen beskrivelser.": [
    "No descriptions.",
    "Sin descripciones."
  ],
  "Boligdetaljer": [
    "Property details",
    "Detalles de la vivienda"
  ],
  "Lagre utkast": [
    "Save draft",
    "Guardar borrador"
  ],
  "Kontroller plan": [
    "Check plan",
    "Comprobar plan"
  ],
  "Tidligere innhenting beholdes i historikken. Antallet for gjeldende adresse er ikke bekreftet.": [
    "Previous retrievals are retained in history. The count for the current address is not confirmed.",
    "Las recuperaciones anteriores se conservan en el historial. El recuento de la dirección actual no está confirmado."
  ],
  "Leverandørprofiler er utgangspunkt for oppsett. URL og tilgang må oppgis av leverandøren.": [
    "Supplier profiles provide a starting point for setup. The supplier must provide the URL and access.",
    "Los perfiles de proveedores sirven como punto de partida. El proveedor debe facilitar la URL y el acceso."
  ],
  "Vis eller skjul feedadresse": [
    "Show or hide feed address",
    "Mostrar u ocultar la dirección del feed"
  ],
  "Ingen – direkte URL": [
    "None – direct URL",
    "Ninguno; URL directa"
  ],
  "Flere ikke-arkiverte poster for denne leverandøren. Ingen endringer kan lagres før serverdata er avklart.": [
    "Multiple non-archived records for this supplier. Changes cannot be saved until the server data is resolved.",
    "Hay varios registros sin archivar para este proveedor. No se pueden guardar cambios hasta resolver los datos del servidor."
  ],
  "Oppdater priser": [
    "Update prices",
    "Actualizar precios"
  ],
  "30 dager": [
    "30 days",
    "30 días"
  ],
  "Worker på serveren behandler innhentingsjobber. Kontroller at serverens planlagte worker kjører for begge kategorier.": [
    "The server worker processes retrieval jobs. Check that the scheduled worker is running for both categories.",
    "El proceso del servidor gestiona las tareas de recuperación. Compruebe que el proceso programado se ejecuta para ambas categorías."
  ],
  "Dato og tid": [
    "Date and time",
    "Fecha y hora"
  ],
  "Historikk er ikke tilgjengelig. Ingen serverhistorikk er bekreftet.": [
    "History is unavailable. No server history is confirmed.",
    "El historial no está disponible. No se ha confirmado ningún historial del servidor."
  ],
  "Ingen registrerte jobber.": [
    "No recorded jobs.",
    "No hay tareas registradas."
  ],
  "Publiserte møbelpakker": [
    "Published furniture packages",
    "Paquetes de muebles publicados"
  ],
  "Velg møbelpakker som skal overføres": [
    "Select furniture packages to transfer",
    "Seleccionar paquetes de muebles para transferir"
  ],
  "Velg møbelpakker": [
    "Select furniture packages",
    "Seleccionar paquetes de muebles"
  ],
  "Publisert": [
    "Published",
    "Publicado"
  ],
  "Ingen pakker er klare for publisering. Velg status «Publisert» og en aktiv leverandør.": [
    "No packages are ready for publication. Choose Published status and an active supplier.",
    "No hay paquetes listos para publicar. Seleccione el estado Publicado y un proveedor activo."
  ],
  "Ingen produkter registrert.": [
    "No products registered.",
    "No hay productos registrados."
  ],
  "Dette følger med": [
    "Included",
    "Incluido"
  ],
  "Ingen bilder registrert.": [
    "No images registered.",
    "No hay imágenes registradas."
  ],
  "Status og DEMO-merking styres i pakken. DEMO påvirker ikke publiseringsstatus.": [
    "Status and DEMO marking are managed in the package. DEMO does not affect publication status.",
    "El estado y la marca DEMO se gestionan en el paquete. DEMO no afecta al estado de publicación."
  ],
  "Valgt møbelpakke": [
    "Selected furniture package",
    "Paquete de muebles seleccionado"
  ],
  "Rediger pakke": [
    "Edit package",
    "Editar paquete"
  ],
  "Til utkast": [
    "Move to draft",
    "Pasar a borrador"
  ],
  "Gjenopprett": [
    "Restore",
    "Restaurar"
  ],
  "Publiserte": [
    "Published",
    "Publicados"
  ],
  "Søk i møbelregisteret": [
    "Search furniture register",
    "Buscar en el registro de muebles"
  ],
  "Søk pakke eller leverandør": [
    "Search package or supplier",
    "Buscar paquete o proveedor"
  ],
  "Ingen møbelpakker samsvarer med filtrene.": [
    "No furniture packages match the filters.",
    "Ningún paquete de muebles coincide con los filtros."
  ],
  "Ingen pakker samsvarer med filtrene.": [
    "No packages match the filters.",
    "Ningún paquete coincide con los filtros."
  ],
  "Møbelregister": [
    "Furniture register",
    "Registro de muebles"
  ],
  "Lagre pakken før direkte bildeimport.": [
    "Save the package before importing images directly.",
    "Guarde el paquete antes de importar imágenes directamente."
  ],
  "Ingen bilder i pakken.": [
    "No images in the package.",
    "No hay imágenes en el paquete."
  ],
  "Legg til bilder": [
    "Add images",
    "Añadir imágenes"
  ],
  "Dra bildene for å endre rekkefølge.": [
    "Drag images to change their order.",
    "Arrastre las imágenes para cambiar el orden."
  ],
  "Dra for å flytte produkt": [
    "Drag to move product",
    "Arrastre para mover el producto"
  ],
  "+ Legg til rom": [
    "+ Add room",
    "+ Añadir habitación"
  ],
  "Ingen rom lagt inn.": [
    "No rooms added.",
    "No se han añadido habitaciones."
  ],
  "+ Legg til produkt": [
    "+ Add product",
    "+ Añadir producto"
  ],
  "Velg eller skriv romnavn": [
    "Choose or enter room name",
    "Seleccione o escriba el nombre de la habitación"
  ],
  "Antall": [
    "Quantity",
    "Cantidad"
  ],
  "Ingen produkter i dette rommet. Velg «Legg til produkt» for å begynne.": [
    "No products in this room. Choose Add product to begin.",
    "No hay productos en esta habitación. Seleccione Añadir producto para comenzar."
  ],
  "Legg til et rom for å registrere produkter.": [
    "Add a room to register products.",
    "Añada una habitación para registrar productos."
  ],
  "Språk med alle originalfelt utfylt (ikke nødvendigvis kontrollert)": [
    "Languages with all source fields filled (not necessarily reviewed)",
    "Idiomas con todos los campos originales completados (no necesariamente revisados)"
  ],
  "Tilbake": [
    "Back",
    "Volver"
  ],
  "Lagre pakke": [
    "Save package",
    "Guardar paquete"
  ],
  "Lagre jobb til database": [
    "Save job to database",
    "Guardar tarea en la base de datos"
  ],
  "Pakkepris er uavhengig av enhetsprisene.": [
    "The package price is independent of unit prices.",
    "El precio del paquete es independiente de los precios unitarios."
  ],
  "Publiseringsstatus styres som før fra møbelregisteret.": [
    "Publication status is managed from the furniture register as before.",
    "El estado de publicación se gestiona desde el registro de muebles como antes."
  ],
  "Tilvalg og tilpasninger": [
    "Options and customisations",
    "Opciones y personalizaciones"
  ],
  "Beskriv alternative møbler, farger eller materialer som kan velges i tillegg.": [
    "Describe alternative furniture, colours or materials available as options.",
    "Describa muebles, colores o materiales alternativos disponibles como opciones."
  ],
  "+ Legg til tilvalg": [
    "+ Add option",
    "+ Añadir opción"
  ],
  "Tilvalg er beskrivelser, ikke en automatisk priskalkulator.": [
    "Options are descriptions, not an automatic price calculator.",
    "Las opciones son descripciones, no una calculadora automática de precios."
  ],
  "F.eks. Alternativt stoff til sofa": [
    "E.g. Alternative sofa fabric",
    "P. ej., tejido alternativo para el sofá"
  ],
  "Ingen tilvalg registrert.": [
    "No options registered.",
    "No hay opciones registradas."
  ],
  "Levering og montering": [
    "Delivery and assembly",
    "Entrega y montaje"
  ],
  "Hva kunden kan forvente, leveringsvilkår og praktisk gjennomføring.": [
    "What the customer can expect, delivery terms and practical arrangements.",
    "Qué puede esperar el cliente, condiciones de entrega y aspectos prácticos."
  ],
  "Spørsmål og svar": [
    "Questions and answers",
    "Preguntas y respuestas"
  ],
  "Hvert spørsmål og svar lagres separat, også ved flerspråklig redigering.": [
    "Each question and answer is saved separately, including when editing multiple languages.",
    "Cada pregunta y respuesta se guarda por separado, también al editar varios idiomas."
  ],
  "+ Nytt spørsmål": [
    "+ New question",
    "+ Nueva pregunta"
  ],
  "Ingen spørsmål registrert.": [
    "No questions registered.",
    "No hay preguntas registradas."
  ],
  "Innholdsspråk": [
    "Content language",
    "Idioma del contenido"
  ],
  "Leverandører": [
    "Suppliers",
    "Proveedores"
  ],
  "Leverandørene opprettes én gang og kan brukes i flere møbelpakker.": [
    "Suppliers are created once and can be used in several furniture packages.",
    "Los proveedores se crean una vez y pueden usarse en varios paquetes de muebles."
  ],
  "+ Ny leverandør": [
    "+ New supplier",
    "+ Nuevo proveedor"
  ],
  "Registrerte leverandører": [
    "Registered suppliers",
    "Proveedores registrados"
  ],
  "Lagre leverandør": [
    "Save supplier",
    "Guardar proveedor"
  ],
  "Ingen leverandører lagt til.": [
    "No suppliers added.",
    "No se han añadido proveedores."
  ],
  "Slett leverandør": [
    "Delete supplier",
    "Eliminar proveedor"
  ],
  "Forhåndsvis pakke": [
    "Preview package",
    "Vista previa del paquete"
  ],
  "← Tilbake til redigering": [
    "← Back to editing",
    "← Volver a la edición"
  ],
  "Lokal forhåndsvisning av utkastet – ikke publisert.": [
    "Local draft preview – not published.",
    "Vista previa local del borrador; no publicado."
  ],
  "Rom og produkter": [
    "Rooms and products",
    "Habitaciones y productos"
  ],
  "← Tilbake": [
    "← Back",
    "← Volver"
  ],
  "Innholdsforhåndsvisning": [
    "Content preview",
    "Vista previa del contenido"
  ],
  "Dette viser pakketabellen uten å publisere utkast. Publiserte pakker kan også åpnes på nettsiden i Designer.": [
    "This shows the package table without publishing drafts. Published packages can also be opened on the website in Designer.",
    "Muestra la tabla del paquete sin publicar borradores. Los paquetes publicados también se pueden abrir en el sitio web en Designer."
  ],
  "Rediger pakken": [
    "Edit package",
    "Editar paquete"
  ],
  "Innhold ikke oppgitt.": [
    "Content not specified.",
    "Contenido no indicado."
  ],
  "Ingen tilvalg registrert": [
    "No options registered",
    "No hay opciones registradas"
  ],
  "Vis publisert pakke i Designer": [
    "Show published package in Designer",
    "Mostrar paquete publicado en Designer"
  ],
  "Denne pakken er ikke offentlig publisert.": [
    "This package is not publicly published.",
    "Este paquete no está publicado públicamente."
  ],
  "Ny leverandør": [
    "New supplier",
    "Nuevo proveedor"
  ],
  "Publiser pakke": [
    "Publish package",
    "Publicar paquete"
  ],
  "MØBLER & INTERIØR": [
    "FURNITURE & INTERIORS",
    "MUEBLES E INTERIORES"
  ],
  "Viser MAL-12-referanse. Aktiv mal har ikke en gjenbrukbar editorkontrakt.": [
    "Showing MAL-12 reference. The active template has no reusable editor contract.",
    "Se muestra la referencia MAL-12. La plantilla activa no tiene un contrato de edición reutilizable."
  ],
  "Serveren er ikke tilgjengelig. Dette er et midlertidig, ulagret utkast. Koble til og installer tjenesten før lagring.": [
    "The server is unavailable. This is a temporary unsaved draft. Connect and install the service before saving.",
    "El servidor no está disponible. Este es un borrador temporal sin guardar. Conéctese e instale el servicio antes de guardar."
  ],
  "Ingen pakkebilder": [
    "No package images",
    "Sin imágenes del paquete"
  ],
  "Publiserte utleieboliger": [
    "Published rental properties",
    "Viviendas de alquiler publicadas"
  ],
  "Denne malen har ikke en utleieeditorkontrakt ennå. Viser MAL-12-referanse.": [
    "This template has no rental editor contract yet. Showing MAL-12 reference.",
    "Esta plantilla aún no tiene un contrato de edición de alquileres. Se muestra la referencia MAL-12."
  ],
  "Pris (fra)": [
    "Price (from)",
    "Precio (desde)"
  ],
  "Oppdatert": [
    "Updated",
    "Actualizado"
  ],
  "Søk i register": [
    "Search register",
    "Buscar en el registro"
  ],
  "Kontrollerer serverregister …": [
    "Checking server register …",
    "Comprobando el registro del servidor …"
  ],
  "Manuelle oversettelser beholdes.": [
    "Manual translations are preserved.",
    "Se conservan las traducciones manuales."
  ],
  "Behold eventuelle <em>- og <br>-markeringer i teksten.": [
    "Keep any <em> and <br> markup in the text.",
    "Conserve las marcas <em> y <br> del texto."
  ],
  "Referansespråket brukes som original ved automatisk oversettelse. JSON og språkstatus bruker prosjektets kildespråk.": [
    "The reference language is the source for automatic translation. JSON and language status use the project's source language.",
    "El idioma de referencia se usa como origen de la traducción automática. JSON y el estado de idioma usan el idioma de origen del proyecto."
  ],
  "Stopp etter aktiv tekst": [
    "Stop after current text",
    "Detener después del texto actual"
  ],
  "Identisk med original": [
    "Identical to source",
    "Idéntico al original"
  ],
  "Mangler": [
    "Missing",
    "Faltantes"
  ],
  "Oversett på nytt": [
    "Retranslate",
    "Volver a traducir"
  ],
  "Et høydepunkt må oversettes til nøyaktig ett tekstpunkt.": [
    "A highlight must be translated into exactly one text item.",
    "Un punto destacado debe traducirse en exactamente un elemento de texto."
  ],
  "Ugyldig eller for lang oversettelse.": [
    "Invalid or excessively long translation.",
    "Traducción no válida o demasiado larga."
  ],
  "Kontroller oversettelsene før publisering.": [
    "Review translations before publication.",
    "Revise las traducciones antes de publicar."
  ],
  "Endringene publiseres først når du velger Publiser endringer.": [
    "Changes are published only when you choose Publish changes.",
    "Los cambios solo se publican al seleccionar Publicar cambios."
  ],
  "Endringene følger neste klargjøring og eksport.": [
    "Changes will be included in the next preparation and export.",
    "Los cambios se incluirán en la próxima preparación y exportación."
  ],
  "Areal og detaljer": [
    "Area and details",
    "Superficie y detalles"
  ],
  "Salgsstatus og merking": [
    "Sales status and labels",
    "Estado de venta y etiquetas"
  ],
  "Møblert": [
    "Furnished",
    "Amueblado"
  ],
  "Maks 6000 tegn for fasiliteter.": [
    "Maximum 6000 characters for amenities.",
    "Máximo 6000 caracteres para servicios."
  ],
  "Lagre og forhåndsvis": [
    "Save and preview",
    "Guardar y previsualizar"
  ],
  "Lagret på server": [
    "Saved on server",
    "Guardado en el servidor"
  ],
  "Publisert bolig": [
    "Published property",
    "Vivienda publicada"
  ],
  "Pris ikke registrert": [
    "Price not registered",
    "Precio no registrado"
  ],
  "Søker …": [
    "Searching …",
    "Buscando …"
  ],
  "Adresse / område": [
    "Address / area",
    "Dirección / zona"
  ],
  "Nærmeste adresse hentet fra kartposisjon.": [
    "Nearest address retrieved from map location.",
    "Dirección más cercana obtenida de la posición en el mapa."
  ],
  "Adresseopplysninger hentet fra søket.": [
    "Address information retrieved from search.",
    "Datos de dirección obtenidos de la búsqueda."
  ],
  "Ingen adresse funnet. Kartposisjonen er beholdt. Registrer adressen manuelt.": [
    "No address found. Map location is preserved. Enter the address manually.",
    "No se encontró ninguna dirección. Se conserva la posición en el mapa. Introduzca la dirección manualmente."
  ],
  "Henter nærmeste adresse …": [
    "Finding nearest address …",
    "Buscando la dirección más cercana …"
  ],
  "Utleie (ikke publiserbar)": [
    "Rental (cannot be published)",
    "Alquiler (no publicable)"
  ],
  "Klargjort for eksport": [
    "Prepared for export",
    "Preparado para exportar"
  ],
  "Den siste klargjorte versjonen er med i lokal XML. Kladdendringer må klargjøres på nytt.": [
    "The last prepared version is included in local XML. Draft changes must be prepared again.",
    "La última versión preparada está incluida en el XML local. Los cambios del borrador deben prepararse de nuevo."
  ],
  "Oppdater klargjort annonse": [
    "Update prepared listing",
    "Actualizar anuncio preparado"
  ],
  "Klargjør for publisering": [
    "Prepare for publication",
    "Preparar para publicar"
  ],
  "Rediger boliginformasjon": [
    "Edit property information",
    "Editar información de la vivienda"
  ],
  "Høydepunkter på valgt språk (ett per linje)": [
    "Highlights in selected language (one per line)",
    "Destacados en el idioma seleccionado (uno por línea)"
  ],
  "Status og merking": [
    "Status and labels",
    "Estado y etiquetas"
  ],
  "Rediger boligbeskrivelse": [
    "Edit property description",
    "Editar descripción de la vivienda"
  ],
  "Rediger høydepunkter": [
    "Edit highlights",
    "Editar destacados"
  ],
  "Tilbake til annonser": [
    "Back to listings",
    "Volver a los anuncios"
  ],
  "Rediger boligannonse": [
    "Edit property listing",
    "Editar anuncio de vivienda"
  ],
  "Ulagrede bolig­endringer": [
    "Unsaved property changes",
    "Cambios de vivienda sin guardar"
  ],
  "Klargjort lokalt · Server ikke kontrollert": [
    "Prepared locally · Server not checked",
    "Preparado localmente · Servidor no comprobado"
  ],
  "Lukk redigeringsdialogen først.": [
    "Close the editing dialog first.",
    "Cierre primero el diálogo de edición."
  ],
  "Vent til kladden er lagret.": [
    "Wait until the draft is saved.",
    "Espere a que se guarde el borrador."
  ],
  "Lagre utkast eller velg Forkast før du bytter arbeidsområde.": [
    "Save the draft or choose Discard before switching workspace.",
    "Guarde el borrador o seleccione Descartar antes de cambiar de área de trabajo."
  ],
  "Oversett høydepunktene til nytt originalspråk først.": [
    "Translate the highlights into the new source language first.",
    "Traduzca primero los destacados al nuevo idioma de origen."
  ],
  "Fullfør pågående oversettelse eller lagring.": [
    "Finish the current translation or save operation.",
    "Complete la traducción o guardado en curso."
  ],
  "Vent til adresseoppslaget er ferdig.": [
    "Wait for the address lookup to finish.",
    "Espere a que termine la búsqueda de dirección."
  ],
  "Utkastets status kan ikke bekreftes. Åpne annonsen på nytt.": [
    "The draft status cannot be confirmed. Reopen the listing.",
    "No se puede confirmar el estado del borrador. Vuelva a abrir el anuncio."
  ],
  "Forrige lagring er ikke bekreftet. Åpne utkastet på nytt før det forkastes.": [
    "The previous save is not confirmed. Reopen the draft before discarding it.",
    "El guardado anterior no está confirmado. Vuelva a abrir el borrador antes de descartarlo."
  ],
  "Forkaste endringene og lukke editoren? Publisert bolig beholdes.": [
    "Discard changes and close the editor? The published property is preserved.",
    "¿Descartar los cambios y cerrar el editor? Se conserva la vivienda publicada."
  ],
  "Forkaste og slette dette upubliserte utkastet permanent? Handlingen kan ikke angres.": [
    "Discard and permanently delete this unpublished draft? This cannot be undone.",
    "¿Descartar y eliminar permanentemente este borrador no publicado? Esta acción no se puede deshacer."
  ],
  "Forkaste denne nye annonsen uten å lagre?": [
    "Discard this new listing without saving?",
    "¿Descartar este nuevo anuncio sin guardar?"
  ],
  "Slett utkast": [
    "Delete draft",
    "Eliminar borrador"
  ],
  "Lagre utkast og legg til minst ett boligfoto før publisering.": [
    "Save the draft and add at least one property photo before publishing.",
    "Guarde el borrador y añada al menos una foto de la vivienda antes de publicar."
  ],
  "Ingen treff. Prøv en mer presis adresse eller velg i kartet.": [
    "No results. Try a more precise address or select on the map.",
    "Sin resultados. Pruebe una dirección más precisa o seleccione en el mapa."
  ],
  "Økonomi": [
    "Financial details",
    "Datos económicos"
  ],
  "Byggeår": [
    "Year built",
    "Año de construcción"
  ],
  "Kjøkken": [
    "Kitchen",
    "Cocina"
  ],
  "Nøkkelferdig": [
    "Key-ready",
    "Llave en mano"
  ],
  "Måneder til levering": [
    "Months until delivery",
    "Meses hasta la entrega"
  ],
  "Kystområde": [
    "Coastal area",
    "Zona costera"
  ],
  "Område": [
    "Area",
    "Zona"
  ],
  "Avstand til strand": [
    "Distance to beach",
    "Distancia a la playa"
  ],
  "Avstand til flyplass (m)": [
    "Distance to airport (m)",
    "Distancia al aeropuerto (m)"
  ],
  "Avstand til golf (m)": [
    "Distance to golf (m)",
    "Distancia al golf (m)"
  ],
  "Avstand til tjenester (m)": [
    "Distance to amenities (m)",
    "Distancia a servicios (m)"
  ],
  "Ekstern bolig-ID": [
    "External property ID",
    "ID externo de vivienda"
  ],
  "Referanse fra kilde": [
    "Source reference",
    "Referencia de origen"
  ],
  "Prosjektreferanse fra kilde": [
    "Source development reference",
    "Referencia de promoción de origen"
  ],
  "Leverandørens oppdateringstidspunkt": [
    "Supplier update time",
    "Fecha de actualización del proveedor"
  ],
  "Leverandørens annonseadresse": [
    "Supplier listing URL",
    "URL del anuncio del proveedor"
  ],
  "Intern bolig-ID": [
    "Internal property ID",
    "ID interno de vivienda"
  ],
  "Feil registrert": [
    "Error recorded",
    "Error registrado"
  ],
  "Ikke knyttet til et prosjekt.": [
    "Not linked to a development.",
    "No está vinculado a una promoción."
  ],
  "Oppføringstype": [
    "Record type",
    "Tipo de registro"
  ],
  "Vis på nettstedet": [
    "Show on website",
    "Mostrar en el sitio web"
  ],
  "Selvstendig bolig": [
    "Standalone property",
    "Vivienda independiente"
  ],
  "Tilhører eksisterende prosjekt": [
    "Belongs to existing development",
    "Pertenece a una promoción existente"
  ],
  "Bruk leverandørens prosjekttilknytning": [
    "Use supplier's development association",
    "Usar la vinculación a la promoción del proveedor"
  ],
  "Velg prosjekt eller oppgi prosjektnavn.": [
    "Select a development or enter its name.",
    "Seleccione una promoción o indique su nombre."
  ],
  "Ingen endringer.": [
    "No changes.",
    "Sin cambios."
  ],
  "Registrerte oppføringer": [
    "Registered records",
    "Registros inscritos"
  ],
  "Til salgs (oppføringer)": [
    "For sale (records)",
    "En venta (registros)"
  ],
  "Vis utvalg": [
    "Show selection",
    "Mostrar selección"
  ],
  "Ingen boliger i serverregisteret": [
    "No properties in the server register",
    "No hay viviendas en el registro del servidor"
  ],
  "Mulig duplikat i importkø": [
    "Possible duplicate in import queue",
    "Posible duplicado en la cola de importación"
  ],
  "Godkjent – ikke publisert": [
    "Approved – not published",
    "Aprobado; no publicado"
  ],
  "Publisering ikke bekreftet": [
    "Publication not confirmed",
    "Publicación no confirmada"
  ],
  "Ingen validert XML-feed er tilgjengelig.": [
    "No validated XML feed is available.",
    "No hay ningún feed XML validado disponible."
  ],
  "Ingen XML-feed er aktivert.": [
    "No XML feed is enabled.",
    "No hay ningún feed XML activado."
  ],
  "Ingen XML-feed er konfigurert.": [
    "No XML feed is configured.",
    "No hay ningún feed XML configurado."
  ],
  "Ny": [
    "New",
    "Nuevo"
  ],
  "Nåværende pris": [
    "Current price",
    "Precio actual"
  ],
  "Ingen automatisk sletting eller statusendring.": [
    "No automatic deletion or status change.",
    "Sin eliminación ni cambio de estado automático."
  ],
  "Skjul bolig": [
    "Hide property",
    "Ocultar vivienda"
  ],
  "Vis bolig igjen": [
    "Show property again",
    "Volver a mostrar vivienda"
  ],
  "Prisforskjellen vises for kontroll.": [
    "The price difference is shown for review.",
    "La diferencia de precio se muestra para revisión."
  ],
  "I kø": [
    "Queued",
    "En cola"
  ],
  "Mangler i feed": [
    "Missing from feed",
    "Falta en el feed"
  ],
  "Eiendomsregister: oppdaterer fra webhotellet": [
    "Property register: refreshing from web host",
    "Registro inmobiliario: actualizando desde el alojamiento"
  ],
  "Slett valgte": [
    "Delete selected",
    "Eliminar selección"
  ],
  "Slett bolig": [
    "Delete property",
    "Eliminar vivienda"
  ],
  "En publisering pågår.": [
    "A publication is in progress.",
    "Hay una publicación en curso."
  ],
  "Handlingen støttes ikke i dette registeret.": [
    "The action is not supported in this register.",
    "La acción no está admitida en este registro."
  ],
  "Ubekreftet fravær kan ikke endre salgsstatus.": [
    "Unconfirmed absence cannot change sales status.",
    "La ausencia no confirmada no puede cambiar el estado de venta."
  ],
  "Leverandører administreres under Innkommende feeder.": [
    "Suppliers are managed under Incoming feeds.",
    "Los proveedores se gestionan en Feeds entrantes."
  ],
  "Oppdater visning": [
    "Refresh view",
    "Actualizar vista"
  ],
  "Oppdater register": [
    "Refresh register",
    "Actualizar registro"
  ],
  "Eiendomsregister: ikke tilkoblet": [
    "Property register: not connected",
    "Registro inmobiliario: no conectado"
  ],
  "Registerrekkefølge": [
    "Register order",
    "Orden del registro"
  ],
  "Køstatus ikke bekreftet – hent leverandørdata.": [
    "Queue status not confirmed – retrieve supplier data.",
    "Estado de la cola sin confirmar; obtenga los datos del proveedor."
  ],
  "Ingen ubehandlede eiendommer": [
    "No unprocessed properties",
    "No hay propiedades pendientes de procesar"
  ],
  "Køtype": [
    "Queue type",
    "Tipo de cola"
  ],
  "Ny pris": [
    "New price",
    "Nuevo precio"
  ],
  "Velg kvalifiserte boliger fra én leverandør om gangen.": [
    "Select eligible properties from one supplier at a time.",
    "Seleccione viviendas aptas de un proveedor cada vez."
  ],
  "Ingen aktive leverandører.": [
    "No active suppliers.",
    "No hay proveedores activos."
  ],
  "Innhenting bestilt · behandles på serveren.": [
    "Retrieval requested · processed on the server.",
    "Recuperación solicitada · se procesa en el servidor."
  ],
  "Endre status": [
    "Change status",
    "Cambiar estado"
  ],
  "Registerstatus kunne ikke bekreftes.": [
    "Register status could not be confirmed.",
    "No se pudo confirmar el estado del registro."
  ],
  "Historikk kunne ikke bekreftes.": [
    "History could not be confirmed.",
    "No se pudo confirmar el historial."
  ],
  "Adresse endret – ikke lagret": [
    "Address changed – not saved",
    "Dirección modificada; sin guardar"
  ],
  "Henter leverandørfeed ved behov.": [
    "Retrieves supplier feed on demand.",
    "Recupera el feed del proveedor cuando se solicita."
  ],
  "Mens prosjektet er åpent i WSET.": [
    "While the project is open in WSET.",
    "Mientras el proyecto esté abierto en WSET."
  ],
  "Automatisk på server": [
    "Automatic on server",
    "Automático en el servidor"
  ],
  "Uavhengig av PC-en; krever serverworker.": [
    "Independent of the PC; requires a server worker.",
    "Independiente del PC; requiere un proceso en el servidor."
  ],
  "Navn på kilde": [
    "Source name",
    "Nombre de la fuente"
  ],
  "Kunne ikke lagre – endringene er beholdt.": [
    "Could not save – changes are preserved.",
    "No se pudo guardar; se conservan los cambios."
  ],
  "Lagringsstatus ikke bekreftet": [
    "Save status not confirmed",
    "Estado de guardado no confirmado"
  ],
  "Koble til Property Service for å administrere leverandører. Serverdata er ikke bekreftet.": [
    "Connect to Property Service to manage suppliers. Server data is not confirmed.",
    "Conéctese a Property Service para gestionar proveedores. Los datos del servidor no están confirmados."
  ],
  "Koble til Property Service før du endrer serverinnstillinger.": [
    "Connect to Property Service before changing server settings.",
    "Conéctese a Property Service antes de cambiar la configuración del servidor."
  ],
  "Leverandøren kan ikke konfigureres. Kontroller serverdata.": [
    "The supplier cannot be configured. Check server data.",
    "No se puede configurar el proveedor. Compruebe los datos del servidor."
  ],
  "Oppgi HTTPS-adresse til leverandøren.": [
    "Enter the supplier's HTTPS address.",
    "Introduzca la dirección HTTPS del proveedor."
  ],
  "Feedadressen kan ikke være tom.": [
    "The feed address cannot be empty.",
    "La dirección del feed no puede estar vacía."
  ],
  "Konfigurer leverandøren først.": [
    "Configure the supplier first.",
    "Configure primero el proveedor."
  ],
  "Prisinnstillingen er ikke kontrollert.": [
    "The price setting has not been verified.",
    "La configuración del precio no se ha verificado."
  ],
  "Lagret, men kunne ikke hente oppdatert serverstatus.": [
    "Saved, but could not retrieve updated server status.",
    "Guardado, pero no se pudo obtener el estado actualizado del servidor."
  ],
  "Oppgrader Property Service til v0.4.9 for å vise lagret adresse.": [
    "Upgrade Property Service to v0.4.9 to view the saved address.",
    "Actualice Property Service a v0.4.9 para ver la dirección guardada."
  ],
  "Feedinnstillingene er endret. Åpne siden på nytt.": [
    "Feed settings have changed. Reopen the page.",
    "La configuración del feed ha cambiado. Vuelva a abrir la página."
  ],
  "Resultat: Status ikke bekreftet": [
    "Result: status not confirmed",
    "Resultado: estado no confirmado"
  ],
  "Status ikke bekreftet": [
    "Status not confirmed",
    "Estado no confirmado"
  ],
  "Pris på forespørsel": [
    "Price on request",
    "Precio a consultar"
  ],
  "Erstatte utdaterte oversettelser, også manuelt redigerte?": [
    "Replace outdated translations, including manually edited ones?",
    "¿Sustituir traducciones desactualizadas, incluidas las editadas manualmente?"
  ],
  "Erstatte eksisterende oversettelser på alle aktive målspråk?": [
    "Replace existing translations in all active target languages?",
    "¿Sustituir las traducciones existentes en todos los idiomas de destino activos?"
  ],
  "Publiser valgte pakker til Furniture-databasen. DEMO utelates. Hele den lokale arbeidskopien synkroniseres etter bekreftelse.": [
    "Publish selected packages to the Furniture database. DEMO is excluded. The entire local working copy is synchronised after confirmation.",
    "Publique los paquetes seleccionados en la base de datos Furniture. Se excluyen los DEMO. La copia de trabajo local completa se sincroniza tras la confirmación."
  ],
  "Velg én, flere eller alle publiserte pakker. Andre pakker på serveren blir ikke slettet.": [
    "Select one, several or all published packages. Other packages on the server will not be deleted.",
    "Seleccione uno, varios o todos los paquetes publicados. Los demás paquetes del servidor no se eliminarán."
  ],
  "Publiser valgte til database": [
    "Publish selected to database",
    "Publicar selección en base de datos"
  ],
  "Klargjør valgte pakker i FTP": [
    "Prepare selected packages in FTP",
    "Preparar paquetes seleccionados en FTP"
  ],
  "Maksimalt 80 galleribilder per møbelpakke.": [
    "Maximum 80 gallery images per furniture package.",
    "Máximo 80 imágenes de galería por paquete de muebles."
  ],
  "Velg et gyldig bilde fra mediebiblioteket.": [
    "Select a valid image from the media library.",
    "Seleccione una imagen válida de la biblioteca multimedia."
  ],
  "Ny møbelpakke": [
    "New furniture package",
    "Nuevo paquete de muebles"
  ],
  "Rediger møbelpakke": [
    "Edit furniture package",
    "Editar paquete de muebles"
  ],
  "Velg leverandør": [
    "Select supplier",
    "Seleccionar proveedor"
  ],
  "Kontaktperson / rådgiver": [
    "Contact person / advisor",
    "Persona de contacto / asesor"
  ],
  "Høydepunkter · ett per linje": [
    "Highlights · one per line",
    "Destacados · uno por línea"
  ],
  "Rediger leverandør": [
    "Edit supplier",
    "Editar proveedor"
  ],
  "Logo fra mediebibliotek": [
    "Logo from media library",
    "Logotipo de la biblioteca multimedia"
  ],
  "Velg en leverandør under Grunnopplysninger.": [
    "Select a supplier under Basic information.",
    "Seleccione un proveedor en Información básica."
  ],
  "Registrer først en leverandør under Leverandører.": [
    "Register a supplier under Suppliers first.",
    "Registre primero un proveedor en Proveedores."
  ],
  "Importfilen må være mindre enn 1,5 MB.": [
    "The import file must be smaller than 1.5 MB.",
    "El archivo de importación debe tener menos de 1,5 MB."
  ],
  "Importleseren er ikke tilgjengelig.": [
    "The import reader is unavailable.",
    "El lector de importación no está disponible."
  ],
  "Filen inneholder ingen møbelpakker.": [
    "The file contains no furniture packages.",
    "El archivo no contiene paquetes de muebles."
  ],
  "Kilde-ID må bestå av små bokstaver, tall, punktum, understrek eller bindestrek.": [
    "Source ID must contain lowercase letters, digits, periods, underscores or hyphens.",
    "El ID de origen debe contener minúsculas, números, puntos, guiones bajos o guiones."
  ],
  "Velg et gyldig produktbilde fra mediebiblioteket.": [
    "Select a valid product image from the media library.",
    "Seleccione una imagen de producto válida de la biblioteca multimedia."
  ],
  "Importer møbelfeed": [
    "Import furniture feed",
    "Importar feed de muebles"
  ],
  "Kopier møbelpakke": [
    "Copy furniture package",
    "Copiar paquete de muebles"
  ],
  "Arkiver møbelpakke": [
    "Archive furniture package",
    "Archivar paquete de muebles"
  ],
  "Publisert versjon beholdes uendret frem til ny distribusjon.": [
    "The published version remains unchanged until the next distribution.",
    "La versión publicada permanece intacta hasta la próxima distribución."
  ],
  "Privat arbeidsversjon. Distribuer fra Annonser etter lagring.": [
    "Private working version. Distribute from Listings after saving.",
    "Versión de trabajo privada. Distribuya desde Anuncios después de guardar."
  ],
  "Pris ikke oppgitt": [
    "Price not specified",
    "Precio no indicado"
  ],
  "Rådgiver-ID": [
    "Advisor ID",
    "ID del asesor"
  ],
  "Visningsrekkefølge": [
    "Display order",
    "Orden de visualización"
  ],
  "Spørsmål": [
    "Question",
    "Pregunta"
  ],
  "+ Spørsmål": [
    "+ Question",
    "+ Pregunta"
  ],
  "På forespørsel": [
    "On request",
    "A consultar"
  ],
  "Velg / opprett leverandør": [
    "Select / create supplier",
    "Seleccionar / crear proveedor"
  ],
  "Gyldig fra": [
    "Valid from",
    "Válido desde"
  ],
  "Opprett møbelpakke": [
    "Create furniture package",
    "Crear paquete de muebles"
  ],
  "Administrer bilder": [
    "Manage images",
    "Gestionar imágenes"
  ],
  "Rediger pakkeopplysninger": [
    "Edit package details",
    "Editar datos del paquete"
  ],
  "Kunne ikke lese bilde.": [
    "Could not read image.",
    "No se pudo leer la imagen."
  ],
  "Velg JPEG, PNG, WebP eller AVIF (maks 15 MB per bilde).": [
    "Choose JPEG, PNG, WebP or AVIF (max 15 MB per image).",
    "Seleccione JPEG, PNG, WebP o AVIF (máx. 15 MB por imagen)."
  ],
  "Maks 81 galleribilder og 80 MB bilder per pakke.": [
    "Max 81 gallery images and 80 MB of images per package.",
    "Máximo 81 imágenes de galería y 80 MB de imágenes por paquete."
  ],
  "Lagringsutfallet er ukjent. Oppdater registeret.": [
    "The save outcome is unknown. Refresh the register.",
    "Se desconoce el resultado del guardado. Actualice el registro."
  ],
  "Arbeidsversjonen er lagret i databasen. Distribuer fra Annonser når pakken er klar.": [
    "The working version is saved in the database. Distribute from Listings when the package is ready.",
    "La versión de trabajo está guardada en la base de datos. Distribuya desde Anuncios cuando el paquete esté listo."
  ],
  "Møbelpakken er publisert i databasen.": [
    "The furniture package is published in the database.",
    "El paquete de muebles está publicado en la base de datos."
  ],
  "Forkast ulagrede endringer? Publisert pakke og lagret arbeidsversjon beholdes.": [
    "Discard unsaved changes? The published package and saved working version are preserved.",
    "¿Descartar los cambios sin guardar? Se conservan el paquete publicado y la versión de trabajo guardada."
  ],
  "Forkast den nye møbelpakken?": [
    "Discard the new furniture package?",
    "¿Descartar el nuevo paquete de muebles?"
  ],
  "Sletting kunne ikke bekreftes. Oppdater registeret.": [
    "Deletion could not be confirmed. Refresh the register.",
    "No se pudo confirmar la eliminación. Actualice el registro."
  ],
  "Ordinær bolig": [
    "Regular property",
    "Vivienda ordinaria"
  ],
  "Rediger utleiebolig": [
    "Edit rental property",
    "Editar vivienda de alquiler"
  ],
  "Rediger boligopplysninger": [
    "Edit property details",
    "Editar datos de la vivienda"
  ],
  "Rediger leiepris": [
    "Edit rental price",
    "Editar precio de alquiler"
  ],
  "Velg JPG, PNG, WEBP eller AVIF (maks 15 MB per bilde).": [
    "Choose JPG, PNG, WEBP or AVIF (max 15 MB per image).",
    "Seleccione JPG, PNG, WEBP o AVIF (máx. 15 MB por imagen)."
  ],
  "Maks 51 bilder og 80 MB bilder per bolig.": [
    "Max 51 images and 80 MB of images per property.",
    "Máximo 51 imágenes y 80 MB de imágenes por vivienda."
  ],
  "Arbeidsversjonen er lagret i databasen. Fullfør den før distribusjon.": [
    "The working version is saved in the database. Complete it before distribution.",
    "La versión de trabajo está guardada en la base de datos. Complétela antes de distribuir."
  ],
  "Forkast ulagrede endringer? Publisert bolig og lagret arbeidsversjon beholdes.": [
    "Discard unsaved changes? The published property and saved working version are preserved.",
    "¿Descartar los cambios sin guardar? Se conservan la vivienda publicada y la versión de trabajo guardada."
  ],
  "Sletting kunne ikke bekreftes. Oppdater registeret før ny handling.": [
    "Deletion could not be confirmed. Refresh the register before taking another action.",
    "No se pudo confirmar la eliminación. Actualice el registro antes de otra acción."
  ],
  "Møbelpakkedetaljer": [
    "Furniture package details",
    "Detalles del paquete de muebles"
  ],
  "Utleieboligdetaljer": [
    "Rental property details",
    "Detalles de la vivienda de alquiler"
  ],
  "Klar til publisering": [
    "Ready to publish",
    "Listo para publicar"
  ],
  "Møbelpakke": [
    "Furniture package",
    "Paquete de muebles"
  ],
  "Registeret kunne ikke leses.": [
    "The register could not be read.",
    "No se pudo leer el registro."
  ],
  "Oversett alle språk": [
    "Translate all languages",
    "Traducir todos los idiomas"
  ],
  "Alle møbelpakker": [
    "All furniture packages",
    "Todos los paquetes de muebles"
  ],
  "Alle utleieboliger": [
    "All rental properties",
    "Todas las viviendas de alquiler"
  ],
  "Ingen publiserte møbelpakker i serverregisteret": [
    "No published furniture packages in the server register",
    "No hay paquetes de muebles publicados en el registro del servidor"
  ],
  "Ingen upubliserte møbelpakker i serverregisteret": [
    "No unpublished furniture packages in the server register",
    "No hay paquetes de muebles sin publicar en el registro del servidor"
  ],
  "Ingen publiserte utleieboliger i serverregisteret": [
    "No published rental properties in the server register",
    "No hay viviendas de alquiler publicadas en el registro del servidor"
  ],
  "Ingen upubliserte utleieboliger i serverregisteret": [
    "No unpublished rental properties in the server register",
    "No hay viviendas de alquiler sin publicar en el registro del servidor"
  ],
  "Søk referanse, navn eller leverandør": [
    "Search reference, name or supplier",
    "Buscar referencia, nombre o proveedor"
  ],
  "Søk referanse, navn eller sted": [
    "Search reference, name or location",
    "Buscar referencia, nombre o lugar"
  ],
  "Kontrollerer register …": [
    "Checking register …",
    "Comprobando el registro …"
  ],
  "Endringer venter": [
    "Changes pending",
    "Cambios pendientes"
  ],
  "Ingen leveringsinformasjon.": [
    "No delivery information.",
    "Sin información de entrega."
  ],
  "Levering inkludert:": [
    "Delivery included:",
    "Entrega incluida:"
  ],
  "‹ Forrige": [
    "‹ Previous",
    "‹ Anterior"
  ],
  "Om pakken": [
    "About the package",
    "Sobre el paquete"
  ],
  "Husregler": [
    "House rules",
    "Normas de la casa"
  ],
  "Pris per natt": [
    "Price per night",
    "Precio por noche"
  ],
  "Komplett": [
    "Complete",
    "Completo"
  ],
  "Boligtyper (én kode per linje)": [
    "Property types (one code per line)",
    "Tipos de vivienda (un código por línea)"
  ],
  "Eiendomsreferanser (én per linje)": [
    "Property references (one per line)",
    "Referencias inmobiliarias (una por línea)"
  ],
  "Vælg": [
    "Select",
    "Seleccionar"
  ],
  "Standard (nettstedets oppsett)": [
    "Default (website configuration)",
    "Predeterminado (configuración del sitio)"
  ]
});
 Object.assign(messages,{
  "Originalteksten er endret": [
    "The source text has changed",
    "El texto original ha cambiado"
  ],
  "Eksisterende": [
    "Existing",
    "Existente"
  ],
  "Utdatert": [
    "Outdated",
    "Desactualizado"
  ],
  "Åpne boligen på nytt.": [
    "Reopen the property.",
    "Vuelva a abrir la vivienda."
  ],
  "Gyldig pris og valuta kreves.": [
    "A valid price and currency are required.",
    "Se requiere un precio y una moneda válidos."
  ],
  "Bilder på publiserte boliger er skrivebeskyttet i denne tjenesten.": [
    "Images of published properties are read-only in this service.",
    "Las imágenes de viviendas publicadas son de solo lectura en este servicio."
  ],
  "Meglertildeling støttes ikke for denne boligen.": [
    "Agent assignment is not supported for this property.",
    "No se admite la asignación de agentes para esta vivienda."
  ],
  "Ugyldig forhåndsvisning": [
    "Invalid preview",
    "Vista previa no válida"
  ],
  "Utkastregisteret er endret. Oppdater registeret.": [
    "The draft register has changed. Refresh the register.",
    "El registro de borradores ha cambiado. Actualice el registro."
  ],
  "Utkastet må åpnes på nytt.": [
    "The draft must be reopened.",
    "Debe volver a abrirse el borrador."
  ],
  "Publisert bolig kan ikke lagres som et isolert utkast med denne tjenesteversjonen. Ingen endringer er skrevet.": [
    "A published property cannot be saved as an isolated draft with this service version. No changes were written.",
    "Una vivienda publicada no puede guardarse como borrador aislado con esta versión del servicio. No se ha escrito ningún cambio."
  ],
  "Property Service støtter ikke meglertildeling. Ingen endringer er skrevet.": [
    "Property Service does not support agent assignment. No changes were written.",
    "Property Service no admite la asignación de agentes. No se ha escrito ningún cambio."
  ],
  "Kun salgsannonser støttes.": [
    "Only sales listings are supported.",
    "Solo se admiten anuncios de venta."
  ],
  "Forrige lagring er ikke bekreftet. Åpne utkastet på nytt før ytterligere endringer.": [
    "The previous save is not confirmed. Reopen the draft before further changes.",
    "El guardado anterior no está confirmado. Vuelva a abrir el borrador antes de realizar más cambios."
  ],
  "Lagre utkastet først.": [
    "Save the draft first.",
    "Guarde primero el borrador."
  ],
  "Kun upubliserte utkast kan forkastes. Åpne utkastet på nytt.": [
    "Only unpublished drafts can be discarded. Reopen the draft.",
    "Solo se pueden descartar borradores no publicados. Vuelva a abrir el borrador."
  ],
  "Slettingen er ikke bekreftet.": [
    "Deletion is not confirmed.",
    "La eliminación no está confirmada."
  ],
  "Redigering av publiserte egne boliger er midlertidig sperret: Property Service mangler separat arbeidsversjon. Ingen endringer er gjort.": [
    "Editing published own listings is temporarily blocked: Property Service lacks a separate working version. No changes were made.",
    "La edición de anuncios propios publicados está bloqueada temporalmente: Property Service no dispone de una versión de trabajo separada. No se han realizado cambios."
  ],
  "Boligen er endret. Oppdater registeret.": [
    "The property has changed. Refresh the register.",
    "La vivienda ha cambiado. Actualice el registro."
  ],
  "Åpne og hent boligdetaljer først.": [
    "Open and retrieve property details first.",
    "Abra y obtenga primero los detalles de la vivienda."
  ],
  "Køstatus gjelder feil kategori.": [
    "Queue status belongs to the wrong category.",
    "El estado de la cola corresponde a una categoría incorrecta."
  ],
  "Importkøen gjelder feil kategori.": [
    "The import queue belongs to the wrong category.",
    "La cola de importación corresponde a una categoría incorrecta."
  ],
  "Kildedata er endret. Oppdater køen.": [
    "Source data has changed. Refresh the queue.",
    "Los datos de origen han cambiado. Actualice la cola."
  ],
  "Importkøen er endret. Oppdater køen.": [
    "The import queue has changed. Refresh the queue.",
    "La cola de importación ha cambiado. Actualice la cola."
  ],
  "Serverens utvalg avviker. Oppdater køen.": [
    "The server selection differs. Refresh the queue.",
    "La selección del servidor es diferente. Actualice la cola."
  ],
  "Publiseringsplanen tilhører en annen kategori.": [
    "The publication plan belongs to another category.",
    "El plan de publicación pertenece a otra categoría."
  ],
  "Prosjekt eller kategori endret. Planen beholdes på serveren.": [
    "Project or category changed. The plan is retained on the server.",
    "El proyecto o la categoría ha cambiado. El plan se conserva en el servidor."
  ],
  "Utvalget er foreldet. Oppdater køen.": [
    "The selection is outdated. Refresh the queue.",
    "La selección está desactualizada. Actualice la cola."
  ],
  "Publiseringsplanen avviker fra godkjent utvalg.": [
    "The publication plan differs from the approved selection.",
    "El plan de publicación difiere de la selección aprobada."
  ],
  "Publisering ikke bekreftet. Kontroller og gjenoppta samme plan.": [
    "Publication not confirmed. Check and resume the same plan.",
    "Publicación no confirmada. Compruebe y reanude el mismo plan."
  ],
  "Ubekreftet fravær kan ikke behandles automatisk.": [
    "Unconfirmed absence cannot be processed automatically.",
    "La ausencia no confirmada no puede procesarse automáticamente."
  ],
  "Duplikat må avklares.": [
    "The duplicate must be resolved.",
    "Debe resolverse el duplicado."
  ],
  "Slettingen er ikke bekreftet. Kontroller registeret.": [
    "Deletion is not confirmed. Check the register.",
    "La eliminación no está confirmada. Compruebe el registro."
  ],
  "Utleie · ikke i salgskatalog": [
    "Rental · not in sales catalogue",
    "Alquiler · no está en el catálogo de ventas"
  ],
  "Sist lest": [
    "Last read",
    "Última lectura"
  ],
  "Ingen beskrivelse. Klikk på blyanten for å legge til tekst.": [
    "No description. Click the pencil to add text.",
    "Sin descripción. Haga clic en el lápiz para añadir texto."
  ],
  "Ingen beskrivelse på valgt språk.": [
    "No description in the selected language.",
    "No hay descripción en el idioma seleccionado."
  ],
  "Ingen kort beskrivelse.": [
    "No short description.",
    "Sin descripción breve."
  ],
  "Ingen kort beskrivelse er registrert.": [
    "No short description has been registered.",
    "No se ha registrado una descripción breve."
  ],
  "Rediger Om pakken": [
    "Edit About the package",
    "Editar Sobre el paquete"
  ],
  "Rediger tilvalg": [
    "Edit options",
    "Editar opciones"
  ],
  "Rediger levering": [
    "Edit delivery",
    "Editar entrega"
  ],
  "Rediger spørsmål og svar": [
    "Edit questions and answers",
    "Editar preguntas y respuestas"
  ],
  "Rediger status og merking": [
    "Edit status and labels",
    "Editar estado y etiquetas"
  ],
  "Rediger romgruppe": [
    "Edit room group",
    "Editar grupo de habitaciones"
  ],
  "Romgruppe": [
    "Room group",
    "Grupo de habitaciones"
  ],
  "+ Romgruppe": [
    "+ Room group",
    "+ Grupo de habitaciones"
  ],
  "Rediger fakta": [
    "Edit facts",
    "Editar datos"
  ],
  "Rediger fasiliteter": [
    "Edit amenities",
    "Editar servicios"
  ],
  "Rediger beliggenhet": [
    "Edit location",
    "Editar ubicación"
  ],
  "Rediger husregler": [
    "Edit house rules",
    "Editar normas de la casa"
  ],
  "Opprett utleiebolig": [
    "Create rental property",
    "Crear vivienda de alquiler"
  ],
  "Forkaste ulagrede endringer i utleiejobben?": [
    "Discard unsaved changes in the rental task?",
    "¿Descartar los cambios sin guardar de la tarea de alquiler?"
  ],
  "Ugyldig editorrespons.": [
    "Invalid editor response.",
    "Respuesta del editor no válida."
  ],
  "Fra-pris (EUR / natt)": [
    "Starting price (EUR / night)",
    "Precio desde (EUR / noche)"
  ],
  "Vanlige fasiliteter": [
    "Common amenities",
    "Servicios habituales"
  ],
  "natt": [
    "night",
    "noche"
  ],
  "fra": [
    "from",
    "desde"
  ],
  "soverom": [
    "bedrooms",
    "dormitorios"
  ],
  "← Tilbake til publiserte møbelpakker": [
    "← Back to published furniture packages",
    "← Volver a los paquetes de muebles publicados"
  ],
  "← Tilbake til publiserte utleieboliger": [
    "← Back to published rental properties",
    "← Volver a las viviendas de alquiler publicadas"
  ],
  "← Tilbake til annonser": [
    "← Back to listings",
    "← Volver a los anuncios"
  ],
  "Ingen beliggenhet oppgitt.": [
    "No location specified.",
    "Ubicación no indicada."
  ],
  "Ingen husregler.": [
    "No house rules.",
    "Sin normas de la casa."
  ],
  "Legg til egne boligbilder i boligredigeringen": [
    "Add your own property images in the property editor",
    "Añada sus propias imágenes en el editor de viviendas"
  ],
  "Videoen kan ikke spilles av. Importer originalen på nytt for automatisk optimalisering.": [
    "The video cannot be played. Import the original again for automatic optimisation.",
    "No se puede reproducir el vídeo. Vuelva a importar el original para optimizarlo automáticamente."
  ]
});
 // APP-WP03: server, settings, module and native application controls.
 Object.assign(messages,{
 "Mapper kan åpnes med dobbeltklikk. Alle klargjorte filer overføres samlet når du starter, uavhengig av hvilken mappe du viser.": [
  "Double-click folders to open them. All prepared files are transferred together when you start, regardless of the folder you are viewing.",
  "Haz doble clic en las carpetas para abrirlas. Todos los archivos preparados se transfieren juntos al iniciar, independientemente de la carpeta que estés viendo."
 ],
 "Kontomappe på webhotellet": [
  "Hosting account directory",
  "Carpeta de la cuenta de alojamiento"
 ],
 "Mål:": [
  "Destination:",
  "Destino:"
 ],
 "Målprosjekt:": [
  "Target project:",
  "Proyecto de destino:"
 ],
 "Fjern tidligere WSET-generert bolig-XML (krever bekreftelse)": [
  "Remove previously WSET-generated property XML (requires confirmation)",
  "Eliminar XML de viviendas generado anteriormente por WSET (requiere confirmación)"
 ],
 "Ingen automatisk sletting. Tidligere WSET-generert XML beholdes med mindre du eksplisitt velger fjerning.": [
  "No automatic deletion. Previously WSET-generated XML is retained unless you explicitly choose to remove it.",
  "No hay eliminación automática. El XML generado anteriormente por WSET se conserva salvo que elijas eliminarlo expresamente."
 ],
 "Overføringsmodus": [
  "Transfer mode",
  "Modo de transferencia"
 ],
 "Kun nye filer": [
  "New files only",
  "Solo archivos nuevos"
 ],
 "Overfør alle": [
  "Transfer all",
  "Transferir todos"
 ],
 "Samtidige overføringer": [
  "Concurrent transfers",
  "Transferencias simultáneas"
 ],
 "Ingen automatisk sletting": [
  "No automatic deletion",
  "Sin eliminación automática"
 ],
 "Velg lokal mappe": [
  "Select local folder",
  "Seleccionar carpeta local"
 ],
 "Ny tilkobling": [
  "New connection",
  "Nueva conexión"
 ],
 "Koble til en server for å vise filer.": [
  "Connect to a server to view files.",
  "Conéctate a un servidor para ver los archivos."
 ],
 "Gjenstår": [
  "Remaining",
  "Pendientes"
 ],
 "Installasjon og vedlikehold": [
  "Installation and maintenance",
  "Instalación y mantenimiento"
 ],
 "Vis eller skjul installasjonskjeden": [
  "Show or hide installation sequence",
  "Mostrar u ocultar la secuencia de instalación"
 ],
 "Oppgaver opprettes deaktivert. Kontroller og aktiver i Planlagte oppgaver. Ingen automatisk bakgrunnskontroll eller sletting.": [
  "Tasks are created disabled. Review and enable them in Scheduled tasks. No automatic background checks or deletion.",
  "Las tareas se crean desactivadas. Revísalas y actívalas en Tareas programadas. No hay comprobación en segundo plano ni eliminación automática."
 ],
 "Databaser og servermoduler": [
  "Databases and server modules",
  "Bases de datos y módulos del servidor"
 ],
 "Koble til en verifisert SFTP-profil for å administrere databaser og tjenester.": [
  "Connect to a verified SFTP profile to manage databases and services.",
  "Conéctate a un perfil SFTP verificado para administrar bases de datos y servicios."
 ],
 "Furniture Service v1.2.2 og Rental Service v1.2.2 kan installeres i CBPM-utviklingsmiljøet. Ingen automatisk import eller cron-jobber.": [
  "Furniture Service v1.2.2 and Rental Service v1.2.2 can be installed in the CBPM development environment. No automatic import or cron jobs.",
  "Furniture Service v1.2.2 y Rental Service v1.2.2 se pueden instalar en el entorno de desarrollo CBPM. Sin importación automática ni tareas cron."
 ],
 "Installasjon er uavhengig av nettsidepublisering. Eksisterende data beholdes.": [
  "Installation is independent of website publication. Existing data is retained.",
  "La instalación es independiente de la publicación del sitio web. Se conservan los datos existentes."
 ],
 "Kun CBPM-utviklingsmiljø. Ingen cron-jobber.": [
  "CBPM development environment only. No cron jobs.",
  "Solo entorno de desarrollo CBPM. Sin tareas cron."
 ],
 "Installasjon av v0.4.13 er begrenset til CBPM-utviklingsmiljøet.":["Installation of v0.4.13 is restricted to the CBPM development environment.","La instalación de v0.4.13 está limitada al entorno de desarrollo CBPM."],
 "Installasjon av v0.4.16 er begrenset til CBPM-utviklingsmiljøet.": [
  "Installation of v0.4.16 is restricted to the CBPM development environment.",
  "La instalación de v0.4.16 está limitada al entorno de desarrollo CBPM."
 ],
 "Ingen godkjent serverruntime tilknyttet denne profilen.": [
  "No approved server runtime is associated with this profile.",
  "No hay un entorno de ejecución del servidor aprobado asociado a este perfil."
 ],
 "Ingen API-tjeneste tilgjengelig.": [
  "No API service available.",
  "No hay servicio API disponible."
 ],
 "Delt prosjektkonfigurasjon": [
  "Shared project configuration",
  "Configuración de proyecto compartida"
 ],
 "Kontroller prosjektets delte konfigurasjon og klargjør et lokalt migreringsforslag. Serveren støtter foreløpig kun status.": [
  "Check the shared project configuration and prepare a local migration proposal. The server currently supports status only.",
  "Comprueba la configuración compartida del proyecto y prepara una propuesta de migración local. Por ahora el servidor solo admite la consulta del estado."
 ],
 "Vis felt": [
  "Show fields",
  "Mostrar campos"
 ],
 "Hent status": [
  "Get status",
  "Obtener estado"
 ],
 "Passord, brukernavn, SSH-nøkler, lokal filsti, databaseopplysninger, API-tokens og feed-innstillinger deles ikke. Ingen automatisk synkronisering.": [
  "Passwords, usernames, SSH keys, local file paths, database details, API tokens and feed settings are not shared. No automatic synchronisation.",
  "No se comparten contraseñas, usuarios, claves SSH, rutas locales, datos de bases de datos, tokens API ni ajustes de feeds. Sin sincronización automática."
 ],
 "Lagre lokalt migreringsforslag": [
  "Save local migration proposal",
  "Guardar propuesta de migración local"
 ],
 "Kontroller med online-innlogging": [
  "Verify with online sign-in",
  "Verificar con inicio de sesión en línea"
 ],
 "Eksisterende delt konfigurasjon kan ikke sammenlignes eller erstattes i denne versjonen.": [
  "Existing shared configuration cannot be compared or replaced in this version.",
  "La configuración compartida existente no se puede comparar ni sustituir en esta versión."
 ],
 "Lokalt forslag: Ikke kontrollert eller ikke lagret.": [
  "Local proposal: not checked or not saved.",
  "Propuesta local: sin comprobar o sin guardar."
 ],
 "Felt": [
  "Fields",
  "Campos"
 ],
 "+ Ny tilkobling": [
  "+ New connection",
  "+ Nueva conexión"
 ],
 "Startmappe": [
  "Start folder",
  "Carpeta inicial"
 ],
 "Ingen serverprofiler. Opprett en tilkobling for å komme i gang.": [
  "No server profiles. Create a connection to get started.",
  "No hay perfiles de servidor. Crea una conexión para comenzar."
 ],
 "Jobb avsluttet": [
  "Job ended",
  "Tarea finalizada"
 ],
 "Tilkoblingshistorikk": [
  "Connection history",
  "Historial de conexiones"
 ],
 "Fullførte filer": [
  "Completed files",
  "Archivos completados"
 ],
 "Startmappe:": [
  "Start folder:",
  "Carpeta inicial:"
 ],
 "Ingen filer registrert i denne økten.": [
  "No files recorded in this session.",
  "No hay archivos registrados en esta sesión."
 ],
 "Ingen tilkoblingsøkter i dette utvalget.": [
  "No connection sessions in this selection.",
  "No hay sesiones de conexión en esta selección."
 ],
 "Tidligere overføringer": [
  "Previous transfers",
  "Transferencias anteriores"
 ],
 "Ingen registrert tilkoblingsøkt": [
  "No recorded connection session",
  "No hay sesiones de conexión registradas"
 ],
 "Felles mål for nettstedspublisering og alle servermoduler. Tom kontomappe eller / betyr innloggingens hjemmemappe på SFTP. Standardmappe gjelder kun filutforskeren.": [
  "Common destination for website publication and all server modules. An empty account folder or / means the SFTP login home directory. The default folder applies only to the file browser.",
  "Destino común para la publicación web y todos los módulos del servidor. Una carpeta de cuenta vacía o / indica el directorio de inicio de SFTP. La carpeta predeterminada solo se aplica al explorador de archivos."
 ],
 "Stiene er relative til kontomappen og må ligge privat under storage/imports/. Ved endring av en eksisterende målmappe må serverens data avklares.": [
  "Paths are relative to the account folder and must remain private under storage/imports/. Clarify the server data before changing an existing destination folder.",
  "Las rutas son relativas a la carpeta de la cuenta y deben mantenerse privadas en storage/imports/. Comprueba los datos del servidor antes de cambiar una carpeta de destino existente."
 ],
 "Overfør med erstatning …": [
  "Transfer with replacement …",
  "Transferir sustituyendo …"
 ],
 "Overfører": [
  "Transferring",
  "Transfiriendo"
 ],
 "Feil": [
  "Error",
  "Error"
 ],
 "Overføring startet": [
  "Transfer started",
  "Transferencia iniciada"
 ],
 "Start sikker overføring": [
  "Start secure transfer",
  "Iniciar transferencia segura"
 ],
 "Ny mappe": [
  "New folder",
  "Nueva carpeta"
 ],
 "Overordnet mappe": [
  "Parent folder",
  "Carpeta superior"
 ],
 "Dobbeltklikk for å åpne mappen": [
  "Double-click to open the folder",
  "Haz doble clic para abrir la carpeta"
 ],
 "Målmappen er tom eller opprettes ved publisering.": [
  "The destination folder is empty or will be created during publication.",
  "La carpeta de destino está vacía o se creará al publicar."
 ],
 "Koble til serveren for å se målmappen.": [
  "Connect to the server to view the destination folder.",
  "Conéctate al servidor para ver la carpeta de destino."
 ],
 "Ingen aktive overføringer": [
  "No active transfers",
  "No hay transferencias activas"
 ],
 "Adapter ikke konfigurert / tilgjengelig": [
  "Adapter not configured / available",
  "Adaptador sin configurar / no disponible"
 ],
 "Kontroller installasjonskjeden": [
  "Check installation sequence",
  "Comprobar secuencia de instalación"
 ],
 "2. Database og API": [
  "2. Database and API",
  "2. Base de datos y API"
 ],
 "Konfigurasjon mangler / feil mål": [
  "Configuration missing / incorrect destination",
  "Falta configuración / destino incorrecto"
 ],
 "Ikke konfigurert": [
  "Not configured",
  "Sin configurar"
 ],
 "Oppgrader til 0.4.13":["Upgrade to 0.4.13","Actualizar a 0.4.13"],
 "Oppgrader til 0.4.16": [
  "Upgrade to 0.4.16",
  "Actualizar a 0.4.16"
 ],
 "4. Planlagte oppgaver": [
  "4. Scheduled tasks",
  "4. Tareas programadas"
 ],
 "Startfil funnet (ikke HTTP-verifisert)": [
  "Entry file found (not HTTP-verified)",
  "Archivo de inicio encontrado (sin verificar por HTTP)"
 ],
 "Ingen startfil funnet": [
  "No entry file found",
  "No se encontró archivo de inicio"
 ],
 "Åpne publisering": [
  "Open publication",
  "Abrir publicación"
 ],
 "Property Service ikke verifisert": [
  "Property Service not verified",
  "Property Service sin verificar"
 ],
 "Konflikt i planlagte oppgaver": [
  "Scheduled task conflict",
  "Conflicto en tareas programadas"
 ],
 "+ Legg til database": [
  "+ Add database",
  "+ Añadir base de datos"
 ],
 "Kontroller alle": [
  "Check all",
  "Comprobar todas"
 ],
 "Installert (skjema og filer)": [
  "Installed (schema and files)",
  "Instalado (esquema y archivos)"
 ],
 "Oppgrader til 1.2.2": [
  "Upgrade to 1.2.2",
  "Actualizar a 1.2.2"
 ],
 "Kontroller installasjon": [
  "Check installation",
  "Comprobar instalación"
 ],
 "Lagre binding": [
  "Save binding",
  "Guardar vínculo"
 ],
 "Ingen kjent revisjonskonflikt": [
  "No known revision conflict",
  "No hay conflicto de revisión conocido"
 ],
 "Serverrevisjon ikke kontrollert": [
  "Server revision not checked",
  "Revisión del servidor sin comprobar"
 ],
 "Sikker passordlagring": [
  "Secure password storage",
  "Almacenamiento seguro de contraseñas"
 ],
 "Passord lagres ikke permanent": [
  "Password is not stored permanently",
  "La contraseña no se guarda permanentemente"
 ],
 "Mappe": [
  "Folder",
  "Carpeta"
 ],
 "Med feil": [
  "With errors",
  "Con errores"
 ],
 "Ingen overføringsjobber": [
  "No transfer jobs",
  "No hay tareas de transferencia"
 ],
 "Ingen registrerte feil": [
  "No recorded errors",
  "No hay errores registrados"
 ],
 "Ingen overføringer": [
  "No transfers",
  "No hay transferencias"
 ],
 "Publiseringsmål og webrot": [
  "Publication destination and web root",
  "Destino de publicación y raíz web"
 ],
 "Målmapper for eiendommer og møbler": [
  "Destination folders for properties and furniture",
  "Carpetas de destino para propiedades y muebles"
 ],
 "Koble til serveren først.": [
  "Connect to the server first.",
  "Conéctate al servidor primero."
 ],
 "Publiseringen er startet. Følg overføringskøen.": [
  "Publication has started. Follow the transfer queue.",
  "La publicación ha comenzado. Sigue la cola de transferencias."
 ],
 "Ingen overføring startet.": [
  "No transfer started.",
  "No se inició ninguna transferencia."
 ],
 "Lokalt migreringsforslag lagret. Ingen data sendt til server.": [
  "Local migration proposal saved. No data sent to the server.",
  "Propuesta de migración local guardada. No se han enviado datos al servidor."
 ],
 "Oppgavelisten er kontrollert. Nye oppgaver må aktiveres manuelt.": [
  "The task list has been checked. New tasks must be enabled manually.",
  "Se ha comprobado la lista de tareas. Las nuevas tareas deben activarse manualmente."
 ],
 "Databaseforbindelsen er lagret. Ingen serverdata er endret.": [
  "Database connection saved. No server data was changed.",
  "Conexión a la base de datos guardada. No se han modificado datos del servidor."
 ],
 "På delte webhotell er dette miljøets eller vertens målte verdier, ikke nødvendigvis kontokvoten. Disk viser filsystemet for SSH-hjemmemappen. CPU-belastning er ikke CPU-prosent.": [
  "On shared hosting, these are measured environment or host values, not necessarily the account quota. Disk refers to the filesystem of the SSH home directory. CPU load is not CPU percentage.",
  "En alojamiento compartido, estos son valores medidos del entorno o del host, no necesariamente la cuota de la cuenta. El disco corresponde al sistema de archivos del directorio de inicio SSH. La carga de CPU no es un porcentaje de CPU."
 ],
 "Prosessene er et øyeblikksbilde av SSH-brukerens synlige prosesser. Null betyr ingen observert worker akkurat da, ikke at cron er deaktivert.": [
  "This is a snapshot of processes visible to the SSH user. Zero means no worker was observed at that moment, not that cron is disabled.",
  "Es una instantánea de los procesos visibles para el usuario SSH. Cero significa que no se observó ningún worker en ese momento, no que cron esté desactivado."
 ],
 "Inntil 50 synlige prosesser for SSH-brukeren, sortert etter RSS": [
  "Up to 50 processes visible to the SSH user, sorted by RSS",
  "Hasta 50 procesos visibles para el usuario SSH, ordenados por RSS"
 ],
 "Kjøretid": [
  "Runtime",
  "Tiempo de ejecución"
 ],
 "Ingen tilgjengelige prosessdata.": [
  "No process data available.",
  "No hay datos de procesos disponibles."
 ],
 "Ingen tilgjengelige loggmapper eller loggfiler.": [
  "No log directories or log files available.",
  "No hay carpetas ni archivos de registro disponibles."
 ],
 "Listen er begrenset til 200 oppføringer.": [
  "The list is limited to 200 entries.",
  "La lista está limitada a 200 entradas."
 ],
 "Logger hentes bare når du ber om det.": [
  "Logs are retrieved only on request.",
  "Los registros se obtienen solo cuando los solicitas."
 ],
 "Logger kan inneholde fortrolig informasjon. Innholdet lagres ikke av WSET.": [
  "Logs may contain confidential information. WSET does not store their contents.",
  "Los registros pueden contener información confidencial. WSET no almacena su contenido."
 ],
 "Viser siste 32 KiB av filen.": [
  "Showing the last 32 KiB of the file.",
  "Se muestran los últimos 32 KiB del archivo."
 ],
 "Ukjent feil": [
  "Unknown error",
  "Error desconocido"
 ],
 "Øyeblikksbilde · ingen kontinuerlig overvåking": [
  "Snapshot · no continuous monitoring",
  "Instantánea · sin supervisión continua"
 ],
 "Gjennomsnitt 1 / 5 / 15 min · vert / miljø": [
  "Average 1 / 5 / 15 min · host / environment",
  "Media 1 / 5 / 15 min · host / entorno"
 ],
 "Vertens minne er ikke eksponert": [
  "Host memory is not exposed",
  "La memoria del host no está disponible"
 ],
 "Filsysteminformasjon ikke tilgjengelig": [
  "Filesystem information unavailable",
  "Información del sistema de archivos no disponible"
 ],
 "Ikke funnet / tilgjengelig": [
  "Not found / available",
  "No encontrado / disponible"
 ],
 "Vis logger": [
  "Show logs",
  "Mostrar registros"
 ],
 "Opp ett nivå": [
  "Up one level",
  "Subir un nivel"
 ],
 "Les på nytt": [
  "Read again",
  "Volver a leer"
 ],
 "Koble til en verifisert SFTP-profil for å administrere planlagte oppgaver.": [
  "Connect to a verified SFTP profile to manage scheduled tasks.",
  "Conéctate a un perfil SFTP verificado para gestionar tareas programadas."
 ],
 "Ingen oppgaveadapter er konfigurert. Velg Alwaysdata og legg inn en API-nøkkel. Andre webhotell kan få egne adaptere.": [
  "No task adapter is configured. Select Alwaysdata and enter an API key. Other hosting providers can have their own adapters.",
  "No hay adaptador de tareas configurado. Selecciona Alwaysdata e introduce una clave API. Otros proveedores de alojamiento pueden tener sus propios adaptadores."
 ],
 "Ingen planlagte oppgaver på kontoen.": [
  "No scheduled tasks in the account.",
  "No hay tareas programadas en la cuenta."
 ],
 "API-nøkkel": [
  "API key",
  "Clave API"
 ],
 "Opprett en nøkkel med nødvendige rettigheter til planlagte oppgaver og lesetilgang til SSH-brukere i Alwaysdata. Nøkkelen krypteres lokalt og eksporteres ikke. Bruk kontoen til den aktive serverprofilen.": [
  "Create a key with the required scheduled task permissions and read access to SSH users in Alwaysdata. The key is encrypted locally and is not exported. Use the active server profile's account.",
  "Crea una clave con los permisos necesarios para tareas programadas y acceso de lectura a los usuarios SSH en Alwaysdata. La clave se cifra localmente y no se exporta. Utiliza la cuenta del perfil activo."
 ],
 "SSH-bruker": [
  "SSH user",
  "Usuario SSH"
 ],
 "Navn / merknad": [
  "Name / note",
  "Nombre / nota"
 ],
 "Velg bruker": [
  "Select user",
  "Seleccionar usuario"
 ],
 "Cron-uttrykk (fem felt)": [
  "Cron expression (five fields)",
  "Expresión cron (cinco campos)"
 ],
 "Oppgavemal": [
  "Task template",
  "Plantilla de tarea"
 ],
 "Property Service – nye boliger": [
  "Property Service – new properties",
  "Property Service – obra nueva"
 ],
 "Property Service – brukte boliger": [
  "Property Service – resale properties",
  "Property Service – propiedades de segunda mano"
 ],
 "måned": [
  "month",
  "mes"
 ],
 "Behold lagret nøkkel": [
  "Keep saved key",
  "Conservar clave guardada"
 ],
 "Ny planlagt oppgave": [
  "New scheduled task",
  "Nueva tarea programada"
 ],
 "Andre eksisterende innstillinger (miljøvariabler, arbeidsmappe og e-post) beholdes.": [
  "Other existing settings (environment variables, working directory and email) are retained.",
  "Se conservan los demás ajustes existentes (variables de entorno, directorio de trabajo y correo)."
 ],
 "Nye oppgaver er deaktivert som standard. Aktiver dem når du har kontrollert kommando og tidsplan.": [
  "New tasks are disabled by default. Enable them after checking the command and schedule.",
  "Las nuevas tareas están desactivadas por defecto. Actívalas tras comprobar el comando y la programación."
 ],
 "Oppgavene kjøres på serveren, også når WSET er lukket. Listen gjelder hele den valgte webhotellkontoen.": [
  "Tasks run on the server even when WSET is closed. The list covers the entire selected hosting account.",
  "Las tareas se ejecutan en el servidor incluso cuando WSET está cerrado. La lista abarca toda la cuenta de alojamiento seleccionada."
 ],
 "Ctrl+C: avbryt · Ctrl+Shift+C: kopier · Ctrl+V / Ctrl+Shift+V: lim inn · Tab: autofullføring": [
  "Ctrl+C: interrupt · Ctrl+Shift+C: copy · Ctrl+V / Ctrl+Shift+V: paste · Tab: autocomplete",
  "Ctrl+C: interrumpir · Ctrl+Shift+C: copiar · Ctrl+V / Ctrl+Shift+V: pegar · Tab: autocompletar"
 ],
 "Utklippstavlen inneholder ikke tekst.": ["The clipboard does not contain text.","El portapapeles no contiene texto."],
 "Utklippstavlen er for stor.": ["The clipboard is too large.","El portapapeles es demasiado grande."],
 "Utvalget er for stort.": ["The selection is too large.","La selección es demasiado grande."],
 "SSH-feil": [
  "SSH error",
  "Error SSH"
 ],
 "For mye terminalinput. Lim inn mindre tekst om gangen.": [
  "Too much terminal input. Paste smaller amounts of text at a time.",
  "Demasiada entrada en la terminal. Pega menos texto cada vez."
 ],
 "Åpner SSH-terminal …": [
  "Opening SSH terminal …",
  "Abriendo terminal SSH …"
 ],
 "Terminalbibliotek mangler. Kjør npm install i WSET-kildemappen.": [
  "Terminal library missing. Run npm install in the WSET source folder.",
  "Falta la biblioteca de terminal. Ejecuta npm install en la carpeta de código fuente de WSET."
 ],
 "Ikke tilkoblet verifisert SFTP.": [
  "Not connected to verified SFTP.",
  "No conectado mediante SFTP verificado."
 ],
 "Databaseforbindelse": [
  "Database connection",
  "Conexión a la base de datos"
 ],
 "Laster sikker databasekonfigurasjon …": [
  "Loading secure database configuration …",
  "Cargando configuración segura de base de datos …"
 ],
 "Vis eller skjul passord": [
  "Show or hide password",
  "Mostrar u ocultar contraseña"
 ],
 "Passordet lagres kryptert lokalt, adskilt fra prosjekt og eksport.": [
  "The password is stored encrypted locally, separately from the project and exports.",
  "La contraseña se guarda cifrada localmente, separada del proyecto y las exportaciones."
 ],
 "Vis eller skjul token": [
  "Show or hide token",
  "Mostrar u ocultar token"
 ],
 "For eksisterende register: la valget stå av. Eksisterende tabeller migreres eller slettes ikke. MariaDB DDL kan ikke rulles tilbake sammen med filene.": [
  "For an existing register, leave this unchecked. Existing tables are not migrated or deleted. MariaDB DDL cannot be rolled back together with files.",
  "Para un registro existente, deja esta opción desmarcada. Las tablas existentes no se migran ni se eliminan. El DDL de MariaDB no se puede revertir junto con los archivos."
 ],
 "Installer Property Service": [
  "Install Property Service",
  "Instalar Property Service"
 ],
 "WSET bruker de lagrede opplysningene og kontrollerer databasen før installasjon.": [
  "WSET uses the saved details and checks the database before installation.",
  "WSET utiliza los datos guardados y comprueba la base de datos antes de instalar."
 ],
 "Lagre tilkoblingen for valgt prosjekt og server. Ingen serverfiler eller tabeller endres.": [
  "Save the connection for the selected project and server. No server files or tables are changed.",
  "Guarda la conexión del proyecto y servidor seleccionados. No se modifican archivos ni tablas del servidor."
 ],
 "Ny database": [
  "New database",
  "Nueva base de datos"
 ],
 "La passord stå tomt ved uendret vert, port, database og bruker.": [
  "Leave the password blank if host, port, database and user are unchanged.",
  "Deja la contraseña vacía si el host, puerto, base de datos y usuario no cambian."
 ],
 "Passordet lagres kryptert lokalt, ikke i prosjektfiler eller eksport.": [
  "The password is stored encrypted locally, not in project files or exports.",
  "La contraseña se guarda cifrada localmente, no en archivos del proyecto ni exportaciones."
 ],
 "Behold token for uendret API-adresse. Nytt token må samsvare med serveren.": [
  "Keep the token for an unchanged API address. A new token must match the server.",
  "Conserva el token si la dirección API no cambia. El nuevo token debe coincidir con el servidor."
 ],
 "Oppgi eksisterende token, eller la feltet stå tomt ved nyinstallasjon.": [
  "Enter the existing token, or leave blank for a new installation.",
  "Introduce el token existente o déjalo vacío para una instalación nueva."
 ],
 "Kontroller og installer": [
  "Check and install",
  "Comprobar e instalar"
 ],
 "Behold lagret passord": [
  "Keep saved password",
  "Conservar contraseña guardada"
 ],
 "Behold lagret token": [
  "Keep saved token",
  "Conservar token guardado"
 ],
 "Tomt felt genererer token": [
  "Blank field generates a token",
  "El campo vacío genera un token"
 ],
 "Opprett tabeller dersom databasen er helt tom (kun nyinstallasjon)": [
  "Create tables if the database is completely empty (new installation only)",
  "Crear tablas si la base de datos está completamente vacía (solo instalación nueva)"
 ],
 "API-adresse (HTTPS)": [
  "API address (HTTPS)",
  "Dirección API (HTTPS)"
 ],
 "Databasetype": [
  "Database type",
  "Tipo de base de datos"
 ],
 "Databasevert": [
  "Database host",
  "Host de base de datos"
 ],
 "Databasenavn": [
  "Database name",
  "Nombre de base de datos"
 ],
 "Databasebruker": [
  "Database user",
  "Usuario de base de datos"
 ],
 "Databasepassord": [
  "Database password",
  "Contraseña de base de datos"
 ],
 "Endres i nettstedets språkinnstillinger, ikke her.": [
  "Changed in the website language settings, not here.",
  "Se cambia en los ajustes de idioma del sitio web, no aquí."
 ],
 "Dokumentgrunnlag fra prosjektet": [
  "Document source from the project",
  "Base documental del proyecto"
 ],
 "Virksomhetsopplysninger og eksisterende juridiske dokumenter gjenbrukes når feltene mangler eller inneholder uendrede standardutkast. Egendefinert innhold beholdes.": [
  "Business details and existing legal documents are reused when fields are missing or contain unchanged default drafts. Custom content is retained.",
  "Los datos de la empresa y los documentos legales existentes se reutilizan cuando faltan campos o contienen borradores predeterminados sin cambios. Se conserva el contenido personalizado."
 ],
 "Dette er prosjektinnstillinger, ikke en full skanning av nettstedet. Kontroller faktiske leverandører, lagring og behandling. Fyll inn de manglende fakta på originalspråket, og oversett deretter til de aktive språkene.": [
  "These are project settings, not a full website scan. Check actual providers, storage and processing. Complete the missing facts in the original language, then translate them into the active languages.",
  "Estos son ajustes del proyecto, no un análisis completo del sitio. Comprueba los proveedores reales, el almacenamiento y el tratamiento. Completa los datos que faltan en el idioma original y después tradúcelos a los idiomas activos."
 ],
 "Oppdater utdaterte": [
  "Update outdated",
  "Actualizar desactualizados"
 ],
 "Oversett alle": [
  "Translate all",
  "Traducir todo"
 ],
 "Oversettelseshandlingene gjelder alle aktive målspråk. «Oversett alle» erstatter også eksisterende oversettelser. Uferdig originaltekst oversettes ikke.": [
  "Translation actions apply to all active target languages. “Translate all” also replaces existing translations. Incomplete source text is not translated.",
  "Las acciones de traducción se aplican a todos los idiomas de destino activos. «Traducir todo» también sustituye las traducciones existentes. No se traduce texto original incompleto."
 ],
 "Oversett manglende og uferdige": [
  "Translate missing and incomplete",
  "Traducir faltantes e incompletos"
 ],
 "Jeg har gjennomgått dokumentene og oversettelsene og godkjenner dem for publisering.": [
  "I have reviewed the documents and translations and approve them for publication.",
  "He revisado los documentos y las traducciones y los apruebo para su publicación."
 ],
 "Godkjenn og lagre": [
  "Approve and save",
  "Aprobar y guardar"
 ],
 "Innstillingene publiseres offentlig. Ikke bruk hemmeligheter.": [
  "The settings are published publicly. Do not include secrets.",
  "Los ajustes se publican de forma pública. No incluyas secretos."
 ],
 "Bruk innstillinger": [
  "Apply settings",
  "Aplicar ajustes"
 ],
 "Jeg har gjennomgått innstillingene og dokumentene slik de er nå, og godkjenner dem for publisering.": [
  "I have reviewed the current settings and documents and approve them for publication.",
  "He revisado los ajustes y documentos actuales y los apruebo para su publicación."
 ],
 "Legg til / endre tilkobling": [
  "Add / change connection",
  "Añadir / cambiar conexión"
 ],
 "Kontrollpanel og rapporter": [
  "Dashboard and reports",
  "Panel e informes"
 ],
 "Åpne for å hente rapporter.": [
  "Open to retrieve reports.",
  "Abrir para obtener informes."
 ],
 "Moduler tildeles og oppdateres automatisk gjennom lisensserveren.": [
  "Modules are assigned and updated automatically through the license server.",
  "Los módulos se asignan y actualizan automáticamente a través del servidor de licencias."
 ],
 "Ingen moduler tildelt dette prosjektet.": [
  "No modules assigned to this project.",
  "No hay módulos asignados a este proyecto."
 ],
 "Modulen er ikke tilgjengelig.": [
  "The module is not available.",
  "El módulo no está disponible."
 ],
 "Velg en godkjent versjon under Oversikt → Moduler.": [
  "Select an approved version under Overview → Modules.",
  "Selecciona una versión aprobada en Resumen → Módulos."
 ],
 "Konfigurasjon og serverinstallasjon under Nettsteder → Innstillinger.": [
  "Configuration and server installation under Websites → Settings.",
  "Configuración e instalación en servidor en Sitios web → Ajustes."
 ],
 "Valgt versjon mangler kompatibel eller godkjent runtime. Kontroller modulversjon og tillitsliste.": [
  "The selected version lacks a compatible or approved runtime. Check the module version and trust list.",
  "La versión seleccionada carece de un entorno de ejecución compatible o aprobado. Comprueba la versión del módulo y la lista de confianza."
 ],
 "Valgt modulversjon mangler eller er ikke godkjent. Deaktiver på nettstedet eller importer og velg en gyldig versjon.": [
  "The selected module version is missing or not approved. Disable it on the website or import and select a valid version.",
  "Falta la versión seleccionada del módulo o no está aprobada. Desactívala en el sitio web o importa y selecciona una versión válida."
 ],
 "Velg en godkjent modulversjon for aktivering under nettstedinnstillinger.": [
  "Select an approved module version for activation in website settings.",
  "Selecciona una versión aprobada del módulo para activarla en los ajustes del sitio web."
 ],
 "Henter aktiv serverprofil …": [
  "Retrieving active server profile …",
  "Obteniendo perfil de servidor activo …"
 ],
 "Kun denne modulens kompatible serverfiler oppdateres. Krever SFTP. Manglende eierskapsmanifest kan gjenopprettes fra en verifisert lokal publiseringsbackup. Endret nettsideintegrasjon kan kreve ordinær publisering.": [
  "Only this module's compatible server files are updated. Requires SFTP. A missing ownership manifest can be restored from a verified local publication backup. Changed website integration may require a regular publication.",
  "Solo se actualizan los archivos de servidor compatibles de este módulo. Requiere SFTP. Un manifiesto de propiedad ausente se puede recuperar de una copia local de publicación verificada. Los cambios en la integración web pueden requerir una publicación normal."
 ],
 "Versjonen kan gjenopprettes senere. WSET kontrollerer at den ikke er i bruk. Filene beholdes for sikkerhetskopier.": [
  "The version can be restored later. WSET checks that it is not in use. Files are retained for backups.",
  "La versión puede restaurarse más adelante. WSET comprueba que no esté en uso. Se conservan los archivos para copias de seguridad."
 ],
 "Ikke aktiv": [
  "Inactive",
  "Inactivo"
 ],
 "Status ukjent": [
  "Status unknown",
  "Estado desconocido"
 ],
 "Dokumenter og innhold": [
  "Documents and content",
  "Documentos y contenido"
 ],
 "Kontroll og godkjenning": [
  "Review and approval",
  "Revisión y aprobación"
 ],
 "Ingen av de kontrollerte tjenestene er aktivert.": [
  "None of the checked services are enabled.",
  "Ninguno de los servicios comprobados está activado."
 ],
 "Lagret innhold er gjennomgått. Endringer krever ny godkjenning.": [
  "Saved content has been reviewed. Changes require new approval.",
  "El contenido guardado se ha revisado. Los cambios requieren una nueva aprobación."
 ],
 "Innholdet må gjennomgås før publisering.": [
  "Content must be reviewed before publication.",
  "El contenido debe revisarse antes de publicar."
 ],
 "Utfylt · må gjennomgås": [
  "Completed · review required",
  "Completado · requiere revisión"
 ],
 "Ingen aktive språk": [
  "No active languages",
  "No hay idiomas activos"
 ],
 "Nettstedet har ingen aktive språk.": [
  "The website has no active languages.",
  "El sitio web no tiene idiomas activos."
 ],
 "Nettstedet har en ugyldig aktiv språkkode.": [
  "The website has an invalid active language code.",
  "El sitio web tiene un código de idioma activo no válido."
 ],
 "Nettstedets standardspråk er ikke aktivt.": [
  "The website's default language is not active.",
  "El idioma predeterminado del sitio web no está activo."
 ],
 "Innholdet er utfylt. Du kan nå godkjenne og lagre i én operasjon.": [
  "The content is complete. You can now approve and save in one operation.",
  "El contenido está completo. Ahora puedes aprobarlo y guardarlo en una sola operación."
 ],
 "Oversettelsen passer ikke i feltet.": [
  "The translation does not fit in the field.",
  "La traducción no cabe en el campo."
 ],
 "Kjøres automatisk ved generering og publisering.": [
  "Runs automatically during generation and publication.",
  "Se ejecuta automáticamente durante la generación y publicación."
 ],
 "Kunne ikke hente modulrapport.": [
  "Could not retrieve module report.",
  "No se pudo obtener el informe del módulo."
 ],
 "Hent på nytt": [
  "Retrieve again",
  "Volver a obtener"
 ],
 "Nøklene lagres kryptert på denne PC-en, separat fra prosjektet. Bruk eksisterende serverprofil med godkjent SFTP og PHP CLI.": [
  "Keys are stored encrypted on this PC, separately from the project. Use an existing server profile with approved SFTP and PHP CLI.",
  "Las claves se guardan cifradas en este PC, separadas del proyecto. Utiliza un perfil de servidor existente con SFTP y PHP CLI aprobados."
 ],
 "Hent serverprofil": [
  "Get server profile",
  "Obtener perfil de servidor"
 ],
 "Koble til en SFTP-server under Server / Publisering i WSET først. Ingen ekstern terminal er nødvendig.": [
  "Connect to an SFTP server under Server / Publication in WSET first. No external terminal is required.",
  "Conéctate primero a un servidor SFTP en Servidor / Publicación de WSET. No se necesita una terminal externa."
 ],
 "Registrer nettstedets HTTPS-domene i prosjektinformasjonen først.": [
  "Register the website's HTTPS domain in the project information first.",
  "Registra primero el dominio HTTPS del sitio en la información del proyecto."
 ],
 "Offentlig mappe": [
  "Public folder",
  "Carpeta pública"
 ],
 "Kontroller målet før lagring eller serverhandling.": [
  "Check the destination before saving or performing a server action.",
  "Comprueba el destino antes de guardar o realizar una acción en el servidor."
 ],
 "Lokal nøkkel lagret": [
  "Local key saved",
  "Clave local guardada"
 ],
 "Ingen lokal nøkkel": [
  "No local key",
  "No hay clave local"
 ],
 "Kontroller lokale nøkler": [
  "Check local keys",
  "Comprobar claves locales"
 ],
 "Lokal nøkkelstatus – ikke en server- eller tilkoblingstest.": [
  "Local key status – not a server or connection test.",
  "Estado de clave local; no es una prueba del servidor ni de la conexión."
 ],
 "Oppgi en privat nøkkel.": [
  "Enter a private key.",
  "Introduce una clave privada."
 ],
 "Nøkkel lagret lokalt, ikke overført til serveren.": [
  "Key stored locally, not transferred to the server.",
  "Clave guardada localmente, no transferida al servidor."
 ],
 "Lokal nøkkel slettet. Eventuell serverkonfigurasjon er uendret.": [
  "Local key deleted. Any server configuration remains unchanged.",
  "Clave local eliminada. La configuración del servidor permanece sin cambios."
 ],
 "Lagre de offentlige modulinnstillingene, generer og publiser hele nettstedet før serverhandlinger. Test og aktivering kan bruke leverandørens kvote.": [
  "Save the public module settings, generate and publish the entire website before server actions. Testing and activation may consume the provider's quota.",
  "Guarda los ajustes públicos del módulo, genera y publica todo el sitio antes de realizar acciones en el servidor. Las pruebas y la activación pueden consumir la cuota del proveedor."
 ],
 "Utfører privat serverhandling …": [
  "Performing private server action …",
  "Ejecutando acción privada en servidor …"
 ],
 "Ikke kontrollert for dette målet": [
  "Not checked for this destination",
  "Sin comprobar para este destino"
 ],
 "Servermålet er endret. Kontroller lokale nøkler på nytt.": [
  "The server destination has changed. Check local keys again.",
  "El destino del servidor ha cambiado. Vuelve a comprobar las claves locales."
 ],
 "Velg kontomappe og webrot.": [
  "Select the account folder and web root.",
  "Selecciona la carpeta de cuenta y la raíz web."
 ],
 "Oppdater rapport": [
  "Refresh report",
  "Actualizar informe"
 ],
 "Lokal API-nøkkel lagret": [
  "Local API key saved",
  "Clave API local guardada"
 ],
 "Ingen lokal API-nøkkel": [
  "No local API key",
  "No hay clave API local"
 ],
 "Nøkkelhandling mislyktes.": [
  "Key action failed.",
  "Error en la acción sobre la clave."
 ],
 "Lagre nøkkel": [
  "Save key",
  "Guardar clave"
 ],
 "Slett nøkkel": [
  "Delete key",
  "Eliminar clave"
 ],
 "Ingen rapport for valgt versjon og innstillinger.": [
  "No report for the selected version and settings.",
  "No hay informe para la versión y ajustes seleccionados."
 ],
 "Ingen meldinger.": [
  "No messages.",
  "No hay mensajes."
 ],
 "Ingen måledata.": [
  "No measurement data.",
  "No hay datos de medición."
 ],
 "Måling": [
  "Measurement",
  "Medición"
 ],
 "Modulpakke mangler eller er ikke tilgjengelig": [
  "Module package missing or unavailable",
  "Falta el paquete del módulo o no está disponible"
 ],
 "Velg en modulversjon.": [
  "Choose a module version.",
  "Selecciona una versión del módulo."
 ],
 "Modulversjonen er flyttet til papirkurven.": [
  "The module version was moved to the recycle bin.",
  "La versión del módulo se ha movido a la papelera."
 ],
 "For Smart Assistant 2.2 oppdateres også lagrede assistentinnstillinger via samme knapp.": [
  "For Smart Assistant 2.2, saved assistant settings are also updated using the same button.",
  "En Smart Assistant 2.2, los ajustes guardados del asistente también se actualizan con el mismo botón."
 ],
 "Ingen aktiv servertilkobling": [
  "No active server connection",
  "No hay conexión activa con el servidor"
 ],
 "Koble til riktig nettsted under Server / FTP.": [
  "Connect to the correct website under Server / FTP.",
  "Conéctate al sitio web correcto en Servidor / FTP."
 ],
 "Serveroperasjon pågår. Prøv igjen når den er ferdig.": [
  "Server operation in progress. Try again when finished.",
  "Operación del servidor en curso. Inténtalo cuando termine."
 ],
 "Serverprofil klar. Nettstedets eierskap kontrolleres før overføring.": [
  "Server profile ready. Website ownership is checked before transfer.",
  "Perfil de servidor listo. Se comprueba la propiedad del sitio antes de transferir."
 ],
 "Kunne ikke hente serverprofil": [
  "Could not retrieve server profile",
  "No se pudo obtener el perfil de servidor"
 ],
 "Serverinstallasjon er ikke inkludert i lisensen.": [
  "Server installation is not included in the license.",
  "La instalación en servidor no está incluida en la licencia."
 ],
 "Lagre modulinnstillingene før serverinstallasjon.": [
  "Save module settings before server installation.",
  "Guarda los ajustes del módulo antes de instalarlo en el servidor."
 ],
 "Serverprofilen er endret. Kontroller målet og trykk på nytt.": [
  "The server profile has changed. Check the destination and press again.",
  "El perfil del servidor ha cambiado. Comprueba el destino y vuelve a pulsar."
 ],
 "Avbrutt – ingen filer endret.": [
  "Cancelled – no files changed.",
  "Cancelado; no se han modificado archivos."
 ],
 "Ikke installert": [
  "Not installed",
  "Sin instalar"
 ],
 "En jobb pågår.": [
  "A job is in progress.",
  "Hay una tarea en curso."
 ],
 "Ollama er ikke tilgjengelig. Installer og start Ollama.": [
  "Ollama is not available. Install and start Ollama.",
  "Ollama no está disponible. Instala e inicia Ollama."
 ],
 "Modell installert. Test oversettelse for å verifisere.": [
  "Model installed. Test translation to verify.",
  "Modelo instalado. Prueba la traducción para verificarlo."
 ],
 "Modell ikke innlastet eller status ukjent": [
  "Model not loaded or status unknown",
  "Modelo sin cargar o estado desconocido"
 ],
 "Nedlasting avbrutt. Last ned igjen for å fortsette dersom Ollama har beholdt delene.": [
  "Download cancelled. Download again to resume if Ollama has retained the parts.",
  "Descarga cancelada. Vuelve a descargar para continuar si Ollama ha conservado las partes."
 ],
 "Ingen oversettelse returnert.": [
  "No translation returned.",
  "No se recibió ninguna traducción."
 ],
 "Gjenbrukt fra buffer.": [
  "Reused from cache.",
  "Reutilizado de la caché."
 ],
 "Handlingen kunne ikke fullføres.": [
  "The action could not be completed.",
  "No se pudo completar la acción."
 ],
 "En bekreftelse pågår allerede.": [
  "A confirmation is already in progress.",
  "Ya hay una confirmación en curso."
 ],
 "Du har en ulagret boligkladd": [
  "You have an unsaved property draft",
  "Tienes un borrador de vivienda sin guardar"
 ],
 "Du har ulagrede endringer": [
  "You have unsaved changes",
  "Tienes cambios sin guardar"
 ],
 "Installer ny versjon": [
  "Install new version",
  "Instalar nueva versión"
 ],
 "Lagre boligkladden før WSET oppdateres?": [
  "Save the property draft before updating WSET?",
  "¿Guardar el borrador de la vivienda antes de actualizar WSET?"
 ],
 "Lagre endringene i det aktive prosjektet før WSET oppdateres?": [
  "Save changes to the active project before updating WSET?",
  "¿Guardar los cambios del proyecto activo antes de actualizar WSET?"
 ],
 "WSET lastes ned, verifiseres og startes på nytt etter installasjon.": [
  "WSET is downloaded, verified and restarted after installation.",
  "WSET se descarga, se verifica y se reinicia tras la instalación."
 ],
 "Lagre og fortsett": [
  "Save and continue",
  "Guardar y continuar"
 ],
 "Lagre og oppdater": [
  "Save and update",
  "Guardar y actualizar"
 ],
 "Bytt til PIN-kode": [
  "Switch to PIN code",
  "Cambiar a código PIN"
 ],
 "Lås opp passordhvelvet": [
  "Unlock password vault",
  "Desbloquear la bóveda de contraseñas"
 ],
 "Oppgi tidligere hovedkode og velg en ny 6-sifret PIN-kode. Lagrede passord beholdes.": [
  "Enter the previous master code and choose a new six-digit PIN. Saved passwords are retained.",
  "Introduce el código maestro anterior y elige un nuevo PIN de seis dígitos. Se conservan las contraseñas guardadas."
 ],
 "Opprett en 6-sifret PIN-kode for Password Vault.": [
  "Create a six-digit PIN for Password Vault.",
  "Crea un PIN de seis dígitos para Password Vault."
 ],
 "Bytt og lås opp": [
  "Switch and unlock",
  "Cambiar y desbloquear"
 ],
 "Opprett og lås opp": [
  "Create and unlock",
  "Crear y desbloquear"
 ],
 "Passord kopiert. Utklippstavlen tømmes etter 30 sekunder hvis uendret.": [
  "Password copied. The clipboard is cleared after 30 seconds if unchanged.",
  "Contraseña copiada. El portapapeles se vacía tras 30 segundos si no ha cambiado."
 ],
 "Ny oppføring": [
  "New entry",
  "Nueva entrada"
 ],
 "Eksisterende WSET-oppføring. Endres i originalinnstillingene.": [
  "Existing WSET entry. Change it in its original settings.",
  "Entrada existente de WSET. Modifícala en sus ajustes originales."
 ],
 "Kryptert sikkerhetskopi lagret. Inneholder bare egne oppføringer.": [
  "Encrypted backup saved. Contains only your own entries.",
  "Copia de seguridad cifrada guardada. Solo contiene entradas propias."
 ],
 "Arkivert (status)": [
  "Archived (status)",
  "Archivado (estado)"
 ],
 "Ikke relevant": [
  "Not applicable",
  "No aplicable"
 ],
 "Prosjektoppfølging": [
  "Project follow-up",
  "Seguimiento del proyecto"
 ],
 "Teknisk validering er ikke utført.": [
  "Technical validation has not been performed.",
  "No se ha realizado la validación técnica."
 ],
 "Validering bestått": [
  "Validation passed",
  "Validación superada"
 ],
 "Validering ikke bestått": [
  "Validation failed",
  "Validación no superada"
 ],
 "Kontroller lagret nettsted": [
  "Check saved website",
  "Comprobar sitio guardado"
 ],
 "Kontrollerer lagret prosjekt, ikke serveren eller ulagrede endringer. Kjør på nytt etter bilde- eller filendringer.": [
  "Checks the saved project, not the server or unsaved changes. Run again after image or file changes.",
  "Comprueba el proyecto guardado, no el servidor ni los cambios sin guardar. Vuelve a ejecutarlo después de cambiar imágenes o archivos."
 ],
 "Fremdrift beregnes fra relevante sjekkpunkter, teknisk validering og godkjenning. Status er manuell. Arkivert flytter ingen filer.": [
  "Progress is calculated from relevant checkpoints, technical validation and approval. Status is manual. Archived does not move any files.",
  "El progreso se calcula a partir de los puntos de control pertinentes, la validación técnica y la aprobación. El estado es manual. Archivar no mueve archivos."
 ],
 "Ingen registrerte hendelser. Historikk registreres fra rc.50.": [
  "No recorded events. History is recorded from rc.50.",
  "No hay eventos registrados. El historial se registra desde rc.50."
 ],
 "Nettsideoverføring": [
  "Website transfer",
  "Transferencia del sitio web"
 ],
 "Nybygg – overføring": [
  "New builds – transfer",
  "Obra nueva – transferencia"
 ],
 "Bruktboliger – overføring": [
  "Resale properties – transfer",
  "Propiedades de segunda mano – transferencia"
 ],
 "Delvis fullført": [
  "Partially completed",
  "Completado parcialmente"
 ],
 "Vis flere": [
  "Show more",
  "Mostrar más"
 ],
 "Prosjektmappen med nettsideinnhold og lokale prosjektdata flyttes til papirkurven og fjernes fra Mine prosjekter.": [
  "The project folder with website content and local project data is moved to the recycle bin and removed from My projects.",
  "La carpeta del proyecto con el contenido web y los datos locales se mueve a la papelera y se elimina de Mis proyectos."
 ],
 "Det aktive prosjektet lukkes. Ulagrede endringer må lagres før sletting.": [
  "The active project is closed. Unsaved changes must be saved before deletion.",
  "El proyecto activo se cierra. Los cambios pendientes deben guardarse antes de eliminarlo."
 ],
 "Sikkerhetskopier, maler, eksportfiler, serverprofiler og publiserte nettsteder beholdes. Hvis papirkurven ikke er tilgjengelig, avbrytes slettingen.": [
  "Backups, templates, exports, server profiles and published websites are retained. If the recycle bin is unavailable, deletion is cancelled.",
  "Se conservan las copias de seguridad, plantillas, exportaciones, perfiles del servidor y sitios publicados. Si la papelera no está disponible, se cancela la eliminación."
 ],
 "Prosjekt flyttet til papirkurven.": [
  "Project moved to the recycle bin.",
  "Proyecto movido a la papelera."
 ],
 "Malversjon ikke i biblioteket": [
  "Template version not in library",
  "Versión de plantilla ausente de la biblioteca"
 ],
 "Nyere versjon krever støttet renderer": [
  "Newer version requires a supported renderer",
  "La versión más reciente requiere un renderizador compatible"
 ],
 "Malmappen kunne ikke skannes fullstendig": [
  "The template folder could not be fully scanned",
  "No se pudo analizar completamente la carpeta de plantillas"
 ],
 "Godkjenning registrert": [
  "Approval recorded",
  "Aprobación registrada"
 ],
 "Lagret nettsted endret siden overføring": [
  "Saved website changed since transfer",
  "El sitio guardado ha cambiado desde la transferencia"
 ],
 "Lagret prosjektinnhold uendret siden overføring": [
  "Saved project content unchanged since transfer",
  "Contenido guardado del proyecto sin cambios desde la transferencia"
 ],
 "Ingen sikre kandidater funnet.": [
  "No safe candidates found.",
  "No se encontraron candidatos seguros."
 ],
 "Avbrutt prosjektlås er fjernet.": [
  "Interrupted project lock removed.",
  "Se ha eliminado el bloqueo de proyecto interrumpido."
 ],
 "Ingen uferdig lagringsjournal funnet.": [
  "No unfinished save journal found.",
  "No se encontró un diario de guardado incompleto."
 ],
 "Publisert (status)": [
  "Published (status)",
  "Publicado (estado)"
 ],
 "Prosjektmappen er ikke tilgjengelig.": [
  "The project folder is not available.",
  "La carpeta del proyecto no está disponible."
 ],
 "Bruk bare maler fra kilder du stoler på": [
  "Only use templates from sources you trust",
  "Utiliza solo plantillas de fuentes de confianza"
 ],
 "Det opprettes en selvstendig prosjektkopi. Originalmalen forblir uendret. Ved publisering kan prosjektets byggeskripter kjøres.": [
  "A standalone project copy is created. The original template remains unchanged. Project build scripts may run during publication.",
  "Se crea una copia independiente del proyecto. La plantilla original permanece sin cambios. Al publicar pueden ejecutarse los scripts de compilación del proyecto."
 ],
 "Kontroller teksten og stilen i forhåndsvisningen. Egne stiler beholdes; eventuelle justeringer kan gjøres i Rediger etter oppdateringen.": [
  "Check the text and style in the preview. Custom styles are retained; adjustments can be made in Edit after the update.",
  "Comprueba el texto y el estilo en la vista previa. Se conservan los estilos personalizados; puedes ajustarlos en Editar después de actualizar."
 ],
 "Kontroller at egen tekst vises riktig på berørt side og språk i forhåndsvisningen. Originalverdien beholdes.": [
  "Check that your text is displayed correctly on the affected page and language in the preview. The original value is retained.",
  "Comprueba que tu texto se muestra correctamente en la página e idioma afectados. Se conserva el valor original."
 ],
 "Kontroller bildet i forhåndsvisningen. Ved filkonflikt beholdes prosjektets bilde.": [
  "Check the image in the preview. In a file conflict, the project's image is retained.",
  "Comprueba la imagen en la vista previa. Si hay conflicto de archivos, se conserva la imagen del proyecto."
 ],
 "Kontroller modulvisningen. Test serverfunksjonen separat etter publisering; konfigurasjonen beholdes.": [
  "Check the module display. Test server functionality separately after publication; the configuration is retained.",
  "Comprueba la visualización del módulo. Prueba la función del servidor por separado después de publicar; se conserva la configuración."
 ],
 "Klargjør kandidaten og gjennomgå forhåndsvisningen. WSET utfører den tekniske byggkontrollen ved godkjenning.": [
  "Prepare the candidate and review the preview. WSET performs the technical build check upon approval.",
  "Prepara el candidato y revisa la vista previa. WSET realiza la comprobación técnica de compilación al aprobar."
 ],
 "Gjennomgå opplysningen og forhåndsvisningen. Prosjektverdien beholdes; hvis funksjonen ikke er riktig, avbryt og korriger prosjektet eller malen.": [
  "Review the information and preview. The project value is retained; if the function is incorrect, cancel and correct the project or template.",
  "Revisa la información y la vista previa. Se conserva el valor del proyecto; si la función no es correcta, cancela y corrige el proyecto o la plantilla."
 ],
 "Kontroller at den angitte bildefilen finnes i prosjektet eller målmalen. Kjør ny kontroll etter retting.": [
  "Check that the specified image file exists in the project or target template. Run the check again after correction.",
  "Comprueba que el archivo de imagen indicado exista en el proyecto o la plantilla de destino. Repite la comprobación tras corregirlo."
 ],
 "Kontroller den angitte tekst- eller stilbindingen i prosjektet og målmalen. Ikke fjern egne data bare for å omgå kontrollen.": [
  "Check the specified text or style binding in the project and target template. Do not remove your own data merely to bypass the check.",
  "Comprueba el vínculo de texto o estilo indicado en el proyecto y la plantilla de destino. No elimines tus datos solo para eludir la comprobación."
 ],
 "Rett det angitte avviket i prosjektet eller målmalen, lagre og kjør ny kompatibilitetskontroll.": [
  "Correct the indicated discrepancy in the project or target template, save and run a new compatibility check.",
  "Corrige la discrepancia indicada en el proyecto o la plantilla de destino, guarda y vuelve a comprobar la compatibilidad."
 ],
 "Oppdater nettsidemal": [
  "Update website template",
  "Actualizar plantilla web"
 ],
 "Malbytte er blokkert av ett eller flere kontrollpunkter.": [
  "Template switching is blocked by one or more checkpoints.",
  "El cambio de plantilla está bloqueado por uno o más puntos de control."
 ],
 "Blokkeringer og avklaringer": [
  "Blockers and clarifications",
  "Bloqueos y aclaraciones"
 ],
 "Denne malversjonen kan ikke aktiveres som oppdatering. Velg en nyere versjon.": [
  "This template version cannot be activated as an update. Choose a newer version.",
  "Esta versión de plantilla no se puede activar como actualización. Elige una versión más reciente."
 ],
 "Klargjør oppdatering": [
  "Prepare update",
  "Preparar actualización"
 ],
 "Klargjør malbytte": [
  "Prepare template switch",
  "Preparar cambio de plantilla"
 ],
 "Ugyldig forhåndsvisning.": [
  "Invalid preview.",
  "Vista previa no válida."
 ],
 "Forhåndsvisning av nytt design": [
  "Preview of new design",
  "Vista previa del nuevo diseño"
 ],
 "Side og språk": [
  "Page and language",
  "Página e idioma"
 ],
 "Legges til": [
  "To be added",
  "Se añadirá"
 ],
 "Utgått renderer (original i sikkerhetskopi)": [
  "Retired renderer (original in backup)",
  "Renderizador obsoleto (original en copia de seguridad)"
 ],
 "Gjennomgå avklaringer, filendringer og forhåndsvisning. Egne stiler og prosjektbilder beholdes. Byggkode godkjennes én gang før aktivering.": [
  "Review clarifications, file changes and preview. Custom styles and project images are retained. Build code is approved once before activation.",
  "Revisa las aclaraciones, cambios de archivos y vista previa. Se conservan los estilos personalizados e imágenes del proyecto. El código de compilación se aprueba una vez antes de activar."
 ],
 "Oppdater mal": [
  "Update template",
  "Actualizar plantilla"
 ],
 "Lukk og kjør ny kontroll": [
  "Close and run another check",
  "Cerrar y volver a comprobar"
 ],
 "Oppdateringer for aktivt prosjekt": [
  "Updates for active project",
  "Actualizaciones del proyecto activo"
 ],
 "Gjeldende malversjon finnes ikke i biblioteket.": [
  "The current template version is not in the library.",
  "La versión actual de la plantilla no está en la biblioteca."
 ],
 "Nyere malversjon finnes, men rendereren støttes ikke.": [
  "A newer template version exists, but the renderer is not supported.",
  "Hay una versión de plantilla más reciente, pero el renderizador no es compatible."
 ],
 "Malmappen kunne ikke skannes fullstendig.": [
  "The template folder could not be fully scanned.",
  "No se pudo analizar completamente la carpeta de plantillas."
 ],
 "Versjonskonflikt i biblioteket. Konfliktversjoner kan ikke brukes.": [
  "Version conflict in the library. Conflicting versions cannot be used.",
  "Conflicto de versiones en la biblioteca. Las versiones en conflicto no se pueden utilizar."
 ],
 "Ingen forsideforhåndsvisning": [
  "No front page preview",
  "Sin vista previa de portada"
 ],
 "Kun visuell forhåndsvisning – renderer støttes ikke.": [
  "Visual preview only – renderer not supported.",
  "Solo vista previa visual; renderizador no compatible."
 ],
 "Kontroller kompatibilitet": [
  "Check compatibility",
  "Comprobar compatibilidad"
 ],
 "Kunne ikke lese forsidebildet": [
  "Could not read the cover image",
  "No se pudo leer la imagen de portada"
 ],
 "Ingen maler funnet. Legg en mal-ZIP i malmappen eller importer en.": [
  "No templates found. Place a template ZIP in the template folder or import one.",
  "No se encontraron plantillas. Coloca un ZIP de plantilla en la carpeta de plantillas o importa uno."
 ],
 "Laster forhåndsvisning …": [
  "Loading preview …",
  "Cargando vista previa …"
 ],
 "Interaktiv malforhåndsvisning": [
  "Interactive template preview",
  "Vista previa interactiva de plantilla"
 ],
 "Ingen lagret forhåndsvisning for denne enheten.": [
  "No saved preview for this device.",
  "No hay vista previa guardada para este dispositivo."
 ],
 "Lagret skjermbilde · hele bildet kan scrolles.": [
  "Saved screenshot · scroll to view the full image.",
  "Captura guardada · desplázate para ver la imagen completa."
 ],
 "Laster interaktiv forhåndsvisning …": [
  "Loading interactive preview …",
  "Cargando vista previa interactiva …"
 ],
 "Skrivebeskyttet lokal forhåndsvisning. Serverfunksjoner og eksterne ressurser er deaktivert.": [
  "Read-only local preview. Server functions and external resources are disabled.",
  "Vista previa local de solo lectura. Las funciones del servidor y los recursos externos están desactivados."
 ],
 "Interaktiv forhåndsvisning er ikke tilgjengelig.": [
  "Interactive preview is not available.",
  "La vista previa interactiva no está disponible."
 ],
 "Ugyldig forhåndsvisningsadresse.": [
  "Invalid preview address.",
  "Dirección de vista previa no válida."
 ],
 "Vis ZIP i Utforsker": [
  "Show ZIP in File Explorer",
  "Mostrar ZIP en el Explorador de archivos"
 ],
 "WSET starter på nytt.": [
  "WSET is restarting.",
  "WSET se está reiniciando."
 ],
 "Ingen registrerte strukturfeil.": [
  "No recorded structural errors.",
  "No hay errores estructurales registrados."
 ],
 "Kan avbrytes": [
  "Can be cancelled",
  "Se puede cancelar"
 ],
 "fil- og mappeendringer behandlet": [
  "file and folder changes processed",
  "cambios de archivos y carpetas procesados"
 ],
 "filer kontrollert og kopiert": [
  "files checked and copied",
  "archivos comprobados y copiados"
 ],
 "Ny markør": [
  "New marker",
  "Nuevo marcador"
 ],
 "Ingen statistikk tilgjengelig": [
  "No statistics available",
  "No hay estadísticas disponibles"
 ],
 "Aktiver modulen, generer nettstedet, installer privat serverkonfigurasjon og publiser. Data vises etter en vellykket HTTPS-synkronisering.": [
  "Enable the module, generate the website, install the private server configuration and publish. Data appears after a successful HTTPS synchronisation.",
  "Activa el módulo, genera el sitio web, instala la configuración privada del servidor y publica. Los datos aparecen tras una sincronización HTTPS correcta."
 ],
 "Hendelser og kampanjer": [
  "Events and campaigns",
  "Eventos y campañas"
 ],
 "Tallene omfatter registrerte besøk etter samtykke. Besøk er estimater, ikke unike personer. Sammenligninger gjelder registrerte målinger; inneværende dag kan være ufullstendig.": [
  "Figures include visits recorded after consent. Visits are estimates, not unique people. Comparisons use recorded measurements; the current day may be incomplete.",
  "Las cifras incluyen visitas registradas tras el consentimiento. Las visitas son estimaciones, no personas únicas. Las comparaciones se basan en mediciones registradas; el día actual puede estar incompleto."
 ],
 "Besøksmønster": [
  "Visit patterns",
  "Patrones de visitas"
 ],
 "Besøk per time (UTC)": [
  "Visits per hour (UTC)",
  "Visitas por hora (UTC)"
 ],
 "Besøk per time · UTC": [
  "Visits per hour · UTC",
  "Visitas por hora · UTC"
 ],
 "Timeserie tilgjengelig ved valg av siste 24 timer.": [
  "Hourly series available when selecting the last 24 hours.",
  "Serie horaria disponible al seleccionar las últimas 24 horas."
 ],
 "Ingen tidsserie tilgjengelig for valgt periode.": [
  "No time series available for the selected period.",
  "No hay serie temporal disponible para el período seleccionado."
 ],
 "Slett markør": [
  "Delete marker",
  "Eliminar marcador"
 ],
 "Startdato (UTC)": [
  "Start date (UTC)",
  "Fecha de inicio (UTC)"
 ],
 "Måleperiode": [
  "Measurement period",
  "Período de medición"
 ],
 "Lagre markør": [
  "Save marker",
  "Guardar marcador"
 ],
 "Kun samtykkebaserte registreringer. Fordelingene er uavhengige, ikke kombinasjoner av søkefiltre. Lokale annonsetitler er veiledende; ukjente ID-er beholdes.": [
  "Consent-based records only. Distributions are independent, not combinations of search filters. Local listing titles are indicative; unknown IDs are retained.",
  "Solo registros basados en consentimiento. Las distribuciones son independientes, no combinaciones de filtros. Los títulos locales de anuncios son orientativos; se conservan los ID desconocidos."
 ],
 "Områdeinteresse": [
  "Area interest",
  "Interés por zonas"
 ],
 "Utvikling gjelder områdesidevisninger. Separate målinger, ikke summert. Kun entydige geografiske koblinger samles. — betyr utilgjengelig måling.": [
  "Trends refer to area page views. Separate measurements, not summed. Only unambiguous geographic links are aggregated. — indicates unavailable measurement.",
  "La evolución se refiere a las vistas de páginas de zonas. Mediciones independientes, sin sumar. Solo se agrupan enlaces geográficos inequívocos. — indica medición no disponible."
 ],
 "Ingen registrerte områder i perioden.": [
  "No areas recorded in the period.",
  "No hay zonas registradas en el período."
 ],
 "Områdevisninger på kart": [
  "Area views on map",
  "Visualizaciones de zonas en el mapa"
 ],
 "Interaktivt områdekart": [
  "Interactive area map",
  "Mapa interactivo de zonas"
 ],
 "Detaljert tidsserie er ikke tilgjengelig for denne perioden.": [
  "Detailed time series is not available for this period.",
  "La serie temporal detallada no está disponible para este período."
 ],
 "Etterspurte områder": [
  "Searched areas",
  "Zonas solicitadas"
 ],
 "Ingen registrerte områdesøk.": [
  "No area searches recorded.",
  "No hay búsquedas de zonas registradas."
 ],
 "Uten treff": [
  "No results",
  "Sin resultados"
 ],
 "Mest brukte søkeord": [
  "Most used search terms",
  "Términos de búsqueda más usados"
 ],
 "Ingen tilgjengelig søkeordstatistikk for perioden. Krever Analytics v1.5.3 eller nyere og nye registreringer.": [
  "No search-term statistics available for the period. Requires Analytics v1.5.3 or later and new records.",
  "No hay estadísticas de términos de búsqueda disponibles para el período. Requiere Analytics v1.5.3 o posterior y nuevos registros."
 ],
 "Søkeord": [
  "Search terms",
  "Términos de búsqueda"
 ],
 "Søk ↓": [
  "Searches ↓",
  "Búsquedas ↓"
 ],
 "Slett søkefrase fra alle perioder": [
  "Delete search phrase from all periods",
  "Eliminar frase de búsqueda de todos los períodos"
 ],
 "Slett søkefrase": [
  "Delete search phrase",
  "Eliminar frase de búsqueda"
 ],
 "Basert på registrerte søk, ikke en prognose.": [
  "Based on recorded searches, not a forecast.",
  "Basado en búsquedas registradas, no en una previsión."
 ],
 "Søkestatistikk": [
  "Search statistics",
  "Estadísticas de búsqueda"
 ],
 "Søkekategori": [
  "Search category",
  "Categoría de búsqueda"
 ],
 "Kriterier kan forekomme i samme søk. Andel beregnes mot tilgjengelig målegrunnlag. — betyr ikke målt eller ikke relevant.": [
  "Criteria can occur in the same search. Share is calculated against the available measurement base. — means not measured or not applicable.",
  "Los criterios pueden aparecer en la misma búsqueda. La proporción se calcula sobre la base de medición disponible. — significa no medido o no aplicable."
 ],
 "Ingen registrert søkestatistikk.": [
  "No search statistics recorded.",
  "No hay estadísticas de búsqueda registradas."
 ],
 "Boligpreferanser": [
  "Property preferences",
  "Preferencias de vivienda"
 ],
 "Ingen registrerte målinger i valgt kategori.": [
  "No measurements recorded in the selected category.",
  "No hay mediciones registradas en la categoría seleccionada."
 ],
 "Fordeling ikke tilgjengelig: målegrunnlaget stemmer ikke med totaltallet.": [
  "Distribution unavailable: the measurement base does not match the total.",
  "Distribución no disponible: la base de medición no coincide con el total."
 ],
 "Andel av registrerte hendelser i valgt måling. Kataloginformasjon viser dagens opplysninger, ikke historiske priser. Ukjente ID-er beholdes.": [
  "Share of recorded events in the selected metric. Catalogue information shows current details, not historic prices. Unknown IDs are retained.",
  "Proporción de eventos registrados en la métrica seleccionada. La información del catálogo muestra datos actuales, no precios históricos. Se conservan los ID desconocidos."
 ],
 "Ingen registrerte eiendomshendelser i perioden.": [
  "No property events recorded in the period.",
  "No hay eventos inmobiliarios registrados en el período."
 ],
 "Målingen er ikke tilgjengelig for perioden. Krever aktivt analyseområde og gyldig rapport.": [
  "The measurement is unavailable for the period. Requires an active analysis area and valid report.",
  "La medición no está disponible para el período. Requiere un área de análisis activa y un informe válido."
 ],
 "Ingen registrerte hendelser i perioden.": [
  "No events recorded in the period.",
  "No hay eventos registrados en el período."
 ],
 "Basert på registrert AI-bruk, ikke en prognose.": [
  "Based on recorded AI use, not a forecast.",
  "Basado en el uso de IA registrado, no en una previsión."
 ],
 "API-bruk (kun målte verdier)": [
  "API usage (measured values only)",
  "Uso de API (solo valores medidos)"
 ],
 "Møbelpakkeaktivitet": [
  "Furniture package activity",
  "Actividad de paquetes de muebles"
 ],
 "Møbelpakkeaktivitet – statistikk": [
  "Furniture package activity – statistics",
  "Actividad de paquetes de muebles – estadísticas"
 ],
 "Andel av valgt måling. Ukjente pakke-ID-er beholdes.": [
  "Share of selected metric. Unknown package IDs are retained.",
  "Proporción de la métrica seleccionada. Se conservan los ID de paquetes desconocidos."
 ],
 "Basert på registrerte hendelser, ikke en prognose.": [
  "Based on recorded events, not a forecast.",
  "Basado en eventos registrados, no en una previsión."
 ],
 "Vis alle": [
  "Show all",
  "Mostrar todos"
 ],
 "Bekreftede boligforespørsler": [
  "Confirmed property enquiries",
  "Solicitudes de vivienda confirmadas"
 ],
 "Antall ↓": [
  "Count ↓",
  "Cantidad ↓"
 ],
 "Ingen registrerte boligforespørsler.": [
  "No property enquiries recorded.",
  "No hay solicitudes de vivienda registradas."
 ],
 "Ingen tilgjengelig verifisert måling. Tidligere rapporterte innsendinger per eiendom vises i Kontaktaktivitet.": [
  "No verified measurement available. Previously reported submissions per property appear in Contact activity.",
  "No hay mediciones verificadas disponibles. Los envíos anteriores por propiedad aparecen en Actividad de contacto."
 ],
 "Rapportspråk": [
  "Report language",
  "Idioma del informe"
 ],
 "Sammenlign med forrige periode": [
  "Compare with previous period",
  "Comparar con el período anterior"
 ],
 "Inkluder hendelsesmarkører": [
  "Include event markers",
  "Incluir marcadores de eventos"
 ],
 "Automatisk analyse og konklusjon": [
  "Automatic analysis and conclusion",
  "Análisis y conclusión automáticos"
 ],
 "Kommentarer til rapporten": [
  "Report comments",
  "Comentarios del informe"
 ],
 "CSV er rådata for valgt kategori, ikke en PDF-rapport.": [
  "CSV is raw data for the selected category, not a PDF report.",
  "CSV contiene datos sin procesar de la categoría seleccionada, no un informe PDF."
 ],
 "Forhåndsvis rapport": [
  "Preview report",
  "Vista previa del informe"
 ],
 "Manglende statistikk vises som «–». Kampanjemåling inkluderes når en hendelse er målt i denne økten.": [
  "Missing statistics appear as «–». Campaign measurement is included when an event is measured in this session.",
  "Las estadísticas ausentes se muestran como «–». La medición de campañas se incluye cuando se mide un evento en esta sesión."
 ],
 "Rapporthistorikk ikke tilgjengelig.": [
  "Report history unavailable.",
  "Historial de informes no disponible."
 ],
 "Rapportaktivitet ikke tilgjengelig.": [
  "Report activity unavailable.",
  "Actividad de informes no disponible."
 ],
 "Lokal rapporthistorikk (UTC). Åpninger og kopier registreres fra v1.0.167; tidligere handlinger er ikke kjent. CSV-rådata og utkast inngår ikke.": [
  "Local report history (UTC). Opens and copies are recorded from v1.0.167; earlier actions are unknown. Raw CSV data and drafts are excluded.",
  "Historial local de informes (UTC). Las aperturas y copias se registran desde v1.0.167; se desconocen acciones anteriores. Se excluyen datos CSV sin procesar y borradores."
 ],
 "Lagre rapportkopi": [
  "Save report copy",
  "Guardar copia del informe"
 ],
 "Åpne rapport": [
  "Open report",
  "Abrir informe"
 ],
 "Ingen rapporter lagret ennå.": [
  "No reports saved yet.",
  "Aún no hay informes guardados."
 ],
 "Kataloginformasjon viser dagens opplysninger, ikke historiske priser. Ukjente ID-er beholdes.": [
  "Catalogue information shows current details, not historic prices. Unknown IDs are retained.",
  "La información del catálogo muestra datos actuales, no precios históricos. Se conservan los ID desconocidos."
 ],
 "Topp 30 av": [
  "Top 30 of",
  "30 primeros de"
 ],
 "Inneværende dag kan være ufullstendig. Endring vises bare for gyldige, tilstøtende perioder med registrert historikk. Manglende historikk er ikke null. Målemetode kan ha endret seg ved moduloppgradering.": [
  "The current day may be incomplete. Change is shown only for valid adjacent periods with recorded history. Missing history is not zero. Measurement methods may have changed during module upgrades.",
  "El día actual puede estar incompleto. Los cambios solo se muestran para períodos adyacentes válidos con historial registrado. La falta de historial no equivale a cero. El método de medición puede haber cambiado al actualizar el módulo."
 ],
 "Ingen registrerte hendelser. Bruk Ny markør i diagrammet.": [
  "No events recorded. Use New marker in the chart.",
  "No hay eventos registrados. Utiliza Nuevo marcador en el gráfico."
 ],
 "Henter måling …": [
  "Retrieving measurement …",
  "Obteniendo medición …"
 ],
 "Oppdater måling": [
  "Update measurement",
  "Actualizar medición"
 ],
 "Mål utvikling": [
  "Measure change",
  "Medir evolución"
 ],
 "Fra 0 i forrige periode": [
  "From 0 in previous period",
  "Desde 0 en el período anterior"
 ],
 "Ingen sammenligningsdata": [
  "No comparison data",
  "No hay datos de comparación"
 ],
 "Nettsidespråk": [
  "Website language",
  "Idioma del sitio web"
 ],
 "Sider per besøk": [
  "Pages per visit",
  "Páginas por visita"
 ],
 "Ingen målinger": [
  "No measurements",
  "No hay mediciones"
 ],
 "Vis færre": [
  "Show fewer",
  "Mostrar menos"
 ],
 "Oppgi navn og dato.": [
  "Enter a name and date.",
  "Introduce un nombre y una fecha."
 ],
 "Visninger per område": [
  "Views per area",
  "Visualizaciones por zona"
 ],
 "Søk uten treff per område": [
  "Searches without results per area",
  "Búsquedas sin resultados por zona"
 ],
 "Prisklasse for viste boliger": [
  "Price range of viewed properties",
  "Rango de precios de viviendas vistas"
 ],
 "Ønsket minimumspris": [
  "Desired minimum price",
  "Precio mínimo deseado"
 ],
 "Ønsket maksimumspris": [
  "Desired maximum price",
  "Precio máximo deseado"
 ],
 "Nybygg / bruktbolig – søk": [
  "New build / resale – searches",
  "Obra nueva / segunda mano – búsquedas"
 ],
 "Ønskede fasiliteter": [
  "Desired amenities",
  "Servicios deseados"
 ],
 "Søk uten treff": [
  "Searches without results",
  "Búsquedas sin resultados"
 ],
 "Ingen registrerte hendelser – bekreft at innsamlingen er aktiv.": [
  "No recorded events – confirm that collection is active.",
  "No hay eventos registrados; confirma que la recopilación está activa."
 ],
 "Områdesidevisninger": [
  "Area page views",
  "Vistas de páginas de zonas"
 ],
 "Boligvisninger per område": [
  "Property views per area",
  "Visualizaciones de viviendas por zona"
 ],
 "Områdesøk": [
  "Area searches",
  "Búsquedas de zonas"
 ],
 "Karttjenesten er ikke tilgjengelig.": [
  "Map service is not available.",
  "El servicio de mapas no está disponible."
 ],
 "Ingen registrerte områder med kjent kartposisjon.": [
  "No recorded areas with a known map position.",
  "No hay zonas registradas con ubicación conocida."
 ],
 "Områdevisninger": [
  "Area views",
  "Visualizaciones de zonas"
 ],
 "Boligvisninger i områder": [
  "Property views in areas",
  "Visualizaciones de viviendas en zonas"
 ],
 "Unike områder": [
  "Unique areas",
  "Zonas únicas"
 ],
 "På tvers av målinger": [
  "Across measurements",
  "Entre mediciones"
 ],
 "Områdesidevisninger · topp 5": [
  "Area page views · top 5",
  "Vistas de páginas de zonas · 5 primeras"
 ],
 "Søkeresultater": [
  "Search results",
  "Resultados de búsqueda"
 ],
 "Ingen registrerte søk i perioden.": [
  "No searches recorded in the period.",
  "No hay búsquedas registradas en el período."
 ],
 "Totale søk": [
  "Total searches",
  "Búsquedas totales"
 ],
 "Søk med treff": [
  "Searches with results",
  "Búsquedas con resultados"
 ],
 "Ingen søk": [
  "No searches",
  "No hay búsquedas"
 ],
 "Søkeutvikling": [
  "Search trends",
  "Evolución de búsquedas"
 ],
 "Søk per boligtype": [
  "Searches by property type",
  "Búsquedas por tipo de vivienda"
 ],
 "Søkefrase slettet. Oppdaterer statistikk …": [
  "Search phrase deleted. Updating statistics …",
  "Frase de búsqueda eliminada. Actualizando estadísticas …"
 ],
 "Registrert": [
  "Recorded",
  "Registrado"
 ],
 "Ingen registrerte hendelser": [
  "No events recorded",
  "No hay eventos registrados"
 ],
 "Ikke funnet i tilgjengelig katalog": [
  "Not found in available catalogue",
  "No se encuentra en el catálogo disponible"
 ],
 "Mest lagt til i favoritter": [
  "Most added to favourites",
  "Más añadidos a favoritos"
 ],
 "Lagt til": [
  "Added",
  "Añadido"
 ],
 "Mest fjernet fra favoritter": [
  "Most removed from favourites",
  "Más eliminados de favoritos"
 ],
 "Favoritter lagt til": [
  "Favourites added",
  "Favoritos añadidos"
 ],
 "Rådgivning": [
  "Advisory",
  "Asesoramiento"
 ],
 "Ønsket": [
  "Desired",
  "Deseado"
 ],
 "Ingen registrerte AI-hendelser i perioden.": [
  "No AI events recorded in the period.",
  "No hay eventos de IA registrados en el período."
 ],
 "Ingen meldinger": [
  "No messages",
  "No hay mensajes"
 ],
 "Spørsmålstemaer og kunnskapshull": [
  "Question topics and knowledge gaps",
  "Temas de preguntas y lagunas de conocimiento"
 ],
 "Temaer telles per melding. Kunnskapshull er registrerte signaler, ikke en uavhengig kvalitetsvurdering.": [
  "Topics are counted per message. Knowledge gaps are recorded signals, not an independent quality assessment.",
  "Los temas se cuentan por mensaje. Las lagunas de conocimiento son señales registradas, no una evaluación independiente de calidad."
 ],
 "Spørsmålstemaer": [
  "Question topics",
  "Temas de preguntas"
 ],
 "Boligpreferanser fra AI": [
  "Property preferences from AI",
  "Preferencias de vivienda de IA"
 ],
 "Andel innenfor hver kategori. Uavhengige preferanser, ikke komplette søkeprofiler.": [
  "Share within each category. Independent preferences, not complete search profiles.",
  "Proporción dentro de cada categoría. Preferencias independientes, no perfiles completos de búsqueda."
 ],
 "Åpnede møbelpakker": [
  "Opened furniture packages",
  "Paquetes de muebles abiertos"
 ],
 "Klikk fra karusellen": [
  "Clicks from carousel",
  "Clics desde el carrusel"
 ],
 "Klikk på «Be om tilbud»": [
  "Clicks on “Request a quote”",
  "Clics en «Solicitar presupuesto»"
 ],
 "Mest åpnede møbelpakker": [
  "Most opened furniture packages",
  "Paquetes de muebles más abiertos"
 ],
 "Åpninger": [
  "Opens",
  "Aperturas"
 ],
 "Mest klikket fra karusellen": [
  "Most clicked from carousel",
  "Más clics desde el carrusel"
 ],
 "Mest klikket på tilbud": [
  "Most quote clicks",
  "Más clics de presupuesto"
 ],
 "Utvikling for møbelpakker": [
  "Furniture package trends",
  "Evolución de paquetes de muebles"
 ],
 "Ingen tilgjengelig bekreftet måling.": [
  "No confirmed measurement available.",
  "No hay medición confirmada disponible."
 ],
 "Andel innenfor den aktuelle målingen. Første skjemainteraksjon er ikke en bekreftet innsending.": [
  "Share within the relevant metric. First form interaction is not a confirmed submission.",
  "Proporción dentro de la métrica correspondiente. La primera interacción con el formulario no es un envío confirmado."
 ],
 "Ingen fullstendig, sammenlignbar øktmåling.": [
  "No complete, comparable session measurement.",
  "No hay medición de sesión completa y comparable."
 ],
 "Beregnet fra målte kvalifiserte økter.": [
  "Calculated from measured qualified sessions.",
  "Calculado a partir de sesiones cualificadas medidas."
 ],
 "Kampanje- og hendelsesrapport": [
  "Campaign and event report",
  "Informe de campañas y eventos"
 ],
 "Alle analyseområder": [
  "All analysis areas",
  "Todas las áreas de análisis"
 ],
 "Sentrale nøkkeltall og utvikling": [
  "Key figures and trends",
  "Indicadores clave y evolución"
 ],
 "Før- og ettermåling av tiltak": [
  "Before-and-after measurement of actions",
  "Medición antes y después de las acciones"
 ],
 "Velg analyseområder selv": [
  "Choose analysis areas",
  "Seleccionar áreas de análisis"
 ],
 "Lagrede PDF- og Excel-rapporter": [
  "Saved PDF and Excel reports",
  "Informes PDF y Excel guardados"
 ],
 "Registrerte lagrede kopier fra v1.0.167": [
  "Saved copies recorded from v1.0.167",
  "Copias guardadas registradas desde v1.0.167"
 ],
 "Registrerte åpninger fra v1.0.167": [
  "Opens recorded from v1.0.167",
  "Aperturas registradas desde v1.0.167"
 ],
 "Ingen i valgt periode": [
  "None in selected period",
  "Ninguno en el período seleccionado"
 ],
 "Rapportinnstillinger kunne ikke leses.": [
  "Report settings could not be read.",
  "No se pudieron leer los ajustes del informe."
 ],
 "Velg minst ett analyseområde.": [
  "Select at least one analysis area.",
  "Selecciona al menos un área de análisis."
 ],
 "Rapport åpnet.": [
  "Report opened.",
  "Informe abierto."
 ],
 "Møbelvisninger": [
  "Furniture views",
  "Visualizaciones de muebles"
 ],
 "Ingen målinger i nevneren": [
  "No measurements in the denominator",
  "No hay mediciones en el denominador"
 ],
 "Ikke målt": [
  "Not measured",
  "No medido"
 ],
 "Eldre rapport – utvidede målinger ikke tilgjengelige": [
  "Older report – extended measurements unavailable",
  "Informe anterior; mediciones ampliadas no disponibles"
 ],
 "Eiendommer og søk": [
  "Properties and searches",
  "Propiedades y búsquedas"
 ],
 "Ingen lokal statistikk": [
  "No local statistics",
  "No hay estadísticas locales"
 ],
 "Alle aktive analyseområder oppdatert": [
  "All active analysis areas updated",
  "Todas las áreas de análisis activas actualizadas"
 ],
 "Ingen statistikk": [
  "No statistics",
  "No hay estadísticas"
 ],
 "Statistikktilkobling ikke klar. Lokal historikk beholdes. Se Innstillinger → Website Analytics.": [
  "Analytics connection not ready. Local history is retained. See Settings → Website Analytics.",
  "La conexión de estadísticas no está lista. Se conserva el historial local. Consulta Ajustes → Website Analytics."
 ],
 "Eksporter kryptert Password Vault": [
  "Export encrypted Password Vault",
  "Exportar Password Vault cifrado"
 ],
 "Kryptert passordhvelv": [
  "Encrypted password vault",
  "Bóveda de contraseñas cifrada"
 ],
 "Importer kryptert Password Vault": [
  "Import encrypted Password Vault",
  "Importar Password Vault cifrado"
 ],
 "Velg privat SSH-nøkkel": [
  "Select private SSH key",
  "Seleccionar clave SSH privada"
 ],
 "WSET modul ZIP": [
  "WSET module ZIP",
  "ZIP de módulo WSET"
 ],
 "Velg mappe for sikkerhetskopi": [
  "Select backup folder",
  "Seleccionar carpeta de copia de seguridad"
 ],
 "WSET-sikkerhetskopi": [
  "WSET backup",
  "Copia de seguridad WSET"
 ],
 "Koble til eksisterende WSET-arbeidsområde": [
  "Connect to existing WSET workspace",
  "Conectar con espacio de trabajo WSET existente"
 ],
 "Velg tom mappe for arbeidsområdet": [
  "Select empty workspace folder",
  "Seleccionar carpeta vacía para el espacio de trabajo"
 ],
 "Importer mal til biblioteket": [
  "Import template into library",
  "Importar plantilla a la biblioteca"
 ],
 "WSET mal-ZIP": [
  "WSET template ZIP",
  "ZIP de plantilla WSET"
 ],
 "Importer redigerbart WSET-prosjekt eller mal": [
  "Import editable WSET project or template",
  "Importar proyecto o plantilla WSET editable"
 ],
 "WSET prosjekt / mal ZIP": [
  "WSET project / template ZIP",
  "ZIP de proyecto / plantilla WSET"
 ],
 "Lagre redigerbar mal som ZIP": [
  "Save editable template as ZIP",
  "Guardar plantilla editable como ZIP"
 ],
 "Lagre komplett redigerbart prosjekt som ZIP": [
  "Save complete editable project as ZIP",
  "Guardar proyecto editable completo como ZIP"
 ],
 "WSET redigerbart prosjekt": [
  "WSET editable project",
  "Proyecto WSET editable"
 ],
 "Lagre original prosjekt-ZIP fra lisensserver": [
  "Save original project ZIP from license server",
  "Guardar ZIP original del proyecto del servidor de licencias"
 ],
 "WSET prosjekt": [
  "WSET project",
  "Proyecto WSET"
 ],
 "Lagre ZIP": [
  "Save ZIP",
  "Guardar ZIP"
 ],
 "ZIP": [
  "ZIP",
  "ZIP"
 ],
 "Importer prosjektbilder": [
  "Import project images",
  "Importar imágenes del proyecto"
 ],
 "Importer boligbilder": [
  "Import property images",
  "Importar imágenes de viviendas"
 ],
 "Velg målprosjekt for møbelpublisering (nettsidens prosjektmappe)": [
  "Select target project for furniture publication (website project folder)",
  "Seleccionar proyecto de destino para publicar muebles (carpeta del sitio web)"
 ],
 "Eksporter møbelpakker til privat Furniture-mappe": [
  "Export furniture packages to private Furniture folder",
  "Exportar paquetes de muebles a la carpeta privada Furniture"
 ],
 "Møbeloverføring ZIP": [
  "Furniture transfer ZIP",
  "ZIP de transferencia de muebles"
 ],
 "Importer CBPM-språkfil (JSON)": [
  "Import CBPM language file (JSON)",
  "Importar archivo de idioma CBPM (JSON)"
 ],
 "CBPM JSON-språkfil": [
  "CBPM JSON language file",
  "Archivo de idioma CBPM JSON"
 ],
 "Eksporter språkfil": [
  "Export language file",
  "Exportar archivo de idioma"
 ],
 "JSON-språkfil": [
  "JSON language file",
  "Archivo de idioma JSON"
 ],
 "Importer bakgrunnsvideo": [
  "Import background video",
  "Importar vídeo de fondo"
 ],
 "Video (MP4, WebM, MOV, M4V, AVI, MKV)": [
  "Video (MP4, WebM, MOV, M4V, AVI, MKV)",
  "Vídeo (MP4, WebM, MOV, M4V, AVI, MKV)"
 ],
 "Importer utleiekatalog med bilder (ZIP)": [
  "Import rental catalogue with images (ZIP)",
  "Importar catálogo de alquiler con imágenes (ZIP)"
 ],
 "WSET Rental Archive": [
  "WSET Rental Archive",
  "Archivo de alquiler WSET"
 ],
 "Importer møbelpakker med bilder (ZIP)": [
  "Import furniture packages with images (ZIP)",
  "Importar paquetes de muebles con imágenes (ZIP)"
 ],
 "WSET Furniture Archive": [
  "WSET Furniture Archive",
  "Archivo de muebles WSET"
 ],
 "Importer foto til CBPM": [
  "Import photo into CBPM",
  "Importar foto a CBPM"
 ],
 "Bilder (JPG, PNG, WebP, AVIF, TIFF)": [
  "Images (JPG, PNG, WebP, AVIF, TIFF)",
  "Imágenes (JPG, PNG, WebP, AVIF, TIFF)"
 ],
 "Importer medier": [
  "Import media",
  "Importar archivos multimedia"
 ],
 "Bytt bilde": [
  "Replace image",
  "Sustituir imagen"
 ],
 "Importer logo uten beskjæring": [
  "Import logo without cropping",
  "Importar logotipo sin recortar"
 ],
 "Logo (SVG, PNG, JPG, WebP, AVIF)": [
  "Logo (SVG, PNG, JPG, WebP, AVIF)",
  "Logotipo (SVG, PNG, JPG, WebP, AVIF)"
 ],
 "Åpne WSET-prosjektmappe": [
  "Open WSET project folder",
  "Abrir carpeta de proyecto WSET"
 ],
 "Velg tom mappe for en prosjektkopi": [
  "Select empty folder for project copy",
  "Seleccionar carpeta vacía para la copia del proyecto"
 ],
 "Lagre privat Analytics-konfigurasjon separat": [
  "Save private Analytics configuration separately",
  "Guardar configuración privada de Analytics por separado"
 ],
 "PHP": [
  "PHP",
  "PHP"
 ],
 "Lagre statistikkrapport (CSV)": [
  "Save statistics report (CSV)",
  "Guardar informe estadístico (CSV)"
 ],
 "CSV": [
  "CSV",
  "CSV"
 ],
 "Velg tidligere publiseringsbackup": [
  "Select previous publication backup",
  "Seleccionar copia de seguridad de publicación anterior"
 ],
 "WSET publiseringsbackup": [
  "WSET publication backup",
  "Copia de seguridad de publicación WSET"
 ]
});
 Object.assign(messages,{
  "Vis full rapport": [
    "Show full report",
    "Mostrar informe completo"
  ],
  "Samsvarer med registrerte verdier": [
    "Matches recorded values",
    "Coincide con los valores registrados"
  ],
  "Endret siden kontroll": [
    "Changed since check",
    "Cambió desde la comprobación"
  ],
  "Ikke sammenlignet": [
    "Not compared",
    "No comparado"
  ],
  "Kontroll startet": [
    "Check started",
    "Comprobación iniciada"
  ],
  "Lokal kontroll fullført – eksport ikke bekreftet": [
    "Local check completed – export not confirmed",
    "Comprobación local completada – exportación no confirmada"
  ],
  "Lokal kontroll og eksport fullført": [
    "Local check and export completed",
    "Comprobación local y exportación completadas"
  ],
  "Eksporten ble ikke fullført": [
    "Export did not complete",
    "La exportación no se completó"
  ],
  "Publisering blokkert av lokal kontroll": [
    "Publication blocked by local check",
    "Publicación bloqueada por la comprobación local"
  ],
  "Kontroll ikke fullført": [
    "Check not completed",
    "Comprobación no completada"
  ],
  "Manuell HTTPS-kontroll": [
    "Manual HTTPS check",
    "Comprobación HTTPS manual"
  ],
  "Kontroll etter publisering": [
    "Post-publication check",
    "Comprobación tras publicar"
  ],
  "Separat serverinstallasjon": [
    "Independent server installation",
    "Instalación independiente en el servidor"
  ],
  "Tilbakeføring": [
    "Rollback",
    "Reversión"
  ],
  "Kritiske": [
    "Critical",
    "Críticos"
  ],
  "Høye": [
    "High",
    "Altos"
  ],
  "Lave": [
    "Low",
    "Bajos"
  ],
  "Kontroll fullført": [
    "Check completed",
    "Comprobación completada"
  ],
  "Ufullstendig kontroll": [
    "Incomplete check",
    "Comprobación incompleta"
  ],
  "Delvis kontrollert": [
    "Partially checked",
    "Comprobado parcialmente"
  ],
  "Blokkert": [
    "Blocked",
    "Bloqueado"
  ],
  "Kontrollfeil": [
    "Check error",
    "Error de comprobación"
  ],
  "Krever gjennomgang": [
    "Review required",
    "Requiere revisión"
  ],
  "Rapporten kunne ikke leses.": [
    "The report could not be read.",
    "No se pudo leer el informe."
  ],
  "Ingen lagret kontroll.": [
    "No saved check.",
    "No hay comprobación guardada."
  ],
  "Serverpolicy, headere og testmarkører kontrollert ved installasjon": [
    "Server policy, headers and canaries checked during installation",
    "Política del servidor, cabeceras y archivos de prueba comprobados durante la instalación"
  ],
  "Serverpolicy og headere kontrollert etter publisering": [
    "Server policy and headers checked after publication",
    "Política del servidor y cabeceras comprobadas tras publicar"
  ],
  "Tidligere serverkontroll – omfang ikke fastslått": [
    "Previous server check – scope unknown",
    "Comprobación anterior del servidor – alcance desconocido"
  ],
  "Serverbeskyttelse ikke verifisert": [
    "Server protection not verified",
    "Protección del servidor no verificada"
  ],
  "Filisolasjon (testmarkører)": [
    "File isolation (canaries)",
    "Aislamiento de archivos (archivos de prueba)"
  ],
  "Testmarkører avvist ved installasjon": [
    "Canaries rejected during installation",
    "Acceso a archivos de prueba rechazado durante la instalación"
  ],
  "Ikke verifisert i denne kontrollen": [
    "Not verified by this check",
    "No verificado en esta comprobación"
  ],
  "Serverpolicyversjon": [
    "Server policy version",
    "Versión de la política del servidor"
  ],
  "Offentlig filinventar": [
    "Public file inventory",
    "Inventario de archivos públicos"
  ],
  "HTTP-tilgang ikke verifisert": [
    "HTTP access not verified",
    "Acceso HTTP no verificado"
  ],
  "Rapporten gjelder et annet servermål.": [
    "The report concerns a different server target.",
    "El informe corresponde a otro destino del servidor."
  ],
  "Lokal pakkekontroll bekrefter ikke webhotellet.": [
    "Local package checks do not verify the web host.",
    "Las comprobaciones locales del paquete no verifican el alojamiento."
  ],
  "Optimaliserte ressurser": [
    "Optimized resources",
    "Recursos optimizados"
  ],
  "Avgrenset HTTPS-kontroll – ikke full serververifisering": [
    "Limited HTTPS check – not full server verification",
    "Comprobación HTTPS limitada – no es una verificación completa del servidor"
  ],
  "Vurdering": [
    "Assessment",
    "Evaluación"
  ],
  "Blokkering anbefalt": [
    "Blocking recommended",
    "Se recomienda bloquear"
  ],
  "Ingen kritiske funn innen kontrollomfanget": [
    "No critical findings within check scope",
    "No hay hallazgos críticos dentro del alcance"
  ],
  "Publiserte filers kontrollsummer er ikke verifisert via HTTPS.": [
    "Published file hashes are not verified via HTTPS.",
    "Las sumas de comprobación de los archivos publicados no se verifican mediante HTTPS."
  ],
  "Kontrolltidspunkt": [
    "Check time",
    "Fecha de comprobación"
  ],
  "Kontrollert modulversjon": [
    "Checked module version",
    "Versión del módulo comprobada"
  ],
  "Kontrollert mal": [
    "Checked template",
    "Plantilla comprobada"
  ],
  "Kontrollert domene": [
    "Checked domain",
    "Dominio comprobado"
  ],
  "Konfigurerte språk ved kontroll": [
    "Languages configured at check time",
    "Idiomas configurados durante la comprobación"
  ],
  "Eldre rapport – mangler sikker kobling til versjon og eksport.": [
    "Older report – lacks a reliable link to version and export.",
    "Informe anterior – sin vínculo fiable con la versión y exportación."
  ],
  "Prosjektinnstillinger": [
    "Project settings",
    "Ajustes del proyecto"
  ],
  "Prosjektrevisjon": [
    "Project revision",
    "Revisión del proyecto"
  ],
  "Analytics-innstilling": [
    "Analytics setting",
    "Ajuste de Analytics"
  ],
  "Eksportkvittering (ikke ny filkontroll)": [
    "Export receipt (not a new file check)",
    "Registro de exportación (no es una nueva comprobación de archivos)"
  ],
  "Alle funn": [
    "All findings",
    "Todos los hallazgos"
  ],
  "Anbefaling": [
    "Recommendation",
    "Recomendación"
  ],
  "Fullstendige rapportdata": [
    "Complete report data",
    "Datos completos del informe"
  ],
  "Valgt modul": [
    "Selected module",
    "Módulo seleccionado"
  ],
  "Importer og velg Website Security under Moduler.": [
    "Import and select Website Security in Modules.",
    "Importe y seleccione Website Security en Módulos."
  ],
  "Serverregler tilbakeført": [
    "Server rules rolled back",
    "Reglas del servidor revertidas"
  ],
  "Ingen WSET-administrert serverbeskyttelse": [
    "No WSET-managed server protection",
    "Sin protección de servidor administrada por WSET"
  ]
});
 const dictionary={en:Object.fromEntries(Object.entries(messages).map(([s,v])=>[s,v[0]])),es:Object.fromEntries(Object.entries(messages).map(([s,v])=>[s,v[1]]))};
 let language='no';
 const originalTexts=new WeakMap(),originalAttributes=new WeakMap();
 // Stable application message IDs. Each source template matches exactly; matching
 // legacy DOM text is restricted to the actual WSET chrome where it is produced.
 // Named values are interpolated as text only. "label" parameters are WSET-owned
 // labels; project language names, IDs and raw service messages are never translated.
 const dynamicMessages={
  'projects.count':['Mine prosjekter ({count})','My projects ({count})','Mis proyectos ({count})','[data-project-count]',{count:'count'}],
  'projects.total':['{shown} av {total} prosjekter','{shown} of {total} projects','{shown} de {total} proyectos','.pdash',{shown:'count',total:'count'}],
  'projects.summary':['{pages} aktive sider · {languages} språk · {media} medier','{pages} active pages · {languages} languages · {media} media items','{pages} páginas activas · {languages} idiomas · {media} archivos multimedia','.pdash-note',{pages:'count',languages:'count',media:'count'}],
  'projects.checks':['{done} av {total} relevante kontrollpunkter','{done} of {total} relevant checkpoints','{done} de {total} puntos de control relevantes','.pdash-lifecycle-card',{done:'count',total:'count'}],
  'projects.newTemplate':['Ny malversjon: {version}','New template version: {version}','Nueva versión de plantilla: {version}','.pdash-template-update',{version:'raw'}],
  'tasks.completed':['{done} av {total} fullført','{done} of {total} completed','{done} de {total} completadas','#task-progress-label',{done:'count',total:'count'}],
  'tasks.reminders':['{count} oppgave(r) med aktiv påminnelse.','{count} task(s) with an active reminder.','{count} tarea(s) con recordatorio activo.','#task-reminders',{count:'count'}],
  'tasks.filter':['{label} ({count})','{label} ({count})','{label} ({count})','#task-filters [data-task-filter]',{label:'label',count:'count'}],
  'overview.completed':['{done} av {total} fullført ({percent} %)','{done} of {total} completed ({percent}%)','{done} de {total} completados ({percent} %)','#overview-setup-label',{done:'count',total:'count',percent:'count'}],
  'overview.languageMissing':['{done}/{total} · {missing} mangler','{done}/{total} · {missing} missing','{done}/{total} · {missing} faltantes','#health-languages span',{done:'count',total:'count',missing:'count'}],
  'overview.hiddenPages':['{count} skjulte','{count} hidden','{count} ocultas','#health-metrics',{count:'count'}],
  'overview.missingTexts':['{count} manglende tekster','{count} missing texts','{count} textos faltantes','#health-metrics',{count:'count'}],
  'overview.imported':['{count} importerte','{count} imported','{count} importados','#health-metrics',{count:'count'}],
  'operations.active':['{count} aktive operasjoner','{count} active operations','{count} operaciones activas','#operation-status',{count:'count'}],
  'operations.processed':['{done} av {total} behandlet','{done} of {total} processed','{done} de {total} procesados','#background-job-tray,.wset-operation-dialog',{done:'count',total:'count'}],
  'operations.labelProcessed':['{label} · {done} av {total} behandlet','{label} · {done} of {total} processed','{label} · {done} de {total} procesados','#background-job-tray',{label:'label',done:'count',total:'count'}],
  'operations.progress':['{done} av {total} behandlet · {failed} feilet · {remaining} gjenstår · {percent} %','{done} of {total} processed · {failed} failed · {remaining} remaining · {percent}%','Procesados: {done} de {total} · Errores: {failed} · Pendientes: {remaining} · {percent} %','.wset-operation-dialog',{done:'count',total:'count',failed:'count',remaining:'count',percent:'count'}],
  'template.steps':['{stage} · {done} av {total} trinn fullført','{stage} · {done} of {total} steps completed','{stage} · {done} de {total} pasos completados','.tc-progress-status',{stage:'label',done:'count',total:'count'}],
  'property.translationFields':['{done} av {total} tekstfelt utfylt','{done} of {total} text fields filled','{done} de {total} campos de texto completados','[data-pd-field-progress]',{done:'count',total:'count'}],
  'property.translationLanguages':['{done} av {total} språk','{done} of {total} languages','{done} de {total} idiomas','[data-pd-language-progress]',{done:'count',total:'count'}],
  'property.translationDetails':['Oversettelsesdetaljer – {name}','Translation details – {name}','Detalles de traducción – {name}','#pd-translation-details-heading',{name:'raw'}],
  'property.translating':['Oversetter {done} av {total}: {field} · {name} …','Translating {done} of {total}: {field} · {name} …','Traduciendo {done} de {total}: {field} · {name} …','.pd-translation-status',{done:'count',total:'count',field:'label',name:'raw'}],
  'property.reviewed':['{name}: Oversettelsen er merket kontrollert.','{name}: Translation marked as reviewed.','{name}: Traducción marcada como revisada.','.pd-translation-status',{name:'raw'}],
  'property.fieldRetry':['Oversett på nytt: {field}','Retranslate: {field}','Volver a traducir: {field}','[data-pd-translate-field]',{field:'label'}],
  'property.fieldTranslate':['Oversett: {field}','Translate: {field}','Traducir: {field}','[data-pd-translate-field]',{field:'label'}],
  'furniture.missing':['Oversett manglende ({count})','Translate missing ({count})','Traducir faltantes ({count})','[data-fp-action="translate-missing"]',{count:'count'}],
  'furniture.stale':['Oppdater utdaterte ({count})','Update outdated ({count})','Actualizar desactualizadas ({count})','[data-fp-action="translate-stale"]',{count:'count'}],
  'furniture.all':['Oversett alle ({count})','Translate all ({count})','Traducir todo ({count})','[data-fp-action="translate-all"]',{count:'count'}],
  'language.jobProgress':['Oversetter {done} av {total} ({code}) …','Translating {done} of {total} ({code}) …','Traduciendo {done} de {total} ({code}) …','[data-lw-auto-status]',{done:'count',total:'count',code:'raw'}],
  'language.jobEta':['Oversetter {done} av {total} ({code}) · ca. {eta} s igjen …','Translating {done} of {total} ({code}) · approx. {eta} s left …','Traduciendo {done} de {total} ({code}) · quedan aprox. {eta} s …','[data-lw-auto-status]',{done:'count',total:'count',code:'raw',eta:'count'}],
  'language.jobDone':['{done} av {total} oversatt. Motor: {engine} s · Lagring: {save} s.','{done} of {total} translated. Engine: {engine} s · Save: {save} s.','{done} de {total} traducidos. Motor: {engine} s · Guardado: {save} s.','[data-lw-auto-status]',{done:'count',total:'count',engine:'raw',save:'raw'}],
  'language.jobError':['{done} oversatt. {error}','{done} translated. {error}','{done} traducidos. {error}','[data-lw-auto-status]',{done:'count',error:'raw'}],
  'language.results':['Viser {shown} av {total} tekster','Showing {shown} of {total} texts','Mostrando {shown} de {total} textos','.lw-results',{shown:'count',total:'count'}],
  'language.groupCount':['{count} tekster','{count} texts','{count} textos','.lw-group > summary',{count:'count'}],
  'language.groupFilled':['{done} / {total} utfylt','{done} / {total} filled','{done} / {total} completados','.lw-group > summary',{done:'count',total:'count'}],
  'language.original':['Originaltekst ({code})','Source text ({code})','Texto original ({code})','.lw-translation-head',{code:'raw'}],
  'language.translation':['Oversettelse ({code})','Translation ({code})','Traducción ({code})','.lw-translation-head',{code:'raw'}],
  'language.enable':['Aktiver {name}','Enable {name}','Activar {name}','[data-lw-enabled]',{name:'raw'}],
  'language.settings':['Språkinnstillinger – {name}','Language settings – {name}','Configuración de idioma – {name}','[data-lw-settings]',{name:'raw'}],
 };
 Object.assign(dynamicMessages,{
  "register.selection": [
    "Velg {name}",
    "Select {name}",
    "Seleccionar {name}",
    "[data-cr-id],[data-ps-check],[data-own-check],.pm-register-table input[type=\"checkbox\"]",
    {
      "name": "raw"
    }
  ],
  "register.unpublish": [
    "Avpubliser ({count})",
    "Unpublish ({count})",
    "Retirar publicación ({count})",
    "[data-cr=\"apply\"]",
    {
      "count": "count"
    }
  ],
  "register.range": [
    "Viser {first}–{last} av {total}",
    "Showing {first}–{last} of {total}",
    "Mostrando {first}–{last} de {total}",
    ".pm-register-footer,.fp-register-footer,#media-workspace,.media-pagination",
    {
      "first": "count",
      "last": "count",
      "total": "count"
    }
  ],
  "register.selected": [
    "{done} av {total} valgt",
    "{done} of {total} selected",
    "{done} de {total} seleccionados",
    ".pm-register-tools,.pm-queue-bulk,.pm-register-footer,.pm-bulk-bar,.pm-bulk",
    {
      "done": "count",
      "total": "count"
    }
  ],
  "register.selectedCount": [
    "{count} valgt",
    "{count} selected",
    "{count} seleccionados",
    ".pm-queue-bulk,.pm-register-tools,.pm-register-footer,.fp-register-footer",
    {
      "count": "count"
    }
  ],
  "register.records": [
    "Oppføringer ({count})",
    "Records ({count})",
    "Registros ({count})",
    ".pm-workspace",
    {
      "count": "count"
    }
  ],
  "register.forSale": [
    "{count} til salgs",
    "{count} for sale",
    "{count} en venta",
    ".pm-workspace",
    {
      "count": "count"
    }
  ],
  "register.more": [
    "Vis flere oppføringer ({count})",
    "Show more records ({count})",
    "Mostrar más registros ({count})",
    ".pm-workspace",
    {
      "count": "count"
    }
  ],
  "register.project": [
    "Prosjekt · {count} oppføringer",
    "Development · {count} records",
    "Promoción · {count} registros",
    ".pm-workspace",
    {
      "count": "count"
    }
  ],
  "register.match": [
    "{count} treff",
    "{count} results",
    "{count} resultados",
    ".pm-register-footer",
    {
      "count": "count"
    }
  ],
  "register.furniture": [
    "{count} møbelpakker",
    "{count} furniture packages",
    "{count} paquetes de muebles",
    ".cr-register",
    {
      "count": "count"
    }
  ],
  "register.rentals": [
    "{count} utleieboliger",
    "{count} rental properties",
    "{count} viviendas de alquiler",
    ".cr-register",
    {
      "count": "count"
    }
  ],
  "register.packages": [
    "{count} pakker",
    "{count} packages",
    "{count} paquetes",
    ".fp-register-footer",
    {
      "count": "count"
    }
  ],
  "editor.languages": [
    "{done} av {total} språk",
    "{done} of {total} languages",
    "{done} de {total} idiomas",
    ".pd-visual-languages",
    {
      "done": "count",
      "total": "count"
    }
  ],
  "editor.images": [
    "{count} bilder",
    "{count} images",
    "{count} imágenes",
    ".pd-photo-toolbar,.fp-panel,.fp-media-kpi",
    {
      "count": "count"
    }
  ],
  "editor.imageView": [
    "Vis bilde {index}",
    "View image {index}",
    "Ver imagen {index}",
    "[data-pd-image],[data-pd-summary-image],[data-ve=\"photo\"],[data-re=\"photo\"],.pd-visual-thumbs button",
    {
      "index": "count"
    }
  ],
  "editor.imageRemove": [
    "Fjern bilde {index}",
    "Remove image {index}",
    "Quitar imagen {index}",
    "[data-re=\"remove\"],.pd-photo-grid button",
    {
      "index": "count"
    }
  ],
  "editor.imageLeft": [
    "Flytt bilde {index} til venstre",
    "Move image {index} left",
    "Mover imagen {index} a la izquierda",
    "[data-re=\"left\"]",
    {
      "index": "count"
    }
  ],
  "editor.imageRight": [
    "Flytt bilde {index} til høyre",
    "Move image {index} right",
    "Mover imagen {index} a la derecha",
    "[data-re=\"right\"]",
    {
      "index": "count"
    }
  ],
  "editor.amenities": [
    "Valgte fasiliteter ({count})",
    "Selected amenities ({count})",
    "Servicios seleccionados ({count})",
    ".re-dialog",
    {
      "count": "count"
    }
  ],
  "editor.statusDirty": [
    "{status} · Ulagrede endringer",
    "{status} · Unsaved changes",
    "{status} · Cambios sin guardar",
    ".ve-state,.re-state",
    {
      "status": "label"
    }
  ],
  "editor.editRoom": [
    "Rediger romgruppe {name}",
    "Edit room group {name}",
    "Editar grupo de habitaciones {name}",
    "[data-ve=\"edit-card\"][data-card=\"room\"]",
    {
      "name": "raw"
    }
  ],
  "furniture.products": [
    "{products} produkter · {units} stk. · {rooms} rom",
    "{products} products · {units} units · {rooms} rooms",
    "{products} productos · {units} unidades · {rooms} habitaciones",
    ".ve-room-cards,.ve-panel",
    {
      "products": "count",
      "units": "count",
      "rooms": "count"
    }
  ],
  "furniture.units": [
    "{products} produkter · {units} stk.",
    "{products} products · {units} units",
    "{products} productos · {units} unidades",
    ".ve-room-caption",
    {
      "products": "count",
      "units": "count"
    }
  ],
  "furniture.gallery": [
    "{done} av {total} galleriplasser",
    "{done} of {total} gallery slots",
    "{done} de {total} espacios de galería",
    ".fp-panel,.fp-editor",
    {
      "done": "count",
      "total": "count"
    }
  ],
  "furniture.priceLines": [
    "{done} av {total} produktlinjer med pris. Produktpriser endrer ikke pakkeprisen.",
    "{done} of {total} product lines have a price. Product prices do not change the package price.",
    "{done} de {total} líneas de productos con precio. Los precios de productos no cambian el precio del paquete.",
    ".fp-panel,.fp-editor",
    {
      "done": "count",
      "total": "count"
    }
  ],
  "furniture.question": [
    "Spørsmål {index}",
    "Question {index}",
    "Pregunta {index}",
    ".fp-editor,.fp-panel",
    {
      "index": "count"
    }
  ],
  "furniture.removeQuestion": [
    "Fjern spørsmål {index}",
    "Remove question {index}",
    "Quitar pregunta {index}",
    ".fp-editor,.fp-panel",
    {
      "index": "count"
    }
  ],
  "furniture.descriptionLocale": [
    "Beskrivelse · {name}",
    "Description · {name}",
    "Descripción · {name}",
    ".fp-editor,.fp-panel",
    {
      "name": "raw"
    }
  ],
  "furniture.questionLocale": [
    "Spørsmål · {name}",
    "Question · {name}",
    "Pregunta · {name}",
    ".fp-editor,.fp-panel",
    {
      "name": "raw"
    }
  ],
  "property.enableFeed": [
    "Aktiver {name}",
    "Enable {name}",
    "Activar {name}",
    ".pm-workspace,.wset-feed-card",
    {
      "name": "raw"
    }
  ],
  "property.recordCounts": [
    "Registrert: {total} · Synlige oppføringer: {visible} · Skjulte: {hidden} · Publiseringssperret: {blocked}",
    "Registered: {total} · Visible records: {visible} · Hidden: {hidden} · Publication blocked: {blocked}",
    "Registrados: {total} · Registros visibles: {visible} · Ocultos: {hidden} · Publicación bloqueada: {blocked}",
    ".pm-workspace",
    {
      "total": "count",
      "visible": "count",
      "hidden": "count",
      "blocked": "count"
    }
  ],
  "property.selectAll": [
    "Velg alle {count}",
    "Select all {count}",
    "Seleccionar todos los {count}",
    ".pm-workspace",
    {
      "count": "count"
    }
  ],
  "property.selectRegister": [
    "Velg hele registeret ({count}, inkl. utkast og tidligere arkiverte)",
    "Select entire register ({count}, including drafts and previously archived)",
    "Seleccionar todo el registro ({count}, incluidos borradores y archivados)",
    ".pm-workspace",
    {
      "count": "count"
    }
  ]
});
 Object.assign(dynamicMessages,{
  'property.highlightProgress':['{done} av {total} punkter','{done} of {total} items','{done} de {total} puntos','.pd-translation-field-state',{done:'count',total:'count'}],
  'property.highlightCompact':['· {done} av {total} punkter','· {done} of {total} items','· {done} de {total} puntos','.pd-translation-field-state',{done:'count',total:'count'}],
  'property.fieldDetailStatusPointsObservation':['· {status} · {done} av {total} punkter · {observation}','· {status} · {done} of {total} items · {observation}','· {status} · {done} de {total} puntos · {observation}','.pd-translation-field-state',{status:'label',done:'count',total:'count',observation:'label'}],
  'property.fieldDetailStatusPoints':['· {status} · {done} av {total} punkter','· {status} · {done} of {total} items','· {status} · {done} de {total} puntos','.pd-translation-field-state',{status:'label',done:'count',total:'count'}],
  'property.fieldDetailPointsObservation':['· {done} av {total} punkter · {observation}','· {done} of {total} items · {observation}','· {done} de {total} puntos · {observation}','.pd-translation-field-state',{done:'count',total:'count',observation:'label'}],
  'property.fieldDetailStatusObservation':['· {status} · {observation}','· {status} · {observation}','· {status} · {observation}','.pd-translation-field-state',{status:'label',observation:'label'}],
  'property.fieldDetailStatus':['· {status}','· {status}','· {status}','.pd-translation-field-state',{status:'label'}],
  'furniture.price':['Fra € {value}','From € {value}','Desde € {value}','.ve-price',{value:'raw'}],
  'furniture.rooms':['{count} rom','{count} rooms','{count} habitaciones','.fp-panel,.fp-register,.ve-panel',{count:'count'}],
  'furniture.productCount':['{count} produkter','{count} products','{count} productos','.fp-panel,.fp-register,.ve-panel',{count:'count'}],
  'editor.reference':['Referanse: {value}','Reference: {value}','Referencia: {value}','.rd-info',{value:'raw'}],
  'editor.slug':['URL-navn (slug): {value}','URL name (slug): {value}','Nombre de URL (slug): {value}','.rd-info',{value:'raw'}],
  'editor.advisor':['Rådgiver-ID: {value}','Advisor ID: {value}','ID del asesor: {value}','.ve-panel',{value:'raw'}],
  'editor.propertyTypes':['Boligtyper: {value}','Property types: {value}','Tipos de vivienda: {value}','.ve-panel',{value:'raw'}],
  'editor.propertyReferences':['Eiendomsreferanser: {value}','Property references: {value}','Referencias inmobiliarias: {value}','.ve-panel',{value:'raw'}],
  'editor.delivery':['Levering inkludert: {value}','Delivery included: {value}','Entrega incluida: {value}','.ve-panel',{value:'label'}]
 });
 Object.assign(dynamicMessages,{
 "server.queue": [
  "Overføringskø ({count})",
  "Transfer queue ({count})",
  "Cola de transferencias ({count})",
  ".fm-queue-toggle",
  {
   "count": "count"
  }
 ],
 "server.queueProcessed": [
  "{done} av {total} behandlet",
  "{done} of {total} processed",
  "{done} de {total} procesados",
  ".fm-queue-toggle",
  {
   "done": "count",
   "total": "count"
  }
 ],
 "server.transferSummary": [
  "{done} filer fullført · {skipped} hoppet over · {failed} feil",
  "{done} files completed · {skipped} skipped · {failed} errors",
  "{done} archivos completados · {skipped} omitidos · {failed} errores",
  ".fm-queue-summary",
  {
   "done": "count",
   "skipped": "count",
   "failed": "count"
  }
 ],
 "server.selection": [
  "{count} valgt · {folders} mapper · {files} filer",
  "{count} selected · {folders} folders · {files} files",
  "{count} seleccionados · {folders} carpetas · {files} archivos",
  "#fm-workspace",
  {
   "count": "count",
   "folders": "count",
   "files": "count"
  }
 ],
 "server.sessions": [
  "{shown} av {total} økter",
  "{shown} of {total} sessions",
  "{shown} de {total} sesiones",
  ".fm-history-register",
  {
   "shown": "count",
   "total": "count"
  }
 ],
 "server.errors": [
  "{count} feil",
  "{count} errors",
  "{count} errores",
  ".fm-history-register",
  {
   "count": "count"
  }
 ],
 "server.operations": [
  "{count} operasjoner",
  "{count} operations",
  "{count} operaciones",
  ".fm-history-register",
  {
   "count": "count"
  }
 ],
 "server.skipped": [
  "{count} hoppet over",
  "{count} skipped",
  "{count} omitidos",
  ".fm-history-register",
  {
   "count": "count"
  }
 ],
 "server.cancelled": [
  "{count} avbrutt",
  "{count} cancelled",
  "{count} cancelados",
  ".fm-history-register",
  {
   "count": "count"
  }
 ],
 "server.uploaded": [
  "↑ {count} lastet opp",
  "↑ {count} uploaded",
  "↑ {count} subidos",
  ".fm-history-register",
  {
   "count": "count"
  }
 ],
 "server.downloaded": [
  "↓ {count} lastet ned",
  "↓ {count} downloaded",
  "↓ {count} descargados",
  ".fm-history-register",
  {
   "count": "count"
  }
 ],
 "server.passwordPrompt": [
  "Oppgi passord for {identity}.",
  "Enter password for {identity}.",
  "Introduce la contraseña para {identity}.",
  ".fm-dialog",
  {
   "identity": "raw"
  }
 ],
 "server.connections": [
  "{active}/{requested} tilkoblinger",
  "{active}/{requested} connections",
  "{active}/{requested} conexiones",
  ".fm-queue-summary",
  {
   "active": "count",
   "requested": "count"
  }
 ],
 "server.dbHeading": [
  "Konfigurer – {name}",
  "Configure – {name}",
  "Configurar – {name}",
  "html[data-wset-isolated-dialog] #heading",
  {
   "name": "raw"
  }
 ],
 "server.taskDaily": [
  "Daglig {time}",
  "Daily at {time}",
  "Cada día a las {time}",
  ".fm-st-schedule",
  {
   "time": "raw"
  }
 ],
 "server.taskPeriod.minutt": [
  "Hvert {count} minutt",
  "Every {count} minute",
  "Cada {count} minuto",
  ".fm-st-schedule",
  {
   "count": "count"
  }
 ],
 "server.taskInterval.minutt": [
  "Hvert {count} minutt (intervall)",
  "Every {count} minutes (interval)",
  "Cada {count} minutos (intervalo)",
  ".fm-st-schedule",
  {
   "count": "count"
  }
 ],
 "server.taskPeriod.time": [
  "Hvert {count} time",
  "Every {count} hour",
  "Cada {count} hora",
  ".fm-st-schedule",
  {
   "count": "count"
  }
 ],
 "server.taskInterval.time": [
  "Hvert {count} time (intervall)",
  "Every {count} hours (interval)",
  "Cada {count} horas (intervalo)",
  ".fm-st-schedule",
  {
   "count": "count"
  }
 ],
 "server.taskPeriod.dag": [
  "Hvert {count} dag",
  "Every {count} day",
  "Cada {count} día",
  ".fm-st-schedule",
  {
   "count": "count"
  }
 ],
 "server.taskInterval.dag": [
  "Hvert {count} dag (intervall)",
  "Every {count} days (interval)",
  "Cada {count} días (intervalo)",
  ".fm-st-schedule",
  {
   "count": "count"
  }
 ],
 "server.taskPeriod.uke": [
  "Hvert {count} uke",
  "Every {count} week",
  "Cada {count} semana",
  ".fm-st-schedule",
  {
   "count": "count"
  }
 ],
 "server.taskInterval.uke": [
  "Hvert {count} uke (intervall)",
  "Every {count} weeks (interval)",
  "Cada {count} semanas (intervalo)",
  ".fm-st-schedule",
  {
   "count": "count"
  }
 ],
 "server.taskPeriod.måned": [
  "Hvert {count} måned",
  "Every {count} month",
  "Cada {count} mes",
  ".fm-st-schedule",
  {
   "count": "count"
  }
 ],
 "server.taskInterval.måned": [
  "Hvert {count} måned (intervall)",
  "Every {count} months (interval)",
  "Cada {count} meses (intervalo)",
  ".fm-st-schedule",
  {
   "count": "count"
  }
 ],
 "server.taskName": [
  "Oppgave #{number}",
  "Task #{number}",
  "Tarea #{number}",
  ".fm-st",
  {
   "number": "raw"
  }
 ],
 "server.diagnosticMeasured": [
  "Målt {stamp}",
  "Measured {stamp}",
  "Medido {stamp}",
  ".fm-sd header",
  {
   "stamp": "raw"
  }
 ],
 "module.version": [
  "Velg versjon for {name}",
  "Select version for {name}",
  "Seleccionar versión para {name}",
  "[data-mm-version]",
  {
   "name": "raw"
  }
 ],
 "module.search": [
  "Søk i {name}",
  "Search in {name}",
  "Buscar en {name}",
  "[data-mm-search]",
  {
   "name": "label"
  }
 ],
 "module.selection": [
  "{done} av {total} valgt",
  "{done} of {total} selected",
  "{done} de {total} seleccionados",
  ".mm-ws-multi",
  {
   "done": "count",
   "total": "count"
  }
 ],
 "module.activeLanguages": [
  "{count} aktive språk · automatisk synkronisert",
  "{count} active languages · automatically synchronized",
  "{count} idiomas activos · sincronizados automáticamente",
  ".mm-language-summary",
  {
   "count": "count"
  }
 ],
 "module.syncResult": [
  "Synkronisert: {failed} pakkefeil, {pending} avventer.",
  "Synchronized: {failed} package errors, {pending} pending.",
  "Sincronizado: {failed} errores de paquetes, {pending} pendientes.",
  "#toast,.mm",
  {
   "failed": "count",
   "pending": "count"
  }
 ],
 "update.installed": [
  "Installert: v{version}",
  "Installed: v{version}",
  "Instalado: v{version}",
  "#app-update-installed",
  {
   "version": "raw"
  }
 ],
 "update.available": [
  "Ny versjon tilgjengelig: v{version}",
  "New version available: v{version}",
  "Nueva versión disponible: v{version}",
  "#app-update-status",
  {
   "version": "raw"
  }
 ],
 "update.downloading": [
  "Laster ned og verifiserer … {percent} %",
  "Downloading and verifying … {percent}%",
  "Descargando y verificando … {percent} %",
  "#app-update-status",
  {
   "percent": "count"
  }
 ],
 "update.error": [
  "Oppdateringen kunne ikke fullføres: {error}",
  "The update could not be completed: {error}",
  "No se pudo completar la actualización: {error}",
  "#app-update-status",
  {
   "error": "raw"
  }
 ],
 "vault.category": [
  "{label} ({count})",
  "{label} ({count})",
  "{label} ({count})",
  "#vault-filters button",
  {
   "label": "label",
   "count": "count"
  }
 ],
 "analytics.searchTop": [
  "{name} er mest registrerte søkekriterium ({count} søk).",
  "{name} is the most recorded search criterion ({count} searches).",
  "{name} es el criterio de búsqueda más registrado ({count} búsquedas).",
  ".wa-dashboard",
  {
   "name": "raw",
   "count": "count"
  }
 ],
 "analytics.searchSuccess": [
  "{count} av {total} registrerte søk ga treff.",
  "{count} of {total} recorded searches returned results.",
  "{count} de {total} búsquedas registradas devolvieron resultados.",
  ".wa-dashboard",
  {
   "count": "count",
   "total": "count"
  }
 ],
 "analytics.searchEmpty": [
  "{count} søk uten treff. Se kolonnen Uten treff for kriterier.",
  "{count} searches without results. See the No results column for criteria.",
  "{count} búsquedas sin resultados. Consulta la columna Sin resultados para ver los criterios.",
  ".wa-dashboard",
  {
   "count": "count"
  }
 ],
 "analytics.assistantTop": [
  "{name} er mest registrerte tema ({count} meldinger).",
  "{name} is the most recorded topic ({count} messages).",
  "{name} es el tema más registrado ({count} mensajes).",
  ".wa-dashboard",
  {
   "name": "raw",
   "count": "count"
  }
 ],
 "analytics.knowledgeGaps": [
  "{count} registrerte kunnskapshull.",
  "{count} recorded knowledge gaps.",
  "{count} lagunas de conocimiento registradas.",
  ".wa-dashboard",
  {
   "count": "count"
  }
 ],
 "analytics.recommendations": [
  "{count} boliganbefalinger registrert.",
  "{count} property recommendations recorded.",
  "{count} recomendaciones de inmuebles registradas.",
  ".wa-dashboard",
  {
   "count": "count"
  }
 ],
 "analytics.furnitureOpens": [
  "{count} registrerte åpninger av møbelpakker.",
  "{count} recorded furniture package opens.",
  "{count} aperturas de paquetes de muebles registradas.",
  ".wa-dashboard",
  {
   "count": "count"
  }
 ],
 "analytics.furnitureTop": [
  "{name} er mest åpnet ({count}).",
  "{name} is the most opened ({count}).",
  "{name} es el más abierto ({count}).",
  ".wa-dashboard",
  {
   "name": "raw",
   "count": "count"
  }
 ],
 "analytics.furnitureQuote": [
  "{count} klikk på «Be om tilbud».",
  "{count} clicks on “Request a quote”.",
  "{count} clics en «Solicitar presupuesto».",
  ".wa-dashboard",
  {
   "count": "count"
  }
 ]
});
 Object.assign(dynamicMessages,{
 "server.preparedLocal": [
  "{folders} mapper · {files} filer · {total} totalt klargjort",
  "{folders} folders · {files} files · {total} prepared in total",
  "{folders} carpetas · {files} archivos · {total} preparados en total",
  ".fm-panel footer",
  {
   "folders": "count",
   "files": "count",
   "total": "count"
  }
 ],
 "server.preparedRemote": [
  "{folders} mapper · {files} filer · Ingen automatisk sletting",
  "{folders} folders · {files} files · No automatic deletion",
  "{folders} carpetas · {files} archivos · Sin eliminación automática",
  ".fm-panel footer",
  {
   "folders": "count",
   "files": "count"
  }
 ],
 "server.lifecycleChecked": [
  "Kontrollert {stamp}",
  "Checked {stamp}",
  "Comprobado {stamp}",
  ".fm-life-summary",
  {
   "stamp": "raw"
  }
 ],
 "server.lifecycleWorkers": [
  "New: {new} · Existing: {existing}",
  "New: {new} · Existing: {existing}",
  "New: {new} · Existing: {existing}",
  ".fm-life-step",
  {
   "new": "label",
   "existing": "label"
  }
 ]
});
 Object.assign(dynamicMessages,{
  'editor.featuredOrder':['Fremhevet: {state} · Visningsrekkefølge: {count}','Featured: {state} · Display order: {count}','Destacado: {state} · Orden de visualización: {count}','.ve-panel',{state:'label',count:'count'}],
  'editor.furnitureSlug':['Nettadresse (slug): {value}','Web address (slug): {value}','Dirección web (slug): {value}','.ve-panel',{value:'raw'}],
  'register.queueSelection':['{done} av {total} valgt','{done} of {total} selected','{done} de {total} seleccionados','.pm-selection-count',{done:'count',total:'count'}],
  'register.queueSelectionUnknown':['{done} av – valgt','{done} of – selected','{done} de – seleccionados','.pm-selection-count',{done:'count'}]
 });
 Object.assign(dynamicMessages, {
  "analytics.markerDays": [
    "{count} dager før / etter",
    "{count} days before / after",
    "{count} días antes / después",
    ".wa-dashboard,.wa-marker-form",
    {
      "count": "count"
    }
  ],
  "analytics.markerDelete": [
    "Vil du slette markøren «{name}»? Analysedata beholdes.",
    "Delete the marker “{name}”? Analytics data is preserved.",
    "¿Eliminar el marcador «{name}»? Se conservan los datos de análisis.",
    ".wa-dashboard,.wa-modal",
    {
      "name": "raw"
    }
  ],
  "analytics.markerTiming": [
    "{date} · {count} dager før / etter",
    "{date} · {count} days before / after",
    "{date} · {count} días antes / después",
    ".wa-foot",
    {
      "date": "raw",
      "count": "count"
    }
  ],
  "analytics.markerTimingNote": [
    "{date} · {count} dager før / etter · {description}",
    "{date} · {count} days before / after · {description}",
    "{date} · {count} días antes / después · {description}",
    ".wa-foot",
    {
      "date": "raw",
      "count": "count",
      "description": "raw"
    }
  ],
  "analytics.top30": [
    "Topp 30 av {count}",
    "Top 30 of {count}",
    "30 primeros de {count}",
    ".wa-foot",
    {
      "count": "count"
    }
  ],
  "analytics.mapLocations": [
    "{mode} · {done} av {total} områder kartfestet. Omtrentlige områdeposisjoner, ikke boligadresser.",
    "{mode} · {done} of {total} areas mapped. Approximate area locations, not property addresses.",
    "{mode} · {done} de {total} zonas ubicadas en el mapa. Ubicaciones aproximadas de zonas, no direcciones de propiedades.",
    ".wa-foot",
    {
      "mode": "label",
      "done": "count",
      "total": "count"
    }
  ],
  "analytics.areaMeasurements": [
    "{period} · Separate målinger. Områdesider identifiseres fra prosjektets sidehierarki. Historiske områder uten sikker geografisk kobling beholdes i tabellen.",
    "{period} · Separate measurements. Area pages are identified from the project page hierarchy. Historical areas without a reliable geographic link remain in the table.",
    "{period} · Mediciones separadas. Las páginas de zonas se identifican a partir de la jerarquía de páginas del proyecto. Las zonas históricas sin una vinculación geográfica fiable se conservan en la tabla.",
    ".wa-foot",
    {
      "period": "raw"
    }
  ],
  "analytics.searchCount": [
    "{count} registrerte fritekstsøk. Personvernfiltrerte søk vises ikke som tekst. Andel av registrerte søkeord; treff totalt er summen av søkeresultater. Historisk dekning kan være ufullstendig.",
    "{count} recorded free-text searches. Privacy-filtered searches are not displayed as text. Share of recorded search terms; total hits are the sum of search results. Historical coverage may be incomplete.",
    "{count} búsquedas de texto libre registradas. Las búsquedas filtradas por privacidad no se muestran como texto. Proporción de términos de búsqueda registrados; el total de coincidencias es la suma de resultados. La cobertura histórica puede ser incompleta.",
    ".wa-foot",
    {
      "count": "count"
    }
  ],
  "analytics.searchPeriod": [
    "{period} · Kun registrerte søk etter samtykke. Unike søk og kombinasjoner av filtre måles ikke.",
    "{period} · Only searches recorded after consent. Unique searches and filter combinations are not measured.",
    "{period} · Solo búsquedas registradas tras el consentimiento. No se miden búsquedas únicas ni combinaciones de filtros.",
    ".wa-foot",
    {
      "period": "raw"
    }
  ],
  "analytics.propertyViews": [
    "{count} boligvisninger · Andel innenfor hver kategori. Fordelingene er uavhengige.",
    "{count} property views · Share within each category. Distributions are independent.",
    "{count} visitas a propiedades · Proporción dentro de cada categoría. Las distribuciones son independientes.",
    ".wa-foot",
    {
      "count": "count"
    }
  ],
  "analytics.assistantPeriod": [
    "{period} · Samtykkebaserte hendelser, ikke unike personer. Ingen rå samtaletekst. Sammenligning teller inkluderte boligobjekter, ikke unike sammenligningsøkter.",
    "{period} · Consent-based events, not unique people. No raw conversation text. Comparison counts included properties, not unique comparison sessions.",
    "{period} · Eventos basados en consentimiento, no personas únicas. No se incluye el texto original de las conversaciones. La comparación cuenta las propiedades incluidas, no sesiones únicas de comparación.",
    ".wa-foot",
    {
      "period": "raw"
    }
  ],
  "analytics.furnitureEnquiries": [
    "{state} · Bekreftede møbelhenvendelser: {count}",
    "{state} · Confirmed furniture enquiries: {count}",
    "{state} · Consultas de muebles confirmadas: {count}",
    ".wa-foot",
    {
      "state": "label",
      "count": "raw"
    }
  ],
  "analytics.furniturePeriod": [
    "{period} · Tilbudsklikk er ikke bekreftede forespørsler. Karusellvisning alene teller ikke som åpning. Samtykkebaserte hendelser, ikke unike personer.",
    "{period} · Quote clicks are not confirmed enquiries. Carousel views alone do not count as opens. Consent-based events, not unique people.",
    "{period} · Los clics en presupuestos no son consultas confirmadas. Ver un carrusel no equivale a abrirlo. Eventos basados en consentimiento, no personas únicas.",
    ".wa-foot",
    {
      "period": "raw"
    }
  ],
  "analytics.confirmedProperty": [
    "Bekreftede boligforespørsler ({count})",
    "Confirmed property enquiries ({count})",
    "Consultas inmobiliarias confirmadas ({count})",
    ".wa-chart-head",
    {
      "count": "count"
    }
  ],
  "analytics.sessionSubmission": [
    "Økter med innsending: {count}",
    "Sessions with submission: {count}",
    "Sesiones con envío: {count}",
    ".wa-usage-values",
    {
      "count": "raw"
    }
  ],
  "analytics.eligibleSessions": [
    "Kvalifiserte økter: {count}",
    "Eligible sessions: {count}",
    "Sesiones aptas: {count}",
    ".wa-usage-values",
    {
      "count": "raw"
    }
  ],
  "analytics.conversionPeriod": [
    "{period} · Kontaktklikk er kontaktforsøk, ikke bekreftede henvendelser. SMTP-aksept er ikke bekreftet levering. Samtykkebaserte hendelser, ikke unike personer.",
    "{period} · Contact clicks are contact attempts, not confirmed enquiries. SMTP acceptance is not confirmed delivery. Consent-based events, not unique people.",
    "{period} · Los clics de contacto son intentos de contacto, no consultas confirmadas. La aceptación SMTP no confirma la entrega. Eventos basados en consentimiento, no personas únicas.",
    ".wa-foot",
    {
      "period": "raw"
    }
  ],
  "editor.teamPortrait": [
    "Dette portrettet tilhører kun {name}, ikke hele teamseksjonen.",
    "This portrait belongs only to {name}, not the entire team section.",
    "Este retrato pertenece solo a {name}, no a toda la sección del equipo.",
    ".team-portrait-panel",
    {
      "name": "raw"
    }
  ],
  "editor.languageCount": [
    "{done} / {total} oversettelser",
    "{done} / {total} translations",
    "{done} / {total} traducciones",
    ".language-progress",
    {
      "done": "count",
      "total": "count"
    }
  ],
  "editor.languageHeading": [
    "SPRÅK · {name}",
    "LANGUAGE · {name}",
    "IDIOMA · {name}",
    ".group-head",
    {
      "name": "raw"
    }
  ],
  "editor.pageSections": [
    "Seksjoner på {name}",
    "Sections on {name}",
    "Secciones de {name}",
    ".sidebar-sections",
    {
      "name": "raw"
    }
  ],
  "overview.issueCount": [
    "Vis alle {count} kontrollpunkter",
    "Show all {count} checks",
    "Mostrar las {count} comprobaciones",
    ".ov-show-issues",
    {
      "count": "count"
    }
  ],
  "module.servicesReview": [
    "Konfigurerte tjenester som må vurderes: {services}",
    "Configured services to review: {services}",
    "Servicios configurados que deben revisarse: {services}",
    ".mm-ws-group",
    {
      "services": "raw"
    }
  ],
  "furniture.quantityLabel": [
    "Antall {count}",
    "Quantity {count}",
    "Cantidad {count}",
    "[data-item-quantity]",
    {
      "count": "count"
    }
  ],
  "server.otherPropertyTasks": [
    "Andre eiendomsoppgaver funnet: {tasks}. Avklar dem i Planlagte oppgaver.",
    "Other property tasks found: {tasks}. Resolve them in Scheduled tasks.",
    "Se encontraron otras tareas inmobiliarias: {tasks}. Resuélvalas en Tareas programadas.",
    ".fm-db-error",
    {
      "tasks": "raw"
    }
  ]
});
 const localeCodes={no:'nb-NO',en:'en-GB',es:'es-ES'};
 const getLocale=()=>localeCodes[language];
 const formatNumber=(value,options)=>Number.isFinite(Number(value))&&value!==null&&value!==''?new Intl.NumberFormat(getLocale(),options).format(Number(value)):'–';
 const formatDate=(value,options={dateStyle:'short',timeStyle:'short'})=>{
  const date=new Date(value??NaN);return Number.isFinite(date.getTime())?new Intl.DateTimeFormat(getLocale(),options).format(date):'–';
 };
 const escapePattern=s=>s.replace(/[.*+?^\${}()|[\]\\]/g,'\\$&');
 const placeholder=/\{([a-zA-Z][a-zA-Z0-9]*)\}/g;
 function translateStatic(source,target,context){
  if(target==='no')return source;
  if(context?.closest?.('.fm-profile-dialog')&&Object.hasOwn(serverProfileMessages,source))return serverProfileMessages[source][target==='en'?0:1];
  return Object.hasOwn(dictionary[target]||{},source)?dictionary[target][source]:source;
 }
 const compiledMessages=Object.entries(dynamicMessages).map(([id,entry])=>{
  const [source,,,selector,types]=entry;let pattern='^',cursor=0;const keys=[];
  for(const match of source.matchAll(placeholder)){
   pattern+=escapePattern(source.slice(cursor,match.index))+(types[match[1]]==='count'?'(\\d+(?:[ \u00a0\u202f]\\d{3})*)':'([^\\r\\n]+?)');
   keys.push(match[1]);cursor=match.index+match[0].length;
  }
  pattern+=escapePattern(source.slice(cursor))+'$';
  return {id,selector,keys,match:new RegExp(pattern)};
 });
 function formatMessage(id,args={},target=language,context){
  const entry=Object.hasOwn(dynamicMessages,id)?dynamicMessages[id]:null;
  if(!entry||!supported.includes(target))throw Error('Unknown WSET UI message or locale: '+id);
  const template=entry[supported.indexOf(target)],types=entry[4];
  return template.replace(placeholder,(_,key)=>{
   if(!Object.hasOwn(args,key))throw Error('Missing WSET UI message parameter: '+key);
   const value=String(args[key]??'');
   if(types[key]==='count'){
    if(!/^\d+(?:[ \u00a0\u202f]\d{3})*$/.test(value))throw Error('Invalid WSET UI message count: '+key);
    return new Intl.NumberFormat(localeCodes[target]).format(Number(value.replace(/[ \u00a0\u202f]/g,'')));
   }
   return types[key]==='label'?translateStatic(value,target,context):value;
  });
 }
 function translateDynamic(source,context){
  for(const entry of compiledMessages){
   // Explicit translate() calls may format a known message without a DOM node.
   // For DOM scanning, only matching application controls are eligible.
   if(context&&!context.closest?.(entry.selector))continue;
   const match=entry.match.exec(source);if(!match)continue;
   const args=Object.fromEntries(entry.keys.map((key,i)=>[key,match[i+1]]));
   return formatMessage(entry.id,args,language,context);
  }
  return source;
 }
 function translate(source,context){
  if(language==='no'||typeof source!=='string')return source;
  const exact=translateStatic(source,language,context);
  if(exact!==source)return exact;
  // Electron supplies a technical IPC envelope around renderer-facing messages.
  // Translate only a known WSET payload in actual diagnostic controls; keep the
  // channel, prefix, unknown provider responses and stack traces untouched.
  if(context?.closest?.('#toast,.wset-confirm-message,.wset-confirm-detail,.fm-message,.fm-db-error,.sw-note[role="alert"]')){
   const wrapped=source.match(/^(Error invoking remote method '[^'\r\n]+':\s*(?:Error:\s*)?)([^\r\n]+)$/);
   if(wrapped){const payload=translateStatic(wrapped[2],language,context);if(payload!==wrapped[2])return wrapped[1]+payload;}
  }
  const dynamic=translateDynamic(source,context);if(dynamic!==source)return dynamic;
  // Keep legacy icon prefixes such as '↶ Angre' and '▤ Sider'.
  const leading=source.match(/^([^\p{L}\p{N}]+)(.+)$/u);
  return leading ? leading[1]+translateStatic(leading[2],language,context) : source;
 }
 function excluded(el){return el?.closest?.('script,style,pre,code,textarea,[data-no-translate],[data-lw-literal],#project-name,[contenteditable="true"],.page-name:not(.tree-linked-page-name),.crumb strong,.content-record span,.brand-upload,.language-entry small,.language-entry textarea')}
 // Typed display-only values in newly rendered application markup. They are never
 // read from editable fields or project language maps. Keep the original value in
 // the binding so changing app language does not require a workspace redraw.
 const formattedValues=new WeakMap();
 const escapeHtml=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function valueMarkup(kind,value){
  if(!['number','date'].includes(kind)||value===null||value===undefined||value==='')return '–';
  if(kind==='number'&&!Number.isFinite(Number(value)))return '–';
  if(kind==='date'&&!Number.isFinite(new Date(value).getTime()))return '<span data-no-translate>'+escapeHtml(value)+'</span>';
  const raw=kind==='number'?Number(value):new Date(value).toISOString();
  const rendered=kind==='date'?formatDate(raw,{dateStyle:'short',timeStyle:'medium'}):formatNumber(raw);
  return '<span data-wset-ui-value="'+escapeHtml(JSON.stringify([kind,raw]))+'">'+escapeHtml(rendered)+'</span>';
 }
 function bindMarkup(root){
  const nodes=[...(root.matches?.('[data-wset-ui-value]')?[root]:[]),...(root.querySelectorAll?.('[data-wset-ui-value]')||[])];
  for(const el of nodes){
   if(!el.hasAttribute('data-wset-ui-value')||excluded(el))continue;
   let binding;try{binding=JSON.parse(el.getAttribute('data-wset-ui-value'));}catch{continue;}
   if(!Array.isArray(binding)||binding.length!==2)continue;
   const [kind,value]=binding;
   if(kind==='number'&&typeof value==='number'&&Number.isFinite(value)||kind==='date'&&typeof value==='string'&&Number.isFinite(new Date(value).getTime())){
    const next=kind==='number'?formatNumber(value):formatDate(value,{dateStyle:'short',timeStyle:'medium'});
    if(el.textContent!==next)el.textContent=next;
   }
  }
 }
 function setFormatted(el,kind,value,options,fallback='–'){
  if(!el)return;
  if(value===null||value===undefined||value===''){
   formattedValues.delete(el);el.removeAttribute('data-wset-ui-formatted');el.textContent=fallback;return;
  }
  const formatter=kind==='date'?formatDate:formatNumber;
  const rendered=formatter(value,options);
  formattedValues.set(el,{kind,value,options,last:rendered});
  el.setAttribute('data-wset-ui-formatted','');el.textContent=rendered;
 }
 function updateFormatted(root){
  const nodes=[...(root.matches?.('[data-wset-ui-formatted]')?[root]:[]),...(root.querySelectorAll?.('[data-wset-ui-formatted]')||[])];
  for(const el of nodes){
   const binding=formattedValues.get(el);
   if(!binding||el.textContent!==binding.last){formattedValues.delete(el);el.removeAttribute('data-wset-ui-formatted');continue;}
   const next=(binding.kind==='date'?formatDate:formatNumber)(binding.value,binding.options);
   if(next!==binding.last){binding.last=next;el.textContent=next;}
  }
 }
 function apply(root=document.body){
  if(!root||!document.createTreeWalker)return;
  updateFormatted(root);
  bindMarkup(root);
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let node;
  while((node=walker.nextNode())){
   if(excluded(node.parentElement)||node.parentElement?.closest?.('[data-wset-ui-formatted],[data-wset-ui-value]'))continue;
   const value=node.nodeValue||'', old=originalTexts.get(node);
   const source=old&&old.last===value?old.source:value;
   const match=source.match(/^(\s*)(.*?)(\s*)$/s);if(!match)continue;
   const next=match[1]+translate(match[2],node.parentElement)+match[3];
   originalTexts.set(node,{source,last:next});if(next!==value)node.nodeValue=next;
  }
  for(const el of root.querySelectorAll?.('[title],[aria-label],[placeholder]')||[]){
   if(excluded(el))continue;
   let attrs=originalAttributes.get(el);if(!attrs){attrs={};originalAttributes.set(el,attrs)}
   for(const name of ['title','aria-label','placeholder']){
    if(!el.hasAttribute(name)||name==='title'&&el.hasAttribute('data-wset-literal-title'))continue;
    const raw=el.getAttribute(name),old=attrs[name];const source=old&&old.last===raw?old.source:raw;
    const result=translate(source,el);attrs[name]={source,last:result};if(result!==raw)el.setAttribute(name,result);
   }
  }
 }
 function setLanguage(next){
  if(!supported.includes(next))return false;
  const previous=language;language=next;
  const isolated=document.documentElement.hasAttribute?.('data-wset-isolated-dialog')===true;
  if(!isolated)try{(window.wsetPrefs||localStorage).setItem(STORAGE_KEY,language)}catch{}
  document.documentElement.lang=next;
  document.documentElement.setAttribute('data-designer-ui-locale',next);
  const select=document.getElementById('designer-ui-language');if(select)select.value=next;
  const flag=document.getElementById('designer-ui-flag');if(flag)flag.src=`./flags/${next}.svg`;
  apply();if(previous!==next&&typeof window.CustomEvent==='function')window.dispatchEvent?.(new window.CustomEvent('wset-ui-language-change',{detail:{language:next,locale:getLocale()}}));if(!isolated)window.cbpm?.desktopSettings?.({language:next})?.catch(()=>{});return true;
 }
 function getLanguage(){return language}
 window.cbpmDesignerUi={getLanguage,setLanguage,apply,translate,formatMessage,getLocale,formatNumber,formatDate,setFormatted,valueMarkup};
 document.addEventListener('DOMContentLoaded',()=>{
  let initial=language;
  if(!document.documentElement.hasAttribute?.('data-wset-isolated-dialog'))try{initial=(window.wsetPrefs||localStorage).getItem(STORAGE_KEY)||'no'}catch{}
  if(!supported.includes(initial))initial='no';
  document.getElementById('designer-ui-language')?.addEventListener('change',e=>setLanguage(e.target.value));
  setLanguage(initial);
  if(typeof MutationObserver==='function'){
   let queued=false;
   new MutationObserver(()=>{
    if(queued)return;queued=true;
    queueMicrotask(()=>{queued=false;apply()});
   }).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['title','aria-label','placeholder']});
  }
 });
})();
