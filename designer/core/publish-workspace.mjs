import {assertAnalyticsArchives} from './analytics-publication.mjs';
import {assertNoHybridRuntimePaths,assertNoHybridPayloads} from './hybrid-module-contract.mjs';
/** Materialise the verified deployment pair, not the editable project. */
import {mkdir,rename,rm,writeFile,lstat} from 'node:fs/promises';
import {join,dirname,basename} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {safeProjectPath,canonicalDirectory,readSafeProjectFile} from './safe-project-path.mjs';
import {readSafeProjectZipEntries,readBoundedZipFile,writeZip,MAX_ARCHIVE} from './project-archive.mjs';
import {withProjectLock} from './project-storage.mjs';
import {SECURITY_MANIFEST} from './security-publication.mjs';
import {verifyManualZips,verifyPublicationManifest,generateWebsite} from './website-generator.mjs';
import {replaceBuildArtifacts} from './build-trust.mjs';
import {projectInputFingerprint} from './project-integrity.mjs';
import {archiveDigests} from './server-publication.mjs';
import {assertWebsiteImportLayout} from './import-storage-layout.mjs';
import {runtimeReference,resolveBackupPropertyRuntime} from './template-property-runtime.mjs';
import {assertPropertyPublicationRuntime,assertNoPropertyWebsiteData} from './import-storage-runtime.mjs';
import {assertNoPropertyTestArtifacts} from './production-export-integrity.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const roots=['www','public','public_html'];
const stageName='.wset-publish-transaction';
const exists=async p=>{try{await lstat(p);return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}};
const zipName=/^WSET-publish-[A-Za-z0-9_-]+\.zip$/;
export async function validateEntries(bytes,webRoot,{requireNativeProperty=false,propertyRuntime=null}={}){
 if(!roots.includes(webRoot))throw Error('Ugyldig webrot.');
 const entries=readSafeProjectZipEntries(bytes,{deployment:true});
 if(entries.some(e=>!e.name.startsWith(webRoot+'/')&&!/^(app|storage|config|vendor)\//.test(e.name)))throw Error('Ugyldig publiseringsarkiv.');
 const pub=new Map(entries.filter(e=>e.name.startsWith(webRoot+'/')&&e.name!==webRoot+'/').map(e=>[e.name.slice(webRoot.length+1),e.bytes]));
 const names=new Set(entries.map(e=>e.name));
 const privateNames=entries.filter(e=>!e.name.startsWith(webRoot+'/')).map(e=>e.name);
 assertNoHybridRuntimePaths(privateNames);assertAnalyticsArchives(pub,new Map(entries.filter(e=>!e.name.startsWith(webRoot+'/')).map(e=>[e.name,e.bytes])));
 if(!pub.get('index.html')?.length||!names.has('storage/imports/Property/New/')||!names.has('storage/imports/Property/Existing/')||!names.has('storage/imports/Interior/Furniture/'))throw Error('Ufullstendig publiseringsarkiv.');
 const priv=new Map(entries.filter(e=>!e.name.startsWith(webRoot+'/')).map(e=>[e.name,e.bytes]));
 assertPropertyPublicationRuntime(pub,priv,{propertyRuntime,requireGateway:requireNativeProperty,requireNativeProperty:requireNativeProperty&&pub.has('api/property/public-config.php')});
 assertWebsiteImportLayout(priv);
 assertNoPropertyWebsiteData(priv);
 assertNoPropertyTestArtifacts(pub,priv);
 verifyPublicationManifest(pub,JSON.parse((pub.get('cbpm-publication-manifest.json')||priv.get(SECURITY_MANIFEST))?.toString('utf8')||'null'),priv);
 return entries;
}
async function recover(root){
 const path=join(root,stageName);if(!await exists(path))return;
 const stage=await safeProjectPath(root,stageName,{kind:'directory'});
 const marker=JSON.parse(await readSafeProjectFile(stage,'transaction.json',{maxBytes:16384}));
 if(marker.schema!==1||marker.kind!=='wset-publish')throw Error('Ukjent publiseringstransaksjon.');
 const prior=join(stage,'previous'),target=join(root,'Publish');
 if(await exists(prior)){await safeProjectPath(stage,'previous',{kind:'directory'});if(!await exists(target))await rename(prior,target);else await safeProjectPath(root,'Publish',{kind:'directory'});}
 // A completed backup is intentionally retained even if an interrupted activation was rolled back.
 await rm(stage,{recursive:true,force:true});
}
export async function preparePublishFolder(root){root=await canonicalDirectory(root);if(await exists(join(root,stageName)))await withProjectLock(root,()=>recover(root));return safeProjectPath(root,'Publish',{kind:'directory',create:true});}
async function activate(root,entries,{beforeActivate=async()=>{}}={}){
 await recover(root);
 const target=join(root,'Publish'),stage=join(root,stageName);if(await exists(target))await safeProjectPath(root,'Publish',{kind:'directory'});
 await mkdir(stage,{mode:0o700});let moved=false,committed=false,keep=false;
 try{
  await writeFile(join(stage,'transaction.json'),JSON.stringify({schema:1,kind:'wset-publish'}),{flag:'wx',mode:0o600});
  const next=join(stage,'next');await mkdir(next,{mode:0o700});
  const folders=new Set(),files=[];for(const e of entries){const dest=join(next,...e.name.replace(/\/$/,'').split('/'));if(e.name.endsWith('/'))folders.add(dest);else{folders.add(dirname(dest));files.push({e,dest});}}
  for(const dir of folders)await mkdir(dir,{recursive:true});
  // Independent local files, bounded I/O. Always drain the started batch on error.
  const fileBatches=async fn=>{for(let i=0;i<files.length;i+=4){const settled=await Promise.allSettled(files.slice(i,i+4).map(fn));const failure=settled.find(x=>x.status==='rejected');if(failure)throw failure.reason;}};
  await fileBatches(({e,dest})=>writeFile(dest,e.bytes,{flag:'wx',mode:0o600}));
  await fileBatches(async({e})=>{if(sha(await readSafeProjectFile(next,e.name,{maxBytes:e.bytes.length}))!==sha(e.bytes))throw Error('Kontroll av utpakket fil feilet: '+e.name);});
  await beforeActivate(stage);
  if(await exists(target)){await safeProjectPath(root,'Publish',{kind:'directory'});await rename(target,join(stage,'previous'));moved=true;}
  await rename(next,target);committed=true;
 }catch(e){if(moved&&!committed)try{await rename(join(stage,'previous'),target);}catch(rollback){keep=true;throw Error(e.message+' · Gjenoppretting kreves: '+rollback.message);}throw e;}
 finally{if(!keep)await rm(stage,{recursive:true,force:true}).catch(()=>{});}
 return target;
}
export async function createPublishWorkspace({root,generated,site,checkCurrent=async()=>{},projectId=null,expectedDigests=null,propertyRuntime=null}){
 root=await canonicalDirectory(root);
 return withProjectLock(root,async()=>{
  const {webRoot,zipPath,privateZipPath}=generated;if(!roots.includes(webRoot))throw Error('Ugyldig webrot.');
  const publicBytes=await readBoundedZipFile(zipPath),privateBytes=await readBoundedZipFile(privateZipPath);
  if(expectedDigests&&(sha(publicBytes)!==expectedDigests[0]||sha(privateBytes)!==expectedDigests[1]))throw Error('ZIP-filene ble endret.');
  verifyManualZips(publicBytes,privateBytes,site,{propertyRuntime});
 assertAnalyticsArchives(new Map(readSafeProjectZipEntries(publicBytes,{deployment:true}).map(e=>[e.name,e.bytes])),new Map(readSafeProjectZipEntries(privateBytes,{deployment:true}).map(e=>[e.name,e.bytes])),{enabled:site?.websiteAnalytics?.enabled===true,required:site?.websiteAnalytics?.enabled===true});
  const entries=[{name:webRoot+'/',bytes:Buffer.alloc(0)},...readSafeProjectZipEntries(publicBytes,{deployment:true}).map(e=>({...e,name:webRoot+'/'+e.name})),...readSafeProjectZipEntries(privateBytes,{deployment:true})];
  const archive=writeZip(entries,{privateFiles:true}),validated=await validateEntries(archive,webRoot,{propertyRuntime});
  const backupDir=await safeProjectPath(root,'Backup',{kind:'directory',create:true});
  const slug=basename(root).replace(/[^a-zA-Z0-9_-]+/g,'-').slice(0,60)||'website';
  const name='WSET-publish-'+slug+'-'+new Date().toISOString().replace(/[:.]/g,'-')+'-'+randomUUID().slice(0,8)+'.zip',backupPath=join(backupDir,name),metaPath=backupPath+'.json';
  let created=false,metaCreated=false;
  try{
   const publishPath=await activate(root,validated,{beforeActivate:async stage=>{
    await checkCurrent();
    const pending=join(stage,'backup.zip'),pendingMeta=join(stage,'backup.json');
    await writeFile(pending,archive,{flag:'wx',mode:0o600});
    if(sha(await readBoundedZipFile(pending))!==sha(archive))throw Error('Sikkerhetskopien kunne ikke verifiseres.');
    await writeFile(pendingMeta,JSON.stringify({schema:1,projectId,webRoot,...(propertyRuntime?{templateRuntime:runtimeReference(propertyRuntime)}:{}),sha256:sha(archive),universalTest:!!generated.universalTest,createdAt:new Date().toISOString()},null,2)+'\n',{flag:'wx',mode:0o600});
    await checkCurrent();await safeProjectPath(root,'Backup',{kind:'directory'});
    if(await exists(metaPath)||await exists(backupPath))throw Error('Sikkerhetskopien finnes allerede.');
    await rename(pendingMeta,metaPath);metaCreated=true;
    await rename(pending,backupPath);created=true;
   }});
   return {publishPath,backupPath,backupSha256:sha(archive),publishFolders:[...new Set(validated.map(e=>e.name.split('/')[0]))].sort()};
  }catch(e){if(metaCreated)await rm(metaPath,{force:true});if(created)await rm(backupPath,{force:true});throw e;}
 });
}
export async function restorePublishWorkspace({root,backupName,projectId=null,requireNativeProperty=false,resolveTemplateRuntime}){
 root=await canonicalDirectory(root);if(!zipName.test(backupName)||basename(backupName)!==backupName)throw Error('Velg en WSET-publiseringsbackup.');
 return withProjectLock(root,async()=>{
  const dir=await safeProjectPath(root,'Backup',{kind:'directory'}),meta=JSON.parse(await readSafeProjectFile(dir,backupName+'.json',{maxBytes:16384}));
  if(meta.schema!==1||meta.projectId!==projectId||!roots.includes(meta.webRoot)||!/^[a-f0-9]{64}$/.test(meta.sha256))throw Error('Sikkerhetskopien tilhører ikke prosjektet.');
  const bytes=await readSafeProjectFile(dir,backupName,{maxBytes:MAX_ARCHIVE});if(sha(bytes)!==meta.sha256)throw Error('Sikkerhetskopiens SHA-256 avviker.');
  const propertyRuntime=await resolveBackupPropertyRuntime(meta,resolveTemplateRuntime);
  const entries=await validateEntries(bytes,meta.webRoot,{requireNativeProperty,propertyRuntime}),publishPath=await activate(root,entries);
  return {publishPath,webRoot:meta.webRoot,universalTest:meta.universalTest===true||entries.some(e=>e.name==='app/assistant/snapshot/universal-runtime.json')};
 });
}

/** Keep the compatibility ZIPs and Publish in sync for handled build/activation failures. */
export async function generatePublishWebsite({root,site,...options}){
 root=await canonicalDirectory(root);const destination=await safeProjectPath(root,'exports',{kind:'directory',create:true});
 return replaceBuildArtifacts(destination,['01-WWW.zip','02-UTENFOR-WWW.zip','CBPM-files-to-remove.txt','CBPM-publication-manifest.json','CBPM-filer-som-skal-fjernes.txt','WSET-assistant-deployment.txt'],async()=>{
  const generated=await generateWebsite({...options,root,destination,onProgress:p=>options.onProgress?.(p.stage==='complete'?{stage:'package',message:'Klargjør Publish og Backup …'}:p)});
  const digests=await archiveDigests(generated.zipPath,generated.privateZipPath);
  const publish=await createPublishWorkspace({root,generated,site,projectId:options.projectId??null,expectedDigests:digests,propertyRuntime:options.propertyRuntime,checkCurrent:async()=>{
   if((await projectInputFingerprint(root,{moduleRoot:site.smartAssistant?.enabled===true?options.moduleRoot:null})).digest!==generated.inputFingerprint.digest||JSON.stringify(await archiveDigests(generated.zipPath,generated.privateZipPath))!==JSON.stringify(digests))throw Error('Prosjektet eller eksporten ble endret. Generer på nytt.');
  }});
  return {...generated,...publish,digests};
 });
}
