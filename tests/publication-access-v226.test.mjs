import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {randomBytes} from 'node:crypto';
import access from '../designer/core/unified-access.cjs';
import workspace from '../designer/core/project-workspace-access.cjs';
const rights={New:'publish.newbuild',Existing:'publish.resale',Furniture:'publish.furniture',Rentals:'publish.rental'};
const profile=(features,extra={})=>({user:{id:'test',system:false},deviceId:'d',license:{id:'l',active:true,program:'wset'},localLicense:true,offlineExpiresAt:Date.now()+60000,universalLocal:true,features,...extra});
const manifest=JSON.parse(readFileSync(new URL('../WSET-Program-Manifest.json',import.meta.url),'utf8'));
test('all 16 combinations, with and without website.edit, enforce each IPC variant',()=>{
 assert.deepEqual(access.publicationRights,rights);
 const keys=Object.keys(rights);
 for(const editor of [false,true])for(let mask=0;mask<16;mask++){
  const a=profile(['project.manage',...(editor?['website.edit']:[]),...keys.filter((_,i)=>mask&(1<<i)).map(k=>rights[k])]);
  for(const [i,kind] of keys.entries()){
   const allowed=!!(mask&(1<<i));assert.equal(access.canPublish(a,kind),allowed);
   for(const [channel,args] of [['wset:publication:preview',[kind]],['wset:publication:preview',[{kind,selectedIds:['x']}]],['wset:publication:start',[{kind}]]]){
    const call=()=>access.assertRoute(a,'project',channel,args,{projectBound:true});if(allowed)assert.doesNotThrow(call);else assert.throws(call,/Mangler lisensrettighet/);
    assert.equal(workspace.protectedAction(channel,args),false);
   }
  }
  const full=()=>access.assertRoute(a,'project','wset:publication:start',[{kind:'website'}],{projectBound:true});if(editor)assert.doesNotThrow(full);else assert.throws(full,/Redigere nettsider/);
  assert.equal(workspace.protectedAction('wset:publication:start',[{kind:'website'}]),true);
 }
});
test('missing, expired, wrong license and malformed type fail closed',()=>{
 for(const a of [profile(Object.values(rights)),profile(['project.manage',...Object.values(rights)],{offlineExpiresAt:0}),profile(['project.manage',...Object.values(rights)],{universalLocal:false}),profile(['project.manage',...Object.values(rights)],{license:{program:'other',active:true}})])for(const kind of Object.keys(rights))assert.throws(()=>access.assertRoute(a,'p','wset:publication:start',[{kind}],{projectBound:true}));
 const a=profile(['project.manage','website.edit',...Object.values(rights)]);for(const kind of [null,undefined,'__proto__','constructor','new','Other',{},['New']])assert.throws(()=>access.assertRoute(a,'p','wset:publication:start',[{kind}],{projectBound:true}),/Ugyldig publiseringstype/);
});
test('no implicit grants, manifest and UI agree, final transfer revalidates',()=>{
 assert.deepEqual(manifest.features.filter(f=>f.category==='Publisering').map(f=>f.id).sort(),Object.values(rights).sort());
 for(const t of manifest.accountTypes)assert.ok(!t.features.some(f=>f.startsWith('publish.')));
 const ui=readFileSync(new URL('../designer/ui/app.js',import.meta.url),'utf8'),main=readFileSync(new URL('../designer/main.cjs',import.meta.url),'utf8');
 for(const [kind,id] of Object.entries(rights))assert.ok(ui.includes(`${kind}:'${id}'`));
 assert.match(ui,/b\.disabled=!publicationLicensed\(b\.dataset\.pwContent\)/);assert.match(ui,/if\(!publicationLicensed\(kind\)\)/);assert.match(ui,/if\(!publicationLicensed\(publicationKind\)\)/);
 assert.match(main,/await requireEditorLicense\(\);access\.assertPublication\(accountProfile,kind\);[^\n]+\n\s*return \{\.\.\.await serverManager\.startPublication/);
});
for(const [name,root] of [['Universal License Server',process.env.ULS_SOURCE],['License & Product Manager',process.env.ULM_SOURCE]])test(name+' imports additions without overwriting existing matrix',{skip:!root},async()=>{
 const load=f=>import(pathToFileURL(join(root,'access-service',f)));const {openAccess}=await load('access.mjs'),{licenseStore}=await load('license.mjs');
 const s=openAccess(':memory:',{key:randomBytes(32)});try{
 const admin=await s.createUser({name:'Test admin',email:'admin@example.invalid',password:'Some-test-password-123'},{system:true});const user=await s.createUser({name:'Test user',email:'user@example.invalid',password:'Some-test-password-123'});const lm=licenseStore(s,{localTest:true});const login=await lm.admin.authenticateLogin({email:admin.email,password:'Some-test-password-123'});const call=(action,input={})=>lm.admin.handleAuthenticated(login.token,action,input);
 const old={...manifest,features:manifest.features.filter(f=>!f.id.startsWith('publish.'))};await call('lm.program.import',old);
 const get=async()=> (await call('lm.snapshot')).programs.find(p=>p.id==='wset');const before=(await get()).accountTypes;
 await call('lm.program.import',manifest);let p=await get();assert.deepEqual(p.accountTypes,before);assert.ok(Object.values(rights).every(id=>p.features.some(f=>f.id===id)));
 const types=before.map((t,i)=>({...t,features:[...t.features,...Object.values(rights).slice(0,i===0?2:i===1?3:4)]}));await call('lm.account-types.set',{program:'wset',types});p=await get();assert.deepEqual(p.accountTypes,types);
 await call('lm.program.import',manifest);assert.deepEqual((await get()).accountTypes,types);
 const customer=await call('lm.customer.set',{name:'Test company'});const license=await call('lm.license.set',{customer:customer.id,program:'wset',name:'Test',kind:'permanent',enabled:true});await call('lm.grant.set',{license:license.id,user:user.id,accountType:1,extras:[]});
 const {entitlementStore}=await load('entitlements.mjs');const ent=entitlementStore(s.db);const resolve=()=>ent.resolve({id:license.id,program:'wset'},user.id);assert.deepEqual(resolve().features,types[0].features);
 await call('lm.grant.set',{license:license.id,user:user.id,accountType:1,extras:[{kind:'feature',id:rights.New,effect:'deny'},{kind:'feature',id:rights.Rentals,effect:'allow'}]});assert.ok(!resolve().features.includes(rights.New));assert.ok(resolve().features.includes(rights.Rentals));
 }finally{s.db.close();}
});
