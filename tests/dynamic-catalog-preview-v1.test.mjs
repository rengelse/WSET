import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {applyFurnitureCommand} from '../designer/core/furniture-catalog.mjs';
import {readProjectTemplate} from '../designer/core/template-contract.mjs';
import {nativeRoot,trustedExecutor} from './helpers/native-test-renderer.mjs';
import {startDesignerPreview,previewDocument} from '../designer/core/preview-server.mjs';
import {withTemplateRenderer} from '../designer/core/renderer-runtime.mjs';
import {catalogueDetailRoute,cataloguePageVisible} from '../designer/core/dynamic-catalog-preview.mjs';

if(!nativeRoot)throw Error('Mangler native MAL-12 testgrunnlag');
const seed=JSON.parse(await readFile(join(nativeRoot,'project/website.json'),'utf8'));
const template=await readProjectTemplate(nativeRoot,{executor:trustedExecutor});
function fixture(){
 let site=structuredClone(seed);
 site.furnitureCatalog={version:1,suppliers:[],packages:[]};site.sitePages.find(p=>p.id==='furniture').enabled=true;
 site=applyFurnitureCommand(site,{action:'furniture:supplier:save',supplier:{name:'Test Studio',email:'secret@supplier.invalid',phone:'+34 999 444 333',status:'active'}});
 const supplierId=site.furnitureCatalog.suppliers[0].id;
 for(const [slug,status] of [['kystlys','published'],['ikke-klar','draft'],['gammel','archived']]){
  site=applyFurnitureCommand(site,{action:'furniture:package:save',package:{slug,supplierId,category:'complete',title:{no:slug==='kystlys'?'Kystlys':slug,en:'Coastal Light'},summary:{no:'Lys stue'},description:{no:'Leveres med møbler'},price:{kind:'from',amount:19990},media:{cover:'/assets/hero.webp',gallery:['/assets/interior.webp']},bedrooms:2,rooms:[{title:{no:'Stue'},items:[{label:{no:'Sofa'},quantity:1}]}],linkedProperties:['N9336']}});
  if(status!=='draft')site=applyFurnitureCommand(site,{action:'furniture:package:status',id:site.furnitureCatalog.packages.at(-1).id,status});
 }
 return site;
}
const preview=(site,locale,page,options)=>withTemplateRenderer(template,()=>previewDocument(site,locale,page,options));

test('Native MAL-12: published packages render as dynamic cards with real price and gallery links',()=>{
 const site=fixture(),doc=preview(site,'no','furniture');
 assert.match(doc,/cbpm-furn-card/);assert.match(doc,/Kystlys/);assert.match(doc,/19\.990 EUR/);
 assert.match(doc,/data-furn-filter="complete"/);assert.match(doc,/furniture-packages\.css/);
 assert.match(doc,/cbpm-furn-hero/);
 assert.doesNotMatch(doc,/ikke-klar|gammel|secret@supplier\.invalid/);
 assert.match(doc,/href="\/no\/mobler-interior\/kystlys\/"/);
});
test('Native MAL-12: dynamic package detail includes included products and tabs but no private supplier contacts',()=>{
 const site=fixture(),doc=preview(site,'no','furniture-kystlys',{catalogueDetail:true});
 assert.match(doc,/Kystlys/);assert.match(doc,/Sofa/);assert.match(doc,/data-furn-tab="contents"/);
 assert.match(doc,/data-furn-main-image/);assert.match(doc,/data-furn-contact/);
 assert.doesNotMatch(doc,/secret@supplier\.invalid|ikke-klar|gammel/);
});
test('Native MAL-12: routes require exact published slug, active locale and enabled furniture page',()=>{
 const site=fixture();
 assert.equal(catalogueDetailRoute(site,'/no/mobler-interior/kystlys/')?.slug,'kystlys');
 for(const url of ['/no/mobler-interior/ikke-klar/','/no/mobler-interior/gammel/','/de/mobler-interior/kystlys/','/no/mobler-interior/kystlys/extra/','/no/other/kystlys/','/no/mobler-interior/%2e%2e/'])assert.equal(catalogueDetailRoute(site,url),null,url);
 site.sitePages.find(p=>p.id==='furniture').enabled=false;
 assert.equal(cataloguePageVisible(site),false);
 assert.equal(catalogueDetailRoute(site,'/no/mobler-interior/kystlys/'),null);
});
test('Native MAL-12: page customization keeps configured WSET text and safe HTML escaping',()=>{
 const site=fixture();site.sitePages.find(p=>p.id==='furniture').sections[0].title.no='Hjem & møbler';
 assert.match(preview(site,'no','furniture'),/Hjem &amp; møbler/);
});
test('Native MAL-12: old projects and other pages remain untouched',()=>{
 const site=structuredClone(seed);site.sitePages.find(p=>p.id==='furniture').enabled=false;assert.equal(cataloguePageVisible(site),false);
 const normal=preview(site,'no','home');assert.match(normal,/<main id="main"(?:\s[^>]*)?>/);assert.doesNotMatch(normal,/furniture-packages\.css/);
});
test('Native MAL-12: local preview serves catalogue, detail and source stylesheet; rejects unpublished detail route',async()=>{
 const site=fixture();let server;
 try{
  server=await startDesignerPreview({getSite:()=>site,getRoot:()=>nativeRoot,getTemplate:()=>template});
  const query=async(path,code)=>{const response=await fetch(server.url+path),body=await response.text();assert.equal(response.status,code,path+' '+body.slice(0,100));return body};
  const index=await query('/no/mobler-interior/',200);assert.match(index,/Kystlys/);assert.doesNotMatch(index,/ikke-klar/);
  const detail=await query('/no/mobler-interior/kystlys/',200);assert.match(detail,/Sofa/);
  await query('/no/mobler-interior/ikke-klar/',404);await query('/no/mobler-interior/gammel/',404);
  const css=await query('/furniture-packages.css',200);assert.match(css,/cbpm-furn-card/);
  const js=await query('/furniture-packages.js',200);assert.match(js,/data-furn-tab/);
  const draft=await query('/__designer-preview/no/furniture/',200);assert.match(draft,/Kystlys/);
 }finally{await server?.close();}
});
