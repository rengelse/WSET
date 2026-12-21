import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createWorkspacePreferences} from '../designer/core/workspace-preferences.cjs';
test('furniture language UI metadata persists under narrowly scoped preference keys',()=>{
 const dir=mkdtempSync(join(tmpdir(),'wset-fp-lang-'));
 try {const file=join(dir,'ui-preferences.json'),a=createWorkspacePreferences(file),key='wset-furniture-language-v1:0123456789abcdef',other='wset-furniture-language-v1:abcdef0123456789';
 const value=JSON.stringify({version:1,source:'es',entries:{}});
 a.set(key,value);assert.equal(createWorkspacePreferences(file).get(key),value);assert.equal(a.get(other),null);
 assert.throws(()=>a.set('wset-furniture-language-v1:../file',value));assert.throws(()=>a.set(key,'x'.repeat(200001)));assert.throws(()=>a.set('arbitrary/key',value));
 }finally{rmSync(dir,{recursive:true,force:true});}
});
