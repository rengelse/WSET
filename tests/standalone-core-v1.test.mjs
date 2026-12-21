import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs/promises';
import {join,relative} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import config from '../electron-builder.cjs';
import hook from '../scripts/verify-app-package.cjs';
import {createFolderTemplateLibrary} from '../designer/core/folder-template-library.mjs';
import {importEditableProject,exportEditableProject,readSafeProjectZipEntries,writeZip} from '../designer/core/project-archive.mjs';
import {projectAssistantModule,selectedAssistantModule,importAssistantModule,listAssistantModules,assistantReference,discoverModuleArchives} from '../designer/core/module-library.mjs';
import {createWorkspace} from '../designer/core/workspace.mjs';
import {renderSite,propertyModulePreview} from '../designer/core/renderer-runtime.mjs';
import {migrateProjectForDesigner} from '../designer/core/project-migrations.mjs';
import {installDemoTeam} from '../designer/core/demo-team.mjs';
import {nativeTest} from './helpers/native-test-renderer.mjs';
const root=new URL('../',import.meta.url);
const seed=JSON.parse(await fs.readFile(new URL('./fixtures/website-seed.json',import.meta.url),'utf8'));
async function ctx(t){const dir=await fs.mkdtemp(join(tmpdir(),'wset104-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));return dir;}
const content=version=>writeZip(['module.json','frontend/smart-assistant.js','frontend/smart-assistant-live.js','styles/smart-assistant.css','backend/src/Assistant.php','backend/runtime/api.php','backend/runtime/session.php','backend/runtime/entry-api.php'].map(file=>({name:'modules/smart-assistant/'+file,bytes:Buffer.from(file==='module.json'?JSON.stringify({schema:'wset-website-module-v1',id:'smart-assistant',requiredProjectEngine:'cbpm-astro-v1',deployment:'manual-two-zip',version,public:{js:['frontend/smart-assistant.js','frontend/smart-assistant-live.js'],css:['styles/smart-assistant.css']},endpoints:['/api/assistant/api.php','/api/assistant/session.php']}):'// synthetic test only '+version)})));
const site=ref=>({smartAssistant:{enabled:true,moduleRef:ref}});
test('Standalone package allowlist covers only actual editor files and rejects unexpected payloads',async()=>{
 const expected=JSON.parse(await fs.readFile(new URL('../build/app-files.json',import.meta.url),'utf8'));
 const walk=async dir=>(await Promise.all((await fs.readdir(dir,{withFileTypes:true})).map(d=>d.isDirectory()?walk(join(dir,d.name)):[join(dir,d.name)]))).flat();
 const dir=fileURLToPath(new URL('../designer/',import.meta.url));
 assert.deepEqual((await walk(dir)).map(p=>'designer/'+relative(dir,p).replaceAll('\\','/')).sort(),expected);
 assert.deepEqual(config.files.filter(f=>f.startsWith('designer/')),expected);
 // Explicit UI-only branding asset; no website/project media may be bundled.
 // Native service installation payloads are approved runtime assets, not
 // embedded website code. Keep all other PHP files forbidden by this test;
 // the exact file inventory, not a wildcard, still governs the builder.
 assert.ok(!expected.filter(p=>p!=='designer/ui/branding/login-coast.webp').some(p=>/renderer-packs\/|compat\/|website-seed|redsp-kyero|\.zip$|\.webp$|\.xml$/.test(p)));
 assert.ok(expected.filter(p=>p.endsWith('.php')).every(p=>/^designer\/runtime\/(?:property-service|catalog-service)\/[a-z0-9-]+\.php$/.test(p)));
 assert.ok(expected.includes('designer/runtime/property-service/api.php'));
 assert.ok(expected.includes('designer/runtime/catalog-service/install.php'));
 const inventory=['package.json',...expected,'node_modules','node_modules/sharp/package.json'];
 hook.verifyInventory(inventory);
 for(const path of ['Templates/x.zip','designer/compat/website-seed.json','designer/modules/smart-assistant/frontend/smart-assistant.js','Projects/customer/project/website.json','tests/fixtures/website-seed.json'])assert.throws(()=>hook.verifyInventory([...inventory,path]),/unapproved/);
 assert.throws(()=>hook.verifyInventory(inventory.filter(p=>p!=='designer/main.cjs')),/missing/);
});
test('Fresh workspace contains no projects, templates or modules and does not require bundled website',async t=>{
 const b=await ctx(t),w=await createWorkspace({dataRoot:join(b,'data'),defaultRoot:join(b,'workspace'),recentFile:join(b,'recent.json')});const p=w.state().paths;
 const lib=createFolderTemplateLibrary({getRoot:()=>p.templates,scratchRoot:join(b,'scratch')});
 assert.deepEqual((await lib.list()).items,[]);assert.deepEqual((await w.projects()).items,[]);assert.deepEqual(await listAssistantModules({libraryRoot:p.modules}),[]);
 assert.equal(await projectAssistantModule({libraryRoot:p.modules,site:site(null)}),null);
 assert.throws(()=>renderSite(),/Ingen aktiv/);
});
test('No embedded listing fallback: property preview with no XML contains no sample cards',nativeTest(()=>{
 const data=migrateProjectForDesigner(seed);const html=propertyModulePreview(data,'no','all',{listings:null});
 // Language registry includes historical demo labels even when there are
 // no listings. Inspect rendered markup, not the inert locale JSON.
 const visibleHtml=html.replace(/<script id="cbpm-ui-messages" type="application\/json">[\s\S]*?<\/script>/g,'');
 assert.match(visibleHtml,/Ingen publiserte eiendommer i denne kategorien\./);
 assert.doesNotMatch(visibleHtml,/<article class="cbpm-sale-card"|data-property-id="|REDsp testdata|DEMO treff/);
}));
test('Importing two assistant ZIPs keeps project bindings isolated and does not execute imported code',async t=>{
 const b=await ctx(t),libraryRoot=join(b,'modules');const a=join(b,'a.zip'),c=join(b,'b.zip');await fs.writeFile(a,content('1.9.10'));await fs.writeFile(c,content('1.9.11'));
 const m1=await importAssistantModule({archive:a,libraryRoot}),ref1=assistantReference(m1),p1=site(ref1);const m2=await importAssistantModule({archive:c,libraryRoot}),ref2=assistantReference(m2),p2=site(ref2);
 assert.equal((await selectedAssistantModule({libraryRoot})).version,'1.9.11');assert.equal((await projectAssistantModule({libraryRoot,site:p1})).version,'1.9.10');assert.equal((await projectAssistantModule({libraryRoot,site:p2})).version,'1.9.11');
 assert.equal(await projectAssistantModule({libraryRoot,site:site(null)}),null);assert.equal(await projectAssistantModule({libraryRoot,site:{smartAssistant:{enabled:true}}}),null);assert.equal((await listAssistantModules({libraryRoot})).length,2);
 await fs.writeFile(join(m1.root,'frontend/smart-assistant.js'),'tampered');assert.equal(await projectAssistantModule({libraryRoot,site:p1}),null);assert.equal((await projectAssistantModule({libraryRoot,site:p2})).version,'1.9.11');
});
test('Legacy shared selection survives new import unchanged, explicit reference can select old version',async t=>{
 const b=await ctx(t),libraryRoot=join(b,'modules');const a=join(b,'a.zip'),c=join(b,'b.zip');await fs.writeFile(a,content('1.9.10'));await fs.writeFile(c,content('1.9.11'));const old=await importAssistantModule({archive:a,libraryRoot});
 // Recreate rc1.0.3 library: active.json plus extracted version, no receipts/frozen default.
 await fs.rm(join(libraryRoot,'smart-assistant','receipts'),{recursive:true});await fs.rm(join(libraryRoot,'smart-assistant','legacy-default.json'));
 const legacy={smartAssistant:{enabled:true}};assert.equal((await projectAssistantModule({libraryRoot,site:legacy})).version,old.version);
 await importAssistantModule({archive:c,libraryRoot});assert.equal((await projectAssistantModule({libraryRoot,site:legacy})).version,old.version);assert.equal((await projectAssistantModule({libraryRoot,site:site(assistantReference(old))})).version,old.version);
});
test('Actual template import and demo content are external; template export drops project module binding',{skip:!process.env.WSET_TEST_NATIVE_TEMPLATE_ZIP},async t=>{
 const b=await ctx(t),zip=process.env.WSET_TEST_NATIVE_TEMPLATE_ZIP,original=await fs.readFile(zip);const p=await importEditableProject({archive:zip,projectsDir:join(b,'projects'),freshTemplateProject:true});const file=join(p.root,'project','website.json'),data=JSON.parse(await fs.readFile(file));assert.equal(data.smartAssistant.moduleRef,null);assert.equal(data.smartAssistant.enabled,false);
 const demo=await installDemoTeam({root:p.root,templateRoot:p.root,site:{...data,team:[]}});assert.ok(demo.added>0);assert.deepEqual(demo.site.team.map(x=>x.id),data.team.filter(x=>x.isSample===true).map(x=>x.id));
 data.smartAssistant.moduleRef={id:'smart-assistant',version:'1.9.10',checksum:'a'.repeat(64)};await fs.writeFile(file,JSON.stringify(data));const out=join(b,'template.zip');await exportEditableProject({root:p.root,destination:out,kind:'template'});const output=JSON.parse(readSafeProjectZipEntries(await fs.readFile(out)).find(f=>f.name==='project/website.json').bytes);assert.ok(!Object.hasOwn(output.smartAssistant,'moduleRef'));assert.deepEqual(await fs.readFile(zip),original);
});

test('ZIP discovery is read-only; import approval uses exact checksum',async t=>{
 const b=await ctx(t),libraryRoot=join(b,'modules');await fs.mkdir(libraryRoot);const zip=join(libraryRoot,'assistant.zip');await fs.writeFile(zip,content('1.9.10'));
 const catalogue=await discoverModuleArchives({libraryRoot});assert.equal(catalogue.items.length,1);assert.deepEqual(await fs.readdir(libraryRoot),['assistant.zip']);assert.deepEqual(await listAssistantModules({libraryRoot}),[]);
 await fs.writeFile(zip,content('1.9.11'));await assert.rejects(importAssistantModule({archive:zip,libraryRoot,expectedChecksum:catalogue.items[0].checksum}),/endret/);assert.deepEqual(await fs.readdir(libraryRoot),['assistant.zip']);
});
