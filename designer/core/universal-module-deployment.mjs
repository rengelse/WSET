import {readFile,writeFile,rename,mkdir,rm,stat,readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {publicKey,verified,sha256,compatible} from './ulm-sdk/protocol.mjs';
import {inspectModuleZip} from './module-library.mjs';
import {install,selected,activate,deactivate} from './licensed-module-provision.mjs';
const MAX=64*1024*1024,CHUNK=384*1024;
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const id=x=>typeof x==='string'&&/^[a-z][a-z0-9-]{1,60}$/.test(x);
async function atomic(file,data){const tmp=file+'.'+randomUUID()+'.tmp';try{await writeFile(tmp,data,{flag:'wx',mode:0o600});await rename(tmp,file);}finally{await rm(tmp,{force:true});}}
export function verifyPackageRow(row,{signingKey,version,allowed}){
 const m=row?.manifest;
 check(m?.program==='wset'&&id(m.module)&&allowed.includes(m.module)&&m.module===row.module&&m.version===row.version&&m.size===row.size&&m.sha256===row.sha256&&typeof m.version==='string'&&/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(m.version)&&Number.isSafeInteger(m.size)&&m.size>0&&m.size<=MAX&&/^[a-f0-9]{64}$/.test(m.sha256)&&verified(publicKey(signingKey),'ULM package v1',m,row.signature),'Ugyldig eller ikke tildelt pakkesignatur.');
 check(compatible(version,m.minVersion),'Modulen krever en nyere WSET-versjon.');return m;
}
async function download(row,request){const chunks=[];for(let offset=0;offset<row.size;){const r=await request('download',{module:row.module,version:row.version,offset});const b=Buffer.from(r.data||'','base64');check(r.offset===offset&&r.module===row.module&&r.version===row.version&&r.sha256===row.sha256&&r.size===row.size&&b.length>0&&b.length<=CHUNK&&r.nextOffset===offset+b.length&&r.nextOffset<=row.size,'Ugyldig modulnedlasting.');chunks.push(b);offset=r.nextOffset;}return Buffer.concat(chunks);}
// A library is scoped to the signed account/license and exact granted module set. A revoked
// module's selection cannot leak into a different library. Archives and project data are retained.
export function createUniversalModuleDeployment({root,signingKey,version,inspect=inspectModuleZip,installer=install,selection=selected,activator=activate,deactivator=deactivate}){
 publicKey(signingKey);let pending=null;
 async function perform({allowed,request,network=false,stillAllowed=()=>true,onProgress=()=>{}}){
  allowed=[...new Set(allowed)].filter(id=>id!=='xml-feed-import').sort();check(allowed.every(id),'Ugyldig modultildeling.');const checkScope=()=>check(stillAllowed(),'Lisens eller innlogging er endret.');
  const libraryRoot=join(root,'libraries',sha256(JSON.stringify(allowed))),cache=join(root,'packages');await mkdir(libraryRoot,{recursive:true});await mkdir(cache,{recursive:true});
  const statusFile=join(cache,'installed.json');let old={};try{old=JSON.parse(await readFile(statusFile,'utf8'));check(old&&typeof old==='object'&&!Array.isArray(old),'Ugyldig modulstatus.');}catch(e){if(e.code!=='ENOENT')throw e;}
  let catalog=null,networkError=null;if(network){try{catalog=(await request('catalog')).modules;check(Array.isArray(catalog)&&catalog.length<=1000&&new Set(catalog.map(r=>r.module)).size===catalog.length,'Ugyldig modulkatalog.');}catch(e){networkError=e.message;catalog=null;}}
  const rows=[],next={...old};
  const report=async(module,status,version,detail='')=>{onProgress({id:module,status,version,error:detail||undefined});if(network&&stillAllowed())await request('report',{module,status,version:version??null,detail:String(detail).slice(0,500)}).catch(()=>{});};
  // Remove selections for previously granted modules, without removing their files or site settings.
  for(const name of Object.keys(old)){if(!id(name)||allowed.includes(name))continue;checkScope();delete next[name];}
  // Never expose an unexpected selection in this scope, including after a failed prior installation.
  for(const dir of await readdir(libraryRoot,{withFileTypes:true})){if(dir.isDirectory()&&id(dir.name)&&!allowed.includes(dir.name))await deactivator({libraryRoot,id:dir.name});}
  for(const module of allowed){checkScope();const prior=old[module],desired=catalog?.find(r=>r.module===module);let error=networkError;
   async function use(row,allowDownload){const m=verifyPackageRow(row,{signingKey,version,allowed});const file=join(cache,m.sha256+'.zip');let bytes,fetched=false;try{const s=await stat(file);check(s.size===m.size,'Ugyldig lokal størrelse.');bytes=await readFile(file);check(sha256(bytes)===m.sha256,'Ugyldig lokal kontrollsum.');}catch(e){if(!allowDownload)throw e;await report(module,'downloading',m.version);bytes=await download(row,request);fetched=true;check(bytes.length===m.size&&sha256(bytes)===m.sha256,'Modulpakkens kontrollsum stemmer ikke.');}
    checkScope();const info=inspect(bytes);check(info.id===m.module&&info.version===m.version&&info.checksum===m.sha256,'Modulmanifestet samsvarer ikke med frigitt pakke.');if(fetched)await atomic(file,bytes);checkScope();let existing=await selection({libraryRoot,id:module});
    if(existing?.checksum!==m.sha256){onProgress({id:module,status:'installing',version:m.version});const ref=await installer({info,archive:file,libraryRoot});checkScope();await activator({libraryRoot,ref});existing=await selection({libraryRoot,id:module});}
    checkScope();check(existing?.checksum===m.sha256,'Installert modul kan ikke verifiseres.');return row;
   }
   if(desired){try{const row=await use(desired,true);next[module]=row;rows.push({id:module,version:row.version,installedVersion:row.version,status:'installed',sha256:row.sha256});await report(module,'installed',row.version);continue;}catch(e){error=e.message;await report(module,'error',desired.version,error);}}
   // If release is explicitly missing/incompatible, preserve data but do not enable an obsolete version.
   if(prior&&(!catalog||desired&&compatible(version,desired.manifest?.minVersion))){try{const row=await use(prior,false);rows.push({id:module,version:desired?.version??row.version,installedVersion:row.version,status:'installed',sha256:row.sha256,...(error?{warning:error}:{})});continue;}catch(e){error??=e.message;}}
   checkScope();if(catalog)delete next[module];await deactivator({libraryRoot,id:module}).catch(()=>{});rows.push({id:module,version:desired?.version??prior?.version??null,status:error?'error':catalog?'unavailable':'pending',...(error?{error}:{})});
  }
  checkScope();await atomic(statusFile,JSON.stringify(next));return {libraryRoot,rows};
 }
 return {sync(input){if(pending)return pending.then(()=>this.sync(input));const p=perform(input).finally(()=>{pending=null});pending=p;return p;}};
}

// User package availability is not project entitlement. Never mutate project flags at sync.
// Explicit administrator commands own activation and persist their choices separately.
export function applyLicensedActivation(site,_allowed,_rows,_choices={}){return structuredClone(site);}

export async function readModuleChoices(file){
 try{const r=JSON.parse(await readFile(file,'utf8'));check(r?.schema===1&&r.choices&&typeof r.choices==='object'&&!Array.isArray(r.choices)&&Object.entries(r.choices).every(([k,v])=>id(k)&&typeof v==='boolean'),'Ugyldige lokale modulvalg.');return r.choices;}catch(e){if(e.code==='ENOENT')return {};throw e;}
}
export async function writeModuleChoice(file,module,enabled){
 check(id(module)&&typeof enabled==='boolean','Ugyldig lokalt modulvalg.');const choices=await readModuleChoices(file);await atomic(file,JSON.stringify({schema:1,choices:{...choices,[module]:enabled}}));
}
