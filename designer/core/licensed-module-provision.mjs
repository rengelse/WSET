import {createHash,verify,createPublicKey,randomUUID} from 'node:crypto';
import {mkdir,readFile,writeFile,rename,rm,stat} from 'node:fs/promises';
import {join} from 'node:path';
import {inspectModuleZip,selectWebsiteModule,selectProgramModule,selectedWebsiteModule,selectedProgramModule} from './module-library.mjs';
import {importModule} from './module-management.mjs';
import {approvePublisher} from './universal-module-contract.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
const max=80*1024*1024, semver=/^\d+\.\d+\.\d+$/;
const cmp=(a,b)=>{const x=a.split('.').map(Number),y=b.split('.').map(Number);return x[0]-y[0]||x[1]-y[1]||x[2]-y[2];};
export function releaseMessage(m){return Buffer.from(JSON.stringify(['wset-module-release-v1',m.id,m.version,m.sha256,m.size,m.minCore,m.maxCore??null,m.dependencies??[]]));}
export function verifyRelease(m,bytes,keys,{inspect=inspectModuleZip,coreVersion='1.0.210'}={}){
 if(!Buffer.isBuffer(bytes)||bytes.length!==m.size||bytes.length>max||hash(bytes)!==m.sha256)throw Error('Modulpakkens kontrollsum eller størrelse stemmer ikke.');
 const key=Object.hasOwn(keys??{},m.keyId)?keys[m.keyId]:null;if(!key)throw Error('Distribusjonsnøkkelen er ikke godkjent på denne installasjonen.');
 const pub=createPublicKey(key);if(pub.asymmetricKeyType!=='ed25519'||!verify(null,releaseMessage(m),pub,Buffer.from(m.signature,'base64')))throw Error('Ugyldig distribusjonssignatur.');
 if(!semver.test(m.minCore)||!semver.test(coreVersion)||cmp(coreVersion,m.minCore)<0||(m.maxCore!=null&&(!semver.test(m.maxCore)||cmp(coreVersion,m.maxCore)>0)))throw Error('Modulen er ikke kompatibel med denne WSET-versjonen.');
 const info=inspect(bytes);if(info.id!==m.id||info.version!==m.version||info.checksum!==m.sha256)throw Error('Modulmanifestet samsvarer ikke med tildelingen.');return info;
}
async function atomic(file,data){const tmp=file+'.'+randomUUID()+'.tmp';try{await writeFile(tmp,data,{flag:'wx',mode:0o600});await rename(tmp,file);}finally{await rm(tmp,{force:true});}}
async function readIndex(file){try{const o=JSON.parse(await readFile(file,'utf8'));if(o.schema!==1||!Array.isArray(o.rows))throw Error('Ugyldig modulstatus.');return o.rows;}catch(e){if(e.code==='ENOENT')return [];throw e;}}
// The release signature is independently pinned by the host. This authorizes the exact
// package's embedded publisher only inside this project's isolated module library.
export async function install({info,archive,libraryRoot}){await mkdir(libraryRoot,{recursive:true,mode:0o700});if(info.publisher)await approvePublisher(libraryRoot,info.publisher,info.id);const found=await importModule({archive,libraryRoot,id:info.id,expectedChecksum:info.checksum});const ref={id:found.id,version:found.version,checksum:found.checksum};
 // The host-pinned release signature has already authenticated the exact archive. Grant only content-bound approvals, not blanket execution trust.
 if(info.publisher&&info.files instanceof Map){const {approveBackendVersion}=await import('./universal-backend.mjs');if(info.id==='translation-engine'&&info.contractVersion===2)await approveBackendVersion(libraryRoot,ref,info.files,'local-runtime');else if(info.id==='website-security-production-protection')await approveBackendVersion(libraryRoot,ref,info.files,'local-runtime');else{if(info.id==='smart-assistant'||info.id==='website-analytics'||info.manifest?.server)await approveBackendVersion(libraryRoot,ref,info.files);if(info.manifest?.website?.preview)await approveBackendVersion(libraryRoot,ref,info.files,'preview');}}return ref;}
export async function selected({libraryRoot,id}){return id==='smart-assistant'?selectedWebsiteModule({libraryRoot}):selectedProgramModule({libraryRoot,id});}
export async function activate({libraryRoot,ref}){return ref.id==='smart-assistant'?selectWebsiteModule({libraryRoot,ref}):selectProgramModule({libraryRoot,id:ref.id,ref});}
export async function deactivate({libraryRoot,id}){return id==='smart-assistant'?selectWebsiteModule({libraryRoot,ref:null}):selectProgramModule({libraryRoot,id,ref:null});}
export function createProvisioner({root,keys={},inspect=inspectModuleZip,coreVersion='1.0.210',installer=install,activator=activate,deactivator=deactivate,selection=selected}){
 const pending=new Map();
 async function sync({scope,assignments,download,stillAllowed=()=>true,authorizeAssignment=async()=>{}}){
  const dir=join(root,hash(JSON.stringify(scope))),libraryRoot=join(dir,'library'),index=join(dir,'status.json');await mkdir(dir,{recursive:true,mode:0o700});
  const old=await readIndex(index),rows=[],done=new Set(),remaining=new Map(assignments.map(m=>[m.id,m]));
  const check=()=>{if(!stillAllowed())throw Error('Økten eller tildelingen er endret.');};
  // Removed assignments are never deleted; only the active selection is removed.
  for(const r of old){if(remaining.has(r.id)||r.status==='disabled')continue;check();if(r.installedVersion)await deactivator({libraryRoot,id:r.id});rows.push({...r,status:'disabled'});}
  while(remaining.size){const m=[...remaining.values()].find(x=>(x.dependencies??[]).every(d=>!remaining.has(d.id)));if(!m){for(const x of remaining.values())rows.push({id:x.id,version:x.version,status:'error',error:'Sirkulær modulavhengighet.'});break;}remaining.delete(m.id);check();const previous=old.find(r=>r.id===m.id),file=join(dir,m.sha256+'.zip');
   try{if(!(m.dependencies??[]).every(d=>done.has(d.id)&&rows.some(r=>r.id===d.id&&r.installedVersion===d.version)))throw Error('Påkrevd modulversjon mangler.');let bytes,info;try{const s=await stat(file);if(s.size!==m.size||s.size>max)throw Error('Ugyldig lokal pakke.');bytes=await readFile(file);info=verifyRelease(m,bytes,keys,{inspect,coreVersion});}catch{const result=await download(m);check();if(typeof result?.archive!=='string'||result.archive.length>Math.ceil(max/3)*4)throw Error('Ugyldig modulnedlasting.');bytes=Buffer.from(result.archive,'base64');info=verifyRelease(m,bytes,keys,{inspect,coreVersion});await atomic(file,bytes);}
    check();await authorizeAssignment(m);check();const existing=await selection({libraryRoot,id:m.id});if(existing?.checksum!==m.sha256){const ref=await installer({info,archive:file,libraryRoot});check();await authorizeAssignment(m);check();await activator({libraryRoot,ref});}if(!stillAllowed()){await deactivator({libraryRoot,id:m.id});throw Error('Økten eller tildelingen er endret.');}done.add(m.id);rows.push({id:m.id,version:m.version,installedVersion:m.version,status:'installed',sha256:m.sha256});
   }catch(e){if(!stillAllowed())throw e;rows.push({id:m.id,version:m.version,installedVersion:previous?.installedVersion,status:previous?.installedVersion&&previous.status!=='disabled'?'update-error':'error',error:e.message});}}
  check();await atomic(index,JSON.stringify({schema:1,rows:[...rows,...old.filter(x=>x.status==='disabled'&&!assignments.some(m=>m.id===x.id)&&!rows.some(r=>r.id===x.id))]},null,2));return rows;
 }
 return {sync(input){const key=JSON.stringify(input.scope);if(pending.has(key))return pending.get(key).then(()=>this.sync(input));const p=sync(input).finally(()=>pending.delete(key));pending.set(key,p);return p;}};
}
