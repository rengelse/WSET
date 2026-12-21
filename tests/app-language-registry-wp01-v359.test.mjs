import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../designer/ui/app-i18n.js',import.meta.url),'utf8');
function fixture(){
 const textNodes=[],elements=[],events=[],prefs=new Map();
 const element=(selectors=[],value='',attrs={})=>{
  const el={selectors:new Set(selectors),attrs:{...attrs},closest(selector){return selector.split(',').some(s=>this.selectors.has(s)||Object.hasOwn(this.attrs,s.slice(1,-1))&&s.startsWith('[')&&s.endsWith(']'))?this:null;},hasAttribute(key){return Object.hasOwn(this.attrs,key);},getAttribute(key){return this.attrs[key]??null;},setAttribute(key,value){this.attrs[key]=String(value);},removeAttribute(key){delete this.attrs[key];},matches(s){return !!this.closest(s);}};
  const node={parentElement:el,nodeValue:value};Object.defineProperty(el,'textContent',{get(){return node.nodeValue;},set(v){node.nodeValue=String(v);}});
  elements.push(el);textNodes.push(node);return el;
 };
 const body={querySelectorAll(selector){if(selector==='[data-wset-ui-formatted]')return elements.filter(e=>e.hasAttribute('data-wset-ui-formatted'));return elements.filter(e=>['title','aria-label','placeholder'].some(k=>e.hasAttribute(k)));}};
 const document={body,createTreeWalker(){let i=0;return {nextNode(){return textNodes[i++]||null;}};},documentElement:{lang:'no',setAttribute(){}},getElementById(){return null;},addEventListener(){}};
 const window={wsetPrefs:{setItem:(k,v)=>prefs.set(k,v),getItem:k=>prefs.get(k)},cbpm:{desktopSettings:async()=>{}},CustomEvent:class{constructor(type,options){this.type=type;this.detail=options.detail;}},dispatchEvent(e){events.push(e);}};
 vm.runInNewContext(source,{window,document,NodeFilter:{SHOW_TEXT:4}});
 return {api:window.cbpmDesignerUi,element,document,events,prefs};
}
test('APP-WP01 static chrome, live language roundtrip and original user content',()=>{
 const {api,element,document,events,prefs}=fixture();
 const main=element(['.nav-item'],'Møbelpakker',{title:'Prosjektets nøkkeltall'});
 const original=element(['[data-lw-literal]'],'Møbelpakker');
 const manual=element(['textarea'],'Oversett');
 const project=element(['[data-no-translate]'],'Møbelpakker');
 const warning=element([],'Oppgi PIN-koden for å fortsette.');
 const fieldProgress=element(['[data-pd-field-progress]'],'3 av 3 tekstfelt utfylt');
 const name=element(['#pd-translation-details-heading'],'Oversettelsesdetaljer – Norsk');
 const unbound=element([],'3 av 3 tekstfelt utfylt');
 for(const [locale,title,msg,field,details,attr] of [
  ['en','Furniture packages','Enter the PIN to continue.','3 of 3 text fields filled','Translation details – Norsk','Project key metrics'],
  ['es','Paquetes de mobiliario','Introduzca el PIN para continuar.','3 de 3 campos de texto completados','Detalles de traducción – Norsk','Indicadores clave del proyecto'],
  ['no','Møbelpakker','Oppgi PIN-koden for å fortsette.','3 av 3 tekstfelt utfylt','Oversettelsesdetaljer – Norsk','Prosjektets nøkkeltall']
 ]){
  assert.equal(api.setLanguage(locale),true);assert.equal(document.documentElement.lang,locale);assert.equal(prefs.get('cbpm-designer-ui-language'),locale);
  assert.equal(main.textContent,title);assert.equal(warning.textContent,msg);assert.equal(fieldProgress.textContent,field);assert.equal(name.textContent,details);assert.equal(main.getAttribute('title'),attr);
  assert.equal(original.textContent,'Møbelpakker');assert.equal(project.textContent,'Møbelpakker');assert.equal(manual.textContent,'Oversett');assert.equal(unbound.textContent,'3 av 3 tekstfelt utfylt');
 }
 assert.equal(events.length,3);assert.equal(api.setLanguage('de'),false);
});
test('parameterized messages preserve raw names and can update without losing original state',()=>{
 const {api,element}=fixture();const e=element(['#task-progress-label'],'2 av 4 fullført');api.setLanguage('en');assert.equal(e.textContent,'2 of 4 completed');
 e.textContent='3 av 4 fullført';api.apply();assert.equal(e.textContent,'3 of 4 completed');
 api.setLanguage('es');assert.equal(e.textContent,'3 de 4 completadas');
 api.setLanguage('no');assert.equal(e.textContent,'3 av 4 fullført');
 assert.equal(api.formatMessage('property.translationDetails',{name:'<Norsk & Espanol>'},'es'),'Detalles de traducción – <Norsk & Espanol>');
 assert.equal(api.formatMessage('template.steps',{stage:'Kontrollerer godkjent kandidat',done:2,total:5},'en'),'Checking approved candidate · 2 of 5 steps completed');
 assert.throws(()=>api.formatMessage('projects.count',{count:'abc'},'en'),/Invalid/);
 assert.throws(()=>api.formatMessage('projects.count',{},'en'),/Missing/);
 assert.throws(()=>api.formatMessage('unknown',{},'en'),/Unknown/);
});
test('nine audited dynamic examples resolve in EN and ES',()=>{
 const {api}=fixture();
 const rows=[
 ['3 av 3 tekstfelt utfylt','3 of 3 text fields filled','3 de 3 campos de texto completados'],
 ['Oversettelsesdetaljer – Norsk','Translation details – Norsk','Detalles de traducción – Norsk'],
 ['Oversetter 1 av 3: Overskrift · Engelsk …','Translating 1 of 3: Title · Engelsk …','Traduciendo 1 de 3: Título · Engelsk …'],
 ['5 aktive sider · 3 språk · 12 medier','5 active pages · 3 languages · 12 media items','5 páginas activas · 3 idiomas · 12 archivos multimedia'],
 ['2 av 4 fullført','2 of 4 completed','2 de 4 completadas'],
 ['2 av 4 behandlet · 1 feilet · 1 gjenstår · 50 %','2 of 4 processed · 1 failed · 1 remaining · 50%','Procesados: 2 de 4 · Errores: 1 · Pendientes: 1 · 50 %'],
 ['Klargjøring · 2 av 5 trinn fullført','Preparation · 2 of 5 steps completed','Preparación · 2 de 5 pasos completados'],
 ['Oversett manglende (4)','Translate missing (4)','Traducir faltantes (4)'],
 ['Viser 10 av 50 tekster','Showing 10 of 50 texts','Mostrando 10 de 50 textos'],
 ];
 for(const [no,en,es] of rows){
  api.setLanguage('en');assert.equal(api.translate(no),en,no);
  api.setLanguage('es');assert.equal(api.translate(no),es,no);
  api.setLanguage('no');assert.equal(api.translate(no),no);
 }
});
test('locale formatting refreshes an existing node without changing its original value',()=>{
 const {api,element}=fixture();const n=element([]),date=element([]),opts={year:'numeric',month:'long',day:'numeric',timeZone:'UTC'},value='2026-12-17T00:00:00Z';
 api.setFormatted(n,'number',123456.78);api.setFormatted(date,'date',value,opts);
 for(const [code,locale] of [['no','nb-NO'],['en','en-GB'],['es','es-ES']]){
  api.setLanguage(code);assert.equal(api.getLocale(),locale);assert.equal(n.textContent,new Intl.NumberFormat(locale).format(123456.78));assert.equal(date.textContent,new Intl.DateTimeFormat(locale,opts).format(new Date(value)));
 }
 api.setFormatted(date,'date',null,undefined,'Ingen aktive språk.');api.apply();assert.equal(date.textContent,'No hay idiomas activos.');api.setLanguage('no');assert.equal(date.textContent,'Ingen aktive språk.');
});

// Reviewed audit samples: exact expected translations, independent of production register.
const reviewed={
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
  ]
};
test('all 132 unique verified static audit findings have expected translations',()=>{const {api}=fixture();for(const [index,locale] of ['en','es'].entries()){api.setLanguage(locale);for(const [key,expected] of Object.entries(reviewed))assert.equal(api.translate(key),expected[index],key);}api.setLanguage('no');for(const key of Object.keys(reviewed))assert.equal(api.translate(key),key);});
