import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {securityApiContracts} from '../designer/core/security-publication.mjs';
import {propertyGateway,propertyGatewayPath} from '../designer/core/property-service-publication.mjs';
import {createSignedPropertyRuntime} from '../designer/core/template-property-runtime.mjs';
import {targetVersion,upgradeArchive,currentUpgradeHash} from '../designer/core/server-lifecycle.mjs';
import {recoveryPayload} from '../designer/core/property-service-recovery.mjs';
const root=new URL('../designer/runtime/property-service/',import.meta.url);
test('exact gateway receives protected contract; unknown routes remain undeclared',()=>{
 const pub=new Map([[propertyGatewayPath,propertyGateway],['api/custom.php',Buffer.from('dummy')]]);
 assert.deepEqual(securityApiContracts(pub),{[propertyGatewayPath]:{access:'protected',methods:['GET','POST']}});
 pub.set(propertyGatewayPath,Buffer.from('untrusted'));
 assert.deepEqual(securityApiContracts(pub),{});
});
test('trusted native ABI supplies only the two known read endpoints, not arbitrary helpers',()=>{
 const id='property.fixture',version='1.0.1',digest='a'.repeat(64);
 const names=['catalogue.php','json-catalogue.php','listing.php','image.php','media-url.php','homepage.php','property-developments.php','property-map-data.php','property-ui-locales.php'];
 const files=[...names,'property-localization.php'].map(name=>({name:'server/property/runtime/'+name,bytes:Buffer.from('<?php // test fixture '+name)}));
 const profile=createSignedPropertyRuntime({id,version,digest},{digest,size:123,template:{id,templateVersion:version},files},{template:id,version,sha256:digest,size:123});
 const pub=new Map(names.map(n=>['api/property/'+n,files.find(x=>x.name.endsWith('/'+n)).bytes]));
 pub.set('api/property/cbpm-admin.php',Buffer.from("<?php\ndeclare(strict_types=1);\nhttp_response_code(410);\nheader('Content-Type: application/json');\necho json_encode(['error'=>'LEGACY_PROPERTY_ADMIN_RETIRED']);\n"));
 const contracts=securityApiContracts(pub,{propertyRuntime:profile});
 assert.deepEqual(contracts,{'api/property/catalogue.php':{access:'public',methods:['GET','HEAD']},'api/property/image.php':{access:'public',methods:['GET','HEAD']}});
 pub.set('api/property/image.php',Buffer.from('modified'));assert.deepEqual(securityApiContracts(pub,{propertyRuntime:profile}),{});
});
test('Analytics report declaration uses selected module inventory only',()=>{
 const pub=new Map([['api/analytics/report.php',Buffer.from('fixture')]]);
 assert.deepEqual(securityApiContracts(pub),{});
 assert.deepEqual(securityApiContracts(pub,{analyticsPayload:{publicFiles:[{name:'api/analytics/report.php'}]}}),{'api/analytics/report.php':{access:'protected',methods:['GET']}});
});
test('new runtime package hash, old baseline and recovery match; PHP enforcement is tested separately',async t=>{
 assert.equal(targetVersion,'0.4.20');const bytes=await upgradeArchive('0.4.18');assert.equal(createHash('sha256').update(bytes).digest('hex'),currentUpgradeHash);
 const dir=await mkdtemp(join(tmpdir(),'sec-wp02-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 assert.equal(spawnSync('tar',['-xzf','-','-C',dir],{input:bytes}).status,0);
 assert.equal(spawnSync('bash',['-n',join(dir,'upgrade.sh')]).status,0);
 for(const l of (await readFile(join(dir,'new.sha256'),'utf8')).trim().split('\n')){const [hash,name]=l.split(/\s+/);assert.equal(createHash('sha256').update(await readFile(new URL(name,root))).digest('hex'),hash);}
 const payload=await recoveryPayload();assert.ok(payload.has('public-catalogue.php'));
 const source=(await readFile(new URL('public-catalogue.php',root),'utf8'));assert.match(source,/if\(!publicCatalogueImageEligible\(\$m\)\)continue/);assert.match(source,/publicCatalogueEligible\(\$row,\$f\)&&publicCatalogueAttachedImage/);
 assert.match(source,/JSON_UNQUOTE\(JSON_EXTRACT\(p.fields_json,'\$\.development_key'\)\)=l.development_key/);
});
test('actual PHP media and authorization acceptance fixture',{skip:spawnSync('php',['-v']).status!==0},async t=>{
 const dir=await mkdtemp(join(tmpdir(),'sec-wp02-php-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 assert.equal(spawnSync('tar',['-xzf','-','-C',dir],{input:await upgradeArchive()}).status,0);
 const r=spawnSync('php',[join(dir,'verify-media-access.php'),fileURLToPath(root)],{encoding:'utf8'});assert.equal(r.status,0,r.stdout+r.stderr);
});
