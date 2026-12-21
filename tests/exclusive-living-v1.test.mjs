import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createFolderTemplateLibrary} from '../designer/core/folder-template-library.mjs';
import {readDesignerProject,persistDesignerProject} from '../designer/core/project-storage.mjs';
import {withTemplateRenderer,renderDynamicSite} from '../designer/core/renderer-runtime.mjs';
import {applyEditorCommand} from '../designer/core/editor-operations.mjs';
import {assertUniversalRenderer} from '../designer/core/assistant-industry.mjs';
const zip=process.env.WSET_TEST_EXCLUSIVE_ZIP, nordic=process.env.WSET_TEST_NORDIC_PREVIEW_ZIP;
test('Actual Exclusive template: registered, covers, independent project, editable hero, existing AI gate',{skip:!zip},async t=>{
 const root=await mkdtemp(join(tmpdir(),'exclusive-'));t.after(()=>rm(root,{recursive:true,force:true}));await mkdir(join(root,'templates'));const lib=createFolderTemplateLibrary({getRoot:()=>join(root,'templates'),scratchRoot:join(root,'scratch')});const {entry}=await lib.import(zip);assert.equal(entry.template.id,'property.exclusive-living');assert.equal(entry.supported,true);assert.deepEqual(entry.previews.sort(),['desktop','mobile','tablet']);const p=await lib.create(entry.key,join(root,'projects'));let project=await readDesignerProject(p.root);const hero=project.site.sitePages.find(p=>p.id==='home').sections.find(s=>s.slot==='hero');const render=(p)=>withTemplateRenderer(p.template,()=>renderDynamicSite({site:p.site,locale:'no',page:'home',annotate:true}).html);assert.match(render(project),/data-exclusive-hero="true"/);assert.match(render(project),/data-nordic-mode="slideshow"/);assert.match(render(project),/class="nordic-search"/);project.site=withTemplateRenderer(project.template,()=>applyEditorCommand(project.site,{action:'section:update',pageId:'home',id:hero.id,field:'nordicInterval',value:'10'}).site);await persistDesignerProject(project);project=await readDesignerProject(project.root);assert.match(render(project),/data-nordic-interval="10"/);assert.doesNotThrow(()=>assertUniversalRenderer(project.template));
});
test('Actual Nordic preview release has three valid preview images and retains the Nordic identity',{skip:!nordic},async t=>{const root=await mkdtemp(join(tmpdir(),'nordic-cover-'));t.after(()=>rm(root,{recursive:true,force:true}));await mkdir(join(root,'templates'));const lib=createFolderTemplateLibrary({getRoot:()=>join(root,'templates'),scratchRoot:join(root,'scratch')});const {entry}=await lib.import(nordic);assert.equal(entry.template.id,'property.nordic-modern');assert.equal(entry.template.templateVersion,'1.0.1');assert.deepEqual(entry.previews.sort(),['desktop','mobile','tablet']);assert.equal(entry.supported,true);});
