/** WSET rental catalogue v1. Data only; no date availability or booking claims. */
import {parseTree} from './property-xml.mjs';
import {safeProjectPath,isPortablePathComponent,readSafeProjectFile} from './safe-project-path.mjs';
import {readSafeProjectZipEntries,writeZip} from './project-archive.mjs';
import {RENTALS_ROOT,RENTAL_IMPORT_DIRS} from './import-storage-layout.mjs';

export const RENTAL_FORMAT='wset-rental-catalog-v1';
export const RENTAL_MANIFEST='rentals.json';
const MAX_MANIFEST=2*1024*1024,MAX_IMAGE=15*1024*1024,MAX_TOTAL=80*1024*1024;
const idPattern=/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/;
const localePattern=/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/;
const slugPattern=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const imagePattern=/^[A-Za-z0-9][A-Za-z0-9_-]{0,119}\.(?:webp|png|jpe?g|avif)$/i;
const fail=message=>{throw Error('Utleiekatalog: '+message);};
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const text=(v,label,max=500,required=true)=>{if(typeof v!=='string'||v.length>max||/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(v)||required&&!v.trim())fail('ugyldig '+label);return v.trim();};
function localized(v,label,max=500,required=true){
 if(!object(v)||Object.keys(v).length>40)fail('ugyldige språkfelt for '+label);
 const entries=Object.entries(v).map(([k,x])=>{if(!localePattern.test(k)||!isPortablePathComponent(k))fail('ugyldig språk: '+k);return [k,text(x,label,max,required)];});
 if(required&&!entries.length)fail('mangler '+label);
 return Object.fromEntries(entries);
}
function number(v,label,min,max,integer=false){if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max||integer&&!Number.isInteger(v))fail('ugyldig '+label);return v;}
function imageRef(v,id){
 if(typeof v!=='string'||!v.startsWith('images/'+id+'/'))fail('bilde må ligge i egen boligmappe: '+id);
 const name=v.slice(('images/'+id+'/').length);
 if(!imagePattern.test(name)||!isPortablePathComponent(name))fail('ugyldig bildefil: '+v);
 return v;
}
function onlyKeys(obj,allowed,label){for(const key of Object.keys(obj))if(!allowed.includes(key))fail('ukjent felt '+label+'.'+key);}
/** Return a new whitelist projection, without executable content or provider data. */
export function normalizeRentalCatalog(raw,{allowIncomplete=false}={}){
 if(!object(raw)||raw.format!==RENTAL_FORMAT||raw.version!==1||!Array.isArray(raw.rentals)||raw.rentals.length>500)fail('forventer '+RENTAL_FORMAT+' med maksimalt 500 boliger');
 onlyKeys(raw,['format','version','rentals'],'manifest');
 const ids=new Set(),slugs=new Set(),refs=new Set();
 const rentals=raw.rentals.map(r=>{
  if(!object(r))fail('ugyldig bolig');
  onlyKeys(r,['id','slug','reference','isDemo','status','title','description','type','town','province','country','guests','beds','baths','areaM2','price','media','amenities','houseRules'],'bolig');
  const id=text(r.id,'id',80),slug=text(r.slug,'slug',100,!allowIncomplete),reference=text(r.reference,'referanse',80,!allowIncomplete);
  if(!idPattern.test(id)||!isPortablePathComponent(id)||(!allowIncomplete||slug)&&!slugPattern.test(slug)||ids.has(id.toLowerCase())||!!slug&&slugs.has(slug)||!!reference&&refs.has(reference.toLowerCase()))fail('ugyldig eller duplisert boligidentitet: '+id);
  ids.add(id.toLowerCase());if(slug)slugs.add(slug);if(reference)refs.add(reference.toLowerCase());
  if(typeof r.isDemo!=='boolean'||!['published','draft','disabled'].includes(r.status))fail('mangler gyldig status/demo for '+id);
  if(!object(r.price)||r.price.currency!=='EUR'||r.price.unit!=='night')fail('pris skal være EUR per natt');
  onlyKeys(r.price,['currency','unit','from'],'price');
  const nullable=(v,label,min,max,integer=false)=>allowIncomplete&&v===null?null:number(v,label,min,max,integer);
  const from=nullable(r.price.from,'nattpris',0.01,1000000);
  if(Math.abs(from*100-Math.round(from*100))>1e-6)fail('pris har mer enn to desimaler');
  if(!object(r.media)||!Array.isArray(r.media.gallery)||r.media.gallery.length>50)fail('ugyldig bildegalleri');
  onlyKeys(r.media,['cover','gallery'],'media');
  const cover=allowIncomplete&&r.media.cover===''?'':imageRef(r.media.cover,id),gallery=r.media.gallery.map(x=>imageRef(x,id));
  const unique=new Set(gallery.map(x=>x.toLowerCase()));if(unique.size!==gallery.length)fail('dupliserte galleribilder');
  if(!Array.isArray(r.amenities)||r.amenities.length>80)fail('ugyldige fasiliteter');
  const amenities=r.amenities.map(x=>{const v=text(x,'fasilitet',80);if(!slugPattern.test(v))fail('fasilitet må være en stabil kode');return v;});
  if(new Set(amenities).size!==amenities.length)fail('dupliserte fasiliteter');
  return {id,slug,reference,isDemo:r.isDemo,status:r.status,title:localized(r.title,'tittel',500,!allowIncomplete),description:localized(r.description,'beskrivelse',20000,!allowIncomplete),type:text(r.type,'boligtype',80,!allowIncomplete),town:text(r.town,'område',120,!allowIncomplete),province:text(r.province,'provins',120,!allowIncomplete),country:text(r.country,'land',80,!allowIncomplete),guests:nullable(r.guests,'gjester',1,100,true),beds:nullable(r.beds,'soverom',0,100,true),baths:nullable(r.baths,'bad',0,100,true),areaM2:nullable(r.areaM2,'areal',1,100000),price:{currency:'EUR',unit:'night',from},media:{cover,gallery},amenities,houseRules:localized(r.houseRules??{},'husregler',10000,false)};
 });
 return {format:RENTAL_FORMAT,version:1,rentals};
}
const children=(node,name)=>node.children.filter(x=>x.name===name);
function fields(node,allowed){if(node.parts.join('').trim()||node.children.some(x=>!allowed.includes(x.name)))fail('uventet XML-innhold i '+node.name);}
function attrs(node,allowed=[]){if(Object.keys(node.attrs||{}).some(k=>!allowed.includes(k)))fail('uventet XML-attributt i '+node.name);}
function one(node,name,optional=false){const a=children(node,name);if(a.length>1||!optional&&a.length!==1)fail('mangler eller duplisert XML-felt '+name);return a[0];}
function leaf(node){attrs(node);if(node.children.length)fail('uventede XML-underelementer');return node.parts.join('').trim();}
function val(node,name){return leaf(one(node,name));}
function loc(node){attrs(node);fields(node,['text']);const out=Object.create(null);for(const child of node.children){attrs(child,['lang']);const k=child.attrs.lang;if(!k||Object.hasOwn(out,k)||child.children.length)fail('ugyldig språk i XML');out[k]=child.parts.join('').trim();}return out;}
function list(node,tag){attrs(node);fields(node,[tag]);return node.children.map(leaf);}
export function parseRentalManifest(bytes,filename){
 if(!Buffer.isBuffer(bytes)||!bytes.length||bytes.length>MAX_MANIFEST)fail('manifest mangler eller er for stort');
 let source;try{source=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{fail('manifest må være UTF-8');}
 if(filename==='rentals.json'){let raw;try{raw=JSON.parse(source);}catch{fail('ugyldig JSON');}return normalizeRentalCatalog(raw);}
 if(filename!=='rentals.xml')fail('forventer rentals.json eller rentals.xml');
 const root=parseTree(source);if(root.name!=='rentalCatalog'||root.attrs.version!=='1')fail('forventer <rentalCatalog version="1">');attrs(root,['version']);fields(root,['rental']);
 const rentals=root.children.map(n=>{
  attrs(n,['id']);fields(n,['slug','reference','isDemo','status','title','description','type','town','province','country','guests','beds','baths','areaM2','price','media','amenities','houseRules']);
  const price=one(n,'price'),media=one(n,'media');attrs(price,['currency','unit']);fields(price,['from']);attrs(media);fields(media,['cover','gallery']);
  const demo=val(n,'isDemo');if(!['true','false'].includes(demo))fail('isDemo må være true eller false');
  const num=(node,key)=>{const v=val(node,key);if(!/^\d+(?:\.\d+)?$/.test(v))fail('ugyldig XML-tall: '+key);return Number(v);};
  return {id:n.attrs.id,slug:val(n,'slug'),reference:val(n,'reference'),isDemo:demo==='true',status:val(n,'status'),title:loc(one(n,'title')),description:loc(one(n,'description')),type:val(n,'type'),town:val(n,'town'),province:val(n,'province'),country:val(n,'country'),guests:num(n,'guests'),beds:num(n,'beds'),baths:num(n,'baths'),areaM2:num(n,'areaM2'),price:{currency:price.attrs.currency,unit:price.attrs.unit,from:num(price,'from')},media:{cover:val(media,'cover'),gallery:list(one(media,'gallery'),'image')},amenities:list(one(n,'amenities'),'amenity'),houseRules:one(n,'houseRules',true)?loc(one(n,'houseRules')):{}};
 });
 return normalizeRentalCatalog({format:RENTAL_FORMAT,version:1,rentals});
}
const references=catalog=>new Set(catalog.rentals.flatMap(r=>[r.media.cover,...r.media.gallery]));
// Signature/size validation is deliberately not an image decoder or optimizer.
export function imageBytes(bytes,name){
 if(!Buffer.isBuffer(bytes)||bytes.length<16||bytes.length>MAX_IMAGE)fail('manglende eller for stort bilde: '+name);
 const ext=name.split('.').at(-1).toLowerCase();
 const ok=ext==='webp'?bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP':ext==='png'?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):ext==='jpg'||ext==='jpeg'?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:ext==='avif'&&bytes.toString('ascii',4,8)==='ftyp'&&['avif','avis'].includes(bytes.toString('ascii',8,12));
 if(!ok)fail('filtype samsvarer ikke med bilde: '+name);return bytes;
}
async function assemble(catalog,read){const images=new Map();let total=0;for(const name of references(catalog)){const bytes=imageBytes(await read(name),name);total+=bytes.length;if(total>MAX_TOTAL)fail('bildematerialet er for stort');images.set(name,bytes);}return {catalog,images};}
/** Folder reader never follows links and never reads outside the given root. */
export async function readRentalFolder(root,filename='rentals.json'){
 if(!['rentals.json','rentals.xml'].includes(filename))fail('ukjent manifestnavn');
 const catalog=parseRentalManifest(await readSafeProjectFile(root,filename,{maxBytes:MAX_MANIFEST}),filename);
 return assemble(catalog,name=>readSafeProjectFile(root,name,{maxBytes:MAX_IMAGE}));
}
/** ZIP input is data-only and uses existing bounded ZIP safety checks. */
export async function readRentalArchive(bytes){
 if(!Buffer.isBuffer(bytes)||bytes.length>MAX_TOTAL)fail('ZIP er for stor');
 const entries=readSafeProjectZipEntries(bytes,{deployment:true,maxFiles:5000,maxFile:MAX_IMAGE,maxTotal:MAX_TOTAL+MAX_MANIFEST});if(entries.length>5000)fail('for mange ZIP-oppføringer');
 const files=new Map();let total=0;for(const e of entries){total+=e.bytes.length;if(total>MAX_TOTAL+MAX_MANIFEST)fail('ZIP-innhold er for stort');if(!e.name.endsWith('/'))files.set(e.name,e.bytes);}
 const names=['rentals.json','rentals.xml'].filter(n=>files.has(n));if(names.length!==1)fail('ZIP skal ha nøyaktig ett manifest');
 const catalog=parseRentalManifest(files.get(names[0]),names[0]);const refs=references(catalog);
 for(const name of files.keys())if(name!==names[0]&&!refs.has(name))fail('uventet ZIP-fil: '+name);
 return assemble(catalog,async name=>files.get(name));
}
/** Separate deployment archive: only published records and their media. */
export function buildRentalPrivateFiles({catalog,images}){
 const normalized=normalizeRentalCatalog(catalog);if(!(images instanceof Map))fail('bilder mangler');
 const published={...normalized,rentals:normalized.rentals.filter(r=>r.status==='published')};
 const files=new Map(RENTAL_IMPORT_DIRS.map(n=>[n,Buffer.alloc(0)]));let total=0;
 for(const r of published.rentals){for(const folder of ['images','documents','floorplans','videos'])files.set(RENTALS_ROOT+folder+'/'+r.id+'/',Buffer.alloc(0));}
 for(const name of references(published)){const b=imageBytes(images.get(name),name);total+=b.length;if(total>MAX_TOTAL)fail('bildematerialet er for stort');files.set(RENTALS_ROOT+name,b);}
 files.set(RENTALS_ROOT+RENTAL_MANIFEST,serializeRentalPublication(published));
 return files;
}
export function serializeRentalPublication(catalog){const normalized=normalizeRentalCatalog(catalog);const published={...normalized,rentals:normalized.rentals.filter(r=>r.status==='published')};const bytes=Buffer.from(JSON.stringify(published));if(bytes.length>MAX_MANIFEST)fail('publisert manifest er for stort');return bytes;}
export function rentalDeploymentZip(data){return writeZip([...buildRentalPrivateFiles(data)].map(([name,bytes])=>({name,bytes})),{privateFiles:true});}

/** The existing project catalogue is the source for separate publication. */
export async function readProjectRentalCatalogue(root,{allowEmpty=false}={}){
 const relative='project/property-feeds/Rentals';
 let folder;try{folder=await safeProjectPath(root,relative,{kind:'directory'});}catch(e){if(e.code==='ENOENT'&&allowEmpty)return {catalog:{format:RENTAL_FORMAT,version:1,rentals:[]},images:new Map()};if(e.code==='ENOENT')fail('mangler '+relative+'. Legg validert rentals.json eller rentals.xml og tilhørende images/ i mappen.');throw e;}
 const manifests=[];for(const name of ['rentals.json','rentals.xml']){try{await safeProjectPath(folder,name);manifests.push(name);}catch(e){if(e.code!=='ENOENT')throw e;}}
 if(!manifests.length&&allowEmpty)return {catalog:{format:RENTAL_FORMAT,version:1,rentals:[]},images:new Map()};
 if(manifests.length!==1)fail('forventer nøyaktig ett manifest i '+relative);
 return readRentalFolder(folder,manifests[0]);
}
