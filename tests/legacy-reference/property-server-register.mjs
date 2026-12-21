import {propertyParseCache} from './property-parse-cache.mjs';
import {runPropertyXmlJob} from './property-xml-background.mjs';
import {developmentProjection,changeDevelopment,validateDevelopment,emptyDevelopment,isDevelopmentPhoto,DEVELOPMENT_PATH,MAX_DEVELOPMENT_BYTES} from './property-developments.mjs';
/** The server XML archive is read through the existing authenticated SFTP transport.
 * Never copy server files over the editable project files. */
import {createHash,randomUUID} from 'node:crypto';
import {mkdtemp,rm,writeFile,rename,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,posix} from 'node:path';
import {remoteBytes,remoteVerifiedDigest,remoteVerifiedDigests,remoteEntry,assertAccount,readPublicationOwnership,validatePublicationOwnership,runPublicationTransaction,readPublicationImportTargets} from '../../designer/core/publication-transaction.mjs';
import {categoryRoot,normalizeImportTargets,DEFAULT_IMPORT_TARGETS,IMPORT_TARGET_FILE,importTargetFor} from '../../designer/core/import-storage-layout.mjs';
import {parsePropertyFeed,parseTree,MAX_PROPERTY_XML_BYTES,validServerXmlFilename} from '../../designer/core/property-xml.mjs';
import {normalizeMarking,defaultMarking,effectiveMarking,applyAutomaticReduction} from './property-markings.mjs';
import {safeProjectPath,readSafeProjectFile} from '../../designer/core/safe-project-path.mjs';
const MAX_REGISTER_BYTES=Math.max(MAX_PROPERTY_XML_BYTES,Number(process.env.WSET_PROPERTY_REGISTER_MAX_BYTES)||512*1024*1024);
const categories=['New','Existing'],cachePath='project/.secret-property-url-feeds/server-register.json';
const hash=b=>createHash('sha256').update(b).digest('hex');
const filenameOK=validServerXmlFilename;
const relativeXmlOK=n=>typeof n==='string'&&/^(New|Existing)\//.test(n)&&filenameOK(n.split('/')[1])&&n.split('/').length===2;
const xmlSourceCode=(category,filename)=>{if(!filenameOK(filename))throw Error('Ugyldig XML-kilde på server.');return (category==='New'?'new':'existing')+'--'+filename.slice(0,-4).trim().toLowerCase().replace(/[ _]+/g,'-');};
const key=(s,id)=>JSON.stringify([s,id]);
// The public catalogue and register must agree for ALL identities, even hidden or
// archived records. Never silently replace an explicitly mapped invalid ID.
const operatorMap=v=>v!==null&&typeof v==='object'&&(!Array.isArray(v)||v.length===0);
export function validateOperatorRegister(doc){
 if(!doc||doc.format!==2||!operatorMap(doc.ids)||!operatorMap(doc.decisions))throw Error('Ugyldig operatørregister.');
 const owners=new Map();
 for(const [k,id] of Object.entries(doc.ids)){
  if(!k.includes(':')||!Number.isSafeInteger(id)||id<=0||owners.has(id))throw Error('Registerintegritet: ugyldig eller duplisert offentlig bolig-ID.');
  owners.set(id,k);
 }
 for(const [k,d] of Object.entries(doc.decisions)){
  if(!k.includes(':')||!operatorMap(d)||(Object.hasOwn(d,'status')&&!['published','draft','unpublished','archived'].includes(d.status)))throw Error('Ugyldig operatørbeslutning.');
  for(const field of ['fields','descriptions'])if(Object.hasOwn(d,field)&&!operatorMap(d[field]))throw Error('Ugyldig operatørbeslutning.');
  if(Object.hasOwn(d,'approvals')&&(!Array.isArray(d.approvals)||d.approvals.some(a=>typeof a!=='string')))throw Error('Ugyldig operatørbeslutning.');
 }
 return owners;
}
export function registerPublicId(source,id,operators,owners){
 const k=source+':'+id;
 const mapped=Object.hasOwn(operators.ids,k)?operators.ids[k]:parseInt(hash(Buffer.from(source+'\0'+id)).slice(0,12),16);
 if(!Number.isSafeInteger(mapped)||mapped<=0||(owners.has(mapped)&&owners.get(mapped)!==k))throw Error('Registerintegritet: kollisjon i offentlig bolig-ID.');
 owners.set(mapped,k);return mapped;
}
function validateProspectiveIds(data,relative,bytes,operators){
 const owners=validateOperatorRegister(operators),keys=new Set();
 const record=(source,id)=>{const k=key(source,id);if(keys.has(k))throw Error('Registerintegritet: duplisert ekstern bolig-ID.');keys.add(k);registerPublicId(source,id,operators,owners);};
 for(const r of data.records||[])if(!relative.has(r.category+'/'+r.filename))record(r.identity.sourceCode,r.identity.externalId);
 for(const [rel,xml] of bytes){const [category,filename]=rel.split('/'),source=xmlSourceCode(category,filename);for(const r of parsePropertyFeed(new TextDecoder('utf-8',{fatal:true}).decode(xml),{sourceCode:source}).rows)record(source,r.identity.externalId);}
}

// The local project identity remains separate from the original publisher. A recovered
// binding is limited to the authenticated SFTP target, never used by website publication.
export function registerTargetKey({profile,account,web}){
 if(profile?.protocol!=='sftp'||!profile.id||!profile.host||!profile.username||!profile.fingerprint||!profile.port)throw Error('Eiendomsregister krever verifisert SFTP-profil.');
 return hash(JSON.stringify([profile.host,profile.port,profile.username,profile.fingerprint,account,web]));
}
// Legacy keys included the old local profile ID. Verify that exact old key
// against the current authenticated host/account before migrating it.
export function rebindRegisterTarget(target,data){
 if(data.importTargets&&JSON.stringify(normalizeImportTargets(data.importTargets))!==JSON.stringify(normalizeImportTargets(target.profile?.importTargets,target.account)))throw Error('Registerets målmapper er endret. Oppdater registeret.');
 if(data.account!==target.account||data.web!==target.web)throw Error('Servermålet er endret.');
 const stable=registerTargetKey(target),p=target.profile;
 const legacy=hash(JSON.stringify([data.profileId,p.host,p.port,p.username,p.fingerprint,target.account,target.web]));
 if(data.recovery){if(![stable,legacy].includes(data.recovery.targetKey))throw Error('Serverprofilen er endret. Bekreft servermålet under Server / FTP.');return {...data,profileId:p.id,recovery:{...data.recovery,targetKey:stable}};}
 if(data.profileId!==p.id){const e=Error('Tidligere servermål kan ikke verifiseres. Bekreft servermålet én gang.');e.code='REGISTER_LEGACY_TARGET_UNVERIFIED';throw e;}
 return data;
}
export function assertRegisterTarget(target,data){rebindRegisterTarget(target,data);}
// Independent register approval is local, scoped to the canonical authenticated SFTP
// target. It is never a publication ownership credential and never writes the website manifest.
async function verifyIndependentTarget(target){
 registerTargetKey(target);
 if(!target.session.lstat||!target.session.realpath||!posix.isAbsolute(target.account)||posix.normalize(target.account)!==target.account||!['www','public','public_html'].includes(posix.basename(target.web))||posix.dirname(target.web)!==target.account)throw Error('Ugyldig eller uverifisert servermål for eiendomsregister.');
 await assertAccount(target.session,target.account);
 if((await remoteEntry(target.session,target.web))?.type!=='directory')throw Error('Offentlig webrot mangler eller er utrygg: '+target.web);
 await assertAccount(target.session,target.web,{list:false});
}
export async function readImportTargets(target,temp){return readPublicationImportTargets(target.session,target.account,temp);}
async function verifiedTargets(target,temp){const server=await readImportTargets(target,temp),local=normalizeImportTargets(target.profile?.importTargets,target.account);if(JSON.stringify(server)!==JSON.stringify(local))throw Error('Målmappene på serveren avviker fra Server / FTP. Bruk Installer / reparer eiendomsregister for å godkjenne endringen.');return server;}
const dataPath=(account,relative,data)=>posix.join(account,importTargetFor(relative,data.importTargets||DEFAULT_IMPORT_TARGETS));
const independentBinding=target=>({independent:true,targetKey:registerTargetKey(target)});
const missingOwnership=()=>{const e=Error('Eierskapsmanifest mangler. Koble til eksisterende eiendomsregister eller velg Installer / reparer under Innstillinger → XML & eiendomsfeeder. Full nettstedspublisering er ikke nødvendig.');e.code='REGISTER_APPROVAL_REQUIRED';return e;};
export async function checkRegisterOwnership(target,data,temp){
 if(data.importTargets&&JSON.stringify(await verifiedTargets(target,temp))!==JSON.stringify(data.importTargets))throw Error('Målmapper endret under operasjonen.');
 if(data.recovery){assertRegisterTarget(target,data);await verifyIndependentTarget(target);if(data.recovery.independent===true)return {raw:null,doc:null};}
 // Existing legacy approvals already pin the authenticated target. Losing the website
 // manifest must not revoke that approval. A present but conflicting legacy manifest
 // still fails closed until the operator explicitly reconnects.
 const ownership=await readPublicationOwnership(target.session,target,data.recovery?.publisher||data.owner,temp,{required:false});
 if(!ownership.raw&&!data.recovery)throw missingOwnership();
 return ownership;
}
async function connectionBinding(target,temp){
 await verifyIndependentTarget(target);
 const raw=await remoteBytes(target.session,posix.join(target.account,'.wset-publication-ownership.json'),temp,4*1024*1024,target.account);
 if(!raw)return independentBinding(target);
 let publisher;try{publisher=JSON.parse(raw).owner;}catch{throw Error('Ugyldig WSET-eierskapsmanifest.');}
 if(typeof publisher!=='string'||!publisher||publisher.length>200||/[\x00-\x1f]/.test(publisher))throw Error('Ugyldig prosjektidentitet på server.');
 validatePublicationOwnership(raw,{owner:publisher,web:target.web});
 return {publisher,targetKey:registerTargetKey(target)};
}
/** Resolve a cached target before reading or writing. A known cryptographic mismatch
 * is never recoverable in this path. Only an old cache with no target key and the
 * same canonical paths can be explicitly adopted. Never trust its working baseline. */
export async function resolveRegisterBinding(target,previous,{approve}={}){
 if(!previous)return {previous:null,binding:undefined};
 try{const rebound=rebindRegisterTarget(target,previous);return {previous:rebound,binding:rebound.recovery};}
 catch(e){if(e.code!=='REGISTER_LEGACY_TARGET_UNVERIFIED'||typeof approve!=='function')throw e;}
 const temp=await mkdtemp(join(tmpdir(),'wset-legacy-binding-'));
 try{
  const binding=await connectionBinding(target,temp),targets=await verifiedTargets(target,temp);
  // Old caches without a mapping used the standard folders. Do not adopt a
  // changed configuration as part of a legacy-ID migration.
  if(JSON.stringify(normalizeImportTargets(previous.importTargets||DEFAULT_IMPORT_TARGETS))!==JSON.stringify(targets))throw Error('Registerets målmapper er endret. Oppdater registeret.');
  let count=null,files=null;
  try{const data=await readServerRegister({...target,owner:previous.owner,profileId:target.profile.id,recovery:binding});count=data.records.length;files=data.files.length;}
  catch(e){if(!/XML-kategori mangler|Privat XML-mappe mangler/.test(e.message))throw e;}
  const info={previousProfileId:previous.profileId,account:target.account,web:target.web,host:target.profile.host,port:target.profile.port,username:target.profile.username,fingerprint:target.profile.fingerprint,importTargets:targets,publisher:binding.publisher||null,count,files};
  if(!await approve(info)){const e=Error('Bekreftelse av servermålet ble avbrutt. Ingen boliger er publisert.');e.code='REGISTER_APPROVAL_CANCELLED';throw e;}
  if(JSON.stringify(await connectionBinding(target,temp))!==JSON.stringify(binding)||JSON.stringify(await verifiedTargets(target,temp))!==JSON.stringify(targets))throw Error('Servermålet er endret under bekreftelsen. Prøv på nytt.');
  return {previous:null,binding,legacyConfirmed:true};
 }finally{await rm(temp,{recursive:true,force:true});}
}
export async function recoverServerRegister(target,owner,approve){
 const temp=await mkdtemp(join(tmpdir(),'wset-property-recovery-'));
 try{
  const recovery=await connectionBinding(target,temp),args={...target,owner,profileId:target.profile.id,recovery};
  const data=await readServerRegister(args);
  if(!await approve({publisher:recovery.publisher||null,independent:recovery.independent===true,account:target.account,web:target.web,count:data.records.length,files:data.files.length}))return null;
  return readServerRegister(args);
 }finally{await rm(temp,{recursive:true,force:true});}
}
export async function repairRegisterDirectories(target,owner,recovery,approve,{allowTargetChange=false}={}){
 const temp=await mkdtemp(join(tmpdir(),'wset-property-repair-'));
 const data={owner,recovery,account:target.account,web:target.web,profileId:target.profile.id};
 try{
  await verifyIndependentTarget(target);
  let newBinding=false,ownership;
  try{ownership=await checkRegisterOwnership(target,data,temp);}catch(e){if(e.code!=='REGISTER_APPROVAL_REQUIRED')throw e;data.recovery=independentBinding(target);newBinding=true;ownership=await checkRegisterOwnership(target,data,temp);}
  // Legacy manifest-backed repair retains its existing PHP integrity check. With no
  // manifest only directories are initialized, never PHP or any other website file.
  if(ownership.doc){const runtime='app/properties/cbpm-repository.php',expected=ownership.doc.files[runtime];
   const bytes=expected&&await remoteBytes(target.session,posix.join(target.account,runtime),temp,4*1024*1024,target.account);
   if(!bytes||hash(bytes)!==expected)throw Error('Eiendomsmotoren kan ikke verifiseres. Bruk ordinær nettstedspublisering fra originalprosjektet for å installere eller reparere PHP.');}
  const actual=await readImportTargets(target,temp),targets=normalizeImportTargets(target.profile?.importTargets,target.account),changed=JSON.stringify(actual)!==JSON.stringify(targets);
  if(changed&&!allowTargetChange)throw Error('Målmappene på serveren avviker fra Server / FTP. Administrator må godkjenne endringen med Installer / reparer.');
  // Configuration changes never move, overwrite or adopt existing data. Only a
  // verified, mapping-aware PHP runtime may receive a direct map update.
  const verifyRuntime=async()=>{if(!ownership.doc)throw Error('Målmappeendring krever verifisert nettstedseierskap.');const runtime='app/properties/cbpm-xml-folders.php',expected=ownership.doc.files[runtime],bytes=expected&&await remoteBytes(target.session,posix.join(target.account,runtime),temp,4*1024*1024,target.account);if(!bytes||hash(bytes)!==expected||!bytes.includes('WSET-import-targets-v240'))throw Error('Serverens PHP-motor støtter ikke verifisert direkte målmappeendring.');};
  const empty=async relative=>{let prefix=target.account;for(const part of relative.split('/')){prefix=posix.join(prefix,part);const e=await remoteEntry(target.session,prefix);if(!e)return;if(e.type!=='directory')throw Error('Utrygg målmappe: '+relative);}for(const e of await target.session.list(prefix)){if(e.type==='directory'&&e.name==='images'&&[actual.Images,targets.Images].includes(relative+'/images')){await empty(relative+'/images');continue;}throw Error('Eksisterende data i '+relative+'. Flytting eller overtakelse må avklares før målmappeendring.');}};
  const verifyEmpty=async()=>{for(const k of Object.keys(targets))if(actual[k]!==targets[k]){await empty(actual[k]);await empty(targets[k]);}};
  if(changed){await verifyRuntime();await verifyEmpty();}
  const dirs=[...new Set(Object.values(targets).slice(0,changed?4:3).flatMap(p=>p.split('/').map((_,i,a)=>a.slice(0,i+1).join('/'))))];
  if(!ownership.doc||changed)dirs.push('storage/property');
  const rows=[];for(const relative of dirs){const dest=posix.join(target.account,relative),entry=await remoteEntry(target.session,dest);if(entry&&entry.type!=='directory')throw Error('Utrygg registermappe: '+relative);if(!entry)rows.push({id:randomUUID(),type:'directory',dest,private:true,policy:'preserve'});}
  const created=rows.length;
  if(changed){const dest=posix.join(target.account,IMPORT_TARGET_FILE),old=(await remoteEntry(target.session,posix.join(target.account,'storage/property')))?.type==='directory'?await remoteBytes(target.session,dest,temp,65536,target.account):null;const bytes=Buffer.from(JSON.stringify(targets,null,2)+'\n'),source=join(temp,'import-targets.json');await writeFile(source,bytes,{flag:'wx',mode:0o600});rows.push({id:randomUUID(),type:'file',dest,source,sourceHash:hash(bytes),size:bytes.length,private:true,policy:'replace',expectedHash:old?hash(old):null});}
  if(!rows.length&&!newBinding)return {created:0};
  if(!await approve(rows.map(r=>r.dest),{newBinding,account:target.account,web:target.web,...(changed?{targetChange:{from:actual,to:targets}}:{})}))return {cancelled:true};
  const verify=async activated=>{const latest=await checkRegisterOwnership(target,data,temp);if(changed){if(!latest.raw||!ownership.raw||!latest.raw.equals(ownership.raw))throw Error('Nettstedseierskapet er endret.');await verifyRuntime();await verifyEmpty();}if(JSON.stringify(await readImportTargets(target,temp))!==JSON.stringify(activated?targets:actual))throw Error('Målmapper endret under operasjonen.');};
  await verify(false);if(rows.length){const result=await runPublicationTransaction({session:target.session,account:target.account,rows,staging:temp,journalDir:target.journalDir,profile:target.profile,cancelled:()=>false,beforeActivate:()=>verify(false),beforeCommit:()=>verify(true),importTargets:targets});
  if(!result.committed||result.recovery)throw Error('Registermapper kunne ikke repareres. '+(rows.find(r=>r.error)?.error||'Kontroller serverloggen.'));}
  return {created,...(newBinding||changed?{data:await readServerRegister({...target,owner,profileId:target.profile.id,recovery:data.recovery})}:{}),...(changed?{targetChanged:true}:{})};
 }finally{await rm(temp,{recursive:true,force:true});}
}
async function readDevelopment(session,account,temp){
 for(const dir of ['app','app/properties']){const e=await remoteEntry(session,posix.join(account,dir));if(!e)return null;if(e.type!=='directory')throw Error('Utrygg prosjektmappe.');}
 return remoteBytes(session,posix.join(account,DEVELOPMENT_PATH),temp,MAX_DEVELOPMENT_BYTES,account);
}
// Ordinary reads must not accept an in-flight publication or uncertain recovery.
// The two internal pre-activation validators below already own the account lock.
// This check is not a substitute for a persistent atomic register revision.
async function assertRegisterReadable(session,account){
 const lock=await remoteEntry(session,posix.join(account,'.wset-transfer-publication-lock'));
 if(lock){if(lock.type!=='directory')throw Error('Ugyldig publiseringslås.');const e=Error('Eiendomsregisteret oppdateres på serveren.');e.code='REGISTER_BUSY';throw e;}
 const storage=await remoteEntry(session,posix.join(account,'storage'));
 if(storage&&storage.type!=='directory')throw Error('Utrygt privat serverområde.');
 const base=storage?await remoteEntry(session,posix.join(account,'storage/property')):null;
 if(base&&base.type!=='directory')throw Error('Utrygt privat eiendomsregister.');
 if(base&&await remoteEntry(session,posix.join(account,'storage/property/.publication-recovery.json')))throw Error('Eiendomsregisteret krever verifisert gjenoppretting.');
}
export async function readServerRegister(args){
 await assertAccount(args.session,args.account,{list:false});
 let deadline=Date.now()+3000,recoveryAttempted=false,readRetried=false;
 const readDeadline=Date.now()+(args.readBudgetMs??120000);
 for(;;){
  try{
   await assertRegisterReadable(args.session,args.account);
   const data=await readServerRegisterUnderValidation({...args,readBudgetMs:Math.max(0,readDeadline-Date.now())});
   await assertRegisterReadable(args.session,args.account);
   return data;
  }catch(e){
   if(e.code!=='REGISTER_BUSY'){
    // Concurrent atomic metadata replacement can invalidate a size or digest check. Retry the complete verified read once, not the write.
    if(!readRetried&&Date.now()+250<readDeadline&&/^(Størrelseskontroll av serverfil feilet: |Serverfil endret under innhenting\.|Serverregister endret under innhenting\.|Operatørregister endret under innhenting\.|Serverstatus endret under innhenting\.|Prosjektregister endret under innhenting\.)/.test(e.message)){readRetried=true;try{args.progress?.({detail:'Registeret endret seg under lesing – kontrollerer på nytt'});}catch{}await new Promise(resolve=>setTimeout(resolve,250));continue;}
    throw e;
   }
   if(Date.now()>=deadline){
    const phase=posix.join(args.account,'.wset-transfer-publication-lock/.php-read-phase');
    if(recoveryAttempted||(await remoteEntry(args.session,phase))?.type!=='file')throw e;
    const http=await args.getPropertyCommitHttp?.();if(!http&&typeof args.session.propertyCommit!=='function')throw e;
    // Same pinned account and mapping checks as a normal write. No automatic replay.
    const temp=await mkdtemp(join(tmpdir(),'wset-recover-register-'));try{await verifyIndependentTarget(args);await verifiedTargets(args,temp);await checkRegisterOwnership(args,args,temp);}finally{await rm(temp,{recursive:true,force:true});}
    recoveryAttempted=true;
    const request={web:posix.basename(args.web),recover:true};
    const response=http?await http(request):JSON.parse((await args.session.propertyCommit(posix.join(args.account,'app/properties/cbpm-repository.php'),Buffer.from(JSON.stringify(request)))).toString('utf8'));
    if(response?.ok!==true||response.recovered!==true)throw Error(response?.error||'Gjenoppretting av eiendomsregister kunne ikke verifiseres.');
    deadline=Date.now()+3000;
   }
   // No additional server mutex: wait asynchronously for the existing writer.
   await new Promise(resolve=>setTimeout(resolve,100));
  }
 }
}
async function readServerRegisterUnderValidation({session,account,web,owner,profileId,profile,recovery,readBudgetMs=120000,clock=Date.now,progress}){
 // Cooperative deadline: stop starting new reads, let the current bounded
 // request settle. No write, journal or recovery call uses this wrapper.
 const rawSession=session,deadline=clock()+readBudgetMs;session=Object.create(rawSession);
 for(const method of ['list','lstat','realpath','download','readBounded','hashFile','hashFileOnServer','hashFilesOnServer'])if(typeof rawSession[method]==='function')session[method]=async(...args)=>{if(clock()>=deadline){const e=Error('Tidsbudsjett for registerkontroll nådd. Ingen registerendring utført.');e.code='REGISTER_READ_TIMEOUT';throw e;}return rawSession[method](...args);};
 const temp=await mkdtemp(join(tmpdir(),'wset-server-register-'));
 try{
  await checkRegisterOwnership({session,account,web,profile},{owner,profileId,account,web,recovery},temp);
  const importTargets=await verifiedTargets({session,account,web,profile},temp);
  // Reject unsafe ancestors before reading any private register file.
  for(const part of [...new Set([importTargets.New,importTargets.Existing].flatMap(p=>p.split('/').slice(0,-1).map((_,i,a)=>a.slice(0,i+1).join('/'))))])if((await remoteEntry(session,posix.join(account,part)))?.type!=='directory')throw Error('Privat XML-mappe mangler eller er utrygg. Bruk Installer / reparer under XML & eiendomsfeeder.');
  const files=[],records=[],manifest={},seen=new Set();let totalBytes=0;const report=detail=>{try{progress?.({detail});}catch{}};report("Leser registermetadata");
  const operatorPath=posix.join(account,'storage/property/operators.json'),privateDir=await remoteEntry(session,posix.dirname(operatorPath));
  if(privateDir&&privateDir.type!=='directory')throw Error('Utrygt operatørregister.');
  const operatorRaw=privateDir?await remoteBytes(session,operatorPath,temp,2*1024*1024,account):null;
  if(!operatorRaw&&privateDir&&await remoteEntry(session,posix.join(posix.dirname(operatorPath),'config.json')))throw Error('Operatørregister mangler på installert eiendomsserver.');
  const operators=operatorRaw?JSON.parse(operatorRaw):{format:2,decisions:{},ids:{}};
  const publicOwners=validateOperatorRegister(operators),recordKeys=new Set();
  const operatorSha=operatorRaw?hash(operatorRaw):null;
  const developmentRaw=await readDevelopment(session,account,temp),developmentSha=developmentRaw?hash(developmentRaw):null;
  const developments=developmentRaw?validateDevelopment(JSON.parse(developmentRaw)):emptyDevelopment();
  // Reject symlinked ancestors even for an empty catalogue.
  for(const category of categories){report(category==='New'?'Kontrollerer XML-kilder – nye boliger':'Kontrollerer XML-kilder – brukte boliger');const dir=posix.join(account,importTargets[category]);if((await remoteEntry(session,dir))?.type!=='directory')throw Error('XML-kategori mangler eller er utrygg på webhotellet: '+category+'. Bruk Installer / reparer under XML & eiendomsfeeder.');
   const entries=await session.list(dir),marks=new Map();
   const markFile=await remoteBytes(session,posix.join(dir,'wset-listing-status.json'),temp,4*1024*1024,account);
   if(markFile){const d=JSON.parse(markFile);if(d.version!==1||!Array.isArray(d.items))throw Error('Ugyldig serverstatusfil.');for(const m of d.items){const k=key(m.source,m.id);if(marks.has(k))throw Error('Duplisert status i serverregisteret.');marks.set(k,{...effectiveMarking(m),...(m.feedMissing&&typeof m.feedMissing.code==='string'&&typeof m.feedMissing.id==='string'?{feedMissing:m.feedMissing}:{})});}}
   manifest[category+'/wset-listing-status.json']=markFile?hash(markFile):null;
   const xmlEntries=entries.filter(x=>/\.xml$/i.test(x.name)).sort((a,b)=>a.name.localeCompare(b.name));
   for(const e of xmlEntries)if(!filenameOK(e.name)||e.type!=='file')throw Error('Ugyldig XML-kilde på server.');
   const batch=await remoteVerifiedDigests(session,xmlEntries.map(e=>posix.join(dir,e.name)),MAX_PROPERTY_XML_BYTES,account);
   for(const e of xmlEntries){const filename=e.name,sourceCode=xmlSourceCode(category,filename);if(seen.has(sourceCode))throw Error('Duplisert XML-kilde på server.');seen.add(sourceCode);
    const path=posix.join(dir,filename),scope=['server-xml-v2',owner,account,web,profile?.host,profile?.port,profile?.username,profile?.fingerprint,sourceCode];
    const remote=batch?.get(path)??await remoteVerifiedDigest(session,path,MAX_PROPERTY_XML_BYTES,account);let digest=remote?.sha256,rows=digest?propertyParseCache.get(propertyParseCache.keyForDigest(scope,digest)):undefined,size=remote?.size;
    if(rows===undefined){const b=await remoteBytes(session,path,temp,MAX_PROPERTY_XML_BYTES,account);if(!b)throw Error('Serverens XML-kilder er endret under lesing.');const actual=hash(b);if(remote&&(actual!==digest||b.length!==size))throw Error('Serverfil endret under innhenting. Prøv på nytt.');digest=actual;size=b.length;const parseKey=propertyParseCache.keyForDigest(scope,digest);rows=propertyParseCache.get(parseKey);if(rows===undefined){rows=(b.length>=256*1024?await runPropertyXmlJob({kind:'parse',bytes:b,options:{sourceCode}}):parsePropertyFeed(new TextDecoder('utf-8',{fatal:true}).decode(b),{sourceCode})).rows;propertyParseCache.put(parseKey,rows);}}
    totalBytes+=size;if(totalBytes>MAX_REGISTER_BYTES)throw Error('Serverregister overskrider sikker størrelsesgrense.');manifest[category+'/'+filename]=digest;
    files.push({category,filename,count:rows.length,sha256:digest,modifiedAt:e.modified||null});
    for(const r of rows){const explicitMark=marks.get(key(sourceCode,r.identity.externalId)),m=explicitMark||defaultMarking();const operatorKey=sourceCode+':'+r.identity.externalId,decision=operators.decisions[operatorKey]||{},publicId=registerPublicId(sourceCode,r.identity.externalId,operators,publicOwners);if(recordKeys.has(operatorKey))throw Error('Registerintegritet: duplisert ekstern bolig-ID.');recordKeys.add(operatorKey);const record=applyServerOperator({...r,category,filename,xmlSha256:digest,publicId,marking:r.listing.saleOrRent==='sale'?m:{...m,visible:false}},decision);record.publicAvailability=explicitMark?.status||(['available','reserved','sold'].includes(record.listing.availability)?record.listing.availability:'available');records.push(record);}
   }
  }
  report("Verifiserer komplett serverinventar");
  // Ensure the complete inventory has not changed during the transfer.
  for(const category of categories){const dir=posix.join(account,importTargets[category]),entries=await session.list(dir);const names=entries.filter(e=>/\.xml$/i.test(e.name)).map(e=>e.name).sort();if(JSON.stringify(names)!==JSON.stringify(files.filter(f=>f.category===category).map(f=>f.filename).sort()))throw Error('Serverregister endret under innhenting. Prøv på nytt.');}
  const finalBatch=await remoteVerifiedDigests(session,files.map(f=>dataPath(account,f.category+'/'+f.filename,{importTargets})),MAX_PROPERTY_XML_BYTES,account);
  for(const [relative,digest] of Object.entries(manifest)){const target=dataPath(account,relative,{importTargets});if(finalBatch?.has(target)){if(finalBatch.get(target).sha256!==digest)throw Error('Serverfil endret under innhenting. Prøv på nytt.');continue;}const entry=await remoteEntry(session,target);if(digest===null){if(entry)throw Error('Serverstatus endret under innhenting.');continue;}if(entry?.type!=='file')throw Error('Serverfil endret under innhenting.');const actual=(finalBatch?.get(target)??await remoteVerifiedDigest(session,target,MAX_PROPERTY_XML_BYTES,account))?.sha256??(typeof session.hashFile==='function'?(await session.hashFile(target,MAX_PROPERTY_XML_BYTES)).sha256:hash(await remoteBytes(session,target,temp,MAX_PROPERTY_XML_BYTES,account)));if(actual!==digest)throw Error('Serverfil endret under innhenting. Prøv på nytt.');}
  const currentPrivate=await remoteEntry(session,posix.dirname(operatorPath));if(currentPrivate&&currentPrivate.type!=='directory')throw Error('Operatørregister endret.');
  const currentOperator=currentPrivate?await remoteBytes(session,operatorPath,temp,2*1024*1024,account):null;if((currentOperator?hash(currentOperator):null)!==operatorSha)throw Error('Operatørregister endret under innhenting.');
  const latestDevelopment=await readDevelopment(session,account,temp);if((latestDevelopment?hash(latestDevelopment):null)!==developmentSha)throw Error("Prosjektregister endret under innhenting.");
  await checkRegisterOwnership({session,account,web,profile},{owner,profileId,account,web,recovery,importTargets},temp);
  if(JSON.stringify(await verifiedTargets({session,account,web,profile},temp))!==JSON.stringify(importTargets))throw Error('Målmapper endret under innhenting.');
  if(!recovery&&profile?.protocol==='sftp'&&profile.fingerprint&&profile.host&&profile.username&&profile.port){await verifyIndependentTarget({session,account,web,profile});recovery={publisher:owner,targetKey:registerTargetKey({profile,account,web})};}
  const revision=hash(JSON.stringify([account,web,profile?.host,profile?.port,profile?.username,profile?.fingerprint,importTargets,Object.entries(manifest).sort(([a],[b])=>a.localeCompare(b)),operatorSha,developmentSha]));
  return {revision,owner,profileId,account,web,importTargets,...(recovery?{recovery}:{}),at:new Date().toISOString(),records,files,manifest,operatorSha,developments,developmentSha};
 }finally{await rm(temp,{recursive:true,force:true});}
}
export async function loadServerRegister(root,owner){try{const d=JSON.parse(await readSafeProjectFile(root,cachePath,{maxBytes:MAX_REGISTER_BYTES}));if(d.owner!==owner||!Array.isArray(d.records)||!Array.isArray(d.files)||!d.manifest||d.recovery&&(!/^[a-f0-9]{64}$/.test(d.recovery.targetKey)||(d.recovery.independent===true?Object.hasOwn(d.recovery,'publisher'):typeof d.recovery.publisher!=='string'||!d.recovery.publisher)))throw Error('Ugyldig servercache.');return d;}catch(e){if(e.code==='ENOENT')return null;throw e;}}
export async function cacheServerRegister(root,data){const dir=await safeProjectPath(root,'project/.secret-property-url-feeds',{kind:'directory',create:true});await safeProjectPath(root,cachePath).catch(e=>{if(e.code!=='ENOENT')throw e;});const dest=join(dir,'server-register.json'),temp=join(dir,randomUUID()+'.tmp'),bytes=Buffer.from(JSON.stringify(data));if(bytes.length>MAX_REGISTER_BYTES)throw Error('Servercache er for stor.');try{await writeFile(temp,bytes,{flag:'wx',mode:0o600,flush:true});await rename(temp,dest);}finally{await rm(temp,{force:true});}}
export function registerVisibility(records){const out={total:0,visible:0,hidden:0,restricted:0};for(const r of records){if(r.listing.publicationStatus==='archived'||r.listing.saleOrRent!=='sale')continue;out.total++;if(r.publicationRestricted||r.listing.publicationStatus&&r.listing.publicationStatus!=='published')out.restricted++;else if(r.marking?.visible===false)out.hidden++;else out.visible++;}return out;}
export function filterServerRegister(data,{query='',category='all',type='',city='',page=1,pageSize=50,status='',identity=null,developmentView=null,site=null,source='',sourceNames={}}={},offline=false){data={...data,records:data.records.filter(r=>r.listing.publicationStatus!=='archived'&&r.listing.saleOrRent==='sale')};if(developmentView&&!identity)return {visibility:registerVisibility(data.records),files:data.files,errors:[],counts:{New:data.records.filter(r=>r.category==='New').length,Existing:data.records.filter(r=>r.category==='Existing').length},registerSource:offline?'server-cache':'server',registerAt:data.at,registerRevision:data.revision??null,developmentRevision:data.developmentSha??null,...developmentProjection(data.records,data.developments?{propertyDevelopments:data.developments}:site,{query,category,type,city,status,page,pageSize,developmentView,source,sourceNames})};const records=data.records,scoped=records.filter(r=>category==='all'||category===r.category),needle=String(query).trim().toLowerCase(),unique=k=>[...new Set(scoped.map(r=>r.listing[k]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'nb'));const rows=scoped.filter(r=>(!identity||(r.identity.sourceCode===identity.source&&r.identity.externalId===identity.id))&&(!status||(status==='hidden'?!r.marking.visible:r.marking.status===status))&&(!type||r.listing.type===type)&&(!city||r.listing.city===city)&&(!needle||[r.identity.reference,r.identity.externalId,r.listing.city,r.listing.type,r.listing.province,r.filename].some(s=>String(s||'').toLowerCase().includes(needle))));const size=Math.max(1,Math.min(200,Number(pageSize)||50)),pages=Math.max(1,Math.ceil(rows.length/size)),p=Math.min(pages,Math.max(1,Number(page)||1));return {visibility:registerVisibility(records),records:rows.slice((p-1)*size,p*size),files:data.files,errors:[],counts:{New:records.filter(r=>r.category==='New').length,Existing:records.filter(r=>r.category==='Existing').length},filters:{types:unique('type'),cities:unique('city')},total:rows.length,allTotal:records.length,page:p,pages,registerSource:offline?'server-cache':'server',registerAt:data.at,registerRevision:data.revision??null};}

/** Baseline is established ONLY by matching working bytes, never by viewing a newer server version. */
export function updateWorkingBaseline(previous,data,localHashes){const same=previous?.account===data.account&&previous?.web===data.web&&previous?.profileId===data.profileId&&JSON.stringify(previous?.recovery||null)===JSON.stringify(data.recovery||null)&&JSON.stringify(previous?.importTargets||DEFAULT_IMPORT_TARGETS)===JSON.stringify(data.importTargets||DEFAULT_IMPORT_TARGETS);const baseline=same?{...(previous.workingBase||{})}:{};for(const [name,digest] of Object.entries(localHashes)){if(Object.hasOwn(data.manifest,name)&&data.manifest[name]===digest)baseline[name]=digest;}return baseline;}
/** Ordinary website/own-property publication must not write supplier-managed XML.
 * New supplier records and updates enter only through Importkø. No deletion or
 * migration of existing local files is performed by this filter. */
export function isolatePropertyPublicationRows(plan,kind){
 const targets=plan.importTargets||DEFAULT_IMPORT_TARGETS;
 return plan.rows.filter(row=>{const cat=categories.find(c=>posix.dirname(row.dest)===posix.join(plan.account,targets[c]));if(!cat||row.type==='directory')return true;const file=posix.basename(row.dest);if(kind==='website'&&(/\.xml$/i.test(file)||file==='wset-listing-status.json'))return false;if(/\.xml$/i.test(file))return kind==='Existing'&&cat==='Existing'&&file==='wset-egne-boliger.xml'&&row.policy==='owned';return true;});
}
export function guardPropertyPublication(plan,data){
 if(data.account!==plan.account||data.web!==plan.web)throw Error('Eiendomsregisteret tilhører annet servermål.');
 const targets=normalizeImportTargets(plan.importTargets||DEFAULT_IMPORT_TARGETS);if(plan.importTargets&&JSON.stringify(targets)!==JSON.stringify(normalizeImportTargets(data.importTargets||DEFAULT_IMPORT_TARGETS)))throw Error('Registerets målmapper er endret. Oppdater registeret.');
 return {...plan,rows:plan.rows.map(row=>{if(row.policy==='preserve')return row;const cat=categories.find(c=>posix.dirname(row.dest)===posix.join(plan.account,targets[c]));const file=posix.basename(row.dest);if(!cat||!(/\.xml$/i.test(file)||file==='wset-listing-status.json'))return row;
 const name=cat+'/'+file,remote=data.manifest[name]??null,base=data.workingBase||{};
 if(Array.isArray(data.records)&&remote!==null&&/\.xml$/i.test(file)){
  if(row.type==='delete')throw Error('Slett boliger enkeltvis fra Eiendomsregister, ikke via filoverføring.');
  const ids=new Set(parsePropertyFeed(row.bytes.toString('utf8')).rows.map(r=>r.identity.externalId));
  for(const old of data.records.filter(r=>r.category===cat&&r.filename===file))if(!ids.has(old.identity.externalId))throw Error('Registerintegritet: filoverføring ville fjerne eksisterende bolig '+old.identity.externalId+'. Bruk Eiendomsregister.');
 }
 if(cat==='New'&&/\.xml$/i.test(file)&&!/^url-[a-f0-9]{24}\.xml$/i.test(file)){if(row.type==='file'&&remote!==null&&hash(row.bytes)===remote)return {...row,policy:'preserve',expectedHash:remote};throw Error('Gammel lokal nybyggfil kan ikke publiseres direkte: '+file+'. Flytt upublisert kilde til Importkø, eller behold serverens kilde.');}if(remote!==null&&row.type==='file'&&hash(row.bytes)===remote)return {...row,expectedHash:remote};if(remote===null&&!Object.hasOwn(base,name)&&row.type==='file')return {...row,expectedHash:null};if(!Object.hasOwn(base,name)||base[name]!==remote)throw Error('Serverens boligfil avviker fra verifisert arbeidskopi: '+name+'. Ingen overskriving. Avklar eller hent gjeldende kilde før ny overføring.');return {...row,expectedHash:remote};})};
}

/** Update exactly one marking, with the displayed value and verified server file as preconditions.
 * Shared publication lock coordinates with cron. Never replace unrelated operator choices. */
export function mergeServerMarking(raw,{source,id,expected,marking,feedMissing}){
 const doc=raw?JSON.parse(raw.toString('utf8')):{version:1,items:[]};
 if(doc.version!==1||!Array.isArray(doc.items))throw Error('Ugyldig statusregister.');
 const matches=doc.items.filter(x=>x.source===source&&x.id===id);if(matches.length>1)throw Error('Duplisert status.');
 const old=matches[0],current=effectiveMarking(old||defaultMarking());
 if(JSON.stringify(current)!==JSON.stringify(normalizeMarking(expected)))throw Error('Boligstatus er endret siden du åpnet boligen. Oppdater registeret.');
 const next=normalizeMarking(marking);const item={source,id,...next};
 if(old&&Object.hasOwn(old,'autoReducedUntil')&&!old.badges?.includes('reduced')&&current.badges.includes('reduced')&&next.badges.includes('reduced')){item.badges=item.badges.filter(x=>x!=='reduced');item.autoReducedUntil=old.autoReducedUntil;}
 if(feedMissing!==null&&(feedMissing||(!next.visible||old?.visible===true&&next.status==='sold')&&old?.feedMissing))item.feedMissing=feedMissing||old.feedMissing;
 doc.items=doc.items.filter(x=>x.source!==source||x.id!==id);doc.items.push(item);
 const bytes=Buffer.from(JSON.stringify(doc,null,2)+'\n');if(bytes.length>4*1024*1024)throw Error('Statusregister er fullt.');return bytes;
}
export async function writeServerMarking(target,data,input){
 const {session,account,web,profile,journalDir}=target;
 assertRegisterTarget(target,data);
 const r=data.records.find(x=>x.identity.sourceCode===input.source&&x.identity.externalId===input.id);if(!r)throw Error('Boligen finnes ikke på serveren.');
 const relative=r.category+'/wset-listing-status.json',dest=dataPath(account,relative,data),expectedHash=data.manifest[relative];
 const staging=await mkdtemp(join(tmpdir(),'wset-marking-'));
 try{
  await checkRegisterOwnership(target,data,staging);
  const raw=await remoteBytes(session,dest,staging,4*1024*1024,account);
  if((raw?hash(raw):null)!==expectedHash)throw Error('Serverstatus er endret. Oppdater registeret.');
  const bytes=mergeServerMarking(raw,input),source=join(staging,'marking.json');await writeFile(source,bytes,{flag:'wx',mode:0o600});
  const row={id:randomUUID(),type:'file',dest,source,size:bytes.length,sourceHash:hash(bytes),expectedHash,private:true,policy:'replace'};
  const result=await commitPreparedPropertyRows(target,data,[row],staging);
  if(!result.committed||result.recovery)throw Error(row.error||'Serverstatus kunne ikke lagres. Kontroller gjenoppretting.');const item=JSON.parse(bytes).items.find(x=>x.source===input.source&&x.id===input.id);return {ok:true,digest:hash(bytes),marking:{...effectiveMarking(item),...(item.feedMissing?{feedMissing:item.feedMissing}:{})}};
 }finally{await rm(staging,{recursive:true,force:true});}
}

/** Same operator projection as MAL's public catalogue. XML identity remains immutable. */
export function applyServerOperator(record,decision){
 const r=structuredClone(record),f=decision.fields||{},map={property_type:'type',city:'city',province:'province',country:'country',location_detail:'locationDetail',price:'price',currency:'currency',beds:'beds',baths:'baths',built_area:'builtArea',plot_area:'plotArea',has_pool:'pool',offer_type:'saleOrRent',availability:'availability'};
 r.sourceReference=r.identity.reference;r.protectedFields=[...new Set([...Object.keys(f),...(Array.isArray(decision.approvals)?['images']:[]),...(Object.keys(decision.descriptions||{}).length?['titles','descriptions']:[])])];if(typeof f.reference==='string'&&f.reference)r.identity.reference=f.reference;
 for(const [k,v] of Object.entries(map))if(Object.hasOwn(f,k))r.listing[v]=k==='has_pool'?Boolean(f[k]):f[k];
 if(Object.hasOwn(f,'latitude')||Object.hasOwn(f,'longitude')){const lat=Object.hasOwn(f,'latitude')?f.latitude:r.listing.location?.latitude,lon=Object.hasOwn(f,'longitude')?f.longitude:r.listing.location?.longitude;r.listing.location=Number.isFinite(lat)&&Number.isFinite(lon)?{latitude:lat,longitude:lon}:null;}
 if(Array.isArray(f.features))r.features=f.features.filter(x=>typeof x==='string');
 if(Array.isArray(f.images))r.images=f.images.map((im,i)=>({sourceImageId:String(im.source_media_id??i+1),url:im.source_url||im.local_path||'',role:im.kind==='floorplan'?'floorplan':'photo',order:i}));
 if(Array.isArray(decision.approvals)){const a=new Set(decision.approvals);r.images=r.images.filter(im=>a.has(hash(Buffer.from(im.sourceImageId+'\0'+im.url))));}
 r.titles={...r.titles};for(const [loc,value] of Object.entries(decision.descriptions||{})){if(!/^[a-z]{2,3}(?:-[a-zA-Z0-9]{2,8})*$/.test(loc)||!value||typeof value!=='object')continue;if(typeof value.description==='string')r.descriptions[loc]=value.description;if(typeof value.title==='string')r.titles[loc]=value.title;}
 r.operatorModifiedAt=decision.updatedAt??null;r.listing.publicationStatus=decision.status||'published';if(r.listing.publicationStatus!=='published'||r.listing.saleOrRent!=='sale')r.marking={...r.marking,visible:false};
 r.operatorRevision=hash(Buffer.from(JSON.stringify(decision)));return r;
}
/** Merge only explicit changes into private operator metadata; physical supplier XML is untouched. */
export function mergeServerFields(raw,input){
 const doc=raw?JSON.parse(raw.toString('utf8')):{format:2,nextId:1,ids:{},decisions:{}};
 validateOperatorRegister(doc);if(!Number.isSafeInteger(doc.nextId)||doc.nextId<1)throw Error('Ugyldig operatørregister.');
 const key=input.source+':'+input.id,old=doc.decisions[key]||{};
 if(hash(Buffer.from(JSON.stringify(old)))!==input.expectedOperatorRevision)throw Error('Boligen er endret. Oppdater registeret.');
 const next={...old,fields:{...old.fields},descriptions:{...old.descriptions}};
 const strings=['property_type','city','province','country','location_detail','currency'];
 for(const [k,v] of Object.entries(input.fields||{})){
  if(strings.includes(k)){if(typeof v!=='string'||v.length>2000||/[\u0000-\u001f]/.test(v))throw Error('Ugyldig tekstfelt.');if(k==='currency'&&!/^[A-Z]{3}$/.test(v))throw Error('Ugyldig valuta.');next.fields[k]=v;}
  else if(['price','beds','baths','built_area','plot_area','latitude','longitude','has_pool'].includes(k)){if(v!==null&&(!Number.isFinite(v)||(k==='latitude'?Math.abs(v)>90:k==='longitude'?Math.abs(v)>180:k==='has_pool'?![0,1].includes(v):v<0)))throw Error('Ugyldig tallfelt.');next.fields[k]=v;}
  else if(k==='features'){if(!Array.isArray(v)||v.length>200||v.some(x=>typeof x!=='string'||x.length>300))throw Error('Ugyldige fasiliteter.');next.fields[k]=v;}
  else throw Error('Felt kan ikke redigeres.');
 }
 for(const [loc,fields] of Object.entries(input.descriptions||{})){if(!/^[a-z]{2,3}(?:-[a-zA-Z0-9]{2,8})*$/.test(loc)||!fields||typeof fields!=='object')throw Error('Ugyldig språk.');const f={...next.descriptions[loc]};for(const [k,v] of Object.entries(fields)){if(!['title','description'].includes(k)||typeof v!=='string'||v.length>50000||v.includes('\u0000'))throw Error('Ugyldig beskrivelse.');f[k]=v;}next.descriptions[loc]=f;}
 next.updatedAt=new Date().toISOString();doc.decisions={...doc.decisions,[key]:next};const bytes=Buffer.from(JSON.stringify(doc,null,2)+'\n');if(bytes.length>2*1024*1024)throw Error('Operatørregister er fullt.');return bytes;
}
export async function writeServerFields(target,data,input){
 const {session,account,web,profile,journalDir}=target;assertRegisterTarget(target,data);
 const r=data.records.find(x=>x.identity.sourceCode===input.source&&x.identity.externalId===input.id);if(!r||r.xmlSha256!==input.expectedXmlSha||r.operatorRevision!==input.expectedOperatorRevision)throw Error('Boligen er endret. Oppdater registeret.');
 const staging=await mkdtemp(join(tmpdir(),'wset-fields-'));try{
 await checkRegisterOwnership(target,data,staging);const dir=posix.join(account,'storage/property'),dest=posix.join(dir,'operators.json');
 if((await remoteEntry(session,dir))?.type!=='directory')throw Error('Installer privat eiendomsserver før direkte redigering.');
 const raw=await remoteBytes(session,dest,staging,2*1024*1024,account),expectedHash=data.operatorSha;if((raw?hash(raw):null)!==expectedHash)throw Error('Operatørregister er endret.');
 const bytes=mergeServerFields(raw,input),source=join(staging,'operators.json');await writeFile(source,bytes,{flag:'wx',mode:0o600});
 const row={id:randomUUID(),type:'file',dest,source,size:bytes.length,sourceHash:hash(bytes),expectedHash,private:true,policy:'replace'};
 const result=await commitPreparedPropertyRows(target,data,[row],staging);
 if(!result.committed||result.recovery)throw Error(row.error||'Boligendringer kunne ikke lagres.');return {ok:true,operatorSha:hash(bytes),decision:JSON.parse(bytes).decisions[input.source+':'+input.id]};
 }finally{await rm(staging,{recursive:true,force:true});}
}

/** Full editor: one journaled transaction for operator fields, status and project links.
 * Each changed resource is checked against the editor's opening revision; no XML rewrite. */
export async function writeServerPropertyEdit(target,data,input){
 assertRegisterTarget(target,data);const {session,account,profile,journalDir}=target;
 const r=data.records.find(x=>x.identity.sourceCode===input.source&&x.identity.externalId===input.id);
 if(!r||r.listing.publicationStatus==='archived'||r.xmlSha256!==input.expectedXmlSha||r.operatorRevision!==input.expectedOperatorRevision)throw Error('Boligen er endret. Oppdater registeret.');
 const staging=await mkdtemp(join(tmpdir(),'wset-property-edit-')),rows=[],out={ok:true};
 try{
  await checkRegisterOwnership(target,data,staging);
  const add=async(dest,bytes,expectedHash)=>{const source=join(staging,'edit-'+rows.length);await writeFile(source,bytes,{flag:'wx',mode:0o600});rows.push({id:randomUUID(),type:'file',dest,source,size:bytes.length,sourceHash:hash(bytes),expectedHash,private:true,policy:'replace'});};
  if(Object.keys(input.fields||{}).length||Object.keys(input.descriptions||{}).length){
   const dir=posix.join(account,'storage/property'),dest=posix.join(dir,'operators.json');if((await remoteEntry(session,dir))?.type!=='directory')throw Error('Installer privat eiendomsserver før direkte redigering.');
   const raw=await remoteBytes(session,dest,staging,2*1024*1024,account);if((raw?hash(raw):null)!==data.operatorSha)throw Error('Operatørregister er endret.');const bytes=mergeServerFields(raw,input);await add(dest,bytes,data.operatorSha);out.operatorSha=hash(bytes);out.decision=JSON.parse(bytes).decisions[input.source+':'+input.id];
  }
  if(input.marking){const rel=r.category+'/wset-listing-status.json',dest=dataPath(account,rel,data),expectedHash=data.manifest[rel],raw=await remoteBytes(session,dest,staging,4*1024*1024,account);if((raw?hash(raw):null)!==expectedHash)throw Error('Serverstatus er endret.');const bytes=mergeServerMarking(raw,{...input,expected:input.expectedMarking});await add(dest,bytes,expectedHash);const item=JSON.parse(bytes).items.find(x=>x.source===input.source&&x.id===input.id);out.marking={...effectiveMarking(item),...(item.feedMissing?{feedMissing:item.feedMissing}:{})};out.digest=hash(bytes);}
  if(input.development?.length){if(r.category!=='New'||input.expectedDevelopmentRevision!==data.developmentSha)throw Error('Prosjektregisteret er endret. Oppdater registeret.');const raw=await readDevelopment(session,account,staging);if((raw?hash(raw):null)!==data.developmentSha)throw Error('Prosjektregisteret er endret.');let d=raw?validateDevelopment(JSON.parse(raw)):emptyDevelopment();for(const change of input.development){if(!['classify','assign','create','detach','reset'].includes(change.operation))throw Error('Ugyldig prosjekthandling.');d=changeDevelopment({propertyDevelopments:d},data.records,{...change,source:input.source,id:input.id}).propertyDevelopments;}validateDevelopment(d);const bytes=Buffer.from(JSON.stringify(d,null,2)+'\n');if(bytes.length>MAX_DEVELOPMENT_BYTES)throw Error('Prosjektregisteret overskrider sikker filstørrelse.');await add(posix.join(account,DEVELOPMENT_PATH),bytes,data.developmentSha);out.developments=d;out.developmentSha=hash(bytes);}
  if(!rows.length)throw Error('Ingen endringer.');
  const result=await commitPreparedPropertyRows(target,data,rows,staging);
  if(!result.committed||result.recovery)throw Error(rows.find(x=>x.error)?.error||'Boligendringer kunne ikke lagres.');return out;
 }finally{await rm(staging,{recursive:true,force:true});}
}

/** Update only confirmed supplier price fields against the authoritative register, in one guarded transaction. */
export async function writeServerPrices(target,data,changes,policy,restrictions=[],soldRows=[]){
 const {session,account,web,profile,journalDir}=target;assertRegisterTarget(target,data);
 const {patchExistingPrices,patchSupplierRestriction}=await import('./property-url-feeds.mjs');const staging=await mkdtemp(join(tmpdir(),'wset-prices-'));try{
 await checkRegisterOwnership(target,data,staging);const updates=new Map(),marks=new Map(),seen=new Set();
 async function file(relative,limit){const dest=dataPath(account,relative,data),raw=await remoteBytes(session,dest,staging,limit,account),expectedHash=data.manifest[relative]??null;if((raw?hash(raw):null)!==expectedHash)throw Error('Serverfil endret: '+relative);return {dest,raw,expectedHash};}
 const operatorPath=posix.join(account,'storage/property/operators.json');async function verifyOperators(){const dir=await remoteEntry(session,posix.dirname(operatorPath));if(dir&&dir.type!=='directory')throw Error('Utrygt operatørregister.');const raw=dir?await remoteBytes(session,operatorPath,staging,2*1024*1024,account):null;if((raw?hash(raw):null)!==data.operatorSha)throw Error('Manuelle overstyringer er endret.');}
 await verifyOperators();let count=0;const recordsByKey=new Map(data.records.map(x=>[key(x.identity.sourceCode,x.identity.externalId),x]));
 for(const change of changes){const e=change.existing,r=e?recordsByKey.get(key(e.source,e.id)):undefined,id=r&&key(r.identity.sourceCode,r.identity.externalId);if(!r||seen.has(id)||!['linked','managed'].includes(change.matchKind)||r.protectedFields?.some(f=>['price','currency'].includes(f))||r.listing.currency!==change.currency||r.listing.price!==change.priceBefore||!Number.isSafeInteger(Number(change.price))||Number(change.price)<=0)throw Error('Prisendring har uavklart identitet, valuta eller manuell overstyring.');seen.add(id);if(Number(change.price)===r.listing.price)continue;
 const relative=r.category+'/'+r.filename;let p=updates.get(relative);if(!p){p=await file(relative,MAX_PROPERTY_XML_BYTES);if(!p.raw)throw Error('Serverens XML mangler.');p.bytes=p.raw;p.updateIds=new Set();p.prices=[];updates.set(relative,p);}p.prices.push({id:r.identity.externalId,price:change.price,sourceDate:change.listing?.sourceModifiedAt});p.updateIds.add(r.identity.externalId);
 const mr=r.category+'/wset-listing-status.json';let mark=marks.get(mr);if(!mark){mark=await file(mr,4*1024*1024);mark.doc=mark.raw?JSON.parse(mark.raw):{version:1,items:[]};if(mark.doc.version!==1||!Array.isArray(mark.doc.items))throw Error('Ugyldig statusregister.');marks.set(mr,mark);}
 const i=mark.doc.items.findIndex(x=>x.source===r.identity.sourceCode&&x.id===r.identity.externalId),old=i<0?{source:r.identity.sourceCode,id:r.identity.externalId,...defaultMarking()}:mark.doc.items[i],next=applyAutomaticReduction(old,r.listing.price,Number(change.price),policy);if(JSON.stringify(next)!==JSON.stringify(old)){if(i<0)mark.doc.items.push(next);else mark.doc.items[i]=next;mark.changed=true;}count++;
 }
 for(const p of updates.values())if(p.prices.length)p.bytes=patchExistingPrices(p.raw,p.prices);
 let restricted=0;for(const change of restrictions){const e=change.existing,r=data.records.find(x=>x.identity.sourceCode===e?.source&&x.identity.externalId===e?.id);if(!r||!['linked','managed'].includes(change.matchKind))throw Error('Publiseringsrestriksjon har uavklart boligidentitet.');const relative=r.category+'/'+r.filename;let p=updates.get(relative);if(!p){p=await file(relative,MAX_PROPERTY_XML_BYTES);if(!p.raw)throw Error('Serverens XML mangler.');p.bytes=p.raw;p.updateIds=new Set();p.prices=[];updates.set(relative,p);}p.updateIds.add(r.identity.externalId);const next=patchSupplierRestriction(p.bytes,r.identity.externalId);if(!next.equals(p.bytes)){p.bytes=next;restricted++;}}
 let sold=0;for(const change of soldRows){const e=change.existing,r=data.records.find(x=>x.identity.sourceCode===e?.source&&x.identity.externalId===e?.id);if(!r||!['linked','managed'].includes(change.matchKind)||change.code!==policy.code||r.listing.publicationStatus==='archived'||r.listing.saleOrRent!=='sale')throw Error('Uavklart boligidentitet for solgtstatus.');const mr=r.category+'/wset-listing-status.json';let mark=marks.get(mr);if(!mark){mark=await file(mr,4*1024*1024);mark.doc=mark.raw?JSON.parse(mark.raw):{version:1,items:[]};if(mark.doc.version!==1||!Array.isArray(mark.doc.items))throw Error('Ugyldig statusregister.');marks.set(mr,mark);}const matches=mark.doc.items.filter(x=>x.source===e.source&&x.id===e.id);if(matches.length>1)throw Error('Duplisert status.');const old=matches[0]||{source:e.source,id:e.id,...defaultMarking()};if(old.feedMissing&&(old.feedMissing.code!==change.code||old.feedMissing.id!==change.id))continue;if(old.status==='sold'&&old.feedMissing?.code===change.code&&old.feedMissing?.id===change.id)continue;const next={...old,status:'sold',feedMissing:{code:change.code,id:change.id}};mark.doc.items=mark.doc.items.filter(x=>x!==old);mark.doc.items.push(next);mark.changed=true;sold++;}
 for(const p of updates.values())assertPropertyFeedDelta(p.raw,p.bytes,{addIds:[],updateIds:[...p.updateIds]});
 const all=[...updates.values(),...[...marks.values()].filter(x=>x.changed).map(x=>({...x,bytes:Buffer.from(JSON.stringify(x.doc,null,2)+'\n')}))];if(!all.length)return {count:0,sold:0,restricted:0};const rows=[];for(const p of all){const source=join(staging,randomUUID()+'.data');await writeFile(source,p.bytes,{flag:'wx',mode:0o600});rows.push({id:randomUUID(),type:'file',dest:p.dest,source,size:p.bytes.length,sourceHash:hash(p.bytes),expectedHash:p.expectedHash,private:true,policy:'replace'});}
 const result=await commitPropertyInventory(target,data,rows,staging,async()=>{await checkRegisterOwnership(target,data,staging);await verifyOperators();});if(!result.committed||result.recovery)throw Error(rows.find(r=>r.error)?.error||'Prisoppdatering kunne ikke bekreftes på serveren.');return {count,restricted,sold};
 }finally{await rm(staging,{recursive:true,force:true});}
}

/** Temporary transaction workspace: no server XML is copied into the editable project. */
export async function withVerifiedFeedWorkspace(target,data,relativePaths,fn){
 assertRegisterTarget(target,data);const root=await mkdtemp(join(tmpdir(),'wset-feed-tx-'));
 try{await checkRegisterOwnership(target,data,root);for(const relative of new Set(relativePaths)){
  if(!relativeXmlOK(relative)||/wset-egne-boliger\.xml$/i.test(relative))throw Error('Ugyldig leverandørfil.');
  const expected=data.manifest[relative]??null,bytes=await remoteBytes(target.session,dataPath(target.account,relative,data),root,MAX_PROPERTY_XML_BYTES,target.account);
  if((bytes?hash(bytes):null)!==expected)throw Error('Serverfilen er endret: '+relative);
  if(bytes){const dir=await safeProjectPath(root,'project/property-feeds/'+relative.split('/')[0],{kind:'directory',create:true});await writeFile(join(dir,relative.split('/')[1]),bytes,{flag:'wx',mode:0o600});}
 }return await fn(root);
 }finally{await rm(root,{recursive:true,force:true});}
}

/** Verify the exact working XML before staging a direct import publication. Never publish unrelated local edits. */
export async function assertCleanFeedWorkingFile(root,data,relative){
 if(!relativeXmlOK(relative)||/wset-egne-boliger\.xml$/i.test(relative))throw Error('Ugyldig leverandørfil.');
 let raw;try{raw=await readSafeProjectFile(root,'project/property-feeds/'+relative,{maxBytes:MAX_PROPERTY_XML_BYTES});}catch(e){if(e.code!=='ENOENT')throw e;raw=null;}
 const actual=raw?hash(raw):null,remote=data.manifest[relative]??null;
 if(actual!==remote)throw Error('Arbeidsfilen avviker fra serveren: '+relative+'. Avklar tidligere lokale endringer før direkte publisering.');
 if(raw&&parsePropertyFeed(raw.toString('utf8')).rows.some(r=>r.images.some(i=>i.url.startsWith('images/'))))throw Error('XML med lokale bilder krever ordinær boligoverføring.');
 return actual;
}
/** Import queue is a delta, never a replacement catalogue. Compare physical IDs
 * and the original XML content, not the number of visible catalogue cards. */
function comparableNode(n){return [n.name,Object.entries(n.attrs||{}).sort(([a],[b])=>a.localeCompare(b)),n.parts.join('').trim(),n.children.map(comparableNode)];}
function rawFeedIndex(bytes){const index=new Map();if(bytes)for(const row of parsePropertyFeed(bytes.toString('utf8')).rows)index.set(row.identity.externalId,JSON.stringify(comparableNode(row.sourceData)));return index;}
export function assertPropertyFeedDelta(before,after,{addIds=null,updateIds=null}={}){
 const old=rawFeedIndex(before),next=rawFeedIndex(after),added=new Set(addIds||[]),updated=new Set(updateIds||[]);
 for(const [id,value] of old){if(!next.has(id))throw Error('Registerintegritet: eksisterende bolig mangler: '+id);if((addIds!==null||updateIds!==null)&&!updated.has(id)&&next.get(id)!==value)throw Error('Registerintegritet: ikke-valgt bolig er endret: '+id);}
 for(const id of next.keys())if(!old.has(id)&&addIds!==null&&!added.has(id))throw Error('Registerintegritet: ikke-valgt ny bolig: '+id);
 for(const id of added)if(old.has(id)||!next.has(id))throw Error('Registerintegritet: forventet ny bolig mangler eller finnes fra før: '+id);
 for(const id of updated)if(!old.has(id)||!next.has(id))throw Error('Registerintegritet: forventet oppdatering mangler: '+id);
 return {before:old.size,after:next.size,added:next.size-old.size};
}
/** Merge the generated own-property projection without deleting server-only
 * listings. A changed overlapping record requires an exact verified baseline;
 * no inference from local project identity or record count. */
export function mergeOwnPropertyAdditions(before,incoming,{allowUpdates=false}={}){
 const marker='<!-- WSET managed own-property feed v1 -->',decode=b=>new TextDecoder('utf-8',{fatal:true}).decode(b);
 function index(bytes){const text=decode(bytes);if(!text.includes(marker))throw Error('Egen XML mangler WSET-identitet.');const parsed=parsePropertyFeed(text);if(parsed.format!=='kyero-3')throw Error('Ugyldig format for egne boliger.');const tree=parseTree(text,{spans:true}),nodes=tree.children.filter(n=>n.name==='property');if(nodes.length!==parsed.rows.length)throw Error('Ugyldig boligstruktur.');return {text,tree,rows:new Map(parsed.rows.map((r,i)=>[r.identity.externalId,{node:nodes[i],value:JSON.stringify(comparableNode(r.sourceData)),reference:r.identity.reference}]))};}
 const next=index(incoming),old=before?index(before):null;
 if(!old){assertPropertyFeedDelta(null,incoming,{addIds:[...next.rows.keys()],updateIds:[]});return {bytes:incoming,added:[...next.rows.keys()],updated:[]};}
 const added=[],updated=[],edits=[],append=[],references=new Map([...old.rows].map(([id,r])=>[r.reference,id]));
 for(const [id,r] of next.rows){const previous=old.rows.get(id),collision=references.get(r.reference);if(collision!==undefined&&collision!==id)throw Error('Referansen til egen bolig finnes allerede på serveren: '+r.reference);references.set(r.reference,id);const raw=next.text.slice(r.node.start,r.node.end);
  if(!previous){added.push(id);append.push(raw);continue;}
  if(previous.value===r.value)continue;
  if(!allowUpdates)throw Error('Egen bolig er endret på serveren: '+id+'. Bruk Eiendomsregister for å redigere den.');updated.push(id);edits.push({start:previous.node.start,end:previous.node.end,text:raw});
 }
 if(append.length)edits.push({start:old.tree.closeStart,end:old.tree.closeStart,text:'\n'+append.join('\n')+'\n'});
 let text=old.text;for(const edit of edits.sort((a,b)=>b.start-a.start))text=text.slice(0,edit.start)+edit.text+text.slice(edit.end);
 const bytes=Buffer.from(text);assertPropertyFeedDelta(before,bytes,{addIds:added,updateIds:updated});return {bytes,added,updated};
}
/** Prepare the existing publication plan against freshly verified server bytes.
 * Marking sidecars are never replaced by local snapshots when adding own homes. */
export async function prepareOwnPropertyPublication(plan,target,data){
 const category=plan.kind==='New'?'New':'Existing',ownRelative=category+'/wset-egne-boliger.xml',statusRelative=category+'/wset-listing-status.json',ownDest=posix.join(plan.account,importTargetFor(ownRelative,plan.importTargets||DEFAULT_IMPORT_TARGETS)),statusDest=posix.join(plan.account,importTargetFor(statusRelative,plan.importTargets||DEFAULT_IMPORT_TARGETS)),own=plan.rows.find(r=>r.dest===ownDest);
 if(!own)return guardPropertyPublication(plan,data);
 if(own.type!=='file')throw Error('Slett egne boliger fra Eiendomsregister, ikke ved å fjerne en lokal XML-fil.');
 assertRegisterTarget(target,data);if(plan.account!==target.account||plan.web!==target.web)throw Error('Servermålet er endret.');
 const temp=await mkdtemp(join(tmpdir(),'wset-own-merge-'));try{
  await checkRegisterOwnership(target,data,temp);if(own.bytes.toString('utf8').includes('<wset_feature_text>')){for(const file of [posix.join(target.account,'app/properties/cbpm-sync-lib.php'),posix.join(target.web,'api/property/json-catalogue.php')]){const runtime=await remoteBytes(target.session,file,temp,2*1024*1024,target.account);if(!runtime?.toString('utf8').includes('WSET_OWN_LOCALIZED_FEATURES_V1'))throw Error('Flerspråklige høydepunkter krever MAL-12 v1.0.82 eller kompatibel PHP-motor. Oppdater nettsiden først.');}}if(category==='New'){const runtime=await remoteBytes(target.session,posix.join(target.account,'app/properties/cbpm-sync-lib.php'),temp,2*1024*1024,target.account);if(!runtime?.toString('utf8').includes('WSET_OWN_NEW_BUILD_IMAGES_V1'))throw Error('Egne nybygg krever MAL-12 v1.0.80 eller kompatibel PHP-motor på webhotellet.');const incoming=parsePropertyFeed(own.bytes.toString('utf8')).rows;if(incoming.some(r=>data.records.some(s=>s.category!==category&&(s.identity.externalId===r.identity.externalId||s.identity.reference===r.identity.reference))))throw Error('En egen bolig finnes allerede i en annen kategori.');}const expectedHash=data.manifest[ownRelative]??null,old=await remoteBytes(target.session,dataPath(target.account,ownRelative,data),temp,MAX_PROPERTY_XML_BYTES,target.account);if((old?hash(old):null)!==expectedHash)throw Error('Egne boliger er endret på serveren. Oppdater registeret.');
  const merged=mergeOwnPropertyAdditions(old,own.bytes,{allowUpdates:expectedHash!==null&&data.workingBase?.[ownRelative]===expectedHash}),newIds=new Set(merged.added);
  const opDir=posix.join(target.account,'storage/property'),opRaw=await remoteEntry(target.session,opDir)?await remoteBytes(target.session,posix.join(opDir,'operators.json'),temp,2*1024*1024,target.account):null;if((opRaw?hash(opRaw):null)!==(data.operatorSha??null))throw Error('Operatørregister er endret.');validateProspectiveIds(data,new Set([ownRelative]),new Map([[ownRelative,merged.bytes]]),opRaw?JSON.parse(opRaw):{format:2,ids:{},decisions:{}});
  // Preserve every existing marking, including unrelated sources. Apply only
  // markings for new own IDs; edits of published status use the server editor.
  const status=plan.rows.find(r=>r.dest===statusDest),otherXml=plan.rows.some(r=>r!==own&&r.type==='file'&&/\.xml$/i.test(r.dest));
  const separateStatus=status&&!otherXml;
  const guarded=guardPropertyPublication({...plan,rows:plan.rows.filter(r=>r!==own&&(!separateStatus||r!==status))},data),rows=[...guarded.rows,{...own,bytes:merged.bytes,expectedHash}];
  if(separateStatus){
   const current=await remoteBytes(target.session,dataPath(target.account,statusRelative,data),temp,4*1024*1024,target.account),expected=data.manifest[statusRelative]??null;if((current?hash(current):null)!==expected)throw Error('Boligstatus er endret på serveren.');
   const oldStatus=current?JSON.parse(current):{version:1,items:[]},incomingStatus=JSON.parse(status.bytes);if(oldStatus.version!==1||!Array.isArray(oldStatus.items)||incomingStatus.version!==1||!Array.isArray(incomingStatus.items))throw Error('Ugyldig boligstatus.');
   const keys=new Set(oldStatus.items.map(m=>key(m.source,m.id)));if(keys.size!==oldStatus.items.length)throw Error('Duplisert boligstatus.');
   let changed=false;for(const m of incomingStatus.items){if(m.source!==(category==='New'?'new':'existing')+'--wset-egne-boliger'||!newIds.has(m.id))continue;const k=key(m.source,m.id);if(keys.has(k))continue;keys.add(k);oldStatus.items.push({source:m.source,id:m.id,...normalizeMarking(m)});changed=true;}
   if(changed)rows.push({...status,bytes:Buffer.from(JSON.stringify(oldStatus,null,2)+'\n'),expectedHash:expected});
  }
  return {...guarded,rows:rows.sort((a,b)=>Number(b.type==='directory')-Number(a.type==='directory')||(a.type==='directory'?a.dest.split('/').length-b.dest.split('/').length:0)||(a.phase||0)-(b.phase||0)||a.dest.localeCompare(b.dest))};
 }finally{await rm(temp,{recursive:true,force:true});}
}
/** Check complete XML inventory while the shared transaction lock is held.
 * Never silently accept a newly added or missing source from another writer. */
async function verifyFeedInventory(target,data,expected,temp){
 const {session,account}=target;
 if(JSON.stringify(await verifiedTargets(target,temp))!==JSON.stringify(data.importTargets||DEFAULT_IMPORT_TARGETS))throw Error('Registerets målmapper er endret.');
 for(const cat of categories){const dir=posix.join(account,(data.importTargets||DEFAULT_IMPORT_TARGETS)[cat]);const actual=(await session.list(dir)).filter(e=>/\.xml$/i.test(e.name)).map(e=>e.name).sort();const wanted=Object.keys(expected).filter(k=>k.startsWith(cat+'/')&&/\.xml$/i.test(k)&&expected[k]!==null).map(k=>k.split('/')[1]).sort();if(JSON.stringify(actual)!==JSON.stringify(wanted))throw Error('Registerintegritet: XML-kildene er endret. Oppdater registeret.');}
 const batch=await remoteVerifiedDigests(session,Object.entries(expected).filter(([,digest])=>digest!==null).map(([relative])=>dataPath(account,relative,data)),MAX_PROPERTY_XML_BYTES,account);
 for(const [relative,digest] of Object.entries(expected)){const dest=dataPath(account,relative,data);if(batch?.has(dest)){if(batch.get(dest).sha256!==digest)throw Error('Serverfil endret: '+relative);continue;}const entry=await remoteEntry(session,dest);if(digest===null){if(entry)throw Error('Serverfil endret: '+relative);continue;}if(entry?.type!=='file')throw Error('Serverfil endret: '+relative);const actual=(await remoteVerifiedDigest(session,dest,MAX_PROPERTY_XML_BYTES,account))?.sha256??(typeof session.hashFile==='function'?(await session.hashFile(dest,MAX_PROPERTY_XML_BYTES)).sha256:hash(await remoteBytes(session,dest,temp,MAX_PROPERTY_XML_BYTES,account)));if(actual!==digest)throw Error('Serverfil endret: '+relative);}
}
export function decodePropertyCommitResponse(response){
 if(response&&typeof response==='object'&&!Buffer.isBuffer(response)&&!(response instanceof Uint8Array)){if(Array.isArray(response))throw Error('PHP returnerte ugyldig responsformat.');return response;}
 const raw=Buffer.isBuffer(response)||response instanceof Uint8Array?Buffer.from(response).toString('utf8'):String(response??'');
 const text=raw.replace(/^\uFEFF/,'').trim();
 if(!text)throw Error('PHP returnerte tomt svar. Kontroller at webhotellets eiendomsmotor er oppdatert og at PHP CLI er tilgjengelig.');
 try{const value=JSON.parse(text);if(!value||typeof value!=='object'||Array.isArray(value))throw Error();return value;}catch{throw Error('PHP returnerte ikke gyldig JSON. Kontroller PHP-runtime og feillogg på webhotellet.');}
}
export async function verifyPropertyCommitRuntime(probe){
 let result;try{result=decodePropertyCommitResponse(await probe());}catch(e){throw Error('Publisering stoppet før overføring: '+e.message);}
 // 1.0.75 recognizes the command and rejects an empty transaction ID without a write.
 if(result.ok===true&&result.preparedRegisterCommit===1||result.ok===false&&result.error==='Ugyldig transaksjonsmål.')return;
 const reason=typeof result.error==='string'&&/^(PHP CLI mangler DOM eller XMLReader\.|PHP mangler DOM eller XMLReader\.)$/.test(result.error)?result.error:'Serverens PHP-motor støtter ikke verifisert registertransaksjon. Oppdater nettstedets eiendomsmotor via ordinær nettstedspublisering.';
 throw Error('Publisering stoppet før overføring: '+reason);
}
/** Stage via SFTP, activate exclusively through the existing PHP repository journal.
 * No token bootstrap and no direct-write fallback after an unknown server result. */
export async function commitPreparedPropertyRows(target,data,rows,staging,{cancelled=()=>false,progress}={}){
 const {session,account,web}=target;assertRegisterTarget(target,data);await checkRegisterOwnership(target,data,staging);
 const http=await target.getPropertyCommitHttp?.();if(!http&&typeof session.propertyCommit!=='function')throw Error('Eiendomsendringer krever PHP via autentisert SSH eller eksisterende XML-servertilkobling. Ingen registerfiler er endret.');
 const handler=posix.join(account,'app/properties/cbpm-repository.php');
 const id=randomUUID().replaceAll('-',''),base=posix.join(account,'storage/property'),parent=posix.join(base,'staging'),stage=posix.join(parent,'wset-'+id),uploaded=[];let created=false,known=true;
 const targets=normalizeImportTargets(data.importTargets||DEFAULT_IMPORT_TARGETS),inventory={...data.manifest,'operators.json':data.operatorSha??null,'property-developments.json':data.developmentSha??null};
 const logicalPath=dest=>{if(dest===posix.join(account,'storage/property/operators.json'))return 'operators.json';if(dest===posix.join(account,DEVELOPMENT_PATH))return 'property-developments.json';for(const cat of ['New','Existing','Images']){const dir=posix.join(account,targets[cat]);if(dest.startsWith(dir+'/')){const rel=dest.slice(dir.length+1);if(cat==='Existing'&&rel.startsWith('images/')&&targets.Images===targets.Existing+'/images')continue;if(cat==='Images'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}\/[A-Za-z0-9][A-Za-z0-9_.-]{0,119}\.(?:jpe?g|png|webp|avif)$/i.test(rel))return cat+'/'+rel;if(cat!=='Images'&&(filenameOK(rel)||rel==='wset-listing-status.json'))return cat+'/'+rel;}}throw Error('Ugyldig eiendomssti: '+dest);};
 const prepareDeadline=Date.now()+180000;const checkCancel=()=>{if(cancelled())throw Error('Avbrutt før publisering.');if(Date.now()>=prepareDeadline)throw Error('Tidsbudsjett for klargjøring nådd. Ingen registertransaksjon aktivert.');};
 const report=(phase,done,total)=>{try{progress?.({phase,done,total});}catch{}};
 try{
  const files=[];for(const row of rows){checkCancel();if(row.type==='directory'){row.status='done';continue;}const logical=logicalPath(row.dest),image=logical.startsWith('Images/');if(row.type!=='file')throw Error('Slett boliger fra Eiendomsregister. Direkte filsletting er ikke tillatt.');
   let expected=Object.hasOwn(inventory,logical)?inventory[logical]:null;
   if(image){const parent=await remoteEntry(session,posix.dirname(row.dest));if(parent&&parent.type!=='directory')throw Error('Utrygg bildemappe.');const e=parent?await remoteEntry(session,row.dest):null;if(e){const raw=await remoteBytes(session,row.dest,staging,15*1024*1024,account);expected=hash(raw);if(expected!==row.sourceHash)throw Error('Eksisterende boligbilde har annet innhold.');}}
   if(row.policy==='preserve'&&expected!==null){row.status='skipped';continue;}
   if(Object.hasOwn(row,'expectedHash')&&row.expectedHash!==expected)throw Error('Serverfil endret siden planlegging.');
   const bytes=await readFile(row.source);if(bytes.length!==row.size||hash(bytes)!==row.sourceHash)throw Error('Lokal transaksjonsfil er endret.');
   if(expected===row.sourceHash){row.status='done';row.bytes=row.size;continue;}
   files.push({row,logical,before:expected});
  }
  if(!files.length)return {committed:true,recovery:false};
  if(http?.probe)await verifyPropertyCommitRuntime(()=>http.probe(posix.basename(web)));else if(!http&&session.propertyCommitProbe)await verifyPropertyCommitRuntime(()=>session.propertyCommitProbe(handler,posix.basename(web)));
  for(const dir of [base,parent]){const e=await remoteEntry(session,dir);if(e?.type!=='directory'){if(dir===parent&&!e)await session.mkdir(dir);else throw Error('Privat eiendomsserver mangler.');}}
  await session.mkdir(stage);created=true;
  const writes=[];for(const [i,f] of files.entries()){checkCancel();report('staging',i,files.length);const dest=posix.join(stage,i+'.data');uploaded.push(dest);await session.upload(f.row.source,dest,n=>{f.row.bytes=n;},{private:true});writes.push({path:f.logical,before:f.before,sha256:f.row.sourceHash,size:f.row.size});}
  const manifest={schema:1,id,web:posix.basename(web),targets,inventory,writes},local=join(staging,'property-'+id+'.json');await writeFile(local,JSON.stringify(manifest),{flag:'wx',mode:0o600});const dest=posix.join(stage,'request.json');uploaded.push(dest);await session.upload(local,dest,()=>{},{private:true});
  checkCancel();await checkRegisterOwnership(target,data,staging);report('activation',0,files.length);
  // SSH command is authenticated by the already pinned host key and account.
  // A timeout is an unknown outcome: preserve the stage and never retry blindly.
  known=false;const request={id,web:posix.basename(web)};let result,uncertain;
  try{const response=http?await http(request):await session.propertyCommit(handler,Buffer.from(JSON.stringify(request)));result=decodePropertyCommitResponse(response);}catch(e){uncertain=e;}
  if(result?.ok===false&&typeof result.error==='string'){known=!result.error.startsWith('RECOVERY_REQUIRED:');if(known)throw Error(result.error||'Serveren avviste transaksjonen.');uncertain=Error('Serveren krever gjenoppretting.');}
  if(uncertain||result?.ok!==true||result.committed!==true||result.id!==id){
   // No replay. Reconcile only if the complete proposed inventory and every written file
   // are present in the authoritative register, outside a pending journal/lock.
   try{await assertRegisterReadable(session,account);await checkRegisterOwnership(target,data,staging);
    const after={...data.manifest};for(const f of files)if(f.logical.startsWith('New/')||f.logical.startsWith('Existing/'))after[f.logical]=f.row.sourceHash;
    await verifyFeedInventory(target,data,after,staging);
    for(const {row,logical} of files){const limit=logical.startsWith('Images/')?15*1024*1024:Math.max(MAX_PROPERTY_XML_BYTES,row.size);const actual=await remoteBytes(session,row.dest,staging,limit,account);if(!actual||hash(actual)!==row.sourceHash)throw Error('Sluttkontroll avviker.');}
    for(const [logical,dest] of [['operators.json',posix.join(account,'storage/property/operators.json')],['property-developments.json',posix.join(account,DEVELOPMENT_PATH)]]){const expected=files.find(f=>f.logical===logical)?.row.sourceHash??inventory[logical];const actual=await remoteBytes(session,dest,staging,8*1024*1024,account);if((actual?hash(actual):null)!==expected)throw Error('Metadata avviker.');}
    await assertRegisterReadable(session,account);
   }catch{const error=Error('PHP-transaksjonens resultat er ukjent (ID '+id+'). '+(uncertain?.message||'Bekreftelse avviker.')+' Kontroller serverregisteret før nytt forsøk. Ingen automatisk gjentakelse.');error.code='PROPERTY_COMMIT_UNKNOWN';throw error;}
  }
  known=!uncertain&&result?.ok===true&&result.committed===true&&result.id===id;for(const {row} of files){row.status='done';row.bytes=row.size;row.eta=0;}report('final-verify',files.length,files.length);return {committed:true,recovery:false};
 }catch(e){for(const row of rows)if(!['done','skipped'].includes(row.status)){row.status='failed';row.error=e.message;}throw e;}
 finally{if(created&&known){for(const file of uploaded)await session.unlink(file).catch(()=>{});await session.rmdir(stage).catch(()=>{});}}
}

/** Shared commit boundary for XML and status-file changes. Always verify the
 * full inventory before activation and after writes, under the existing lock.
 * Per-operation checks (identity, permissions, manual overrides) remain required. */
async function commitPropertyInventory(target,data,rows,staging,verify){
 const {session,account,profile,journalDir}=target,expectedAfter={...data.manifest};
 const proposed=new Map();
 for(const row of rows){const relative=Object.keys(expectedAfter).find(k=>dataPath(account,k,data)===row.dest)||categories.flatMap(cat=>[cat+'/'+posix.basename(row.dest)]).find(k=>dataPath(account,k,data)===row.dest);if(!relative||!(/\.xml$/i.test(relative)||relative.endsWith('/wset-listing-status.json')))throw Error('Ugyldig registertransaksjon.');expectedAfter[relative]=row.sourceHash;if(/\.xml$/i.test(relative))proposed.set(relative,await readFile(row.source));}
 await verify();await verifyFeedInventory(target,data,data.manifest,staging);const dir=posix.join(account,'storage/property'),raw=await remoteEntry(session,dir)?await remoteBytes(session,posix.join(dir,'operators.json'),staging,2*1024*1024,account):null;validateProspectiveIds(data,new Set(proposed.keys()),proposed,raw?JSON.parse(raw):{format:2,ids:{},decisions:{}});
 return commitPreparedPropertyRows(target,data,rows,staging);
}

/** Commit only the explicitly approved working files, with fresh remote hash and operator guards. */
export async function publishApprovedFeedFiles(root,target,data,files){
 assertRegisterTarget(target,data);if(!Array.isArray(files)||!files.length)throw Error('Ingen boligfiler å publisere.');
 const {session,account,profile,journalDir}=target,staging=await mkdtemp(join(tmpdir(),'wset-approved-feeds-'));
 try{const operatorPath=posix.join(account,'storage/property/operators.json');
  async function verify(){await checkRegisterOwnership(target,data,staging);const dir=await remoteEntry(session,posix.dirname(operatorPath));if(dir&&dir.type!=='directory')throw Error('Utrygt operatørregister.');const raw=dir?await remoteBytes(session,operatorPath,staging,2*1024*1024,account):null;if((raw?hash(raw):null)!==(data.operatorSha??null))throw Error('Manuelle overstyringer er endret. Oppdater registeret.');}
  await verify();const rows=[],seen=new Set();for(const f of files){const relative=f.relative;if(!relativeXmlOK(relative)||/wset-egne-boliger\.xml$/i.test(relative)||seen.has(relative))throw Error('Ugyldig leverandørfil.');seen.add(relative);
   const expectedHash=data.manifest[relative]??null;if(f.beforeHash!==expectedHash)throw Error('Serverfilen er endret: '+relative);
   const bytes=await readSafeProjectFile(root,'project/property-feeds/'+relative,{maxBytes:MAX_PROPERTY_XML_BYTES});const old=await remoteBytes(session,dataPath(account,relative,data),staging,MAX_PROPERTY_XML_BYTES,account);if((old?hash(old):null)!==expectedHash)throw Error('Serverfilen er endret: '+relative);assertPropertyFeedDelta(old,bytes,{addIds:f.addIds??null,updateIds:f.updateIds??null});const parsed=parsePropertyFeed(bytes.toString('utf8'));if(parsed.rows.some(r=>r.images.some(i=>i.url.startsWith('images/'))))throw Error('XML med lokale bilder krever ordinær boligoverføring.');
   const source=join(staging,randomUUID()+'.xml');await writeFile(source,bytes,{flag:'wx',mode:0o600});rows.push({id:randomUUID(),type:'file',dest:dataPath(account,relative,data),source,size:bytes.length,sourceHash:hash(bytes),expectedHash,private:true,policy:'replace'});
  }
  const result=await commitPropertyInventory(target,data,rows,staging,verify);if(!result.committed||result.recovery)throw Error(rows.find(r=>r.error)?.error||'Boligfilene kunne ikke bekreftes på serveren.');return {published:true,files:rows.length};
 }finally{await rm(staging,{recursive:true,force:true});}
}

/** One authoritative private metadata file; never changes the XML identities. */
export async function writeServerDevelopment(target,data,command,{initial=null,photoFiles=[]}={}){
 assertRegisterTarget(target,data);
 if(!Object.hasOwn(command,'expectedDevelopmentRevision')||command.expectedDevelopmentRevision!==data.developmentSha)throw Error('Prosjektregisteret er endret. Oppdater registeret før lagring.');
 const {session,account,web,profile,journalDir}=target,staging=await mkdtemp(join(tmpdir(),'wset-development-'));
 try{
  await checkRegisterOwnership(target,data,staging);
  const raw=await readDevelopment(session,account,staging);if((raw?hash(raw):null)!==data.developmentSha)throw Error('Prosjektregisteret er endret.');
  const base=raw?validateDevelopment(JSON.parse(raw)):initial?validateDevelopment(initial):emptyDevelopment();
  const next=command.operation==='initialize'?base:changeDevelopment({propertyDevelopments:base},data.records,command,{newPhotos:photoFiles.map(p=>p.path)}).propertyDevelopments;
  if(command.operation==='initialize'&&(raw||!initial))throw Error('Prosjektregisteret finnes allerede eller lokale data mangler.');
  validateDevelopment(next);const bytes=Buffer.from(JSON.stringify(next,null,2)+'\n');if(bytes.length>MAX_DEVELOPMENT_BYTES)throw Error('Prosjektregisteret overskrider sikker filstørrelse.');
  const dest=posix.join(account,DEVELOPMENT_PATH),source=join(staging,'property-developments.json');await writeFile(source,bytes,{flag:'wx',mode:0o600});
  const row={id:randomUUID(),type:'file',dest,source,size:bytes.length,sourceHash:hash(bytes),expectedHash:data.developmentSha,private:true,policy:'replace'};
  const rows=[],dirs=new Set(),allowed=new Set(next.groups.flatMap(g=>(g.ownedPhotos||[]).filter(path=>isDevelopmentPhoto(g.key,path))));
  if(command.operation!=='addPhotos'&&command.operation!=='initialize'&&photoFiles.length)throw Error('Ugyldig bildeoperasjon.');
  if(command.operation==='initialize'&&[...allowed].some(path=>!photoFiles.some(p=>p.path===path)))throw Error('Lokale prosjektbilder mangler ved overføring.');
  for(const [i,photo] of photoFiles.entries()){
   if(!allowed.has(photo.path)||!Buffer.isBuffer(photo.bytes)||photo.bytes.length<12||photo.bytes.length>15*1024*1024||photo.bytes.toString('ascii',0,4)!=='RIFF'||photo.bytes.toString('ascii',8,12)!=='WEBP')throw Error('Ugyldig prosjektbilde.');
   const imageDest=dataPath(account,'Existing/'+photo.path,data),dir=posix.dirname(imageDest);if(!dirs.has(dir)){dirs.add(dir);rows.push({id:randomUUID(),type:'directory',dest:dir,private:true,policy:'preserve'});}
   const local=join(staging,'photo-'+i+'.webp');await writeFile(local,photo.bytes,{flag:'wx',mode:0o600});rows.push({id:randomUUID(),type:'file',dest:imageDest,source:local,size:photo.bytes.length,sourceHash:hash(photo.bytes),private:true,policy:'immutable'});
  }
  rows.push(row);
  const result=await commitPreparedPropertyRows(target,data,rows,staging);
  if(!result.committed||result.recovery)throw Error(row.error||'Prosjektregisteret kunne ikke lagres.');return {ok:true,developmentSha:hash(bytes)};
 }finally{await rm(staging,{recursive:true,force:true});}
}

/** Logical deletion: retain supplier identity and original XML; use the existing private operator transaction. */
export function mergeServerArchive(raw,items){
 const doc=raw?JSON.parse(raw.toString('utf8')):{format:2,nextId:1,ids:{},decisions:{}};
 validateOperatorRegister(doc);if(!Number.isSafeInteger(doc.nextId)||doc.nextId<1)throw Error('Ugyldig operatørregister.');
 doc.decisions={...doc.decisions};const seen=new Set();
 for(const input of items){const key=input.source+':'+input.id,old=doc.decisions[key]||{};if(seen.has(key)||hash(Buffer.from(JSON.stringify(old)))!==input.expectedOperatorRevision)throw Error('Boligen er endret. Oppdater registeret.');seen.add(key);doc.decisions[key]={...old,status:'archived',updatedAt:new Date().toISOString()};}
 const bytes=Buffer.from(JSON.stringify(doc,null,2)+'\n');if(bytes.length>2*1024*1024)throw Error('Operatørregister er fullt.');return bytes;
}
export async function writeServerArchive(target,data,items){
 const {session,account,profile,journalDir}=target;assertRegisterTarget(target,data);
 if(!Array.isArray(items)||!items.length||items.length>200)throw Error('Velg 1–200 boliger.');
 const records=items.map(input=>{const r=data.records.find(x=>x.identity.sourceCode===input.source&&x.identity.externalId===input.id);if(!r||r.listing.publicationStatus==='archived'||r.xmlSha256!==input.expectedXmlSha||r.operatorRevision!==input.expectedOperatorRevision)throw Error('Boligen er endret. Oppdater registeret.');return r;});
 const staging=await mkdtemp(join(tmpdir(),'wset-archive-'));try{
 await checkRegisterOwnership(target,data,staging);const dir=posix.join(account,'storage/property'),dest=posix.join(dir,'operators.json');
 if((await remoteEntry(session,dir))?.type!=='directory')throw Error('Installer privat eiendomsserver før sletting.');
 const raw=await remoteBytes(session,dest,staging,2*1024*1024,account),expectedHash=data.operatorSha;if((raw?hash(raw):null)!==expectedHash)throw Error('Operatørregister er endret.');
 const bytes=mergeServerArchive(raw,items),source=join(staging,'operators.json');await writeFile(source,bytes,{flag:'wx',mode:0o600});
 const row={id:randomUUID(),type:'file',dest,source,size:bytes.length,sourceHash:hash(bytes),expectedHash,private:true,policy:'replace'};
 const result=await commitPreparedPropertyRows(target,data,[row],staging);
 if(!result.committed||result.recovery)throw Error(row.error||'Boligene kunne ikke slettes.');return {ok:true,count:records.length};
 }finally{await rm(staging,{recursive:true,force:true});}
}
