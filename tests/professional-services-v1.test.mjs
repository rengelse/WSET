import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createFolderTemplateLibrary} from '../designer/core/folder-template-library.mjs';
import {readDesignerProject,persistDesignerProject} from '../designer/core/project-storage.mjs';
import {withTemplateRenderer,renderDynamicSite} from '../designer/core/renderer-runtime.mjs';
import {applyEditorCommand} from '../designer/core/editor-operations.mjs';
import {assertUniversalRenderer} from '../designer/core/assistant-industry.mjs';
const zip=process.env.WSET_TEST_PROFESSIONAL_ZIP;
test('Actual Professional Services archive imports with covers, editable settings, localized CTAs and AI gate',{skip:!zip},async t=>{
 const root=await mkdtemp(join(tmpdir(),'professional-'));t.after(()=>rm(root,{recursive:true,force:true}));await mkdir(join(root,'templates'));const lib=createFolderTemplateLibrary({getRoot:()=>join(root,'templates'),scratchRoot:join(root,'scratch')});const {entry}=await lib.import(zip);assert.equal(entry.template.id,'property.professional-services');assert.equal(entry.supported,true);assert.deepEqual(entry.previews.sort(),['desktop','mobile','tablet']);const p=await lib.create(entry.key,join(root,'projects'));let project=await readDesignerProject(p.root);const hero=project.site.sitePages.find(p=>p.id==='home').sections.find(s=>s.slot==='hero');const render=(p,locale='no')=>withTemplateRenderer(p.template,()=>renderDynamicSite({site:p.site,locale,page:'home',annotate:true}).html);assert.match(render(project),/data-professional-hero="true"/);assert.match(render(project),/class="professional-actions"/);assert.match(render(project,'es'),/Todos los servicios/);assert.doesNotMatch(render(project),/class="nordic-search"/);project.site=withTemplateRenderer(project.template,()=>applyEditorCommand(project.site,{action:'section:update',pageId:'home',id:hero.id,field:'nordicSearch',value:'on'}).site);await persistDesignerProject(project);project=await readDesignerProject(project.root);assert.match(render(project),/class="nordic-search"/);assert.doesNotThrow(()=>assertUniversalRenderer(project.template));
 const copy=structuredClone(project);copy.site.sitePages.find(p=>p.id==='services').enabled=false;assert.doesNotMatch(render(copy),/class="btn btn-deep" href="\/no\/services\/"/);
});
