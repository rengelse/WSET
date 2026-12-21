import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash,generateKeyPairSync} from 'node:crypto';
import {mkdtemp,rm,readFile,writeFile} from 'node:fs/promises';
import {readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createServer as httpsServer,request as httpsRequest} from 'node:https';
import {request as httpRequest} from 'node:http';
import {execFileSync} from 'node:child_process';
const require=createRequire(import.meta.url);
const {config,validateReleaseConfig,activationTrust}=require('../designer/core/release-license-config.cjs');
const {createAccountPreferences}=require('../designer/core/account-preferences.cjs');
const {createManagedClient,serviceURL}=require('../designer/core/managed-access.cjs');
const {createSecureAuthentication}=require('../designer/core/secure-authentication.cjs');
const {createOfflineAccounts}=require('../designer/core/offline-account.cjs');
const {prepare}=require('../scripts/prepare-license-trust.cjs');
const safe={isEncryptionAvailable:()=>true,getSelectedStorageBackend:()=> 'test',encryptString:s=>Buffer.from(s),decryptString:b=>b.toString()};
const endpoint=s=>serviceURL(s,{integratedLicense:true});
const localOrigin='http://127.0.0.1:8790',remoteOrigin='https://license.example.test';
const fp=k=>createHash('sha256').update(Buffer.from(k,'base64url')).digest('hex');
async function temp(t){const root=await mkdtemp(join(tmpdir(),'wset390-'));t.after(()=>rm(root,{recursive:true,force:true}));return root;}
function listen(s){return new Promise((ok,fail)=>{s.once('error',fail);s.listen(0,'127.0.0.1',()=>ok(s.address().port));});}
function close(s){return new Promise(resolve=>{s.close(resolve);s.closeAllConnections?.();});}

test('production profile pins exported public signing key, API /v1 and ignores old local settings and session',async t=>{
 const root=await temp(t);
 assert.equal(config.channel,'production');assert.equal(config.service,'https://cbpms.alwaysdata.net');assert.equal(endpoint(config.service),config.service+'/v1');assert.equal(config.testMode,false);
 assert.equal(fp(config.offlineSigningKey),'2da9d80ccd63a1eea78c3d4965b23a31e19c3291ebd85e7d166b58468205bc0f');
 const file=join(root,'profile.json');await writeFile(file,JSON.stringify(config));const before=await readFile(file);assert.equal(prepare({file,env:{}}).changed,false);assert.deepEqual(await readFile(file),before);
 const old=createAccountPreferences(root,safe,()=>{},2,{service:localOrigin,testMode:true});old.setService(localOrigin);old.remember(localOrigin,'A'.repeat(43));
 await writeFile(join(root,'account-settings-v1.json'),JSON.stringify({service:localOrigin}));
 const current=createAccountPreferences(root,safe,()=>{},2,config);assert.equal(current.settings().service,config.service);assert.equal(current.read(),null);assert.throws(()=>current.setService(localOrigin),/fastsatt/);
 const sec=createSecureAuthentication(root,safe);assert.equal(activationTrust(config,config.service,sec),config.offlineSigningKey);assert.throws(()=>activationTrust(config,localOrigin,sec),/stemmer ikke/);
 assert.equal(endpoint(validateReleaseConfig({channel:'local',service:localOrigin,moduleTrust:{},offlineSigningKey:config.offlineSigningKey}).service),localOrigin+'/license-test/v1');
 const builder=require('../electron-builder.cjs');assert.equal(builder.forceCodeSigning,process.env.WSET_REQUIRE_CODE_SIGNING==='1');
});

test('production builder preserves pinned profile and module trust, requires explicit key on URL switch, and verifies staged ASAR profile',()=>{
 const {productionProfile}=require('../scripts/build-production.cjs');
 const {verifyPackagedLicenseConfig}=require('../scripts/verify-app-package.cjs');
 const mod=generateKeyPairSync('ed25519').publicKey.export({type:'spki',format:'pem'});
 const source={...config,moduleTrust:{'demo-module':mod}};
 const intended=productionProfile(source,{});
 assert.equal(intended.service,config.service);assert.equal(intended.moduleTrust['demo-module'],mod);assert.equal(intended.offlineSigningKey,config.offlineSigningKey);
 assert.throws(()=>productionProfile(source,{WSET_PRODUCTION_LICENSE_URL:'https://other.example.test'}),/eksplisitt/);
 const explicit=productionProfile(source,{WSET_PRODUCTION_LICENSE_URL:'https://other.example.test',WSET_OFFLINE_SIGNING_KEY:config.offlineSigningKey});
 assert.equal(explicit.service,'https://other.example.test');
 const fake=value=>({extractFile:()=>Buffer.from(JSON.stringify(value))});
 assert.deepEqual(verifyPackagedLicenseConfig(fake(intended),'app.asar',undefined,intended),intended);
 assert.throws(()=>verifyPackagedLicenseConfig(fake(explicit),'app.asar',undefined,intended),/profile mismatch/);
});
test('ULS v1.0.10 TLS integration: switching origin requires enrollment but preserves installation, offline license and revocation',{skip:!process.env.ULS_SOURCE},async t=>{
 const root=await temp(t),source=resolve(process.env.ULS_SOURCE);
 const load=f=>import(pathToFileURL(join(source,'access-service',f)));
 assert.equal(JSON.parse(await readFile(join(source,'package.json'),'utf8')).version,'1.0.10');
 const {setupLicense,createLicenseServer}=await load('license-server.mjs'),{openLocal}=await load('local-test.mjs'),{licenseStore}=await load('license.mjs');
 const dir=join(root,'db'),[admin]=await setupLicense(dir),store=openLocal(dir);
 let local,backend,proxy;t.after(async()=>{if(proxy)await close(proxy);if(backend)await close(backend);if(local)await close(local);store.db.close();});
 const lm=licenseStore(store),login=await lm.admin.authenticateLogin(admin),ad=(a,input={})=>lm.admin.handleAuthenticated(login.token,a,input);
 await ad('lm.program.import',JSON.parse(await readFile(new URL('../WSET-Program-Manifest.json',import.meta.url))));
 const customer=await ad('lm.customer.set',{name:'WSET QA'}),password='Qa-password-390!',email='wset390@example.test';
 const member=await ad('lm.user.create',{email,name:'QA User',password,firstPassword:false,customer:customer.id});
 const license=await ad('lm.license.set',{customer:customer.id,program:'wset',name:'QA License',kind:'permanent',enabled:true});
 await ad('lm.grant.set',{license:license.id,user:member.id,accountType:1,extras:[{kind:'feature',id:'project.manage'}]});
 await ad('lm.program.offline',{program:'wset',enabled:true,requireSecure:true,offlineDays:7,refreshDays:1});
 const key=(await ad('lm.snapshot')).signingKey;
 local=createLicenseServer(store,{serveUI:false});const lp=await listen(local);
 const host=new URL(remoteOrigin).host;
 const fetchLocal=(url,options)=>{const u=new URL(url);assert.equal(u.origin,localOrigin);assert.equal(u.pathname,'/license-test/v1');return fetch('http://127.0.0.1:'+lp+u.pathname,options);};
 const clientRoot=join(root,'wset'),security=createSecureAuthentication(clientRoot,safe,{deviceLabel:'QA',platform:'linux',version:'1.0.390'});
 const getAccounts=(origin,fetcher)=>createOfflineAccounts({root:clientRoot,safeStorage:safe,security,signingKey:key,service:()=>origin,endpoint,fetcher});
 const localAccounts=getAccounts(localOrigin,fetchLocal),localClient=createManagedClient({integratedLicense:true,security,fetcher:fetchLocal});
 const first=await localClient.login({service:localOrigin,email,password});const old=await localAccounts.enroll(localClient,first,password);const device=old.profile.deviceId;await old.client.logout();
 assert.equal(await localAccounts.rememberedIdentifier(),email);
 await close(local);local=null;

 backend=createLicenseServer(store,{serveUI:false,production:{publicHost:host,proxyIPs:['127.0.0.1']}});const bp=await listen(backend);
 const certFile=join(root,'cert.pem'),keyFile=join(root,'tls-key.pem');
 execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','2','-subj','/CN='+host,'-addext','subjectAltName=DNS:'+host,'-keyout',keyFile,'-out',certFile],{stdio:'ignore'});
 const ca=readFileSync(certFile);
 proxy=httpsServer({cert:ca,key:readFileSync(keyFile)},(req,res)=>{const q=httpRequest({hostname:'127.0.0.1',port:bp,path:req.url,method:req.method,headers:{...req.headers,'x-forwarded-proto':'https'}},r=>{res.writeHead(r.statusCode,r.headers);r.pipe(res)});q.on('error',()=>res.destroy());req.pipe(q);});
 const port=await listen(proxy);let down=false,calls=0;
 const fetcher=(target,options={},trust=ca)=>new Promise((ok,fail)=>{calls++;if(down)return fail(Error('Network unavailable'));const u=new URL(target);assert.equal(u.origin,remoteOrigin);assert.equal(u.pathname,'/v1');assert.equal(options.redirect,'error');const q=httpsRequest({hostname:'127.0.0.1',port,servername:host,ca:trust,method:options.method||'GET',path:u.pathname,headers:{...options.headers,host},signal:options.signal},res=>{const chunks=[];res.on('data',x=>chunks.push(x));res.on('end',()=>ok(new Response(Buffer.concat(chunks),{status:res.statusCode,headers:res.headers})));});q.on('error',fail);q.end(options.body);});
 const production=validateReleaseConfig({channel:'production',service:remoteOrigin,moduleTrust:{},offlineSigningKey:key});
 assert.equal(activationTrust(production,remoteOrigin,security),key);
 const remoteAccounts=getAccounts(remoteOrigin,fetcher);
 assert.equal(await remoteAccounts.rememberedIdentifier(),'');let count=calls;assert.equal(await remoteAccounts.login(email,password),null);assert.equal(calls,count);
 await assert.rejects(()=>fetcher(remoteOrigin+'/v1',{redirect:'error'},null),/self-signed|certificate/i);
 const remoteClient=createManagedClient({integratedLicense:true,security,fetcher});const account=await remoteClient.login({service:production.service,email,password});assert.equal(account.user.id,member.id);
 const enrolled=await remoteAccounts.enroll(remoteClient,account,password);assert.equal(enrolled.profile.deviceId,device);assert.equal(enrolled.profile.license.id,license.id);await enrolled.client.logout();
 down=true;count=calls;const offline=await remoteAccounts.login(email,password);assert.equal(offline.profile.deviceId,device);assert.equal(calls,count);
 await assert.rejects(()=>offline.client.runtime.sync.refresh({force:true}),/Network unavailable/);assert.equal((await offline.client.localAccess()).license.id,license.id);
 down=false;assert.equal((await offline.client.runtime.sync.refresh({force:true})).status,'renewed');
 await ad('lm.device.enabled',{id:device,enabled:false});assert.equal((await offline.client.runtime.sync.refresh({force:true})).status,'revoked');await assert.rejects(()=>offline.client.localAccess());await offline.client.logout();
});
