import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,writeFile,rm,symlink} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createFolderTemplateLibrary} from '../designer/core/folder-template-library.mjs';
import {readDesignerProject} from '../designer/core/project-storage.mjs';
import {isTemplateApiRuntime} from '../designer/core/template-switching.mjs';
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
test('API inventory is empty when no dynamic API is referenced',async t=>{const root=await temp(t);await mkdir(join(root,'public'));await writeFile(join(root,'public/site.js'),'// legacy');assert.deepEqual(await requiredTemplateApiPaths(root),[]);});
