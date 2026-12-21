import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {join} from 'node:path';import {isNativePropertyRuntime,assertPropertyPublicationRuntime,preparePublicImportRuntime} from '../designer/core/import-storage-runtime.mjs';

import {pathToFileURL} from 'node:url';
import {writeZip} from '../designer/core/project-archive.mjs';
import {zipFiles} from '../designer/core/website-generator.mjs';
import {addPropertyGateway,propertyGatewayPath,propertyGateway} from '../designer/core/property-service-publication.mjs';
import {patchEstatePublicationRenderer} from '../designer/core/analytics-publication.mjs';
import {migrateCentralConsent,providerSchema,bridgePath,legacyConsentPath} from '../designer/core/analytics-central-consent.mjs';
import {runModulePublicationPipeline} from '../designer/core/module-publication-pipeline.mjs';
import {createHash} from 'node:crypto';

const sha=b=>createHash('sha256').update(b).digest('hex');
const toZip=(m,privateFiles=false)=>writeZip([...m].map(([name,bytes])=>({name,bytes})),{privateFiles});
test('v359 runtime profile accepts all 16 exact source/organized and WSET host output variants; raw guard and tamper rejection',{skip:!process.env.MAL_NATIVE_ROOT},async()=>{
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
  // PHP lint remains in native-property-publication-v292.test.mjs; this checks the actual host pipeline independently.
  const tampered=new Map(m);tampered.set(path,Buffer.concat([bytes,Buffer.from('\n/* unauthorized */')]));assert.throws(()=>assertPropertyPublicationRuntime(tampered,p),/kontrollsum avviker: api\/property\/listing.php \(SHA-256 [a-f0-9]{64}\)/);
  const missing=new Map(m);missing.delete('api/property/image.php');assert.throws(()=>assertPropertyPublicationRuntime(missing,p),/mangler api\/property\/image.php/);
 }
 assert.equal(variants.size,16);
});

test('v359 rejects a mixed native runtime from real previous MAL profiles', {skip:!process.env.MAL_NATIVE_ROOT||!process.env.MAL_PREVIOUS_ROOT},async()=>{
 const runtime=root=>new Map(['catalogue.php','json-catalogue.php','listing.php','image.php','media-url.php','homepage.php','property-developments.php','property-map-data.php','property-ui-locales.php'].map(f=>['api/property/'+f,readFileSync(join(root,'server/property/runtime',f))]));
 const retired=Buffer.from("<?php\ndeclare(strict_types=1);\nhttp_response_code(410);\nheader('Content-Type: application/json');\necho json_encode(['error'=>'LEGACY_PROPERTY_ADMIN_RETIRED']);\n");
 const privateRuntime=root=>new Map([['app/properties/property-localization.php',readFileSync(join(root,'server/property/runtime/property-localization.php'))]]);
 const current=runtime(process.env.MAL_NATIVE_ROOT),previous=runtime(process.env.MAL_PREVIOUS_ROOT),priv=privateRuntime(process.env.MAL_NATIVE_ROOT),priorPriv=privateRuntime(process.env.MAL_PREVIOUS_ROOT);
 current.set('api/property/cbpm-admin.php',retired);previous.set('api/property/cbpm-admin.php',retired);
 assert.equal(assertPropertyPublicationRuntime(current,priv,{allowHostTransforms:false}),'native');
 assert.equal(assertPropertyPublicationRuntime(previous,priorPriv,{allowHostTransforms:false}),'native');
 let rejected=0;
 for(const [name,old] of previous)if(!old.equals(current.get(name))){
  const mixed=new Map(current);mixed.set(name,old);
  // A complete earlier reviewed profile can legitimately differ in only one
  // public file; only reject when the private runtime or other pinned files
  // do not match any reviewed complete profile.
  if(name==='api/property/listing.php'&&[...current].filter(([k,b])=>!b.equals(previous.get(k))).length===1&&priv.get('app/properties/property-localization.php').equals(priorPriv.get('app/properties/property-localization.php')))continue;
  assert.throws(()=>assertPropertyPublicationRuntime(mixed,priv,{allowHostTransforms:false}),/blandet/);rejected++;
 }
 assert.ok(rejected>0);
 if(!priv.get('app/properties/property-localization.php').equals(priorPriv.get('app/properties/property-localization.php')))assert.throws(()=>assertPropertyPublicationRuntime(current,priorPriv),/kontrollsum avviker/);
});
