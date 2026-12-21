import {nativeTest,nativeRoot,trustedExecutor} from './helpers/native-test-renderer.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm,cp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {buildFurniturePrivateFiles,installFurniturePublicRuntime,furnitureExportEntries} from '../designer/core/furniture-private-publication.mjs';
import {furniturePlan} from '../designer/core/server-publication.mjs';
import {writeZip} from '../designer/core/project-archive.mjs';
import {zipFiles,verifyPublicationRoutes} from '../designer/core/website-generator.mjs';

const supplier={id:'supplier-example',name:'Leverandør',status:'active'};
const pack=(id,slug,opts={})=>({id,slug,supplierId:supplier.id,status:'published',title:{no:'Møbelpakke '+slug},summary:{no:'Komplett pakke'},price:{currency:'EUR',kind:'fixed',amount:14900},category:'complete',media:{cover:'/assets/shared.webp',gallery:['/assets/shared.webp']},rooms:[{id:'room-1',title:{no:'Stue'},items:[{id:'item-1',label:{no:'Sofa'},image:'/assets/shared.webp',quantity:1}]}],...opts});
const site=packages=>({defaultLanguage:'no',languages:[{code:'no',enabled:true}],sitePages:[{id:'furniture',enabled:true,slug:'mobler-interior',sections:[]}],furnitureCatalog:{version:1,suppliers:[supplier],packages}});
const shell=(body='<main id="main">Old listing</main>')=>`<!doctype html><html lang="no"><head><meta name="description" content="Old listing"><title>Old listing</title></head><body>${body}</body></html>`;

test('Furniture full-export private catalog and distinct image per package use the same paths',nativeTest(async()=>{
 const s=site([pack('package-one','package-one'),pack('package-two','package-two'),pack('draft-one','draft-one',{status:'draft'})]);
 const result=await buildFurniturePrivateFiles(s,async()=>Buffer.from('identical shared source'));
 const folder='storage/imports/Interior/Furniture/';
 assert.equal(result.packages.length,2);
 assert.equal(result.files.get(folder+'packages/package-one/images/shared.webp').toString(),'identical shared source');
 assert.equal(result.files.get(folder+'packages/package-two/images/shared.webp').toString(),'identical shared source');
 assert.equal(result.files.has(folder+'packages/draft-one/package.json'),false);
 const catalog=JSON.parse(result.files.get(folder+'wset-furniture-catalog.json').toString());
 assert.equal(catalog.format,'wset-furniture-catalog-v2');
 assert.deepEqual(catalog.packages.map(p=>p.id),['package-one','package-two']);
 assert.equal(catalog.packages[0].file,'packages/package-one/package.json');
 assert.equal(JSON.parse(result.files.get(folder+'packages/package-one/package.json')).id,'package-one');
 const card=result.files.get(folder+'packages/package-one/fragments/no/card.html').toString();
 assert.match(card,/package=package-one&amp;file=shared\.webp/);
 assert.match(card,/\/no\/mobler-interior\/pakke\.php\?slug=package-one/);
 const details=result.files.get(folder+'packages/package-two/fragments/no/detail.html').toString();
 assert.match(details,/package=package-two&amp;file=shared\.webp/);
 assert.doesNotMatch(details,/src="\/assets\/shared\.webp"/);
}));

test('Full website exports public PHP routes but never duplicate assets/furniture',nativeTest(async()=>{
 const s=site([pack('package-one','package-one'),pack('package-two','package-two')]);
 const files=(await buildFurniturePrivateFiles(s,async()=>Buffer.from('photo'))).files;
 const pub=new Map([['no/mobler-interior/index.html',Buffer.from(shell())],['no/mobler-interior/package-one/index.html',Buffer.from(shell())],['assets/furniture/package-one/images/shared.webp',Buffer.from('OLD')],['api/property/listing.php',Buffer.from('<?php // must stay unchanged ?>')]]);
 const oldProperty=pub.get('api/property/listing.php');
 assert.equal(installFurniturePublicRuntime(pub,s,files).routes,2);
 assert.ok(pub.has('no/mobler-interior/index.php'));
 assert.ok(pub.has('no/mobler-interior/pakke.php'));
 assert.equal(pub.has('no/mobler-interior/index.html'),false,'The public furniture directory must have a single index.php');
 assert.equal(pub.has('no/mobler-interior/package-one/index.html'),false);
 assert.match(pub.get('no/mobler-interior/pakke.php').toString(),/\$pageTitle/);
 assert.ok(pub.has('api/furniture/image.php'));
 assert.equal(pub.has('assets/furniture/package-one/images/shared.webp'),false);
 assert.equal(pub.get('api/property/listing.php'),oldProperty);
}));

test('Independent Furniture transfer reproduces exactly the full-export private files',nativeTest(async()=>{
 const temp=await mkdtemp(join(tmpdir(),'wset-furniture-private-'));
 try{
  await cp(nativeRoot,temp,{recursive:true});await mkdir(join(temp,'public','assets'),{recursive:true});await writeFile(join(temp,'public','assets','shared.webp'),Buffer.from('photo'));
  const s=site([pack('package-one','package-one')]);
  const full=(await buildFurniturePrivateFiles(s,async()=>Buffer.from('photo'))).files;
  const separate=await furnitureExportEntries({root:temp,site:s},{executor:trustedExecutor});
  const transfer=new Map(separate.entries.filter(e=>e.name.startsWith('storage/imports/')).map(e=>[e.name,e.bytes]));
  for(const [name,bytes] of full)assert.deepEqual(transfer.get(name),bytes,'Mismatch: '+name);
  assert.equal(transfer.size,full.size);
  const zipped=writeZip(separate.entries,{privateFiles:true});
  assert.equal(zipFiles(zipped).has('assets/furniture/'),false);
  const plan=furniturePlan({result:separate,accountRoot:'/home/client',webRoot:'www'});
  assert.equal(plan.kind,'Furniture');
  assert.equal(plan.rows.find(r=>r.dest.endsWith('wset-furniture-catalog.json')).phase,3);
  assert.ok(plan.rows.every(r=>r.dest.startsWith('/home/client/storage/imports/Interior/Furniture/')||r.dest==='/home/client/storage/imports/Interior/Furniture'));
  assert.ok(plan.rows.every(r=>r.private===true));
 }finally{await rm(temp,{recursive:true,force:true});}
}));

test('Furniture-only publisher rejects files outside its private namespace',()=>{
 assert.throws(()=>furniturePlan({result:{entries:[{name:'storage/imports/Property/New/hack.xml',bytes:Buffer.from('a')}]},accountRoot:'/home/client',webRoot:'www'}),/Uventet møbelpubliseringsfil/);
});

test('Unpublishing all packages produces empty catalog for independent transfer',async()=>{
 const s=site([pack('package-one','package-one',{status:'archived'})]);
 const result=await buildFurniturePrivateFiles(s,async()=>{throw Error('should not load image')});
 assert.equal(JSON.parse(result.files.get('storage/imports/Interior/Furniture/wset-furniture-catalog.json')).packages.length,0);
});

test('Generated PHP scripts pass PHP syntax checks',nativeTest(async t=>{
 if(spawnSync('php',['-v'],{encoding:'utf8'}).status!==0){t.skip('PHP CLI unavailable');return;}
 const s=site([pack('package-one','package-one')]);
 const files=(await buildFurniturePrivateFiles(s,async()=>Buffer.from('photo'))).files;
 const pub=new Map([['no/mobler-interior/index.html',Buffer.from(shell())],['no/mobler-interior/package-one/index.html',Buffer.from(shell())]]);
 installFurniturePublicRuntime(pub,s,files);
 const dir=await mkdtemp(join(tmpdir(),'wset-furniture-php-'));
 try{for(const [name,bytes] of pub){if(!name.endsWith('.php'))continue;const path=join(dir,name);await mkdir(join(path,'..'),{recursive:true});await writeFile(path,bytes);const lint=spawnSync('php',['-l',path],{encoding:'utf8'});assert.equal(lint.status,0,`${name}: ${lint.stdout} ${lint.stderr}`);}}
 finally{await rm(dir,{recursive:true,force:true});}
}));

test('PHP actually reads private image and HTML fragments without public images',nativeTest(async t=>{
 if(spawnSync('php',['-v'],{encoding:'utf8'}).status!==0){t.skip('PHP CLI unavailable');return;}
 const temp=await mkdtemp(join(tmpdir(),'wset-furniture-deploy-'));
 try{
  const s=site([pack('package-one','package-one')]);
  const priv=(await buildFurniturePrivateFiles(s,async()=>Buffer.from('PRIVATE-FURNITURE-IMAGE'))).files;
  const pub=new Map([['no/mobler-interior/index.html',Buffer.from(shell())]]);
  installFurniturePublicRuntime(pub,s,priv);
  for(const [name,bytes] of priv){if(name.endsWith('/'))continue;const path=join(temp,name);await mkdir(join(path,'..'),{recursive:true});await writeFile(path,bytes);}
  for(const [name,bytes] of pub){const path=join(temp,'www',name);await mkdir(join(path,'..'),{recursive:true});await writeFile(path,bytes);}
  const script=(rel,request)=>{
   const path=join(temp,'www',rel);
   const code=`$_GET=${request}; include ${JSON.stringify(path)};`;
   const result=spawnSync('php',['-r',code],{encoding:'utf8'});
   assert.equal(result.status,0,result.stderr);
   return result.stdout;
  };
  const image=script('api/furniture/image.php',`['package'=>'package-one','file'=>'shared.webp']`);
  assert.equal(image,'PRIVATE-FURNITURE-IMAGE');
  const listing=script('no/mobler-interior/index.php','[]');
  assert.match(listing,/package=package-one&amp;file=shared\.webp/);
  const detail=script('no/mobler-interior/pakke.php',`['slug'=>'package-one']`);
  assert.match(detail,/Møbelpakke package-one/);
  assert.match(detail,/<main id="main" class="cbpm-furn-root"/);
  assert.equal(script('api/furniture/image.php',`['package'=>'package-one','file'=>'not-listed.webp']`),'');
  assert.equal(script('no/mobler-interior/pakke.php',`['slug'=>'unpublished']`),'');
 }finally{await rm(temp,{recursive:true,force:true});}
}));

test('STEP4: published furniture image and detail use configured private target',{skip:!nativeRoot},nativeTest(async()=>{
 const {mapImportPublicationPath,DEFAULT_IMPORT_TARGETS}=await import('../designer/core/import-storage-layout.mjs');const temp=await mkdtemp(join(tmpdir(),'wset-step4-furniture-'));
 try{const s=site([pack('package-one','package-one')]),targets={...DEFAULT_IMPORT_TARGETS,Furniture:'storage/imports/Custom/Furniture'};const files=(await buildFurniturePrivateFiles(s,async()=>Buffer.from('STEP4-IMAGE'))).files;const pub=new Map([['no/mobler-interior/index.html',Buffer.from(shell())]]);installFurniturePublicRuntime(pub,s,files);
 const put=async(p,b)=>{await mkdir(join(p,'..'),{recursive:true});await writeFile(p,b);};
 for(const [name,bytes] of files)if(!name.endsWith('/'))await put(join(temp,mapImportPublicationPath(name,targets)),bytes);
 for(const [name,bytes] of pub)await put(join(temp,'www',name),bytes);
 await put(join(temp,'storage/property/import-targets.json'),JSON.stringify(targets));await mkdir(join(temp,'app/properties'),{recursive:true});await cp(join(nativeRoot,'server/property/sync/cbpm-xml-folders.php'),join(temp,'app/properties/cbpm-xml-folders.php'));
 const run=(p,q)=>{const r=spawnSync('php',['-r',`$_GET=${q};include ${JSON.stringify(join(temp,'www',p))};`],{encoding:'utf8'});assert.equal(r.status,0,r.stderr);return r.stdout;};assert.equal(run('api/furniture/image.php',"['package'=>'package-one','file'=>'shared.webp']"),'STEP4-IMAGE');assert.match(run('no/mobler-interior/pakke.php',"['slug'=>'package-one']"),/Møbelpakke package-one/);
 }finally{await rm(temp,{recursive:true,force:true});}
}));
