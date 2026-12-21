'use strict';
const {AsyncResource,AsyncLocalStorage}=require('node:async_hooks');
// Single project scheduler. Conflicting jobs wait, independent resources continue.
// The caller must revalidate its captured project/session and authorization at execution.
function createProjectOperationGate({waitTimeoutMs=180000}={}){
 const modes=new Set(['read','write','local','property','access','transition','transport','translation','analytics','server-io']);
 const active=new Set(),pending=[],context=new AsyncLocalStorage();let draining=false;
 // Low-level transport leases share this scheduler, but must remain callable
 // from a project job (including a transition which closes/opens a connection).
 const conflicts=(a,b)=>a==='server-io'||b==='server-io'?a===b:a==='transition'||b==='transition'||
  (a==='access'&&b==='access')||
  (a==='write'&&['write','local','property','transport','analytics'].includes(b))||
  (b==='write'&&['write','local','property','transport','analytics'].includes(a))||
  (a===b&&['local','property','transport','translation','analytics'].includes(a))||
  (a==='transport'&&b==='property')||(b==='transport'&&a==='property');
 const busy=()=>active.size>0||pending.length>0;
 function drain(){
  if(draining)return;draining=true;try{for(let i=0;i<pending.length;){
   const job=pending[i];
   // Read/access traffic can continue while a project switch is waiting, not during the switch.
   const earlier=pending.slice(0,i).some(x=>conflicts(x.mode,job.mode)&&!(x.mode==='transition'&&['read','access'].includes(job.mode)));
   if(earlier||[...active].some(x=>conflicts(x.mode,job.mode))){i++;continue;}
   pending.splice(i,1);active.add(job);
   let result;try{result=job.fn();}catch(e){result=Promise.reject(e);}
   Promise.resolve(result).then(value=>finish(job,null,value),error=>finish(job,{error}));
  }}finally{draining=false;}
 }
 function finish(job,failure,value){active.delete(job);if(failure)job.reject(failure.error);else job.resolve(value);drain();}
 function run(mode,fn,{onWait,onStart,signal,timeoutMs=waitTimeoutMs}={}){
  if(!modes.has(mode))return Promise.reject(Error('Ugyldig operasjonstype.'));
  const parent=context.getStore();for(let ancestor=parent;ancestor;ancestor=ancestor.parent)if(active.has(ancestor)&&conflicts(ancestor.mode,mode))return Promise.reject(Error('Intern operasjon kan ikke vente på seg selv.'));
  if(signal?.aborted)return Promise.reject(signal.reason||Error('Operasjonen ble avbrutt.'));
  return new Promise((resolve,reject)=>{
   let timer;const cleanup=()=>{clearTimeout(timer);signal?.removeEventListener('abort',abort);};
   const job={mode,parent,resolve,reject,fn:AsyncResource.bind(()=>{cleanup();if(signal?.aborted)throw signal.reason||Error('Operasjonen ble avbrutt.');onStart?.();return context.run(job,fn);})};
   function remove(error){const i=pending.indexOf(job);if(i<0)return;pending.splice(i,1);cleanup();reject(error);drain();}
   function abort(){remove(signal?.reason||Error('Operasjonen ble avbrutt.'));}
   function expired(){const e=Error('Tidsgrense nådd i operasjonskøen. Ingen operasjon ble startet. Prøv på nytt når ressursen er ledig.');e.code='OPERATION_QUEUE_TIMEOUT';remove(e);}
   const waiting=[...active].some(x=>conflicts(x.mode,mode))||pending.some(x=>conflicts(x.mode,mode)&&!(x.mode==='transition'&&['read','access'].includes(mode)));
   if(waiting)onWait?.();pending.push(job);signal?.addEventListener('abort',abort,{once:true});if(waiting&&Number.isFinite(timeoutMs)&&timeoutMs>0)timer=setTimeout(expired,timeoutMs);drain();
  });
 }
 const has=mode=>[...active,...pending].some(x=>x.mode===mode);
 return {run,runDetached:(mode,fn,options)=>context.exit(()=>run(mode,fn,options)),enqueueProperty:(fn,onWait)=>run('property',fn,{onWait}),busy,writing:()=>[...active].some(x=>['write','property','local'].includes(x.mode)),propertyWriting:()=>has('property'),transitionPending:()=>has('transition')};
}
// The renderer session is an accidental cross-project-write guard, not an authorization token.
function projectArguments(args,current,{required=false}={}){
 const envelope=args.at(-1);
 if(!envelope||typeof envelope!=='object'||!Object.hasOwn(envelope,'__wsetProjectSession')){
  if(required)throw Error('Prosjektøkten mangler. Åpne prosjektet på nytt.');return args;
 }
 if(required&&envelope.__wsetProjectSession!==(current??null))throw Error('Prosjektet er endret. Gjenta handlingen i riktig prosjekt.');
 return args.slice(0,-1);
}
// Only routes with independent, local effects may overlap a property transaction.
// Unknown/shared/server operations keep their original exclusive behavior.
function scopedOperationMode(channel,args,mode){
 if(mode==='transition')return mode;
 if(/^wset:translation:(?:warm|configure|install|content|translate)$/.test(channel))return 'translation';
 if(/^wset:analytics:(?:notes|notes-save|campaign|report|report-history|report-open|report-copy|csv|verify|sync|cached)$/.test(channel))return 'analytics';
 if(channel==='wset:property-service')return propertyServiceMode(args[0]);
 if(mode!=='write')return mode;
 if(['wset:project-workspace:unlock','wset:project-workspace:lock','wset:project-workspace:read','wset:project-workspace:delete-event'].includes(channel))return 'access';
 if(channel==='wset:publication:connect')return 'transport';
 if(channel==='cbpm:change'&&/^(?:brand:|section:|content:|design:|inline:|furniture:|language:|global:)/.test(args[0]?.action||''))return 'local';
 if(['cbpm:save','cbpm:media:batch','cbpm:media:download','cbpm:media:upload','cbpm:media:replace','cbpm:media:reframe','cbpm:logo:upload','wset:hero-video:import','wset:furniture:feed-fetch','wset:furniture:archive-import'].includes(channel))return 'local';
 return mode;
}
// Mutations, connection changes and media imports share the property lane.
// Reads are independent of local edits, but never run across a project transition.
function propertyServiceMode(input){
 if(input?.action==='request'&&(input.method===undefined||input.method==='GET'))return 'read';
 if(input?.action==='media-preview')return 'read';
 return 'property';
}
function runPropertyServiceOperation({operations,lifecycle,input,current,authorize,run}){
 const mode=propertyServiceMode(input),channel='wset:property-service:'+ (mode==='read'?'read':'write');
 const controller=new AbortController();let started=false;
 const check=()=>{if(!current())throw Error('Prosjekt eller konto er endret. Gjenta handlingen.');};
 return lifecycle.run(channel,()=>operations.run(mode,async()=>{
  check();await authorize();check();return run();
 },{signal:controller.signal,onWait:()=>lifecycle.report({state:'queued',detail:'I kø – venter på nødvendig ressurs'}),onStart:()=>{started=true;lifecycle.report({detail:'Starter boligoperasjonen'});}}),{cancel:()=>{if(started)return false;controller.abort();return true;},canCancel:()=>!started});
}
module.exports={createProjectOperationGate,projectArguments,scopedOperationMode,propertyServiceMode,runPropertyServiceOperation};
