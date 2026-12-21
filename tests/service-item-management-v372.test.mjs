import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,rm,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {applyEditorCommand} from '../designer/core/editor-operations.mjs';
import {recordTranslation,websiteTranslationStatus} from '../designer/core/translation-status.mjs';
import {languageEntries} from '../designer/engines/cbpm-astro-v1/lib/i18n-core.mjs';
import {createEditorHistory} from '../designer/core/editor-history.mjs';
import {createFolderTemplateLibrary} from '../designer/core/folder-template-library.mjs';
import {readDesignerProject,persistDesignerProject} from '../designer/core/project-storage.mjs';
import {withTemplateRenderer,renderDynamicSite} from '../designer/core/renderer-runtime.mjs';
import {sandboxAvailable} from '../designer/core/template-renderer-sandbox.mjs';
const languages=['no','en','es','pl'].map(code=>({code,enabled:true}));
const item=(no,en,es,pl='')=>({no,en,es,pl});
const id='craft',key=i=>'content.services.craft.items.'+i,status=(locale,i)=>JSON.stringify([locale,key(i)]);
const seed=()=>({languages,defaultLanguage:'no',categories:[{id:'maintenance'}],services:[{id,type:'maintenance',items:[item('Elektro','Electrical','Electricidad'),item('Maling','Paint','Pintura'),item('Klima','AC','Clima','Klima PL'),item('','','')]}],sitePages:[],wsetDesign:{sections:{services:{listing:{roles:{},elements:{no:{'record:services:craft:items:1':{fontSize:15},'record:services:craft:items:2':{fontSize:22},'record:services:other:items:2':{fontSize:12}}}}}}}});
const command=(site,action,data={})=>applyEditorCommand(site,{action:'collection:'+action,collection:'services',id,...data}).site;
test('middle and trailing deletion removes whole maps on all languages, moves bound status and styling, undo/redo intact',()=>{
 const original=seed();
 for(const i of [0,1,2])recordTranslation(original,{source:'no',target:'en',items:[{key:key(i),sourceText:original.services[0].items[i].no,value:original.services[0].items[i].en}]});
 const before=structuredClone(original),out=command(original,'item-delete',{index:1,expected:JSON.stringify(original.services[0].items[1])});
 assert.deepEqual(out.services[0].items,[before.services[0].items[0],before.services[0].items[2],before.services[0].items[3]]);
 assert.deepEqual(out.translationStatus.entries[status('en',1)],before.translationStatus.entries[status('en',2)]);assert.equal(out.translationStatus.entries[status('en',2)],undefined);
 assert.equal(websiteTranslationStatus(out,'en',languageEntries(out,'en').find(e=>e.key===key(1))),'translated');
 assert.deepEqual(out.wsetDesign.sections.services.listing.elements.no,{'record:services:craft:items:1':{fontSize:22},'record:services:other:items:2':{fontSize:12}});
 const clean=command(out,'item-delete',{index:2});assert.equal(clean.services[0].items.length,2);
 const history=createEditorHistory();history.record(before,clean);assert.deepEqual(history.undo(clean),before);assert.deepEqual(history.redo(before),clean);
 assert.deepEqual(original,before);
});
test('add and edit one language without replacing any other text; blank values remain deletable',()=>{
 let site=seed();site=command(site,'item-add');assert.deepEqual(site.services[0].items.at(-1),item('','',''));
 site=command(site,'item-text',{index:1,locale:'en',value:'  Manual paint  '});assert.deepEqual(site.services[0].items[1],item('Maling','Manual paint','Pintura'));
 assert.equal(websiteTranslationStatus(site,'en',languageEntries(site,'en').find(e=>e.key===key(1))),'manual');
 site=command(site,'item-text',{index:1,locale:'no',value:''});assert.deepEqual(site.services[0].items[1],item('','Manual paint','Pintura'));
 site=command(site,'item-delete',{index:1});assert.equal(site.services[0].items[1].pl,'Klima PL');
 assert.ok(!site.translationStatus.entries[status('en',1)]);
});
test('legacy textarea path drops fully empty tail, retains translated tail and does not pad with blank lines',()=>{
 const original=seed(),out=command(original,'update',{field:'items',locale:'no',value:'Elektro\n'});
 assert.equal(out.services[0].items.length,3);assert.equal(out.services[0].items[1].en,'Paint');
 let empty=seed();empty.services[0].items=[item('X','',''),item('','','')];empty=command(empty,'update',{field:'items',locale:'no',value:'\n\n'});assert.deepEqual(empty.services[0].items,[]);
});
test('all rows can be removed and invalid/stale commands fail closed; existing 12-row creation limit preserved',()=>{
 let site=seed();
 for(const args of [{index:-1},{index:4},{index:0,expected:'stale'},{index:0.5}])assert.throws(()=>command(site,'item-delete',args));
 assert.throws(()=>command(site,'item-text',{index:0,locale:'xx',value:'x'}));assert.throws(()=>command(site,'item-text',{index:0,locale:'no',value:'a'.repeat(601)}));
 while(site.services[0].items.length)site=command(site,'item-delete',{index:0});
 for(let i=0;i<12;i++)site=command(site,'item-add');assert.throws(()=>command(site,'item-add'),/12/);
});
test('inspector renders explicit rows, escaped values, no fallback or multiline bulk control, uses existing command pipeline',async()=>{
 const ui=await readFile(new URL('../designer/ui/app.js',import.meta.url),'utf8');
 const start=ui.indexOf(' function serviceItemFields('),end=ui.indexOf(' function collectionInspector(',start);
 const esc=s=>String(s).replaceAll('<','&lt;').replaceAll('"','&quot;');
 const render=new Function('current','locale','esc',ui.slice(start,end)+';return serviceItemFields;')({site:{defaultLanguage:'no'}},'en',esc);
 const html=render({id:'craft',items:[{no:'Norwegian only'},{no:'NO',en:'<test>'},{no:'',en:''}]});
 assert.equal((html.match(/data-service-item-index=/g)||[]).length,3);assert.equal((html.match(/data-service-item-delete=/g)||[]).length,3);
 assert.ok(html.includes('&lt;test>'));assert.ok(!html.includes('Norwegian only'));assert.ok(html.includes('data-service-item-add'));
 assert.match(ui,/serviceItemFields\(r\)/);assert.match(ui,/action:'collection:item-text'/);assert.match(ui,/action:'collection:item-delete'/);assert.match(ui,/action:'collection:item-add'/);assert.match(ui,/await serviceItemWrite/);
});
test('actual MAL-12 ZIP import, clear/delete, save/reopen and render all languages',{skip:!process.env.WSET_TEST_SERVICE_TEMPLATE_ZIP},async t=>{
 const base=await mkdtemp(join(tmpdir(),'service372-'));t.after(()=>rm(base,{recursive:true,force:true}));
 const dir=join(base,'templates');await mkdir(dir);const lib=createFolderTemplateLibrary({getRoot:()=>dir,scratchRoot:join(base,'scratch')});
 const entry=(await lib.import(process.env.WSET_TEST_SERVICE_TEMPLATE_ZIP)).entry;
 assert.equal(entry.template.templateVersion,'1.0.112');
 const {root}=await lib.create(entry.key,join(base,'projects'));let p=await readDesignerProject(root);
 const craft='handverk-og-vedlikehold',r=p.site.services.find(s=>s.id===craft),original=structuredClone(r.items);
 const cmd=(action,extra)=>{p.site=applyEditorCommand(p.site,{action:'collection:'+action,collection:'services',id:craft,...extra}).site};
 cmd('item-delete',{index:1,expected:JSON.stringify(original[1])});cmd('item-add',{});cmd('item-text',{index:1,locale:'no',value:' '});
 await persistDesignerProject(p);p=await readDesignerProject(root);const rows=p.site.services.find(s=>s.id===craft).items;
 assert.deepEqual(rows[0],original[0]);assert.deepEqual(rows[1],{...original[2],no:''});assert.deepEqual(rows[2],original[3]);
 if(!sandboxAvailable())return t.diagnostic('QuickJS unavailable; render not exercised');
 for(const lang of ['no','en','es'])for(const annotate of [false,true]){
  const html=withTemplateRenderer(p.template,()=>renderDynamicSite({site:p.site,page:'services',locale:lang,annotate})).html;
  const part=html.match(/data-content-id="handverk-og-vedlikehold"[\s\S]*?<\/article>/)?.[0];assert.ok(part);assert.doesNotMatch(part,/<li[^>]*>\s*<\/li>/);
  assert.equal((part.match(/data-content-ref="services:handverk-og-vedlikehold:items:/g)||[]).length,lang==='no'?3:4);
 }
});
test('actual inspector text queue and add/delete click path serialize blur updates, confirm nonempty items and keep the correct row',async()=>{
 const ui=await readFile(new URL('../designer/ui/app.js',import.meta.url),'utf8');
 const q=ui.slice(ui.indexOf(' function queueServiceItemText('),ui.indexOf(' async function commitContextField()'));
 const click=ui.slice(ui.indexOf("   if(b.hasAttribute('data-service-item-add')"),ui.indexOf('   if(b.dataset.wsetIconChoice'));
 const harness=new Function('site','apply',`
 let current={site},serviceItemWrite=Promise.resolve(true),calls=[],confirmations=0,confirmResult=true;
 const projectScope=()=>1,sameProject=s=>s===1,flushInline=async()=>true,commitContextField=async()=>serviceItemWrite;
 const window={wsetConfirm:{confirm:async()=>{confirmations++;return confirmResult}}};
 const $=()=>({querySelector:()=>null});
 const change=async(payload,options)=>{await new Promise(r=>setTimeout(r,5));calls.push(payload);current.site=apply(current.site,payload);return true;};
 ${q}
 async function clickItem(b){${click}}
 return {queue:queueServiceItemText,clickItem,get:()=>current.site,calls,confirmations:()=>confirmations,cancel:()=>{confirmResult=false}};
 `)(seed(),(s,c)=>applyEditorCommand(s,c).site);
 const button=(kind,i)=>({disabled:false,isConnected:true,dataset:{serviceItemRecord:id,...(kind==='delete'?{serviceItemDelete:String(i)}:{})},hasAttribute:name=>name==='data-service-item-'+kind});
 const node={value:'Nytt navn',dataset:{serviceItemRecord:id,serviceItemIndex:'1',serviceItemLocale:'en'},isConnected:true};
 const pending=harness.queue(node);await harness.clickItem(button('delete',0));await pending;
 assert.deepEqual(harness.calls.map(c=>c.action),['collection:item-text','collection:item-delete']);
 assert.equal(harness.get().services[0].items[0].en,'Nytt navn');assert.equal(harness.get().services[0].items[0].es,'Pintura');
 assert.equal(harness.confirmations(),1);
 await harness.clickItem(button('delete',2));assert.equal(harness.confirmations(),1);assert.equal(harness.get().services[0].items.length,2);
 await harness.clickItem(button('add'));assert.equal(harness.get().services[0].items.length,3);
 harness.cancel();await harness.clickItem(button('delete',0));assert.equal(harness.get().services[0].items[0].en,'Nytt navn');
});
