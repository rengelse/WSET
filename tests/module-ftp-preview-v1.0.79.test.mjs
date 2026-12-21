import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const root=new URL('../',import.meta.url);
const text=async file=>readFile(new URL(file,root),'utf8');
test('v1.0.79 furniture actions open read-only FTP file inventory, not instant publication',async()=>{
 const app=await text('designer/ui/app.js');
 assert.match(app,/if\(kind==='Furniture'\)\{/);
 assert.match(app,/await api\.publicationPreview\(kind,selectedIds\)/);
 assert.match(app,/showPublicationPreview\(root,prepared\)/);
 assert.match(app,/await chooseArea\('server'\);return/);
});
test('v1.0.79 inventory exposes only approved private files, never website Publish tree',async()=>{
 const main=await text('designer/main.cjs');
 assert.match(main,/handleAuthorized\('wset:publication:preview'/);
 assert.match(main,/furniturePlan\(\{result,accountRoot:'\/wset-preview'/);
 assert.doesNotMatch(main,/propertyPlan\(/);assert.match(main,/if\(kind!=='Furniture'\)throw Error/);
 assert.match(main,/plan\.rows\.filter\(r=>r\.type==='file'\)/);
 assert.match(main,/prefix='storage\/imports\/Interior\/Furniture\/'/);
 assert.doesNotMatch(main.slice(main.indexOf("handleAuthorized('wset:publication:preview'"),main.indexOf("handleAuthorized('wset:publication:start'")),/startPublication\(/);
});
test('v1.0.79 FTP frontend shows virtual scoped inventory and only starts managed publication on explicit click',async()=>{
 const ui=await text('designer/ui/server-workspace.js');
 assert.match(ui,/pane\.querySelector\('input'\)\.readOnly=true/);
 assert.match(ui,/preparedEntries\(v\.files,nav\.path\)/);
 assert.match(ui,/data-fm="publish-prepared"/);
 assert.match(ui,/await api\.publicationStart\(\{kind:v\.kind/);
 assert.match(ui,/if\(m\.prepared\)\{const v=m\.prepared,nav=preparedNavigation\(v,'remote'\)/);
 assert.match(ui,/data-fm="clear-prepared"/);
 assert.match(ui,/replaceSupplier:false/);assert.doesNotMatch(ui,/fm-replace-supplier/);
});
test('v1.0.79 managed publishing rejects changes between preview and upload',async()=>{
 const main=await text('designer/main.cjs');
 assert.match(main,/publicationFingerprint\(result\.entries\)/);
 assert.match(main,/if\(input\.previewFingerprint&&input\.previewFingerprint!==publicationFingerprint\(result\.entries\)\)/g);
 assert.match(main,/serverManager\.startPublication\(plan,input\.profileId/);
});
