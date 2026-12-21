import {lstat,realpath,mkdir,open} from 'node:fs/promises';
import {constants} from 'node:fs';
import {resolve,relative,join,isAbsolute,sep} from 'node:path';

export const samePath=(a,b)=>relative(a,b)==='';
export function inside(root,path){const rel=relative(root,path);return !!rel&&!isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+sep);}
function unsafe(){const error=Error('Utrygg prosjektsti.');error.code='WSET_UNSAFE_PATH';return error;}
// WSET projects and archives must remain portable to Windows, regardless of the host.
export function isPortablePathComponent(name){
 return typeof name==='string'&&!!name&&name!=='.'&&name!=='..'&&!/[<>:"|?*\\/\x00-\x1f\x7f]/.test(name)&&!/[. ]$/.test(name)&&!/^(?:con|prn|aux|nul|conin\$|conout\$|com[1-9¹²³]|lpt[1-9¹²³])(?: *\.| *$)/i.test(name);
}
function partsFor(path){
 if(typeof path!=='string'||!path||isAbsolute(path)||/[:\\\x00-\x1f]/.test(path))throw unsafe();
 const parts=path.split('/');if(parts.some(p=>!isPortablePathComponent(p)))throw unsafe();return parts;
}
export async function canonicalDirectory(root){
 const path=resolve(root),st=await lstat(path),actual=await realpath(path);
 if(!st.isDirectory()||st.isSymbolicLink()||!samePath(path,actual))throw unsafe();return actual;
}
// Check every component, not just the final file; Windows junctions are links too.
export async function safeProjectPath(root,path,{kind='file',create=false}={}){
 const base=await canonicalDirectory(root),parts=partsFor(path);let current=base;
 for(const [i,part] of parts.entries()){
  current=join(current,part);const directory=i<parts.length-1||kind==='directory';
  if(directory&&create)await mkdir(current).catch(e=>{if(e.code!=='EEXIST')throw e;});
  const st=await lstat(current),actual=await realpath(current);
  if(st.isSymbolicLink()||!samePath(current,actual)||!inside(base,actual)||(directory?!st.isDirectory():!st.isFile()))throw unsafe();
 }
 return current;
}
export async function openSafeProjectFile(root,path,{maxBytes=Infinity}={}){
 const file=await safeProjectPath(root,path),before=await lstat(file);
 if(before.size>maxBytes)throw unsafe();
 const handle=await open(file,constants.O_RDONLY|(constants.O_NOFOLLOW||0));
 try{const st=await handle.stat();if(!st.isFile()||st.size>maxBytes||st.dev!==before.dev||st.ino!==before.ino||!samePath(file,await safeProjectPath(root,path)))throw unsafe();return {handle,size:st.size};}catch(error){await handle.close();throw error;}
}
export async function readSafeProjectFile(root,path,{maxBytes=Infinity}={}){
 const {handle,size}=await openSafeProjectFile(root,path,{maxBytes});
 try{
  const before=await handle.stat();if(before.size!==size)throw unsafe();
  // Read at most the validated size; never allocate from a growing file.
  const bytes=Buffer.alloc(size);let offset=0;
  while(offset<size){const {bytesRead}=await handle.read(bytes,offset,size-offset,offset);if(!bytesRead)throw unsafe();offset+=bytesRead;}
  const after=await handle.stat();if(after.size!==size||after.mtimeMs!==before.mtimeMs||after.ctimeMs!==before.ctimeMs)throw unsafe();
  return bytes;
 }finally{await handle.close();}
}
