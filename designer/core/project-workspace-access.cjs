'use strict';
// Local accident-prevention boundary. This is not multi-user authentication.
const {randomBytes,scrypt,timingSafeEqual,createHash}=require('node:crypto');
const {promisify}=require('node:util');
const {readFile,mkdir,writeFile,rename,rm}=require('node:fs/promises');
const {join}=require('node:path');
const derive=promisify(scrypt);
const idleMs=null;
const protectedSettings=new Set(['profile','contact','identity','appearance','seo','global','legal','form']);
function protectedAction(channel,args=[]){
 if(['cbpm:export','wset:publish:restore','wset:templates:switch-prepare','wset:templates:switch-commit','wset:templates:rollback','cbpm:logo:upload','cbpm:undo','cbpm:redo','cbpm:template:texts','cbpm:template:content','wset:publish:folder','cbpm:reveal-export','cbpm:language:entries','cbpm:language:choose-import','cbpm:language:export'].includes(channel))return true;
 if(['wset:publication:start','wset:publication:preview'].includes(channel))return (typeof args[0]==='string'?args[0]:args[0]?.kind)==='website';
 if(channel==='wset:hero-video:import')return args[0]?.libraryOnly!==true;
 if(['wset:contact:secret-save','wset:contact:secret-clear','wset:contact:test','wset:contact:live-test','wset:contact:repair'].includes(channel))return true;
 if(channel!=='cbpm:change')return false;
 const c=args[0]||{},a=String(c.action||'');
 if(/^(?:contact:|brand:|page:|section:|design:|inline:|global-content:|collection:|gallery:|project:gallery:|content:|template:|team:|language:)/.test(a))return true;
 if(['media:slot','media:header-logo','media:assign','media:clear','media:detach'].includes(a))return true;
 return false;
}
const key=id=>createHash('sha256').update(String(id)).digest('hex');
function createWorkspaceAccess(root,{clock=Date.now,timeout=idleMs}={}){
 let project=null,session=null,until=0,record=null,failures=0,blockedUntil=0,epoch=0;
 const file=id=>join(root,key(id)+'.json');
 async function load(id){try{const value=JSON.parse(await readFile(file(id),'utf8'));if(value.version!==1||! /^[a-f0-9]{32}$/.test(value.salt)||! /^[a-f0-9]{128}$/.test(value.hash))throw Error('Ugyldig PIN-register.');return value;}catch(e){if(e.code==='ENOENT')return null;throw e;}}
 async function select(id,s,{preserveUnlocked=false}={}){
  // Only an explicitly authorized same-project reload may carry the lease.
  // Rotate the IPC session regardless; old requests must remain invalid.
  const retain=preserveUnlocked&&!!id&&id===project;
  const previous=retain?record:null,expiry=retain?until:0,oldFailures=retain?failures:0,oldBlocked=retain?blockedUntil:0;
  const serial=++epoch;until=0;const next=id?await load(id):null;
  if(serial!==epoch)throw Error('Prosjektet er endret.');
  const unchanged=retain&&!!previous&&!!next&&previous.version===next.version&&previous.salt===next.salt&&previous.hash===next.hash;
  project=id||null;session=s||null;record=next;failures=unchanged?oldFailures:0;blockedUntil=unchanged?oldBlocked:0;
  if(unchanged&&expiry>clock())until=expiry;
 }
 const status=()=>({configured:!!record,unlocked:!!project&&until>clock(),expiresAt:Number.isFinite(until)&&until>clock()?until:null,retryAfterMs:Math.max(0,blockedUntil-clock()),idleMs:timeout});
 function lock(){epoch++;until=0;return status();}
 function assert(){if(!status().unlocked)throw Error('Denne funksjonen krever redigeringsmodus. Lås opp med PIN-kode.');}
 function touch(){if(status().unlocked)until=timeout===null?Infinity:clock()+timeout;return status();}
 function checkSession(s){if(!project||s!==session)throw Error('Prosjektet er endret.');}
 async function unlock(s,pin,confirmation){checkSession(s);if(clock()<blockedUntil)throw Error('For mange feil PIN-forsøk. Prøv igjen om litt.');if(typeof pin!=='string'||!/^\d{6}$/.test(pin))throw Error('PIN-koden må ha seks sifre.');const id=project,serial=epoch;
  if(!record){if(pin!==confirmation)throw Error('PIN-kodene er ikke like.');const salt=randomBytes(16).toString('hex'),hash=(await derive(pin,salt,64)).toString('hex');checkSession(s);if(epoch!==serial)throw Error('Prosjektet er endret.');await mkdir(root,{recursive:true,mode:0o700});const target=file(id),tmp=target+'.'+randomBytes(8).toString('hex')+'.tmp';try{await writeFile(tmp,JSON.stringify({version:1,salt,hash}),{flag:'wx',mode:0o600,flush:true});await rename(tmp,target);}finally{await rm(tmp,{force:true});}checkSession(s);record={version:1,salt,hash};if(epoch!==serial)throw Error('Prosjektøkten er låst.');}
  else{const candidate=await derive(pin,record.salt,64);checkSession(s);if(epoch!==serial)throw Error('Prosjektøkten er låst.');if(!timingSafeEqual(candidate,Buffer.from(record.hash,'hex'))){failures++;if(failures>=5){blockedUntil=clock()+60000;failures=0;}throw Error('Feil PIN-kode.');}}
  failures=0;blockedUntil=0;until=timeout===null?Infinity:clock()+timeout;return status();
 }
 return {select,status,lock,assert,touch,unlock};
}
module.exports={createWorkspaceAccess,protectedAction,protectedSettings,idleMs};
