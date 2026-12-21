import test from 'node:test';import assert from 'node:assert/strict';
import * as fs from 'node:fs/promises';import {join,dirname} from 'node:path';import {tmpdir} from 'node:os';
import {createWorkspace} from '../designer/core/workspace.mjs';
import {openUnifiedWorkspace} from '../designer/core/unified-workspace.mjs';
import prefs from '../designer/core/workspace-preferences.cjs';
import {createProjectBackup,restoreProjectBackup} from '../designer/core/project-recovery.mjs';
import {exportEditableProject,readSafeProjectZipEntries,importEditableProject} from '../designer/core/project-archive.mjs';
import {readDesignerProject,saveDesignerProjectAs} from '../designer/core/project-storage.mjs';
import {dashboardSummary} from '../designer/core/project-dashboard.mjs';
import {nativeDescriptor} from './helpers/native-descriptor.mjs';
const id='a0000000-0000-4000-8000-000000000001',key='wset-tasks-v1:'+id;
const tasks=[{id:'t1',text:'SEO',description:'Private note',status:'progress',due:'2026-12-30',priority:'high',reminder:'before',subtasks:[{text:'Step',done:true}]}];
const meta={schema:1,id,createdAt:'2026-01-01',dashboard:{name:'Customer',domain:'example.com'},lifecycle:{notes:'private'}};
async function put(file,data){await fs.mkdir(dirname(file),{recursive:true});await fs.writeFile(file,typeof data==='string'?data:JSON.stringify(data));}
async function context(t){const base=await fs.realpath(await fs.mkdtemp(join(tmpdir(),'w151-')));t.after(()=>fs.rm(base,{recursive:true,force:true}));return {base,async open(name){const unified=await openUnifiedWorkspace({dataRoot:join(base,name+'-app'),defaultRoot:join(base,name)});const pref=prefs.createWorkspacePreferences(join(unified.paths.settings,'ui-preferences.json'));const w=await createWorkspace({dataRoot:unified.paths.registry,defaultRoot:unified.root,recentFile:join(unified.paths.registry,'wset-recent-projects.json'),unified,migrateTasks:(root,id)=>pref.migrateTasks(root,id)});return {unified,pref,w};}};}
async function project(root){const d=nativeDescriptor();await put(join(root,'.wset-local-project.json'),meta);await put(join(root,'package.json'),{version:d.templateVersion});await put(join(root,'project/template.json'),d);await put(join(root,'project/website.json'),JSON.parse(await fs.readFile(new URL('./fixtures/website-seed.json',import.meta.url))));for(const [name,code] of Object.entries({'src/lib/dynamic-site.mjs':'export function renderDynamicSite(){return {html:"<main/>"}}','src/lib/render-site.mjs':'export function renderSite(){return "<main/>"}','src/lib/section-fragments.mjs':'export function splitMainSections(){return []} export function legacySectionMap(){return {}}','src/lib/template-editor.mjs':'export function templateTextEntries(){return []}','public/site.js':'// fixture','scripts/package-manual-site.mjs':'// fixture'}))await put(join(root,name),code);const seed=JSON.parse(await fs.readFile(join(root,'project/website.json')));const refs=new Set([...JSON.stringify(seed).matchAll(/(?:\/)?assets\/[a-zA-Z0-9_./-]+\.(?:webp|jpg|jpeg|png|svg)/g)].map(m=>m[0].replace(/^\//,'')));for(const item of [...seed.services,...seed.projects])if(item.img)refs.add('assets/'+item.img+'.webp');for(const ref of refs)await put(join(root,'public',ref),'fixture asset');return root;}
async function nativeWithoutPackage(root){await project(root);await fs.rm(join(root,'package.json'));return root;}
async function dashboard(w){return Promise.all((await w.projects()).items.map(p=>dashboardSummary(p,{includeIntegrity:false})));}
test('Opened native project without package.json appears in Mine nettsteder and stays registered',async t=>{
 const c=await context(t),a=await c.open('old'),root=await nativeWithoutPackage(join(a.unified.paths.projects,'Costa Blanca 1'));
 const opened=await readDesignerProject(root);const entry=await a.w.register(opened.root);assert.equal(entry.id,id);
 const items=await dashboard(a.w);assert.equal(items.length,1);assert.equal(items[0].root,root);assert.equal(items[0].readable,true);assert.equal(items[0].id,id);assert.equal(items[0].archived,false);
 const restarted=await c.open('old');assert.equal((await dashboard(restarted.w))[0].id,id);
 await assert.rejects(fs.stat(join(root,'package.json')),{code:'ENOENT'});
});
test('Missing or corrupt registry rebuilds native project, preserving tasks and local identity',async t=>{
 const c=await context(t),a=await c.open('old'),root=await nativeWithoutPackage(join(a.unified.paths.projects,'Customer'));a.pref.setProjectTasks(root,id,key,JSON.stringify(tasks));await a.w.register(root);
 const before=await fs.readFile(join(root,'.wset-local-project.json')),index=join(a.unified.paths.registry,'wset-project-registry.json');
 await fs.rm(index);assert.equal((await a.w.projects()).items[0].id,id);await put(index,'bad');assert.equal((await a.w.projects()).items[0].id,id);assert.deepEqual(await fs.readFile(join(root,'.wset-local-project.json')),before);assert.deepEqual(JSON.parse(a.pref.getProjectTasks(root,id,key)),tasks);
 const b=await c.open('new');const restored=join(b.unified.paths.projects,'Customer');await fs.cp(root,restored,{recursive:true});assert.equal((await dashboard(b.w))[0].id,id);assert.deepEqual(JSON.parse(b.pref.getProjectTasks(restored,id,key)),tasks);
});
test('Native project and conventional project appear together; archive and restore keep identity',async t=>{
 const c=await context(t),a=await c.open('old'),root=await nativeWithoutPackage(join(a.unified.paths.projects,'Customer'));await a.w.register(root);const source=await readDesignerProject(root);
 const second=await saveDesignerProjectAs({...source,destination:join(a.unified.paths.projects,'Second')});await put(join(second.root,'package.json'),{version:source.template.templateVersion});const item=await a.w.register(second.root);assert.notEqual(item.id,id);assert.equal((await dashboard(a.w)).filter(p=>!p.archived).length,2);
 await a.w.archiveProject(id);assert.equal((await dashboard(a.w)).filter(p=>!p.archived).length,1);await a.w.archiveProject(id,true);assert.equal((await dashboard(a.w)).filter(p=>!p.archived).length,2);
});
test('Incomplete unrelated folder is not listed as a native project; bad descriptor reported',async t=>{
 const c=await context(t),a=await c.open('old');const root=join(a.unified.paths.projects,'unrelated');await put(join(root,'project','website.json'),{brand:{displayName:'not a project'}});const bad=join(a.unified.paths.projects,'bad');await put(join(bad,'project','website.json'),{});await put(join(bad,'project','template.json'),{schema:'wrong'});const result=await a.w.projects();assert.equal(result.items.length,0);assert.match(result.issues.join(' '),/bad/);await assert.rejects(fs.stat(join(root,'.wset-local-project.json')),{code:'ENOENT'});
});
test('Registered native project can be removed through existing recycle-bin workflow, never arbitrary deletion',async t=>{
 const c=await context(t),a=await c.open('old'),root=await nativeWithoutPackage(join(a.unified.paths.projects,'Customer'));await a.w.register(root);await assert.rejects(a.w.deleteProject(id,a.unified.paths.projects,async()=>assert.fail('unsafe')),/plassering/);
 const recycled=join(c.base,'recycle');await a.w.deleteProject(id,root,p=>fs.rename(p,recycled));assert.equal((await a.w.projects()).items.length,0);assert.equal(JSON.parse(await fs.readFile(join(recycled,'.wset-local-project.json'))).id,id);
});
test('Duplicate native ID is not auto-reassigned; missing registered website file is reported',async t=>{
 const c=await context(t),a=await c.open('old'),root=await nativeWithoutPackage(join(a.unified.paths.projects,'Customer'));await a.w.register(root);const duplicate=join(a.unified.paths.archive,'Duplicate');await fs.cp(root,duplicate,{recursive:true});await assert.rejects(a.w.register(duplicate),/Duplisert/);const list=await a.w.projects();assert.equal(list.items.length,1);assert.match(list.issues.join(' '),/Duplisert/);assert.equal(JSON.parse(await fs.readFile(join(duplicate,'.wset-local-project.json'))).id,id);await fs.rm(duplicate,{recursive:true});await fs.rm(join(root,'project','website.json'));const missing=await a.w.projects();assert.equal(missing.items.length,0);assert.match(missing.issues.join(' '),/Customer/);
});

test('Registered original opens even with alphabetically earlier manual copy; copy and deletion remain blocked',async t=>{
 const c=await context(t),a=await c.open('old'),root=await nativeWithoutPackage(join(a.unified.paths.projects,'Z original'));await a.w.register(root);
 const copy=join(a.unified.paths.projects,'A manual copy');await fs.cp(root,copy,{recursive:true});const originalBytes=await fs.readFile(join(root,'.wset-local-project.json')),copyBytes=await fs.readFile(join(copy,'.wset-local-project.json'));
 const result=await a.w.projects();assert.deepEqual(result.items.map(p=>p.root),[root]);assert.match(result.issues.join(' '),/registrert original/);assert.equal((await a.w.register(root)).id,id);await assert.rejects(a.w.register(copy),/Duplisert/);
 const restarted=await c.open('old');assert.deepEqual((await restarted.w.projects()).items.map(p=>p.root),[root]);assert.equal((await restarted.w.register(root)).id,id);
 await assert.rejects(restarted.w.deleteProject(id,root,async()=>assert.fail('must not trash')),/Duplisert/);await assert.rejects(restarted.w.archiveProject(id),/Duplisert/);
 assert.deepEqual(await fs.readFile(join(root,'.wset-local-project.json')),originalBytes);assert.deepEqual(await fs.readFile(join(copy,'.wset-local-project.json')),copyBytes);
});
test('No registry plus conflicting identity does not silently select an arbitrary project; moving copy resolves it',async t=>{
 const c=await context(t),a=await c.open('old'),root=await nativeWithoutPackage(join(a.unified.paths.projects,'Z original'));const copy=join(a.unified.paths.projects,'A copy');await fs.cp(root,copy,{recursive:true});
 const index=join(a.unified.paths.registry,'wset-project-registry.json');await fs.rm(index,{force:true});const result=await a.w.projects();assert.equal(result.items.length,0);assert.match(result.issues.join(' '),/ingen entydig original/);await assert.rejects(a.w.register(root),/Duplisert/);await assert.rejects(a.w.register(copy),/Duplisert/);
 await fs.rename(copy,join(c.base,'backup-copy'));assert.deepEqual((await a.w.projects()).items.map(x=>x.root),[root]);assert.equal((await a.w.register(root)).id,id);
});
