import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,cp,rm,symlink,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname,basename} from 'node:path';
import {spawn,spawnSync} from 'node:child_process';
import {createServer} from 'node:net';
import {runInNewContext} from 'node:vm';
import {verifyFinalPublicationLayout,verifyProtectedResourceParity} from '../designer/core/publication-layout-integrity.mjs';
import {injectModuleHead} from '../designer/core/universal-website-assets.mjs';
import {readRentalFolder,readProjectRentalCatalogue,buildRentalPrivateFiles,parseRentalManifest} from '../designer/core/rental-catalog.mjs';
import {rentalPreviewResponse} from '../designer/core/preview-server.mjs';
import {openContentRegister} from '../designer/core/content-register.mjs';
import {furnitureExportEntries} from '../designer/core/furniture-private-publication.mjs';
import {parseFurnitureArchive} from '../designer/core/furniture-import-archive.mjs';
import {applyFurnitureCommand} from '../designer/core/furniture-catalog.mjs';
import {bridgeReply} from '../designer/core/template-renderer-sandbox.mjs';
import {securityReports} from '../designer/core/security-publication.mjs';
const B=Buffer.from,css='/assets/css/styles.css',js='/assets/js/site.js',mod='/assets/wset-modules/privacy/consent.js';
const routes=[{locale:'no',page:'home',slug:'no'},{locale:'no',page:'about',slug:'no/about'}];
const doc=(head='')=>`<html><head><link rel="stylesheet" href="${css}"><script src="${js}"></script>${head}</head><body><header class="site-header"><a class="brand">Logo</a></header><main id="main"></main><footer class="footer">Contact</footer></body></html>`;
const files=(a=doc(),b=a)=>new Map([['no/index.html',B(a)],['no/about/index.html',B(b)],[css.slice(1),B('body{}')],[js.slice(1),B('void 0')],[mod.slice(1),B('void 0')]]);
const native=process.env.WSET_TEST_NATIVE_TEMPLATE_ROOT,rentals=process.env.WSET_TEST_RENTAL_FOLDER,furniture=process.env.WSET_TEST_FURNITURE_DEMO_ZIP;
const temp=async t=>{const d=await mkdtemp(join(tmpdir(),'wset143-'));t.after(()=>rm(d,{recursive:true,force:true}));return d;};
const put=async (root,name,bytes)=>{const p=join(root,name);await mkdir(dirname(p),{recursive:true});await writeFile(p,bytes);};
test('F20 required assets must be active and of the correct browser resource kind',()=>{
 for(const tag of [`<script nomodule src="${mod}"></script>`,`<script type="application/json" src="${mod}"></script>`,`<link rel="stylesheet" href="${mod}">`]){
  assert.throws(()=>verifyFinalPublicationLayout(files(doc(tag)),routes,{dynamicModules:[mod]}),/felles ressurs/);
  assert.throws(()=>injectModuleHead(doc(tag),[`<script defer src="${mod}"></script>`]),/modulressurs/);
 }
 for(const attr of ['media="not all"','disabled','type="text/plain"'])assert.throws(()=>verifyFinalPublicationLayout(files(doc().replace('rel="stylesheet"',`rel="stylesheet" ${attr}`)),routes),/felles ressurs/);
 assert.equal(verifyFinalPublicationLayout(files(doc(`<script defer src="${mod}"></script>`)),routes,{dynamicModules:[mod]}),2);
});
test('F21 normalize relative and query aliases and preserve actual script semantics',()=>{
 for(const alias of ['../../assets/js/site.js','/assets/js/site.js?v=2'])assert.throws(()=>verifyFinalPublicationLayout(files(doc(),doc(`<script src="${alias}"></script>`)),routes),/duplisert/);
 assert.throws(()=>verifyProtectedResourceParity(files(),files(doc().replace('<script src=','<script nomodule src='))),/innlasting/);
 assert.throws(()=>verifyFinalPublicationLayout(files(doc('<base href="https://example.test/">')),routes),/base href/);
 const a=files(doc('<script src="../assets/extra.js"></script>'),doc()),b=files();a.set('assets/extra.js',B('x'));b.set('assets/extra.js',B('x'));
 assert.throws(()=>verifyProtectedResourceParity(a,b),/innlasting/);
 assert.equal(verifyProtectedResourceParity(files(),files(doc(),doc().replace(js,'../../assets/js/site.js'))),2);
});
test('F22 expected dynamic shells cannot disappear as a pair or individually',()=>{
 const a=files(),opts={propertyShells:[{locale:'no',id:'all'}]};assert.throws(()=>verifyFinalPublicationLayout(a,routes,opts),/all-open/);
 const [open,close]=doc().split('<main id="main"></main>');a.set('api/property/shell/no/all-open.php',B(open));assert.throws(()=>verifyFinalPublicationLayout(a,routes,opts),/all-close/);
 a.set('api/property/shell/no/all-close.php',B(close));assert.equal(verifyFinalPublicationLayout(a,routes,opts),3);
});
test('F23 and F24 actual rental demo, conflict validation and actual PHP reader boundary',{skip:!native||!rentals||spawnSync('php',['-v']).status!==0},async t=>{
 const d=await temp(t),folder=join(d,'project/property-feeds/Rentals'),site={sitePages:[{id:'rental-listings',enabled:true}]};
 await mkdir(dirname(folder),{recursive:true});await cp(rentals,folder,{recursive:true});await put(d,'public/api/rentals/catalogue.php',await readFile(join(native,'public/api/rentals/catalogue.php')));
 const data=await readRentalFolder(folder),preview=()=>rentalPreviewResponse(d,site,new URLSearchParams());
 assert.equal((await preview()).status,200);await writeFile(join(folder,'rentals.xml'),'<invalid/>');assert.equal((await preview()).status,503);await assert.rejects(readProjectRentalCatalogue(d));await rm(join(folder,'rentals.xml'));
 const missing=data.catalog.rentals[0].media.cover,original=data.images.get(missing);await rm(join(folder,missing));assert.equal((await preview()).status,503);await assert.rejects(readProjectRentalCatalogue(d));await put(folder,missing,original);
 const items=[],images=new Map();for(let i=0;i<125;i++){let r=structuredClone(data.catalog.rentals[0]);r.id=r.slug=r.reference='audit-'+i;r.title={no:'Audit'};r.description={no:'x'.repeat(16000)};r.houseRules={};r.amenities=[];r.media={cover:`images/${r.id}/cover.webp`,gallery:[]};items.push(r);images.set(r.media.cover,original);}
 const catalog={format:data.catalog.format,version:1,rentals:items};let raw=B(JSON.stringify(catalog));const delta=2097152-1000-raw.length;for(const r of items)r.description.no+='x'.repeat(Math.max(0,Math.min(Math.floor(delta/items.length),4000)));raw=B(JSON.stringify(catalog));assert.ok(raw.length<2097152&&raw.length>2090000);
 const near=buildRentalPrivateFiles({catalog:parseRentalManifest(raw,'rentals.json'),images});const path='storage/imports/Property/Rentals/rentals.json';assert.ok(near.get(path).length<=2097152);
 const account=join(d,'account'),web=join(account,'www');await put(web,'api/rentals/catalogue.php',await readFile(join(native,'public/api/rentals/catalogue.php')));for(const [n,b] of buildRentalPrivateFiles(data))if(!n.endsWith('/'))await put(account,n,b);
 const socket=createServer();await new Promise(r=>socket.listen(0,'127.0.0.1',r));const port=socket.address().port;await new Promise(r=>socket.close(r));const child=spawn('php',['-S',`127.0.0.1:${port}`,'-t',web],{stdio:'ignore'});t.after(()=>child.kill());const url=`http://127.0.0.1:${port}/api/rentals/catalogue.php`;let res;for(let i=0;i<50;i++){try{res=await fetch(url);break;}catch{await new Promise(r=>setTimeout(r,40));}}assert.equal(res?.status,200);assert.equal((await res.json()).rentals.length,6);
 for(const [name,bytes] of data.images){const response=await fetch(url+'?image='+encodeURIComponent(name));assert.equal(response.status,200);assert.ok(B(await response.arrayBuffer()).equals(bytes));}
 for(const [n,b] of near)if(!n.endsWith('/'))await put(account,n,b);res=await fetch(url);assert.equal(res.status,200);assert.equal((await res.json()).rentals.length,125);t.diagnostic(`Actual PHP: ${raw.length} input bytes, ${near.get(path).length} published bytes; 6 demo rentals, ${data.images.size} images and 125 boundary records returned HTTP 200.`);
});
test('F25 content register requires an explicit target, not a legacy fallback',async t=>{const d=await temp(t),p=await openContentRegister(d);await assert.rejects(furnitureExportEntries(p),/Velg målprosjekt/);});
test('F25 real native target and selected register furniture data remain independent',{skip:!native||!furniture},async t=>{
 const d=await temp(t),p=await openContentRegister(d),target=join(d,'target');await cp(native,target,{recursive:true});const bytes=await readFile(join(target,'project/website.json')),targetSite=JSON.parse(bytes);targetSite.sitePages.find(x=>x.id==='furniture').enabled=true;await put(target,'project/website.json',B(JSON.stringify(targetSite)));const targetBefore=await readFile(join(target,'project/website.json'));
 const parsed=parseFurnitureArchive(await readFile(furniture));const refMap=new Map();for(const x of parsed.images){const name=basename(x.name);refMap.set(x.name.toLowerCase(),'/assets/'+name);await put(p.root,'public/assets/'+name,x.bytes);}const rewrite=v=>typeof v==='string'?(refMap.get(v.toLowerCase())||v):Array.isArray(v)?v.map(rewrite):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,rewrite(x)])):v;
 p.site=applyFurnitureCommand(p.site,{action:'furniture:feed:sync',sourceId:parsed.sourceId,feed:rewrite(parsed.feed)});const before=JSON.stringify(p.site),selected=p.site.furnitureCatalog.packages.find(x=>x.status==='published');assert.ok(selected);const out=await furnitureExportEntries({...p,targetRoot:target,selectedIds:[selected.id]},{executor:script=>JSON.parse(runInNewContext(script,{__wsetBridge:bridgeReply},{timeout:5000}))});assert.equal(out.count,1);assert.deepEqual(out.target.localeCodes,targetSite.languages.filter(x=>x.enabled!==false).map(x=>x.code));assert.equal(out.target.route,targetSite.sitePages.find(x=>x.id==='furniture').slug);assert.equal(JSON.stringify(p.site),before);assert.ok((await readFile(join(target,'project/website.json'))).equals(targetBefore));for(const l of out.target.localeCodes){const pre=`storage/imports/Interior/Furniture/packages/${selected.id}/fragments/${l}/`;assert.ok(out.files.get(pre+'detail.html')?.length);assert.ok(out.files.get(pre+'card.html')?.length);}t.diagnostic(`Native target ${out.target.id} ${out.target.version}, ${out.target.localeCodes.join(', ')}, ${out.files.size} entries; trusted VM only.`);
});
test('F26 report store rejects linked roots and destinations and preserves ordinary writes',async t=>{
 const d=await temp(t),outside=join(d,'outside'),link=join(d,'linked'),ordinary=join(d,'reports');await mkdir(outside);await symlink(outside,link,'dir');await assert.rejects(securityReports(link).save('audit','local',{x:1}),/Utrygg/);assert.deepEqual(await readdir(outside),[]);
 const s=securityReports(ordinary);await s.save('audit','local',{x:1});assert.deepEqual(await s.read('audit','local'),{x:1});const [name]=await readdir(ordinary);await rm(join(ordinary,name));await put(outside,'protected.json','original');await symlink(join(outside,'protected.json'),join(ordinary,name));await assert.rejects(s.save('audit','local',{x:2}),/Utrygg/);assert.equal(await readFile(join(outside,'protected.json'),'utf8'),'original');await rm(join(ordinary,name));await Promise.all([s.save('audit','local',{x:2}),s.save('audit','local',{x:3})]);assert.ok([2,3].includes((await s.read('audit','local')).x));assert.deepEqual(await readdir(ordinary),[name]);
});
