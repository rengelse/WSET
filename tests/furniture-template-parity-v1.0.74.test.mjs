import test from 'node:test';
import assert from 'node:assert/strict';
import {organizeEntityPublication} from '../designer/core/entity-media-publication.mjs';
import {activeRenderer} from '../designer/core/renderer-runtime.mjs';
import {nativeTest} from './helpers/native-test-renderer.mjs';
const renderFurnitureMain=(...args)=>activeRenderer().renderFurnitureMain(...args);
const image=Buffer.from('image');
const info={id:'supplier-1',status:'active',name:'Example Supplier'};
const pack=(id,slug,linkedProperties=[])=>({id,slug,supplierId:info.id,status:'published',title:{no:slug},summary:{no:'Pakken inneholder et bord'},media:{cover:'/assets/shared.webp',gallery:[]},price:{currency:'EUR',kind:'fixed',amount:1000},category:'complete',rooms:[{id:'living-room',title:{no:'Stue'},items:[{id:'item-1',label:{no:'Sofa'},quantity:2,description:{no:'Komfortabel'},image:'/assets/shared.webp',unitPrice:200}]}],linkedProperties});
const base=packages=>({defaultLanguage:'no',languages:[{code:'no',enabled:true}],sitePages:[{id:'furniture',enabled:true,slug:'mobler-interior',sections:[]}],furnitureCatalog:{version:1,suppliers:[info],packages}});
const manifest=()=>({files:{}});
test('Designer renders the current package/room/product fields and listing preview',nativeTest(()=>{
 const site=base([pack('package-one','package-one')]);
 for(const page of ['furniture','furniture-package-one']){
  const preview=renderFurnitureMain(site,'no',page);
  if(page!=='furniture'){
   assert.match(preview.html,/cbpm-furn-product-photo/);
   assert.match(preview.html,/Komfortabel/);
   assert.match(preview.html,/Enhetspris/);
  }else assert.match(preview.html,/cbpm-furn-card-included/);
 }
}));
test('Shared images are copied per package, detail routes rewritten, catalogue alias retained',()=>{
 const site=base([pack('package-one','package-one'),pack('package-two','package-two')]);
 const pub=new Map([
  ['assets/images/shared.webp',image],
  ['no/mobler-interior/index.html',Buffer.from('<img src="/assets/images/shared.webp">')],
  ['no/mobler-interior/package-one/index.html',Buffer.from('<img src="/assets/images/shared.webp">')],
  ['no/mobler-interior/package-two/index.html',Buffer.from('<img src="/assets/images/shared.webp">')],
 ]);
 const result=organizeEntityPublication({pub,manifest:manifest(),site});
 assert.ok(result.changed);
 assert.ok(pub.has('assets/images/shared.webp'));
 assert.ok(pub.has('assets/furniture/package-one/images/shared.webp'));
 assert.ok(pub.has('assets/furniture/package-two/images/shared.webp'));
 assert.match(pub.get('no/mobler-interior/package-one/index.html').toString(),/assets\/furniture\/package-one\/images\/shared.webp/);
 assert.match(pub.get('no/mobler-interior/package-two/index.html').toString(),/assets\/furniture\/package-two\/images\/shared.webp/);
 assert.match(pub.get('no/mobler-interior/index.html').toString(),/assets\/images\/shared.webp/);
});
test('Property-linked furniture retains legacy image alias for encoded PHP config',()=>{
 const site=base([pack('package-one','package-one',['PROPERTY-188'])]);
 const legacy='/assets/images/shared.webp';
 const pub=new Map([
  ['assets/images/shared.webp',image],
  ['api/property/public-config.php',Buffer.from(`<?php $data='${Buffer.from(JSON.stringify({picture:legacy})).toString('base64')}'; ?>`)],
  ['no/mobler-interior/package-one/index.html',Buffer.from(`<img src="${legacy}">`)]
 ]);
 const result=organizeEntityPublication({pub,manifest:manifest(),site});
 assert.equal(result.relocated,0);
 assert.ok(pub.has('assets/images/shared.webp'));
 assert.match(pub.get('no/mobler-interior/package-one/index.html').toString(),/assets\/furniture\/package-one\/images\/shared.webp/);
});
test('Custom furniture slug uses own structured product asset paths',()=>{
 const site=base([pack('package-one','package-one')]);site.sitePages[0].slug='innredning';
 const pub=new Map([['assets/images/shared.webp',image],['no/innredning/package-one/index.html',Buffer.from('<img src="/assets/images/shared.webp">')]]);
 const output=organizeEntityPublication({pub,manifest:manifest(),site});
 assert.equal(output.relocated,1);
 assert.match(pub.get('no/innredning/package-one/index.html').toString(),/assets\/furniture\/package-one\/images\/shared.webp/);
});

test('Designer navigation includes enabled furniture shell even before package transfer',async()=>{
 const {activePages}=await import('../designer/engines/cbpm-astro-v1/lib/site-project.mjs');
 const site=base([]);
 assert.equal(activePages(site).some(p=>p.id==='furniture'),true);
 site.furnitureCatalog.packages.push(pack('package-one','package-one'));
 assert.equal(activePages(site).some(p=>p.id==='furniture'),true);
});
