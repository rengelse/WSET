import {nativeTest,nativeRoot,trustedExecutor} from './helpers/native-test-renderer.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {activePages,staticRoutes,validateSiteProject} from '../designer/engines/cbpm-astro-v1/lib/site-project.mjs';
import {installFurniturePublicRuntime,buildFurniturePrivateFiles} from '../designer/core/furniture-private-publication.mjs';
import {verifyPublicationRoutes,zipFiles} from '../designer/core/website-generator.mjs';
import {websitePlan,sha256} from '../designer/core/server-publication.mjs';
import {writeZip} from '../designer/core/project-archive.mjs';

const pkg={id:'pack-one',slug:'demo-coastal-essentials',supplierId:'supplier-one',status:'published',title:{no:'Demo-pakken'},summary:{no:'Demo-beskrivelse'},media:{cover:'/assets/furniture-photo.webp',gallery:[]},rooms:[],price:{currency:'EUR',kind:'fixed',amount:5000},category:'complete'};
const site=packages=>({schemaVersion:1,defaultLanguage:'no',languages:[{code:'no',enabled:true}],sitePages:[{id:'home',slug:'home',enabled:true,sections:[]},{id:'properties',slug:'eiendommer',enabled:false,sections:[]},{id:'furniture',slug:'mobler-interior',enabled:true,sections:[]}],furnitureCatalog:{version:1,suppliers:[{id:'supplier-one',status:'active',name:'Testleverandør'}],packages},brand:{}});
const shell=(main='<main id="main">old listing with content</main>')=>Buffer.from(`<!doctype html><html lang="no"><head><title>Interior</title><meta name="description" content="Furniture"></head><body>${main}</body></html>`);
const publicBase=()=>new Map([['index.html',shell()],['no/index.html',shell()],['no/mobler-interior/index.html',shell()]]);

test('v1.0.77 website shell is published before any furniture packages exist',nativeTest(()=>{
 const s=site([]);
 assert.ok(activePages(s).some(p=>p.id==='furniture'));
 assert.ok(staticRoutes(s).some(r=>r.slug==='no/mobler-interior'));
 const pub=publicBase();
 assert.equal(verifyPublicationRoutes(pub,s,{structure:false}),3);
 const result=installFurniturePublicRuntime(pub,s);
 assert.equal(result.routes,2);
 assert.ok(pub.has('no/mobler-interior/index.php'));
 assert.equal(pub.has('no/mobler-interior/index.html'),false);
 assert.ok(pub.has('no/mobler-interior/pakke.php'));
 assert.ok(pub.has('api/furniture/image.php'));
 assert.equal(verifyPublicationRoutes(pub,s,{structure:false,furnitureDynamic:true}),3);
 assert.ok(![...pub.keys()].some(name=>name.includes('storage/imports/Interior/Furniture/')));
}));

test('v1.0.77 original template-generated package pages are accepted only temporarily, then completely stripped',nativeTest(()=>{
 const s=site([pkg]);
 const pub=publicBase();
 const detail='no/mobler-interior/demo-coastal-essentials/index.html';
 pub.set(detail,shell('<main id="main">PRIVATE PACKAGE BODY</main>'));
 pub.set('assets/furniture/pack-one/images/furniture-photo.webp',Buffer.from('PHOTO'));
 assert.throws(()=>verifyPublicationRoutes(pub,s,{structure:false}),/Uventet eller skjult side/);
 assert.doesNotThrow(()=>verifyPublicationRoutes(pub,s,{structure:false,allowGeneratedFurnitureDetails:true}));
 const rawUnexpected=new Map(pub);rawUnexpected.set('no/mobler-interior/unknown/index.html',shell());
 assert.throws(()=>verifyPublicationRoutes(rawUnexpected,s,{structure:false,allowGeneratedFurnitureDetails:true}),/Uventet eller skjult side/);
 const result=installFurniturePublicRuntime(pub,s);
 assert.equal(result.routes,2);
 assert.ok(pub.has('no/mobler-interior/index.php'));
 assert.ok(!pub.has(detail));
 assert.ok(!pub.has('assets/furniture/pack-one/images/furniture-photo.webp'));
 assert.ok(![...pub.values()].some(bytes=>bytes.toString().includes('PRIVATE PACKAGE BODY')));
 assert.doesNotThrow(()=>verifyPublicationRoutes(pub,s,{structure:false,furnitureDynamic:true}));
 pub.set('no/mobler-interior/unknown/index.html',shell());
 assert.throws(()=>verifyPublicationRoutes(pub,s,{structure:false,furnitureDynamic:true}),/Uventet eller skjult side/);

}));

test('v1.0.77 independent site validation does not depend on furniture-only image files',async()=>{
 const root=await mkdtemp(join(tmpdir(),'wset-v77-validate-'));
 try{
  const s=site([pkg]);
  const normal=validateSiteProject(s,{root});
  const independent=validateSiteProject(s,{root,independentFurniture:true});
  assert.ok(normal.errors.some(e=>e.includes('furniture-photo.webp')));
  assert.ok(!independent.errors.some(e=>e.includes('furniture-photo.webp')));
 }finally{await rm(root,{recursive:true,force:true});}
});

test('v1.0.77 website publish plan rejects any Furniture catalogue payload; dedicated transfer still owns those files',async()=>{
 const root=await mkdtemp(join(tmpdir(),'wset-v77-plan-'));
 try{
  const pub=writeZip([{name:'index.html',bytes:shell()},{name:'assets/css/styles.css',bytes:Buffer.from('css')}]);
  const priv=writeZip([{name:'app/properties/cbpm-repository.php',bytes:Buffer.from('<?php ?>')},...['storage/imports/','storage/imports/Property/','storage/imports/Property/New/','storage/imports/Property/Existing/','storage/imports/Property/Existing/images/','storage/imports/Interior/','storage/imports/Interior/Furniture/'].map(name=>({name,bytes:Buffer.alloc(0)})),{name:'storage/imports/Interior/Furniture/wset-furniture-catalog.json',bytes:Buffer.from('{}')}],{privateFiles:true});
  const publicZip=join(root,'01.zip'),privateZip=join(root,'02.zip');
  await Promise.all([writeFile(publicZip,pub),writeFile(privateZip,priv)]);
  await assert.rejects(()=>websitePlan({publicZip,privateZip,digests:[sha256(pub),sha256(priv)],accountRoot:'/home/client',webRoot:'www'}),/Møbeldata skal publiseres separat/);
 }finally{await rm(root,{recursive:true,force:true});}
});

test('v1.0.77 freshly deployed empty shell serves 200-compatible HTML, then picks up the separately published catalogue',nativeTest(async t=>{
 if(spawnSync('php',['-v'],{encoding:'utf8'}).status!==0){t.skip('PHP CLI unavailable');return;}
 const root=await mkdtemp(join(tmpdir(),'wset-v77-php-'));
 try{
  const s=site([pkg]),pub=publicBase();
  installFurniturePublicRuntime(pub,s);
  for(const [name,bytes] of pub){const path=join(root,'www',name);await mkdir(join(path,'..'),{recursive:true});await writeFile(path,bytes);}
  const script=(file,args)=>{
   const path=join(root,'www',file);
   const out=spawnSync('php',['-r',`$_GET=${args}; include ${JSON.stringify(path)};`],{encoding:'utf8'});
   assert.equal(out.status,0,out.stderr);return out.stdout;
  };
  const listing='no/mobler-interior/index.php';
  assert.match(script(listing,'[]'),/Møbelpakker|furniture packages|Furniture & Interiors|mobler/i);
  assert.ok(!script(listing,'[]').includes('Demo-pakken'));
  assert.equal(script('no/mobler-interior/pakke.php',"['slug'=>'demo-coastal-essentials']"),'');
  const files=(await buildFurniturePrivateFiles(s,async()=>Buffer.from('SINGLE-FURNITURE-IMAGE'))).files;
  for(const [name,bytes] of files){if(name.endsWith('/'))continue;const path=join(root,name);await mkdir(join(path,'..'),{recursive:true});await writeFile(path,bytes);}
  assert.match(script(listing,'[]'),/Demo-pakken/);
  assert.match(script('no/mobler-interior/pakke.php',"['slug'=>'demo-coastal-essentials']"),/Demo-pakken/);
 }finally{await rm(root,{recursive:true,force:true});}
}));
