import {safeProjectPath} from '../../designer/core/safe-project-path.mjs';
import {markingEntries} from './property-markings.mjs';
import {categoryRoot} from '../../designer/core/import-storage-layout.mjs';
/** Generated Kyero v3 projection of explicitly approved own listings. */
import {readFile,writeFile,lstat,realpath,rename,rm,open,link} from 'node:fs/promises';
import {join,resolve,dirname,relative,sep} from 'node:path';
import {randomUUID} from 'node:crypto';
import {normalizePropertyDraft} from './property-drafts.mjs';
import {readDraftImage} from './property-draft-images.mjs';
import {parseKyeroXML,parsePropertyFeed} from '../../designer/core/property-xml.mjs';
import {isLocalPropertyImagePath} from '../../designer/engines/cbpm-astro-v1/lib/property-image-path.mjs';
export const OWN_FEED='wset-egne-boliger.xml';
const MARKER='<!-- WSET managed own-property feed v1 -->';
const base='project/property-feeds';
const escapeXml=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const tag=(name,value)=>`<${name}>${escapeXml(value)}</${name}>`;
const ownId=/^wset-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const ownRef=/^WSET-[0-9A-F]{16}$/;
export function validateOwnListing(data,site){
 const d=normalizePropertyDraft(data,site.languages),errors=[];
 for(const [key,label] of [['type','Boligtype'],['town','Sted'],['province','Provins'],['country','Land'],['currency','Valuta']])if(!d[key])errors.push(label+' mangler');
 if(!(Number(d.price)>0))errors.push('Pris må være større enn null');
 if(d.price_freq!=='sale')errors.push('Kun salgsannonser støttes av nettstedets eiendomsregister');
 if((d.latitude==='')!==(d.longitude===''))errors.push('Oppgi begge koordinatene eller ingen');
 const lang=site.defaultLanguage||site.languages?.[0]?.code;
 const source=d.descSource||lang;
 if(!d.desc[source]?.trim())errors.push('Beskrivelse på kildespråket mangler ('+source+')');
 if(source!==lang&&!d.desc[lang]?.trim())errors.push('Beskrivelse på nettstedets standardspråk mangler ('+lang+')');
 if(!d.photos?.some(p=>p.role==='photo'))errors.push('Minst ett boligfoto kreves');
 if(errors.length)throw Error(errors.join('\n'));
 return d;
}
export const ownFeedCategories=site=>['Existing','New'].filter(c=>site.propertyDrafts?.[c==='New'?'newPublicationManaged':'publicationManaged']||site.propertyDrafts?.items?.some(r=>r.publication?.data&&(r.publication.data.category||'Existing')===c));
export function buildOwnFeed(site,category='Existing'){
 const items=(site.propertyDrafts?.items||[]).filter(r=>r.publication?.data&&(r.publication.data.category||'Existing')===category),seen=new Set(),refs=new Set(),photos=[];
 const properties=items.map(r=>{
  if(!ownId.test(r.id)||!ownRef.test(r.reference)||seen.has(r.id)||refs.has(r.reference))throw Error('Ugyldig eller duplisert egen bolig-ID.');seen.add(r.id);refs.add(r.reference);
  const d=validateOwnListing(r.publication.data,site),date=String(r.publication.updatedAt||'').slice(0,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error('Ugyldig klargjøringsdato.');
  const fields={id:r.id,ref:r.reference,date,price:d.price,currency:d.currency,price_freq:d.price_freq,new_build:category==='New'?'1':'0',type:d.type,town:d.town,province:d.province,country:d.country,location_detail:d.location_detail,beds:d.beds,baths:d.baths,pool:d.pool?'1':'0'};
  const lines=Object.entries(fields).filter(([,v])=>v!=='').map(([k,v])=>tag(k,v));
  if(d.latitude!=='')lines.push('<location>'+tag('latitude',d.latitude)+tag('longitude',d.longitude)+'</location>');
  if(d.built!==''||d.plot!=='')lines.push('<surface_area>'+tag('built',d.built)+tag('plot',d.plot)+'</surface_area>');
  if(d.consumption||d.emissions)lines.push('<energy_rating>'+tag('consumption',d.consumption)+tag('emissions',d.emissions)+'</energy_rating>');
  lines.push('<desc>'+Object.entries(d.desc).filter(([,v])=>v).map(([k,v])=>tag(k,v)).join('')+'</desc>');
  if(Object.values(d.title||{}).some(Boolean))lines.push('<title>'+Object.entries(d.title).filter(([,v])=>v).map(([k,v])=>tag(k,v)).join('')+'</title>');
  const features=d.features.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);if(features.length)lines.push('<features>'+features.map(v=>tag('feature',v)).join('')+'</features>');
  const localized={...d.featureText};const source=d.descSource||site.defaultLanguage||site.languages?.[0]?.code;if(source&&d.features.trim())localized[source]=d.features;
  if(features.length&&Object.entries(localized).some(([k,v])=>k!==source&&v?.trim()))lines.push('<wset_feature_text>'+Object.entries(localized).filter(([,v])=>v?.trim()).map(([k,v])=>tag(k,v)).join('')+'</wset_feature_text>');
  lines.push('<images>'+d.photos.map((p,i)=>{const path=`images/${r.id}/${p.file}`;if(!isLocalPropertyImagePath(path))throw Error('Ugyldig boligbilde.');photos.push({file:p.file,path,propertyId:r.id,role:p.role});return `<image id="${i+1}">${tag('url',path)}${p.role==='floorplan'?'<tags><tag>floorplan</tag></tags>':''}</image>`;}).join('')+'</images>');
  return '<property>\n'+lines.map(l=>'  '+l).join('\n')+'\n</property>';
 });
 const bytes=items.length?Buffer.from('<?xml version="1.0" encoding="UTF-8"?>\n'+MARKER+'\n<root>\n<kyero><feed_version>3</feed_version></kyero>\n'+properties.join('\n')+'\n</root>\n'):null;
 if(bytes){const records=parseKyeroXML(bytes.toString('utf8'),{sourceCode:(category==='New'?'new':'existing')+'--wset-egne-boliger'});if(records.length!==items.length||records.reduce((n,r)=>n+r.images.length,0)!==photos.length)throw Error('Generert XML mistet boligdata.');}
 return {bytes,photos,count:items.length};
}
async function safeDir(root,parts){return safeProjectPath(root,parts.join('/'),{kind:'directory',create:true});}
async function fileOrNull(file){try{const m=await lstat(file);if(!m.isFile()||m.isSymbolicLink())throw Error('Utrygg boligfil: '+file);return await readFile(file);}catch(e){if(e.code==='ENOENT')return null;throw e;}}
async function atomic(file,bytes){const tmp=join(dirname(file),'.wset-save-stage-'+randomUUID()+'.tmp');try{await writeFile(tmp,bytes,{flag:'wx',flush:true});await rename(tmp,file);}finally{await rm(tmp,{force:true});}}
/** Materialize only managed content. Never replace an unrelated XML or image. */
export async function syncOwnFeed(root,site){
 const done=[];try{for(const category of ownFeedCategories(site))done.push(await syncCategory(root,site,category));}catch(e){for(const r of done.reverse())await r.rollback();throw e;}return {count:done.reduce((n,r)=>n+r.count,0),managed:done.length>0,rollback:async()=>{for(const r of [...done].reverse())await r.rollback();}};
}
async function syncCategory(root,site,category){
 const feed=buildOwnFeed(site,category),dir=await safeDir(root,['project','property-feeds',category]),target=join(dir,OWN_FEED),previous=await fileOrNull(target);
 if(previous&&!previous.toString('utf8').includes(MARKER))throw Error('Reservert filnavn er allerede i bruk: '+OWN_FEED);
 const images=[];for(const photo of feed.photos){const bytes=await readDraftImage(root,photo.file,photo.propertyId,photo.role),parts=photo.path.split('/'),folder=await safeDir(root,['project','property-feeds','Existing',...parts.slice(0,-1)]),file=join(folder,parts.at(-1)),prior=await fileOrNull(file);if(prior&&!prior.equals(bytes))throw Error('Boligbilde finnes med annet innhold: '+photo.path);images.push({file,bytes,prior});}
 const created=[];let feedChanged=false;
 const rollback=async()=>{
  if(feedChanged){const current=await fileOrNull(target);if(feed.bytes?!current?.equals(feed.bytes):current!==null)throw Error('Boligfilen ble endret under tilbakeføring. Kontroller boligdata før videre lagring.');if(previous)await atomic(target,previous);else await rm(target,{force:true});feedChanged=false;}
  for(const im of [...created].reverse()){let st;try{st=await lstat(im.file);}catch(e){if(e.code==='ENOENT')continue;throw e;}if(!st.isFile()||st.isSymbolicLink()||st.dev!==im.dev||st.ino!==im.ino||(im.complete&&!(await readFile(im.file)).equals(im.bytes)))throw Error('Boligbildet ble endret under tilbakeføring: '+im.file);await rm(im.file);}
  created.length=0;
 };
 try{
  for(const im of images)if(!im.prior){const temp=join(dirname(im.file),'.wset-image-stage-'+randomUUID()+'.tmp');try{await writeFile(temp,im.bytes,{flag:'wx',flush:true});const st=await lstat(temp);await link(temp,im.file);created.push({...im,dev:st.dev,ino:st.ino,complete:true});}finally{await rm(temp,{force:true});}}
  if(feed.bytes){if(!previous?.equals(feed.bytes)){await atomic(target,feed.bytes);feedChanged=true;}}else if(previous){await rm(target);feedChanged=true;}
 }catch(error){try{await rollback();}catch(rollbackError){throw new AggregateError([error,rollbackError],'Oppdatering og tilbakeføring av boligdata feilet.');}throw error;}
 return {count:feed.count,managed:true,rollback};
}
/** Collect the complete active category, retaining supplier filenames and identities. */
export async function propertyExportEntries(root,category,site,{selectedIds=null,ownOnly=false}={}){
 if(ownOnly&&category!=='Existing')throw Error('Egne annonser publiseres under Brukte boliger.');
 if(selectedIds!==null||ownOnly){
  if(!['Existing','New'].includes(category)||selectedIds!==null&&(!Array.isArray(selectedIds)||!selectedIds.length||(!ownOnly&&selectedIds.length!==1)||new Set(selectedIds).size!==selectedIds.length||selectedIds.some(id=>!ownId.test(id))))throw Error('Velg én egen bruktbolig.');
  const chosen=(site.propertyDrafts?.items||[]).filter(r=>(selectedIds===null||selectedIds.includes(r.id))&&r.publication?.data&&(r.publication.data.category||'Existing')===category);
  if(!chosen.length||selectedIds!==null&&chosen.length!==selectedIds.length)throw Error('Valgt bolig er ikke klargjort.');
  const chosenIds=new Set(chosen.map(r=>r.id));
  const feed=buildOwnFeed({...site,propertyDrafts:{...site.propertyDrafts,items:chosen}},category),entries=[{name:categoryRoot(category)+OWN_FEED,bytes:feed.bytes}];let total=feed.bytes.length;
  for(const p of feed.photos){const parts=p.path.split('/'),dir=await safeDir(root,['project','property-feeds','Existing',...parts.slice(0,-1)]),bytes=await fileOrNull(join(dir,parts.at(-1)));if(!bytes?.length||bytes.length>15*1024*1024)throw Error('Manglende eller ugyldig boligbilde.');total+=bytes.length;if(total>400*1024*1024)throw Error('Boligeksport overskrider ZIP-sikkerhetsgrensen.');entries.push({name:categoryRoot('Existing')+p.path,bytes});}
  for(const entry of markingEntries(site,category)){const doc=JSON.parse(entry.bytes);doc.items=doc.items.filter(m=>m.source===(category==='New'?'new':'existing')+'--wset-egne-boliger'&&chosenIds.has(m.id));if(doc.items.length)entries.push({name:entry.name,bytes:Buffer.from(JSON.stringify(doc,null,2)+'\n')});}
  return {entries,count:chosen.length,remove:[],selectedIds:selectedIds===null?null:[...selectedIds],requiresUniversalRuntime:false};
 }

 if(!['New','Existing'].includes(category))throw Error('Ugyldig kategori.');
 const {assertPublishableFeeds}=await import('./local-property-feeds.mjs');
 const inventory=await assertPublishableFeeds(root,category,{universalRuntime:true});
 const entries=[],images=new Set();let count=0,total=0;
 const add=(name,bytes)=>{total+=bytes.length;if(total>400*1024*1024)throw Error('Boligeksport overskrider ZIP-sikkerhetsgrensen.');entries.push({name,bytes});};
 for(const f of inventory.files.filter(f=>f.category===category)){
  const dir=await safeDir(root,['project','property-feeds',category]);const bytes=await fileOrNull(join(dir,f.filename));if(!bytes)throw Error('XML-kilde mangler.');
  const records=parsePropertyFeed(bytes.toString('utf8'),{sourceCode:(category==='New'?'new':'existing')+'--'+f.filename.toLowerCase().slice(0,-4)}).rows;count+=records.length;add(categoryRoot(category)+f.filename,bytes);
  if(category==='Existing'||f.filename===OWN_FEED)for(const r of records)for(const p of r.images)if(isLocalPropertyImagePath(p.url))images.add(p.url);
 }
 for(const path of images){const parts=path.split('/'),dir=await safeDir(root,['project','property-feeds','Existing',...parts.slice(0,-1)]),bytes=await fileOrNull(join(dir,parts.at(-1)));if(!bytes||!bytes.length||bytes.length>15*1024*1024)throw Error('Manglende eller ugyldig boligbilde: '+path);add(categoryRoot('Existing')+path,bytes);}
 const remove=ownFeedCategories(site).includes(category)&&!inventory.files.some(f=>f.category===category&&f.filename===OWN_FEED)?[categoryRoot(category)+OWN_FEED]:[];
 for(const entry of markingEntries(site,category))add(entry.name,entry.bytes);
 if(!entries.length&&!remove.length)throw Error('Ingen XML-kilder å eksportere i denne kategorien.');
 add('WSET-OVERFORING.json',Buffer.from(JSON.stringify({format:'wset-property-transfer-v1',category,count,files:entries.map(e=>e.name),remove},null,2)+'\n'));
 add('LES-MEG.txt',Buffer.from('Overfør kun storage/ til kontoroten ved siden av www/. RedSP og utvidede WSET-feeder krever først oppdatert PHP-eiendomsmotor (MAL-12 v1.0.72 eller nyere). Last opp bilder før XML. Behold andre XML-filer og bilder.\n'+(remove.length?'Fjern den tidligere WSET-genererte filen manuelt på serveren: '+remove.join(', ')+'\n':'')+'WSET-OVERFORING.json og LES-MEG.txt skal ikke lastes opp.\n'));
 return {entries,count,remove,requiresUniversalRuntime:inventory.files.some(f=>f.category===category&&f.requiresUniversalRuntime)};
}
export async function exportPropertyCategory({root,category,site,destination}){const result=await propertyExportEntries(root,category,site);const {writeZip}=await import('../../designer/core/project-archive.mjs');const out=resolve(destination),rel=relative(await realpath(root),out);if(!rel||(!rel.startsWith('..'+sep)&&rel!=='..'&&!requireAbsolute(rel)))throw Error('Velg eksportmappe utenfor prosjektet.');if(!out.toLowerCase().endsWith('.zip'))throw Error('Velg en ZIP-fil.');await atomic(out,writeZip(result.entries));return {path:out,count:result.count,remove:result.remove};}
// relative() may return an absolute path on another Windows volume.
const requireAbsolute=p=>/^(?:[A-Za-z]:[\\/]|[\\/])/.test(p);
