import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';
import access from '../designer/core/unified-access.cjs';
import {filterDistributedProjects} from '../designer/core/licensed-project-delivery.mjs';
const main=await readFile(new URL('../designer/main.cjs',import.meta.url),'utf8');
const finish=main.slice(main.indexOf(' async function finishLocal('),main.indexOf(' async function finishAccount('));
const profile=(id,features,projectPackages=[])=>({user:{id,system:false},license:{id:'license',program:'wset',active:true},deviceId:'d',universalLocal:true,localLicense:true,offlineExpiresAt:Date.now()+60000,features,projectPackages,modules:[]});
function harness({loaded=null,dirty=false}={}){
 let loggedOut=0,syncs=0,opened=0;
 const env={loaded,unsavedUserChanges:()=>dirty,accountPrefs:{clear(){}},accountClient:null,accountProfile:null,syncLicensedModules:async()=>{syncs++},rawTemplateLibrary:{list:async()=>({items:[]})},templateRows:[],templateRetryAt:1,projectRows:[],syncRetryAt:1,packageRetryAt:1,openRecentAfterLogin:async()=>{opened++},setTimeout:()=>{},workspace:new Proxy({},{get(){throw Error('Login must not access workspace ownership');}})};
 const fn=runInNewContext(finish+'\nfinishLocal',env);
 return {env,run:p=>fn({profile:p,client:{logout:async()=>{loggedOut++}}}),counts:()=>({loggedOut,syncs,opened})};
}
test('existing and new accounts log in without project.admin, owner identity or customer metadata',async()=>{
 for(const p of [profile('original',['project.manage','website.edit','project.admin']),profile('employee',['project.manage','properties.edit'],['shared']),profile('old-lease',['project.manage','website.edit']),profile('no-project-rights',[])]){
  assert.equal(access.canUseEditor(p),true);const h=harness();assert.equal(await h.run(p),p);assert.equal(h.env.accountProfile,p);assert.deepEqual(h.counts(),{loggedOut:0,syncs:1,opened:1});
 }
});
test('legacy ownership files are ignored, never read, rewritten or deleted by login',async()=>{
 const root=await mkdtemp(join(tmpdir(),'wset-login-231-'));try{
  const settings=join(root,'Settings');await mkdir(settings);const file=join(settings,'ulm-workspace-owner.json');
  for(const contents of ['{"version":1,"scope":"old"}','{"version":2,"scope":"other"}','invalid JSON']){
   await writeFile(file,contents);const h=harness();await h.run(profile('different',['project.manage','properties.edit']));assert.equal(await readFile(file,'utf8'),contents);
  }
 }finally{await rm(root,{recursive:true,force:true});}
});
test('password, PIN and enrollment use the same owner-free completion; attaching requires no owner marker',()=>{
 assert.match(main,/if\(local\)return await finishLocal\(local\)/);assert.match(main,/pinLogin\(input\?\.email,input\?\.pin,input\?\.remember!==false\);if\(local\)return await finishLocal\(local\)/);assert.match(main,/return finishLocal\(local\)/);
 assert.doesNotMatch(main,/claimLocalWorkspace|claimWorkspaceOwner|ulm-workspace-owner|firmaidentitet/);assert.match(main,/await checkWorkspaceRoot\(chosen\.filePaths\[0\]\)/);
 assert.throws(()=>access.assertRoute(profile('staff',['project.manage','properties.edit']),'p','wset:workspace:choose',['root','attach']),/project.admin/);
});
test('existing unsaved-project protection remains enforced',async()=>{const h=harness({loaded:{},dirty:true});await assert.rejects(h.run(profile('new',['project.manage'])),/Ulagret prosjekt/);assert.deepEqual(h.counts(),{loggedOut:1,syncs:0,opened:0});});
test('same distributed project opens for two assigned users; unrelated and revoked packages stay hidden even with website.edit; files stay unchanged',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'wset-project-access-231-'));try{
  const items=[];for(const id of ['shared','other']){const root=join(dir,'LPM-'+createHash('sha256').update(id).digest('hex'));await mkdir(root);await writeFile(join(root,'.wset-distribution.json'),JSON.stringify({schema:1,id,version:'1.0.0',sha256:'a'.repeat(64)}));await writeFile(join(root,'project-data'),'unchanged');items.push({id,root});}
  const result={items,issues:[]};for(const p of [profile('admin',['project.manage','website.edit','project.admin'],['shared']),profile('employee',['project.manage','properties.edit'],['shared']),profile('different',['project.manage','website.edit'],['other']),profile('revoked',['project.manage','website.edit'],[])]){
   const visible=await filterDistributedProjects(access.filterProjects(p,result),{allowed:p.projectPackages,allowLocal:access.websiteEditor(p)});assert.deepEqual(visible.items.map(x=>x.id),p.projectPackages);
  }
  for(const p of items)assert.equal(await readFile(join(p.root,'project-data'),'utf8'),'unchanged');
 }finally{await rm(dir,{recursive:true,force:true});}
});
