import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {join,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';
import {nativeTest} from './helpers/native-test-renderer.mjs';
import {installFurniturePublicRuntime,buildFurniturePrivateFiles} from '../designer/core/furniture-private-publication.mjs';
import {validateUniversalManifest} from '../designer/core/universal-module-contract.mjs';
import {prepareSearchPublication} from '../designer/core/universal-search-publication.mjs';
const origin='https://www.costa-blanca.com';
const locales=['no','es','fr'];
const site={defaultLanguage:'no',languages:[...locales.map(code=>({code,enabled:true})),{code:'en',enabled:false}],sitePages:[{id:'home',slug:'home',enabled:true,sections:[]},{id:'furniture',slug:'interior',enabled:true,sections:[]}],furnitureCatalog:{version:1,suppliers:[{id:'supplier-example',name:'Supplier',status:'active'}],packages:[{id:'package-one',slug:'package-one',supplierId:'supplier-example',status:'published',title:{no:'Pakke & test',es:'Paquete',fr:'Mobilier'},summary:{no:'Beskrivelse',es:'Descripción',fr:'Description'},price:{currency:'EUR',kind:'fixed',amount:1000},category:'complete',media:{cover:'/assets/shared.webp',gallery:[]},rooms:[]},{id:'draft-one',slug:'draft-one',supplierId:'supplier-example',status:'draft',title:{no:'Draft'},media:{},rooms:[]}]}};
const shell=Buffer.from('<!doctype html><html><head><meta name="robots" content="noindex,nofollow,noarchive"><link rel="canonical" href="/old/"><link rel="alternate" hreflang="en" href="/old/"><meta name="description" content="Listing"><title>Listing</title></head><body><main id="main">Old</main></body></html>');
const routes=locales.flatMap(locale=>[{locale,page:'home',slug:locale},{locale,page:'furniture',slug:locale+'/interior'}]);
function fixture(){const pub=new Map(routes.map(r=>[r.slug+'/index.html',shell]));installFurniturePublicRuntime(pub,site);return pub;}
const plan=(pub,opts={})=>prepareSearchPublication(pub,routes,{origin,mode:'production',...opts});
const folder='storage/imports/Interior/Furniture';
const cli=process.env.PHP_BINARY||'php';
function runPHP(file,slug,method='GET'){
 const code=`$_GET=json_decode($argv[2],true); $_SERVER['REQUEST_METHOD']=$argv[3]; register_shutdown_function(static function(){fwrite(STDERR,'STATUS:'.(http_response_code()?:200));}); require $argv[1];`;
 const r=spawnSync(cli,['-d','display_errors=0','-r',code,file,JSON.stringify(slug===undefined?{}:{slug}),method],{encoding:'utf8',maxBuffer:5*1024*1024});
 assert.equal(r.status,0,r.stderr);assert.match(r.stderr,/^STATUS:\d+$/);return {body:r.stdout,status:Number(r.stderr.slice(7))};
}
async function put(root,name,bytes){const file=join(root,name);await mkdir(dirname(file),{recursive:true});await writeFile(file,bytes);}

test('signed manifest accepts only a boolean opt-in for host furniture sitemap',()=>{
 const manifest={schema:'wset-universal-module-v2',contractVersion:2,id:'search-fixture',version:'1.0.0',name:'Search fixture',description:'SEO test',icon:'puzzle',assets:[],settings:[{id:'origin',label:'Origin',type:'text',default:''},{id:'mode',label:'Mode',type:'select',default:'preserve',options:[{value:'preserve',label:'Preserve'},{value:'production',label:'Production'}]}],permissions:['website.search-publication','report'],hooks:{finalizeWebsite:[{op:'publish-search-metadata',originSetting:'origin',modeSetting:'mode',includeFurnitureSitemap:true}]}};
 validateUniversalManifest(manifest);manifest.hooks.finalizeWebsite[0].includeFurnitureSitemap='yes';assert.throws(()=>validateUniversalManifest(manifest));
});

test('host furniture adapter is opt-in; old module index unchanged, new signed option adds furniture sitemap',nativeTest(async()=>{
 const pub=fixture();const old=[...pub];const p=plan(pub);assert.equal(p.furnitureCount,3);assert.equal(p.dynamicCount,0);assert.equal(p.furnitureSitemapAdvertised,false);assert.ok(p.creates.has('sitemap-dynamic-furniture.php'));assert.ok(!p.creates.get('sitemap.xml').toString().includes('furniture'));
 const next=plan(pub,{includeFurnitureSitemap:true});assert.equal(next.furnitureSitemapAdvertised,true);assert.match(next.creates.get('sitemap.xml').toString(),/sitemap-dynamic-furniture.php/);assert.ok(next.creates.has('sitemap-pages.xml'));assert.deepEqual([...pub],old);
 assert.equal(plan(pub,{mode:'preserve'}).updates.size,0);assert.equal(plan(pub,{excludedPages:['furniture']}).furnitureCount,0);assert.ok(!plan(pub,{excludedPages:['furniture']}).creates.has('sitemap-dynamic-furniture.php'));
 assert.ok(!next.updates.has('no/interior/index.html'));assert.equal([...next.updates.keys()].filter(n=>n.endsWith('.php')).length,6);
 pub.set('api/furniture/search.php',Buffer.from('collision'));assert.throws(()=>plan(pub),/eksisterende møbelressurs/);
}));
test('actual local PHP with independently published packages, dynamic metadata, catalogue changes and failure states',nativeTest(async t=>{
 if(spawnSync(cli,['-v']).status!==0){t.skip('PHP CLI unavailable');return;}
 const root=await mkdtemp(join(tmpdir(),'wset-furniture-seo-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const pub=fixture(),p=plan(pub,{includeFurnitureSitemap:true});
 for(const [name,b] of new Map([...pub,...p.updates,...p.creates])){await put(root,'www/'+name,b);if(name.endsWith('.php'))assert.equal(spawnSync(cli,['-l',join(root,'www',name)],{encoding:'utf8'}).status,0,name);}
 const file=n=>join(root,'www',n),sitemap=file('sitemap-dynamic-furniture.php'),index=file('no/interior/index.php'),detail=file('no/interior/pakke.php');
 assert.equal(runPHP(sitemap).status,503);assert.match(runPHP(index).body,/noindex,follow,noarchive/);assert.equal(runPHP(detail,'package-one').status,404);
 const privateFiles=(await buildFurniturePrivateFiles(site,async()=>Buffer.from('fixture photo'))).files;
 for(const [name,b] of privateFiles)if(!name.endsWith('/'))await put(root,name,b);
 const listing=runPHP(index),one=runPHP(detail,'package-one');assert.equal(listing.status,200);assert.equal(one.status,200);assert.match(listing.body,/index,follow,noarchive/);assert.match(listing.body,/href="https:\/\/www.costa-blanca.com\/no\/interior\/"/);assert.match(one.body,/<title>Pakke &amp; test<\/title>/);assert.match(one.body,/rel="canonical" href="https:\/\/www.costa-blanca.com\/no\/interior\/pakke.php\?slug=package-one"/);assert.match(one.body,/hreflang="fr" href="https:\/\/www.costa-blanca.com\/fr\/interior\/pakke.php\?slug=package-one"/);assert.doesNotMatch(one.body,/hreflang="en"|href="\/old\/"/);assert.equal((one.body.match(/name="robots"/g)||[]).length,1);assert.equal(runPHP(detail,'draft-one').status,404);assert.equal(runPHP(detail,'../secret').status,404);
 const xml=runPHP(sitemap);assert.equal(xml.status,200);assert.equal((xml.body.match(/<loc>/g)||[]).length,6);assert.doesNotMatch(xml.body,/draft-one|storage|package.json|\/en\//);assert.equal(runPHP(sitemap,undefined,'HEAD').body,'');assert.equal(runPHP(sitemap,undefined,'POST').status,405);
 const fragment=join(root,folder,'packages/package-one/fragments/fr/detail.html');const saved=await readFile(fragment);await rm(fragment);assert.equal(runPHP(sitemap).status,503);assert.doesNotMatch(runPHP(detail,'package-one').body,/hreflang="fr"/);await writeFile(fragment,saved);
 const record=join(root,folder,'packages/package-one/package.json'),savedRecord=await readFile(record);await rm(record);assert.equal(runPHP(detail,'package-one').status,503);assert.equal(runPHP(sitemap).status,503);await writeFile(record,savedRecord);
 const catfile=join(root,folder,'wset-furniture-catalog.json'),cat=JSON.parse(await readFile(catfile,'utf8'));await writeFile(catfile,JSON.stringify({...cat,packages:[]}));assert.equal(runPHP(detail,'package-one').status,404);assert.equal((runPHP(sitemap).body.match(/<loc>/g)||[]).length,0);assert.match(runPHP(index).body,/noindex,follow/);
 await writeFile(catfile,'{bad');assert.equal(runPHP(sitemap).status,503);assert.equal(runPHP(index).status,503);
}));
