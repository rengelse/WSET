// Distribute a signed snapshot using the existing project importer. The installed project
// is the working copy, not a cache: never replace it with a new server snapshot.
import {mkdir,mkdtemp,writeFile,readFile,lstat,rename,rm} from 'node:fs/promises';
import {join,basename} from 'node:path';
import {createReadStream} from 'node:fs';
import {createHash} from 'node:crypto';
import {importEditableProject} from './project-archive.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
const hashFile=async path=>{const h=createHash('sha256');for await(const bytes of createReadStream(path))h.update(bytes);return h.digest('hex');};
const idOk=x=>typeof x==='string'&&/^[a-z][a-z0-9.-]{0,128}$/.test(x);
const versionOk=x=>typeof x==='string'&&/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(x)&&x.length<=80;
const marker='.wset-distribution.json';
const folder=id=>'LPM-'+hash(id);
export async function projectBinding(root){
 try{const f=join(root,marker),s=await lstat(f);if(!s.isFile()||s.isSymbolicLink()||s.size>4096)throw Error('Ugyldig prosjektbinding.');const x=JSON.parse(await readFile(f,'utf8'));if(x.schema!==1||!idOk(x.id)||!versionOk(x.version)||!/^[a-f0-9]{64}$/.test(x.sha256)||basename(root)!==folder(x.id))throw Error('Ugyldig prosjektbinding.');return x;}
 catch(e){if(e.code==='ENOENT'&&!basename(root).startsWith('LPM-'))return null;throw e;}
}
export async function filterDistributedProjects(result,{allowed=[],allowLocal=false}={}){
 const items=[],issues=[...(result.issues||[])];for(const p of result.items){try{const binding=await projectBinding(p.root);if(binding?allowed.includes(binding.id):allowLocal)items.push({...p,distribution:binding});}catch(e){issues.push('Prosjektbinding kunne ikke verifiseres: '+basename(p.root));}}return {...result,items,issues};
}
export async function syncProjects({runtime,allowed,stillAllowed,workspace,capacity,commit=fn=>fn(),onProgress=()=>{},importer=importEditableProject}){
 const rows=[];const record=row=>{rows.push(row);onProgress(row);};if(!allowed.length)return rows;
 const check=()=>{if(!stillAllowed())throw Error('Prosjekttildelingen eller økten er endret.');};
 const catalog=await runtime.projectCatalog();check();
 if(!Array.isArray(catalog)||new Set(catalog.map(r=>r.project)).size!==catalog.length)throw Error('Ugyldig prosjektkatalog.');
 for(const id of allowed){check();const row=catalog.find(r=>r.project===id);if(!row){record({id,status:'unavailable'});continue;}
  try{if(!idOk(id)||!versionOk(row.version)||!/^[a-f0-9]{64}$/.test(row.sha256))throw Error('Ugyldig prosjektmetadata.');const paths=workspace.state().paths;const dest=join(paths.projects,folder(id));
   const existing=async()=>{for(const path of [dest,join(paths.archive,folder(id))]){try{const s=await lstat(path);if(!s.isDirectory()||s.isSymbolicLink())throw Error('Prosjektmappen er ikke en ordinær mappe.');const m=await projectBinding(path);if(m.id!==id)throw Error('Prosjektidentiteten samsvarer ikke.');return {path,m};}catch(e){if(e.code!=='ENOENT')throw e;try{await lstat(path);throw Error('Prosjektbinding mangler. Eksisterende filer beholdes.');}catch(x){if(x.code!=='ENOENT')throw x;}}}return null;};
   const old=await existing();if(old){record({id,name:row.name,version:row.version,installedVersion:old.m.version,status:old.m.sha256===row.sha256?'installed':'update-available',root:old.path});continue;}
   onProgress({id,name:row.name,version:row.version,status:'downloading'});
   // Staging is hidden and on the same filesystem; never expose an unbound imported project.
   await mkdir(paths.projects,{recursive:true});const staging=await mkdtemp(join(paths.projects,'.wset-delivery-'));try{const archive=join(staging,'source.zip');if(typeof runtime.downloadProjectToFile==='function'){await runtime.downloadProjectToFile(row,archive);if((await lstat(archive)).size!==row.size||await hashFile(archive)!==row.sha256)throw Error('Prosjektpakkens kontrollsum stemmer ikke.');}else{const bytes=await runtime.downloadProject(row);if(!Buffer.isBuffer(bytes)||bytes.length!==row.size||hash(bytes)!==row.sha256)throw Error('Prosjektpakkens kontrollsum stemmer ikke.');await writeFile(archive,bytes,{flag:'wx',mode:0o600});}check();onProgress({id,name:row.name,version:row.version,status:'installing'});const imported=await importer({archive,projectsDir:staging,requireProject:true});await writeFile(join(imported.root,marker),JSON.stringify({schema:1,id,version:row.version,sha256:row.sha256}),{flag:'wx',mode:0o600});
    await commit(async()=>{check();if(workspace.state().paths.projects!==paths.projects)throw Error('Arbeidsområdet er endret.');if(await existing())throw Error('Prosjektet finnes allerede. Eksisterende filer beholdes.');await capacity();check();await rename(imported.root,dest);await workspace.register(dest);});record({id,name:row.name,version:row.version,installedVersion:row.version,status:'installed',root:dest});
   }finally{await rm(staging,{recursive:true,force:true});}
  }catch(e){check();record({id,name:row.name,version:row.version,status:'error',error:e.message});}
 }
 return rows;
}

// Dashboard-only projection; never grants rights or mutates working copies.
export function assignedProjectStatus({allowed=[],items=[],rows=[]}={}){
 const byId=new Map(rows.map(r=>[r.id,r]));const local=new Map(items.filter(p=>p.distribution).map(p=>[p.distribution.id,p]));
 return [...new Set(allowed)].map(id=>{const row=byId.get(id),p=local.get(id),binding=p?.distribution;const status=row?.status|| (binding?'installed':'pending');
  return {id,name:row?.name||p?.name||id,status:status==='installed'&&!binding?'pending':status,version:row?.version||null,installedVersion:binding?.version||null,local:!!binding,archived:!!p?.archived,error:row?.error||null};});
}
