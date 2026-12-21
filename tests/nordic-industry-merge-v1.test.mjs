import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {legacyTemplateDescriptor} from '../designer/core/template-contract.mjs';
import {withTemplateRenderer,renderDynamicSite} from '../designer/core/renderer-runtime.mjs';
import {applyEditorCommand} from '../designer/core/editor-operations.mjs';
import {migrateProjectForDesigner} from '../designer/core/project-migrations.mjs';
import {resolveIndustry,assertUniversalRenderer,runtimeProfile} from '../designer/core/assistant-industry.mjs';
import {buildUniversalPublication} from '../designer/core/assistant-universal-publication.mjs';
import {importEditableProject} from '../designer/core/project-archive.mjs';
import {readDesignerProject,persistDesignerProject} from '../designer/core/project-storage.mjs';
const legacy=legacyTemplateDescriptor('1.4.4-rc.28'),nordic={...legacy,id:'property.nordic-modern',name:'Nordic Modern',templateVersion:'1.0.0'};
const seed=JSON.parse(await readFile(new URL('./fixtures/website-seed.json',import.meta.url),'utf8'));
const edit=(site,template,command)=>withTemplateRenderer(template,()=>applyEditorCommand(site,command).site);
const hero=site=>site.sitePages.find(p=>p.id==='home').sections.find(s=>s.slot==='hero');
const slideshow=(site,template)=>edit(site,template,{action:'section:update',pageId:'home',id:hero(site).id,field:'nordicInterval',value:'8'});
const profile=(site,template,value)=>edit(site,template,{action:'assistant:runtime',field:'profile',value});
test('Both branches coexist: profile and slideshow edits preserve other branch data',()=>{
 let s=migrateProjectForDesigner(seed);s.smartAssistant={enabled:true,displayName:'Test assistant',moduleRef:{id:'smart-assistant',version:'1.9.18-module.32'}};
 s=profile(s,nordic,'auto');s=slideshow(s,nordic);assert.equal(runtimeProfile(s),'auto');assert.equal(hero(s).nordicInterval,'8');assert.equal(s.smartAssistant.moduleRef.version,'1.9.18-module.32');assert.deepEqual(resolveIndustry(s,nordic),{adapter:'real-estate',industry:'real-estate'});
 s=profile(s,nordic,'legacy');assert.equal(hero(s).nordicInterval,'8');assert.equal(runtimeProfile(s),'legacy');assert.equal(s.smartAssistant.moduleRef.version,'1.9.18-module.32');
});
test('Nordic supports isolated universal test export, but still requires publication evidence',()=>{
 const s=profile(migrateProjectForDesigner(seed),nordic,'auto');assert.doesNotThrow(()=>assertUniversalRenderer(legacy));assert.doesNotThrow(()=>assertUniversalRenderer(nordic));assert.throws(()=>buildUniversalPublication({site:s,template:nordic}),/mangler stabil prosjekt-ID/);
});
test('Actual Nordic ZIP imports, renders, saves and reopens without losing assistant profile or slide settings',{skip:!process.env.WSET_TEST_NORDIC_ZIP},async t=>{
 const tmp=await mkdtemp(join(tmpdir(),'wset-nordic-industry-'));t.after(()=>rm(tmp,{recursive:true,force:true}));const imported=await importEditableProject({archive:process.env.WSET_TEST_NORDIC_ZIP,projectsDir:tmp,freshTemplateProject:true});let p=await readDesignerProject(imported.root);assert.equal(p.template.id,nordic.id);assert.equal(runtimeProfile(p.site),'legacy');p.site=slideshow(p.site,p.template);p.site=profile(p.site,p.template,'auto');assert.equal(runtimeProfile(p.site),'auto');await persistDesignerProject(p);p=await readDesignerProject(p.root);assert.equal(runtimeProfile(p.site),'auto');assert.equal(hero(p.site).nordicInterval,'8');const html=withTemplateRenderer(p.template,()=>renderDynamicSite({site:p.site,locale:p.site.defaultLanguage,page:'home',annotate:true}).html);assert.match(html,/data-nordic-interval="8"/);p.site=profile(p.site,p.template,'legacy');await persistDesignerProject(p);assert.equal(runtimeProfile((await readDesignerProject(p.root)).site),'legacy');
});
