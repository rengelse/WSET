/** rc.52: staged local transaction, no publication or implicit archive-code execution. */
import {createHash,randomUUID} from 'node:crypto';
import {lstat,readdir,readFile,writeFile,mkdir,copyFile,rename,rm,rmdir,unlink,realpath,open} from 'node:fs/promises';
import {join,dirname,basename,relative,sep} from 'node:path';
import {constants} from 'node:fs';
import {safeProjectPath,canonicalDirectory,isPortablePathComponent} from './safe-project-path.mjs';
import {isDeepStrictEqual} from 'node:util';
import {setTimeout as delay} from 'node:timers/promises';
import {readProjectTemplate} from './template-contract.mjs';
import {readDesignerProject} from './project-storage.mjs';
import {assertTemplateUpdate} from './template-versions.mjs';
import {analyzeTemplateCompatibility} from './template-compatibility.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const generated=new Set(['node_modules','dist','.astro','preview-offline','exports']);
const exists=async p=>{try{await lstat(p);return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}};
const digest=async p=>{const h=createHash('sha256'),handle=await open(p,'r'),buf=Buffer.allocUnsafe(128*1024);try{for(;;){const {bytesRead}=await handle.read(buf,0,buf.length,null);if(!bytesRead)break;h.update(buf.subarray(0,bytesRead));}return h.digest('hex');}finally{await handle.close();}};
// Do not follow symlinks/junctions. Generated directories are excluded from the editable snapshot.
export async function inventory(root,{temporary=null}={}){
 const items=new Map(),caseNames=new Set();
 async function walk(dir,prefix=''){for(const name of (await readdir(dir)).sort()){
  if(!prefix&&name===temporary){const st=await lstat(join(dir,name));if(!st.isFile()||st.isSymbolicLink())throw Error('Utrygg transaksjonsfil.');continue;}
  if(!prefix&&(generated.has(name)||['publish','backup'].includes(name.toLowerCase())))continue;
  if((!prefix&&name==='.wset-save-journal.json')||(prefix==='project/'&&['.wset-write.lock','.wset-recovery.lock','.wset-save-journal.json'].includes(name)))throw Error('Avslutt eller gjenopprett pågående prosjektlagring før malbytte.');
  if(!isPortablePathComponent(name))throw Error('Utrygt filnavn: '+name);
  if(!prefix&&name.toLowerCase()==='.wset-publish-transaction')throw Error('Gjenopprett avbrutt publisering før malbytte.');
  const rel=prefix+name,p=join(dir,name),st=await lstat(p),key=rel.toLowerCase();
  if(caseNames.has(key)||st.isSymbolicLink()||(!st.isFile()&&!st.isDirectory()))throw Error('Utrygg eller tvetydig prosjektfil: '+rel);caseNames.add(key);
  if(st.isDirectory()){items.set(rel,{dir:true});await walk(p,rel+'/');}else items.set(rel,{digest:await digest(p),size:st.size});
 }}
 const st=await lstat(root);if(!st.isDirectory()||st.isSymbolicLink())throw Error('Prosjektmappen må være en ordinær mappe.');await walk(root);return items;
}
export function verifyTemplateSourceInventory(actual,expected){
 const wanted=new Map([...expected].filter(([n,v])=>!v.dir&&isCode(n)));
 for(const [n,v] of wanted)if(actual.get(n)?.digest!==v.digest)throw Error('Malens kildefil mangler eller avviker: '+n);
 for(const [n,v] of actual)if(!v.dir&&isCode(n)&&!wanted.has(n))throw Error('Utdatert malkilde: '+n);
 return wanted.size;
}
const fingerprint=items=>sha(JSON.stringify([...items].sort(([a],[b])=>a.localeCompare(b))));
// Public API source is template-owned code, not customer catalogue data.
export const isTemplateApiRuntime=n=>/^public\/api\/(?:[^/]+\/)*[^/]+\.(?:php|inc|js|mjs|css)$/i.test(n);
export const isTemplateSource=n=>/^public\/assets\/flags\/[a-z]{2,3}\.svg$/.test(n)||/^(?:src|scripts|site-tools|tests)\//.test(n)||/^server\/(?:property|contact)\//.test(n)&&!/(?:^|\/)(?:config(?:uration)?|secrets?|storage|imports|uploads)(?:\/|\.|$)/i.test(n)&&!/(?:^|\/)(?:[^/]*config|[^/]*secret|[^/]*credentials)\.(?:php|json|ini|env)$/i.test(n)||/^public\/.*\.(?:css|js|mjs|cjs|php|inc|wasm|map|html|htm)$/i.test(n)||/^public\/(?:api\/.*\.(?:json|txt)|\.htaccess|robots\.txt)$/i.test(n)||/^(?:package(?:-lock)?\.json|astro\.config\.mjs|README\.md)$/.test(n);
const isCode=isTemplateSource;
const isAsset=n=>n.startsWith('public/assets/')||n==='public/favicon.svg';
const isMetadata=n=>n==='project/template.json'||n==='project/UNIVERSAL-LAYOUT-v1.md'||n.startsWith('project/template-previews/');
const inside=(a,b)=>b===a||b.startsWith(a+sep);
async function atomicJson(file,value){const tmp=file+'.tmp-'+randomUUID();try{const handle=await open(tmp,'wx',0o600);try{await handle.writeFile(JSON.stringify(value,null,2)+'\n');await handle.sync();}finally{await handle.close();}await rename(tmp,file);}finally{await rm(tmp,{force:true});}}
async function syncFile(p){const h=await open(p,'r+');try{await h.sync();}finally{await h.close();}}
async function copyInventory(root,dest,items,onProgress,durable=false){let done=0;const total=[...items.values()].filter(v=>!v.dir).length;const emit=()=>onProgress?.({done,total});emit();await mkdir(dest,{mode:0o700});for(const [n,v] of items){const p=join(dest,n);if(v.dir)await mkdir(p,{recursive:true});else{await mkdir(dirname(p),{recursive:true});await copyFile(join(root,n),p,constants.COPYFILE_EXCL);if(durable)await syncFile(p);if(await digest(p)!==v.digest)throw Error('Prosjektfil endret under kopiering: '+n);done++;if(done===total||done%10===0)emit();}}}

// Exact technical source identity is mandatory. Never silently repair or merge versions.
export async function verifyActiveTemplateSource({root,template,library,details=false}){
 const listing=await library.list();
 const matches=listing.items.filter(e=>isDeepStrictEqual(e.template,template));
 if(listing.complete===false||matches.length!==1||listing.conflicts?.some(e=>e.template.id===template.id&&e.template.templateVersion===template.templateVersion))throw Error('Aktiv malversjon må finnes entydig i malbiblioteket.');
 const entry=matches[0],target=await library.sourceTarget(entry.key,entry.digest);
 if(!isDeepStrictEqual(target.template,template))throw Error('Malidentiteten er endret.');
 const expected=new Map(target.files.map(({name,bytes})=>[name,{digest:sha(bytes)}]));
 const actual=await inventory(root);
 // Generated module assets and dependency lock are not supplied template source.
 for(const n of ['public/smart-assistant.js','public/smart-assistant-live.js','public/smart-assistant.css','package-lock.json'])if(!expected.has(n))actual.delete(n);
 const sourceFiles=verifyTemplateSourceInventory(actual,expected);
 return details?{sourceFiles,templateOwnsLock:expected.has('package-lock.json'),templateRef:{id:template.id,version:template.templateVersion,digest:entry.digest}}:sourceFiles;
}

const ticketPattern=/^\.wset-switch-[0-9a-f-]{36}$/;
async function backupParent(root,backupRoot){if(!backupRoot)return dirname(root);const meta=JSON.parse(await readFile(join(root,'.wset-local-project.json'),'utf8'));if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(meta.id))throw Error('Ugyldig prosjekt-ID.');const dir=join(backupRoot,meta.id);await mkdir(dir,{recursive:true});if(relative(dir,await realpath(dir))!=='')throw Error('Utrygg sikkerhetskopimappe.');return dir;}
async function newStage(root,backupRoot){const dir=join(await backupParent(root,backupRoot),'.wset-switch-'+randomUUID());await mkdir(dir,{mode:0o700});return dir;}
async function readManifest(dir,root){if(!ticketPattern.test(basename(dir)))throw Error('Ugyldig sikkerhetskopi.');const meta=JSON.parse(await readFile(await safeProjectPath(dir,'transaction.json'),'utf8'));if(meta.schema!==1||(meta.projectId?meta.projectId!==(await (async()=>{const f=await exists(root)?root:join(dir,'original');return JSON.parse(await readFile(join(f,'.wset-local-project.json'),'utf8'));})()).id:meta.root!==root))throw Error('Sikkerhetskopien tilhører ikke prosjektet.');return meta;}
export async function prepareTemplateSwitch({source,target,staged,registry,intent='switch',backupRoot,onProgress}){
 if(intent!=='switch'&&intent!=='update')throw Error('Ugyldig maloperasjon.');
 const kind=intent==='update'||source.template.id===target.template.id?'update':'switch';if(kind==='update')assertTemplateUpdate(source.template,target.template);
 if(source.dirty)throw Error('Lagre prosjektet før malbytte.');const root=await realpath(source.root);
 onProgress?.({stage:'inspect'});
 const before=await inventory(root),sourceDigest=fingerprint(before),saved=await readDesignerProject(root,{registry});
 if(saved.revision!==source.revision||JSON.stringify(saved.site)!==JSON.stringify(source.site)||JSON.stringify(saved.template)!==JSON.stringify(source.template))throw Error('Prosjektet er endret. Last inn på nytt.');
 const report=await analyzeTemplateCompatibility({source,target,registry});if(report.counts.blocked)throw Error('Malbytte blokkert: '+report.rows.filter(x=>x.status==='blocked').slice(0,5).map(x=>x.id).join(', '));
 if(JSON.stringify(staged.template)!==JSON.stringify(target.template))throw Error('Målmalen er endret.');
 const dir=await newStage(root,backupRoot),candidate=join(dir,'candidate');
 try{
  onProgress?.({stage:'copy'});await copyInventory(root,candidate,before,x=>onProgress?.({stage:'copy',...x}));
  onProgress?.({stage:'merge'});const targetItems=await inventory(staged.root),sourceCase=new Map([...before.keys()].map(n=>[n.toLowerCase(),n]));const replaced=[],added=[],preserved=[],removed=[];
  for(const [n,v] of targetItems){if(v.dir)continue;const old=before.get(n),caseMatch=sourceCase.get(n.toLowerCase());
   if(caseMatch&&caseMatch!==n)throw Error('Filnavnkonflikt: '+n);
   if(old?.dir)throw Error('Fil/mappe-konflikt: '+n);
   if(isCode(n)||isMetadata(n)||isAsset(n)&&!old){if(old?.digest===v.digest)continue;const p=join(candidate,n);await mkdir(dirname(p),{recursive:true});await copyFile(join(staged.root,n),p);(old?replaced:added).push(n);}
   else if(isAsset(n)&&old&&old.digest!==v.digest)preserved.push(n);
   else if(n.startsWith('server/')&&(!old||old.digest!==v.digest))throw Error('Malen krever endring i serverkode. Separat migrering må avklares: '+n);
  }
  // Retire obsolete template-owned source in the candidate. The original project is retained in the transaction backup.
  for(const [n,v] of before)if(!v.dir&&isCode(n)&&!targetItems.has(n)){
   await rm(join(candidate,n));removed.push(n);
  }
  await writeFile(join(candidate,'project/template.json'),JSON.stringify(target.template,null,2)+'\n');
  onProgress?.({stage:'validate'});const next=await readDesignerProject(candidate,{registry});
  if(next.revision!==source.revision||JSON.stringify(next.site)!==JSON.stringify(source.site))throw Error('Kandidatens prosjektinnhold avviker.');
  const prepared=await inventory(candidate);
  verifyTemplateSourceInventory(prepared,targetItems);
  if(fingerprint(await inventory(root))!==sourceDigest)throw Error('Prosjektet ble endret under klargjøring.');
  return {root,dir,candidate,kind,sourceDigest,sourceTemplate:source.template,targetTemplate:next.template,targetDigest:target.digest,report,replaced,added,preserved,removed,preparedDigest:fingerprint(prepared),prepared,site:next.site,revision:next.revision};
 }catch(e){await rm(dir,{recursive:true,force:true});throw e;}
}
// Never remove a stage referenced by a pending or unreadable journal.
export async function disposeTemplateSwitch(plan,journal){if(!plan)return;if(await exists(join(plan.dir,'original')))return;if(journal&&await exists(journal))return;await rm(plan.dir,{recursive:true,force:true,maxRetries:4,retryDelay:100});}
const retryable=new Set(['EPERM','EBUSY','EACCES']);
export async function renameForActivation(from,to,{move=rename,wait=delay,onRetry,delays=[100,250,500,1000,1500]}={}){
 for(let i=0;;i++){
  // A directory rename must never replace a destination, even on POSIX.
  if(await exists(to))throw Object.assign(Error('Målmappen finnes allerede. Ingen overskriving: '+to),{code:'WSET_ACTIVATION_CONFLICT'});
  try{await move(from,to);return;}catch(e){
   if(!retryable.has(e.code)||i>=delays.length||!await exists(from)||await exists(to))throw e;
   onRetry?.({attempt:i+1,code:e.code});await wait(delays[i]);
  }
 }
}
const recoveryError=(journal,cause)=>Object.assign(Error('Maltransaksjonen må gjenopprettes. Original og transaksjonsjournal beholdes. Lukk programmer som bruker prosjektmappen, og start WSET på nytt. Journal: '+journal+'. '+(cause?.message||cause||'')),{code:'WSET_TEMPLATE_RECOVERY_REQUIRED',cause});
async function directoryExists(p){if(!await exists(p))return false;const st=await lstat(p);if(!st.isDirectory()||st.isSymbolicLink())throw Error('Utrygg transaksjonsmappe: '+p);return true;}
async function verifyDigest(root,wanted){if(wanted&&fingerprint(await inventory(root))!==wanted)throw Error('Prosjektets transaksjonsinnhold avviker: '+root);}
async function historyDigest(root){const folder=join(root,'Backup');return await exists(folder)?fingerprint(await inventory(folder)):null;}
async function verifyHistory(root,expected){if(expected!==undefined&&await historyDigest(root)!==expected)throw Error('Publiseringshistorikken ble endret under malbytte: '+root);}
// Schema 2: the project directory is never moved. A verified before/after pair
// and an external journal describe the entire reversible file delta. The commit
// marker is written only after verification; without it recovery rolls back.
const temporaryName=dir=>basename(dir)+'-file.tmp';
const sameEntry=(a,b)=>isDeepStrictEqual(a,b);
function delta(before,after){
 const names=new Set([...before.keys(),...after.keys()]),cases=new Set(),out=[];
 for(const n of names){const key=n.toLowerCase();if(cases.has(key))throw Error('Filnavnkonflikt: '+n);cases.add(key);const from=before.get(n),to=after.get(n);if(from&&to&&!!from.dir!==!!to.dir)throw Error('Fil/mappe-konflikt: '+n);if(!sameEntry(from,to))out.push({n,from,to});}
 // Create parents first, remove children before empty directories. Template and
 // project metadata are written last, not used as the transaction commit marker.
 const rank=x=>x.to?.dir?0:!x.to&&x.from?.dir?3:x.n==='project/template.json'||x.n==='.wset-local-project.json'?4:2;
 return out.sort((a,b)=>rank(a)-rank(b)||(rank(a)===3?b.n.split('/').length-a.n.split('/').length:a.n.split('/').length-b.n.split('/').length)||a.n.localeCompare(b.n));
}
async function exactEntry(root,n){
 const parts=n.split('/');if(parts.some(p=>!isPortablePathComponent(p)))throw Error('Utrygg transaksjonssti: '+n);
 let p=await canonicalDirectory(root);
 for(let i=0;i<parts.length;i++){p=join(p,parts[i]);let st;try{st=await lstat(p);}catch(e){if(e.code==='ENOENT')return undefined;throw e;}
  if(st.isSymbolicLink()||(!st.isFile()&&!st.isDirectory())||relative(p,await realpath(p))!=='')throw Error('Utrygg transaksjonsfil: '+n);
  if(i<parts.length-1){if(!st.isDirectory())throw Error('Fil/mappe-konflikt: '+n);continue;}
  return st.isDirectory()?{dir:true}:{digest:await digest(p),size:st.size};
 }
}
async function removeTemporary(root,name){const entry=await exactEntry(root,name);if(entry?.dir)throw Error('Utrygg midlertidig fil.');if(entry)await unlink(join(root,name));}
async function verifyPartial(root,before,after,temp){
 const current=await inventory(root,{temporary:temp});
 for(const n of new Set([...current.keys(),...before.keys(),...after.keys()])){
  const value=current.get(n);if(!sameEntry(value,before.get(n))&&!sameEntry(value,after.get(n)))throw Error('Uventet filendring under maltransaksjon: '+n);
 }
 return current;
}
async function retryFile(fn,{wait=delay,delays=[100,250,500,1000,1500],onRetry}={}){
 for(let i=0;;i++){try{return await fn();}catch(e){if(!retryable.has(e.code)||i>=delays.length)throw e;onRetry?.({attempt:i+1,code:e.code});await wait(delays[i]);}}
}
async function applyDelta({root,source,before,after,temp,io={},onProgress}){
 const changes=delta(before,after);let done=0;
 // Each operation is idempotent. A partial file is never installed: copy to
 // a same-volume temp, flush, verify, then atomically replace the single file.
 await removeTemporary(root,temp);
 for(const {n,from,to} of changes){
  const target=join(root,...n.split('/'));const current=await exactEntry(root,n);
  if(!sameEntry(current,from)&&!sameEntry(current,to))throw Error('Uventet filendring: '+n);
  if(!sameEntry(current,to)){
   const ensure=async()=>{if(!sameEntry(await exactEntry(root,n),from))throw Error('Fil endret før aktivering: '+n);};
   const parent=n.includes('/')?n.slice(0,n.lastIndexOf('/')):null;
   if(parent)await safeProjectPath(root,parent,{kind:'directory'});
   const options={...io,onRetry:x=>onProgress?.({stage:'activate',message:`Fillås i ${n} (${x.code}). Nytt forsøk ${x.attempt} …`})};
   if(to?.dir)await retryFile(async()=>{await ensure();await (io.mkdir||mkdir)(target);},options);
   else if(!to)await retryFile(async()=>{await ensure();await (from.dir?(io.rmdir||rmdir):(io.unlink||unlink))(target);},options);
   else{
    const src=await safeProjectPath(source,n),tmp=join(root,temp);
    await copyFile(src,tmp,constants.COPYFILE_EXCL);await syncFile(tmp);
    if(!sameEntry(await exactEntry(root,temp),to))throw Error('Kontrollsum av midlertidig fil avviker: '+n);
    await retryFile(async()=>{await ensure();await (io.move||rename)(tmp,target);},options);
   }
   if(!sameEntry(await exactEntry(root,n),to))throw Error('Kontrollsum etter filoperasjon avviker: '+n);
  }
  done++;onProgress?.({stage:'activate',done,total:changes.length,message:`Behandler ${n}`});
 }
 await removeTemporary(root,temp);
}
async function copyPreservedFolder(root,original,name,onProgress){
 const source=join(root,name);if(!await exists(source))return null;
 const files=await inventory(source);const expected=fingerprint(files);
 await copyInventory(source,join(original,name),files,x=>onProgress?.({stage:'backup',...x}),true);
 await verifyDigest(source,expected);await verifyDigest(join(original,name),expected);return expected;
}
async function verifyPreservedFolders(root,expected){for(const name of ['Backup','Publish']){const p=join(root,name);const actual=await exists(p)?fingerprint(await inventory(p)):null;if(actual!==expected[name])throw Error('Historikk eller publiseringsmappe ble endret: '+name);}}
async function finishInPlace(journal,dir,{committed=false}={}){
 await rm(journal,{force:true});
 // Original remains as a historical backup on success. Aborted stages are
 // removed only after the old content has been verified and journal removed.
 if(committed)await rm(join(dir,'candidate'),{recursive:true,force:true}).catch(()=>{});
 else await rm(dir,{recursive:true,force:true}).catch(()=>{});
}
async function recoverInPlace(j,journal,io={}){
 const {root,dir,candidate}=j,original=join(dir,'original'),temp=temporaryName(dir);
 await canonicalDirectory(root);await canonicalDirectory(original);await canonicalDirectory(candidate);
 const meta=await readManifest(dir,root);
 if(meta.activation!=='in-place-v2'||!meta.originalDigest||!meta.candidateDigest||!meta.preserved)throw Error('Ugyldig filtransaksjon.');
 const before=await inventory(original),after=await inventory(candidate);
 if(fingerprint(before)!==meta.originalDigest||fingerprint(after)!==meta.candidateDigest)throw Error('Sikkerhetskopi eller kandidat avviker.');
 await verifyPreservedFolders(original,meta.preserved);await verifyPreservedFolders(root,meta.preserved);
 const committed=await exists(join(dir,'committed.json'));
 if(committed){const marker=JSON.parse(await readFile(await safeProjectPath(dir,'committed.json'),'utf8'));if(marker.schema!==2||marker.candidateDigest!==meta.candidateDigest)throw Error('Ugyldig aktiveringsmarkør.');}
 await verifyPartial(root,before,after,temp);
 if(!committed)await applyDelta({root,source:original,before:after,after:before,temp,io});
 else await removeTemporary(root,temp);
 await verifyDigest(root,committed?meta.candidateDigest:meta.originalDigest);
 await verifyPreservedFolders(root,meta.preserved);
 await finishInPlace(journal,dir,{committed});return committed;
}
async function swap({root,dir,candidate,journal,meta,onProgress,beforeActivation,activationIO={},candidateExpected}){
 if(beforeActivation){onProgress?.({stage:'backup',message:'Frigjør prosjektets forhåndsvisning og filhåndtak …'});await beforeActivation();}
 await verifyDigest(root,meta.originalDigest);await verifyDigest(candidate,candidateExpected);
 if(await exists(journal))throw recoveryError(journal,'En tidligere maltransaksjon må gjenopprettes først.');
 const original=join(dir,'original'),temp=temporaryName(dir),before=await inventory(root),after=await inventory(candidate);
 if(fingerprint(before)!==meta.originalDigest||fingerprint(after)!==candidateExpected)throw Error('Prosjekt eller kandidat avviker.');
 delta(before,after);if(await exists(join(root,temp))||after.has(temp))throw Error('Midlertidig transaksjonsfil finnes allerede.');
 const identity='.wset-local-project.json';if(before.has(identity)){
  const a=JSON.parse(await readFile(join(root,identity),'utf8')),b=JSON.parse(await readFile(join(candidate,identity),'utf8'));
  if(a.id!==b.id)throw Error('Prosjekt-ID kan ikke endres ved maloppdatering.');
 }
 let journalWritten=false;
 try{
  onProgress?.({stage:'backup',message:'Kopierer og verifiserer originalprosjektet …'});
  await copyInventory(root,original,before,x=>onProgress?.({stage:'backup',...x}),true);
  const preserved={};for(const name of ['Backup','Publish'])preserved[name]=await copyPreservedFolder(root,original,name,onProgress);
  await verifyDigest(original,meta.originalDigest);await verifyDigest(root,meta.originalDigest);await verifyDigest(candidate,candidateExpected);
  await verifyPreservedFolders(original,preserved);await verifyPreservedFolders(root,preserved);
  await atomicJson(join(dir,'transaction.json'),{schema:1,activation:'in-place-v2',root,...(dirname(dir)!==dirname(root)?{projectId:JSON.parse(await readFile(join(root,identity),'utf8')).id}:{}),...meta,candidateDigest:candidateExpected,historyDigest:preserved.Backup,preserved,at:new Date().toISOString()});
  await mkdir(dirname(journal),{recursive:true});if(await exists(journal))throw recoveryError(journal,'En tidligere maltransaksjon må gjenopprettes først.');
  const j={schema:2,root,dir,candidate};await atomicJson(journal,j);journalWritten=true;
  onProgress?.({stage:'activate',message:'Oppdaterer endrede malfiler i eksisterende prosjektmappe …'});
  try{
   await verifyDigest(root,meta.originalDigest);await verifyDigest(candidate,candidateExpected);
   await applyDelta({root,source:candidate,before,after,temp,io:activationIO,onProgress});
   await verifyDigest(root,candidateExpected);await verifyPreservedFolders(root,preserved);
   await atomicJson(join(dir,'committed.json'),{schema:2,candidateDigest:candidateExpected});
  }catch(e){
   onProgress?.({stage:'activate',message:'Avbrutt aktivering – gjenoppretter originalfiler …'});
   try{const committed=await recoverInPlace(j,journal,activationIO);if(committed)return {backup:dir};}
   catch(rollbackError){throw recoveryError(journal,new AggregateError([e,rollbackError],e.message+'; tilbakeføring: '+rollbackError.message));}
   if(retryable.has(e.code))throw Object.assign(Error('Windows blokkerte en enkeltfil. Originalprosjektet er gjenopprettet. '+e.message),{code:e.code,cause:e});throw e;
  }
  try{await finishInPlace(journal,dir,{committed:true});}catch(e){throw recoveryError(journal,e);}
  return {backup:dir};
 }catch(e){if(!journalWritten&&!await exists(journal))await rm(dir,{recursive:true,force:true}).catch(()=>{});throw e;}
}
export async function recoverTemplateSwitch(journal,backupRoot,activationIO={}){
 if(!await exists(journal))return false;const j=JSON.parse(await readFile(journal,'utf8'));
 if(![1,2].includes(j.schema)||(dirname(j.dir)!==dirname(j.root)&&(!backupRoot||dirname(dirname(j.dir))!==backupRoot||! /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(basename(dirname(j.dir)))))||!ticketPattern.test(basename(j.dir))||j.candidate!==join(j.dir,'candidate')||inside(j.root,j.dir)||inside(j.dir,j.root))throw Error('Ugyldig maltransaksjon.');
 try{
  if(!await directoryExists(j.dir)||relative(j.dir,await realpath(j.dir))!=='')throw Error('Utrygg transaksjonsmappe.');
  if(j.schema===2){await recoverInPlace(j,journal,activationIO);return true;}
  const original=join(j.dir,'original'),hasRoot=await directoryExists(j.root),hasOriginal=await directoryExists(original),hasCandidate=await directoryExists(j.candidate);
  if(!hasRoot&&!hasOriginal)throw Error('Prosjekt og sikkerhetskopi mangler: '+j.root);
  const meta=await readManifest(j.dir,j.root);
  if(!hasRoot){await verifyDigest(original,meta.originalDigest);await verifyHistory(original,meta.historyDigest);await renameForActivation(original,j.root,activationIO);}
  else if(hasOriginal&&!hasCandidate){await verifyDigest(original,meta.originalDigest);await verifyDigest(j.root,meta.candidateDigest);await verifyHistory(original,meta.historyDigest);await verifyHistory(j.root,meta.historyDigest);}
  else if(!hasOriginal&&hasCandidate){await verifyDigest(j.root,meta.originalDigest);await verifyHistory(j.root,meta.historyDigest);}
  else throw Error('Tvetydig maltransaksjon. Ingen mapper overskrives.');
  await rm(journal,{force:true});return true;
 }catch(e){throw recoveryError(journal,e);}
}
export async function commitTemplateSwitch({plan,journal,verifyBuild,checkTarget,preflight,approved=false,onProgress,beforeActivation,activationIO}){
 if(!approved)throw Error('Malbytte krever eksplisitt godkjenning.');
 onProgress?.({stage:'inspect'});
 if(fingerprint(await inventory(plan.root))!==plan.sourceDigest)throw Error('Prosjektet er endret. Kjør ny kontroll.');
 if(fingerprint(await inventory(plan.candidate))!==plan.preparedDigest)throw Error('Kandidaten er endret. Kjør ny kontroll.');
 await checkTarget();
 // Approval and module compatibility must fail before copy, npm or build.
 await preflight?.(plan);
 const buildRoot=join(plan.dir,'build');onProgress?.({stage:'copy'});await copyInventory(plan.candidate,buildRoot,plan.prepared,x=>onProgress?.({stage:'copy',...x}));
 onProgress?.({stage:'build'});
 try{await verifyBuild({...plan,candidate:buildRoot});}finally{await rm(buildRoot,{recursive:true,force:true});}
 onProgress?.({stage:'validate'});
 if(fingerprint(await inventory(plan.candidate))!==plan.preparedDigest)throw Error('Kandidaten er endret under bygging.');
 if(fingerprint(await inventory(plan.root))!==plan.sourceDigest)throw Error('Prosjektet ble endret under bygging.');
 await checkTarget();
 // Remove dry-run outputs so no candidate export is mistaken for a published website.
 for(const name of ['dist','exports','.astro','preview-offline'])await rm(join(plan.candidate,name),{recursive:true,force:true});
 await markDesignChanged(plan.root,plan.candidate);
 if(fingerprint(await inventory(plan.root))!==plan.sourceDigest)throw Error('Prosjektet ble endret før aktivering.');
 onProgress?.({stage:'backup'});
 return swap({onProgress,beforeActivation,activationIO,candidateExpected:fingerprint(await inventory(plan.candidate)),root:plan.root,dir:plan.dir,candidate:plan.candidate,journal,meta:{from:plan.sourceTemplate,to:plan.targetTemplate,kind:plan.kind||'switch',originalDigest:plan.sourceDigest}});
}
async function markDesignChanged(root,candidate){const p=join(root,'.wset-local-project.json');if(await exists(p)){const meta=JSON.parse(await readFile(p,'utf8'));meta.designChangedAt=new Date().toISOString();meta.templateDependencyGeneration=randomUUID();if(meta.lifecycle)meta.lifecycle.validation=null;await atomicJson(join(candidate,'.wset-local-project.json'),meta);}}
// In-place activation intentionally leaves generated caches alone. Reinstall
// local build dependencies on the next approved export after a design change.
async function dependencyStamp(root){
 const p=join(root,'.wset-local-project.json');if(!await exists(p))return null;
 const meta=JSON.parse(await readFile(await safeProjectPath(root,'.wset-local-project.json'),'utf8'));
 if(!meta.templateDependencyGeneration)return null;
 const inputs={};for(const n of ['package.json','package-lock.json'])inputs[n]=await exists(join(root,n))?await digest(await safeProjectPath(root,n)):null;
 return {schema:1,generation:meta.templateDependencyGeneration,inputs};
}
export async function templateDependencyRefreshRequired(root){
 const expected=await dependencyStamp(root);if(!expected)return false;
 try{return !isDeepStrictEqual(expected,JSON.parse(await readFile(await safeProjectPath(root,'node_modules/.wset-template-dependencies.json'),'utf8')));}catch{return true;}
}
export async function recordTemplateDependencyRefresh(root){
 const expected=await dependencyStamp(root);if(!expected)return;
 const dir=await safeProjectPath(root,'node_modules',{kind:'directory'});const marker=join(dir,'.wset-template-dependencies.json');
 if(await exists(marker))await safeProjectPath(root,'node_modules/.wset-template-dependencies.json');
 await atomicJson(marker,expected);
}
export async function listTemplateBackups(root,backupRoot){root=await realpath(root);const parent=await backupParent(root,backupRoot),out=[];for(const d of await readdir(parent,{withFileTypes:true})){if(!d.isDirectory()||!ticketPattern.test(d.name))continue;const dir=join(parent,d.name);try{const m=await readManifest(dir,root);if(await exists(join(dir,'original'))&&(m.activation!=='in-place-v2'||await exists(join(dir,'committed.json'))))out.push({id:d.name,...m});}catch{}}return out.sort((a,b)=>b.at.localeCompare(a.at));}
export async function rollbackTemplateSwitch({root,id,journal,expectedRevision,approved=false,registry,backupRoot,beforeActivation,activationIO,onProgress}){
 if(!approved||!ticketPattern.test(id))throw Error('Tilbakeføring krever en godkjent sikkerhetskopi.');root=await realpath(root);const old=join(await backupParent(root,backupRoot),id),meta=await readManifest(old,root),backup=join(old,'original');
 if(meta.activation==='in-place-v2'){const marker=JSON.parse(await readFile(await safeProjectPath(old,'committed.json'),'utf8'));if(marker.schema!==2||marker.candidateDigest!==meta.candidateDigest)throw Error('Sikkerhetskopien tilhører en ufullført maltransaksjon.');}
 const current=await readDesignerProject(root,{registry});if(expectedRevision&&current.revision!==expectedRevision)throw Error('Prosjektet er endret siden åpning. Last inn på nytt.');const previous=await readDesignerProject(backup,{registry}),before=fingerprint(await inventory(root));
 // Preserve the selected backup as well as today's full original, including newer work.
 const dir=await newStage(root,backupRoot),candidate=join(dir,'candidate');
 try{const files=await inventory(backup);if(meta.originalDigest&&fingerprint(files)!==meta.originalDigest)throw Error('Sikkerhetskopien er endret.');await copyInventory(backup,candidate,files);if(fingerprint(await inventory(candidate))!==fingerprint(files)||fingerprint(await inventory(root))!==before)throw Error('Prosjekt eller sikkerhetskopi er endret.');
  await markDesignChanged(root,candidate);
  // Template rollback is a design operation, not a rollback of current task data.
  for(const file of ['.wset-tasks.json','.wset-analytics-notes.json']){const source=join(root,file);if(await exists(source)){const st=await lstat(source);if(!st.isFile()||st.isSymbolicLink())throw Error('Utrygg prosjektfil.');await copyFile(source,join(candidate,file));}else await rm(join(candidate,file),{force:true});}
  await rm(join(candidate,'Reports'),{recursive:true,force:true});if(await exists(join(root,'Reports')))await copyInventory(join(root,'Reports'),join(candidate,'Reports'),await inventory(join(root,'Reports')));
  if(fingerprint(await inventory(root))!==before)throw Error('Prosjektet ble endret før tilbakeføring.');
  return await swap({root,dir,candidate,journal,beforeActivation,activationIO,onProgress,candidateExpected:fingerprint(await inventory(candidate)),meta:{kind:'rollback',from:current.template,to:previous.template,restoredFrom:id,originalDigest:before}});
 }catch(e){if(!await exists(join(dir,'original'))&&!await exists(journal))await rm(dir,{recursive:true,force:true});throw e;}
}
