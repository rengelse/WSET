import test from 'node:test';
import assert from 'node:assert/strict';
import {applyFurnitureCommand, validateFurnitureCatalog, publishedFurnitureCatalog} from '../designer/core/furniture-catalog.mjs';
import {activeRenderer} from '../designer/core/renderer-runtime.mjs';
import {nativeTest} from './helpers/native-test-renderer.mjs';
const renderFurnitureMain=(...args)=>activeRenderer().renderFurnitureMain(...args);
const site=()=>({defaultLanguage:'no',languages:[{code:'no'},{code:'en'},{code:'es'}],brand:{displayName:'Test',shortName:'Test'},sitePages:[{id:'furniture',slug:'mobler-interior',enabled:true,showInNavigation:true}]});
test('v1.0.69: explicit demo seed creates four published, labeled, localized packages',nativeTest(()=>{
 const s=applyFurnitureCommand(site(),{action:'furniture:demo:seed'});
 assert.equal(s.furnitureCatalog.packages.length,4);
 assert.ok(s.furnitureCatalog.packages.every(p=>p.isDemo&&p.status==='published'&&p.media.cover.startsWith('/assets/')));
 assert.deepEqual(validateFurnitureCatalog(s),[]);
 const projection=publishedFurnitureCatalog(s);
 assert.equal(projection.packages.length,4);assert.ok(projection.packages.every(p=>p.isDemo));
 assert.ok(!('email' in projection.suppliers[0]));
 for(const l of ['no','en','es']){
  const html=renderFurnitureMain(s,l,'furniture').html;
  assert.equal((html.match(/cbpm-furn-demo-badge/g)||[]).length,4);
  assert.match(html,/DEMO/);
  const detail=renderFurnitureMain(s,l,'furniture-demo-coastal-essentials').html;
  assert.match(detail,/cbpm-furn-demo-notice/);assert.match(detail,/DEMO/);
 }
}));
test('v1.0.69: demo seeding is opt-in, non-duplicating and removable',()=>{
 const blank=site();assert.equal(publishedFurnitureCatalog(blank).packages.length,0);
 let s=applyFurnitureCommand(blank,{action:'furniture:demo:seed'});
 assert.throws(()=>applyFurnitureCommand(s,{action:'furniture:demo:seed'}),/allerede/);
 s=applyFurnitureCommand(s,{action:'furniture:demo:remove'});
 assert.equal(s.furnitureCatalog.packages.length,0);assert.equal(s.furnitureCatalog.suppliers.length,0);
});
test('v1.0.69: real suppliers and packages remain unchanged when demos removed',()=>{
 let s=applyFurnitureCommand(site(),{action:'furniture:supplier:save',supplier:{id:'supplier-real',name:'Real supplier'}});
 s=applyFurnitureCommand(s,{action:'furniture:package:save',package:{id:'package-real',slug:'real-pack',supplierId:'supplier-real',category:'complete',title:{no:'Real'},media:{cover:'/assets/interior.webp'},price:{kind:'request'}}});
 s=applyFurnitureCommand(s,{action:'furniture:demo:seed'});
 s=applyFurnitureCommand(s,{action:'furniture:demo:remove'});
 assert.equal(s.furnitureCatalog.packages.length,1);assert.equal(s.furnitureCatalog.packages[0].slug,'real-pack');assert.equal(s.furnitureCatalog.suppliers[0].name,'Real supplier');
});
test('v1.0.69: editor can turn demo into ordinary package with explicit isDemo=false',nativeTest(()=>{
 let s=applyFurnitureCommand(site(),{action:'furniture:demo:seed'});
 const p={...s.furnitureCatalog.packages[0],isDemo:false};
 s=applyFurnitureCommand(s,{action:'furniture:package:save',package:p});
 assert.equal(s.furnitureCatalog.packages[0].isDemo,false);
 assert.match(renderFurnitureMain(s,'no','furniture-demo-coastal-essentials').html,/cbpm-furn-summary/);
 assert.doesNotMatch(renderFurnitureMain(s,'no','furniture-demo-coastal-essentials').html,/cbpm-furn-demo-notice/);
}));
