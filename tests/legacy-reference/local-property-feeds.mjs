/** Local, project-owned XML feed inventory; never writes to the public website tree. */
import {writeFile,readdir,stat,rename,rm,open} from 'node:fs/promises';
import {join,resolve,basename,extname,dirname} from 'node:path';
import {isLocalPropertyImagePath} from '../../designer/engines/cbpm-astro-v1/lib/property-image-path.mjs';
import {randomUUID,createHash} from 'node:crypto';
import {safeProjectPath,readSafeProjectFile} from '../../designer/core/safe-project-path.mjs';
import {parseTree,parsePropertyFeed,MAX_PROPERTY_XML_BYTES} from '../../designer/core/property-xml.mjs';
const BASE='project/property-feeds',MAX_BYTES=MAX_PROPERTY_XML_BYTES;
const metadataFile=root=>resolve(root,BASE,'.source-names.json');
async function sourceNames(root){try{const parsed=JSON.parse((await readSafeProjectFile(root,BASE+'/.source-names.json',{maxBytes:2*1024*1024})).toString('utf8'));if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))throw Error('Ugyldig XML-kilderegister.');return parsed;}catch(e){if(e.code==='ENOENT')return {};throw e;}}
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const decode=bytes=>new TextDecoder('utf-8',{fatal:true}).decode(bytes);
const sourceCode=(category,name)=>(category==='New'?'new':'existing')+'--'+name.toLowerCase().replace(/\.xml$/,'');
const managedName='wset-egne-boliger.xml';
async function readFeed(root,category,name){safeFeedName(name);return readSafeProjectFile(root,BASE+'/'+category+'/'+name,{maxBytes:MAX_BYTES});}
async function selectedBytes(source){const fd=await open(source,'r');try{const st=await fd.stat();if(!st.isFile()||st.size>MAX_BYTES||st.size<10)throw Error('XML må være minst 10 byte og innenfor konfigurert bytegrense.');const bytes=Buffer.alloc(st.size);let offset=0;while(offset<bytes.length){const {bytesRead}=await fd.read(bytes,offset,bytes.length-offset,offset);if(!bytesRead)throw Error('XML-filen ble endret under lesing.');offset+=bytesRead;}const after=await fd.stat();if(after.size!==st.size||after.mtimeMs!==st.mtimeMs||after.ctimeMs!==st.ctimeMs)throw Error('XML-filen ble endret under lesing.');return bytes;}finally{await fd.close();}}
async function atomic(file,bytes){const tmp=join(dirname(file),'.wset-feed-'+randomUUID()+'.tmp');try{await writeFile(tmp,bytes,{flag:'wx',mode:0o600,flush:true});await rename(tmp,file);}finally{await rm(tmp,{force:true});}}
export const FEED_FOLDERS=['New','Existing'];
function folder(root,category){if(!FEED_FOLDERS.includes(category))throw Error('Ugyldig XML-kategori.');return resolve(root,BASE,category);}
export function safeFeedName(name){if(typeof name!=='string'||!/^[a-zA-Z][a-zA-Z0-9_-]{0,49}\.xml$/i.test(name)||name.includes('..'))throw Error('Ugyldig XML-filnavn.');return name;}
export async function inspectFeed(bytes,category,name){
 if(!Buffer.isBuffer(bytes)||bytes.length<10||bytes.length>MAX_BYTES)throw Error('XML må være minst 10 byte og innenfor konfigurert bytegrense.');
 safeFeedName(name);if(!FEED_FOLDERS.includes(category))throw Error('Ugyldig XML-kategori.');
 const {rows:records,format}=parsePropertyFeed(decode(bytes),{sourceCode:sourceCode(category,name)});
 let missingImage=0,missingPrice=0,missingDescription=0;
 for(const r of records){if(!r.images?.length)missingImage++;if(!(r.listing?.price>0))missingPrice++;if(!Object.keys(r.descriptions||{}).length&&!Object.keys(r.description||{}).length)missingDescription++;}
 return {category,filename:name,format,restricted:records.filter(r=>r.publicationRestricted).length,requiresUniversalRuntime:format!=='kyero-3'||records.some(r=>r.feedFormat!=='kyero-3'),count:records.length,unknownOffer:records.filter(r=>r.listing.saleOrRent==='unknown').length,saleCount:records.filter(r=>r.listing.saleOrRent==='sale').length,missingImage,missingPrice,missingDescription,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};
}
/** The stored filename is the immutable source ID; a moved/renamed input is
 * explicitly bound to that ID. Never infer vendor identity from external IDs. */
export async function importLocalFeed({root,source,category,replaceFilename=null,approveRemoval,approveOverlap,ownExistingOnly=false}){
 const originalName=basename(source);if(extname(originalName).toLowerCase()!=='.xml')throw Error('Velg en XML-fil.');
 if(!FEED_FOLDERS.includes(category))throw Error('Ugyldig XML-kategori.');
 const dest=await safeProjectPath(root,BASE+'/'+category,{kind:'directory',create:true});
 const names=await sourceNames(root),data=await selectedBytes(source),pathHash=hash(resolve(source));
 const stem=originalName.slice(0,-4).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,25)||'feed';
 const existing=(await readdir(dest,{withFileTypes:true})).filter(e=>e.isFile()&&/^[a-zA-Z][a-zA-Z0-9_-]{0,49}\.xml$/i.test(e.name)).map(e=>e.name);
 const legacy=`feed-${stem}-${pathHash.slice(0,8)}.xml`;
 const matches=existing.filter(n=>names[category+'/'+n]?.pathHash===pathHash);
 if(replaceFilename===null&&matches.length>1)throw Error('Flere kilder bruker denne filbanen. Velg Oppdater kilde på riktig kilde.');
 let name=replaceFilename===null?(matches[0]|| (existing.includes(legacy)?legacy:null)):safeFeedName(replaceFilename);
 if(name&&(name.toLowerCase()===managedName||!existing.includes(name)))throw Error('Velg en eksisterende leverandørkilde, ikke WSETs egen boligfil.');
 const isUpdate=!!name;name??=safeFeedName(`feed-${stem}-${randomUUID().slice(0,8)}.xml`);
 const details=await inspectFeed(data,category,name);
 if(details.unknownOffer)throw Error(`${details.unknownOffer} eiendommer har ukjent pristype. Rett price_freq før import.`);
 if(!isUpdate&&!details.count)throw Error('Tom XML kan bare erstatte en eksisterende kilde etter bekreftelse.');
 const next=parsePropertyFeed(decode(data),{sourceCode:sourceCode(category,name)}).rows,ids=new Set(next.map(r=>r.identity.externalId)),keys=new Set(next.map(r=>JSON.stringify([r.identity.externalId,r.identity.reference])));
 if(ownExistingOnly&&next.some(r=>r.listing.newBuild))throw Error('Filen inneholder nybygg. Importer leverandørfilen via Importkø.');
 const overlaps=[];
 for(const other of existing){if(other===name)continue;const bytes=await readFeed(root,category,other);if(bytes.equals(data))throw Error('Identisk XML finnes allerede: '+other+'. Velg Oppdater kilde.');if(!isUpdate){let records;try{records=parsePropertyFeed(decode(bytes),{sourceCode:sourceCode(category,other)}).rows;}catch{continue;}const count=records.filter(r=>keys.has(JSON.stringify([r.identity.externalId,r.identity.reference]))).length;if(count)overlaps.push({filename:other,count});}}
 if(overlaps.length&&!(await approveOverlap?.(overlaps)))throw Error('Mulig duplikatkilde. Bruk Oppdater kilde for flyttet eller omdøpt XML.');
 const prior=isUpdate?await readFeed(root,category,name):null;
 if(prior?.toString('utf8').includes('<!-- WSET URL feed managed v1 -->'))throw Error('Denne kilden administreres under Innstillinger → XML & eiendomsfeeder.');
 let previous=[],invalidPrior=false;
 if(prior)try{previous=parsePropertyFeed(decode(prior),{sourceCode:sourceCode(category,name)}).rows;}catch{invalidPrior=true;}
 const removed=previous.filter(r=>!ids.has(r.identity.externalId)).length;
 if((removed||!details.count||invalidPrior)&&!(await approveRemoval?.({filename:name,previousCount:previous.length,count:details.count,removed,invalidPrior,sha256:details.sha256})))throw Error('XML-oppdateringen ble avbrutt. Tidligere kilde er beholdt.');
 const key=category+'/'+name,target=join(dest,name),when=new Date().toISOString();
 // Keep the previous exact input and a compact audit record before replacement.
 if(prior&&!prior.equals(data)){
  const backup=await safeProjectPath(root,'project/backups/property-feeds',{kind:'directory',create:true});
  const prefix=category+'-'+name.slice(0,-4)+'-'+randomUUID();
  await writeFile(join(backup,prefix+'.xml'),prior,{flag:'wx',mode:0o600,flush:true});
  await writeFile(join(backup,prefix+'.json'),JSON.stringify({category,filename:name,originalFilename:originalName,previousSha256:hash(prior),sha256:details.sha256,previousCount:previous.length,count:details.count,removed,invalidPrior,at:when},null,2),{flag:'wx',mode:0o600,flush:true});
 }
 if(prior){if(!(await readFeed(root,category,name)).equals(prior))throw Error('XML-kilden ble endret. Prøv igjen.');}
 else if(await stat(target).then(()=>true,e=>{if(e.code==='ENOENT')return false;throw e;}))throw Error('XML-kilden finnes allerede. Prøv igjen.');
 const oldNames=JSON.stringify(names,null,2);names[key]={originalFilename:originalName,pathHash,importedAt:when};
 await safeProjectPath(root,BASE+'/.source-names.json').catch(e=>{if(e.code!=='ENOENT')throw e;});
 // Metadata is ancillary; source identity is always in the physical filename.
 await atomic(metadataFile(root),JSON.stringify(names,null,2));
 try{await atomic(target,data);}catch(e){await atomic(metadataFile(root),oldNames).catch(()=>{});throw e;}
 return {...details,originalFilename:originalName,replaced:isUpdate,removed};
}
/** Legacy baseline verification only: never enumerate, parse or activate old local
 * feeds during a server read. Only existing server XML names are relevant. */
export async function matchingLocalFeedHashes(root,manifest){
 const hashes={};for(const [relative,expected] of Object.entries(manifest||{})){
  if(typeof expected!=='string'||! /^(New|Existing)\/[A-Za-z][A-Za-z0-9_-]{0,49}\.xml$/i.test(relative))continue;
  const [category,filename]=relative.split('/');if(!FEED_FOLDERS.includes(category))continue;
  try{const digest=hash(await readFeed(root,category,filename));if(digest===expected)hashes[relative]=digest;}catch{/* unreadable legacy input never establishes a baseline */}
 }return hashes;
}
export async function listLocalFeeds(root){
 const files=[],errors=[],images=[],sourceMetadata=await sourceNames(root);
 for(const category of FEED_FOLDERS){const dir=folder(root,category);let names=[];
  try{await safeProjectPath(root,BASE+'/'+category,{kind:'directory'});names=await readdir(dir,{withFileTypes:true})}catch(e){if(e.code!=='ENOENT')throw e;}
  const caseNames=new Set();
  for(const item of names){if(item.name.startsWith('.'))continue;
   if(category==='Existing'&&item.name==='images'&&item.isDirectory())continue;
   if(!item.isFile()||!/^[a-zA-Z][a-zA-Z0-9_-]{0,49}\.xml$/i.test(item.name)){errors.push(`${category}/${item.name}: ugyldig filtype.`);continue;}
   if(caseNames.has(item.name.toLowerCase())){errors.push(`${category}/${item.name}: duplisert kildeidentitet.`);continue;}caseNames.add(item.name.toLowerCase());
   try{const file=join(dir,item.name),l=await stat(file);if(!l.isFile()||l.size>MAX_BYTES)throw Error('For stor fil');const d=await inspectFeed(await readFeed(root,category,item.name),category,item.name);if(d.unknownOffer)errors.push(`${category}/${item.name}: ${d.unknownOffer} ukjente pristyper. Rett XML før publisering.`);files.push({...d,originalFilename:sourceMetadata[category+'/'+item.name]?.originalFilename||item.name,modifiedAt:l.mtime.toISOString()})}
   catch(e){errors.push(`${category}/${item.name}: ${e.message}`)}
  }
 }
 // Inventory images separately; valid images are private input assets, not XML sources.
 const imageRoot=folder(root,'Existing')+'/images';
 try{
  await safeProjectPath(root,BASE+'/Existing/images',{kind:'directory'});
  for(const entry of await readdir(imageRoot,{withFileTypes:true})){
   if(!entry.isDirectory()||!isLocalPropertyImagePath(`images/${entry.name}/01.webp`)){errors.push(`Existing/images/${entry.name}: ugyldig boligmappe.`);continue;}
   await safeProjectPath(root,BASE+'/Existing/images/'+entry.name,{kind:'directory'});
   for(const photo of await readdir(join(imageRoot,entry.name),{withFileTypes:true})){
    const relative=`images/${entry.name}/${photo.name}`;
    if(!photo.isFile()||!isLocalPropertyImagePath(relative)){errors.push(`Existing/${relative}: ugyldig bilde eller filtype.`);continue;}
    const file=join(imageRoot,entry.name,photo.name),meta=await stat(file);
    if(meta.size<=0||meta.size>15*1024*1024){errors.push(`Existing/${relative}: bildet må være 1 byte til 15 MB.`);continue;}
    images.push({path:relative,size:meta.size,modifiedAt:meta.mtime.toISOString()});
   }
  }
 }catch(e){if(e.code!=='ENOENT')throw e;}
 return {files,images,errors,total:files.reduce((n,f)=>n+f.count,0)};
}

/** Stable content fingerprint for publish status; no timestamps or private paths. */
export function feedInventoryFingerprint(inventory){
 if(!inventory)return null;
 const files=(inventory.files||[]).map(({category,filename,sha256})=>[category,filename,sha256]).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
 const errors=[...(inventory.errors||[])].sort();
 const images=(inventory.images||[]).map(({path,size,modifiedAt})=>[path,size,modifiedAt]).sort((a,b)=>a[0].localeCompare(b[0]));
 return createHash('sha256').update(JSON.stringify({files,images,errors})).digest('hex');
}

/** Existing PHP archive contract rejects empty feeds; fail closed, never upload a
 * snapshot that would leave stale listings on hosting. Revisit in publication phase. */
export async function assertPublishableFeeds(root,category=null,{universalRuntime=false}={}){
 const inventory=await listLocalFeeds(root);const relevant=inventory.files.filter(f=>!category||f.category===category);
 const errors=inventory.errors.filter(e=>!category||e.startsWith(category+'/'));
 if(errors.length)throw Error('Rett XML-/bildefeil før eksport: '+errors.join('; '));
 const blocked=relevant.filter(f=>f.restricted);if(blocked.length)throw Error('Publisering stoppet: kilder med uavklarte publiseringsrestriksjoner: '+blocked.map(f=>f.filename).join(', '));
 const incompatible=relevant.filter(f=>f.format!=='kyero-3');if(incompatible.length&&!universalRuntime)throw Error('Direkte publisering av RedSP XML krever oppdatert nettsidemal. Bruk importkøen for godkjente boliger: '+incompatible.map(f=>f.filename).join(', '));
 const empty=relevant.filter(f=>!f.count);if(empty.length)throw Error('Tomt XML-snapshot er lagret lokalt, men dagens serverkontrakt støtter ikke tomme kilder. Publisering stoppet: '+empty.map(f=>f.filename).join(', '));
 return inventory;
}

/** Remove a single unpublished imported Existing listing while preserving all other XML bytes. */
export async function deleteLocalExistingListing(root,{filename,id,expectedSha},server){
 safeFeedName(filename);if(filename===managedName||/^url-[a-f0-9]{24}\.xml$/i.test(filename))throw Error('Bruk riktig boligregister.');
 if(!server||!Array.isArray(server.files)||server.files.some(f=>f.category==='Existing'&&f.filename.toLowerCase()===filename.toLowerCase()))throw Error('Kilden kan finnes på serveren. Bruk Eiendomsregister for publiserte boliger.');
 const raw=await readFeed(root,'Existing',filename);if(hash(raw)!==expectedSha)throw Error('Lokal XML er endret. Oppdater listen.');const xml=decode(raw),tree=parseTree(xml,{spans:true}),nodes=tree.children.filter(x=>x.name==='property');const matches=nodes.filter(n=>n.children.find(x=>x.name==='id')?.parts.join('').trim()===id);if(matches.length!==1)throw Error('Boligen finnes ikke entydig i XML.');const before=parsePropertyFeed(xml).rows;if(before.length!==nodes.length)throw Error('Ustøttet XML-struktur for sletting.');const n=matches[0],next=xml.slice(0,n.start)+xml.slice(n.end);if(before.length>1&&parsePropertyFeed(next).rows.length!==before.length-1)throw Error('XML kan ikke valideres etter sletting.');
 const backup=await safeProjectPath(root,'project/backups/property-feeds',{kind:'directory',create:true}),file=await safeProjectPath(root,BASE+'/Existing/'+filename);await writeFile(join(backup,'Existing-deleted-'+randomUUID()+'.xml'),raw,{flag:'wx',mode:0o600,flush:true});if(!(await readFeed(root,'Existing',filename)).equals(raw))throw Error('Lokal XML er endret.');if(before.length===1)await rm(file);else await atomic(file,Buffer.from(next));return {deleted:true};
}
