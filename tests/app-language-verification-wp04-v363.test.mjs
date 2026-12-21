import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
const code=read('designer/ui/app-i18n.js');
function fixture({isolated=false,prefs=new Map()}={}){
 const nodes=[],elements=[],ids=new Map(),calls=[],ready=[],events=[];let observer;
 const element=(scopes=[],text='',attrs={})=>{
  const e={attrs:{...attrs},value:'',hidden:false,type:'text',closest(s){return s.split(',').some(x=>scopes.includes(x)||x.startsWith('[')&&x.endsWith(']')&&Object.hasOwn(this.attrs,x.slice(1,-1)))?this:null},matches(s){return !!this.closest(s)},hasAttribute(k){return Object.hasOwn(this.attrs,k)},getAttribute(k){return this.attrs[k]??null},setAttribute(k,v){this.attrs[k]=String(v)},removeAttribute(k){delete this.attrs[k]},querySelectorAll(){return[]},addEventListener(){}};
  const node={parentElement:e,nodeValue:text};Object.defineProperty(e,'textContent',{get(){return node.nodeValue},set(v){node.nodeValue=String(v)}});nodes.push(node);elements.push(e);return e;
 };
 const body={querySelectorAll(s){if(s==='[data-wset-ui-formatted]'||s==='[data-wset-ui-value]')return elements.filter(e=>e.hasAttribute(s.slice(1,-1)));return elements.filter(e=>['title','aria-label','placeholder'].some(k=>e.hasAttribute(k)))}};
 const document={body,documentElement:{lang:'no',hasAttribute:k=>isolated&&k==='data-wset-isolated-dialog',setAttribute(){}},createTreeWalker(){let i=0;return{nextNode:()=>nodes[i++]||null}},getElementById:id=>ids.get(id)||null,addEventListener(ev,fn){if(ev==='DOMContentLoaded')ready.push(fn)}};
 const window={wsetPrefs:{getItem:k=>{calls.push('read');return prefs.get(k)},setItem:(k,v)=>{calls.push('persist');prefs.set(k,v)}},cbpm:{desktopSettings:async v=>{calls.push(['desktop',v.language])}},CustomEvent:class{constructor(type,opts){this.type=type;this.detail=opts.detail}},dispatchEvent:e=>events.push(e)};
 vm.runInNewContext(code,{window,document,NodeFilter:{SHOW_TEXT:4},Intl,queueMicrotask,MutationObserver:class{constructor(fn){observer=fn}observe(){}}});
 return {window,document,api:window.cbpmDesignerUi,element,ids,calls,ready,events,prefs,mutate:()=>observer?.()};
}

test('all 327 audited messages have reviewed NO, EN and ES values in the live registry',()=>{
 const {api}=fixture(),rows=read('APP-WP04-APPLICATION-LANGUAGE-MAPPING.tsv').trimEnd().split('\n').slice(1).map(r=>r.split('\t'));
 assert.equal(rows.length,327);assert.equal(new Set(rows.map(r=>r[0])).size,327);
 for(const [locale,i] of [['no',0],['en',1],['es',2],['no',0]]){
  api.setLanguage(locale);for(const row of rows){assert(row[1]&&row[2]&&row[3]);assert.equal(api.translate(row[0]),row[i],row[0]);}
 }
});
test('IPC error envelope is preserved; only known WSET payload is localized in diagnostic controls',()=>{
 const {api,element}=fixture(),prefix="Error invoking remote method 'wset:templates:switch-commit': Error: ";
 const no='Lagre prosjektet før malbytte eller tilbakeføring.';
 const toast=element(['#toast'],prefix+no),dialog=element(['.wset-confirm-detail'],prefix+no);
 const unknown=element(['#toast'],prefix+'provider-error SHA-256 abc123'),stack=element(['#toast'],prefix+no+'\n at host:22');
 const authored=element([],prefix+no),raw=element(['[data-no-translate]','#toast'],prefix+no);
 for(const [locale,msg] of [['en','Save the project before switching or reverting the template.'],['es','Guarde el proyecto antes de cambiar o revertir la plantilla.'],['no',no]]){
  api.setLanguage(locale);assert.equal(toast.textContent,prefix+msg);assert.equal(dialog.textContent,prefix+msg);
  assert.equal(authored.textContent,prefix+no);assert.equal(raw.textContent,prefix+no);assert.equal(unknown.textContent,prefix+'provider-error SHA-256 abc123');assert.equal(stack.textContent,prefix+no+'\n at host:22');
 }
});
test('startup preference, open dialog, mutation and repeated switching retain unsaved input and literal values',async()=>{
 const prefs=new Map([['cbpm-designer-ui-language','es']]);
 const f=fixture({prefs}),{api,element,document,calls,events}=f;
 const msg='Publisere endringene på denne boligen? Gjeldende serverregister oppdateres.';
 const dialog=element(['.wset-confirm-message'],msg),input=element(['textarea'],'Lagre');input.value='Meglere';input.selectionStart=2;
 const broker=element(['[data-no-translate]'],'Meglere'),name=element(['[data-no-translate]'],'Slett');
 const action=element([], 'Rediger meglere',{title:'Fjern megler','aria-label':'Velg megler'});
 const session=element(['#toast'],'Økten er avsluttet.');
 f.ready.forEach(fn=>fn());assert.equal(document.documentElement.lang,'es');assert.equal(dialog.textContent,'¿Publicar los cambios de esta propiedad? Se actualizará el registro del servidor actual.');
 api.setLanguage('en');assert.equal(dialog.textContent,'Publish the changes to this property? The current server register will be updated.');
 assert.equal(action.textContent,'Edit agents');assert.equal(input.value,'Meglere');assert.equal(input.selectionStart,2);assert.equal(broker.textContent,'Meglere');assert.equal(name.textContent,'Slett');
 session.textContent='Lagre prosjektet før sletting.';f.mutate();f.mutate();await Promise.resolve();assert.equal(session.textContent,'Save the project before deleting.');
 api.setLanguage('es');assert.equal(session.textContent,'Guarde el proyecto antes de eliminar.');api.apply();assert.equal(session.textContent,'Guarde el proyecto antes de eliminar.');
 const restarted=fixture({prefs});restarted.ready.forEach(fn=>fn());assert.equal(restarted.api.getLanguage(),'es');
 api.setLanguage('no');assert.equal(dialog.textContent,msg);assert.equal(session.textContent,'Lagre prosjektet før sletting.');assert.equal(action.getAttribute('title'),'Fjern megler');
 assert.equal(input.value,'Meglere');assert.equal(input.selectionStart,2);assert.equal(events.length,4);
 assert(calls.filter(Array.isArray).every(x=>x[0]==='desktop'&&['no','en','es'].includes(x[1])));
});
test('new count / status templates preserve raw identifiers and round-trip in their UI scopes',()=>{
 const {api,element}=fixture();
 const order=element(['.ve-panel'],'Fremhevet: Ja · Visningsrekkefølge: 12');
 const slug=element(['.ve-panel'],'Nettadresse (slug): Publisert');
 const selected=element(['.pm-selection-count'],'3 av 1234 valgt');
 const unknown=element(['.pm-selection-count'],'3 av – valgt');
 const raw=element([],'Fremhevet: Ja · Visningsrekkefølge: 12');
 api.setLanguage('en');assert.equal(order.textContent,'Featured: Yes · Display order: 12');assert.equal(slug.textContent,'Web address (slug): Publisert');assert.equal(selected.textContent,'3 of 1,234 selected');assert.equal(unknown.textContent,'3 of – selected');
 api.setLanguage('es');assert.equal(order.textContent,'Destacado: Sí · Orden de visualización: 12');assert.equal(slug.textContent,'Dirección web (slug): Publisert');assert.equal(unknown.textContent,'3 de – seleccionados');assert.equal(raw.textContent,'Fremhevet: Ja · Visningsrekkefølge: 12');
 api.setLanguage('no');assert.equal(order.textContent,raw.textContent);assert.equal(selected.textContent,'3 av 1234 valgt');
});
test('display dates retain ISO data and refresh in all three locales without changing project content',()=>{
 const {api,element}=fixture(),stamp='2026-12-17T10:12:13.000Z',binding=JSON.stringify(['date',stamp]);
 const label=element([],'Property Service · Sist lest '),date=element([],'',{ 'data-wset-ui-value':binding});
 for(const [code,locale,title] of [['en','en-GB','Property Service · Last read '],['es','es-ES','Property Service · Última lectura '],['no','nb-NO','Property Service · Sist lest ']]){
  api.setLanguage(code);assert.equal(label.textContent,title);assert.equal(date.textContent,new Intl.DateTimeFormat(locale,{dateStyle:'short',timeStyle:'medium'}).format(new Date(stamp)));assert.equal(date.attrs['data-wset-ui-value'],binding);
 }
 assert.match(read('designer/ui/property-manager.js'),/ownRegister\.lastRead=new Date\(\)\.toISOString\(\)/);
 assert.match(read('designer/ui/server-diagnostics.js'),/valueMarkup\('date',s\.at\)/);
});
test('native startup error uses the generated projection; diagnostic details stay raw',()=>{
 const main=read('designer/main.cjs'),labels=JSON.parse(read('designer/ui/native-dialog-labels.json'));
 assert.deepEqual(labels['WSET kunne ikke starte'],['WSET could not start','WSET no pudo iniciarse']);
 assert.match(main,/dialog\.showErrorBox\(nativeLabel\('WSET kunne ikke starte'\),String\(error\.stack\|\|error\)\)/);
});
test('reviewed additional dynamic messages are reversible in their actual control scopes',()=>{
 const {api,element}=fixture(),rows=JSON.parse(read('APP-WP04-DYNAMIC-LANGUAGE-MAPPING.json'));
 assert.equal(Object.keys(rows).length,25);
 for(const [id,[no,en,es,selector,types]] of Object.entries(rows)){
  const args=Object.fromEntries(Object.entries(types).map(([k,t])=>[k,t==='count'?7:t==='label'?'Ja':k==='date'?'2026-12-17':'Publisert']));
  const expected=t=>t.replace(/\{(\w+)\}/g,(_,k)=>String(args[k]));
  const nodes=element([selector.split(',')[0]],expected(no));
  for(const [locale,template] of [['en',en],['es',es],['no',no]]){
   api.setLanguage(locale);const v=template.replace(/\{(\w+)\}/g,(_,k)=>types[k]==='label'?({en:'Yes',es:'Sí',no:'Ja'})[locale]:String(args[k]));
   assert.equal(api.formatMessage(id,args,locale),v,id);assert.equal(nodes.textContent,v,id+' DOM');
  }
 }
});
