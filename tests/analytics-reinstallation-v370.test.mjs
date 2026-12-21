import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,posix as p} from 'node:path';
import {createHash} from 'node:crypto';
import {createAnalyticsWorkspace} from '../designer/core/analytics-workspace.mjs';
import {analyticsServerPlan,parseAnalyticsConfig,assertEmptyAnalyticsStorage} from '../designer/core/analytics-server-automation.mjs';
import {maintainAnalyticsRuntime} from '../designer/core/analytics-runtime-update.mjs';
const origin='https://example.com',id='local-project',old='original-project',account='/account',web=account+'/www',dir=account+'/storage/analytics',target={account,web,webRoot:'www',origin};
const hash=b=>createHash('sha256').update(b).digest('hex'),oldKey='a'.repeat(64);
const fields=s=>Object.fromEntries([...parseAnalyticsConfig(s).fields].map(([k,v])=>[k,v.value]));
async function setup(t,{sameId=false}={}){
 const root=await mkdtemp(join(tmpdir(),'wa370-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const encode=o=>Buffer.from(JSON.stringify(o)).toString('base64'),decode=s=>JSON.parse(Buffer.from(s,'base64').toString());
 const prior={localId:id,siteId:sameId?id:old,origin,token:oldKey,reportScopes:['traffic']};
 const keyPath=join(root,id+'.connection');await writeFile(keyPath,encode(prior));
 let live={siteId:prior.siteId,readKeyHash:hash(oldKey)},fail=false,unsafe=false,count=17;
 const fetchImpl=async(url,opts)=>{assert.equal(url.origin,origin);assert.equal(opts.redirect,'error');const key=opts.headers.Authorization?.slice(7);if(!key||hash(key)!==live.readKeyHash)return new Response('{}',{status:unsafe?200:401});if(fail)return new Response('{}',{status:503});return Response.json({schema:'wset-analytics-report-v1',siteId:live.siteId,timezone:'UTC',generatedAt:new Date().toISOString().replace(/\.\d{3}Z$/,'Z'),...Object.fromEntries(url.searchParams),rows:count?[{day:url.searchParams.get('to'),metric:'page_view',dimension:'total',value:'all',count}]:[]});};
 const w=createAnalyticsWorkspace({root,encrypt:encode,decrypt:decode,fetchImpl});
 const options={backend:'sqlite',scopes:['traffic'],installation:{filesInstalled:true,transferVerified:true,origin}};
 const activate=async c=>{live=fields(c.configuration(['home']));count=0;};
 return {root,w,keyPath,prior,decode,activate,options,setFail:x=>fail=x,setUnsafe:x=>unsafe=x,live:()=>live};
}
test('Recovered report-only project can start fresh: prior connection and cached history retained until verified new local ownership',async t=>{
 const f=await setup(t);await f.w.sync(id,7);assert.equal((await f.w.cached(id,7)).report.siteId,old);await assert.rejects(f.w.configuration(id,['home'],true),/publiseringseierskap/);
 const candidate=await f.w.prepareReinstallation(id,origin);const cfg=fields(candidate.configuration(['home']));assert.equal(cfg.siteId,id);assert.notEqual(cfg.readKeyHash,hash(oldKey));assert.equal((await f.w.status(id)).siteId,old);
 await f.activate(candidate);const result=await candidate.finish(f.options);assert.equal(result.state,'verified');assert.equal(result.accessVerified,true);assert.equal((await f.w.status(id)).siteId,id);assert.equal((await f.w.status(id)).recoveredReportScopes,null);assert.equal(fields(await f.w.configuration(id,['home'],true)).readKeyHash,cfg.readKeyHash);
 assert.equal((await f.w.cached(id,7)).report,null);assert.equal((await f.w.sync(id,7)).report.rows.length,0);
});
test('Fresh installation with same site ID isolates previous cached history',async t=>{
 const f=await setup(t,{sameId:true});await f.w.sync(id,7);const before=await readFile(join(f.root,id+'.sqlite'));const candidate=await f.w.prepareReinstallation(id,origin);await f.activate(candidate);assert.equal((await candidate.finish(f.options)).state,'verified');assert.equal((await f.w.cached(id,7)).report,null);assert.deepEqual(await readFile(join(f.root,id+'.sqlite')),before);
});
test('Failed API or access check preserves former connection; existing recovery reuses staged key and cache epoch',async t=>{
 const f=await setup(t,{sameId:true});await f.w.sync(id,7);const before=await readFile(f.keyPath);const candidate=await f.w.prepareReinstallation(id,origin);await f.activate(candidate);f.setFail(true);assert.equal((await candidate.finish(f.options)).state,'failed');assert.deepEqual(await readFile(f.keyPath),before);f.setFail(false);f.setUnsafe(true);assert.equal((await candidate.finish(f.options)).code,'report_access_unverified');assert.deepEqual(await readFile(f.keyPath),before);
 f.setUnsafe(false);const pending=f.decode(await readFile(f.keyPath+'.recovery','utf8'));const recovered=await f.w.prepareRecovery(id,{...f.options,siteId:id,origin,readKeyHash:f.live().readKeyHash});assert.equal(recovered.token,pending.token);await recovered.verify();await recovered.finish();assert.equal(f.decode(await readFile(f.keyPath,'utf8')).cacheEpoch,pending.cacheEpoch);assert.equal((await f.w.cached(id,7)).report,null);
 await assert.rejects(f.w.prepareReinstallation(id,'https://wrong.com'),/annet domene/);
});
function session(extra={}){
 const nodes=new Map(Object.entries({[account]:'directory',[web]:'directory',...extra}));
 return {nodes,lstat:async n=>nodes.has(n)?{type:nodes.get(n)}:null,realpath:async n=>n,list:async d=>[...nodes].filter(([n])=>p.dirname(n)===d).map(([n,type])=>({name:p.basename(n),type,size:1}))};
}
test('Explicit empty-only preflight refuses existing config, orphan history and unsafe paths; cancel does not proceed',async()=>{
 let approvals=0;const run=(s,yes)=>maintainAnalyticsRuntime({session:s,target,siteId:null,approveMissing:async()=>{approvals++;return yes;}});
 assert.deepEqual(await run(session(),false),{started:false});assert.equal(await run(session(),true),null);
 for(const [entry,type] of [['config.php','file'],['analytics.sqlite','file'],['storage-identity.json','file']])await assert.rejects(run(session({[account+'/storage']:'directory',[dir]:'directory',[dir+'/'+entry]:type}),true),/allerede installert|konfigurasjon mangler/);
 await assert.rejects(run(session({[account+'/storage']:'directory',[dir]:'symlink'}),true),/utrygg privat/);assert.equal(approvals,2);
});
test('Server plan and activation reject storage restored after approval; never plan database overwrites',async t=>{
 const f=await setup(t);const candidate=await f.w.prepareReinstallation(id,origin);const s=session(),plan={kind:'analytics',account,web,rows:[]},settings={enabled:true,siteId:id,config:candidate.configuration(['home']),requireEmptyStorage:true};
 const prepared=await analyticsServerPlan(s,plan,settings,f.root,'sftp');assert.equal(prepared.rows.length,1);assert.equal(prepared.rows[0].expectedHash,null);assert.equal(prepared.rows[0].private,true);assert.equal(prepared.rows[0].dest,dir+'/config.php');
 await assertEmptyAnalyticsStorage(s,account);s.nodes.set(account+'/storage','directory');s.nodes.set(dir,'directory');s.nodes.set(dir+'/analytics.sqlite','file');await assert.rejects(assertEmptyAnalyticsStorage(s,account),/etter godkjenning/);await assert.rejects(analyticsServerPlan(s,plan,settings,f.root,'sftp'),/etter godkjenning/);
});
// Execute the real IPC handler body with dependency-injected server transport and approval.
// This tests the actual route, not a parallel imitation of its branching.
const main=await readFile(new URL('../designer/main.cjs',import.meta.url),'utf8');
const start=main.indexOf("handleAuthorized('wset:analytics:provision',withAuthorization(async input=>{");
const end=main.indexOf("\n handleAuthorized('wset:analytics:enable'",start);
assert.ok(start>=0&&end>start);
const body=main.slice(start,end).replaceAll("import('./core/", "loadCore('./core/");
const getHandler=new Function('deps',`with(deps){${body};return handler;}`);
async function route(t,{approved=true,occupied=false,backend='sqlite'}={}){
 const f=await setup(t);await f.w.recordVerification(id,{state:'failed',backend,installation:{filesInstalled:true}});
 const project={projectId:id,site:{websiteAnalytics:{enabled:true}}},profile={id:'sftp',protocol:'sftp',name:'test',host:'example.com'},s=session(occupied?{[account+'/storage']:'directory',[dir]:'directory',[dir+'/analytics.sqlite']:'file'}:{});
 let prompts=0,starts=0,authorized=0;const deps={loaded:project,accountProfile:{},handler:null,handleAuthorized:(_,fn)=>deps.handler=fn,withAuthorization:fn=>fn,moduleProgress:()=>()=>{},resolveAnalytics:async()=>({ref:{version:'1.5.6'}}),analyticsProjectStatus:()=>f.w.status(id),analyticsSuggestedOrigin:async()=>origin,resolveUniversal:async()=>[],analyticsScopes:()=>['traffic'],analyticsWorkspace:f.w,
  showConfirmation:async()=>{prompts++;return {response:approved?1:0};},requireEditorLicense:async()=>{},canOpenLoaded:()=>true,authorizeRoute:()=>authorized++,
  loadCore:async name=>name.endsWith('server-publication.mjs')?{publicationRoots:(a,b)=>({account:a,web:a+'/'+b,webRoot:b}),analyticsProvisionPlan:({accountRoot,webRoot})=>({kind:'analytics',account:accountRoot,web:accountRoot+'/'+webRoot,webRoot,pages:['home'],rows:[]})}:name.endsWith('analytics-central-consent.mjs')?{declaredConsentProviders:()=>[]}:import('../designer/'+name.slice(2)),
  serverManager:{snapshot:()=>({connected:true,profileId:profile.id,profiles:[profile]}),resolveProvisionAccount:async a=>a,maintainAnalytics:(target,_,opts)=>maintainAnalyticsRuntime({...opts,target,session:s}),startPublication:async(plan,_,context)=>{starts++;assert.equal(context.projectId,id);assert.equal(context.analytics.siteId,id);assert.equal(context.analytics.requireEmptyStorage,true);const p=await analyticsServerPlan(s,plan,context.analytics,f.root,'sftp');await assertEmptyAnalyticsStorage(s,account);await f.activate({configuration:()=>p.rows[0].bytes.toString()});return {started:true,verification:await context.verifyAnalytics(p.analyticsSetup)};}}
 };
 const handler=getHandler(deps),input={origin,profileId:profile.id,accountRoot:account,webRoot:'www'};
 return {f,run:opts=>handler({...input,...opts}),counts:()=>({prompts,starts,authorized})};
}
test('Real handler: old maintenance remains blocked for recovered identity; explicit confirmed reinstall succeeds',async t=>{
 const r=await route(t);await assert.rejects(r.run({}),/privat lagring mangler/);assert.deepEqual(r.counts(),{prompts:0,starts:0,authorized:0});
 const result=await r.run({reinstall:true});assert.equal(result.verification.state,'verified');assert.equal((await r.f.w.status(id)).siteId,id);assert.deepEqual(r.counts(),{prompts:1,starts:1,authorized:2});
});
test('Real handler: cancel, automatic flag, foreign domain, MySQL and existing storage never start publication',async t=>{
 const r=await route(t,{approved:false});assert.deepEqual(await r.run({reinstall:true}),{started:false});await assert.rejects(r.run({reinstall:true,automatic:true}),/manuell godkjenning/);await assert.rejects(r.run({reinstall:true,origin:'https://other.example.com'}),/annet domene/);assert.deepEqual(r.counts(),{prompts:1,starts:0,authorized:0});
 for(const opts of [{backend:'mysql'},{occupied:true}]){const b=await route(t,opts);await assert.rejects(b.run({reinstall:true}),/MySQL|konfigurasjon mangler/);assert.deepEqual(b.counts(),{prompts:0,starts:0,authorized:0});}
});
test('UI exposes explicit reinstall in existing server controls and passes flag on existing IPC only',async()=>{
 const ui=await readFile(new URL('../designer/ui/app.js',import.meta.url),'utf8'),lang=await readFile(new URL('../designer/ui/app-i18n.js',import.meta.url),'utf8');
 assert.match(ui,/data-sw-action="analytics-reinstall" disabled>Opprett ny Analytics-installasjon/);assert.match(ui,/reinstall:ds\.swAction==='analytics-reinstall'/);assert.ok(ui.includes("[data-sw-action=analytics-reinstall]').disabled=blocked"));assert.match(lang,/"Opprett ny Analytics-installasjon": \["Create new Analytics installation","Crear una nueva instalación de Analytics"\]/);
 assert.match(main,/approveMissing:reinstall\|\|/);
 const server=await readFile(new URL('../designer/core/server-manager.mjs',import.meta.url),'utf8');assert.match(server,/beforeActivate:async\(\)=>\{await verifyImportConfiguration\(staging\);if\(plan.kind==='analytics'&&context\.analytics\?\.requireEmptyStorage\)await assertEmptyAnalyticsStorage/);
});
