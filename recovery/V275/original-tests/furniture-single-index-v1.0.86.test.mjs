import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {ensureFurnitureBuildShell,installFurniturePublicRuntime} from '../designer/core/furniture-private-publication.mjs';
import {verifyPublicationRoutes,verifyPublicationManifest} from '../designer/core/website-generator.mjs';
const shell=(locale)=>`<!doctype html><html lang="${locale}"><head><title>Home</title><meta name="description" content="Home page"><link rel="alternate" hreflang="${locale}" href="/${locale}/"></head><body data-current-page="home"><nav><a class="nav-link active" aria-current="page" href="/${locale}/">Home</a><a class="nav-link" href="/${locale}/mobler-interior/">Interior</a></nav><div id="app"><main id="main"><p>HOME ONLY</p></main></div></body></html>`;
const site=(enabled=true)=>({defaultLanguage:'no',languages:[{code:'no',enabled:true},{code:'en',enabled:true}],brand:{shortName:'Test'},sitePages:[{id:'home',slug:'home',enabled:true,sections:[]},{id:'properties',slug:'eiendommer',enabled:false,sections:[]},{id:'furniture',slug:'mobler-interior',enabled,sections:[]}],furnitureCatalog:{version:1,suppliers:[],packages:[]}});
const publicFiles=()=>new Map([['index.html',Buffer.from(shell('no'))],['no/index.html',Buffer.from(shell('no'))],['en/index.html',Buffer.from(shell('en'))],['assets/css/furniture-packages.css',Buffer.from('/* furniture style */')],['assets/js/furniture-packages.js',Buffer.from('/* furniture behavior */')]]);

test('v1.0.86: missing template furniture HTML is compiled using each locale home shell, not an empty redirect',()=>{
 const s=site(),pub=publicFiles();
 const {created}=ensureFurnitureBuildShell(pub,s);
 assert.deepEqual(created,['no/mobler-interior/index.html','en/mobler-interior/index.html']);
 for(const locale of ['no','en']){
  const html=pub.get(`${locale}/mobler-interior/index.html`).toString();
  assert.match(html,/<main id="main" class="cbpm-furn-root"/);
  assert.match(html,/\/assets\/css\/furniture-packages\.css/);
  assert.match(html,/\/assets\/js\/furniture-packages\.js/);
  assert.match(html,new RegExp(`hreflang="${locale}" href="/${locale}/mobler-interior/"`));
  assert.doesNotMatch(html,/HOME ONLY|http-equiv="refresh"/);
  assert.match(html,new RegExp(`class="nav-link active" href="/${locale}/mobler-interior/" aria-current="page"`));
 }
 assert.deepEqual(ensureFurnitureBuildShell(pub,s).created,[],'idempotent');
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
 pub.set('no/mobler-interior/index.html',Buffer.from(shell('no').replace('HOME ONLY','ALREADY COMPILED PAGE')));
 assert.deepEqual(ensureFurnitureBuildShell(pub,s).created,['en/mobler-interior/index.html']);
 installFurniturePublicRuntime(pub,s);
 assert.equal(pub.has('no/mobler-interior/index.html'),false);
 assert.equal(pub.has('en/mobler-interior/index.html'),false);
});

test('v1.0.86: disabled furniture page does not create public routes or scaffolding',()=>{
 const pub=publicFiles();
 assert.deepEqual(ensureFurnitureBuildShell(pub,site(false)).created,[]);
 assert.deepEqual(installFurniturePublicRuntime(pub,site(false)),{changed:false,routes:0});
 assert.ok(!pub.has('no/mobler-interior/index.php'));
});

test('v1.0.86: fallback refuses missing compiled homepage and furniture style/script',()=>{
 const base=publicFiles();base.delete('en/index.html');
 assert.throws(()=>ensureFurnitureBuildShell(base,site()),/publiserte forside/);
 const missing=publicFiles();missing.delete('assets/css/furniture-packages.css');
 assert.throws(()=>ensureFurnitureBuildShell(missing,site()),/stilark eller skript/);
});

test('v1.0.86: strict final route check rejects a second furniture index',()=>{
 const s=site(),pub=publicFiles();
 ensureFurnitureBuildShell(pub,s);installFurniturePublicRuntime(pub,s);
 pub.set('no/mobler-interior/index.html',Buffer.from(shell('no')));
 assert.throws(()=>verifyPublicationRoutes(pub,s,{structure:false,furnitureDynamic:true}),/Uventet eller skjult side|to inngangsfiler/);
});

test('v1.0.86: PHP from synthesized furniture page is syntactically valid',async t=>{
 if(spawnSync('php',['-v'],{encoding:'utf8'}).status!==0){t.skip('PHP CLI unavailable');return;}
 const pub=publicFiles();ensureFurnitureBuildShell(pub,site());installFurniturePublicRuntime(pub,site());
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
 const pub=publicFiles(),s=site();ensureFurnitureBuildShell(pub,s);
 installFurniturePublicRuntime(pub,s);
 const files=Object.fromEntries([...pub].map(([name,bytes])=>[name,createHash('sha256').update(bytes).digest('hex')]));
 const manifest={format:2,files};
 pub.set('cbpm-publication-manifest.json',Buffer.from(JSON.stringify(manifest)));
 assert.doesNotThrow(()=>verifyPublicationManifest(pub,manifest));
 assert.ok(!Object.keys(manifest.files).some(f=>/mobler-interior\/index\.html$/.test(f)));
});
