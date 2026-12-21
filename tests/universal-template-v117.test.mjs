import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,mkdtemp,rm} from 'node:fs/promises';
import {join,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import vm from 'node:vm';
import {pathToFileURL} from 'node:url';
import {loadRendererGraph,graphReader,archiveGraphReader,createGraphPack} from '../designer/core/template-renderer-graph.mjs';
import {sandboxAvailable,executeSandbox,bridgeReply,guestPrelude,safeRendererDetail,rendererError} from '../designer/core/template-renderer-sandbox.mjs';
import {bindProjectRenderer,verifyReviewedRenderer,verifyReviewedPublicationShells} from '../designer/core/reviewed-renderer.mjs';
import {withTemplateRenderer,activeRenderer,renderDynamicSite,rendererCapabilities} from '../designer/core/renderer-runtime.mjs';
import {readProjectTemplate,validateTemplateDescriptor} from '../designer/core/template-contract.mjs';
import {importEditableProject,readSafeProjectZipEntries,writeZip} from '../designer/core/project-archive.mjs';
import {readDesignerProject} from '../designer/core/project-storage.mjs';
import {startDesignerPreview} from '../designer/core/preview-server.mjs';
import {startTemplateGalleryPreview} from '../designer/core/template-gallery-preview.mjs';
const contract={schema:'wset-template-v1',contractVersion:1,id:'property.never-seen-before',name:'Synthetic unknown template',category:'property',subcategory:'property-management',templateVersion:'8.0.0',engine:'cbpm-astro-v1',renderContract:{version:2,runtime:'isolated-js'},layout:{version:2,mode:'classic',lightHeader:false,heroMarker:'',markerAfterClass:false,actions:false,heroArrangement:'standard',discovery:'none',discoveryClass:''}};
const trustedFixtureHarness=source=>JSON.parse(vm.runInNewContext(source,{__wsetBridge:bridgeReply},{timeout:3500}));
const fixtureExecutor=sandboxAvailable()?executeSandbox:trustedFixtureHarness;
function tiny(marker='one'){
 const files=new Map(Object.entries({
  'src/lib/dynamic-site.mjs':`export function renderDynamicSite({site,locale,page}){return {html:'<header class="site-header">${marker}</header><main id="main">'+(site.brand?.displayName||'')+'</main><footer class="footer">footer</footer>',title:'Test',description:'Test',lang:locale,page};}`,
  'src/lib/render-site.mjs':`export function renderSite({locale}){return {html:'<main id="main"></main>',title:'Test',description:'Test',lang:locale};}`,
  'src/lib/section-fragments.mjs':`export function splitMainSections(){return {sections:[]}};export function legacySectionMap(){return {}};`,
  'src/lib/template-editor.mjs':`export function templateTextEntries(){return []};`
 }).map(([k,v])=>[k,Buffer.from(v)]));return files;
}
async function fixtureDir(t,files=tiny(),descriptor=contract){const root=await mkdtemp(join(tmpdir(),'wset117-test-'));t.after(()=>rm(root,{recursive:true,force:true}));for(const [p,b] of [...files,['project/template.json',Buffer.from(JSON.stringify(descriptor))]]){const path=join(root,p);await mkdir(dirname(path),{recursive:true});await writeFile(path,b);}return root;}
const site={brand:{displayName:'One site'},languages:[{code:'no',enabled:true},{code:'de',enabled:true},{code:'en',enabled:false}],defaultLanguage:'de',sitePages:[{id:'home',sections:[]}],contactForm:{mode:'form',password:'PRIVATE'},smtp:{password:'PRIVATE'},propertyDrafts:{secret:'PRIVATE'}};
test('unknown identity and changed renderer source are discovered without a Core registry; no optional catalogue required',async t=>{
 const root=await fixtureDir(t);let d=await readProjectTemplate(root);await bindProjectRenderer(root,d,{executor:fixtureExecutor});
 assert.equal(await verifyReviewedRenderer(root,d),true);
 const args={site,locale:'de',page:'home',annotate:false};
 const first=withTemplateRenderer(d,()=>{assert.equal(activeRenderer().reviewedRenderer,true);assert.ok(!rendererCapabilities(activeRenderer()).includes('property.catalogue'));return renderDynamicSite(args).html;});assert.match(first,/one/);
 const changed={...contract,templateVersion:'8.1.0'};await writeFile(join(root,'project/template.json'),JSON.stringify(changed));await writeFile(join(root,'src/lib/dynamic-site.mjs'),tiny('two').get('src/lib/dynamic-site.mjs'));
 await assert.rejects(verifyReviewedRenderer(root,d),/malidentitet|kildekoden/);
 const next=await readProjectTemplate(root);await bindProjectRenderer(root,next,{executor:fixtureExecutor});
 assert.match(withTemplateRenderer(next,()=>renderDynamicSite(args).html),/two/);assert.match(withTemplateRenderer(d,()=>renderDynamicSite(args).html),/one/);
 assert.equal(site.defaultLanguage,'de');assert.equal(site.languages[2].enabled,false);
});
test('graph blocks external imports, dynamic import, traversal and missing mandatory methods before execution',async()=>{
 for(const code of [`import fs from 'node:child_process';`,`import x from '../../../secret.json';`,`const x=import('node:fs');`,`const x=import.meta.url;`]){const f=tiny();f.set('src/lib/dynamic-site.mjs',Buffer.from(code+'\n'+f.get('src/lib/dynamic-site.mjs')));await assert.rejects(loadRendererGraph(contract,archiveGraphReader(f)),/Rendererkontrakt/);}
 const f=tiny();f.delete('src/lib/template-editor.mjs');await assert.rejects(loadRendererGraph(contract,archiveGraphReader(f)),/Missing/);
});
test('graph detects a source edit after project binding and isolates per-project snapshots',async t=>{
 const a=await fixtureDir(t,tiny('A')),b=await fixtureDir(t,tiny('B'));const d1=await readProjectTemplate(a),d2=await readProjectTemplate(b);await bindProjectRenderer(a,d1,{executor:fixtureExecutor});await bindProjectRenderer(b,d2,{executor:fixtureExecutor});
 const args={site,locale:'de',page:'home'};assert.match(withTemplateRenderer(d1,()=>renderDynamicSite(args).html),/>A</);assert.match(withTemplateRenderer(d2,()=>renderDynamicSite(args).html),/>B</);
 await writeFile(join(a,'src/lib/dynamic-site.mjs'),tiny('Changed').get('src/lib/dynamic-site.mjs'));await assert.rejects(verifyReviewedRenderer(a,d1),/kildekoden avviker/);assert.equal(await verifyReviewedRenderer(b,d2),true);
});
test('data projection does not deliver app secrets or drafts to guest',async()=>{
 const f=tiny();f.set('src/lib/dynamic-site.mjs',Buffer.from(`export function renderDynamicSite({site}){return JSON.stringify(site);}`));const p=createGraphPack(await loadRendererGraph(contract,archiveGraphReader(f)),fixtureExecutor);const data=JSON.parse(p.renderPage({site}));assert.equal(data.brand.displayName,'One site');assert.deepEqual(data.contactForm,{mode:'form'});assert.equal(data.smtp,undefined);assert.equal(data.propertyDrafts,undefined);
});
test('when WASM is missing, production executor fails closed (no Node VM fallback)',()=>{if(!sandboxAvailable())assert.throws(()=>executeSandbox('"123"'),/utilgjengelig/);else assert.equal(executeSandbox('"123"'),123);});
test('REAL WASM security and resource gate',{skip:!sandboxAvailable()},()=>{
 assert.deepEqual(executeSandbox('JSON.stringify([typeof process,typeof require,typeof fetch,typeof globalThis.Buffer])'),['undefined','undefined','undefined','undefined']);
 assert.throws(()=>executeSandbox('while(true){}'),{code:'WSET_RENDER_TIMEOUT'});
 assert.throws(()=>executeSandbox('const a=[];while(true)a.push(new Array(1000000).fill(1));'),e=>['WSET_RENDER_MEMORY','WSET_RENDER_TIMEOUT'].includes(e.code));
 const out=executeSandbox(guestPrelude+'\nJSON.stringify({value:__bridge("number",["de-DE",{maximumFractionDigits:0},1234])})');assert.equal(out.value,'1.234');
 assert.throws(()=>executeSandbox(guestPrelude+'\n__bridge("filesystem",[])'),{code:'WSET_RENDER_GUEST'});
 assert.throws(()=>executeSandbox('throw new ReferenceError("unknown test function")'),/WSET_RENDER_GUEST.*unknown test function/);
 assert.equal(executeSandbox(guestPrelude+'\nJSON.stringify((()=>{try{new URL("");return false;}catch{return true;}})())'),true);
});
const sourceRoot=process.env.WSET_V117_TEMPLATE_ROOT;
for(const id of ['01','02','03','12'])test(`MAL-${id} raw parity, annotated Preview and static publication shell [${sandboxAvailable()?'real WASM':'trusted fixture harness only'}]`,{skip:!sourceRoot},async()=>{
 const root=join(sourceRoot,id),descriptor=await readProjectTemplate(root),site=JSON.parse(await readFile(join(root,'project/website.json'),'utf8'));
 if(!sandboxAvailable())await bindProjectRenderer(root,descriptor,{executor:fixtureExecutor});
 const native=await import(pathToFileURL(join(root,'src/lib/dynamic-site.mjs')).href),nativeSite=await import(pathToFileURL(join(root,'src/lib/site-project.mjs')).href);
 const routes=nativeSite.staticRoutes(site);const files=new Map();
 const actualStatic=process.env.WSET_V117_STATIC_ROOT;if(actualStatic)for(const {slug} of routes)files.set(slug+'/index.html',await readFile(join(actualStatic,id,slug,'index.html')));
 withTemplateRenderer(descriptor,()=>{for(const {slug,page,locale} of routes){const args={site,page,locale,annotate:false},expected=native.renderDynamicSite(args),actual=activeRenderer().renderRawPage(args);assert.equal(actual.html,expected.html,slug);if(!actualStatic)files.set(slug+'/index.html',Buffer.from(expected.html));if(page!=='furniture')renderDynamicSite({...args,annotate:true});}assert.equal(verifyReviewedPublicationShells(files,site,routes,activeRenderer()),routes.length);});
 console.log(`MAL-${id}: ${routes.length} raw routes and shell checks`);
 const preview=await startDesignerPreview({getSite:()=>site,getRoot:()=>root,getTemplate:()=>descriptor});const gallery=await startTemplateGalleryPreview({root,site,template:descriptor});try{for(const url of [preview.url,gallery.origin]){const response=await fetch(url+'/'+routes[0].slug+'/');assert.equal(response.status,200,await response.text());assert.equal((await fetch(url+'/project/website.json')).status,404);}}finally{await preview.close();await gallery.close();}
});
const archiveRoot=process.env.WSET_V117_ARCHIVE_ROOT;
test('actual four template ZIP imports plus previously unknown v2 template ZIP and changed renderer version',{skip:!archiveRoot},async t=>{
 const {readdir}=await import('node:fs/promises');const archives=await readdir(archiveRoot);const dir=await mkdtemp(join(tmpdir(),'wset117-import-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 let original;
 for(const [id,ver] of [['01','1.5.8'],['02','1.1.8'],['03','1.2.9'],['12','1.0.42']]){const file=archives.find(f=>f.startsWith('WSET-MAL-'+id+'-')&&f.includes('-v'+ver+'-')&&f.endsWith('.zip'));assert.ok(file,id);const path=join(archiveRoot,file);const imported=await importEditableProject({archive:path,projectsDir:dir});const project=await readDesignerProject(imported.root);assert.ok(activeRenderer());assert.equal(project.template.templateVersion,ver);assert.equal(await verifyReviewedRenderer(project.root,project.template),true);if(id==='01')original=await readFile(path);}
 // Build an unknown template with the existing safe ABI and source graph. No Core changes.
 for(const [version,marker] of [['9.0.0','unseen-v1'],['9.1.0','unseen-v2']]){
  const entries=readSafeProjectZipEntries(original).filter(e=>e.name!=='scripts/renderer-review/manifest.json');const template=validateTemplateDescriptor({...contract,templateVersion:version});
  for(const e of entries){if(e.name==='project/template.json')e.bytes=Buffer.from(JSON.stringify(template));else if(e.name==='wset-project.json'){const m=JSON.parse(e.bytes);m.template=template;e.bytes=Buffer.from(JSON.stringify(m));}else if(e.name==='project/website.json'){const site=JSON.parse(e.bytes);site.sitePages=site.sitePages.filter(p=>p.id!=='furniture');e.bytes=Buffer.from(JSON.stringify(site));}else if(e.name==='src/lib/dynamic-site.mjs'){e.bytes=Buffer.from(e.bytes.toString('utf8').replace('export function renderDynamicSite(args)','function renderOriginal(args)')+`\nexport function renderDynamicSite(args){const result=renderOriginal(args);return {...result,html:result.html.replace(${JSON.stringify('<main id="main"')},${JSON.stringify('<main id="main" data-test-version="'+marker+'"')})};}\n`);}}
  const zip=join(dir,marker+'.zip');await writeFile(zip,writeZip(entries));const p=await importEditableProject({archive:zip,projectsDir:dir});const opened=await readDesignerProject(p.root);if(!sandboxAvailable())await bindProjectRenderer(opened.root,opened.template,{executor:fixtureExecutor});assert.equal(opened.template.id,contract.id);assert.equal(opened.template.templateVersion,version);assert.ok(withTemplateRenderer(opened.template,()=>activeRenderer().rendererFingerprint));assert.equal(opened.site.sitePages.some(p=>p.id==='furniture'),false);assert.match(withTemplateRenderer(opened.template,()=>renderDynamicSite({site:opened.site,page:'home',locale:opened.site.defaultLanguage})).html,new RegExp('data-test-version="'+marker+'"')); 
 }
});

test('bridge returns data-only failures; guest can catch invalid URL and continue',()=>{
 assert.deepEqual(JSON.parse(bridgeReply('compare',JSON.stringify(['a','b']))),{ok:true,value:-1});
 assert.equal(JSON.parse(bridgeReply('url',JSON.stringify(['']))).ok,false);
 assert.equal(JSON.parse(bridgeReply('filesystem','[]')).ok,false);
 assert.equal(trustedFixtureHarness(guestPrelude+'\nJSON.stringify((()=>{try{new URL("");return false;}catch{return true;}})())'),true);
 assert.equal(safeRendererDetail('https://user:pass@host/a token=private\nnext'),'[URL] token=[skjult] next');
});
test('renderer failure reports method and page without retrying unisolated',async()=>{
 const graph=await loadRendererGraph(contract,archiveGraphReader(tiny()));let calls=0;
 const pack=createGraphPack(graph,()=>{calls++;throw rendererError('WSET_RENDER_GUEST','Test failure');});
 assert.throws(()=>pack.renderPage({site,locale:'de',page:'home'}),/WSET_RENDER_GUEST.*renderPage \/ de \/ home/);assert.equal(calls,1);
});
test('actual missing-runtime failure is visible in project Preview and gallery',{skip:sandboxAvailable()||!sourceRoot},async()=>{
 const root=join(sourceRoot,'01'),descriptor=await readProjectTemplate(root),site=JSON.parse(await readFile(join(root,'project/website.json'),'utf8'));
 await bindProjectRenderer(root,descriptor);
 const preview=await startDesignerPreview({getSite:()=>site,getRoot:()=>root,getTemplate:()=>descriptor});const gallery=await startTemplateGalleryPreview({root,site,template:descriptor});
 try{for(const url of [preview.url,gallery.origin]){const r=await fetch(url+'/no/');assert.equal(r.status,500);assert.match(await r.text(),/WSET_RENDER_UNAVAILABLE/);}}finally{await preview.close();await gallery.close();}
});

// Regression for upstream QuickJS #373 (Unicode character-class hyphen escape).
// Same source bytes and manifest remain valid; only the isolated compiled copy
// changes. Do not loosen Unicode matching or rewrite strings and comments.
const hyphenFixture=String.raw`// [\-]/u stays in comment
export function renderDynamicSite({site}){
 const ignored=/^(?:[\d\s.,:;|/–—+\-→←✓★]+)$/u;
 const range=/[\--0]/u;
 const backslash=/[\\-]/u;
 const nonUnicode=/[\-]/;
 const untouched='\\-';
 return {matches:site?.brand?.displayName.split('').map(c=>[ignored.test(c),range.test(c),backslash.test(c),nonUnicode.test(c)]),untouched};
}`;
async function unicodeHyphenGraph(){const f=tiny();f.set('src/lib/dynamic-site.mjs',Buffer.from(hyphenFixture));return loadRendererGraph(contract,archiveGraphReader(f));}
test('Unicode hyphen compatibility rewrite preserves matching, flags, comments, strings and escaped backslashes',async()=>{
 const graph=await unicodeHyphenGraph();assert.ok(graph.source.includes(String.raw`[\d\s.,:;|/–—+\x2d→←✓★]+)$/u`));assert.ok(graph.source.includes(String.raw`/[\x2d-0]/u`));assert.ok(graph.source.includes(String.raw`/[\\-]/u`));assert.ok(graph.source.includes(String.raw`/[\-]/;`));assert.ok(graph.source.includes(String.raw`'\\-'`));assert.ok(graph.source.includes(String.raw`// [\-]/u stays in comment`));
 const chars='-./0+–—→←✓★ aZåé\\123';const actual=createGraphPack(graph,trustedFixtureHarness).renderPage({site:{brand:{displayName:chars}}});const original=vm.runInNewContext(hyphenFixture.replace('export function','function')+'\nrenderDynamicSite({site:{brand:{displayName:'+JSON.stringify(chars)+'}}})');assert.deepEqual(actual,JSON.parse(JSON.stringify(original)));
 // Exhaustive BMP and representative astral values, including isolated surrogates.
 const before=/^(?:[\d\s.,:;|/–—+\-→←✓★]+)$/u,after=/^(?:[\d\s.,:;|/–—+\x2d→←✓★]+)$/u;
 for(let cp=0;cp<=0x10000;cp++){const s=String.fromCodePoint(cp);assert.equal(after.test(s),before.test(s),'code point '+cp);}
 for(const s of ['😀','𐀀','12 - 34','✓ ★','texto',''])assert.equal(after.test(s),before.test(s));
});
test('REAL WASM Unicode hyphen regression, through the universal compiler',{skip:!sandboxAvailable()},async()=>{
 const graph=await unicodeHyphenGraph();const args={site:{brand:{displayName:'-+✓abc\\'}}};assert.deepEqual(createGraphPack(graph,executeSandbox).renderPage(args),createGraphPack(graph,trustedFixtureHarness).renderPage(args));
});
