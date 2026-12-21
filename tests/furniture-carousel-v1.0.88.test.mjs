import nodeTest from 'node:test';
import {nativeTest} from './helpers/native-test-renderer.mjs';
const test=(name,fn)=>nodeTest(name,nativeTest(fn));
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {activeRenderer} from '../designer/core/renderer-runtime.mjs';
const renderFurnitureMain=(...args)=>activeRenderer().renderFurnitureMain(...args);
import {buildFurniturePrivateFiles,installFurniturePublicRuntime} from '../designer/core/furniture-private-publication.mjs';
const SUP='supplier-fixture';
const makePackage=i=>({id:`package-${i}`,slug:`package-${i}`,supplierId:SUP,status:'published',category:i%3===0?'outdoor':'complete',title:{no:`Pakke ${i}`,en:`Package ${i}`},summary:{no:'Testpakke',en:'Test package'},price:{kind:'fixed',currency:'EUR',amount:5000+i},media:{cover:'/assets/cover.webp',gallery:[]}});
const site=packages=>({defaultLanguage:'no',languages:[{code:'no',enabled:true},{code:'en',enabled:true}],brand:{images:{hero:'/assets/hero.webp'}},sitePages:[{id:'home',slug:'home',enabled:true},{id:'furniture',slug:'mobler-interior',enabled:true,sections:[{id:'furniture-hero',enabled:true,image:'/assets/hero.webp'}]}],furnitureCatalog:{version:1,suppliers:[{id:SUP,name:'Supplier',status:'active'}],packages}});
const home=locale=>`<!doctype html><html lang="${locale}"><head><title>Home</title><meta name="description" content="Homepage"></head><body><header>Site header</header><main id="main"><p>Homepage</p></main><footer>Site footer</footer></body></html>`;
const pub=()=>new Map([['no/index.html',Buffer.from(home('no'))],['en/index.html',Buffer.from(home('en'))],['assets/css/furniture-packages.css',Buffer.from('/* css */')],['assets/js/furniture-packages.js',Buffer.from('/* js */')],['assets/images/hero.webp',Buffer.from('hero')]]);

test('responsive carousel renders all cards and keyboard-labelled arrows for every language',()=>{
 const s=site(Array.from({length:13},(_,i)=>makePackage(i+1)));
 for(const locale of ['no','en']){
  const html=renderFurnitureMain(s,locale,'furniture').html;
  assert.equal((html.match(/data-furn-card/g)||[]).length,13);
  assert.match(html,/data-furn-carousel-track/);
  assert.match(html,/data-furn-carousel-prev/);
  assert.match(html,/data-furn-carousel-next/);
  assert.match(html,/data-furn-filter="outdoor"/);
  assert.doesNotMatch(html,/cbpm-furn-grid/);
  assert.match(html,/data-furn-carousel[^>]*role="region"/);
 }
});

test('empty catalogue has hidden carousel scaffold, localized count and no fabricated demo cards',()=>{
 const result=renderFurnitureMain(site([]),'no','furniture').html;
 assert.match(result,/data-furn-carousel hidden/);
 assert.match(result,/<!--WSET_FURNITURE_CARDS-->/);
 assert.match(result,/0 møbelpakker/);
 assert.match(result,/Ingen publiserte møbelpakker ennå/);
 assert.doesNotMatch(result,/data-furn-card/);
});

test('website PHP uses current private catalogue, translated labels, and exported hero image',async t=>{
 if(spawnSync('php',['-v'],{encoding:'utf8'}).status!==0){t.skip('PHP CLI unavailable');return;}
 const all=site(Array.from({length:13},(_,i)=>makePackage(i+1))),empty=site([]),publicFiles=pub();
 for(const locale of ['no','en'])publicFiles.set(`${locale}/mobler-interior/index.html`,Buffer.from(home(locale).replace(/<main id="main">[\s\S]*?<\/main>/,renderFurnitureMain(empty,locale,'furniture').html)));
 installFurniturePublicRuntime(publicFiles,empty);
 assert.equal(publicFiles.has('no/mobler-interior/index.html'),false);
 assert.match(publicFiles.get('no/mobler-interior/index.php').toString(),/data-furn-carousel/);
 const privateFiles=(await buildFurniturePrivateFiles(all,async()=>Buffer.from('image fixture'))).files;
 const dir=await mkdtemp(join(tmpdir(),'wset-carousel-test-'));
 try{
  for(const [name,bytes] of publicFiles){const file=join(dir,'www',name);await mkdir(join(file,'..'),{recursive:true});await writeFile(file,bytes);}
  for(const [name,bytes] of privateFiles){if(name.endsWith('/'))continue;const file=join(dir,name);await mkdir(join(file,'..'),{recursive:true});await writeFile(file,bytes);}
  for(const locale of ['no','en']){
   const file=join(dir,'www',locale,'mobler-interior','index.php');
   const lint=spawnSync('php',['-l',file],{encoding:'utf8'});
   assert.equal(lint.status,0,lint.stderr);
   const result=spawnSync('php',[file],{encoding:'utf8'});
   assert.equal(result.status,0,result.stderr);
   assert.equal((result.stdout.match(/data-furn-card/g)||[]).length,13);
   assert.match(result.stdout,/src="\/assets\/images\/hero.webp"/);
   assert.match(result.stdout,/data-furn-carousel-track/);
   assert.doesNotMatch(result.stdout,/WSET_FURNITURE_CARDS/);
   assert.doesNotMatch(result.stdout,/cbpm-furn-empty/);
   assert.match(result.stdout,locale==='no'?/13 møbelpakker/:/13 furniture packages/);
   assert.doesNotMatch(result.stdout,/furniture_packages/);
  }
 }finally{await rm(dir,{recursive:true,force:true});}
});
