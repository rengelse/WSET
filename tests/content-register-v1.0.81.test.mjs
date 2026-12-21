import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm,access} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {initialRegisterSite,registerRoot,openContentRegister,saveContentRegister} from '../designer/core/content-register.mjs';

const withDir=async run=>{const dir=await mkdtemp(join(tmpdir(),'wset-register-v81-'));try{return await run(dir)}finally{await rm(dir,{recursive:true,force:true});}};
test('Local content persists without a website; no local property register',()=>withDir(async dir=>{
 const one=await openContentRegister(dir);
 assert.equal(one.id,'standard');assert.equal(one.contentOnly,true);assert.equal(one.site.furnitureCatalog.packages.length,0);
 one.site.brand.displayName='Changed name';assert.equal(one.site.propertyDrafts,undefined);
 const saved=await saveContentRegister({...one,registerId:one.id});assert.ok(saved.backup);
 const reopened=await openContentRegister(dir);
 assert.equal(reopened.root,one.root);assert.equal(reopened.site.brand.displayName,'Changed name');assert.equal(reopened.site.propertyDrafts,undefined);
 assert.equal(registerRoot(dir),one.root);
 await assert.rejects(access(join(one.root,'project','website.json')));
}));
test('Invalid existing local storage is never silently reset',()=>withDir(async dir=>{
 const one=await openContentRegister(dir);const f=join(one.root,'project','register.json');
 await writeFile(f,'{invalid');await assert.rejects(openContentRegister(dir),SyntaxError);
 assert.equal(await readFile(f,'utf8'),'{invalid');
}));
