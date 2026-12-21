/** One durable workspace, created directly in the current layout. */
import * as fs from 'node:fs/promises';
import {createReadStream,constants} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import {join,resolve,relative,dirname,basename,isAbsolute,sep} from 'node:path';
const dirs={projects:'Projects',templates:'Templates',modules:'Modules',backups:'Backups',exports:'Exports',archive:'Archive',settings:'Settings',system:'System',registry:'System/Registry',cache:'System/Cache',temp:'System/Temp',logs:'System/Logs'};
const generated=new Set(['node_modules','.astro','dist','preview-offline']);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const within=(root,p)=>{const r=relative(root,p);return !r||(!isAbsolute(r)&&r!=='..'&&!r.startsWith('..'+sep));};
const exists=async p=>{try{return await fs.lstat(p);}catch(e){if(e.code==='ENOENT')return null;throw e;}};
const json=async(p,fallback=null)=>{try{return JSON.parse(await fs.readFile(p,'utf8'));}catch(e){if(e.code==='ENOENT')return fallback;throw e;}};
export async function atomicJson(file,value){await fs.mkdir(dirname(file),{recursive:true});const t=file+'.tmp-'+randomUUID();try{await fs.writeFile(t,JSON.stringify(value,null,2)+'\n',{flag:'wx',mode:0o600});await fs.rename(t,file);}finally{await fs.rm(t,{force:true});}}
export function unifiedPaths(root){if(!isAbsolute(root))throw Error('Velg en absolutt arbeidsområdemappe.');return Object.fromEntries(Object.entries(dirs).map(([k,v])=>[k,join(root,v)]));}
const marker=root=>join(root,'Settings','workspace.json');
const pointer=dataRoot=>join(dataRoot,'wset-workspace-location.json');
async function ordinaryDir(p){const st=await fs.lstat(p);if(!st.isDirectory()||st.isSymbolicLink())throw Error('Ikke en ordinær mappe: '+p);if(relative(await fs.realpath(p),resolve(p))!=='')throw Error('Arbeidsområdet kan ikke bruke lenkede mapper: '+p);}
async function digest(p){const h=createHash('sha256');for await(const b of createReadStream(p))h.update(b);return h.digest('hex');}
async function children(p){try{await ordinaryDir(p);return await fs.readdir(p,{withFileTypes:true});}catch(e){if(e.code==='ENOENT')return [];throw e;}}
async function files(root,{project=false,workspace=false,hash=true}={}){const result=new Map();await ordinaryDir(root);async function walk(dir,rel=''){for(const e of await fs.readdir(dir,{withFileTypes:true})){const n=rel+e.name,p=join(dir,e.name);if(e.isDirectory()&&generated.has(e.name)&&(project&&!rel||workspace&&/^(?:Projects|Archive)\/[^/]+\/$|^(?:Backups\/[^/]+|Projects|Archive)\/\.wset-switch-[^/]+\/original\/$/.test(rel)))continue;if(workspace&&['System/Temp','System/Cache'].includes(n.replaceAll('\\','/')))continue;const st=await fs.lstat(p);if(st.isSymbolicLink()||!st.isDirectory()&&!st.isFile()){if(!hash)continue;throw Error('Lenke eller utrygg fil: '+p);}if(st.isDirectory()){result.set(n,{dir:true});await walk(p,n+'/');}else result.set(n,{size:st.size,...(hash?{digest:await digest(p)}:{})});}}await walk(root);return result;}
const signature=m=>JSON.stringify([...m].sort(([a],[b])=>a.localeCompare(b)));
async function copyOne(source,dest){const s=await fs.lstat(source);if(!s.isFile()||s.isSymbolicLink())throw Error('Utrygg fil: '+source);await fs.mkdir(dirname(dest),{recursive:true});await ordinaryDir(dirname(dest));const expected=await digest(source),old=await exists(dest);if(old){if(!old.isFile()||old.isSymbolicLink()||await digest(dest)!==expected)throw Error('Filkonflikt, ingen overskriving: '+dest);return;}const tmp=dest+'.copy-'+randomUUID();try{await fs.copyFile(source,tmp,constants.COPYFILE_EXCL);if(await digest(tmp)!==expected||await digest(source)!==expected)throw Error('Fil endret under kopiering: '+source);await fs.copyFile(tmp,dest,constants.COPYFILE_EXCL);if(await digest(dest)!==expected)throw Error('Kopikontroll feilet: '+dest);}finally{await fs.rm(tmp,{force:true});}}
async function copyTree(source,dest,options={}){if(resolve(source)===resolve(dest))return;if(within(source,dest)||within(dest,source))throw Error('Kilde og mål overlapper: '+source);const before=await files(source,options);await fs.mkdir(dest,{recursive:true});await ordinaryDir(dest);let required=0;for(const [n,v] of before)if(!v.dir&&!await exists(join(dest,n)))required+=v.size;const free=await fs.statfs(dest);if(Number(free.bavail)*Number(free.bsize)<required)throw Error('For lite ledig diskplass: '+dest);for(const [name,v] of before){const p=join(dest,name);if(v.dir){await fs.mkdir(p,{recursive:true});await ordinaryDir(p);}else await copyOne(join(source,name),p);}if(signature(await files(source,options))!==signature(before))throw Error('Kilden ble endret under kopiering: '+source);for(const [n,v] of before){const p=join(dest,n);if(v.dir)await ordinaryDir(p);else if(await digest(p)!==v.digest)throw Error('Kopikontroll feilet: '+p);}}
async function prepare(root){await fs.mkdir(root,{recursive:true});await ordinaryDir(root);const p=unifiedPaths(root);for(const d of Object.values(p)){await fs.mkdir(d,{recursive:true});await ordinaryDir(d);}return p;}
/** Rebuild only a genuinely deleted/empty workspace. Never adopt or replace unknown files. */
async function recreateEmptyWorkspace(root){
 const state=await exists(root);
 if(state){
  await ordinaryDir(root);
  if((await fs.readdir(root)).length)throw Error('Arbeidsområdet mangler identitetsfil, men mappen inneholder filer: '+root+'. WSET endrer ikke eksisterende data. Gjenopprett Settings/workspace.json fra sikkerhetskopi eller velg riktig arbeidsområde.');
 }else{
  // A missing parent may mean a disconnected drive/redirected Documents folder.
  // Do not manufacture a new directory tree on an unavailable volume.
  let parent;
  try{parent=await fs.stat(dirname(root));}catch(e){if(e.code==='ENOENT')throw Error('Arbeidsområdets overordnede mappe er ikke tilgjengelig: '+dirname(root)+'. Kontroller disk eller dokumentplassering før WSET startes.');throw e;}
  if(!parent.isDirectory())throw Error('Arbeidsområdets overordnede sti er ikke en mappe: '+dirname(root));
 }
 await prepare(root);
 const file=marker(root);
 // Exclusive create: never overwrite a marker created by another process.
 const info={schema:1,id:randomUUID(),createdAt:new Date().toISOString(),lastRoot:root,recreatedAt:new Date().toISOString()};
 await fs.writeFile(file,JSON.stringify(info,null,2)+'\n',{flag:'wx',mode:0o600});
 return info;
}
export async function openUnifiedWorkspace({dataRoot,defaultRoot,validateRoot=async()=>{}}){
 const saved=await json(pointer(dataRoot));
 if(saved&&(saved.schema!==1||typeof saved.root!=='string'||!isAbsolute(saved.root)))throw Error('Ugyldig arbeidsområdepeker.');
 const root=resolve(saved?.root||defaultRoot);
 await validateRoot(root);
 let recreated=false;
 if(!await exists(marker(root))){await recreateEmptyWorkspace(root);recreated=true;}
 const m=await json(marker(root));
 if(m?.schema!==1||!uuid.test(m.id))throw Error('Ugyldig arbeidsområde.');
 await ordinaryDir(root);
 const canonical=await fs.realpath(root);
 const paths=await updateLocation(canonical);
 if(!saved)await atomicJson(pointer(dataRoot),{schema:1,root:canonical});
 return {root:canonical,paths,issues:[],recreated};
}
async function rebaseProfiles(paths,oldRoot,newRoot){if(!oldRoot||oldRoot===newRoot)return;const profileDir=join(paths.settings,'server-profiles');for(const e of await children(profileDir)){if(!e.isFile()||!e.name.endsWith('.json'))continue;const file=join(profileDir,e.name),data=await json(file);if(!Array.isArray(data?.profiles))continue;const rebase=v=>typeof v==='string'&&v&&isAbsolute(v)&&within(oldRoot,v)?join(newRoot,relative(oldRoot,v)):v;data.profiles=data.profiles.map(x=>({...x,localRoot:rebase(x.localRoot),keyFile:rebase(x.keyFile)}));await atomicJson(file,data);}}
async function updateLocation(root){const m=await json(marker(root));const paths=await prepare(root);if(m.lastRoot&&m.lastRoot!==root){await rebaseProfiles(paths,m.lastRoot,root);await atomicJson(marker(root),{...m,lastRoot:root});}return paths;}
export async function relocateWorkspace({dataRoot,root,destination,mode}){
 root=await fs.realpath(root);if(await exists(join(unifiedPaths(root).registry,'wset-switch-journal.json')))throw Error('Gjenopprett pågående maltransaksjon før flytting.');destination=resolve(destination);if(root===destination)return {root};if(within(root,destination)||within(destination,root))throw Error('Velg en mappe utenfor eksisterende arbeidsområde.');await fs.mkdir(destination,{recursive:true});await ordinaryDir(destination);
 if(mode==='attach'){const m=await json(marker(destination));if(m?.schema!==1||!uuid.test(m.id))throw Error('Mappen er ikke et WSET-arbeidsområde.');await updateLocation(destination);}
 else if(mode==='copy'){if((await fs.readdir(destination)).length)throw Error('Målmappen må være tom. Bruk Koble til eksisterende for et annet arbeidsområde.');const before=await files(root,{workspace:true});const bytes=[...before.values()].reduce((s,v)=>s+(v.size||0),0);const free=await fs.statfs(destination);if(Number(free.bavail)*Number(free.bsize)<bytes)throw Error('For lite ledig diskplass.');const stage=join(dirname(destination),'.wset-move-'+randomUUID());try{await copyTree(root,stage,{workspace:true});if(signature(await files(stage,{workspace:true}))!==signature(before))throw Error('Integritetskontroll feilet.');const p=unifiedPaths(stage);await prepare(stage);for(const f of ['wset-project-registry.json','wset-recent-projects.json'])await fs.rm(join(p.registry,f),{force:true});await rebaseProfiles(p,root,destination);await atomicJson(marker(stage),{...await json(marker(stage)),lastRoot:destination});if(signature(await files(root,{workspace:true}))!==signature(before))throw Error('Arbeidsområdet ble endret under flytting.');await fs.rmdir(destination);await fs.rename(stage,destination);}catch(e){await fs.rm(stage,{recursive:true,force:true});throw e;}}
 else throw Error('Ugyldig flyttevalg.');await atomicJson(pointer(dataRoot),{schema:1,root:destination});return {root:destination};
}
export async function storageOverview(root){const paths=unifiedPaths(root),rows=[];for(const key of ['projects','templates','modules','backups','exports','archive','settings','system']){const tree=await files(paths[key],{hash:false});rows.push({key,bytes:[...tree.values()].reduce((s,v)=>s+(v.size||0),0),files:[...tree.values()].filter(v=>!v.dir).length});}const disk=await fs.statfs(root);return {rows,bytes:rows.reduce((s,v)=>s+v.bytes,0),free:Number(disk.bavail)*Number(disk.bsize)};}

export async function checkWorkspace(root){const paths=unifiedPaths(root);for(const dir of Object.values(paths))await ordinaryDir(dir);const inventory=await files(root,{workspace:true});return {files:[...inventory.values()].filter(v=>!v.dir).length,bytes:[...inventory.values()].reduce((sum,v)=>sum+(v.size||0),0)};}
