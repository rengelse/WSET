import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('../designer/ui/app.js',import.meta.url),'utf8');
const start=source.indexOf(' async function openSectionPicker('),end=source.indexOf(' async function upload(){',start);
assert.ok(start>=0&&end>start);
const body=source.slice(start,end);
const treeLine=source.split('\n').find(l=>l.includes("const addSection=e.target.closest('[data-tree-add-section]')"));
const submitLine=source.split('\n').find(l=>l.includes('if(b.dataset.addSection!==undefined)'));
assert.ok(treeLine&&submitLine);
function fixture({missing=false,commit=true,flush=true,editing=true}={}){
 const events=[],writes=[],messages=[];
 const picker={value:'divider',options:[{value:'divider',disabled:false},{value:'text',disabled:false}],closest:s=>{assert.equal(s,'.add-section');return {scrollIntoView:o=>events.push(['scroll',o.block])}},focus:o=>events.push(['focus',o.preventScroll])};
 const button={dataset:{addSection:''},isConnected:true,disabled:false};
 const context={
  current:{root:'test'},area:'website',pageId:'home',sectionId:'home-furniture',tab:'pages',inspectorPane:'appearance',
  selectedDesignTarget:{id:'former'},designRole:'element',templateEntries:['old'],treeCollapsed:false,
  selectionEpoch:3,templateRequest:2,navigationEpoch:1,visible:false,
  projectScope:()=>({root:context.current.root}),sameProject:s=>s.root===context.current?.root,
  commitContextField:async()=>{events.push('commit');return commit;},flushInline:async()=>{events.push('flush');return flush;},
  ensureEditing:async()=>editing,
  setPanel:(which,value)=>{assert.equal(which,'inspector');context.visible=value;events.push('show');},
  renderAll:()=>events.push('render'),focusPreview:()=>events.push('preview'),
  $:id=>id==='section-type'&&!missing&&context.visible&&context.tab==='pages'&&context.sectionId===null?picker:null,
  toast:(message,error)=>messages.push({message,error}),
  change:async command=>{writes.push(JSON.parse(JSON.stringify(command)));context.sectionId='divider-1';return true;}
 };
 const ui=runInNewContext(body+`\n({treeClick:async(e)=>{${treeLine}},submitClick:async(b)=>{${submitLine}},openSectionPicker,submitSectionPicker})`,context);
 const click=()=>ui.treeClick({target:{closest:s=>s==='[data-tree-add-section]'?{dataset:{sectionPage:'home'}}:null}});
 return {context,events,writes,messages,picker,button,ui,click};
}
test('left tree button reveals hidden inspector, clears selected text, scrolls and focuses existing selector without creating section',async()=>{
 const f=fixture();await f.click();
 assert.equal(f.context.visible,true);assert.equal(f.context.sectionId,null);
 assert.equal(f.context.inspectorPane,'content');assert.equal(f.context.selectedDesignTarget,null);assert.equal(f.context.templateEntries.length,0);
 assert.deepEqual(f.events,['commit','flush','show','render','preview',['scroll','center'],['focus',true]]);
 assert.equal(f.writes.length,0);
});
test('visible inspector still focuses picker on repeated click; normal add invokes one existing section:add command',async()=>{
 const f=fixture();f.context.visible=true;await f.click();await f.click();
 assert.equal(f.events.filter(e=>Array.isArray(e)&&e[0]==='focus').length,2);
 await f.ui.submitClick(f.button);
 assert.deepEqual(f.writes,[{action:'section:add',pageId:'home',type:'divider'}]);assert.equal(f.context.sectionId,'divider-1');assert.equal(f.button.disabled,false);
});
test('missing picker is reported instead of silent no-op; no implicit section creation',async()=>{
 const f=fixture({missing:true});await f.click();assert.equal(f.context.visible,true);assert.equal(f.messages.length,1);assert.equal(f.messages[0].error,true);assert.equal(f.writes.length,0);
});
test('failed pending edit, stale page or project prevent navigation changes and writes',async()=>{
 const a=fixture({commit:false});await a.click();assert.equal(a.context.visible,false);assert.equal(a.context.sectionId,'home-furniture');
 const b=fixture();b.context.flushInline=async()=>{b.context.pageId='services';return true;};await b.click();assert.equal(b.context.visible,false);
 const c=fixture();c.context.flushInline=async()=>{c.context.current={root:'other'};return true;};await c.click();assert.equal(c.context.visible,false);
});
test('rapid double click submits only one change; permission and failed flush stop writes',async()=>{
 const f=fixture();await f.click();let release;f.context.change=async command=>{f.writes.push(JSON.parse(JSON.stringify(command)));await new Promise(r=>release=r);return true;};
 const pending=f.ui.submitClick(f.button);await new Promise(r=>setImmediate(r));await f.ui.submitClick(f.button);
 assert.equal(f.writes.length,1);assert.equal(f.button.disabled,true);release();await pending;assert.equal(f.button.disabled,false);
 const g=fixture({editing:false});await g.click();await g.ui.submitClick(g.button);assert.equal(g.writes.length,0);
 const h=fixture();await h.click();h.context.flushInline=async()=>false;await h.ui.submitClick(h.button);assert.equal(h.writes.length,0);
});
test('selector preserves normal section list; divider availability remains opt-in; all new messages are in app language registry',()=>{
 assert.match(source,/data-tree-add-section data-section-page=/);
 assert.match(source,/home\.section-presentation'\)\?\['divider'\]:\[\]/);
 const registry=readFileSync(new URL('../designer/ui/app-i18n.js',import.meta.url),'utf8');
 for(const message of ['Kunne ikke åpne seksjonsvelgeren.','Velg en seksjonstype.'])assert.ok(registry.includes(message));
});
