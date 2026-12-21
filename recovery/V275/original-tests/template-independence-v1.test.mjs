import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdtemp,mkdir,readdir,rm,appendFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {legacyLayout,legacyLayoutIds,validateLayout} from '../designer/core/template-layout-contract.mjs';
import {legacyTemplateDescriptor,validateTemplateDescriptor,resolveTemplateDescriptor} from '../designer/core/template-contract.mjs';
import {withTemplateRenderer,renderDynamicSite,rendererHints} from '../designer/core/renderer-runtime.mjs';
import {migrateProjectForDesigner} from '../designer/core/project-migrations.mjs';
import {applyEditorCommand} from '../designer/core/editor-operations.mjs';
import {preparePublicTextPage} from '../designer/core/design-styles.mjs';
import {readDesignerProject,persistDesignerProject} from '../designer/core/project-storage.mjs';
import {createFolderTemplateLibrary} from '../designer/core/folder-template-library.mjs';
import {readSafeProjectZipEntries,writeZip,importEditableProject,exportEditableProject} from '../designer/core/project-archive.mjs';
import {assertTemplateUpdate,templateVersionStatus} from '../designer/core/template-versions.mjs';
import {prepareTemplateSwitch,commitTemplateSwitch,listTemplateBackups,rollbackTemplateSwitch} from '../designer/core/template-switching.mjs';
import {staticRoutes} from '../designer/engines/cbpm-astro-v1/lib/site-project.mjs';
import {startTemplateGalleryPreview} from '../designer/core/template-gallery-preview.mjs';
import {migrateTemplateLayout} from '../scripts/migrate-template-layout.mjs';
const layout={...legacyLayout('property.dynamic-real-estate'),lightHeader:true,heroMarker:'new-design',heroArrangement:'editorial',discovery:'none'};
const descriptor={...legacyTemplateDescriptor('1.0.0'),id:'property.unlisted-design',name:'Unlisted design',layout};
const seed=migrateProjectForDesigner(JSON.parse(await readFile(new URL('./fixtures/website-seed.json',import.meta.url))));
const render=(d,site=seed,annotate=true)=>withTemplateRenderer(d,()=>renderDynamicSite({site,locale:site.defaultLanguage,page:'home',annotate}));
const args={site:seed,locale:seed.defaultLanguage,page:'home',annotate:true};
const edit=(d,site,field,value)=>withTemplateRenderer(d,()=>applyEditorCommand(site,{action:'section:update',pageId:'home',id:site.sitePages.find(x=>x.id==='home').sections.find(s=>s.slot==='hero').id,field,value}).site);
const json=o=>Buffer.from(JSON.stringify(o,null,2)+'\n');
const dir=process.env.WSET_LAYOUT_TEST_TEMPLATE_DIR;
async function scratch(t){const root=await mkdtemp(join(tmpdir(),'wset-layout-'));t.after(()=>rm(root,{recursive:true,force:true}));return root;}
async function makeLibrary(root){await mkdir(join(root,'library'));return createFolderTemplateLibrary({getRoot:()=>join(root,'library'),scratchRoot:join(root,'scratch')});}
const newVersion=d=>d.templateVersion.startsWith('1.4.4-')?'1.4.4-rc.28.2':d.templateVersion.replace(/\d+$/,n=>String(Number(n)+1));
const oldDescriptor=bytes=>JSON.parse(readSafeProjectZipEntries(bytes).find(x=>x.name==='project/template.json').bytes);
test('A genuinely new layout combination is supported without any ID or legacy profile registration',()=>{
 assert(!legacyLayoutIds().includes(descriptor.id));assert(!legacyLayoutIds().some(id=>JSON.stringify(legacyLayout(id))===JSON.stringify(layout)));
 assert.deepEqual(validateTemplateDescriptor(descriptor),descriptor);const hints=rendererHints(descriptor);assert.equal(hints.rendererProfileId,'universal-layout-v1');assert(hints.capabilities.includes('hero.video'));assert(!hints.capabilities.includes('home.featured-properties'));assert(!hints.universalAssistantTest);
 assert.match(render(descriptor).html,/data-new-design-hero="true"/);assert.match(render(descriptor).html,/editorial-spread/);assert.doesNotMatch(render(descriptor).html,/data-dynamic-catalogue/);
 const updated=edit(descriptor,edit(descriptor,seed,'dynamicVideo','/assets/videos/test.webm'),'nordicHeroMode','video');assert.match(render(descriptor,updated).html,/data-video-src=/);assert.throws(()=>edit(descriptor,seed,'dynamicFeatured','on'),/støttes ikke/);
 assert.throws(()=>rendererHints({...descriptor,layout:undefined}),/malkontrakt/);
});
test('Layout data fails closed on invalid types, mixed profiles, injected attributes and executable entry points',()=>{
 for(const patch of [{version:3},{mode:'other'},{lightHeader:'true'},{heroMarker:'x" onclick="evil'},{discoveryClass:'../../file'},{entry:'evil.mjs'},{heroArrangement:'<script>'},{discovery:'map',mode:'classic'}])assert.throws(()=>validateTemplateDescriptor({...descriptor,layout:{...layout,...patch}}),/malkontrakt/);
 assert.throws(()=>validateTemplateDescriptor({...descriptor,rendererProfile:{id:'property.nordic-modern',version:1}}),/malkontrakt/);
 assert.throws(()=>resolveTemplateDescriptor({descriptor,manifest:{...descriptor,layout:{...layout,heroMarker:'other'}}}),/Motstridende/);
 assert.throws(()=>rendererHints({...descriptor,engine:'other'}),/malkontrakt/);
});
test('Legacy layouts retain identity and capabilities, and only equivalent migration is automatic',()=>{
 for(const id of legacyLayoutIds()){
  const old={...legacyTemplateDescriptor('1.0.0'),id},next={...old,templateVersion:'1.0.1',layout:legacyLayout(id)};
  assert.deepEqual(render(old),render(next));assert.deepEqual(rendererHints(old).capabilities,rendererHints(next).capabilities);assert.deepEqual(rendererHints(old).universalAssistantVersions,rendererHints(next).universalAssistantVersions);
  assert.doesNotThrow(()=>assertTemplateUpdate(old,next));assert.equal(templateVersionStatus(old,{items:[{template:next,supported:true,key:'next'}]}).status,'available');assert.throws(()=>assertTemplateUpdate(next,{...old,templateVersion:'1.0.2'}),/rendererprofil/);
 }
 const old={...legacyTemplateDescriptor('1.0.0'),id:'property.cinematic-estates'},next={...old,templateVersion:'1.0.1',layout};assert.throws(()=>assertTemplateUpdate(old,next),/rendererprofil/);
});
test('All ten real archives migrate, preserve content/assets and match previous public source and Core on every route',{skip:!dir},async t=>{
 const root=await scratch(t),lib=await makeLibrary(root),archives=(await readdir(dir)).filter(x=>x.endsWith('.zip'));assert.equal(archives.length,10);let count=0;
 for(const name of archives){const bytes=await readFile(join(dir,name)),old=oldDescriptor(bytes),version=newVersion(old),migrated=await migrateTemplateLayout(bytes,{version});const newFile=join(root,'new-'+name);await writeFile(newFile,migrated);
  const sourceFiles=new Map(readSafeProjectZipEntries(bytes).map(x=>[x.name,x.bytes])),targetFiles=new Map(readSafeProjectZipEntries(migrated).map(x=>[x.name,x.bytes]));
  for(const [n,b] of sourceFiles)if(n==='project/website.json'||n.startsWith('public/')||n.startsWith('server/'))assert.deepEqual(targetFiles.get(n),b,n);
  const oldImport=await importEditableProject({archive:join(dir,name),projectsDir:join(root,'old')});const a=await readDesignerProject(oldImport.root);const {entry}=await lib.import(newFile);assert(entry.supported);const next=await lib.create(entry.key,join(root,'new'));const b=await readDesignerProject(next.root);assert.deepEqual(a.site,b.site);assert.deepEqual(b.template.layout,legacyLayout(old.id));
  const oldSource=await import(pathToFileURL(join(a.root,'src/lib/dynamic-site.mjs')).href),newSource=await import(pathToFileURL(join(b.root,'src/lib/dynamic-site.mjs')).href);
  for(const {page,locale} of staticRoutes(b.site))for(const annotate of [false,true]){const args={site:b.site,page,locale,annotate};const result=newSource.renderDynamicSite(args);assert.deepEqual(result,oldSource.renderDynamicSite(args),`${old.id}/${locale}/${page}`);assert.deepEqual(result,withTemplateRenderer(b.template,()=>renderDynamicSite(args)));if(!annotate&&b.site.sitePages.some(p=>p.id===page))withTemplateRenderer(b.template,()=>preparePublicTextPage(b.site,page,locale,result.html));count++;}
 }
 assert(count>1000);t.diagnostic(`${count} rendered route/annotation comparisons`);
});
test('New identity imports, previews, renders public source and survives project archive roundtrip',{skip:!dir},async t=>{
 const root=await scratch(t),lib=await makeLibrary(root),oldName=(await readdir(dir)).find(n=>n.startsWith('WSET-MAL-08-')),bytes=await readFile(join(dir,oldName)),migrated=await migrateTemplateLayout(bytes,{version:newVersion(oldDescriptor(bytes))});const entries=readSafeProjectZipEntries(migrated);
 const next={...oldDescriptor(migrated),id:descriptor.id,name:descriptor.name,layout:descriptor.layout};
 for(const f of entries){if(f.name==='project/template.json')f.bytes=json(next);if(f.name==='wset-project.json'){const manifest=JSON.parse(f.bytes);manifest.template=next;f.bytes=json(manifest);}}
 const archive=join(root,'new-identity.zip');await writeFile(archive,writeZip(entries));const {entry}=await lib.import(archive);assert(entry.supported);const p=await readDesignerProject((await lib.create(entry.key,join(root,'projects'))).root);assert.deepEqual(p.template,next);
 const src=await import(pathToFileURL(join(p.root,'src/lib/dynamic-site.mjs')).href);const args={site:p.site,locale:p.site.defaultLanguage,page:'home'};assert.deepEqual(src.renderDynamicSite(args),withTemplateRenderer(p.template,()=>renderDynamicSite(args)));assert.match(src.renderDynamicSite(args).html,/data-new-design-hero/);
 const staged=await lib.stagePreview(entry.key,entry.digest);try{const gallery=await startTemplateGalleryPreview(staged);try{const r=await fetch(gallery.url);assert.equal(r.status,200);assert.match(await r.text(),/data-new-design-hero/);}finally{await gallery.close();}}finally{await staged.dispose();}
 const out=join(root,'project.zip');await exportEditableProject({root:p.root,destination:out});const again=await importEditableProject({archive:out,projectsDir:join(root,'reopened')});assert.deepEqual((await readDesignerProject(again.root)).template,next);
});
test('Transactional migration preserves actual customer content, removes only known obsolete files and supports rollback',{skip:!dir},async t=>{
 const root=await scratch(t),lib=await makeLibrary(root),oldName=(await readdir(dir)).find(n=>n.startsWith('WSET-MAL-08-')),oldArchive=join(dir,oldName),bytes=await readFile(oldArchive),newFile=join(root,'new.zip');await writeFile(newFile,await migrateTemplateLayout(bytes,{version:newVersion(oldDescriptor(bytes))}));
 const old=(await lib.import(oldArchive)).entry,next=(await lib.import(newFile)).entry;
 const customer=process.env.WSET_LAYOUT_TEST_PROJECT_ZIP;let p=await readDesignerProject(customer?(await importEditableProject({archive:customer,projectsDir:join(root,'projects')})).root:(await lib.create(old.key,join(root,'projects'))).root);
 // Existing project has a customer change; also tests migration without re-seeding.
 p.site.brand.displayName='Customer — unchanged';await persistDesignerProject(p);p=await readDesignerProject(p.root);const before=await readFile(join(p.root,'project/website.json'));
 const target=await lib.mappingTarget(next.key,next.digest),stage=await lib.stagePreview(next.key,next.digest),journal=join(root,'journal.json');
 try{const plan=await prepareTemplateSwitch({source:p,target,staged:stage,intent:'update'});assert(plan.removed.includes('src/lib/dynamic-layout.mjs'));assert(plan.removed.includes('src/lib/nordic-layout.mjs'));
  await commitTemplateSwitch({plan,journal,approved:true,checkTarget:()=>lib.mappingTarget(next.key,next.digest),verifyBuild:async ({candidate})=>{const q=await readDesignerProject(candidate),src=await import(pathToFileURL(join(candidate,'src/lib/dynamic-site.mjs')).href);for(const {page,locale} of staticRoutes(q.site)){const result=src.renderDynamicSite({site:q.site,page,locale});if(q.site.sitePages.some(pg=>pg.id===page))withTemplateRenderer(q.template,()=>preparePublicTextPage(q.site,page,locale,result.html));}}});
  assert.deepEqual(await readFile(join(p.root,'project/website.json')),before);assert.deepEqual((await readDesignerProject(p.root)).template,next.template);await assert.rejects(readFile(join(p.root,'src/lib/dynamic-layout.mjs')),{code:'ENOENT'});
  const backup=(await listTemplateBackups(p.root))[0];await rollbackTemplateSwitch({root:p.root,id:backup.id,journal,approved:true});assert.deepEqual((await readDesignerProject(p.root)).template,p.template);assert.deepEqual(await readFile(join(p.root,'project/website.json')),before);
  await appendFile(join(p.root,'src/lib/dynamic-layout.mjs'),'\n// customer modification\n');const altered=await readDesignerProject(p.root);await assert.rejects(prepareTemplateSwitch({source:altered,target,staged:stage,intent:'update'}),/Kildekode uten motpart/);assert.match(await readFile(join(p.root,'src/lib/dynamic-layout.mjs'),'utf8'),/customer modification/);
 }finally{await stage.dispose();}
});
