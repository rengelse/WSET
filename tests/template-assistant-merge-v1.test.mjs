import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createFolderTemplateLibrary} from '../designer/core/folder-template-library.mjs';
import {readDesignerProject,persistDesignerProject} from '../designer/core/project-storage.mjs';
import {withTemplateRenderer,renderDynamicSite} from '../designer/core/renderer-runtime.mjs';
import {supportsUniversal,assertUniversalRenderer,runtimeProfile} from '../designer/core/assistant-industry.mjs';
import {applyEditorCommand} from '../designer/core/editor-operations.mjs';
import {legacyTemplateDescriptor} from '../designer/core/template-contract.mjs';
const cases=[['WSET_TEST_TEMPLATE_ZIP','mediterranean-premium'],['WSET_TEST_NORDIC_PREVIEW_ZIP','nordic-modern'],['WSET_TEST_EXCLUSIVE_ZIP','exclusive-living'],['WSET_TEST_PROFESSIONAL_ZIP','professional-services'],['WSET_TEST_COASTAL_ZIP','coastal-lifestyle'],['WSET_TEST_DYNAMIC_ZIP','dynamic-real-estate']];
test('Merged editor registers six renderers but retains exact AI version approval with universal test export',()=>{
 for(const v of ['1.9.18-module.32','1.9.19-module.33','2.0.0'])assert.equal(supportsUniversal(v),true);
 for(const v of ['2.0.1','2.0.0-beta','2.0.0\n',null])assert.equal(supportsUniversal(v),false);
 for(const [,id] of cases){const descriptor={...legacyTemplateDescriptor('1.4.4-rc.28'),id:'property.'+id};assert.equal(withTemplateRenderer(descriptor,()=>true),true);assert.doesNotThrow(()=>assertUniversalRenderer(descriptor));}
});
test('Six real template ZIPs coexist in one library; project rendering and AI settings remain isolated',{skip:cases.some(([env])=>!process.env[env])},async t=>{
 const root=await mkdtemp(join(tmpdir(),'wset-merged-'));t.after(()=>rm(root,{recursive:true,force:true}));await mkdir(join(root,'templates'));
 const lib=createFolderTemplateLibrary({getRoot:()=>join(root,'templates'),scratchRoot:join(root,'scratch')});
 const projects=[];
 for(const [env,id] of cases){const {entry}=await lib.import(process.env[env]);assert.equal(entry.template.id,'property.'+id);assert.equal(entry.supported,true);assert.ok(entry.previews.includes('desktop'));const created=await lib.create(entry.key,join(root,'projects'));const p=await readDesignerProject(created.root);assert.equal(p.template.id,entry.template.id);assert.match(withTemplateRenderer(p.template,()=>renderDynamicSite({site:p.site,locale:p.site.defaultLanguage,page:'home',annotate:true}).html),/<main id="main">/);assert.equal(runtimeProfile(p.site),'legacy');projects.push(p);}
 const p=projects.at(-1),hero=p.site.sitePages.find(p=>p.id==='home').sections.find(s=>s.slot==='hero');
 const edit=command=>p.site=withTemplateRenderer(p.template,()=>applyEditorCommand(p.site,command).site);
 const moduleRef={id:'smart-assistant',version:'2.0.0',checksum:'a'.repeat(64)};p.site.smartAssistant={...p.site.smartAssistant,moduleRef};
 edit({action:'section:update',pageId:'home',id:hero.id,field:'dynamicMotion',value:'off'});assert.deepEqual(p.site.smartAssistant.moduleRef,moduleRef);
 edit({action:'assistant:runtime',field:'profile',value:'legacy'});await persistDesignerProject(p);const reopened=await readDesignerProject(p.root);assert.deepEqual(reopened.site.smartAssistant.moduleRef,moduleRef);assert.match(withTemplateRenderer(reopened.template,()=>renderDynamicSite({site:reopened.site,locale:reopened.site.defaultLanguage,page:'home',annotate:true}).html),/data-dynamic-motion="off"/);
 for(const other of projects.slice(0,-1)){const reopened=await readDesignerProject(other.root);assert.deepEqual(reopened.site.smartAssistant,other.site.smartAssistant);}
});
