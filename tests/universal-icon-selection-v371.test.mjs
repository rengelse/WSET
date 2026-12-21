import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,rm,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {validateIconCatalog,validateTemplateDescriptor,assertTemplateIconSelection} from '../designer/core/template-contract.mjs';
import {rendererHints,withTemplateRenderer,renderDynamicSite} from '../designer/core/renderer-runtime.mjs';
import {applyEditorCommand} from '../designer/core/editor-operations.mjs';
import {createFolderTemplateLibrary} from '../designer/core/folder-template-library.mjs';
import {readDesignerProject,persistDesignerProject} from '../designer/core/project-storage.mjs';
import {readSafeProjectZipEntries} from '../designer/core/project-archive.mjs';
const fixture=process.env.WSET_TEST_ICON_TEMPLATE_ZIP;
const previous=process.env.WSET_TEST_NATIVE_TEMPLATE_ZIP;
const icon={id:'test-icon',labels:{no:'Test',en:'Test',es:'Prueba'},shapes:[{tag:'path',d:'M0 0 L5 5'},{tag:'circle',cx:10,cy:10,r:2}]};
test('bounded generic catalogue permits geometry only and rejects duplicate IDs, executable markup and bad values',()=>{
 const catalog={version:1,icons:[icon]};assert.deepEqual(validateIconCatalog(catalog),catalog);
 for(const invalid of [{...catalog,icons:[icon,icon]},{...catalog,icons:[{...icon,shapes:[{tag:'script',d:'M0 0'}]}]},{...catalog,icons:[{...icon,shapes:[{tag:'path',d:'M0 0" onload="x'}]}]},{...catalog,icons:[{...icon,shapes:[{tag:'path',d:'M0 0',href:'https://example.com'}]}]},{...catalog,icons:[{...icon,labels:{no:'<script>',en:'A',es:'B'}}]}])assert.throws(()=>validateIconCatalog(invalid),/ikonregister/);
 const command={action:'collection:update',collection:'services',id:'arbitrary',field:'icon',value:'test-icon'};
 assert.doesNotThrow(()=>assertTemplateIconSelection({iconCatalog:catalog},command));assert.throws(()=>assertTemplateIconSelection({iconCatalog:catalog},{...command,value:'unknown'}),/aktive malen/);
 assert.doesNotThrow(()=>assertTemplateIconSelection({}, {...command,value:'legacy'}));
});
test('actual inspector picker obtains template geometry, localized names and authorized existing collection command',async()=>{
 const ui=await readFile(new URL('../designer/ui/app.js',import.meta.url),'utf8'),main=await readFile(new URL('../designer/main.cjs',import.meta.url),'utf8');
 const start=ui.indexOf(' function iconChoice('),end=ui.indexOf(' function collectionInspector(',start);
 const choice=new Function('current','window','esc',ui.slice(start,end)+';return iconChoice;')({rendererHints:{iconCatalog:{version:1,icons:[icon]}}},{cbpmDesignerUi:{getLanguage:()=> 'es'}},String);
 const out=choice({id:'record',icon:'test-icon'},'services','icon','legacy');
 for(const expected of ['data-wset-icon-choice="test-icon"','data-icon-record="record"','aria-pressed="true"','Prueba','M0 0 L5 5'])assert.ok(out.includes(expected),expected);
 assert.match(ui,/collection:b.dataset.iconGroup,id:b.dataset.iconRecord,field:b.dataset.iconField,value:b.dataset.wsetIconChoice/);assert.match(main,/assertTemplateIconSelection\(loaded.template,command\)/);
 const legacy=new Function('current','window','esc',ui.slice(start,end)+';return iconChoice;')({rendererHints:{}},{},String);assert.equal(legacy({},'services','icon','legacy'),'legacy');
});
test('actual MAL-12 1.0.111 archive installs, preserves the declarative catalogue, persists service icon without changing other fields',{skip:!fixture},async t=>{
 const root=await mkdtemp(join(tmpdir(),'icon371-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const dir=join(root,'templates');await mkdir(dir);const lib=createFolderTemplateLibrary({getRoot:()=>dir,scratchRoot:join(root,'scratch')});
 const data=readSafeProjectZipEntries(await readFile(fixture)),d=JSON.parse(data.find(f=>f.name==='project/template.json').bytes);
 const imported=await lib.import(fixture);assert.equal(imported.entry.template.templateVersion,'1.0.111');assert.deepEqual(imported.entry.template.iconCatalog,validateIconCatalog(d.iconCatalog));
 const {root:projectRoot}=await lib.create(imported.entry.key,join(root,'projects'));let project=await readDesignerProject(projectRoot);
 assert.deepEqual(rendererHints(project.template).iconCatalog,validateIconCatalog(d.iconCatalog));
 const before=structuredClone(project.site);const command={action:'collection:update',collection:'services',id:'interior',field:'icon',value:'hammer'};
 assertTemplateIconSelection(project.template,command);project.site=applyEditorCommand(project.site,command).site;
 const expected=structuredClone(before);expected.services.find(s=>s.id==='interior').icon='hammer';assert.deepEqual(project.site,expected);
 await persistDesignerProject(project);project=await readDesignerProject(projectRoot);assert.equal(project.site.services.find(s=>s.id==='interior').icon,'hammer');
 const {sandboxAvailable}=await import('../designer/core/template-renderer-sandbox.mjs');
 if(sandboxAvailable())for(const locale of ['no','en','es']){
  const html=withTemplateRenderer(project.template,()=>renderDynamicSite({site:project.site,page:'home',locale,annotate:true})).html;assert.ok(html.includes(d.iconCatalog.icons.find(i=>i.id==='hammer').shapes[0].d));
 }
});
test('actual template update 1.0.110 -> 1.0.111 retains the original website data and exposes icon selection',{skip:!fixture||!previous},async t=>{
 const {sandboxAvailable}=await import('../designer/core/template-renderer-sandbox.mjs');if(!sandboxAvailable()){t.skip('QuickJS not installed');return;}
 const {prepareTemplateSwitch,commitTemplateSwitch}=await import('../designer/core/template-switching.mjs');
 const base=await mkdtemp(join(tmpdir(),'icon371-switch-'));t.after(()=>rm(base,{recursive:true,force:true}));
 const dir=join(base,'templates');await mkdir(dir);const lib=createFolderTemplateLibrary({getRoot:()=>dir,scratchRoot:join(base,'scratch')});
 const old=(await lib.import(previous)).entry,next=(await lib.import(fixture)).entry;
 const {root}=await lib.create(old.key,join(base,'projects'));let project=await readDesignerProject(root);
 project.site.services.find(s=>s.id==='interior').title.no='Egen manuell tjenestetittel';
 project.site.services.find(s=>s.id==='interior').icon='key';
 await persistDesignerProject(project);project=await readDesignerProject(root);
 const saved=await readFile(join(root,'project/website.json'));
 const target=await lib.mappingTarget(next.key,next.digest),staged=await lib.stagePreview(next.key,next.digest);
 let plan;try{plan=await prepareTemplateSwitch({source:project,target,staged,intent:'update'});}finally{await staged.dispose();}
 assert.equal(plan.report.counts.blocked,0);
 await commitTemplateSwitch({plan,journal:join(base,'journal.json'),approved:true,checkTarget:()=>lib.mappingTarget(next.key,next.digest),verifyBuild:async candidate=>{
  const folder=join(candidate.candidate,'server/property/runtime');
  for(const name of ['listing.php','json-catalogue.php','property-localization.php'])assert.deepEqual(await readFile(join(folder,name)),await readFile(join(root,'server/property/runtime',name)));
 }});
 const updated=await readDesignerProject(root);assert.equal(updated.template.templateVersion,'1.0.111');assert.deepEqual(await readFile(join(root,'project/website.json')),saved);
 assert.ok(rendererHints(updated.template).iconCatalog.icons.some(i=>i.id==='key'));
});
