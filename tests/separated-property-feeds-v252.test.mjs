import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile, mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {applyPropertyDraftCommand} from './legacy-reference/property-drafts.mjs';
import {assertProviderSettings,saveUrlSource,listUrlSources,listDeletedUrlSources,deleteUrlSource} from './legacy-reference/property-url-feeds.mjs';
const seed={languages:[{code:'no'}]};
test('new own listings must be resale, including direct prepare requests',()=>{
 for(const action of ['property-draft:save','property-draft:prepare'])assert.throws(()=>applyPropertyDraftCommand(seed,{action,data:{category:'New'}}),/kun opprettes som bruktboliger/);
 const s=applyPropertyDraftCommand(seed,{action:'property-draft:save',data:{}}),r=s.propertyDrafts.items[0];assert.equal(r.data.category,'Existing');assert.throws(()=>applyPropertyDraftCommand(s,{action:'property-draft:save',id:r.id,data:{category:'New'}}),/Boligkategori/);
 const old=structuredClone(s);old.propertyDrafts.items[0].data.category='New';const next=applyPropertyDraftCommand(old,{action:'property-draft:save',id:r.id,data:{type:'Villa'}});assert.equal(next.propertyDrafts.items[0].data.category,'New');assert.equal(next.propertyDrafts.items[0].id,r.id);
});
test('fixed provider settings reject arbitrary supplier creation and wrong categories; legacy stays recoverable',()=>{
 for(const [providerPreset,category] of [['RedSP','New'],['HabiHub','New'],['Mediaelx','Existing']]){assert.doesNotThrow(()=>assertProviderSettings({providerPreset,category}));assert.throws(()=>assertProviderSettings({providerPreset,category:category==='New'?'Existing':'New'}),/fast/);assert.throws(()=>assertProviderSettings({providerPreset,category:'all'}),/fast/);}
 assert.throws(()=>assertProviderSettings({name:'Custom',category:'New'}),/leverandørprofil/);
 const legacy={name:'RedSP',category:'all'};assert.doesNotThrow(()=>assertProviderSettings({category:'all',enabled:false},legacy));assert.doesNotThrow(()=>assertProviderSettings({category:'New'},legacy));assert.throws(()=>assertProviderSettings({category:'Existing'},legacy),/fast/);
 assert.doesNotThrow(()=>assertProviderSettings({category:'Existing'},{name:'Existing custom',category:'Existing'}));
});
test('explicit category migration retains source ID, resets readiness and keeps archived category',async()=>{
 const root=await mkdtemp(join(tmpdir(),'w252-'));try{
 const old=await saveUrlSource(root,{name:'RedSP',providerPreset:'RedSP',url:'https://feeds.example.org/test.xml',category:'all',mode:'local'});
 assertProviderSettings({category:'New'},old);const next=await saveUrlSource(root,{...old,category:'New'});assert.equal(next.code,old.code);assert.equal(next.refreshRequired,true);assert.equal(next.category,'New');assert.equal((await listUrlSources(root)).length,1);await deleteUrlSource(root,next.code);const [archived]=await listDeletedUrlSources(root);assert.equal(archived.category,'New');assert.equal(archived.providerPreset,'RedSP');
 }finally{await rm(root,{recursive:true,force:true});}
});
test('both routes use same feed permission and backend enforces source policy on save and apply',async()=>{
 const ui=await readFile(new URL('../designer/ui/app.js',import.meta.url),'utf8'),main=await readFile(new URL('../designer/main.cjs',import.meta.url),'utf8');assert.match(ui,/\['XML & eiendomsfeeder',\['property-feeds','property-feeds-resale'\]\]/);assert.match(ui,/isPropertyFeedPage\(x\[0\]\)\?feature\('feeds.configure'\)/);assert.match(main,/return mod\.saveUnifiedSupplierSettings\(project.root,input,/);const core=await readFile(new URL('./legacy-reference/property-url-feeds.mjs',import.meta.url),'utf8');const save=core.slice(core.indexOf('export async function saveUnifiedSupplierSettings'),core.indexOf('export async function saveUnifiedSupplierSettings')+2400);assert.match(save,/assertProviderSettings\(input,old\)/);assert.ok(save.indexOf('assertProviderSettings(input,old)')<save.indexOf('await saveUrlSource'));assert.match(main,/mod.assertProviderSettings\(input.settings,old\)/);
});
