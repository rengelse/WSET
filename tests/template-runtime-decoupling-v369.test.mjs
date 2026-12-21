import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,createHash} from 'node:crypto';
import {mkdtemp,mkdir,readFile,writeFile,rm} from 'node:fs/promises';
import {join,basename,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {OfflineLicenseSync} from '../designer/core/ulm-sdk/offline-sync.mjs';
import {publicString,signed} from '../designer/core/ulm-sdk/protocol.mjs';
import {createFolderTemplateLibrary} from '../designer/core/folder-template-library.mjs';
import {licensedLibrary,syncTemplates} from '../designer/core/licensed-template-delivery.mjs';
import {readSafeProjectZipEntries,writeZip} from '../designer/core/project-archive.mjs';
import {assertPropertyPublicationRuntime,isNativePropertyRuntime,preparePublicImportRuntime} from '../designer/core/import-storage-runtime.mjs';
import {runtimeReference,resolveBackupPropertyRuntime,organizePropertyRuntimeReferences,assertRuntimeTemplate} from '../designer/core/template-property-runtime.mjs';
import {patchEstatePublicationRenderer} from '../designer/core/analytics-publication.mjs';
import {rewriteCentralConsentReference} from '../designer/core/analytics-central-consent.mjs';
import {addPropertyGateway} from '../designer/core/property-service-publication.mjs';
import {createPublishWorkspace,restorePublishWorkspace} from '../designer/core/publish-workspace.mjs';
import {WEBSITE_PRIVATE_IMPORT_DIRS} from '../designer/core/import-storage-layout.mjs';
import {archiveDigests,websitePlan} from '../designer/core/server-publication.mjs';
const archive=process.env.WSET_TEST_NATIVE_TEMPLATE_ZIP;
const sha=b=>createHash('sha256').update(b).digest('hex');
const files=['catalogue.php','json-catalogue.php','listing.php','image.php','media-url.php','homepage.php','property-developments.php','property-map-data.php','property-ui-locales.php'];
const stub=Buffer.from("<?php\ndeclare(strict_types=1);\nhttp_response_code(410);\nheader('Content-Type: application/json');\necho json_encode(['error'=>'LEGACY_PROPERTY_ADMIN_RETIRED']);\n");
const path='api/property/listing.php',local='app/properties/property-localization.php';
const key=generateKeyPairSync('ed25519'),device=generateKeyPairSync('ed25519');
const program='wset',id='property.mediterranean-essence';
function row(bytes,version,signer=key.privateKey){const manifest={program,template:id,version,sha256:sha(bytes),size:bytes.length};return {...manifest,manifest,signature:signed(signer,'ULM template package v1',manifest)};}
const ref=r=>({id:r.template,version:r.version,digest:r.sha256});
function runtime(nameList){
 const f=new Map(nameList.map(x=>[x.name,x.bytes])),pub=new Map(files.map(n=>['api/property/'+n,f.get('server/property/runtime/'+n)]));
 pub.set('api/property/cbpm-admin.php',stub);
 return {pub,priv:new Map([[local,f.get('server/property/runtime/property-localization.php')]])};
}
function mutate(original,version){
 const entries=readSafeProjectZipEntries(original);
 for(const f of entries){
  if(f.name==='project/template.json'){const j=JSON.parse(f.bytes);j.templateVersion=version;f.bytes=Buffer.from(JSON.stringify(j));}
  if(f.name==='package.json'){const j=JSON.parse(f.bytes);j.version=version;f.bytes=Buffer.from(JSON.stringify(j));}
  if(f.name==='wset-project.json'){const j=JSON.parse(f.bytes);j.template.templateVersion=version;f.bytes=Buffer.from(JSON.stringify(j));}
  // Valid PHP comments immediately after opening tag, deliberately changed in
  // three PHP files to exercise the actual runtime compatibility failure.
  if(['listing.php','json-catalogue.php','property-localization.php'].some(n=>f.name==='server/property/runtime/'+n))f.bytes=Buffer.from(f.bytes.toString().replace('<?php','<?php /* regression fixture '+version+' */'));
 }
 return writeZip(entries);
}
function verifier(allowed){
 return new OfflineLicenseSync({cache:{read:async()=>({claims:{program,templates:allowed()}}),applyRenewal(){}},identity:device.privateKey,signingKey:publicString(key.publicKey),baseURL:'https://example.invalid',fetcher:()=>{throw Error('Proof verification must be offline');}});
}
test('proof is verified offline with existing ULM signature, scope, size and digest; forged proof rejected',async()=>{
 let assigned=[id];const v=verifier(()=>assigned),r=row(Buffer.alloc(100),'1.0.111');
 assert.deepEqual(await v.verifyTemplateProof(r),r.manifest);
 for(const invalid of [{...r,signature:'x'}, {...r,size:101},{...r,version:'1.0.112'}, {...r,sha256:'a'.repeat(64)},row(Buffer.alloc(100),'1.0.111',device.privateKey)])await assert.rejects(v.verifyTemplateProof(invalid),/Ugyldig signert malpakke/);
 assigned=[];await assert.rejects(v.verifyTemplateProof(r),/Ugyldig signert malpakke/);
});
test('one WSET accepts multiple real signed archive versions, refuses mixed runtime, preserves legacy, syncs installed proof and revalidates on reopen',{skip:!archive},async t=>{
 const base=await mkdtemp(join(tmpdir(),'wset369-'));t.after(()=>rm(base,{recursive:true,force:true}));
 const dir=join(base,'templates');await mkdir(dir);
 const raw=createFolderTemplateLibrary({getRoot:()=>dir,scratchRoot:join(base,'scratch')});
 let allowed=[id];const v=verifier(()=>allowed),lib=licensedLibrary(raw,()=>allowed,{verifyTemplateProof:r=>v.verifyTemplateProof(r)});
 const original=await readFile(archive),current=JSON.parse(readSafeProjectZipEntries(original).find(f=>f.name==='project/template.json').bytes).templateVersion;
 const archives=[original,mutate(original,'1.0.111'),mutate(original,'1.0.112')],rows=archives.map((b,i)=>row(b,[current,'1.0.111','1.0.112'][i]));
 // Existing installation can acquire the signature without a download.
 const pre=join(base,'existing.zip');await writeFile(pre,original);await raw.import(pre);assert.equal(runtimeReference(await lib.runtimeProfile(ref(rows[0]))).trust,'local');
 let downloads=0;
 const results=await syncTemplates({library:raw,runtime:{templateCatalog:async()=>{for(const r of rows)await v.verifyTemplateProof(r);return rows;},downloadTemplate:async r=>{downloads++;await v.verifyTemplateProof(r);return archives[rows.indexOf(r)];}},allowed,stillAllowed:()=>true,scratchRoot:join(base,'delivery')});
 assert.equal(downloads,2);assert.deepEqual(results.map(r=>r.status),['installed','installed','installed']);
 const reopened=licensedLibrary(createFolderTemplateLibrary({getRoot:()=>dir,scratchRoot:join(base,'scratch')}),()=>allowed,{verifyTemplateProof:r=>v.verifyTemplateProof(r)});
 const profiles=[],runtimes=[];
 for(let i=0;i<rows.length;i++){
  const profile=await reopened.runtimeProfile(ref(rows[i]));profiles.push(profile);assert.deepEqual(runtimeReference(profile),ref(rows[i]));
  const entries=readSafeProjectZipEntries(archives[i]);const r=runtime(entries);runtimes.push(r);
  assert.equal(assertPropertyPublicationRuntime(r.pub,r.priv,{propertyRuntime:profile,allowHostTransforms:false}),'native');
  assert.equal(isNativePropertyRuntime(r.pub,{propertyRuntime:profile}),true);
  assert.deepEqual(preparePublicImportRuntime(r.pub,{propertyRuntime:profile}),r.pub);
  for(const organized of [false,true])for(const conversion of [false,true])for(const ai of [false,true])for(const central of [false,true]){
   const rawPub=new Map([...r.pub].map(([n,b])=>[n,organized?Buffer.from(organizePropertyRuntimeReferences(b.toString())):b]));
   assert.equal(assertPropertyPublicationRuntime(rawPub,r.priv,{propertyRuntime:profile,allowHostTransforms:false}),'native');
   rawPub.set(path,Buffer.from(patchEstatePublicationRenderer(rawPub.get(path).toString(),{conversion,ai})));
   if(central)for(const [n,b] of rawPub)rawPub.set(n,Buffer.from(rewriteCentralConsentReference(b.toString())));
   assert.equal(assertPropertyPublicationRuntime(rawPub,r.priv,{propertyRuntime:profile}),'native');
   assert.throws(()=>assertPropertyPublicationRuntime(rawPub,r.priv,{propertyRuntime:profile,allowHostTransforms:false}),/blandet/);
  }
  const missing=new Map(r.pub);missing.delete('api/property/cbpm-admin.php');assert.throws(()=>assertPropertyPublicationRuntime(missing,r.priv,{propertyRuntime:profile}),/mangler/);
  const altered=new Map(r.pub);altered.set(path,Buffer.concat([r.pub.get(path),Buffer.from('tampered')]));assert.throws(()=>preparePublicImportRuntime(altered,{propertyRuntime:profile}),/blandet/);
  if(i){assert.throws(()=>assertPropertyPublicationRuntime(r.pub,r.priv),/Kontroller at riktig malpakke/);const mixed=new Map(r.pub);mixed.set(path,runtimes[0].pub.get(path));assert.throws(()=>assertPropertyPublicationRuntime(mixed,r.priv,{propertyRuntime:profile}),/blandet/);assert.throws(()=>assertPropertyPublicationRuntime(r.pub,runtimes[0].priv,{propertyRuntime:profile}),/property-localization/);}
 }
 assert.throws(()=>assertPropertyPublicationRuntime(runtimes[0].pub,runtimes[0].priv,{propertyRuntime:{}}),/Ugyldig signert/);
 assert.throws(()=>assertRuntimeTemplate(profiles[1],{id,templateVersion:'1.0.112'}),/annen malversjon/);
 assert.equal(await resolveBackupPropertyRuntime({templateRuntime:ref(rows[2])},r=>reopened.runtimeProfile(r)) instanceof Object,true);
 await assert.rejects(resolveBackupPropertyRuntime({templateRuntime:ref(rows[2])},()=>profiles[1]),/Synkroniser/);
 // Validate through the actual local publication, backup and direct server plan.
 const root=join(base,'project');await mkdir(join(root,'project'),{recursive:true});await writeFile(join(root,'project','website.json'),'{}');const r=runtimes[2],pub=new Map(r.pub),priv=new Map(r.priv);
 pub.set('index.html',Buffer.from('<html>fixture</html>'));pub.set('assets/css/styles.css',Buffer.from('/* fixture */'));pub.set('assets/js/site.js',Buffer.from('/* fixture */'));pub.set('assets/images/hero.webp',Buffer.from('fixture'));
 for(const n of WEBSITE_PRIVATE_IMPORT_DIRS)priv.set(n,Buffer.alloc(0));
 const gateway=addPropertyGateway(pub,{files:Object.fromEntries([...pub].map(([n,b])=>[n,sha(b)]))});gateway.files.set('cbpm-publication-manifest.json',Buffer.from(JSON.stringify(gateway.manifest)));const zipPath=join(root,'pub.zip'),privateZipPath=join(root,'priv.zip');
 await writeFile(zipPath,writeZip([...gateway.files].map(([name,bytes])=>({name,bytes}))));await writeFile(privateZipPath,writeZip([...priv].map(([name,bytes])=>({name,bytes})),{privateFiles:true}));
 const site={smartAssistant:{enabled:false},sitePages:[{id:'properties',enabled:false}],languages:[]},generated={zipPath,privateZipPath,webRoot:'www'};
 const published=await createPublishWorkspace({root,generated,site,projectId:'test',propertyRuntime:profiles[2]});
 const meta=JSON.parse(await readFile(published.backupPath+'.json'));assert.deepEqual(meta.templateRuntime,ref(rows[2]));
 await assert.rejects(restorePublishWorkspace({root,backupName:basename(published.backupPath),projectId:'test'}),/Synkroniser/);
 const restored=await restorePublishWorkspace({root,backupName:basename(published.backupPath),projectId:'test',resolveTemplateRuntime:r=>reopened.runtimeProfile(r)});assert.equal(restored.webRoot,'www');
 const plan=await websitePlan({publicZip:zipPath,privateZip:privateZipPath,digests:await archiveDigests(zipPath,privateZipPath),accountRoot:'/home/test',webRoot:'www',requireNativeProperty:true,propertyRuntime:profiles[2]});assert.equal(plan.nativeProperty,true);
 // Cached signature tampering is never converted to legacy approval.
 const proofFile=join(dir,'.wset-template-proofs',rows[2].sha256+'.json');await writeFile(proofFile,JSON.stringify({...rows[2],signature:'bad'}));
 await assert.rejects(reopened.runtimeProfile(ref(rows[2])),/Ugyldig signert/);
 await writeFile(proofFile,'null');await assert.rejects(reopened.runtimeProfile(ref(rows[2])),/Ugyldig signert/);
 await writeFile(proofFile,JSON.stringify(rows[1]));await assert.rejects(reopened.runtimeProfile(ref(rows[2])),/samsvarer ikke/);
 await raw.recordTemplateProof(rows[2]);
 allowed=[];await assert.rejects(reopened.runtimeProfile(ref(rows[2])),/entydig/);
});
const localArchive=process.env.WSET_TEST_LOCAL_TEMPLATE_ZIP;
const previousLocalArchive=process.env.WSET_TEST_PREVIOUS_LOCAL_TEMPLATE_ZIP;
test('local MAL-12 v1.0.116 and future versions copied to folder: exact runtime, no ULM package sync, no signature downgrade',{skip:!localArchive},async t=>{
 const base=await mkdtemp(join(tmpdir(),'wset383-local-'));t.after(()=>rm(base,{recursive:true,force:true}));
 const dir=join(base,'templates');await mkdir(dir);
 const bytes=await readFile(localArchive),future=mutate(bytes,'1.0.999');
 const versions=['1.0.116','1.0.999'],archives=[bytes,future];
 let allowed=[id],proofCalls=0;const raw=createFolderTemplateLibrary({getRoot:()=>dir,scratchRoot:join(base,'scratch')});
 const v=verifier(()=>allowed),lib=licensedLibrary(raw,()=>allowed,{verifyTemplateProof:r=>{proofCalls++;return v.verifyTemplateProof(r);}});
 const rs=archives.map((b,i)=>row(b,versions[i]));
 for(let i=0;i<archives.length;i++)await writeFile(join(dir,'MAL-'+versions[i]+'.zip'),archives[i]);
 const profiles=[],runtimes=[];
 for(let i=0;i<archives.length;i++){
  const profile=await lib.runtimeProfile(ref(rs[i])),r=runtime(readSafeProjectZipEntries(archives[i]));
  profiles.push(profile);runtimes.push(r);
  assert.deepEqual(runtimeReference(profile),{...ref(rs[i]),trust:'local'});
  assert.equal(assertPropertyPublicationRuntime(r.pub,r.priv,{propertyRuntime:profile,allowHostTransforms:false}),'native');
  const organized=new Map([...r.pub].map(([n,b])=>[n,Buffer.from(organizePropertyRuntimeReferences(b.toString()))]));
  assert.equal(assertPropertyPublicationRuntime(organized,r.priv,{propertyRuntime:profile,allowHostTransforms:false}),'native');
  if(i===0)assert.equal(sha(organized.get(path)),'469ad8782e987e38530ae78229ac720ed772df8a7594d9f09662c1e23d612518');
  const altered=new Map(organized);altered.set(path,Buffer.concat([altered.get(path),Buffer.from('tampered')]));
  assert.throws(()=>assertPropertyPublicationRuntime(altered,r.priv,{propertyRuntime:profile}),/blandet/);
  altered.delete(path);assert.throws(()=>assertPropertyPublicationRuntime(altered,r.priv,{propertyRuntime:profile}),/mangler/);
  await assert.rejects(resolveBackupPropertyRuntime({templateRuntime:ref(rs[i])},r=>lib.runtimeProfile(r)),/opprinnelig tillit/);
  assert.deepEqual(runtimeReference(await resolveBackupPropertyRuntime({templateRuntime:runtimeReference(profile)},r=>lib.runtimeProfile(r))),runtimeReference(profile));
 }
 assert.equal(proofCalls,0);
 const mixed=new Map(runtimes[1].pub);mixed.set(path,runtimes[0].pub.get(path));
 assert.throws(()=>assertPropertyPublicationRuntime(mixed,runtimes[1].priv,{propertyRuntime:profiles[1]}),/blandet/);
 assert.throws(()=>assertPropertyPublicationRuntime(runtimes[1].pub,runtimes[0].priv,{propertyRuntime:profiles[1]}),/property-localization/);
 await raw.recordTemplateProof(rs[0]);const signedProfile=await lib.runtimeProfile(ref(rs[0]));
 assert.deepEqual(runtimeReference(signedProfile),ref(rs[0]));
 const proofFile=join(dir,'.wset-template-proofs',rs[0].sha256+'.json');
 await writeFile(proofFile,JSON.stringify({...rs[0],signature:'bad'}));await assert.rejects(lib.runtimeProfile(ref(rs[0])),/Ugyldig signert/);
 await rm(proofFile);await assert.rejects(resolveBackupPropertyRuntime({templateRuntime:runtimeReference(signedProfile)},r=>lib.runtimeProfile(r)),/opprinnelig tillit/);
 await writeFile(join(dir,'conflict.zip'),mutate(bytes,'1.0.116'));await assert.rejects(lib.runtimeProfile(ref(rs[0])),/entydig/);
 allowed=[];await assert.rejects(lib.runtimeProfile(ref(rs[1])),/entydig/);
});
test('host export-layout transform equals current MAL implementation on actual runtime sources',{skip:!process.env.WSET_TEST_NATIVE_TEMPLATE_ROOT},async()=>{
 const root=resolve(process.env.WSET_TEST_NATIVE_TEMPLATE_ROOT),{rewritePublicReferences}=await import(pathToFileURL(join(root,'scripts/organize-public-export.mjs')).href);
 for(const n of files){const text=await readFile(join(root,'server/property/runtime',n),'utf8');assert.equal(organizePropertyRuntimeReferences(text),rewritePublicReferences(text),n);}
});

for(const isLocal of [false,true])test('actual MAL PHP staging and manual ZIP builder feed the WSET generator, Publish and restore: '+(isLocal?'local 1.0.116':'unknown signed version'),{skip:!(isLocal?localArchive:archive)},async t=>{
 const {sandboxAvailable}=await import('../designer/core/template-renderer-sandbox.mjs');
 if(!sandboxAvailable()){t.skip('QuickJS runtime is not installed; full generator needs the existing renderer sandbox.');return;}
 const {readDesignerProject,persistDesignerProject}=await import('../designer/core/project-storage.mjs');
 const {generatePublishWebsite}=await import('../designer/core/publish-workspace.mjs');
 const {verifyActiveTemplateSource}=await import('../designer/core/template-switching.mjs');
 const {execFileSync}=await import('node:child_process');
 const {cp}=await import('node:fs/promises');
 const base=await mkdtemp(join(tmpdir(),'wset369-build-'));t.after(()=>rm(base,{recursive:true,force:true}));
 const libDir=join(base,'templates');await mkdir(libDir);
 const raw=createFolderTemplateLibrary({getRoot:()=>libDir,scratchRoot:join(base,'scratch')});
 const bytes=isLocal?await readFile(localArchive):mutate(await readFile(archive),'1.0.112'),r=row(bytes,isLocal?'1.0.116':'1.0.112'),v=verifier(()=>[id]);
 const lib=licensedLibrary(raw,()=>[id],{verifyTemplateProof:r=>v.verifyTemplateProof(r)});
 const z=join(base,'fixture.zip');await writeFile(z,bytes);const entry=(await raw.import(z)).entry;if(!isLocal)await raw.recordTemplateProof(r);
 const {root}=await lib.create(entry.key,join(base,'projects'),{digest:entry.digest});
 const p=await readDesignerProject(root);p.site.smartAssistant.enabled=false;
 if(p.site.websiteAnalytics)p.site.websiteAnalytics.enabled=false;
 if(p.site.websiteSecurity)p.site.websiteSecurity.enabled=false;
 for(const m of Object.values(p.site.universalModules||{}))if(m&&typeof m==='object')m.enabled=false;
 await persistDesignerProject(p);
 const current=await readDesignerProject(root),details=await verifyActiveTemplateSource({root,template:current.template,library:lib,details:true});
 const propertyRuntime=await lib.runtimeProfile(details.templateRef);
 const map=join(root,'node_modules/maplibre-gl/dist'),astro=join(root,'node_modules/astro');await mkdir(map,{recursive:true});await mkdir(join(astro,'bin'),{recursive:true});
 await writeFile(join(astro,'package.json'),JSON.stringify({bin:{astro:'./bin/astro.mjs'}}));await writeFile(join(astro,'bin/astro.mjs'),'// Offline test runner; production Astro is not invoked by this test.');
 for(const ext of ['js','css'])await writeFile(join(map,'maplibre-gl.'+ext),'/* offline fixture */');
 const run=(script,env={})=>execFileSync(process.execPath,['scripts/'+script+'.mjs'],{cwd:root,env:{...process.env,...env},stdio:'pipe'});
 const options={root,site:current.site,projectId:'actual',expectedRevision:current.revision,expectedTemplate:current.template,propertyRuntime,webRoot:'www',runner:async()=>{
  run('generate-offline-preview');await rm(join(root,'dist'),{recursive:true,force:true});await cp(join(root,'preview-offline'),join(root,'dist'),{recursive:true});await cp(join(root,'public','api'),join(root,'dist','api'),{recursive:true});
  for(const script of ['stage-contact-backend','stage-property-backend','package-manual-site'])run(script,{WSET_WEB_ROOT:'www'});
 }};
 const a=await generatePublishWebsite(options);
 const plan=await websitePlan({publicZip:a.zipPath,privateZip:a.privateZipPath,digests:a.digests,accountRoot:'/home/test',webRoot:'www',requireNativeProperty:true,propertyRuntime});
 assert.equal(plan.nativeProperty,true);
 const restored=await restorePublishWorkspace({root,backupName:basename(a.backupPath),projectId:'actual',requireNativeProperty:true,resolveTemplateRuntime:r=>lib.runtimeProfile(r)});
 assert.equal(restored.webRoot,'www');
 if(isLocal){assert.equal(runtimeReference(propertyRuntime).trust,'local');assert.equal(JSON.parse(await readFile(a.backupPath+'.json')).templateRuntime.trust,'local');}
 else assert.match(await readFile(join(restored.publishPath,'www',path),'utf8'),/regression fixture 1\.0\.112/);
});

for(const isLocal of [false,true])test('actual template prepare/commit preserves existing content: '+(isLocal?'local 1.0.115 to 1.0.116':'unknown signed version'),{skip:!(isLocal?localArchive&&previousLocalArchive:archive)},async t=>{
 const {sandboxAvailable}=await import('../designer/core/template-renderer-sandbox.mjs');
 if(!sandboxAvailable()){t.skip('QuickJS runtime is not installed; template transaction fixture needs the renderer.');return;}
 const {readDesignerProject,persistDesignerProject}=await import('../designer/core/project-storage.mjs');
 const {prepareTemplateSwitch,commitTemplateSwitch,verifyActiveTemplateSource,listTemplateBackups}=await import('../designer/core/template-switching.mjs');
 const base=await mkdtemp(join(tmpdir(),'wset369-switch-'));t.after(()=>rm(base,{recursive:true,force:true}));
 const dir=join(base,'templates');await mkdir(dir);
 const raw=createFolderTemplateLibrary({getRoot:()=>dir,scratchRoot:join(base,'scratch')});
 const v=verifier(()=>[id]),lib=licensedLibrary(raw,()=>[id],{verifyTemplateProof:r=>v.verifyTemplateProof(r)});
 const oldFile=isLocal?previousLocalArchive:archive,oldBytes=await readFile(oldFile),newBytes=isLocal?await readFile(localArchive):mutate(oldBytes,'1.0.111'),newRow=row(newBytes,isLocal?'1.0.116':'1.0.111');
 const file=join(base,'new.zip');await writeFile(file,newBytes);
 let old,targetEntry;if(isLocal){await writeFile(join(dir,'previous.zip'),oldBytes);await writeFile(join(dir,'new.zip'),newBytes);const list=(await lib.list()).items;old=list.find(r=>r.digest===sha(oldBytes));targetEntry=list.find(r=>r.digest===sha(newBytes));}else{old=(await raw.import(archive)).entry;targetEntry=(await raw.import(file)).entry;await raw.recordTemplateProof(newRow);}
 const {root}=await lib.create(old.key,join(base,'projects'),{digest:old.digest});let source=await readDesignerProject(root);
 source.site.brand.displayName='Manual existing project';source.site.propertyModules.contactAgentIds=source.site.team.slice(0,2).map(p=>p.id);
 await persistDesignerProject(source);source=await readDesignerProject(root);
 const saved=await readFile(join(root,'project/website.json')),target=await lib.mappingTarget(targetEntry.key,targetEntry.digest),staged=await lib.stagePreview(targetEntry.key,targetEntry.digest);
 let plan;try{plan=await prepareTemplateSwitch({source,target,staged,intent:'update'});}finally{await staged.dispose();}
 assert.equal(plan.report.counts.blocked,0);
 await commitTemplateSwitch({plan,journal:join(base,'journal.json'),approved:true,checkTarget:()=>lib.mappingTarget(targetEntry.key,targetEntry.digest),verifyBuild:async candidate=>{
  const profile=await lib.runtimeProfile({id:candidate.targetTemplate.id,version:candidate.targetTemplate.templateVersion,digest:plan.targetDigest});
  const folder=join(candidate.candidate,'server/property/runtime'),pub=new Map();
  for(const n of files)pub.set('api/property/'+n,await readFile(join(folder,n)));pub.set('api/property/cbpm-admin.php',stub);
  assert.equal(assertPropertyPublicationRuntime(pub,new Map([[local,await readFile(join(folder,'property-localization.php'))]]),{propertyRuntime:profile,allowHostTransforms:false}),'native');
 }});
 const updated=await readDesignerProject(root);
 assert.equal(updated.template.templateVersion,isLocal?'1.0.116':'1.0.111');assert.deepEqual(await readFile(join(root,'project/website.json')),saved);
 assert.ok((await listTemplateBackups(root)).length);
 const details=await verifyActiveTemplateSource({root,template:updated.template,library:lib,details:true});assert.deepEqual(details.templateRef,ref(newRow));
});
