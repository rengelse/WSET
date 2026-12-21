import {randomUUID} from 'node:crypto';
import {open,writeFile,lstat,rename,rm} from 'node:fs/promises';
import {join,extname,basename} from 'node:path';
import {constants} from 'node:fs';
import {safeProjectPath} from './safe-project-path.mjs';
import {validVideoContainer} from './video-container.mjs';
export const MAX_HERO_VIDEO=60*1024*1024;
export async function importHeroVideo(root,source){
 const ext=extname(source).toLowerCase(),st=await lstat(source);if(!st.isFile()||st.isSymbolicLink()||st.size<16||st.size>MAX_HERO_VIDEO||!['.mp4','.webm'].includes(ext))throw Error('Velg en lokal MP4- eller WebM-video på maksimalt 60 MiB.');
 // Validate the destination first, without creating directories for invalid files.
 await safeProjectPath(root,'public/assets',{kind:'directory'});
 const handle=await open(source,constants.O_RDONLY|(constants.O_NOFOLLOW||0));let bytes;try{const current=await handle.stat();if(!current.isFile()||current.size>MAX_HERO_VIDEO||current.dev!==st.dev||current.ino!==st.ino)throw Error('Videofilen er endret.');bytes=Buffer.alloc(current.size);let offset=0;while(offset<bytes.length){const {bytesRead}=await handle.read(bytes,offset,bytes.length-offset,offset);if(!bytesRead)throw Error('Videofilen er endret.');offset+=bytesRead;}if((await handle.stat()).size!==current.size)throw Error('Videofilen er endret.');}finally{await handle.close();}
 if(bytes.length>MAX_HERO_VIDEO||!validVideoContainer(bytes,ext))throw Error('Ugyldig videofil. Filen må inneholde et gyldig MP4- eller WebM-videospor.');
 const folder=await safeProjectPath(root,'public/assets/videos',{kind:'directory',create:true});
 const label=basename(source,extname(source)).normalize('NFKD').replace(/[^a-zA-Z0-9_-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,40)||'video';
 const name='hero-'+label+'-'+randomUUID()+ext,temp=join(folder,'.'+randomUUID()+'.tmp');
 try{await writeFile(temp,bytes,{flag:'wx'});await rename(temp,join(folder,name));}finally{await rm(temp,{force:true});}return '/assets/videos/'+name;
}
