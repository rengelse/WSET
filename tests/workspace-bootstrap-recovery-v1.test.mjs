import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {openUnifiedWorkspace,unifiedPaths} from '../designer/core/unified-workspace.mjs';

async function fixture(t){
 const base=await fs.mkdtemp(join(tmpdir(),'wset-workspace-recovery-'));
 t.after(()=>fs.rm(base,{recursive:true,force:true}));
 return {base,dataRoot:join(base,'AppData'),defaultRoot:join(base,'Documents','WSET'),recentFile:join(base,'AppData','recent.json')};
}
const read=p=>fs.readFile(p,'utf8');
const marker=root=>join(root,'Settings','workspace.json');
const pointer=opts=>join(opts.dataRoot,'wset-workspace-location.json');
const launch=opts=>openUnifiedWorkspace(opts);

test('A workspace deleted after a successful launch is recreated with its complete folder structure',async t=>{
 const opts=await fixture(t);await fs.mkdir(dirname(opts.defaultRoot),{recursive:true});
 const first=await launch(opts);const previous=JSON.parse(await read(marker(first.root)));
 await fs.mkdir(join(first.paths.projects,'Old Customer'));await fs.writeFile(join(first.paths.projects,'Old Customer','private.txt'),'customer');
 const savedPointer=await read(pointer(opts));
 await fs.rm(first.root,{recursive:true,force:true});
 const second=await launch(opts);
 assert.equal(second.recreated,true);
 assert.equal(second.root,first.root);
 assert.equal(await read(pointer(opts)),savedPointer);
 assert.notEqual(JSON.parse(await read(marker(second.root))).id,previous.id);
 assert.deepEqual(second.issues,[]); // Clean workspace; no legacy migration warnings
 for(const folder of Object.values(unifiedPaths(second.root)))assert.equal((await fs.stat(folder)).isDirectory(),true,folder);
 assert.deepEqual(await fs.readdir(second.paths.projects),[]);
 const third=await launch(opts);assert.equal(third.recreated,false);
 assert.equal(JSON.parse(await read(marker(third.root))).id,JSON.parse(await read(marker(second.root))).id);
});

test('Existing workspace data and metadata are not overwritten, and missing subfolders are repaired',async t=>{
 const opts=await fixture(t);await fs.mkdir(dirname(opts.defaultRoot),{recursive:true});
 const original=await launch(opts);const oldMarker=await read(marker(original.root));
 const customer=join(original.paths.projects,'my-project','project','website.json');
 await fs.mkdir(dirname(customer),{recursive:true});await fs.writeFile(customer,'keep my data');
 await fs.rm(original.paths.logs,{recursive:true,force:true});
 const reopened=await launch(opts);
 assert.equal(reopened.recreated,false);
 assert.equal(await read(marker(original.root)),oldMarker);
 assert.equal(await read(customer),'keep my data');
 assert.equal((await fs.stat(reopened.paths.logs)).isDirectory(),true);
});

test('Missing marker in a nonempty workspace refuses unsafe reinitialization',async t=>{
 const opts=await fixture(t);await fs.mkdir(dirname(opts.defaultRoot),{recursive:true});
 const first=await launch(opts);const savedPointer=await read(pointer(opts));
 const customer=join(first.paths.projects,'customer.txt');await fs.writeFile(customer,'untouched');
 await fs.rm(marker(first.root));
 await assert.rejects(launch(opts),/mangler identitetsfil.*inneholder filer/);
 assert.equal(await read(customer),'untouched');
 assert.equal(await read(pointer(opts)),savedPointer);
 await assert.rejects(fs.stat(marker(first.root)),{code:'ENOENT'});
});

test('An existing but empty folder may be initialized without deleting its contents',async t=>{
 const opts=await fixture(t);await fs.mkdir(dirname(opts.defaultRoot),{recursive:true});
 const first=await launch(opts);await fs.rm(first.root,{recursive:true,force:true});await fs.mkdir(first.root);
 const reopened=await launch(opts);assert.equal(reopened.recreated,true);
 assert.equal((await fs.stat(marker(reopened.root))).isFile(),true);
});

test('A malformed existing marker is not overwritten',async t=>{
 const opts=await fixture(t);await fs.mkdir(dirname(opts.defaultRoot),{recursive:true});
 const first=await launch(opts);const contents='{"schema":1,"id":"broken"}';await fs.writeFile(marker(first.root),contents);
 await assert.rejects(launch(opts),/Ugyldig arbeidsområde/);
 assert.equal(await read(marker(first.root)),contents);
});

test('A workspace missing together with its parent is not recreated on an unavailable path',async t=>{
 const opts=await fixture(t);await fs.mkdir(dirname(opts.defaultRoot),{recursive:true});
 const first=await launch(opts);const savedPointer=await read(pointer(opts));
 await fs.rm(dirname(first.root),{recursive:true,force:true});
 await assert.rejects(launch(opts),/overordnede mappe er ikke tilgjengelig/);
 assert.equal(await read(pointer(opts)),savedPointer);
 await assert.rejects(fs.stat(first.root),{code:'ENOENT'});
});
