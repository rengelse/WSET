import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm,stat} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {readSupplierQueueView,saveUrlSource,syncUrlSource,queueInputState,listUrlSources,prepareUnifiedSupplier,stageQueueApproval,prepareSupplierQueueAction,saveUnifiedSupplierSettings,approveServerUrlProperties} from './legacy-reference/property-url-feeds.mjs';
import {runPropertyXmlJob} from './legacy-reference/property-xml-background.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex'),origin='https://example.org';
const xml=(id='A',category='New')=>Buffer.from(`<root><kyero><feed_version>3</feed_version></kyero><property><id>${id}</id><ref>REF-${id}</ref><date>2026-12-08 10:00:00</date><price>100000</price><price_freq>sale</price_freq><new_build>${category==='New'?1:0}</new_build><type>Apartment</type><town>Torrevieja</town><province>Alicante</province></property></root>`);
async function fixture(t,{method='server',category='New',local=true,legacy=false}={}){const root=await mkdtemp(join(tmpdir(),'w266-'));t.after(()=>rm(root,{recursive:true,force:true}));const source=await saveUrlSource(root,{name:'Supplier',url:origin+'/feed.xml',mode:legacy?method:'server',acquisitionMode:method,category,enabled:true});const bytes=xml('A',category),dir=join(root,'project','.secret-property-url-feeds'),registry=join(dir,'sources.json'),file=join(dir,source.code+'.xml');if(local)await syncUrlSource(root,source.code,{stageOnly:true,serverRecords:[],fetcher:async()=>bytes});const config=await readFile(registry);return {root,source:(await listUrlSources(root))[0],bytes,registry,file,config,dir};}
function transport(f,{condition='ready',bytes=f.bytes,decisions=[]}={}){const remote={...f.source,mode:'server',sourceEnabled:true,enabled:true,acquisitionMode:f.source.acquisitionMode||'server',last:{sha256:hash(bytes),at:'2026-12-13T10:00:00Z'}};if(condition==='method')remote.acquisitionMode='manual';if(condition==='disabled-remote')remote.sourceEnabled=false;const calls=[];const status={unifiedPublication:1,acquisitionModes:1,feedStateIntegrity:1,sources:condition==='missing'?[]:[remote]};const store={connected:condition!=='offline',endpoint:origin+'/api/property/cbpm-admin.php',request:async(action,p={})=>{calls.push(action);if(action==='url-feed-status')return status;if(action==='url-feed-state')return {source:remote,urlMatches:condition!=='url',authMatches:condition!=='auth',ready:condition!=='refresh',reason:'Ny validering kreves',sha256:hash(bytes)};if(action==='url-feed-snapshot')return {sha256:hash(bytes),size:bytes.length,offset:p.offset,chunk:bytes.subarray(p.offset,p.offset+512*1024).toString('base64')};if(action==='url-feed-reviews')return {decisions};throw Error('Unexpected write '+action);}};return {store,status,calls};}
const read=(f,x,extra={})=>readSupplierQueueView(f.root,{store:x.store,status:x.status,origin,serverRecords:[],registerSource:'server',...extra});
const main=await readFile(new URL('../designer/main.cjs',import.meta.url),'utf8');
const ui=await readFile(new URL('../designer/ui/property-manager.js',import.meta.url),'utf8');
const core=await import('./legacy-reference/property-url-feeds.mjs');
async function pending(t,category='New',method='local'){
 const f=await fixture(t,{local:false,category}); // existing server source
 await saveUnifiedSupplierSettings(f.root,{code:f.source.code,category,acquisitionMode:method});
 const x=transport(f);delete x.status.acquisitionModes; // old PHP, existing feed contract still supported
 x.status.bulkApproval=1;x.status.registerIntegrity=1;
 return {f,x};
}
for(const category of ['New','Existing'])for(const method of ['manual','local'])test(`F29 ${category}/${method}: pending acquisition does not block verified queue or approval`,async t=>{
 const {f,x}=await pending(t,category,method),before=await readFile(f.registry);
 const {result}=await read(f,x);assert.equal(result.actionsAllowed,true);assert.equal(result.queueState,'current');assert.equal(result.rows[0].bulkAction,'new');assert.equal(result.rows[0].queueBlocked,false);assert.deepEqual(result.queueErrors,[]);assert.deepEqual(await readFile(f.registry),before);await assert.rejects(stat(f.file),{code:'ENOENT'});
 await prepareSupplierQueueAction(f.root,f.source.code,{store:x.store,origin,status:x.status,identity:{serverRecords:[]},allowRun:true,forceRun:true});
 const approved=await stageQueueApproval(f.root,result.rows[0],{serverRecords:[]});assert.equal(approved.approved,true);assert.equal(approved.published,false);
 const saved=(await listUrlSources(f.root))[0];assert.equal(saved.settingsPending,true);assert.equal(saved.acquisitionMode,method);assert.ok(!x.calls.some(c=>c==='url-feed-run'||c==='url-feed-save'||c.includes('import-')));
});
function approvalIPC(f,x){
 // Run the actual registered batch/single handler body, replacing only module transport
 // and the project/auth/lifecycle boundaries. No replacement for the queue core.
 const start=main.indexOf("handleAuthorized('wset:property:url-approve'");const end=main.indexOf(" handleAuthorized('cbpm:property:sync:get'",start);
 const body=main.slice(start,end).replaceAll("import('./core/property-url-feeds.mjs')",'Promise.resolve(core)').replaceAll("import('./core/property-server-register.mjs')",'Promise.resolve({})').replaceAll("import('./core/kyero-schema.mjs')",'Promise.resolve({validateSupplierFeed:async()=>null})').replaceAll("import('./core/property-publication.mjs')",'Promise.resolve({activateImportedCategory:site=>({site,activated:[]})})');
 const project={root:f.root,site:{sitePages:[{id:'properties'}]}},context={source:'server',data:{records:[],manifest:{}}};let handler;
 new Function('handleAuthorized','withAuthorization','loaded','core','propertyRegisterContext','registerIdentity','ensurePropertyGateway','analyticsSuggestedOrigin','propertyStore','propertyFeedCrypt','lifecycle','requireEditorLicense','authorizeRoute','access','accountProfile','state','propertyIdentityOptions',body)((channel,fn)=>{assert.equal(channel,'wset:property:url-approve');handler=fn;},fn=>fn,project,core,async()=>{x.registerReads=(x.registerReads||0)+1;return context;},(p,c)=>({serverRecords:c.data.records,serverManifest:c.data.manifest,site:p.site}),async()=>{},async()=>origin,x.store,undefined,{report(){}},async()=>{},()=>{}, {assertPublication(){}},{},async()=>({}),async()=>({serverRecords:[]}));return handler;
}
for(const publish of [false,true])test(`F29 actual IPC ${publish?'publishes':'approves'} pending source without starting acquisition`,async t=>{
 const {f,x}=await pending(t);const {result}=await read(f,x),row=result.rows[0];const req=x.store.request;let payload;
 x.store.request=async(op,p)=>{if(op==='url-feed-approve-batch'){x.calls.push(op);payload=p;return {committed:true,results:p.items.map(r=>({code:r.code,id:r.id,category:r.category}))};}return req(op,p);};
 const out=await approvalIPC(f,x)({items:[{code:row.code,id:row.id,sha256:row.sha256,changeType:row.changeType}],publish});assert.equal(out.results.length,1);assert.equal(out.results[0].error,undefined);assert.equal(out.results[0][publish?'published':'approved'],true);if(publish){assert.equal(x.registerReads,3);assert.ok(out.timings.totalMs>=0);assert.equal(payload.items[0].sha256,row.sha256);assert.equal(payload.items[0].id,row.id);}else assert.equal(payload,undefined);assert.ok(!x.calls.some(c=>c==='url-feed-run'||c==='url-feed-save'||c.includes('import-')));
});
for(const condition of ['refresh','url','auth','disabled-remote','missing'])test(`F29 actual action rejects unsafe ${condition} before any publishing`,async t=>{
 const f=await fixture(t,{local:false}),x=transport(f,{condition});x.status.bulkApproval=1;x.status.registerIntegrity=1;
 const out=await approvalIPC(f,x)({items:[{code:f.source.code,id:'A',sha256:hash(f.bytes),changeType:'new'}],publish:true});assert.equal(out.results.length,1);assert.ok(out.results[0].error);assert.ok(!x.calls.some(c=>c==='url-feed-approve-batch'||c==='url-feed-run'||c==='url-feed-save'));
});
test('F29 changed digest is rejected before publication',async t=>{const {f,x}=await pending(t);const out=await approvalIPC(f,x)({items:[{code:f.source.code,id:'A',sha256:'a'.repeat(64),changeType:'new'}],publish:true});assert.ok(out.results[0].error);assert.ok(!x.calls.includes('url-feed-approve-batch'));});
test('F29 selection remains possible with refresh required; action fails safely',async t=>{const f=await fixture(t,{local:false}),x=transport(f,{condition:'refresh'});const {result}=await read(f,x);assert.equal(result.rows[0].bulkAction,'new');assert.equal(result.actionsAllowed,true);assert.equal(result.queueState,'stale');await assert.rejects(prepareSupplierQueueAction(f.root,f.source.code,{store:x.store,origin,status:x.status,identity:{serverRecords:[]}}),/Ny validering/);});
test('F06 actual renderer removes routine banners; keeps actual action failure display and unknown count',()=>{assert.doesNotMatch(ui,/Sist tilgjengelige data – ikke oppdatert|Behandling er sperret inntil ny serverkontroll|Register lest:/);assert.match(ui,/!list\.length\|\|urlQueue\.countsKnown===false/);assert.match(ui,/summarizeQueueErrors\(errors\)/);assert.match(ui,/Ukjent antall/);assert.match(ui,/Sist hentet/);});
