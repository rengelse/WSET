import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,rm,cp,mkdir,writeFile,readdir} from 'node:fs/promises';
import {join,dirname,relative,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {tmpdir} from 'node:os';
import {spawn,spawnSync} from 'node:child_process';
import {createServer} from 'node:net';
import {isNativePropertyDispatcher,applyUniversalPublication,resolveUniversalModules,runUniversalHooks} from '../designer/core/universal-publication.mjs';
import {moduleAssetTags,injectModuleHead,literalMarkup} from '../designer/core/universal-website-assets.mjs';
import {markupTokens,browserAssets,assetLocation} from '../designer/core/publication-markup.mjs';
import {verifyFinalPublicationLayout,expectedPropertyShells} from '../designer/core/publication-layout-integrity.mjs';
import {versionPublicationAssets,verifyPublicationAssetVersions} from '../designer/core/publication-asset-versions.mjs';
import {inspectModuleZip,moduleReference,resolveUniversalReference} from '../designer/core/module-library.mjs';
import {approvePublisher,sha} from '../designer/core/universal-module-contract.mjs';
import {importModule,changeUniversalModule,configureUniversalModule} from '../designer/core/module-management.mjs';
import {readSafeProjectZipEntries} from '../designer/core/project-archive.mjs';
import {migrateCentralConsent} from '../designer/core/analytics-central-consent.mjs';
import {verifyPropertyPublication} from '../designer/core/website-generator.mjs';
const B=Buffer.from;
const entry=(id,loc,view)=>`<?php\ndeclare(strict_types=1);\ndefine('CBPM_MODULE','${id}');\ndefine('CBPM_LOCALE','${loc}');\ndefine('CBPM_VIEW','${view}');\nrequire dirname(__DIR__,${id==='all'?2:3}).'/api/property/listing.php';\n`;
const shell='api/property/shell/en/properties-',route='en/eiendommer/boliger-til-salgs/index.php';
const files=()=>new Map([[route,B(entry('properties','en','catalogue'))],['api/property/listing.php',B('<?php // test runtime')],['api/property/public-config.php',B('<?php return [];')],[shell+'open.php',B('<html><head></head><body>')],[shell+'close.php',B('</body></html>')]]);
test('Only the exact native PHP dispatcher is exempt from requiring an inline head',()=>{
 const f=files(),s=f.get(route).toString();assert.equal(isNativePropertyDispatcher(route,s,f),true);assert.equal(isNativePropertyDispatcher(route,s.replaceAll('\n','\r\n'),f),true);
 for(const wrong of [s.replace("'en'","'no'"),s.replace("'properties'","'all'"),s.replace('dirname(__DIR__,3)','dirname(__DIR__,2)'),s.replace("'catalogue'","'detail'"),s+'echo "unexpected";', '<?php echo "no head";'])assert.equal(isNativePropertyDispatcher(route,wrong,f),false);
 assert.equal(isNativePropertyDispatcher('en/about/index.php',s,f),false);
 for(const name of ['api/property/listing.php','api/property/public-config.php',shell+'open.php',shell+'close.php']){const bad=files();bad.delete(name);assert.throws(()=>isNativePropertyDispatcher(route,s,bad),e=>e.message.includes(name));}
});
test('Legacy development redirects must resolve to a valid target with both fragments',()=>{
 const f=files(),base='api/property/shell/en/developments-',target='en/eiendommer/nybygg/index.php';
 f.set(target,B(entry('developments','en','catalogue')));f.set(base+'open.php',B('<head></head>'));f.set(base+'close.php',B('</html>'));
 const s="<?php\ndeclare(strict_types=1);\n$target='/en/eiendommer/nybygg/';\n\nheader('Location: '.$target,true,301);\nexit;\n";
 assert.equal(isNativePropertyDispatcher('en/nybygg/index.php',s,f),true);assert.equal(isNativePropertyDispatcher('en/nybygg/index.php',s.replace('301','302'),f),false);f.delete(target);assert.throws(()=>isNativePropertyDispatcher('en/nybygg/index.php',s,f),/omdirigeringens mål/);
});
const root=process.env.WSET_TEST_PROPERTY_DISPATCHER_TEMPLATE_ROOT,archive=process.env.WSET_TEST_PRIVACY_130_ZIP;
const walk=async (dir,base=dir)=>{const out=[];for(const ent of await readdir(dir,{withFileTypes:true})){const p=join(dir,ent.name);if(ent.isDirectory())out.push(...await walk(p,base));else out.push([relative(base,p).replaceAll('\\','/'),await readFile(p)]);}return out;};
test('Actual MAL-12 staging, signed consent, all property PHP routes and strict post-insertion layout and resource verification',{skip:!root||!archive},async t=>{
 const d=await mkdtemp(join(tmpdir(),'wset-property-147-'));t.after(()=>rm(d,{recursive:true,force:true}));const stage=join(d,'stage'),libraryRoot=join(d,'Modules');await mkdir(stage);await mkdir(libraryRoot);
 const load=rel=>import(pathToFileURL(resolve(root,rel)).href);
 const {stagePropertyBackend}=await load('scripts/stage-property-backend.mjs');const {organizePublicExport}=await load('scripts/organize-public-export.mjs');const {renderDynamicSite}=await load('src/lib/dynamic-site.mjs');const {renderSiteDocument}=await load('src/lib/site-document.mjs');const {activeLocales,staticRoutes}=await load('src/lib/site-project.mjs');
 let site=JSON.parse(await readFile(join(root,'project/website.json')));const assistantArchive=process.env.WSET_TEST_PROPERTY_DISPATCHER_ASSISTANT_ZIP;site.smartAssistant={...site.smartAssistant,enabled:!!assistantArchive};site.sitePages.find(p=>p.id==='properties').enabled=true;
 for(const id of ['properties','developments'])site.propertyModules[id].enabled=true;
 await cp(join(root,'project'),join(stage,'project'),{recursive:true});await writeFile(join(stage,'project/website.json'),JSON.stringify(site));await cp(join(root,'public'),join(stage,'public'),{recursive:true});await cp(join(root,'public'),join(stage,'dist'),{recursive:true});await cp(join(root,'server'),join(stage,'server'),{recursive:true});
 // Only MapLibre file presence is relevant to this offline module-insertion test;
 // the actual library is not supplied in FULL-SOURCE. Do not ship these stubs.
 const map=join(stage,'node_modules/maplibre-gl/dist');await mkdir(map,{recursive:true});await writeFile(join(map,'maplibre-gl.js'),'/* offline map fixture */');await writeFile(join(map,'maplibre-gl.css'),'/* offline map fixture */');
 if(assistantArchive){const entries=new Map(readSafeProjectZipEntries(await readFile(assistantArchive),{moduleArchive:true}).map(e=>[e.name,e.bytes]));for(const [name,target] of [['frontend/smart-assistant.js','smart-assistant.js'],['frontend/smart-assistant-live.js','smart-assistant-live.js'],['styles/smart-assistant.css','smart-assistant.css']])await writeFile(join(stage,'dist',target),entries.get('modules/smart-assistant/'+name));}
 const routes=staticRoutes(site),locales=activeLocales(site);for(const {locale,page,slug} of routes){const name=join(stage,'dist',slug,'index.html');await mkdir(dirname(name),{recursive:true});await writeFile(name,renderSiteDocument({site,locale,page,rendered:renderDynamicSite({site,locale,page})}));}
 await writeFile(join(stage,'dist','index.html'),`<meta http-equiv="refresh" content="0;url=/${site.defaultLanguage}/">`);
 const staged=await stagePropertyBackend(stage);assert.equal(staged.pages,locales.length*8);await organizePublicExport(join(stage,'dist'),site);
 const info=inspectModuleZip(await readFile(archive));assert.equal(info.id,'privacy-cookie-consent');assert.equal(info.version,'1.3.2');await approvePublisher(libraryRoot,info.publisher,info.id);const m=await importModule({libraryRoot,archive}),ref=moduleReference(m),selected=await resolveUniversalReference({libraryRoot,ref});assert.equal(selected.manifest.website.dynamicPages,true);await changeUniversalModule({libraryRoot,input:{id:m.id,action:'select',ref}});
 site=await configureUniversalModule({libraryRoot,site,input:{id:m.id,enabled:true,settings:{}}});const settings=structuredClone(site.universalModules[m.id].settings);settings.controller='Test AS, Test address';settings.privacy_contact='privacy@example.test';for(const {code:locale} of locales){settings.documents[locale]={cookies:'Test fixture — cookie documentation '+locale,privacy:'Test fixture — privacy documentation '+locale};}site=await configureUniversalModule({libraryRoot,site,input:{id:m.id,enabled:true,settings,review:true}});const payloads=await resolveUniversalModules(libraryRoot,site),tags=moduleAssetTags(selected.manifest),assets=selected.manifest.assets.map(n=>`/assets/wset-modules/${m.id}/${n.slice(7)}`);
 const original=new Map(await walk(join(stage,'dist'))),dispatchers=[...original.keys()].filter(n=>/^[^/]+\/(?:eiendommer|nybygg)\/.*(?:index|bolig)\.php$/.test(n));assert.equal(dispatchers.length,staged.pages);
 for(const n of dispatchers){assert.equal(injectModuleHead(original.get(n).toString(),tags,{php:true,document:n}),null);assert.equal(isNativePropertyDispatcher(n,original.get(n).toString(),original),true);}
 const make=(source=original)=>{const pub=new Map(source),manifest={files:Object.fromEntries([...pub].map(([n,b])=>[n,sha(b)]))};return {pub,manifest,site,payloads};};
 if(process.env.WSET_TEST_PROPERTY_DISPATCHER_BASELINE_ROOT){const baseline=await import(pathToFileURL(resolve(process.env.WSET_TEST_PROPERTY_DISPATCHER_BASELINE_ROOT,'designer/core/universal-publication.mjs')).href);await assert.rejects(baseline.applyUniversalPublication(make()),/Modulen finner ikke HTML head: en\/eiendommer\/boliger-til-salgs\/index\.php/);t.diagnostic('WSET v1.0.146 reproduced exact reported error on actual staged MAL-12 files.');}
 // A genuine malformed page or missing fragment remains a hard failure and
 // must not commit partial changes to the caller's package or manifest.
 for(const [name,bytes,pattern] of [[route,B('<?php echo "headless document";'),/Modulen finner ikke HTML head/],[shell+'open.php',B('<html><body>'),/Modulen finner ikke HTML head/],[shell+'close.php',null,/malfragment/]]){
  const input=make();if(bytes)input.pub.set(name,bytes);else input.pub.delete(name);const before=new Map(input.pub),manifest=structuredClone(input.manifest);await assert.rejects(applyUniversalPublication(input),pattern);assert.deepEqual(input.pub,before);assert.deepEqual(input.manifest,manifest);
 }
 const input=make();await applyUniversalPublication(input);const {pub,manifest}=input;
 for(const n of dispatchers)assert.ok(pub.get(n).equals(original.get(n)),n);
 const shells=expectedPropertyShells(site);assert.equal(shells.length,locales.length*3);
 for(const {locale,id} of shells){const name=`api/property/shell/${locale}/${id}-open.php`,html=pub.get(name).toString(),refs=browserAssets(markupTokens(literalMarkup(html)));for(const a of assets){assert.equal(refs.filter(r=>r.active&&assetLocation(r.value,name)?.key===a.slice(1)).length,1,`${name}: ${a}`);assert.ok(pub.get(a.slice(1)).equals(selected.files.get('assets/'+a.split('/').at(-1))));}}
 migrateCentralConsent({pub,priv:new Map(),manifest,payloads,analyticsEnabled:false});await runUniversalHooks({site,payloads,phase:'beforeValidate',pub,priv:new Map()});verifyPropertyPublication(pub,site);
 const assistantAssets=assistantArchive?['/assets/css/smart-assistant.css','/assets/js/smart-assistant.js','/assets/js/smart-assistant-live.js']:[];assert.equal(verifyFinalPublicationLayout(pub,routes,{dynamicModules:[...assets,...assistantAssets],propertyShells:shells,furnitureDynamic:false}),routes.length+shells.length);assert.ok(versionPublicationAssets(pub,manifest)>0);assert.ok(verifyPublicationAssetVersions(pub)>0);for(const n of dispatchers)assert.ok(pub.get(n).equals(original.get(n)));for(const [n,b] of pub)assert.equal(manifest.files[n],sha(b),n);
 // Exercise the actual PHP dispatcher + actual listing runtime on a local
 // webroot with the real private PHP helpers and empty XML input folders.
 if(spawnSync('php',['-v']).status===0){
  const account=join(d,'account'),www=join(account,'www');
  for(const [n,b] of pub){const dest=join(www,n);await mkdir(dirname(dest),{recursive:true});await writeFile(dest,b);}
  const privateApp=join(account,'app/properties');await mkdir(privateApp,{recursive:true});
  for(const [from,name] of [['sync/cbpm-sync-lib.php','cbpm-sync-lib.php'],['sync/cbpm-xml-folders.php','cbpm-xml-folders.php'],['runtime/property-localization.php','property-localization.php']])await cp(join(root,'server/property',from),join(privateApp,name));
  for(const category of ['New','Existing'])await mkdir(join(account,'storage/imports/Property',category),{recursive:true});
  const socket=createServer();await new Promise(r=>socket.listen(0,'127.0.0.1',r));const port=socket.address().port;await new Promise(r=>socket.close(r));
  const child=spawn('php',['-S',`127.0.0.1:${port}`,'-t',www],{stdio:'ignore'});t.after(()=>child.kill());const origin=`http://127.0.0.1:${port}`;
  let ready=false;for(let i=0;i<50;i++){try{const r=await fetch(origin+'/index.html');ready=r.ok;if(ready)break;}catch{}await new Promise(r=>setTimeout(r,40));}assert.ok(ready,'PHP server startup');
  let direct=0,redirects=0;for(const n of dispatchers){const r=await fetch(origin+'/'+n,{redirect:'manual'});if(/^[^/]+\/nybygg\//.test(n)){assert.equal(r.status,301,n);assert.match(r.headers.get('location'),/\/eiendommer\/nybygg\//);redirects++;continue;}
   assert.equal(r.status,n.endsWith('/index.php')?200:404,n);const html=await r.text();for(const a of assets)assert.ok(html.includes(a+'?wsetv='),`${n}: ${a}`);direct++;
  }
  t.diagnostic(`Actual local PHP responses: ${direct} catalogue/detail routes (200 or expected 404 with empty XML folders), ${redirects} HTTP 301 redirects; all six consent resources present in every direct response.`);
 }else t.diagnostic('PHP executable unavailable; runtime HTTP check not executed.');
 t.diagnostic(`${dispatchers.length} actual generated PHP dispatchers/redirects unchanged; ${shells.length} actual shell pairs and ${routes.length} static routes validated; ${assets.length} signed browser assets per page. MapLibre stubs for staging only, not an Astro or browser run. Smart Assistant browser assets: ${assistantArchive?"included":"not supplied"}.`);
});
