import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {propertyInstallRequest,prepareServiceInstallation} from '../designer/core/server-service-registry.mjs';
import {catalogOperation,catalogSavedURL,verifyCatalog} from '../designer/core/catalog-service-installation.mjs';
import {furnitureDatabaseClient} from '../designer/core/furniture-database.mjs';
import {rentalDatabaseClient} from '../designer/core/rental-database.mjs';
import {inspectDevelopmentTarget,describeWorkerTasks,upgradeCommandFor,upgradeArchive} from '../designer/core/server-lifecycle.mjs';
import {recoveryPayload,developmentRecoveryAllowed} from '../designer/core/property-service-recovery.mjs';
const projectId='12345678-abcd-1234-abcd-123456789abc',token='a'.repeat(64),account='/srv/customers/agency',web=account+'/public_html',profile={protocol:'sftp',fingerprint:'trusted',username:'agency',host:'ssh.example.test',accountRoot:account,webRoot:'public_html'},row={host:'sql.example.test',port:3307,database:'agency_homes',username:'agency_db',password:'fixture-only'},url='https://homes.example.test/api/property-v2/index.php';
test('non-CBPM property bootstrap uses exact saved database, path and endpoint; existing unrelated database refused',async()=>{
 const input=propertyInstallRequest(row,{account,web,projectId,saved:{url,token},initializeEmpty:true});
 const session={propertyInstallationInspect:async b=>{assert.deepEqual(JSON.parse(b),row);return Buffer.from('{"ok":true,"empty":true}');}};
 const result=await prepareServiceInstallation('properties',session,input),config=JSON.parse(result.bytes);
 assert.equal(result.url,url);assert.equal(config.docroot,web);assert.equal(config.db_port,3307);assert.equal(config.db_name,row.database);assert.equal(config.base_url,'https://homes.example.test');assert.equal(config.project_id,projectId);assert.equal(result.initialize,true);
 session.propertyInstallationInspect=async()=>Buffer.from('{"ok":true,"empty":false,"projectId":"aaaaaaaa-abcd-1234-abcd-123456789abc"}');
 await assert.rejects(prepareServiceInstallation('properties',session,input),/SCHEMA_BINDING/);
 assert.throws(()=>propertyInstallRequest({...row,host:'host;dbname=other'},{account,web,projectId,saved:{url,token}}));
});
test('profile defines canonical account and webroot; unsafe paths, mismatched fingerprints and other accounts refused',async()=>{
 const session={fingerprint:'trusted',lstat:async()=>({type:'directory'}),realpath:async p=>p,propertyRecoveryProbe(){}};
 assert.equal((await inspectDevelopmentTarget(session,profile)).web,web);
 assert.ok(developmentRecoveryAllowed(profile,session,{account,web}));
 assert.ok(!developmentRecoveryAllowed(profile,session,{account:'/srv/other',web:'/srv/other/public_html'}));
 await assert.rejects(inspectDevelopmentTarget({...session,fingerprint:'different'},profile));
 await assert.rejects(inspectDevelopmentTarget({...session,realpath:async()=>'/srv/other'},profile));
});
test('catalog install and management verify configured HTTPS origin, project and selected service',async()=>{
 for(const [id,client] of [['furniture',furnitureDatabaseClient],['rentals',rentalDatabaseClient]]){
  const u='https://homes.example.test/api/'+id+'-v1/index.php',db={...row,database:'agency_'+id};
  const session={fingerprint:'trusted',catalogProvision:async b=>{assert.deepEqual(JSON.parse(b),{service:id,action:'install',projectId,account,web,...db,token});return Buffer.from(JSON.stringify({ok:true,service:id,version:'1.2.3',empty:false,schemaReady:true,runtime:true,config:true,gateway:true}));}};
  const result=await catalogOperation(id,{session,profile,account,web,row:db,projectId,token,url:u,action:'install'});
  assert.equal(result.serviceVersion,'1.2.3');assert.equal(catalogSavedURL(id,profile,{url:u}),u);assert.equal(catalogSavedURL(id,profile,{}),'');
  await verifyCatalog(id,projectId,token,u,async(a,o)=>{assert.equal(a,u+'?route=health');assert.equal(o.redirect,'error');return new Response(JSON.stringify({service:id,version:'1.0.0',projectId,schemaVersion:1}));});
  await client({projectId,token,url:u,fetcher:async(a,o)=>{assert.equal(a,u.replace('index.php','manage.php')+'?route=health');assert.equal(o.redirect,'error');return new Response(JSON.stringify({service:id,version:'1.2.3',projectId,schemaVersion:1}));}}).verify();
  await assert.rejects(catalogOperation(id,{session,profile,account,web,row:db,projectId,token,url:'http://homes.example.test/api/'+id+'-v1/index.php',action:'install'}));
 }
});
test('cron paths follow verified account and new upgrade archive/command are pinned, old scripts remain distinct',async()=>{
 const state=describeWorkerTasks({configured:true,users:[{id:1,name:'agency'}],rows:[]},profile.username,account);
 assert.equal(state.workers[0].command,'php '+account+'/app/property-service/worker.php --schedule --category=New');
 const cmd=upgradeCommandFor('0.4.16',{account,username:'agency'});assert.ok(cmd.includes(account));assert.equal(spawnSync('bash',['-n','-c',cmd]).status,0);
 assert.throws(()=>upgradeCommandFor('0.4.16',{account:'/tmp/bad;id',username:'agency'}));
 assert.throws(()=>upgradeCommandFor('0.4.15',{account,username:'agency'}));
 assert.ok((await upgradeArchive('0.4.16')).length>0);assert.ok((await recoveryPayload()).size>20);
});
test('catalog verified binding invalidates on database change, distinct API origin or unverified vault',async()=>{
 const {catalogVerified,catalogDatabaseKey}=await import('../designer/core/catalog-service-installation.mjs');
 const id='furniture',saved={url:'https://homes.example.test/api/furniture-v1/index.php',token,verified:true,databaseKey:catalogDatabaseKey(row)};
 assert.ok(catalogVerified(id,profile,row,saved));
 assert.ok(!catalogVerified(id,profile,{...row,database:'other_customer'},saved));
 assert.ok(!catalogVerified(id,profile,{...row,password:'changed'},saved));
 assert.ok(!catalogVerified(id,profile,row,{...saved,verified:false}));
});
