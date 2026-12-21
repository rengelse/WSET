'use strict';
const {open,lstat}=require('node:fs/promises');
const {constants}=require('node:fs');
const {createHash}=require('node:crypto');
const {basename}=require('node:path');
const identity=s=>[s.dev,s.ino,s.size,s.mtimeMs,s.ctimeMs].join(':');
// Stream the installer, including cached downloads. Do not trust the download event alone.
async function verifyInstaller(file,{installer,size,sha512}){
 if(typeof file!=='string'||basename(file)!==installer||!Number.isSafeInteger(size)||size<2||!/^[A-Za-z0-9+/]{86}==$/.test(sha512||''))throw Error('Ugyldig installasjonspakke.');
 const before=await lstat(file);if(!before.isFile()||before.isSymbolicLink()||before.size!==size)throw Error('Installasjonspakkens størrelse eller filtype er ugyldig.');
 const handle=await open(file,constants.O_RDONLY|(constants.O_NOFOLLOW||0));
 try{
  if(identity(before)!==identity(await handle.stat()))throw Error('Installasjonspakken er endret.');
  const hash=createHash('sha512');let count=0,magic=Buffer.alloc(0);
  for await(const chunk of handle.createReadStream({autoClose:false,start:0,end:size-1})){if(magic.length<2)magic=Buffer.concat([magic,chunk.subarray(0,2-magic.length)]);count+=chunk.length;hash.update(chunk);}
  if(count!==size||magic.toString()!=='MZ'||hash.digest('base64')!==sha512||identity(before)!==identity(await handle.stat())||identity(before)!==identity(await lstat(file)))throw Error('Installasjonspakkens integritetskontroll feilet.');
  return true;
 }finally{await handle.close();}
}
module.exports={verifyInstaller};
