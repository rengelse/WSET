import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {join} from 'node:path';
import * as securityContext from '../designer/core/security-report-context.mjs';
import {assertHybridDeploymentReady} from '../designer/core/hybrid-module-contract.mjs';

// Execute the actual registered IPC handler, including its post-build bookkeeping.
// Only host services and the build boundary are substituted; the handler body is
// not reimplemented. This does not launch Electron or build Astro.
const source=await readFile(new URL('../designer/main.cjs',import.meta.url),'utf8');
const start=source.indexOf(" handleAuthorized('cbpm:export',");
const end=source.indexOf(" handleAuthorized('wset:publication:connect',",start);
assert.ok(start>=0&&end>start);
const handlerSource=source.slice(start,end).replace(/\bimport\(/g,'loadCore(');
function fixture({modules=true,buildError=false,historyError=false,reportError=false,missingAstro=false,cancel=false,repairLock=false,invalidLock=false,securityAudit=false,blockedAudit=false}={}){
 const calls=[],securitySaved=[],site={smartAssistant:{enabled:modules},websiteAnalytics:{enabled:modules},websiteSecurity:{enabled:modules}};
 const loaded={root:'/test/project',projectId:'project',site,revision:'revision',template:{id:'mal12'}};
 const ref={id:'assistant',version:'2.1.2'},templateRef={id:'mal12',version:'1.0.110',digest:'a'.repeat(64)},propertyRuntime=Object.freeze({test:true});
 const generated={publishPath:'/test/project/Publish',backupPath:'/test/project/Backup/test.zip',digests:['public','private'],zipPath:'/test/project/exports/01-WWW.zip',privateZipPath:'/test/project/exports/02-UTENFOR-WWW.zip',webRoot:'www',inputFingerprint:{digest:'input',projectDigest:'project-input'},warnings:['existing warning'],universalRefs:modules?[ref]:[],universalReports:modules?[{id:'report'}]:[],securityRef:modules?{id:'security'}:null,analyticsPlan:modules?{ref:{id:'analytics'},furniture:true}:null,universalTest:false};
 if(securityAudit){generated.digests=['a'.repeat(64),'b'.repeat(64)];generated.securityManifestDigest='c'.repeat(64);generated.inputFingerprint.digest='d'.repeat(64);}
 const build=async options=>{calls.push('approval');if(!await options.confirmBuild({root:loaded.root}))throw Error('Nettsidebygging krever eksplisitt godkjenning');calls.push('build');if(securityAudit)await options.onSecurityReport({status:blockedAudit?'BLOCK':'ALLOW_LOCAL_SCOPE',report:{summary:{critical:blockedAudit?1:0}}});if(blockedAudit)throw Error('blocked audit');if(buildError)throw Error('build failed');assert.equal(options.root,loaded.root);assert.equal(options.propertyRuntime,propertyRuntime);assert.equal(options.moduleRoot,modules?'/modules/assistant':null);assert.equal(options.universalPayloads.length,modules?1:0);assert.equal(options.securityPayload?.ref?.id,modules?'security':undefined);assert.equal(options.analyticsPayload?.ref?.id,modules?'analytics':undefined);return structuredClone(generated);};
 let handler;
 const ctx={structuredClone,securityReportStore:async()=>({save:async(id,kind,report)=>securitySaved.push({id,kind,report:structuredClone(report)})}),loaded,snapshot:JSON.stringify(site),exportRunning:false,lastExport:'old',lastExportInfo:{old:true},join,mainWindow:null,folderTemplates:{runtimeProfile:async r=>{assert.equal(r,templateRef);return propertyRuntime;}},moduleLibrary:()=>'/modules',confirmBuild:async()=>!cancel,boundPublicationSite:async project=>structuredClone(project.site),history:{record:()=>assert.fail('unexpected history mutation')},lifecycle:{report:()=>{}},resolveBuildAssistant:async()=>modules?{root:'/modules/assistant'}:null,resolveAnalytics:async()=>modules?{ref:{id:'analytics'}}:null,resolveSecurity:async()=>modules?{ref:{id:'security'}}:null,resolveUniversal:async()=>modules?[{ref}]:[],serverManager:{snapshot:()=>({busy:false})},propertyStore:{connected:false},switchCore:{verifyActiveTemplateSource:async()=>{calls.push('source');return {templateOwnsLock:false,templateRef};},templateDependencyRefreshRequired:async()=>false,recordTemplateDependencyRefresh:async()=>{}},storage:{prepareSavedProjectMedia:async()=>{calls.push('media');}},persistActiveProject:async()=>{calls.push('save');},showConfirmation:async()=>({response:cancel?0:1}),universalReports:async()=>({save:async()=>{calls.push('report');if(reportError)throw Error('report failed');}}),workspace:{recordPublication:async(root,entry)=>{calls.push('history');assert.equal(entry.outcome,'completed');if(historyError)throw Error('history failed');}},state:()=>({ready:true}),handleAuthorized:(name,fn)=>{assert.equal(name,'cbpm:export');handler=fn;},withAuthorization:fn=>fn,loadCore:async name=>{
  switch(name){case './core/security-report-context.mjs':return securityContext;case './core/hybrid-module-contract.mjs':return {assertHybridDeploymentReady};case './core/website-generator.mjs':return {inspectProjectDependencies:async()=>{if(invalidLock)throw Error('Ubetrodd avhengighet');return {locked:true,...(repairLock?{incomplete:['node_modules/astro/node_modules/sharp']}:{})};},installProjectDependencies:async options=>{assert.equal(options.repairGeneratedLock,repairLock);calls.push('install');}};case './core/publish-workspace.mjs':return {generatePublishWebsite:build};case 'node:fs/promises':return {stat:async()=>{if(missingAstro)throw Error('missing');}};default:throw Error('Unexpected module '+name);}
 }};
 runInNewContext(handlerSource,ctx,{filename:'main.cjs:cbpm:export'});
 assert.equal(typeof handler,'function');return {handler,ctx,calls,generated,securitySaved};
}
test('Actual export IPC returns completed results with Smart Assistant and module metadata',async()=>{const {handler,ctx,calls,generated}=fixture();const result=await handler();assert.equal(result.publishPath,generated.publishPath);assert.equal(result.project.ready,true);assert.equal(result.warnings.join('|'),'existing warning');assert.equal(ctx.lastExport,generated.publishPath);assert.equal(ctx.lastExportInfo.inputDigest,'input');assert.equal(ctx.lastExportInfo.universalRefs[0].version,'2.1.2');assert.equal(ctx.lastExportInfo.analyticsFurniture,true);assert.equal(ctx.lastExportInfo.securityRef.id,'security');assert.equal(ctx.exportRunning,false);assert.deepEqual(calls,['source','media','approval','build','report','history']);});
test('Actual export IPC succeeds without optional modules',async()=>{const {handler,ctx,calls}=fixture({modules:false});const result=await handler('public_html');assert.equal(result.project.ready,true);assert.equal(ctx.lastExportInfo.universalRefs.length,0);assert.equal(ctx.lastExportInfo.securityRef,null);assert.equal(ctx.exportRunning,false);assert.deepEqual(calls,['source','media','approval','build','history']);});
test('Post-build report/history errors become warnings, not export failures',async()=>{const {handler,ctx}=fixture({reportError:true,historyError:true});const result=await handler();assert.equal(result.warnings.length,3);assert.match(result.warnings[1],/Modulrapporten/);assert.match(result.warnings[2],/history failed/);assert.equal(ctx.exportRunning,false);assert.equal(ctx.lastExport,result.publishPath);});
test('Build errors do not leave completed state or a locked export',async()=>{const {handler,ctx,calls}=fixture({buildError:true});await assert.rejects(handler(),/build failed/);assert.equal(ctx.lastExport,null);assert.equal(ctx.lastExportInfo,null);assert.equal(ctx.exportRunning,false);assert.deepEqual(calls,['source','media','approval','build']);});
test('Dependency preparation precedes code approval; rejected approval never builds',async()=>{const a=fixture({missingAstro:true,cancel:true});await assert.rejects(a.handler(),/eksplisitt godkjenning/);assert.equal(a.ctx.exportRunning,false);assert.deepEqual(a.calls,['source','install','source','media','approval']);const b=fixture({missingAstro:true});assert.equal((await b.handler()).project.ready,true);assert.equal(b.ctx.exportRunning,false);assert.deepEqual(b.calls,['source','install','source','media','approval','build','report','history']);});

test('Incomplete lock is repaired before approval; rejection never executes build; invalid lock fails closed',async()=>{const a=fixture({repairLock:true,cancel:true});await assert.rejects(a.handler(),/eksplisitt godkjenning/);assert.deepEqual(a.calls,['source','install','source','media','approval']);const b=fixture({repairLock:true});assert.equal((await b.handler()).project.ready,true);assert.deepEqual(b.calls,['source','install','source','media','approval','build','report','history']);const c=fixture({invalidLock:true});await assert.rejects(c.handler(),/Ubetrodd/);assert.deepEqual(c.calls,['source']);});

test('Native website export with historical own-property flags has no legacy XML deletion warning',async()=>{const {handler,ctx,calls}=fixture();ctx.loaded.site.propertyDrafts={publicationManaged:true,items:[]};ctx.snapshot=JSON.stringify(ctx.loaded.site);const result=await handler();assert.equal(result.warnings.join('|'),'existing warning');assert.ok(calls.includes('media'));});

test('WP05: real export IPC stores preliminary audit then final receipt only after successful generation',async()=>{
 const f=fixture({securityAudit:true});await f.handler();
 assert.deepEqual(f.securitySaved.map(x=>x.report.reportContext.stage),['audit_complete','export_complete']);
 assert.equal(f.securitySaved[0].report.reportContext.publication,null);
 assert.equal(f.securitySaved[1].report.reportContext.publication.manifestSha256,'c'.repeat(64));
 assert.equal(f.securitySaved[1].id,'project');
 const bad=fixture({securityAudit:true,blockedAudit:true});await assert.rejects(bad.handler(),/blocked audit/);
 assert.ok(bad.securitySaved.every(x=>x.report.reportContext.stage==='blocked'&&x.report.reportContext.publication===null));
 const failure=fixture({securityAudit:true,buildError:true});await assert.rejects(failure.handler(),/build failed/);
 assert.equal(failure.securitySaved.at(-1).report.reportContext.stage,'export_failed');
 assert.equal(failure.securitySaved.at(-1).report.reportContext.publication,null);
});
