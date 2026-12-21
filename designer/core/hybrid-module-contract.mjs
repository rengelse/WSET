import {inspectSignedFiles} from './universal-module-contract.mjs';
import {SECURITY_ID,SECURITY_FILES,validateSecurityManifest,inspectSecurityFiles} from './security-module-contract.mjs';
/** Host-owned hybrid registry. Manifests describe payloads; they cannot grant permissions.
 * No imported code is evaluated by this contract or by library selection. */
const version=/^\d+\.\d+\.\d+(?:[-+][A-Za-z0-9.+-]+)?$/;
export const legacyAnalyticsVersions=Object.freeze(['1.0.1','1.1.0','1.2.0','1.3.0','1.4.0']);
// Signed releases select only a host-defined ABI by exact capability inventory.
export const analyticsAbi=(v,capabilities)=>legacyAnalyticsVersions.includes(v)?v:Array.isArray(capabilities)&&capabilities.join('|')==='traffic|real_estate|smart_assistant|conversion|furniture'?'1.4.0':'1.3.0';
export const HYBRID_SCHEMA='wset-hybrid-module-v1';
const registry=new Map();
const analytics={id:'website-analytics',name:'Website Analytics',description:'Statistikk og besøksanalyse',icon:'chart',adapter:'website-analytics-v1',configKey:'websiteAnalytics',settingsRoute:'analytics',settingsIcon:'search',workspaceTab:'analytics',capabilities:['traffic','real_estate','smart_assistant','conversion','furniture'],website:{publicRoot:'website/public',privateRoot:'website/private',script:'assets/analytics/collector.js',collectEndpoint:'api/analytics/collect.php',readEndpoint:'api/analytics/report.php'},runtime:'desktop/client.mjs',publicFiles:['assets/analytics/collector.js','api/analytics/collect.php','api/analytics/report.php'],privateFiles:['app/analytics/bootstrap.php','app/analytics/config.example.php','app/analytics/core.php','app/analytics/maintenance.php','app/analytics/schema.sql','app/analytics/schema.sqlite.sql','app/analytics/storage.php','app/analytics/store.php'],publicNamespaces:['assets/analytics','api/analytics'],privateNamespaces:['app/analytics'],persistentRoots:['storage/analytics'],runtimeReady:true};
registry.set(analytics.id,analytics);
registry.set(SECURITY_ID,{id:SECURITY_ID,name:'Website Security & Production Protection',description:'Produksjonsoptimalisering og sikkerhetskontroll av nettsted',icon:'puzzle',adapter:'website-security-v1',configKey:'websiteSecurity',settingsRoute:'security',settingsIcon:'search',capabilities:['security.audit','security.protect','security.verify'],publicFiles:[],privateFiles:[],publicNamespaces:[],privateNamespaces:[],persistentRoots:[],runtimeReady:true});
export const hybridIds=()=>[...registry.keys()];
export const isHybridId=id=>registry.has(id);
export function hybridDescriptor(id){const d=registry.get(id);if(!d)throw Error('Ukjent hybridmodul.');return structuredClone(d);}
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const plain=(v,n)=>typeof v==='string'&&v.trim()&&v.length<=n&&!/[\x00-\x1f\x7f<>]/.test(v);
export function validateHybridManifest(v,id=v?.id){
 if(id===SECURITY_ID)return validateSecurityManifest(v);
 const d=hybridDescriptor(id);
 if(!exact(v,['schema','contractVersion','id','name','description','icon','version','scope','configKey','defaultEnabled','capabilities','website','application'])||v.schema!==HYBRID_SCHEMA||v.id!==id||v.contractVersion!==1||v.scope!=='hybrid'||v.configKey!==d.configKey||v.defaultEnabled!==false||typeof v.version!=='string'||v.version.length>80||!version.test(v.version)||!plain(v.name,120)||!plain(v.description,300)||v.icon!==d.icon||!Array.isArray(v.capabilities)||(v.version==='1.0.1'?v.capabilities.join('|')!=='traffic':v.version==='1.1.0'?v.capabilities.join('|')!=='traffic|real_estate':v.version==='1.2.0'?v.capabilities.join('|')!=='traffic|real_estate|smart_assistant':v.version==='1.3.0'?v.capabilities.join('|')!=='traffic|real_estate|smart_assistant|conversion':v.version==='1.4.0'?v.capabilities.join('|')!=='traffic|real_estate|smart_assistant|conversion|furniture':!['traffic','traffic|real_estate','traffic|real_estate|smart_assistant|conversion','traffic|real_estate|smart_assistant|conversion|furniture'].includes(v.capabilities.join('|')))||v.capabilities.some(x=>typeof x!=='string')||!exact(v.website,Object.keys(d.website))||Object.entries(d.website).some(([k,x])=>v.website[k]!==x)||!exact(v.application,['adapter','runtime'])||v.application.adapter!==d.adapter||v.application.runtime!==d.runtime)throw Error('Ugyldig eller ukjent hybridmodulkontrakt.');
 return {id,version:v.version,scope:'hybrid',contractVersion:1,adapter:d.adapter,metadata:{name:v.name,description:v.description,icon:v.icon}};
}
export function hybridRequiredFiles(id,version){if(id===SECURITY_ID)return version==='1.6.0'?[...SECURITY_FILES]:['module.json','signature.json','wset_entry.py'];const d=hybridDescriptor(id);return ['module.json',d.runtime,...d.publicFiles.map(n=>d.website.publicRoot+'/'+n),...d.privateFiles.map(n=>d.website.privateRoot+'/'+n),...(['1.2.0','1.3.0','1.4.0'].includes(version)?[d.website.privateRoot+'/app/analytics/assistant.php']:[]),...(['1.3.0','1.4.0'].includes(version)?[d.website.privateRoot+'/app/analytics/conversion.php']:[]),...(version==='1.4.0'?[d.website.privateRoot+'/app/analytics/furniture.php']:[])];}
// Optional signed contract for compatible, no-migration backend transitions.
// A declaration cannot expand namespaces or grant access to persistent storage.
export function validateAnalyticsUpdateContract(bytes){
 let c;try{c=JSON.parse(bytes.toString('utf8'));}catch{throw Error('Ugyldig Analytics runtime-oppdateringskontrakt.');}
 if(!exact(c,['schema','fromRuntime','dataPolicy','reportProtocol',...(Object.hasOwn(c||{},'keywordDelete')?['keywordDelete']:[])])||('keywordDelete' in c&&c.keywordDelete!=='stdin-v1')||c.schema!=='wset-analytics-runtime-update-v1'||c.dataPolicy!=='preserve-no-migration'||c.reportProtocol!=='3'||!Array.isArray(c.fromRuntime)||!c.fromRuntime.length||c.fromRuntime.length>100||new Set(c.fromRuntime).size!==c.fromRuntime.length||c.fromRuntime.some(x=>typeof x!=='string'||!/^[a-f0-9]{64}$/.test(x)))throw Error('Ugyldig Analytics runtime-oppdateringskontrakt.');
 return c;
}
export function inspectHybridFiles(entries,id){if(id===SECURITY_ID)return inspectSecurityFiles(entries);
 const prefix=`modules/${id}/`,required=hybridRequiredFiles(id),allowed=new Set([...hybridRequiredFiles(id,'1.4.0'),'README.md','signature.json','runtime-update.json']),files=new Map();
 for(const {name,bytes} of entries){const rel=name.slice(prefix.length);if(!name.startsWith(prefix)||!allowed.has(rel)||files.has(rel)||!Buffer.isBuffer(bytes)||!bytes.length||bytes.length>1024*1024)throw Error('Ikke godkjent hybridmodulfil: '+name);files.set(rel,bytes);}
 if(required.some(n=>!files.has(n)))throw Error('Hybridmodulen mangler nødvendige filer.');
 let manifest;try{manifest=JSON.parse(files.get('module.json').toString('utf8'));}catch{throw Error('Ugyldig hybridmanifest.');}
 const info=validateHybridManifest(manifest,id);const signed=files.has('signature.json'),versionFiles=hybridRequiredFiles(id,signed?analyticsAbi(info.version,manifest.capabilities):info.version),legacy=legacyAnalyticsVersions.includes(info.version);if(versionFiles.some(n=>!files.has(n))||[...files.keys()].some(n=>!['README.md','signature.json','runtime-update.json'].includes(n)&&!versionFiles.includes(n)))throw Error('Ugyldig versjonsinventar.');if(files.has('runtime-update.json')){if(!signed||legacy)throw Error('Runtime-oppdateringskontrakt krever signert Analytics-modul.');validateAnalyticsUpdateContract(files.get('runtime-update.json'));}if(legacy&&files.has('signature.json'))throw Error('Låst Analytics-versjon kan ikke erstattes med signert pakke.');if(signed&&!['traffic|real_estate|smart_assistant|conversion','traffic|real_estate|smart_assistant|conversion|furniture'].includes(manifest.capabilities.join('|')))throw Error('Signert Analytics krever en støttet full ABI.');return {...info,files,...(signed?{publisher:inspectSignedFiles(files)}:{})};
}
/** Reserved persistent storage is not a deployment payload. Case-insensitive for Windows. */
const under=(name,root)=>name.toLowerCase()===root.toLowerCase()||name.toLowerCase().startsWith(root.toLowerCase()+'/');
export const isHybridRuntimePath=name=>[...registry.values()].some(d=>d.persistentRoots.some(root=>under(name,root)));
export function assertNoHybridRuntimePaths(names){for(const name of names)if(isHybridRuntimePath(name))throw Error('Permanent analytics-lagring kan ikke inkluderes i publiseringsarkiv: '+name);}
/** Until a trusted integration is shipped, no collector or executable runtime may be deployed. */
export function assertHybridDeploymentReady(site){for(const d of registry.values())if(site?.[d.configKey]?.enabled===true&&!d.runtimeReady)throw Error(d.name+' er ikke klar for aktivering eller publisering i denne WSET-versjonen.');}
export function assertNoHybridPayloads(publicNames,privateNames){
 const blocked=[...registry.values()].filter(d=>!d.runtimeReady);
 for(const n of publicNames)if(blocked.some(d=>d.publicNamespaces.some(root=>under(n,root))))throw Error('Hybridmodulens publisering er ikke godkjent: '+n);
 for(const n of privateNames)if(blocked.some(d=>d.privateNamespaces.some(root=>under(n,root))))throw Error('Hybridmodulens publisering er ikke godkjent: '+n);
}
