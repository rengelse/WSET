import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {importModule,changeProjectModule,resolveBuildAssistant,changeWebsiteModule,moduleCatalogue,archiveModuleVersion} from '../designer/core/module-management.mjs';
import {assistantReference,websiteSelection,selectedWebsiteModule} from '../designer/core/module-library.mjs';
import {writeZip,importEditableProject} from '../designer/core/project-archive.mjs';
import {readDesignerProject,persistDesignerProject} from '../designer/core/project-storage.mjs';
import {nativeDescriptor} from './helpers/native-descriptor.mjs';
const manifest=nativeDescriptor('1.0.96');
const archiveNames=['module.json','frontend/smart-assistant.js','frontend/smart-assistant-live.js','styles/smart-assistant.css','backend/src/Assistant.php','backend/runtime/api.php','backend/runtime/session.php','backend/runtime/entry-api.php'];
async function fixture(t){const base=await mkdtemp(join(tmpdir(),'wset26-'));t.after(()=>rm(base,{recursive:true,force:true}));const libraryRoot=join(base,'Modules');await mkdir(libraryRoot);const install=async version=>{const file=join(base,version+'.zip');await writeFile(file,writeZip(archiveNames.map(name=>({name:'modules/smart-assistant/'+name,bytes:Buffer.from(name==='module.json'?JSON.stringify({schema:'wset-website-module-v1',id:'smart-assistant',requiredProjectEngine:'cbpm-astro-v1',deployment:'manual-two-zip',version,public:{js:['frontend/smart-assistant.js','frontend/smart-assistant-live.js'],css:['styles/smart-assistant.css']},endpoints:['/api/assistant/api.php','/api/assistant/session.php']}):'// fixture '+version)}))));return importModule({libraryRoot,archive:file});};return {base,libraryRoot,install};}
const project=(id,config)=>({projectId:id,root:'/projects/'+id,template:manifest,site:{smartAssistant:config}});
const change=(libraryRoot,p,action,ref)=>changeProjectModule({libraryRoot,project:p,input:{id:'smart-assistant',projectId:p.projectId,root:p.root,action,ref}});
const resolve=(libraryRoot,project)=>resolveBuildAssistant({libraryRoot,project});

const globalResolve=(libraryRoot,project)=>resolveBuildAssistant({libraryRoot,project,global:true});
const toggle=(libraryRoot,p,on)=>changeProjectModule({libraryRoot,project:p,global:true,input:{id:'smart-assistant',projectId:p.projectId,root:p.root,action:on?'enable':'disable'}});
const choose=(libraryRoot,ref,projects=[])=>changeWebsiteModule({libraryRoot,input:{id:'smart-assistant',action:'select',ref},projects});
test('Global selection requires explicit adoption, preserves historic bindings and controls all enabled websites',async t=>{
 const {libraryRoot,install}=await fixture(t);const a=await install('2.0.0'),b=await install('2.0.1');const pa=project('A',{enabled:true,moduleRef:assistantReference(a),displayName:'Alba'}),pb=project('B',{enabled:true,moduleRef:assistantReference(b)}),old=structuredClone([pa,pb]);
 assert.equal(await websiteSelection({libraryRoot}),undefined);await assert.rejects(globalResolve(libraryRoot,pa),/mangler/);await choose(libraryRoot,assistantReference(b),[pa,pb]);assert.deepEqual([pa,pb],old);assert.equal((await globalResolve(libraryRoot,pa)).checksum,b.checksum);assert.equal((await globalResolve(libraryRoot,pb)).checksum,b.checksum);
 const c=await install('2.0.2');assert.equal((await globalResolve(libraryRoot,pa)).checksum,b.checksum);assert.equal((await moduleCatalogue({libraryRoot})).library[0].selection.checksum,b.checksum);await choose(libraryRoot,assistantReference(c),[pa,pb]);assert.equal((await globalResolve(libraryRoot,pa)).checksum,c.checksum);
});
test('Global toggle is project-specific, preserves configuration and rejects old per-project selection API',async t=>{
 const {libraryRoot,install}=await fixture(t);const m=await install('2.0.0');const a=project('A',{enabled:false,moduleRef:null,displayName:'Alba'}),b=project('B',{enabled:false});await assert.rejects(toggle(libraryRoot,a,true),/mangler/);await choose(libraryRoot,assistantReference(m));a.site=await toggle(libraryRoot,a,true);assert.equal(a.site.smartAssistant.enabled,true);assert.equal(a.site.smartAssistant.moduleRef,null);assert.equal(b.site.smartAssistant.enabled,false);await assert.rejects(changeProjectModule({libraryRoot,project:a,global:true,input:{id:'smart-assistant',projectId:'A',root:a.root,action:'select',ref:assistantReference(m)}}),/Moduler/);a.site=await toggle(libraryRoot,a,false);assert.equal(await globalResolve(libraryRoot,a),null);assert.equal(a.site.smartAssistant.displayName,'Alba');
});
test('Global reference protects archival, rejects tampering and refuses clearing while a site is enabled',async t=>{
 const {libraryRoot,install}=await fixture(t);const m=await install('2.0.0'),ref=assistantReference(m),p=project('A',{enabled:true});await choose(libraryRoot,ref,[p]);await assert.rejects(archiveModuleVersion({libraryRoot,ref,retired:true,projects:[]}),/i bruk/);await assert.rejects(changeWebsiteModule({libraryRoot,input:{id:'smart-assistant',action:'clear'},projects:[p]}),/aktivert/);await writeFile(join(m.root,'frontend/smart-assistant.js'),'bad');await assert.rejects(globalResolve(libraryRoot,p),/mangler/);assert.equal(await selectedWebsiteModule({libraryRoot}),null);p.site=await toggle(libraryRoot,p,false);await changeWebsiteModule({libraryRoot,input:{id:'smart-assistant',action:'clear'},projects:[p]});assert.equal(await websiteSelection({libraryRoot}),null);
});
test('Global adoption rejects incompatible enabled websites without altering selection',async t=>{
 const {libraryRoot,install}=await fixture(t);const a=await install('2.0.0'),b=await install('1.0.0'),p=project('A',{enabled:true});await choose(libraryRoot,assistantReference(a));p.template={engine:'unsupported'};await assert.rejects(choose(libraryRoot,assistantReference(b),[p]),/kompatibel/);assert.equal((await websiteSelection({libraryRoot})).checksum,a.checksum);await assert.rejects(changeWebsiteModule({libraryRoot,input:{id:'smart-assistant',action:'select',ref:assistantReference(b)},inventoryIssues:['bad']}),/kontrolleres/);
});
test('Actual module global selection and project reload with no moduleRef changes',{skip:!process.env.WSET_TEST_TEMPLATE_ZIP||!process.env.WSET_TEST_ASSISTANT_ZIP},async t=>{
 const {base,libraryRoot}=await fixture(t);const item=await importEditableProject({archive:process.env.WSET_TEST_TEMPLATE_ZIP,projectsDir:join(base,'Projects'),freshTemplateProject:true});let p=await readDesignerProject(item.root);p.projectId='actual';const m=await importModule({libraryRoot,archive:process.env.WSET_TEST_ASSISTANT_ZIP});await choose(libraryRoot,assistantReference(m),[p]);p.site=await toggle(libraryRoot,p,true);await persistDesignerProject(p);p=await readDesignerProject(p.root);assert.equal((await globalResolve(libraryRoot,p)).root,m.root);assert.equal(p.site.smartAssistant.moduleRef,null);});
