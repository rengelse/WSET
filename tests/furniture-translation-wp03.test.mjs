import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {migrateProjectForDesigner} from '../designer/core/project-migrations.mjs';
import {applyEditorCommand} from '../designer/core/editor-operations.mjs';
import {applyTranslationBatch} from '../designer/core/translation-content.mjs';
import {languageEntries,languageReport} from '../designer/engines/cbpm-astro-v1/lib/i18n-core.mjs';
import {nativeTest} from './helpers/native-test-renderer.mjs';
import {buildFurniturePrivateFiles,installFurniturePublicRuntime} from '../designer/core/furniture-private-publication.mjs';
import {previewDocument} from '../designer/core/preview-server.mjs';
const seed=()=>JSON.parse(readFileSync(new URL('./fixtures/website-seed.json',import.meta.url)));
const keys=['ui.furniture.view','ui.furniture.product.qty','ui.furniture.room.next','ui.furniture.toolbar.heading','ui.furniture.enquiry.prefix','ui.furniture.error.page'];
const translations=['Zobacz pakiet','Liczba sztuk','Następny pokój','Nasze pakiety','Proszę o wycenę:','Strona niedostępna'];
function translated(){
 let site=migrateProjectForDesigner(seed());site=applyEditorCommand(site,{action:'language:add',code:'pl',name:'Polski'}).site;
 const items=keys.map((key,i)=>{const row=languageEntries(site,'pl','no').find(e=>e.key===key);assert(row?.source,key);return {key,sourceText:row.source,expected:row.value,value:translations[i]};});
 return applyTranslationBatch(site,{source:'no',target:'pl',items});
}
test('WP03 existing language workflow writes new and existing furniture keys; remigration preserves all values',()=>{
 const site=translated(),next=migrateProjectForDesigner(site);
 keys.forEach((k,i)=>{assert.equal(next.i18n.ui.pl[k],translations[i]);assert(!languageReport(next,'pl').missing.includes(k));});
 for(const [locale,values] of Object.entries(site.i18n.ui))for(const [k,v] of Object.entries(values))assert.equal(next.i18n.ui[locale][k],v);
 assert.deepEqual(migrateProjectForDesigner(next),next);
});
test('WP03 actual native preview and independently generated public fragments use identical translated presentation',nativeTest(async()=>{
 const site=translated(),page=site.sitePages.find(p=>p.id==='furniture')||{id:'furniture',slug:'mobler-interior'};
 if(!site.sitePages.includes(page))site.sitePages.push(page);
 page.enabled=true;page.sections=[];site.languages.find(l=>l.code==='pl').enabled=true;
 site.furnitureCatalog={version:1,suppliers:[{id:'supplier-example',name:'Supplier',status:'active'}],packages:[{id:'package-one',slug:'package-one',status:'published',supplierId:'supplier-example',title:{no:'Original',pl:'Ręczny tytuł'},summary:{pl:'Ręczny opis'},category:'complete',price:{kind:'fixed',currency:'EUR',amount:14900},media:{cover:'/assets/shared.webp',gallery:[]},rooms:[{id:'room-1',title:{pl:'Salon'},items:[{id:'item-1',label:{pl:'Sofa'},quantity:1}]}]}]};
 const snapshot=structuredClone(site);
 const preview=previewDocument(site,'pl','furniture');assert.match(preview,/Zobacz pakiet/);assert.match(preview,/Nasze pakiety/);
 const detail=previewDocument(site,'pl','furniture-package-one');assert.match(detail,/Liczba sztuk/);assert.match(detail,/Ręczny tytuł/);
 const {files}=await buildFurniturePrivateFiles(site,async()=>Buffer.from('photo'));
 const prefix='storage/imports/Interior/Furniture/packages/package-one/fragments/pl/';
 assert.match(files.get(prefix+'card.html').toString(),/Zobacz pakiet/);
 assert.match(files.get(prefix+'detail.html').toString(),/Liczba sztuk/);
 assert.match(files.get(prefix+'detail.html').toString(),/Ręczny tytuł/);
 const pub=new Map(site.languages.filter(l=>l.enabled!==false).map(l=>[`${l.code}/${page.slug}/index.html`,Buffer.from(previewDocument(site,l.code,'furniture'))]));
 installFurniturePublicRuntime(pub,site);
 const php=pub.get('pl/'+page.slug+'/pakke.php').toString();
 assert(php.includes(Buffer.from(translations[5]).toString('base64')));
 assert(php.includes('Nasze pakiety'));assert(php.includes('cbpm-ui-messages'));
 assert.deepEqual(site,snapshot);
}));
