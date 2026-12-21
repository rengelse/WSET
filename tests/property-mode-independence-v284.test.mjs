import test from 'node:test';
import assert from 'node:assert/strict';
import access from '../designer/core/project-workspace-access.cjs';
import gate from '../designer/core/project-operation-gate.cjs';
import {readFile} from 'node:fs/promises';

test('Property workflow stays outside website PIN boundary',()=>{
 for(const channel of ['wset:property:url-queue','wset:property:url-approve','wset:property:url-review','wset:property:url-sync','wset:property:register-verify','wset:property:register-repair','cbpm:property:local-catalog']) assert.equal(access.protectedAction(channel,[]),false,channel);
 assert.equal(access.protectedAction('wset:publication:start',[{kind:'website'}]),true);
 assert.equal(access.protectedAction('wset:publication:start',[{kind:'newbuild'}]),false);
 assert.equal(access.protectedAction('cbpm:change',[{action:'design:update'}]),true);
});
test('Website unlock and property operations do not wait on each other at scheduler boundary',async()=>{
 const g=gate.createProjectOperationGate();let release;const hold=g.run('property',()=>new Promise(r=>release=r));
 try {assert.equal(await g.run('access',()=>42),42);} finally {release();await hold;}
});
test('Topbar mode switch preserves active property workspace',async()=>{
 const source=await readFile(new URL('../designer/ui/app.js',import.meta.url),'utf8');
 assert.match(source,/else if\(await ensureEditing\(\)\)\{if\(area!==\x27properties\x27\)area=\x27overview\x27;renderAll\(\);\}/);
});
