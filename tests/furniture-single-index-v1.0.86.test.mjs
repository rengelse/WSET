import nodeTest from 'node:test';
import {nativeTest} from './helpers/native-test-renderer.mjs';
import {activeRenderer} from '../designer/core/renderer-runtime.mjs';
const test=(name,fn)=>nodeTest(name,nativeTest(fn));
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {installFurniturePublicRuntime} from '../designer/core/furniture-private-publication.mjs';
import {verifyPublicationRoutes,verifyPublicationManifest} from '../designer/core/website-generator.mjs';
const shell=(locale)=>`<!doctype html><html lang="${locale}"><head><title>Home</title><meta name="description" content="Home page"><link rel="alternate" hreflang="${locale}" href="/${locale}/"></head><body data-current-page="home"><nav><a class="nav-link active" aria-current="page" href="/${locale}/">Home</a><a class="nav-link" href="/${locale}/mobler-interior/">Interior</a></nav><div id="app"><main id="main"><p>HOME ONLY</p></main></div></body></html>`;
const site=(enabled=true)=>({defaultLanguage:'no',languages:[{code:'no',enabled:true},{code:'en',enabled:true}],brand:{shortName:'Test'},sitePages:[{id:'home',slug:'home',enabled:true,sections:[]},{id:'properties',slug:'eiendommer',enabled:false,sections:[]},{id:'furniture',slug:'mobler-interior',enabled,sections:[]}],furnitureCatalog:{version:1,suppliers:[],packages:[]}});
const publicFiles=()=>new Map([['index.html',Buffer.from(shell('no'))],['no/index.html',Buffer.from(shell('no'))],['en/index.html',Buffer.from(shell('en'))],['assets/css/furniture-packages.css',Buffer.from('/* furniture style */')],['assets/js/furniture-packages.js',Buffer.from('/* furniture behavior */')]]);

const addNativePages=(pub,s)=>{for(const locale of ['no','en'])pub.set(`${locale}/mobler-interior/index.html`,Buffer.from(shell(locale).replace(/<main id="main">[\s\S]*?<\/main>/,activeRenderer().renderFurnitureMain(s,locale,'furniture').html)));};
test('native furniture page supplies the shell, then PHP replaces HTML',()=>{
 const s=site(),pub=publicFiles();addNativePages(pub,s);
 for(const locale of ['no','en']){
  const html=pub.get(`${locale}/mobler-interior/index.html`).toString();
  assert.match(html,/<main id="main" class="cbpm-furn-root"/);
  assert.doesNotMatch(html,/HOME ONLY|http-equiv="refresh"/);
 }
 assert.doesNotThrow(()=>verifyPublicationRoutes(pub,s,{structure:false}));
 const result=installFurniturePublicRuntime(pub,s);
 assert.equal(result.routes,4);
 for(const locale of ['no','en']){
  assert.ok(pub.has(`${locale}/mobler-interior/index.php`));
  assert.ok(pub.has(`${locale}/mobler-interior/pakke.php`));
  assert.equal(pub.has(`${locale}/mobler-interior/index.html`),false);
  assert.match(pub.get(`${locale}/mobler-interior/index.php`).toString(),/function furnitureRecord/);
 }
 assert.doesNotThrow(()=>verifyPublicationRoutes(pub,s,{structure:false,furnitureDynamic:true}));
});

test('v1.0.86: a previously compiled valid template furniture page is preserved as design source but never shipped as index.html',()=>{
 const pub=publicFiles(),s=site();
 addNativePages(pub,s);pub.set('no/mobler-interior/index.html',Buffer.from(pub.get('no/mobler-interior/index.html').toString().replace('<footer>','<footer>ALREADY COMPILED PAGE')));
 installFurniturePublicRuntime(pub,s);
 assert.equal(pub.has('no/mobler-interior/index.html'),false);
 assert.equal(pub.has('en/mobler-interior/index.html'),false);
});

test('v1.0.86: disabled furniture page does not create public routes or scaffolding',()=>{
 const pub=publicFiles();
 assert.deepEqual(installFurniturePublicRuntime(pub,site(false)),{changed:false,routes:0});
 assert.ok(!pub.has('no/mobler-interior/index.php'));
});

test('missing native furniture listing fails closed, no Core fallback',()=>{
 const pub=publicFiles();assert.throws(()=>installFurniturePublicRuntime(pub,site()),/mangler møbelkatalog/);assert.equal(pub.has('no/mobler-interior/index.php'),false);
});

test('v1.0.86: strict final route check rejects a second furniture index',()=>{
 const s=site(),pub=publicFiles();
 addNativePages(pub,s);installFurniturePublicRuntime(pub,s);
 pub.set('no/mobler-interior/index.html',Buffer.from(shell('no')));
 assert.throws(()=>verifyPublicationRoutes(pub,s,{structure:false,furnitureDynamic:true}),/Uventet eller skjult side|to inngangsfiler/);
});

test('v1.0.86: PHP from native furniture page is syntactically valid',async t=>{
 if(spawnSync('php',['-v'],{encoding:'utf8'}).status!==0){t.skip('PHP CLI unavailable');return;}
 const pub=publicFiles();addNativePages(pub,site());installFurniturePublicRuntime(pub,site());
 const root=await mkdtemp(join(tmpdir(),'wset-php-single-index-'));
 try{
  for(const [name,bytes] of pub){if(!name.endsWith('.php'))continue;
   const file=join(root,name);await mkdir(join(file,'..'),{recursive:true});await writeFile(file,bytes);
   const result=spawnSync('php',['-l',file],{encoding:'utf8'});
   assert.equal(result.status,0,`${name}: ${result.stderr}`);
  }
 }finally{await rm(root,{recursive:true,force:true});}
});

test('v1.0.86: manifest final hashes correspond to the delivered PHP-only furniture routes',()=>{
 const pub=publicFiles(),s=site();addNativePages(pub,s);
 installFurniturePublicRuntime(pub,s);
 const files=Object.fromEntries([...pub].map(([name,bytes])=>[name,createHash('sha256').update(bytes).digest('hex')]));
 const manifest={format:2,files};
 pub.set('cbpm-publication-manifest.json',Buffer.from(JSON.stringify(manifest)));
 assert.doesNotThrow(()=>verifyPublicationManifest(pub,manifest));
 assert.ok(!Object.keys(manifest.files).some(f=>/mobler-interior\/index\.html$/.test(f)));
});
