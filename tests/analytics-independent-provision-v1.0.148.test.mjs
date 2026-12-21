import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {createServerManager} from '../designer/core/server-manager.mjs';
import {analyticsProvisionPlan} from '../designer/core/server-publication.mjs';
import {resolveAnalyticsPayload,withAnalyticsReleaseTrust,analyticsRuntimeFiles,assertAnalyticsArchives} from '../designer/core/analytics-publication.mjs';
import {inspectModuleZip,moduleReference} from '../designer/core/module-library.mjs';
import {approvePublisher} from '../designer/core/universal-module-contract.mjs';
import {approveBackendVersion} from '../designer/core/universal-backend.mjs';
import {importModule,changeHybridModule,changeUniversalModule,configureUniversalModule} from '../designer/core/module-management.mjs';
import {resolveUniversalModules} from '../designer/core/universal-publication.mjs';
import {declaredConsentProviders,migrateCentralConsent,bridgePath,providerPath} from '../designer/core/analytics-central-consent.mjs';
import {serverConfig} from '../designer/core/analytics-workspace.mjs';
const mod=process.env.WSET_TEST_ANALYTICS_CANDIDATE_ZIP,pcc=process.env.WSET_TEST_PCC_ZIP;
const origin='https://example.test',siteId='site-a',token='a'.repeat(64);
const site={defaultLanguage:'no',websiteAnalytics:{enabled:true,conversion:true},sitePages:[{id:'home',slug:'home',enabled:true}],languages:[{code:'no',enabled:true}],projects:[]};
async function setup(t){
 const base=await fs.mkdtemp(path.join(os.tmpdir(),'wa148-'));t.after(()=>fs.rm(base,{recursive:true,force:true}));
 const libraryRoot=path.join(base,'Modules'),remote=path.join(base,'remote'),rp=p=>path.join(remote,p);await fs.mkdir(libraryRoot);await fs.mkdir(rp('/account/www'),{recursive:true});
 const info=inspectModuleZip(await fs.readFile(mod));await approvePublisher(libraryRoot,info.publisher,info.id);const a=await importModule({libraryRoot,archive:mod});await approveBackendVersion(libraryRoot,moduleReference(a),a.files);await changeHybridModule({libraryRoot,input:{id:a.id,action:'select',ref:moduleReference(a)}});
 const pi=inspectModuleZip(await fs.readFile(pcc));await approvePublisher(libraryRoot,pi.publisher,pi.id);const pm=await importModule({libraryRoot,archive:pcc});await changeUniversalModule({libraryRoot,input:{id:pm.id,action:'select',ref:moduleReference(pm)}});
 const configured=await configureUniversalModule({libraryRoot,site,input:{id:pm.id,enabled:true,settings:{}}});const providers=declaredConsentProviders(await resolveUniversalModules(libraryRoot,configured));assert.equal(providers.length,1);
 const payload=await resolveAnalyticsPayload(libraryRoot,configured);let uploads=0,events=0,fail=false;
 const copy=async(a,b,progress)=>{const bytes=await fs.readFile(a);await fs.writeFile(b,bytes,{flag:'wx'});progress(bytes.length);};
 const transportFactory=async()=>({list:async p=>Promise.all((await fs.readdir(rp(p),{withFileTypes:true})).map(async e=>({name:e.name,type:e.isDirectory()?'directory':e.isFile()?'file':'link',size:(await fs.lstat(rp(p+'/'+e.name))).size}))),mkdir:p=>fs.mkdir(rp(p)),rename:(a,b)=>fs.rename(rp(a),rp(b)),replace:(a,b)=>fs.rename(rp(a),rp(b)),unlink:p=>fs.unlink(rp(p)),rmdir:p=>fs.rmdir(rp(p)),upload:async(a,b,progress)=>{uploads++;if(fail)throw Error('simulated upload failure');return copy(a,rp(b),progress);},download:(a,b,progress)=>copy(rp(a),b,progress),close(){}});
 const m=createServerManager({dataRoot:path.join(base,'settings'),home:base,tempRoot:path.join(base,'temp'),crypt:{encrypt:JSON.stringify,decrypt:JSON.parse},transportFactory,confirm:async()=>true,onPublicationComplete:async()=>events++});await m.setScope(base);const profile=await m.saveProfile({name:'Test',protocol:'sftp',host:'example.test',port:22,username:'user',password:'pass',remember:true,remoteRoot:'/account/www'});await m.connect(profile.id);
 const plan=(central=true)=>analyticsProvisionPlan({site:configured,payload,accountRoot:'/account',webRoot:'www',central});
 const run=(central=true)=>withAnalyticsReleaseTrust(libraryRoot,async()=>{const p=plan(central),config=serverConfig({siteId,origin,token,pages:p.pages,conversion:true});return m.startPublication(p,profile.id,{projectId:siteId,analytics:{enabled:true,siteId,config},verifyAnalytics:async setup=>({state:'verified',backend:setup.backend})});});
 const put=async(p,b)=>{await fs.mkdir(path.dirname(rp(p)),{recursive:true});await fs.writeFile(rp(p),b);};
 return {base,libraryRoot,payload,configured,providers,plan,run,put,rp,uploads:()=>uploads,events:()=>events,fail:()=>{fail=true;}};
}
test('Signed v1.5.1 with actual PCC: independent install, byte-identical repair, fail-closed PHP, ownership and preserved database',{skip:!mod||!pcc},async t=>{
 const f=await setup(t);const config='/account/storage/analytics/config.php',db='/account/storage/analytics/analytics.sqlite';
 await withAnalyticsReleaseTrust(f.libraryRoot,async()=>{const p=f.plan();assert.ok(p.central);assert.ok(p.rows.some(r=>r.dest.endsWith('/'+bridgePath)));assert.ok(!p.rows.some(r=>r.dest.endsWith('/consent.js')||r.dest.endsWith('.html')||r.dest.endsWith('/'+providerPath)));const {pub,priv}=analyticsRuntimeFiles(f.configured,f.payload,{central:true});const legacy=analyticsRuntimeFiles(f.configured,f.payload);const provider=f.providers[0],module=provider.ref.id,base=`assets/wset-modules/${module}/`;const declaration=JSON.parse(provider.files.get('module.json')).hooks.generate.find(a=>a.name==='consent-provider.json').value;legacy.pub.set(base+'consent-provider.json',Buffer.from(JSON.stringify({schema:'wset-module-data-v1',module,values:declaration})));legacy.pub.set(base+'settings.json',Buffer.from(JSON.stringify({__reviewApproved:true,__reviewFingerprint:'a'.repeat(64),optional_categories:['statistics']})));migrateCentralConsent({pub:legacy.pub,priv:legacy.priv,manifest:{files:{}},payloads:f.providers,analyticsVersion:f.payload.ref.version,analyticsPayload:f.payload,analyticsEnabled:true});assertAnalyticsArchives(legacy.pub,legacy.priv,{required:true,version:f.payload.ref.version});for(const [n,b] of pub)assert.deepEqual(b,legacy.pub.get(n),n);for(const [n,b] of priv)assert.deepEqual(b,legacy.priv.get(n),n);});
 const first=await f.run();assert.equal(first.verification.state,'verified');assert.equal(f.events(),0);await assert.rejects(fs.stat(f.rp('/account/www/index.html')),{code:'ENOENT'});const initial=await fs.readFile(f.rp(config),'utf8');assert.match(initial,/readKeyHash/);
 const reportProbe=path.join(f.base,'report-probe.php');await fs.writeFile(reportProbe,`<?php $_SERVER=['DOCUMENT_ROOT'=>${JSON.stringify(f.rp('/account/www'))},'HTTPS'=>'on','HTTP_HOST'=>'example.test','REQUEST_METHOD'=>'GET'];$_GET=['from'=>'2026-01-01','to'=>'2026-01-01'];require ${JSON.stringify(f.rp('/account/www/api/analytics/report.php'))};`);const denied=spawnSync('php',[reportProbe],{encoding:'utf8'});assert.equal(denied.status,0,denied.stderr);assert.deepEqual(JSON.parse(denied.stdout),{error:'unauthorized'});

 await f.put(db,'existing statistics');await f.put(config,initial.replace("'retentionDays'=>365","'retentionDays'=>90"));await f.put('/account/www/index.html','existing HTML');const count=f.uploads();await f.run();assert.equal(f.uploads(),count,'unchanged remote bytes must not be uploaded');assert.match(await fs.readFile(f.rp(config),'utf8'),/retentionDays'=>90/);assert.equal(await fs.readFile(f.rp(db),'utf8'),'existing statistics');assert.equal(await fs.readFile(f.rp('/account/www/index.html'),'utf8'),'existing HTML');
 await fs.unlink(f.rp('/account/www/api/analytics/report.php'));await f.run();assert.equal(f.uploads(),count+1,'only missing API is uploaded');await assert.rejects(f.run(false),/sentralt samtykke/);
 const script=path.join(f.base,'probe.php');await fs.writeFile(script,`<?php $_SERVER=['DOCUMENT_ROOT'=>${JSON.stringify(f.rp('/account/www'))},'HTTPS'=>'on','HTTP_ORIGIN'=>'${origin}','HTTP_HOST'=>'example.test','REQUEST_METHOD'=>'POST','CONTENT_TYPE'=>'application/json'];$_COOKIE=[];require ${JSON.stringify(f.rp('/account/www/api/analytics/collect.php'))};`);const result=spawnSync('php',[script],{encoding:'utf8'});assert.equal(result.status,0,result.stderr);assert.deepEqual(JSON.parse(result.stdout),{error:'consent_required'});
});
test('Central installation failure rolls back and leaves private config absent',{skip:!mod||!pcc},async t=>{const f=await setup(t);f.fail();await assert.rejects(f.run(),/simulated upload failure|ikke fullført/);await assert.rejects(fs.stat(f.rp('/account/storage/analytics/config.php')),{code:'ENOENT'});});

test('Manual central deployment without ownership manifest cannot be downgraded to independent legacy consent',{skip:!mod||!pcc},async t=>{const f=await setup(t);await f.put('/account/www/assets/wset-consent-provider.json','{}');await assert.rejects(f.run(false),/sentralt samtykke/);assert.equal(f.uploads(),0);});
