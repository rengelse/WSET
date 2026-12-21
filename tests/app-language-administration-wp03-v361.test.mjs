import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const code=read('designer/ui/app-i18n.js');
function fixture({isolated=false}={}){
 const nodes=[],elements=[],ids=new Map(),calls=[],ready=[];
 const element=(scopes=[],text='',attrs={})=>{
  const e={attrs:{...attrs},value:'',hidden:false,type:'text',closest(s){return s.split(',').some(x=>scopes.includes(x)||x.startsWith('[')&&x.endsWith(']')&&Object.hasOwn(this.attrs,x.slice(1,-1)))?this:null},matches(s){return !!this.closest(s)},hasAttribute(k){return Object.hasOwn(this.attrs,k)},getAttribute(k){return this.attrs[k]??null},setAttribute(k,v){this.attrs[k]=String(v)},removeAttribute(k){delete this.attrs[k]},querySelectorAll(){return[]},addEventListener(){}};
  const node={parentElement:e,nodeValue:text};Object.defineProperty(e,'textContent',{get(){return node.nodeValue},set(v){node.nodeValue=String(v)}});nodes.push(node);elements.push(e);return e;
 };
 const body={querySelectorAll(s){if(s==='[data-wset-ui-formatted]'||s==='[data-wset-ui-value]')return [];return elements.filter(e=>['title','aria-label','placeholder'].some(k=>e.hasAttribute(k)))}};
 const document={body,documentElement:{lang:'no',hasAttribute:k=>isolated&&k==='data-wset-isolated-dialog',setAttribute(){}},createTreeWalker(){let i=0;return{nextNode:()=>nodes[i++]||null}},getElementById:id=>ids.get(id)||null,addEventListener(ev,fn){if(ev==='DOMContentLoaded')ready.push(fn)}};
 const window={wsetPrefs:{getItem:()=>{calls.push('read');return 'no'},setItem:()=>calls.push('persist')},cbpm:{desktopSettings:async()=>{calls.push('desktop')}}};
 vm.runInNewContext(code,{window,document,NodeFilter:{SHOW_TEXT:4},Intl});
 return {window,document,api:window.cbpmDesignerUi,element,ids,calls,ready};
}
test('server, module and settings controls and attributes round-trip in the real application register',()=>{
 const {api,element}=fixture();
 const samples=[
 ['Databaseforbindelse','Database connection','Conexión a la base de datos'],
 ['Velg privat SSH-nøkkel','Select private SSH key','Seleccionar clave SSH privada'],
 ['Databaser og servermoduler','Databases and server modules','Bases de datos y módulos del servidor'],
 ['Installasjon og vedlikehold','Installation and maintenance','Instalación y mantenimiento'],
 ['Behold lagret passord','Keep saved password','Conservar contraseña guardada']
 ];
 const nodes=samples.map(([no])=>element([],no,{title:no,placeholder:no,'aria-label':no}));
 for(const [locale,i] of [['en',1],['es',2],['no',0]]){api.setLanguage(locale);for(const [n,e] of nodes.entries()){assert.equal(e.textContent,samples[n][i]);for(const a of ['title','placeholder','aria-label'])assert.equal(e.getAttribute(a),samples[n][i]);}}
});
test('typed administrative messages are scoped, retain names, and switch back to source',()=>{
 const {api,element}=fixture();
 const samples=[
 [['.fm-queue-toggle'],'Overføringskø (12)','Transfer queue (12)','Cola de transferencias (12)'],
 [['.fm-history-register'],'3 av 4 økter','3 of 4 sessions','3 de 4 sesiones'],
 [['.fm-dialog'],'Oppgi passord for user@host.no.','Enter password for user@host.no.','Introduce la contraseña para user@host.no.'],
 [['.mm-ws-multi'],'2 av 5 valgt','2 of 5 selected','2 de 5 seleccionados'],
 [['#app-update-status'],'Ny versjon tilgjengelig: v1.0.400','New version available: v1.0.400','Nueva versión disponible: v1.0.400'],
 [['#app-update-status'],'Oppdateringen kunne ikke fullføres: Publisert','The update could not be completed: Publisert','No se pudo completar la actualización: Publisert'],
 [['html[data-wset-isolated-dialog] #heading'],'Konfigurer – Merker','Configure – Merker','Configurar – Merker'],
 [['.fm-st-schedule'],'Daglig 07:00','Daily at 07:00','Cada día a las 07:00']
 ];
 const nodes=samples.map(([scope,no])=>element(scope,no));
 const raw=element(['[data-no-translate]'],'Publisert',{title:'Merker'}),unbound=element([],'Overføringskø (12)'),literalTitle=element([],'Lagre',{title:'Publisert','data-wset-literal-title':''});
 for(const [locale,i] of [['en',2],['es',3],['no',1]]){api.setLanguage(locale);nodes.forEach((e,j)=>assert.equal(e.textContent,samples[j][i]));assert.equal(raw.textContent,'Publisert');assert.equal(raw.getAttribute('title'),'Merker');assert.equal(unbound.textContent,'Overføringskø (12)');assert.equal(literalTitle.getAttribute('title'),'Publisert');}
});
test('native labels are an exact projection of the existing application registry and every authored native dialog is wired',()=>{
 const {api}=fixture(),labels=JSON.parse(read('designer/ui/native-dialog-labels.json')),main=read('designer/main.cjs');
 assert.equal(Object.keys(labels).length,57);
 for(const [no,pair] of Object.entries(labels)){api.setLanguage('en');assert.equal(api.translate(no),pair[0],no);api.setLanguage('es');assert.equal(api.translate(no),pair[1],no);api.setLanguage('no');assert.equal(api.translate(no),no);}
 const dialogs=main.match(/dialog\.show(?:Open|Save)Dialog\(/g)||[];
 assert.equal(dialogs.length,32);assert.equal((main.match(/dialog\.show(?:Open|Save)Dialog\(mainWindow,nativeDialogOptions\(/g)||[]).length,32);
 const helper=main.slice(main.indexOf('const nativeDialogLabels='),main.indexOf('const {createProjectOperationGate'));
 const opts={title:'Velg lokal mappe',defaultPath:'C:/Publisert',properties:['openDirectory'],filters:[{name:'Bilder',extensions:['jpg']},{name:'PDF',extensions:['pdf']}]};
 const sandbox={require:()=>labels,desktopPreferences:{status:()=>({language:'es'})},opts};
 vm.runInNewContext(helper+'\nresult=nativeDialogOptions(opts);',sandbox);
 assert.equal(sandbox.result.title,labels[opts.title][1]);assert.equal(sandbox.result.filters[0].name,labels.Bilder[1]);assert.equal(sandbox.result.filters[1].name,'PDF');assert.equal(sandbox.result.defaultPath,opts.defaultPath);assert.deepEqual(JSON.parse(JSON.stringify(sandbox.result.properties)),opts.properties);assert.deepEqual(JSON.parse(JSON.stringify(sandbox.result.filters.map(x=>x.extensions))),[['jpg'],['pdf']]);assert.equal(opts.title,'Velg lokal mappe');
});
test('isolated credentials dialog uses selected app language without persisting settings or changing submitted data',()=>{
 const f=fixture({isolated:true}),{window,document,ids,element,calls,ready}=f;let onContext,submission;
 for(const id of ['cancel','password','token','show-password','show-token','heading','intro','configuration','install-only','initialize','name-label','name','host','port','database','user','password-hint','api-fields','url','token-hint','submit','setup']){
  const e=element(id==='heading'?['html[data-wset-isolated-dialog] #heading']:[],id==='submit'?'Lagre':'');e.type=['password','token'].includes(id)?'password':'text';ids.set(id,e);
 }
 window.propertyInstall={onContext(fn){onContext=fn},submit(x){submission=JSON.parse(JSON.stringify(x))},cancel(){}};
 vm.runInNewContext(read('designer/ui/property-install.js'),{window,document});
 const context={mode:'configure',name:'Publisert',custom:true,connection:{host:'server.example',port:3306,database:'Merker',username:'Lagre',hasPassword:false},api:{url:'https://server.example/api',hasToken:false},language:'es'};
 onContext(context);for(const fn of ready)fn();assert.equal(document.documentElement.lang,'es');assert.equal(document.title,'Conexión a la base de datos');assert.equal(ids.get('heading').textContent,'Configurar – Publisert');assert.equal(ids.get('submit').textContent,'Guardar');assert.deepEqual(calls,[]);
 ids.get('password').value='Lagre';ids.get('token').value='a'.repeat(64);ids.get('setup').onsubmit({preventDefault(){}});assert.deepEqual(submission,{name:'Publisert',host:'server.example',port:3306,database:'Merker',username:'Lagre',password:'Lagre',url:'https://server.example/api',token:'a'.repeat(64)});assert.equal(ids.get('password').value,'');assert.equal(ids.get('token').value,'');
 const html=read('designer/ui/property-install.html'),main=read('designer/main.cjs');
 assert.match(html,/data-wset-isolated-dialog/);assert(html.indexOf('src="app-i18n.js"')<html.indexOf('src="property-install.js"'));assert.match(main,/property-install:context',\{\.\.\.context,language:desktopPreferences\.status\(\)\.language\}/);assert.match(main,/contextIsolation:true,sandbox:true,nodeIntegration:false,webSecurity:true,partition:'wset-property-install-'/);
});
test('reviewed APP-WP03 mappings are complete; product labels and raw values in renderer are protected',()=>{
 const {api}=fixture(),rows=read('APP-WP03-APPLICATION-LANGUAGE-MAPPING.tsv').trimEnd().split('\n').slice(1).map(r=>r.split('\t'));
 assert(rows.length>=500);assert.equal(new Set(rows.map(r=>r[0])).size,rows.length);for(const [no,en,es] of rows){assert(no&&en&&es);api.setLanguage('en');assert.equal(api.translate(no),en,no);api.setLanguage('es');assert.equal(api.translate(no),es,no);}
 assert.match(read('designer/ui/server-workspace.js'),/<td data-no-translate>\$\{esc\(r.displayPath\|\|r.name\)\}/);assert.match(read('designer/ui/scheduled-tasks.js'),/<small data-no-translate>\$\{esc\(r.command\)\}/);assert.match(read('designer/ui/password-vault.js'),/toggleAttribute\('data-no-translate',!!r.name\)/);
});
test('translated task and vault option text cannot change stored category identifiers',()=>{
 const html=read('designer/ui/index.html'),vault=html.match(/<select id="vault-category">([\s\S]*?)<\/select>/)[1],tasks=html.match(/<datalist id="task-categories">([\s\S]*?)<\/datalist>/)[1];
 assert.match(vault,/<option value="Server \/ FTP">Server Manager<\/option>/);
 assert.match(vault,/<option value="Egne oppføringer">Egne oppføringer<\/option>/);
 assert.match(tasks,/<option value="Eiendommer">Eiendommer<\/option>/);
 for(const section of [vault,tasks])assert.equal((section.match(/<option\b/g)||[]).length,(section.match(/<option value="/g)||[]).length);
 assert.match(read('designer/core/password-vault.cjs'),/const categories=\['Server \/ FTP'/);
});
