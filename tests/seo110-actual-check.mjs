// Offline native rendering + actual template PHP staging and signed module pipeline.
// Usage: node tests/contact-analytics-v1.0.187-actual-check.mjs <directory containing MAL-12 v1.0.63, Analytics v1.5.7, Security v1.8.0 and SEO v0.4.0 ZIPs>
// Requires unzip, Python 3, Node; maplibre placeholders are test-only, not deployable output.
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,writeFile,rm,readdir,cp,lstat,realpath,rename,unlink,rmdir} from 'node:fs/promises';
import {join,basename} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {runInNewContext} from 'node:vm';
import {createHash,generateKeyPairSync,sign} from 'node:crypto';
import {inspectModuleZip,moduleReference,selectWebsiteModule} from '../designer/core/module-library.mjs';
import {approvePublisher,signatureMessage} from '../designer/core/universal-module-contract.mjs';
import {approveBackendVersion} from '../designer/core/universal-backend.mjs';
import {importModule,changeHybridModule,changeUniversalModule,configureUniversalModule,resolveBuildAssistant} from '../designer/core/module-management.mjs';
import {resolveUniversalModules} from '../designer/core/universal-publication.mjs';
import {resolveAnalyticsPayload,withAnalyticsReleaseTrust,assertAnalyticsArchives} from '../designer/core/analytics-publication.mjs';
import {resolveSecurityPayload,SECURITY_STRUCTURE_METADATA} from '../designer/core/security-publication.mjs';
import {prepareLegacyBuild} from '../designer/core/legacy-publication-adapters.mjs';
import {createPublishWorkspace,restorePublishWorkspace} from '../designer/core/publish-workspace.mjs';
import {websitePlan} from '../designer/core/server-publication.mjs';
import {createPublicationStages} from '../designer/core/publication-stages.mjs';
import {runModulePublicationPipeline} from '../designer/core/module-publication-pipeline.mjs';
import {zipFiles,verifyManualZips,verifyPublicationManifest,verifyPublicationRoutes} from '../designer/core/website-generator.mjs';
import {verifyFinalPublicationLayout,expectedPropertyShells} from '../designer/core/publication-layout-integrity.mjs';
import {verifyPublicationAssetVersions} from '../designer/core/publication-asset-versions.mjs';
import {writeZip} from '../designer/core/project-archive.mjs';
import {preparePrivateImportArchive,stripFurnitureWebsiteData,stripRentalWebsiteData} from '../designer/core/import-storage-runtime.mjs';
import {bindProjectRenderer} from '../designer/core/reviewed-renderer.mjs';
import {validateTemplateDescriptor} from '../designer/core/template-contract.mjs';
import {withTemplateRenderer} from '../designer/core/renderer-runtime.mjs';
import {bridgeReply} from '../designer/core/template-renderer-sandbox.mjs';
import {staticRoutes} from '../designer/engines/cbpm-astro-v1/lib/site-project.mjs';
const input=process.argv[2];assert.ok(input);const names=await readdir(input),find=prefix=>{const n=names.find(n=>n.startsWith(prefix)&&n.endsWith('.zip'));assert.ok(n,prefix);return join(input,n);};
const base=await mkdtemp(join(tmpdir(),'w170-all-')),root=join(base,'mal'),libraryRoot=join(base,'Modules');await mkdir(root);await mkdir(libraryRoot);
const sha=b=>createHash('sha256').update(b).digest('hex');
try{
 execFileSync('unzip',['-q',find('WSET-MAL-12-Mediterranean-Essence-v1.0.64-'),'-d',root]);
 const descriptor=validateTemplateDescriptor(JSON.parse(await readFile(join(root,'project/template.json'))));let site=JSON.parse(await readFile(join(root,'project/website.json')));
 site.contactForm={...site.contactForm,mode:'smtp',privacyUrl:'https://example.invalid/privacy'};site.brand={...site.brand,email:'test@example.invalid'};site.smartAssistant={...site.smartAssistant,enabled:false};site.websiteAnalytics={enabled:true,realEstate:true,assistant:false,conversion:true,furniture:true};site.websiteSecurity={enabled:true};
 const selected={};
 for(const prefix of ['Website-Analytics-v1.5.7-','Website-Security-Production-Protection-v1.8.0-']){
  const archive=find(prefix),info=inspectModuleZip(await readFile(archive));if(info.publisher)await approvePublisher(libraryRoot,info.publisher,info.id);const mod=await importModule({libraryRoot,archive}),ref=moduleReference(mod);if(info.publisher)await approveBackendVersion(libraryRoot,ref,mod.files,info.id==='website-security-production-protection'?'local-runtime':undefined);
  await changeHybridModule({libraryRoot,input:{id:info.id,action:'select',ref}});selected[info.id]=mod;console.log('Approved:',info.id,info.version);
 }
 const id='website-seo-search-visibility',fixture=find('Website-SEO-Search-Visibility-v1.1.0-Compact-');
 const info=inspectModuleZip(await readFile(fixture));await approvePublisher(libraryRoot,info.publisher,id);const seo=await importModule({libraryRoot,archive:fixture});await approveBackendVersion(libraryRoot,moduleReference(seo),seo.files);await changeUniversalModule({libraryRoot,input:{id,action:'select',ref:moduleReference(seo)}});site=await configureUniversalModule({libraryRoot,site,input:{id,enabled:true,settings:{origin:'https://cbpms.alwaysdata.net',mode:'production',crawlers:'[{"agent":"GPTBot","allow":false}]'}}});
 await writeFile(join(root,'project/website.json'),JSON.stringify(site,null,2)+'\n');
 const moduleRoot='';
 const native=async n=>import(pathToFileURL(join(root,'src/lib',n)).href),{renderDynamicSite}=await native('dynamic-site.mjs'),{renderSiteDocument}=await native('site-document.mjs'),{staticRoutes:nativeRoutes}=await native('site-project.mjs');
 execFileSync(process.execPath,['scripts/prepare-modules.mjs'],{cwd:root,env:{...process.env,WSET_ASSISTANT_MODULE_ROOT:moduleRoot},stdio:'pipe'});
 const dist=join(root,'dist');await cp(join(root,'public'),dist,{recursive:true});for(const route of nativeRoutes(site)){const folder=join(dist,route.slug);await mkdir(folder,{recursive:true});await writeFile(join(folder,'index.html'),renderSiteDocument({site,locale:route.locale,page:route.page,rendered:renderDynamicSite({site,locale:route.locale,page:route.page}),preview:false}));}
 await writeFile(join(dist,'index.html'),`<meta http-equiv="refresh" content="0;url=/${site.defaultLanguage}/">`);
 const maplibre=join(root,'node_modules/maplibre-gl/dist');await mkdir(maplibre,{recursive:true});for(const ext of ['css','js'])await writeFile(join(maplibre,'maplibre-gl.'+ext),'/* Test-only placeholder: map renderer not exercised. */');
 const stage=n=>execFileSync(process.execPath,['scripts/'+n+'.mjs'],{cwd:root,env:{...process.env,WSET_WEB_ROOT:'www',WSET_ASSISTANT_MODULE_ROOT:moduleRoot},stdio:'pipe'});
 for(const n of ['stage-contact-backend','stage-property-backend','package-manual-site']){stage(n);console.log('Staged:',n);}
 await bindProjectRenderer(root,descriptor,{executor:script=>JSON.parse(runInNewContext(script,{__wsetBridge:bridgeReply},{timeout:5000}))});
 await withAnalyticsReleaseTrust(libraryRoot,()=>withTemplateRenderer(descriptor,async()=>{
 const analyticsPayload=await resolveAnalyticsPayload(libraryRoot,site),securityPayload=await resolveSecurityPayload(libraryRoot,site),universalPayloads=await resolveUniversalModules(libraryRoot,site),legacy=await prepareLegacyBuild({site,folder:root,expectedTemplate:descriptor,moduleRoot,assistantLibraryRoot:libraryRoot});
 const archive=await readFile(join(root,'exports/01-WWW.zip')),rawPrivate=await readFile(join(root,'exports/02-UTENFOR-WWW.zip')),manifest=JSON.parse(await readFile(join(root,'exports/CBPM-publication-manifest.json'))),prepared=stripRentalWebsiteData(stripFurnitureWebsiteData(preparePrivateImportArchive(zipFiles(rawPrivate)))),privateArchive=writeZip([...prepared].map(([name,bytes])=>({name,bytes})),{privateFiles:true});
 verifyManualZips(archive,privateArchive,site);verifyPublicationManifest(zipFiles(archive),manifest);const routes=staticRoutes(site);verifyFinalPublicationLayout(zipFiles(archive),routes,{furnitureDynamic:false,propertyShells:expectedPropertyShells(site)});
 const stages=createPublicationStages({site,expectedTemplate:descriptor,projectId:'fixture',...legacy,analyticsPayload,securityPayload,universalPayloads,zipFiles,tell:(s,m)=>console.log(s,m)}).map(s=>({...s,run:async state=>{const r=await s.run(state);console.log('PASS',s.phase,s.id);return r;}}));

 const result=await runModulePublicationPipeline({archive,privateArchive,manifest,universalReports:[]},stages,{validate:n=>{verifyManualZips(n.archive,n.privateArchive,site);verifyPublicationManifest(zipFiles(n.archive),n.manifest,zipFiles(n.privateArchive));}});
 const pub=zipFiles(result.archive),priv=zipFiles(result.privateArchive);assert.ok(pub.has('api/furniture/search.php'));assert.ok(pub.has('sitemap-dynamic-furniture.php'));assert.match(pub.get('sitemap.xml').toString(),/sitemap-dynamic-furniture/);assert.ok([...pub].filter(([n])=>n.endsWith('/pakke.php')).every(([,b])=>b.toString().includes('wsetFurnSearchHead')));const contact=pub.get('api/contact.php').toString();assert.match(contact,/if \(!\$mail->send\(\)\) cbpm_reply\(502\);\s+try\{/);assert.equal(contact.split('$mail->send()').length,2);assert.match(contact,/waConversionSubmission/);assert.match(pub.get('assets/js/site.js').toString(),/__Host-wset-wa-conversion=yes/);await writeFile(join(base,'contact-lint.php'),contact);execFileSync('php',['-l',join(base,'contact-lint.php')]);console.log('PASS SMTP conversion and PHP syntax');assert.ok(priv.has(SECURITY_STRUCTURE_METADATA));assert.ok(pub.has('robots.txt'));assert.ok(pub.has('sitemap.xml'));assert.ok(pub.has('sitemap-pages.xml'));assert.ok(pub.has('sitemap-dynamic-properties.php'));assert.match(pub.get('no/index.html').toString(),/content="index,follow"/);assert.match(pub.get('no/booking-bestilling/index.html').toString(),/noindex/);assert.ok(result.universalReports.some(r=>r.phase==='finalizeWebsite'));assert.ok(priv.has('app/wset-modules/'+id+'/publication.json'));assert.ok(priv.has('app/wset-modules/'+id+'/providers.json'));assert.ok(priv.has('app/wset-modules/'+id+'/properties.php'));assert.match(pub.get('robots.txt').toString(),/User-agent: GPTBot/);assert.ok(![...pub.keys()].some(n=>n.endsWith('/providers.json')||n.endsWith('/publication.json')));console.log('SEO records:',JSON.stringify(result.universalReports.find(r=>r.phase==='finalizeWebsite').records)); assert.ok(!pub.has('wset-structured-webroot-v1.json'));assertAnalyticsArchives(pub,priv,{enabled:true,required:true,version:'1.5.7'});verifyPublicationRoutes(pub,site,{structure:false,furnitureDynamic:true});verifyFinalPublicationLayout(pub,routes,{propertyShells:expectedPropertyShells(site)});console.log('Verified asset references:',verifyPublicationAssetVersions(pub));console.log('PASS final SEO + Analytics + Security archive:',pub.size,'public entries;',priv.size,'private entries; raw input digest',sha(archive));
 assert.match(pub.get("no/index.html").toString(), /application\/ld\+json/);assert.match(pub.get("no/index.html").toString(), /property="og:title"/);assert.match(pub.get("robots.txt").toString(), /User-agent: GPTBot\nDisallow: \//);assert.match(pub.get("robots.txt").toString(), /User-agent: OAI-SearchBot\nAllow: \//);console.log("PASS static metadata and crawler choices");
 const zipPath=join(base,'protected-public.zip'),privateZipPath=join(base,'protected-private.zip');await writeFile(zipPath,result.archive);await writeFile(privateZipPath,result.privateArchive);

 const generated={zipPath,privateZipPath,webRoot:'www'},digests=[sha(result.archive),sha(result.privateArchive)];
 const publish=await createPublishWorkspace({root,generated,site,projectId:'fixture',expectedDigests:digests});assert.deepEqual(await readFile(join(publish.publishPath,SECURITY_STRUCTURE_METADATA)),priv.get(SECURITY_STRUCTURE_METADATA));
 await restorePublishWorkspace({root,backupName:basename(publish.backupPath),projectId:'fixture'});assert.deepEqual(await readFile(join(publish.publishPath,SECURITY_STRUCTURE_METADATA)),priv.get(SECURITY_STRUCTURE_METADATA));
 const transfer=await websitePlan({publicZip:zipPath,privateZip:privateZipPath,digests,accountRoot:'/account',webRoot:'www'});assert.ok(transfer.rows.every(row=>!row.dest.endsWith('wset-structured-webroot-v1.json')&&!row.dest.endsWith('publication-manifest.json')));console.log('PASS Publish/Backup/restore and server transfer plan:',transfer.rows.length,'rows');
 // Simulated SFTP of the actual generated archives, using the actual approved module library.
 const {ensurePublicationOwnership}=await import('../designer/core/ownership-recovery.mjs');
 const {executeModuleDeployment}=await import('../designer/core/module-deployment.mjs');
 const {deploymentContext}=await import('../designer/core/module-deployment.mjs');
 const {posix,dirname,relative}=await import('node:path');
 const remote=join(base,'remote'),rp=p=>join(remote,p);await mkdir(rp('/account/www'),{recursive:true});
 for(const r of transfer.rows){if(r.type==='directory')await mkdir(rp(r.dest),{recursive:true});else{await mkdir(dirname(rp(r.dest)),{recursive:true});await writeFile(rp(r.dest),r.bytes);}}
 let writes=0,streamed=0;const session={lstat:async p=>{try{const v=await lstat(rp(p));return {type:v.isDirectory()?'directory':v.isFile()?'file':'link',size:v.size};}catch(e){if(e.code==='ENOENT')return null;throw e;}},realpath:async p=>'/'+relative(remote,await realpath(rp(p))),list:p=>readdir(rp(p)),mkdir:p=>mkdir(rp(p)),rmdir:p=>rmdir(rp(p)),unlink:p=>unlink(rp(p)),rename:(a,b)=>rename(rp(a),rp(b)),upload:async(a,b,progress)=>{writes++;const bytes=await readFile(a);await writeFile(rp(b),bytes,{flag:'wx'});progress(bytes.length);},download:async(a,b,progress)=>{const bytes=await readFile(rp(a));await writeFile(b,bytes,{flag:'wx'});progress(bytes.length);}};
 if(process.env.WSET_TEST_STREAM_HASH==='1')session.hashFile=async(p,limit)=>{const bytes=await readFile(rp(p));assert.ok(bytes.length<=limit);streamed++;return {size:bytes.length,sha256:sha(bytes)};};
 const profile={id:'fixture',host:'example.test',port:22,protocol:'sftp',username:'fixture'},target={session,profile,account:'/account',web:'/account/www',owner:'fixture',journalDir:join(base,'journal')};
 const opts={...target,root,confirm:async()=>true};
 assert.equal((await ensurePublicationOwnership(opts)).recovered,true);assert.equal(writes,1);
 const ownership=JSON.parse(await readFile(rp('/account/.wset-publication-ownership.json')));assert.equal(ownership.owner,'fixture');assert.equal(Object.keys(ownership.files).length,transfer.rows.filter(r=>r.type==='file'&&r.policy==='replace'&&(r.dest.startsWith('/account/www/')||r.dest.startsWith('/account/app/')||r.dest.startsWith('/account/vendor/'))).length);
 const context=await deploymentContext({libraryRoot,project:{projectId:'fixture',root,site},input:{id,projectId:'fixture',ref:moduleReference(seo)}});
 const check=await executeModuleDeployment({...target,context,operation:'verify',recoveryOptions:{root},confirm:async()=>true});assert.equal(check.verified,true);assert.equal(writes,1);
 console.log('PASS actual MAL-12 + SEO/Analytics/Security backup -> ownership recovered, SEO verified, only one manifest uploaded:',Object.keys(ownership.files).length,'files');if(process.env.WSET_TEST_STREAM_HASH==='1'){assert.ok(streamed>=Object.keys(ownership.files).length*2);console.log('Streaming hash capability exercised:',streamed,'checks');}

 }));
}finally{await rm(base,{recursive:true,force:true});}
