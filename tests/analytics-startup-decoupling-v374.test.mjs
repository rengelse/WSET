import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import vm from 'node:vm';
import {createAnalyticsWorkspace} from '../designer/core/analytics-workspace.mjs';

const source=readFileSync(new URL('../designer/ui/app.js',import.meta.url),'utf8');
const main=readFileSync(new URL('../designer/main.cjs',import.meta.url),'utf8');
const code=source.slice(source.indexOf(' let integrationScope='),source.indexOf(' const contextKey='));
const origin='https://example.com';
const installed={configured:true,origin,selected:{version:'1.5.7'},verification:{state:'verified',installation:{filesInstalled:true,transferVerified:true,runtimeVersion:'1.5.6'}},server:{busy:true,profiles:[]}};
function fixture(status=installed,{enabled=true,module=true,verify={state:'verified'},contentOnly=false,sessionAccess=true}={}){
 const calls=[];let scope=1;
 const current={contentOnly,site:{websiteAnalytics:{enabled}}};
 const ctx=vm.createContext({current,sessionAccess,projectScope:()=>scope,sameProject:s=>s===scope,moduleConfig:()=>module,api:{
 analyticsStatus:async()=>{calls.push('status');return status;},
 analyticsVerify:async input=>{calls.push('verify');assert.equal(Object.keys(input).length,0);if(verify instanceof Error)throw verify;return verify;},
 analyticsProvision:async()=>{calls.push('provision');throw Error('Unexpected provisioning');},
 analyticsRecover:async()=>{calls.push('recover');throw Error('Unexpected recovery');},
 propertyRegisterRepair:async()=>{calls.push('register');throw Error('Unexpected register repair');}
 }});
 vm.runInContext(code+';globalThis.run=startServerIntegration;globalThis.state=()=>integrationAnalytics;',ctx);
 return {calls,run:ctx.run,state:ctx.state,select:()=>scope++,enable:()=>current.site.websiteAnalytics.enabled=true};
}
test('Every independent app launch verifies once, with different selected version or no selected package, without SFTP',async()=>{
 for(const selected of [{version:'1.5.6'},{version:'1.5.7'},null]){
  for(let launch=0;launch<2;launch++){
   const f=fixture({...installed,selected});await Promise.all([f.run(),f.run()]);await f.run();
   assert.deepEqual(f.calls,['status','verify']);assert.equal(f.state().verification.state,'verified');
   f.select();await f.run();assert.deepEqual(f.calls,['status','verify','status','verify']);
  }
 }
});
test('Missing or failed server verification never causes a repair or reinstall',async()=>{
 for(const verify of [{state:'failed',message:'not_configured'},new Error('HTTPS unavailable')]){
  const f=fixture({...installed,verification:null},{verify});await f.run();
  assert.deepEqual(f.calls,['status','verify']);assert.ok(f.state().error);
 }
});
test('First installation, missing key and missing package are not silent operations',async()=>{
 for(const status of [{...installed,configured:false},{...installed,configured:false,recoveryRequired:true},{...installed,configured:false,selected:null}]){
  const f=fixture(status);await f.run();await f.run({retry:true});assert.deepEqual(f.calls,['status','status']);
 }
});
test('Disabled, inaccessible and content-only projects do not check; enabling only checks status',async()=>{
 for(const opts of [{enabled:false},{module:false},{contentOnly:true},{sessionAccess:false}]){
  const f=fixture(installed,opts);await f.run();assert.deepEqual(f.calls,[]);
 }
 const f=fixture({...installed,configured:false},{enabled:false});await f.run();f.enable();await f.run({retry:true});assert.deepEqual(f.calls,['status']);
});
test('Main provisioning route rejects automatic install, maintenance and reinstall before any server operation',async()=>{
 const start=main.indexOf("handleAuthorized('wset:analytics:provision',withAuthorization(async input=>{");
 const end=main.indexOf("\n handleAuthorized('wset:analytics:enable'",start);
 assert.ok(start>=0&&end>start);
 const body=main.slice(start,end).replaceAll("import('./core/","loadCore('./core/");
 const deps={handler:null,handleAuthorized:(_,fn)=>deps.handler=fn,withAuthorization:fn=>fn,moduleProgress:()=>assert.fail('Unexpected provisioning progress')};
 const handler=new Function('deps',`with(deps){${body};return handler;}`)(deps);
 for(const input of [{automatic:true},{automatic:true,reinstall:true}])await assert.rejects(handler(input),/manuell godkjenning/);
});
test('Main HTTPS route retains report access checks and recovered ownership scopes',async()=>{
 const body=main.split('\n').find(s=>s.includes("handleAuthorized('wset:analytics:verify'"));
 let verified=0;const deps={handler:null,handleAuthorized:(_,fn)=>deps.handler=fn,withAuthorization:fn=>fn,moduleProgress:()=>()=>{},loaded:{projectId:'local',site:{websiteAnalytics:{enabled:true}}},analyticsScopes:()=>assert.fail('Unexpected local scopes'),analyticsWorkspace:{status:async()=>({recoveredReportScopes:['traffic']}),verify:async(id,opts)=>{assert.equal(id,'local');assert.equal(opts.securityCheck,true);assert.deepEqual(opts.scopes,['traffic']);verified++;return {state:'verified'};}}};
 const handler=new Function('deps',`with(deps){${body};return handler;}`)(deps);
 await handler({});assert.equal(verified,1);
});
test('Actual HTTPS workspace verification preserves credentials, historical cache and installed version across restarts and failure',async t=>{
 const root=await mkdtemp(join(tmpdir(),'wa374-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const id='project',token='a'.repeat(64),connectionPath=join(root,id+'.connection');
 const encode=o=>Buffer.from(JSON.stringify(o)).toString('base64'),decode=s=>JSON.parse(Buffer.from(s,'base64').toString());
 await writeFile(connectionPath,encode({siteId:id,origin,token}));const key=await readFile(connectionPath);
 let fail=false,requests=0;
 const fetchImpl=async(url,opts)=>{requests++;assert.equal(url.origin,origin);assert.equal(opts.redirect,'error');if(opts.headers.Authorization!=='Bearer '+token)return new Response('{}',{status:401});if(fail)return new Response('{}',{status:503});return Response.json({schema:'wset-analytics-report-v1',siteId:id,timezone:'UTC',generatedAt:new Date().toISOString().replace(/\.\d{3}Z$/,'Z'),...Object.fromEntries(url.searchParams),rows:[{day:url.searchParams.get('to'),metric:'page_view',dimension:'total',value:'all',count:17}]});};
 const open=()=>createAnalyticsWorkspace({root,encrypt:encode,decrypt:decode,fetchImpl});
 const installation={filesInstalled:true,transferVerified:true,runtimeVersion:'1.5.6',origin};
 let w=open();await w.recordVerification(id,{state:'verified',backend:'sqlite',installation});await w.sync(id,7);
 const cache=await readFile(join(root,id+'.sqlite'));
 for(const failure of [false,false,true]){
  fail=failure;w=open();const v=await w.verify(id,{securityCheck:true});
  assert.equal(v.state,failure?'failed':'verified');assert.deepEqual(v.installation,installation);assert.equal(v.backend,'sqlite');
  assert.deepEqual(await readFile(connectionPath),key);assert.deepEqual(await readFile(join(root,id+'.sqlite')),cache);
 }
 assert.ok(requests>=7);
});
