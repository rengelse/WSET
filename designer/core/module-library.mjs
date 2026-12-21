import {universalId,validateUniversalManifest,inspectUniversalFiles,assertPublisherTrusted,inspectSignedFiles} from './universal-module-contract.mjs';
/** Immutable per-user module library. Import only writes files; it NEVER runs code from a ZIP.
 * WSET supplies an approved module's absolute location to the website's fixed build pipeline.
 */
import {writeFile,mkdir,rm,rename,lstat,realpath,stat,readdir} from 'node:fs/promises';
import {resolve,join,sep,dirname,basename} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {readSafeProjectZipEntries,readBoundedZipFile} from './project-archive.mjs';
import {safeProjectPath,canonicalDirectory,readSafeProjectFile} from './safe-project-path.mjs';
import {inspectProgramFiles,validateProgramManifest,PROGRAM_ID,PROGRAM_FILES} from './program-module-contract.mjs';

import {hybridIds,isHybridId,validateHybridManifest,hybridRequiredFiles,inspectHybridFiles,hybridDescriptor,analyticsAbi} from './hybrid-module-contract.mjs';
import {VAULT_ID,inspectVaultFiles,validateVaultManifest} from './password-vault-contract.mjs';
const knownIds=()=>[MODULE_ID,PROGRAM_ID,VAULT_ID,...hybridIds()];
const supported=id=>knownIds().includes(id)||universalId(id);
export async function installedUniversalIds(root){if(!root)return [];return (await readdir(root,{withFileTypes:true}).catch(e=>{if(e.code==='ENOENT')return [];throw e;})).filter(d=>d.isDirectory()&&!d.isSymbolicLink()&&universalId(d.name)).map(d=>d.name).sort();}
const prefix='modules/smart-assistant/';
const required=['module.json','frontend/smart-assistant.js','frontend/smart-assistant-live.js','styles/smart-assistant.css','backend/src/Assistant.php','backend/runtime/api.php','backend/runtime/session.php','backend/runtime/entry-api.php'];
const versionRe=/^[0-9]+\.[0-9]+\.[0-9]+(?:[-+][A-Za-z0-9.+-]+)?$/;
const MAX_MODULE_ZIP=80*1024*1024;
export const MODULE_ID='smart-assistant';
// Optional presentation metadata from the manifest, with legacy defaults.
// Only plain text and symbolic icon names are accepted; never URLs or executable markup.
function presentation(value){
 const text=(v,max)=>typeof v==='string'&&v.trim()&&v.length<=max&&!/[\x00-\x1f\x7f<>]/.test(v)?v.trim():undefined;
 const name=text(value.name,120),description=text(value.description,300),icon=['bot','puzzle','calendar','home','chart','languages'].includes(value.icon)?value.icon:undefined;
 return Object.fromEntries(Object.entries({name,description,icon}).filter(([,v])=>v!==undefined));
}
function validateManifest(value){
 if(value?.schema!=='wset-website-module-v1'||value?.id!==MODULE_ID||value?.requiredProjectEngine!=='cbpm-astro-v1'||value?.deployment!=='manual-two-zip'||!versionRe.test(value.version||''))
  throw Error('ZIP-filen er ikke en kompatibel Smart Assistant-modul for CBPM.');
 if(value.public?.js?.join('|')!=='frontend/smart-assistant.js|frontend/smart-assistant-live.js'||value.public?.css?.join('|')!=='styles/smart-assistant.css')
  throw Error('Modulen har et ukjent offentlig grensesnitt.');
 if(!Array.isArray(value.endpoints)||value.endpoints.join('|')!=='/api/assistant/api.php|/api/assistant/session.php')throw Error('Modulen har ukjente endepunkter.');
 return {id:MODULE_ID,version:value.version,engine:value.requiredProjectEngine};
}
export function inspectAssistantModuleZip(bytes){
 if(!Buffer.isBuffer(bytes)||bytes.length>MAX_MODULE_ZIP)throw Error('Modul-ZIP er for stor.');
 const entries=readSafeProjectZipEntries(bytes);
 return {...inspectAssistantEntries(entries),checksum:createHash('sha256').update(bytes).digest('hex')};
}
function inspectAssistantEntries(entries){
 const mapped=new Map();
 for(const {name,bytes:content} of entries){
  if(!name.startsWith(prefix)||name===prefix)throw Error('Modul-ZIP kan bare inneholde filer under modules/smart-assistant/: '+name);
  const rel=name.slice(prefix.length);
  if(!/^(?:module\.json|signature\.json|README\.md|backend\/[A-Za-z0-9._/-]+|frontend\/[A-Za-z0-9._/-]+|styles\/[A-Za-z0-9._/-]+|integration\/[A-Za-z0-9._/-]+|tests\/[A-Za-z0-9._/-]+)$/.test(rel))throw Error('Uventet modulfil: '+rel);
  if(mapped.has(rel))throw Error('Duplisert modulfil.');
  mapped.set(rel,content);
 }
 for(const name of required)if(!mapped.has(name))throw Error('Smart Assistant mangler fil: '+name);
 let manifest;try{manifest=JSON.parse(mapped.get('module.json').toString('utf8'))}catch{throw Error('Ugyldig module.json i modul-ZIP.');}
 const info=validateManifest(manifest);
 const signed=mapped.has('signature.json');
 if(signed||Object.hasOwn(manifest,'releaseAbi')){
  if(manifest.releaseAbi!=='assistant-v2'||!signed||!/^\d+\.\d+\.\d+$/.test(manifest.version)||Number(manifest.version.split('.')[0])<2)throw Error('Ugyldig signert Smart Assistant-kontrakt.');
  if(['1.9.18-module.32','1.9.19-module.33','2.0.0'].includes(manifest.version))throw Error('Historisk Smart Assistant-versjon kan ikke erstattes med signert pakke.');
  for(const name of ['backend/src/UniversalRuntimeDispatcher.php','backend/src/UniversalExportContract.php'])if(!mapped.has(name))throw Error('Smart Assistant mangler ABI-fil: '+name);
  info.publisher=inspectSignedFiles(mapped);info.releaseAbi=manifest.releaseAbi;
 }
 return {...info,metadata:presentation(manifest),files:mapped};
}
// Scope is determined by Core's registered adapter, never by a manifest flag alone.
export function inspectModuleZip(bytes){
 if(!Buffer.isBuffer(bytes)||bytes.length>MAX_MODULE_ZIP)throw Error('Modul-ZIP er for stor.');
 const entries=readSafeProjectZipEntries(bytes,{moduleArchive:true}), manifests=entries.filter(x=>/^modules\/[a-z0-9-]+\/module\.json$/.test(x.name));
 if(manifests.length!==1)throw Error('Modul-ZIP må inneholde ett modulmanifest.');
 if(manifests[0].name===`modules/${MODULE_ID}/module.json`)return inspectAssistantModuleZip(bytes);
 if(manifests[0].name===`modules/${PROGRAM_ID}/module.json`){
  const info=inspectProgramFiles(entries);return {...info,checksum:createHash('sha256').update(bytes).digest('hex')};
 }
 const hybridId=manifests[0].name.split('/')[1];
 if(hybridId===VAULT_ID)return {...inspectVaultFiles(entries),checksum:createHash('sha256').update(bytes).digest('hex')};
 if(isHybridId(hybridId))return {...inspectHybridFiles(entries,hybridId),checksum:createHash('sha256').update(bytes).digest('hex')};
 if(universalId(hybridId))return {...inspectUniversalFiles(entries,hybridId),checksum:createHash('sha256').update(bytes).digest('hex')};
 throw Error('Modultypen støttes ikke av denne WSET-versjonen.');
}
export function moduleReference(module){return {id:module.id,version:module.version,checksum:module.checksum};}
function stateFile(libraryRoot,id=MODULE_ID){return join(resolve(libraryRoot),id,'active.json')}
const requiredFiles=(id,version)=>id===VAULT_ID?['module.json','signature.json']:id===MODULE_ID?required:isHybridId(id)?hybridRequiredFiles(id,version):universalId(id)?['module.json','signature.json']:PROGRAM_FILES;
const validateFor=(id,value)=>id===VAULT_ID?validateVaultManifest(value):id===MODULE_ID?validateManifest(value):isHybridId(id)?validateHybridManifest(value,id):universalId(id)?validateUniversalManifest(value,id):validateProgramManifest(value);
async function moduleHome(root,id,create=false){
 if(!supported(id))throw Error('Ukjent modul-ID.');
 if(create)await mkdir(root,{recursive:true});
 await canonicalDirectory(root);
 return safeProjectPath(root,id,{kind:'directory',create});
}
const refPattern=/^[a-f0-9]{64}$/;
const legacyFile=root=>join(resolve(root),MODULE_ID,'legacy-default.json');
const receiptFile=(root,checksum,id=MODULE_ID)=>join(resolve(root),id,'receipts',checksum+'.json');
const retiredFile=(root,checksum,id=MODULE_ID)=>join(resolve(root),id,'retired',checksum+'.json');
async function isRetired(root,checksum,id=MODULE_ID){return !!(await readState(retiredFile(root,checksum,id)));}
async function readState(file){try{return JSON.parse((await readSafeProjectFile(dirname(file),basename(file),{maxBytes:4*1024*1024})).toString('utf8'));}catch(e){if(e.code==='ENOENT')return undefined;throw e;}}
async function writeOnce(file,value){await mkdir(dirname(file),{recursive:true});try{await writeFile(file,JSON.stringify(value,null,2)+'\n',{flag:'wx'});}catch(e){if(e.code!=='EEXIST')throw e;}}
async function validateSelection(libraryRoot,state,id=MODULE_ID){
 if(!libraryRoot||!state||state.id!==id||!refPattern.test(state.checksum||'')||!versionRe.test(state.version||'')||state.folder!==state.version+'-'+state.checksum.slice(0,12))return null;
 if(!state?.folder||!/^[0-9A-Za-z.+-]+-[a-f0-9]{12}$/.test(state.folder))return null;
 const home=await moduleHome(libraryRoot,id).catch(()=>null);if(!home)return null;
 const actual=await safeProjectPath(home,'versions/'+state.folder,{kind:'directory'}).catch(()=>null);
 if(!actual)return null;
 let manifest;
 try{manifest=JSON.parse((await readSafeProjectFile(actual,'module.json',{maxBytes:1024*1024})).toString('utf8'));validateFor(id,manifest)}catch{return null;}
 if(manifest.version!==state.version)return null;
 if(!state.hashes||requiredFiles(id,state.version).some(name=>!Object.hasOwn(state.hashes,name)))return null;
 // Reject additions to an imported version: PHP staging copies whole backend/src/.
 const actualFiles=[],programEntries=[];
 async function inventory(dir){
  for(const entry of await readdir(dir,{withFileTypes:true})){
   const path=join(dir,entry.name);
   if(entry.isSymbolicLink())throw Error('Module has unsafe symbolic link');
   if(entry.isDirectory())await inventory(path);
   else if(entry.isFile())actualFiles.push(path.slice(actual.length+1).replaceAll('\\','/'));
   else throw Error('Unexpected file type in module');
  }
 }
 try{await inventory(actual);}catch{return null;}
 if(actualFiles.length!==Object.keys(state.hashes).length||actualFiles.some(name=>!Object.hasOwn(state.hashes,name)))return null;
 for(const [name,expected] of Object.entries(state.hashes)){
  if(!/^[A-Za-z0-9._/-]+$/.test(name)||name.split('/').includes('..')||!/^[a-f0-9]{64}$/.test(expected))return null;
  const file=resolve(actual,name),info=await lstat(file).catch(()=>null),real=await realpath(file).catch(()=>null);
  if(!info?.isFile()||info.isSymbolicLink()||!real?.startsWith(actual+sep))return null;
  const bytes=await readSafeProjectFile(actual,name,{maxBytes:id===PROGRAM_ID?256*1024:(isHybridId(id)||universalId(id))?1024*1024:65*1024*1024});
  if(createHash('sha256').update(bytes).digest('hex')!==expected)return null;
  programEntries.push({name:`modules/${id}/${name}`,bytes});
 }
 let profile,contractVersion,hybrid,universal,program,assistantSigned,vault;
 if(id===VAULT_ID){try{vault=inspectVaultFiles(programEntries);await assertPublisherTrusted(libraryRoot,vault.publisher,id);}catch{return null;}}
 if(id===MODULE_ID&&(Object.hasOwn(manifest,'releaseAbi')||actualFiles.includes('signature.json'))){try{assistantSigned=inspectAssistantEntries(programEntries);await assertPublisherTrusted(libraryRoot,assistantSigned.publisher,id);}catch{return null;}}
 if(universalId(id)){try{universal=inspectUniversalFiles(programEntries,id);await assertPublisherTrusted(libraryRoot,universal.publisher,id);if(universal.version!==state.version)return null;}catch{return null;}}
 if(isHybridId(id)){try{hybrid=inspectHybridFiles(programEntries,id);if(hybrid.version!==state.version)return null;if(hybrid.publisher)await assertPublisherTrusted(libraryRoot,hybrid.publisher,id);}catch{return null;}}
 if(id===PROGRAM_ID){try{const checked=inspectProgramFiles(programEntries);if(checked.version!==state.version)return null;profile=checked.profile;contractVersion=checked.contractVersion;program=checked;if(checked.publisher)await assertPublisherTrusted(libraryRoot,checked.publisher,id);}catch{return null;}}
 return {id,version:manifest.version,root:actual,checksum:state.checksum,metadata:id===MODULE_ID?presentation(manifest):hybrid?.metadata||universal?.metadata||{},...(assistantSigned?{publisher:assistantSigned.publisher,releaseAbi:assistantSigned.releaseAbi,files:assistantSigned.files}:{}),...(hybrid?{scope:'hybrid',contractVersion:hybrid.contractVersion,adapter:hybrid.adapter,files:hybrid.files,publisher:hybrid.publisher}:{}),...(profile?{profile,contractVersion,publisher:program.publisher}:{}),...(vault?{scope:'application',contractVersion:vault.contractVersion,publisher:vault.publisher,files:vault.files}:{}),...(universal?{scope:'universal',contractVersion:universal.contractVersion,manifest:universal.manifest,publisher:universal.publisher,files:universal.files}:{})};
}
export async function selectedAssistantModule({libraryRoot}={}){
 if(!libraryRoot)return null;
 try{return await validateSelection(libraryRoot,await readState(stateFile(libraryRoot)));}catch{return null;}
}
// Old projects used the shared active pointer. Freeze that original selection only
// when a user explicitly imports a module, never at app startup or update.
export async function projectAssistantModule({libraryRoot,site}={}){
 if(!libraryRoot||!site)return null;
 try{
  const config=site.smartAssistant||{};
  if(Object.hasOwn(config,'moduleRef')){
   const ref=config.moduleRef;
   if(!ref||ref.id!==MODULE_ID||!refPattern.test(ref.checksum||'')||!versionRe.test(ref.version||''))return null;
   let state=await readState(receiptFile(libraryRoot,ref.checksum));
   if(!state){for(const file of [stateFile(libraryRoot),legacyFile(libraryRoot)]){const saved=await readState(file);if(saved?.checksum===ref.checksum){state=saved;break;}}}
   if(state?.checksum!==ref.checksum||state?.version!==ref.version)return null;
   return await validateSelection(libraryRoot,state);
  }
  const legacy=await readState(legacyFile(libraryRoot));
  return await validateSelection(libraryRoot,legacy===undefined?await readState(stateFile(libraryRoot)):legacy);
 }catch{return null;}
}
// Explicit global choice is separate from the historical import/legacy pointer.
// Importing a newer ZIP must never change this choice.
const websiteSelectionFile='website-selection.json';
export async function websiteSelection({libraryRoot}={}){
 const home=await moduleHome(libraryRoot,MODULE_ID).catch(e=>{if(e.code==='ENOENT')return null;throw e;});if(!home)return undefined;
 try{return JSON.parse((await readSafeProjectFile(home,websiteSelectionFile,{maxBytes:4096})).toString('utf8'));}catch(e){if(e.code==='ENOENT')return undefined;throw e;}
}
export async function resolveWebsiteReference({libraryRoot,ref}={}){
 if(!ref||ref.id!==MODULE_ID)return null;
 const found=await projectAssistantModule({libraryRoot,site:{smartAssistant:{moduleRef:ref}}});
 return found&&!await isRetired(libraryRoot,found.checksum)?found:null;
}
export async function selectedWebsiteModule({libraryRoot}={}){
 try{return await resolveWebsiteReference({libraryRoot,ref:await websiteSelection({libraryRoot})});}catch{return null;}
}
export async function selectWebsiteModule({libraryRoot,ref}={}){
 const home=await moduleHome(libraryRoot,MODULE_ID,true),found=ref===null?null:await resolveWebsiteReference({libraryRoot,ref});
 if(ref!==null&&!found)throw Error('Valgt Smart Assistant-versjon mangler, er arkivert eller er ugyldig.');
 const next=found?moduleReference(found):null,tmp=join(home,'.website-selection-'+randomUUID()+'.json');
 try{await writeFile(tmp,JSON.stringify(next)+'\n',{flag:'wx'});await rename(tmp,join(home,websiteSelectionFile));}finally{await rm(tmp,{force:true});}
 return next;
}
export function assistantReference(module){return {id:MODULE_ID,version:module.version,checksum:module.checksum};}
async function listVersions({libraryRoot,includeMetadata=false,includeRetired=false,id=MODULE_ID}={}){
 if(!libraryRoot)return [];
 const states=[];const home=await moduleHome(libraryRoot,id).catch(e=>{if(e.code==='ENOENT')return null;throw e;});if(!home)return [];
 const dir=join(home,'receipts');
 for(const name of await readdir(dir).catch(e=>{if(e.code==='ENOENT')return [];throw e;})){
  if(!/^[a-f0-9]{64}\.json$/.test(name))continue;
  try{const state=await readState(join(dir,name));if(state?.checksum+'.json'===name)states.push(state);}catch{}
 }
 for(const file of id===MODULE_ID?[stateFile(libraryRoot),legacyFile(libraryRoot)]:[]){try{const state=await readState(file);if(state)states.push(state);}catch{}}
 const seen=new Set(),items=[];
 for(const state of states){if(!state||seen.has(state.checksum))continue;const valid=await validateSelection(libraryRoot,state,id).catch(()=>null);if(valid){seen.add(valid.checksum);const retired=await isRetired(libraryRoot,valid.checksum,id);if(!retired||includeRetired)items.push({...moduleReference(valid),...(includeMetadata?{metadata:valid.metadata,retired}: {})});}}
 return items.sort((a,b)=>a.version.localeCompare(b.version,'en',{numeric:true}));
}
export const listAssistantModules=options=>listVersions({...options,id:MODULE_ID});
export const listVaultModules=options=>listVersions({...options,id:VAULT_ID});
export const importVaultModule=options=>importVersion({...options,id:VAULT_ID});
export const listProgramModules=options=>listVersions({...options,id:PROGRAM_ID});
export const listHybridModules=options=>{hybridDescriptor(options.id);return listVersions(options);};
async function importVersion({archive,libraryRoot,expectedChecksum,id=MODULE_ID}={}){
 if(!archive||!libraryRoot)throw Error('Velg en modul-ZIP og modulbiblioteket.');
 const info=inspectModuleZip(await readBoundedZipFile(archive,MAX_MODULE_ZIP));
 if(info.publisher)await assertPublisherTrusted(libraryRoot,info.publisher,info.id);
 if(info.id!==id)throw Error('Ugyldig modulidentitet.');
 if(expectedChecksum&&info.checksum!==expectedChecksum)throw Error('Modul-ZIP er endret. Synkroniser og prøv igjen.');
 const home=await moduleHome(libraryRoot,id,true);
 const versions=await safeProjectPath(home,'versions',{kind:'directory',create:true});
 await safeProjectPath(home,'receipts',{kind:'directory',create:true});
 await safeProjectPath(home,'retired',{kind:'directory',create:true});
 const old=id===MODULE_ID?await readState(stateFile(libraryRoot)):null;
 // Preserve legacy and older receipts before changing the library's default.
 if(old&&await validateSelection(libraryRoot,old))await writeOnce(receiptFile(libraryRoot,old.checksum),old);
 if(id===MODULE_ID)await writeOnce(legacyFile(libraryRoot),old||null);
 const folder=info.version+'-'+info.checksum.slice(0,12);
 const dest=join(versions,folder);
 const pending=join(versions,'.import-'+randomUUID());
 await mkdir(pending,{recursive:false});
 try{
  for(const [name,bytes] of info.files){
   const file=join(pending,name);await mkdir(dirname(file),{recursive:true});await writeFile(file,bytes,{flag:'wx'});
  }
  const present=await stat(dest).then(()=>true).catch(()=>false);
  if(!present)await rename(pending,dest);
 }finally{await rm(pending,{recursive:true,force:true});}
 // Switch active version atomically ONLY AFTER every required file passes inspection.
 const hashes=Object.fromEntries([...info.files].map(([name,bytes])=>[name,createHash('sha256').update(bytes).digest('hex')]));
 const receipt={id,version:info.version,folder,checksum:info.checksum,hashes};
 const verified=await validateSelection(libraryRoot,receipt,id);if(!verified)throw Error('Modulfilene kunne ikke verifiseres.');
 await writeOnce(receiptFile(libraryRoot,info.checksum,id),receipt);
 if(id!==MODULE_ID){
  const installed=await resolveLocalReference({libraryRoot,ref:moduleReference(verified),includeRetired:true,id});
  if(!installed)throw Error('Modulen kunne ikke verifiseres.');
  await rm(retiredFile(libraryRoot,info.checksum,id),{force:true});return installed;
 }
 const next=join(home,'.active-'+randomUUID()+'.json');
 try{await writeFile(next,JSON.stringify(receipt,null,2)+'\n',{flag:'wx'});await rename(next,stateFile(libraryRoot));}
 finally{await rm(next,{force:true});}
 const selected=await selectedAssistantModule({libraryRoot});
 if(!selected)throw Error('Modulen ble importert, men kunne ikke verifiseres.');
 await rm(retiredFile(libraryRoot,selected.checksum),{force:true});
 return selected;
}

export const importAssistantModule=options=>importVersion({...options,id:MODULE_ID});
export const importProgramModule=options=>importVersion({...options,id:PROGRAM_ID});
async function resolveLocalReference({libraryRoot,ref,includeRetired=false,id=PROGRAM_ID}={}){
 if(id===MODULE_ID||!supported(id)||ref?.id!==id||!refPattern.test(ref.checksum||'')||!versionRe.test(ref.version||''))return null;
 try{
  const home=await moduleHome(libraryRoot,id);
  const rel='receipts/'+ref.checksum+'.json';
  const state=JSON.parse((await readSafeProjectFile(home,rel,{maxBytes:1024*1024})).toString('utf8'));
  if(state.checksum!==ref.checksum||state.version!==ref.version||(!includeRetired&&await isRetired(libraryRoot,ref.checksum,id)))return null;
  return await validateSelection(libraryRoot,state,id);
 }catch{return null;}
}
export const resolveProgramReference=options=>resolveLocalReference({...options,id:PROGRAM_ID});
export async function programSelection({libraryRoot,id=PROGRAM_ID}={}){
 if(id===MODULE_ID||!supported(id))throw Error('Ukjent lokal modul.');
 const home=await moduleHome(libraryRoot,id).catch(()=>null);if(!home)return null;
 try{const ref=JSON.parse((await readSafeProjectFile(home,'active.json',{maxBytes:4096})).toString('utf8'));return ref===null?null:ref;}catch(e){if(e.code==='ENOENT')return null;throw e;}
}
export async function selectedProgramModule({libraryRoot,id=PROGRAM_ID}={}){
 try{return await resolveLocalReference({libraryRoot,id,ref:await programSelection({libraryRoot,id})});}catch{return null;}
}
// Explicit selection is global, but does not start a provider or execute imported code.
export async function selectProgramModule({libraryRoot,ref,id=PROGRAM_ID}={}){
 if(id===MODULE_ID||!supported(id))throw Error('Ukjent lokal modul.');
 const home=await moduleHome(libraryRoot,id,true);
 const found=ref===null?null:await resolveLocalReference({libraryRoot,ref,id});
 if(ref!==null&&!found)throw Error('Valgt programmodul mangler, er arkivert eller er ugyldig.');
 const next=found?moduleReference(found):null,tmp=join(home,'.active-'+randomUUID()+'.json');
 try{await writeFile(tmp,JSON.stringify(next)+'\n',{flag:'wx'});await rename(tmp,stateFile(libraryRoot,id));}finally{await rm(tmp,{force:true});}
 return next;
}
export async function setProgramVersionRetired({libraryRoot,ref,retired,id=PROGRAM_ID}={}){
 if(typeof retired!=='boolean')throw Error('Ugyldig bibliotekhandling.');
 const found=await resolveLocalReference({libraryRoot,ref,includeRetired:true,id});if(!found)throw Error('Modulversjonen kunne ikke verifiseres.');
 if(retired&&(await programSelection({libraryRoot,id}))?.checksum===found.checksum)throw Error('Programmodulversjonen er valgt. Bytt versjon eller fjern valget først.');
 const home=await moduleHome(libraryRoot,id);await safeProjectPath(home,'retired',{kind:'directory',create:true});
 const file=retiredFile(libraryRoot,found.checksum,id);
 if(retired)await writeOnce(file,{checksum:found.checksum,version:found.version,archivedAt:new Date().toISOString()});else await rm(file,{force:true});
 return {ref:moduleReference(found),retired};
}

// Folder discovery only: ZIPs are inspected, never extracted or activated by a scan.
// Import approval is required separately. Skip managed extracted version directories.
export async function discoverModuleArchives({libraryRoot}={}){
 const root=resolve(libraryRoot),items=[],issues=[];
 async function walk(dir){
  for(const d of await readdir(dir,{withFileTypes:true})){
   const file=join(dir,d.name);if(d.isSymbolicLink()||d.name.startsWith('.'))continue;
   if(d.isDirectory()){if(!(['versions','receipts','retired'].includes(d.name)&&dirname(dir)===root&&supported(basename(dir))))await walk(file);continue;}
   if(!d.isFile()||!d.name.toLowerCase().endsWith('.zip'))continue;
   try{const st=await lstat(file);if(!st.isFile()||st.isSymbolicLink()||st.size>MAX_MODULE_ZIP||!(await realpath(file)).startsWith(root+sep))throw Error('Ugyldig ZIP eller for stor fil.');const info=inspectModuleZip(await readBoundedZipFile(file,MAX_MODULE_ZIP));items.push({id:info.id,version:info.version,checksum:info.checksum,metadata:info.metadata,source:file.slice(root.length+1).replaceAll('\\','/')});}catch(e){issues.push(file.slice(root.length+1)+': '+e.message);}
  }
 }
 try{const st=await lstat(root);if(!st.isDirectory()||st.isSymbolicLink())throw Error('Ugyldig modulmappe.');await walk(root);}catch(e){issues.push(e.message);}
 return {items:items.sort((a,b)=>a.source.localeCompare(b.source)),issues};
}

// Archival is intentionally reversible. Keep approved bytes for old backups and external project ZIPs.
export async function setAssistantVersionRetired({libraryRoot,ref,retired}={}){
 if(typeof retired!=='boolean'||ref?.id!==MODULE_ID||!refPattern.test(ref.checksum||'')||!versionRe.test(ref.version||''))throw Error('Ugyldig modulversjon.');
 const valid=await projectAssistantModule({libraryRoot,site:{smartAssistant:{moduleRef:ref}}});
 if(!valid)throw Error('Modulversjonen kunne ikke verifiseres.');
 if(retired&&(await websiteSelection({libraryRoot}))?.checksum===valid.checksum)throw Error('Smart Assistant-versjonen er valgt globalt. Bytt versjon først.');
 const file=retiredFile(libraryRoot,valid.checksum);
 if(retired)await writeOnce(file,{checksum:valid.checksum,version:valid.version,archivedAt:new Date().toISOString()});
 else await rm(file,{force:true});
 return {ref:assistantReference(valid),retired};
}

/** Recycle a single verified archived installation. Source ZIPs are user files, not installations. */
export async function trashRetiredModuleVersion({libraryRoot,ref,trashItem}={}){
 const id=ref?.id;
 if(!supported(id)||!refPattern.test(ref.checksum||'')||!versionRe.test(ref.version||'')||typeof trashItem!=='function')throw Error('Ugyldig modulversjon eller papirkurv.');
 const home=await moduleHome(libraryRoot,id);
 const found=id!==MODULE_ID?await resolveLocalReference({libraryRoot,ref,includeRetired:true,id}):await projectAssistantModule({libraryRoot,site:{smartAssistant:{moduleRef:ref}}});
 if(!found||!await isRetired(libraryRoot,ref.checksum,id))throw Error('Kun verifiserte, arkiverte modulversjoner kan slettes.');
 if(id===MODULE_ID&&(await websiteSelection({libraryRoot}))?.checksum===ref.checksum)throw Error('Smart Assistant-versjonen er valgt globalt. Bytt versjon først.');
 if(id!==MODULE_ID&&(await programSelection({libraryRoot,id}))?.checksum===ref.checksum)throw Error('Programmodulversjonen er valgt. Bytt versjon eller fjern valget først.');
 const rel='versions/'+ref.version+'-'+ref.checksum.slice(0,12);
 const folder=await safeProjectPath(home,rel,{kind:'directory'});
 if(folder!==found.root)throw Error('Modulens mappe er endret.');
 const metadata=[];let freezeLegacy=null;
 for(const name of ['receipts/'+ref.checksum+'.json','retired/'+ref.checksum+'.json']){
  try{metadata.push(await safeProjectPath(home,name));}catch(e){if(e.code!=='ENOENT')throw e;}
 }
 // Legacy-default is a frozen historical reference. Preserve it (even if no longer
 // resolvable) rather than redirecting old projects to another version.
 if(id===MODULE_ID){
  const active=await readState(stateFile(libraryRoot));
  if(active?.checksum===ref.checksum){
   const legacy=await readState(legacyFile(libraryRoot));
   if(legacy===undefined)freezeLegacy=active;
   metadata.push(await safeProjectPath(home,'active.json'));
  }
 }
 await trashItem(folder); // No destructive fallback. A failed trash leaves the version registered.
 if(freezeLegacy)await writeOnce(legacyFile(libraryRoot),freezeLegacy);
 for(const file of metadata)await rm(file,{force:true});
 return {ref:moduleReference(found),deleted:true};
}

export function importHybridModule(options){hybridDescriptor(options.id);return importVersion(options);}
export function resolveHybridReference({libraryRoot,ref,includeRetired=false}){hybridDescriptor(ref?.id);return resolveLocalReference({libraryRoot,ref,id:ref.id,includeRetired});}
export function hybridSelection(options){hybridDescriptor(options.id);return programSelection(options);}
export function selectedHybridModule(options){hybridDescriptor(options.id);return selectedProgramModule(options);}
export function selectHybridModule(options){hybridDescriptor(options.id);return selectProgramModule(options);}
export function setHybridVersionRetired(options){hybridDescriptor(options.id);return setProgramVersionRetired(options);}
/** Read verified bytes for a future host-owned deployment adapter. Never executes or writes. */
export async function readHybridPayload({libraryRoot,id}={}){
 const d=hybridDescriptor(id),found=await selectedHybridModule({libraryRoot,id});if(!found)throw Error('Ingen verifisert hybridmodul valgt.');
 if(found.publisher)await (await import('./universal-backend.mjs')).assertBackendApproved(libraryRoot,moduleReference(found),found.files);
 const receipt=await readState(receiptFile(libraryRoot,found.checksum,id));
 const read=async name=>{const bytes=await readSafeProjectFile(found.root,name,{maxBytes:1024*1024});if(createHash('sha256').update(bytes).digest('hex')!==receipt.hashes[name])throw Error('Hybridmodulen ble endret.');return bytes;};
 const capabilities=JSON.parse(found.files.get('module.json').toString('utf8')).capabilities;
 const publicFiles=[],privateFiles=[];for(const name of d.publicFiles)publicFiles.push({name,bytes:await read(d.website.publicRoot+'/'+name)});for(const name of [...d.privateFiles,...(['1.2.0','1.3.0','1.4.0'].includes((found.publisher?analyticsAbi(found.version,capabilities):found.version))?['app/analytics/assistant.php']:[]),...(['1.3.0','1.4.0'].includes((found.publisher?analyticsAbi(found.version,capabilities):found.version))?['app/analytics/conversion.php']:[]),...((found.publisher?analyticsAbi(found.version,capabilities):found.version)==='1.4.0'?['app/analytics/furniture.php']:[])])privateFiles.push({name,bytes:await read(d.website.privateRoot+'/'+name)});
 return {ref:moduleReference(found),capabilities,publicFiles,privateFiles,application:{adapter:d.adapter,runtime:d.runtime,sha256:receipt.hashes[d.runtime]},runtimeReady:d.runtimeReady};
}

export const importUniversalModule=options=>importVersion(options);
export const listUniversalModules=options=>listVersions(options);

export function resolveUniversalReference({libraryRoot,ref}){if(!universalId(ref?.id))throw Error('Ugyldig universell modulreferanse.');return resolveLocalReference({libraryRoot,ref,id:ref.id});}

