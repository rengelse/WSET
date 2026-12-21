import {writeFile,rename,mkdir,readdir,open,rm,rmdir,copyFile} from 'node:fs/promises';
import {constants} from 'node:fs';
import {resolve,join,dirname} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {validateSiteProject} from '../engines/cbpm-astro-v1/lib/site-project.mjs';
import {reconcileEntityMedia} from './entity-media-storage.mjs';
import {readProjectTemplate} from './template-contract.mjs';
import {activeProjectModel,preserveHistoricalPropertyData} from './historical-property-data.mjs';
import {migrateProjectForDesigner} from './project-migrations.mjs';
import {SAVE_JOURNAL,assertNoLegacySaveJournal} from './legacy-save-journal-guard.mjs';
import {canonicalDirectory,inside,samePath,safeProjectPath,readSafeProjectFile} from './safe-project-path.mjs';

const sha=data=>createHash('sha256').update(data).digest('hex');
const projectFile=root=>join(root,'project','website.json');
const lockName='.wset-write.lock';
let centralBackupRoot=null;
export function setProjectBackupRoot(root){centralBackupRoot=root;}
const skipped=new Set([SAVE_JOURNAL,'.wset-recovery.lock','node_modules','dist','exports','.astro','.git','preview-offline','_migration-backup-v101','backups',lockName]);
const conflict=()=>Object.assign(Error('Prosjektfilen ble endret av et annet program etter åpning. Last inn prosjektet på nytt før du lagrer.'),{code:'WSET_REVISION_CONFLICT'});
// Exclusive filesystem lock also protects cooperating WSET processes. Never steal a stale lock automatically.
export async function withProjectLock(folder,fn){
 const dir=await safeProjectPath(folder,'project',{kind:'directory'}),file=join(dir,lockName);let handle;
 try{handle=await open(file,'wx',0o600);}catch(e){if(e.code==='EEXIST')throw Object.assign(Error('Prosjektet er låst av en annen lagring eller kopiering. Hvis WSET har krasjet, bruk Reparer avbrutt lagring under Mine prosjekter.'),{code:'WSET_PROJECT_LOCKED'});throw e;}
 try{await handle.writeFile(JSON.stringify({pid:process.pid,at:new Date().toISOString()}));await handle.sync();await assertNoLegacySaveJournal(folder);return await fn();}
 finally{await handle.close();await rm(file,{force:true});}
}
async function checkedRevision(folder,revision){const bytes=await readSafeProjectFile(folder,'project/website.json');if(sha(bytes)!==revision)throw conflict();return bytes;}
export async function readProjectData(root){
 const folder=await canonicalDirectory(root);
 const bytes=await readSafeProjectFile(folder,'project/website.json');
 const rawSite=JSON.parse(bytes.toString('utf8'));
 const active=activeProjectModel(rawSite);
 const sourceSnapshot=JSON.stringify(active);
 const site=migrateProjectForDesigner(active);
 const report=validateSiteProject(site,{root:folder});
 if(!report.ok)throw Error('Prosjektet kan ikke åpnes:\n'+report.errors.join('\n'));
 return {root:folder,site,revision:sha(bytes),report,sourceSnapshot};
}
export async function readDesignerProject(root,options){
 const data=await readProjectData(root);
 return {...data,template:await readProjectTemplate(data.root,options)};
}
// Website generation only reconciles non-property media. The authoritative
// property service is deliberately not contacted by local save/build operations.
export async function prepareSavedProjectMedia({root,site,revision}){
 const captured=structuredClone(site),folder=await canonicalDirectory(root);
 return withProjectLock(folder,async()=>{
  await checkedRevision(folder,revision);
  await reconcileEntityMedia(folder,captured,{includeProperties:false});
  await checkedRevision(folder,revision);
 });
}
// Compatibility for historical test/tool callers; no legacy feed writes.
export const refreshSavedOwnFeed=prepareSavedProjectMedia;
export async function persistDesignerProject({root,site,revision}){
 // Snapshot before the first await: callers must never commit a moving model.
 const captured=structuredClone(site),backupRoot=centralBackupRoot,folder=await canonicalDirectory(root);
 return withProjectLock(folder,async()=>{
  const report=validateSiteProject(captured,{root:folder});
  if(!report.ok)throw Error('Kan ikke lagre ugyldig prosjekt:\n'+report.errors.join('\n'));
  const filename=projectFile(folder),existing=await checkedRevision(folder,revision),fresh=Buffer.from(JSON.stringify(preserveHistoricalPropertyData(captured,JSON.parse(existing)),null,2)+'\n');
  let backup=null,temp=null;
  try{
   if(sha(fresh)!==revision){
    let backups;
    if(backupRoot){const meta=JSON.parse(await readSafeProjectFile(folder,'.wset-local-project.json'));if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(meta.id))throw Error('Ugyldig prosjekt-ID.');backups=await safeProjectPath(backupRoot,meta.id+'/Content',{kind:'directory',create:true});}
    else backups=await safeProjectPath(folder,'project/backups',{kind:'directory',create:true});
    const timestamp=new Date().toISOString().replace(/[-:TZ.]/g,'').slice(0,14);
    backup=join(backups,`website-${timestamp}-${randomUUID().slice(0,8)}.json`);
    await writeFile(backup,existing,{flag:'wx',flush:true});
    temp=join(dirname(filename),`.website-${randomUUID()}.tmp`);
    await writeFile(temp,fresh,{flag:'wx',flush:true});
   }
   await reconcileEntityMedia(folder,captured,{includeProperties:false});
   await checkedRevision(folder,revision); // Detect external edits made during staging.
   if(temp)await rename(temp,filename);
  }catch(error){
   if(temp)await rm(temp,{force:true}).catch(()=>{});
   throw error;
  }
  return {revision:sha(fresh),backup,report,sourceSnapshot:JSON.stringify(captured)};
 });
}
function excluded(name){name=name.toLowerCase();return skipped.has(name)||name==='.wset-local-project.json'||name.startsWith('.wset-tasks.json.tmp-')||name.startsWith('.wset-analytics-notes.json.tmp-')||name==='.env'||name.startsWith('.env.')||name.startsWith('.secret')||['credentials.json','id_rsa','id_ed25519'].includes(name)||/^\.(?:website-|wset-save-stage-|wset-image-stage-).*\.tmp$/.test(name);}
async function copyTree(src,stage,relativePath=''){
 const folder=relativePath?await safeProjectPath(src,relativePath,{kind:'directory'}):src;
 for(const entry of await readdir(folder,{withFileTypes:true})){
  if((!relativePath&&['publish','backup','.wset-publish-transaction'].includes(entry.name.toLowerCase()))||excluded(entry.name))continue;
  const rel=relativePath?relativePath+'/'+entry.name:entry.name,out=join(stage,...rel.split('/'));
  if(entry.isSymbolicLink())throw Error('Prosjektkopi avbrutt: lenke i '+rel);
  if(entry.isDirectory()){await safeProjectPath(src,rel,{kind:'directory'});await mkdir(out);await copyTree(src,stage,rel);}
  else if(entry.isFile()){const input=await safeProjectPath(src,rel);await copyFile(input,out,constants.COPYFILE_EXCL);await safeProjectPath(src,rel);}
  else throw Error('Prosjektkopi avbrutt: ugyldig filtype i '+rel);
 }
}
async function emptyDestination(dest){try{await canonicalDirectory(dest);if((await readdir(dest)).length)throw Error('Målmappen må være tom.');return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}}
export async function saveDesignerProjectAs({root,site,destination,registry,revision,preserveIdentity=false}){
 const captured=structuredClone(site),src=await canonicalDirectory(root),dest=resolve(destination);
 if(samePath(src,dest)||inside(src,dest)||inside(dest,src))throw Error('Velg en ny prosjektmappe utenfor den opprinnelige.');
 const parent=await canonicalDirectory(dirname(dest));
 if(samePath(src,parent)||inside(src,parent))throw Error('Velg en ny prosjektmappe utenfor den opprinnelige.');
 return withProjectLock(src,async()=>{
  const existed=await emptyDestination(dest),original=await readSafeProjectFile(src,'project/website.json'),expected=revision??sha(original);
  if(sha(original)!==expected)throw conflict();
  const report=validateSiteProject(captured,{root:src});if(!report.ok)throw Error('Prosjektet har ugyldig innhold. Lagre som er avbrutt.');
  const stage=join(parent,`.wset-copy-${randomUUID()}`);await mkdir(stage);let removedEmpty=false,committed=false;
  try{
   await copyTree(src,stage);
   if(preserveIdentity){let bytes;try{bytes=await readSafeProjectFile(src,'.wset-local-project.json',{maxBytes:1024*1024});}catch(e){if(e.code!=='ENOENT')throw e;}
    if(bytes){const meta=JSON.parse(bytes);if(meta.schema!==1||!(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(meta.id)))throw Error('Ugyldig prosjektidentitet.');await writeFile(join(stage,'.wset-local-project.json'),bytes,{flag:'wx',mode:0o600,flush:true});}}

   await writeFile(projectFile(stage),JSON.stringify(preserveHistoricalPropertyData(captured,JSON.parse(original)),null,2)+'\n',{flush:true});
   await reconcileEntityMedia(stage,captured,{includeProperties:false});
   const checked=await readDesignerProject(stage,{registry});
   await checkedRevision(src,expected);
   if(await emptyDestination(dest)!==existed)throw Error('Målmappen ble endret. Prøv igjen.');
   if(existed){await rmdir(dest);removedEmpty=true;}
   await rename(stage,dest);committed=true;
   return {...checked,root:dest};
  }finally{
   if(!committed){await rm(stage,{recursive:true,force:true});if(removedEmpty)await mkdir(dest).catch(e=>{if(e.code!=='EEXIST')throw e;});}
  }
 });
}

/** Explicit user-approved recovery. An unknown/live PID is never unlocked. */
export async function recoverInterruptedProject(root){
 const base=await canonicalDirectory(root),dir=await safeProjectPath(base,'project',{kind:'directory'}),guard=join(dir,'.wset-recovery.lock');
 const mutex=await open(guard,'wx',0o600);try{
  const lock=join(dir,lockName);let previous=null;try{previous=await readSafeProjectFile(base,'project/'+lockName,{maxBytes:4096});}catch(e){if(e.code!=='ENOENT')throw e;}
  if(previous){let info;try{info=JSON.parse(previous);}catch{throw Error('Ukjent låsefil. Kontroller at prosjektet ikke er i bruk før manuell gjenoppretting.');}
   if(!Number.isInteger(info.pid)||info.pid<1)throw Error('Ukjent eier av prosjektlås.');
   try{process.kill(info.pid,0);throw Error('Prosjektets låseprosess kjører fortsatt.');}catch(e){if(e.code!=='ESRCH')throw e;}
   if(!(await readSafeProjectFile(base,'project/'+lockName,{maxBytes:4096})).equals(previous))throw Error('Prosjektlåsen ble endret.');
   await assertNoLegacySaveJournal(base);
   await rm(lock);
  }
  return await withProjectLock(base,async()=>({recovered:false,lockRecovered:!!previous}));
 }finally{await mutex.close();await rm(guard,{force:true});}
}
