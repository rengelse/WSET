import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {applyFurnitureCommand} from '../designer/core/furniture-catalog.mjs';

const siteFixture=()=>{
 let s={defaultLanguage:'no',languages:[{code:'no',name:'Norsk'},{code:'en',name:'English'}],team:[]};
 s=applyFurnitureCommand(s,{action:'furniture:supplier:save',supplier:{id:'supplier-test',name:'Testleverandør'}});
 s=applyFurnitureCommand(s,{action:'furniture:package:save',package:{slug:'stuepakke',title:{no:'Stuepakke',en:'Living package'},summary:{no:'Ferdig pakke'},supplierId:'supplier-test',category:'complete',media:{cover:'/assets/stue.webp',gallery:[]},rooms:[{title:{no:'Stue'},items:[{label:{no:'Sofa'},quantity:1}]}],options:[{text:{no:'Blått stoff',en:'Blue fabric'}}],faq:[{question:{no:'Levert?',en:'Delivered?'},answer:{no:'Etter avtale',en:'By arrangement'}}]}});
 return s;
};
const getWorkspace=async()=>{
 const code=await readFile(new URL('../designer/ui/furniture-workspace.js',import.meta.url),'utf8');
 let html='';const media=[{src:'/assets/stue.webp'}],context={};
 const form={
  querySelector(sel){if(sel==='[data-fp-room]')return null;return null;},
  querySelectorAll(sel){
   if(sel==='[data-fp-option-row]')return [{querySelector(k){return {value:k==='[data-option-label]'?'Blått stoff, oppdatert':''};}}];
   if(sel==='[data-fp-faq-row]')return [{querySelector(k){return {value:k==='[data-faq-question]'?'Leveres den?':'Ja, etter avtale'};}}];
   return [];
  }
 };
 const host={isConnected:true, get innerHTML(){return html;}, set innerHTML(v){html=v;}, querySelector(sel){return sel==='#fp-editor-form'&&html.includes('id="fp-editor-form"')?form:null;}};
 const w={confirm:()=>true,wsetConfirm:null};
 class FormDataMock{get(k){return {title:'Stuepakke',slug:'stuepakke',supplierId:'supplier-test',category:'complete',priceKind:'request',amount:'',bedrooms:'0',sortOrder:'0',deliveryDescription:'Leveres montert'}[k]||'';}getAll(){return [];}has(){return false;}}
 runInNewContext(code,{window:w,FormData:FormDataMock,structuredClone,Intl,Set,Map,Number,String,Object,Array,Promise,console},{filename:'furniture-workspace.js'});
 const ctx={project:{root:'/tmp/layout-test',previewBase:'http://localhost:9999',site:siteFixture()},toast:()=>{},api:{mediaList:async()=>media},change:async c=>{ctx.project.site=applyFurnitureCommand(ctx.project.site,c);return true;}};
 w.wsetFurnitureWorkspace.mount(host,ctx);
 const click=(attr,dataset)=>{host.onclick({target:{closest(sel){return sel===attr?{dataset}:null;}}});};
 return {w,host,ctx,click,get html(){return html;}};
};
test('v1.0.72 furniture register matches property workspace anatomy, with tabbed detail and no metric wall',async()=>{
 const ui=await getWorkspace();
 assert.match(ui.html,/fp-register-head/);
 assert.match(ui.html,/Møbelregister/);
 assert.match(ui.html,/fp-register-tools/);
 assert.match(ui.html,/fp-register-categories/);
 assert.match(ui.html,/fp-detail-tabs/);
 assert.match(ui.html,/Informasjon/);
 assert.doesNotMatch(ui.html,/fp-metrics/);
 assert.doesNotMatch(ui.html,/fp-lower/);
 assert.doesNotMatch(ui.html,/DEMO-pakker vises som vanlige pakker/);
 ui.click('[data-fp-detail]',{fpDetail:'contents'});
 assert.match(ui.html,/Dette følger med/);
 assert.match(ui.html,/Sofa/);
 ui.click('[data-fp-action]',{fpAction:'view-grid'});
 assert.match(ui.html,/fp-register-grid/);
 ui.click('[data-fp-action]',{fpAction:'view-list'});
 assert.match(ui.html,/fp-table/);
});
test('v1.0.72 option and FAQ editors use structured rows and retain imported record identity',async()=>{
 const ui=await getWorkspace();
 const id=ui.ctx.project.site.furnitureCatalog.packages[0].id;
 ui.click('[data-fp-action]',{fpAction:'edit-package',id});
 await new Promise(resolve=>setImmediate(resolve));
 ui.click('[data-fp-tab]',{fpTab:'options'});
 assert.match(ui.html,/data-fp-option-row/);
 assert.match(ui.html,/data-option-label/);
 assert.doesNotMatch(ui.html,/name="options"/);
 ui.click('[data-fp-tab]',{fpTab:'delivery'});
 assert.match(ui.html,/name="deliveryDescription"/);
 ui.click('[data-fp-tab]',{fpTab:'faq'});
 assert.match(ui.html,/data-fp-faq-row/);
 assert.match(ui.html,/data-faq-question/);
 assert.match(ui.html,/data-faq-answer/);
 assert.doesNotMatch(ui.html,/name="faqs"/);
 ui.host.oninput({target:{name:'faqAnswer',closest:sel=>sel==='#fp-editor-form'}});
 const pkg=ui.w.wsetFurnitureWorkspace;
 await pkg.flush();
 const saved=ui.ctx.project.site.furnitureCatalog.packages[0];
 assert.equal(saved.options[0].text.no,'Blått stoff, oppdatert');
 assert.equal(saved.options[0].text.en,'Blue fabric');
 assert.equal(saved.faq[0].question.no,'Leveres den?');
 assert.equal(saved.faq[0].question.en,'Delivered?');
 assert.equal(saved.faq[0].answer.en,'By arrangement');
});
test('v1.0.72 CSS changes are scoped and align with property register',async()=>{
 const css=await readFile(new URL('../designer/ui/furniture-workspace.css',import.meta.url),'utf8');
 for(const marker of ['.fp-register-head','.fp-register-tools','.fp-register-detail','.fp-detail-tabs','.fp-editor-card','.fp-structured-table'])assert.ok(css.includes(marker),marker);
 assert.ok(css.includes('/* v1.0.72'));
});
