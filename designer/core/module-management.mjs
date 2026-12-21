import {universalId,validateUniversalSettings,reviewState,projectDocumentContext} from './universal-module-contract.mjs';
import {installedUniversalIds,listUniversalModules,importUniversalModule,moduleReference} from './module-library.mjs';
import {SECURITY_ID} from './security-module-contract.mjs';
import {translationRuntimeCompatible} from './translation-module-service.mjs';
/** Declarative catalogue + explicit trusted adapters. Modules never extend WSET by executing ZIP code. */
import {rendererHints} from './renderer-runtime.mjs';
import {runtimeProfile,supportsUniversal} from './assistant-industry.mjs';
import {experienceRequired,experienceSupported} from './assistant-experience.mjs';
import {supportsIdentity} from './assistant-publication.mjs';
import {publicIdentity} from '../engines/cbpm-astro-v1/lib/assistant-identity.mjs';
import {readBoundedZipFile} from './project-archive.mjs';
import {PROGRAM_ID} from './program-module-contract.mjs';
import {listAssistantModules,projectAssistantModule,assistantReference,discoverModuleArchives,importAssistantModule,setAssistantVersionRetired,inspectModuleZip,listProgramModules,importProgramModule,programSelection,selectedProgramModule,selectProgramModule,setProgramVersionRetired,trashRetiredModuleVersion,websiteSelection,selectedWebsiteModule,selectWebsiteModule,resolveWebsiteReference} from './module-library.mjs';
import {hybridIds,hybridDescriptor,isHybridId} from './hybrid-module-contract.mjs';
import {listHybridModules,importHybridModule,hybridSelection,selectedHybridModule,selectHybridModule,setHybridVersionRetired} from './module-library.mjs';
const assistant={
 id:'smart-assistant',scope:'website',name:'Smart Assistant',description:'AI-assistent for nettstedet',icon:'bot',engine:'cbpm-astro-v1',configuration:'smartAssistant',settingsRoute:'assistant',settingsIcon:'chat',contractVersion:1,capabilities:Object.freeze(['assistant.compatibility','assistant.universal-test']),
 list:(root,includeRetired=false)=>listAssistantModules({libraryRoot:root,includeMetadata:true,includeRetired}),
 retire:(root,ref,retired)=>setAssistantVersionRetired({libraryRoot:root,ref,retired}),
 import:(root,archive,expectedChecksum)=>importAssistantModule({libraryRoot:root,archive,expectedChecksum}),
 resolve:(root,site)=>projectAssistantModule({libraryRoot:root,site}),
 getConfig:site=>site.smartAssistant||{},
 setConfig:(site,config)=>{site.smartAssistant=config;},
 setEnabled:(config,enabled)=>{config.enabled=enabled;config.publicReady=enabled;if(enabled){config.showLauncher=true;config.endpoint='/api/assistant/api.php';}},
 reference:assistantReference
};
const translation={id:PROGRAM_ID,scope:'application',name:'Translation Engine',description:'Lokal oversettelsesmotor',icon:'languages',engine:'ollama-translategemma-v1',configuration:'translation',contractVersion:1,capabilities:Object.freeze(['translation.local']),list:(root,includeRetired=false)=>listProgramModules({libraryRoot:root,includeMetadata:true,includeRetired}),retire:(root,ref,retired)=>setProgramVersionRetired({libraryRoot:root,ref,retired}),import:(root,archive,expectedChecksum)=>importProgramModule({libraryRoot:root,archive,expectedChecksum})};
import {listVaultModules,importVaultModule} from './module-library.mjs';
const vault={id:'password-vault',scope:'application',name:'Password Vault',description:'Lokal kryptert passordadministrasjon',icon:'lock',engine:'wset-password-vault-v1',configuration:'passwordVault',contractVersion:1,capabilities:['vault.local'],list:(libraryRoot,includeRetired=false)=>listVaultModules({libraryRoot,includeMetadata:true,includeRetired}),retire:(libraryRoot,ref,retired)=>setProgramVersionRetired({libraryRoot,id:'password-vault',ref,retired}),import:(libraryRoot,archive,expectedChecksum)=>importVaultModule({libraryRoot,archive,expectedChecksum})};
const adapters=new Map([[assistant.id,assistant],[translation.id,translation],[vault.id,vault]]);
for(const id of hybridIds()){
 const d=hybridDescriptor(id);adapters.set(id,{id,scope:'hybrid',name:d.name,description:d.description,icon:d.icon,engine:d.adapter,configuration:d.configKey,settingsRoute:d.settingsRoute,settingsIcon:d.settingsIcon,workspaceTab:d.workspaceTab,contractVersion:1,capabilities:d.capabilities,list:(libraryRoot,includeRetired=false)=>listHybridModules({libraryRoot,id,includeMetadata:true,includeRetired}),retire:(libraryRoot,ref,retired)=>setHybridVersionRetired({libraryRoot,id,ref,retired}),import:(libraryRoot,archive,expectedChecksum)=>importHybridModule({libraryRoot,id,archive,expectedChecksum})});
}
const universalAdapter=id=>({id,scope:'universal',name:id,description:'Universell nettsidemodul',icon:'puzzle',engine:'universal-v2',configuration:'universalModules',contractVersion:2,capabilities:['website.assets','website.settings','lifecycle.rules'],list:(libraryRoot,includeRetired=false)=>listUniversalModules({libraryRoot,id,includeMetadata:true,includeRetired}),retire:(libraryRoot,ref,retired)=>setProgramVersionRetired({libraryRoot,id,ref,retired}),import:(libraryRoot,archive,expectedChecksum)=>importUniversalModule({libraryRoot,id,archive,expectedChecksum})});
const adapterFor=id=>adapters.get(id)||(universalId(id)?universalAdapter(id):null);
export function moduleDescriptor(id){const a=adapterFor(id);if(!a)throw Error('Modultypen støttes ikke av denne WSET-versjonen.');const {name,description,icon,engine,configuration,contractVersion,capabilities,scope}=a;return {id,name,description,icon,engine,configuration,contractVersion,scope,capabilities:[...capabilities]};}
export function moduleCompatible(adapter,template){
 if(adapter.scope==='universal')return !!template;
 if(adapter.scope!=='website')return false; // Hybrid deployment requires a trusted integration.
 const engine=typeof template==='string'?template:template?.engine;
 if(adapter.engine!==engine)return false;
 // Engine-only records are legacy metadata. A concrete descriptor must resolve to trusted Core code.
 if(typeof template==='object'&&template?.id){try{rendererHints(template);}catch{return false;}}
 return true;
}
export function assistantCompatibilityVersion(module){return module.publisher&&module.releaseAbi==='assistant-v2'?'2.0.0':module.version;}
export async function assertAssistantReleaseApproved(libraryRoot,module){if(module.publisher)await (await import('./universal-backend.mjs')).assertBackendApproved(libraryRoot,assistantReference(module),module.files);}
function assertRuntimeCompatibility(site,template,module){
 if(publicIdentity(site)&&!supportsIdentity(module.version))throw Error('Identitetsprofil krever Smart Assistant v1.9.10-module.24 eller nyere.');
 if(runtimeProfile(site)==='legacy'){if(experienceRequired(site)&&!experienceSupported(module))throw Error('Denne prosjektkonfigurasjonen krever Smart Assistant 2.2 eller nyere.');return;}
 if(!supportsUniversal(assistantCompatibilityVersion(module))||!rendererHints(template).universalAssistantVersions.includes(assistantCompatibilityVersion(module)))throw Error('Smart Assistant: valgt modul eller renderer støtter ikke universell testmodus. Velg kompatibilitetsmodus.');
}
// Read-only resolution shared by generation and direct website publication.
// Global application mode never falls back to an older project binding or newest import.
// The historical mode remains available to migration and legacy tests only.
export async function resolveBuildAssistant({libraryRoot,project,global=false}={}){
 if(project?.site?.smartAssistant?.enabled!==true)return null;
 if(!moduleCompatible(assistant,project.template))throw Error('Smart Assistant er ikke kompatibel med prosjektets motor. Kontroller Innstillinger → Smart Assistant.');
 const found=global?await selectedWebsiteModule({libraryRoot}):await assistant.resolve(libraryRoot,project.site);
 if(!found)throw Error('Smart Assistant er aktivert, men valgt modulversjon mangler eller er ugyldig. Kontroller Nettsteder → Moduler og Innstillinger → Smart Assistant.');
 await assertAssistantReleaseApproved(libraryRoot,found);
 assertRuntimeCompatibility(project.site,project.template,found);
 return found;
}
// Legacy route declarations are compatibility metadata; universal modules need no registration.
function modulePresentation(a,project,versions,selection,selected){
 const installed=versions.length>0,site=project?.site,application=a.scope==='application';
 const config=site?(a.scope==='universal'?site.universalModules?.[a.id]:a.getConfig?a.getConfig(site):site[a.configuration]):null;
 const enabled=application||!site?null:config?.enabled===true;
 const state=!installed?'missing':!selected?(enabled?'enabled-missing':selection?'invalid':'unselected'):application||!site?'selected':enabled?'active':'inactive';
 const settings=installed&&site&&!application?{route:a.settingsRoute||'module:'+a.id,kind:a.settingsRoute?'legacy':'universal',icon:a.settingsIcon||a.icon}:null;
 return {installed,enabled,state,settings,workspaceTab:installed?a.workspaceTab||null:null};
}
// Project settings navigation is derived from project configuration and local availability.
// An account without a module package can still see a locked entry, never its configuration payload.
export function projectSettingsEntries({project,library=[],assigned=[]}={}){
 if(!project?.site||project.contentOnly)return [];
 const site=project.site,ids=new Set([...assigned,...library.map(m=>m.id),...Object.keys(site.universalModules||{})]);
 for(const a of adapters.values())if(a.scope!=='application'&&site[a.configuration]?.enabled===true)ids.add(a.id);
 const out=[];for(const id of ids){const a=adapterFor(id);if(!a||a.scope==='application')continue;const m=library.find(x=>x.id===id);if(m?.presentation?.settings){out.push(m);continue;}const p=modulePresentation(a,project,[],null,null);out.push({...moduleDescriptor(id),presentation:{...p,settings:{route:a.settingsRoute||'module:'+id,kind:a.settingsRoute?'legacy':'universal',icon:a.settingsIcon||a.icon}}});}return out;
}
export async function moduleCatalogue({libraryRoot,project,publicOrigin}={}){
 const library=[],archived=[],assigned=[],items=[],issues=[];
 const found=libraryRoot?await discoverModuleArchives({libraryRoot}):{items:[],issues:[]};issues.push(...found.issues);
 for(const a of [...adapters.values(),...[...new Set([...(await installedUniversalIds(libraryRoot)),...found.items.map(i=>i.id).filter(universalId),...Object.keys(project?.site?.universalModules||{}).filter(universalId)])].map(universalAdapter)]){
  const desc=moduleDescriptor(a.id),allVersions=await a.list(libraryRoot,true),versions=allVersions.filter(v=>!v.retired);
  const compatible=!!project&&moduleCompatible(a,project.template);
  const metadata=versions.at(-1)?.metadata||{};
  const program=a.scope==='application',hybrid=a.scope==='hybrid',universal=a.scope==='universal';
  const selection=universal?await programSelection({libraryRoot,id:a.id}).catch(()=>null):hybrid?await hybridSelection({libraryRoot,id:a.id}).catch(()=>null):program?await programSelection({libraryRoot,id:a.id}).catch(()=>null):await websiteSelection({libraryRoot}).catch(()=>null);
  const selected=universal?await selectedProgramModule({libraryRoot,id:a.id}):hybrid?await selectedHybridModule({libraryRoot,id:a.id}):program?await selectedProgramModule({libraryRoot,id:a.id}):await selectedWebsiteModule({libraryRoot});
  if(versions.length||(universal&&project?.site?.universalModules?.[a.id]?.enabled===true))library.push({...desc,...(selected?.metadata||metadata),versions,compatible,selection:selection??null,selectionValid:!!selected,serverDeployment:!!(selected?.publisher&&(universal&&(selected.manifest?.server||selected.manifest?.assets?.length||selected.manifest?.resources?.length||!selected.manifest?.runtime&&Object.values(selected.manifest?.hooks||{}).flat().some(x=>x.op==='emit-json'&&Object.hasOwn(x,'value')))||a.id==='smart-assistant'&&selected.releaseAbi==='assistant-v2'&&(!project?.site?.smartAssistant?.runtimeProfile||project.site.smartAssistant.runtimeProfile==='legacy'))),presentation:modulePresentation(a,project,versions,selection,selected),...(universal?{integrationReady:!!selected,contractVersion:selected?.contractVersion??desc.contractVersion,permissions:selected?.manifest.permissions||[],settings:selected?.manifest.settings||[],settingsLayout:selected?.manifest.settingsLayout||null,settingsReview:selected?.manifest.settingsReview||null,documentContext:selected&&project?projectDocumentContext(selected.manifest,project.site):null,reviewStatus:selected?.manifest.settingsReview&&project?(()=>{try{return reviewState(selected,validateUniversalSettings(selected.manifest,project.site?.universalModules?.[a.id]?.settings,project.site),project.site);}catch{return null;}})():null,ui:selected?.manifest.ui||null,projectConfig:project?.site?.universalModules?.[a.id]||null,normalizedSettings:selected&&project?(()=>{try{return validateUniversalSettings(selected.manifest,publicOrigin===undefined?project.site?.universalModules?.[a.id]?.settings: Object.fromEntries([...Object.entries(project.site?.universalModules?.[a.id]?.settings||{}),...selected.manifest.settings.filter(f=>f.projectBinding==='publicOrigin').map(f=>[f.id,publicOrigin||''])]),project.site);}catch{return null;}})():null}:hybrid?{integrationReady:!!selected&&(a.id===SECURITY_ID||await import('./analytics-publication.mjs').then(m=>m.resolveAnalyticsPayload(libraryRoot,{websiteAnalytics:{enabled:true}})).then(()=>true).catch(()=>false))}:program?{integrationReady:true,runtimeCompatible:!!selected&&(a.id===vault.id||await translationRuntimeCompatible(libraryRoot,selected))}:{})});
  if(allVersions.some(v=>v.retired))archived.push({...desc,...(allVersions.at(-1)?.metadata||{}),versions:allVersions.filter(v=>v.retired)});
  items.push(...found.items.filter(i=>i.id===a.id).map(i=>({...desc,...i})));
  if(!project||program||hybrid||universal)continue;
  const config=a.getConfig(project.site),resolved=await a.resolve(libraryRoot,project.site);
  const ref=config.moduleRef??(resolved?a.reference(resolved):null);
  if(ref||config.enabled===true){
   const installed=!!resolved,enabled=config.enabled===true;
   assigned.push({...desc,...(allVersions.find(v=>v.checksum===ref?.checksum)?.metadata||metadata),ref,installed,enabled,compatible,legacy:!Object.hasOwn(config,'moduleRef'),status:!compatible?'incompatible':!installed?'missing':enabled?'enabled':'disabled'});
  }
 }
 return {library,archived,assigned,items,issues,project:project?{id:project.projectId,root:project.root,name:project.site.brand?.displayName||project.root.split(/[\\/]/).at(-1),engine:project.template?.engine||'',languages:project.site.languages||[],defaultLanguage:project.site.defaultLanguage||''}:null};
}
export async function importModule({libraryRoot,archive,id,expectedChecksum}={}){
 if(id!==undefined)moduleDescriptor(id);
 const bytes=await readBoundedZipFile(archive,80*1024*1024),info=inspectModuleZip(bytes);
 if(expectedChecksum&&expectedChecksum!==info.checksum)throw Error('Modul-ZIP er endret. Synkroniser og prøv igjen.');
 if(id&&id!==info.id)throw Error('Ugyldig modulidentitet.');
 moduleDescriptor(info.id);return adapterFor(info.id).import(libraryRoot,archive,info.checksum);
}
/** Pure project mutation with exact reference validation. No library or other project writes. */
export async function changeProjectModule({libraryRoot,project,input,global=false}={}){
 if(!project||!input||input.projectId!==project.projectId||input.root!==project.root)throw Error('Prosjektet er endret.');
 const a=adapterFor(input.id);moduleDescriptor(input.id);
 if(a.scope==='hybrid')throw Error('Hybridmodulen kan ikke aktiveres før nettstedintegrasjonen er klar.');
 if(a.scope!=='website')throw Error('Programmoduler kan ikke tilknyttes et nettsted.');
 const site=structuredClone(project.site),config=a.getConfig(site);
 if(global){
  if(!['enable','disable'].includes(input.action))throw Error('Velg modulversjon i Nettsteder → Moduler.');
  if(input.action==='enable')await resolveBuildAssistant({libraryRoot,project:{...project,site:{...site,smartAssistant:{...config,enabled:true}}},global:true});
  a.setEnabled(config,input.action==='enable');a.setConfig(site,config);return site;
 }

 if(input.action==='remove'){
  config.moduleRef=null;a.setEnabled(config,false);
 }else if(input.action==='select'||input.action==='enable'||input.action==='disable'){
  if(input.action!=='disable'&&!moduleCompatible(a,project.template))throw Error('Modulen er ikke kompatibel med prosjektets motor.');
  if(input.action==='select'){
   const ref=input.ref;if(!ref||ref.id!==a.id)throw Error('Ugyldig modulreferanse.');
   const probe=structuredClone(site);a.setConfig(probe,{...config,moduleRef:ref});
   const found=await a.resolve(libraryRoot,probe);if(!found||!(await a.list(libraryRoot)).some(v=>v.checksum===found.checksum))throw Error('Valgt modulversjon mangler eller er ugyldig.');await assertAssistantReleaseApproved(libraryRoot,found);if(config.enabled===true)assertRuntimeCompatibility(site,project.template,found);config.moduleRef=a.reference(found);
  }else if(input.action==='enable'){
   const found=await a.resolve(libraryRoot,site);if(!found)throw Error('Importer og velg en gyldig modulversjon først.');await assertAssistantReleaseApproved(libraryRoot,found);assertRuntimeCompatibility(site,project.template,found);config.moduleRef=a.reference(found);a.setEnabled(config,true);
  }else{a.setEnabled(config,false);}
 }else throw Error('Ukjent modulhandling.');
 a.setConfig(site,config);return site;
}

/** Caller must supply every saved project (including archive) and the active unsaved project.
 * A failed inventory blocks archival. Stored bytes are retained even after successful archival.
 */
export async function archiveModuleVersion({libraryRoot,ref,retired,projects=[],inventoryIssues=[]}={}){
 const a=adapterFor(ref?.id);moduleDescriptor(ref?.id);
 if(typeof retired!=='boolean')throw Error('Ugyldig bibliotekhandling.');
 if(a.scope!=='website')return a.retire(libraryRoot,ref,retired);
 if(retired)await assertWebsiteModuleUnused({a,libraryRoot,ref,projects,inventoryIssues});
 return a.retire(libraryRoot,ref,retired);
}
async function assertWebsiteModuleUnused({a,libraryRoot,ref,projects,inventoryIssues,action='Arkivering'}){
  const selection=await websiteSelection({libraryRoot});
  if(selection?.checksum===ref.checksum)throw Error('Modulversjonen er i bruk som global Smart Assistant-versjon. Bytt versjon først.');
  if(inventoryIssues.length)throw Error('Prosjektregisteret kunne ikke kontrolleres fullstendig. '+action+' er blokkert.');
  if(selection!==undefined)return; // Explicit global adoption supersedes historic per-project bindings.
  for(const project of projects){
   if(!project?.site||typeof project.site!=='object')throw Error('Et prosjekt kunne ikke leses. '+action+' er blokkert.');
   const c=a.getConfig(project.site);
   const resolved=Object.hasOwn(c,'moduleRef')?null:await a.resolve(libraryRoot,project.site);
   if(c.moduleRef?.checksum===ref.checksum||resolved?.checksum===ref.checksum)throw Error('Modulversjonen er i bruk av '+(project.name||project.root||'et prosjekt')+'. Fjern eller bytt versjon i prosjektet og lagre først.');
  }
}

/** Remove only a retired, verified version; caller supplies trusted OS trash adapter. */
export async function deleteArchivedModuleVersion({libraryRoot,ref,projects,inventoryIssues=[],trashItem}={}){
 const a=adapterFor(ref?.id);moduleDescriptor(ref?.id);
 if(a.scope==='website'){if(!Array.isArray(projects))throw Error('Prosjektregisteret må kontrolleres før sletting.');await assertWebsiteModuleUnused({a,libraryRoot,ref,projects,inventoryIssues,action:'Sletting'});}
 return trashRetiredModuleVersion({libraryRoot,ref,trashItem});
}

/** Application selection is independent of every project and never triggers execution. */
export async function changeProgramModule({libraryRoot,input}={}){
 if(input?.id!==PROGRAM_ID||!['select','clear'].includes(input.action))throw Error('Ugyldig programmodulhandling.');
 if(input.action==='select'&&input.ref?.id!==input.id)throw Error('Ugyldig programmodulreferanse.');
 return selectProgramModule({libraryRoot,ref:input.action==='clear'?null:input.ref});
}

/** Explicit global choice; callers obtain user consent and serialize with build/publication. */
export async function changeWebsiteModule({libraryRoot,input,projects=[],inventoryIssues=[]}={}){
 if(input?.id!=='smart-assistant'||!['select','clear'].includes(input.action))throw Error('Ugyldig globalt modulvalg.');
 if(inventoryIssues.length||projects.some(p=>!p?.site))throw Error('Prosjektregisteret kunne ikke kontrolleres.');
 if(input.action==='clear'){
  if(projects.some(p=>p.site?.smartAssistant?.enabled===true))throw Error('Smart Assistant er aktivert på et nettsted. Velg en annen versjon eller slå av assistenten først.');
  return selectWebsiteModule({libraryRoot,ref:null});
 }
 const found=await resolveWebsiteReference({libraryRoot,ref:input.ref});if(!found)throw Error('Valgt Smart Assistant-versjon mangler, er arkivert eller er ugyldig.');
 await assertAssistantReleaseApproved(libraryRoot,found);
 for(const p of projects){if(!p?.site)throw Error('Prosjektregisteret kunne ikke kontrolleres.');if(p.site.smartAssistant?.enabled!==true)continue;
  try{if(!moduleCompatible(assistant,p.template))throw Error('Modulen er ikke kompatibel med prosjektets motor.');assertRuntimeCompatibility(p.site,p.template,found);}catch(e){throw Error((p.site.brand?.displayName||p.root||'Nettsted')+': '+e.message);}
 }
 return selectWebsiteModule({libraryRoot,ref:assistantReference(found)});
}

/** Global selection of a hybrid payload is not runtime approval or project activation. */
export async function changeHybridModule({libraryRoot,input}={}){
 if(!isHybridId(input?.id)||!['select','clear'].includes(input.action)||input.action==='select'&&input.ref?.id!==input.id)throw Error('Ugyldig hybridmodulvalg.');
 if(input.action==='select'){const found=await (await import('./module-library.mjs')).resolveHybridReference({libraryRoot,ref:input.ref});if(found?.publisher)await (await import('./universal-backend.mjs')).assertBackendApproved(libraryRoot,input.ref,found.files,input.id===SECURITY_ID?'local-runtime':'php');}
 return selectHybridModule({libraryRoot,id:input.id,ref:input.action==='clear'?null:input.ref});
}

export async function changeUniversalModule({libraryRoot,input}={}){if(!universalId(input?.id)||!['select','clear'].includes(input.action)||input.action==='select'&&input.ref?.id!==input.id)throw Error('Ugyldig modulvalg.');if(input.action==='select'){const found=await (await import('./module-library.mjs')).resolveUniversalReference({libraryRoot,ref:input.ref});if(!found)throw Error('Ugyldig modulversjon.');if(found.manifest.server)await (await import('./universal-backend.mjs')).assertBackendApproved(libraryRoot,input.ref,found.files);}return selectProgramModule({libraryRoot,id:input.id,ref:input.action==='clear'?null:input.ref});}
export async function configureUniversalModule({libraryRoot,site,input}){if(!universalId(input?.id)||typeof input.enabled!=='boolean')throw Error('Ugyldig modulinnstilling.');const next=structuredClone(site);next.universalModules??={};const selected=input.enabled||input.settings?await selectedProgramModule({libraryRoot,id:input.id}):null;if(!input.enabled&&(!selected?.manifest.settings.some(s=>s.type==='localized')||!input.settings)){const old=next.universalModules[input.id];if(old){next.universalModules[input.id]={...old,enabled:false};}return next;}if(!selected)throw Error('Velg en godkjent modulversjon først.');if(selected.manifest.server)await (await import('./universal-backend.mjs')).assertBackendApproved(libraryRoot,moduleReference(selected),selected.files);const settings=validateUniversalSettings(selected.manifest,input.settings,next);const review=reviewState(selected,settings,next);if(input.review===true&&!review)throw Error('Modulen støtter ikke innholdsgodkjenning.');if(input.review===true&&review.missing.length)throw Error('Fyll ut påkrevde felt: '+review.missing.join(', '));next.universalModules[input.id]={enabled:input.enabled,settings,...(review&&(input.review===true||review.approved)?{review:{fingerprint:review.fingerprint}}:{})};return next;}
