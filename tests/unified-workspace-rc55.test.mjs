import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {openUnifiedWorkspace,relocateWorkspace,storageOverview,unifiedPaths} from '../designer/core/unified-workspace.mjs';
import {createWorkspace} from '../designer/core/workspace.mjs';
import {createServerManager} from '../designer/core/server-manager.mjs';
import {importEditableProject,readSafeProjectZipEntries,writeZip} from '../designer/core/project-archive.mjs';
import {createFolderTemplateLibrary} from '../designer/core/folder-template-library.mjs';
import {readDesignerProject,persistDesignerProject,setProjectBackupRoot} from '../designer/core/project-storage.mjs';
import {prepareTemplateSwitch,commitTemplateSwitch,listTemplateBackups,rollbackTemplateSwitch,recoverTemplateSwitch} from '../designer/core/template-switching.mjs';
const hash=s=>createHash('sha256').update(s).digest('hex');
const id='a0000000-0000-4000-8000-000000000001';
const put=async(p,v)=>{await fs.mkdir(dirname(p),{recursive:true});await fs.writeFile(p,typeof v==='string'||Buffer.isBuffer(v)?v:JSON.stringify(v));};
const get=async p=>JSON.parse(await fs.readFile(p,'utf8'));
async function context(fn){const base=await fs.mkdtemp(join(tmpdir(),'wset55-'));try{await fn({base,dataRoot:join(base,'Electron'),defaultRoot:join(base,'WSET'),recentFile:join(base,'Electron','recent.json')});}finally{setProjectBackupRoot(null);await fs.rm(base,{recursive:true,force:true});}}
async function wset(opts){const unified=await openUnifiedWorkspace(opts);const w=await createWorkspace({dataRoot:unified.paths.registry,defaultRoot:unified.root,recentFile:join(unified.paths.registry,'wset-recent-projects.json'),unified});return {unified,w};}
async function project(root){await put(join(root,'package.json'),{version:'1.4.4-rc.28'});await put(join(root,'project','website.json'),{brand:{displayName:'Customer'}});await put(join(root,'.wset-local-project.json'),{schema:1,id,createdAt:'2026-01-01',dashboard:{name:'My customer'},lifecycle:{notes:'Private note'}});await put(join(root,'private','supplier.xml'),'<private/>');}
test('v1.0.84 creates a clean workspace without importing obsolete external projects or modules',()=>context(async opts=>{
 const old=join(opts.base,'external','old-project'),external=join(opts.base,'old-modules');
 await project(old);await put(join(external,'OldModule','active.json'),'legacy');
 await put(join(opts.dataRoot,'wset-workspace.json'),{schema:1,root:opts.defaultRoot,overrides:{modules:external}});
 await put(opts.recentFile,[old]);
 const {unified,w}=await wset(opts);
 assert.equal((await w.projects()).items.length,0);
 assert.deepEqual(unified.issues,[]);
 assert.deepEqual(await fs.readdir(unified.paths.modules),[]);
 assert.equal(await fs.readFile(join(old,'private','supplier.xml'),'utf8'),'<private/>');
 assert.equal((await wset(opts)).unified.root,unified.root);
 assert.equal((await storageOverview(unified.root)).rows.length,8);
 await assert.rejects(w.configure('modules',external),/hele arbeidsområdet/);
}));
test('Workspace move copies verified data and preserves source, IDs, profiles and registry rebuild',()=>context(async opts=>{const {unified,w}=await wset(opts);const old=join(unified.paths.projects,'Customer');await project(old);await put(join(unified.paths.settings,'server-profiles',hash(id)+'.json'),{profiles:[{id:'p',localRoot:join(old,'private')}],history:[]});await put(join(unified.paths.temp,'ephemeral'),'temp');await put(join(old,'node_modules','generated'),'cache');await put(join(old,'private','dist','real-data'),'must keep');await w.projects();const dest=join(opts.base,'Moved');await relocateWorkspace({...opts,root:unified.root,destination:dest,mode:'copy'});const next=await wset(opts);const item=(await next.w.projects()).items[0];assert.equal(item.id,id);assert.equal(item.root,join(dest,'Projects','Customer'));assert.equal(await fs.readFile(join(item.root,'private','dist','real-data'),'utf8'),'must keep');await assert.rejects(fs.stat(join(item.root,'node_modules')),e=>e.code==='ENOENT');await assert.rejects(fs.stat(join(dest,'System','Temp','ephemeral')),e=>e.code==='ENOENT');assert.equal((await get(join(next.unified.paths.settings,'server-profiles',hash(id)+'.json'))).profiles[0].localRoot,join(item.root,'private'));assert.equal(await fs.readFile(join(old,'private','supplier.xml'),'utf8'),'<private/>');await fs.rm(join(next.unified.paths.registry,'wset-project-registry.json'));assert.equal((await (await wset(opts)).w.projects()).items[0].id,id);await relocateWorkspace({...opts,root:dest,destination:unified.root,mode:'attach'});assert.equal((await wset(opts)).unified.root,unified.root);}));
test('Conflicting and nested workspace moves do not change the active workspace',()=>context(async opts=>{const {unified}=await wset(opts);const dest=join(opts.base,'notempty');await put(join(dest,'important'),'keep');await assert.rejects(relocateWorkspace({...opts,root:unified.root,destination:dest,mode:'copy'}),/tom/);await assert.rejects(relocateWorkspace({...opts,root:unified.root,destination:join(unified.root,'nested'),mode:'copy'}),/utenfor/);assert.equal((await wset(opts)).unified.root,unified.root);assert.equal(await fs.readFile(join(dest,'important'),'utf8'),'keep');}));
test('Physical archive and restore preserve project identity and private files',()=>context(async opts=>{const {unified,w}=await wset(opts);const p=join(unified.paths.projects,'Customer');await project(p);const before=(await w.projects()).items[0];await w.archiveProject(before.id);const archived=(await w.projects()).items[0];assert.equal(archived.id,before.id);assert.equal(archived.archived,true);assert.equal(archived.root,join(unified.paths.archive,'Customer'));await assert.rejects(fs.stat(p),e=>e.code==='ENOENT');await w.archiveProject(id,true);const restored=(await w.projects()).items[0];assert.equal(restored.root,p);assert.equal(restored.id,id);assert.equal(restored.lifecycle.notes,'Private note');}));
test('v1.0.84 existing outside modules never migrate into a new workspace',()=>context(async opts=>{
 await put(join(opts.dataRoot,'modules','OldModule','active.json'),'old');
 const {unified}=await wset(opts);
 assert.deepEqual(await fs.readdir(unified.paths.modules),[]);
 assert.equal(await fs.readFile(join(opts.dataRoot,'modules','OldModule','active.json'),'utf8'),'old');
 assert.equal((await get(join(opts.dataRoot,'wset-workspace-location.json'))).root,unified.root);
}));
test('Server profiles use stable project IDs across moves',()=>context(async opts=>{const {unified}=await wset(opts);const dir=join(unified.paths.settings,'server-profiles');await put(join(dir,hash(id)+'.json'),{profiles:[{id:'one',name:'FTP',secret:'encrypted'}],history:[]});const s=createServerManager({dataRoot:dir,home:opts.base,crypt:{},confirm:async()=>true});await s.setScope(join(opts.base,'one'),id);assert.equal(s.snapshot().profiles[0].name,'FTP');assert.equal(s.snapshot().profiles[0].hasSecret,true);await s.setScope(join(opts.base,'two'),id);assert.equal(s.snapshot().profiles[0].name,'FTP');s.close();}));
test('Actual Mal 01: save and switch backups in central workspace survive move and rollback',{skip:!process.env.WSET_TEST_TEMPLATE_ZIP},()=>context(async opts=>{const {unified,w}=await wset(opts);const paths=unified.paths;const lib=createFolderTemplateLibrary({getRoot:()=>paths.templates,scratchRoot:paths.temp});const archive=process.env.WSET_TEST_TEMPLATE_ZIP;const first=(await lib.import(archive)).entry;const {root}=await lib.create(first.key,paths.projects);const p=await w.register(root);setProjectBackupRoot(paths.backups);let source=await readDesignerProject(root);source.site.brand.displayName='My customer';const saved=await persistDesignerProject(source);assert.ok(saved.backup.startsWith(join(paths.backups,p.id,'Content')));source=await readDesignerProject(root);const original=await fs.readFile(join(root,'project','website.json'));const entries=readSafeProjectZipEntries(await fs.readFile(archive));for(const f of entries){if(f.name==='project/template.json'||f.name==='wset-project.json'){const x=JSON.parse(f.bytes);if(f.name==='project/template.json')x.templateVersion='1.4.4-rc.28.2';else x.template.templateVersion='1.4.4-rc.28.2';f.bytes=Buffer.from(JSON.stringify(x));}}const nextZip=join(opts.base,'new.zip');await put(nextZip,writeZip(entries));const second=(await lib.import(nextZip)).entry;const target=await lib.mappingTarget(second.key,second.digest);const staged=await lib.stagePreview(second.key,second.digest);const journal=join(paths.registry,'wset-switch-journal.json');try{const plan=await prepareTemplateSwitch({source,target,staged,backupRoot:paths.backups});await commitTemplateSwitch({plan,journal,approved:true,checkTarget:()=>lib.mappingTarget(second.key,second.digest),verifyBuild:async()=>{}});}finally{await staged.dispose();}assert.equal((await listTemplateBackups(root,paths.backups)).length,1);const dest=join(opts.base,'moved');await relocateWorkspace({...opts,root:unified.root,destination:dest,mode:'copy'});const moved=await wset(opts);const item=(await moved.w.projects()).items[0];const backup=(await listTemplateBackups(item.root,moved.unified.paths.backups))[0];assert.ok(backup);await rollbackTemplateSwitch({root:item.root,id:backup.id,journal:join(moved.unified.paths.registry,'wset-switch-journal.json'),approved:true,backupRoot:moved.unified.paths.backups});assert.deepEqual(await fs.readFile(join(item.root,'project','website.json')),original);assert.equal((await readDesignerProject(item.root)).template.templateVersion,first.template.templateVersion);}));

test('v1.0.84 UI preferences save directly by stable project ID without import/migration',()=>context(async opts=>{
 const {createWorkspacePreferences}=await import('../designer/core/workspace-preferences.cjs');
 const file=join(opts.defaultRoot,'Settings','ui-preferences.json');
 const first=createWorkspacePreferences(file);
 assert.equal(first.get('wset-tasks-v1:'+id),null);
 first.set('wset-tasks-v1:'+id,'[{"text":"Review","done":false}]');
 first.set('wset-tree-visible','true');
 const second=createWorkspacePreferences(file);
 assert.match(second.get('wset-tasks-v1:'+id),/Review/);
 assert.equal(second.get('wset-tree-visible'),'true');
 assert.equal(second.importLegacy,undefined);
 assert.throws(()=>second.set('arbitrary/path','invalid'));
}));
test('Corrupt project index is recoverable from the workspace without changing identity',()=>context(async opts=>{const {unified,w}=await wset(opts);await project(join(unified.paths.projects,'Customer'));await w.projects();await put(join(unified.paths.registry,'wset-project-registry.json'),'invalid JSON');const result=await w.projects();assert.equal(result.items[0].id,id);assert.ok((await fs.readdir(unified.paths.registry)).some(f=>f.includes('.corrupt-')));}));
