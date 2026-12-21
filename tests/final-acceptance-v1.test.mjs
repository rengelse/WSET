import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm,realpath} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {readSafeProjectZipEntries,writeZip,importEditableProject} from '../designer/core/project-archive.mjs';
import {readSafeProjectFile} from '../designer/core/safe-project-path.mjs';
import {readDesignerProject,saveDesignerProjectAs} from '../designer/core/project-storage.mjs';
async function fixture(t){const root=await realpath(await mkdtemp(join(tmpdir(),'wset25-')));t.after(()=>rm(root,{recursive:true,force:true}));return root;}
// Construct an independently modified archive; don't rely on the production writer rejecting it.
function externalZip(name){const valid=name.replace(/[^a-zA-Z0-9./]/g,'a');const bytes=writeZip([{name:valid,bytes:Buffer.from('content')}]);const central=bytes.readUInt32LE(bytes.length-6);const raw=Buffer.from(name);raw.copy(bytes,30);raw.copy(bytes,central+46);return bytes;}
test('Windows-invalid names are rejected by the ZIP reader and writer on every platform',()=>{
 for(const name of ['public/a?.txt','public/a*.txt','public/a|.txt','public/a<.txt','public/a>.txt','public/a".txt','public/a\n.txt','public/a\x7f.txt']){
  assert.throws(()=>readSafeProjectZipEntries(externalZip(name)),undefined,name);assert.throws(()=>writeZip([{name,bytes:Buffer.from('x')}]),undefined,name);
 }
 assert.equal(readSafeProjectZipEntries(writeZip([{name:'public/bolig-æøå.png',bytes:Buffer.from('x')}]))[0].name,'public/bolig-æøå.png');
});
test('Local project path resolver enforces Windows-portable names, even on Linux',async t=>{
 const root=await fixture(t);for(const name of ['CON.txt','NUL.txt','COM¹.txt','LPT².txt','CONIN$','a?.txt']){
  if(process.platform!=='win32')await writeFile(join(root,name),'must not read');await assert.rejects(readSafeProjectFile(root,name),{code:'WSET_UNSAFE_PATH'});
 }
 await writeFile(join(root,'valid.txt'),'abc');assert.equal((await readSafeProjectFile(root,'valid.txt',{maxBytes:3})).toString(),'abc');await assert.rejects(readSafeProjectFile(root,'valid.txt',{maxBytes:2}),{code:'WSET_UNSAFE_PATH'});
});
test('Project duplication excludes case variants of private files and history without altering original',{skip:!process.env.WSET_TEST_TEMPLATE_ZIP},async t=>{
 const base=await fixture(t),projects=join(base,'Projects'),item=await importEditableProject({archive:process.env.WSET_TEST_TEMPLATE_ZIP,projectsDir:projects}),p=await readDesignerProject(item.root);
 const secrets=['.ENV','.Env.local','Credentials.JSON','ID_RSA','.Secret-local'];for(const name of secrets)await writeFile(join(p.root,name),'private');
 await mkdir(join(p.root,'project','Backups'),{recursive:true});await writeFile(join(p.root,'project','Backups','private.json'),'private');
 const copy=await saveDesignerProjectAs({...p,destination:join(projects,'copy')});for(const name of [...secrets,'project/Backups/private.json']){await assert.rejects(readFile(join(copy.root,name)),{code:'ENOENT'});assert.equal(await readFile(join(p.root,name),'utf8'),'private');}
 assert.deepEqual(copy.site,p.site);
});
