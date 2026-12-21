/** Standalone furniture package data/archive contract.
 * ZIP: furniture.json + optional images/*.jpg|png|webp|avif.
 * Assets are validated and registered by the host before catalogue sync.
 */
import {readSafeProjectZipEntries} from './project-archive.mjs';
const imageRef=/^images\/[a-zA-Z0-9_-]+\.(?:jpe?g|png|webp|avif)$/i;
const sourcePattern=/^[a-z0-9][a-z0-9._-]{1,89}$/;
export function parseFurnitureArchive(bytes){
 if(!Buffer.isBuffer(bytes)||bytes.length>80*1024*1024)throw Error('Møbelpakke-ZIP må være under 80 MB.');
 const entries=readSafeProjectZipEntries(bytes,{deployment:true});
 if(entries.length>201)throw Error('For mange filer i møbelpakken.');
 const files=new Map();let imageSize=0;
 for(const e of entries){
  if(e.name!=='furniture.json'&&!imageRef.test(e.name))throw Error('Ukjent fil i møbelpakke-ZIP: '+e.name);
  if(files.has(e.name.toLowerCase()))throw Error('Duplisert filnavn i møbelpakke-ZIP.');
  if(e.name!=='furniture.json'){imageSize+=e.bytes.length;if(e.bytes.length>30*1024*1024)throw Error('Et bilde overskrider 30 MB.');}
  files.set(e.name.toLowerCase(),e.bytes);
 }
 if(imageSize>75*1024*1024)throw Error('Møbelpakke-ZIP inneholder for mange bilder.');
 const manifest=files.get('furniture.json');if(!manifest||manifest.length>1200000)throw Error('Mangler gyldig furniture.json i ZIP-filen.');
 let parsed;try{parsed=JSON.parse(manifest.toString('utf8'));}catch{throw Error('Ugyldig JSON i furniture.json.');}
 if(parsed.version!==1||!Array.isArray(parsed.suppliers)||!Array.isArray(parsed.packages)||parsed.suppliers.length>100||parsed.packages.length>500)throw Error('Ugyldig møbelpakke-manifest.');
 if(parsed.sourceId&&!sourcePattern.test(parsed.sourceId))throw Error('Ugyldig kilde-ID i møbelpakken.');
 const used=new Set();
 for(const pack of parsed.packages){
  for(const ref of [pack?.media?.cover,...(pack?.media?.gallery||[]),...(pack?.rooms||[]).flatMap(r=>(r.items||[]).map(i=>i.image).filter(Boolean))]){
   if(!ref||String(ref).startsWith('/assets/'))continue;
   if(!imageRef.test(ref)||!files.has(ref.toLowerCase()))throw Error('Bilde mangler fra ZIP eller har utrygt filnavn: '+String(ref).slice(0,100));
   used.add(ref.toLowerCase());
  }
 }
 return {sourceId:parsed.sourceId||'',feed:{version:1,suppliers:parsed.suppliers,packages:parsed.packages},images:[...used].map(name=>({name,bytes:files.get(name)}))};
}
