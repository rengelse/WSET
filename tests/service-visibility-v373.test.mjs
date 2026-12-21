import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,mkdir,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {validateTemplateDescriptor} from '../designer/core/template-contract.mjs';
import {rendererHints,withTemplateRenderer,renderDynamicSite} from '../designer/core/renderer-runtime.mjs';
import {applyEditorCommand} from '../designer/core/editor-operations.mjs';
import {createEditorHistory} from '../designer/core/editor-history.mjs';
import {createFolderTemplateLibrary} from '../designer/core/folder-template-library.mjs';
import {readDesignerProject,persistDesignerProject} from '../designer/core/project-storage.mjs';
import {prepareTemplateSwitch,commitTemplateSwitch} from '../designer/core/template-switching.mjs';
import {sandboxAvailable} from '../designer/core/template-renderer-sandbox.mjs';
import {loadTemplateContent,insertTemplateContent} from '../designer/core/template-content.mjs';
const fixture=process.env.WSET_TEST_VISIBILITY_TEMPLATE_ZIP,previous=process.env.WSET_TEST_VISIBILITY_PREVIOUS_ZIP;
const seed=()=>({defaultLanguage:'no',languages:['no','en','es'].map(code=>({code,enabled:true})),services:[{id:'service-a',enabled:true,isVisible:true,type:'maintenance',title:{no:'Tjeneste',en:'Service',es:'Servicio'},desc:{no:'Beskrivelse'},items:[{no:'Punkt',en:'Item'}],icon:'calendar'}],categories:[{id:'maintenance'}],sitePages:[]});
const change=(s,field,value,id='service-a')=>applyEditorCommand(s,{action:'collection:update',collection:'services',id,field,value}).site;
test('independent booleans persist without touching text, relations or master, support undo and reject invalid values',()=>{
 const s=seed(),before=structuredClone(s),a=change(s,'showOnHome',false),b=change(a,'showOnServices',true),expected=structuredClone(before);
 Object.assign(expected.services[0],{showOnHome:false,showOnServices:true});assert.deepEqual(b,expected);assert.deepEqual(s,before);
 assert.throws(()=>change(b,'showOnHome','false'),/Ugyldig/);
 const master=applyEditorCommand(b,{action:'collection:publish',collection:'services',id:'service-a',value:false}).site;
 assert.equal(master.services[0].showOnServices,true);assert.equal(master.services[0].isVisible,false);
 const history=createEditorHistory();history.record(before,b);assert.deepEqual(history.undo(b),before);assert.deepEqual(history.redo(before),b);
});
test('inspector renders both independent switches with declared defaults and uses existing checkbox command pipeline',async()=>{
 const ui=await readFile(new URL('../designer/ui/app.js',import.meta.url),'utf8');
 const code=ui.slice(ui.indexOf("   if(group==='services'&&current.rendererHints?.serviceVisibility"),ui.indexOf("   if(group==='projects')out+=check('Fremhev på forsiden'"));
 assert.ok(code.length>0);
 const render=new Function('current','r','group','check','info',`let out='',cmd='collection:update',extra='';${code};return out;`);
 const check=(caption,cmd,field,value)=>JSON.stringify({caption,cmd,field,value})+'\n',info=String;
 const current={rendererHints:{serviceVisibility:{version:1,homeDefaultHidden:['legacy']}}};
 for(const [r,expected] of [[{id:'legacy'},[false,true]],[{id:'legacy',showOnHome:true,showOnServices:false},[true,false]],[{id:'new'},[true,true]]]){
  const result=render(current,r,'services',check,info).split('\n').slice(0,2).map(JSON.parse);assert.deepEqual(result.map(x=>x.field),['showOnHome','showOnServices']);assert.deepEqual(result.map(x=>x.value),expected);
 }
 assert.equal(render({rendererHints:{}},{id:'new'},'services',check,info),'');
 assert.match(ui,/const value=node.type==='checkbox'\?node.checked:node.value/);assert.match(ui,/command.collection=node.dataset.collection;command.id=node.dataset.recordId/);
 const i18n=await readFile(new URL('../designer/ui/app-i18n.js',import.meta.url),'utf8');assert.match(i18n,/Vis på forsiden.*Show on home page.*Mostrar en inicio/);assert.match(i18n,/Vis under Tjenester.*Show on Services page.*Mostrar en Servicios/);
});
test('real ZIP import, old project update and editable defaults; save/reopen and preview/publication in all languages',{skip:!fixture||!previous},async t=>{
 const base=await mkdtemp(join(tmpdir(),'visibility373-'));t.after(()=>rm(base,{recursive:true,force:true}));
 const dir=join(base,'templates');await mkdir(dir);const lib=createFolderTemplateLibrary({getRoot:()=>dir,scratchRoot:join(base,'scratch')});
 const old=(await lib.import(previous)).entry,next=(await lib.import(fixture)).entry;
 assert.equal(next.template.templateVersion,'1.0.114');assert.deepEqual(rendererHints(next.template).serviceVisibility,{version:1,homeDefaultHidden:['electric']});
 for(const v of [null,{version:2,homeDefaultHidden:[]},{version:1,homeDefaultHidden:['x','x']},{version:1,homeDefaultHidden:['../x']},{version:1,homeDefaultHidden:[],script:'bad'}])assert.throws(()=>validateTemplateDescriptor({...next.template,serviceVisibility:v}));
 const {root}=await lib.create(old.key,join(base,'projects'));let p=await readDesignerProject(root);
 p.site.services.find(s=>s.id==='repairs').title.no='Mine visningsreiser';await persistDesignerProject(p);p=await readDesignerProject(root);
 const file=join(root,'project/website.json'),before=await readFile(file),server=await readFile(join(root,'server/property/runtime/listing.php'));
 const target=await lib.mappingTarget(next.key,next.digest),staged=await lib.stagePreview(next.key,next.digest);
 let plan;try{plan=await prepareTemplateSwitch({source:p,target,staged,intent:'update'});}finally{await staged.dispose();}
 assert.equal(plan.report.counts.blocked,0);
 await commitTemplateSwitch({plan,journal:join(base,'journal.json'),approved:true,checkTarget:()=>lib.mappingTarget(next.key,next.digest),verifyBuild:async candidate=>{
  assert.deepEqual(await readFile(join(candidate.candidate,'server/property/runtime/listing.php')),server);
 }});
 p=await readDesignerProject(root);assert.equal(p.template.templateVersion,'1.0.114');assert.deepEqual(await readFile(file),before);
 const render=(page,l,annotate)=>withTemplateRenderer(p.template,()=>renderDynamicSite({site:p.site,page,locale:l,annotate})).html;
 const available=sandboxAvailable();if(available)assert.ok(render('home','no',false).includes('Mine visningsreiser'));
 const original=structuredClone(p.site.services.find(s=>s.id==='repairs'));
 p.site=change(p.site,'showOnHome',true,'repairs');p.site=change(p.site,'showOnServices',false,'repairs');p.site=change(p.site,'showOnHome',true,'electric');
 await persistDesignerProject(p);p=await readDesignerProject(root);
 assert.deepEqual(p.site.services.find(s=>s.id==='repairs'),{...original,showOnHome:true,showOnServices:false});
 if(available)for(const l of ['no','en','es'])for(const annotate of [false,true]){
  const h=render('home',l,annotate),d=render('services',l,annotate);assert.match(h,/data-content-id="repairs"/);assert.match(h,/service=repairs#contact-form/);assert.match(h,/data-content-id="electric"/);assert.doesNotMatch(d,/id="service-repairs"/);
 }else t.diagnostic('QuickJS unavailable; rendering not performed');
 // Reinsert a deleted record from the actual new template; visibility fields copied.
 p.site.services=p.site.services.filter(s=>s.id!=='electric');
 const source=await loadTemplateContent(lib,p.template);
 const inserted=await insertTemplateContent({root,site:p.site,source,kind:'service',id:'electric',digest:source.digest});
 const restored=inserted.site.services.find(s=>s.id==='electric');assert.equal(restored.showOnHome,false);assert.equal(restored.showOnServices,true);
});
