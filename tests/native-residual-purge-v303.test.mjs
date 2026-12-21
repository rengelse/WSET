import test from 'node:test';import assert from 'node:assert/strict';
import {readFile,access,readdir} from 'node:fs/promises';import {createRequire} from 'node:module';import {createPropertyService,routePermission} from '../designer/core/property-service-client.mjs';
const retired=['property-developments','property-markings','property-parse-cache'];
test('remaining local property modules are absent from runtime, manifest and active imports',async()=>{
 const manifest=JSON.parse(await readFile(new URL('../build/app-files.json',import.meta.url),'utf8'));
 for(const name of retired){const path='designer/core/'+name+'.mjs';assert.ok(!manifest.includes(path));await assert.rejects(access(new URL('../'+path,import.meta.url)),{code:'ENOENT'});await access(new URL('./legacy-reference/'+name+'.mjs',import.meta.url));}
 for(const path of manifest.filter(x=>/\.(?:mjs|cjs|js)$/.test(x))){const s=await readFile(new URL('../'+path,import.meta.url),'utf8');for(const name of retired)assert.ok(!s.includes(name+'.mjs'),path+' references '+name);}
 createRequire(import.meta.url)('../scripts/verify-app-package.cjs').verifySourceInventory();
});
const make=(body,status=200)=>createPropertyService({url:'https://example.org/api/property-v2/',token:'a'.repeat(64),fetcher:async()=>new Response(body,{status})});
test('native client rejects malformed JSON envelopes without TypeError or false success',async()=>{
 for(const value of ['null','[]','true','{}','{"success":true}','{"success":"true","data":{}}']){await assert.rejects(make(value).request('health'),/Ugyldig svar fra Property Service/);await assert.rejects(make(value).request('publish',{method:'POST',body:{category:'New'}}),/ikke bekreftet/);}
 assert.deepEqual(await make('{"success":true,"data":{}}').request('health'),{});
});
test('HTML 404 and null 404 receive the same explicit missing gateway diagnosis',async()=>{for(const body of ['<h1>Not found</h1>','null'])await assert.rejects(make(body,404).request('health'),/API-inngang mangler/);});
test('invalid media acknowledgement cannot be mistaken for successful upload',async()=>{for(const body of ['null','[]','{"success":true}'])await assert.rejects(make(body).uploadMedia('Existing','1',{operationId:'51bc051d-ecd5-4163-be9f-28cc19d85e93',revision:'1',bytes:Buffer.from('test')}),/Opplasting ikke bekreftet/);});

test('deletion receipt is read-only, identity bound, minimal, and requires deletion rights',async()=>{
 const id='51bc051d-ecd5-4163-be9f-28cc19d85e93', data={operation_id:id,operation_type:'property.permanent-delete',status:'committed',result:{deleted:2,counts:{New:2,Existing:0},private:'secret'},private:'secret'};
 const calls=[];const client=createPropertyService({url:'https://example.org/api/property-v2/',token:'a'.repeat(64),fetcher:async(url,opts)=>{calls.push([url,opts.method]);return new Response(JSON.stringify({success:true,data}));}});
 const result=await client.request('operations',{query:{id}});assert.deepEqual(result,{operation_id:id,operation_type:'property.permanent-delete',status:'committed',result:{deleted:2,counts:{New:2,Existing:0}}});assert.equal(new URL(calls[0][0]).searchParams.get('route'),'operations');assert.equal(calls[0][1],'GET');
 assert.deepEqual(routePermission('operations','GET'),['properties.read','properties.edit','properties.publish','properties.delete']);assert.throws(()=>routePermission('operations','POST'));
 for(const bad of [{},{id:'123'},{id,category:'New'}])await assert.rejects(client.request('operations',{query:bad}));assert.equal(calls.length,1);
 for(const patch of [{operation_id:'00000000-0000-0000-0000-000000000000'},{operation_type:'feed.delete'},{status:'pending'},{result:{deleted:2,counts:{New:1,Existing:0}}}])await assert.rejects(make(JSON.stringify({success:true,data:{...data,...patch}})).request('operations',{query:{id}}),/Ingen bekreftet slettekvittering/);
 const main=await readFile(new URL('../designer/main.cjs',import.meta.url),'utf8');assert.match(main,/if\(route==='operations'\)\{for\(const cat of \['New','Existing'\]\)if\(data.result.counts\[cat\]>0\)access.assertPublication\(accountProfile,cat\);\}/);
});
