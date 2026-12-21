import {historicalPropertyFields,activeProjectModel} from './historical-property-data.mjs';
import {normalizeImportTargets} from './import-storage-layout.mjs';
/** WSET editable project ZIP – independent of website deployment archives.
 * This module never runs code found in an imported archive. Import only
 * creates a private local project copy and validates its declared format.
 */
import {readFile,writeFile,mkdir,rename,rm,readdir,lstat,stat,realpath,open,link} from 'node:fs/promises';
import {resolve,join,relative,sep,dirname,basename,isAbsolute} from 'node:path';
import {deflateRawSync,inflateRawSync,createDeflateRaw,createInflateRaw} from 'node:zlib';
import {Readable,Transform,Writable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {constants} from 'node:fs';
import {randomUUID,createHash} from 'node:crypto';
import {readSafeProjectFile,openSafeProjectFile,canonicalDirectory,inside,samePath,isPortablePathComponent} from './safe-project-path.mjs';
import {bindProjectRenderer} from './reviewed-renderer.mjs';
import {TEMPLATE_PATH,parseTemplateDescriptor,resolveTemplateDescriptor} from './template-contract.mjs';
import {normalizeDashboardInfo} from './project-dashboard.mjs';
import {readDesignerProject,readProjectData} from './project-storage.mjs';

export const PROJECT_FORMAT='wset-editable-project';
export const MAX_ARCHIVE=512*1024*1024,MAX_FILE=65*1024*1024,MAX_TOTAL=1024*1024*1024,MAX_FILES=12000;
// Separate portable project limits. Existing buffered module/template/publication APIs
// retain their original bounds. Classic ZIP (no ZIP64): offsets stay below 2 GiB.
export const PORTABLE_PROJECT_LIMITS=Object.freeze({archive:2*1024**3,file:1024**3,total:8*1024**3,files:MAX_FILES});
const allowedRoots=new Set(['src','public','server','scripts','project','site-tools','tests','modules']);
const allowedFiles=new Set(['astro.config.mjs','package.json','package-lock.json','README.md']);
const ignored=new Set(['node_modules','dist','exports','.astro','.git','preview-offline','_migration-backup-v101','backups']);
const crcTable=Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=n&1?(n>>>1)^0xedb88320:n>>>1;return n>>>0;});
const crc32=buffer=>{let c=0xffffffff;for(const b of buffer)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0;};
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
export async function readBoundedZipFile(path,maxBytes=MAX_ARCHIVE){
 const before=await lstat(path);if(!before.isFile()||before.isSymbolicLink()||before.size>maxBytes||before.size<22)throw Error('Ugyldig eller for stor ZIP-fil.');
 const handle=await open(path,'r');try{const st=await handle.stat();if(st.dev!==before.dev||st.ino!==before.ino||st.size!==before.size)throw Error('ZIP-filen ble endret.');const bytes=Buffer.alloc(st.size);let offset=0;while(offset<bytes.length){const {bytesRead}=await handle.read(bytes,offset,bytes.length-offset,offset);if(!bytesRead)throw Error('Avbrutt ZIP-fil.');offset+=bytesRead;}const after=await handle.stat();if(after.size!==st.size||after.mtimeMs!==st.mtimeMs||after.ctimeMs!==st.ctimeMs)throw Error('ZIP-filen ble endret.');return bytes;}finally{await handle.close();}
}
const cleanSlashes=p=>p.replaceAll('\\','/');
function safeName(name){
 if(!name||name.length>1024||name.startsWith('/')||name.includes('\\')||name.includes('\0')||name.includes(':'))return false;
 const parts=name.replace(/\/$/,'').split('/');
 return parts.every(isPortablePathComponent);
}
function privateName(name){
 const parts=name.toLowerCase().split('/');
 return ['publish','backup','.wset-publish-transaction'].includes(parts[0])||parts.some(n=>ignored.has(n)||n==='.env'||n.startsWith('.env.')||n.startsWith('.secret')||n==='credentials.json'||n==='id_rsa'||n==='id_ed25519'||['.wset-write.lock','.wset-recovery.lock','.wset-save-journal.json'].includes(n)||/^\.(?:website-|wset-save-stage-|wset-image-stage-).*\.tmp$/.test(n));
}
// Only these explicitly selected private project files may cross the project
// archive boundary. Never export raw machine credentials or a secret directory.
const feedPrivateDir='project/.secret-property-url-feeds';
const settingsPath='project/.secret-wset-portable-settings.json';
const sourcePath=feedPrivateDir+'/sources.json';
const portablePrivate=name=>name===settingsPath||name===sourcePath||/^project\/\.secret-property-url-feeds\/(?:url-[a-f0-9]{24}\.(?:xml|reviews\.json)|deleted-sources\.json)$/.test(name);
const feedStatsKeys=['at','count','eligible','pending','possibleDuplicates','pricePending','otherChanges','missing','priceChanges','linkedPriceChanges','linkedPriceDeferred','currencyChanges','sha256','format','validation','schemaSha256','publishedPrices'];
const safeStats=value=>value&&typeof value==='object'?Object.fromEntries(feedStatsKeys.filter(k=>Object.hasOwn(value,k)&&['string','number','boolean'].includes(typeof value[k])).map(k=>[k,value[k]])):null;
function portableSources(value){if(!Array.isArray(value)||value.some(x=>!x||!/^url-[a-f0-9]{24}$/.test(x.code)||typeof x.name!=='string'))throw Error('Ugyldig XML-kilderegister i prosjektpakken.');return value.map(x=>{const row=Object.fromEntries(['mode','code','name','providerPreset','providerOrigin','category','area','enabled','autoPrice','autoReducedBadge','reducedDays','intervalMinutes','attemptAt','authMode','urlHash','serverConfigured'].filter(k=>Object.hasOwn(x,k)&&['string','number','boolean'].includes(typeof x[k])).map(k=>[k,x[k]]));return {...row,needsReconnect:true,last:safeStats(x.last),history:Array.isArray(x.history)?x.history.map(safeStats).filter(Boolean):[]};});}
const deletedPath=feedPrivateDir+'/deleted-sources.json';
function portableDeleted(value){const cleaned=portableSources(value);return cleaned.map((x,i)=>({code:x.code,name:x.name,urlHash:x.urlHash,last:x.last,history:x.history,serverHistory:Array.isArray(value[i].serverHistory)?value[i].serverHistory.map(safeStats).filter(Boolean):[],serverConfigured:x.serverConfigured===true,deletedAt:typeof value[i].deletedAt==='string'?value[i].deletedAt:null}));}
export function portableSettings(value={}){if(!value||typeof value!=='object'||Array.isArray(value)||value.schema!==undefined&&value.schema!==1)throw Error('Ugyldige portable prosjektinnstillinger.');const profiles=value.profiles??[];if(!Array.isArray(profiles))throw Error('Ugyldige portable serverprofiler.');const safe=profiles.map(x=>{if(!x||typeof x!=='object'||!['sftp','ftp','ftps'].includes(x.protocol)||!/^[a-zA-Z0-9.:-]+$/.test(x.host)||!Number.isInteger(x.port)||x.port<1||x.port>65535||typeof x.name!=='string'||typeof x.username!=='string')throw Error('Ugyldig portabel serverprofil.');return {...Object.fromEntries(['id','name','protocol','host','port','username','tlsMode','remoteRoot','accountRoot','webRoot'].filter(k=>Object.hasOwn(x,k)&&['string','number'].includes(typeof x[k])).map(k=>[k,x[k]])),...(x.importTargets?{importTargets:normalizeImportTargets(x.importTargets,x.accountRoot)}:{})};});const analytics=value.analytics&&typeof value.analytics.origin==='string'?{origin:value.analytics.origin,siteId:String(value.analytics.siteId||''),configured:value.analytics.configured===true}:null;return {schema:1,dashboard:normalizeDashboardInfo(value.dashboard||{}),profiles:safe,analytics};}
function approvedName(name,kind){
 if(safeName(name)&&portablePrivate(name))return kind==='project';
 if(!safeName(name)||privateName(name)||name==='wset-project.json')return false;
 if(name.startsWith('Reports/'))return kind==='project'&&/^Reports\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(?:pdf|xlsx|json)$/.test(name);
 if(['.wset-tasks.json','.wset-local-project.json','.wset-analytics-notes.json'].includes(name))return kind==='project';
 const parts=name.split('/');
 if(!allowedRoots.has(parts[0])&&!allowedFiles.has(name))return false;
 if(parts[0]==='modules'){
  if(parts.length<3||!/^[a-z][a-z0-9-]{0,60}$/.test(parts[1])||!/\.(?:js|mjs|json|php|css|md|svg|webp|png|jpe?g|txt)$/.test(name))return false;
 }
 if(parts[0]==='tests'&&parts[1]!=='fixtures')return false;
 if(kind==='template'&&parts[0]==='project'&&['property-feeds','property-draft-images','backups'].includes(parts[1]))return false;
 return true;
}
// Explicit directory records are optional ZIP metadata. Accept only safe
// directories in the same namespaces as project files; never extract them.
function approvedDirectory(name){
 const path=name.slice(0,-1),parts=path.split('/');
 if(!safeName(name)||privateName(path)||(!allowedRoots.has(parts[0])&&path!=='Reports'))return false;
 if(parts[0]==='tests'&&parts.length>1&&parts[1]!=='fixtures')return false;
 if(parts[0]==='modules'&&parts.length>1&&!/^[a-z][a-z0-9-]{0,60}$/.test(parts[1]))return false;
 return true;
}
export function writeZip(entries,{privateFiles=false}={}){
 if(entries.length>MAX_FILES)throw Error('For mange ZIP-filer.');
 let offset=0,total=0;const local=[],central=[];const names=new Set(),paths=new Map();
 for(const {name,bytes} of entries){
  if(!safeName(name)||names.has(name.toLowerCase()))throw Error('Ugyldig eller duplisert filnavn i prosjektet: '+name);
  const directory=name.endsWith('/'),parts=(directory?name.slice(0,-1):name).split('/');
  if(directory&&bytes.length)throw Error('Mappeoppføring i ZIP inneholder fildata: '+name);
  for(let j=1;j<=parts.length;j++){const path=parts.slice(0,j).join('/'),key=path.toLowerCase(),isDir=j<parts.length||directory,prior=paths.get(key);if(prior&&(prior.directory!==isDir||prior.path!==path))throw Error('Motstridende fil- eller mappebane i ZIP: '+name);paths.set(key,{path,directory:isDir});}
  total+=bytes.length;if(bytes.length>MAX_FILE||total>MAX_TOTAL)throw Error('For stort ZIP-innhold.');
  names.add(name.toLowerCase());const filename=Buffer.from(name,'utf8');const zipped=deflateRawSync(bytes,{level:6});
  const crc=crc32(bytes),head=Buffer.alloc(30);head.writeUInt32LE(0x04034b50,0);head.writeUInt16LE(20,4);head.writeUInt16LE(0x800,6);head.writeUInt16LE(8,8);head.writeUInt32LE(crc,14);head.writeUInt32LE(zipped.length,18);head.writeUInt32LE(bytes.length,22);head.writeUInt16LE(filename.length,26);
  local.push(head,filename,zipped);
  const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50,0);c.writeUInt16LE((3<<8)|20,4);c.writeUInt16LE(20,6);c.writeUInt16LE(0x800,8);c.writeUInt16LE(8,10);c.writeUInt32LE(crc,16);c.writeUInt32LE(zipped.length,20);c.writeUInt32LE(bytes.length,24);c.writeUInt16LE(filename.length,28);c.writeUInt32LE(name.endsWith('/')?(((privateFiles?0o40750:0o40755)<<16)|0x10)>>>0:((privateFiles?0o100640:0o100644)<<16)>>>0,38);c.writeUInt32LE(offset,42);
  central.push(c,filename);offset+=head.length+filename.length+zipped.length;
 }
 const centralSize=central.reduce((n,b)=>n+b.length,0);if(offset+centralSize+22>MAX_ARCHIVE)throw Error('For stort ZIP-arkiv.');const end=Buffer.alloc(22);
 end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(entries.length,8);end.writeUInt16LE(entries.length,10);end.writeUInt32LE(centralSize,12);end.writeUInt32LE(offset,16);
 return Buffer.concat([...local,...central,end]);
}
export function readSafeProjectZipEntries(bytes,{deployment=false,moduleArchive=false,maxFiles=MAX_FILES,maxFile=MAX_FILE,maxTotal=MAX_TOTAL}={}){
 maxFiles=Math.min(maxFiles,MAX_FILES);maxFile=Math.min(maxFile,MAX_FILE);maxTotal=Math.min(maxTotal,MAX_TOTAL);
 if(bytes.length>MAX_ARCHIVE||bytes.length<22)throw Error('ZIP-filen er for stor eller ugyldig.');
 let eocd=-1;for(let at=bytes.length-22;at>=Math.max(0,bytes.length-65557);at--){if(bytes.readUInt32LE(at)===0x06054b50&&at+22+bytes.readUInt16LE(at+20)===bytes.length){eocd=at;break;}}
 if(eocd<0)throw Error('ZIP-filen mangler en gyldig sluttindeks.');
 if(bytes.readUInt16LE(eocd+4)!==0||bytes.readUInt16LE(eocd+6)!==0)throw Error('ZIP med flere disker støttes ikke.');
 const count=bytes.readUInt16LE(eocd+10),centralSize=bytes.readUInt32LE(eocd+12);
 let offset=bytes.readUInt32LE(eocd+16),total=0;const centralStart=offset,entries=[],names=new Set(),paths=new Map(),ranges=[];
 if(count>maxFiles||bytes.readUInt16LE(eocd+8)!==count||offset+centralSize!==eocd)throw Error('ZIP-filen inneholder for mange eller ugyldige oppføringer.');
 for(let i=0;i<count;i++){
  if(offset+46>eocd||bytes.readUInt32LE(offset)!==0x02014b50)throw Error('Ødelagt ZIP-indeks.');
  const flags=bytes.readUInt16LE(offset+8),method=bytes.readUInt16LE(offset+10),crc=bytes.readUInt32LE(offset+16),length=bytes.readUInt32LE(offset+24),compressed=bytes.readUInt32LE(offset+20);
  const nameLen=bytes.readUInt16LE(offset+28),extra=bytes.readUInt16LE(offset+30),comment=bytes.readUInt16LE(offset+32),external=bytes.readUInt32LE(offset+38),localAt=bytes.readUInt32LE(offset+42);
  const next=offset+46+nameLen+extra+comment;
  if(next>eocd)throw Error('Ugyldig ZIP-filnavn.');
  const name=bytes.toString('utf8',offset+46,offset+46+nameLen);offset=next;
  const directory=name.endsWith('/'),type=external>>>16&0o170000;
  if(!safeName(name)||names.has(name.toLowerCase())||(!deployment&&!(directory?approvedDirectory(name):approvedName(name,'project')||name==='wset-project.json'||(moduleArchive&&/^modules\/[a-z][a-z0-9-]{2,60}\/runtime\/logic\.wasm$/.test(name))||(moduleArchive&&/^modules\/website-security-production-protection\/(?:[a-z_]+\.py|[a-z-]+\.cjs|third_party\/acorn\/LICENSE)$/.test(name))||(moduleArchive&&/^modules\/[a-z][a-z0-9-]{0,60}\/website\/private\/app\/[a-z][a-z0-9-]{0,60}\/[A-Za-z0-9._-]+\.sql$/.test(name)&&!privateName(name)))))throw Error('Ikke tillatt fil i prosjekt-ZIP: '+name);
  names.add(name.toLowerCase());
  if(type===0o120000)throw Error('Symbolske lenker i ZIP er ikke tillatt.');
  if(directory?(type!==0&&type!==0o040000):((type!==0&&type!==0o100000)||Boolean(external&0x10)))throw Error('Ugyldig filtype i ZIP: '+name);
  if(directory&&(length!==0||crc!==0))throw Error('Mappeoppføring i ZIP inneholder fildata: '+name);
  // Reject file/directory collisions (including implicit parents) and
  // inconsistent case, even on case-sensitive test hosts.
  const parts=(directory?name.slice(0,-1):name).split('/');
  for(let j=1;j<=parts.length;j++){
   const path=parts.slice(0,j).join('/'),key=path.toLowerCase(),isDir=j<parts.length||directory,prior=paths.get(key);
   if(prior&&(prior.directory!==isDir||prior.path!==path))throw Error('Motstridende fil- eller mappebane i ZIP: '+name);
   paths.set(key,{path,directory:isDir});
  }
  if(flags&~0x80e||![0,8].includes(method)||length>maxFile||compressed>MAX_ARCHIVE)throw Error('Utrygg ZIP-oppføring: '+name);
  total+=length;if(total>maxTotal)throw Error('ZIP-innholdet er for stort.');
  if(localAt+30>centralStart||bytes.readUInt32LE(localAt)!==0x04034b50)throw Error('Ugyldig filplassering i ZIP.');
  const localNameLen=bytes.readUInt16LE(localAt+26),localExtra=bytes.readUInt16LE(localAt+28);
  const fileAt=localAt+30+localNameLen+localExtra;
  if(fileAt+compressed>centralStart)throw Error('Avbrutt ZIP-oppføring.');
  if(bytes.toString('utf8',localAt+30,localAt+30+localNameLen)!==name||bytes.readUInt16LE(localAt+8)!==method||bytes.readUInt16LE(localAt+6)!==flags)throw Error('Motstridende lokal ZIP-oppføring: '+name);
  if(!(flags&8)&&(bytes.readUInt32LE(localAt+14)!==crc||bytes.readUInt32LE(localAt+18)!==compressed||bytes.readUInt32LE(localAt+22)!==length))throw Error('Motstridende ZIP-størrelse eller CRC.');
  ranges.push([localAt,fileAt+compressed]);
  let data;
  try{data=method===8?inflateRawSync(bytes.subarray(fileAt,fileAt+compressed),{maxOutputLength:Math.max(1,length)}):bytes.subarray(fileAt,fileAt+compressed)}
  catch{throw Error('Kunne ikke pakke ut filen: '+name);}
  if(data.length!==length||crc32(data)!==crc)throw Error('ZIP-integritetskontroll feilet: '+name);
  if(!directory||deployment)entries.push({name,bytes:data});
 }
 if(offset!==bytes.readUInt32LE(eocd+16)+centralSize)throw Error('Uventet innhold i ZIP-indeksen.');
 ranges.sort((a,b)=>a[0]-b[0]);for(let i=1;i<ranges.length;i++)if(ranges[i][0]<ranges[i-1][1])throw Error('Overlappende ZIP-oppføringer.');
 return entries;
}
async function collect(root,kind,{backup=false,metadata=false,signal}={}){
 const limits=metadata?PORTABLE_PROJECT_LIMITS:{file:MAX_FILE,total:MAX_TOTAL,files:MAX_FILES};
 const entries=[];let total=0;
 const walk=async(dir)=>{
  for(const e of await readdir(dir,{withFileTypes:true})){
   signal?.throwIfAborted();
   const file=join(dir,e.name),name=cleanSlashes(relative(root,file));
   if((name==='.wset-local-project.json'&&!backup)||name===settingsPath||privateName(name)&&!(metadata&&kind==='project'&&(name===feedPrivateDir||portablePrivate(name)))||name==='modules/smart-assistant'||name.startsWith('modules/smart-assistant/'))continue;
   if(e.isSymbolicLink())throw Error('Prosjektet inneholder en symbolsk lenke: '+name);
   if(e.isDirectory()){if((name==='Reports'&&kind==='project'||[...allowedRoots].some(x=>name===x||name.startsWith(x+'/')))&&!(kind==='template'&&(name==='project/property-feeds'||name.startsWith('project/property-feeds/')||name==='project/property-draft-images'||name.startsWith('project/property-draft-images/'))))await walk(file);continue;}
   if(!e.isFile()||!approvedName(name,kind))continue;
   // The module is independently distributed. Never bundle staged public widget
   // files into a website/project ZIP, even if the module source is absent.
   if(['public/smart-assistant.js','public/smart-assistant-live.js','public/smart-assistant.css'].includes(name))continue;
   const st=await lstat(file);if(!st.isFile()||st.isSymbolicLink()||st.size>(metadata&&/\.(?:json|mjs|js|php|xml|css|html|md|txt)$/i.test(name)?MAX_FILE:limits.file))throw Error('Prosjektfilen er ugyldig eller for stor til ZIP: '+name);
   total+=st.size;if(total>limits.total||entries.length>=limits.files-(metadata?2:0))throw Error('For stort prosjektarkiv.');
   if(metadata)entries.push({name,size:st.size,mtimeMs:st.mtimeMs,ctimeMs:st.ctimeMs,ino:st.ino,dev:st.dev});else{const bytes=await readSafeProjectFile(root,name,{maxBytes:MAX_FILE});if(bytes.length!==st.size)throw Error('Prosjektfilen ble endret under lesing.');entries.push({name,bytes});}
  }
 };
 await walk(root);
 return entries.sort((a,b)=>a.name.localeCompare(b.name,'en'));
}
function editableContract(files){
 const descriptor=files.find(f=>f.name==='src/lib/editable-elements.json');if(!descriptor)return null;
 let c;try{c=JSON.parse(descriptor.bytes.toString('utf8'));}catch{throw Error('Ugyldig redigeringskontrakt.');}
 if(c.schema!=='wset-editable-elements-v1'||c.version!==1||c.engine!=='cbpm-astro-v1'||c.fieldAttribute!=='data-content-ref')throw Error('Ustøttet redigeringskontrakt.');
 return {version:1,schema:c.schema,engine:c.engine};
}
function archiveTemplate(files,info={},catalogOnly=false,registry){
 const descriptor=files.find(f=>f.name===TEMPLATE_PATH);
 const pkg=files.find(f=>f.name==='package.json');
 return resolveTemplateDescriptor({descriptor:descriptor?parseTemplateDescriptor(descriptor.bytes):undefined,manifest:info.template,packageVersion:pkg?parseTemplateDescriptor(pkg.bytes).version:undefined,engine:info.engine,catalogOnly,registry});
}
function archiveInfo({kind,name='Nettsted'}){return {format:PROJECT_FORMAT,formatVersion:1,engine:'cbpm-astro-v1',kind,name,createdAt:new Date().toISOString(),deployment:'manual-two-zip'};}
async function exportBufferedProject({root,destination,kind='project',name,registry,backup=false}={}){
 if(!['project','template'].includes(kind))throw Error('Ukjent type prosjektarkiv.');
 if(!root||!destination||!destination.toLowerCase().endsWith('.zip'))throw Error('Velg en ZIP-fil for lagring.');
 const folder=await canonicalDirectory(root),out=resolve(destination);
 if(samePath(out,folder)||inside(folder,out))throw Error('Lagre ZIP-filen utenfor prosjektmappen.');
 await readDesignerProject(folder,{registry});
 const files=await collect(folder,kind,{backup});
 if(kind==='template'){const f=files.find(f=>f.name==='project/website.json');if(f){const site=JSON.parse(f.bytes.toString('utf8'));if(Object.hasOwn(site,'propertyDrafts')||Object.hasOwn(site,'propertyMarkings')||Object.hasOwn(site,'propertyDevelopments')||Object.hasOwn(site.smartAssistant||{},'moduleRef')){delete site.propertyDrafts;delete site.propertyMarkings;delete site.propertyDevelopments;if(site.smartAssistant)delete site.smartAssistant.moduleRef;f.bytes=Buffer.from(JSON.stringify(site,null,2)+'\n');}}}
 if(!files.some(f=>f.name==='project/website.json')||!files.some(f=>f.name==='package.json'||(kind==='project'&&f.name===TEMPLATE_PATH))||!files.some(f=>f.name==='src/lib/render-site.mjs'))throw Error('Prosjektet mangler kildefiler som trengs for senere redigering.');
 if(backup)for(const expected of ['public/site.js','scripts/package-manual-site.mjs'])if(!files.some(f=>f.name===expected))throw Error('Prosjektet mangler kildefiler som trengs for gjenoppretting: '+expected);
 const template=archiveTemplate(files,{},false,registry);
 if(backup){const inventory=x=>JSON.stringify(x.map(f=>[f.name,sha(f.bytes)]));const check=await collect(folder,kind,{backup});if(inventory(check)!==inventory(files))throw Error('Prosjektet ble endret under sikkerhetskopiering.');}
 if(!files.some(f=>f.name===TEMPLATE_PATH))files.push({name:TEMPLATE_PATH,bytes:Buffer.from(JSON.stringify(template,null,2)+'\n')});

 const contract=editableContract(files);const manifest=Buffer.from(JSON.stringify({...archiveInfo({kind,name:name||basename(folder)}),template,...(backup?{backup:{schema:1,files:files.map(f=>({name:f.name,bytes:f.bytes.length,sha256:sha(f.bytes)}))}}:{}),...(contract?{editableElements:contract}:{})},null,2)+'\n');
 const zip=writeZip([{name:'wset-project.json',bytes:manifest},...files]);
 if(zip.length>MAX_ARCHIVE)throw Error('Prosjektarkivet overskrider støttet ZIP-størrelse.');
 await mkdir(dirname(out),{recursive:true});const tmp=out+'.tmp-'+randomUUID();
 try{await writeFile(tmp,zip,{flag:'wx',flush:true,mode:0o600});if(backup){await link(tmp,out);await rm(tmp);}else await rename(tmp,out);}catch(error){await rm(tmp,{force:true});throw error;}
 return {path:out,files:files.length,bytes:zip.length,kind};
}
export async function importEditableProject({archive,projectsDir,registry,projectInfo,freshTemplateProject=false,requireBackup=false,requireProject=false,preserveIdentity=false,existingIds=[],signal,onProgress}={}){
 if(!archive||!projectsDir)throw Error('Velg en prosjekt-ZIP og målmappe.');
 return importPortableProject({archive,projectsDir,registry,projectInfo,freshTemplateProject,requireBackup,requireProject,preserveIdentity,existingIds,signal,onProgress});
}
// Catalog validation is isolated from the normal open/import path. No code is executed.
export async function validateTemplateArchive({bytes,scratchDir}){
 const result=await extractEditableProject({bytes,projectsDir:scratchDir,catalogOnly:true});
 try{return {template:result.template};}finally{await rm(result.root,{recursive:true,force:true});}
}
async function extractEditableProject({bytes,entries=readSafeProjectZipEntries(bytes),writeEntry,beforePublish,projectsDir,catalogOnly=false,registry,projectInfo,freshTemplateProject=false,requireBackup=false,requireProject=false,preserveIdentity=false,existingIds=[]}){
 const manifest=entries.find(e=>e.name==='wset-project.json');if(!manifest)throw Error('Dette er ikke en WSET prosjekt- eller mal-ZIP. Publiserings-ZIP kan ikke brukes her.');
 let info;try{info=JSON.parse(manifest.bytes.toString('utf8'));}catch{throw Error('Ugyldig prosjektmanifest.');}
 if(info.format!==PROJECT_FORMAT||info.formatVersion!==1||info.engine!=='cbpm-astro-v1'||!['project','template'].includes(info.kind))throw Error('Prosjektformatet eller nettstedmotoren støttes ikke av denne WSET-versjonen.');
 if(requireProject&&info.kind!=='project')throw Error('Velg en prosjekt-ZIP eller sikkerhetskopi. Mal-ZIP importeres i Malbibliotek.');
 if(catalogOnly&&info.kind!=='template')throw Error('Malbiblioteket krever en redigerbar mal-ZIP, ikke en prosjekt-ZIP.');
 const files=entries.filter(e=>e.name!=='wset-project.json');
 const metaFile=files.find(e=>e.name==='.wset-local-project.json'),taskFile=files.find(e=>e.name==='.wset-tasks.json');
 const notesFile=files.find(e=>e.name==='.wset-analytics-notes.json');if(notesFile){if(notesFile.bytes.length>512*1024)throw Error('For stor analysefil.');(await import('./analytics-presentation.mjs')).validateNotes(JSON.parse(notesFile.bytes));}
 if((metaFile||taskFile||notesFile||files.some(f=>f.name.startsWith('Reports/')))&&info.kind!=='project')throw Error('Malen inneholder private prosjektdata.');
 if(metaFile&&!info.backup)throw Error('Prosjektidentitet tillates kun i sikkerhetskopi.');
 if(taskFile){const t=JSON.parse(taskFile.bytes);if(taskFile.bytes.length>4*1024*1024||JSON.stringify(t.tasks)?.length>200000||t.schema!==1||!Array.isArray(t.tasks)||t.tasks.some(x=>!x||typeof x.text!=='string'))throw Error('Ugyldig oppgavefil.');}
 if(metaFile){const m=JSON.parse(metaFile.bytes);if(metaFile.bytes.length>1024*1024||m.schema!==1||!(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(m.id)))throw Error('Ugyldig prosjektidentitet.');if(preserveIdentity&&existingIds.some(id=>String(id).toLowerCase()===m.id.toLowerCase()))throw Error('Prosjekt-ID finnes allerede. Velg prosjektkopi.');}
 if(requireBackup&&!info.backup)throw Error('Velg en WSET-sikkerhetskopi, ikke en vanlig prosjekt-ZIP.');
 if(info.backup){const list=info.backup.files;if(info.kind!=='project'||info.backup.schema!==1||!Array.isArray(list)||list.length!==files.length)throw Error('Ugyldig backupmanifest.');const checks=new Map(list.map(f=>[f.name,f]));if(checks.size!==files.length||files.some(f=>checks.get(f.name)?.bytes!==(f.size??f.bytes.length)||(!writeEntry&&checks.get(f.name)?.sha256!==sha(f.bytes))))throw Error('Sikkerhetskopiens sjekksum stemmer ikke.');}
 editableContract(files);
 const template=archiveTemplate(files,info,catalogOnly,registry);
 for(const expected of ['project/website.json',...(info.kind==='project'&&files.some(f=>f.name===TEMPLATE_PATH)?[]:['package.json']),'src/lib/render-site.mjs','public/site.js','scripts/package-manual-site.mjs'])if(!files.some(f=>f.name===expected))throw Error('Ufullstendig prosjektarkiv. Mangler '+expected);
 const base=resolve(projectsDir);await mkdir(base,{recursive:true});await canonicalDirectory(base);
 const dashboard=projectInfo===undefined?null:normalizeDashboardInfo(projectInfo);
 if(dashboard&&(!dashboard.name||info.kind!=='template'||catalogOnly))throw Error('Ugyldig prosjektopprettelse.');
 const safeLabel=String(dashboard?.name||info.name||'Nettsted').normalize('NFKD').replace(/[^a-zA-Z0-9_-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,55)||'Nettsted';
 const destination=join(base,safeLabel+'-'+randomUUID().slice(0,8));
 const staging=join(base,'.wset-import-'+randomUUID());await mkdir(staging,{recursive:false});
 try{
  for(const entry of files){
   const {name,bytes}=entry;
   if(name==='.wset-local-project.json'&&!preserveIdentity){if(writeEntry)await writeEntry(entry,null,info);continue;}
   if(info.kind==='template'&&(portablePrivate(name)||name.startsWith('project/property-feeds/')||name.startsWith('project/property-draft-images/')))throw Error('Malen inneholder private XML-importer.');
   const target=resolve(staging,...name.split('/'));
   if(!target.startsWith(staging+sep))throw Error('Ulovlig filbane i ZIP.');
   await mkdir(dirname(target),{recursive:true});if(writeEntry)await writeEntry(entry,target,info);else await writeFile(target,bytes,{flag:'wx'});
  }
  if(files.some(f=>f.name===sourcePath)){const source=join(staging,sourcePath);const clean=portableSources(JSON.parse(await readFile(source,'utf8')));await writeFile(source,JSON.stringify(clean,null,2),{mode:0o600});}
  if(files.some(f=>f.name===deletedPath)){const path=join(staging,deletedPath);await writeFile(path,JSON.stringify(portableDeleted(JSON.parse(await readFile(path,'utf8'))),null,2),{mode:0o600});}
  let portable=null;if(files.some(f=>f.name===settingsPath)){const path=join(staging,settingsPath);portable=portableSettings(JSON.parse(await readFile(path,'utf8')));await writeFile(path,JSON.stringify(portable,null,2),{mode:0o600});}
  if(!files.some(f=>f.name===TEMPLATE_PATH))await writeFile(join(staging,TEMPLATE_PATH),JSON.stringify(template,null,2)+'\n',{flag:'wx'});
  const moduleFiles=files.filter(f=>f.name.startsWith('modules/'));
  if(moduleFiles.length){
   for(const id of new Set(moduleFiles.map(f=>f.name.split('/')[1]))){
    const manifestFile=moduleFiles.find(f=>f.name===`modules/${id}/module.json`);
    if(!manifestFile)throw Error('Modulen mangler module.json: '+id);
    let moduleManifest;try{moduleManifest=JSON.parse(manifestFile.bytes.toString('utf8'));}catch{throw Error('Ugyldig modulmanifest: '+id);}
    if(moduleManifest.schema!=='wset-website-module-v1'||moduleManifest.id!==id||moduleManifest.requiredProjectEngine!=='cbpm-astro-v1')throw Error('Ustøttet eller ugyldig modul: '+id);
   }
  }
  if(info.kind==='template'){const filename=join(staging,'project','website.json');const site=JSON.parse(await readFile(filename,'utf8'));if(historicalPropertyFields.some(key=>Object.hasOwn(site,key))){await writeFile(filename,JSON.stringify(activeProjectModel(site),null,2)+'\n');}}
  if(catalogOnly){await readProjectData(staging);await bindProjectRenderer(staging,template);}
  else await readDesignerProject(staging,{registry}); // validate data; do NOT execute the imported scripts
  if(info.kind==='template'&&(dashboard||freshTemplateProject)){const filename=join(staging,'project','website.json');const site=JSON.parse(await readFile(filename,'utf8'));site.smartAssistant??={enabled:false,displayName:'Smart Assistant'};site.smartAssistant.moduleRef=null;site.smartAssistant.enabled=false;site.smartAssistant.publicReady=false;await writeFile(filename,JSON.stringify(site,null,2)+'\n');}
  if(dashboard||portable&&!preserveIdentity)await writeFile(join(staging,'.wset-local-project.json'),JSON.stringify({schema:1,id:randomUUID(),createdAt:new Date().toISOString(),dashboard:dashboard||portable.dashboard},null,2)+'\n',{flag:'wx'});
  try{await lstat(destination);throw Error('Målprosjektet finnes allerede.');}catch(e){if(e.code!=='ENOENT')throw e;}
  await beforePublish?.();await rename(staging,destination);
  return {root:destination,kind:info.kind,name:info.name,template};
 }catch(error){await rm(staging,{recursive:true,force:true});throw error;}
}
export function inspectEditableArchive(bytes){
 const entries=readSafeProjectZipEntries(bytes);const manifest=entries.find(e=>e.name==='wset-project.json');
 if(!manifest)return null;return JSON.parse(manifest.bytes.toString('utf8'));
}

// The portable archive path works on disk, not on an archive-sized Buffer.
// Keep the same manifest, allowed paths, and CRC-32 checks as the legacy path.
const PORTABLE=PORTABLE_PROJECT_LIMITS;
const controlLimit=16*1024**2, aggregateControlLimit=64*1024**2;
const metadataName=name=>name==='wset-project.json'||name===TEMPLATE_PATH||name==='package.json'||name==='src/lib/editable-elements.json'||['.wset-local-project.json','.wset-tasks.json','.wset-analytics-notes.json'].includes(name)||/^modules\/[^/]+\/module\.json$/.test(name);
function unchanged(a,b){return a.size===b.size&&a.dev===b.dev&&a.ino===b.ino&&a.mtimeMs===b.mtimeMs&&a.ctimeMs===b.ctimeMs;}
function reportProgress(cb,phase,done,total,files=0,count=0){cb?.({phase,done,total,files,count});}
async function readAt(handle,position,size){const b=Buffer.alloc(size);let i=0;while(i<size){const r=await handle.read(b,i,size-i,position+i);if(!r.bytesRead)throw Error('Avbrutt ZIP-fil.');i+=r.bytesRead;}return b;}
function rangeStream(handle,start,size,signal){return Readable.from((async function*(){let at=0;while(at<size){signal?.throwIfAborted();const chunk=await readAt(handle,start+at,Math.min(256*1024,size-at));at+=chunk.length;yield chunk;}})(),{objectMode:false});}
async function writeAt(handle,position,bytes){let i=0;while(i<bytes.length){const r=await handle.write(bytes,i,bytes.length-i,position+i);if(!r.bytesWritten)throw Error('Kunne ikke skrive ZIP-fil.');i+=r.bytesWritten;}}
function checkPathCollision(name,names,paths){
 if(!safeName(name)||names.has(name.toLowerCase()))throw Error('Ugyldig eller duplisert filnavn i prosjektet: '+name);
 names.add(name.toLowerCase());const directory=name.endsWith('/'),parts=(directory?name.slice(0,-1):name).split('/');
 for(let j=1;j<=parts.length;j++){const path=parts.slice(0,j).join('/'),key=path.toLowerCase(),isDir=j<parts.length||directory,prior=paths.get(key);if(prior&&(prior.directory!==isDir||prior.path!==path))throw Error('Motstridende fil- eller mappebane i ZIP: '+name);paths.set(key,{path,directory:isDir});}
}
async function folderSize(root,signal){let total=0;async function walk(dir){for(const e of await readdir(dir,{withFileTypes:true})){signal?.throwIfAborted();const p=join(dir,e.name);if(e.isSymbolicLink())continue;if(e.isDirectory())await walk(p);else if(e.isFile())total+=(await lstat(p)).size;}}await walk(root);return total;}
export async function analyzeEditableProject({root,signal}={}){
 const folder=await canonicalDirectory(root),entries=await collect(folder,'project',{metadata:true,signal});
 const includedBytes=entries.reduce((n,f)=>n+f.size,0),groups={};for(const f of entries){const group=f.name.includes('/')?f.name.split('/')[0]:'Prosjektfiler';groups[group]=(groups[group]||0)+f.size;}
 const folderBytes=await folderSize(folder,signal);return {folderBytes,includedBytes,excludedBytes:Math.max(0,folderBytes-includedBytes),files:entries.length,groups:Object.entries(groups).map(([name,bytes])=>({name,bytes})).sort((a,b)=>b.bytes-a.bytes),limits:PORTABLE};
}
async function loadControlFiles(folder,entries){let total=0;const result=[];for(const f of entries){if(metadataName(f.name)){total+=f.size;if(total>aggregateControlLimit)throw Error('For mye prosjektmetadata.');result.push({...f,bytes:await readSafeProjectFile(folder,f.name,{maxBytes:controlLimit})});}else result.push(f);}return result;}
async function portableOutput(root,destination){const out=resolve(destination);if(samePath(out,root)||inside(root,out))throw Error('Lagre ZIP-filen utenfor prosjektmappen.');await mkdir(dirname(out),{recursive:true});const parent=await realpath(dirname(out)),target=join(parent,basename(out));if(samePath(target,root)||inside(root,target))throw Error('Lagre ZIP-filen utenfor prosjektmappen.');try{const st=await lstat(target);if(st.isSymbolicLink()||!st.isFile())throw Error('Ugyldig ZIP-målfil.');}catch(e){if(e.code!=='ENOENT')throw e;}return target;}
export function validateProjectVersion(version){
 if(typeof version!=='string'||version.length>80||!/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(version))throw Error('Ugyldig prosjektversjon. Bruk for eksempel 1.0.0.');
 return version;
}
export async function exportEditableProject(options={}){
 if(options.kind==='template'||options.backup)return exportBufferedProject(options);
 const {root,destination,kind='project',name,registry,signal,onProgress,beforeCommit,projectVersion='1.0.0',configuration}=options;
 validateProjectVersion(projectVersion);
 if(kind!=='project'||!root||!destination||!destination.toLowerCase().endsWith('.zip'))throw Error('Velg en ZIP-fil for lagring.');
 const folder=await canonicalDirectory(root);const out=await portableOutput(folder,destination);signal?.throwIfAborted();
 await readDesignerProject(folder,{registry});const collected=await collect(folder,kind,{metadata:true,signal}),files=await loadControlFiles(folder,collected);
 const source=files.findIndex(f=>f.name===sourcePath);if(source>=0){const original=files[source],bytes=Buffer.from(JSON.stringify(portableSources(JSON.parse(await readSafeProjectFile(folder,sourcePath,{maxBytes:MAX_FILE}))),null,2));files[source]={name:sourcePath,bytes,size:bytes.length,generated:true};}
 const deleted=files.findIndex(f=>f.name===deletedPath);if(deleted>=0){const bytes=Buffer.from(JSON.stringify(portableDeleted(JSON.parse(await readSafeProjectFile(folder,deletedPath,{maxBytes:MAX_FILE}))),null,2));files[deleted]={name:deletedPath,bytes,size:bytes.length,generated:true};}
 let localDashboard={};try{localDashboard=JSON.parse(await readSafeProjectFile(folder,'.wset-local-project.json',{maxBytes:1024*1024})).dashboard||{};}catch(e){if(e.code!=='ENOENT')throw e;}
 let prior={};try{prior=JSON.parse(await readSafeProjectFile(folder,settingsPath,{maxBytes:controlLimit}));}catch(e){if(e.code!=='ENOENT')throw e;}
 if(configuration||Object.keys(localDashboard).length||Object.keys(prior).length){const settings=portableSettings({...prior,...configuration,dashboard:configuration?.dashboard??(Object.keys(localDashboard).length?localDashboard:prior.dashboard)}),bytes=Buffer.from(JSON.stringify(settings,null,2));files.push({name:settingsPath,bytes,size:bytes.length,generated:true});}

 for(const expected of ['project/website.json','src/lib/render-site.mjs','public/site.js','scripts/package-manual-site.mjs'])if(!files.some(f=>f.name===expected))throw Error('Prosjektet mangler kildefiler som trengs for senere redigering: '+expected);
 if(!files.some(f=>f.name==='package.json'||f.name===TEMPLATE_PATH))throw Error('Prosjektet mangler malbeskrivelse.');
 const template=archiveTemplate(files,{},false,registry),contract=editableContract(files);
 if(!files.some(f=>f.name===TEMPLATE_PATH)){const bytes=Buffer.from(JSON.stringify(template,null,2)+'\n');files.push({name:TEMPLATE_PATH,bytes,size:bytes.length,generated:true});}
 const manifest=Buffer.from(JSON.stringify({...archiveInfo({kind,name:name||basename(folder)}),projectVersion,template,...(contract?{editableElements:contract}:{})},null,2)+'\n');
 const entries=[{name:'wset-project.json',bytes:manifest,size:manifest.length,generated:true},...files];
 const total=entries.reduce((n,f)=>n+f.size,0);if(total>PORTABLE.total||entries.length>PORTABLE.files)throw Error('For stort prosjektarkiv.');
 const tmp=out+'.tmp-'+randomUUID(),handle=await open(tmp,'wx',0o600);let offset=0,done=0,completed=0,closed=false;const central=[],names=new Set(),paths=new Map();
 const append=async bytes=>{signal?.throwIfAborted();if(offset+bytes.length>PORTABLE.archive)throw Error('Prosjekt-ZIP overskrider 2 GiB.');await writeAt(handle,offset,bytes);offset+=bytes.length;};
 try{
  for(const f of entries){signal?.throwIfAborted();checkPathCollision(f.name,names,paths);const method=/\.(?:jpe?g|png|webp|avif|gif|mp4|webm|mov|mp3|m4a|ogg|woff2|zip|gz|pdf|xlsx)$/i.test(f.name)?0:8;const filename=Buffer.from(f.name),localAt=offset,head=Buffer.alloc(30);head.writeUInt32LE(0x04034b50);head.writeUInt16LE(20,4);head.writeUInt16LE(0x800,6);head.writeUInt16LE(method,8);head.writeUInt16LE(filename.length,26);await append(head);await append(filename);const dataAt=offset;
   let source,sourceHandle,crc=0xffffffff,size=0;const controlHash=f.bytes&&!f.generated?createHash('sha256'):null;try{
    if(f.generated)source=Readable.from([f.bytes]);else{const opened=await openSafeProjectFile(folder,f.name,{maxBytes:PORTABLE.file});sourceHandle=opened.handle;const st=await sourceHandle.stat();if(!unchanged(f,st))throw Error('Prosjektfilen ble endret: '+f.name);source=rangeStream(sourceHandle,0,f.size,signal);}
    const meter=new Transform({transform(chunk,enc,cb){size+=chunk.length;if(size>f.size)return cb(Error('Prosjektfilen vokste under eksport.'));for(const b of chunk)crc=crcTable[(crc^b)&255]^(crc>>>8);controlHash?.update(chunk);done+=chunk.length;reportProgress(onProgress,'export',done,total,completed,entries.length);cb(null,chunk);}});
    const sink=new Writable({write(chunk,enc,cb){append(chunk).then(()=>cb(),cb);}});
    await pipeline(source,meter,...(method===8?[createDeflateRaw({level:6})]:[]),sink,{signal});if(size!==f.size||controlHash&&controlHash.digest('hex')!==sha(f.bytes)||sourceHandle&&!unchanged(f,await sourceHandle.stat()))throw Error('Prosjektfilen ble endret under eksport: '+f.name);
   }finally{await sourceHandle?.close();}
   crc=(crc^0xffffffff)>>>0;const compressed=offset-dataAt;head.writeUInt32LE(crc,14);head.writeUInt32LE(compressed,18);head.writeUInt32LE(size,22);await writeAt(handle,localAt,head);
   const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50);c.writeUInt16LE((3<<8)|20,4);c.writeUInt16LE(20,6);c.writeUInt16LE(0x800,8);c.writeUInt16LE(method,10);c.writeUInt32LE(crc,16);c.writeUInt32LE(compressed,20);c.writeUInt32LE(size,24);c.writeUInt16LE(filename.length,28);c.writeUInt32LE((0o100644<<16)>>>0,38);c.writeUInt32LE(localAt,42);central.push(c,filename);completed++;reportProgress(onProgress,'export',done,total,completed,entries.length);
  }
  const centralAt=offset;for(const c of central)await append(c);const end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(entries.length,8);end.writeUInt16LE(entries.length,10);end.writeUInt32LE(offset-centralAt,12);end.writeUInt32LE(centralAt,16);await append(end);
  // Re-scan metadata to reject mixed snapshots or new/deleted project files.
  const last=await collect(folder,kind,{metadata:true,signal}),original=collected;if(last.length!==original.length||last.some((f,i)=>f.name!==original[i].name||!unchanged(f,original[i])))throw Error('Prosjektet ble endret under eksport. Prøv igjen.');
  await handle.sync();await handle.close();closed=true;await beforeCommit?.();signal?.throwIfAborted();await rename(tmp,out);return {path:out,files:files.length,bytes:offset,kind};
 }finally{if(!closed)await handle.close().catch(()=>{});await rm(tmp,{force:true});}
}

async function portableIndex(handle,size,signal){
 const tailSize=Math.min(size,65557),tail=await readAt(handle,size-tailSize,tailSize);let end=-1;for(let i=tailSize-22;i>=0;i--)if(tail.readUInt32LE(i)===0x06054b50&&i+22+tail.readUInt16LE(i+20)===tailSize){end=i;break;}if(end<0)throw Error('ZIP-filen mangler en gyldig sluttindeks.');
 if(tail.readUInt16LE(end+4)||tail.readUInt16LE(end+6))throw Error('ZIP med flere disker støttes ikke.');
 const count=tail.readUInt16LE(end+10),centralSize=tail.readUInt32LE(end+12),centralAt=tail.readUInt32LE(end+16);if(count>PORTABLE.files||tail.readUInt16LE(end+8)!==count||centralAt+centralSize!==size-tailSize+end||centralSize>16*1024**2)throw Error('Ugyldig eller for stor ZIP-indeks.');
 const index=await readAt(handle,centralAt,centralSize),entries=[],names=new Set(),paths=new Map(),ranges=[];let offset=0,total=0;
 for(let i=0;i<count;i++){
  signal?.throwIfAborted();
  if(offset+46>index.length||index.readUInt32LE(offset)!==0x02014b50)throw Error('Ødelagt ZIP-indeks.');
  const flags=index.readUInt16LE(offset+8),method=index.readUInt16LE(offset+10),crc=index.readUInt32LE(offset+16),compressed=index.readUInt32LE(offset+20),length=index.readUInt32LE(offset+24),nameLen=index.readUInt16LE(offset+28),extra=index.readUInt16LE(offset+30),comment=index.readUInt16LE(offset+32),external=index.readUInt32LE(offset+38),localAt=index.readUInt32LE(offset+42),next=offset+46+nameLen+extra+comment;
  if(next>index.length||index.readUInt16LE(offset+34)!==0)throw Error('Ugyldig ZIP-filnavn.');const name=index.toString('utf8',offset+46,offset+46+nameLen);offset=next;const directory=name.endsWith('/'),type=external>>>16&0o170000;
  if(!(directory?approvedDirectory(name):approvedName(name,'project')||name==='wset-project.json'))throw Error('Ikke tillatt fil i prosjekt-ZIP: '+name);checkPathCollision(name,names,paths);
  if(type===0o120000)throw Error('Symbolske lenker i ZIP er ikke tillatt.');if(directory?(type!==0&&type!==0o040000):((type!==0&&type!==0o100000)||Boolean(external&0x10)))throw Error('Ugyldig filtype i ZIP: '+name);
  if(directory&&(length!==0||crc!==0))throw Error('Mappeoppføring i ZIP inneholder fildata: '+name);
  if(flags&~0x80e||![0,8].includes(method)||length>(/\.(?:json|mjs|js|php|xml|css|html|md|txt)$/i.test(name)?MAX_FILE:PORTABLE.file)||compressed>PORTABLE.archive||(method===0&&compressed!==length))throw Error('Utrygg ZIP-oppføring: '+name);total+=length;if(total>PORTABLE.total)throw Error('ZIP-innholdet er for stort.');
  if(localAt+30>centralAt)throw Error('Ugyldig filplassering i ZIP.');const local=await readAt(handle,localAt,30);if(local.readUInt32LE(0)!==0x04034b50)throw Error('Ugyldig filplassering i ZIP.');const localLen=local.readUInt16LE(26),fileAt=localAt+30+localLen+local.readUInt16LE(28);if(fileAt+compressed>centralAt)throw Error('Avbrutt ZIP-oppføring.');
  if((await readAt(handle,localAt+30,localLen)).toString('utf8')!==name||local.readUInt16LE(8)!==method||local.readUInt16LE(6)!==flags)throw Error('Motstridende lokal ZIP-oppføring: '+name);
  if(!(flags&8)&&(local.readUInt32LE(14)!==crc||local.readUInt32LE(18)!==compressed||local.readUInt32LE(22)!==length))throw Error('Motstridende ZIP-størrelse eller CRC.');
  ranges.push([localAt,fileAt+compressed]);entries.push({name,size:length,compressed,crc,method,fileAt,directory});
 }
 if(offset!==centralSize)throw Error('Uventet innhold i ZIP-indeksen.');ranges.sort((a,b)=>a[0]-b[0]);for(let i=1;i<ranges.length;i++)if(ranges[i][0]<ranges[i-1][1])throw Error('Overlappende ZIP-oppføringer.');return entries;
}
async function unpackEntry(handle,f,{target=null,capture=false,signal,progress}={}){
 if(capture&&f.size>controlLimit)throw Error('For stor prosjektmetadata: '+f.name);
 let size=0,crc=0xffffffff,position=0;const hash=createHash('sha256'),chunks=[];let output;
 try{
  if(target)output=await open(target,'wx',0o600);
  const source=rangeStream(handle,f.fileAt,f.compressed,signal);
  const meter=new Transform({transform(chunk,enc,cb){size+=chunk.length;if(size>f.size)return cb(Error('ZIP-innholdet overskrider oppgitt størrelse: '+f.name));for(const b of chunk)crc=crcTable[(crc^b)&255]^(crc>>>8);hash.update(chunk);progress?.(chunk.length);cb(null,chunk);}});
  const sink=new Writable({write(chunk,enc,cb){if(capture)chunks.push(chunk);if(!output)return cb();writeAt(output,position,chunk).then(()=>{position+=chunk.length;cb();},cb);}});
  await pipeline(source,...(f.method===8?[createInflateRaw()]:[]),meter,sink,{signal});
  if(size!==f.size||((crc^0xffffffff)>>>0)!==f.crc)throw Error('ZIP-integritetskontroll feilet: '+f.name);
  return {sha256:hash.digest('hex'),...(capture?{bytes:Buffer.concat(chunks)}:{})};
 }finally{await output?.close();}
}
async function importPortableProject(options){
 const {archive,signal,onProgress}=options;const before=await lstat(archive);if(!before.isFile()||before.isSymbolicLink()||before.size<22||before.size>PORTABLE.archive)throw Error('Ugyldig eller for stor ZIP-fil.');
 const handle=await open(archive,constants.O_RDONLY|(constants.O_NOFOLLOW||0));try{
  if(!unchanged(before,await handle.stat()))throw Error('ZIP-filen ble endret.');const all=await portableIndex(handle,before.size,signal),entries=[];let done=0,completed=0,metadataBytes=0;const total=all.filter(f=>!f.directory&&f.name!=='wset-project.json').reduce((n,f)=>n+f.size,0);
  for(const f of all){signal?.throwIfAborted();if(f.directory){await unpackEntry(handle,f,{signal});continue;}if(metadataName(f.name)){metadataBytes+=f.size;if(metadataBytes>aggregateControlLimit)throw Error('For mye prosjektmetadata.');const r=await unpackEntry(handle,f,{capture:true,signal});f.bytes=r.bytes;}entries.push(f);}
  let info;try{info=JSON.parse(entries.find(f=>f.name==='wset-project.json')?.bytes||'null');}catch{throw Error('Ugyldig prosjektmanifest.');}if(info?.kind==='template'||info?.backup){if(before.size>MAX_ARCHIVE||all.some(f=>f.size>MAX_FILE)||all.reduce((n,f)=>n+f.size,0)>MAX_TOTAL)throw Error('Mal- eller backup-ZIP overskrider eksisterende størrelsesgrenser.');}
  const writeEntry=async(f,target,info)=>{const result=await unpackEntry(handle,f,{target,signal,progress:n=>{done+=n;reportProgress(onProgress,'import',done,total,completed,entries.length-1);}});if(f.bytes&&sha(f.bytes)!==result.sha256)throw Error('ZIP-metadata ble endret.');if(info.backup){const record=info.backup.files.find(x=>x.name===f.name);if(record?.sha256!==result.sha256)throw Error('Sikkerhetskopiens sjekksum stemmer ikke.');}completed++;reportProgress(onProgress,'import',done,total,completed,entries.length-1);};
  return await extractEditableProject({...options,entries,writeEntry,beforePublish:async()=>{signal?.throwIfAborted();if(!unchanged(before,await handle.stat()))throw Error('ZIP-filen ble endret.');}});
 }finally{await handle.close();}
}
