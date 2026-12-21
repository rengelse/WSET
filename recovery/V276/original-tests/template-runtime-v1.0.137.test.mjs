import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,writeFile,rm,symlink} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createFolderTemplateLibrary} from '../designer/core/folder-template-library.mjs';
import {readDesignerProject} from '../designer/core/project-storage.mjs';
import {prepareTemplateSwitch,commitTemplateSwitch,restoreMissingTemplateRuntime,isTemplateApiRuntime,inventory} from '../designer/core/template-switching.mjs';
import {requiredTemplateApiPaths,verifyTemplateApiPublication} from '../designer/core/website-generator.mjs';
import {sandboxAvailable} from '../designer/core/template-renderer-sandbox.mjs';
import {rentalPreviewResponse} from '../designer/core/preview-server.mjs';
import {readSafeProjectZipEntries} from '../designer/core/project-archive.mjs';
import {spawnSync} from 'node:child_process';
const oldZip=process.env.WSET_TEST_RENTAL_OLD_TEMPLATE, newZip=process.env.WSET_TEST_RENTAL_NEW_TEMPLATE;
const endpoint='public/api/rentals/catalogue.php', deployed=endpoint.slice(7);
const demoZip=process.env.WSET_TEST_RENTAL_DEMO_ZIP;
const bytes=Buffer.from('<?php echo "ok";');
async function temp(t){const root=await mkdtemp(join(tmpdir(),'wset-runtime-test-'));t.after(()=>rm(root,{recursive:true,force:true}));return root;}
test('Runtime ownership excludes private paths and public data',()=>{
 for(const p of [endpoint,'public/api/example.php','public/api/nested/lib.inc','public/api/a.js'])assert.equal(isTemplateApiRuntime(p),true);
 for(const p of ['project/property-feeds/Rentals/rentals.json','public/api/customer.json','public/assets/image.webp','server/config.php'])assert.equal(isTemplateApiRuntime(p),false);
});
test('Source and final public archive checks catch missing and empty API endpoints',async t=>{
 const root=await temp(t);await mkdir(join(root,'public'),{recursive:true});await writeFile(join(root,'public/site.js'),`fetch('/${deployed}')`);
 await assert.rejects(requiredTemplateApiPaths(root),/mangler public\/api\/rentals/);
 await mkdir(join(root,'public/api/rentals'),{recursive:true});await writeFile(join(root,endpoint),Buffer.alloc(0));await assert.rejects(requiredTemplateApiPaths(root),/Tom API-fil/);
 await writeFile(join(root,endpoint),bytes);const paths=await requiredTemplateApiPaths(root);assert.deepEqual(paths,[deployed]);assert.throws(()=>verifyTemplateApiPublication(new Map(),paths),/mangler malens API-fil/);assert.throws(()=>verifyTemplateApiPublication(new Map([[deployed,Buffer.alloc(0)]]),paths),/mangler/);verifyTemplateApiPublication(new Map([[deployed,bytes]]),paths);
});
test('Legacy templates without dynamic API remain supported',async t=>{const root=await temp(t);await mkdir(join(root,'public'));await writeFile(join(root,'public/site.js'),'// legacy');assert.deepEqual(await requiredTemplateApiPaths(root),[]);});
async function actual(t){const base=await temp(t);const templates=join(base,'templates');await mkdir(templates);const library=createFolderTemplateLibrary({getRoot:()=>templates,scratchRoot:join(base,'scratch')});const old=(await library.import(oldZip)).entry,next=(await library.import(newZip)).entry;return {base,library,old,next};}
test('Real MAL-12 .52 to .53 staged upgrade copies API and preserves user content and rental data',{skip:!oldZip||!newZip?'Actual template archives missing':!sandboxAvailable()?'QuickJS sandbox unavailable':false},async t=>{
 const {base,library,old,next}=await actual(t);const {root}=await library.create(old.key,join(base,'projects'));const local=join(root,'project/property-feeds/Rentals');await mkdir(local,{recursive:true});await writeFile(join(local,'rentals.json'),'private catalog');const before=await readFile(join(root,'project/website.json'));
 const source=await readDesignerProject(root);const target=await library.mappingTarget(next.key,next.digest);const staged=await library.stagePreview(next.key,next.digest);t.after(()=>staged.dispose());const plan=await prepareTemplateSwitch({source,target,staged,intent:'update'});assert.ok(plan.added.includes(endpoint));assert.deepEqual(await readFile(join(plan.candidate,endpoint)),await readFile(join(staged.root,endpoint)));assert.deepEqual(await readFile(join(plan.candidate,'project/website.json')),before);
 await commitTemplateSwitch({plan,journal:join(base,'journal.json'),approved:true,checkTarget:()=>library.mappingTarget(next.key,next.digest),verifyBuild:async({candidate})=>assert.deepEqual(await requiredTemplateApiPaths(candidate),[deployed])});
 assert.equal(await readFile(join(root,'project/property-feeds/Rentals/rentals.json'),'utf8'),'private catalog');assert.deepEqual(await readFile(join(root,'project/website.json')),before);assert.equal((await readDesignerProject(root)).template.templateVersion,'1.0.53');assert.deepEqual(await readFile(join(root,endpoint)),await readFile(join(staged.root,endpoint)));
});
test('Already-active .53 repairs only missing API from exact library version; no local content overwritten',{skip:!oldZip||!newZip},async t=>{
 const {base,library,next}=await actual(t);const {root}=await library.create(next.key,join(base,'projects'));const source=await readDesignerProject(root);const original=await readFile(join(root,endpoint));const local=join(root,'project/property-feeds/Rentals');await mkdir(local,{recursive:true});await writeFile(join(local,'rentals.json'),'private catalog');const before=await inventory(root);await rm(join(root,'public/api'),{recursive:true});const repair=()=>restoreMissingTemplateRuntime({root,template:source.template,library});assert.deepEqual(await repair(),[endpoint]);assert.deepEqual(await inventory(root),before);assert.deepEqual(await readFile(join(root,endpoint)),original);assert.deepEqual(await repair(),[]);
 await writeFile(join(root,endpoint),bytes);assert.deepEqual(await repair(),[]);assert.deepEqual(await readFile(join(root,endpoint)),bytes);
 if(process.platform!=='win32'){await rm(join(root,'public/api'),{recursive:true});await symlink(local,join(root,'public/api'));await assert.rejects(repair(),/Utrygg/);assert.equal(await readFile(join(local,'rentals.json'),'utf8'),'private catalog');}
});

test('Restored endpoint serves the actual six-property demo in Preview and PHP deployment layout',{skip:!oldZip||!newZip||!demoZip?'Actual template or demo archive missing':false},async t=>{
 const {base,library,next}=await actual(t);const {root}=await library.create(next.key,join(base,'projects'));const source=await readDesignerProject(root);await rm(join(root,'public/api'),{recursive:true});
 assert.equal((await rentalPreviewResponse(root,source.site,new URLSearchParams())).status,404);
 await restoreMissingTemplateRuntime({root,template:source.template,library});
 const prefix='storage/imports/Property/Rentals/';const files=readSafeProjectZipEntries(await readFile(demoZip),{deployment:true}).filter(f=>f.name.startsWith(prefix)&&!f.name.endsWith('/'));
 const local=join(root,'project/property-feeds/Rentals');for(const f of files){const path=join(local,f.name.slice(prefix.length));await mkdir(join(path,'..'),{recursive:true});await writeFile(path,f.bytes);}
 const preview=await rentalPreviewResponse(root,source.site,new URLSearchParams());assert.equal(preview.status,200);const data=JSON.parse(preview.bytes);assert.equal(data.rentals.length,6);
 const img=await rentalPreviewResponse(root,source.site,new URLSearchParams({image:data.rentals[0].media.cover}));assert.equal(img.status,200);assert.ok(img.bytes.length>100);
 if(spawnSync('php',['-v']).status!==0){t.diagnostic('PHP unavailable; preview test only');return;}
 const host=join(base,'host'),path=join(host,'www',deployed);await mkdir(join(path,'..'),{recursive:true});await writeFile(path,await readFile(join(root,endpoint)));
 for(const f of files){const dst=join(host,f.name);await mkdir(join(dst,'..'),{recursive:true});await writeFile(dst,f.bytes);}
 const response=spawnSync('php',['-r',`$_SERVER['REQUEST_METHOD']='GET'; require ${JSON.stringify(path)};`],{encoding:'utf8'});assert.equal(response.status,0,response.stderr);assert.deepEqual(JSON.parse(response.stdout),data);
});
