import {inspectDevelopmentTarget} from './server-lifecycle.mjs';
import {runDiagnostics} from './server-diagnostics.mjs';
import {createTerminalSessions} from './ssh-terminal.mjs';
import {developmentRecoveryAllowed,verifyPropertyRecovery} from './property-service-recovery.mjs';
import {preflightPropertyGateway} from './property-service-publication.mjs';
import {isPropertyTestArtifact} from './production-export-integrity.mjs';
import {createProjectOperationGate} from './project-operation-gate.cjs';
import {normalizeImportTargets,DEFAULT_IMPORT_TARGETS,IMPORT_TARGET_FILE,mapImportPublicationPath} from './import-storage-layout.mjs';
import {contactRepairRow,checkContactOwner} from './contact-deployment.mjs';
import {maintainAnalyticsRuntime,deleteAnalyticsKeywordOnServer} from './analytics-runtime-update.mjs';
import {securityServerPlan,preserveSecurityPolicy,verifySecurityActivation,verifyPublishedSecurity} from './security-server-provision.mjs';
import {analyticsServerPlan,inspectAnalyticsRecovery,assertEmptyAnalyticsStorage} from './analytics-server-automation.mjs';
import {reportProgress} from './deployment-progress.mjs';
import {ownershipPlan,mergeFurniturePublication,runPublicationTransaction,remoteBytes,remoteEntry,assertAccount,readPublicationOwnership,readPublicationImportTargets} from './publication-transaction.mjs';
import {publicationOutcome} from './project-lifecycle.mjs';
import * as fs from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {createHash,randomUUID} from 'node:crypto';
import {openServerTransport} from './server-transports.mjs';
const posix=path.posix;
const noControl=s=>typeof s==='string'&&!/[\x00-\x1f\x7f]/.test(s);
export function safeName(name){if(!noControl(name)||!name||name==='.'||name==='..'||/[\\/]/.test(name))throw Error('Ugyldig filnavn.');return name;}
export function remotePath(value){if(!noControl(value)||!value.startsWith('/')||value.includes('\\'))throw Error('Bruk en absolutt serversti, for eksempel /www.');return posix.normalize(value);}
// Protect automated publication and synchronization, not deliberate FTP administration.
// Check both configured target paths and the standard deployment paths.
export function isManagedPropertyTransferPath(value,profile={}, {ancestor=false}={}){
 const dest=remotePath(value),targets=normalizeImportTargets(profile.importTargets,profile.accountRoot),account=profile.accountRoot&&profile.accountRoot!=='/'?remotePath(profile.accountRoot).replace(/\/$/,''):null;
 const relatives=[...new Set([...['New','Existing','Images'].map(k=>targets[k]),...['New','Existing','Images'].map(k=>DEFAULT_IMPORT_TARGETS[k]),'storage/property','app/properties/property-developments.json','app/property-service','storage/property-service'])];
 for(const relative of relatives){const marker='/'+relative,root=account?account+marker:marker;
  const at=dest.indexOf(marker),suffixMatch=at>=0&&(at+marker.length===dest.length||dest[at+marker.length]==='/');
  if(dest===root||dest.startsWith(root+'/')||suffixMatch||ancestor&&account&&(root.startsWith(dest.replace(/\/$/,'')+'/')))return true;
 }
 return false;
}
// One target contract: '/' (or an empty legacy account) means the login home.
// File-browser remoteRoot is deliberately NOT a publication setting.
export async function resolveServerTarget(session,profile,requested={}){
 const webRoot=profile.webRoot||'www';
 if(!['www','public','public_html'].includes(webRoot))throw Error('Ugyldig webrot i serverprofilen.');
 const canonical=async value=>{
  if(typeof value!=='string'||value.split('/').some(x=>x==='.'||x==='..'))throw Error('Ugyldig kontomappe i serverprofilen.');
  let account=remotePath(value||'/').replace(/\/$/,'')||'/';
  if(account==='/'&&session.realpath&&session.lstat)account=remotePath(await session.realpath('.')).replace(/\/$/,'')||'/';
  if(['www','public','public_html','storage','app','config','vendor'].includes(posix.basename(account).toLowerCase()))throw Error('Kontomappen skal ligge over webroten og private mapper.');
  return account;
 };
 const account=await canonical(profile.accountRoot||'/'),web=posix.join(account,webRoot);
 if((requested.accountRoot!==undefined&&await canonical(requested.accountRoot)!==account)||(requested.webRoot!==undefined&&requested.webRoot!==webRoot))throw Error('Servermålet samsvarer ikke med serverprofilen: '+web+'. Endre kontomappe og offentlig webrot under Server / FTP → Tilkoblinger.');
 await assertAccount(session,account);if((await remoteEntry(session,web))?.type!=='directory')throw Error('Offentlig webrot finnes ikke eller er en lenke: '+web);await assertAccount(session,web,{list:false});
 return {account,web,webRoot};
}
const localPath=value=>{if(!noControl(value)||!path.isAbsolute(value))throw Error('Bruk en absolutt lokal sti.');return path.resolve(value);};
function localName(value){safeName(value);if(process.platform==='win32'&&(/[<>:"|?*]|[. ]$/.test(value)||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(value)))throw Error('Filnavnet kan ikke lagres i Windows: '+value);return value;}
const join=(side,base,name)=>side==='local'?path.join(base,localName(name)):posix.join(base,safeName(name));
const validSide=side=>{if(!['local','remote'].includes(side))throw Error('Ugyldig filpanel.');return side;};
const safeError=(e,secrets={})=>{let msg=String(e?.message||e||'Ukjent feil');for(const v of Object.values(secrets))if(v)msg=msg.split(v).join('***');return msg.slice(0,1000);};
function diagnosticSession(s,secrets){const result=Object.create(s);for(const [method,indices] of Object.entries({list:[0],lstat:[0],realpath:[0],mkdir:[0],rename:[0,1],replace:[0,1],unlink:[0],rmdir:[0],upload:[1],download:[0],hashFile:[0],hashFileOnServer:[0],hashFilesOnServer:[0]})){if(typeof s[method]!=='function')continue;result[method]=async(...args)=>{try{return await s[method](...args);}catch(e){const err=Error('Server '+method+' '+indices.map(i=>args[i]).join(' → ')+': '+safeError(e,secrets));err.code=e.code;throw err;}};}return result;}
const publicProfile=({secret,...p})=>({...p,hasSecret:!!secret});
export function normalizeProfile(input,old={}){
 const protocol=input.protocol;if(!['sftp','ftps','ftp'].includes(protocol))throw Error('Ugyldig protokoll.');
 const host=String(input.host||'').trim();if(!/^[a-zA-Z0-9.:-]+$/.test(host)||host.startsWith('-'))throw Error('Oppgi kun vertsnavn eller IP-adresse.');
 const port=Number(input.port);if(!Number.isInteger(port)||port<1||port>65535)throw Error('Ugyldig port.');
 const username=String(input.username||'').trim(),name=String(input.name||'').trim();if(!name||!username||!noControl(name)||!noControl(username)||name.length>120||username.length>256)throw Error('Profilnavn og brukernavn må fylles ut.');
 const keyFile=protocol==='sftp'&&input.keyFile?localPath(input.keyFile):'';
 const same=old.host===host&&old.port===port&&old.protocol===protocol;
 const sameAccount=same&&old.username===username;
 const rawAccount=input.accountRoot===undefined?(sameAccount?old.accountRoot||'':''):input.accountRoot;
 let accountRoot='';if(rawAccount!==''){if(!noControl(rawAccount)||rawAccount.split('/').some(x=>x==='.'||x==='..'))throw Error('Oppgi nøyaktig absolutt kontomappe.');accountRoot=remotePath(rawAccount).replace(/\/$/,'')||'/';if(['www','public','public_html','storage','app','config','vendor'].includes(posix.basename(accountRoot).toLowerCase()))throw Error('Kontomappen skal ligge over webroten og private mapper.');}
 const webRoot=input.webRoot===undefined?(sameAccount?old.webRoot||'www':'www'):input.webRoot;
 if(!['www','public','public_html'].includes(webRoot))throw Error('Ugyldig offentlig mappe.');
 const importTargets=normalizeImportTargets(input.importTargets??(sameAccount?old.importTargets:undefined),accountRoot);
 return {id:old.id||randomUUID(),name,protocol,host,port,username,keyFile,importTargets,tlsMode:protocol==='ftps'&&input.tlsMode==='implicit'?'implicit':'explicit',remoteRoot:remotePath(input.remoteRoot||'/'),accountRoot,webRoot,localRoot:input.localRoot?localPath(input.localRoot):'',fingerprint:same?old.fingerprint||'':'',secret:same&&old.username===username&&old.keyFile===keyFile?old.secret||'':''};
}
async function localEntries(dir){const result=[];for(const e of await fs.readdir(dir,{withFileTypes:true})){try{const s=await fs.lstat(path.join(dir,e.name));result.push({name:e.name,type:s.isSymbolicLink()?'link':s.isDirectory()?'directory':s.isFile()?'file':'link',size:s.size,modified:s.mtime.toISOString()});}catch(e){if(e.code!=='ENOENT')throw e;}}return result;}
const hashFile=async file=>{const hash=createHash('sha256');for await(const chunk of createReadStream(file))hash.update(chunk);return hash.digest('hex');};
const fileStat=async file=>{try{const s=await fs.lstat(file);return {type:s.isSymbolicLink()?'link':s.isDirectory()?'directory':s.isFile()?'file':'link',size:s.size,modified:s.mtime.toISOString()};}catch(e){if(e.code==='ENOENT')return undefined;throw e;}};
const sameEntry=(a,b)=>!a&&!b||!!a&&!!b&&a.type===b.type&&a.size===b.size&&(!a.modified||!b.modified||a.modified===b.modified);
const retryable=r=>['failed','cancelled'].includes(r.status)||(r.status==='skipped'&&!r.noRetry);
const sorted=rows=>rows.filter(e=>{try{safeName(e.name);return true;}catch{return false;}}).sort((a,b)=>(b.type==='directory')-(a.type==='directory')||a.name.localeCompare(b.name,undefined,{numeric:true}));
async function saveAtomic(file,value){await fs.mkdir(path.dirname(file),{recursive:true});const tmp=file+'.'+randomUUID()+'.tmp';try{await fs.writeFile(tmp,JSON.stringify(value,null,2),{mode:0o600,flag:'wx'});await fs.rename(tmp,file);}finally{await fs.rm(tmp,{force:true}).catch(()=>{});}}
export function createServerManager({dataRoot,home,crypt,confirm,transportFactory=openServerTransport,clock=()=>Date.now(),onPublicationComplete=async()=>{},tempRoot=os.tmpdir(),publishWorkspace=false,getPropertyCommitHttp=async()=>null,propertyRecoveryFetcher=fetch,operationGate=createProjectOperationGate(),onTask=()=>{},onTransportWait=()=>{},onTransportStart=()=>{}}){
 let scope=null,store={profiles:[],history:[],sessions:[]},file='',session=null,profileId=null,job=null,busy=false,closed=false;const transient=new Map();let queue=[],lastRequest=null;
 const getProfile=id=>{const p=store.profiles.find(x=>x.id===id);if(!p)throw Error('Tilkoblingsprofilen finnes ikke.');return p;};
 let activeSession=null,writeChain=Promise.resolve(),historyWarning='';
 // Serialize writes, capturing the scope and data before an asynchronous write.
 const save=()=>{const target=file,value=structuredClone(store);const pending=writeChain.then(()=>saveAtomic(target,value));writeChain=pending.catch(()=>{});return pending;};
 const saveSessionHistory=async()=>{try{await save();historyWarning='';}catch(e){historyWarning='Tilkoblingshistorikken kunne ikke lagres lokalt.';console.warn('WSET:',historyWarning);}};
 const decode=p=>transient.get(p.id)||(p.secret?crypt.decrypt(p.secret):{});
 const end=(reason='disconnect')=>{terminals.closeAll();let pending=Promise.resolve();try{session?.close();}finally{session=null;profileId=null;if(activeSession){activeSession.endedAt=new Date(clock()).toISOString();activeSession.endReason=reason;activeSession=null;pending=saveSessionHistory();}}return pending;};
 // One authenticated transport/account transaction at a time. Queue target-bound operations
 // instead of rejecting ordinary requests. A changed scope or connection is a real conflict.
 // The operation gate owns FIFO scheduling. This set is only cancellation/status metadata.
 const waiting=new Set();let activeTransport=null;
 const lock=(fn,{onWait,scopeOnly=false}={})=>{
  if(closed)return Promise.reject(Error('Servermodulen er avsluttet.'));
  const expectedScope=scope,expectedSession=session,expectedProfile=profileId,expectedConnection=activeSession?.id;
  const controller=new AbortController();waiting.add(controller);let wasWaiting=false;
  return new Promise((resolve,reject)=>{
   const lease=operationGate.run('server-io',async()=>{
    waiting.delete(controller);busy=true;
    let release;const active={done:new Promise(r=>{release=r;})};activeTransport=active;
    try{
     if(closed)throw Error('Servermodulen er avsluttet.');
     if(scope!==expectedScope||(!scopeOnly&&(session!==expectedSession||profileId!==expectedProfile||activeSession?.id!==expectedConnection)))throw Error('Servertilkoblingen er endret. Gjenta handlingen.');
     if(wasWaiting)onTransportStart();const value=await fn();resolve(value);
    }catch(e){reject(e);}
    finally{
     // A start command may return to the renderer immediately; its resource lease
     // survives until transfer, verification, history and cleanup actually finish.
     if(job)await job.done.catch(()=>{});
     busy=false;if(activeTransport===active)activeTransport=null;release();
    }
   },{signal:controller.signal,onWait:()=>{wasWaiting=true;onWait?.();onTransportWait();}});
   lease.catch(reject).finally(()=>waiting.delete(controller));
  });
 };
 const queueTarget=(expectedProfile,fn,options)=>{if(!session||profileId!==expectedProfile)return Promise.reject(Error('Aktiv serverprofil er endret.'));return lock(fn,options);};
 const whenIdle=()=>lock(()=>{}, {scopeOnly:true});
 const identity=()=>({scope,profileId,connection:activeSession?.id??null});
 const terminals=createTerminalSessions({identity,openShell:async(id,size)=>{const p=getProfile(id),s=connected();if(profileId!==id||p.protocol!=='sftp'||!p.fingerprint||typeof s.openShell!=='function')throw Error('Terminal krever verifisert SFTP med interaktiv SSH.');if(busy||job||waiting.size)throw Error('Vent til serveroverføringen er ferdig før terminalen åpnes.');return s.openShell(size);}});
 const diagnostics=(id,input,signal)=>lock(async()=>{signal?.throwIfAborted();const p=getProfile(id),s=connected();if(profileId!==id||p.protocol!=='sftp'||!p.fingerprint||s.fingerprint!==p.fingerprint||typeof s.diagnosticExec!=='function')throw Error('Diagnostikk krever verifisert SFTP med SSH.');const account=await s.realpath(p.accountRoot&&p.accountRoot!=='/'?p.accountRoot:'.');if(!account.startsWith('/')||account==='/')throw Error('Kontomappe må være konfigurert.');await assertAccount(s,account,{list:false});signal?.throwIfAborted();return runDiagnostics(s,account,input,signal);});
 const releaseIdle=async expected=>{if(!expected||activeSession?.id!==expected||busy||job||waiting.size||!session)return false;await end('idle');return true;};
 const connected=()=>{if(!session||session.isOpen?.()===false)throw Error('Koble til serveren først.');return session;};
 const listRaw=async(side,base)=>validSide(side)==='local'?localEntries(localPath(base)):connected().list(remotePath(base));
 const stat=async(side,base,name)=>(await listRaw(side,base)).find(x=>x.name===name);
 const makeDir=async(side,base,name)=>{const dest=join(side,base,name);if(side==='local')await fs.mkdir(dest);else await connected().mkdir(dest);};
 const remove=async(side,base,entry)=>{const dest=join(side,base,entry.name);if(side==='local'){if(entry.type==='directory')await fs.rmdir(dest);else await fs.unlink(dest);}else if(entry.type==='directory')await connected().rmdir(dest);else await connected().unlink(dest);};
 const snapshot=()=>{if(session?.isOpen?.()===false&&!job)void end('lost');return {profiles:store.profiles.map(p=>({...publicProfile(p),needsPassword:!p.keyFile&&!p.secret&&!transient.get(p.id)?.password})),connected:!!session,connectionId:activeSession?.id??null,profileId,busy:busy||!!job||!!waiting.size,waiting:waiting.size,active:!!job,queue:queue.map(({source,dest,base,...r})=>({...r})),history:structuredClone(store.history),sessions:structuredClone(store.sessions),historyWarning,defaultLocal:scope?(publishWorkspace?path.join(scope,'Publish'):scope):home,canRetry:!!lastRequest&&queue.some(retryable),transferInfo:job&&!job.publication?{connections:job.connections.size,requested:job.concurrency,warning:job.warning||''}:null};};
 async function setScope(root,projectId=null){const key=root||'';if(scope===key)return;return lock(async()=>{await end('scope');await writeChain;const newFile=path.join(dataRoot,createHash('sha256').update(projectId||key||'standalone').digest('hex')+'.json');let next;try{next=JSON.parse(await fs.readFile(newFile,'utf8'));if(!Array.isArray(next.profiles)||!Array.isArray(next.history))throw Error('Ugyldige serverinnstillinger.');}catch(e){if(e.code!=='ENOENT')throw e;next={profiles:[],history:[]};if(key){let seed;try{const {readSafeProjectFile}=await import('./safe-project-path.mjs');seed=JSON.parse(await readSafeProjectFile(key,'project/.secret-wset-portable-settings.json',{maxBytes:16*1024*1024}));}catch(e){if(e.code!=='ENOENT')throw e;}if(seed){const {portableSettings}=await import('./project-archive.mjs');const profiles=portableSettings(seed).profiles;next.profiles=profiles.map(p=>normalizeProfile({...p,keyFile:'',localRoot:''},{id:/^[a-f0-9-]{36}$/i.test(p.id||'')?p.id:randomUUID()}));if(new Set(next.profiles.map(p=>p.id)).size!==next.profiles.length)throw Error('Duplisert serverprofil i prosjektpakken.');await saveAtomic(newFile,{...next,sessions:[]});}}}if(key&&publishWorkspace)await (await import('./publish-workspace.mjs')).preparePublishFolder(key);next.sessions=Array.isArray(next.sessions)?next.sessions:[];let interrupted=false;for(const row of next.sessions){if(!row.endedAt&&!row.endReason){row.endReason='interrupted';interrupted=true;}}scope=key;file=newFile;store=next;historyWarning='';if(interrupted)await saveSessionHistory();transient.clear();queue=[];lastRequest=null;},{scopeOnly:true});}
 async function connectProfile(p,secrets=decode(p),{automatic=false}={}){if(automatic&&(p.protocol!=='sftp'||!p.fingerprint))throw Error('Serverens vertsnøkkel må verifiseres manuelt.');if(p.protocol==='ftp'&&!await confirm('ftp',{profile:publicProfile(p)}))throw Error('Ukryptert FTP ble avbrutt.');try{const s=await transportFactory(p,secrets,{trust:fp=>automatic?false:confirm('host',{profile:publicProfile(p),fingerprint:fp})});if(s.fingerprint&&p.fingerprint!==s.fingerprint){p.fingerprint=s.fingerprint;try{await save();}catch(e){s.close();throw e;}}return s;}catch(e){throw Error(safeError(e,secrets));}}
 async function saveProfile(input){return lock(async()=>{const old=input.id?getProfile(input.id):{};if(old.id===profileId)throw Error('Koble fra før profilen endres.');const p=normalizeProfile(input,old);const retained=p.secret||((old.id&&p.host===old.host&&p.port===old.port&&p.protocol===old.protocol&&p.username===old.username&&p.keyFile===old.keyFile)&&transient.get(old.id));const previous=retained?decode(old):{};
  const secrets={password:input.password!==undefined&&input.password!==''?String(input.password):previous.password||'',passphrase:input.passphrase!==undefined&&input.passphrase!==''?String(input.passphrase):previous.passphrase||''};if(input.clearSecret){secrets.password='';secrets.passphrase='';}if(Object.values(secrets).some(v=>!noControl(v)))throw Error('Passord og passordfrase kan ikke inneholde kontrolltegn.');
  if(input.remember&&(secrets.password||secrets.passphrase))p.secret=crypt.encrypt(secrets);else p.secret='';
  const backup=store.profiles;store.profiles=[...backup.filter(x=>x.id!==p.id),p];try{await save();}catch(e){store.profiles=backup;throw e;}if(p.secret)transient.delete(p.id);else transient.set(p.id,secrets);return publicProfile(p);
 });}
 async function connect(id,test=false,credentials,{provision=false,automatic=false}={}){return lock(async()=>{
  const p=getProfile(id),previous=decode(p);let secrets=previous;
  if(credentials!==undefined){if(!credentials||typeof credentials.password!=='string'||!credentials.password||credentials.password.length>4096||!noControl(credentials.password)||typeof credentials.remember!=='boolean')throw Error('Oppgi et gyldig passord.');secrets={...previous,password:credentials.password};}
  let encrypted;if(credentials?.remember)encrypted=crypt.encrypt(secrets); // Fail before connection if secure storage is unavailable.
  if(!test)await end('reconnect');let s;
  try{s=await connectProfile(p,secrets,{automatic});let start=p.remoteRoot;if(provision&&start==='/'&&s.realpath)start=remotePath(await s.realpath('.'));const rows=sorted(await diagnosticSession(s,secrets).list(start));
   if(credentials){const old=p.secret;p.secret=encrypted||'';try{await save();}catch(e){p.secret=old;throw e;}if(p.secret)transient.delete(id);else transient.set(id,secrets);}
   if(test){s.close();return {ok:true,count:rows.length};}session=s;profileId=id;activeSession={id:randomUUID(),profileId:p.id,profile:p.name,host:p.host,port:p.port,protocol:p.protocol,remoteRoot:start,startedAt:new Date(clock()).toISOString(),endedAt:null,endReason:null};store.sessions.unshift(activeSession);await saveSessionHistory();return {path:start,entries:rows,localRoot:scope?(publishWorkspace?path.join(scope,'Publish'):scope):p.localRoot||home};
  }catch(e){s?.close();const msg=safeError(e,secrets);if(/All configured authentication methods failed|authentication failed|Login incorrect|\b530\b/i.test(msg))throw Error('Autentisering avvist. Kontroller brukernavn, passord og eventuell SSH-nøkkel.');if(/ENOTFOUND|EAI_AGAIN|getaddrinfo/i.test(msg))throw Error('Finner ikke serverens vertsnavn.');if(/ECONNREFUSED/i.test(msg))throw Error('Serveren avviste tilkoblingen. Kontroller port og protokoll.');if(/ETIMEDOUT|timed out|timeout/i.test(msg))throw Error('Serveren svarte ikke innen tidsgrensen.');throw Error(msg);}
 });}

 async function list(side,base){if(side==='local'){const root=scope,target=localPath(base);if(root&&publishWorkspace&&target===path.join(root,'Publish'))await (await import('./publish-workspace.mjs')).preparePublishFolder(root);const entries=sorted(await localEntries(target));if(scope!==root)throw Error('Prosjektet er endret.');return {path:target,entries};}return lock(async()=>({path:remotePath(base),entries:sorted(await listRaw(side,base))}));}
 async function operation({side,base,action,names=[],name}){return lock(async()=>{validSide(side);base=side==='local'?localPath(base):remotePath(base);if(action==='mkdir'){const n=safeName(name);await makeDir(side,base,n);return;}const entries=await listRaw(side,base),selected=[...new Set(names.map(safeName))].map(n=>{const e=entries.find(x=>x.name===n);if(!e)throw Error('Filen finnes ikke: '+n);return e;});if(!selected.length)throw Error('Velg filer først.');
  if(action==='rename'){if(selected.length!==1)throw Error('Velg én fil.');if(entries.some(e=>e.name===name))throw Error('Navnet finnes allerede.');await (side==='local'?fs.rename(join(side,base,selected[0].name),join(side,base,name)):connected().rename(join(side,base,selected[0].name),join(side,base,name)));return;}
  if(action!=='delete')throw Error('Ukjent filoperasjon.');if(!await confirm('delete',{side,base,names:selected.map(e=>e.name)}))return;for(const e of selected)await remove(side,base,e);
 });}
 async function startTransfer({direction,local,remote,names,overwrite=false,mode=overwrite?'all':'missing',concurrency=4},retryPaths=null){return lock(async()=>{
  if(!['upload','download'].includes(direction))throw Error('Ugyldig retning.');if(!['sync','missing','all'].includes(mode))throw Error('Ugyldig overføringsmodus.');if(!Number.isInteger(concurrency)||concurrency<1||concurrency>8)throw Error('Velg 1–8 samtidige overføringer.');overwrite=mode!=='missing';const s=connected(),sourceSide=direction==='upload'?'local':'remote',destSide=direction==='upload'?'remote':'local';local=localPath(local);remote=remotePath(remote);const sourceBase=sourceSide==='local'?local:remote,destBase=destSide==='local'?local:remote;
  const selected=[...new Set((names||[]).map(safeName))];if(!selected.length)throw Error('Velg filer først.');
  if(!await confirm('transfer',{direction,sourceBase,destBase,names:selected,overwrite:!!overwrite,mode,concurrency}))return {started:false};
  const rows=await listRaw(sourceSide,sourceBase),planned=[];
  async function walk(entry,srcBase,dstBase){const source=join(sourceSide,srcBase,entry.name),dest=join(destSide,dstBase,entry.name);const row={id:randomUUID(),name:entry.name,direction,source,dest,base:dstBase,size:entry.type==='file'?entry.size:0,sourceModified:entry.modified||null,bytes:0,status:'waiting',type:entry.type,speed:0,eta:null,error:''};planned.push(row);if(entry.type==='directory'){for(const child of sorted(await listRaw(sourceSide,source)))await walk(child,source,dest);}}
  for(const name of selected){const entry=rows.find(e=>e.name===name);if(!entry)throw Error('Kilden finnes ikke: '+name);await walk(entry,sourceBase,destBase);}
  queue=retryPaths?planned.filter(r=>retryPaths.some(p=>r.dest===p||(r.type==='directory'&&p.startsWith(r.dest+(destSide==='local'?path.sep:'/'))))):planned;
  lastRequest={direction,local,remote,names:selected,overwrite:!!overwrite,mode,concurrency,profileId};const profile=getProfile(profileId);const task={cancelled:false,session:s,connections:new Set([s]),profile:publicProfile(profile),connectionProfile:{...profile},secrets:decode(profile),overwrite:!!overwrite,mode,concurrency,blocked:new Set(),scope};task.started=clock();task.id=randomUUID();task.sessionId=activeSession?.id;job=task;
  // Defer until lock has returned; browse commands stay disabled while job exists.
  task.done=Promise.resolve().then(()=>run(task)).catch(e=>{console.warn('WSET overføringslogg:',e.message);}).finally(()=>{for(const connection of task.connections)if(connection!==s)try{connection.close();}catch{}job=null;});trackTask(task);return {started:true,count:queue.length};
 });}
 /** Internal publication entrypoint: never exposed as arbitrary renderer paths. */
 async function resolveProvisionAccount(input,webRoot,expectedProfile){return lock(async()=>{
  if(profileId!==expectedProfile)throw Error('Aktiv servertilkobling er endret.');const p=getProfile(profileId),s=diagnosticSession(connected(),decode(p));
  return (await resolveServerTarget(s,p,{accountRoot:input,webRoot})).account;
 });}
 // Verify the account directory independently of a website or installed service.
 async function resolveTaskAccount(expectedProfile){return lock(async()=>{
  const p=getProfile(expectedProfile),raw=connected();if(profileId!==expectedProfile||p.protocol!=='sftp'||!p.fingerprint||raw.fingerprint!==p.fingerprint)throw Error('Verifisert SFTP kreves.');
  const requested=p.accountRoot||'/',account=await raw.realpath(requested==='/'?'.':requested);if(typeof account!=='string'||!/^\/home\/[a-z0-9][a-z0-9_-]*$/.test(account))throw Error('Kontomappen samsvarer ikke med en Alwaysdata-konto.');await assertAccount(raw,account);return account;
 });}
 async function propertyLifecycleTarget(expectedProfile,{create=false}={}){return lock(async()=>{if(profileId!==expectedProfile)throw Error('Aktiv serverprofil er endret.');const p=getProfile(profileId),raw=connected();return inspectDevelopmentTarget(diagnosticSession(raw,decode(p)),p,{create});});}
 // Dedicated access recovery: no ownership changes, runtime upload, or database operations.
 async function recoverAnalytics({account,web,origin},expectedProfile,{approve,prepare,progress}){return lock(async()=>{
  reportProgress(progress,'runtime');
  const profile=getProfile(profileId),raw=connected();
  if(profileId!==expectedProfile||!['sftp','ftps'].includes(profile.protocol))throw Error('Analytics-gjenoppretting krever valgt, sikker SFTP- eller FTPS-tilkobling.');
  const s=diagnosticSession(raw,decode(profile));
  if(profile.protocol==='sftp'&&(!profile.fingerprint||raw.fingerprint!==profile.fingerprint))throw Error('Analytics: SFTP-vertsnøkkelen er ikke verifisert.');
  const resolved=await resolveServerTarget(s,profile,{accountRoot:account,webRoot:posix.basename(web)});if(resolved.account!==account||resolved.web!==web)throw Error('Analytics: servermålet er endret.');
  await fs.mkdir(tempRoot,{recursive:true});const staging=await fs.mkdtemp(path.join(tempRoot,'wset-analytics-recovery-'));
  try{
   const info=await inspectAnalyticsRecovery(s,{account,web,origin},staging);
   const summary={siteId:info.siteId,origin,backend:info.backend,scopes:info.scopes,enabled:info.enabled};
   reportProgress(progress,'approval');if(!await approve(summary))return {started:false};
   const candidate=await prepare({...summary,readKeyHash:info.readKeyHash});
   await candidate.preflight();
   const bytes=info.replacement(candidate.token),source=path.join(staging,'config.new'),id=randomUUID();
   const hash=b=>createHash('sha256').update(b).digest('hex');
   await fs.writeFile(source,bytes,{flag:'wx',mode:0o600});
   const row={id,dest:info.dest,type:'file',policy:'replace',source,size:bytes.length,sourceHash:hash(bytes),expectedHash:hash(info.old),private:true,atomicReplace:true,status:'waiting'};
   const recheck=async expected=>{const actual=await inspectAnalyticsRecovery(s,{account,web,origin},staging);if(actual.siteId!==info.siteId||actual.markerHash!==info.markerHash||hash(actual.old)!==expected)throw Error('Analytics: serverens konfigurasjon eller databaseidentitet er endret under gjenoppretting.');};
   const result=await runPublicationTransaction({session:s,account,rows:[row],staging,profile:{id:profile.id,host:profile.host,port:profile.port,protocol:profile.protocol,username:profile.username},journalDir:path.join(dataRoot,'publication-recovery'),cancelled:()=>false,clock,progress,beforeActivate:()=>recheck(hash(info.old)),beforeCommit:async()=>{await recheck(hash(bytes));await candidate.verify();await recheck(hash(bytes));}});
   if(!result.committed||result.recovery)throw Error(safeError(row.error||'Analytics-gjenoppretting ble ikke fullført. Kontroller serveren og prøv igjen.',decode(profile)));
   const verification=await candidate.finish();return {started:true,changed:!info.old.equals(bytes),siteId:info.siteId,verification};
  }finally{await fs.rm(staging,{recursive:true,force:true});}
 });}
 async function maintainAnalytics(target,expectedProfile,options){return lock(async()=>{
  const raw=connected(),profile=getProfile(profileId);if(profileId!==expectedProfile||!['sftp','ftps'].includes(profile.protocol))throw Error('Analytics krever verifisert SFTP eller FTPS.');
  if(profile.protocol==='sftp'&&(!profile.fingerprint||raw.fingerprint!==profile.fingerprint))throw Error('Analytics: SFTP-vertsnøkkelen er ikke verifisert.');
  const resolved=await resolveServerTarget(diagnosticSession(raw,decode(profile)),profile,{accountRoot:target.account,webRoot:posix.basename(target.web)});if(resolved.account!==target.account||resolved.web!==target.web)throw Error('Analytics: servermålet er endret.');
  await fs.mkdir(tempRoot,{recursive:true});const staging=await fs.mkdtemp(path.join(tempRoot,'wset-analytics-update-'));
  try{return await maintainAnalyticsRuntime({...options,target,session:diagnosticSession(raw,decode(profile)),staging,journalDir:path.join(dataRoot,'publication-recovery'),profile:{id:profile.id,host:profile.host,port:profile.port,protocol:profile.protocol,username:profile.username}});}finally{await fs.rm(staging,{recursive:true,force:true});}
 });}
 async function deleteAnalyticsKeyword(target,expectedProfile,options){return lock(async()=>{
  const raw=connected(),profile=getProfile(profileId);if(profileId!==expectedProfile||profile.protocol!=='sftp'||!profile.fingerprint||raw.fingerprint!==profile.fingerprint)throw Error('Sletting krever verifisert SFTP med SSH/PHP CLI.');
  const resolved=await resolveServerTarget(diagnosticSession(raw,decode(profile)),profile,{accountRoot:target.account,webRoot:posix.basename(target.web)});if(resolved.account!==target.account||resolved.web!==target.web)throw Error('Analytics: servermålet er endret.');
  await fs.mkdir(tempRoot,{recursive:true});const staging=await fs.mkdtemp(path.join(tempRoot,'wset-analytics-keyword-'));try{return await deleteAnalyticsKeywordOnServer({...options,target,session:diagnosticSession(raw,decode(profile)),staging});}finally{await fs.rm(staging,{recursive:true,force:true});}
 });}
 async function withPrivateProvision(expectedProfile,fn){return lock(async()=>{if(profileId!==expectedProfile)throw Error('Aktiv serverprofil er endret.');const profile=getProfile(profileId),s=connected();if(profile.protocol!=='sftp'||!profile.fingerprint||s.fingerprint!==profile.fingerprint||typeof s.privatePhp!=='function')throw Error('Privat moduloppsett krever verifisert SFTP med SSH/PHP CLI.');return fn({session:s,profile:publicProfile(profile),...await resolveServerTarget(diagnosticSession(s,decode(profile)),profile),journalDir:path.join(dataRoot,'publication-recovery')});});}
 // Module-only updates share the server-manager lock and publication recovery journal.
 async function withModuleDeployment(expectedProfile,fn,options){return queueTarget(expectedProfile,async()=>{
  if(profileId!==expectedProfile)throw Error('Aktiv serverprofil er endret.');
  const profile=getProfile(profileId),raw=connected();
  if(profile.protocol!=='sftp'||!profile.fingerprint||raw.fingerprint!==profile.fingerprint||!raw.lstat||!raw.realpath)throw Error('Moduloppdatering krever verifisert SFTP.');
  const s=diagnosticSession(raw,decode(profile)),target=await resolveServerTarget(s,profile);
  return fn({session:s,profile:publicProfile(profile),...target,getPropertyCommitHttp,journalDir:path.join(dataRoot,'publication-recovery')});
 },options);}
 async function repairContact(target,expectedProfile,{owner,bytes,approve}){return lock(async()=>{
  const raw=connected(),profile=getProfile(profileId);if(profileId!==expectedProfile||!['sftp','ftps'].includes(profile.protocol))throw Error('SMTP-reparasjon krever aktiv SFTP- eller FTPS-tilkobling.');
  if(profile.protocol==='sftp'&&(!profile.fingerprint||raw.fingerprint!==profile.fingerprint))throw Error('SMTP: SFTP-vertsnøkkelen er ikke verifisert.');
  if(!profile.accountRoot||!profile.webRoot)throw Error('Definer kontomappe og offentlig webrot under Server / FTP → Tilkoblinger.');
  const configured=await resolveServerTarget(diagnosticSession(raw,decode(profile)),profile,{accountRoot:target.account,webRoot:target.webRoot});
  if(target.web!==configured.web||target.account!==configured.account)throw Error('SMTP: installasjonsmålet samsvarer ikke med aktiv serverprofil.');
  if(!Buffer.isBuffer(bytes)||bytes.length>10000)throw Error('Ugyldig SMTP-konfigurasjon.');
  const s=diagnosticSession(raw,decode(profile));await assertAccount(s,target.account);
  await fs.mkdir(tempRoot,{recursive:true});const staging=await fs.mkdtemp(path.join(tempRoot,'wset-contact-repair-'));
  try{const row=await contactRepairRow(s,target,owner,bytes,staging);if(!await approve())return {started:false};
   const result=await runPublicationTransaction({session:s,account:target.account,rows:[row],staging,profile:{id:profile.id,host:profile.host,port:profile.port,protocol:profile.protocol,username:profile.username},journalDir:path.join(dataRoot,'publication-recovery'),cancelled:()=>false,clock,beforeActivate:()=>checkContactOwner(s,target,owner,staging,{requireOwned:true})});
   if(!result.committed||result.recovery)throw Error('SMTP-reparasjon ikke fullført. '+(result.recovery?'Manuell gjenoppretting kan være nødvendig.':safeError(row.error||'Kontroller serveren.',decode(profile))));
   return {started:true,installed:true};
  }finally{await fs.rm(staging,{recursive:true,force:true});}
 });}
 async function startPublication(plan,expectedProfile,context={}){return lock(async()=>{
  const raw=connected(),p=getProfile(profileId),s=diagnosticSession(raw,decode(p));if(profileId!==expectedProfile)throw Error('Aktiv servertilkobling er endret.');
  if(['New','Existing'].includes(plan.kind)||context.propertyTransactionData||context.recoveredPropertyTarget||plan.requiresUniversalRuntime)throw Error('Gammel direkte XML-publisering er avviklet. Bruk Property Service.');
  if(!plan.rows.length&&plan.kind!=='security')throw Error('Ingen filer å overføre.');
  if(plan.kind==='analytics'&&!['sftp','ftps'].includes(p.protocol))throw Error('Analytics krever SFTP eller FTPS.');
  if(plan.kind==='security'&&(p.protocol!=='sftp'||typeof s.lstat!=='function'||typeof s.realpath!=='function'))throw Error('Serverbeskyttelse krever SFTP med kanonisk fil- og lenkekontroll.');
  if(context.enforceTarget||p.accountRoot){const target=await resolveServerTarget(s,p,{accountRoot:plan.account,webRoot:plan.webRoot});if(plan.account!==target.account||plan.web!==target.web)throw Error('Publiseringsplanen har utdatert servermål. Klargjør på nytt.');}
  await assertAccount(s,remotePath(plan.account));
  let initialImportTargets=null;
  await fs.mkdir(tempRoot,{recursive:true});const scan=await fs.mkdtemp(path.join(tempRoot,'wset-ownership-'));try{
   plan=await preflightPropertyGateway(s,plan,{remoteEntry,remoteBytes,local:scan,allowDevelopmentRecovery:context.allowPropertyRecovery===true&&developmentRecoveryAllowed(p,raw,plan),requestInstallation:context.requestPropertyInstallation});
   if(['Furniture','website'].includes(plan.kind)){
    const targets=normalizeImportTargets(p.importTargets,p.accountRoot),server=await readPublicationImportTargets(s,plan.account,scan);
    initialImportTargets=server;
    if(plan.kind==='website'){
     if(JSON.stringify(targets)!==JSON.stringify(server)){
      if(p.protocol!=='sftp'||!p.fingerprint||raw.fingerprint!==p.fingerprint)throw Error('Endring av målmapper krever verifisert SFTP.');
      // Never abandon an existing catalogue when changing a directory.
      for(const k of Object.keys(targets))if(targets[k]!==server[k]){const old=posix.join(plan.account,server[k]),e=await remoteEntry(s,old);if(e&&(e.type!=='directory'||(await s.list(old)).length))throw Error('Eksisterende data i '+server[k]+'. Flytting av målmappe må avklares før publisering.');}
      if(!plan.rows.some(r=>r.dest===posix.join(plan.account,'app/properties/cbpm-xml-folders.php')&&r.bytes?.toString('utf8').includes('WSET-import-targets-v240')))throw Error('Oppdater nettsidemalen før egendefinerte målmapper brukes.');
     }
     if(JSON.stringify(targets)!==JSON.stringify(DEFAULT_IMPORT_TARGETS)||JSON.stringify(targets)!==JSON.stringify(server)){const rel=IMPORT_TARGET_FILE,old=(await remoteEntry(s,posix.join(plan.account,'storage')))?.type==='directory'&&(await remoteEntry(s,posix.join(plan.account,'storage/property')))?.type==='directory'?await remoteBytes(s,posix.join(plan.account,rel),scan,65536,plan.account):null;plan={...plan,rows:[...plan.rows,{dest:posix.join(plan.account,rel),type:'file',bytes:Buffer.from(JSON.stringify(targets,null,2)+'\n'),policy:'replace',expectedHash:old?createHash('sha256').update(old).digest('hex'):null,private:true,phase:7}]};}
    }else if(JSON.stringify(targets)!==JSON.stringify(server))throw Error('Målmappene på serveren avviker fra profilen. Publiser oppdatert mal én gang før nye målmapper brukes.');
    plan={...plan,importTargets:targets,rows:plan.rows.map(r=>r.dest.startsWith(plan.account.replace(/\/$/,'')+'/')?{...r,dest:posix.join(plan.account,mapImportPublicationPath(r.dest.slice(plan.account.replace(/\/$/,'').length+1),targets))}:r)};
   }
   if(plan.kind==='security'){if(!context.security||!context.projectId)throw Error('Mangler godkjent sikkerhetsoppsett.');plan=await securityServerPlan(s,plan,scan,{...context.security,owner:context.projectId,assertPolicyApproved:context.securityPolicyApproval});}
   plan=await analyticsServerPlan(s,plan,context.analytics,scan,p.protocol);
   plan=await preserveSecurityPolicy(s,plan,scan,context.projectId||createHash('sha256').update(scope||'standalone').digest('hex'),p.protocol,context.securityPolicyApproval);
   if(plan.kind==='website'&&context.contactConfig){
    if(!['sftp','ftps'].includes(p.protocol))throw Error('Privat SMTP-konfigurasjon krever SFTP eller FTPS.');
    if(!Buffer.isBuffer(context.contactConfig)||context.contactConfig.length>10000)throw Error('Ugyldig privat SMTP-konfigurasjon.');
    await checkContactOwner(s,plan,context.projectId||createHash('sha256').update(scope||'standalone').digest('hex'),scan);
    const target=posix.join(plan.account,'cbpm-contact-config.php');
    if(target.startsWith(plan.web+'/'))throw Error('SMTP-konfigurasjon kan ikke ligge i offentlig webrot.');
    plan={...plan,rows:[...plan.rows,{dest:target,type:'file',policy:'replace',bytes:context.contactConfig,private:true,contactSecret:true,phase:6}]};
   }
   plan=await ownershipPlan(s,plan,context.projectId||createHash('sha256').update(scope||'standalone').digest('hex'),scan);
   if(plan.kind==='Furniture')plan=await mergeFurniturePublication(s,plan,scan);
  }finally{await fs.rm(scan,{recursive:true,force:true});}
  const directories=new Map(),files=new Set(),planned=[],dirChecks=new Map();
  const account=remotePath(plan.account),web=remotePath(plan.web);
  async function verifyImportConfiguration(staging,activated=false){
   if(!initialImportTargets)return;const actual=await readPublicationImportTargets(s,account,staging),expected=activated?plan.importTargets:initialImportTargets;
   if(JSON.stringify(actual)!==JSON.stringify(expected))throw Error('Målmapper endret under publisering. Klargjør på nytt.');
   if(!activated&&plan.kind==='website')for(const k of Object.keys(expected))if(expected[k]!==plan.importTargets[k]){const old=posix.join(account,expected[k]),e=await remoteEntry(s,old);if(e&&(e.type!=='directory'||(await s.list(old)).length))throw Error('Eksisterende data i '+expected[k]+'. Flytting av målmappe må avklares før publisering.');}
  }
  const owner=context.projectId||createHash('sha256').update(scope||'standalone').digest('hex');
  const ownershipRow=['website','analytics'].includes(plan.kind)?plan.rows.find(r=>r.dest===posix.join(account,'.wset-publication-ownership.json')):null;
  if(['website','analytics'].includes(plan.kind)&&!ownershipRow)throw Error('Publiseringsplanen mangler eierskapsmanifest. Ingen filer er endret.');
  async function existingDir(dir){if(dir===account)return true;if(!dir.startsWith(account==='/'?'/':account+'/'))throw Error('Serversti utenfor kontomappen: '+dir);if(dirChecks.has(dir))return dirChecks.get(dir);const parent=posix.dirname(dir);if(!await existingDir(parent)){dirChecks.set(dir,false);return false;}const e=await remoteEntry(s,dir);if(e&&e.type!=='directory')throw Error('Serversti er ikke en vanlig mappe: '+dir);dirChecks.set(dir,!!e);return !!e;}
  if(!await existingDir(account)||!await existingDir(web))throw Error('Kontomappen og webroten må finnes på serveren. Kontroller tilkoblingens stier.');
  if(plan.kind==='website'){const dir=posix.join(account,'app/assistant/snapshot');if(await existingDir(dir)&&(await s.list(dir)).some(x=>x.name==='universal-runtime.json'))throw Error('Serveren har en universell assistent-runtime. Steng nettstedet og følg manuell tilbakeføringsinstruks før direkte publisering.');}
  async function addDir(dir){if(dir===account||dir===web||directories.has(dir))return;if(!dir.startsWith(account==='/'?'/':account+'/'))throw Error('Ugyldig publiseringssti.');await addDir(posix.dirname(dir));const exists=await existingDir(dir);directories.set(dir,{exists});if(!exists)planned.push({dest:dir,type:'directory',policy:'preserve'});}
  // First collect directory rows, then ordered files. No write occurs during planning.
  for(const item of plan.rows){const dest=remotePath(item.dest);if(!dest.startsWith(account==='/'?'/':account+'/')||dest===web||dest===account)throw Error('Ugyldig publiseringssti.');if(item.type==='directory'){await addDir(dest);continue;}if(files.has(dest))throw Error('Duplisert publiseringssti: '+dest);files.add(dest);await addDir(posix.dirname(dest));}
  for(const item of plan.rows){if(item.type==='directory')continue;planned.push(item);}
  const fileCount=planned.filter(x=>x.type==='file').length,removeCount=planned.filter(x=>x.type==='delete').length;
  const preserved=planned.filter(x=>x.policy==='preserve'&&x.type==='file').length;
  reportProgress(context.progress,'approval');if(!await confirm('publication',{profile:publicProfile(p),account,web,kind:plan.kind,fileCount,removeCount,removePaths:planned.filter(x=>x.type==='delete').map(x=>x.dest),preserved,pendingRemoval:plan.pendingRemoval,replaceSupplier:plan.replaceSupplier,contactConfig:!!context.contactConfig,securityOrigin:plan.security?.origin,securityAction:plan.security?.action,postPublication:context.postPublicationSummary,propertyRecovery:plan.propertyRecovery}))return {started:false};
  if(plan.propertyInstallation){if(typeof context.onPropertyInstallApproved!=='function')throw Error('Sikker lokal lagring av Property Service-tilkobling mangler.');await context.onPropertyInstallApproved({url:plan.propertyInstallation.url,token:plan.propertyInstallation.token,projectId:plan.propertyInstallation.projectId});}
  await fs.mkdir(tempRoot,{recursive:true});const staging=await fs.mkdtemp(path.join(tempRoot,'wset-publish-'));
  try{queue=[];for(const item of planned){const id=randomUUID(),source=path.join(staging,id),name=posix.basename(item.dest);if(item.type==='file')await fs.writeFile(source,item.bytes,{flag:'wx',mode:0o600});queue.push({id,name,direction:'upload',source,dest:item.dest,base:posix.dirname(item.dest),size:item.type==='file'?item.bytes.length:0,bytes:0,status:'waiting',type:item.type,policy:item.policy,...(Object.hasOwn(item,'expectedHash')?{expectedHash:item.expectedHash}:{}),sourceHash:item.type==='file'?createHash('sha256').update(item.bytes).digest('hex'):null,private:!!item.private,...(item.contactSecret?{contactSecret:true}:{}),displayPath:item.dest,speed:0,eta:null,error:''});}
   lastRequest=null;const task={cancelled:false,session:s,profile:publicProfile(p),secrets:decode(p),overwrite:true,blocked:new Set(),publication:true,kind:plan.kind,staging,account};task.started=clock();task.id=randomUUID();task.sessionId=activeSession?.id;job=task;
   const publicationRoot=scope;let unexpectedFailure=false;
   task.done=Promise.resolve().then(async()=>{const result=await runPublicationTransaction({session:s,account,rows:queue,staging,profile:{id:p.id,host:p.host,port:p.port,protocol:p.protocol,username:p.username},journalDir:path.join(dataRoot,'publication-recovery'),cancelled:()=>task.cancelled,clock,progress:context.progress,importTargets:plan.importTargets,beforeActivate:async()=>{await verifyImportConfiguration(staging);if(plan.kind==='analytics'&&context.analytics?.requireEmptyStorage)await assertEmptyAnalyticsStorage(s,account);},beforeCommit:async()=>{await verifyImportConfiguration(staging,true);if(plan.propertyRecovery)task.propertyRecoveryVerification=await verifyPropertyRecovery(s,plan,{remoteEntry,remoteBytes,local:staging,fetcher:propertyRecoveryFetcher,verifyExisting:context.verifyExistingProperty});if(plan.kind==='property-service'){if(typeof context.verifyPropertyService!=='function')throw Error('Mangler autentisert tjenestekontroll.');task.verification=await context.verifyPropertyService(plan.propertyInstallation);}if(ownershipRow){const live=await readPublicationOwnership(s,{account,web},owner,staging,{required:true});if(!live.raw.equals(ownershipRow.bytes))throw Error('Eierskapsmanifestet avviker etter publisering.');}if(plan.kind==='security')task.verification=await verifySecurityActivation(s,plan,staging);}});task.committed=result.committed;if(!result.committed||result.recovery)unexpectedFailure=true;for(const row of queue)store.history.unshift({id:row.id,sessionId:task.sessionId,type:row.type,jobId:task.id,name:row.displayPath,direction:'upload',source:'WSET publisering',dest:row.dest,size:row.size,status:row.status,error:row.error?safeError(row.error,task.secrets):'',profile:task.profile.name,at:new Date(clock()).toISOString()});await save();if(result.committed&&!result.recovery&&plan.kind==='website'&&context.afterUniversalPublish)try{await context.afterUniversalPublish();}catch{console.warn('WSET: modulens etterpubliseringskontroll ikke fullført.');}if(result.committed&&!result.recovery&&plan.analyticsSetup&&context.verifyAnalytics)task.verification=await context.verifyAnalytics(plan.analyticsSetup);task.result=result;let postSecurityReady=!context.publishedSecurity;if(result.committed&&!result.recovery&&plan.kind==='website'&&context.publishedSecurity){const v=context.publishedSecurity;let status;try{status=await verifyPublishedSecurity(s,plan,staging,{owner:context.projectId,origin:v.origin,locale:v.locale,locales:v.locales,assertPolicyApproved:context.securityPolicyApproval,fetcher:v.fetcher||fetch});}catch{status={state:'not-verified',origin:v.origin,at:new Date().toISOString(),headersVerified:false,accessVerified:false,message:'Serverpolicy eller publiserte sikkerhetsheadere kunne ikke verifiseres.'};}postSecurityReady=status.state==='verified';try{await v.report(status);}catch{console.warn('Website Security: status etter publisering kunne ikke lagres.');}}if(result.committed&&!result.recovery&&plan.kind==='website'&&context.verifySecurity)try{await context.verifySecurity();}catch{console.warn('Website Security: live-kontroll ikke fullført.');}if(result.committed&&!result.recovery&&plan.kind==='website'&&context.postPublication)try{await context.postPublication({session:raw,profile:publicProfile(p),plan,ready:postSecurityReady});}catch{console.warn('WSET: automatisk modulhandling ikke fullført; kontroller modulstatus.');}}).catch(e=>{unexpectedFailure=true;console.warn('WSET publiseringslogg:',e.message);}).finally(async()=>{try{if(!['analytics','security','property-service'].includes(plan.kind))await onPublicationComplete({root:publicationRoot,kind:plan.kind,digest:context.digest,inputDigest:context.inputDigest,...publicationOutcome(queue,{cancelled:task.cancelled&&!task.committed,unexpectedFailure})});}catch(e){console.warn('WSET prosjektlogg:',e.message);}finally{await fs.rm(staging,{recursive:true,force:true}).catch(()=>{});job=null;}});trackTask(task);if(['analytics','security','property-service'].includes(plan.kind)){await task.done;const failed=queue.find(r=>r.status==='failed'&&r.error!=='Tilbakeført etter avbrutt publisering.')||queue.find(r=>r.status==='failed');if(!task.result?.committed||task.result.recovery||unexpectedFailure)throw Error(safeError(failed?.error||(plan.kind==='property-service'?'Property Service-installasjonen ble ikke fullført. Kontroller Historikk.':plan.kind==='security'?'Sikkerhetsinstallasjonen ble ikke fullført. Kontroller overføringskøen.':'Analytics-installasjonen ble ikke fullført. Kontroller overføringskøen.'),task.secrets));return {started:true,count:queue.length,verification:task.verification};}return {started:true,count:queue.length,pendingRemoval:!!plan.pendingRemoval};
  }catch(e){queue=[];await fs.rm(staging,{recursive:true,force:true});throw e;}
 });}
 // Manual transfers only. Managed publication retains its transaction and hash verification.
 async function run(task){
  const primary=task.session,blocked=task.blocked,sourceSide=queue[0]?.direction==='download'?'remote':'local',destSide=sourceSide==='local'?'remote':'local',sep=destSide==='local'?path.sep:'/';
  const initial=new Map();const receipts=store.transferReceipts&&typeof store.transferReceipts==='object'&&!Array.isArray(store.transferReceipts)?store.transferReceipts:(store.transferReceipts={});
  const keyFor=row=>createHash('sha256').update(JSON.stringify([task.profile.id,task.profile.host,task.profile.port,task.profile.protocol,task.profile.username,task.profile.fingerprint,task.profile.remoteRoot,row.direction,row.source,row.dest])).digest('hex');
  const remoteListing=async(s,base)=>s.list(remotePath(base));
  const destEntries=async(s,base)=>{if(!initial.has(base)){const rows=destSide==='local'?await localEntries(base):await remoteListing(s,base);initial.set(base,new Map(rows.map(e=>[e.name,e])));}return initial.get(base);};
  const readEntry=async(s,side,base,name)=>side==='local'?fileStat(join(side,base,name)):(await remoteListing(s,base)).find(e=>e.name===name);
  const mark=(row,status,error='',noRetry=false)=>{row.status=status;row.error=error;row.noRetry=noRetry;if(status==='done'||noRetry)row.eta=0;};
  function fromPublish(row){if(!task.scope||!publishWorkspace||row.direction!=='upload')return false;const rel=path.relative(path.join(task.scope,'Publish'),row.source);return rel!=='..'&&!rel.startsWith('..'+path.sep)&&!path.isAbsolute(rel);}
  function protectedPath(row){if(sourceSide!=='local'||!task.scope||!publishWorkspace)return '';const rel=path.relative(path.join(task.scope,'Publish'),row.source);if(!rel||rel==='..'||rel.startsWith('..'+path.sep)||path.isAbsolute(rel))return '';const parts=rel.split(path.sep).map(x=>x.toLowerCase());if(isPropertyTestArtifact(rel))return 'test';if(parts[0]==='storage'&&parts[1]==='analytics')return 'block';if(['storage','config'].includes(parts[0]))return 'preserve';return '';}
  function precheck(row){if(row.direction==='upload'&&(task.mode==='sync'||fromPublish(row))&&isManagedPropertyTransferPath(row.dest,task.connectionProfile)){mark(row,'skipped','Beskyttet eiendomsregister – overføres kun via Eiendommer.',true);return false;}if(task.cancelled){mark(row,'cancelled');return false;}if([...blocked].some(b=>row.dest===b||row.dest.startsWith(b+sep))){mark(row,'skipped','Overordnet mappe kunne ikke overføres.');return false;}if(row.type==='link'){mark(row,'skipped','Symbolske lenker og spesialfiler overføres ikke.',true);return false;}if(protectedPath(row)==='test'){mark(row,'skipped','Testdata følger ikke med Publish-overføring.',true);return false;}if(protectedPath(row)==='block'){mark(row,'skipped','Beskyttet statistikkdata følger ikke med Publish-overføring.',true);return false;}return true;}
  // Create parent directories in order before starting independent file workers.
  for(const row of queue.filter(r=>r.type==='directory')){if(!precheck(row))continue;try{row.status='running';const entries=await destEntries(primary,row.base),existing=entries.get(row.name);if(existing&&existing.type!=='directory')throw Error('Destinasjonen er ikke en mappe.');if(!existing){if(destSide==='local')await fs.mkdir(row.dest);else await primary.mkdir(row.dest);entries.set(row.name,{name:row.name,type:'directory'});initial.set(row.dest,new Map());}mark(row,'done');}catch(e){mark(row,task.cancelled?'cancelled':'failed',safeError(e,task.secrets));blocked.add(row.dest);}}
  // Prime listings sequentially: never issue concurrent FTP commands on one connection.
  const files=queue.filter(r=>r.type!=='directory'),ready=[];
  for(const row of files){if(!precheck(row))continue;try{
    const existing=(await destEntries(primary,row.base)).get(row.name),preserve=protectedPath(row)==='preserve';
    if(existing&&(existing.type!=='file'||!task.overwrite||preserve)){mark(row,'skipped',preserve?'Eksisterende driftsfil beholdt.':'Filen finnes allerede.',preserve||existing.type!=='file');continue;}
    // Avoid opening extra FTP sessions for a fully unchanged upload.
    const receipt=receipts[keyFor(row)];if(sourceSide==='local'&&task.mode==='sync'&&existing?.type==='file'&&existing.size===row.size&&existing.modified&&receipt?.remoteModified===existing.modified&&receipt.size===row.size){const source=await fileStat(row.source);if(!source||source.type!=='file'||source.size!==row.size||(row.sourceModified&&source.modified!==row.sourceModified))throw Error('Kildefilen er endret siden overføringen ble planlagt.');const hash=await hashFile(row.source);if(task.cancelled){mark(row,'cancelled');continue;}if(hash===receipt.localHash&&sameEntry(source,await fileStat(row.source))){mark(row,'skipped','Uendret siden størrelseskontrollert overføring.',true);continue;}}
    ready.push(row);
   }catch(e){mark(row,task.cancelled?'cancelled':'failed',safeError(e,task.secrets));}}
  const wanted=Math.min(task.concurrency,ready.length);for(let i=1;i<wanted&&!task.cancelled;i++){try{const extra=await transportFactory(task.connectionProfile,task.secrets,{trust:async()=>false});if(task.cancelled){extra.close();break;}if(task.connectionProfile.fingerprint&&extra.fingerprint!==task.connectionProfile.fingerprint){extra.close();throw Error('Vertsidentiteten samsvarer ikke.');}task.connections.add(extra);}catch(e){task.warning='Serveren godtok ikke flere tilkoblinger. Fortsetter med '+task.connections.size+'.';break;}}
  async function process(row,s){let tmp=null;const key=keyFor(row);try{
    if(!precheck(row))return;row.status='running';const existing=initial.get(row.base).get(row.name),preserve=protectedPath(row)==='preserve';
    if(existing&&(existing.type!=='file'||!task.overwrite||preserve)){mark(row,'skipped',preserve?'Eksisterende driftsfil beholdt.':'Filen finnes allerede.',preserve||existing.type!=='file');return;}
    const sourceParent=sourceSide==='local'?path.dirname(row.source):posix.dirname(row.source);
    const source=await readEntry(s,sourceSide,sourceParent,row.name);if(!source||source.type!=='file'||source.size!==row.size||(row.sourceModified&&source.modified!==row.sourceModified))throw Error('Kildefilen er endret siden overføringen ble planlagt.');
    const localFile=sourceSide==='local'?row.source:row.dest,remoteEntry=sourceSide==='local'?existing:source,receipt=receipts[key];
    let localHash=null;if(sourceSide==='local'||(existing?.type==='file'&&task.mode==='sync'))localHash=await hashFile(localFile);
    // Skip only on a previous successful transfer, unchanged local content and usable remote metadata.
    if(task.mode==='sync'&&existing?.type==='file'&&existing.size===row.size&&remoteEntry?.modified&&receipt?.remoteModified===remoteEntry.modified&&receipt.size===row.size&&receipt.localHash===localHash){mark(row,'skipped','Uendret siden størrelseskontrollert overføring.',true);return;}
    delete receipts[key];if(task.cancelled)throw Error('Avbrutt.');
    const name='.wset-transfer-'+randomUUID()+'.part';tmp=join(destSide,row.base,name);const start=clock();const report=bytes=>{row.bytes=Math.min(row.size,Math.max(0,bytes));const secs=(clock()-start)/1000;row.speed=secs>0?row.bytes/secs:0;row.eta=row.speed>0?(row.size-row.bytes)/row.speed:null;};
    if(row.direction==='upload')await s.upload(row.source,tmp,report);else await s.download(row.source,tmp,report);
    if(task.cancelled)throw Error('Avbrutt.');
    if(sourceSide==='local'){const latest=await fileStat(row.source);if(!sameEntry(source,latest)||await hashFile(row.source)!==localHash)throw Error('Kildefilen endret seg under overføringen.');}
    else{const latest=await readEntry(s,sourceSide,sourceParent,row.name);if(!sameEntry(source,latest))throw Error('Kildefilen endret seg under overføringen.');localHash=await hashFile(tmp);}
    // One fresh remote listing checks BOTH staged file and destination immediately before commit.
    let staged,now;if(destSide==='remote'){const fresh=await remoteListing(s,row.base);staged=fresh.find(e=>e.name===name);now=fresh.find(e=>e.name===row.name);}else{[staged,now]=await Promise.all([fileStat(tmp),fileStat(row.dest)]);}
    if(!staged||staged.type!=='file'||staged.size!==row.size)throw Error('Størrelseskontrollen av overført fil feilet.');
    if(!sameEntry(existing,now))throw Error('Destinasjonen endret seg under overføringen: '+row.dest);
    if(task.cancelled)throw Error('Avbrutt.');
    if(destSide==='local'){if(now)await fs.rename(tmp,row.dest);else{await fs.link(tmp,row.dest);await fs.unlink(tmp);}}else if(now)await s.replace(tmp,row.dest);else await s.rename(tmp,row.dest);
    tmp=null;const final=await readEntry(s,destSide,row.base,row.name);if(!final||final.type!=='file'||final.size!==row.size)throw Error('Størrelseskontroll etter overføring feilet.');
    const remoteModified=sourceSide==='local'?final.modified:source.modified;if(remoteModified)receipts[key]={size:row.size,remoteModified,localHash,at:clock()};row.bytes=row.size;mark(row,'done');
   }catch(e){mark(row,task.cancelled?'cancelled':'failed',safeError(e,task.secrets));}
   finally{row.speed=0;if(tmp){try{if(destSide==='local')await fs.rm(tmp,{force:true});else await s.unlink(tmp);}catch{row.error+=(row.error?' · ':'')+'Midlertidig fil kan ligge igjen: '+tmp;}}}
  }
  let next=0;await Promise.all([...task.connections].map(async s=>{while(next<ready.length){const row=ready[next++];await process(row,s);}}));
  // Batch history writes once; keep receipt storage bounded (not project data).
  const receiptKeys=Object.keys(receipts);if(receiptKeys.length>50000){receiptKeys.sort((a,b)=>receipts[a].at-receipts[b].at);for(const key of receiptKeys.slice(0,receiptKeys.length-50000))delete receipts[key];}
  for(const row of queue){if(row.status==='waiting'||row.status==='running')mark(row,task.cancelled?'cancelled':'failed','Overføringen ble ikke fullført.');store.history.unshift({id:row.id,sessionId:task.sessionId,type:row.type,jobId:task.id,name:row.displayPath||row.name,direction:row.direction,source:row.source,dest:row.dest,size:row.size,status:row.status,error:row.error,profile:task.profile.name,at:new Date(clock()).toISOString()});}await save();
 }
 function taskActivity(task){const completed=queue.filter(r=>['done','failed','skipped','cancelled'].includes(r.status)).length,failed=queue.filter(r=>r.status==='failed').length,bytes=queue.reduce((n,r)=>n+(Number(r.bytes)||0),0),activityKey=JSON.stringify([completed,failed,bytes]);if(task.activityKey!==activityKey){task.activityKey=activityKey;task.activityAt=clock();}return {id:'server-job:'+task.id,label:task.kind==='security'?'Konfigurerer serverbeskyttelse':task.kind==='analytics'?'Installerer Website Analytics':task.publication?'Publiserer nettsted':'Overfører filer',started:task.started,cancellable:!task.cancelled&&!task.committed,cancelling:task.cancelled,progress:{detail:'Filoverføring / publisering',total:queue.length||null,completed,failed,updatedAt:task.activityAt}};}
 function trackTask(task){onTask({state:()=>taskActivity(task),done:task.done,cancel:()=>job===task&&cancel()});}
 function cancel(){if(!job||job.committed)return false;job.cancelled=true;if(!job.publication){for(const s of job.connections||[])if(s!==job.session)try{s.close();}catch{}try{void end('cancelled');}catch{}}return true;}
 async function retry(){if(!lastRequest||lastRequest.profileId!==profileId)throw Error('Koble til den opprinnelige serverprofilen før nytt forsøk.');const targets=queue.filter(retryable).map(r=>r.dest);if(!targets.length)throw Error('Ingen gjenstående filer.');return startTransfer(lastRequest,targets);}
 return {terminals,diagnostics,releaseIdle,setScope,snapshot,vaultPassword:id=>{const p=getProfile(id);if(!p.secret)return null;return crypt.decrypt(p.secret)?.password||null;},whenIdle,identity,isBusy:()=>busy||!!job||!!waiting.size,activity:()=>job?taskActivity(job):null,startPublication,repairContact,resolveProvisionAccount,resolveTaskAccount,propertyLifecycleTarget,withPrivateProvision,withModuleDeployment,recoverAnalytics,maintainAnalytics,deleteAnalyticsKeyword,saveProfile,connect,test:(id,credentials)=>connect(id,true,credentials),list,operation,startTransfer,retry,cancel,wait:()=>job?.done||Promise.resolve(),disconnect:()=>lock(async()=>end()),removeProfile:id=>lock(async()=>{if(id===profileId)throw Error('Koble fra før profilen slettes.');const p=getProfile(id);if(!await confirm('profile',{profile:publicProfile(p)}))return;const old=store.profiles;store.profiles=old.filter(x=>x.id!==id);try{await save();}catch(e){store.profiles=old;throw e;}transient.delete(id);}),close:async()=>{closed=true;for(const w of waiting)w.abort(Error('Servermodulen er avsluttet.'));if(job){cancel();await job?.done;}await activeTransport?.done;if(job){cancel();await job?.done;}await end('shutdown');await writeChain;}};
}
