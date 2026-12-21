import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,mkdir,writeFile,rm,symlink} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {normalizeRentalCatalog,parseRentalManifest,readRentalFolder,readRentalArchive,buildRentalPrivateFiles,rentalDeploymentZip} from '../designer/core/rental-catalog.mjs';
import {RENTALS_ROOT,RENTAL_IMPORT_DIRS,normalizeImportDirectories,assertWebsiteImportLayout} from '../designer/core/import-storage-layout.mjs';
import {stripRentalWebsiteData,stripFurnitureWebsiteData} from '../designer/core/import-storage-runtime.mjs';
import {writeZip,readSafeProjectZipEntries} from '../designer/core/project-archive.mjs';
import {websitePlan,archiveDigests} from '../designer/core/server-publication.mjs';
import {verifyManualZips} from '../designer/core/website-generator.mjs';
const B=s=>Buffer.from(s);
const json=await readFile(new URL('../examples/rental-import-example.json',import.meta.url));
const xml=await readFile(new URL('../examples/rental-import-example.xml',import.meta.url));
const catalog=()=>parseRentalManifest(json,'rentals.json');
// Valid 1x1 PNG fixture; format-specific sample WebP header for these data-path tests.
const webp=Buffer.from('5249464618000000574542505650384c0b0000002f000000000710fd8ffe0700','hex');
const imagesFor=c=>new Map(c.rentals.flatMap(r=>[r.media.cover,...r.media.gallery]).map(n=>[n,webp]));
const data=()=>{const c=catalog();return {catalog:c,images:imagesFor(c)};};
const archive=(c,manifest='rentals.json')=>writeZip([{name:manifest,bytes:manifest.endsWith('xml')?xml:B(JSON.stringify(c))},...[...imagesFor(c)].map(([name,bytes])=>({name,bytes}))]);

test('canonical JSON and XML produce identical six-home catalogue, independent languages, EUR and demo labels',()=>{
 const c=catalog();assert.deepEqual(c,parseRentalManifest(xml,'rentals.xml'));assert.equal(c.rentals.length,6);
 for(const r of c.rentals){assert.equal(r.isDemo,true);assert.equal(r.price.currency,'EUR');assert.deepEqual(Object.keys(r.description),['no','en','es']);assert.ok(!Object.hasOwn(r,'availability'));}
 const extra=catalog();extra.rentals[0].description.de='Deutsch';assert.equal(normalizeRentalCatalog(extra).rentals[0].description.de,'Deutsch');
});
test('reject invalid data, duplicate IDs/slugs, non-EUR, cross-property paths and booking assertions',()=>{
 const mutants=[c=>c.rentals.push(c.rentals[0]),c=>c.rentals[1].id=c.rentals[0].id.toLowerCase(),c=>c.rentals[1].slug=c.rentals[0].slug,c=>c.rentals[0].price.currency='NOK',c=>c.rentals[0].media.cover='images/RNT-002/01.webp',c=>c.rentals[0].media.cover='images/RNT-001/../../secret.webp',c=>c.rentals[0].media.cover='images/RNT-001/CON.webp',c=>c.rentals[0].availability='confirmed',c=>c.rentals[0].guests=0,c=>c.rentals[0].price.from=12.345,c=>delete c.rentals[0].isDemo];
 for(const mutate of mutants){const c=catalog();mutate(c);assert.throws(()=>normalizeRentalCatalog(c),/Utleiekatalog/);}
 assert.throws(()=>parseRentalManifest(B('<!DOCTYPE rentalCatalog [<!ENTITY x SYSTEM "file:///etc/passwd">]><rentalCatalog version="1"/>'),'rentals.xml'),/DOCTYPE/);
 assert.throws(()=>parseRentalManifest(B(xml.toString().replace('<guests>6</guests>','<guests>6</guests><guests>7</guests>')),'rentals.xml'),/duplisert/);
});
test('source ZIP accepts either manifest and rejects missing, extra and mismatched images',async()=>{
 const c=catalog();const j=await readRentalArchive(archive(c)),x=await readRentalArchive(archive(c,'rentals.xml'));assert.deepEqual(j,x);
 await assert.rejects(readRentalArchive(writeZip([{name:'rentals.json',bytes:json}])),/bilde/);
 await assert.rejects(readRentalArchive(writeZip([{name:'rentals.json',bytes:json},{name:'unexpected.php',bytes:B('evil')}])),/uventet ZIP-fil/);
 const bad=data();bad.images.set(c.rentals[0].media.cover,B('not an image but more than 16 bytes'));assert.throws(()=>buildRentalPrivateFiles(bad),/filtype/);
});
test('folder input loads each property image and rejects a symlink, without touching source files',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'wset-rental-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 await writeFile(join(dir,'rentals.json'),json);await writeFile(join(dir,'rentals.xml'),xml);
 for(const [name,bytes] of imagesFor(catalog())){await mkdir(join(dir,name,'..'),{recursive:true});await writeFile(join(dir,name),bytes);}
 assert.deepEqual(await readRentalFolder(dir),await readRentalFolder(dir,'rentals.xml'));
 const name=catalog().rentals[0].media.cover;await rm(join(dir,name));await assert.rejects(readRentalFolder(dir));
 if(process.platform!=='win32'){await symlink(join(dir,'rentals.json'),join(dir,name));await assert.rejects(readRentalFolder(dir),/Utrygg/);}
 assert.deepEqual(await readFile(join(dir,'rentals.json')),json);
});
test('private rental export publishes only selected visible records, paths and media; no drafts',()=>{
 const d=data();d.catalog.rentals[1].status='draft';d.catalog.rentals[2].status='disabled';
 const f=buildRentalPrivateFiles(d),c=JSON.parse(f.get(RENTALS_ROOT+'rentals.json'));assert.equal(c.rentals.length,4);
 assert.ok([...f.keys()].every(n=>n.startsWith(RENTALS_ROOT)));for(const n of RENTAL_IMPORT_DIRS)assert.ok(f.has(n));
 for(const r of c.rentals){for(const part of ['images','documents','floorplans','videos'])assert.ok(f.has(`${RENTALS_ROOT}${part}/${r.id}/`));for(const n of r.media.gallery)assert.ok(f.get(RENTALS_ROOT+n)?.length);}
 assert.ok(![...f.keys()].some(n=>n.includes('RNT-002/')||n.includes('RNT-003/')));
 assert.equal(readSafeProjectZipEntries(rentalDeploymentZip(d),{deployment:true}).length,f.size);
});
test('empty catalogue is valid and exports no fabricated listings',()=>{const d=data();d.catalog.rentals=[];const f=buildRentalPrivateFiles(d);assert.deepEqual(JSON.parse(f.get(RENTALS_ROOT+'rentals.json')).rentals,[]);assert.equal(f.size,RENTAL_IMPORT_DIRS.length+1);});
test('website archive installs empty rental folders without packaging the catalogue or affecting property/furniture',()=>{
 const base=normalizeImportDirectories(new Map([['app/properties/cbpm-repository.php',B('php')],['storage/imports/Existing/source.xml',B('xml')],...buildRentalPrivateFiles(data())]));
 assert.throws(()=>assertWebsiteImportLayout(base),/Utleiedata/);
 const cleaned=stripRentalWebsiteData(stripFurnitureWebsiteData(base));assertWebsiteImportLayout(cleaned);
 assert.ok(cleaned.has('storage/imports/Property/Existing/source.xml'));assert.ok(cleaned.has('storage/imports/Interior/Furniture/'));
 assert.deepEqual([...cleaned.keys()].filter(n=>n.startsWith(RENTALS_ROOT)).sort(),[...RENTAL_IMPORT_DIRS].sort());
 const old=new Map([...cleaned].filter(([n])=>!n.startsWith(RENTALS_ROOT)));assertWebsiteImportLayout(old);
 const partial=new Map(old);partial.set(RENTALS_ROOT,B(''));assert.throws(()=>assertWebsiteImportLayout(partial),/mangler/);
});
test('normal website transfer creates rental folders with preserve policy; no rental file operations',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'wset-rental-plan-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const pub=new Map([['index.html',B('index')],['assets/css/styles.css',B('body{}')],['assets/js/site.js',B('x')],['assets/images/hero.webp',webp]]);
 const priv=stripRentalWebsiteData(normalizeImportDirectories(new Map([['app/properties/cbpm-repository.php',B('php')],...buildRentalPrivateFiles(data())])));
 const p=join(dir,'public.zip'),q=join(dir,'private.zip');const zip=m=>writeZip([...m].map(([name,bytes])=>({name,bytes})));await writeFile(p,zip(pub));await writeFile(q,zip(priv));
 verifyManualZips(zip(pub),zip(priv),{sitePages:[{id:'properties',enabled:false}],smartAssistant:{enabled:false}});
 const plan=await websitePlan({publicZip:p,privateZip:q,digests:await archiveDigests(p,q),accountRoot:'/account',webRoot:'www'});
 const rows=plan.rows.filter(r=>r.dest.startsWith('/account/'+RENTALS_ROOT.slice(0,-1)));assert.equal(rows.length,RENTAL_IMPORT_DIRS.length);assert.ok(rows.every(r=>r.type==='directory'&&r.policy==='preserve'&&r.private));
});

test('Rental Preview serves the local catalogue and referenced published media, without executing template PHP',async t=>{
 const {rentalPreviewResponse}=await import('../designer/core/preview-server.mjs');
 const root=await mkdtemp(join(tmpdir(),'wset-rental-preview-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const base=join(root,'project/property-feeds/Rentals'),site={sitePages:[{id:'rental-listings',enabled:true}]};
 await mkdir(join(root,'public/api/rentals'),{recursive:true});await writeFile(join(root,'public/api/rentals/catalogue.php'),'<?php exit;');await mkdir(base,{recursive:true});
 const request=(params='',current=site)=>rentalPreviewResponse(root,current,new URLSearchParams(params));
 assert.deepEqual(JSON.parse((await request()).bytes).rentals,[]);
 const c=catalog();c.rentals[1].status='draft';await writeFile(join(base,'rentals.json'),JSON.stringify(c));
 for(const [name,bytes] of imagesFor(c)){await mkdir(join(base,name,'..'),{recursive:true});await writeFile(join(base,name),bytes);}
 let response=await request();assert.equal(response.status,200);assert.deepEqual(JSON.parse(response.bytes).rentals,c.rentals.filter(r=>r.status==='published'));
 response=await request('image='+encodeURIComponent(c.rentals[0].media.cover));assert.equal(response.status,200);assert.deepEqual(response.bytes,webp);
 for(const img of [c.rentals[1].media.cover,'../website.json','images/RNT-001/unused.webp'])assert.equal((await request('image='+encodeURIComponent(img))).status,404);
 assert.equal((await request('',{sitePages:[]})).status,404);
 await rm(join(base,'rentals.json'));await writeFile(join(base,'rentals.xml'),xml);assert.deepEqual(JSON.parse((await request()).bytes),catalog());
 await writeFile(join(base,'rentals.json'),'{bad');assert.equal((await request()).status,503); // no fallback over corrupt JSON
});
