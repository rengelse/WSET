import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createFolderTemplateLibrary} from '../designer/core/folder-template-library.mjs';
import {readDesignerProject,persistDesignerProject} from '../designer/core/project-storage.mjs';
import {withTemplateRenderer,renderDynamicSite,rendererHints} from '../designer/core/renderer-runtime.mjs';
import {applyEditorCommand} from '../designer/core/editor-operations.mjs';
import {startTemplateGalleryPreview} from '../designer/core/template-gallery-preview.mjs';
import {legacyTemplateDescriptor} from '../designer/core/template-contract.mjs';
import {assertUniversalRenderer,supportsUniversal} from '../designer/core/assistant-industry.mjs';
import {analyzeTemplateCompatibility} from '../designer/core/template-compatibility.mjs';
import {importHeroVideo} from '../designer/core/hero-video.mjs';
const old=[['TEMPLATE','mediterranean-premium','classic'],['NORDIC_PREVIEW','nordic-modern','slideshow'],['EXCLUSIVE','exclusive-living','slideshow'],['PROFESSIONAL','professional-services','slideshow'],['COASTAL','coastal-lifestyle','slideshow'],['DYNAMIC','dynamic-real-estate','dynamic']];
const added=[['EXPLORER','property-explorer','dynamic','explorer'],['CINEMATIC','cinematic-estates','dynamic','cinematic'],['INTERACTIVE','interactive-property','dynamic','interactive'],['EDITORIAL','mediterranean-editorial','dynamic','editorial']];
const all=[...old,...added], zip=k=>process.env['WSET_TEST_'+k+'_ZIP'];
const descriptor=id=>({...legacyTemplateDescriptor('1.4.4-rc.28'),id:'property.'+id});
const render=(p,locale=p.site.defaultLanguage,page='home')=>withTemplateRenderer(p.template,()=>renderDynamicSite({site:p.site,locale,page,annotate:true}).html);
test('Ten registered renderers expose capabilities; unknown IDs remain blocked; registered profiles support universal test export',()=>{
 for(const [,id,mode] of all){assert.equal(rendererHints(descriptor(id)).homepageMode,mode);assert.doesNotThrow(()=>assertUniversalRenderer(descriptor(id)));}
 assert.throws(()=>rendererHints(descriptor('unapproved')),/støttes ikke/);assert(supportsUniversal('2.0.0'));assert.doesNotThrow(()=>assertUniversalRenderer(descriptor('mediterranean-premium')));
});
async function library(t){const root=await mkdtemp(join(tmpdir(),'wset-ten-'));t.after(()=>rm(root,{recursive:true,force:true}));await mkdir(join(root,'templates'));return {root,lib:createFolderTemplateLibrary({getRoot:()=>join(root,'templates'),scratchRoot:join(root,'scratch')})};}
test('All ten archives coexist with valid covers and renderable projects',{skip:all.some(([k])=>!zip(k))},async t=>{
 const {root,lib}=await library(t);
 for(const [k,id,mode,marker] of all){const {entry}=await lib.import(zip(k));assert.equal(entry.template.id,'property.'+id);assert(entry.supported);assert.deepEqual(entry.previews.sort(),['desktop','mobile','tablet']);assert.match((await lib.previews(entry.key)).desktop,/^data:image\/png;base64,/);const p=await readDesignerProject((await lib.create(entry.key,join(root,'projects'))).root);assert.equal(p.template.id,entry.template.id);assert.match(render(p),/<main id="main">/);if(marker)assert.match(render(p),new RegExp('data-'+marker+'-hero="true"'));}
 const report=await lib.list();assert.equal(report.items.length,10);assert.deepEqual(report.issues,[]);
});
for(const [k,id,,marker] of added)test(`${id}: editing, preview, local video and AI isolation`,{skip:!zip(k)},async t=>{
 const {root,lib}=await library(t);const archive=zip(k),original=await readFile(archive);const {entry}=await lib.import(archive);let p=await readDesignerProject((await lib.create(entry.key,join(root,'projects'))).root);
 const hero=p.site.sitePages.find(x=>x.id==='home').sections.find(x=>x.slot==='hero');
 assert.match(render(p),new RegExp('data-'+marker+'-hero="true"'));assert.match(render(p),/data-explorer-city/);
 if(marker==='interactive')assert.match(render(p),/data-interactive-map/);if(marker==='editorial')assert.match(render(p),/editorial-spread/);
 for(const l of p.site.languages.filter(x=>x.enabled!==false))for(const pg of p.site.sitePages.filter(x=>x.enabled!==false&&x.id!=='properties'))assert.match(render(p,l.code,pg.id),/<main id="main">/);
 const staged=await lib.stagePreview(entry.key,entry.digest);try{const gallery=await startTemplateGalleryPreview(staged);try{const response=await fetch(gallery.url);assert.equal(response.status,200);assert.match(response.headers.get('content-security-policy'),/connect-src 'none'/);assert.match(await response.text(),new RegExp('data-'+marker+'-hero="true"'));assert.equal((await fetch(gallery.origin+'/styles.css')).status,200);assert.equal((await fetch(gallery.origin+'/assets/videos/hero-motion.webm')).status,200);}finally{await gallery.close();}}finally{await staged.dispose();}
 const other=await readDesignerProject((await lib.create(entry.key,join(root,'projects'))).root),otherBefore=JSON.stringify(other.site);
 const edit=(field,value)=>p.site=withTemplateRenderer(p.template,()=>applyEditorCommand(p.site,{action:'section:update',pageId:'home',id:hero.id,field,value}).site);
 const moduleRef={id:'smart-assistant',version:'2.0.0',checksum:'a'.repeat(64)};p.site.smartAssistant={...p.site.smartAssistant,moduleRef};
 const src=await importHeroVideo(p.root,join(other.root,'public/assets/videos/hero-motion.webm'));edit('dynamicVideo',src);edit('nordicHeroMode','video');assert.match(render(p),/data-video-src=/);assert.throws(()=>edit('dynamicVideo','https://bad.invalid/movie.mp4'),/Ugyldig/);
 for(const [field,value] of [['dynamicFeatured','off'],['dynamicAreas','off'],['nordicHeroMode','static'],['dynamicMotion','off'],['nordicSearch','off'],['dynamicReferences','TEST-1']])edit(field,value);
 await persistDesignerProject(p);p=await readDesignerProject(p.root);assert.deepEqual(p.site.smartAssistant.moduleRef,moduleRef);assert.doesNotMatch(render(p),/dynamic-video-toggle|data-dynamic-catalogue|class="nordic-search"/);assert.match(render(p),/data-dynamic-motion="off"/);
 assert.equal(JSON.stringify((await readDesignerProject(other.root)).site),otherBefore);assert.deepEqual(await readFile(archive),original);
 const target=await lib.mappingTarget(entry.key,entry.digest);const report=await analyzeTemplateCompatibility({source:p,target});assert.equal(report.counts.blocked,0,JSON.stringify(report.rows.filter(r=>r.status==='blocked')));
});
