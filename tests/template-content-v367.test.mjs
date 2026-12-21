import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,writeFile,rm,unlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createFolderTemplateLibrary} from '../designer/core/folder-template-library.mjs';
import {licensedLibrary} from '../designer/core/licensed-template-delivery.mjs';
import {loadTemplateContent,listTemplateContent,insertTemplateContent} from '../designer/core/template-content.mjs';
import {readDesignerProject,persistDesignerProject} from '../designer/core/project-storage.mjs';
import {applyEditorCommand} from '../designer/core/editor-operations.mjs';
import {readProjectTemplate} from '../designer/core/template-contract.mjs';
import {renderDynamicSite,withTemplateRenderer} from '../designer/core/renderer-runtime.mjs';
import {readSafeProjectZipEntries} from '../designer/core/project-archive.mjs';
import {trustedExecutor} from './helpers/native-test-renderer.mjs';
import {createRequire} from 'node:module';
import {entriesForSite} from '../designer/engines/cbpm-astro-v1/lib/i18n-core.mjs';
import {createEditorHistory} from '../designer/core/editor-history.mjs';
const require=createRequire(import.meta.url);
const zip=process.env.WSET_TEST_NATIVE_TEMPLATE_ZIP;
const older=process.env.WSET_TEST_PRE_CRAFT_TEMPLATE_ZIP;
const craft='home-craft-maintenance',service='handverk-og-vedlikehold',asset='/assets/essence-craft-maintenance.webp';
const home=s=>s.sitePages.find(p=>p.id==='home');
const scope={kind:'section',pageId:'home'};
const serviceScope={kind:'service',pageId:'services'};
const testOpts={skip:!zip};
async function fixture(t){
 const base=await mkdtemp(join(tmpdir(),'wset-tpl-content-'));
 t.after(()=>rm(base,{recursive:true,force:true}));
 const dir=join(base,'templates');await mkdir(dir);
 const raw=createFolderTemplateLibrary({getRoot:()=>dir,scratchRoot:join(base,'scratch')});
 const entry=(await raw.import(zip)).entry;
 const lib=licensedLibrary(raw,()=>[entry.template.id]);
 const created=await lib.create(entry.key,join(base,'projects'));
 const project=await readDesignerProject(created.root);
 const source=await loadTemplateContent(lib,project.template);
 // Simulate an upgraded existing project. If supplied, use actual pre-craft
 // MAL content rather than a synthetic deletion of the two new entries.
 const old=older?JSON.parse(readSafeProjectZipEntries(await readFile(older)).find(f=>f.name==='project/website.json').bytes):structuredClone(project.site);
 home(old).sections=home(old).sections.filter(s=>s.id!==craft);
 old.services=old.services.filter(s=>s.id!==service);
 old.brand.displayName='Existing user company';
 old.services[0].title.no='Manuelt tilpasset tjeneste';
 // Existing project deliberately configured for service strip visibility.
 const strip=home(old).sections.find(s=>s.id==='home-services');if(strip)strip.enabled=true;
 await writeFile(join(created.root,'project/website.json'),JSON.stringify(old,null,2)+'\n');
 const saved=await readDesignerProject(created.root);
 const insert=(site,input)=>insertTemplateContent({root:created.root,site,source,digest:source.digest,...input});
 return {root:created.root,site:saved.site,revision:saved.revision,source,lib,raw,entry,template:project.template,insert};
}
test('actual licensed template ZIP: discover, insert both records, persist, reopen, render all three placements in all languages and retain all previous user data',testOpts,async t=>{
 const f=await fixture(t),before=structuredClone(f.site);
 const sections=listTemplateContent(f.site,f.source,scope),services=listTemplateContent(f.site,f.source,serviceScope);
 assert.ok(sections.items.find(e=>e.id===craft));assert.ok(services.items.find(e=>e.id===service));
 const a=await f.insert(f.site,{...scope,id:craft});
 assert.deepEqual(a.selection,{pageId:'home',sectionId:craft});assert.equal(a.draft,false);
 assert.deepEqual(home(a.site).sections.at(-1),home(f.source.seed).sections.find(s=>s.id===craft));
 const b=await f.insert(a.site,{...serviceScope,id:service});
 assert.deepEqual(b.record,{collection:'services',id:service});assert.equal(b.draft,false);
 const imported=b.site.services.find(s=>s.id===service),seed=f.source.seed.services.find(s=>s.id===service);
 for(const k of ['title','desc','items','icon','isSample','type'])assert.deepEqual(imported[k],seed[k]);
 assert.equal(b.site.brand.images[imported.img],asset);
 assert.deepEqual(f.site,before);
 const history=createEditorHistory();history.record(before,a.site);history.record(a.site,b.site);assert.deepEqual(history.undo(b.site),a.site);assert.deepEqual(history.undo(a.site),before);assert.deepEqual(history.redo(before),a.site);assert.deepEqual(history.redo(a.site),b.site);
 const restored=structuredClone(b.site);home(restored).sections.pop();restored.services.pop();delete restored.brand.images[imported.img];assert.deepEqual(restored,before);
 assert.equal(listTemplateContent(b.site,f.source,scope).items.some(e=>e.id===craft),false);
 assert.equal(listTemplateContent(b.site,f.source,serviceScope).items.some(e=>e.id===service),false);
 await assert.rejects(f.insert(b.site,{...scope,id:craft}),/finnes allerede/);
 await assert.rejects(f.insert(b.site,{...serviceScope,id:service}),/finnes allerede/);
 const descriptor=await readProjectTemplate(f.root,{executor:trustedExecutor});
 const modified=withTemplateRenderer(descriptor,()=>applyEditorCommand(b.site,{action:'section:reorder',pageId:'home',id:craft,beforeId:'home-furniture'})).site;
 await persistDesignerProject({root:f.root,site:modified,revision:f.revision});
 const loaded=await readDesignerProject(f.root,{executor:trustedExecutor});
 assert.equal(loaded.site.brand.displayName,before.brand.displayName);
 assert.ok(home(loaded.site).sections.findIndex(s=>s.id===craft)<home(loaded.site).sections.findIndex(s=>s.id==='home-furniture'));
 for(const locale of ['no','en','es'])for(const annotate of [false,true])withTemplateRenderer(loaded.template,()=>{
  const h=renderDynamicSite({site:loaded.site,page:'home',locale,annotate}).html;
  const s=renderDynamicSite({site:loaded.site,page:'services',locale,annotate}).html;
  assert.match(h,/data-essence-craft-feature="true"/);assert.match(h,/data-content-id="handverk-og-vedlikehold"|#service-handverk-og-vedlikehold/);
  assert.ok(h.includes(seed.title[locale]));assert.ok(h.includes(home(f.source.seed).sections.find(s=>s.id===craft).title[locale]));
  assert.match(s,/id="service-handverk-og-vedlikehold"/);for(const row of seed.items)assert.ok(s.includes(row[locale]));
  const anchor=h.match(/href="[^"]+#service-handverk-og-vedlikehold"/);assert.ok(anchor);
 });
});
test('missing and conflicting image files: no overwrite, content-addressed alternative reused by both placements',testOpts,async t=>{
 const f=await fixture(t),file=join(f.root,'public',asset);
 await unlink(file);
 const a=await f.insert(f.site,{...scope,id:craft});assert.deepEqual(await readFile(file),f.source.files.get('public'+asset));
 const own=Buffer.from('user image must never be overwritten');await writeFile(file,own);
 const b=await f.insert(f.site,{...scope,id:craft});const newPath=home(b.site).sections.at(-1).image;
 assert.notEqual(newPath,asset);assert.match(newPath,/^\/assets\/template-[a-f0-9]{64}\.webp$/);
 assert.deepEqual(await readFile(file),own);assert.deepEqual(await readFile(join(f.root,'public',newPath)),f.source.files.get('public'+asset));
 const c=await f.insert(b.site,{...serviceScope,id:service});assert.equal(c.site.brand.images[c.site.services.at(-1).img],newPath);
 assert.deepEqual(await readFile(file),own);
});
test('duplicate manual titles, unknown IDs / pages, stale archive digest and unauthorized catalogue rejected',testOpts,async t=>{
 const f=await fixture(t);
 const modified=structuredClone(f.site);modified.services.push({...f.source.seed.services.find(s=>s.id===service),id:'existing-manual'});
 home(modified).sections.push({...home(f.source.seed).sections.find(s=>s.id===craft),id:'existing-manual'});
 assert.equal(listTemplateContent(modified,f.source,scope).items.some(e=>e.id===craft),false);
 assert.equal(listTemplateContent(modified,f.source,serviceScope).items.some(e=>e.id===service),false);
 await assert.rejects(f.insert(f.site,{...scope,id:'invented'}),/ikke tilgjengelig/);
 await assert.rejects(f.insert(f.site,{...scope,id:craft,digest:'wrong'}),/endret/);
 await assert.rejects(f.insert(f.site,{...scope,id:craft,pageId:'properties'}),/Ugyldig side/);
 assert.throws(()=>listTemplateContent(f.site,f.source,{kind:'team'}),/Ugyldig type/);
 await assert.rejects(loadTemplateContent(licensedLibrary(f.raw,()=>[]),f.template),/entydig/);
 await assert.rejects(loadTemplateContent(f.lib,{...f.template,templateVersion:'0.0.0'}),/entydig/);
 const real=await f.raw.source(f.entry.key);const original=await readFile(real);await writeFile(real,Buffer.from('replaced'));
 await assert.rejects(loadTemplateContent(f.lib,f.template));
 await writeFile(real,original);
});
test('missing category added only as the selected service dependency and user category retained when already present',testOpts,async t=>{
 const f=await fixture(t),site=structuredClone(f.site);
 site.categories=site.categories.filter(c=>c.id!=='maintenance');
 assert.ok(listTemplateContent(site,f.source,serviceScope).items.find(s=>s.id===service).categoryTitle);
 const result=await f.insert(site,{...serviceScope,id:service});assert.ok(result.site.categories.some(c=>c.id==='maintenance'));
 assert.deepEqual(result.site.categories.filter(c=>c.id!=='maintenance'),site.categories);
 const existing=f.site.categories.find(c=>c.id==='maintenance');existing.title.no='Min egen kategori';
 const a=await f.insert(f.site,{...serviceScope,id:service});assert.deepEqual(a.site.categories,f.site.categories);
});
test('additional strict project language remains missing rather than fabricated; imported content is a draft',testOpts,async t=>{
 const f=await fixture(t),site=structuredClone(f.site);
 const code='fr';site.languages=site.languages.filter(l=>l.code!==code);site.languages.push({code,name:'Français',short:'FR',flag:'🇫🇷',enabled:true,requiresComplete:true,order:500});
 site.i18n.ui[code]=structuredClone(site.i18n.ui.no);
 // Test fixture only: mark preexisting strings as translated to isolate new entries.
 for(const e of entriesForSite(site)){const values=e.index===undefined?e.object[e.field]:e.object[e.index];values[code]=values.no||'';}
 const a=await f.insert(site,{...scope,id:craft});assert.equal(a.draft,true);
 const added=home(a.site).sections.at(-1);assert.equal(added.enabled,false);assert.ok(!Object.hasOwn(added.title,code));
 const b=await f.insert(a.site,{...serviceScope,id:service});assert.equal(b.draft,true);assert.equal(b.site.services.at(-1).isVisible,false);assert.ok(!Object.hasOwn(b.site.services.at(-1).items[0],code));
});
test('permission boundaries and unchanged standard section/record editing routes',()=>{
 const {protectedAction}=require('../designer/core/project-workspace-access.cjs'),{requiresWebsiteEditor}=require('../designer/core/unified-access.cjs');
 assert.ok(protectedAction('cbpm:template:content'));assert.ok(requiresWebsiteEditor('cbpm:template:content'));
 const args=[{action:'template:content-insert'}];assert.ok(protectedAction('cbpm:change',args));assert.ok(requiresWebsiteEditor('cbpm:change',args));
});
