import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=file=>fs.readFileSync(new URL('../'+file,import.meta.url),'utf8');
const load=(file,window,document={})=>vm.runInNewContext(read('designer/ui/'+file),{window,document,NodeFilter:{SHOW_TEXT:4},structuredClone,queueMicrotask,Intl,URL,console});
function fixture(){
 const nodes=[],elements=[];
 const element=(scopes=[],text='',attrs={})=>{
  const el={attrs:{...attrs},closest(selectors){return selectors.split(',').some(s=>scopes.includes(s)||s.startsWith('[')&&s.endsWith(']')&&Object.hasOwn(this.attrs,s.slice(1,-1)))?this:null;},matches(s){return !!this.closest(s)},hasAttribute(k){return Object.hasOwn(this.attrs,k)},getAttribute(k){return this.attrs[k]??null},setAttribute(k,v){this.attrs[k]=String(v)},removeAttribute(k){delete this.attrs[k]}};
  const node={parentElement:el,nodeValue:text};Object.defineProperty(el,'textContent',{get(){return node.nodeValue},set(v){node.nodeValue=String(v)}});nodes.push(node);elements.push(el);return el;
 };
 const body={querySelectorAll(s){if(s==='[data-wset-ui-value]')return elements.filter(e=>e.hasAttribute('data-wset-ui-value'));if(s==='[data-wset-ui-formatted]')return elements.filter(e=>e.hasAttribute('data-wset-ui-formatted'));return elements.filter(e=>['title','aria-label','placeholder'].some(k=>e.hasAttribute(k)))}};
 const document={body,createTreeWalker(){let i=0;return{nextNode:()=>nodes[i++]||null}},documentElement:{setAttribute(){}},getElementById:()=>null,addEventListener(){},querySelector:()=>null,querySelectorAll:()=>[]};
 const window={wsetPrefs:{setItem(){},getItem(){return 'no'}},addEventListener(){},cbpm:{desktopSettings:async()=>{}}};
 load('app-i18n.js',window,document);return {window,document,api:window.cbpmDesignerUi,element};
}
test('APP-WP02 workspace controls support all three application languages and restore Norwegian',()=>{
 const {api,element}=fixture();
 const cases=[
 ['Administrer bilder og plantegninger','Manage images and floor plans','Gestionar imágenes y planos'],
 ['Henter eiendommer direkte fra server …','Loading properties directly from server …','Cargando propiedades directamente del servidor …'],
 ['Publiserte møbelpakker','Published furniture packages','Paquetes de muebles publicados'],
 ['Publiserte utleieboliger','Published rental properties','Viviendas de alquiler publicadas'],
 ['Manuelle oversettelser beholdes.','Manual translations are preserved.','Se conservan las traducciones manuales.'],
 ['Søk referanse, navn eller leverandør','Search reference, name or supplier','Buscar referencia, nombre o proveedor'],
 ['Lagre utkast','Save draft','Guardar borrador']
 ];
 const els=cases.map(([n])=>element([],n,{title:n,placeholder:n}));
 for(const [locale,i] of [['en',1],['es',2],['no',0]]){api.setLanguage(locale);els.forEach((el,j)=>{assert.equal(el.textContent,cases[j][i]);assert.equal(el.getAttribute('title'),cases[j][i]);assert.equal(el.getAttribute('placeholder'),cases[j][i])})}
});
test('APP-WP02 dynamic messages are scoped and preserve raw names; grouped count roundtrip',()=>{
 const {api,element}=fixture();
 const count=element(['.pm-register-footer'],'Viser 1–25 av 1\u00a0234');
 const detail=element(['.pd-translation-field-state'],' · Ikke kontrollert · 16 av 16 punkter · Identisk med original');
 const selected=element(['[data-cr-id]'],'',{ 'aria-label':'Velg Publisert'});
 const nonControl=element([],'Viser 1–25 av 1\u00a0234');
 const raw=element(['[data-no-translate]'],'Publisert');
 api.setLanguage('en');assert.equal(count.textContent,'Showing 1–25 of 1,234');assert.equal(detail.textContent,' · Not checked · 16 of 16 items · Identical to source');assert.equal(selected.getAttribute('aria-label'),'Select Publisert');
 api.setLanguage('es');assert.equal(count.textContent,'Mostrando 1–25 de '+new Intl.NumberFormat('es-ES').format(1234));assert.equal(detail.textContent,' · Sin comprobar · 16 de 16 puntos · Idéntico al original');assert.equal(selected.getAttribute('aria-label'),'Seleccionar Publisert');
 api.setLanguage('no');assert.equal(count.textContent,'Viser 1–25 av 1\u00a0234');assert.equal(raw.textContent,'Publisert');assert.equal(nonControl.textContent,count.textContent);
});
test('APP-WP02 typed numeric and date bindings update without re-rendering or altering underlying values',()=>{
 const {api,element}=fixture(),value=123456.78,stamp='2026-12-17T09:10:11Z';
 const n=element([],'',{ 'data-wset-ui-value':JSON.stringify(['number',value])});
 const d=element([],'',{ 'data-wset-ui-value':JSON.stringify(['date',stamp])});
 const before=[n.attrs['data-wset-ui-value'],d.attrs['data-wset-ui-value']];
 const name=element(['[data-no-translate]'],'Lagre utkast');
 for(const [code,locale] of [['en','en-GB'],['es','es-ES'],['no','nb-NO']]){
  api.setLanguage(code);assert.equal(n.textContent,new Intl.NumberFormat(locale).format(value));assert.equal(d.textContent,new Intl.DateTimeFormat(locale,{dateStyle:'short',timeStyle:'medium'}).format(new Date(stamp)));assert.equal(name.textContent,'Lagre utkast');
 }
 assert.deepEqual([n.attrs['data-wset-ui-value'],d.attrs['data-wset-ui-value']],before);
 assert.match(api.valueMarkup('number',value),/data-wset-ui-value=/);
 assert.equal(api.valueMarkup('number','not-a-number'),'–');
 assert(!api.valueMarkup('date','<unsafe>').includes('<unsafe>'));
});
test('APP-WP02 actual shared furniture/rental register produces a protected title and typed price; no save or translation calls',async()=>{
 for(const kind of ['furniture','rentals']){
  const {window,document,api}=fixture();
  window.wsetKpi={render:({label})=>label};
  load('content-register.js',window,document);
  const record={id:'p',title:{no:'Publisert'},publicTitle:{no:'Publisert'},reference:'Merker',publicReference:'Merker',published:true,pending:false,eligible:true,updatedAt:'2026-12-17T10:00:00Z',details:{category:'villa',supplier:'Antall',town:'Merker',price:{kind:'from',currency:'EUR',amount:123456.78,from:123456.78}},publicDetails:{category:'villa',supplier:'Antall',town:'Merker',price:{kind:'from',currency:'EUR',amount:123456.78,from:123456.78}}};
  const snapshot=structuredClone(record),calls=[],host={isConnected:true,innerHTML:'',querySelector:()=>null,addEventListener(){}};
  const call=async input=>{calls.push(input.action);return{items:[record],revision:'r'}};
  window.wsetContentRegister.mount(host,{api:{furnitureDatabase:call,rentalDatabase:call},kind,lang:'no'});
  await new Promise(resolve=>setImmediate(resolve));
  assert.match(host.innerHTML,/<span data-no-translate>Publisert<\/span>/);
  assert.match(host.innerHTML,/<td data-no-translate>Merker<\/td>/);
  assert.match(host.innerHTML,/data-wset-ui-value="[^"]*123456\.78/);
  assert.match(host.innerHTML,/class="cr-status [^"]*">Publisert<\/span>/);
  const old=host.innerHTML;api.setLanguage('es');api.setLanguage('en');assert.equal(host.innerHTML,old);assert.deepEqual(record,snapshot);assert.deepEqual(calls,['register']);
 }
});
test('APP-WP02 actual property visual editor protects title/description/highlights and preserves draft',()=>{
 const {window,document,api}=fixture();load('property-drafts.js',window,document);
 const raw={category:'Existing',descSource:'no',title:{no:'Publisert'},desc:{no:'Lagre utkast'},featureText:{no:'Merker\nAntall'},features:'Merker\nAntall',photos:[],marking:{status:'available',visible:true,badges:[]}};
 const calls=[],site={defaultLanguage:'no',languages:[{code:'no',name:'Norsk'},{code:'es',name:'Español'}]};
 window.wsetPropertyDrafts.init({site:()=>site,projectSession:()=>1,publishedMode:()=>true,nativeRecords:()=>[{id:'1',reference:'ID',data:raw}],translate:async x=>{calls.push(x);return{text:'unexpected'}}},()=>{},()=>{});
 window.wsetPropertyDrafts.openPublished('1');
 const before=JSON.stringify(window.wsetPropertyDrafts.snapshot()),html=window.wsetPropertyDrafts.render();
 assert.match(html,/<h2 data-no-translate>Publisert<\/h2>/);
 assert.match(html,/class="pd-preview-description" data-no-translate>Lagre utkast<\/p>/);
 assert.match(html,/class="pd-listing-features" data-no-translate><li>Merker<\/li><li>Antall<\/li>/);
 api.setLanguage('es');api.setLanguage('en');api.setLanguage('no');
 assert.equal(JSON.stringify(window.wsetPropertyDrafts.snapshot()),before);assert.equal(calls.length,0);
});
test('APP-WP02 actual rental editor keeps website registry overrides and manual content separate',async()=>{
 let register;const {window,document,api}=fixture();window.wsetContentRegister={mount(_,opts){register=opts}};window.wsetContentEditorChrome={panel:()=>''};
 load('rental-editor.js',window,document);
 const listeners={},ed={querySelector:()=>null,querySelectorAll:()=>[]},reg={};
 const host={isConnected:true,querySelector:s=>s==='[data-re-editor]'?ed:reg,addEventListener:(ev,fn)=>listeners[ev]=fn};
 const sample=JSON.parse(read('examples/rental-import-example.json')).rentals[0];sample.title.no='Publisert';sample.description.no='Lagre utkast';sample.amenities=['washing-machine'];
 const ui={no:{'ui.rental.amenity.washing-machine':'Merker'}},snapshot=structuredClone({sample,ui}),calls=[];
 window.wsetRentalEditor.mount(host,{api:{rentalDatabase:async input=>{calls.push(input.action);return {record:sample,images:[],published:false}}},lang:'no',languages:[{code:'no'}],ui});
 await register.onEdit(sample.id,'r','pending');
 assert.match(ed.innerHTML,/<h2 data-no-translate>Publisert<\/h2>/);
 assert.match(ed.innerHTML,/<p data-no-translate>Lagre utkast<\/p>/);
 assert.match(ed.innerHTML,/<li data-no-translate>Merker<\/li>/);
 assert.match(ed.innerHTML,/>Lagre utkast<\/button>/);
 api.setLanguage('es');api.setLanguage('en');assert.deepEqual({sample,ui},snapshot);assert.deepEqual(calls,['editor-open']);
});
test('APP-WP02 actual furniture editor uses app-owned controls but protects typed content',()=>{
 const {window,document,api}=fixture();window.wsetContentEditorChrome={panel:()=>''};
 load('furniture-editor.js',window,document);
 const sample={id:'package-test',slug:'package-test',supplierId:'supplier',status:'draft',category:'complete',title:{en:'Publisert'},summary:{en:'Lagre utkast'},description:{},price:{kind:'request',currency:'EUR',amount:null},rooms:[],media:{cover:'',gallery:[]},highlights:[],options:[],delivery:{description:{}},faq:[],propertyTypes:[],linkedProperties:[]};
 const opened={record:sample,images:[],suppliers:[{id:'supplier',name:'Antall'}]},prior=structuredClone(opened),host={isConnected:true,innerHTML:'',querySelector:()=>null,querySelectorAll:()=>[],addEventListener(){}};
 window.wsetVisualFurnitureEditor.mount(host,{api:{},opened,lang:'en',languages:[{code:'en'}],onBack(){}});
 assert.match(host.innerHTML,/<h2 data-no-translate>Publisert<\/h2>/);assert.match(host.innerHTML,/<p data-no-translate>Lagre utkast<\/p>/);assert.match(host.innerHTML,/<strong data-no-translate>Antall<\/strong>/);
 assert.match(host.innerHTML,/>Innhold<\/button>/);assert.match(host.innerHTML,/>Lagre utkast<\/button>/);
 api.setLanguage('es');api.setLanguage('no');assert.deepEqual(opened,prior);
});
