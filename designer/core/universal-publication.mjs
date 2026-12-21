import {selectedProgramModule,moduleReference} from './module-library.mjs';
import {universalId,validateUniversalSettings,sha,assertPublisherTrusted,inspectUniversalFiles,reviewState,reviewedPublicSettings} from './universal-module-contract.mjs';
import {addBackend,assertBackendApproved} from './universal-backend.mjs';
import {runWasm} from './universal-wasm.mjs';
import {moduleAssetTags,injectModuleHead} from './universal-website-assets.mjs';
import {executeRuntimeRules} from './universal-runtime-rules.mjs';
function activeIds(site){const config=site?.universalModules??{};if(!config||typeof config!=='object'||Array.isArray(config)||Object.keys(config).length>50)throw Error('Ugyldig universell modulkonfigurasjon.');const ids=Object.keys(config).sort();for(const id of ids)if(!universalId(id)||typeof config[id]?.enabled!=='boolean')throw Error('Ugyldig universell modulaktivering.');return ids.filter(id=>config[id].enabled);}
export async function resolveUniversalModules(libraryRoot,site){const result=[];for(const id of activeIds(site)){const selected=await selectedProgramModule({libraryRoot,id});if(!selected)throw Error('Aktiv modul mangler eller er ikke godkjent: '+id);if(selected.manifest.server)await assertBackendApproved(libraryRoot,moduleReference(selected),selected.files);result.push({ref:moduleReference(selected),files:selected.files,settings:validateUniversalSettings(selected.manifest,site.universalModules[id].settings,site),libraryRoot});}return result;}
async function checkedModules(site,payloads){if(JSON.stringify(activeIds(site))!==JSON.stringify(payloads.map(p=>p.ref.id)))throw Error('Modulgrunnlag mangler eller avviker.');const result=[];for(const p of payloads){const id=p.ref.id;const checked=inspectUniversalFiles([...p.files].map(([n,bytes])=>({name:`modules/${id}/${n}`,bytes})),id);await assertPublisherTrusted(p.libraryRoot,checked.publisher,id);if(checked.version!==p.ref.version)throw Error('Modulversjon avviker.');if(checked.manifest.server)await assertBackendApproved(p.libraryRoot,p.ref,checked.files);const settings=validateUniversalSettings(checked.manifest,site.universalModules[id].settings,site);const review=reviewState(checked,settings,site);if(review&&!review.approved)throw Error('Modulinnhold må gjennomgås og godkjennes før publisering: '+id);result.push({...checked,ref:p.ref,settings});}return result;}
const hasHook=(m,phase)=>m.contractVersion===2&&(m.manifest.hooks[phase]?.length||m.manifest.runtime?.phases.includes(phase));
async function executeHook(m,{phase,pub,priv,add,replace,routes,committed=false}){
 const ctx={settings:m.settings,phase,pub,priv,add,replace,routes,committed},records=executeRuntimeRules({manifest:m.manifest,...ctx});
 const runtime=m.manifest.runtime;if(runtime?.phases.includes(phase)){
  const actions=await runWasm(m.files.get(runtime.file),{schema:'wset-wasm-input-v1',phase,settings:m.settings,committed});
  const {runtime:unused,server:unusedServer,ui:unusedUI,website:unusedWebsite,privateProvisioning:unusedProvisioning,...base}=m.manifest;const dynamic={...base,hooks:{[phase]:actions},permissions:runtime.permissions};
  records.push(...executeRuntimeRules({manifest:dynamic,...ctx,subset:true}));
 }return records;
}
export async function runUniversalHooks({site,payloads=[],phase,pub,priv,committed=false}){const reports=[];for(const m of await checkedModules(site,payloads)){if(!hasHook(m,phase))continue;try{const records=await executeHook(m,{phase,pub,priv,committed});reports.push({ref:m.ref,phase,status:'passed',settingsHash:sha(JSON.stringify(m.settings)),records});}catch(e){throw Error(e.message,{cause:e});}}return reports;}
// Native property entrypoints execute the shared PHP listing runtime; their
// document head belongs to the locale/category opening fragment. Only the
// explicit entrypoint and redirect forms in the existing native PHP contract
// qualify, never an arbitrary headless localized PHP document.
export function isNativePropertyDispatcher(name,source,files){
 const localePattern='([a-z]{2,3}(?:-[a-zA-Z0-9]{2,8})*)';
 const route=new RegExp('^'+localePattern+'/eiendommer/(?:(boliger-til-salgs|nybygg)/)?(index|bolig)\\.php$').exec(name);
 const normalized=text=>text.replace(/\r\n/g,'\n').trimEnd();
 if(route){
  const [,locale,category,file]=route,id=category==='boliger-til-salgs'?'properties':category==='nybygg'?'developments':'all',view=file==='index'?'catalogue':'detail';
  const expected=`<?php
declare(strict_types=1);
define('CBPM_MODULE','${id}');
define('CBPM_LOCALE','${locale}');
define('CBPM_VIEW','${view}');
require dirname(__DIR__,${category?3:2}).'/api/property/listing.php';`;
  if(normalized(source)!==expected)return false;
  for(const path of ['api/property/listing.php','api/property/public-config.php',...['open','close'].map(part=>`api/property/shell/${locale}/${id}-${part}.php`)]){
   if(!files.get(path)?.length)throw Error('Modulen mangler PHP-rutens mål eller malfragment: '+path+' (fra '+name+')');
  }
  return true;
 }
 const redirect=new RegExp('^'+localePattern+'/nybygg/(index|bolig)\\.php$').exec(name);
 if(redirect){
  const [,locale,file]=redirect,url=`/${locale}/eiendommer/nybygg/`;
  const expected=`<?php
declare(strict_types=1);
$target='${url}';
${file==='bolig'?"$id=filter_input(INPUT_GET,'id',FILTER_VALIDATE_INT); if($id&&$id>0)$target.='bolig.php?id='.rawurlencode((string)$id);":''}
header('Location: '.$target,true,301);
exit;`;
  if(normalized(source)!==expected)return false;
  const target=url.slice(1)+file+'.php',bytes=files.get(target);
  if(!bytes?.length||!isNativePropertyDispatcher(target,bytes.toString('utf8'),files))throw Error('Modulen mangler PHP-omdirigeringens mål: '+target+' (fra '+name+')');
  return true;
 }
 return false;
}
export async function applyUniversalPublication({pub,priv=new Map(),manifest,site,payloads=[],reports=[]}){
 const modules=await checkedModules(site,payloads),nextPub=new Map(pub),nextPriv=new Map(priv),hashes={...manifest.files},nextReports=[];
 const add=(scope,n,b)=>{const map=scope==='private'?nextPriv:nextPub;if([...map.keys()].some(k=>k.toLowerCase()===n.toLowerCase()))throw Error('Modulressurs kolliderer: '+n);map.set(n,b);if(scope==='public')hashes[n]=sha(b);};
 for(const m of modules){const id=m.id,base=`assets/wset-modules/${id}/`;
  // All settings are non-secret. A v2 module may place selected values outside the webroot as well.
  add('public',base+'settings.json',Buffer.from(JSON.stringify(reviewedPublicSettings(m,m.settings,site))+'\n'));const tags=moduleAssetTags(m.manifest);for(const n of m.manifest.assets)add('public',base+n.slice(7),m.files.get(n));
  for(const [n,b] of nextPub){if(!tags.length)continue;const isHtml=n.endsWith('.html'),isPhp=n.endsWith('.php')&&m.manifest.website?.dynamicPages;if(!isHtml&&!isPhp)continue;const html=b.toString('utf8'),injected=injectModuleHead(html,tags,{php:!!isPhp,document:n});if(injected===null){if(isPhp&&isNativePropertyDispatcher(n,html,nextPub))continue;if(isPhp&&!(/^(?!api\/)[^/]+\/.*(?:index|pakke)\.php$/.test(n)||/^[^/]+\/(?:eiendommer\/(?:boliger-til-salgs\/|nybygg\/)?|nybygg\/)bolig\.php$/.test(n)||/^api\/property\/shell\/[^/]+\/.+-open\.php$/.test(n))||n==='index.html')continue;throw Error('Modulen finner ikke HTML head: '+n);}if(injected===html)continue;const out=Buffer.from(injected);nextPub.set(n,out);hashes[n]=sha(out);}
  for(const n of m.manifest.resources||[]){const privateResource=n.startsWith('backend-data/');add(privateResource?'private':'public',(privateResource?`app/wset-modules/${id}/`:base)+n.split('/')[1],m.files.get(n));}
  addBackend(m,add);
  if(hasHook(m,'generate')){const records=await executeHook(m,{phase:'generate',pub:nextPub,priv:nextPriv,add});nextReports.push({ref:m.ref,phase:'generate',status:'passed',settingsHash:sha(JSON.stringify(m.settings)),records});}
 }
 if(modules.length&&nextPub.has('cbpm-publication-manifest.json'))nextPub.set('cbpm-publication-manifest.json',Buffer.from(JSON.stringify({...manifest,files:hashes},null,2)+'\n'));
 // No partial mutation of the input packages if any rule fails.
 for(const [n,b] of nextPub)pub.set(n,b);for(const [n,b] of nextPriv)priv.set(n,b);manifest.files=hashes;reports.push(...nextReports);return modules.map(m=>m.ref);
}

/** Run after all assets are assembled and before protection. Commit only if every module succeeds. */
export async function finalizeUniversalPublication({pub,priv=new Map(),manifest,site,payloads=[],reports=[],phase='finalizePackage',routes}){
 if(!['finalizePackage','finalizeWebsite'].includes(phase))throw Error('Ugyldig sluttbehandlingsfase.');
 const modules=(await checkedModules(site,payloads)).filter(m=>hasHook(m,phase));
 if(!modules.length)return false;
 const nextPub=new Map(pub),nextPriv=new Map(priv),hashes={...manifest.files},nextReports=[];
 const add=(scope,n,b)=>{const map=scope==='private'?nextPriv:nextPub;if([...map.keys()].some(k=>k.toLowerCase()===n.toLowerCase()))throw Error('Modulressurs kolliderer: '+n);map.set(n,b);if(scope==='public')hashes[n]=sha(b);};
 const replace=(scope,n,b)=>{const map=scope==='private'?nextPriv:nextPub;if(!map.has(n))throw Error('Modulressurs mangler: '+n);map.set(n,b);if(scope==='public')hashes[n]=sha(b);};
 for(const m of modules){const records=await executeHook(m,{phase,pub:nextPub,priv:nextPriv,add,replace,routes});nextReports.push({ref:m.ref,phase,status:'passed',settingsHash:sha(JSON.stringify(m.settings)),records});}
 if(!nextPub.has('cbpm-publication-manifest.json'))throw Error('Sluttbehandling krever manifest før beskyttelse.');
 nextPub.set('cbpm-publication-manifest.json',Buffer.from(JSON.stringify({...manifest,files:hashes},null,2)+'\n'));
 for(const [n,b] of nextPub)pub.set(n,b);for(const [n,b] of nextPriv)priv.set(n,b);manifest.files=hashes;reports.push(...nextReports);return true;
}
