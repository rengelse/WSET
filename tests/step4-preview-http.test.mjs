import test from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';import {join} from 'node:path';
import {nativeRoot,trustedExecutor} from './helpers/native-test-renderer.mjs';
import {readProjectTemplate} from '../designer/core/template-contract.mjs';
import {startDesignerPreview} from '../designer/core/preview-server.mjs';
test('STEP4: actual MAL-12 loopback routes share injected register; unavailable does not show local/demo data', {skip:!nativeRoot},async t=>{
 const site=JSON.parse(await readFile(join(nativeRoot,'project/website.json'),'utf8'));const descriptor=await readProjectTemplate(nativeRoot,{executor:trustedExecutor});
 const listing={id:777,reference:'STEP4-SERVER-ONLY',publication_status:'published',offer_type:'sale',new_build:1,property_type:'Villa',city:'Rojales',province:'Alicante',currency:'GBP',price:123456,beds:3,baths:2,built_area:100,plot_area:500,marking:{visible:true,status:'available'},images:[],descriptions:{no:{title:'STEP4 TEST VILLA',description:'Test'}}};
 let current={source:'server',listings:[listing],at:'2026-12-12T00:00:00Z'};const server=await startDesignerPreview({getSite:()=>site,getRoot:()=>nativeRoot,getTemplate:()=>descriptor,readPropertyPreview:async()=>current});t.after(()=>server.close());
 const path='/no/eiendommer/';let r=await fetch(server.url+path);assert.equal(r.status,200);assert.match(r.headers.get('content-security-policy'),/form-action 'self'/);let html=await r.text();assert.match(html,/STEP4-SERVER-ONLY/);assert.match(html,/123 456 GBP/);assert.match(html,/SERVERREGISTER/);
 r=await fetch(server.url+path+'bolig.php?id=777');assert.equal(r.status,200);assert.match(await r.text(),/STEP4-SERVER-ONLY/);
 r=await fetch(server.url+path+'?city=DOES-NOT-EXIST');assert.equal(r.status,200);assert.doesNotMatch(await r.text(),/STEP4-SERVER-ONLY/);
 r=await fetch(server.url+'/api/property/homepage.php?locale=no');assert.equal(r.status,200);const data=await r.json();assert.equal(data.items[0].id,'777');assert.equal(data.registerSource,'server');assert.equal(data.items[0].currency,'GBP');
 current={source:'unavailable',listings:[]};r=await fetch(server.url+path);html=await r.text();assert.match(html,/SERVERREGISTER UTILGJENGELIG/);assert.doesNotMatch(html,/STEP4-SERVER-ONLY|<article class="cbpm-sale-card"/);
 assert.equal((await fetch(server.url+path,{method:'POST'})).status,405);
});
