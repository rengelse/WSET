/** Conservative cleanup: only generated, unreferenced derivatives of a CLOSED
 * project, never originals, videos, template media, or historical references. */
import {readdir,rename,rm,stat} from 'node:fs/promises';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {safeProjectPath,readSafeProjectFile,canonicalDirectory} from './safe-project-path.mjs';
import {withProjectLock} from './project-storage.mjs';
import {exportEditableProject} from './project-archive.mjs';
import {projectInputFingerprint} from './project-integrity.mjs';
const generated=/^(photo-[0-9a-f]{8}-[0-9a-f]{3})(?:-(?:hero|card|portrait|gallery)-\d+)?\.webp$/i;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
async function scanText(base,relative,used,stems,{all=false}={}){
 const dir=await safeProjectPath(base,relative,{kind:'directory'}).catch(e=>{if(e.code==='ENOENT')return null;throw e;});if(!dir)return;
 for(const entry of await readdir(dir,{withFileTypes:true})){
  const name=relative+'/'+entry.name;if(entry.isSymbolicLink())throw Error('Lenke i referansekontroll: '+name);
  if(entry.isDirectory()){if(!['node_modules','dist','.git','.astro'].includes(entry.name)&&!['project/template-previews','project/media/originals','project/property-draft-images','project/property-feeds/Existing/images','project/backups'].includes(name))await scanText(base,name,used,stems,{all});continue;}
  if(!entry.isFile())throw Error('Ugyldig filtype: '+name);
  if(!(all?/\.json$/i:/\.(?:json|mjs|cjs|js|ts|tsx|jsx|astro|html|php|css|scss|xml|svg|txt|md|yml|yaml)$/i).test(entry.name))continue;
  const text=(await readSafeProjectFile(base,name,{maxBytes:65*1024*1024})).toString('utf8').toLowerCase();
  for(const stem of stems)if(!used.has(stem)&&text.includes(stem))used.add(stem);
 }
}
export async function mediaCleanupCandidates({root,backupRoot,projectId}){
 if(!uuid.test(projectId||''))throw Error('Ugyldig prosjekt-ID.');
 const assets=await safeProjectPath(root,'public/assets',{kind:'directory'}),entries=await readdir(assets,{withFileTypes:true});
 const files=entries.filter(e=>e.isFile()&&generated.test(e.name)).map(e=>({name:e.name,stem:e.name.match(generated)[1].toLowerCase()}));
 const stems=new Set(files.map(f=>f.stem)),used=new Set();if(!files.length)return [];
 for(const dir of ['project','src','public','server','scripts','site-tools','modules','config','storage'])await scanText(root,dir,used,stems);
 await scanText(root,'project/backups',used,stems,{all:true});
 await scanText(backupRoot,projectId+'/Content',used,stems,{all:true});
 const result=[];for(const f of files)if(!used.has(f.stem)){const path=await safeProjectPath(root,'public/assets/'+f.name);result.push({name:f.name,bytes:(await stat(path)).size});}return result.sort((a,b)=>a.name.localeCompare(b.name));
}
export async function quarantineMedia({root,backupRoot,projectId,name,expected}){
 const base=await canonicalDirectory(root);
 return withProjectLock(base,async()=>{
  const before=await projectInputFingerprint(base),files=await mediaCleanupCandidates({root:base,backupRoot,projectId});
  if(JSON.stringify(files)!==JSON.stringify(expected))throw Error('Medieinventaret er endret. Kjør kontrollen på nytt.');
  if(!files.length)return {count:0,bytes:0};
  const dir=await safeProjectPath(backupRoot,projectId+'/Recovery',{kind:'directory',create:true}),id=randomUUID();
  const backup=await exportEditableProject({root:base,destination:join(dir,`WSET-backup-cleanup-${id}.zip`),name,backup:true});
  if((await projectInputFingerprint(base)).digest!==before.digest)throw Error('Prosjektet ble endret under sikkerhetskopiering. Ingen medier flyttet.');
  const quarantine=await safeProjectPath(backupRoot,projectId+'/Quarantine/'+id,{kind:'directory',create:true}),moved=[];
  try{for(const f of files){const source=await safeProjectPath(base,'public/assets/'+f.name);await rename(source,join(quarantine,f.name));moved.push(f.name);}}
  catch(error){const failures=[];for(const file of moved.reverse())try{await rename(join(quarantine,file),join(base,'public/assets',file));}catch(e){failures.push(e);}if(failures.length)throw new AggregateError([error,...failures],'Medieopprydding og tilbakeføring feilet. Gjenopprett sikkerhetskopien.');await rm(quarantine,{recursive:true,force:true});throw error;}
  return {count:files.length,bytes:files.reduce((sum,f)=>sum+f.bytes,0),backup:backup.path,quarantine};
 });
}
