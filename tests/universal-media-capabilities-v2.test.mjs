import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {legacyLayout,compatibleLayoutUpdate} from '../designer/core/template-layout-contract.mjs';
import {legacyTemplateDescriptor,validateTemplateDescriptor} from '../designer/core/template-contract.mjs';
import {rendererHints,withTemplateRenderer,renderDynamicSite} from '../designer/core/renderer-runtime.mjs';
import {applyEditorCommand} from '../designer/core/editor-operations.mjs';
import {preparePublicTextPage} from '../designer/core/design-styles.mjs';
import {previewDocument} from '../designer/core/preview-server.mjs';
import {applyMediaPublication} from '../designer/core/universal-media.mjs';
import {verifyPublicationManifest} from '../designer/core/website-generator.mjs';
import {staticRoutes} from '../designer/engines/cbpm-astro-v1/lib/site-project.mjs';
const hero=site=>site.sitePages.find(p=>p.id==='home').sections.find(s=>s.type==='template'&&s.slot==='hero');
const edit=(d,s,k,v)=>withTemplateRenderer(d,()=>applyEditorCommand(s,{action:'section:update',pageId:'home',id:hero(s).id,field:k,value:v}).site);
const render=(d,s,locale,annotate=false)=>withTemplateRenderer(d,()=>renderDynamicSite({site:s,locale,page:'home',annotate}));
test('All layout compositions in v2 have the same media capabilities for unregistered identities; v1 remains compatible',()=>{
 for(const id of ['property.mediterranean-premium','property.nordic-modern','property.cinematic-estates']){
  const old={...legacyTemplateDescriptor('1.0.0'),id,layout:legacyLayout(id)},next={...old,id:'property.new-media-layout',layout:{...old.layout,version:2}};
  assert.deepEqual(validateTemplateDescriptor(next),next);for(const cap of ['hero.static','hero.slideshow','hero.video','home.motion'])assert(rendererHints(next).capabilities.includes(cap));
  assert(compatibleLayoutUpdate(old,next));assert(!compatibleLayoutUpdate(next,old));
  assert.equal(rendererHints(next).capabilities.includes('home.property-search'),old.layout.mode!=='classic');
 }
});
const dir=process.env.WSET_MEDIA_V2_TEMPLATE_DIR;
test('All ten actual templates: editable modes, default preservation, actual public markup, language bindings, publication settings',{skip:!dir},async t=>{
 const dirs=readdirSync(dir,{withFileTypes:true}).filter(e=>e.isDirectory());assert.equal(dirs.length,10);let count=0;
 for(const e of dirs){const root=join(dir,e.name),d=JSON.parse(readFileSync(join(root,'project/template.json'))),s=JSON.parse(readFileSync(join(root,'project/website.json')));assert.equal(d.layout.version,2);
  assert.deepEqual(JSON.parse(readFileSync(join(root,'wset-project.json'))).template,d);
  const old=structuredClone(s),source=await import(pathToFileURL(join(root,'src/lib/dynamic-site.mjs')).href);assert(rendererHints(d).capabilities.includes('hero.video'));
  const original=render(d,s,s.defaultLanguage).html;assert.equal(original.includes('data-video-src='),hero(s).nordicHeroMode==='video');
  for(const mode of ['static','slideshow','video']){
   let site=s;for(const [k,v] of Object.entries({nordicHeroMode:mode,dynamicVideo:'/assets/videos/test.webm',nordicSlide2:'/assets/hero-terrace.webp',nordicSlide3:'/assets/hero-square.webp',mediaPlaybackRate:'0.75',mediaFit:'contain',mediaFocus:'bottom-right',mediaOverlay:'25'}))site=edit(d,site,k,v);
   const pub=new Map(),routes=staticRoutes(site).filter(r=>r.page==='home');
   for(const {locale,slug} of routes){const args={site,locale,page:'home'};const r=source.renderDynamicSite(args);assert.deepEqual(r,render(d,site,locale),`${e.name}/${mode}/${locale}`);assert.match(r.html,/data-wset-media-layout=/);assert.equal(r.html.includes('data-video-src='),mode==='video');assert.match(r.html,new RegExp(`data-nordic-mode="${mode==='video'?'static':mode}"`));const html=`<html lang="${locale}"><head></head><body>${r.html}</body></html>`;withTemplateRenderer(d,()=>preparePublicTextPage(site,'home',locale,html));pub.set(slug+'/index.html',Buffer.from(html));count++;}
   const manifest={files:Object.fromEntries([...pub].map(([n,b])=>[n,createHash('sha256').update(b).digest('hex')]))};assert(applyMediaPublication({pub,manifest,site}));verifyPublicationManifest(pub,manifest);
   for(const {slug} of routes)assert.match(pub.get(slug+'/index.html').toString(),/data-wset-media-rate="0.75"/);
   const preview=withTemplateRenderer(d,()=>previewDocument(site,site.defaultLanguage,'home'));assert.match(preview,/data-wset-media-rate="0.75"/);assert.match(preview,/data-wset-media-focus="bottom-right"/);assert.equal(preview.includes('data-video-src='),mode==='video');
  }
  assert.deepEqual(s,old);t.diagnostic(d.name+' — 3 modes passed');
 }
 t.diagnostic(`${count} actual public/core render and text-binding comparisons`);
});

import {mkdtemp,mkdir,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {createFolderTemplateLibrary} from '../designer/core/folder-template-library.mjs';
import {readDesignerProject,persistDesignerProject} from '../designer/core/project-storage.mjs';
import {prepareTemplateSwitch,commitTemplateSwitch,listTemplateBackups,rollbackTemplateSwitch} from '../designer/core/template-switching.mjs';
const oldDir=process.env.WSET_MEDIA_V1_ARCHIVE_DIR,newDir=process.env.WSET_MEDIA_V2_ARCHIVE_DIR;
test('Actual CBPM and Cinematic archives: v1→v2 update and rollback retain customer content and media',{skip:!oldDir||!newDir},async t=>{
 const root=await mkdtemp(join(tmpdir(),'wset-media-update-'));t.after(()=>rm(root,{recursive:true,force:true}));await mkdir(join(root,'library'));const lib=await createFolderTemplateLibrary({getRoot:()=>join(root,'library'),scratchRoot:join(root,'scratch')});
 for(const prefix of ['CBPM-','WSET-MAL-08-']){
  const find=dir=>join(dir,readdirSync(dir).find(n=>n.startsWith(prefix)&&n.endsWith('.zip')));
  const old=(await lib.import(find(oldDir))).entry,next=(await lib.import(find(newDir))).entry;assert(old.supported&&next.supported);
  let p=await readDesignerProject((await lib.create(old.key,join(root,'projects'))).root);p.site.brand.displayName='Customer — unchanged';await persistDesignerProject(p);p=await readDesignerProject(p.root);
  const before=await readFile(join(p.root,'project/website.json')),image=await readFile(join(p.root,'public/assets/hero.webp'));
  const target=await lib.mappingTarget(next.key,next.digest),stage=await lib.stagePreview(next.key,next.digest),journal=join(root,'journal.json');
  try{const plan=await prepareTemplateSwitch({source:p,target,staged:stage,intent:'update'});await commitTemplateSwitch({plan,journal,approved:true,checkTarget:()=>lib.mappingTarget(next.key,next.digest),verifyBuild:async({candidate})=>{const q=await readDesignerProject(candidate),src=await import(pathToFileURL(join(candidate,'src/lib/dynamic-site.mjs')).href);for(const {page,locale} of staticRoutes(q.site)){const r=src.renderDynamicSite({site:q.site,page,locale});if(q.site.sitePages.some(pg=>pg.id===page))withTemplateRenderer(q.template,()=>preparePublicTextPage(q.site,page,locale,r.html));}}});
   assert.deepEqual(await readFile(join(p.root,'project/website.json')),before);assert.deepEqual(await readFile(join(p.root,'public/assets/hero.webp')),image);assert.equal((await readDesignerProject(p.root)).template.layout.version,2);
   const backup=(await listTemplateBackups(p.root))[0];await rollbackTemplateSwitch({root:p.root,id:backup.id,journal,approved:true});assert.equal((await readDesignerProject(p.root)).template.layout.version,1);assert.deepEqual(await readFile(join(p.root,'project/website.json')),before);t.diagnostic(prefix+' update and rollback passed');
  }finally{await stage.dispose();}
 }
});
