import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {validateTemplateDescriptor,resolveTemplateDescriptor,legacyTemplateDescriptor,assertSupportedTemplate} from '../designer/core/template-contract.mjs';
import {rendererHints,withTemplateRenderer,renderDynamicSite} from '../designer/core/renderer-runtime.mjs';
import {readSafeProjectZipEntries,writeZip,importEditableProject,exportEditableProject} from '../designer/core/project-archive.mjs';
import {readDesignerProject} from '../designer/core/project-storage.mjs';
import {migrateProjectForDesigner} from '../designer/core/project-migrations.mjs';
import {resolveIndustry,editRuntime,assertUniversalRenderer} from '../designer/core/assistant-industry.mjs';
import {moduleDescriptor,moduleCompatible,importModule,changeProjectModule} from '../designer/core/module-management.mjs';
import {applyEditorCommand} from '../designer/core/editor-operations.mjs';
import {assertTemplateUpdate,templateVersionStatus} from '../designer/core/template-versions.mjs';
import {assistantReference} from '../designer/core/module-library.mjs';
const legacy=legacyTemplateDescriptor('1.0.0');
const nordic={...legacy,id:'property.nordic-modern'};
const alias={...legacy,id:'property.contract-fixture',name:'Contract fixture',rendererProfile:{id:nordic.id,version:1}};
const site=migrateProjectForDesigner(JSON.parse(await readFile(new URL('./fixtures/website-seed.json',import.meta.url))));
test('An explicit renderer profile reuses trusted Core rendering without registering a new ID',()=>{
 assert.deepEqual(validateTemplateDescriptor(alias).rendererProfile,alias.rendererProfile);
 assert.equal(rendererHints(alias).rendererProfileId,nordic.id);
 assert.equal(rendererHints(alias).homepageMode,'slideshow');assert(rendererHints(alias).capabilities.includes('hero.slideshow'));assert(!rendererHints(alias).capabilities.includes('hero.video'));
 const mapAlias={...alias,rendererProfile:{id:'property.interactive-property',version:1}};assert(rendererHints(mapAlias).capabilities.includes('home.property-map'));assert(rendererHints(mapAlias).capabilities.includes('hero.video'));
 const hero=site.sitePages.find(p=>p.id==='home').sections.find(s=>s.slot==='hero');const cmd={action:'section:update',pageId:'home',id:hero.id,field:'nordicHeroMode',value:'video'};assert.throws(()=>withTemplateRenderer(alias,()=>applyEditorCommand(site,cmd)),/støttes ikke/);assert.doesNotThrow(()=>withTemplateRenderer(mapAlias,()=>applyEditorCommand(site,cmd)));
 const args={site,page:'home',locale:site.defaultLanguage,annotate:true};
 assert.equal(withTemplateRenderer(alias,()=>renderDynamicSite(args).html),withTemplateRenderer(nordic,()=>renderDynamicSite(args).html));
 assert.throws(()=>assertUniversalRenderer(alias),/kompatibilitetsmodus/);assert.doesNotThrow(()=>assertUniversalRenderer(nordic,'2.0.0'));assert.throws(()=>assertUniversalRenderer(nordic,'1.9.18-module.32'),/kompatibilitetsmodus/);assert.doesNotThrow(()=>assertUniversalRenderer(legacy,'1.9.18-module.32'));assert.throws(()=>assertUniversalRenderer(nordic,'2.0.1'),/kompatibilitetsmodus/);
});
test('Renderer profiles fail closed on malformed metadata, unknown profiles, cross-engine and identity remapping',()=>{
 for(const profile of [null,{id:nordic.id,version:2},{id:nordic.id,version:1,entry:'file:///tmp/evil.mjs'},{id:'../../evil',version:1}])assert.throws(()=>validateTemplateDescriptor({...alias,rendererProfile:profile}),/malkontrakt/);
 assert.throws(()=>assertSupportedTemplate({...alias,rendererProfile:{id:'property.unknown',version:1}}),/støttes ikke/);
 assert.throws(()=>assertSupportedTemplate({...nordic,rendererProfile:{id:legacy.id,version:1}}),/rendererprofil/);
 assert.throws(()=>assertSupportedTemplate({...alias,engine:'other'}),/malkontrakt/);
 assert.throws(()=>assertSupportedTemplate({...alias,rendererProfile:undefined}),/malkontrakt/);
 const changed={...alias,templateVersion:'1.0.1',rendererProfile:{id:legacy.id,version:1}};assert.throws(()=>assertTemplateUpdate(alias,changed),/rendererprofil/);assert.equal(templateVersionStatus(alias,{items:[{template:changed,supported:true,key:'next'}]}).status,'unsupported');
 assert.throws(()=>resolveTemplateDescriptor({descriptor:alias,manifest:{...alias,rendererProfile:{id:legacy.id,version:1}}}),/Motstridende/);
});
test('Project-specific industry survives separate profile changes and cannot authorize an invalid estate adapter',()=>{
 const a=structuredClone(site),b=structuredClone(site); editRuntime(a,{field:'profile',value:'auto'});editRuntime(a,{field:'industry',value:'restaurant'});
 assert.deepEqual(resolveIndustry(a,nordic),{adapter:'generic-business',industry:'restaurant'});
 assert.equal(b.smartAssistant?.industry,undefined);
 editRuntime(a,{field:'profile',value:'real-estate'});assert.throws(()=>resolveIndustry(a,nordic),/Eiendomsadapter/);
 editRuntime(a,{field:'industry',value:'auto'});assert.deepEqual(resolveIndustry(a,nordic),{adapter:'real-estate',industry:'real-estate'});
 assert.throws(()=>editRuntime(a,{field:'industry',value:'constructor'}),/bransje/);
});
test('Module capabilities are Core-owned and unknown concrete renderer IDs are incompatible',()=>{
 const a=moduleDescriptor('smart-assistant');assert.equal(a.contractVersion,1);assert(a.capabilities.includes('assistant.universal-test'));a.capabilities.length=0;assert(moduleDescriptor('smart-assistant').capabilities.length);
 assert(moduleCompatible(a,nordic));assert(moduleCompatible(a,alias));assert(!moduleCompatible(a,{...alias,rendererProfile:{id:'property.unknown',version:1}}));assert(!moduleCompatible(a,{...nordic,engine:'other'}));
});
test('An actual Nordic archive can be imported with a new identity and explicit trusted profile; project roundtrip preserves it',{skip:!process.env.WSET_TEST_NORDIC_PREVIEW_ZIP},async t=>{
 const root=await mkdtemp(join(tmpdir(),'wset-profile-'));t.after(()=>rm(root,{recursive:true,force:true}));const original=await readFile(process.env.WSET_TEST_NORDIC_PREVIEW_ZIP);
 const entries=readSafeProjectZipEntries(original);const desc=JSON.parse(entries.find(x=>x.name==='project/template.json').bytes);const next={...desc,id:alias.id,name:alias.name,rendererProfile:alias.rendererProfile};
 for(const f of entries){if(f.name==='project/template.json')f.bytes=Buffer.from(JSON.stringify(next));if(f.name==='wset-project.json'){const manifest=JSON.parse(f.bytes);manifest.template=next;f.bytes=Buffer.from(JSON.stringify(manifest));}}
 const archive=join(root,'alias.zip');await writeFile(archive,writeZip(entries));const imported=await importEditableProject({archive,projectsDir:join(root,'projects'),freshTemplateProject:true});const p=await readDesignerProject(imported.root);assert.deepEqual(p.template,next);assert.equal(rendererHints(p.template).homepageMode,'slideshow');assert.match(withTemplateRenderer(p.template,()=>renderDynamicSite({site:p.site,page:'home',locale:p.site.defaultLanguage}).html),/<main id="main">/);
 const exported=join(root,'exported.zip');await exportEditableProject({root:p.root,destination:exported});const again=await importEditableProject({archive:exported,projectsDir:join(root,'other')});assert.deepEqual((await readDesignerProject(again.root)).template,next);
 assert.deepEqual(await readFile(process.env.WSET_TEST_NORDIC_PREVIEW_ZIP),original);
});
test('Actual assistant import remains inactive; explicit activation is project-scoped; aliases cannot enable universal test mode',{skip:!process.env.WSET_TEST_ASSISTANT_ZIP},async t=>{
 const root=await mkdtemp(join(tmpdir(),'wset-module-contract-'));t.after(()=>rm(root,{recursive:true,force:true}));const libraryRoot=join(root,'modules');const m=await importModule({libraryRoot,archive:process.env.WSET_TEST_ASSISTANT_ZIP});const ref=assistantReference(m);
 const p={projectId:'A',root:'/project/A',template:nordic,site:{smartAssistant:{enabled:false,moduleRef:null,runtimeProfile:'auto'}}};const before=structuredClone(p);const input={projectId:p.projectId,root:p.root,id:'smart-assistant'};
 const selected=await changeProjectModule({libraryRoot,project:p,input:{...input,action:'select',ref}});assert.equal(selected.smartAssistant.enabled,false);assert.deepEqual(p,before);
 const activated=await changeProjectModule({libraryRoot,project:{...p,site:selected},input:{...input,action:'enable'}});assert.equal(activated.smartAssistant.enabled,true);assert.deepEqual(activated.smartAssistant.moduleRef,ref);
 await assert.rejects(changeProjectModule({libraryRoot,project:{...p,template:alias,site:selected},input:{...input,action:'enable'}}),/kompatibilitetsmodus/);
});
