import {securityOwnsAssets,optimizePublicationAssets} from './security-publication.mjs';
import {versionPublicationAssets} from './publication-asset-versions.mjs';
import {verifyFinalPublicationLayout,expectedPropertyShells} from './publication-layout-integrity.mjs';
import {staticRoutes} from '../engines/cbpm-astro-v1/lib/site-project.mjs';
import {migrateCentralConsent} from './analytics-central-consent.mjs';
/** Host composition root; the generic pipeline has no module dependencies. */
import {createLegacyPublicationStages} from './legacy-publication-adapters.mjs';
import {applyUniversalPublication,finalizeUniversalPublication,runUniversalHooks} from './universal-publication.mjs';
import {applyMediaPublication} from './universal-media.mjs';
import {finalizeFurnitureWebsite} from './furniture-website-release.mjs';
import {writeZip} from './project-archive.mjs';
const zip=(map,privateFiles=false)=>writeZip([...map].map(([name,bytes])=>({name,bytes})),{privateFiles});
const stage=(id,phase,run)=>({id,phase,run});
const result=(s,patch,results={})=>({...s,...patch,results:{...s.results,...results}});
export function createPublicationStages(options){
 const {site,universalPayloads=[],zipFiles,tell=()=>{}}=options;
 const legacy=createLegacyPublicationStages(options);
 return [...legacy.filter(s=>s.phase==='assemble'),
 stage('core-media','assemble',s=>{const pub=zipFiles(s.archive);if(!applyMediaPublication({pub,manifest:s.manifest,site}))return null;tell('media','Inkluderer medieinnstillinger …');return result(s,{archive:zip(pub)});}),
 stage('universal-assemble','assemble',async s=>{
  const pub=zipFiles(s.archive),priv=zipFiles(s.privateArchive);const universalRefs=await applyUniversalPublication({pub,priv,manifest:s.manifest,site,payloads:universalPayloads,reports:s.universalReports});
  return universalRefs.length?result(s,{archive:zip(pub),privateArchive:zip(priv,true)},{universalRefs}):null;
 }),
 stage('universal-finalize','finalizePackage',async s=>{
  const pub=zipFiles(s.archive),priv=zipFiles(s.privateArchive);const changed=await finalizeUniversalPublication({pub,priv,manifest:s.manifest,site,payloads:universalPayloads,reports:s.universalReports});
  return changed?result(s,{archive:zip(pub),privateArchive:zip(priv,true)}):null;
 }),
 stage('core-furniture-website','finalizePackage',s=>{
  // Run after Analytics/assistant + universal finalizers and before the protect
  // phase. Website Security must inspect the actual deployed furniture PHP.
  const next=finalizeFurnitureWebsite({...s,site,zipFiles,propertyRuntime:options.propertyRuntime});
  tell('media',`Møbelvisning: ${next.routes} PHP-ruter installert, ingen møbelkatalog eller møbelbilder i nettsideeksporten.`);
  return result(s,{archive:next.archive,privateArchive:next.privateArchive});
 }),
 stage('host-consent-integration','finalizePackage',s=>{
  const pub=zipFiles(s.archive),priv=zipFiles(s.privateArchive);const changed=migrateCentralConsent({pub,priv,manifest:s.manifest,payloads:universalPayloads,analyticsVersion:options.analyticsPayload?.ref?.version,analyticsPayload:options.analyticsPayload,analyticsEnabled:site.websiteAnalytics?.enabled===true});
  return changed?result(s,{archive:zip(pub),privateArchive:zip(priv,true)}):null;
 }),
 stage('universal-finalize-website','finalizePackage',async s=>{
  if(!universalPayloads.length)return null;
  const pub=zipFiles(s.archive),priv=zipFiles(s.privateArchive);const changed=await finalizeUniversalPublication({pub,priv,manifest:s.manifest,site,payloads:universalPayloads,reports:s.universalReports,phase:'finalizeWebsite',routes:staticRoutes(site)});
  return changed?result(s,{archive:zip(pub),privateArchive:zip(priv,true)}):null;
 }),
 stage('core-layout-integrity','finalizePackage',s=>{
  const pub=zipFiles(s.archive);
  const staticModules=[],dynamicModules=[];
  // Payloads have already passed signed module validation in the assemble stage.
  for(const payload of universalPayloads){const m=JSON.parse(payload.files.get('module.json').toString('utf8'));const paths=m.assets.map(n=>`/assets/wset-modules/${m.id}/${n.slice(7)}`);staticModules.push(...paths);if(m.website?.dynamicPages)dynamicModules.push(...paths);}
  if(site.smartAssistant?.enabled===true)dynamicModules.push('/assets/css/smart-assistant.css','/assets/js/smart-assistant.js','/assets/js/smart-assistant-live.js');
  verifyFinalPublicationLayout(pub,staticRoutes(site),{staticModules,dynamicModules,phase:'Layout etter modulinnsetting, før Website Security',propertyShells:expectedPropertyShells(site)});
  return null;
 }),
 stage('core-asset-optimization','finalizePackage',async s=>{
  if(site.websiteSecurity?.enabled!==true)return null;
  const next=await optimizePublicationAssets({payload:options.securityPayload,archive:s.archive,privateArchive:s.privateArchive,manifest:s.manifest});
  if(!next)return null;
  tell('security','Produksjonsoptimalisering: '+next.report.optimized+' ressurser.');
  return result(s,{archive:next.archive,manifest:next.manifest},{assetOptimization:next.report});
 }),
 stage('core-asset-versions','finalizePackage',s=>{
  if(securityOwnsAssets(options.securityPayload))return null; // Legacy 1.6 compatibility only.
  const pub=zipFiles(s.archive);const count=versionPublicationAssets(pub,s.manifest);
  if(!count)return null;return result(s,{archive:zip(pub)});
 }),
 stage('universal-validation','beforeValidate',async s=>{
  const reports=await runUniversalHooks({site,payloads:universalPayloads,phase:'beforeValidate',pub:zipFiles(s.archive),priv:zipFiles(s.privateArchive)});
  return reports.length?result(s,{universalReports:[...s.universalReports,...reports]}):null;
 }),...legacy.filter(s=>s.phase!=='assemble')];
}
