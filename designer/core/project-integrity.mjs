/** Content-addressed inventory. No imported code is executed. */
import {createHash} from 'node:crypto';
import {readdir,lstat,open} from 'node:fs/promises';
import {join} from 'node:path';
import {constants} from 'node:fs';
import {canonicalDirectory,safeProjectPath,openSafeProjectFile} from './safe-project-path.mjs';
const ignored=new Set(['node_modules','dist','exports','.astro','.git','preview-offline','_migration-backup-v101','backups','.wset-write.lock','.wset-recovery.lock','.wset-save-journal.json','assistant-private-staging','.wset-local-project.json']);
const staged=new Set(['public/smart-assistant.js','public/smart-assistant-live.js','public/smart-assistant.css']);
const roots=new Set(['src','public','server','scripts','project','site-tools','modules','config','storage']);
const rootFiles=/^(?:package(?:-lock)?\.json|astro\.config\.[a-z]+|tsconfig\.json|\.npmrc|\.env(?:\..*)?)$/;
const sha=b=>createHash('sha256').update(b).digest('hex');
const identity=s=>[s.dev,s.ino,s.size,s.mtimeMs,s.ctimeMs].join(':');
async function inventory(root,{module=false}={}){
 const base=await canonicalDirectory(root),entries=[];let total=0;
 async function walk(rel=''){
  const dir=rel?await safeProjectPath(base,rel,{kind:'directory'}):base;
  const list=await readdir(dir,{withFileTypes:true});
  for(const entry of list.sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)){
   const name=rel?rel+'/'+entry.name:entry.name;
   if((!rel&&!module&&['publish','backup','.wset-publish-transaction'].includes(entry.name.toLowerCase()))||ignored.has(entry.name)||/^\.(?:website-|wset-save-stage-|wset-image-stage-).*\.tmp$/.test(entry.name)||(!module&&staged.has(name)))continue;
   if(!module&&!rel&&!(roots.has(entry.name)||rootFiles.test(entry.name)))continue;
   if(!module&&name.startsWith('project/template-previews/'))continue;
   if(entry.isSymbolicLink())throw Error('Usikker fil i innholdsinventar: '+name);
   if(entry.isDirectory()){await walk(name);continue;}
   if(!entry.isFile())throw Error('Ugyldig filtype: '+name);
   const {handle,size}=await openSafeProjectFile(base,name,{maxBytes:512*1024*1024});
   try{
    total+=size;if(total>4*1024*1024*1024||entries.length>=30000)throw Error('Prosjektets innholdsinventar overskrider sikkerhetsgrensen.');
    const before=await handle.stat(),hash=createHash('sha256');let count=0;
    if(size)for await(const chunk of handle.createReadStream({autoClose:false,start:0,end:Math.max(0,size-1)})){count+=chunk.length;hash.update(chunk);}
    const after=await handle.stat(),current=await lstat(join(base,...name.split('/')));
    if(count!==size||identity(before)!==identity(after)||identity(before)!==identity(current))throw Error('Prosjektfilen endret seg under kontroll: '+name);
    entries.push({name,size,sha256:hash.digest('hex')});
   }finally{await handle.close();}
  }
 }
 await walk();return entries;
}
export async function projectInputFingerprint(root,{moduleRoot=null}={}){
 const files=await inventory(root),projectDigest=sha(JSON.stringify(files));
 const moduleDigest=moduleRoot?sha(JSON.stringify(await inventory(moduleRoot,{module:true}))):null;
 return {projectDigest,moduleDigest,digest:sha(JSON.stringify({schema:1,projectDigest,moduleDigest})),codeDigest:sha(JSON.stringify({schema:1,files:files.filter(row=>row.name!=='project/website.json'),moduleDigest})),files:files.length};
}
// A status check needs only the digest, not a 512 MiB ZIP buffer.
export async function archiveDigest(path,maxBytes=512*1024*1024){
 const before=await lstat(path);if(!before.isFile()||before.isSymbolicLink()||before.size<22||before.size>maxBytes)throw Error('Ugyldig eller for stor ZIP-fil.');
 const handle=await open(path,constants.O_RDONLY|(constants.O_NOFOLLOW||0));
 try{if(identity(before)!==identity(await handle.stat()))throw Error('ZIP-filen ble endret.');const hash=createHash('sha256');let count=0;for await(const chunk of handle.createReadStream({autoClose:false,start:0,end:before.size-1})){hash.update(chunk);count+=chunk.length;}if(count!==before.size||identity(before)!==identity(await handle.stat())||identity(before)!==identity(await lstat(path)))throw Error('ZIP-filen ble endret.');return hash.digest('hex');}finally{await handle.close();}
}
export async function exportMatches(info,project,moduleRoot=null){
 if(!info||info.universalTest||info.root!==project.root||info.revision!==JSON.stringify(project.site)||info.moduleRoot!==moduleRoot||!info.inputDigest)return false;
 try{
  if(info.inputDigest!==(await projectInputFingerprint(project.root,{moduleRoot})).digest)return false;
  if(!Array.isArray(info.digests)||info.digests.length!==2||!info.publicZip||!info.privateZip)return false;
  return await archiveDigest(info.publicZip)===info.digests[0]&&await archiveDigest(info.privateZip)===info.digests[1];
 }catch{return false;}
}
