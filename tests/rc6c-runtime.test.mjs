import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createProjectOperationGate} from '../designer/core/project-operation-gate.cjs';
import {createOperationLifecycle} from '../designer/core/operation-lifecycle.cjs';

import {saveUrlSource,dueUrlSources,runDueUrlSources} from './legacy-reference/property-url-feeds.mjs';
const defer=()=>{let release;const promise=new Promise(r=>release=r);return {promise,release};};
test('RC6C low-level resource is reentrant from distinct project mode, but nested ancestor self-wait rejects',async()=>{const g=createProjectOperationGate();assert.equal(await g.run('transition',()=>g.run('server-io',()=>123)),123);await assert.rejects(g.run('property',()=>g.run('server-io',()=>g.run('property',()=>1))),/vente på seg selv/);assert.equal(g.busy(),false);});
test('RC6C revocation queues cleanup outside originating job; cannot tear down active work',async()=>{const g=createProjectOperationGate(),hold=defer(),order=[];let cleanup;const work=g.run('property',async()=>{order.push('active');cleanup=g.runDetached('transition',()=>order.push('cleanup'));await hold.promise;order.push('safe boundary');});assert.deepEqual(order,['active']);hold.release();await work;await cleanup;assert.deepEqual(order,['active','safe boundary','cleanup']);});
test('RC6C attached activity has one stable ID, survives caller completion and does not leak',async()=>{const l=createOperationLifecycle(),hold=defer();let id,cancelled=0;await l.run('wset:publication:start',()=>{id=l.list()[0].id;assert.equal(l.attach({state:()=>({label:'Publiserer nettsted',cancellable:true,progress:{total:2,completed:1}}),done:hold.promise,cancel:()=>{cancelled++;return true;}}),id);assert.equal(l.list().length,1);});assert.equal(l.list()[0].id,id);assert.equal(l.list()[0].progress.completed,1);assert.equal(l.cancel(id),true);assert.equal(cancelled,1);hold.release();await hold.promise;assert.deepEqual(l.list(),[]);});

test('RC6C scheduled feed selection is explicit, one supplier per lease, failure leaves other due source eligible',async t=>{const root=await mkdtemp(join(tmpdir(),'rc6c-feed-'));t.after(()=>rm(root,{recursive:true,force:true}));const a=await saveUrlSource(root,{name:'A',url:'https://example.org/a.xml',mode:'local',intervalMinutes:60}),b=await saveUrlSource(root,{name:'B',url:'https://example.org/b.xml',mode:'local',intervalMinutes:60});assert.deepEqual(new Set(await dueUrlSources(root)),new Set([a.code,b.code]));const r=await runDueUrlSources(root,{onlyCode:a.code,fetcher:async()=>{throw Error('test');}});assert.equal(r.length,1);assert.equal(r[0].code,a.code);assert.equal(r[0].ok,false);assert.deepEqual(await dueUrlSources(root),[b.code]);});
