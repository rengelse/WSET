import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {propertyTextSelection} from '../designer/engines/cbpm-astro-v1/lib/property-model.mjs';
import {nativePreviewRow} from '../designer/core/native-workspace.mjs';
import {homepagePreview,enableHomepagePreviewScript} from '../designer/core/preview-homepage.mjs';
import {propertyModulePreview} from '../designer/core/renderer-runtime.mjs';
import {nativeRoot,nativeTest} from './helpers/native-test-renderer.mjs';
const origin='https://cbpms.alwaysdata.net';
const row={property_id:'1',category:'Existing',lifecycle:'available',visible:1,reference:'REF1',price:'250000',currency:'EUR',updated_at:'2026-12-14',fields:{listing:{type:'Apartment',town:'Rojales',province:'Alicante',country:'Spain'},title:{pl:'Polski tytuł',no:'Norsk tittel',en:'English title','en-GB':'British title'},descriptions:{no:'Norsk beskrivelse',en:'English description','en-GB':'British description'},feature_text:{pl:'Taras','en-GB':'British terrace'},features_text:'Terrace',private_note:'PRIVATE-TEST'}};
const site=()=>{const s=JSON.parse(readFileSync(join(nativeRoot,'project/website.json'),'utf8'));s.languages.push({code:'pl',enabled:true,name:'Polski'},{code:'en-GB',enabled:true,name:'English UK'});s.sitePages.find(p=>p.id==='properties').enabled=true;return s;};
test('WP06 actual native register projection retains manual language strings including configured locale tags, never private fields',()=>{
 const before=structuredClone(row),p=nativePreviewRow(row,origin);
 assert.equal(p.feature_text['en-GB'],'British terrace');assert.equal(p.descriptions['en-GB'].title,'British title');assert.equal(p.descriptions.pl.title,'Polski tytuł');
 assert.equal(propertyTextSelection(p.descriptions,'pl','no').title,'Polski tytuł');assert.equal(propertyTextSelection(p.descriptions,'pl','no').descriptionLocale,'en');
 assert.doesNotMatch(JSON.stringify(p),/PRIVATE-TEST/);assert.deepEqual(row,before);
});
test('WP06 native WSET homepage and detail agree about a saved title and body on language change',nativeTest(async()=>{
 const s=site(),p=nativePreviewRow(row,origin);
 for(const [lang,title,body,highlight] of [['pl','Polski tytuł','English description','Taras'],['en-GB','British title','British description','British terrace']]){
  const home=homepagePreview(s,[p],new URLSearchParams({locale:lang}));assert.equal(home.items[0].title,title);
  assert.ok(home.items[0].detail.startsWith('/'+lang+'/'));
  const html=propertyModulePreview(s,lang,'properties',{source:'server',listings:[p],detailId:String(p.id)});
  for(const value of [title,body,highlight])assert.ok(html.includes(value),value);
 }
 assert.equal(homepagePreview(s,[p],new URLSearchParams({locale:'fr-FR'})),null);
}));
test('WP06 homepage preview adapts only the current native script guard and preserves the enabled-language route grammar',()=>{
 const script=readFileSync(join(nativeRoot,'public/site.js'),'utf8'),adapted=enableHomepagePreviewScript(script);
 assert.ok(script.includes('if(editor||!/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(locale))continue;'));
 assert.ok(adapted.includes('if(!/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(locale))continue;'));
 assert.ok(!adapted.includes('if(editor||!/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(locale))continue;'));
});
