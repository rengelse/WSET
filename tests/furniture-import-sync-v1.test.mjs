import test from 'node:test';
import assert from 'node:assert/strict';
import {applyFurnitureCommand} from '../designer/core/furniture-catalog.mjs';
const site=()=>({languages:[{code:'no'},{code:'en'},{code:'es'}],defaultLanguage:'no'});
const fixture=(title='Original')=>({version:1,suppliers:[{id:'supplier-feed-a',name:'Studio One'}],packages:[{id:'package-feed-a',supplierId:'supplier-feed-a',slug:'demo-studio-one',category:'complete',title:{no:title},summary:{no:'Kort'},isDemo:true,status:'published',price:{kind:'from',amount:12000},media:{cover:'/assets/interior.webp',gallery:[]},rooms:[],options:[],highlights:[],faq:[],linkedProperties:[]}]});
const run=(s,f=fixture(),sourceId='demo-collection')=>applyFurnitureCommand(s,{action:'furniture:feed:sync',feed:f,sourceId});
test('v1.0.70 stable external IDs, no duplicate import and unchanged stays unchanged',()=>{
 const first=run(site());const p=first.furnitureCatalog.packages[0];
 assert.equal(p.status,'published');assert.equal(p.isDemo,true);
 const second=run(first);assert.equal(second.furnitureCatalog.packages.length,1);
 assert.equal(second.furnitureCatalog.packages[0].id,p.id);
 assert.equal(second.furnitureCatalog.packages[0].updatedAt,p.updatedAt);
});
test('v1.0.70 update preserves local publication and identity, and does not delete absent entries',()=>{
 let s=run(site());const original=s.furnitureCatalog.packages[0].id;
 s=run(s,fixture('Oppdatert'));
 assert.equal(s.furnitureCatalog.packages[0].id,original);
 assert.equal(s.furnitureCatalog.packages[0].title.no,'Oppdatert');
 const empty={version:1,suppliers:[],packages:[]};s=run(s,empty);
 assert.equal(s.furnitureCatalog.packages.length,1);
});
test('v1.0.70 rejects local edit conflict without changing source',()=>{
 let s=run(site());const p={...s.furnitureCatalog.packages[0],summary:{no:'Manuelt endret'}};
 s=applyFurnitureCommand(s,{action:'furniture:package:save',package:p});
 assert.throws(()=>run(s,fixture('Leverandørens nye verdi')),/Lokal endring/);
});
test('v1.0.70 invalid input and colliding slugs fail atomically',()=>{
 let s=run(site());
 assert.throws(()=>run(s,{...fixture(),packages:[fixture().packages[0],fixture().packages[0]]}),/duplisert pakke-ID/);
 assert.throws(()=>run(s,fixture(),'Invalid Source Name'),/kilde-ID/);
 const another=fixture();another.packages[0].id='package-second';
 assert.throws(()=>run(s,another,'other-source'),/Nettadressen er allerede/);
 assert.equal(s.furnitureCatalog.packages.length,1);
});
test('v1.0.70 numeric supplier IDs and independently changed publication status survive refresh',()=>{
 const batch=fixture();batch.suppliers[0].id='1427';batch.packages[0].id='9280';batch.packages[0].supplierId='1427';batch.packages[0].status='draft';
 let s=run(site(),batch);const id=s.furnitureCatalog.packages[0].id;
 s=applyFurnitureCommand(s,{action:'furniture:package:status',id,status:'published'});
 batch.packages[0].title.no='Nytt navn';
 s=run(s,batch);assert.equal(s.furnitureCatalog.packages[0].status,'published');assert.equal(s.furnitureCatalog.packages[0].title.no,'Nytt navn');
});
