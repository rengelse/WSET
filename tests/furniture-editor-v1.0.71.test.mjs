import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {applyFurnitureCommand,validateFurnitureCatalog,publishedFurnitureCatalog} from '../designer/core/furniture-catalog.mjs';

const site=()=>({defaultLanguage:'no',languages:[{code:'no',name:'Norsk'},{code:'en',name:'English'},{code:'es',name:'Español'}],team:[]});
function fixture(){
 let s=applyFurnitureCommand(site(),{action:'furniture:supplier:save',supplier:{id:'supplier-fur',name:'Interiør'} });
 s=applyFurnitureCommand(s,{action:'furniture:package:save',package:{slug:'demo-room-editor',title:{no:'Coastal Essentials',en:'Coastal Essentials'},summary:{no:'To rom'},supplierId:'supplier-fur',category:'complete',bedrooms:2,isDemo:true,price:{kind:'from',amount:12900},media:{cover:'/assets/hero.webp',gallery:[]},rooms:[{title:{no:'Stue',en:'Living room'},items:[{label:{no:'Sofa',en:'Sofa'},quantity:1},{label:{no:'Lampe',en:'Lamp'},quantity:2}]},{title:{no:'Soverom',en:'Bedroom'},items:[{label:{no:'Seng',en:'Bed'},quantity:1}]}]}});
 return s;
}
test('v1.0.71 product table stores optional images/descriptions/prices without disturbing legacy package format',()=>{
 let s=fixture();const saved=s.furnitureCatalog.packages[0],item=saved.rooms[0].items[0];
 assert.ok(item.id);assert.equal(item.description,undefined);
 const edited=structuredClone(saved);
 edited.rooms[0].items[0]={...item,description:{no:'Stor sofa',en:'Large sofa'},image:'/assets/sofa.webp',unitPrice:799.95,quantity:3};
 edited.rooms[0].items.reverse();
 s=applyFurnitureCommand(s,{action:'furniture:package:save',package:edited});
 assert.deepEqual(validateFurnitureCatalog(s),[]);
 const p=s.furnitureCatalog.packages[0];
 assert.equal(p.rooms[0].items[1].id,item.id);
 assert.equal(p.rooms[0].items[1].label.en,'Sofa');
 assert.equal(p.rooms[0].items[1].description.no,'Stor sofa');
 assert.equal(p.rooms[0].items[1].image,'/assets/sofa.webp');
 assert.equal(p.rooms[0].items[1].unitPrice,799.95);
 assert.equal(p.price.amount,12900,'Product unit prices must not recalculate package price');
 s=applyFurnitureCommand(s,{action:'furniture:package:status',id:p.id,status:'published'});
 assert.equal(publishedFurnitureCatalog(s).packages[0].rooms[0].items[1].image,'/assets/sofa.webp');
});
test('v1.0.71 import with omitted item IDs preserves old room and product identity',()=>{
 let s=fixture();const orig=s.furnitureCatalog.packages[0];
 const updating=structuredClone(orig);updating.rooms=updating.rooms.map(r=>({title:r.title,items:r.items.map(i=>({label:i.label,quantity:i.quantity}))}));
 updating.title.no='Ny tittel';
 s=applyFurnitureCommand(s,{action:'furniture:package:save',package:updating});
 const next=s.furnitureCatalog.packages[0];
 assert.equal(next.rooms[0].id,orig.rooms[0].id);
 assert.equal(next.rooms[0].items[0].id,orig.rooms[0].items[0].id);
 assert.equal(next.rooms[1].items[0].id,orig.rooms[1].items[0].id);
});
test('v1.0.71 invalid product photo and unit price rejected',()=>{
 let s=fixture();const p=structuredClone(s.furnitureCatalog.packages[0]);
 p.rooms[0].items[0].image='https://evil.test/photo.jpg';
 assert.throws(()=>applyFurnitureCommand(s,{action:'furniture:package:save',package:p}),/mediebibliotek/);
 p.rooms[0].items[0].image='/assets/sofa.webp';p.rooms[0].items[0].unitPrice=-1;
 assert.throws(()=>applyFurnitureCommand(s,{action:'furniture:package:save',package:p}),/Pris/);
});
test('v1.0.71 furniture editor renders room navigation and editable table, retaining data after switching rooms',async()=>{
 const js=await readFile(new URL('../designer/ui/furniture-workspace.js',import.meta.url),'utf8');
 let html='',currentForm,roomTitle,productLabels,productQuantities;
 const document={};
 const form={
  querySelector(sel){
   if(sel==='[data-fp-room]'){
    const n=Number(/data-fp-room="(\d+)"/.exec(html)?.[1]||0);
    return {dataset:{fpRoom:String(n)},
     querySelector(s){if(s==='[data-room-title]')return {value:roomTitle??(n===0?'Stue':'Soverom')};return null;},
     querySelectorAll(s){if(s!=='[data-fp-product-row]')return [];
      return (productLabels|| (n===0?['Sofa','Lampe']:['Seng'])).map((label,i)=>({querySelector(field){const value=field==='[data-item-label]'?label:field==='[data-item-description]'?'':field==='[data-item-image]'?'':field==='[data-item-price]'?'':field==='[data-item-quantity]'?String((productQuantities||[1,2])[i]||1):'';return {value};}}));
     }};
   }
   return null;
  }
 };
 const host={isConnected:true,
   get innerHTML(){return html;},set innerHTML(v){html=v;},
   querySelector(sel){if(sel==='#fp-editor-form'&&html.includes('id="fp-editor-form"'))return form;return null;},
   onclick:null,onchange:null,oninput:null,onsubmit:null
 };
 class FormDataMock{constructor(){}get(k){return {title:'Coastal Essentials',slug:'demo-room-editor',supplierId:'supplier-fur',category:'complete',priceKind:'from',amount:'12900',bedrooms:'2',sortOrder:'0'}[k]||'';}getAll(){return [];}has(k){return k==='isDemo';}}
 const window={confirm:()=>true,wsetConfirm:null};
 runInNewContext(js,{window,document,FormData:FormDataMock,structuredClone,console,Intl,Set,Map,Number,String,Object,Array,Promise}, {filename:'furniture-workspace.js'});
 const ctx={project:{root:'/tmp/test',previewBase:'http://localhost:10000',site:fixture()},toast:()=>{},api:{mediaList:async()=>[]},change:async (command)=>{ctx.project.site=applyFurnitureCommand(ctx.project.site,command);return true;}};
 window.wsetFurnitureWorkspace.mount(host,ctx);
 const id=ctx.project.site.furnitureCatalog.packages[0].id;
 const originalItemId=ctx.project.site.furnitureCatalog.packages[0].rooms[0].items[0].id;
 const fire=async (dataset,type='[data-fp-action]')=>{
  host.onclick({target:{closest:(selector)=>selector===type?{dataset}:null}});
  await new Promise(resolve=>setImmediate(resolve));
 };
 await fire({fpAction:'edit-package',id});
 assert.match(html,/Rediger møbelpakke/);assert.match(html,/fp-package-summary/);
 host.onclick({target:{closest:(selector)=>selector==='[data-fp-tab]'?{dataset:{fpTab:'contents'}}:null}});
 assert.match(html,/fp-content-layout/);assert.match(html,/fp-product-table/);assert.match(html,/data-item-quantity/);
 assert.ok(!html.includes('data-room-items'), 'Old raw list textarea must be removed');
 roomTitle='Stue';productLabels=['Sofa med sjeselong','Lampe'];productQuantities=[3,2];
 host.onclick({target:{closest:(selector)=>selector==='[data-fp-room-select]'?{dataset:{fpRoomSelect:'1'}}:null}});
 assert.match(html,/<h3>Produkter<\/h3>/);assert.match(html,/data-fp-room="1"/);assert.match(html,/data-item-label[^>]*value="Seng"/);
 roomTitle=undefined;productLabels=undefined;productQuantities=undefined;
 host.onclick({target:{closest:(selector)=>selector==='[data-fp-room-select]'?{dataset:{fpRoomSelect:'0'}}:null}});
 assert.match(html,/Sofa med sjeselong/);
 // Mimic browser input values after DOM re-render.
 productLabels=['Sofa med sjeselong','Lampe'];productQuantities=[3,2];
 host.onsubmit({target:{id:'fp-editor-form'},preventDefault(){}});
 await new Promise(resolve=>setImmediate(resolve));
 const saved=ctx.project.site.furnitureCatalog.packages[0];
 assert.equal(saved.rooms[0].items[0].label.no,'Sofa med sjeselong');
 assert.equal(saved.rooms[0].items[0].label.en,'Sofa','Other language remains unchanged');
 assert.equal(saved.rooms[0].items[0].quantity,3);
 assert.equal(saved.rooms[0].items[0].id,originalItemId,'Product identity is retained');
});
