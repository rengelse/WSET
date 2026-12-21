import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';
import {migrateProjectForDesigner} from '../designer/core/project-migrations.mjs';
import {applyEditorCommand} from '../designer/core/editor-operations.mjs';
import {applyTranslationBatch} from '../designer/core/translation-content.mjs';
import {languageEntries,languageReport} from '../designer/engines/cbpm-astro-v1/lib/i18n-core.mjs';
import {workspaceLanguageData} from '../designer/core/language-workspace.mjs';
import {recordManualWebsite} from '../designer/core/translation-status.mjs';
import {previewDocument} from '../designer/core/preview-server.mjs';
import {nativeRoot,nativeTest} from './helpers/native-test-renderer.mjs';
const src=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const mal=file=>readFileSync(join(nativeRoot,file),'utf8');
const editor=src('designer/ui/rental-editor.js');

test('WP04 all WP01 rental fields resolve to their original registry keys in WSET and MAL',()=>{
 const rows=src('TRANSLATION-WP01-MAPPING.tsv').split(/\r?\n/).filter(line=>line.startsWith('rental.')).map(line=>line.split('\t'));
 assert.equal(rows.length,122);assert.equal(new Set(rows.map(r=>r[3])).size,112);
 const a=JSON.parse(src('designer/engines/cbpm-astro-v1/lib/default-ui-catalog.json'));
 const b=JSON.parse(mal('src/lib/default-ui-catalog.json'));
 const template=mal('src/lib/essence-presentation.mjs'),browser=mal('public/site.js').split('// MAL-12 v1.0.53:').at(-1);
 for(const [area,,field,key,no,en] of rows){
  for(const [code,v] of [['no',no],['en',en]]){assert.equal(a[code][key],v,key);assert.equal(b[code][key],v,key);}
  if(area==='rental.amenity'){
   assert(editor.includes('"'+field+'": "'+key+'"'),field);
   assert(browser.includes("'"+field+"':propertyUi('"+key+"'"),field);
  }else{
   const booking=area==='rental.booking';
   assert((booking?template:browser).includes(field+':'+(booking?'text':'propertyUi')+"('"+key+"'"),area+'.'+field+' -> '+key);
  }
 }
});

const values={
 'ui.rental.booking.disconnected':'Brak połączenia','ui.rental.booking.continuePayment':'Dalej do płatności',
 'ui.rental.amenity.washing-machine':'Pralka','ui.rental.detail.availability':'Dostępność','ui.rental.catalogue.page':'Strona'
};
function translated(){
 let site=migrateProjectForDesigner(JSON.parse(mal('project/website.json')));
 site=applyEditorCommand(site,{action:'language:add',code:'pl',name:'Polski'}).site;
 site.languages.find(l=>l.code==='pl').enabled=true;
 site.i18n.ui.pl??={};
 site.i18n.ui.pl['ui.rental.catalogue.view']='Tekst ręczny';
 recordManualWebsite(site,'pl','ui.rental.catalogue.view',site.i18n.ui.pl['ui.rental.catalogue.view']);
 const rows=languageEntries(site,'pl','no'),missing=languageReport(site,'pl').missing;
 const items=Object.entries(values).map(([key,value])=>{
  const row=rows.find(e=>e.key===key);assert(row?.source,key);assert(missing.includes(key),key);
  return {key,value,sourceText:row.source,expected:row.value};
 });
 const job={source:'no',target:'pl',items};
 const result=applyTranslationBatch(site,job);
 assert.throws(()=>applyTranslationBatch(result,job),/Teksten er endret/);
 return result;
}
test('WP04 language add, missing text, stale batch protection and remigration preserve manual text',()=>{
 const site=translated(),next=migrateProjectForDesigner(site);
 assert.equal(next.i18n.ui.pl['ui.rental.catalogue.view'],'Tekst ręczny');
 const missing=languageReport(next,'pl').missing;
 for(const [key,value] of Object.entries(values)){assert.equal(next.i18n.ui.pl[key],value);assert(!missing.includes(key));}
 for(const [code,table] of Object.entries(site.i18n.ui))for(const [k,v] of Object.entries(table))assert.equal(next.i18n.ui[code][k],v);
 assert.deepEqual(migrateProjectForDesigner(next),next);
});
test('WP04 native WSET preview carries the language batch into booking markup and rental client messages',nativeTest(async()=>{
 const site=translated(),before=structuredClone(site);
 const {entries}=workspaceLanguageData(site,'pl');
 const ui=new Map(entries.map(e=>[e.key,e]));
 for(const k of Object.keys(values))assert.equal(ui.get(k)?.translationStatus,'translated',k);
 assert.equal(ui.get('ui.rental.catalogue.view').translationStatus,'manual');
 assert(ui.get('ui.rental.booking.continuePayment').pageIds.includes('booking-checkout'));
 for(const page of ['rental-listings','rental-detail','booking-checkout']){
  const html=previewDocument(site,'pl',page);
  const body=html.split('data-essence-booking-preview=')[1]?.split('</section>')[0];
  assert(body?.includes('Brak połączenia'),page);
  if(page==='booking-checkout')assert(body.includes('Dalej do płatności'));
  const messages=JSON.parse(/id="cbpm-ui-messages" type="application\/json">([^<]*)<\/script>/.exec(html)[1]);
  for(const [key,v] of Object.entries(values))assert.equal(messages[key],v);
  assert.equal(messages['ui.rental.catalogue.view'],'Tekst ręczny');
 }
 assert.deepEqual(site,before);
}));
test('WP04 switching editor preview language updates labels without changing the draft or admin actions',async()=>{
 let register;
 const window={wsetContentRegister:{mount(_,opts){register=opts;}},wsetContentEditorChrome:{panel:()=>''}};
 runInNewContext(editor,{window,structuredClone});
 const listeners={},ed={querySelector:()=>null,querySelectorAll:()=>[]},reg={};
 const host={isConnected:true,querySelector:s=>s==='[data-re-editor]'?ed:reg,addEventListener:(ev,fn)=>listeners[ev]=fn};
 const sample=JSON.parse(src('examples/rental-import-example.json')).rentals[0],calls=[];
 sample.title.pl='Mój dom';sample.amenities=['washing-machine','garden'];
 const api={rentalDatabase:async input=>{calls.push(input.action);return {record:sample,images:[],published:false};}};
 const ui={no:{'ui.property.listing.gardenOnly':'Min hage'},pl:{...values,'ui.rental.detail.amenities':'Ogród & <test>','ui.rental.catalogue.from':'Od','ui.rental.catalogue.night':'noc'}};
 const before=structuredClone({sample,ui});
 window.wsetRentalEditor.mount(host,{api,lang:'no',languages:[{code:'no'},{code:'pl'}],ui});
 await register.onEdit(sample.id,'a'.repeat(64),'pending');
 const change=value=>listeners.change({target:{hasAttribute:key=>key==='data-re-lang',value}});
 change('pl');
 for(const v of ['Mój dom','Pralka','Min hage','Ogród &amp; &lt;test&gt;','Od €','/ noc','Lagre utkast'])assert(ed.innerHTML.includes(v),v);
 change('no');assert(!ed.innerHTML.includes('Pralka'));assert(ed.innerHTML.includes('Vaskemaskin'));
 assert.deepEqual(calls,['editor-open']);assert.deepEqual({sample,ui},before);
});
