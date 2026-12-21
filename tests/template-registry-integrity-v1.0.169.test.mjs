import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import * as analytics from '../designer/core/analytics-publication.mjs';
import {approvePublisher} from '../designer/core/universal-module-contract.mjs';
import {approveBackendVersion} from '../designer/core/universal-backend.mjs';
import {inspectModuleZip,moduleReference} from '../designer/core/module-library.mjs';
import {importModule,changeHybridModule} from '../designer/core/module-management.mjs';
import {commitTemplateSwitch,inventory} from '../designer/core/template-switching.mjs';
import {readSafeProjectZipEntries} from '../designer/core/project-archive.mjs';
const main=await fs.readFile(new URL('../designer/main.cjs',import.meta.url),'utf8');
const moduleZip=process.env.WSET_TEST_ANALYTICS_155_ZIP,malZip=process.env.WSET_TEST_MAL61_ZIP;
const site={defaultLanguage:'no',languages:[{code:'no',enabled:true}],sitePages:[{id:'home',slug:'home',enabled:true,sections:[]},{id:'properties',slug:'eiendommer',enabled:true,sections:[]}],websiteAnalytics:{enabled:true,realEstate:true}};
const fingerprint=items=>createHash('sha256').update(JSON.stringify([...items].sort(([a],[b])=>a.localeCompare(b)))).digest('hex');
async function fixture(t){
 const base=await fs.mkdtemp(join(tmpdir(),'w169-'));t.after(()=>fs.rm(base,{recursive:true,force:true}));const libraryRoot=join(base,'Modules');await fs.mkdir(libraryRoot);
 const info=inspectModuleZip(await fs.readFile(moduleZip));await approvePublisher(libraryRoot,info.publisher,info.id);const imported=await importModule({libraryRoot,archive:moduleZip});await approveBackendVersion(libraryRoot,moduleReference(imported),imported.files);await changeHybridModule({libraryRoot,input:{id:imported.id,action:'select',ref:moduleReference(imported)}});
 const root=join(base,'project'),dir=join(base,'.wset-switch-00000000-0000-4000-8000-000000000001'),candidate=join(dir,'candidate'),journal=join(base,'journal.json');await fs.mkdir(root);await fs.mkdir(candidate,{recursive:true});await fs.writeFile(join(root,'site.txt'),'original');await fs.writeFile(join(candidate,'site.txt'),'candidate');const prepared=await inventory(candidate),sourceDigest=fingerprint(await inventory(root));return {base,libraryRoot,root,dir,candidate,journal,plan:{root,dir,candidate,site,sourceDigest,prepared,preparedDigest:fingerprint(prepared),sourceTemplate:{templateVersion:'1.0.60'},targetTemplate:{templateVersion:'1.0.61'},kind:'update'}};
}
// Exercise the actual IPC dispatcher with a stub Electron sender/lifecycle and real trust implementation.
// Only the dynamic import is substituted so this test does not need Electron installed.
function dispatcher(libraryRoot){
 const source=main.slice(main.indexOf('function handleAuthorized('),main.indexOf('function criticalOperation(')).replace("import('./core/analytics-publication.mjs')","loadTrust()");
 const handlers=new Map();const ipcMain={handle:(name,fn)=>handlers.set(name,fn)};
 const register=new Function('ipcMain','authorize','transitions','readOperations','projectArguments','loaded','lifecycle','operations','serverManager','exportRunning','translationWarmRunning','moduleLibrary','loadTrust','translationService',source+'\nreturn handleAuthorized;')(ipcMain,()=>{},new Set(['wset:templates:switch-prepare','wset:templates:switch-commit']),new Set(),a=>a,null,{run:(_,fn)=>fn()},{run:(_,fn)=>fn()},null,false,false,()=>libraryRoot,async()=>analytics,null);
 return (channel,fn)=>{register(channel,fn);return handlers.get(channel)({});};
}
function dryPublication(payload,files){
 const pub=new Map([['no/home/index.html',Buffer.from('<html><head></head><body></body></html>')],['api/property/listing.php',files.get('server/property/runtime/listing.php')],['assets/js/property-search.js',files.get('server/property/runtime/property-search.js')]]),priv=new Map(),manifest={files:{}};
 // Use actual MAL-12 property adapters with a minimal generated page; not an Astro build.
 const result=analytics.applyAnalyticsPublication({pub,priv,manifest,site,payload});assert.ok(result.pages.includes('estate-catalogue'));assert.equal(result.ref.version,'1.5.5');assert.match(pub.get('api/property/listing.php').toString(),/wset-analytics-page/);analytics.assertAnalyticsArchives(pub,priv,{required:true,version:'1.5.5'});return result;
}
test('Actual signed Analytics 1.5.5 stays trusted throughout both template IPC operations and dry publication with MAL-12 .61 adapters',{skip:!moduleZip||!malZip},async t=>{
 const f=await fixture(t),files=new Map(readSafeProjectZipEntries(await fs.readFile(malZip)).map(x=>[x.name,x.bytes]));const dispatch=dispatcher(f.libraryRoot);
 const payload=await analytics.resolveAnalyticsPayload(f.libraryRoot,site);assert.throws(()=>analytics.assertApprovedPayload(payload),/godkjent modulversjon/); // Reproduces v168 failure.
 await dispatch('wset:templates:switch-prepare',async()=>{const p=await analytics.resolveAnalyticsPayload(f.libraryRoot,site);analytics.assertApprovedPayload(p);});
 let selected;const events=[];await dispatch('wset:templates:switch-commit',()=>commitTemplateSwitch({plan:f.plan,journal:f.journal,approved:true,checkTarget:async()=>{},preflight:async()=>{selected=await analytics.resolveAnalyticsPayload(f.libraryRoot,site);},verifyBuild:async()=>{dryPublication(selected,files);},onProgress:x=>events.push(x)}));
 assert.equal(events.at(-1).stage,'activate');assert.equal(await fs.readFile(join(f.root,'site.txt'),'utf8'),'candidate');assert.equal(await fs.readFile(join(f.dir,'original','site.txt'),'utf8'),'original');
});
test('Revoked module approval fails at inspection before copying, npm/build or activation; original unchanged',{skip:!moduleZip},async t=>{
 const f=await fixture(t),dispatch=dispatcher(f.libraryRoot),before=await inventory(f.root),events=[];
 await dispatch('wset:templates:switch-prepare',async()=>analytics.resolveAnalyticsPayload(f.libraryRoot,site));await fs.rm(join(f.libraryRoot,'.backend-approvals'),{recursive:true,force:true});
 await assert.rejects(dispatch('wset:templates:switch-commit',()=>commitTemplateSwitch({plan:f.plan,journal:f.journal,approved:true,checkTarget:async()=>{},preflight:()=>analytics.resolveAnalyticsPayload(f.libraryRoot,site),verifyBuild:async()=>assert.fail('build must not start'),onProgress:x=>events.push(x)})),/godkjenning|godkjent/);
 assert.deepEqual(events,[{stage:'inspect'}]);assert.deepEqual(await inventory(f.root),before);await assert.rejects(fs.stat(join(f.dir,'build')),{code:'ENOENT'});
});
test('Main verifies modules during prepare and re-resolves before dependency install; trust is not bypassed',()=>{
 const prepare=main.slice(main.indexOf("handleAuthorized('wset:templates:switch-prepare'"),main.indexOf("handleAuthorized('wset:templates:switch-cancel'"));assert.match(prepare,/await switchModulePayloads\(switchPlan\)/);
 const commit=main.slice(main.indexOf("handleAuthorized('wset:templates:switch-commit'"),main.indexOf("handleAuthorized('wset:templates:backups'"));assert.match(commit,/preflight:async plan=>\{payloads=await switchModulePayloads\(plan\);\}/);assert.match(commit,/generateWebsite\(\{[^\n]+\.\.\.payloads/);assert.ok(commit.indexOf('preflight:')<commit.indexOf('installProjectDependencies'));
});

import {projectDataCompatibilityRows} from '../designer/core/template-compatibility.mjs';
test('Known core project fields are preserved; unknown fields still require review',()=>{const value={furnitureCatalog:{packages:[{id:'one'}]},editorPageGroups:{home:'group'},websiteAnalytics:{enabled:true,realEstate:true},futureFeature:{custom:'keep'}};const before=structuredClone(value);const rows=projectDataCompatibilityRows(value);for(const id of ['furnitureCatalog','editorPageGroups','websiteAnalytics'])assert.equal(rows.find(r=>r.id===id).status,'preserve');assert.equal(rows.find(r=>r.id==='futureFeature').status,'review');assert.deepEqual(value,before);});
