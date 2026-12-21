import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {randomBytes} from 'node:crypto';
import access from '../designer/core/unified-access.cjs';
import workspace from '../designer/core/project-workspace-access.cjs';
const profile=(features,extra={})=>({user:{id:'test',system:false},deviceId:'d',license:{id:'l',active:true,program:'wset'},localLicense:true,offlineExpiresAt:Date.now()+60000,universalLocal:true,features,...extra});
const manifest=JSON.parse(readFileSync(new URL('../WSET-Program-Manifest.json',import.meta.url),'utf8'));
const routes=['save','remove','test','connect','disconnect','list','operation','transfer','cancel','retry','chooseLocal','chooseKey'].map(x=>'wset:server:'+x);
const rights=Object.values(access.publicationRights);
test('FTP and website rights are independent over all 64 combinations, including no PIN',()=>{
 for(const ftp of [false,true])for(const edit of [false,true])for(let mask=0;mask<16;mask++){
  const a=profile(['project.manage',...(ftp?['server.manage']:[]),...(edit?['website.edit']:[]),...rights.filter((_,i)=>mask&(1<<i))]);
  assert.equal(access.serverManager(a),ftp);assert.equal(access.can(a,'p','server.manage'),ftp);assert.equal(access.websiteEditor(a),edit);
  for(const channel of routes){assert.equal(access.requiresWebsiteEditor(channel),false,channel);assert.equal(workspace.protectedAction(channel),false,channel);const call=()=>access.assertRoute(a,'p',channel,[],{projectBound:true});if(ftp)assert.doesNotThrow(call);else assert.throws(call,/server\.manage/);}
  for(const [i,kind] of Object.keys(access.publicationRights).entries())assert.equal(access.canPublish(a,kind),!!(mask&(1<<i)));
  assert.equal(access.canPublish(a,'website'),edit);assert.equal(workspace.protectedAction('wset:publication:start',[{kind:'website'}]),true);
  for(const channel of ['wset:publication:connect','wset:publication:status'])assert.doesNotThrow(()=>access.assertRoute(a,'p',channel,[],{projectBound:true}));
 }
});
test('invalid, expired, missing project rights or missing project context cannot manage FTP',()=>{
 for(const a of [profile(['server.manage']),profile(['project.manage','server.manage'],{offlineExpiresAt:0}),profile(['project.manage','server.manage'],{universalLocal:false}),profile(['project.manage','server.manage'],{license:{program:'other',active:true}})])for(const channel of routes)assert.throws(()=>access.assertRoute(a,'p',channel,[],{projectBound:true}));
 for(const channel of routes)assert.throws(()=>access.assertRoute(profile(['project.manage','server.manage']),null,channel,[],{projectBound:true}));
});
test('manifest no implicit grant, UI routes and removed panel, backend recovery retained',()=>{
 assert.equal(manifest.features.filter(f=>f.id==='server.manage').length,1);assert.ok(manifest.accountTypes.every(t=>!t.features.includes('server.manage')));
 const ui=readFileSync(new URL('../designer/ui/app.js',import.meta.url),'utf8'),main=readFileSync(new URL('../designer/main.cjs',import.meta.url),'utf8');
 assert.match(ui,/a!=='server'\|\|serverLicensed\(\)/);assert.match(ui,/b\.classList\.toggle\('workspace-nav-locked',locked\)/);assert.match(ui,/publicationManaged=area==='publishing'\|\|!workspaceEditing\(\)\|\|!serverLicensed\(\)/);
 assert.doesNotMatch(ui,/class="pw-action-row pw-files"/);assert.match(main,/wset:publish:restore/);assert.match(main,/wset:publish:folder/);assert.match(main,/access\.serverManager\(accountProfile\)/);
 assert.match(main,/authorizeRoute\('wset:server:'\+action,args,action!=='status'\)/);
});
for(const [name,root] of [['Universal License Server',process.env.ULS_SOURCE],['License & Product Manager',process.env.ULM_SOURCE]])test(name+' preserves account types and supports independent FTP grant',{skip:!root},async()=>{
 const load=f=>import(pathToFileURL(join(root,'access-service',f)));const {openAccess}=await load('access.mjs'),{licenseStore}=await load('license.mjs');
 const s=openAccess(':memory:',{key:randomBytes(32)});try{
 const admin=await s.createUser({name:'Test admin',email:'admin@example.invalid',password:'Some-test-password-123'},{system:true});const user=await s.createUser({name:'Test user',email:'user@example.invalid',password:'Some-test-password-123'});const lm=licenseStore(s,{localTest:true});const login=await lm.admin.authenticateLogin({email:admin.email,password:'Some-test-password-123'});const call=(action,input={})=>lm.admin.handleAuthenticated(login.token,action,input);
 const old={...manifest,features:manifest.features.filter(f=>f.id!=='server.manage')};await call('lm.program.import',old);
 const get=async()=> (await call('lm.snapshot')).programs.find(p=>p.id==='wset');const original=(await get()).accountTypes;const before=original.map((t,i)=>({...t,features:[...t.features,...rights.slice(0,i+1)]}));await call('lm.account-types.set',{program:'wset',types:before});
 await call('lm.program.import',manifest);assert.deepEqual((await get()).accountTypes,before);assert.ok((await get()).features.some(f=>f.id==='server.manage'));
 const types=before.map((t,i)=>({...t,features:[...t.features,...(i===0?['server.manage']:[])]}));await call('lm.account-types.set',{program:'wset',types});await call('lm.program.import',manifest);assert.deepEqual((await get()).accountTypes,types);
 const customer=await call('lm.customer.set',{name:'Test company'});const license=await call('lm.license.set',{customer:customer.id,program:'wset',name:'Test',kind:'permanent',enabled:true});await call('lm.grant.set',{license:license.id,user:user.id,accountType:1,extras:[]});
 const {entitlementStore}=await load('entitlements.mjs');const ent=entitlementStore(s.db);const resolve=()=>ent.resolve({id:license.id,program:'wset'},user.id);assert.ok(resolve().features.includes('server.manage'));assert.ok(!resolve().features.includes('website.edit'));
 await call('lm.grant.set',{license:license.id,user:user.id,accountType:1,extras:[{kind:'feature',id:'server.manage',effect:'deny'}]});assert.ok(!resolve().features.includes('server.manage'));assert.ok(resolve().features.includes('publish.newbuild'));
 }finally{s.db.close();}
});
