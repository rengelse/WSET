/** Compatibility bridge: keep existing release ABI and validation, outside the generator. */
import {protectPublication} from './security-publication.mjs';
import {applyAnalyticsPublication,assertAnalyticsArchives} from './analytics-publication.mjs';
import {buildUniversalPublication,RUNTIME_PATH,STATUS_PATH} from './assistant-universal-publication.mjs';
import {experienceSupported,publishedExperience,EXPERIENCE_PATH} from './assistant-experience.mjs';
import {applyAssistantPublication,supportsIdentity} from './assistant-publication.mjs';
import {writeZip} from './project-archive.mjs';
import {runtimeProfile,resolveIndustry,supportsUniversal,assertUniversalRenderer} from './assistant-industry.mjs';
import {publicIdentity} from '../engines/cbpm-astro-v1/lib/assistant-identity.mjs';
import {readFile,stat,realpath} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const digest=b=>createHash('sha256').update(b).digest('hex');
const zip=(map,privateFiles=false)=>writeZip([...map].map(([name,bytes])=>({name,bytes})),{privateFiles});
export function createLegacyPublicationStages({site,expectedTemplate,projectId,universal,propertyRuntime=null,assistantExperience=false,analyticsPayload,assistantSourceHashes,securityPayload,onSecurityReport,zipFiles,tell=()=>{}}){
 const stage=(id,phase,run)=>({id,phase,run});
 const result=(s,patch,results={})=>({...s,...patch,results:{...s.results,...results}});
 return [
 stage('legacy-assistant','assemble',s=>{
  if(site.smartAssistant?.enabled!==true)return null;
  tell('assistant',universal?'Validerer universell assistenteksport …':'Eksporterer valgt assistentidentitet …');
  const pub=zipFiles(s.archive),priv=zipFiles(s.privateArchive);let universalPlan=null,privateArchive=s.privateArchive;
  if(universal){universalPlan=buildUniversalPublication({site,template:expectedTemplate,projectId,files:pub,privateFiles:priv,propertyRuntime});priv.set(RUNTIME_PATH,universalPlan.bytes);priv.set(STATUS_PATH,universalPlan.status);privateArchive=zip(priv,true);}
  else if(priv.has(RUNTIME_PATH))throw Error('Uventet universell runtime i kompatibilitetsmodus.');
  if(!universal&&assistantExperience){priv.set(EXPERIENCE_PATH,publishedExperience(site,pub));privateArchive=zip(priv,true);}
  const output=applyAssistantPublication(pub,site,s.manifest,universalPlan?.publicConfigPatch||null);
  return result(s,{archive:output?zip(output.files):s.archive,privateArchive,manifest:output?.manifest||s.manifest},{universalPlan});
 }),
 stage('legacy-analytics','assemble',s=>{
  const pub=zipFiles(s.archive),priv=zipFiles(s.privateArchive),analyticsPlan=applyAnalyticsPublication({pub,priv,manifest:s.manifest,site,payload:analyticsPayload,assistantSourceHashes});
  return analyticsPlan?result(s,{archive:zip(pub),privateArchive:zip(priv,true)},{analyticsPlan}):null;
 }),
 stage('legacy-security','protect',async s=>{
  if(site.websiteSecurity?.enabled!==true)return null;
  tell('security','Kontrollerer og beskytter produksjonspakken …');const securityPlan=await protectPublication({payload:securityPayload,archive:s.archive,privateArchive:s.privateArchive,propertyRuntime,analyticsPayload,onReport:r=>onSecurityReport?.(s.results?.assetOptimization?{...r,assetOptimization:s.results.assetOptimization}:r)});
  return result(s,{archive:securityPlan.archive,privateArchive:securityPlan.privateArchive,manifest:securityPlan.manifest},{securityPlan});
 })];
}

export async function prepareLegacyBuild({site,folder,expectedTemplate,moduleRoot,assistantLibraryRoot,tell=()=>{}}){
 const universal=site.smartAssistant?.enabled===true&&runtimeProfile(site)!=='legacy';
 if(universal){resolveIndustry(site,expectedTemplate);assertUniversalRenderer(expectedTemplate);}
 let assistantSourceHashes=null,assistantExperience=false;
 // Independent modules are resolved by WSET, not trusted npm scripts from an archive.
 if(site.smartAssistant?.enabled===true){
  if(!moduleRoot)throw Error('Smart Assistant er PÅ, men valgt modulversjon mangler. Kontroller Nettsteder → Moduler og Innstillinger → Smart Assistant.');
  const resolver=await readFile(join(folder,'scripts/resolve-assistant-module.mjs'),'utf8').catch(()=>null);
  if(!resolver||!resolver.includes('WSET_ASSISTANT_MODULE_ROOT'))throw Error('Dette nettstedprosjektet bruker gammel innebygd AI-modul. Oppgrader prosjektets eksportadapter til rc.16 før publisering med separat modul-ZIP.');
  const manifest=JSON.parse(await readFile(join(moduleRoot,'module.json'),'utf8').catch(()=>{throw Error('Smart Assistant mangler module.json.');}));
  if(manifest.id!=='smart-assistant'||manifest.schema!=='wset-website-module-v1'||manifest.requiredProjectEngine!=='cbpm-astro-v1'||manifest.deployment!=='manual-two-zip')throw Error('Smart Assistant-modulen er ikke kompatibel med nettstedet.');
  let compatibilityVersion=manifest.version;
  if(Object.hasOwn(manifest,'releaseAbi')||await stat(join(moduleRoot,'signature.json')).then(()=>true,()=>false)){
   const {resolveBuildAssistant,assistantCompatibilityVersion}=await import('./module-management.mjs');
   const verified=await resolveBuildAssistant({libraryRoot:assistantLibraryRoot,project:{site,template:expectedTemplate},global:true});
   if(!verified?.publisher||await realpath(verified.root)!==await realpath(moduleRoot))throw Error('Smart Assistant: signert modul må være godkjent og valgt i modulbiblioteket.');
   compatibilityVersion=assistantCompatibilityVersion(verified);assistantExperience=experienceSupported(verified);
   assistantSourceHashes={entry:digest(verified.files.get('backend/runtime/entry-api.php')),live:digest(verified.files.get('frontend/smart-assistant-live.js'))};
  }
  if(universal){if(!supportsUniversal(compatibilityVersion))throw Error('Universell modus krever en verifisert Smart Assistant-versjon: v1.9.18-module.32, v1.9.19-module.33 eller v2.0.0.');assertUniversalRenderer(expectedTemplate,compatibilityVersion);}
  if(publicIdentity(site)&&!supportsIdentity(manifest.version))throw Error('Identitetsprofil krever Smart Assistant v1.9.10-module.24 eller nyere.');
  tell('module',`Inkluderer Smart Assistant ${manifest.version} i nettstedseksporten …`);
 }
 return {universal,assistantExperience,assistantSourceHashes,buildModuleRoot:site.smartAssistant?.enabled===true?moduleRoot:null};
}
export function validateLegacyModuleArchives(pub,priv,site){
 assertAnalyticsArchives(pub,priv,{enabled:site?.websiteAnalytics?.enabled===true});
 const assistantEnabled=site?.smartAssistant?.enabled===true;
 const endpoint=['api/assistant/api.php','api/assistant/session.php'];
 if(assistantEnabled&&(!endpoint.every(n=>pub.has(n))||!priv.has('app/assistant/entry-api.php')))
  throw Error('Smart Assistant mangler offentlig eller privat komponent.');
 if(!assistantEnabled&&([...pub.keys()].some(n=>n.startsWith('api/assistant/')||/^assets\/(?:css|js)\/smart-assistant(?:-live)?\.(?:css|js)$/.test(n))||[...priv.keys()].some(n=>n.startsWith('app/assistant/')&&!['app/assistant/','app/assistant/status.php'].includes(n))))throw Error('Deaktivert assistent ble eksportert.');
 }
export function legacyAssistantInstructions(universalPlan){
 return Buffer.from(universalPlan?`UNIVERSELL TESTEKSPORT – IKKE PRODUKSJON\nAdapter: ${universalPlan.runtime.project.adapter}\nProsjekt: ${universalPlan.runtime.project.projectId}\nTilgjengelige funksjoner: ${universalPlan.runtime.publishedCapabilities.join(', ')}\nIkke tilgjengelig: ${universalPlan.unavailableCapabilities.join(', ')||'Ingen'}\nBruk en separat testkonto. Steng tilgang til nettstedet under overføring. Installer begge ZIP-filer sammen, kontroller privat runtime og status før tilgang åpnes. Ikke legg privat ZIP i webroten. Ved tilbakeføring/deaktivering: fjern ${RUNTIME_PATH} fra kontomappen før tilgang åpnes. Fjern gamle assistentfiler ved deaktivering. Behold XML, config og storage. Se RELEASE-v1.0.8.md.\n`:`KOMPATIBILITETSMODUS / AV\nVed overgang fra universell testeksport må ${RUNTIME_PATH} fjernes fra kontomappen mens nettstedet er stengt. Installer begge ZIP-filer sammen. Ved deaktivert assistent: fjern gamle offentlige assistentfiler og private assistentfiler unntatt ny status.php (ready=false). Ikke slett XML, config eller storage.\n`);
}
