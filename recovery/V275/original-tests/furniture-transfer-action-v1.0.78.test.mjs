import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname,resolve} from 'node:path';
import {furniturePlan} from '../designer/core/server-publication.mjs';
const base=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const content=p=>readFileSync(resolve(base,p),'utf8');

test('Møbelpakker uses the same Overfør til server action style as Eiendommer',()=>{
 const furniture=content('designer/ui/furniture-workspace.js');
 const property=content('designer/ui/property-manager.js');
 assert.match(furniture,/data-fp-action="publish-furniture">↑ Overfør til server<\/button>/);
 assert.match(property,/data-local-publish[^>]*>↑ Overfør til server<\/button>/);
 assert.match(furniture,/if\(a==='publish-furniture'\).*state\.publishPicker=true/);
});

test('Existing furniture transfer action opens shared publication workflow, without a new FTP component',()=>{
 const app=content('designer/ui/app.js');
 const backend=content('designer/main.cjs');
 assert.match(app,/publishFurniture:ids=>openPublication\('Furniture',ids\)/);
 assert.match(app,/kind==='Furniture'\?'Overfør møbelpakker til server'/);
 assert.match(app,/api\.publicationStart\(\{kind:publicationKind/);
 assert.match(backend,/if\(kind==='Furniture'\)/);
 assert.match(backend,/plan=furniturePlan\(\{result,accountRoot:input\.accountRoot,webRoot:input\.webRoot\}\)/);
 assert.match(backend,/serverManager\.startPublication\(plan,input\.profileId/);
});

test('Furniture transfer targets private folder only (website export stays separate)',()=>{
 const entry={name:'storage/imports/Interior/Furniture/wset-furniture-catalog.json',bytes:Buffer.from('{"packages":[]}')};
 const plan=furniturePlan({result:{entries:[entry],count:0},accountRoot:'/home/client',webRoot:'www'});
 assert.equal(plan.kind,'Furniture');
 assert.deepEqual(plan.rows.map(x=>x.dest),['/home/client/storage/imports/Interior/Furniture/wset-furniture-catalog.json']);
 assert.ok(plan.rows.every(x=>x.private && !x.dest.startsWith('/home/client/www/')));
});
