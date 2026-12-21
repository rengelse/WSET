import {nativeFurniturePages} from './helpers/native-furniture-page.mjs';
import nodeTest from 'node:test';
import {nativeTest} from './helpers/native-test-renderer.mjs';
const test=(name,opts,fn)=>typeof opts==='function'?nodeTest(name,nativeTest(opts)):nodeTest(name,opts,nativeTest(fn));
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createPublicationStages} from '../designer/core/publication-stages.mjs';
import {runModulePublicationPipeline} from '../designer/core/module-publication-pipeline.mjs';
import {verifyPublicationManifest,zipFiles} from '../designer/core/website-generator.mjs';
import {SECURITY_MANIFEST} from '../designer/core/security-publication.mjs';
import {installFurniturePublicRuntime} from '../designer/core/furniture-private-publication.mjs';
import {writeZip} from '../designer/core/project-archive.mjs';

const b=text=>Buffer.from(text);
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const zip=(map,priv=false)=>writeZip([...map].map(([name,bytes])=>({name,bytes})),{privateFiles:priv});
const site={defaultLanguage:'no',brand:{shortName:'Fixture'},languages:[{code:'no',enabled:true}],sitePages:[
 {id:'home',slug:'home',enabled:true,sections:[]},{id:'properties',slug:'eiendommer',enabled:false,sections:[]},
 {id:'furniture',slug:'mobler-interior',enabled:true,sections:[]}
],furnitureCatalog:{version:1,suppliers:[],packages:[]},websiteAnalytics:{enabled:false},websiteSecurity:{enabled:false}};
const shell=locale=>`<!doctype html><html lang="${locale}"><head><title>Fixture</title><link rel="stylesheet" href="/assets/css/styles.css"></head><body><header class="site-header"><a class="brand" href="/no/">Fixture</a><nav><a href="/no/">Home</a></nav></header><main id="main">Original layout</main><footer class="footer">Fixture</footer><script src="/assets/js/site.js"></script></body></html>`;
async function makeInput(){
 const pub=new Map([['index.html',b(shell('no'))],['no/index.html',b(shell('no'))],
 ['assets/css/styles.css',b('/* styling */')],['assets/js/site.js',b('/* valid */')],
 ['assets/css/furniture-packages.css',b('/* furniture */')],['assets/js/furniture-packages.js',b('/* furniture */')],['assets/images/hero.webp',b('fixture-image')],['assets/furniture/test.webp',b('independently-published')]]);
 await nativeFurniturePages(pub,site);
 const manifest={schema:'fixture',files:Object.fromEntries([...pub].map(([path,bytes])=>[path,sha(bytes)]))};
 pub.set('cbpm-publication-manifest.json',b(JSON.stringify(manifest,null,2)+'\n'));
 const priv=new Map([['app/properties/cbpm-repository.php',b('<?php // fixture')],
 ['storage/imports/Property/New/',b('')],['storage/imports/Property/Existing/',b('')]]);
 return {archive:zip(pub),privateArchive:zip(priv,true),manifest,universalReports:[]};
}
function fakeProtect(){return {id:'fixture-website-security',phase:'protect',run:s=>{
 const pub=zipFiles(s.archive),priv=zipFiles(s.privateArchive);
 const embedded=pub.get('cbpm-publication-manifest.json');assert.ok(embedded);
 pub.delete('cbpm-publication-manifest.json');priv.set(SECURITY_MANIFEST,embedded);
 return {...s,archive:zip(pub),privateArchive:zip(priv,true)};
 }};}

test('Regression: writing furniture PHP after private manifest protection produces the reported mismatch',async()=>{
 const input=await makeInput(),pub=zipFiles(input.archive),priv=zipFiles(input.privateArchive),manifest=structuredClone(input.manifest);
 priv.set(SECURITY_MANIFEST,pub.get('cbpm-publication-manifest.json'));pub.delete('cbpm-publication-manifest.json');
 installFurniturePublicRuntime(pub,site);
 for(const [name,bytes] of pub)if(!name.endsWith('/'))manifest.files[name]=sha(bytes);
 for(const name of Object.keys(manifest.files))if(!pub.has(name))delete manifest.files[name];
 assert.throws(()=>verifyPublicationManifest(pub,manifest,priv),/Publiseringsmanifest i ZIP avviker fra sidefilen/);
});

test('Correct order: furniture PHP, manifest, then private Website Security relocation',async()=>{
 const steps=createPublicationStages({site,zipFiles,universalPayloads:[]});
 const furniture=steps.find(x=>x.id==='core-furniture-website');
 const security=steps.find(x=>x.id==='legacy-security');
 assert.equal(furniture.phase,'finalizePackage');assert.equal(security.phase,'protect');
 const executed=[];
 const stages=[...steps.filter(x=>x.id!=='legacy-security'),fakeProtect()];
 const result=await runModulePublicationPipeline(await makeInput(),stages,{validate:next=>{
  const pub=zipFiles(next.archive),priv=zipFiles(next.privateArchive);
  verifyPublicationManifest(pub,next.manifest,priv);
  executed.push(priv.has(SECURITY_MANIFEST)?'protected':'assembled');
 }});
 const pub=zipFiles(result.archive),priv=zipFiles(result.privateArchive);
 assert.deepEqual(executed,['assembled','assembled','protected']);
 assert.equal(pub.has('cbpm-publication-manifest.json'),false);
 assert.equal(pub.has('no/mobler-interior/index.html'),false);
 assert.ok(pub.get('no/mobler-interior/index.php')?.length);
 assert.ok(pub.get('no/mobler-interior/pakke.php')?.length);
 assert.equal(pub.has('assets/furniture/test.webp'),false);
 assert.ok(priv.has(SECURITY_MANIFEST));
 assert.deepEqual(JSON.parse(priv.get(SECURITY_MANIFEST)),result.manifest);
 verifyPublicationManifest(pub,result.manifest,priv);
});

test('Corrupt embedded manifest cannot be silently reconciled by furniture finalization',async()=>{
 const input=await makeInput(),pub=zipFiles(input.archive);
 pub.set('cbpm-publication-manifest.json',b(JSON.stringify({schema:'fixture',files:{}},null,2)+'\n'));
 const stages=createPublicationStages({site,zipFiles,universalPayloads:[]}).filter(s=>s.id==='core-furniture-website');
 await assert.rejects(runModulePublicationPipeline({...input,archive:zip(pub)},stages,{validate:()=>{}}),/avviker før siste publiseringssteg/);
});
