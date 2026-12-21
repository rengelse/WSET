/** Read the existing private publication ZIP as data only. Never extract or execute HTML. */
import {createHash} from 'node:crypto';
import {readSafeProjectZipEntries} from './project-archive.mjs';
import {catalogReferences,validateDatabaseCatalog,restoreFurnitureAssets} from './furniture-database.mjs';
const prefix='Interior/Furniture/';
const manifest=prefix+'wset-furniture-catalog.json';
const safeId=/^[a-z][a-z0-9-]{1,95}$/;
const image=/^\/assets\/[a-zA-Z0-9_-]{1,200}\.(?:webp|jpg|jpeg|png|avif)$/;
const sha=b=>createHash('sha256').update(b).digest('hex');
function imageSignature(b,ext){if(b.length<12||b.length>15*1024*1024)return false;switch(ext){case 'png':return b.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex'));case 'jpeg':case 'jpg':return b[0]===255&&b[1]===216&&b[2]===255;case 'webp':return b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP';case 'avif':return b.toString('ascii',4,8)==='ftyp'&&['avif','avis'].includes(b.toString('ascii',8,12));default:return false;}}
export function readPrivateFurnitureArchive(bytes){
 const entries=readSafeProjectZipEntries(bytes,{deployment:true,maxFiles:1500,maxFile:30*1024*1024,maxTotal:80*1024*1024});
 const files=new Map(entries.filter(e=>!e.name.endsWith('/')).map(e=>[e.name,e.bytes]));
 if(!files.has(manifest))return null;
 for(const name of files.keys())if(name!==manifest&&!/^Interior\/Furniture\/packages\/[a-z][a-z0-9-]{1,95}\/(?:package\.json|images\/[a-zA-Z0-9_-]{1,200}\.(?:webp|jpg|jpeg|png|avif)|fragments\/[a-zA-Z0-9-]{2,16}\/(?:card|detail)\.html)$/.test(name))throw Error('Ukjent fil i privat møbelarkiv: '+name);
 const parse=name=>{const b=files.get(name);if(!b||b.length>1200000)throw Error('Mangler gyldig JSON i møbelarkivet.');return JSON.parse(b.toString('utf8'));};
 const head=parse(manifest);if(head.format!=='wset-furniture-catalog-v2'||head.version!==2||!Array.isArray(head.suppliers)||!Array.isArray(head.packages)||head.suppliers.length>150||head.packages.length>1000)throw Error('Ugyldig privat møbelarkiv.');
 const suppliers=head.suppliers.map(s=>({...s,status:'active',email:'',phone:''}));
 const packages=head.packages.map(ref=>{if(!safeId.test(ref.id||'')||ref.file!==`packages/${ref.id}/package.json`)throw Error('Ugyldig pakkepeker i møbelarkivet.');const raw=parse(prefix+ref.file);if(raw.format!=='wset-furniture-package-v1'||raw.id!==ref.id||raw.slug!==ref.slug)throw Error('Pakkeidentitet samsvarer ikke.');const {format,...p}=raw;return {...p,status:p.isDemo===true&&p.status==='published'?'published':'draft'};});
 const catalog=validateDatabaseCatalog({version:1,suppliers,packages}),assets={},media=new Map();
 for(const [src,owners] of catalogReferences(catalog)){
  if(!image.test(src))throw Error('Ugyldig bilde i møbelarkiv.');const name=src.slice(8),candidates=[...owners].map(id=>files.get(prefix+`packages/${id}/images/${name}`)).filter(Boolean);
  // Supplier logos can occur in package images; no arbitrary path resolution.
  if(!candidates.length)for(const p of packages){const b=files.get(prefix+`packages/${p.id}/images/${name}`);if(b)candidates.push(b);}
  if(!candidates.length)throw Error('Mangler bilde i privat møbelarkiv: '+src);const digest=sha(candidates[0]);if(candidates.some(b=>sha(b)!==digest))throw Error('Motstridende bilder i privat møbelarkiv: '+src);
  const ext=name.split('.').at(-1);if(!imageSignature(candidates[0],ext))throw Error('Ugyldig bildetype eller størrelse i møbelarkiv: '+src);const asset=digest+'.'+ext;assets[src]=asset;media.set(asset,candidates[0]);
 }
 return {catalog,assets,media};
}
export function mergePrivateFurnitureCatalog(existing,incoming){
 const next=structuredClone(existing||{version:1,suppliers:[],packages:[]});
 // Exact ID preservation. An existing record is never overwritten silently.
 for(const kind of ['suppliers','packages'])for(const record of incoming[kind]){const old=next[kind].find(r=>r.id===record.id);if(old){if(JSON.stringify(old)!==JSON.stringify(record))throw Error('Eksisterende møbel-ID har annet innhold: '+record.id+'. Avklar manuelt.');continue;}if(kind==='suppliers'&&next.suppliers.some(s=>s.name.toLowerCase()===record.name.toLowerCase()))throw Error('Leverandørnavnet finnes med en annen ID: '+record.name);next[kind].push(structuredClone(record));}
 validateDatabaseCatalog(next);return next;
}
export async function restorePrivateFurnitureArchive(root,archive,recheck){return restoreFurnitureAssets({root,snapshot:archive,client:{download:async asset=>{const b=archive.media.get(asset);if(!b)throw Error('Mangler arkivbilde.');return b;}},recheck});}
