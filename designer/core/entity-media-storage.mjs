/** WSET entity-owned media v1: canonical private storage, safe legacy compatibility.
 * Only manually authored properties and furniture packages have entity folders.
 * Remote/XML listings are deliberately excluded from every operation here.
 */
import {copyFile,stat,readFile,writeFile,readdir,rm,rename} from 'node:fs/promises';
import {basename,extname,join} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {safeProjectPath,readSafeProjectFile} from './safe-project-path.mjs';

const propertyId=/^wset-[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const furnitureId=/^[a-z0-9][a-z0-9_-]{0,99}$/i;
const photoName=/^[0-9a-f-]{36}\.webp$/i;
const assetName=/^[a-zA-Z0-9_-]+\.(?:webp|jpe?g|png|avif)$/i;
const mediaSrc=/^\/assets\/([A-Za-z0-9_-]+\.(?:webp|jpe?g|png|avif))$/i;
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
export function entityRoot(kind,id){
 if(kind==='properties'&&propertyId.test(id))return `project/media/properties/${id.toLowerCase()}`;
 if(kind==='furniture'&&furnitureId.test(id))return `project/media/furniture/${id}`;
 throw Error('Ugyldig enhets-ID for medielagring.');
}
export async function ensureEntityFolders(root,kind,id){
 const base=entityRoot(kind,id);
 for(const rel of ['images','floorplans','documents','videos','thumbnails',...(kind==='furniture'?['products']:[])])
  await safeProjectPath(root,`${base}/${rel}`,{kind:'directory',create:true});
 return base;
}
async function immutableCopy(root,from,to){
 const bytes=await readSafeProjectFile(root,from,{maxBytes:35*1024*1024});
 const parts=to.split('/');await safeProjectPath(root,parts.slice(0,-1).join('/'),{kind:'directory',create:true});
 try{const existing=await readSafeProjectFile(root,to,{maxBytes:35*1024*1024});if(!existing.equals(bytes))throw Error('Media har samme filnavn, men ulikt innhold: '+to);return false;}
 catch(error){if(error.code!=='ENOENT')throw error;}
 const path=join(root,...parts),temp=path+'.stage-'+randomUUID();
 try{await writeFile(temp,bytes,{flag:'wx'});await copyFile(temp,path,1);return true;}
 catch(error){if(error.code==='EEXIST'){const existing=await readSafeProjectFile(root,to);if(existing.equals(bytes))return false;}throw error;}
 finally{await rm(temp,{force:true});}
}
// This is intentionally copy-first: old project URLs and undo history remain usable.
// A later explicit cleanup can remove stale compatibility copies after verification.
export async function reconcileEntityMedia(root,site,{includeProperties=true}={}){
 let copied=0,entities=0;
 for(const record of includeProperties?(site.propertyDrafts?.items||[]):[]){
  if(!propertyId.test(record?.id))continue;
  const base=await ensureEntityFolders(root,'properties',record.id);entities++;
  // Include both the editable draft and last approved publication snapshot.
  // A role change may move an image from photos to floorplans without ever
  // changing the stable image ID.
  const uniquePhotos=new Map();for(const photo of [...(record.data?.photos||[]),...(record.publication?.data?.photos||[])])uniquePhotos.set(JSON.stringify([photo.file,photo.role==='floorplan']),photo);
  for(const photo of uniquePhotos.values()){
   if(!photoName.test(photo.file))continue;
   const sub=photo.role==='floorplan'?'floorplans':'images';
   const target=`${base}/${sub}/${photo.file}`;
   try{await safeProjectPath(root,target);continue;}catch(e){if(e.code!=='ENOENT')throw e;}
   const alternate=`${base}/${sub==='floorplans'?'images':'floorplans'}/${photo.file}`;
   let source=`project/property-draft-images/${photo.file}`;
   try{await safeProjectPath(root,alternate);source=alternate;}catch(e){if(e.code!=='ENOENT')throw e;}
   try{if(await immutableCopy(root,source,target))copied++;}
   catch(e){if(e.code!=='ENOENT')throw e;throw Error('Bilde for egen bolig mangler: '+photo.file);}
  }
 }
 const registered=site.media?.items||[];
 const mediaIndex=new Map();for(const m of registered)for(const src of [m.src,...Object.values(m.variants||{}).flat()])if(!mediaIndex.has(src))mediaIndex.set(src,m);
 const imageItems=src=>mediaIndex.has(src)?[mediaIndex.get(src)]:[];
 for(const pack of site.furnitureCatalog?.packages||[]){
  if(!furnitureId.test(pack?.id))continue;
  const base=await ensureEntityFolders(root,'furniture',pack.id);entities++;
  const references=[];
  for(const src of [pack.media?.cover,...(pack.media?.gallery||[])])if(src)references.push({src,sub:'images'});
  for(const room of pack.rooms||[])for(const item of room.items||[])if(item.image){const roomId=furnitureId.test(room.id)?room.id:'room';references.push({src:item.image,sub:`products/${roomId}`});}
  for(const {src,sub} of references){
   const found=mediaSrc.exec(src);if(!found)continue;const filename=found[1];
   const original=`public/assets/${filename}`;
   try{if(await immutableCopy(root,original,`${base}/${sub}/${filename}`))copied++;}
   catch(e){if(e.code==='ENOENT')throw Error('Møbelbilde mangler: '+src);throw e;}
   for(const m of imageItems(src)){
    if(m.original&&/^project\/media\/originals\/[a-zA-Z0-9_-]+\.(?:jpe?g|png|webp|avif|tif|tiff)$/i.test(m.original)){
     if(await immutableCopy(root,m.original,`${base}/${sub}/originals/${basename(m.original)}`))copied++;
    }
    for(const variant of Object.values(m.variants||{}).flat()){
     const name=mediaSrc.exec(variant)?.[1];if(!name)continue;
     if(await immutableCopy(root,`public/assets/${name}`,`${base}/thumbnails/${name}`))copied++;
    }
   }
  }
 }
 return {entities,copied};
}
/** Relevant folders and file paths for a media entry, independent of category tags. */
export function entityMediaAssignments(site){
 const map=new Map(),add=(src,kind,id,name)=>{
  if(!mediaSrc.test(src||''))return;
  const names=map.get(src)||[];if(!names.some(x=>x.kind===kind&&x.id===id))names.push({kind,id,name});map.set(src,names);
 };
 for(const p of site.furnitureCatalog?.packages||[]){
  if(!furnitureId.test(p.id))continue;
  const display=p.title||p.name;const name=typeof display==='string'?display:display?.[site.defaultLanguage]||display?.no||display?.en||p.slug||p.id;
  for(const src of [p.media?.cover,...(p.media?.gallery||[])])add(src,'furniture',p.id,name);
  for(const room of p.rooms||[])for(const item of room.items||[])add(item.image,'furniture',p.id,name);
 }
 for(const media of site.media?.items||[]){
  const entity=media.entity;
  if(entity?.kind!=='furniture'||!furnitureId.test(entity.id))continue;
  const p=(site.furnitureCatalog?.packages||[]).find(x=>x.id===entity.id);
  if(!p)continue;
  const display=p.title||p.name,name=typeof display==='string'?display:display?.[site.defaultLanguage]||display?.no||display?.en||p.slug||p.id;
  add(media.src,'furniture',p.id,name);
 }
 return map;
}
