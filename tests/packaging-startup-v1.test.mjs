import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs/promises';
import {join,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import hook from '../scripts/verify-app-package.cjs';
import config from '../electron-builder.cjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const files=JSON.parse(await fs.readFile(join(root,'build/app-files.json'),'utf8'));
const required='designer/core/analytics-server-automation.mjs';
test('Build preflight rejects the exact v1.0.46 omission from the allowlist',()=>{
 assert.ok(files.includes(required));
 hook.verifySourceInventory(root,files);
 assert.throws(()=>hook.verifySourceInventory(root,files.filter(p=>p!==required)),/unapproved file: designer\/core\/analytics-server-automation\.mjs/);
 assert.throws(()=>hook.verifySourceInventory(root,[...files,'designer/core/nonexistent.mjs']),/missing program file/);
 assert.throws(()=>hook.verifyInventory(['package.json',...files.filter(p=>p!==required)]),/missing program file/);
});
test('Server manager imports in an isolated directory staged from the builder allowlist',async t=>{
 const stage=await fs.mkdtemp(join(tmpdir(),'wset-package-startup-'));
 t.after(()=>fs.rm(stage,{recursive:true,force:true}));
 for(const file of config.files.filter(p=>p==='package.json'||p.startsWith('designer/'))){const dest=join(stage,file);await fs.mkdir(dirname(dest),{recursive:true});await fs.copyFile(join(root,file),dest);}
 const url=pathToFileURL(join(stage,'designer/core/server-manager.mjs')).href;
 const run=()=>spawnSync(process.execPath,['--input-type=module','-e',`await import(${JSON.stringify(url)});`],{cwd:stage,encoding:'utf8',timeout:15000});
 const good=run();assert.equal(good.status,0,good.stderr||String(good.error));
 await fs.unlink(join(stage,required));
 const bad=run();assert.notEqual(bad.status,0);assert.match(bad.stderr,/ERR_MODULE_NOT_FOUND/);assert.match(bad.stderr,/analytics-server-automation\.mjs/);
});

test('SMTP deployment is explicitly approved, packaged and importable; missing or unexpected files still fail closed',async t=>{
 const contact='designer/core/contact-deployment.mjs';
 assert.equal(files.filter(p=>p===contact).length,1);
 assert.ok(config.files.includes(contact));
 hook.verifySourceInventory(root,files);
 assert.throws(()=>hook.verifySourceInventory(root,files.filter(p=>p!==contact)),/unapproved file: designer\/core\/contact-deployment\.mjs/);
 assert.throws(()=>hook.verifyInventory(['package.json',...files.filter(p=>p!==contact)]),/missing program file: designer\/core\/contact-deployment\.mjs/);
 assert.throws(()=>hook.verifyInventory(['package.json',...files,'designer/core/unapproved.mjs']),/unapproved file/);
 const stage=await fs.mkdtemp(join(tmpdir(),'wset-contact-package-'));
 t.after(()=>fs.rm(stage,{recursive:true,force:true}));
 for(const file of config.files.filter(p=>p==='package.json'||p.startsWith('designer/'))){const dest=join(stage,file);await fs.mkdir(dirname(dest),{recursive:true});await fs.copyFile(join(root,file),dest);}
 const url=pathToFileURL(join(stage,contact)).href;
 const result=spawnSync(process.execPath,['--input-type=module','-e',`await import(${JSON.stringify(url)});`],{cwd:stage,encoding:'utf8',timeout:15000});
 assert.equal(result.status,0,result.stderr||String(result.error));
});

test('SEO publication engine is explicitly approved, packaged and loadable from staged files',async t=>{
 const seo='designer/core/universal-search-publication.mjs';
 assert.equal(files.filter(p=>p===seo).length,1);
 assert.ok(config.files.includes(seo));
 hook.verifySourceInventory(root,files);
 assert.throws(()=>hook.verifySourceInventory(root,files.filter(p=>p!==seo)),/unapproved file: designer\/core\/universal-search-publication\.mjs/);
 assert.throws(()=>hook.verifyInventory(['package.json',...files.filter(p=>p!==seo)]),/missing program file: designer\/core\/universal-search-publication\.mjs/);
 assert.throws(()=>hook.verifyInventory(['package.json',...files,'designer/core/unapproved.mjs']),/unapproved file/);
 const stage=await fs.mkdtemp(join(tmpdir(),'wset-seo-package-'));
 t.after(()=>fs.rm(stage,{recursive:true,force:true}));
 for(const file of config.files.filter(p=>p==='package.json'||p.startsWith('designer/'))){const dest=join(stage,file);await fs.mkdir(dirname(dest),{recursive:true});await fs.copyFile(join(root,file),dest);}
 const url=pathToFileURL(join(stage,'designer/core/universal-runtime-rules.mjs')).href;
 const run=()=>spawnSync(process.execPath,['--input-type=module','-e',`await import(${JSON.stringify(url)});`],{cwd:stage,encoding:'utf8',timeout:15000});
 const good=run();assert.equal(good.status,0,good.stderr||String(good.error));
 await fs.unlink(join(stage,seo));
 const bad=run();assert.notEqual(bad.status,0);assert.match(bad.stderr,/ERR_MODULE_NOT_FOUND/);assert.match(bad.stderr,/universal-search-publication\.mjs/);
});

test('Property Service integration files are explicitly approved and staged; missing or unexpected files fail closed', async t=>{
 const required=['designer/core/property-service-client.mjs','designer/ui/property-service-workspace.js'];
 for(const file of required){
  assert.equal(files.filter(p=>p===file).length,1);
  assert.ok(config.files.includes(file));
  assert.throws(()=>hook.verifySourceInventory(root,files.filter(p=>p!==file)),/unapproved file/);
  assert.throws(()=>hook.verifyInventory(['package.json',...files.filter(p=>p!==file)]),/missing program file/);
 }
 hook.verifySourceInventory(root,files);
 assert.throws(()=>hook.verifyInventory(['package.json',...files,'designer/core/unapproved.mjs']),/unapproved file/);
 const stage=await fs.mkdtemp(join(tmpdir(),'wset-property-service-package-'));
 t.after(()=>fs.rm(stage,{recursive:true,force:true}));
 for(const file of config.files.filter(p=>p==='package.json'||p.startsWith('designer/'))){const dest=join(stage,file);await fs.mkdir(dirname(dest),{recursive:true});await fs.copyFile(join(root,file),dest);}
 hook.verifySourceInventory(stage,files);
 const url=pathToFileURL(join(stage,required[0])).href;
 const run=spawnSync(process.execPath,['--input-type=module','-e',`await import(${JSON.stringify(url)});`],{cwd:stage,encoding:'utf8',timeout:15000});
 assert.equal(run.status,0,run.stderr||String(run.error));
 const check=spawnSync(process.execPath,['--check',join(stage,required[1])],{cwd:stage,encoding:'utf8',timeout:15000});
 assert.equal(check.status,0,check.stderr||String(check.error));
});

// Regression: the global KPI renderer must be present in both source and packaged inventory.
test('Global KPI component is explicitly approved and included in the builder file list',()=>{
 const kpi='designer/ui/workspace-kpi.js';
 assert.equal(files.filter(p=>p===kpi).length,1);
 assert.ok(config.files.includes(kpi));
 hook.verifySourceInventory(root,files);
 assert.throws(()=>hook.verifySourceInventory(root,files.filter(p=>p!==kpi)),/unapproved file: designer\/ui\/workspace-kpi\.js/);
 assert.throws(()=>hook.verifyInventory(['package.json',...files.filter(p=>p!==kpi)]),/missing program file: designer\/ui\/workspace-kpi\.js/);
 assert.throws(()=>hook.verifyInventory(['package.json',...files,'designer/ui/unapproved.js']),/unapproved file/);
});

// A valid, pinned service upgrade must be included explicitly, not by allowing
// arbitrary archives. Exercise the same preflight as electron-builder and the
// actual archive loader from a copy staged using its file list.
test('Property Service v0.4.16 and all supported upgrade packages are approved, staged and hash-verified',async t=>{
 const archive='designer/runtime/property-service-upgrade-v0416.tar.gz';
 assert.equal(files.filter(p=>p===archive).length,1);
 assert.ok(config.files.includes(archive));
 hook.verifySourceInventory(root,files);
 assert.throws(()=>hook.verifySourceInventory(root,files.filter(p=>p!==archive)),/unapproved file: designer\/runtime\/property-service-upgrade-v0416\.tar\.gz/);
 const inventory=['package.json',...files];
 hook.verifyInventory(inventory);
 assert.throws(()=>hook.verifyInventory(inventory.filter(p=>p!==archive)),/missing program file: designer\/runtime\/property-service-upgrade-v0416\.tar\.gz/);
 assert.throws(()=>hook.verifyInventory([...inventory,'designer/runtime/property-service-upgrade-unknown.tar.gz']),/unapproved file/);
 const stage=await fs.mkdtemp(join(tmpdir(),'wset-service-upgrade-package-'));
 t.after(()=>fs.rm(stage,{recursive:true,force:true}));
 for(const file of config.files.filter(p=>p==='package.json'||p.startsWith('designer/'))){
  const dest=join(stage,file);await fs.mkdir(dirname(dest),{recursive:true});await fs.copyFile(join(root,file),dest);
 }
 hook.verifySourceInventory(stage,files);
 const lifecycle=await import(pathToFileURL(join(stage,'designer/core/server-lifecycle.mjs')).href);
 assert.equal(lifecycle.targetVersion,'0.4.20');
 for(const from of ['0.4.7','0.4.8','0.4.9','0.4.10','0.4.11','0.4.12','0.4.13','0.4.14','0.4.15']){
  const bytes=await lifecycle.upgradeArchive(from);
  assert.ok(Buffer.isBuffer(bytes)&&bytes.length>0,from);
  assert.equal(bytes.subarray(0,2).toString('hex'),'1f8b',from);
 }
 await fs.unlink(join(stage,archive));
 await assert.rejects(lifecycle.upgradeArchive('0.4.15'),/ENOENT/);
 assert.throws(()=>hook.verifySourceInventory(stage,files),/missing program file/);
 await fs.writeFile(join(stage,archive),Buffer.from('unapproved bytes'));
 await assert.rejects(lifecycle.upgradeArchive('0.4.15'),/Ugyldig kontrollsum/);
});
