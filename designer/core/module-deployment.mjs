/** Signed module-owned deployment. Existing website integration is a prerequisite.
 * Project configuration, credentials, storage, HTML and shared server policy are not writable.
 */
import path from 'node:path';
import {reportProgress} from './deployment-progress.mjs';
import {createHash,randomUUID} from 'node:crypto';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {assertAccount,remoteBytes,remoteEntry,runPublicationTransaction,readPublicationOwnership} from './publication-transaction.mjs';
import {needsOwnershipRecovery,prepareOwnershipRecovery} from './ownership-recovery.mjs';
import {addBackend,assertBackendApproved} from './universal-backend.mjs';
import {universalId,validateUniversalSettings,reviewedPublicSettings} from './universal-module-contract.mjs';
import {patchAssistantAnalytics} from './analytics-ai-adapter.mjs';
import {patchConversionAssistant,patchConversionAssistantJS} from './analytics-conversion-adapter.mjs';
import {selectedProgramModule,listUniversalModules,resolveUniversalReference,listAssistantModules,resolveWebsiteReference,moduleReference} from './module-library.mjs';
import {resolveBuildAssistant} from './module-management.mjs';
import {runtimeProfile} from './assistant-industry.mjs';
import {EXPERIENCE_PATH,experienceSupported,experienceSettings,experienceBytes,avatarCandidates} from './assistant-experience.mjs';
const p=path.posix,sha=b=>createHash('sha256').update(b).digest('hex');
const fail=msg=>{throw Error('Moduloppdatering: '+msg);};
const digestRe=/^[a-f0-9]{64}$/;
const same=(a,b)=>a&&b&&a.id===b.id&&a.version===b.version&&a.checksum===b.checksum;
const equal=(a,b)=>a?.equals(b)===true;
const parse=b=>{try{return JSON.parse(b.toString('utf8'));}catch{fail('Ugyldig servermanifest.');}};
const manifestPath='.wset-publication-ownership.json';
const ignored=n=>n==='signature.json'||n==='README.md'||n.startsWith('tests/');
function normalizedManifest(m){const v=JSON.parse(m.files.get('module.json').toString('utf8'));delete v.version;
 // Private helper inventory and non-entrypoint resources do not alter the website ABI.
 if(universalId(m.id)){if(v.server)delete v.server.files;delete v.resources;if(!v.runtime){const actions=Object.values(v.hooks||{}).flat();for(const a of actions)if(a.op==='emit-json'&&Object.hasOwn(a,'value')&&!actions.some(x=>x.op==='replace-json'&&x.scope===a.scope&&x.name===a.name))delete a.value;}}
 return JSON.stringify(v);
}
const allFiles=r=>new Map([...r.privateFiles,...r.publicFiles]);
const modulePath=(id,k)=>id==='smart-assistant'? /^app\/assistant\/(?:src\/[A-Za-z][A-Za-z0-9_-]*|entry-api|response-contract|conversation-reset)\.php$|^web\/(?:api\/assistant\/(?:api|session)\.php|assets\/(?:js\/smart-assistant(?:-live)?\.js|css\/smart-assistant\.css))$/.test(k) : k.startsWith(`app/wset-modules/${id}/`)||k.startsWith(`web/assets/wset-modules/${id}/`)||k.startsWith(`web/api/wset-modules/${id}/`);

export function runtimeInventory(m,mode='plain'){
 if(!m?.publisher||!(m.files instanceof Map))fail('Kun signerte, godkjente modulversjoner støttes.');
 const privateFiles=new Map(),publicFiles=new Map(),sources=new Set();
 if(m.id==='smart-assistant'){
  if(m.releaseAbi!=='assistant-v2')fail('Smart Assistant krever signert assistant-v2.');
  for(const [n,b] of m.files)if(/^backend\/src\/[A-Za-z][A-Za-z0-9_-]*\.php$/.test(n)){sources.add(n);privateFiles.set('app/assistant/src/'+n.slice(12),b);}
  for(const [n,d] of [['frontend/smart-assistant.js','web/assets/js/smart-assistant.js'],['frontend/smart-assistant-live.js','web/assets/js/smart-assistant-live.js'],['styles/smart-assistant.css','web/assets/css/smart-assistant.css'],['backend/runtime/api.php','web/api/assistant/api.php'],['backend/runtime/session.php','web/api/assistant/session.php']]){if(!m.files.has(n))fail('Assistentens grensesnitt mangler.');publicFiles.set(d,m.files.get(n));sources.add(n);}
  for(const n of ['entry-api.php','response-contract.php','conversation-reset.php']){const source='backend/runtime/'+n;if(!m.files.has(source))fail('Assistentens runtime mangler.');privateFiles.set('app/assistant/'+n,m.files.get(source));sources.add(source);}
  if(mode!=='plain'){const key='app/assistant/entry-api.php',entry=privateFiles.get(key);let patched=patchAssistantAnalytics(entry.toString('utf8'),sha(entry));if(mode==='conversion'){patched=patchConversionAssistant(patched);const js='web/assets/js/smart-assistant-live.js',live=publicFiles.get(js);publicFiles.set(js,Buffer.from(patchConversionAssistantJS(live.toString('utf8'),sha(live))));}privateFiles.set(key,Buffer.from(patched));}
 }else if(universalId(m.id)&&m.manifest){
  addBackend(m,(scope,n,b)=>{if(scope==='private'){privateFiles.set(n,b);sources.add('backend/'+p.basename(n));}else publicFiles.set('web/'+n,b);});
  for(const n of m.manifest.assets||[]){sources.add(n);publicFiles.set(`web/assets/wset-modules/${m.id}/${n.slice(7)}`,m.files.get(n));}
  for(const n of m.manifest.resources||[]){sources.add(n);const isPrivate=n.startsWith('backend-data/'),dest=(isPrivate?`app/wset-modules/${m.id}/`:`web/assets/wset-modules/${m.id}/`)+p.basename(n);const map=isPrivate?privateFiles:publicFiles;if(map.has(dest))fail('Duplisert modulressurs.');map.set(dest,m.files.get(n));}
  // Only literal signed JSON is independent of project settings. Hook transformations
  // and WASM can change generated data, so their outputs are not standalone resources.
  if(!m.manifest.runtime){const actions=Object.values(m.manifest.hooks||{}).flat();for(const a of actions){if(a.op!=='emit-json'||!Object.hasOwn(a,'value')||actions.some(x=>x.op==='replace-json'&&x.scope===a.scope&&x.name===a.name))continue;const priv=a.scope==='private',map=priv?privateFiles:publicFiles,key=(priv?`app/wset-modules/${m.id}/`:`web/assets/wset-modules/${m.id}/`)+a.name;if(map.has(key))fail('Duplisert modulressurs.');map.set(key,Buffer.from(JSON.stringify({schema:'wset-module-data-v1',module:m.id,scope:a.scope,values:a.value})+'\n'));}}
 }else fail('Modulen har ingen støttet separat serverruntime.');
 const inventory=allFiles({privateFiles,publicFiles});if(!inventory.size||inventory.size>500||[...inventory].some(([k,b])=>!modulePath(m.id,k)||!Buffer.isBuffer(b)||!b.length||b.length>1024*1024))fail('Ugyldig runtimeinventar.');
 return {privateFiles,publicFiles,sources};
}
export function compatibleRuntime(previous,next,{allowPublisherTransition=false}={}){
 if(previous.id!==next.id||(previous.publisher!==next.publisher&&!(allowPublisherTransition&&previous.id==='smart-assistant'&&experienceSupported(next)))||normalizedManifest(previous)!==normalizedManifest(next))return false;
 const a=runtimeInventory(previous),b=runtimeInventory(next);
 // Changes to entrypoint names, settings schema, permissions, hooks or WASM still require publication.
 // Signed files inside the exact module namespace can be added, replaced or removed.
 const names=new Set([...previous.files.keys(),...next.files.keys()]);
 for(const n of names){if(ignored(n)||n==='module.json'||(a.sources.has(n)||b.sources.has(n)))continue;if(!equal(previous.files.get(n),next.files.get(n)))return false;}
 return true;
}
export async function deploymentContext({libraryRoot,project,input}){
 if(!project?.projectId||input?.projectId!==project.projectId||!input.ref||input.ref.id!==input.id)fail('Prosjekt eller modulvalg er endret.');
 const id=input.id,assistant=id==='smart-assistant';let selected,refs,resolve;
 if(assistant){if(runtimeProfile(project.site)!=='legacy')fail('Universell assistent-testmodus støttes ikke.');selected=await resolveBuildAssistant({libraryRoot,project,global:true});refs=await listAssistantModules({libraryRoot});resolve=ref=>resolveWebsiteReference({libraryRoot,ref});}
 else {if(!universalId(id)||project.site?.universalModules?.[id]?.enabled!==true)fail('Aktiver modulen på nettstedet først.');selected=await selectedProgramModule({libraryRoot,id});refs=await listUniversalModules({libraryRoot,id});resolve=ref=>resolveUniversalReference({libraryRoot,ref});}
 if(!selected||!same(moduleReference(selected),input.ref))fail('Valgt modulversjon er endret.');
 if(assistant||selected.manifest?.server)await assertBackendApproved(libraryRoot,moduleReference(selected),selected.files);
 runtimeInventory(selected);
 const releases=[selected];for(const ref of refs){if(same(ref,input.ref))continue;const old=await resolve(ref);if(old?.publisher&&(old.publisher===selected.publisher||assistant&&experienceSupported(selected))){try{runtimeInventory(old);if(old.publisher!==selected.publisher)await assertBackendApproved(libraryRoot,moduleReference(old),old.files);releases.push(old);}catch{/* older incompatible or unapproved release */}}}
 let initialSettings=null;
 // A first standalone install is safe only for a self-contained module that
 // needs no markup, project-bound values, review, provisioning or package hooks.
 const manifest=selected.manifest;
 if(!assistant&&manifest?.server&&!manifest.assets.length&&!manifest.runtime&&!manifest.website&&!manifest.privateProvisioning&&!manifest.settingsReview&&!manifest.settings.some(f=>f.projectBinding)&&Object.values(manifest.hooks||{}).every(a=>a.length===0)){
  const settings=validateUniversalSettings(manifest,project.site.universalModules[id].settings,project.site);initialSettings=Buffer.from(JSON.stringify(reviewedPublicSettings(selected,settings,project.site))+'\n');
 }
 return {selected,releases,initialSettings,assistantExperience:assistant&&experienceSupported(selected)?experienceSettings(project.site):null,allowPublisherTransition:assistant&&experienceSupported(selected)};
}
function validateReceipts(doc){
 const receipts=doc.moduleDeployments??{};if(!receipts||typeof receipts!=='object'||Array.isArray(receipts)||Object.keys(receipts).length>60)fail('Ugyldig modulversjonsregister.');
 for(const [id,r] of Object.entries(receipts)){if(!(universalId(id)||id==='smart-assistant')||!r||typeof r.version!=='string'||!/^\d+\.\d+\.\d+$/.test(r.version)||!digestRe.test(r.checksum)||!r.files||typeof r.files!=='object'||Array.isArray(r.files)||Object.keys(r.files).length>500||Object.entries(r.files).some(([k,h])=>!modulePath(id,k)||!digestRe.test(h)||doc.files[k]!==h))fail('Ugyldig modulversjonsregister.');}
 return doc;
}
const owned=(files,k)=>Object.hasOwn(files,k)?files[k]:null;
export async function planModuleDeployment({session:s,account,web,owner,selected,releases,initialSettings=null,assistantExperience=null,allowPublisherTransition=false,staging,locked=false,ownershipOverride=null,progress,signal}){
 signal?.throwIfAborted();reportProgress(progress,'ownership');if(!s.lstat||!s.realpath)fail('SFTP med fil- og lenkekontroll kreves.');
 await assertAccount(s,account);if(p.dirname(web)!==account||!['www','public','public_html'].includes(p.basename(web)))fail('Ugyldig webrot.');await assertAccount(s,web);
 if(!locked&&await remoteEntry(s,p.join(account,'.wset-transfer-publication-lock')))fail('En publisering pågår eller krever gjenoppretting.');
 const {raw,doc:ownership}=ownershipOverride||await readPublicationOwnership(s,{account,web},owner,staging,{required:true});
 const doc=validateReceipts(ownership),assistant=selected.id==='smart-assistant';
 const id=selected.id,receipt=doc.moduleDeployments?.[id];
 const prefix=assistant?'app/assistant/src/':`app/wset-modules/${id}/`;
 const candidates=releases.flatMap(m=>(assistant?['plain','analytics','conversion']:['plain']).flatMap(mode=>{try{return [{m,mode,r:runtimeInventory(m,mode)}];}catch(e){if(mode==='plain')throw e;return [];}}));
 const knownKeys=new Set(candidates.flatMap(({r})=>[...allFiles(r).keys()]));
 const inventory=Object.keys(doc.files).filter(k=>knownKeys.has(k)||k.startsWith(prefix)&&k.endsWith('.php'));
 let matching=candidates.filter(({m,r})=>{const map=allFiles(r);return (!receipt||receipt.version===m.version&&receipt.checksum===m.checksum)&&map.size===inventory.length&&[...map].every(([k,b])=>owned(doc.files,k)===sha(b));});
 const firstInstall=!assistant&&!receipt&&Buffer.isBuffer(initialSettings)&&!Object.keys(doc.files).some(k=>modulePath(id,k));
 if(!matching.length&&!firstInstall)fail('Serverens runtime samsvarer ikke med en tilgjengelig signert modulversjon. Behold tidligere modul-ZIP, eller publiser nettstedet på nytt.');
 const publisherTransition=matching.length&&matching[0].m.publisher!==selected.publisher?{from:matching[0].m.publisher,to:selected.publisher}:null;
 if(matching.some(({m})=>!compatibleRuntime(m,selected,{allowPublisherTransition:assistant&&allowPublisherTransition})))fail('Modulens integrasjonskontrakt er endret. Generer og publiser nettstedet på nytt.');
 let targetFiles;try{targetFiles=allFiles(runtimeInventory(selected,matching[0]?.mode||'plain'));}catch{fail('Ny modulversjon er ikke kompatibel med publisert Analytics-integrasjon. Generer og publiser nettstedet på nytt.');}
 const previousFiles=firstInstall?new Map():allFiles(matching[0].r),settingsPath=`web/assets/wset-modules/${id}/settings.json`;
 if(firstInstall)targetFiles.set(settingsPath,initialSettings);
 const dest=k=>k.startsWith('web/')?p.join(web,k.slice(4)):p.join(account,k);
 async function read(k){const d=dest(k);const dirs=[];for(let dir=p.dirname(d);dir!==account;dir=p.dirname(dir))dirs.unshift(dir);for(const dir of dirs){const e=await remoteEntry(s,dir);if(!e)return null;if(e.type!=='directory'||await s.realpath(dir)!==dir)fail('Utrygg servermappe.');}return remoteBytes(s,d,staging,16*1024*1024,account);}
 // Non-replaceable integration and generated settings must still match publication.
 const related=assistant?Object.keys(doc.files).filter(k=>k.startsWith('web/api/assistant/')||k.startsWith('app/assistant/')&&!k.startsWith(prefix)) : Object.keys(doc.files).filter(k=>modulePath(id,k));
 if(assistant){if(owned(doc.files,'app/assistant/snapshot/universal-runtime.json')||!owned(doc.files,'app/assistant/status.php'))fail('Assistentens aktive kompatibilitetsruntime mangler.');const status=await read('app/assistant/status.php');if(!status||!status.toString().includes("'ready'=>true"))fail('Smart Assistant er ikke aktiv på serveren.');}
 const integration=related.filter(k=>!previousFiles.has(k)&&!(assistantExperience&&k===EXPERIENCE_PATH));let checked=0;reportProgress(progress,'integration',{done:0,total:integration.length});for(const k of integration){signal?.throwIfAborted();const b=await read(k);if(!b||sha(b)!==owned(doc.files,k))fail('Publisert integrasjon er endret eller mangler: '+k);reportProgress(progress,'integration',{done:++checked,total:integration.length});}
 const rows=[],files={...doc.files};let missing=0,removed=0,added=0,publicCount=0,unchanged=0;
 const runtimeKeys=new Set([...previousFiles.keys(),...targetFiles.keys()]);checked=0;reportProgress(progress,'runtime',{done:0,total:runtimeKeys.size});for(const k of runtimeKeys){signal?.throwIfAborted();const b=targetFiles.get(k),old=await read(k),expected=owned(doc.files,k),isPublic=k.startsWith('web/');
  if(old&&(!previousFiles.has(k)||!expected||sha(old)!==expected))fail((isPublic?'Publisert integrasjon er endret eller ukjent: ':'Ukjent eller endret serverfil: ')+k);
  if(!previousFiles.has(k)&&expected)fail('Ny modulressurs kolliderer med eksisterende fil: '+k);
  if(!old&&expected&&b)missing++;const actual=old?sha(old):null;
  if(b){if(!previousFiles.has(k))added++;if(actual!==sha(b)){rows.push({dest:dest(k),bytes:b,expectedHash:actual,private:!isPublic,type:'file'});if(isPublic)publicCount++;}else unchanged++;files[k]=sha(b);}
  else {removed++;if(old){rows.push({dest:dest(k),bytes:Buffer.alloc(0),expectedHash:actual,private:!isPublic,type:'delete'});if(isPublic)publicCount++;}delete files[k];}
  reportProgress(progress,'runtime',{done:++checked,total:runtimeKeys.size});
 }
 const runtimeCount=rows.length;let configurationChanged=false;
 if(assistant&&assistantExperience){
  const settings=structuredClone(assistantExperience);
  if(settings.identity?.avatar){let found=null;for(const name of avatarCandidates(settings.identity)){const k='web/'+name,expected=owned(doc.files,k);if(!expected)continue;const b=await read(k);if(b&&sha(b)===expected){found=name;break;}}if(!found)fail('Ny eller endret avatar må publiseres før separat konfigurasjonsoppdatering.');settings.identity.avatar='/'+found;}
  const bytes=experienceBytes(settings),old=await read(EXPERIENCE_PATH),expected=owned(doc.files,EXPERIENCE_PATH);
  if(old&&(!expected||sha(old)!==expected))fail('Ukjent eller endret assistentkonfigurasjon.');
  if(!equal(old,bytes)){rows.push({dest:dest(EXPERIENCE_PATH),bytes,expectedHash:old?sha(old):null,private:true,type:'file'});files[EXPERIENCE_PATH]=sha(bytes);configurationChanged=true;}
 }
 reportProgress(progress,'manifest');const count=rows.length,oldVersions=[...new Set(matching.map(({m})=>m.version))].sort();
 // Keep the security/publication manifest consistent with every public change.
 // No .htaccess, policy or arbitrary shared file changes are permitted.
 if(runtimeCount||oldVersions.length!==1||oldVersions[0]!==selected.version){
  const manifests=['app/wset-security/publication-manifest.json','web/cbpm-publication-manifest.json'];
  for(const key of manifests){signal?.throwIfAborted();const expected=owned(doc.files,key),b=await read(key);if(!expected&&!b)continue;if(!expected||!b||sha(b)!==expected)fail('Publiseringens filmanifest er endret: '+key);const meta=parse(b);if(!meta.files||typeof meta.files!=='object'||Array.isArray(meta.files))fail('Ugyldig publiseringsmanifest.');
   for(const [k,bytes] of previousFiles){if(k.startsWith('web/')&&meta.files[k.slice(4)]!==sha(bytes))fail('Publiseringens filmanifest avviker: '+k);}
   for(const k of previousFiles.keys())if(k.startsWith('web/')&&!targetFiles.has(k))delete meta.files[k.slice(4)];
   for(const [k,bytes] of targetFiles)if(k.startsWith('web/'))meta.files[k.slice(4)]=sha(bytes);
   if(Array.isArray(meta.modules))for(const m of meta.modules)if(m.id===id)m.version=selected.version;
   const bytes=Buffer.from(JSON.stringify(meta,null,2)+'\n');if(!equal(bytes,b)){files[key]=sha(bytes);rows.push({dest:dest(key),bytes,expectedHash:expected,private:!key.startsWith('web/'),type:'file'});}
  }
 }
 if(rows.length||oldVersions.length!==1||oldVersions[0]!==selected.version){
  const moduleDeployments={...doc.moduleDeployments,[id]:{version:selected.version,checksum:selected.checksum,files:Object.fromEntries([...targetFiles].filter(([k])=>!firstInstall||k!==settingsPath).map(([k,b])=>[k,sha(b)]))}};
  const bytes=Buffer.from(JSON.stringify({...doc,files,moduleDeployments},null,2)+'\n');if(bytes.length>4*1024*1024)fail('Eierskapsmanifestet er for stort.');rows.push({dest:p.join(account,manifestPath),bytes,expectedHash:sha(raw),private:true,type:'file'});
 }
 signal?.throwIfAborted();return {rows,oldVersions,version:selected.version,configurationChanged,publisherTransition,missing,removed,added,publicCount,unchanged,checkedFiles:runtimeKeys.size,manifestHash:sha(raw),count,needsCommit:rows.length>0};
}
export async function executeModuleDeployment({session,profile,account,web,owner,context,operation,journalDir,confirm,recoveryOptions=null,progress,signal}){
 if(!['verify','deploy'].includes(operation))fail('Ukjent handling.');
 const staging=await mkdtemp(path.join(tmpdir(),'wset-module-deploy-'));
 try{const args={session,account,web,owner,...context,staging,progress,signal};reportProgress(progress,'ownership');
 let recovery=null;if(recoveryOptions){const existing=await readPublicationOwnership(session,{account,web},owner,staging);if(needsOwnershipRecovery(existing.doc))recovery=await prepareOwnershipRecovery({...args,...recoveryOptions,prior:existing.raw?sha(existing.raw):null});}
 if(recovery)args.ownershipOverride={raw:recovery.raw,doc:recovery.doc};
 const plan=await planModuleDeployment(args);
 function recoveryRows(p){if(!recovery)return p.rows;const dest=path.posix.join(account,manifestPath);const rows=p.rows.map(r=>r.dest===dest?{...r,expectedHash:recovery.priorHash}:r);if(!rows.some(r=>r.dest===dest))rows.push({dest,bytes:recovery.raw,expectedHash:recovery.priorHash,private:true,type:'file'});return rows;}
 const planned=recoveryRows(plan),summary={account,web,configurationChanged:plan.configurationChanged,publisherTransition:plan.publisherTransition,oldVersions:plan.oldVersions,version:plan.version,missing:plan.missing,count:plan.count,added:plan.added,removed:plan.removed,publicCount:plan.publicCount,unchanged:plan.unchanged,checkedFiles:plan.checkedFiles,verified:!plan.needsCommit&&!recovery,...(recovery?{recoveryRequired:true,backupName:recovery.backupName,ownershipFileCount:recovery.fileCount}:{})};
 signal?.throwIfAborted();if(operation==='verify'||!planned.length)return summary;
 reportProgress(progress,'approval');if(!await confirm(summary))return {...summary,cancelled:true};
 reportProgress(progress,'prepare');const rows=[],dirs=new Set();async function addDir(dir){if(dir===account||dirs.has(dir))return;await addDir(p.dirname(dir));const entry=await remoteEntry(session,dir);if(entry&&entry.type!=='directory')fail('Utrygg servermappe.');dirs.add(dir);if(!entry)rows.push({id:randomUUID(),dest:dir,type:'directory',policy:'preserve',status:'waiting',size:0,bytes:0});}
 for(const r of planned)if(r.type==='file')await addDir(p.dirname(r.dest));
 for(const r of planned){const id=randomUUID(),source=path.join(staging,id);if(r.type==='file')await writeFile(source,r.bytes,{flag:'wx',mode:0o600});rows.push({id,source,dest:r.dest,type:r.type,policy:r.type==='delete'?'manifest-owned':'replace',private:r.private,expectedHash:r.expectedHash,sourceHash:sha(r.bytes),size:r.bytes.length,status:'waiting',bytes:0});}
 const result=await runPublicationTransaction({session,account,rows,staging,journalDir,profile:{id:profile.id,host:profile.host,port:profile.port,protocol:profile.protocol,username:profile.username},cancelled:()=>false,progress,beforeActivate:async()=>{if(recovery)await recovery.recheck();const fresh=await planModuleDeployment({...args,locked:true});if(fresh.manifestHash!==plan.manifestHash||JSON.stringify(recoveryRows(fresh).map(r=>[r.dest,r.expectedHash,sha(r.bytes)]))!==JSON.stringify(planned.map(r=>[r.dest,r.expectedHash,sha(r.bytes)])))fail('Servergrunnlaget er endret.');},beforeCommit:async()=>{const expected=planned.find(r=>r.dest===p.join(account,manifestPath));if(expected){const live=await readPublicationOwnership(session,{account,web},owner,staging,{required:true});if(!live.raw.equals(expected.bytes))fail('Eierskapsmanifestet avviker etter aktivering.');}}});
 if(!result.committed||result.recovery)fail(rows.find(r=>r.error?.includes('MANUELL GJENOPPRETTING'))?.error||rows.find(r=>r.status==='failed'&&r.error!=='Tilbakeført etter avbrutt publisering.')?.error||'Oppdateringen ble ikke fullført. Kontroller serverstatus.');
 return {...summary,verified:true,updated:plan.needsCommit,...(recovery?{recoveryRequired:false,ownershipRecovered:true}:{})};
 }finally{await rm(staging,{recursive:true,force:true});}
}
