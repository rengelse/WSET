/** Recover ownership from an intact, project-bound WSET publication backup.
 * Never adopt arbitrary live files, overwrite an invalid manifest, or read storage/config.
 */
import path from 'node:path';
import {reportProgress} from './deployment-progress.mjs';
import {readdir,mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {createHash,randomUUID} from 'node:crypto';
import {safeProjectPath,readSafeProjectFile} from './safe-project-path.mjs';
import {MAX_ARCHIVE} from './project-archive.mjs';
import {resolveBackupPropertyRuntime} from './template-property-runtime.mjs';
import {validateEntries} from './publish-workspace.mjs';
import {assertAccount,remoteEntry,remoteBytes,readPublicationOwnership,validatePublicationOwnership,runPublicationTransaction} from './publication-transaction.mjs';
import {SECURITY_MANIFEST,SECURITY_STRUCTURE_METADATA} from './security-publication.mjs';
import {preserveSecurityPolicy} from './security-server-provision.mjs';
const p=path.posix,sha=b=>createHash('sha256').update(b).digest('hex');
const manifest='.wset-publication-ownership.json',lock='.wset-transfer-publication-lock';
const backupPattern=/^WSET-publish-[A-Za-z0-9_-]+\.zip$/;
const fail=m=>{throw Error('Gjenoppretting av eierskap: '+m);};
const keyFor=(rel,webRoot)=>rel.startsWith(webRoot+'/')?'web/'+rel.slice(webRoot.length+1):/^(app|vendor)\//.test(rel)?rel:null;
const destFor=(key,account,web)=>key.startsWith('web/')?p.join(web,key.slice(4)):p.join(account,key);
export function needsOwnershipRecovery(doc){return !doc||(!Object.hasOwn(doc.files,'web/index.html')&&!Object.keys(doc.moduleDeployments||{}).length);}
async function assertTarget(s,account,web,locked){
 if(!s.lstat||!s.realpath||p.dirname(web)!==account||!['www','public','public_html'].includes(p.basename(web)))fail('Verifisert SFTP og gyldig kontomappe/webrot kreves.');
 await assertAccount(s,account);await assertAccount(s,web);
 if(!locked&&await remoteEntry(s,p.join(account,lock)))fail('En publisering pågår eller krever gjenoppretting.');
}
// One scan caches canonical directory checks and actual file digests, not
// trusted timestamps. A fresh scan is always required under the publication lock.
export function recoveryVerifier(s,account,staging,signal){
 const dirs=new Map(),digests=new Map();
 async function directory(dir){
  if(dir===account)return true;
  if(!dir.startsWith(account==='/'?'/':account+'/'))fail('Ugyldig servermappe: '+dir);
  if(!dirs.has(dir))dirs.set(dir,(async()=>{signal?.throwIfAborted();if(!await directory(p.dirname(dir)))return false;const e=await remoteEntry(s,dir);if(!e)return false;if(e.type!=='directory'||await s.realpath(dir)!==dir)fail('Utrygg servermappe: '+dir);return true;})());
  return dirs.get(dir);
 }
 return async(dest,expected)=>{
  signal?.throwIfAborted();if(!await directory(p.dirname(dest)))return false;
  // Cache only an actual SHA-256 result, including across backup candidates
  // in the same read-only scan; no bytes or persistent cache retained.
  const key=dest+'\0'+expected.length;
  if(!digests.has(key))digests.set(key,(async()=>{
   const e=await remoteEntry(s,dest);if(!e)return null;
   if(e.type!=='file'||await s.realpath(dest)!==dest)fail('Utrygg serverfil: '+dest);
   if(e.size!==expected.length)return null;if(e.size>128*1024*1024)fail('Serverfil for stor: '+dest);
   if(typeof s.hashFile==='function'){
    const actual=await s.hashFile(dest,expected.length,signal);return actual.size===expected.length?actual.sha256:null;
   }
   const actual=await remoteBytes(s,dest,staging,128*1024*1024,account);return actual?sha(actual):null;
  })());
  const digest=await digests.get(key);signal?.throwIfAborted();return digest===sha(expected);
 };
}
// Drain all started reads before returning; do not continue to another candidate
// if a connection or path check failed. Only a content mismatch is retryable.
export async function verifyRecoveryFiles(expected,verify,dest,progress,stage,info={},signal){
 const entries=[...expected];let cursor=0,done=0,mismatch=null,fatal=null;
 reportProgress(progress,stage,{done,total:entries.length,...info});
 async function worker(){while(!mismatch&&!fatal&&cursor<entries.length){const [key,bytes]=entries[cursor++];try{signal?.throwIfAborted();if(!await verify(dest(key),bytes)){mismatch??=dest(key);return;}signal?.throwIfAborted();reportProgress(progress,stage,{done:++done,total:entries.length,...info});}catch(e){fatal??=e;}}}
 await Promise.all(Array.from({length:Math.min(4,entries.length)},worker));
 signal?.throwIfAborted();if(fatal)throw fatal;return mismatch;
}
const scanSignal=signal=>signal?AbortSignal.any([signal,AbortSignal.timeout(300000)]):AbortSignal.timeout(300000);
export async function prepareOwnershipRecovery({session:s,account,web,owner,root,staging,assertPolicyApproved,prior,locked=false,progress,signal,resolveTemplateRuntime}){
 signal?.throwIfAborted();const preflightSignal=scanSignal(signal);reportProgress(progress,'ownership');await assertTarget(s,account,web,locked);
 const existing=await readPublicationOwnership(s,{account,web},owner,staging);
 if(!needsOwnershipRecovery(existing.doc))return null;
 if(prior!==undefined&&(existing.raw?sha(existing.raw):null)!==prior)fail('Eierskapsmanifestet er endret under kontroll.');
 // An independently provisioned Security record also binds the account to a project.
 // Do not adopt a target identified as another project, even if its content matches.
 const policyRecord=p.join(account,'.wset-security-policy-'+sha(web).slice(0,24)+'.json');
 async function checkPolicyIdentity(){const raw=await remoteBytes(s,policyRecord,staging,256*1024,account);if(raw){let doc;try{doc=JSON.parse(raw);}catch{fail('Ugyldig privat sikkerhetspolicy.');}if(![1,2].includes(doc?.schema)||doc.owner!==owner||doc.web!==web)fail('Serverens sikkerhetspolicy tilhører et annet prosjekt eller webrot.');}return raw?sha(raw):null;}
 const policyHash=await checkPolicyIdentity();
 let backupDir;try{backupDir=await safeProjectPath(root,'Backup',{kind:'directory'});}catch{fail('Ingen lokal publiseringsbackup for dette prosjektet. Bruk en verifiserbar WSET-backup eller ordinær publisering.');}
 const webRoot=p.basename(web),names=(await readdir(backupDir)).filter(n=>backupPattern.test(n)).sort().reverse();
 // Limit repeated ZIP parsing; a mismatching archive never grants ownership.
 let mismatch='Ingen prosjektbundet backup samsvarer med nettstedet på serveren.';
 const candidates=names.slice(0,20),verify=recoveryVerifier(s,account,staging,preflightSignal);let candidate=0;for(const name of candidates){preflightSignal.throwIfAborted();candidate++;reportProgress(progress,'backup-scan',{candidate,candidates:candidates.length});
  let meta,entries;
  try{meta=JSON.parse(await readSafeProjectFile(backupDir,name+'.json',{maxBytes:16384}));if(meta.schema!==1||meta.projectId!==owner||meta.webRoot!==webRoot||meta.universalTest===true||!(/^[a-f0-9]{64}$/.test(meta.sha256)))continue;
   const bytes=await readSafeProjectFile(backupDir,name,{maxBytes:MAX_ARCHIVE});if(sha(bytes)!==meta.sha256)continue;entries=await validateEntries(bytes,webRoot,{propertyRuntime:await resolveBackupPropertyRuntime(meta,resolveTemplateRuntime)});
  }catch{continue;}
  const expected=new Map();for(const {name:rel,bytes} of entries){if(rel.endsWith('/')||rel===SECURITY_STRUCTURE_METADATA)continue;const key=keyFor(rel,webRoot);if(key)expected.set(key,bytes);}
  // Ordinary managed publication deliberately omits the local-only Security manifest.
  // Manual uploads may include it privately; verify it if present, never create it.
  if(expected.has(SECURITY_MANIFEST)){
   const secDir=p.join(account,'app/wset-security');const dir=await remoteEntry(s,secDir);
   if(dir&&(dir.type!=='directory'||await s.realpath(secDir)!==secDir))fail('Utrygg sikkerhetsmappe.');
   if(!dir||!await remoteEntry(s,p.join(account,SECURITY_MANIFEST)))expected.delete(SECURITY_MANIFEST);
  }
  const anchor=expected.has(SECURITY_MANIFEST)?SECURITY_MANIFEST:expected.has('web/cbpm-publication-manifest.json')?'web/cbpm-publication-manifest.json':'web/index.html';
  if(!expected.has(anchor)||!expected.has('web/index.html')||!expected.has('app/properties/cbpm-repository.php'))continue;
  if(!await verify(destFor(anchor,account,web),expected.get(anchor)))continue;
  if(anchor!=='web/index.html'&&!await verify(destFor('web/index.html',account,web),expected.get('web/index.html'))){mismatch='Serverfil avviker eller mangler: '+destFor('web/index.html',account,web)+'. Ingen eierskap overtatt.';continue;}
  // An independently installed, approved Security overlay is allowed only if the existing
  // policy record and exact live bytes validate via the existing Security verifier.
  const ht='web/.htaccess',htDest=destFor(ht,account,web);
  if(expected.has(ht)&&!await verify(htDest,expected.get(ht))){
   const plan={kind:'website',account,web,rows:[{dest:htDest,type:'file',policy:'replace',bytes:expected.get(ht)}]};
   const resolved=await preserveSecurityPolicy(s,plan,staging,owner,'sftp',assertPolicyApproved);
   const row=resolved.rows.find(r=>r.dest===htDest);if(row?.bytes)expected.set(ht,row.bytes);
  }
  const files=Object.fromEntries([...expected].map(([k,b])=>[k,sha(b)]));
  if(existing.doc&&Object.entries(existing.doc.files).some(([k,h])=>files[k]!==h)){mismatch='Eksisterende delmanifest avviker fra lokal backup.';continue;}
  const raw=Buffer.from(JSON.stringify({schema:1,owner,web,files},null,2)+'\n');if(raw.length>4*1024*1024)fail('Manifestet er for stort.');
  const doc=validatePublicationOwnership(raw,{owner,web});
  const info={candidate,candidates:candidates.length},destination=k=>destFor(k,account,web);
  const different=await verifyRecoveryFiles(expected,verify,destination,progress,'ownership-files',info,preflightSignal);
  if(different){mismatch='Serverfil avviker eller mangler: '+different+'. Ingen eierskap overtatt.';continue;}

  const priorHash=existing.raw?sha(existing.raw):null;
  return {raw,doc,priorHash,backupName:name,fileCount:expected.size,async recheck(){await assertTarget(s,account,web,true);const current=await readPublicationOwnership(s,{account,web},owner,staging);if((current.raw?sha(current.raw):null)!==priorHash)fail('Eierskapsmanifestet ble endret under kontroll.');if(await checkPolicyIdentity()!==policyHash)fail('Sikkerhetspolicyen ble endret under kontroll.');const freshSignal=scanSignal(signal),fresh=recoveryVerifier(s,account,staging,freshSignal);const different=await verifyRecoveryFiles(expected,fresh,destination,progress,'recheck',info,freshSignal);if(different)fail('Serverfil avviker eller mangler: '+different+'. Ingen eierskap overtatt.');}};
 }
 fail(mismatch+' Behold opprinnelig publiseringsbackup. Ingen serverfiler er endret.');
}
// Private module provisioning can use the very same recovery, independently of runtime updates.
export async function ensurePublicationOwnership({session,profile,account,web,owner,root,journalDir,assertPolicyApproved,confirm,progress,resolveTemplateRuntime}){
 const staging=await mkdtemp(path.join(tmpdir(),'wset-owner-recover-'));
 try{const recovery=await prepareOwnershipRecovery({session,account,web,owner,root,staging,assertPolicyApproved,progress,resolveTemplateRuntime});if(!recovery)return {recovered:false};
  reportProgress(progress,'approval');if(!await confirm(recovery))return {cancelled:true};
  const id=randomUUID(),source=path.join(staging,id);await writeFile(source,recovery.raw,{flag:'wx',mode:0o600});
  const row={id,source,dest:p.join(account,manifest),type:'file',policy:'replace',private:true,expectedHash:recovery.priorHash,sourceHash:sha(recovery.raw),size:recovery.raw.length,status:'waiting',bytes:0};
  const result=await runPublicationTransaction({session,account,rows:[row],staging,journalDir,profile:{id:profile.id,host:profile.host,port:profile.port,protocol:profile.protocol,username:profile.username},cancelled:()=>false,progress,beforeActivate:recovery.recheck,beforeCommit:async()=>{const live=await readPublicationOwnership(session,{account,web},owner,staging,{required:true});if(!live.raw.equals(recovery.raw))fail('Manifestet kunne ikke verifiseres etter registrering.');}});
  if(!result.committed||result.recovery)fail(row.error||'Registrering ikke fullført.');return {recovered:true};
 }finally{await rm(staging,{recursive:true,force:true});}
}
