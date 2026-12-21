import {mkdir,writeFile,rename,rm} from 'node:fs/promises';
import {join,dirname,resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
import {canonicalDirectory,safeProjectPath} from './safe-project-path.mjs';
export async function writeSafeReport(root,file,bytes,maxBytes){
 if(!Buffer.isBuffer(bytes)||bytes.length>maxBytes)throw Error('Rapport for stor.');
 const absolute=resolve(root);await canonicalDirectory(dirname(absolute));
 await mkdir(absolute,{mode:0o700}).catch(e=>{if(e.code!=='EEXIST')throw e;});const base=await canonicalDirectory(absolute);
 const check=async()=>{await canonicalDirectory(base);try{await safeProjectPath(base,file);}catch(e){if(e.code!=='ENOENT')throw e;}};
 await check();const tempName='.'+randomUUID()+'.tmp',temp=join(base,tempName);
 try{await writeFile(temp,bytes,{mode:0o600,flag:'wx'});await check();await safeProjectPath(base,tempName);await rename(temp,join(base,file));}finally{await canonicalDirectory(base);await rm(temp,{force:true});}
}
