import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';import {join} from 'node:path';
import vm from 'node:vm';
import {securityReportContext,bindSecurityReport,securityReportEvidence} from '../designer/core/security-report-context.mjs';
import {securityReports} from '../designer/core/security-publication.mjs';
const h=c=>c.repeat(64),moduleRef={id:'website-security-production-protection',version:'1.12.0',checksum:h('a')};
const project={site:{languages:[{code:'no'},{code:'en'},{code:'es',enabled:false}],websiteAnalytics:{enabled:true}},template:{id:'mal',templateVersion:'1.0.115'},revision:h('b')};
const receipt={digests:[h('c'),h('d')],securityManifestDigest:h('e'),inputFingerprint:{digest:h('f')}};
const context=(opts={})=>securityReportContext(project,{kind:'local',moduleRef,stage:'export_complete',exportInfo:receipt,...opts});
test('WP05: provenance uses exact recorded export hashes, module and template; no live-byte claim',()=>{
 const c=context();assert.deepEqual(c.publication,{publicSha256:h('c'),privateSha256:h('d'),manifestSha256:h('e'),inputSha256:h('f')});
 assert.deepEqual(c.languages,['no','en']);assert.equal(c.template.version,'1.0.115');assert.equal(c.module.checksum,h('a'));
 const report=bindSecurityReport({status:'ALLOW_LOCAL_SCOPE',reportContext:{fake:true}},c);
 const e=securityReportEvidence(report,context(),{kind:'local',exportInfo:receipt});
 assert.equal(e.binding,'recorded');assert.equal(e.module,'matches');assert.equal(e.exportReceipt,'matches');assert.equal(e.liveBytesVerified,false);
 const other=securityReportContext({...project,site:{...project.site,websiteAnalytics:{enabled:false}},revision:h('1')},{kind:'local',moduleRef:{...moduleRef,checksum:h('2')}});
 const changed=securityReportEvidence(report,other,{kind:'local',exportInfo:{digests:[h('0'),h('d')]}});
 assert.equal(changed.module,'changed');assert.equal(changed.revision,'changed');assert.equal(changed.settings,'changed');assert.equal(changed.exportReceipt,'changed');assert.equal(changed.analytics,'changed');
 assert.equal(securityReportEvidence(report,context(),{kind:'local'}).exportReceipt,'unknown');
 assert.equal(securityReportEvidence({status:'ALLOW_LOCAL_SCOPE'},context(),{kind:'local'}).binding,'legacy_unbound');
 assert.equal(securityReportEvidence(report,context(),{kind:'live'}).binding,'legacy_unbound');
});
test('WP05: blocked and failed attempts cannot acquire final export evidence',()=>{
 for(const stage of ['blocked','export_failed','audit_complete']){
  const c=context({stage,exportInfo:null});assert.equal(c.publication,null);
  assert.equal(securityReportEvidence(bindSecurityReport({status:'BLOCK'},c),context(),{kind:'local',exportInfo:receipt}).exportReceipt,'unknown');
 }
 const live=context({kind:'live',origin:'https://old.example.test',stage:'manual_https',exportInfo:null});
 assert.equal(securityReportEvidence(bindSecurityReport({},live),context({kind:'live',origin:'https://new.example.test'}),{kind:'live'}).origin,'changed');
});
const viewSource=await readFile(new URL('../designer/ui/security-report-view.js',import.meta.url),'utf8');
const window={cbpmDesignerUi:{translate:s=>s,formatDate:s=>s}};vm.runInNewContext(viewSource,{window});
const view=window.wsetSecurityReportView;
const findings=Array.from({length:140},(_,i)=>({severity:'medium',code:'C'+i,path:'file-'+i+'.js',message:'Diagnostic '+i,recommendation:'Fix '+i,line:i+1}));
test('WP05: complete findings, recommendations, evidence, limitations, intermediate audits and optimization data remain accessible',()=>{
 const r=bindSecurityReport({status:'ALLOW_LOCAL_SCOPE',report:{auditAfter:{findings,summary:{critical:0,high:0,medium:140,low:0,info:0},checks:{api_runtime:'not_verified'},limitations:['scope limit'],coverage:{pages:[{language:'es',headers:{csp:'report_only'}}]}},auditBefore:{findings:[{message:'before-only'}]}},websiteReview:{findings:[{severity:'low',path:'review-only',message:'review-only'}]},assetOptimization:{optimized:8,beforeBytes:100,afterBytes:90}},context());
 const full=view.detail(r),sum=view.summary('local',r,securityReportEvidence(r,context(),{kind:'local',exportInfo:receipt}));
 for(const val of ['file-139.js','Fix 139','review-only','before-only','scope limit','report_only',h('e'),'assetOptimization'])assert.ok(full.includes(val),val);
 assert.match(sum,/Lokal kontroll og eksport fullført/);assert.match(sum,/Middels: 140/);assert.match(sum,/api_runtime: Ikke verifisert/);
});
test('WP05: UI distinguishes local pass, post-publication headers, activation canary, incomplete and missing reports',()=>{
 assert.match(view.summary('local',bindSecurityReport({status:'BLOCK'},context({stage:'blocked',exportInfo:null})),null),/blokkert/);
 assert.match(view.summary('local',{status:'ALLOW_LOCAL_SCOPE'},{binding:'legacy_unbound'}),/Eldre rapport/);
 assert.match(view.summary('local',null,null,{readError:true}),/kunne ikke leses/);
 const common={state:'verified',origin:'https://old.example.test',headersVerified:true,accessVerified:true};
 assert.match(view.summary('server',{...common,verificationScope:'publication-headers-and-policy-file'},null,{target:{origin:'https://new.example.test'}}),/Filisolasjon \(testmarkører\): Ikke verifisert i denne kontrollen/);
 assert.match(view.summary('server',{...common,verificationScope:'publication-headers-and-policy-file'},null,{target:{origin:'https://new.example.test'}}),/annet servermål/);
 assert.match(view.summary('server',{...common,verificationScope:'activation-canaries'},null),/Testmarkører avvist ved installasjon/);
 assert.match(view.summary('live',{report:{assessment:'REVIEW_REQUIRED',checks:{private_files:'not_verified'}}},null),/ikke full serververifisering/);
 assert.match(view.summary('live',{status:'NOT_VERIFIED'},null),/Kontroll ikke fullført/);
});
test('WP05: existing local report store is project isolated and preserves complete report plus context',async t=>{
 const root=await mkdtemp(join(tmpdir(),'security-report-v378-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const store=securityReports(join(root,'reports')),r=bindSecurityReport({report:{findings}},context());
 await store.save('A','local',r);assert.deepEqual(await store.read('A','local'),r);assert.equal(await store.read('B','local'),null);assert.equal(await store.read('A','live'),null);
 assert.equal((await store.read('A','local')).report.findings.length,140);
});
test('WP05: actual host bindings, final manifest digest, no truncation and no HTML injection',async()=>{
 const main=await readFile(new URL('../designer/main.cjs',import.meta.url),'utf8'),app=await readFile(new URL('../designer/ui/app.js',import.meta.url),'utf8'),generator=await readFile(new URL('../designer/core/website-generator.mjs',import.meta.url),'utf8');
 assert.match(main,/onSecurityReport:async result=>\{localReport=result;await saveLocalReport/);
 assert.ok(main.indexOf("saveLocalReport('export_complete',generated)")>main.indexOf('const generated=await generatePublishWebsite'));
 assert.match(main,/saveLocalReport\(localReport\?\.status==='BLOCK'\?'blocked':'export_failed'\)/);
 assert.match(generator,/securityManifestDigest:securityPlan\?createHash\('sha256'\)/);
 assert.match(app,/full.textContent=presentation.detail\(r\)/);
 assert.match(app,/node.textContent=presentation.summary/);
 assert.doesNotMatch(app,/findings\|\|\[\]\)\.slice\(0,(30|20)\)/);
});

test('WP05: report chrome translated through existing app registry; diagnostics remain literal',async()=>{
 const source=await readFile(new URL('../designer/ui/app-i18n.js',import.meta.url),'utf8');
 const document={body:{querySelectorAll:()=>[]},documentElement:{lang:'no',hasAttribute:()=>true,setAttribute(){}},createTreeWalker:()=>({nextNode:()=>null}),getElementById:()=>null,addEventListener(){}};
 const browserWindow={};vm.runInNewContext(source,{window:browserWindow,document,NodeFilter:{SHOW_TEXT:4},Intl,queueMicrotask});
 vm.runInNewContext(viewSource,{window:browserWindow});
 const i18n=browserWindow.cbpmDesignerUi,presentation=browserWindow.wsetSecurityReportView;
 for(const [code,expected,full] of [['en','Local check and export completed','Show full report'],['es','Comprobación local y exportación completadas','Mostrar informe completo'],['no','Lokal kontroll og eksport fullført','Vis full rapport']]){
  i18n.setLanguage(code);
  assert.equal(i18n.translate('Vis full rapport'),full);
  assert.match(presentation.summary('local',bindSecurityReport({status:'ALLOW_LOCAL_SCOPE'},context()),null),new RegExp(expected));
  assert.ok(presentation.detail({report:{findings:[{severity:'medium',code:'CODE',path:'literal.js',message:'Rå diagnostikk – beholdes'}]}}).includes('Rå diagnostikk – beholdes'));
 }
});
