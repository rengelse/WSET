import test from 'node:test';
import assert from 'node:assert/strict';
import {assertWebsiteImportLayout,normalizeImportDirectories,WEBSITE_PRIVATE_IMPORT_DIRS} from '../designer/core/import-storage-layout.mjs';
import {verifyManualZips} from '../designer/core/website-generator.mjs';
import {writeZip} from '../designer/core/project-archive.mjs';
const B=s=>Buffer.from(s);
const privateLayout=()=>normalizeImportDirectories(new Map([['app/properties/cbpm-repository.php',B('<?php ?>')]]));
const publicFiles=()=>new Map([['index.html',B('<html></html>')],['assets/css/styles.css',B('body{}')],['assets/js/site.js',B('x')],['assets/images/hero.webp',B('image')]]);
const zip=map=>writeZip([...map].map(([name,bytes])=>({name,bytes})),{privateFiles:true});
const zipPublic=map=>writeZip([...map].map(([name,bytes])=>({name,bytes})));
const site={sitePages:[{id:'properties',enabled:false}],smartAssistant:{enabled:false}};
test('v1.0.85 fresh empty website has the same canonical private folder contract at every publication boundary',()=>{
 const priv=privateLayout();
 for(const dir of WEBSITE_PRIVATE_IMPORT_DIRS){assert.equal(priv.get(dir)?.length,0);}
 assert.equal(assertWebsiteImportLayout(priv),true);
 assert.doesNotThrow(()=>verifyManualZips(zipPublic(publicFiles()),zip(priv),site));
});
test('v1.0.85 private archive rejects missing or populated required directories before publication',()=>{
 for(const dir of WEBSITE_PRIVATE_IMPORT_DIRS){
  const missing=privateLayout();missing.delete(dir);assert.throws(()=>assertWebsiteImportLayout(missing),/Privat arkiv mangler/);
  const nonempty=privateLayout();nonempty.set(dir,B('wrong'));assert.throws(()=>assertWebsiteImportLayout(nonempty),/Ugyldig katalogoppføring/);
 }
});
test('v1.0.85 old flat import paths cannot leak into website ZIP',()=>{
 for(const dir of ['New/','Existing/','Furniture/']){
  const priv=privateLayout();priv.set('storage/imports/'+dir+'unwanted.xml',B('old'));
  assert.throws(()=>assertWebsiteImportLayout(priv),/Utdatert importbane/);
 }
});
test('v1.0.85 website ZIP rejects separately published furniture images, package JSON and catalogue',()=>{
 for(const tail of ['wset-furniture-catalog.json','packages/pack-1/package.json','packages/pack-1/images/photo.webp']){
  const priv=privateLayout();priv.set('storage/imports/Interior/Furniture/'+tail,B('data'));
  assert.throws(()=>verifyManualZips(zipPublic(publicFiles()),zip(priv),site),/Møbeldata skal publiseres separat/);
 }
});
