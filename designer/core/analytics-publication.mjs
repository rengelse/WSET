import {centralInventory,centralFiles,signedCentralFiles,bridgePath,providerPath,checkProvider} from './analytics-central-consent.mjs';
import {conversionHost,conversionEndpoint,patchConversionContact,patchConversionSiteJS,patchConversionEstate,patchConversionSearch,patchConversionAssistant,patchConversionAssistantJS} from './analytics-conversion-adapter.mjs';
import {aiHostAdapter,aiConsentEndpoint,patchAssistantAnalytics} from './analytics-ai-adapter.mjs';
import {createHash} from 'node:crypto';
import {analyticsVersionFiles} from './analytics-trust.mjs';
import {consentScript,estateConsentScript,aiConsentScript,conversionConsentScript,furnitureConsentScript} from './analytics-consent.mjs';
import {AsyncLocalStorage} from 'node:async_hooks';
import {analyticsAbi,legacyAnalyticsVersions,validateAnalyticsUpdateContract} from './hybrid-module-contract.mjs';
import {assertBackendApproved} from './universal-backend.mjs';
import {listHybridModules,resolveHybridReference,readHybridPayload} from './module-library.mjs';
import {staticRoutes} from '../engines/cbpm-astro-v1/lib/site-project.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const consentPath='assets/analytics/consent.js';
const under=(n,r)=>n.toLowerCase()===r||n.toLowerCase().startsWith(r+'/');
const owned=(n,kind)=>kind==='public'?under(n,'assets/analytics')||under(n,'api/analytics'):under(n,'app/analytics');
const consentFor=v=>v==='1.4.0'?furnitureConsentScript:v==='1.3.0'?conversionConsentScript:v==='1.2.0'?aiConsentScript:v==='1.1.0'?estateConsentScript:consentScript;
// New full-ABI releases expose trackEstate; legacy releases keep their exact scripts for rollback.
const modernConsent=(version,abi,text)=>!legacyAnalyticsVersions.includes(version)&&abi==='1.4.0'?text.replace('const request=new AbortController();estatePending.add(request);',"if(typeof analytics.trackEstate==='function'){analytics.trackEstate(context);return;}\n const request=new AbortController();estatePending.add(request);"):text;
const selectedConsent=(version,abi,{ai,conversion,furniture})=>modernConsent(version,abi,abi==='1.4.0'&&furniture?furnitureConsentScript:['1.3.0','1.4.0'].includes(abi)&&!conversion?(ai?aiConsentScript:estateConsentScript):abi==='1.2.0'&&!ai?estateConsentScript:abi==='1.4.0'?conversionConsentScript:consentFor(abi));
const aiFiles={'private/app/analytics/host-assistant.php':aiHostAdapter,'public/api/analytics/assistant-consent.php':aiConsentEndpoint};
const conversionFiles={'private/app/analytics/host-conversion.php':conversionHost,'public/api/analytics/conversion-consent.php':conversionEndpoint};
const conversionPayload=Object.entries(conversionFiles).map(([key,text])=>({kind:key.split('/')[0],name:key.slice(key.indexOf('/')+1),bytes:Buffer.from(text)}));
const aiPayload=Object.entries(aiFiles).map(([key,text])=>({kind:key.split('/')[0],name:key.slice(key.indexOf('/')+1),bytes:Buffer.from(text)}));
const inventories=Object.fromEntries(Object.entries(analyticsVersionFiles).map(([v,f])=>[v,{...f,...(['1.2.0','1.3.0','1.4.0'].includes(v)?Object.fromEntries(Object.entries(aiFiles).map(([k,v])=>[k,sha(v)])):{}),...(['1.3.0','1.4.0'].includes(v)?Object.fromEntries(Object.entries(conversionFiles).map(([k,v])=>[k,sha(v)])):{}),['public/'+consentPath]:sha(consentFor(v))}]));
// Exact v1.0.44 host consent bytes remain trusted for recovery of existing deployments.
const previousConsentHashes={
 '1.0.1':['81cdfb0923d6741b1a6affcd7b016fa321442f6fda7f650e3598fc048a74f917'],
 '1.1.0':['c0d97dd1b2bbd0b9b21b263aa7b2f4bcf74cf1b514657efc759cf745a5afc24a'],
 '1.2.0':['c0d97dd1b2bbd0b9b21b263aa7b2f4bcf74cf1b514657efc759cf745a5afc24a','3614383c24cee7ff2f91ae6b3f9798a017853fb8e8c89dcdaf70f3526ed68233'],
 '1.3.0':['c0d97dd1b2bbd0b9b21b263aa7b2f4bcf74cf1b514657efc759cf745a5afc24a','3614383c24cee7ff2f91ae6b3f9798a017853fb8e8c89dcdaf70f3526ed68233','9037a1c72652cac66bfd0a4c13546b7d35ed5e932e34dbf89fdd2974df260d08']};
// Scoped, verified local publisher and per-content approvals, not trust embedded in a website archive.
const releaseScope=new AsyncLocalStorage();
export async function withAnalyticsReleaseTrust(libraryRoot,fn){
 const releases=[];for(const ref of await listHybridModules({libraryRoot,id:'website-analytics',includeRetired:true})){
  if(legacyAnalyticsVersions.includes(ref.version))continue;
  const found=await resolveHybridReference({libraryRoot,ref,includeRetired:true});if(!found?.publisher)continue;
  try{await assertBackendApproved(libraryRoot,ref,found.files);}catch{continue;}
  const capabilities=JSON.parse(found.files.get('module.json').toString('utf8')).capabilities,abi=analyticsAbi(ref.version,capabilities);
  const runtime=Object.fromEntries([...found.files].filter(([n])=>n.startsWith('website/')).map(([n,b])=>[n.slice(8),sha(b)]));
  const inventory={...runtime};
  for(const [n,b] of Object.entries({...aiFiles,...conversionFiles}))inventory[n]=sha(b);
  inventory['public/'+consentPath]=sha(modernConsent(ref.version,abi,consentFor(abi)));
  let central=null;if(abi==='1.4.0'){try{central=centralInventory(inventory,signedCentralFiles(found.files.get('website/public/assets/analytics/collector.js'),found.files.get('website/public/api/analytics/collect.php')));}catch{/* incompatible central slots: never accept a central archive */}}
  releases.push({version:ref.version,checksum:ref.checksum,inventory,abi,central,runtime,update:found.files.has('runtime-update.json')?validateAnalyticsUpdateContract(found.files.get('runtime-update.json')):null});
 }
 return releaseScope.run({libraryRoot,releases},fn);
}
// Only entries verified in the current local publisher/backend approval scope.
// Return copies; callers cannot modify the trusted release registry.
export function approvedAnalyticsRuntimeReleases(){
 return structuredClone((releaseScope.getStore()?.releases||[]).filter(r=>r.abi==='1.4.0'));
}
const availableInventories=()=>[...Object.entries(inventories).map(([version,inventory])=>({version,inventory,abi:analyticsAbi(version),central:version==='1.4.0'?centralInventory(inventory):null})),...(releaseScope.getStore()?.releases||[])];
export const aiEnabled=site=>site?.websiteAnalytics?.enabled===true&&site.websiteAnalytics.assistant===true&&site.smartAssistant?.enabled===true;
export const conversionEnabled=site=>site?.websiteAnalytics?.enabled===true&&site.websiteAnalytics.conversion===true;
export const furnitureEnabled=site=>site?.websiteAnalytics?.enabled===true&&site.websiteAnalytics.furniture===true;
export const estateEnabled=site=>site?.websiteAnalytics?.enabled===true&&site.websiteAnalytics.realEstate===true;
const estateAvailable=site=>site?.sitePages?.some(p=>p.id==='properties'&&p.enabled!==false)===true;
export function assertAnalyticsArchives(pub,priv,{enabled,required=false,version}={}){
 const found=new Map();for(const [kind,files] of [['public',pub],['private',priv]])for(const [n,b] of files){if(owned(n,kind))found.set(kind+'/'+n,sha(b));}
 if(!found.size){if(required)throw Error('Ufullstendig Analytics-publisering.');return false;}
 if(pub.has(bridgePath)||pub.has(providerPath)){if(enabled===false||!checkProvider(pub)||!pub.has(bridgePath)||!availableInventories().some(({version:v,central:approved})=>approved&&(!version||v===version)&&found.size===Object.keys(approved).length&&Object.entries(approved).every(([k,h])=>found.get(k)===h)))throw Error('Ugyldig sentral Analytics-publisering.');return true;}
 if(enabled===false||!availableInventories().some(({version:v,inventory:approved,abi})=>(!version||v===version)&&found.size===Object.keys(approved).length&&Object.entries(approved).every(([k,h])=>found.get(k)===h||(legacyAnalyticsVersions.includes(v)&&k==='public/'+consentPath&&previousConsentHashes[abi]?.includes(found.get(k)))||(['1.2.0','1.3.0','1.4.0'].includes(abi)&&k==='public/'+consentPath&&found.get(k)===sha(modernConsent(v,abi,estateConsentScript)))||(['1.3.0','1.4.0'].includes(abi)&&k==='public/'+consentPath&&found.get(k)===sha(modernConsent(v,abi,aiConsentScript)))|| (abi==='1.4.0'&&k==='public/'+consentPath&&found.get(k)===sha(modernConsent(v,abi,conversionConsentScript))))))throw Error('Ikke godkjent eller ufullstendig Analytics-publisering.');return true;
}
export async function resolveAnalyticsPayload(libraryRoot,site){if(site?.websiteAnalytics?.enabled!==true)return null;if(releaseScope.getStore()?.libraryRoot!==libraryRoot)return withAnalyticsReleaseTrust(libraryRoot,()=>resolveAnalyticsPayload(libraryRoot,site));const payload=await readHybridPayload({libraryRoot,id:'website-analytics'});assertApprovedPayload(payload);if(furnitureEnabled(site)&&(!site.sitePages?.some(p=>p.id==='furniture'&&p.enabled!==false)||analyticsAbi(payload.ref.version,payload.capabilities)!=='1.4.0'))throw Error('Møbelstatistikk krever en aktiv møbelside og Analytics med full v1.4 ABI.');if(estateEnabled(site)&&(!estateAvailable(site)||!['1.1.0','1.2.0','1.3.0','1.4.0'].includes(analyticsAbi(payload.ref.version,payload.capabilities))))throw Error('Eiendomsstatistikk krever aktiv eiendomsside og Analytics v1.1.0 eller nyere.');if(aiEnabled(site)&&!['1.2.0','1.3.0','1.4.0'].includes(analyticsAbi(payload.ref.version,payload.capabilities)))throw Error('AI-analyse krever Analytics v1.2.0.');if(conversionEnabled(site)&&!['1.3.0','1.4.0'].includes(analyticsAbi(payload.ref.version,payload.capabilities)))throw Error('Henvendelser krever Analytics v1.3.0.');return {...payload,capabilities:['traffic',...(['1.1.0','1.2.0','1.3.0','1.4.0'].includes(analyticsAbi(payload.ref.version,payload.capabilities))?['real_estate']:[]),...(['1.2.0','1.3.0','1.4.0'].includes(analyticsAbi(payload.ref.version,payload.capabilities))?['smart_assistant']:[]),...(['1.3.0','1.4.0'].includes(analyticsAbi(payload.ref.version,payload.capabilities))?['conversion']:[]),...(analyticsAbi(payload.ref.version,payload.capabilities)==='1.4.0'?['furniture']:[])]};}
export function assertApprovedPayload(payload){
 const version=payload?.ref?.version,abi=analyticsAbi(version,payload?.capabilities),release=availableInventories().find(r=>r.version===version&&(!r.checksum||r.checksum===payload?.ref?.checksum));
 if(!release||release.abi!==abi||payload.ref.id!=='website-analytics')throw Error('Website Analytics krever godkjent modulversjon.');
 const pub=new Map(payload.publicFiles.map(f=>[f.name,f.bytes])),priv=new Map(payload.privateFiles.map(f=>[f.name,f.bytes]));pub.set(consentPath,Buffer.from(modernConsent(version,abi,consentFor(abi))));
 if(['1.3.0','1.4.0'].includes(abi))for(const f of conversionPayload)(f.kind==='public'?pub:priv).set(f.name,f.bytes);if(['1.2.0','1.3.0','1.4.0'].includes(abi))for(const f of aiPayload)(f.kind==='public'?pub:priv).set(f.name,f.bytes);
 const actual=new Map([...pub].map(([n,b])=>['public/'+n,sha(b)]).concat([...priv].map(([n,b])=>['private/'+n,sha(b)])));
 if(actual.size!==Object.keys(release.inventory).length||Object.entries(release.inventory).some(([n,h])=>actual.get(n)!==h))throw Error('Ikke godkjent eller ufullstendig Analytics-publisering.');return true;
}
// Standalone provisioning is limited to trusted Analytics runtime files. No HTML or other module is modified.
export function analyticsRuntimeFiles(site,payload,{central=false}={}){
 assertApprovedPayload(payload);
 const version=payload.ref.version,abi=analyticsAbi(version,payload.capabilities),ai=aiEnabled(site),conversion=conversionEnabled(site);
 const pub=new Map(payload.publicFiles.map(f=>[f.name,f.bytes])),priv=new Map(payload.privateFiles.map(f=>[f.name,f.bytes]));
 pub.set(consentPath,Buffer.from(selectedConsent(version,abi,{ai,conversion,furniture:furnitureEnabled(site)})));
 if(['1.3.0','1.4.0'].includes(abi))for(const f of conversionPayload)(f.kind==='public'?pub:priv).set(f.name,f.bytes);
 if(['1.2.0','1.3.0','1.4.0'].includes(abi))for(const f of aiPayload)(f.kind==='public'?pub:priv).set(f.name,f.bytes);
 assertAnalyticsArchives(pub,priv,{required:true,version});
 // Install the exact centrally governed runtime without publishing or fabricating
 // the consent provider's reviewed settings. Until that provider is live,
 // the bridge and PHP receipt gate deny collection; reporting remains available.
 if(central){
  if(abi!=='1.4.0')throw Error('Sentral samtykkeintegrasjon krever full Analytics v1.4 ABI.');
  const files=version==='1.4.0'?centralFiles:signedCentralFiles(pub.get('assets/analytics/collector.js'),pub.get('api/analytics/collect.php'));
  pub.delete(consentPath);
  for(const [key,text] of Object.entries(files)){const [scope,...parts]=key.split('/');(scope==='public'?pub:priv).set(parts.join('/'),Buffer.from(text));}
  const actual=new Map([...pub].map(([n,b])=>['public/'+n,sha(b)]).concat([...priv].map(([n,b])=>['private/'+n,sha(b)])));
  const approved=availableInventories().find(r=>r.version===version&&(!r.checksum||r.checksum===payload.ref.checksum))?.central;
  if(!approved||actual.size!==Object.keys(approved).length||Object.entries(approved).some(([n,h])=>actual.get(n)!==h))throw Error('Ugyldig sentral Analytics-runtime.');
 }
 const pages=[...new Set([...staticRoutes(site).map(x=>x.page),...(estateEnabled(site)?['estate-catalogue','estate-detail']:[]),...(furnitureEnabled(site)?['furniture','furniture-detail']:[])])].sort();
 if(!pages.length||pages.length>200||pages.some(p=>!/^[a-zA-Z0-9_-]{1,80}$/.test(p)))throw Error('Analytics krever 1–200 gyldige side-ID-er.');
 return {pub,priv,pages};
}
export function approvedAnalyticsFile(kind,name,digest){
 const k=kind+'/'+name;
 return availableInventories().some(({version:v,inventory:files,abi,central})=>files[k]===digest||central?.[k]===digest||k==='public/'+consentPath&&((legacyAnalyticsVersions.includes(v)&&previousConsentHashes[abi]?.includes(digest))||[estateConsentScript,aiConsentScript,conversionConsentScript].map(s=>sha(modernConsent(v,abi,s))).includes(digest)));
}
export function applyAnalyticsPublication({pub,priv,manifest,site,payload,assistantSourceHashes=null}){
 // Never accept pre-existing analytics paths supplied by a renderer.
 for(const [kind,files] of [['public',pub],['private',priv]])for(const n of files.keys())if(owned(n,kind))throw Error('Analytics-filkonflikt: '+n);
 if(site?.websiteAnalytics?.enabled!==true)return null;
 assertApprovedPayload(payload);const estate=estateEnabled(site),ai=aiEnabled(site),conversion=conversionEnabled(site),furniture=furnitureEnabled(site);if(furniture&&analyticsAbi(payload.ref.version,payload.capabilities)!=='1.4.0')throw Error('Møbelstatistikk krever Analytics med full v1.4 ABI.');if(conversion&&!['1.3.0','1.4.0'].includes(analyticsAbi(payload.ref.version,payload.capabilities)))throw Error('Henvendelser krever Analytics v1.3.0.');if(ai&&!['1.2.0','1.3.0','1.4.0'].includes(analyticsAbi(payload.ref.version,payload.capabilities)))throw Error('AI-analyse krever Analytics v1.2.0.');if(estate&&(!estateAvailable(site)||!['1.1.0','1.2.0','1.3.0','1.4.0'].includes(analyticsAbi(payload.ref.version,payload.capabilities))))throw Error('Eiendomsstatistikk krever aktiv eiendomsside og Analytics v1.1.0 eller nyere.');const pageIds=new Set();
 for(const {page,slug} of staticRoutes(site)){
  // Furniture HTML is a build shell. Its final PHP listing and detail must
  // receive their own authoritative page IDs and signed tokens at request time.
  // A static page tag copied into pakke.php would incorrectly label detail as catalogue.
  if(page==='furniture'&&furniture)continue;
  const name=slug+'/index.html',bytes=pub.get(name);if(!bytes)continue;
  if(!/^[a-zA-Z0-9_-]{1,80}$/.test(page))throw Error('Ugyldig Analytics side-ID: '+page);
  const html=bytes.toString('utf8');if(!/<\/head\s*>/i.test(html)||/wset-analytics-page|\/assets\/analytics\//i.test(html))throw Error('Ugyldig Analytics sideintegrasjon: '+name);
  const source=estate?html.replace(/<form\b[^>]*>/gi,tag=>/\baction=["']\/[a-z][a-z-]*\/eiendommer\/["']/i.test(tag)&&/\bmethod=["']get["']/i.test(tag)?tag+'<input type="hidden" name="wset_search" value="1">':tag):html;
  const patched=source.replace(/<\/head\s*>/i,`<meta name="wset-analytics-page" content="${page}">${ai?'<meta name="wset-analytics-ai" content="1">':''}${conversion?'<meta name="wset-analytics-conversion" content="1">':''}<script defer src="/assets/analytics/collector.js"></script><script defer src="/assets/analytics/consent.js"></script></head>`);
  const data=Buffer.from(patched);pub.set(name,data);manifest.files[name]=sha(data);pageIds.add(page);
 }
 if(estate){const name='api/property/listing.php',bytes=pub.get(name);if(!bytes)throw Error('Eiendomsstatistikk mangler renderer.');const data=Buffer.from(patchEstatePublicationRenderer(bytes.toString('utf8'),{conversion,ai}));pub.set(name,data);manifest.files[name]=sha(data);const jsName='assets/js/property-search.js',js=pub.get(jsName);if(!js)throw Error('Eiendomsstatistikk mangler søkeadapter.');const patchedJs=Buffer.from(conversion?patchConversionSearch(patchEstateSearch(js.toString('utf8'))):patchEstateSearch(js.toString('utf8')));pub.set(jsName,patchedJs);manifest.files[jsName]=sha(patchedJs);pageIds.add('estate-catalogue');pageIds.add('estate-detail');}
 // Keep consent settings reachable on all generated property shells, even when
 // estate tracking is disabled or a listing page has no eligible analytics context.
 // The deferred footer script runs after any normal head collector + consent pair.
 for(const [name,bytes] of pub){
  if(!/^api\/property\/shell\/[a-zA-Z0-9-]+\/[a-zA-Z0-9_-]+-open\.php$/.test(name))continue;
  const closeName=name.replace(/-open\.php$/,'-close.php'),close=pub.get(closeName);
  if(!close)throw Error('Mangler footer for cookie-innstillinger: '+name);
  const head=bytes.toString('utf8'),tail=close.toString('utf8');
  if((head.match(/<\/head\s*>/gi)||[]).length!==1||(tail.match(/<\/body\s*>/gi)||[]).length!==1||/wset-cookie-settings-only|assets\/analytics\/consent\.js/.test(head+tail))throw Error('Ugyldig cookie-integrasjon: '+name);
  const meta='<meta name="wset-cookie-settings-only" content="1">'+(ai?'<meta name="wset-cookie-settings-ai" content="1">':'')+(conversion?'<meta name="wset-cookie-settings-conversion" content="1">':'');
  for(const [path,text] of [[name,head.replace(/<\/head\s*>/i,meta+'</head>')],[closeName,tail.replace(/<\/body\s*>/i,'<script defer src="/assets/analytics/consent.js"></script></body>')]]){const data=Buffer.from(text);pub.set(path,data);manifest.files[path]=sha(data);}
 }
 if(ai){const name='app/assistant/entry-api.php',original=priv.get(name);if(!original)throw Error('AI-analyse mangler Smart Assistant-runtime.');let entry=patchAssistantAnalytics(original.toString('utf8'),assistantSourceHashes?.entry);if(conversion&&estate){entry=patchConversionAssistant(entry);const jsName='assets/js/smart-assistant-live.js',js=pub.get(jsName);if(!js)throw Error('Mangler Smart Assistant frontend for henvendelser.');const data=Buffer.from(patchConversionAssistantJS(js.toString('utf8'),assistantSourceHashes?.live));pub.set(jsName,data);manifest.files[jsName]=sha(data);}priv.set(name,Buffer.from(entry));}
 if(conversion&&site.contactForm?.mode==='smtp'){const name='api/contact.php',file=pub.get(name),jsName='assets/js/site.js',js=pub.get(jsName);if(!file||!js)throw Error('Mangler SMTP-integrasjon.');for(const [n,b] of [[name,Buffer.from(patchConversionContact(file.toString('utf8'),['8bac55240bac0f6b8cf7acefae460c2efbdd8afe2294ba53b7a742aec24bc18b','220c966cd1e3ab66c9d7a954a7a8cad302af8a4805c2a6fbd4c8a3894eccb601']))],[jsName,Buffer.from(patchConversionSiteJS(js.toString('utf8')))]]){pub.set(n,b);manifest.files[n]=sha(b);}}
 if(['1.3.0','1.4.0'].includes(analyticsAbi(payload.ref.version,payload.capabilities)))for(const f of conversionPayload){(f.kind==='public'?pub:priv).set(f.name,f.bytes);if(f.kind==='public')manifest.files[f.name]=sha(f.bytes);}
 if(['1.2.0','1.3.0','1.4.0'].includes(analyticsAbi(payload.ref.version,payload.capabilities)))for(const f of aiPayload){(f.kind==='public'?pub:priv).set(f.name,f.bytes);if(f.kind==='public')manifest.files[f.name]=sha(f.bytes);}
 if(furniture){const slug=site.sitePages.find(p=>p.id==='furniture'&&p.enabled!==false)?.slug; if(!slug)throw Error('Møbelstatistikk krever en aktiv møbelside.');for(const language of (site.languages||[]).filter(l=>l.enabled!==false)){const base=`${language.code}/${slug}/`;if(!pub.has(base+'index.html')&&!pub.has(base+'index.php'))throw Error('Møbelstatistikk mangler katalog for '+language.code+'.');}pageIds.add('furniture');pageIds.add('furniture-detail');}
 if(!pageIds.size||pageIds.size>200)throw Error('Analytics krever 1–200 publiserte side-ID-er.');
 for(const {name,bytes} of [...payload.publicFiles,{name:consentPath,bytes:Buffer.from(selectedConsent(payload.ref.version,analyticsAbi(payload.ref.version,payload.capabilities),{ai,conversion,furniture}))}]){pub.set(name,bytes);manifest.files[name]=sha(bytes);}
 for(const {name,bytes} of payload.privateFiles)priv.set(name,bytes);
 pub.set('cbpm-publication-manifest.json',Buffer.from(JSON.stringify(manifest,null,2)+'\n'));
 assertAnalyticsArchives(pub,priv,{required:true});return {pages:[...pageIds].sort(),ref:payload.ref,realEstate:estate,assistant:ai,conversion,furniture};
}

// Host-owned adapter. The renderer supplies authoritative records and filters.
// Keep one implementation for real publication and native runtime regression tests.
export function patchEstatePublicationRenderer(text,{conversion=false,ai=false}={}){
 let estateText=patchEstateRenderer(text);if(conversion)estateText=patchConversionEstate(estateText);
 return estateText.replace("$waMeta.='<script defer",ai?"$waMeta.='<meta name=\"wset-analytics-ai\" content=\"1\"><script defer":"$waMeta.='<script defer");
}
export function patchEstateRenderer(text){
 // Source is already validated as the selected website renderer by the project
 // publication pipeline. An absolute source checksum is wrong here: the
 // property runtime is intentionally stamped with current import paths.
 // Verify strict, unique integration anchors instead; never patch an already
 // instrumented or structurally unknown renderer.
 if(typeof text!=='string'||text.includes('wset-analytics-page')||text.includes('wset_search')||!text.includes('<?php')||!text.includes('cbpm-property-search'))throw Error('Ukjent eiendomsrenderer for Analytics.');
 const replace=(old,next)=>{if(text.split(old).length!==2)throw Error('Ukjent eiendomsrenderer for Analytics.');text=text.replace(old,next);};
 const form='<form id="cbpm-property-search" class="cbpm-sale-filters" method="get" action="<?=cbpmEscape($basePath)?>" role="search">';
 replace(form,form+'<input type="hidden" name="wset_search" value="1">');
 replace("require $shell . '-open.php';",String.raw`$waMeta='';
if (!$error && !$notFound) {
    try {
        $waBootstrap=dirname(__DIR__,3).'/app/analytics/bootstrap.php';
        if (is_file($waBootstrap)) {
            require_once $waBootstrap;
            $waCfg=\Wset\Analytics\loadConfig();
            $waPage=$view==='detail'?'estate-detail':'estate-catalogue';
            if (($waCfg['enabled']??false)===true && in_array($waPage,$waCfg['pages'],true)) {
                $waContext=$view==='detail' && is_array($record)
                  ? \Wset\Analytics\propertyContext($waCfg,$waPage,$record)
                  : \Wset\Analytics\searchContext($waCfg,$waPage,$filters,$base,match($kind){1=>'new',0=>'resale',default=>'all'},$total,($_GET['wset_search']??null)==='1'&&!isset($_GET['favs'])&&!isset($_GET['page']));
                $waMeta='<meta name="wset-analytics-page" content="'.$waPage.'">';
                if ($waContext!==null) $waMeta.='<meta name="wset-analytics-real-estate" content="'.htmlspecialchars($waContext,ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8').'">';
                $waMeta.='<script defer src="/assets/analytics/collector.js"></script><script defer src="/assets/analytics/consent.js"></script>';
                header('Cache-Control: private, no-store');
            }
        }
    } catch (Throwable $waError) { $waMeta=''; }
}
ob_start();
require $shell . '-open.php';
$waShell=ob_get_clean();
if ($waMeta!=='' && substr_count(strtolower($waShell),'</head>')===1 && !str_contains($waShell,'wset-analytics-page')) $waShell=preg_replace('/<\/head>/i',$waMeta.'</head>',$waShell,1);
echo $waShell;`);
 return text;
}

/** Preserve live AJAX filtering. Record only successful search-result replacements. */
export function patchEstateSearch(text){
 // The verified project renderer can legitimately change file hashes as
 // the publishing pipeline evolves. Require the exact live-search anchors
 // below instead of a stale build-specific checksum.
 if(typeof text!=='string'||text.includes('WsetAnalyticsEstate')||!text.includes('cbpm-sale-sortform'))throw Error('Ukjent live-søkeadapter for Analytics.');
 const replace=(old,next)=>{if(text.split(old).length!==2)throw Error('Ukjent live-søkeadapter for Analytics.');text=text.replace(old,next);};
 replace('async function updateCatalogue(destination,{push=true}={})','async function updateCatalogue(destination,{push=true,search=false}={})');
 replace('const url=new URL(destination,location.href);',"const url=new URL(destination,location.href);if(search)url.searchParams.set('wset_search','1');else url.searchParams.delete('wset_search');");
 replace('old.replaceWith(replacement);',String.raw`old.replaceWith(replacement);
  if(search && !controller.signal.aborted && !url.searchParams.has('favs')){
   const context=documentNext.querySelector('meta[name="wset-analytics-real-estate"]')?.content;
   if(context)window.WsetAnalyticsEstate?.search(context);
  }
  url.searchParams.delete('wset_search');`);
 replace("params.delete('page');url.search=params.toString();updateCatalogue(url);","params.delete('page');url.search=params.toString();updateCatalogue(url,{search:!form.classList.contains('cbpm-sale-sortform')});");
 replace('updateCatalogue(formUrl(input.form));','updateCatalogue(formUrl(input.form),{search:true});');
 replace('updateCatalogue(formUrl(e.target.form));','updateCatalogue(formUrl(e.target.form),{search:true});');
 return text;
}
