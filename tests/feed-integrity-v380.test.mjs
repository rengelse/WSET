import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {upgradeArchive} from '../designer/core/server-lifecycle.mjs';
const code=await readFile(new URL('../designer/ui/property-manager.js',import.meta.url),'utf8');
const root=fileURLToPath(new URL('../designer/runtime/property-service/',import.meta.url));
function setup(version='0.4.16'){
 const calls=[],messages=[],window={wsetConfirm:{confirm:async()=>true}};
 const instrumented=code.replace('window.cbpmPropertyManager={openQueue',`window.feedTest={psQueueRow,queueSelectable,queueActionable,queueRejectable,queueDeletable,queueRestrictionDetails,queueBulkToolbar,queueKey,processQueue,psProcess,psQueueSelect,configure(rows,handler){
    psServiceVersion='${version}';options={projectSession:()=> 'fixture'};queueCategory='New';queueBusy=false;queueChecking=false;queueRefreshing=false;queueChecked.clear();queueEdits.clear();
    urlQueue={rows,total:rows.length,registerSource:'server',actionsAllowed:true,queueState:'complete',nativeRevision:'8'};
    api={propertyService:handler};notify=(...a)=>window.messages.push(a);psReadQueue=async()=>{};psRunPlan=async(id)=>({plan_id:id,succeeded:1,failed:0});
 },select(rows){queueChecked.clear();for(const r of rows)queueChecked.set(queueKey(r),r);}};
 window.cbpmPropertyManager={openQueue`);
 window.messages=messages;runInNewContext(instrumented,{window,crypto:{randomUUID},document:{getElementById:()=>null},console});
 const h=window.feedTest;h.configure([],async r=>{calls.push(r);if(r.route==='publish')return {result:{succeeded:r.body.items.length,failed:0,items:[]}};if(r.route==='publication-plan')return {result:{plan_id:r.body.operation_id,total:r.body.external_ids.length}};throw Error(r.route);});
 return {h,calls,messages,handler:async r=>{calls.push(r);if(r.route==='publish')return {result:{succeeded:r.body.items.length,failed:0,items:[]}};if(r.route==='publication-plan')return {result:{plan_id:r.body.operation_id,total:r.body.external_ids.length}};throw Error(r.route);}};
}
const sample=(i,kind='restricted')=>({kind,field_hash:'a'.repeat(64),feed_id:'feed',snapshot_id:'snapshot',external_id:String(i),reference:'SP'+i,price:'291000.0000',currency:'EUR',restricted:kind==='restricted'?1:0,actions_allowed:true,property_id:kind==='price_changed'?'42':null,property_revision:'7',register_revision:'8',review_decision_id:'0'});
test('real UI queue functions: 69 restricted rows administrable, no bulk publication, one price eligible',()=>{
 const {h,handler}=setup();const rows=Array.from({length:69},(_,i)=>h.psQueueRow(sample(i),'New'));const price=h.psQueueRow(sample(70,'price_changed'),'New');h.configure([...rows,price],handler);for(const r of rows){assert.equal(r.changeType,'restricted');assert.equal(h.queueSelectable(r),true);assert.equal(h.queueActionable(r),false);assert.equal(h.queueDeletable(r),true);}assert.equal(h.queueActionable(price),true);
 h.select([...rows,price]);const toolbar=h.queueBulkToolbar();assert.match(toolbar,/data-queue-bulk="publish" disabled/);assert.match(toolbar,/data-queue-bulk="delete"\s*>/);
 assert.match(h.queueRestrictionDetails({...rows[0],restrictionReasons:[{field:'restrictions.mandatory_contract',value:'1',code:'mandatory_contract'}]}),/Avtalekrav må avklares.*restrictions\.mandatory_contract = 1/);
});
test('real UI removal 69 rows calls reject only; no property IDs and no publish action even if invoked directly',async()=>{
 const {h,handler,calls}=setup();const rows=Array.from({length:69},(_,i)=>h.psQueueRow(sample(i),'New'));h.configure(rows,handler);await h.psProcess('publish',rows);assert.equal(calls.length,0);await h.processQueue('delete',rows);assert.equal(calls.length,1);assert.equal(calls[0].route,'publish');assert.equal(calls[0].body.items.length,69);assert.ok(calls[0].body.items.every(x=>x.action==='reject'&&!x.property_id));
});
test('price-only action uses existing durable server plan, not general property update',async()=>{
 const {h,handler,calls}=setup();const rows=[h.psQueueRow(sample(70,'price_changed'),'New')];h.configure(rows,handler);await h.processQueue('price',rows);assert.equal(calls.length,1);assert.equal(calls[0].route,'publication-plan');assert.equal(calls[0].body.action,'price');assert.equal(calls[0].body.external_ids.join(','),'70');
});
test('stale source and rejected item cannot be removed again; older server keeps old display and selection contract',()=>{
 const {h,handler}=setup();const r=h.psQueueRow({...sample(1),actions_allowed:false},'New');h.configure([r],handler);assert.equal(h.queueSelectable(r),false);assert.equal(h.queueDeletable(r),false);
 const old=setup('0.4.15');const item=old.h.psQueueRow(sample(1),'New');old.h.configure([item],old.handler);assert.equal(item.changeType,'changed');assert.equal(old.h.queueSelectable(item),false);
});
test('server acceptance executes actual PHP simulator, restrictions, diff and selection',{skip:spawnSync('php',['-v']).status!==0},async t=>{
 const dir=await mkdtemp(join(tmpdir(),'feed380-'));t.after(()=>rm(dir,{recursive:true,force:true}));const bytes=await upgradeArchive();assert.equal(spawnSync('tar',['-xzf','-','-C',dir],{input:bytes}).status,0);const r=spawnSync('php',[join(dir,'verify-feed-integrity.php'),root],{encoding:'utf8'});assert.equal(r.status,0,r.stderr+r.stdout);assert.match(r.stdout,/PASS: queue integrity acceptance/);
});

const absent=i=>({...sample(i,'missing_unconfirmed'),property_id:String(100+i),review_decision_id:String(10000+i),property_revision:'9'});
test('v384 32 restricted rows retain exact prior review IDs and only reject – including large decimal IDs',async()=>{
 const {h,handler,calls}=setup('0.4.20');
 const rows=Array.from({length:32},(_,i)=>h.psQueueRow({...sample(i),review_decision_id:String(9007199254740993n+BigInt(i))},'New'));
 h.configure(rows,handler);await h.processQueue('delete',rows);
 assert.equal(calls.length,1);assert.equal(calls[0].body.items.length,32);
 assert.ok(calls[0].body.items.every((x,i)=>x.action==='reject'&&x.expected_review_id===String(9007199254740993n+BigInt(i))&&!Object.hasOwn(x,'property_id')));
});
test('v384 18 missing rows can be selected individually and in bulk; removal is a separate non-publication action',async()=>{
 const {h,handler,calls}=setup('0.4.20');const rows=Array.from({length:18},(_,i)=>h.psQueueRow(absent(i),'New'));
 h.configure(rows,handler);h.select(rows);
 assert.ok(rows.every(r=>h.queueDeletable(r)&&h.queueSelectable(r)&&!h.queueActionable(r)));
 const menu=h.queueBulkToolbar();assert.match(menu,/data-queue-bulk="missing-hide"/);assert.match(menu,/data-queue-bulk="missing-permanent"/);
 await h.processQueue('delete',[rows[0]]);await h.processQueue('delete',rows);
 assert.equal(calls.length,2);assert.equal(calls[0].body.items.length,1);assert.equal(calls[1].body.items.length,18);
 assert.ok(calls[1].body.items.every((x,i)=>x.action==='missing-dismiss'&&x.property_id===String(100+i)&&x.expected_revision==='9'&&x.expected_review_id===String(10000+i)));
});
test('v384 explicit hide and reverse-dismiss, no automatic publication',async()=>{
 const {h,handler,calls}=setup('0.4.20');const rows=[h.psQueueRow(absent(1),'New'),h.psQueueRow(absent(2),'New')];
 h.configure(rows,handler);await h.processQueue('missing-hide',rows);
 assert.ok(calls[0].body.items.every(x=>x.action==='missing-hide'));
 const rejected=h.psQueueRow({...absent(3),review_decision:'reject'},'New');
 h.configure([rejected],handler);assert.equal(h.queueSelectable(rejected),true);assert.equal(h.queueDeletable(rejected),false);
 await h.processQueue('restore-rejected',[rejected]);assert.equal(calls[1].body.items[0].action,'missing-clear');
});
test('v384 explicit permanent deletion uses existing transactional delete route with absence and property pins',async()=>{
 const {h,calls}=setup('0.4.20');const rows=[h.psQueueRow(absent(1),'New'),h.psQueueRow(absent(2),'New')];
 h.configure(rows,async req=>{calls.push(req);if(req.route==='workspace-register')return {revisions:{New:'8',Existing:'4'}};if(req.route==='workspace-delete')return {result:{deleted:2}};throw Error(req.route);});
 await h.processQueue('missing-permanent',rows);
 assert.equal(calls.length,2);const b=calls[1].body;assert.equal(calls[1].route,'workspace-delete');assert.equal(b.confirm,true);assert.equal(b.expected_count,2);
 assert.equal(b.revision_new,'8');assert.equal(b.missing[0].snapshot_id,'snapshot');assert.equal(b.missing[0].expected_review_id,'10001');assert.equal(b.items[1].expected_revision,'9');
});
test('v384 missing operations disabled on older, stale and inappropriate rows; conflict is readable and no forced retry',async()=>{
 const older=setup('0.4.18');const r0=older.h.psQueueRow(absent(1),'New');older.h.configure([r0],older.handler);assert.equal(older.h.queueSelectable(r0),false);
 const {h,calls,messages}=setup('0.4.20');const r=h.psQueueRow({...absent(1),actions_allowed:false},'New');h.configure([r],async req=>{calls.push(req);throw Error('no call');});await h.processQueue('delete',[r]);assert.equal(calls.length,0);
 const row=h.psQueueRow(absent(2),'New');h.configure([row], async req=>{calls.push(req);return {result:{succeeded:0,failed:1,items:[{external_id:'2',code:'REVIEW_CONFLICT'}]}};});await h.processQueue('delete',[row]);assert.equal(calls.length,1);assert.match(messages.at(-1)[0],/Oppdater køen og velg på nytt/);
});
test('v384 runtime PHP exact ID pin check; stale and unsafe IDs remain rejected',{skip:spawnSync('php',['-v']).status!==0?'PHP unavailable':false},()=>{
 const fixture=String.raw`require $argv[1].'/publication.php';
 use function Wset\Property\checkReviewPin;
 checkReviewPin(['decision_id'=>23],'23'); checkReviewPin(['decision_id'=>'18446744073709551615'],'18446744073709551615'); checkReviewPin(null,'0');
 try{checkReviewPin(['decision_id'=>23],'0');throw new RuntimeException('stale accepted');}catch(Wset\Property\Failure $e){if($e->errorCode!=='REVIEW_CONFLICT')throw $e;}
 if(Wset\Property\missingBasis(['scope_key'=>'scope'],'5')!==hash('sha256','missing:scope:5'))throw new RuntimeException('basis mismatch');
 echo 'PASS';`;
 const r=spawnSync('php',['-r',fixture,root],{encoding:'utf8'});assert.equal(r.status,0,r.stderr);assert.equal(r.stdout,'PASS');
});
test('v384 stopped external feed still permits manual treatment of the last validated snapshot; no refresh request',async()=>{
 const {h,calls,handler}=setup('0.4.20');
 const rows=[h.psQueueRow({...sample(1),last_error_code:'FEED_HTTP',last_success_at:'2026-12-18 09:30:26',review_decision_id:'128'},'New'),h.psQueueRow({...absent(2),last_error_code:'FEED_HTTP',last_success_at:'2026-12-18 09:30:26'},'New')];
 h.configure(rows,handler);await h.processQueue('delete',rows);
 assert.equal(calls.length,2);assert.ok(calls.every(x=>x.route==='publish'&&x.body.snapshot_id==='snapshot'));
 assert.equal(calls[0].body.items[0].expected_review_id,'128');assert.equal(calls[1].body.items[0].action,'missing-dismiss');
});
test('v384 PHP validated snapshot stays usable after source fetch failure, rejects different source scope',{skip:spawnSync('php',['-v']).status!==0?'PHP unavailable':false},()=>{
 const fixture=String.raw`require $argv[1].'/feeds.php'; $f=['config_revision'=>'1','scope_key'=>'scope','enabled'=>1,'archived_at'=>null,'last_error_code'=>'FEED_HTTP'];$s=['config_revision'=>'1','scope_key'=>'scope'];if(!Wset\Property\snapshotUsable($f,$s))throw new RuntimeException('failed fetch incorrectly blocks valid snapshot');$f['scope_key']='changed';if(Wset\Property\snapshotUsable($f,$s))throw new RuntimeException('wrong source accepted');echo 'PASS';`;
 const r=spawnSync('php',['-r',fixture,root],{encoding:'utf8'});assert.equal(r.status,0,r.stderr);assert.equal(r.stdout,'PASS');
});
