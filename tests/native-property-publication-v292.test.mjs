import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {join} from 'node:path';import {isNativePropertyRuntime,assertPropertyPublicationRuntime,preparePublicImportRuntime} from '../designer/core/import-storage-runtime.mjs';
const legacy=new Map([['app/properties/cbpm-repository.php',Buffer.from('legacy')]]);
test('legacy runtime retains validation; website cannot overwrite service',()=>{assert.equal(assertPropertyPublicationRuntime(new Map(),legacy),'legacy');assert.throws(()=>assertPropertyPublicationRuntime(new Map(),new Map()),/mangler/);for(const p of ['app/property-service/core.php','storage/property-service/config.json'])assert.throws(()=>assertPropertyPublicationRuntime(new Map(),new Map([...legacy,[p,Buffer.from('bad')]])),/Property Service/);});
test('reviewed MAL12 native archive, no dummy XML repository', {skip:!process.env.MAL_NATIVE_ROOT},()=>{const root=join(process.env.MAL_NATIVE_ROOT,'server/property/runtime');const pub=new Map(['catalogue.php','json-catalogue.php','listing.php','image.php','media-url.php','homepage.php','property-developments.php','property-map-data.php','property-ui-locales.php'].map(f=>['api/property/'+f,readFileSync(join(root,f))]));pub.set('api/property/cbpm-admin.php',Buffer.from("<?php\ndeclare(strict_types=1);\nhttp_response_code(410);\nheader('Content-Type: application/json');\necho json_encode(['error'=>'LEGACY_PROPERTY_ADMIN_RETIRED']);\n"));const priv=new Map([['app/properties/property-localization.php',readFileSync(join(root,'property-localization.php'))]]);assert.equal(isNativePropertyRuntime(pub),true);assert.equal(assertPropertyPublicationRuntime(pub,priv),'native');assert.deepEqual(preparePublicImportRuntime(pub),pub);assert.throws(()=>assertPropertyPublicationRuntime(pub,new Map([...priv,...legacy])),/blandet/);assert.throws(()=>assertPropertyPublicationRuntime(pub,new Map([...priv,['app/properties/cbpm-cron.php',Buffer.from('cron')]])),/blandet/);const broken=new Map(pub);broken.set('api/property/image.php',Buffer.from('bad'));assert.throws(()=>assertPropertyPublicationRuntime(broken,priv),/blandet/);broken.delete('api/property/cbpm-admin.php');assert.throws(()=>assertPropertyPublicationRuntime(broken,priv),/mangler/);});

// Test the actual MAL organizer (not an assumed source hash) against the
// exported runtime, including archive parsing and the private archive guard.
import {pathToFileURL} from 'node:url';
import {writeZip} from '../designer/core/project-archive.mjs';
import {zipFiles} from '../designer/core/website-generator.mjs';
test('v293 accepts exact organized MAL12 output, rejects modified and mixed runtimes',{skip:!process.env.MAL_NATIVE_ROOT},async()=>{
 const root=process.env.MAL_NATIVE_ROOT;
 const {rewritePublicReferences}=await import(pathToFileURL(join(root,'scripts/organize-public-export.mjs')).href);
 const pub=new Map(['catalogue.php','json-catalogue.php','listing.php','image.php','media-url.php','homepage.php','property-developments.php','property-map-data.php','property-ui-locales.php'].map(f=>['api/property/'+f,readFileSync(join(root,'server/property/runtime',f))]));
 pub.set('api/property/cbpm-admin.php',Buffer.from("<?php\ndeclare(strict_types=1);\nhttp_response_code(410);\nheader('Content-Type: application/json');\necho json_encode(['error'=>'LEGACY_PROPERTY_ADMIN_RETIRED']);\n"));
 const priv=new Map([['app/properties/property-localization.php',readFileSync(join(root,'server/property/runtime/property-localization.php'))]]);
 const organized=new Map([...pub].map(([n,b])=>[n,Buffer.from(rewritePublicReferences(b.toString('utf8')))]));
 assert.deepEqual([...organized].filter(([n,b])=>!b.equals(pub.get(n))).map(([n])=>n),['api/property/listing.php']);
 const archive=m=>zipFiles(writeZip([...m].map(([name,bytes])=>({name,bytes}))));
 assert.equal(assertPropertyPublicationRuntime(archive(organized),archive(priv)),'native');
 assert.equal(isNativePropertyRuntime(organized),true);
 assert.deepEqual(preparePublicImportRuntime(organized),organized);
 const bad=new Map(organized);bad.set('api/property/listing.php',Buffer.concat([bad.get('api/property/listing.php'),Buffer.from('\n/* changed */')]));
 assert.throws(()=>assertPropertyPublicationRuntime(archive(bad),priv),/kontrollsum avviker: api\/property\/listing.php/);
 const missing=new Map(organized);missing.delete('api/property/image.php');assert.throws(()=>assertPropertyPublicationRuntime(missing,priv),/mangler api\/property\/image.php/);
 assert.throws(()=>assertPropertyPublicationRuntime(organized,new Map([...priv,...legacy])),/gammel XML-runtime/);
 assert.throws(()=>assertPropertyPublicationRuntime(organized,new Map()),/mangler app\/properties\/property-localization.php/);
});

// Regression: the real WSET module pipeline changes listing.php AFTER the MAL
// organizer. Test every host-generated combination, including central consent.
import {addPropertyGateway,propertyGatewayPath,propertyGateway} from '../designer/core/property-service-publication.mjs';
import {patchEstatePublicationRenderer} from '../designer/core/analytics-publication.mjs';
import {migrateCentralConsent,providerSchema,bridgePath,legacyConsentPath} from '../designer/core/analytics-central-consent.mjs';
import {runModulePublicationPipeline} from '../designer/core/module-publication-pipeline.mjs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
const sha=b=>createHash('sha256').update(b).digest('hex');
const toZip=(m,privateFiles=false)=>writeZip([...m].map(([name,bytes])=>({name,bytes})),{privateFiles});
test('v294 real MAL12 archive + host estate/conversion/AI/central transforms: 16 exact output variants, raw guard and tamper rejection',{skip:!process.env.MAL_NATIVE_ROOT},async()=>{
 const root=process.env.MAL_NATIVE_ROOT;
 const {rewritePublicReferences}=await import(pathToFileURL(join(root,'scripts/organize-public-export.mjs')).href);
 const pub=new Map(['catalogue.php','json-catalogue.php','listing.php','image.php','media-url.php','homepage.php','property-developments.php','property-map-data.php','property-ui-locales.php'].map(f=>['api/property/'+f,readFileSync(join(root,'server/property/runtime',f))]));
 pub.set('api/property/cbpm-admin.php',Buffer.from("<?php\ndeclare(strict_types=1);\nhttp_response_code(410);\nheader('Content-Type: application/json');\necho json_encode(['error'=>'LEGACY_PROPERTY_ADMIN_RETIRED']);\n"));
 const priv=new Map([['app/properties/property-localization.php',readFileSync(join(root,'server/property/runtime/property-localization.php'))]]);
 const path='api/property/listing.php',variants=new Set();
 for(const organized of [false,true])for(const conversion of [false,true])for(const ai of [false,true])for(const central of [false,true]){
  const raw=new Map([...pub].map(([n,b])=>[n,organized?Buffer.from(rewritePublicReferences(b.toString('utf8'))):b]));
  assert.equal(assertPropertyPublicationRuntime(raw,priv,{allowHostTransforms:false}),'native');
  const makeState=(s,m,p=zipFiles(s.privateArchive))=>({...s,archive:toZip(m),privateArchive:toZip(p,true)});
  const stages=[{id:'legacy-analytics',phase:'assemble',run:s=>{
   const m=zipFiles(s.archive);m.set(path,Buffer.from(patchEstatePublicationRenderer(m.get(path).toString(),{conversion,ai})));s.manifest.files[path]=sha(m.get(path));
   // Provider/collector fixtures are only for exercising the exact central host transform.
   m.set(legacyConsentPath,Buffer.from('fixture'));m.set('assets/analytics/collector.js',Buffer.from('fixture'));return makeState(s,m);
  }}];
  if(central)stages.push({id:'host-consent-integration',phase:'finalizePackage',run:s=>{
   const m=zipFiles(s.archive),p=zipFiles(s.privateArchive),module='privacy-cookie-consent',base=`assets/wset-modules/${module}/`,value={schema:providerSchema,apiVersion:2,defaultDeny:true};
   m.set(base+'consent-provider.json',Buffer.from(JSON.stringify({schema:'wset-module-data-v1',module,values:value})));m.set(base+'settings.json',Buffer.from(JSON.stringify({__reviewApproved:true,__reviewFingerprint:'a'.repeat(64),optional_categories:['statistics']})));
   const payloads=[{ref:{id:module},files:new Map([['module.json',Buffer.from(JSON.stringify({hooks:{generate:[{op:'emit-json',scope:'public',name:'consent-provider.json',value}]}}))]])}];
   assert.equal(migrateCentralConsent({pub:m,priv:p,manifest:s.manifest,payloads,analyticsVersion:'1.4.0',analyticsEnabled:true}),true);return makeState(s,m,p);
  }});
  const gatewayState=addPropertyGateway(raw,{files:Object.fromEntries([...raw].map(([n,b])=>[n,sha(b)]))});
  const result=await runModulePublicationPipeline({archive:toZip(gatewayState.files),privateArchive:toZip(priv,true),manifest:gatewayState.manifest},stages,{validate:(s,stage)=>{
   assert.ok(['legacy-analytics','host-consent-integration'].includes(stage.id));const m=zipFiles(s.archive),p=zipFiles(s.privateArchive);assert.equal(assertPropertyPublicationRuntime(m,p,{requireGateway:true}),'native');assert.equal(isNativePropertyRuntime(m),true);assert.ok(m.get(propertyGatewayPath).equals(propertyGateway));assert.equal(s.manifest.files[propertyGatewayPath],sha(propertyGateway));
   assert.throws(()=>assertPropertyPublicationRuntime(m,p,{allowHostTransforms:false}),/kontrollsum avviker: api\/property\/listing.php/);assert.equal(s.manifest.files[path],sha(m.get(path)));
  }});
  const m=zipFiles(result.archive),p=zipFiles(result.privateArchive),bytes=m.get(path);variants.add(sha(bytes));assert.match(bytes.toString(),/wset-analytics-page/);assert.equal(bytes.includes(Buffer.from('/'+bridgePath)),central);
  const lint=spawnSync('php',['-l'],{input:bytes,encoding:'utf8'});assert.equal(lint.status,0,lint.stdout+lint.stderr);
  const tampered=new Map(m);tampered.set(path,Buffer.concat([bytes,Buffer.from('\n/* unauthorized */')]));assert.throws(()=>assertPropertyPublicationRuntime(tampered,p),/kontrollsum avviker: api\/property\/listing.php \(SHA-256 [a-f0-9]{64}\)/);
  const missing=new Map(m);missing.delete('api/property/image.php');assert.throws(()=>assertPropertyPublicationRuntime(missing,p),/mangler api\/property\/image.php/);
 }
 assert.equal(variants.size,16);
});
