import {createHash,randomUUID} from 'node:crypto';
import {stat,readdir,writeFile,rename,unlink} from 'node:fs/promises';
import {join} from 'node:path';
import {safeProjectPath,readSafeProjectFile} from './safe-project-path.mjs';
const VIDEO=/^\/assets\/videos\/[a-zA-Z0-9_-]+\.(?:mp4|webm)$/i;
const CACHE='video-thumbnails-v1',MAX_ENTRIES=256,MAX_DATA=120000;
export const videoRevision=info=>`${info.size}:${info.mtimeMs}:${info.ctimeMs}:${info.ino}`;
export const validThumbnail=r=>r&&Number.isFinite(r.duration)&&r.duration>0&&typeof r.image==='string'&&r.image.length<=MAX_DATA&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(r.image);
// Cache is expendable, outside the workspace, and never authoritative project data.
export async function videoThumbnailCache({dataRoot,projectRoot,request,limit=MAX_ENTRIES}){
 try{
  const {root,src,revision,value}=request||{};if(root!==projectRoot||!VIDEO.test(src||'')||typeof revision!=='string')return null;
  const file=await safeProjectPath(projectRoot,'public'+src);if(videoRevision(await stat(file))!==revision)return null;
  const key=createHash('sha256').update(JSON.stringify([projectRoot,src,revision])).digest('hex')+'.json';
  const dir=await safeProjectPath(dataRoot,CACHE,{kind:'directory',create:true});
  if(value===undefined){const bytes=await readSafeProjectFile(dir,key,{maxBytes:MAX_DATA+256});const result=JSON.parse(bytes.toString('utf8'));return validThumbnail(result)?{image:result.image,duration:result.duration}:null;}
  if(!validThumbnail(value))return null;
  const temporary=join(dir,'.'+randomUUID()+'.tmp');try{await writeFile(temporary,JSON.stringify({image:value.image,duration:value.duration}),{flag:'wx'});await rename(temporary,join(dir,key));}finally{await unlink(temporary).catch(()=>{});}
  const entries=(await readdir(dir,{withFileTypes:true})).filter(e=>e.isFile()&&/^[a-f0-9]{64}\.json$/.test(e.name));
  if(entries.length>limit){const rows=(await Promise.all(entries.map(async e=>({name:e.name,mtime:(await stat(join(dir,e.name)).catch(()=>null))?.mtimeMs??0})))).sort((a,b)=>a.mtime-b.mtime||a.name.localeCompare(b.name));for(const row of rows.slice(0,entries.length-limit))await unlink(join(dir,row.name)).catch(()=>{});}
  return true;
 }catch{return null;}
}
