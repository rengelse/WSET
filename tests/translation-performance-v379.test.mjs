import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readFile as readBytes,mkdtemp as temp,rm as remove} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';
import {generateKeyPairSync} from 'node:crypto';
import {createUniversalModuleDeployment} from '../designer/core/universal-module-deployment.mjs';
import {publicString,signed,sha256} from '../designer/core/ulm-sdk/protocol.mjs';
import {inspectModuleZip,selectedProgramModule} from '../designer/core/module-library.mjs';
import {applyTranslationBatch} from '../designer/core/translation-content.mjs';
import {applyEditorCommand} from '../designer/core/editor-operations.mjs';
import {languageEntries} from '../designer/engines/cbpm-astro-v1/lib/i18n-core.mjs';
import {migrateProjectForDesigner} from '../designer/core/project-migrations.mjs';
const script=readFileSync(new URL('../designer/ui/language-workspace.js',import.meta.url),'utf8');
const tick=()=>new Promise(r=>setImmediate(r));
async function until(fn){for(let i=0;i<200;i++){if(fn())return;await tick();}throw Error('Timed out waiting for workspace');}
function harness({n=29,canConfigure=true,failAt=0,gateAt=0}={}){
 const events={},status={},control={disabled:false},dlg={querySelector:()=>({addEventListener(){}}),addEventListener(){}};
 const host={innerHTML:'',scrollTop:0,querySelector:q=>q==='[data-lw-auto-status]'?status:null,querySelectorAll:()=>[],addEventListener:(n,fn)=>events[n]=fn};
 let calls=0,loads=0,opened=0,releaseGate,updates=[],site={defaultLanguage:'no',languages:[{code:'no',name:'Norsk'},{code:'nl',name:'Nederlands'}],sitePages:[],values:{}};
 const entry=(i,lang)=>({key:'ui.test.'+i,source:'Original '+i,value:lang==='no'?'Original '+i:site.values[i]||'',active:true,kind:'ui',translationStatus:site.values[i]?'translated':'missing'});
 const api={languageEntries:async lang=>{loads++;const entries=Array.from({length:n},(_,i)=>entry(i,lang));return {entries,report:{total:n,translated:entries.filter(e=>e.value).length}}},translateContent:async ({text})=>{calls++;if(calls===gateAt)await new Promise(r=>releaseGate=r);if(calls===failAt)throw Error('engine failure');return {text:'NL '+text};}};
 const window={wsetTranslationSettings:{open(){opened++;}},wsetConfirm:{confirm:async()=>true}};
 runInNewContext(script,{window,document:{activeElement:null,getElementById:()=>dlg},CSS:{escape:x=>x},console});
 let ws;const change=async (command,options)=>{assert.equal(command.action,'language:auto-translate');assert.equal(options.languageBatch,true);updates.push(command.items.length);site={...site,values:{...site.values,...Object.fromEntries(command.items.map(i=>[i.key.split('.').at(-1),i.value]))}};assert.equal(ws.acceptBatch(site,command),true);return true;};
 ws=window.wsetLanguageWorkspace.create({host,api,change,toast(){},addLanguage(){},isActive:()=>true,canConfigure:()=>canConfigure});ws.render(site,'fixture');
 const click=async action=>events.click({target:{closest:()=>({disabled:false,dataset:{lwAction:action}})}});
 return {host,ws,click,calls:()=>calls,loads:()=>loads,opened:()=>opened,updates,release:()=>releaseGate?.(),values:()=>site.values};
}
test('29 inference calls, 3 batches, one authoritative reload; existing configure window permission gated',async()=>{
 const h=harness();await until(()=>h.loads()===2&&h.host.innerHTML.includes('Original 0'));
 await h.click('configure-engine');assert.equal(h.opened(),1);
 await h.click('auto-missing');await until(()=>h.host.innerHTML.includes('29 av 29 oversatt.'));
 assert.equal(h.calls(),29);assert.deepEqual(h.updates,[12,12,5]);assert.equal(h.loads(),4);assert.equal(Object.keys(h.values()).length,29);
 const denied=harness({canConfigure:false});await until(()=>denied.loads()===2);await denied.click('configure-engine');assert.equal(denied.opened(),0);assert.ok(!denied.host.innerHTML.includes('configure-engine'));
});
test('Stop after active text commits buffered successful results; navigation flush waits for that commit',async()=>{
 const h=harness({gateAt:5});await until(()=>h.loads()===2&&h.host.innerHTML.includes('Original 0'));await h.click('auto-missing');await until(()=>h.calls()===5);const done=h.ws.flush();h.release();assert.equal(await done,true);assert.deepEqual(h.updates,[5]);assert.equal(h.calls(),5);assert.equal(Object.keys(h.values()).length,5);
});
test('Engine failure commits previously completed texts, never fills the failed field',async()=>{
 const h=harness({failAt:7});await until(()=>h.loads()===2&&h.host.innerHTML.includes('Original 0'));await h.click('auto-missing');await until(()=>h.host.innerHTML.includes('engine failure')&&!h.host.innerHTML.includes('auto-cancel'));assert.deepEqual(h.updates,[6]);assert.equal(h.calls(),7);assert.equal(Object.keys(h.values()).length,6);
});
test('real backend batch equals per-field writes, retains manual text, rejects stale expected/source atomically',()=>{
 let s=migrateProjectForDesigner(JSON.parse(readFileSync(new URL('./fixtures/website-seed.json',import.meta.url))));s=applyEditorCommand(s,{action:'language:add',code:'nl',name:'Nederlands'}).site;
 const rows=languageEntries(s,'nl','no').filter(e=>e.active&&e.source.trim()&&!e.value.trim()).slice(0,14);
 s=applyEditorCommand(s,{action:'language:translate',locale:'nl',key:rows[0].key,value:'Manual'}).site;
 const items=rows.slice(1).map((r,i)=>({key:r.key,sourceText:r.source,expected:r.value,value:'NL '+i}));const cmd={source:'no',target:'nl',items};
 const batch=applyTranslationBatch(s,cmd);let single=s;for(const item of items)single=applyTranslationBatch(single,{...cmd,items:[item]});assert.deepEqual(batch,single);
 assert.equal(languageEntries(batch,'nl').find(r=>r.key===rows[0].key).value,'Manual');
 assert.throws(()=>applyTranslationBatch(s,{...cmd,items:[items[0],{...items[1],expected:'Changed'}]}),/endret/);assert.equal(languageEntries(s,'nl').find(r=>r.key===items[0].key).value,'');
});
const signedZip=process.env.WSET_TEST_SECURITY_SIGNED_ZIP,unsignedZip=process.env.WSET_TEST_SECURITY_UNSIGNED_SOURCE;
test('real Website Security 1.12.0 through ULM distribution signature, module import and selection; unsigned source fails closed',{skip:!signedZip||!unsignedZip},async t=>{
 const bytes=await readBytes(signedZip),bad=await readBytes(unsignedZip);const info=inspectModuleZip(bytes);assert.equal(info.version,'1.12.0');assert.ok(info.publisher);assert.throws(()=>inspectModuleZip(bad));
 const {privateKey,publicKey}=generateKeyPairSync('ed25519'),root=await temp(join(tmpdir(),'wset379-security-'));t.after(()=>remove(root,{recursive:true,force:true}));
 const module=info.id;const row=archive=>{const manifest={program:'wset',module,version:'1.12.0',sha256:sha256(archive),size:archive.length,minVersion:'1.0.377'};return {...manifest,manifest,signature:signed(privateKey,'ULM package v1',manifest)}};
 const provision=createUniversalModuleDeployment({root,signingKey:publicString(publicKey),version:'1.0.379'});
 const sync=(archive,alter)=>{const r=row(archive);if(alter)alter(r);return provision.sync({allowed:[module],network:true,request:async(op,input)=>{if(op==='catalog')return {modules:[r]};if(op==='download'){let data=archive.subarray(input.offset,input.offset+384*1024);return {module,version:r.version,sha256:r.sha256,size:r.size,offset:input.offset,nextOffset:input.offset+data.length,data:data.toString('base64')};}return {};}})};
 let result=await sync(bytes);assert.equal(result.rows[0].status,'installed');assert.equal((await selectedProgramModule({libraryRoot:result.libraryRoot,id:module})).checksum,info.checksum);
 result=await sync(bad);assert.equal(result.rows[0].status,'installed');assert.ok(result.rows[0].warning);assert.equal((await selectedProgramModule({libraryRoot:result.libraryRoot,id:module})).checksum,info.checksum);
 result=await sync(bytes,r=>r.signature='x');assert.ok(result.rows[0].warning);assert.equal((await selectedProgramModule({libraryRoot:result.libraryRoot,id:module})).checksum,info.checksum);
});
test('1107-text queue completes without per-text reload; bounded commits and no missing values',async()=>{
 const h=harness({n:1107});await until(()=>h.loads()===2&&h.host.innerHTML.includes('Original 0'));await h.click('auto-missing');await until(()=>h.host.innerHTML.includes('1107 av 1107 oversatt.'));assert.equal(h.calls(),1107);assert.equal(h.updates.length,93);assert.equal(Math.max(...h.updates),12);assert.equal(h.loads(),4);assert.equal(Object.keys(h.values()).length,1107);
});
