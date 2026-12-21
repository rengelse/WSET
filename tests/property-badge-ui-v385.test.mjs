import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=file=>fs.readFileSync(new URL('../designer/ui/'+file,import.meta.url),'utf8');
function fixture(category,published,initial){
 const writes=[],window={addEventListener(){},wsetConfirm:{confirm:async()=>true},wsetPrefs:{getItem:()=> 'no',setItem(){}},cbpm:{desktopSettings:async()=>{}}};
 const document={querySelector:()=>null,querySelectorAll:()=>[],getElementById:()=>null,documentElement:{setAttribute(){}},addEventListener(){}};
 const context={window,document,structuredClone,Intl,URL,console,queueMicrotask};
 vm.runInNewContext(read('property-drafts.js'),context);
 vm.runInNewContext(read('app-i18n.js'),context);
 const api=window.wsetPropertyDrafts;
 let rec={id:'1',reference:'N1',data:{category,descSource:'no',title:{no:'Villa'},desc:{no:'Text'},photos:[],marking:initial}};
 api.init({site:()=>({defaultLanguage:'no',languages:[{code:'no',name:'Norsk'}]}),projectSession:()=>1,publishedMode:()=>published,nativeRecords:()=>[rec],nativeSave:async(id,data)=>{writes.push(structuredClone(data));rec={id,data};return rec;}},()=>{},()=>{});
 api.openPublished('1','status');
 const change=(attr,checked,dataset={},value)=>api.input({target:{hasAttribute:k=>k===attr,checked,dataset,value}});
 return {api,window,writes,change};
}
for(const category of ['New','Existing'])for(const published of [false,true])test(`${category} published=${published}: marking UI preserves actual data and explicit save`,async()=>{
 const {api,writes,change}=fixture(category,published,{status:'available',visible:true,badges:['new','reduced']});
 const html=api.render();
 assert.equal((html.match(/data-pd-mark-badge=/g)||[]).length,4);
 assert.match(html,/data-pd-mark-badge="new" checked/);
 assert.match(html,/data-pd-mark-badge="reduced" checked/);
 assert.match(html,/role="switch" data-pd-mark-visible checked/);
 change('data-pd-mark-badge',true,{pdMarkBadge:'recommended'});
 change('data-pd-mark-badge',false,{pdMarkBadge:'new'});
 change('data-pd-mark-visible',false);
 change('data-pd-mark-status',false,{},'reserved');
 assert.deepEqual(api.snapshot().marking,{status:'reserved',visible:false,badges:['reduced','recommended']});
 assert.equal(writes.length,0);
 assert.ok(api.hasPending());
 await api.click({dataset:{pdSave:''}});
 assert.equal(writes.length,1);
 assert.deepEqual(writes[0].marking,{status:'reserved',visible:false,badges:['reduced','recommended']});
 api.openPublished('1','status');
 assert.match(api.render(),/data-pd-mark-badge="recommended" checked/);
 assert.match(api.render(),/data-pd-mark-visible >/);
});
test('all four badge labels and visibility help translate independently of site language',()=>{
 const {window:w}=fixture('New',true,{status:'available',visible:true,badges:[]});
 const cases=[['Nyhet','New','Novedad'],['Eksklusiv','Exclusive','Exclusiva'],['Anbefalt','Recommended','Recomendado'],['Redusert pris','Reduced price','Precio reducido'],['Annonsen vises etter publisering.','The listing will be visible after publishing.','El anuncio será visible tras la publicación.'],['Annonsen skjules etter publisering.','The listing will be hidden after publishing.','El anuncio se ocultará tras la publicación.']];
 for(const [i,language] of ['no','en','es','no'].entries()){
  w.cbpmDesignerUi.setLanguage(language);
  for(const c of cases)assert.equal(w.cbpmDesignerUi.translate(c[0]),c[i===3?0:i]);
 }
});
test('marking-only CSS uses native checked and focus states; no global selector changes',()=>{
 const css=read('style.css');
 assert.match(css,/\.pd-badge-choice>input:checked\+\.pd-badge-face/);
 assert.match(css,/\.pd-badge-choice>input:focus-visible\+\.pd-badge-face/);
 assert.match(css,/\.pd-mark-visibility>input:checked~\.pd-mark-switch/);
 assert.match(css,/\.pd-mark-visibility>input:checked~\.pd-mark-visibility-name/);
});
