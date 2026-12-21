import {nativeFurniturePages} from './helpers/native-furniture-page.mjs';
import nodeTest from 'node:test';
import {nativeTest} from './helpers/native-test-renderer.mjs';
const test=(name,opts,fn)=>typeof opts==='function'?nodeTest(name,nativeTest(opts)):nodeTest(name,opts,nativeTest(fn));import assert from 'node:assert/strict';
import {mkdtemp,rm,writeFile,mkdir,cp} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {spawnSync} from 'node:child_process';
import {importModule,changeHybridModule} from '../designer/core/module-management.mjs';
import {moduleReference} from '../designer/core/module-library.mjs';
import {resolveAnalyticsPayload,assertApprovedPayload,assertAnalyticsArchives,applyAnalyticsPublication} from '../designer/core/analytics-publication.mjs';
import {installFurniturePublicRuntime} from '../designer/core/furniture-private-publication.mjs';
import {validateReport,summarizeFurniture} from '../designer/core/analytics-report-client.mjs';
import {serverConfig} from '../designer/core/analytics-workspace.mjs';
const moduleZip=process.env.WSET_TEST_FURNITURE_ANALYTICS_ZIP;
const site={defaultLanguage:'no',languages:[{code:'no',enabled:true},{code:'en',enabled:true}],brand:{shortName:'Test'},sitePages:[{id:'home',slug:'home',enabled:true,sections:[]},{id:'properties',slug:'eiendommer',enabled:false,sections:[]},{id:'furniture',slug:'mobler-interior',enabled:true,sections:[]}],furnitureCatalog:{version:1,suppliers:[],packages:[]},websiteAnalytics:{enabled:true,furniture:true}};
const shell=locale=>`<!doctype html><html lang="${locale}"><head><title>Test</title><meta name="description" content="Test"></head><body><nav><a href="/${locale}/">Home</a><a href="/${locale}/mobler-interior/">Furniture</a></nav><main id="main"><p>Real shell</p></main></body></html>`;
function pubFixture(){return new Map([['no/index.html',Buffer.from(shell('no'))],['en/index.html',Buffer.from(shell('en'))],['assets/css/furniture-packages.css',Buffer.from('/* test */')],['assets/js/furniture-packages.js',Buffer.from('/* test */')]]);}
async function tmp(t){const root=await mkdtemp(join(tmpdir(),'wset-furn-analytics-'));t.after(()=>rm(root,{recursive:true,force:true}));return root;}
async function fixture(t){const root=await tmp(t);const imp=await importModule({libraryRoot:root,archive:moduleZip});await changeHybridModule({libraryRoot:root,input:{id:imp.id,action:'select',ref:moduleReference(imp)}});const payload=await resolveAnalyticsPayload(root,site);return {root,payload};}

test('1.4.0 imports approved unmodified module, rejects mutated module, accepts its deployment inventory',{skip:!moduleZip},async t=>{
 const {payload}=await fixture(t);assert.equal(payload.ref.version,'1.4.0');assert.ok(payload.privateFiles.some(f=>f.name==='app/analytics/furniture.php'));assertApprovedPayload(payload);
 assert.throws(()=>assertApprovedPayload({...payload,privateFiles:payload.privateFiles.map(f=>f.name==='app/analytics/furniture.php'?{...f,bytes:Buffer.from('tampered')}:f)}),/godkjent/);
 const pub=pubFixture();await nativeFurniturePages(pub,site);const priv=new Map();const result=applyAnalyticsPublication({pub,priv,manifest:{files:{}},site,payload});assert.equal(result.furniture,true);assert.ok(result.pages.includes('furniture-detail'));assertAnalyticsArchives(pub,priv,{required:true,version:'1.4.0'});
 assert.equal(pub.get('no/mobler-interior/index.html').toString().includes('wset-analytics-page'),false,'PHP shell must NOT inherit a static analytics page ID');
 const generated=installFurniturePublicRuntime(pub,site);assert.equal(generated.routes,4);
 for(const locale of ['no','en']){
  const listing=pub.get(`${locale}/mobler-interior/index.php`).toString(),details=pub.get(`${locale}/mobler-interior/pakke.php`).toString();
  assert.ok(listing.includes("'furniture_catalogue_view'"));assert.ok(details.includes("'furniture_detail_view'"));assert.ok(details.includes("'furniture_enquiry_click'"));
  assert.ok(!listing.includes('content="furniture-detail"'));
  assert.ok(!details.includes('<meta name="wset-analytics-page" content="furniture">'), 'detail cannot contain static catalogue meta');
  assert.equal(pub.has(`${locale}/mobler-interior/index.html`),false);
  if(spawnSync('php',['-v'],{encoding:'utf8'}).status===0){for(const [name,txt] of [['index.php',listing],['pakke.php',details]]){const f=join((await tmp(t)),name);await writeFile(f,txt);assert.equal(spawnSync('php',['-l',f],{encoding:'utf8'}).status,0,`PHP syntax ${locale}/${name}`);}}
 }
});

test('Furniture scoped reports reject arbitrary package labels and cannot leak into traffic',()=>{
 const report={schema:'wset-analytics-report-v1',siteId:'test-site',from:'2026-11-01',to:'2026-11-02',generatedAt:'2026-11-02T18:00:00Z',timezone:'UTC',scope:'furniture',rows:[
  {day:'2026-11-01',metric:'furniture_catalogue_view',dimension:'total',value:'all',count:40},
  {day:'2026-11-01',metric:'furniture_detail_view',dimension:'total',value:'all',count:17},
  {day:'2026-11-01',metric:'furniture_detail_view',dimension:'package',value:'package-one',count:9},
  {day:'2026-11-01',metric:'furniture_card_click',dimension:'total',value:'all',count:20},
  {day:'2026-11-01',metric:'furniture_enquiry_click',dimension:'total',value:'all',count:3},
 ]};const params={siteId:report.siteId,from:report.from,to:report.to};
 assert.equal(summarizeFurniture(report,params).totals.furniture_catalogue_view,40);
 assert.equal(summarizeFurniture(report,params).breakdowns[0].value,'package-one');
 assert.throws(()=>validateReport(report,{...params,scope:'traffic'}));
 assert.throws(()=>validateReport({...report,rows:[{...report.rows[2],value:'../private/passwd'}]},{...params,scope:'furniture'}));
 assert.throws(()=>validateReport({...report,rows:[{...report.rows[0],count:-1}]},{...params,scope:'furniture'}));
 assert.match(serverConfig({siteId:'test-site',origin:'https://example.com',token:'a'.repeat(64),pages:['furniture','furniture-detail'],furniture:true}),/'furnitureEnabled'=>true/);
});

test('Signed furniture PHP contexts bind only verified package, page, event and site',{skip:!moduleZip||spawnSync('php',['-v'],{encoding:'utf8'}).status!==0},async t=>{
 const root=await tmp(t);const dir=join(root,'app','analytics');await mkdir(dir,{recursive:true});
 const {payload}=await fixture(t);for(const f of payload.privateFiles){const target=join(root,f.name);await mkdir(join(target,'..'),{recursive:true});await writeFile(target,f.bytes);}
 const script=String.raw`<?php
 require __DIR__.'/app/analytics/furniture.php';
 function ck($v,$msg){if(!$v)throw new \RuntimeException($msg);}
 $c=['siteId'=>'demo','enabled'=>true,'furnitureEnabled'=>true,'readKeyHash'=>str_repeat('a',64),'pages'=>['furniture','furniture-detail']];
 $id='31b6a2e0-1234-4bcd-9abe-0123456789ab';$now=time();
 $token=\Wset\Analytics\furnitureContext($c,'furniture-detail','furniture_detail_view','package-one',$now);
 ck(is_string($token),'token');
 $r=\Wset\Analytics\furnitureEvent($c,['id'=>$id,'type'=>'furniture','page'=>'furniture-detail','context'=>$token],'Mozilla/5.0',$now);
 ck(in_array(['furniture_detail_view','package','package-one'],$r['rows'],true),'dimension');
 $mustReject=function($params,$name)use($c,$id,$now){try{\Wset\Analytics\furnitureEvent($c,array_replace(['id'=>$id,'type'=>'furniture','page'=>'furniture-detail','context'=>$params['context']??''],$params),'Mozilla/5.0',$now);}catch(\Wset\Analytics\ApiError $e){return;}throw new \RuntimeException($name);};
 $mustReject(['page'=>'furniture'],'cross-page');
 $mustReject(['context'=>$token.'x'],'tampered');
 $mustReject(['context'=>\Wset\Analytics\furnitureContext($c,'furniture-detail','furniture_enquiry_click','package-one',$now-7200)],'expiry');
 $off=$c;$off['furnitureEnabled']=false;ck(\Wset\Analytics\furnitureContext($off,'furniture-detail','furniture_detail_view','package-one')===null,'off');
 ck(\Wset\Analytics\furnitureContext($c,'furniture-detail','furniture_detail_view','../bad')===null,'path');
 ck(\Wset\Analytics\furnitureEvent($c,['id'=>$id,'type'=>'furniture','page'=>'furniture-detail','context'=>$token],'Googlebot',$now)===[],'bot');
 echo 'PASS';`;
 await writeFile(join(root,'proof.php'),script);
 const output=spawnSync('php',[join(root,'proof.php')],{encoding:'utf8'});
 assert.equal(output.status,0,output.stderr);assert.equal(output.stdout,'PASS');
});

test('Published PHP renders correct signed catalogue/detail contexts for private catalogue without rebuilding',{skip:!moduleZip||spawnSync('php',['-v'],{encoding:'utf8'}).status!==0},async t=>{
 const {payload}=await fixture(t),root=await tmp(t),pub=pubFixture(),priv=new Map(),manifest={files:{}};
 await nativeFurniturePages(pub,site);applyAnalyticsPublication({pub,priv,manifest,site,payload});installFurniturePublicRuntime(pub,site);
 for(const [name,bytes] of pub){const path=join(root,'www',name);await mkdir(join(path,'..'),{recursive:true});await writeFile(path,bytes);}
 for(const [name,bytes] of priv){const path=join(root,name);await mkdir(join(path,'..'),{recursive:true});await writeFile(path,bytes);}
 const cfg=serverConfig({siteId:'test-site',origin:'https://example.com',token:'a'.repeat(64),pages:['home','furniture','furniture-detail'],furniture:true});
 await mkdir(join(root,'storage','analytics'),{recursive:true});await writeFile(join(root,'storage','analytics','config.php'),cfg);
 const index={format:'wset-furniture-catalog-v2',version:2,suppliers:[],packages:[{id:'package-one',slug:'package-one',file:'packages/package-one/package.json'}]};
 const pkg={id:'package-one',slug:'package-one',title:{no:'Pakke'},summary:{no:'Oppsett'}};
 await mkdir(join(root,'storage','imports','Interior','Furniture','packages','package-one','fragments','no'),{recursive:true});
 const froot=join(root,'storage','imports','Interior','Furniture');
 await writeFile(join(froot,'wset-furniture-catalog.json'),JSON.stringify(index));
 await writeFile(join(froot,'packages','package-one','package.json'),JSON.stringify(pkg));
 await writeFile(join(froot,'packages','package-one','fragments','no','card.html'),'<article class="cbpm-furn-card"><a href="/no/mobler-interior/pakke.php?slug=package-one">Pakke</a></article>');
 await writeFile(join(froot,'packages','package-one','fragments','no','detail.html'),'<main id="main"><a data-furn-contact href="/no/contact/">Be om tilbud</a></main>');
 const php=(url,query='[]')=>{
  const cmd=`$_GET=${query};include ${JSON.stringify(join(root,'www',url))};`;
  const result=spawnSync('php',['-d','display_errors=1','-r',cmd],{encoding:'utf8'});
  assert.equal(result.status,0,`${url}: ${result.stderr}`);return result.stdout;
 };
 const listing=php('no/mobler-interior/index.php');const details=php('no/mobler-interior/pakke.php',"['slug'=>'package-one']");
 for(const [body,page] of [[listing,'furniture'],[details,'furniture-detail']]){
  assert.match(body,new RegExp(`<meta name="wset-analytics-page" content="${page}"`));
  assert.equal((body.match(/name="wset-analytics-page"/g)||[]).length,1,'one page ID in dynamically served response');
  assert.equal((body.match(/src="\/assets\/analytics\/collector\.js"/g)||[]).length,1,'one collector');
 }
 assert.match(listing,/data-wa-furniture-card="[A-Za-z0-9_-]+\.[a-f0-9]{64}"/);
 assert.match(details,/name="wset-analytics-furniture-enquiry" content="[A-Za-z0-9_-]+\.[a-f0-9]{64}"/);
 assert.match(details,/data-furn-contact/);
});
