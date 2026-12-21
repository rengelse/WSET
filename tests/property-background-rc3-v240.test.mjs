import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createProjectOperationGate,scopedOperationMode} from '../designer/core/project-operation-gate.cjs';
import {createOperationLifecycle} from '../designer/core/operation-lifecycle.cjs';
const wait=()=>{let finish;const promise=new Promise(r=>finish=r);return {promise,finish};};
test('RC3 property wait allows independent local editing, saving and reads but not second register writes or project change',async()=>{
 const gate=createProjectOperationGate(),pause=wait(),life=createOperationLifecycle();const pending=life.run('wset:property:url-approve',()=>gate.run('property',async()=>{life.report({detail:'Server',total:15,completed:8});await pause.promise;}));
 assert.equal(gate.propertyWriting(),true);assert.equal(life.list()[0].progress.completed,8);
 assert.equal(await gate.run(scopedOperationMode('cbpm:change',[{action:'brand:update'}],'write'),()=>42),42);
 assert.equal(await gate.run(scopedOperationMode('cbpm:change',[{action:'furniture:package:save'}],'write'),()=>43),43);
 assert.equal(await gate.run(scopedOperationMode('cbpm:save',[],'write'),()=>44),44);
 assert.equal(await gate.run('read',()=>45),45);
 const seen=[];const jobs=['write','property','transition'].map(mode=>gate.run(mode,()=>seen.push(mode)));assert.deepEqual(seen,[]);
 pause.finish();await Promise.all([pending,...jobs]);assert.deepEqual(seen,['write','property','transition']);assert.equal(gate.busy(),false);assert.equal(life.list().length,0);
});
test('RC3 local operation blocks second local writer but admits an independent property job; failures release locks',async()=>{
 const gate=createProjectOperationGate(),pause=wait();const local=gate.run('local',()=>pause.promise);
 let ran=false;const second=gate.run('local',()=>{ran=true;});assert.equal(ran,false);
 await assert.rejects(gate.run('property',()=>{throw Error('network failure');}),/network failure/);
 assert.equal(gate.propertyWriting(),false);assert.equal(gate.busy(),true);assert.equal(await gate.run('property',()=>true),true);pause.finish();await Promise.all([local,second]);assert.equal(ran,true);assert.equal(gate.busy(),false);
});
test('RC3 shared writes and unclassified actions retain conservative gate',()=>{
 for(const channel of ['wset:publication:start','wset:server:connect','wset:property:register-repair','wset:property:url-save'])assert.equal(scopedOperationMode(channel,[],'write'),'write');
 for(const action of ['property-fields:set','property-development:change','property-marking:set','assistant:update'])assert.equal(scopedOperationMode('cbpm:change',[{action}],'write'),'write');
 assert.equal(scopedOperationMode('wset:property-service',[{action:'request',method:'POST',route:'publish'}],'write'),'property');
});
test('RC3 navigation and progress panel are not modal during queue processing',async()=>{
 const ui=await readFile(new URL('../designer/ui/property-manager.js',import.meta.url),'utf8');const status=await readFile(new URL('../designer/ui/operation-status.js',import.meta.url),'utf8');const app=await readFile(new URL('../designer/ui/app.js',import.meta.url),'utf8');
 assert.match(ui,/function canLeave\(\)\{/);assert.match(ui,/return mode!==['"]drafts['"]/);assert.ok(ui.indexOf('if(btn.dataset.propertyMode)')<ui.indexOf("if(mode==='queue'&&(event.target.matches"));
 assert.match(status,/dialog\.show\(\)/);assert.doesNotMatch(status,/showModal\(/);assert.match(app,/if\(background\|\|area!=='properties'\)/);assert.match(ui,/function psReadQueue\([^)]*\)\{if\(queueBusy\|\|queueChecking\|\|queueRefreshing\)return/);
});
