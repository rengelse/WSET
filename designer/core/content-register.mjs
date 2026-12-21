/** Local content/configuration for WSET, including furniture. Legacy property
 * fields are retained as historical migration data, never as an operational
 * register or managed XML feed. Property Service owns live property data.
 */
import {mkdir,readFile,lstat,writeFile,rename,rm} from 'node:fs/promises';
import {join,resolve,dirname} from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
import {readSafeProjectFile} from './safe-project-path.mjs';
import {activeProjectModel,preserveHistoricalPropertyData} from './historical-property-data.mjs';
import {withProjectLock} from './project-storage.mjs';
const digest=b=>createHash('sha256').update(b).digest('hex');
import {validateFurnitureCatalog,emptyFurnitureCatalog} from './furniture-catalog.mjs';
const LOCAL_ID='standard';
const MAX=8*1024*1024;
async function ordinary(path){const stat=await lstat(path);if(!stat.isDirectory()||stat.isSymbolicLink())throw Error('Registerbanen er ikke en ordinær mappe: '+path);}
async function ensure(path){await mkdir(path,{recursive:true});await ordinary(path);}
export function registerRoot(workspaceRoot){return join(resolve(workspaceRoot),'Registries',LOCAL_ID);}
export function initialRegisterSite(){return {
  schemaVersion:1, defaultLanguage:'no',languages:[{code:'no',name:'Norsk',flag:'🇳🇴',enabled:true,order:0},{code:'en',name:'English',flag:'🇬🇧',enabled:true,order:1},{code:'es',name:'Español',flag:'🇪🇸',enabled:true,order:2}],
  // Minimal internal editor model; this is NOT a website or selected template.
  sitePages:[{id:'home',slug:'home',enabled:false,order:0,title:{no:'Register'},sections:[]},{id:'furniture',slug:'mobler-interior',enabled:true,order:1,title:{no:'Møbelpakker'},sections:[]}],
  brand:{displayName:'Lokalt innhold'},furnitureCatalog:emptyFurnitureCatalog(),
  propertyModules:{developments:{enabled:false},properties:{enabled:true}},
  media:{version:1,items:[],workspace:{categories:[]}},
  categories:[],services:[],projects:[],reviews:[],team:[]
};}
export async function openContentRegister(workspaceRoot){
 const key=LOCAL_ID;const base=join(resolve(workspaceRoot),'Registries');await ensure(base);
 const root=registerRoot(workspaceRoot);await ensure(root);await ensure(join(root,'project'));
 for(const directory of ['project/media','project/media/originals','project/media/furniture','public','public/assets'])await ensure(join(root,directory));
 const file=join(root,'project','register.json');let data,bytes;
 try{bytes=await readSafeProjectFile(root,'project/register.json',{maxBytes:MAX});data=JSON.parse(bytes);}
 catch(e){if(e.code!=='ENOENT')throw e;
  data={schema:1,id:key,name:'Lokalt innhold',updatedAt:new Date().toISOString(),site:initialRegisterSite()};
  bytes=Buffer.from(JSON.stringify(data,null,2)+'\n');await writeFile(file,bytes,{flag:'wx',mode:0o600});
 }
 if(data.schema!==1||data.id!==key||typeof data.name!=='string'||!data.site||typeof data.site!=='object'||!Array.isArray(data.site.languages)||!Array.isArray(data.site.furnitureCatalog?.packages))throw Error('Lokalt innhold har ugyldig datastruktur. Ingen data er endret.');
 if(validateFurnitureCatalog(data.site).length)throw Error('Møbelregisteret er ugyldig. Åpne sikkerhetskopi for gjenoppretting.');
 const site=activeProjectModel(data.site);
 return {root,id:key,name:data.name,site,sourceSnapshot:JSON.stringify(site),revision:digest(bytes),contentOnly:true};
}
export async function saveContentRegister(project){
 if(!project?.contentOnly||project.registerId!==LOCAL_ID)throw Error('Lagring er bare tilgjengelig for lokalt innhold.');
 const root=project.root,file=join(root,'project','register.json');await ordinary(root);await ordinary(dirname(file));
 return withProjectLock(root,async()=>{
 const priorBytes=await readSafeProjectFile(root,'project/register.json',{maxBytes:MAX}),prior=JSON.parse(priorBytes);
 if(project.revision!==digest(priorBytes))throw Object.assign(Error('Registeret er endret etter åpning. Last inn på nytt.'),{code:'WSET_REVISION_CONFLICT'});
 if(prior.id!==project.registerId||prior.schema!==1)throw Error('Registeridentiteten ble endret. Lagring avbrutt.');
 const errors=validateFurnitureCatalog(project.site);if(errors.length)throw Error('Ugyldig møbelregister: '+errors.join(' · '));
 if(!Array.isArray(project.site.media?.items))throw Error('Ugyldig medieregister.');
 const safeSite={...project.site};
 // A content register must not silently acquire an actual website's production settings.
 for(const key of ['contactForm','websiteAnalytics','websiteSecurity','smartAssistant','websiteSettings','ftpProfiles','smtpPassword'])delete safeSite[key];
 const diskSite=preserveHistoricalPropertyData(safeSite,prior.site);
 const changed=JSON.stringify(activeProjectModel(prior.site))!==JSON.stringify(safeSite);
 if(!changed){return {sourceSnapshot:JSON.stringify(safeSite),backup:null,revision:digest(priorBytes)};}
 const data={schema:1,id:prior.id,name:prior.name,updatedAt:new Date().toISOString(),site:diskSite};
 const bytes=Buffer.from(JSON.stringify(data,null,2)+'\n');if(bytes.length>MAX)throw Error('Registeret overskrider maksimal størrelse. Ingen data er endret.');
 const backup=file+'.previous',tmp=file+'.tmp-'+randomUUID(),backupTemp=tmp+'.previous';
 try{await writeFile(tmp,bytes,{flag:'wx',mode:0o600});await writeFile(backupTemp,priorBytes,{flag:'wx',mode:0o600});
  if(digest(await readSafeProjectFile(root,'project/register.json',{maxBytes:MAX}))!==project.revision)throw Object.assign(Error('Registeret ble endret under lagring.'),{code:'WSET_REVISION_CONFLICT'});
  await rename(backupTemp,backup);await rename(tmp,file);
 }finally{await rm(tmp,{force:true});await rm(backupTemp,{force:true});}
 return {sourceSnapshot:JSON.stringify(safeSite),backup,revision:digest(bytes)};
 });
}
