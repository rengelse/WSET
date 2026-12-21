/** Whole-publication staging, checked activation and compensating rollback. Not an atomic webroot switch. */
import {normalizeImportTargets,DEFAULT_IMPORT_TARGETS,IMPORT_TARGET_FILE} from './import-storage-layout.mjs';
import {reportProgress} from './deployment-progress.mjs';
import {approvedAnalyticsFile} from './analytics-publication.mjs';
import * as fs from 'node:fs/promises';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
const p=path.posix, hash=b=>createHash('sha256').update(b).digest('hex');
const lockName='.wset-transfer-publication-lock';
const manifestName='.wset-publication-ownership.json';
const MAX=128*1024*1024;
export async function remoteEntry(s,dest){return s.lstat?await s.lstat(dest):(await s.list(p.dirname(dest))).find(e=>e.name===p.basename(dest));}
export async function assertAccount(s,account,{list=true}={}){
 if(s.lstat&&s.realpath){const actual=await s.realpath(account);if(p.normalize(actual)!==account||(await s.lstat(account))?.type!=='directory')throw Error('Kontomappen er ikke en vanlig, kanonisk mappe: '+account);}
 else if(account!=='/'){for(let dir=account;dir!=='/';dir=p.dirname(dir)){if((await remoteEntry(s,dir))?.type!=='directory')throw Error('Utrygg eller manglende kontomappe: '+dir);}}
 // The account itself must be listable; its parents need not be for SFTP.
 if(list)await s.list(account);
}
async function safeParents(s,dest,account='/'){
 if(!dest.startsWith(account==='/'?'/':account+'/'))throw Error('Serversti utenfor kontomappen: '+dest);
 await assertAccount(s,account,{list:false});
 const parents=[];for(let dir=p.dirname(dest);dir!==account;dir=p.dirname(dir))parents.unshift(dir);
 for(const dir of parents)if((await remoteEntry(s,dir))?.type!=='directory')throw Error('Utrygg eller manglende servermappe: '+dir);
}
export async function remoteBytes(s,dest,local,limit=MAX,account='/'){await safeParents(s,dest,account);const e=await remoteEntry(s,dest);if(!e)return null;if(e.type!=='file'||!Number.isSafeInteger(e.size)||e.size<0||e.size>limit)throw Error('Ugyldig serverfil: '+dest);if(typeof s.readBounded==='function'){const b=await s.readBounded(dest,limit);if(!Buffer.isBuffer(b)||b.length!==e.size)throw Error('Størrelseskontroll av serverfil feilet: '+dest);return b;}const tmp=path.join(local,randomUUID()+'.read');try{await s.download(dest,tmp,()=>{});const b=await fs.readFile(tmp);if(b.length!==e.size)throw Error('Størrelseskontroll av serverfil feilet: '+dest);return b;}finally{await fs.rm(tmp,{force:true});}}
/** Server-side SHA-256 is optional; it is never a timestamp shortcut. */
export async function remoteVerifiedDigest(s,dest,limit,account){
 if(typeof s.hashFileOnServer!=='function')return null;
 await safeParents(s,dest,account);const before=await remoteEntry(s,dest);
 if(!before||before.type!=='file'||!Number.isSafeInteger(before.size)||before.size<0||before.size>limit)throw Error('Ugyldig serverfil: '+dest);
 const sha256=await s.hashFileOnServer(dest);if(sha256===null)return null;
 if(!/^[a-f0-9]{64}$/.test(sha256))throw Error('Ugyldig SHA-256 fra server.');
 const after=await remoteEntry(s,dest);if(after?.type!=='file'||after.size!==before.size||after.modified!==before.modified)throw Error('Serverfil endret under kontroll: '+dest);
 return {sha256,size:before.size};
}
// Bounded parallel read-only metadata calls. Wait for all started calls even on
// failure, so the transport lease cannot escape while an SFTP read is active.
async function parallelMetadata(items,fn){const out=[];for(let i=0;i<items.length;i+=4){const settled=await Promise.allSettled(items.slice(i,i+4).map(fn));const failure=settled.find(x=>x.status==='rejected');if(failure)throw failure.reason;out.push(...settled.map(x=>x.value));}return out;}
/** Batch the same verified server digest contract. Return null only for unsupported
 * transport, never for a partial or malformed inventory. */
export async function remoteVerifiedDigests(s,paths,limit,account){
 if(typeof s.hashFilesOnServer!=='function'||!paths.length)return null;
 if(new Set(paths).size!==paths.length)throw Error('Duplisert serverfil i inventar.');
 const parents=new Map(paths.map(dest=>[p.dirname(dest),dest]));
 for(const dest of parents.values())await safeParents(s,dest,account);
 const before=new Map(await parallelMetadata(paths,async dest=>{if(!dest.startsWith(account==='/'?'/':account+'/')||p.normalize(dest)!==dest)throw Error('Ugyldig serversti.');const e=await remoteEntry(s,dest);if(e?.type!=='file'||!Number.isSafeInteger(e.size)||e.size<0||e.size>limit)throw Error('Ugyldig serverfil: '+dest);return [dest,e];}));
 const hashes=await s.hashFilesOnServer(paths);if(hashes===null)return null;
 if(!hashes||typeof hashes!=='object'||Object.keys(hashes).length!==paths.length||paths.some(dest=>!Object.hasOwn(hashes,dest)||!/^[a-f0-9]{64}$/.test(hashes[dest])))throw Error('Ugyldig SHA-256-inventar fra server.');
 for(const dest of parents.values())await safeParents(s,dest,account);
 return new Map(await parallelMetadata(paths,async dest=>{const prev=before.get(dest),after=await remoteEntry(s,dest);if(after?.type!=='file'||after.size!==prev.size||after.modified!==prev.modified)throw Error('Serverfil endret under kontroll: '+dest);return [dest,{sha256:hashes[dest],size:prev.size}];}));
}
export async function readPublicationImportTargets(s,account,local){
 for(const part of ['storage','storage/property']){const e=await remoteEntry(s,p.join(account,part));if(!e)return {...DEFAULT_IMPORT_TARGETS};if(e.type!=='directory')throw Error('Utrygg målmappekonfigurasjon.');}
 const raw=await remoteBytes(s,p.join(account,IMPORT_TARGET_FILE),local,65536,account);return normalizeImportTargets(raw?JSON.parse(raw):undefined);
}
export function managedFeedCode(dest,account,targets=DEFAULT_IMPORT_TARGETS){
 for(const category of ['New','Existing']){const folder=p.join(account,targets[category]);if(p.dirname(dest)!==folder)continue;const match=p.basename(dest).match(/^(url-[a-f0-9]{24})\.xml$/i);if(match)return match[1].toLowerCase();}return null;
}
function ownedPath(name){return typeof name==='string'&&name.length<1000&&!name.includes('\\')&&name.split('/').every(x=>x&&x!=='.'&&x!=='..'&&!/[\x00-\x1f\x7f]/.test(x))&&/^(web|app|vendor)\//.test(name);}
export function validatePublicationOwnership(raw,{owner,web}){
 let doc;try{doc=JSON.parse(raw);}catch{throw Error('Ugyldig WSET-eierskapsmanifest.');}
 if(doc?.schema!==1||doc.owner!==owner||doc.web!==web||!doc.files||typeof doc.files!=='object'||Array.isArray(doc.files)||Object.keys(doc.files).length>30000)throw Error('Serverens WSET-eierskapsmanifest tilhører et annet prosjekt eller webrot: '+web+'.');
 for(const [key,digest] of Object.entries(doc.files))if(!ownedPath(key)||typeof digest!=='string'||!/^[a-f0-9]{64}$/.test(digest))throw Error('Ugyldig WSET-eierskapsmanifest.');
 return doc;
}
export async function readPublicationOwnership(s,target,owner,local,{required=false}={}){
 const dest=p.join(target.account,manifestName),raw=await remoteBytes(s,dest,local,4*1024*1024,target.account);
 if(!raw){if(required)throw Error('Eierskapsmanifest mangler på '+dest+'. Kontroller serverprofilens kontomappe og webrot ('+target.web+'). Hvis dette er riktig mål, må nettstedet først publiseres med WSETs ordinære serverpublisering.');return {raw:null,doc:null};}
 return {raw,doc:validatePublicationOwnership(raw,{owner,web:target.web})};
}
function keyFor(plan,dest){if(dest.startsWith(plan.web+'/'))return 'web/'+dest.slice(plan.web.length+1);const relative=p.relative(plan.account,dest);return /^(app|vendor)\//.test(relative)?relative:null;}
function destFor(plan,key){return key.startsWith('web/')?p.join(plan.web,key.slice(4)):p.join(plan.account,key);}
/** Only delete exact, unchanged files from a previous successful WSET publication of this project. */
export async function ownershipPlan(s,plan,owner,local){
 if(!['website','analytics'].includes(plan.kind))return plan;
 const target=p.join(plan.account,manifestName), {raw:prior,doc}=await readPublicationOwnership(s,plan,owner,local),previous=doc||{files:{}};
 const standalone=plan.kind==='analytics',files=Object.create(null),rows=plan.rows.map(r=>({...r}));
 if(standalone&&!plan.central){
  const centralConflict=()=>{throw Error('Serveren bruker sentralt samtykke. Endring av samtykkemodus krever samlet nettstedspublisering.');};
  if(Object.hasOwn(previous.files,'web/assets/analytics/consent-bridge.js'))centralConflict();
  // Also recognize a previously uploaded central runtime without an ownership
  // manifest (manual ZIP installation). Never weaken a live central policy.
  for(const marker of ['assets/wset-consent-provider.json','assets/analytics/consent-bridge.js']){
   const dest=p.join(plan.web,marker);let exists=true;
   for(const dir of [plan.web,...(marker.startsWith('assets/analytics/')?[p.join(plan.web,'assets'),p.join(plan.web,'assets/analytics')]:[p.join(plan.web,'assets')])]){const e=await remoteEntry(s,dir);if(!e){exists=false;break;}if(e.type!=='directory')throw Error('Utrygg Analytics-mappe: '+dir);}
   if(exists&&await remoteEntry(s,dest))centralConflict();
  }
 }
 for(const [key,digest] of Object.entries(previous.files)){if(!ownedPath(key)||typeof digest!=='string'||!/^[a-f0-9]{64}$/.test(digest))throw Error('Ugyldig WSET-eierskapsmanifest.');if(standalone)files[key]=digest;}
 if(standalone){for(const row of rows){const key=keyFor(plan,row.dest);if(!key)continue;
  const isPublic=key.startsWith('web/'),name=isPublic?key.slice(4):key;
  if(!(isPublic?/^(api|assets)\/analytics\//:/^app\/analytics\//).test(name))throw Error('Ugyldig Analytics-installasjonssti.');
  // Parent directories can be absent on first install. Never follow links.
  let exists=true;const parents=[];for(let dir=p.dirname(row.dest);dir!==plan.account;dir=p.dirname(dir)){if(dir==='/'||!dir.startsWith(plan.account==='/'?'/':plan.account+'/'))throw Error('Ugyldig Analytics-installasjonssti.');parents.unshift(dir);}
  for(const dir of parents){const e=await remoteEntry(s,dir);if(!e){exists=false;break;}if(e.type!=='directory')throw Error('Utrygg Analytics-mappe: '+dir);}
  const old=exists?await remoteBytes(s,row.dest,local,MAX,plan.account):null,digest=old?hash(old):null;
  if(old&&!approvedAnalyticsFile(isPublic?'public':'private',name,digest))throw Error('Analytics: ukjent eller endret serverfil: '+name+'. Ingen filer er endret.');
  row.expectedHash=digest;
 }}
 for(const row of rows){if(row.type!=='file'||row.policy!=='replace')continue;const key=keyFor(plan,row.dest);if(key){if(!ownedPath(key))throw Error('Ugyldig eierskapssti.');files[key]=hash(row.bytes);}}
 for(const [key,digest] of Object.entries(previous.files)){if(!ownedPath(key)||typeof digest!=='string'||!/^[a-f0-9]{64}$/.test(digest))throw Error('Ugyldig WSET-eierskapsmanifest.');if(standalone||Object.hasOwn(files,key)||key==='app/properties/property-developments.json'||key==='web/api/property-v2/index.php'||/^(?:app|storage)\/property-service(?:\/|$)/i.test(key))continue;const dest=destFor(plan,key);rows.push({dest,type:'delete',policy:'manifest-owned',expectedHash:digest,bytes:Buffer.alloc(0),private:!key.startsWith('web/'),phase:7});}
 // Preserve independent module receipts through unrelated Analytics operations.
 const receipts=previous.moduleDeployments??{};if(!receipts||typeof receipts!=='object'||Array.isArray(receipts)||Object.keys(receipts).length>60)throw Error('Ugyldig modulversjonsregister.');
 const retained=Object.create(null);const versionParts=v=>typeof v==='string'&&/^\d+\.\d+\.\d+$/.test(v)?v.split('.').map(BigInt):null;
 for(const [id,rec] of Object.entries(receipts)){
  if(!/^[a-z][a-z0-9-]{2,60}$/.test(id)||!rec||!versionParts(rec.version)||!/^[a-f0-9]{64}$/.test(rec.checksum)||!rec.files||typeof rec.files!=='object'||Array.isArray(rec.files)||Object.keys(rec.files).length>500)throw Error('Ugyldig modulversjonsregister.');
  for(const [key,digest] of Object.entries(rec.files))if(!ownedPath(key)||previous.files[key]!==digest)throw Error('Modulens filregister avviker.');
  if(standalone){retained[id]=rec;continue;}
  const next=plan.moduleRefs?.find(r=>r.id===id);
  if(next){const a=versionParts(next.version),b=versionParts(rec.version);if(!a)throw Error('Kan ikke fastslå versjonsrekkefølge for '+id);const diff=a.findIndex((x,i)=>x!==b[i]);if(diff>=0&&a[diff]<b[diff])throw Error('Publisering vil nedgradere '+id+' fra '+rec.version+' til '+next.version+'. Velg riktig modulversjon først.');if(diff<0&&next.checksum!==rec.checksum)throw Error('Modulpakken har samme versjon, men annen kontrollsum: '+id);
   // Fresh, validated WSET exports may legitimately regenerate host adapters
   // (for example Analytics consent changes) for the same signed release.
   if(!/^[a-f0-9]{64}$/.test(next.checksum))throw Error('Ugyldig modulreferanse: '+id);
   retained[id]={version:next.version,checksum:next.checksum,files:Object.fromEntries(Object.keys(rec.files).filter(k=>Object.hasOwn(files,k)).map(k=>[k,files[k]]))};continue;}
  else if(Array.isArray(plan.moduleRefs)){// Explicit, freshly generated inactive module selection may remove its integration.
   if(Object.keys(rec.files).every(k=>!Object.hasOwn(files,k)))continue;
   throw Error('Publiseringspakken mangler verifisert modulreferanse: '+id);
  }
  if(Object.entries(rec.files).some(([key,digest])=>files[key]!==digest))throw Error('Publisering vil overskrive separat installert modul '+id+'. Generer med riktig modulversjon først.');retained[id]=rec;
 }
 const bytes=Buffer.from(JSON.stringify({schema:1,owner,web:plan.web,files,...(Object.keys(retained).length?{moduleDeployments:retained}:{})},null,2)+'\n');if(bytes.length>4*1024*1024)throw Error('Eierskapsmanifestet er for stort.');
 rows.push({dest:target,type:'file',policy:'replace',expectedHash:prior?hash(prior):null,bytes,private:true,phase:8});return {...plan,rows};
}
/** Merge a selective furniture upload with existing server catalogue BEFORE transaction.
 * Only v2 catalogues are accepted. Unselected packages remain in the index;
 * optimistic SHA-256 prevents concurrent overwrites.
 */
export async function mergeFurniturePublication(s,plan,local){
 if(plan.kind!=='Furniture')return plan;
 const target=p.join(plan.account,plan.importTargets?.Furniture||'storage/imports/Interior/Furniture','wset-furniture-catalog.json');
 const item=plan.rows.find(row=>row.dest===target&&row.type==='file');
 if(!item)throw Error('Møbelindeksen mangler i overføringen.');
 // On first publication Furniture/ may not exist yet. Traverse from the
 // canonical account root without following links; absence means no index.
 let canRead=true;
 const parents=[];for(let dir=p.dirname(target);dir!==plan.account;dir=p.dirname(dir))parents.unshift(dir);
 for(const dir of parents){const stat=canRead?await remoteEntry(s,dir):null;if(stat&&stat.type!=='directory')throw Error('Utrygg servermappe: '+dir);if(!stat)canRead=false;}
 const previousNew=canRead?await remoteBytes(s,target,local,4*1024*1024,plan.account):null;
 const previous=previousNew;
 let existing={format:'wset-furniture-catalog-v2',version:2,packages:[],suppliers:[]};
 if(previous){
  try{existing=JSON.parse(previous);}catch{throw Error('Serverens møbelkatalog er ugyldig JSON. Ingen filer er endret.');}
  if(existing?.format!=='wset-furniture-catalog-v2'||!Array.isArray(existing.packages)||!Array.isArray(existing.suppliers)||existing.packages.length>5000)throw Error('Serverens møbelkatalog har ukjent format. Ingen filer er endret.');
 }
 const incoming=JSON.parse(item.bytes.toString('utf8'));
 if(incoming.format!=='wset-furniture-catalog-v2'||!Array.isArray(incoming.packages)||!Array.isArray(incoming.suppliers))throw Error('Ugyldig ny møbelkatalog.');
 const id=/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$/,slug=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
 const validate=x=>{
  if(!x||!id.test(x.id||'')||!slug.test(x.slug||'')||x.file!==`packages/${x.id}/package.json`)throw Error('Ugyldig pakke i møbelkatalogen.');
  return {id:x.id,slug:x.slug,file:x.file};
 };
 const rows=new Map();const usedSlugs=new Map();
 const put=(entry,replace)=>{const original=rows.get(entry.id);if(original&&!replace)throw Error('Duplisert pakke-ID i møbelkatalogen.');rows.set(entry.id,entry);};
 for(const x of existing.packages)put(validate(x),false);
 for(const x of incoming.packages)put(validate(x),true);
 for(const x of rows.values()){
  const prior=usedSlugs.get(x.slug);if(prior&&prior!==x.id)throw Error('To møbelpakker bruker samme nettadresse: '+x.slug);
  usedSlugs.set(x.slug,x.id);
 }
 const suppliers=new Map();
 for(const x of [...existing.suppliers,...incoming.suppliers]){
  if(!x||!id.test(x.id||''))throw Error('Ugyldig leverandør-ID i møbelkatalogen.');
  suppliers.set(x.id,x);
 }
 const merged={format:'wset-furniture-catalog-v2',version:2,suppliers:[...suppliers.values()],packages:[...rows.values()]};
 item.bytes=Buffer.from(JSON.stringify(merged,null,2)+'\n');
 item.expectedHash=previousNew?hash(previousNew):null;
 return plan;
}
export async function runPublicationTransaction({session:s,account,rows,staging,journalDir,cancelled,profile,clock=Date.now,beforeCommit=null,beforeActivate=null,progress,importTargets=null}){
 const lock=p.join(account,lockName), id=randomUUID(), journal=path.join(journalDir,id+'.json');
 const actions=[],dirs=[],temps=new Set();let acquired=false,lockAttempted=false,commit=false,recovery=false;
 const save=async(committed=commit)=>{await fs.mkdir(journalDir,{recursive:true});const tmp=journal+'.tmp';const handle=await fs.open(tmp,'w',0o600);try{await handle.writeFile(JSON.stringify({schema:1,id,account,lock,profile,commit:committed,actions,dirs},null,2));await handle.sync();}finally{await handle.close();}await fs.rename(tmp,journal);};
 const abort=()=>{if(cancelled())throw Error('Avbrutt.');};
 const read=dest=>remoteBytes(s,dest,staging,MAX,account);
 const digest=async dest=>{
  if(typeof s.hashFile!=='function'){const b=await read(dest);return b===null?null:hash(b);}
  await safeParents(s,dest,account);const e=await remoteEntry(s,dest);if(!e)return null;
  if(e.type!=='file'||!Number.isSafeInteger(e.size)||e.size<0||e.size>MAX)throw Error('Ugyldig serverfil: '+dest);
  let actual=null;if(typeof s.hashFileOnServer==='function'){const remote=await s.hashFileOnServer(dest);if(remote!==null){const after=await remoteEntry(s,dest);if(after?.type!=='file'||after.size!==e.size||after.modified!==e.modified)throw Error('Serverfil endret under kontroll: '+dest);actual={sha256:remote,size:e.size};}}actual??=await s.hashFile(dest,e.size);if(actual.size!==e.size||!/^[a-f0-9]{64}$/.test(actual.sha256))throw Error('SHA-256-kontroll av serverfil feilet: '+dest);return actual.sha256;
 };
 const remove=async dest=>{if(await remoteEntry(s,dest))await s.unlink(dest);};
 let current=null,uploadedBytes=0;const notify=(stage,fields={})=>reportProgress(progress,stage,{...fields,uploadedBytes});
 try{
  await safeParents(s,lock,account);const lockDeadline=Date.now()+1000;let entry=await remoteEntry(s,lock);while(entry?.type==='directory'&&Date.now()<lockDeadline){abort();await new Promise(resolve=>setTimeout(resolve,50));entry=await remoteEntry(s,lock);}if(entry)throw Error("Tidligere publisering pågår eller krever gjenoppretting: "+lock);await save();lockAttempted=true;await s.mkdir(lock);acquired=true;await save();
  const privateStore=p.join(account,'storage/property'),storage=await remoteEntry(s,p.join(account,'storage'));if(storage&&storage.type!=='directory')throw Error('Utrygt privat serverområde.');if(storage){const entry=await remoteEntry(s,privateStore);if(entry&&entry.type!=='directory')throw Error('Utrygt privat eiendomsregister.');if(entry&&await remoteEntry(s,p.join(privateStore,'.publication-recovery.json')))throw Error('Eiendomsregisteret krever gjenoppretting før ny publisering.');}
  let activeTargets=null;let prepared=0;notify('staging',{done:0,total:rows.length});for(const row of rows){notify('staging',{done:prepared++,total:rows.length});current=row;abort();row.status='running';await safeParents(s,row.dest,account);
   const existing=await remoteEntry(s,row.dest);
   // Both this transaction and the PHP archive use the account publication lock.
   // Never transfer an active server source using an older/local XML snapshot.
   // Resolve only prospective managed XML writes. Use the server map under the
   // shared lock; also protect the new map during a configuration transition.
   if(/^url-[a-f0-9]{24}\.xml$/i.test(p.basename(row.dest))&&row.dest.startsWith(p.join(account,'storage/imports')+'/')&&!(row.policy==='preserve'&&existing)){
    activeTargets??=await readPublicationImportTargets(s,account,staging);
    const code=managedFeedCode(row.dest,account,activeTargets)||managedFeedCode(row.dest,account,importTargets||activeTargets);
    if(code){const file=p.join(account,'storage/property/url-feeds.json'),dir=await remoteEntry(s,p.dirname(file));if(dir&&dir.type!=='directory')throw Error('Ugyldig serverregister for XML-kilder.');const raw=dir?await read(file):null;if(raw){let registry;try{if(raw.length>2*1024*1024)throw Error();registry=JSON.parse(raw.toString('utf8'));if(!registry||typeof registry!=='object'||Array.isArray(registry))throw Error();}catch{throw Error('Serverregister for XML-kilder kunne ikke leses.');}if(registry[code]?.mode==='server'||registry[code]?.enabled===true)throw Error('Serverstyrt XML kan ikke overskrives. Bruk Innstillinger → XML & eiendomsfeeder.');}}
   }
   if(row.type==='directory'){if(existing&&existing.type!=='directory')throw Error('Destinasjonen er ikke en mappe.');if(!existing){await s.mkdir(row.dest);dirs.push(row.dest);await save();}row.status='done';continue;}
   if(existing&&existing.type!=='file')throw Error('Serverfil er ikke en vanlig fil: '+row.dest);
   if(row.policy==='preserve'&&existing){row.status='skipped';row.error='Eksisterende serverfil beholdt.';continue;}
   // A content read is necessary only for own-feed marker inspection or a
   // byte-for-byte backup of an atomic configuration replacement.
   const needsBytes=row.policy==='owned'||row.atomicReplace===true;
   const old=existing&&needsBytes?await read(row.dest):null, before=existing?(needsBytes?(old===null?null:hash(old)):await digest(row.dest)):null;
   if(existing&&before===null)throw Error('Serverfil forsvant under kontroll: '+row.dest);
   if(row.policy==='owned'&&old!==null&&!old.toString('utf8').includes('<!-- WSET managed own-property feed v1 -->'))throw Error('Serverens XML er ikke identifisert som WSET-generert.');
   if(row.policy==='manifest-owned'&&before===null){row.status='done';continue;}
   if(Object.hasOwn(row,'expectedHash')&&before!==row.expectedHash)throw Error('Serverfil er endret siden forrige publisering eller planlegging: '+row.dest);
   let after=null,stage=null;
   if(row.type==='file'){
    const bytes=await fs.readFile(row.source);if(bytes.length!==row.size||hash(bytes)!==row.sourceHash)throw Error('Lokal publiseringsfil er endret.');after=hash(bytes);
    if(row.policy==='immutable'&&existing){if(before!==after)throw Error('Eksisterende boligbilde har annet innhold: '+row.dest);row.status='skipped';row.error='Identisk boligbilde beholdt.';continue;}
    // Compare verified local and remote bytes before staging any upload.
    if(before===after){row.status='done';row.bytes=row.size;continue;}
    stage=p.join(lock,row.id+'.new');temps.add(stage);const start=clock();let transferred=0,lastReport=-Infinity;await s.upload(row.source,stage,n=>{row.bytes=Math.min(row.size,n);const next=Math.max(transferred,Math.max(0,row.bytes));uploadedBytes+=next-transferred;transferred=next;if(clock()-lastReport>=100){lastReport=clock();notify('staging',{done:prepared-1,total:rows.length});}const secs=(clock()-start)/1000;row.speed=secs>0?row.bytes/secs:0;},{private:row.private,...(row.contactSecret?{contactSecret:true}:{})});if(transferred<row.size)uploadedBytes+=row.size-transferred;notify('staging',{done:prepared-1,total:rows.length});if(await digest(stage)!==after)throw Error('SHA-256-kontroll av overført fil feilet: '+row.dest);
   }
   if(before===after){row.status='done';row.bytes=row.size;continue;}
   const backup=p.join(lock,row.id+'.old'),atomicReplace=row.atomicReplace===true;
   if(atomicReplace){
    if(before===null||after===null||typeof s.replace!=='function'||row.private!==true)throw Error('Serveren støtter ikke sikker, atomisk konfigurasjonserstatning.');
    const source=path.join(staging,row.id+'.old');await fs.writeFile(source,old,{flag:'wx',mode:0o600});temps.add(backup);await s.upload(source,backup,()=>{},{private:true});if(await digest(backup)!==before)throw Error('Sikkerhetskopi av serverfil avviker: '+row.dest);
   }
   actions.push({dest:row.dest,before,after,stage,backup,rowId:row.id,state:'prepared',...(atomicReplace?{atomicReplace:true}:{})});await save();row.status='waiting';
  }
  // All new bytes are present and verified before the first existing file is moved.
  notify('staging',{done:rows.length,total:rows.length});if(beforeActivate){notify('recheck');await beforeActivate();}abort();
  let activated=0;notify('activation',{done:0,total:actions.length});for(const a of actions){current=rows.find(r=>r.id===a.rowId);abort();current.status='running';await safeParents(s,a.dest,account);if(await digest(a.dest)!==a.before)throw Error('Serverfil endret under publisering: '+a.dest);a.state='activating';await save();
   if(a.atomicReplace){if(await digest(a.backup)!==a.before)throw Error('Sikkerhetskopi av serverfil avviker: '+a.dest);await s.replace(a.stage,a.dest);}
   else{if(a.before!==null){await s.rename(a.dest,a.backup);if(await digest(a.backup)!==a.before)throw Error('Sikkerhetskopi av serverfil avviker: '+a.dest);}if(a.after!==null)await s.rename(a.stage,a.dest);}
   if(await digest(a.dest)!==a.after)throw Error('Integritetskontroll etter aktivering feilet: '+a.dest);
   a.state='activated';await save();current.status='done';current.bytes=current.size;current.eta=0;notify('activation',{done:++activated,total:actions.length});
  }
  abort();notify('final-verify');if(beforeCommit)await beforeCommit();abort();await save(true);commit=true;
 }catch(error){
  if(current){current.status=cancelled()?'cancelled':'failed';current.error=String(error.message||error);}
  if(lockAttempted&&s.isOpen?.()===false){recovery=true;}
  if(acquired&&!commit&&!recovery){const rollbackActions=[...actions].reverse().filter(a=>['activating','activated'].includes(a.state));let rolledBack=0;notify('rollback',{done:0,total:rollbackActions.length});for(const a of rollbackActions){try{await safeParents(s,a.dest,account);const live=await digest(a.dest),backup=await digest(a.backup);if(a.atomicReplace){if(live===a.before&&(backup===a.before||backup===null)){/* original still active */}else if(live===a.after&&backup===a.before){await s.replace(a.backup,a.dest);}else throw Error('Serverfil endret av annen prosess.');}else if(live===a.before&&backup===null){/* rename never occurred */}else if(backup===a.before&&a.before!==null&&(live===a.after||live===null)){if(live!==null)await s.unlink(a.dest);await s.rename(a.backup,a.dest);}else if(a.before===null&&backup===null&&(live===a.after||live===null)){if(live!==null)await s.unlink(a.dest);}else throw Error('Serverfil endret av annen prosess.');if(await digest(a.dest)!==a.before)throw Error('Rollback-kontroll feilet.');a.state='rolled-back';await save();const r=rows.find(r=>r.id===a.rowId);if(r!==current){r.status='failed';r.error='Tilbakeført etter avbrutt publisering.';}notify('rollback',{done:++rolledBack,total:rollbackActions.length});}catch{recovery=true;}}
   if(!recovery)for(const dir of [...dirs].reverse()){try{await s.rmdir(dir);}catch{/* only empty created folders may be removed; never delete foreign content */}}
  }
  for(const row of rows)if(['waiting','running'].includes(row.status)){row.status=cancelled()?'cancelled':'skipped';row.error='Publiseringen stoppet etter en feil. Start en ny publisering etter kontroll.';}
  if(!current&&rows.length){rows[0].status='failed';rows[0].error=String(error.message||error);}
 }finally{
  if(lockAttempted&&!acquired&&!recovery)await fs.rm(journal,{force:true});
  if(acquired&&!recovery){notify('cleanup');try{for(const a of actions)await remove(a.backup);for(const temp of temps)await remove(temp);await s.rmdir(lock);await fs.rm(journal,{force:true});}catch(error){recovery=true;const row=current||rows[0];if(row)row.error=[row.error,String(error.message||error)].filter(Boolean).join(' · ');}}
  if(recovery){const row=current||rows[0];row.status='failed';row.error=(row.error?row.error+' · ':'')+'MANUELL GJENOPPRETTING KREVES. Serverlås/backup: '+lock+' · lokal journal: '+journal;}
 }
 return {committed:commit,recovery,journal:recovery?journal:null};
}
