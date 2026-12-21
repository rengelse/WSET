import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
const main=fs.readFileSync(new URL('../designer/main.cjs',import.meta.url),'utf8');
const ui=fs.readFileSync(new URL('../designer/ui/ssh-terminal.js',import.meta.url),'utf8');
const defer=()=>{let resolve,reject;const promise=new Promise((r,j)=>{resolve=r;reject=j;});return {promise,resolve,reject};};
function terminal(clipboard){
 let valid=true;const checks=[];
 const serverManager={terminals:{assertSession(id){checks.push(id);if(!valid||id!=='id')throw Error('invalid session');}}};
 const src=main.slice(main.indexOf(' const terminalActions='),main.indexOf(' let terminalLicenseCheck='));
 const actions=vm.runInNewContext(src+'\nterminalActions',{serverManager,clipboard,Buffer});
 return {actions,checks,close:()=>valid=false};
}
test('main clipboard paste awaits Electron 44+ Promise before byte validation; UTF-8/multiline preserved',async()=>{
 const d=defer();const {actions,checks}=terminal({readText:()=>d.promise});const p=actions.paste('id');assert.deepEqual(checks,['id']);const value='cd /home/cbpms\nblå español 🏠\r\n';d.resolve(value);assert.equal(await p,value);assert.deepEqual(checks,['id','id']);
});
test('async paste refuses invalid type, byte oversize, failed read and stale session',async()=>{
 for(const v of [undefined,{},'æ'.repeat(131073)])await assert.rejects(()=>terminal({readText:async()=>v}).actions.paste('id'),/Utklippstavlen/);
 const read=defer();const t=terminal({readText:()=>read.promise});const p=t.actions.paste('id');t.close();read.resolve('secret');await assert.rejects(p,/invalid session/);
 await assert.rejects(()=>terminal({readText:async()=>{throw Error('clipboard locked');}}).actions.paste('id'),/clipboard locked/);
 assert.equal(await terminal({readText:async()=>''}).actions.paste('id'),'');
});
test('copy validates session and waits for OS write; rejected copy is not silently successful',async()=>{
 const d=defer();let value;const t=terminal({writeText:v=>{value=v;return d.promise;}});let complete=false;const p=t.actions.copy('id','ñ\n').then(()=>complete=true);await Promise.resolve();assert.equal(value,'ñ\n');assert.equal(complete,false);d.resolve();await p;assert.deepEqual(t.checks,['id','id']);
 await assert.rejects(()=>t.actions.copy('invalid','x'),/invalid session/);await assert.rejects(()=>t.actions.copy('id','x'.repeat(256*1024+1)),/Utvalget/);
 await assert.rejects(()=>terminal({writeText:async()=>{throw Error('clipboard locked');}}).actions.copy('id','x'),/clipboard locked/);
});
test('IPC rechecks scope and authorization after asynchronous clipboard handler',async()=>{
 const src=main.slice(main.indexOf(' for(const [action,handler] of Object.entries(terminalActions))'),main.indexOf(' // Diagnostic reads are scoped'));
 const handlers={};const op=defer(),entered=defer();let routeChecks=0;
 const c=vm.createContext({terminalActions:{paste:()=>{entered.resolve();return op.promise;}},ipcMain:{handle:(k,fn)=>handlers[k]=fn},authorize(){},loaded:{projectSession:'a'},serverManager:{identity:()=>({scope:'a'})},accountClient:{},accountProfile:{},projectArguments:a=>a,authorizeRoute:()=>routeChecks++,access:{feature:()=>true},verifyTerminalLicense:async()=>{}});
 vm.runInContext(src,c);const result=handlers['wset:server:terminal-paste']({},'id');await entered.promise;c.loaded={projectSession:'b'};op.resolve('secret');await assert.rejects(result,/endret/);assert.equal(routeChecks,2);
});
function renderer(read){
 const output=[],messages=[];const row={id:'1',remote:'id',closed:false,ended:false,term:{paste:s=>output.push(s)}};
 const start=ui.indexOf('  async function paste(row)'),end=ui.indexOf('  async function open()',start);
 const c=vm.createContext({api:{terminalPaste:read},alive:true,visible:()=>true,allowed:true,active:'1',setStatus:s=>messages.push(s),clean:e=>e.message});
 const paste=vm.runInContext(ui.slice(start,end)+'\npaste',c);return {row,output,messages,c,paste};
}
test('renderer sends text once through native xterm paste, drops delayed paste after close or tab switch',async()=>{
 const d=defer(),r=renderer(()=>d.promise);const a=r.paste(r.row);await r.paste(r.row);d.resolve('pwd\næ');await a;assert.deepEqual(r.output,['pwd\næ']);assert.equal(r.row.pasting,false);
 for(const transition of [r=>r.row.closed=true,r=>r.c.active='2',r=>r.c.alive=false,r=>r.c.allowed=false]){
  const d=defer(),r=renderer(()=>d.promise);const a=r.paste(r.row);transition(r);d.resolve('secret');await a;assert.deepEqual(r.output,[]);
 }
 const empty=renderer(async()=>'');await empty.paste(empty.row);assert.deepEqual(empty.output,[]);
 const invalid=renderer(async()=>({}));await invalid.paste(invalid.row);assert.deepEqual(invalid.output,[]);assert.match(invalid.messages[0],/ikke tekst/);
 assert.match(ui,/void paste\(current\(\)\)/);assert.equal((ui.match(/void paste\(row\)/g)||[]).length,2);
});
function vault(clipboard){
 const start=main.indexOf("  if(action==='copy'){\n   const value=await reveal"),end=main.indexOf("  if(action==='backup')",start);
 const timers=[];let checks=0;
 const c=vm.createContext({clipboard,createHash,action:'copy',input:{id:'secret'},reveal:async()=>'password',check:()=>checks++,vaultClipboardTimer:null,setTimeout:(fn,ms)=>{const t={fn,ms,unref(){}};timers.push(t);return t;},clearTimeout(){}});
 const copy=vm.runInContext('(async()=>{'+main.slice(start,end)+'})',c);return {copy,timers,c,checks:()=>checks};
}
test('vault copy awaits write; timed cleanup awaits read and clears only matching password',async()=>{
 let current='',clears=0;const d=defer();const v=vault({writeText:async s=>{await d.promise;current=s;},readText:async()=>current,clear:async()=>{clears++;current='';}});
 const wait=v.copy();await Promise.resolve();assert.equal(v.timers.length,0);d.resolve();assert.equal(await wait,true);assert.equal(v.timers[0].ms,30000);await v.timers[0].fn();assert.equal(clears,1);
 await v.copy();current='unrelated';await v.timers[1].fn();assert.equal(clears,1);
 const read=defer();const n=vault({writeText:async()=>{},readText:()=>read.promise,clear:async()=>clears++});await n.copy();const cleanup=n.timers[0].fn();await n.copy();read.resolve('password');await cleanup;assert.equal(clears,1);
});
