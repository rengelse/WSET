import test from 'node:test';
import assert from 'node:assert/strict';
import {projectQueueView} from './legacy-reference/queue-projection.mjs';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {parsePropertyFeed} from '../designer/core/property-xml.mjs';
import {saveUrlSource,syncUrlSource,listImportQueue,validateSnapshot,assertProviderSettings,stageQueueApproval,approveServerUrlProperties} from './legacy-reference/property-url-feeds.mjs';
const ui=await readFile(new URL('../designer/ui/property-manager.js',import.meta.url),'utf8');
const project=(snapshot,opts)=>projectQueueView(snapshot,opts);
const row=(id,category,changeType='new',extra={})=>({id,reference:id,code:category==='New'?'new':'used',category,type:category==='New'?'Villa':'Apartment',changeType,reviewStatus:'new',bulkAction:'new',...extra});
const snapshot={rows:[row('N1','New'),row('N2','New','price'),row('U1','Existing'),row('U2','Existing','new',{reviewStatus:'rejected'}),row('U3','Existing','duplicate',{possibleDuplicate:true})],counts:{pending:4,new:2,price:1,duplicate:1,rejected:1},filters:{sources:[{code:'new',name:'New provider'},{code:'used',name:'Used provider'}],types:['Villa','Apartment']},registerSource:'server',actionsAllowed:true,countsKnown:true};
test('F30-F33 New/Used projection has isolated rows, counters and source/type filters',()=>{const n=project(snapshot,{category:'New'}),u=project(snapshot,{category:'Existing'});assert.deepEqual(n.filtered.map(r=>r.id),['N1','N2']);assert.deepEqual(u.filtered.map(r=>r.id),['U1','U3']);assert.equal(n.view.counts.pending,2);assert.equal(n.view.counts.price,1);assert.equal(n.view.counts.rejected,0);assert.equal(u.view.counts.pending,2);assert.equal(u.view.counts.duplicate,1);assert.equal(u.view.counts.rejected,1);assert.deepEqual(u.view.filters.sources.map(s=>s.code),['used']);assert.deepEqual(n.view.filters.types,['Villa']);assert.equal(n.view.counts.pending+u.view.counts.pending,snapshot.counts.pending);assert.deepEqual(project(snapshot,{category:'Existing',status:'rejected'}).filtered.map(r=>r.id),['U2']);assert.equal(project(snapshot,{category:'Existing',source:'new'}).view.total,0);assert.equal(project(snapshot,{category:'Existing',status:'price'}).view.total,0);});
test('F01/F02 category view preserves unknown and read-only server state',()=>{const v=project({...snapshot,countsKnown:false,actionsAllowed:false,registerSource:'server-cache',queueState:'stale'},{category:'Existing'}).view;assert.equal(v.countsKnown,false);assert.equal(v.actionsAllowed,false);assert.equal(v.registerSource,'server-cache');assert.equal(v.queueState,'stale');});
for(const format of ['kyero-3','redsp-3','redsp-4'])test(`F31-F36 ${format}: same parser/queue, isolated New and synthetic Used`,async t=>{
 const original=await readFile(new URL(`./fixtures/universal-property-feeds/${format}.xml`,import.meta.url));
 // Only modify a temporary test payload, never change an incoming production feed's category.
 const used=Buffer.from(original.toString().replaceAll('<new_build>1</new_build>','<new_build>0</new_build>'));
 assert.equal(validateSnapshot(original).format,format);assert.equal(validateSnapshot(used).format,format);
 const n=parsePropertyFeed(original.toString()).rows,u=parsePropertyFeed(used.toString()).rows;
 assert.equal(n.length,u.length);assert.ok(n.length>0);assert.ok(n.every(r=>r.listing.newBuild===true));assert.ok(u.every(r=>r.listing.newBuild===false));
 assert.deepEqual(n.map(r=>[r.identity.externalId,r.listing.price]),u.map(r=>[r.identity.externalId,r.listing.price]));
 for(const [category,bytes,preset] of [['New',original,'RedSP'],['Existing',used,'Mediaelx']]){
  const root=await mkdtemp(join(tmpdir(),'w267-'));t.after(()=>rm(root,{recursive:true,force:true}));
  const source=await saveUrlSource(root,{name:preset,providerPreset:preset,category,url:'https://feeds.example.org/demo.xml',mode:'server',acquisitionMode:'manual',enabled:true});
  await syncUrlSource(root,source.code,{stageOnly:true,serverRecords:[],fetcher:async()=>bytes});
  const q=await listImportQueue(root,{viewSnapshot:true,serverRecords:[]});assert.ok(q.rows.length>0);assert.ok(q.rows.every(r=>r.category===category));
  assert.equal(project(q,{category:category==='New'?'Existing':'New'}).view.total,0);
  const eligible=q.rows.find(r=>r.bulkAction==='new');assert.ok(eligible);const result=await stageQueueApproval(root,eligible,{serverRecords:[]});assert.equal(result.approved,true);assert.equal(result.published,false);
  const sent=[],authorized=[];const store={request:async(op,p)=>{if(op==='url-feed-status')return {bulkApproval:1,registerIntegrity:1,unifiedPublication:1};assert.equal(op,'url-feed-approve-batch');sent.push(...p.items);return {committed:true,results:p.items.map(x=>({code:x.code,id:x.id,category:x.category}))};}};const published=await approveServerUrlProperties(root,[eligible],{store,serverRecords:[],requireIntegrity:true,authorizePublication:async c=>authorized.push(c)});assert.equal(published[0].published,true,JSON.stringify(published));assert.equal(sent[0].category,category);assert.deepEqual(authorized,[category]);
 }
});
test('F33 raw New feed configured for Used is not recategorised and enters no Used import queue',async t=>{const bytes=await readFile(new URL('./fixtures/universal-property-feeds/kyero-3.xml',import.meta.url));const root=await mkdtemp(join(tmpdir(),'w267-negative-'));t.after(()=>rm(root,{recursive:true,force:true}));const source=await saveUrlSource(root,{name:'Mediaelx',providerPreset:'Mediaelx',category:'Existing',url:'https://feeds.example.org/test.xml',mode:'server',acquisitionMode:'manual',enabled:true});await syncUrlSource(root,source.code,{stageOnly:true,serverRecords:[],fetcher:async()=>bytes});const q=await listImportQueue(root,{viewSnapshot:true,serverRecords:[]});assert.equal(q.rows.length,0);assert.throws(()=>assertProviderSettings({providerPreset:'Mediaelx',category:'New'}),/kategori/);});
