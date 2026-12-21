import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../designer/ui/app.js',import.meta.url),'utf8');
const body=source.slice(source.indexOf(' let templateContentPending=false;'),source.indexOf(' let sectionAddPending=false;'));
const treeLine=source.split('\n').find(l=>l.includes("const templateContent=e.target.closest('[data-template-content]');if(templateContent){await chooseTemplateContent"));
const inspectorLine=source.split('\n').find(l=>l.includes('if(b.dataset.templateContent){'));
assert.ok(body&&treeLine&&inspectorLine);
function fixture({empty=false,editing=true,fail=false,commit=true}={}){
 const writes=[],messages=[],calls=[],options=[];
 let closed,modal,button={};
 const select={value:'',append:o=>{options.push(o);if(!select.value)select.value=o.value;},focus(){}};
 const dialog={returnValue:'',querySelector:s=>s==='select'?select:button,
  addEventListener:(event,callback)=>{assert.equal(event,'close');closed=callback;},
  showModal(){modal=true;},remove(){modal=false;},close(value=''){this.returnValue=value;closed();}};
 const context={
  current:{root:'test'},area:'website',tab:'pages',pageId:'home',sectionId:null,navigationEpoch:1,
  projectScope:()=>context.current?.root,sameProject:s=>s===context.current?.root,
  ensureEditing:async()=>editing,commitContextField:async()=>commit,flushInline:async()=>true,
  api:{templateContent:async input=>{calls.push(JSON.parse(JSON.stringify(input)));if(fail)throw Error('archive unavailable');return {digest:'checked',items:empty?[]:[{id:'selected-id',title:{no:'Valgt kort'}}]};}},
  local:v=>v?.no||'',toast:(message,error)=>messages.push({message,error}),
  change:async input=>{writes.push(JSON.parse(JSON.stringify(input)));return true;},
  document:{createElement:tag=>tag==='dialog'?dialog:{setAttribute(){}},body:{append(){}}}
 };
 runInNewContext(body+`\n globalThis.ui={chooseTemplateContent,async tree(e){${treeLine}},async inspector(b){${inspectorLine}}};`,context);
 return {context,writes,messages,calls,options,dialog,button,ui:context.ui,shown:()=>modal};
}
const tick=()=>new Promise(r=>setImmediate(r));
test('actual section inspector click opens choice and sends exactly one selected template ID',async()=>{
 const f=fixture();const pending=f.ui.inspector({dataset:{templateContent:'section'}});await tick();
 assert.ok(f.shown());assert.equal(f.options[0].textContent,'Valgt kort');
 await f.ui.inspector({dataset:{templateContent:'section'}});
 f.dialog.close('add');await pending;
 assert.deepEqual(f.writes,[{action:'template:content-insert',kind:'section',pageId:'home',id:'selected-id',digest:'checked'}]);
 assert.equal(f.calls.length,1);assert.equal(f.shown(),false);
});
test('actual service tree click uses the service collection and cancellation makes no mutation',async()=>{
 const f=fixture();f.context.pageId='services';f.context.sectionId='services-listing';
 const e={target:{closest:()=>({dataset:{templateContent:'service'}})}};
 let pending=f.ui.tree(e);await tick();assert.ok(f.shown());f.button.onclick();await pending;
 assert.equal(f.writes.length,0);
 pending=f.ui.tree(e);await tick();f.dialog.close('add');await pending;
 assert.equal(f.writes[0].kind,'service');assert.equal(f.writes[0].pageId,'services');
});
test('no-op states have feedback, pending edits and project change prevent mutation',async()=>{
 const empty=fixture({empty:true});await empty.ui.chooseTemplateContent('section');assert.match(empty.messages.at(-1).message,/Ingen nye/);
 const fail=fixture({fail:true});await fail.ui.chooseTemplateContent('section');assert.equal(fail.messages.at(-1).error,true);
 const locked=fixture({editing:false});await locked.ui.chooseTemplateContent('section');assert.equal(locked.calls.length,0);
 const dirty=fixture({commit:false});await dirty.ui.chooseTemplateContent('section');assert.equal(dirty.calls.length,0);
 const f=fixture();const pending=f.ui.chooseTemplateContent('section');await tick();f.context.current={root:'other'};f.dialog.close('add');await pending;assert.equal(f.writes.length,0);
});
test('section and service controls and preload use the existing IPC command path',()=>{
 assert.match(source,/data-template-content="section"/);assert.match(source,/data-template-content="service"/);assert.match(source,/action:'template:content-insert'/);
 const main=readFileSync(new URL('../designer/main.cjs',import.meta.url),'utf8');
 const preload=readFileSync(new URL('../designer/preload.cjs',import.meta.url),'utf8');
 assert.match(preload,/templateContent:input=>invoke\('cbpm:template:content',input\)/);
 assert.match(main,/handleAuthorized\('cbpm:template:content',withAuthorization/);
 assert.match(main,/history\.record\(site,imported\.site\)/);
});
