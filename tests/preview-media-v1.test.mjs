import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,writeFile,copyFile,rm,readdir,symlink,realpath} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {mediaRange} from '../designer/core/preview-range.mjs';
import {importHeroVideo} from '../designer/core/hero-video.mjs';
import {validVideoContainer} from '../designer/core/video-container.mjs';
import {startDesignerPreview} from '../designer/core/preview-server.mjs';
import {readMediaCatalog,replaceRegisteredMedia,applyMediaWorkspace} from '../designer/core/media-catalog.mjs';
import {importProjectImage,reframeProjectImage} from '../designer/core/media-library.mjs';
import {createEditorHistory} from '../designer/core/editor-history.mjs';
import {migrateProjectForDesigner} from '../designer/core/project-migrations.mjs';
import {importEditableProject} from '../designer/core/project-archive.mjs';
import {readDesignerProject,persistDesignerProject} from '../designer/core/project-storage.mjs';
import {withTemplateRenderer,rendererHints} from '../designer/core/renderer-runtime.mjs';
import {applyEditorCommand} from '../designer/core/editor-operations.mjs';
import {exampleOwnXML} from '../designer/core/property-xml.mjs';
import {homepagePreview} from '../designer/core/preview-homepage.mjs';
import {markingFor,applyMarkingCommand} from './legacy-reference/property-markings.mjs';
import {Script} from 'node:vm';
const fixture=ext=>fileURLToPath(new URL('./fixtures/preview-test.'+ext,import.meta.url));
const seed=()=>migrateProjectForDesigner(JSON.parse(seedRaw));const seedRaw=await readFile(new URL('./fixtures/website-seed.json',import.meta.url),'utf8');
async function dir(t){const root=await realpath(await mkdtemp(join(tmpdir(),'wset-preview19-')));t.after(()=>rm(root,{recursive:true,force:true}));await mkdir(join(root,'public/assets'),{recursive:true});return root;}
const asBuffer=async r=>Buffer.from(await r.arrayBuffer());

test('MP4 and WebM: real test clips accepted; fake signatures, truncation and mismatched extension rejected',async t=>{
 const root=await dir(t);for(const ext of ['mp4','webm']){const bytes=await readFile(fixture(ext));assert.equal(validVideoContainer(bytes,'.'+ext),true);assert.equal(validVideoContainer(bytes.subarray(0,32),'.'+ext),false);assert.equal(validVideoContainer(bytes,ext==='mp4'?'.webm':'.mp4'),false);const src=await importHeroVideo(root,fixture(ext));assert.deepEqual(await readFile(join(root,'public'+src)),bytes);}
 const fake=join(root,'fake.mp4'),bytes=Buffer.alloc(32);bytes.write('ftyp',4);await writeFile(fake,bytes);await assert.rejects(importHeroVideo(root,fake),/Ugyldig/);assert.equal((await readdir(join(root,'public/assets/videos'))).length,2);
});
test('HTTP Range: bounded, suffix, open-ended, unsatisfiable and malformed ranges',()=>{
 assert.deepEqual(mediaRange(100,'bytes=5-9'),{status:206,start:5,end:9,headers:{'Accept-Ranges':'bytes','Content-Length':'5','Content-Range':'bytes 5-9/100'}});
 for(const [header,start,end] of [['bytes=-10',90,99],['bytes=95-',95,99],['bytes=99-200',99,99],['bytes=-200',0,99]]){const r=mediaRange(100,header);assert.equal(r.status,206);assert.equal(r.start,start);assert.equal(r.end,end);}
 for(const h of ['bytes=100-','bytes=9-8','bytes=-0','bytes=1-2,3-4','items=1-2','bytes=99999999999999999-'])assert.equal(mediaRange(100,h).status,416);
});
test('Live HTTP video: 200/206/416, HEAD, exact bytes, safe paths and restricted host',async t=>{
 const root=await dir(t),site=seed();const src=await importHeroVideo(root,fixture('mp4')),bytes=await readFile(fixture('mp4'));const server=await startDesignerPreview({getSite:()=>site,getRoot:()=>root});t.after(()=>server.close());
 let r=await fetch(server.url+src,{headers:{Range:'bytes=10-29'}});assert.equal(r.status,206);assert.equal(r.headers.get('content-range'),`bytes 10-29/${bytes.length}`);assert.deepEqual(await asBuffer(r),bytes.subarray(10,30));assert.equal(r.headers.get('accept-ranges'),'bytes');
 r=await fetch(server.url+src,{method:'HEAD',headers:{Range:'bytes=-20'}});assert.equal(r.status,206);assert.equal(r.headers.get('content-length'),'20');assert.equal((await asBuffer(r)).length,0);
 r=await fetch(server.url+src);assert.equal(r.status,200);assert.deepEqual(await asBuffer(r),bytes);
 r=await fetch(server.url+src,{headers:{Range:'bytes=999999999-'}});assert.equal(r.status,416);assert.equal(r.headers.get('content-range'),`bytes */${bytes.length}`);
 await symlink(fixture('mp4'),join(root,'public/assets/videos/leak.mp4'));assert.equal((await fetch(server.url+'/assets/videos/leak.mp4')).status,404);
 assert.equal((await fetch(server.url+src,{method:'POST'})).status,405);
});
test('Shared media catalog: imported and template video, usage, hide and undo without deleting files',async t=>{
 const root=await dir(t),site=seed(),src=await importHeroVideo(root,fixture('webm'));let list=await readMediaCatalog(site,root);let item=list.find(m=>m.src===src);assert.equal(item.kind,'video');assert(item.categories.includes('video'));assert(item.removable);
 const hidden=applyMediaWorkspace(structuredClone(site),{action:'media:remove',id:item.id,src});assert(!(await readMediaCatalog(hidden,root)).some(m=>m.src===src));assert.deepEqual(await readFile(join(root,'public'+src)),await readFile(fixture('webm')));
 const history=createEditorHistory();history.record(site,hidden);assert((await readMediaCatalog(history.undo(hidden),root)).some(m=>m.src===src));
 const used=structuredClone(site);used.sitePages[0].sections[0].dynamicVideo=src;item=(await readMediaCatalog(used,root)).find(m=>m.src===src);assert(item.used);assert(!item.removable);assert.throws(()=>applyMediaWorkspace(used,{action:'media:remove',id:item.id,src}));
});
// The injectable Sharp interface exercises real file lifecycle and model changes.
// It is not a test of native pixel decoding; the separate native test covers that.
function mockSharp(input){let crop={left:0,top:0,width:800,height:400},width=800;const api={metadata:async()=>({width:800,height:400,pages:1}),rotate:()=>api,toBuffer:async()=>({data:Buffer.from('pixels'),info:{width:800,height:400}}),extract:x=>{crop=x;return api;},resize:o=>{width=o.width;return api;},webp:()=>api,toFile:async path=>{await writeFile(path,JSON.stringify({crop,width}));return {width};}};return api;}
async function checkReframe(t,sharp,source){const root=await dir(t),site=seed();const old=await importProjectImage({root,source,sharpModule:sharp,focusX:0});const before=applyEditorCommand(site,{action:'media:register',media:old}).site;before.brand.images.hero=old.variants.hero[2];const oldBytes=await readFile(join(root,'public'+old.variants.hero[2]));const updated=await reframeProjectImage({root,item:old,focusX:100,focusY:50,sharpModule:sharp});const next=replaceRegisteredMedia(before,old.id,updated);assert.equal(updated.id,old.id);assert.equal(updated.original,old.original);assert.notEqual(updated.src,old.src);assert.equal(next.brand.images.hero,updated.variants.hero[2]);assert.equal(next.brand.images[old.id],updated.src);assert.deepEqual(await readFile(join(root,'public'+old.variants.hero[2])),oldBytes);assert.notDeepEqual(await readFile(join(root,'public'+updated.variants.hero[2])),oldBytes);assert.equal((await readdir(join(root,'project/media/originals'))).length,1);const h=createEditorHistory();h.record(before,next);assert.deepEqual(h.undo(next),before);assert.deepEqual(h.redo(before),next);assert.deepEqual(await readFile(join(root,'public'+before.brand.images.hero)),oldBytes);}
test('Copy-on-write reframe: old derivatives and original survive undo/redo (injected image processor)',async t=>{const root=await dir(t),source=join(root,'test.jpg');await writeFile(source,'fixture');await checkReframe(t,mockSharp,source);});
test('Native Sharp: real pixel crops remain different and undo-safe',async t=>{let sharp;try{sharp=(await import('sharp')).default;}catch{t.skip('Sharp is not installed in this test environment');return;}const root=await dir(t),source=join(root,'test.png'),pixels=Buffer.alloc(800*400*3);for(let y=0;y<400;y++)for(let x=0;x<800;x++){const i=(y*800+x)*3;pixels[i]=x<400?255:0;pixels[i+2]=x>=400?255:0;}await sharp(pixels,{raw:{width:800,height:400,channels:3}}).png().toFile(source);await checkReframe(t,sharp,source);});
test('Homepage projection: enabled categories, safe local image, price/city/ref filtering, coordinates, no fake records',()=>{
 const site=seed();assert.equal(homepagePreview(site,[],new URLSearchParams('locale=no')),null);site.sitePages.find(p=>p.id==='properties').enabled=true;const items=[{id:1,publication_status:'published',offer_type:'sale',new_build:0,reference:'A',city:'Torrevieja',price:300000,currency:'EUR',latitude:38,longitude:-0.5,images:[{local_path:'/__wset-property-image/A/01.webp',kind:'photo',license_status:'approved'}]},{id:2,publication_status:'published',offer_type:'sale',new_build:1,reference:'B',city:'Rojales',price:400000,currency:'EUR',latitude:null,longitude:null},{id:3,publication_status:'draft',offer_type:'sale',city:'Other'},{id:4,publication_status:'published',offer_type:'rent',city:'Other'}];
 let r=homepagePreview(site,items,new URLSearchParams('locale=no&max=350000'));assert.equal(r.count,2);assert.equal(r.matchingCount,1);assert.deepEqual(r.items[0].coordinates,[-0.5,38]);assert.equal(r.items[0].image,'/__wset-property-image/A/01.webp');r=homepagePreview(site,items,new URLSearchParams('locale=no&refs=B&city=Rojales'));assert.equal(r.items[0].coordinates,null);assert.equal(r.items[0].reference,'B');assert.equal(homepagePreview(site,null,new URLSearchParams('locale=no')).count,0);assert.equal(homepagePreview(site,items,new URLSearchParams('locale=invalid')),null);
});
const all=['TEMPLATE','NORDIC','EXCLUSIVE','PROFESSIONAL','COASTAL','DYNAMIC','EXPLORER','CINEMATIC','INTERACTIVE','EDITORIAL'];
for(const name of all){const archive=process.env['WSET_TEST_'+name+'_ZIP'];test(`Actual ${name}: unsaved text/image refresh, asset bytes, and dynamic preview where supported`,{skip:!archive},async t=>{
 const root=await dir(t);const imported=await importEditableProject({archive,projectsDir:join(root,'Projects'),freshTemplateProject:true});let p=await readDesignerProject(imported.root);const server=await startDesignerPreview({getSite:()=>p.site,getRoot:()=>p.root,getTemplate:()=>p.template});t.after(()=>server.close());const locale=p.site.defaultLanguage,path=`/__designer-preview/${locale}/home/`,edit=command=>p.site=withTemplateRenderer(p.template,()=>applyEditorCommand(p.site,command).site);
 const before=await readFile(join(p.root,'project/website.json'));let r=await fetch(server.url+path+'?rev=1');assert.equal(r.status,200);const first=await r.text();assert.match(first,/<main id="main">/);
 edit({action:'content:update',pageId:'home',field:'heroTitle',locale,value:'WSET-PREVIEW-19-'+name});
 await copyFile(join(p.root,'public/assets/hero.webp'),join(p.root,'public/assets/audit-new-hero.webp'));edit({action:'media:slot',key:'hero',src:'/assets/audit-new-hero.webp'});
 r=await fetch(server.url+path+'?rev=2');assert.equal(r.status,200);const after=await r.text();assert(after.includes('WSET-PREVIEW-19-'+name));assert(after.includes('/assets/audit-new-hero.webp'));assert.notEqual(after,first);assert.deepEqual(await asBuffer(await fetch(server.url+'/assets/audit-new-hero.webp')),await readFile(join(p.root,'public/assets/audit-new-hero.webp')));assert.deepEqual(await readFile(join(p.root,'project/website.json')),before);
 if(rendererHints(p.template).homepageMode==='dynamic'){
  const hero=p.site.sitePages.find(x=>x.id==='home').sections.find(x=>x.slot==='hero');const video=await importHeroVideo(p.root,fixture('webm'));edit({action:'section:update',pageId:'home',id:hero.id,field:'dynamicVideo',value:video});edit({action:'section:update',pageId:'home',id:hero.id,field:'nordicHeroMode',value:'video'});
  r=await fetch(server.url+path+'?rev=3');assert.equal(r.status,200);assert.match(r.headers.get('content-security-policy'),/connect-src 'self'/);assert((await r.text()).includes(`data-video-src="${video}"`));const media=await fetch(server.url+video,{headers:{Range:'bytes=0-19'}});assert.equal(media.status,206);assert.deepEqual(await asBuffer(media),(await readFile(fixture('webm'))).subarray(0,20));assert((await withTemplateRenderer(p.template,()=>readMediaCatalog(p.site,p.root))).some(m=>m.src===video&&m.used&&m.kind==='video'));
  const originalJs=await readFile(join(p.root,'public/site.js'),'utf8'),previewJs=await (await fetch(server.url+'/site.js')).text();assert.notEqual(originalJs,previewJs);assert(!previewJs.includes("if(editor||!/^[a-z]{2,3}$/.test(locale))continue;"));assert.doesNotThrow(()=>new Script(previewJs));assert.equal(await readFile(join(p.root,'public/site.js'),'utf8'),originalJs);
  const api=server.url+'/api/property/homepage.php?locale='+locale;let data=await (await fetch(api)).json();assert.equal(data.count,0);const folder=join(p.root,'project/property-feeds/Existing');await mkdir(folder,{recursive:true});await writeFile(join(folder,'preview.xml'),exampleOwnXML());data=await (await fetch(api)).json();assert.equal(data.count,1);assert.equal(data.items[0].reference,'CBPM-001');assert.equal(data.preview,true);assert.equal((await (await fetch(api+'&city=NOT-A-CITY')).json()).matchingCount,0);assert.equal((await fetch(api,{method:'POST'})).status,405);assert.equal((await fetch(server.url+'/api/contact.php')).status,404);
 }else{assert.equal((await fetch(server.url+'/api/property/homepage.php?locale='+locale)).status,404);}
 await persistDesignerProject(p);const reopened=await readDesignerProject(p.root);assert.equal(reopened.site.brand.images.hero,'/assets/audit-new-hero.webp');
});}

test('STEP4: homepage development filters, pagination, and approval-only photos',()=>{
 const site=seed();site.sitePages.find(p=>p.id==='properties').enabled=true;
 const row={publication_status:'published',offer_type:'sale',new_build:1,reference:'A',city:'Rojales',property_type:'Villa',beds:3,baths:2,price:300000,currency:'EUR',images:[{kind:'photo',license_status:'unverified',source_url:'https://cdn.vendor.com/a.jpg'}]};
 const items=Array.from({length:15},(_,i)=>({...row,id:i+1,price:300000+i}));items.push({...row,id:20,marking:{visible:false}},{...row,id:21,publication_restricted:true},{...row,id:22,new_build:0});
 const r=homepagePreview(site,items,new URLSearchParams('locale=no&catalogue=developments&type=Villa&beds=3&sort=price_asc&offset=12'));
 assert.equal(r.count,15);assert.equal(r.offset,12);assert.deepEqual(r.cities,['Rojales']);assert.deepEqual(r.types,['Villa']);assert.equal(r.items.length,3);assert.equal(r.items[0].id,'13');assert.equal(r.items[0].image,null);
});
