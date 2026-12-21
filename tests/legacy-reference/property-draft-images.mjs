import {randomUUID} from 'node:crypto';
import {writeFile,rm,stat} from 'node:fs/promises';
import {join,basename,extname} from 'node:path';
import {safeProjectPath,readSafeProjectFile} from '../../designer/core/safe-project-path.mjs';
import {entityRoot,ensureEntityFolders} from '../../designer/core/entity-media-storage.mjs';
export const DRAFT_IMAGE_DIR='project/property-draft-images';
export const draftImageName=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$/;
const formats=new Set(['jpeg','png','webp','heif','tiff','avif']);
const extensions=new Set(['.jpg','.jpeg','.png','.webp','.avif','.tif','.tiff']);
async function folder(root,create=false){return safeProjectPath(root,DRAFT_IMAGE_DIR,{kind:'directory',create});}
export async function readDraftImage(root,name,propertyId=null,role='photo'){
 if(typeof name!=='string'||!draftImageName.test(name))throw Error('Ugyldig boligbilde.');
 if(propertyId){
  const folder=entityRoot('properties',propertyId);
  // A photo can be reclassified as a floorplan in the editor. Read both
  // canonical destinations to keep existing previews and feeds working until
  // a safe copy-on-write reorganization on the next save.
  for(const sub of [role==='floorplan'?'floorplans':'images',role==='floorplan'?'images':'floorplans']){
   const scoped=`${folder}/${sub}/${name}`;
   try{return await readSafeProjectFile(root,scoped,{maxBytes:15*1024*1024});}catch(error){if(error.code!=='ENOENT')throw error;}
  }
 }
 return readSafeProjectFile(root,DRAFT_IMAGE_DIR+'/'+name,{maxBytes:15*1024*1024});
}
export async function verifyDraftPhotos(root,photos=[],propertyId=null){for(const p of photos)await readDraftImage(root,p.file,propertyId,p.role);}
export async function importDraftImages({root,sources,sharpModule,propertyId=null}={}){
 if(!Array.isArray(sources)||!sources.length||sources.length>100)throw Error('Velg 1–100 bilder om gangen.');
 const sharp=(sharpModule||await import('sharp')).default||sharpModule;const dir=propertyId?join(root,await ensureEntityFolders(root,'properties',propertyId),'images'):await folder(root,true),created=[],result=[];
 try{for(const source of sources){const st=await stat(source);if(!extensions.has(extname(source).toLowerCase())||!st.isFile()||st.size>30*1024*1024)throw Error('Velg et gyldig foto under 30 MB.');
 const img=sharp(source,{limitInputPixels:45_000_000,failOn:'error'});const meta=await img.metadata();if(!formats.has(meta.format)||!meta.width||!meta.height||meta.pages>1)throw Error('Ugyldig eller animert bilde.');
 const {data,info}=await img.rotate().resize({width:1920,height:1920,fit:'inside',withoutEnlargement:true}).webp({quality:85}).toBuffer({resolveWithObject:true});if(data.length>15*1024*1024)throw Error('Boligbildet er for stort.');
 const file=randomUUID()+'.webp',path=join(dir,file);await writeFile(path,data,{flag:'wx'});created.push(path);result.push({file,name:basename(source).replace(/[<>\x00-\x1f]/g,'_').slice(0,200),width:info.width,height:info.height,role:'photo'});
 }return result;}catch(e){await Promise.all(created.map(p=>rm(p,{force:true}).catch(()=>{})));throw e;}
}
