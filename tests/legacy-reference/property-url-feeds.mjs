import {propertyParseCache} from './property-parse-cache.mjs';
import {isMainThread} from 'node:worker_threads';
import {runPropertyXmlJob} from './property-xml-background.mjs';
/** Project-private URL feed staging. Published XML continues to use the existing
 * New/Existing file contract; a provider snapshot never becomes public directly. */
import {randomUUID,createHash} from 'node:crypto';
import {writeFile,rename,rm,open} from 'node:fs/promises';
import {join,dirname,basename,resolve} from 'node:path';
import {safeProjectPath,readSafeProjectFile} from '../../designer/core/safe-project-path.mjs';
import {assertFeedUrl,fetchFeedBytes} from '../../designer/core/xml-http.mjs';
import {registry,cleanAuth,connection} from '../../designer/core/legacy-supplier-credentials.mjs';
export {vaultFeedPassword} from '../../designer/core/legacy-supplier-credentials.mjs';
export {feedAuthHeaders,isPublicV4,fetchFeedBytes} from '../../designer/core/xml-http.mjs';
import {parseTree,parseKyeroXML,parsePropertyFeed,MAX_PROPERTY_XML_BYTES,publicationRestricted,validServerXmlFilename} from '../../designer/core/property-xml.mjs';
import {localPropertyCatalog} from './local-property-catalog.mjs';
import {catalogueIndex,propertyMatch,propertyChanges,candidateSummary,recordKey,sourceKey} from '../../designer/core/property-identity.mjs';
const base='project/.secret-property-url-feeds',max=MAX_PROPERTY_XML_BYTES;
const categories=['New','Existing'];
// A manually imported file is not a disabled supplier connection.
export const queueSourceReady=s=>!!s&&(s.fileSource===true||(s.enabled===true&&s.refreshRequired!==true&&!s.needsReconnect));
export function requireQueueSource(s){if(!s)throw Error('Ukjent XML-kilde.');if(!queueSourceReady(s))throw Error(s.enabled!==true?'XML-kilden er deaktivert.':'Hent og valider feed på nytt før behandling.');return s;}
// Local, read-only preflight: no server connection or XML parsing is needed.
export async function hasQueueInputs(root,onlyCode){
 for(const source of (await registry(root)).filter(s=>queueSourceReady(s)&&(!onlyCode||s.code===onlyCode))){
  try{await safeProjectPath(root,base+'/'+source.code+'.xml');return true;}catch(e){if(e.code!=='ENOENT')throw e;}
 }return false;
}
// Category is applied to source selection BEFORE any remote I/O, not just to rows.
export function queueCategorySources(sources,category=''){
 if(category!==''&&!categories.includes(category))throw Error('Ugyldig boligkategori for importkø.');
 return category?sources.filter(s=>s.category===category):sources;
}
export async function queueInputState(root,{unified=false,category=''}={}){
 const sources=queueCategorySources(await registry(root),category),active=sources.some(s=>!s.fileSource&&s.enabled===true);
 return {needsWork:unified?sources.some(s=>!s.fileSource&&s.enabled===true):category?(await Promise.all(sources.map(s=>hasQueueInputs(root,s.code)))).some(Boolean):await hasQueueInputs(root),activeSupplier:active,configuredSupplier:sources.some(s=>!s.fileSource)};
}
export async function assertQueueSource(root,code){return requireQueueSource((await registry(root)).find(x=>x.code===code));}
const presetNames=['RedSP','Mediaelx','HabiHub'];
const presetName=name=>presetNames.find(p=>p.toLowerCase()===String(name||'').trim().toLowerCase())||'';
// WSET settings expose only built-in provider profiles; existing custom and mixed sources remain recoverable.
export function assertProviderSettings(input,old){
 const name=String(old?.providerPreset||old?.name||input.providerPreset||'').trim().toLowerCase(),fixed=({redsp:'New',habihub:'New',mediaelx:'Existing','mediaelx mls':'Existing'})[name];
 if(!old&&(!presetName(input.providerPreset)||!fixed))throw Error('Velg en eksisterende leverandørprofil.');
 if(old?.fileSource)throw Error('Manuelle XML-filer administreres separat.');
 if(fixed&&(!old||input.category!==undefined&&input.category!==old.category)&&input.category!==fixed)throw Error('Leverandørens boligkategori er fast.');
}

export function isRedspSource(s,url){if(s.providerOrigin==='preset'&&s.providerPreset==='RedSP')return true;if(!url&&s.url)url=s.url;if(!url)return s.redsp===true;try{const host=new URL(url).hostname.toLowerCase();return host==='redsp.net'||host.endsWith('.redsp.net');}catch{return false;}}
const codeOK=s=>typeof s==='string'&&/^url-[a-f0-9]{24}$/.test(s);
const hash=b=>createHash('sha256').update(b).digest('hex');
const aliasKeys=(id,ref)=>[...new Set([id,ref].map(v=>String(v??'').trim().toLowerCase()).filter(Boolean))];
// Conservative safety threshold; never interpret a sharply reduced snapshot as a reliable removal list.
export function assertSnapshotContinuity(previousCount,nextCount){if(previousCount>=10&&nextCount<Math.ceil(previousCount/2))throw Error('Leverandørfeeden inneholder under halvparten av forrige gyldige antall boliger. Tidligere data beholdes. Kontroller leverandøren.');}
const text=(n,k)=>n.children.find(x=>x.name===k)?.parts.join('').trim()||'';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const xmlNode=n=>`<${n.name}${Object.entries(n.attrs||{}).map(([k,v])=>` ${k}="${esc(v)}"`).join('')}>${esc(n.parts.join('').trim())}${n.children.map(xmlNode).join('')}</${n.name}>`;
const marker='<!-- WSET URL feed managed v1 -->';
const wrap=nodes=>`<?xml version="1.0" encoding="UTF-8"?>\n${marker}\n<root>\n<kyero><feed_version>3</feed_version></kyero>\n${nodes.map(xmlNode).join('\n')}\n</root>\n`;
const privateFields=new Set(['notes','email','contact_number','whatsapp_number','catastral']);
const publicFields=new Set(['id','date','ref','price','currency','price_freq','part_ownership','leasehold','new_build','type','town','province','country','location','location_detail','beds','baths','pool','surface_area','energy_rating','desc','features','images','prime','wset_feed_format','development_ref','price_to','title','costa','postal_code','address','location_detail_1','location_detail_2','beds_single','beds_double','toilets_wc','number_of_floors','floor','orientation','key_ready','show_house','delivery_date','months_to_deliver','year_build','off_plan','category','views','pools','parking','distances','terrace_m2','solarium_area_m2','usable_living_area_m2','distance_to_beach_m','extra_features','media','restrictions']);
function supplierPublicUrl(value){const match=/^https:\/\/([a-z0-9.-]+)(?:[/?][^\s#]*)?$/i.exec(value);if(!match||Buffer.byteLength(value)>2048||/^(?:[0-9.]+|.*\.(?:[0-9]+|0x[0-9a-f]+))$/i.test(match[1]))return false;try{assertFeedUrl(value);return true;}catch{return false;}}
export function publicNode(n){
 if(publicationRestricted(n)||text(n,'wset_feed_format')==='redsp-4'&&!n.children.some(x=>x.name==='restrictions'))throw Error('Boligen har publiseringsrestriksjoner som må avklares med leverandøren.');
 const clean=structuredClone(n);clean.attrs={};clean.parts=[];clean.children=clean.children.filter(c=>publicFields.has(c.name)&&!privateFields.has(c.name));
 const nested={address:['address_detail','address_number','postal_code','town','province'],surface_area:['built','plot','built_m2','usable_living_area_m2','terrace_m2','solarium_area_m2','garden_m2','underground_m2','plot_m2'],location:['latitude','longitude'],energy_rating:['consumption','emissions'],pools:['pool','communal_pool','private_pool'],parking:['number_of_parking_spaces','number_of_garage_spaces'],distances:['distance_to_beach_m','distance_airport_m','distance_golf_m','distance_amenities_m'],category:['urban','beach','golf','countryside','tourist_property','featured'],views:['sea_views','village_views','garden_views','pool_views','open_views','mountain_views'],features:['feature','Air_Conditioning','Appliances','Armored_Door','bbq','corner','coworking','domotics','electric_blinds','furnished','games_room','garden','gated','gym','heating','jacuzzi','laundry_room','lift','patio','safe_box','solarium','spa','storage'],extra_features:['feature'],restrictions:['mandatory_contract','website','national_portals','international_portals','social_networks','only_intl_clients']};
 for(const node of clean.children){node.attrs={};if(nested[node.name]||['title','desc','images','media'].includes(node.name))node.parts=[];else if(node.children.length)node.parts=[];if(nested[node.name])node.children=node.children.filter(c=>nested[node.name].includes(c.name)&&!c.children.length);else if(['title','desc'].includes(node.name))node.children=node.children.filter(c=>/^[a-z]{2,3}(?:-[a-zA-Z0-9]{2,8})*$/.test(c.name)&&!c.children.length);else if(node.name==='media'){const urls=n=>n.children.length?n.children.flatMap(urls):[n.parts.join('').trim()].filter(supplierPublicUrl);node.children=node.children.filter(c=>['videos','virtual_tour'].includes(c.name)).map(c=>({...c,attrs:{},parts:[],children:[...new Set(urls(c))].map(v=>({name:'url',attrs:{},parts:[v],children:[]}))})).filter(c=>c.children.length);}else if(node.name!=='images'){node.children=[];}if(node.name!=='images')for(const child of node.children)child.attrs={};}
 const images=clean.children.find(c=>c.name==='images');if(images){const before=images.children.filter(c=>c.name==='image').length;images.children=images.children.filter(im=>{if(im.name!=='image')return false;try{const u=im.children.filter(c=>c.name==='url');if(u.length!==1||u[0].children.length)return false;return supplierPublicUrl(text(im,'url'));}catch{return false;}});for(const im of images.children){im.parts=[];im.attrs=im.attrs.id?{id:im.attrs.id}:{};im.children=im.children.filter(c=>c.name==='url'&&!c.children.length||c.name==='tags');for(const c of im.children){c.attrs={};if(c.name==='tags'){c.parts=[];c.children=c.children.filter(t=>t.name==='tag'&&!t.children.length);for(const t of c.children)t.attrs={};}}}if(before&&!images.children.length)throw Error('Boligen har ingen godkjente HTTPS-bilder. Kontroller kilden.');}
 return clean;
}
const dateTime=v=>Date.parse(String(v||'').replace(' ','T')+(String(v||'').includes(' ')?'Z':''));
const olderThan=(a,b)=>Number.isFinite(dateTime(a))&&Number.isFinite(dateTime(b))&&dateTime(a)<dateTime(b);
const reviewSafe=(fresh,old)=>!fresh.publicationRestricted&&!olderThan(fresh.listing.sourceModifiedAt,old?.listing?.sourceModifiedAt);
const priceSafe=(fresh,old)=>!fresh.publicationRestricted&&!olderThan(fresh.listing.sourceModifiedAt,old?.listing?.sourceModifiedAt)&&(!(old?.feedFormat&&fresh.feedFormat!==old.feedFormat)||dateTime(fresh.listing.sourceModifiedAt)>dateTime(old.listing.sourceModifiedAt));
function category(n){return text(n,'new_build')==='1'?'New':'Existing';}
function matches(n,s){return (s.category==='all'||s.category===category(n))&&(!s.area||[text(n,'town'),text(n,'province')].some(v=>v.toLowerCase().includes(s.area.toLowerCase())));}
async function read(root,path,limit=max){try{return await readSafeProjectFile(root,path,{maxBytes:limit});}catch(e){if(e.code==='ENOENT')return null;throw e;}}
async function atomic(root,path,data){const dir=await safeProjectPath(root,dirname(path),{kind:'directory',create:true});await safeProjectPath(root,path).catch(e=>{if(e.code!=='ENOENT')throw e;});const dest=join(dir,path.split('/').at(-1)),tmp=join(dir,'.wset-save-stage-'+randomUUID()+'.tmp');try{await writeFile(tmp,data,{flag:'wx',mode:0o600,flush:true});await rename(tmp,dest);}finally{await rm(tmp,{force:true});}}
async function saveRegistry(root,rows){await atomic(root,base+'/sources.json',JSON.stringify(rows,null,2));}
// Preserve every source ID, credential and snapshot; legacy file sources remain archived locally.
const acquisitionModes=['manual','local','server'];
export const acquisitionMode=s=>acquisitionModes.includes(s?.acquisitionMode)?s.acquisitionMode:acquisitionModes.includes(s?.mode)?s.mode:'server';
export async function listUnifiedSupplierSources(root){return (await registry(root)).filter(s=>!s.fileSource).map(s=>visible({...s,mode:'server',acquisitionMode:acquisitionMode(s)}));}
export async function unifySupplierSources(root){const rows=await registry(root);let changed=false;const next=rows.map(s=>{if(s.fileSource||s.mode==='server')return s;changed=true;return {...s,acquisitionMode:acquisitionMode(s),mode:'server'};});if(changed)await saveRegistry(root,next);return next.filter(s=>!s.fileSource).map(s=>visible({...s,acquisitionMode:acquisitionMode(s)}));}
export async function requireUnifiedSupplier(root,code){const source=(await listUnifiedSupplierSources(root)).find(s=>s.code===code);if(!source)throw Error('Leverandørkilden må være en registrert URL-kilde. Lokale XML-filer beholdes som arkiv.');return source;}
export function requireUnifiedEngine(status){if(status?.unifiedPublication!==1||!Array.isArray(status.sources))throw Error('PHP-endepunktet mangler bekreftet støtte for felles serverpublisering (unifiedPublication / sources). Kontroller aktivt API-endepunkt.');return status;}
export async function prepareUnifiedSupplier(root,code,options){await requireUnifiedSupplier(root,code);const status=requireUnifiedEngine(options.status??await options.store.request('url-feed-status'));const remote=status.sources.find(s=>s.code===code);if(!remote)throw Error('Kilden er ikke installert på server. Lagre leverandørinnstillingene.');if(remote.enabled!==true||remote.sourceEnabled!==true)throw Error('Serverkilden er deaktivert. Aktiver leverandøren i innstillingene.');const source=await requireUnifiedSupplier(root,code),method=acquisitionMode(source);
 if(source.settingsPending)throw Error('Lokale innstillinger er lagret, men serverbekreftelse avventes.');
 if(method!=='server'&&status.acquisitionModes!==1)throw Error('PHP-endepunktet bekrefter ikke støtte for valg av innhentingsmetode (acquisitionModes).');if((remote.acquisitionMode??'server')!==method)throw Error('Innhentingsmetoden samsvarer ikke med serveren. Lagre innstillingene.');
 if(options.bytes!==undefined)throw Error('Fysisk XML-import er ikke tilgjengelig. Bruk leverandørens feedadresse.');
 if(options.scheduled&&method!=='local')throw Error('Planlagt WSET-innhenting krever Automatisk via WSET.');
 if(method!=='server'&&options.forceRun){const acquired=await uploadLocalSupplierSnapshot(root,code,{...options,status});if(acquired.skipped)return acquired;return reconcileServerFeedState(root,code,{...options,status,forceRun:false,allowRun:false,acquiredResult:acquired});}
 return reconcileServerFeedState(root,code,{...options,status,allowRun:method==='server'&&options.allowRun});}
/** Explicit queue actions consume the already validated server snapshot, never
 * start acquisition or deploy settings. A pending acquisition preference is irrelevant. */
export async function prepareSupplierQueueAction(root,code,options){
 await requireUnifiedSupplier(root,code);
 const status=requireUnifiedEngine(options.status??await options.store.request('url-feed-status'));
 if(!status.sources.some(s=>s.code===code))throw Error('Kilden er ikke installert på server.');
 return reconcileServerFeedState(root,code,{...options,status,queueAction:true,allowRun:false,forceRun:false,migrateReviews:false});
}
/** Client acquisition uses only the registered URL.
 * Only a validated, hash-bound snapshot is uploaded. PHP owns all register writes. */
export async function uploadLocalSupplierSnapshot(root,code,{store,origin,crypt,validateXsd,fetcher=fetchFeedBytes,bytes:provided,scheduled=false,status}={}){
 if(provided!==undefined)throw Error('Fysisk XML-import er ikke tilgjengelig. Bruk leverandørens feedadresse.');
 requireFeedServer(store,origin);await requireUnifiedSupplier(root,code);const source=(await registry(root)).find(s=>s.code===code),method=acquisitionMode(source);if(source.settingsPending)throw Error('Lokale innstillinger er lagret, men serverbekreftelse avventes.');if(source.mode!=='server')throw Error('Lagre leverandørinnstillingene for å bekrefte serverens eierskap før innhenting.');if(!source.enabled||method==='server'||scheduled&&method!=='local')throw Error('Ugyldig innhentingsmetode.');
 status??=await store.request('url-feed-status');if(status.acquisitionModes!==1)throw Error('PHP-endepunktet bekrefter ikke støtte for valg av innhentingsmetode (acquisitionModes).');
 const c=await connection(source,crypt),remote=await store.request('url-feed-state',{code,expectedUrl:c.url,expectedAuth:c.auth});if(remote.urlMatches!==true||remote.authMatches!==true||remote.source?.acquisitionMode!==method||remote.source?.enabled!==true||remote.source?.sourceEnabled!==true||remote.source.category!==source.category||String(remote.source.area||'')!==String(source.area||'')||remote.source.autoPrice!==source.autoPrice||!!remote.source.autoReducedBadge!==!!source.autoReducedBadge||Number(remote.source.reducedDays??30)!==Number(source.reducedDays??30))throw Error('Serverens kildeinnstillinger samsvarer ikke med WSET.');
 if(scheduled&&(remote.source.automaticFetch===false||remote.source.localSchedule?.due!==true))return {skipped:true};
 const bytes=await fetcher(c.url,c.auth);if(!Buffer.isBuffer(bytes)||bytes.length>max)throw Error('Ugyldig XML-størrelse.');const validated=await validateSnapshotAsync(bytes);if(validateXsd)await validateXsd(bytes);
 const start=await store.request('url-feed-import-begin',{code,expectedUrl:c.url,expectedAuth:c.auth,method,scheduled,size:bytes.length,sha256:validated.hash});if(start.skipped)return start;if(!/^[a-f0-9]{32}$/.test(start.token||''))throw Error('Ugyldig mottaksbekreftelse fra server.');
 try{for(let offset=0;offset<bytes.length;){const chunk=bytes.subarray(offset,offset+384*1024),next=offset+chunk.length;const reply=await store.request('url-feed-import-chunk',{code,token:start.token,offset,chunk:chunk.toString('base64')});if(reply.offset!==next)throw Error('Serveren bekreftet ikke XML-segmentet.');offset=next;}}catch(e){if(status.feedTransferLease===1)await store.request('url-feed-import-abort',{code,token:start.token}).catch(()=>{});throw e;}
 const result=await store.request('url-feed-import-commit',{code,token:start.token});if(result.ok!==true||result.sha256!==validated.hash)throw Error(result.error||'Serveren bekreftet ikke XML-grunnlaget.');return result;
}
export async function dueUnifiedLocalSources(root,now=Date.now()){return (await listUnifiedSupplierSources(root)).filter(s=>s.enabled&&!s.needsReconnect&&s.acquisitionMode==='local'&&(!Number.isFinite(Date.parse(s.localAttemptAt))||now-Date.parse(s.localAttemptAt)>=15*60000)).map(s=>s.code);}
export async function markUnifiedLocalAttempt(root,code){const rows=await registry(root);await saveRegistry(root,rows.map(s=>s.code===code?{...s,localAttemptAt:new Date().toISOString()}:s));}
export async function markUnifiedLocalResult(root,code,outcome){if(!['success','skipped','failed'].includes(outcome))throw Error('Ugyldig innhentingsstatus.');const rows=await registry(root);await saveRegistry(root,rows.map(s=>s.code===code?{...s,localAttemptResult:{outcome,at:new Date().toISOString()}}:s));}
function visible(s){const {connectionCipher,url,...rest}=s;return {...rest,autoReducedBadge:s.autoReducedBadge===true,reducedDays:s.reducedDays??30,providerPreset:s.providerOrigin==='preset'?presetName(s.providerPreset):'',providerOrigin:s.providerOrigin||'legacy',url:'',urlConfigured:!!(url||connectionCipher),mode:s.mode||'manual',enabled:s.enabled!==false,authMode:s.authMode||'none',authConfigured:!!connectionCipher&&s.authMode!=='none'};}
// Archived connections contain no URL or authentication material. Their IDs and history
// are retained so reconnecting the same endpoint can resume the existing catalogue.
async function archivedSources(root){const bytes=await read(root,base+'/deleted-sources.json',8*1024*1024);if(!bytes)return [];const rows=JSON.parse(bytes);if(!Array.isArray(rows)||rows.some(x=>!codeOK(x.code)))throw Error('Ugyldig kildehistorikk.');return rows;}
export async function listDeletedUrlSources(root){const active=new Set((await registry(root)).map(x=>x.code));return (await archivedSources(root)).filter(x=>!active.has(x.code)).map(({code,name,category,providerPreset,history,last,deletedAt,serverHistory})=>({code,name,category,providerPreset,history,last,deletedAt,serverHistory}));}
async function prepareUrlSource(root,input,{crypt,fetcher=fetchFeedBytes,validateXsd,localPending=false}={}){
 const rows=await registry(root),old=input.code?rows.find(s=>s.code===input.code):null;if(input.code&&!old)throw Error('XML-kilden finnes ikke.');const prev=old&&!old.needsReconnect?await connection(old,crypt):null;
 // v232 inferred preset membership from names. That provenance is ambiguous, so
 // legacy connections are editable independent records, never protected templates.
 const fixedPreset=old?(old.providerOrigin==='preset'?presetName(old.providerPreset):''):presetName(input.providerPreset);
 const name=String(input.name??old?.name??'').trim().slice(0,160);if(fixedPreset&&presetName(name)!==fixedPreset)throw Error('Navnet på en forhåndsdefinert leverandørmal kan ikke endres.');
 const url=assertFeedUrl(String(input.url||prev?.url||'').trim()),cat=input.category??old?.category??(fixedPreset==='Mediaelx'?'Existing':fixedPreset?'New':'all'),area=String(input.area??old?.area??'').trim().slice(0,120),urlHash=hash(url);
 if(!name||!['all',...categories].includes(cat))throw Error('Oppgi navn og gyldig kategori.');if(rows.some(x=>x.code!==old?.code&&(x.urlHash||hash(x.url||''))===urlHash))throw Error('Denne URL-en er allerede registrert.');
 if(!old&&fixedPreset&&rows.some(x=>x.providerOrigin==='preset'&&x.providerPreset===fixedPreset))throw Error('Leverandørmalen har allerede en tilkobling.');
 const archived=old?[]:await archivedSources(root);
 let prior=archived.find(x=>x.urlHash===urlHash&&x.category===cat&&presetName(x.providerPreset)===fixedPreset&&!rows.some(y=>y.code===x.code));
 if(input.restoreCode!==undefined){if(old||!fixedPreset)throw Error('Gjenoppretting krever en slettet leverandørprofil.');prior=archived.find(x=>x.code===input.restoreCode&&x.category===cat&&presetName(x.providerPreset)===fixedPreset&&!rows.some(y=>y.code===x.code));if(!prior)throw Error('Tidligere tilkobling samsvarer ikke med valgt leverandør og kategori.');}
 if(input.separateConnection===true&&prior)throw Error('Samme feedadresse tilhører en tidligere tilkobling. Bruk Lagre og synkroniser for å koble den til igjen.');
 let code=old?.code||prior?.code||'url-'+urlHash.slice(0,24);
 // Keep the original initial-code convention for compatibility with existing server
 // sources and independently configured PCs. Once assigned, a code never changes
 // when the URL changes; a collision with a retained identity gets a fresh code.
 if(!old&&!prior&&(rows.some(x=>x.code===code)||archived.some(x=>x.code===code)))code='url-'+randomUUID().replaceAll('-','').slice(0,24);
 const requestedInterval=Number(input.intervalMinutes??old?.intervalMinutes??1440),intervalMinutes=1440;if(![15,30,60,120,360,720,1440].includes(requestedInterval))throw Error('Ugyldig synkintervall.');const mode=input.mode??old?.mode??'manual';if(!['manual','local','server'].includes(mode))throw Error('Ugyldig driftsmodus.');
 const auth=cleanAuth(input,prev?.auth),connectionChanged=!!old&&(!prev||prev.url!==url||JSON.stringify(prev.auth)!==JSON.stringify(auth));
 if(connectionChanged||prior&&prior.urlHash!==urlHash){
  if(prev&&new URL(prev.url).origin!==new URL(url).origin&&auth.mode!=='none'&&!String(input.authSecret||''))throw Error('Oppgi tilgangsnøkkelen eller passordet på nytt ved bytte av XML-server.');
  let bytes;try{bytes=await fetcher(url,auth);}catch{throw Error('Ny XML-tilkobling kunne ikke verifiseres. Tidligere innstillinger er beholdt.');}
  const next=await validateSnapshotAsync(bytes);if(validateXsd)await validateXsd(bytes);
  const previous=await read(root,base+'/'+code+'.xml');if(prior&&prior.urlHash!==urlHash&&!previous&&prior.last?.sha256)throw Error('Tidligere snapshot mangler lokalt. Gjenopprett samme adresse først, eller opprett en ny separat tilkobling.');if(previous){const before=await validateSnapshotAsync(previous);assertSnapshotContinuity(before.rows.length,next.rows.length);const ids=new Set(before.nodes.map(n=>text(n,'id')+'\0'+text(n,'ref')));if(!next.nodes.some(n=>ids.has(text(n,'id')+'\0'+text(n,'ref'))))throw Error('Ny feed har ingen gjenkjennelige boliger fra forrige snapshot. Kontroller at dette er samme leverandørfeed.');}
 }
 const s={mode,code,name,providerPreset:fixedPreset,providerOrigin:fixedPreset?'preset':old&&!old.providerOrigin?'legacy':'custom',category:cat,area,enabled:input.enabled===undefined?old?.enabled!==false:input.enabled===true,autoPrice:input.autoPrice===undefined?old?.autoPrice===true:input.autoPrice===true,autoReducedBadge:input.autoReducedBadge===undefined?old?.autoReducedBadge===true:input.autoReducedBadge===true,reducedDays:[0,7,14,30,60].includes(Number(input.reducedDays??old?.reducedDays??30))?Number(input.reducedDays??old?.reducedDays??30):30,intervalMinutes,last:old?.last||prior?.last||null,history:old?.history||prior?.history||[],attemptAt:connectionChanged?null:old?.attemptAt||null,authMode:auth.mode,urlHash,serverConfigured:old?.serverConfigured===true||old?.mode==='server'||prior?.serverConfigured===true};
 if(input.acquisitionMode!==undefined&&!acquisitionModes.includes(input.acquisitionMode))throw Error('Ugyldig innhentingsmetode.');if(input.acquisitionMode!==undefined||old?.acquisitionMode!==undefined){s.acquisitionMode=input.acquisitionMode??old.acquisitionMode;s.localAttemptAt=old?.acquisitionMode===s.acquisitionMode?old?.localAttemptAt??null:null;s.localAttemptResult=old?.acquisitionMode===s.acquisitionMode?old?.localAttemptResult??null:null;}
 if(old?.syncRetryAt&&!connectionChanged&&old.mode===s.mode&&old.enabled===s.enabled){s.syncRetryAt=old.syncRetryAt;s.syncRetryCount=old.syncRetryCount;}if(old?.priceReconciliation&&!connectionChanged&&old.autoPrice===s.autoPrice&&old.autoReducedBadge===s.autoReducedBadge&&old.mode===s.mode&&old.enabled===s.enabled&&old.category===s.category&&old.area===s.area)s.priceReconciliation=old.priceReconciliation;if(old?.providerOrigin==='legacy')s.providerOrigin='legacy';s.redsp=isRedspSource(s,url);const scopeChanged=!!old&&(old.category!==s.category||old.area!==s.area);s.refreshRequired=!!(old?.refreshRequired||old?.enabled===false||prior||connectionChanged||scopeChanged);if(s.enabled&&(old?.enabled===false||scopeChanged)){s.attemptAt=null;delete s.syncRetryAt;delete s.syncRetryCount;}
 if(crypt){const plain=JSON.stringify({code,url,auth}),cipher=await crypt.encrypt(plain);if(typeof cipher!=='string'||!cipher||cipher===plain)throw Error('Sikker nøkkellagring utilgjengelig.');s.connectionCipher=cipher;}else{if(auth.mode!=='none')throw Error('Sikker nøkkellagring kreves for autentisering.');s.url=url;}
 if(localPending)s.settingsPending=true;
 return {rows,old,s,connectionChanged};
}
async function commitUrlSource(root,{rows,old,s}){await saveRegistry(root,old?rows.map(x=>x.code===s.code?s:x):[...rows,s]);return visible(s);}
export async function saveUrlSource(root,input,options={}){const prepared=await prepareUrlSource(root,input,options);return commitUrlSource(root,prepared);}
// Do not expose raw transport messages: URLs and authentication can be sensitive.
function settingsPendingReason(error){const m=String(error?.message||'');if(m.includes('acquisitionModes'))return 'PHP-endepunktet bekrefter ikke støtte for innhentingsmetoder (acquisitionModes).';if(m.includes('feedSettingsDeployment'))return 'PHP-endepunktet bekrefter ikke lagring av serverens feedinnstillinger.';if(m.includes('unifiedPublication'))return 'PHP-endepunktet bekrefter ikke felles serverpublisering.';if(m.includes('PHP 8.3+'))return 'Webhotellet mangler nødvendige PHP-utvidelser.';if(m.includes('bekreftes')||m.includes('samsvarer'))return 'Serverens innstillinger kunne ikke verifiseres.';return 'Servertilkobling eller konfigurasjon kunne ikke bekreftes.';}
/** Local acquisition preferences are persisted before optional deployment. A failed
 * server handshake never rolls back the user's local selection. Only a confirmed
 * remote transition clears settingsPending. Server mode still requires verification. */
export async function saveUnifiedSupplierSettings(root,input,{connect,crypt,fetcher,validateXsd}={}){
 const old=(await listUnifiedSupplierSources(root)).find(x=>x.code===input.code);
 input={...input,mode:'server',acquisitionMode:input.acquisitionMode??old?.acquisitionMode??'server'};
 assertProviderSettings(input,old);
 if(!acquisitionModes.includes(input.acquisitionMode))throw Error('Ugyldig innhentingsmetode.');
 if(input.acquisitionMode==='server'){
  if(!old&&input.enabled!==true)return saveUrlSource(root,{...input,enabled:false},{crypt,fetcher,validateXsd});
  const transport=await connect?.({required:true});if(!transport)throw Error('Serverbasert innhenting krever bekreftet PHP-tilkobling.');
  if(!old){const saved=await saveUrlSource(root,{...input,enabled:false},{crypt,fetcher,validateXsd});input={...input,code:saved.code};delete input.restoreCode;delete input.separateConnection;}
  return (await deployUrlSettings(root,input,{...transport,crypt,fetcher,validateXsd,unified:true})).source;
 }
 const saved=await saveUrlSource(root,input,{crypt,fetcher,validateXsd,localPending:true});
 // No provisioning dialog or mandatory PHP check for local saving. Try only an
 // already available transport; leave the confirmed server configuration intact on failure.
 try{const transport=await connect?.({required:false});if(!transport)return {...saved,settingsPendingReason:'Ingen aktiv, bekreftet PHP-forbindelse.'};
  return await confirmPendingSupplierSettings(root,saved.code,{...transport,crypt,fetcher,validateXsd});
 }catch(error){return {...saved,settingsPendingReason:settingsPendingReason(error)};}
}
export async function confirmPendingSupplierSettings(root,code,options={}){
 const source=await requireUnifiedSupplier(root,code);if(!source.settingsPending)return source;
 return (await deployUrlSettings(root,source,{...options,unified:true})).source;
}
/** Explicit local acquisition may fetch/validate directly even without PHP. The
 * bytes are transient; publication and register comparisons still need the
 * authenticated server. Never retry an uncertain write as a local success. */
// Read-only acquisition can run outside the register mutation lease. Bind the result
// to the exact source revision; changes/deletion during download invalidate the bytes.
export async function prepareLocalSupplierAcquisition(root,code,{crypt,validateXsd,fetcher=fetchFeedBytes}={}){
 const source=(await registry(root)).find(s=>s.code===code&&!s.fileSource);
 if(!source||!source.enabled||acquisitionMode(source)==='server')return null;
 const fingerprint=hash(JSON.stringify(source));
 const local=await fetchLocalSupplierFeed(root,code,{crypt,validateXsd,fetcher,source});
 const current=(await registry(root)).find(s=>s.code===code&&!s.fileSource);
 if(!current||hash(JSON.stringify(current))!==fingerprint)throw Error('Leverandørinnstillingene ble endret under innhenting. Oppdater køen på nytt.');
 return {code,fingerprint,local};
}
export async function runUnifiedSupplierNow(root,code,{connect,crypt,validateXsd,fetcher=fetchFeedBytes,refreshIdentity,preparedLocal}={}){
 const source=await requireUnifiedSupplier(root,code);if(!source.enabled)throw Error('XML-kilden er deaktivert.');
 let local,transport,status;
 if(preparedLocal){const current=(await registry(root)).find(s=>s.code===code&&!s.fileSource);if(preparedLocal.code!==code||!current||hash(JSON.stringify(current))!==preparedLocal.fingerprint||source.acquisitionMode==='server')throw Error('Leverandørinnstillingene ble endret under innhenting. Oppdater køen på nytt.');local=preparedLocal.local;}
 else if(source.acquisitionMode!=='server')local=await fetchLocalSupplierFeed(root,code,{crypt,validateXsd,fetcher});
 try{
  transport=await connect?.();if(!transport)throw Error('Servertilkobling utilgjengelig.');
  await confirmPendingSupplierSettings(root,code,{...transport,crypt,validateXsd,...(local?{fetcher:async()=>local.bytes}:{})});
  status=requireUnifiedEngine(await transport.store.request('url-feed-status'));
  if(local){const remote=status.sources.find(x=>x.code===code);if(status.acquisitionModes!==1||remote?.acquisitionMode!==source.acquisitionMode||remote.enabled!==true||remote.sourceEnabled!==true)throw Error('Serverens innhentingsmetode er ikke bekreftet.');}
 }catch(e){if(!local)throw e;return {...local.result,testOnly:false,serverPending:true,serverPendingReason:settingsPendingReason(e)};}
 return prepareUnifiedSupplier(root,code,{...transport,crypt,validateXsd,refreshIdentity,allowRun:true,forceRun:true,status,...(local?{fetcher:async()=>local.bytes}:{})});
}
// A URL is a credential. Ordinary source listing never returns it; reveal is
// explicit, scoped to the authorized project, and returns no authentication secret.
export async function revealSupplierUrl(root,code,crypt){
 const source=(await registry(root)).find(s=>s.code===code&&!s.fileSource);
 if(!source)throw Error('Ukjent XML-leverandør.');
 return {url:(await connection(source,crypt)).url};
}
const connectionLog=base+'/connections.json';
const connectionLogWrites=new Map();
export async function listConnectionHistory(root){const bytes=await read(root,connectionLog,2*1024*1024);if(!bytes)return [];const rows=JSON.parse(bytes);if(!Array.isArray(rows))throw Error('Ugyldig tilkoblingshistorikk.');return rows;}
// Older server releases record completed feed attempts but do not identify
// manual vs cron reliably. Do not fabricate a trigger or a duration.
export function mergeServerConnectionHistory(local,sources){
 const rows=[...local];for(const s of sources||[]){if(!codeOK(s.code))continue;for(const h of s.history||[]){if(!Number.isFinite(Date.parse(h.at))||typeof h.ok!=='boolean'||h.skipped===true||h.kind==='automatic-price')continue;if(rows.some(r=>r.code===s.code&&/Manuell|Automatisk|registrert feedinnhenting/.test(r.type)&&r.ok===h.ok&&Math.abs(Date.parse(r.at)-Date.parse(h.at))<15000))continue;rows.push({code:s.code,source:String(s.name||s.code),type:'Server – registrert feedinnhenting',target:'Server',at:h.at,ok:h.ok,elapsedMs:Number.isFinite(h.elapsedMs)?h.elapsedMs:null,...(h.ok?{}:{error:'Innhenting ikke bekreftet på server.'})});}}
 return rows.sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
}
// Deliberately store only non-secret metadata. No URL, credentials, raw errors,
// property changes or full response objects may enter connection history.
export async function recordConnectionAttempt(root,{code,type,ok,elapsedMs,target='Leverandørfeed',error,scope,targetPath}){
 const register=scope==='register';
 if(!register&&!codeOK(code))return;
 const source=register?null:(await registry(root)).find(s=>s.code===code&&!s.fileSource);if(!register&&!source)return;
 const entry={code:register?null:code,source:register?'Eiendomsregister':source.name,...(register?{scope:'register'}:{}),type:String(type).slice(0,100),target:register?(typeof targetPath==='string'&&/^\/[a-zA-Z0-9_./-]{1,240}$/.test(targetPath)?targetPath:'Serverregister'):target==='Server'?'Server':'Leverandørfeed',at:new Date().toISOString(),ok:ok===true,elapsedMs:Number.isFinite(elapsedMs)?Math.max(0,Math.round(elapsedMs)):null,...(ok===true?{}:{error:error==='pending'?'Serverbehandling ikke bekreftet.':'Tilkobling eller validering ikke bekreftet.'})};
 const previous=connectionLogWrites.get(root)||Promise.resolve();const task=previous.catch(()=>{}).then(async()=>{const rows=await listConnectionHistory(root);await atomic(root,connectionLog,JSON.stringify([entry,...rows].slice(0,1000)));});connectionLogWrites.set(root,task);try{await task;}finally{if(connectionLogWrites.get(root)===task)connectionLogWrites.delete(root);}
}
export async function trackConnectionAttempt(root,meta,operation){
 const started=Date.now();const record=(ok,result)=>recordConnectionAttempt(root,{...meta,ok,targetPath:result?.web,elapsedMs:Date.now()-started}).catch(()=>{});
 try{const result=await operation();if(!result?.cancelled&&!result?.skipped)await record(result?.ok!==false,result);return result;}catch(error){await record(false);throw error;}
}
export async function listUrlSources(root){return (await registry(root)).map(visible);}
// Local, explicitly stored third-party credentials. Never return private URL or session/bearer tokens.
// Remove the connection only. Approved XML, markings, snapshots and reviews remain.
export async function deleteUrlSource(root,code,{serverStopped=false,serverHistory=[]}={}){
 const rows=await registry(root),s=rows.find(x=>x.code===code);if(!s)throw Error('XML-kilden finnes ikke.');
 if((s.mode==='server'||s.serverConfigured)&&!serverStopped)throw Error('Serverkilden må stanses og verifiseres før sletting.');
 const archived=await archivedSources(root);const entry={code,name:s.name,category:s.category,providerPreset:s.providerPreset,urlHash:s.urlHash||hash(s.url||''),last:s.last||null,history:s.history||[],serverHistory,serverConfigured:s.serverConfigured===true||s.mode==='server',deletedAt:new Date().toISOString()};
 await atomic(root,base+'/deleted-sources.json',JSON.stringify([...archived.filter(x=>x.code!==code),entry],null,2));
 await saveRegistry(root,rows.filter(x=>x.code!==code));return {deleted:true,code};
}
export async function stopAndDeleteUrlSource(root,code,{store,origin}={}){
 const s=(await registry(root)).find(x=>x.code===code);if(!s)throw Error('XML-kilden finnes ikke.');
 let serverStopped=false,serverHistory=[];
 if(s.mode==='server'||s.serverConfigured||store?.connected){
  requireFeedServer(store,origin);const status=await store.request('url-feed-status');if(!Array.isArray(status.sources))throw Error('Serverens kilderegister kunne ikke verifiseres.');const remote=status.sources.find(x=>x.code===code);
  if(remote){await store.request('url-feed-stop',{code});const verified=await store.request('url-feed-status');if(!Array.isArray(verified.sources)||verified.sources.some(x=>x.code===code&&x.enabled!==false))throw Error('Serverinnhenting kunne ikke stanses. Tilkoblingen er beholdt.');
   // Preserve only non-secret history fields; remote credentials are never archived locally.
   serverHistory=(remote.history||(remote.last?[remote.last]:[])).map(h=>({...Object.fromEntries(['at','count','pending','priceChanges','missing','currencyChanges','schemaSha256'].filter(k=>h[k]!=null).map(k=>[k,h[k]])),...(h.error?{error:'Serverinnhenting feilet'}:{})}));
  }serverStopped=true;
 }
 return deleteUrlSource(root,code,{serverStopped,serverHistory});
}
export function validateSnapshot(bytes){if(!Buffer.isBuffer(bytes)||bytes.length<10||bytes.length>max)throw Error('Ugyldig XML-størrelse.');const xml=new TextDecoder('utf-8',{fatal:true}).decode(bytes),{format,nodes,rows}=parsePropertyFeed(xml);if(!rows.length)throw Error('Tom feed avvist. Tidligere data beholdes.');if(rows.some(r=>r.sourceData?.children?.some(x=>x.name==='wset_feed_format')))throw Error('Leverandørfeed inneholder interne WSET-felt.');for(const n of nodes){const keys=n.children.map(x=>x.name);if(keys.some(k=>['wset_description_policy','wset_feed_restricted'].includes(k)))throw Error('Leverandørfeed inneholder interne WSET-felt.');if(new Set(keys).size!==keys.length)throw Error('Dupliserte XML-felt.');for(const k of ['id','ref','date','price','price_freq','type','town','province'])if(!text(n,k)||n.children.find(x=>x.name===k)?.children.length)throw Error('Obligatorisk felt mangler eller er ugyldig: '+k);const d=text(n,'date');if(!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(d)||!Number.isFinite(Date.parse(d.replace(' ','T')+'Z'))||new Date(d.replace(' ','T')+'Z').toISOString().slice(0,19).replace('T',' ')!==d)throw Error('Kyero-dato må ha gyldig dato og klokkeslett.');if(!['sale','month','week','rent'].includes(text(n,'price_freq')))throw Error('Ustøttet pristype i boligfeed.');if(!['EUR','GBP','USD'].includes(text(n,'currency')||'EUR'))throw Error('Ugyldig Kyero-valuta.');if(!/^\d+$/.test(text(n,'price')))throw Error('WSET krever numerisk pris.');if(text(n,'id').length>50||text(n,'ref').length>255)throw Error('Kyero-ID eller referanse for lang.');}
 return {format,nodes,rows,hash:hash(bytes),validation:'WSET structural and business rules (not XSD)'};}
async function validateSnapshotAsync(bytes){
 if(!Buffer.isBuffer(bytes)||bytes.length<10||bytes.length>max)return validateSnapshot(bytes);
 const key=propertyParseCache.digest('supplier-snapshot-v1',bytes),cached=propertyParseCache.get(key);if(cached!==undefined)return cached;
 const value=isMainThread&&bytes.length>=256*1024?await runPropertyXmlJob({kind:'snapshot',bytes}):validateSnapshot(bytes);
 propertyParseCache.put(key,value);return value;
}
async function active(root,s,cat){const path=`project/property-feeds/${cat}/${s.code}.xml`,b=await read(root,path);if(!b)return {path,bytes:null,nodes:[]};const xml=b.toString('utf8');if(!xml.includes(marker))throw Error('Reservert XML-filnavn er i bruk.');return {path,bytes:b,nodes:parseTree(xml).children.filter(n=>n.name==='property')};}
async function writeActive(root,a,nodes){const output=Buffer.from(wrap(nodes));parseKyeroXML(output.toString('utf8'));if(a.bytes?.equals(output))return;if(a.bytes)await atomic(root,base+'/backups/'+randomUUID()+'.xml',a.bytes);await atomic(root,a.path,output);}
const supplierDescription=n=>text(n.children.find(c=>c.name==='desc')||{children:[]},'no')||text(n.children.find(c=>c.name==='desc')||{children:[]},'en');
function manualDescription(n,value,prior){if(value!==undefined&&(typeof value!=='string'||value.length>30000))throw Error('Ugyldig beskrivelse.');if(prior?.status==='draft'&&prior.descriptionPolicy!=='supplier')return value??prior.description;if(value===undefined||value===supplierDescription(n))return undefined;return value;}
function setField(n,k,v){const existing=n.children.find(x=>x.name===k);if(existing){existing.parts=[v];existing.children=[];}else n.children.push({name:k,attrs:{},parts:[v],children:[]});}
/** Direct, read-only supplier connectivity test. No server register, migration,
 * snapshot writes, price updates or server authentication. */
async function fetchLocalSupplierFeed(root,code,{crypt,fetcher=fetchFeedBytes,validateXsd,source:capturedSource}={}){
 const source=capturedSource??(await registry(root)).find(s=>s.code===code&&!s.fileSource);
 if(!source)throw Error('Ukjent XML-leverandør.');
 const c=await connection(source,crypt);let bytes;
 try{bytes=await fetcher(c.url,c.auth);}catch(e){if(fetcher===fetchFeedBytes&&/^(Autentisering avvist|Tilgang nektet|XML-serveren svarte med HTTP|XML-kilden må peke|XML overskrider|Tidsavbrudd ved XML-innhenting|DNS-tidsavbrudd)/.test(e?.message||''))throw e;throw Error('Kunne ikke hente XML. Kontroller HTTPS-adresse, nettverk og tilgang.');}
 const v=await validateSnapshotAsync(bytes),xsd=validateXsd?await validateXsd(bytes):null;
 return {bytes,result:{at:new Date().toISOString(),count:v.rows.length,format:v.format,sha256:v.hash,validation:xsd?.validation||v.validation,schemaSha256:xsd?.schemaSha256||null,testOnly:true}};
}
export async function testLocalSupplierConnection(root,code,options={}){return (await fetchLocalSupplierFeed(root,code,options)).result;}

export async function syncUrlSource(root,code,{fetcher=fetchFeedBytes,testOnly=false,crypt,validateXsd,stageOnly=false,serverRecords,site,serverManifest,workingBase,publishPrices,deferPrices=false,serverVerifiedSnapshot=false}={}){const rows=await registry(root),s=rows.find(x=>x.code===code);if(!s)throw Error('XML-kilden finnes ikke.');if(s.fileSource)throw Error('Filkilde: importer XML-filen på nytt i Importkø.');if(s.enabled!==true&&!testOnly)throw Error('XML-kilden er deaktivert.');const c=await connection(s,crypt);s.redsp=isRedspSource(s,c.url);let bytes;try{bytes=await fetcher(c.url,c.auth);}catch(e){if(/^(Autentisering avvist|Tilgang nektet|XML-serveren svarte med HTTP|XML-kilden må peke|XML overskrider|Tidsavbrudd ved XML-innhenting|DNS-tidsavbrudd)/.test(e?.message||'')&&fetcher===fetchFeedBytes)throw e;throw Error('Kunne ikke hente XML. Kontroller HTTPS-adresse, nettverk og tilgang.');}const v=await validateSnapshotAsync(bytes);const xsd=validateXsd?await validateXsd(bytes):null;const previous=serverVerifiedSnapshot&&stageOnly&&Array.isArray(serverRecords)?null:await read(root,base+'/'+code+'.xml');if(previous)assertSnapshotContinuity((await validateSnapshotAsync(previous)).rows.length,v.rows.length);const presentIds=new Set(v.nodes.map(n=>text(n,'id'))),available=new Map(v.nodes.filter(n=>text(n,'price_freq')==='sale'&&matches(n,s)).map(n=>[text(n,'id'),n]));let priceChanges=0,missing=0,approved=0,currencyChanges=0;const plans=[];for(const cat of Array.isArray(serverRecords)?[]:categories){const a=await active(root,s,cat);let changed=false;for(const n of a.nodes){if(text(n,'price_freq')!=='sale')continue;const fresh=available.get(text(n,'id'));if(!fresh||category(fresh)!==cat){if(!presentIds.has(text(n,'id')))missing++;continue;}approved++;if((text(n,'currency')||'EUR')!==(text(fresh,'currency')||'EUR')){currencyChanges++;continue;}if(!stageOnly&&!publishPrices&&s.autoPrice&&!publicationRestricted(n)&&!publicationRestricted(fresh)&&!(text(fresh,'wset_feed_format')==='redsp-4'&&!fresh.children.some(x=>x.name==='restrictions'))&&!olderThan(text(fresh,'date'),text(n,'date'))&&((text(fresh,'wset_feed_format')||'kyero-3')===(text(n,'wset_feed_format')||'kyero-3')||dateTime(text(fresh,'date'))>dateTime(text(n,'date')))&&!serverRecords?.some(r=>r.identity.sourceCode===sourceKey(s.code,cat)&&r.identity.externalId===text(n,'id')&&r.protectedFields?.some(f=>['price','currency'].includes(f)))&&(!serverManifest||(Object.hasOwn(serverManifest,cat+'/'+s.code+'.xml')?serverManifest[cat+'/'+s.code+'.xml']===hash(a.bytes):!Object.hasOwn(workingBase||{},cat+'/'+s.code+'.xml')))&&text(n,'price')!==text(fresh,'price')){setField(n,'price',text(fresh,'price'));setField(n,'date',text(fresh,'date'));priceChanges++;changed=true;}}if(changed)plans.push([a,a.nodes]);}
 const index=await identityCatalogue(root,serverRecords,site),decisions=await reviews(root,code);const classified=await identityRows(root,s,v,index,decisions);const independentPrices=Array.isArray(serverRecords)?automaticPriceRows(s,v,index,decisions):[];
 const freshById=new Map(v.rows.filter(r=>r.listing.saleOrRent==='sale').map(r=>[r.identity.externalId,r])),restrictionRows=[];for(const old of index.exact.values()){if(old.listing?.saleOrRent!=='sale'||old.listing?.publicationStatus==='archived')continue;const direct=categories.some(c=>old.identity.sourceCode===sourceKey(s.code,c));const linked=[...decisions].find(([,d])=>d.link?.source===old.identity.sourceCode&&d.link?.id===old.identity.externalId);const fresh=freshById.get(direct?old.identity.externalId:linked?.[0]);if(fresh&&(fresh.publicationRestricted)&&!old.publicationRestricted)restrictionRows.push({existing:candidateSummary(old),matchKind:direct?'managed':'linked'});}
 const restrictionPlans=new Map(),publishedKeys=new Set((serverRecords||[]).map(recordKey));if(!stageOnly&&!Array.isArray(serverRecords))for(const row of restrictionRows){if(publishPrices&&publishedKeys.has(JSON.stringify([row.existing.source,row.existing.id])))continue;const e=row.existing,relative=e.category+'/'+e.filename,path='project/property-feeds/'+relative,bytes=await read(root,path);if(!bytes||serverManifest&&Object.hasOwn(serverManifest,relative)&&serverManifest[relative]!==hash(bytes))throw Error('Restriksjon kan ikke lagres: arbeidsfilen avviker fra serveren.');const plan=restrictionPlans.get(path)||{path,bytes,next:bytes};plan.next=patchSupplierRestriction(plan.next,e.id);restrictionPlans.set(path,plan);}
 
 const linkedPlans=new Map();let linkedPriceDeferred=0;
 if(!stageOnly&&!publishPrices&&!Array.isArray(serverRecords)&&s.autoPrice){for(const row of classified.filter(r=>r.changeType==='price'&&r.matchKind==='linked'&&r.autoPriceEligible!==false)){try{const p=await priceWorkingCopy(root,row,serverManifest);if(p.unchanged)continue;const prior=linkedPlans.get(p.path);if(prior){prior.next=patchExistingPrice(prior.next,row.existing.id,row.price,row.listing?.sourceModifiedAt);prior.count++;}else linkedPlans.set(p.path,{...p,count:1});}catch{linkedPriceDeferred++;}}}
 const linkedPriceChanges=[...linkedPlans.values()].reduce((sum,p)=>sum+p.count,0);
 const scope=hash(JSON.stringify([s.urlHash||hash(c.url),s.category,s.area||'']));const priorIds=previous&&s.last?.sha256===hash(previous)&&s.last?.sourceScope===scope?new Set((await validateSnapshotAsync(previous)).rows.filter(r=>r.listing.saleOrRent==='sale').map(r=>r.identity.externalId)):new Set();const soldRows=isRedspSource(s,c.url)?classified.filter(r=>r.changeType==='missing'&&priorIds.has(r.id)&&['managed','linked'].includes(r.matchKind||'linked')):[];
 const result={sourceScope:scope,restricted:restrictionRows.length,at:new Date().toISOString(),count:v.rows.length,eligible:available.size,pending:classified.filter(r=>r.changeType==='new').length,possibleDuplicates:classified.filter(r=>r.possibleDuplicate).length,pricePending:Array.isArray(serverRecords)?(s.autoPrice&&s.mode!=='server'?independentPrices.length:0):classified.filter(r=>r.changeType==='price').length,priceBlocked:s.autoPrice&&s.mode!=='server'?independentPrices.filter(r=>r.reason).map(priceBlock):[],otherChanges:classified.filter(r=>r.changeType==='changed').length,missing:Math.max(missing,classified.filter(r=>r.changeType==='missing').length),priceChanges:priceChanges+linkedPriceChanges,linkedPriceChanges,linkedPriceDeferred,currencyChanges,sha256:v.hash,format:v.format,validation:xsd?.validation||v.validation,schemaSha256:xsd?.schemaSha256||null};if(testOnly)return result;
 // Store exact snapshot privately, then apply only previously approved price changes.
 // Missing records are never removed automatically in this initial release.
 if(previous&&!previous.equals(bytes)&&(await validateSnapshotAsync(previous)).format!==v.format)await atomic(root,base+'/backups/'+code+'-'+hash(previous)+'.xml',previous);
 if(publishPrices&&!stageOnly&&(s.autoPrice||restrictionRows.length||soldRows.length)){const serverKeys=new Set((serverRecords||[]).map(recordKey));const eligible=s.autoPrice&&!deferPrices?independentPrices.filter(r=>!r.reason&&serverKeys.has(JSON.stringify([r.existing.source,r.existing.id]))):[];const restrictions=restrictionRows.filter(r=>serverKeys.has(JSON.stringify([r.existing.source,r.existing.id])));const sold=soldRows.filter(r=>serverKeys.has(JSON.stringify([r.existing.source,r.existing.id])));if(eligible.length||restrictions.length||sold.length){let applied;try{applied=await publishPrices(eligible,s,restrictions,sold);}catch(e){if(restrictions.length||sold.length)throw e;result.priceError=priceErrorText(e);applied={count:0};}result.soldPublished=applied.sold||0;result.restrictionsPublished=applied.restricted||0;result.priceChanges=applied.count;result.linkedPriceChanges=result.priceError?0:eligible.filter(r=>r.matchKind==='linked').length;result.pricePending=Math.max(0,result.pricePending-applied.count);result.publishedPrices=eligible.length>0&&!result.priceError;if(!result.priceError&&applied.count===eligible.length&&eligible.length)result.priceUpdates=eligible.map(r=>priceDetail(r,new Date().toISOString()));}}for(const [a,nodes] of plans)await writeActive(root,a,nodes);for(const p of linkedPlans.values())await writePriceWorkingCopy(root,p);for(const p of restrictionPlans.values()){const current=await read(root,p.path);let next=current;for(const row of restrictionRows.filter(r=>p.path==='project/property-feeds/'+r.existing.category+'/'+r.existing.filename))next=patchSupplierRestriction(next,row.existing.id);if(!next.equals(current))await writePriceWorkingCopy(root,{path:p.path,bytes:current,next});}if(!previous?.equals(bytes))await atomic(root,base+'/'+code+'.xml',bytes);s.last=result;delete s.priceReconciliation;if(result.priceError&&result.pricePending>0){const pendingRows=independentPrices.filter(r=>!r.reason);s.priceReconciliation={version:254,sha256:v.hash,at:result.at,error:result.priceError,attempt:1,nextAttemptAt:new Date(Date.parse(result.at)+60000).toISOString(),unconfirmed:pendingRows.map(r=>({...priceDetail(r,result.at),badgeRequired:s.autoReducedBadge===true&&Number(r.price)<r.priceBefore}))};}s.refreshRequired=false;s.attemptAt=result.at;delete s.syncRetryAt;delete s.syncRetryCount;s.history=[result,...(s.history||[])].slice(0,30);await saveRegistry(root,rows);return result;}
// A verified server catalogue, even if empty, is authoritative. Legacy offline helpers remain separate.
async function identityCatalogue(root,serverRecords,site){
 // An empty verified server register is authoritative, not a local fallback.
 if(Array.isArray(serverRecords))return catalogueIndex(serverRecords);
 const records=[],local=await localPropertyCatalog(root,{category:'all',pageSize:200,site,ignoreLegacyNew:true});
 if(local.errors.some(e=>/\.xml:/.test(e)&&!e.includes('mangler bilde')))throw Error('Lokalt XML-register inneholder feil. Rett disse før identitetskontroll.');
 records.push(...local.records);for(let page=2;page<=local.pages;page++){const more=await localPropertyCatalog(root,{category:'all',pageSize:200,page,site,ignoreLegacyNew:true});records.push(...more.records);}
 return catalogueIndex([...(serverRecords||[]),...records]);
}
async function identityRows(root,s,v,index,decisions){
 const result=[],present=new Set(v.rows.map(r=>r.identity.externalId)),normalized=new Map(v.rows.map(r=>[r.identity.externalId,r]));
 for(const n of v.nodes){const id=text(n,'id'),cat=category(n),decision=decisions.get(id),r=normalized.get(id);
  const prior=categories.map(c=>index.exact.get(JSON.stringify([sourceKey(s.code,c),id]))).find(Boolean),linked=decision?.link&&index.exact.get(JSON.stringify([decision.link.source,decision.link.id])),known=prior||linked;
  if(text(n,'price_freq')!=='sale')continue; // Rentals belong to the separate website rental catalogue.
  const structureChanged=!!known&&known.category!==cat;
  if(!structureChanged&&!matches(n,s))continue;
  r.identity.sourceCode=sourceKey(s.code,cat);if(r.identity.developmentRef)r.identity.developmentKey=JSON.stringify([s.code,r.identity.developmentRef]);
  const match=structureChanged?{kind:prior?'managed':'linked',record:known}:propertyMatch(index,r,s.code,cat,decision?.link),old=match.record;
  if(old?.listing?.publicationStatus==='archived'||old?.listing?.saleOrRent==='rent')continue;

  // Explicit links and managed source IDs are the only verified identities. A legacy candidate never becomes a second listing.
  const changes=old?reviewSupplierChanges(old,r,n):[];if(structureChanged){if(known.category!==cat)changes.push({field:'newBuild',before:known.category,after:cat});}const priceChange=changes.find(x=>x.field==='price');
  const currencyChanged=changes.some(x=>x.field==='currency');
  let changeType=match.kind==='new'?'new':match.kind==='conflict'?'duplicate':match.kind==='legacy'?'link':priceChange&&!currencyChanged&&!old?.publicationRestricted&&!old?.protectedFields?.some(f=>['price','currency'].includes(f))?'price':old&&eligibleSupplierFields({existing:candidateSummary(old),changes}).length?'changed':changes.some(x=>['restrictions','feedFormat'].includes(x.field))?'changed':'unchanged';
  if(structureChanged||old&&r.publicationRestricted&&!old.publicationRestricted)changeType='changed';
  if(decision?.status==='rejected'&&['new','legacy','conflict'].includes(match.kind))changeType='rejected';
  if(!structureChanged&&matches(n,s)&&!old?.publicationRestricted&&priceSafe(r,old)&&['managed','linked'].includes(match.kind)&&old?.marking?.feedMissing?.code===s.code&&old.marking.feedMissing.id===id&&(isRedspSource(s)?old.marking.status==='sold'||old.marking.visible===false:old.marking.visible===false))changeType='returned';
  if(changeType==='unchanged')continue;
  result.push({reviewStatus:changeType==='rejected'?'rejected':decision?.status==='draft'?'draft':changeType==='new'?'new':'review',changeType,possibleDuplicate:['duplicate','link'].includes(changeType),matchKind:match.kind,existing:old?candidateSummary(old):null,candidates:(match.candidates||[]).map(candidateSummary),changes,identity:r.identity,feedFormat:r.feedFormat,titles:r.titles,structuredFeatures:r.structuredFeatures,views:r.views,categories:r.categories,media:r.media,restrictions:r.restrictions,publicationRestricted:r.publicationRestricted,autoPriceEligible:!structureChanged&&priceSafe(r,old),reviewEligible:!structureChanged&&reviewSafe(r,old),priceBefore:old?.listing.price??null,currencyBefore:old?.listing.currency??null,draftChanged:decision?.status==='draft'&&decision.sha256!==v.hash,listing:r.listing,images:r.images,descriptions:r.descriptions,features:r.features,code:s.code,source:s.name,redsp:isRedspSource(s),mode:s.mode||'manual',fetchedAt:s.last?.sha256===v.hash?s.last.at:null,id,reference:text(n,'ref'),category:cat,type:text(n,'type'),town:text(n,'town'),price:text(n,'price'),currency:text(n,'currency')||'EUR',sha256:v.hash,description:decision?.descriptionPolicy!=='supplier'&&decision?.description!==undefined?decision.description:r.descriptions?.no??r.descriptions?.en??''});
 }
 // Missing means absent from the complete validated supplier snapshot, not filtered out or sold.
 const linked=new Map([...decisions].filter(([,d])=>d.link).map(([id,d])=>[JSON.stringify([d.link.source,d.link.id]),id]));
 for(const old of index.exact.values()){const direct=categories.some(c=>old.identity.sourceCode===sourceKey(s.code,c));const id=direct?old.identity.externalId:linked.get(recordKey(old));if(!id||present.has(id)||old.listing?.publicationStatus==='archived'||old.listing?.saleOrRent==='rent'||(isRedspSource(s)?old.marking?.status==='sold'&&old.marking?.feedMissing?.code===s.code&&old.marking?.feedMissing?.id===id:old.marking?.visible===false))continue;
  result.push({reviewStatus:'review',changeType:'missing',possibleDuplicate:false,matchKind:direct?'managed':'linked',existing:candidateSummary(old),changes:[],listing:old.listing,images:old.images,descriptions:old.descriptions,features:old.features,code:s.code,source:s.name,redsp:isRedspSource(s),mode:s.mode||'manual',fetchedAt:s.last?.at||null,id,reference:old.identity.reference,category:old.category,type:old.listing.type,town:old.listing.city,price:old.listing.price,currency:old.listing.currency,sha256:v.hash,description:old.descriptions?.no||''});
 }
 return result;
}
export async function linkUrlProperty(root,{code,id,sha256,source,existingId},{serverRecords,site}={}){
 await assertQueueSource(root,code);
 const s=(await registry(root)).find(x=>x.code===code);if(!s)throw Error('Ukjent XML-kilde.');const b=await read(root,base+'/'+code+'.xml');if(!b||hash(b)!==sha256)throw Error('Feed er endret. Last importkøen på nytt.');
 const v=await validateSnapshotAsync(b),decisions=await reviews(root,code),index=await identityCatalogue(root,serverRecords,site),row=(await identityRows(root,s,v,index,decisions)).find(r=>r.id===id);
 if(row?.reviewStatus==='rejected'||row?.matchKind!=='legacy'||row.existing.source!==source||row.existing.id!==existingId)throw Error('Samsvar er ikke entydig. Kontroller kilden.');
 for(const other of await registry(root)){for(const [oldId,d] of await reviews(root,other.code)){if(d.link?.source===source&&d.link.id===existingId&&(other.code!==code||oldId!==id))throw Error('Boligen er allerede koblet til en annen leverandøridentitet.');}}
 decisions.set(id,{id,status:'linked',link:{source,id:existingId},sha256,at:new Date().toISOString()});await atomic(root,base+'/'+code+'.reviews.json',JSON.stringify([...decisions.values()]));return {id,linked:true};
}
/** Modify only the bytes of the price element, never rewrite the legacy source or its IDs. */
export function patchExistingPrices(bytes,changes){
 const xml=new TextDecoder('utf-8',{fatal:true}).decode(bytes);parsePropertyFeed(xml);
 const tree=parseTree(xml,{spans:true}),rows=new Map(),edits=[],expected=new Map();
 for(const n of tree.children.filter(n=>n.name==='property')){const id=text(n,'id');if(rows.has(id))throw Error('Boligidentiteten er ikke entydig i arbeidsfilen.');rows.set(id,n);}
 for(const {id,price,sourceDate} of changes){if(!/^\d+$/.test(String(price))||expected.has(id))throw Error('Ugyldig ny pris.');const row=rows.get(id);if(!row)throw Error('Boligidentiteten er ikke entydig i arbeidsfilen.');const prices=row.children.filter(n=>n.name==='price');if(prices.length!==1||prices[0].children.length||!/^\d+$/.test(text(row,'price'))||prices[0].closeStart<prices[0].openEnd)throw Error('Prisfeltet i arbeidsfilen er ikke entydig.');const field=prices[0];edits.push([field.openEnd,field.closeStart,String(price)]);const dates=row.children.filter(n=>n.name==='date');if(sourceDate&&dates.length===1&&dates[0].openEnd<=dates[0].closeStart&&!dates[0].children.length&&!olderThan(sourceDate,text(row,'date')))edits.push([dates[0].openEnd,dates[0].closeStart,esc(sourceDate)]);expected.set(id,Number(price));}
 // Build once in source order rather than copying the whole XML per price.
 const pieces=[];let offset=0;for(const [a,b,v] of edits.sort((x,y)=>x[0]-y[0])){pieces.push(xml.slice(offset,a),v);offset=b;}pieces.push(xml.slice(offset));const out=Buffer.from(pieces.join(''));
 const after=new Map(parsePropertyFeed(out.toString('utf8')).rows.map(r=>[r.identity.externalId,r.listing.price]));for(const [id,price] of expected)if(after.get(id)!==price)throw Error('Priskontroll feilet.');return out;
}
export function patchExistingPrice(bytes,id,price,sourceDate){return patchExistingPrices(bytes,[{id,price,sourceDate}]);}
async function priceWorkingCopy(root,row,serverManifest){
 if(!row.existing||!['linked','managed'].includes(row.matchKind)||!row.existing.filename||!validServerXmlFilename(row.existing.filename))throw Error('Bekreft koblingen til eksisterende bolig først.');
 if(row.existing.protectedFields?.some(f=>['price','currency'].includes(f)))throw Error('Manuell pris eller valuta er beskyttet.');
 if(row.currency!==row.currencyBefore)throw Error('Valuta er endret. Kontroller manuelt.');
 const relative=row.existing.category+'/'+row.existing.filename,path='project/property-feeds/'+relative,b=await read(root,path);
 if(!b)throw Error('Arbeidsfilen mangler lokalt. Hent eller avklar den eksisterende XML-kilden før prisoppdatering.');
 const records=parsePropertyFeed(b.toString('utf8'),{sourceCode:row.existing.source}).rows,r=records.find(x=>x.identity.externalId===row.existing.id);
 if(!r||r.identity.reference!==row.existing.reference)throw Error('Arbeidsfilens boligidentitet er endret.');
 if(r.listing.price===Number(row.price)&&r.listing.currency===row.currency)return {unchanged:true,path,bytes:b};
 if(r.listing.price!==row.priceBefore||r.listing.currency!==row.currencyBefore||(serverManifest&&serverManifest[relative]!==hash(b)))throw Error('Arbeidsfilen avviker fra gjeldende serverdata. Ingen pris endret.');
 return {path,bytes:b,next:patchExistingPrice(b,row.existing.id,row.price,row.listing?.sourceModifiedAt)};
}
async function writePriceWorkingCopy(root,plan){if(plan.unchanged)return false;const current=await read(root,plan.path);if(!current?.equals(plan.bytes))throw Error('Arbeidsfilen endret seg under prisoppdatering.');await atomic(root,base+'/backups/'+randomUUID()+'.xml',plan.bytes);await atomic(root,plan.path,plan.next);return true;}
export async function acceptUrlPrice(root,{code,id,sha256},{serverRecords,serverManifest,site}={}){
 await assertQueueSource(root,code);
 const source=(await registry(root)).find(x=>x.code===code);if(!source)throw Error('Ukjent XML-kilde.');if(source.mode==='server')throw Error('Serverstyrte prisendringer krever godkjenning i servermotoren.');
 const b=await read(root,base+'/'+code+'.xml');if(!b||hash(b)!==sha256)throw Error('Feed er endret. Last importkøen på nytt.');const row=(await identityRows(root,source,await validateSnapshotAsync(b),await identityCatalogue(root,serverRecords,site),await reviews(root,code))).find(r=>r.id===id);
 if(row?.publicationRestricted)throw Error('Publiseringsrestriksjoner må avklares.');if(row?.autoPriceEligible===false)throw Error('Leverandørdata er eldre enn godkjent data.');if(row?.changeType!=='price')throw Error('Ingen bekreftet prisendring i kø.');const changed=await writePriceWorkingCopy(root,await priceWorkingCopy(root,row,serverManifest));return {id,changed,staged:true};
}
export async function assertNewIdentity(root,{code,id,sha256},{serverRecords,site}={}){
 await assertQueueSource(root,code);
 const s=(await registry(root)).find(x=>x.code===code);if(!s)throw Error('Ukjent XML-kilde.');const decision=(await reviews(root,code)).get(id);if(decision?.status==='rejected')throw Error('Boligen er avvist.');const b=await read(root,base+'/'+code+'.xml');if(!b||hash(b)!==sha256)throw Error('Feed er endret. Last importkøen på nytt.');const v=await validateSnapshotAsync(b),n=v.nodes.find(x=>text(x,'id')===id),r=v.rows.find(x=>x.identity.externalId===id);if(!n||!r)throw Error('Boligen finnes ikke i feed.');const m=propertyMatch(await identityCatalogue(root,serverRecords,site),r,code,category(n),decision?.link);if(m.kind!=='new')throw Error('Boligen finnes allerede eller har mulig duplikat i eiendomsregisteret. Bruk eksisterende bolig eller avklar kobling.');
}
// Review decisions are private, keyed by provider and exact external ID.
async function reviews(root,code){if(!codeOK(code))throw Error('Ugyldig XML-kilde.');const b=await read(root,base+'/'+code+'.reviews.json');if(!b)return new Map();const rows=JSON.parse(b);if(!Array.isArray(rows))throw Error('Ugyldig importkøregister.');return new Map(rows.map(r=>[r.id,r]));}
export async function reviewUrlProperty(root,{code,id,sha256,action,description},{serverRecords,site}={}){
 await assertQueueSource(root,code);
 if(action!=='reject')await assertNewIdentity(root,{code,id,sha256},{serverRecords,site});
 const s=(await registry(root)).find(x=>x.code===code);if(!s)throw Error('Ukjent XML-kilde.');if((await reviews(root,code)).get(id)?.status==='rejected')throw Error('Boligen er avvist.');const b=await read(root,base+'/'+code+'.xml');if(!b||hash(b)!==sha256)throw Error('Feed er endret. Last importkøen på nytt.');const n=(await validateSnapshotAsync(b)).nodes.find(x=>text(x,'id')===id);if(!n||!matches(n,s)||text(n,'price_freq')!=='sale')throw Error('Boligen er ikke tilgjengelig for import.');
 if(action==='reject'){const row=(await identityRows(root,s,await validateSnapshotAsync(b),await identityCatalogue(root,serverRecords,site),await reviews(root,code))).find(r=>r.id===id);if(!row||!['new','link','duplicate'].includes(row.changeType))throw Error('Kun nye eller uavklarte annonser kan avvises. Eksisterende annonser beholdes.');}
 if(!Array.isArray(serverRecords))for(const cat of categories)if((await active(root,s,cat)).nodes.some(x=>text(x,'id')===id))throw Error('Boligen er allerede godkjent.');
 const rows=await reviews(root,code);if(rows.get(id)?.status==='rejected')throw Error('Boligen er allerede avvist.');
 if(action==='reject')rows.set(id,{id,status:'rejected',at:new Date().toISOString()});else if(action==='draft'){const edited=manualDescription(n,description,rows.get(id));rows.set(id,{id,status:'draft',description:edited??supplierDescription(n),descriptionPolicy:edited===undefined?'supplier':'manual',sha256,at:new Date().toISOString()});}else throw Error('Ukjent behandling.');
 const output=JSON.stringify([...rows.values()]);if(Buffer.byteLength(output)>max)throw Error('Importkøregisteret er fullt.');await atomic(root,base+'/'+code+'.reviews.json',output);return {id,status:rows.get(id).status};
}
export function emptyImportQueue({viewSnapshot=false,selectionOnly=false,pageSize=50}={}){
 const counts=Object.fromEntries(['pending','new','draft','duplicate','price','changed','missing','returned','link','rejected'].map(k=>[k,0])),filters={sources:[],types:[]};
 if(viewSnapshot&&!selectionOnly)return {counts,filters,viewSnapshot:true,rows:[]};
 return {total:0,counts,filters,eventFingerprints:Object.fromEntries(['new','price','changed','missing','returned','link','duplicate'].map(k=>[k,hash(Buffer.from('[]'))])),page:1,pages:1,pageSize:[10,25,50,100].includes(pageSize)?pageSize:50,rows:[]};
}
/** Combine fully verified independent category projections without another feed request. */
export function combineCategoryQueueViews(parts){
 if(!parts.length||parts.some(p=>p.queueState!=='current'||p.countsKnown!==true||p.registerRevision!==parts[0].registerRevision))return null;
 const rows=parts.flatMap(p=>p.rows),sources=parts.flatMap(p=>p.filters?.sources||[]),sourceStates=parts.flatMap(p=>p.sourceStates||[]);
 const pending=rows.filter(r=>r.reviewStatus!=='rejected'),counts={pending:pending.length,new:pending.filter(r=>r.changeType==='new'&&!r.possibleDuplicate).length,draft:pending.filter(r=>r.reviewStatus==='draft').length,duplicate:pending.filter(r=>r.possibleDuplicate).length,price:pending.filter(r=>r.changeType==='price').length,changed:pending.filter(r=>r.changeType==='changed').length,missing:pending.filter(r=>r.changeType==='missing').length,returned:pending.filter(r=>r.changeType==='returned').length,link:pending.filter(r=>r.changeType==='link').length,rejected:rows.length-pending.length};
 const eventFingerprints=Object.fromEntries(['new','price','changed','missing','returned','link','duplicate'].map(kind=>[kind,hash(Buffer.from(JSON.stringify(pending.filter(r=>kind==='duplicate'?r.possibleDuplicate:kind==='new'?r.changeType==='new'&&!r.possibleDuplicate:r.changeType===kind).map(r=>[r.code,r.id,r.price,r.currency,r.changes]).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))))))]));
 return {...parts[0],rows,counts,eventFingerprints,sourceStates,filters:{sources,types:[...new Set(rows.map(r=>r.type).filter(Boolean))].sort((a,b)=>a.localeCompare(b))},queueErrors:parts.flatMap(p=>p.queueErrors||[]),automaticPriceErrors:parts.flatMap(p=>p.automaticPriceErrors||[]),actionsAllowed:parts.some(p=>p.actionsAllowed),activeSupplier:parts.some(p=>p.activeSupplier),configuredSupplier:true};
}
export async function listImportQueue(root,{page=1,query='',source='',type='',status='',category:categoryFilter='',pageSize=50,serverRecords,site,selectionOnly=false,selectionScope='new',viewSnapshot=false,unified=false,allowedCodes=null,readView=null}={}){
 const sources=readView?readView.map(x=>x.source):(await registry(root)).filter(s=>queueSourceReady(s)&&(!unified||!s.fileSource)&&(!allowedCodes||allowedCodes.includes(s.code))),rows=[],snapshots=new Map();
 const viewByCode=new Map((readView||[]).map(x=>[x.source.code,x]));
 if(readView&&!Array.isArray(serverRecords))throw Error('Verifisert serverregister kreves for visning.');
 for(const s of sources){const b=readView?viewByCode.get(s.code)?.bytes:await read(root,base+'/'+s.code+'.xml');if(b)snapshots.set(s.code,await validateSnapshotAsync(Buffer.from(b)));}
 const index=snapshots.size?await identityCatalogue(root,serverRecords,site):null;
 for(const s of sources){const snapshot=snapshots.get(s.code);if(!snapshot)continue;const localWork=await queueLocalDecisions(root,s.code),failureBytes=await read(root,base+'/'+s.code+'.publication-errors.json'),failures=new Map((failureBytes?JSON.parse(failureBytes):[]).map(r=>[r.id,r]));for(const r of await identityRows(root,s,snapshot,index,readView?new Map(viewByCode.get(s.code).decisions.map(d=>[d.id,d])):await reviews(root,s.code))){if(readView&&categoryFilter&&r.category!==categoryFilter)continue;const d=localWork.get(r.id);if(r.reviewStatus!=='rejected'&&d?.sha256===r.sha256){if(d.status==='dismissed'&&d.fetchedAt===(s.last?.at??null))continue;if(d.status==='approved'&&d.action===queueBulkAction(r)){r.reviewStatus='approved';if(d.description!==undefined)r.description=d.description;}}const failure=failures.get(r.id);if(failure)r.publicationError={...failure,stale:failure.sha256!==r.sha256};rows.push(r);}}
 // Compare only actionable new identities, not rejected/dismissed snapshots or shared project references within one source.
 const incoming=rows.filter(r=>r.changeType==='new'&&r.reviewStatus!=='rejected'),aliases=new Map();
 for(const r of incoming)for(const k of aliasKeys(r.id,r.reference)){if(!aliases.has(k))aliases.set(k,[]);aliases.get(k).push(r);}
 for(const r of incoming){const others=[...new Set(aliasKeys(r.id,r.reference).flatMap(k=>aliases.get(k)||[]))].filter(x=>x.code!==r.code&&['city','province','type'].every(k=>!r.listing?.[k]||!x.listing?.[k]||String(r.listing[k]).trim().toLowerCase()===String(x.listing[k]).trim().toLowerCase()));r.queueCandidates=others.map(x=>({code:x.code,id:x.id,reference:x.reference,source:x.source,town:x.town,type:x.type}));r.possibleDuplicate=others.length>0;if(r.possibleDuplicate&&r.reviewStatus==='approved')r.reviewStatus='review';}
 const pending=rows.filter(r=>r.reviewStatus!=='rejected'),counts={pending:pending.length,new:pending.filter(r=>r.changeType==='new'&&!r.possibleDuplicate).length,draft:pending.filter(r=>r.reviewStatus==='draft').length,duplicate:pending.filter(r=>r.possibleDuplicate).length,price:pending.filter(r=>r.changeType==='price').length,changed:pending.filter(r=>r.changeType==='changed').length,missing:pending.filter(r=>r.changeType==='missing').length,returned:pending.filter(r=>r.changeType==='returned').length,link:pending.filter(r=>r.changeType==='link').length,rejected:rows.length-pending.length};
 const filters={sources:sources.map(s=>({code:s.code,name:s.name})),types:[...new Set(rows.map(r=>r.type).filter(Boolean))].sort((a,b)=>a.localeCompare(b))};
 const eventFingerprints=Object.fromEntries(['new','price','changed','missing','returned','link','duplicate'].map(kind=>[kind,hash(Buffer.from(JSON.stringify(pending.filter(r=>kind==='duplicate'?r.possibleDuplicate:kind==='new'?r.changeType==='new'&&!r.possibleDuplicate:r.changeType===kind).map(r=>[r.code,r.id,r.price,r.currency,r.changes]).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))))))]));
 if(viewSnapshot&&!selectionOnly)return {counts,filters,eventFingerprints,viewSnapshot:true,rows:rows.map(r=>({...r,bulkAction:queueBulkAction(r)}))};
 const q=String(query||'').trim().toLowerCase().slice(0,200),size=[10,25,50,100].includes(pageSize)?pageSize:50;
 const filtered=(status==='rejected'?rows.filter(r=>r.reviewStatus==='rejected'):pending).filter(r=>(!source||r.code===source)&&(!type||r.type===type)&&(!categoryFilter||r.category===categoryFilter)&&(!status||status==='rejected'||(status==='new'?r.changeType==='new'&&!r.possibleDuplicate:status==='duplicate'?r.possibleDuplicate:status===r.reviewStatus||status===r.changeType))&&(!q||[r.id,r.reference,r.type,r.town,r.source].some(v=>String(v||'').toLowerCase().includes(q))));
 const pages=Math.max(1,Math.ceil(filtered.length/size)),p=Math.min(Math.max(1,Number.isSafeInteger(page)?page:1),pages);return {total:filtered.length,counts,filters,eventFingerprints,page:p,pages,pageSize:size,rows:selectionOnly?filtered.filter(r=>selectionScope==='all'?queueBulkAction(r)!=null:r.changeType==='new'&&!r.possibleDuplicate&&!r.draftChanged&&!r.publicationRestricted&&r.reviewStatus!=='rejected').map(({code,id,sha256,mode,reference,category,changeType,reviewStatus,existing,currency,currencyBefore,changes,possibleDuplicate,draftChanged,publicationRestricted,autoPriceEligible,reviewEligible})=>({code,id,sha256,mode,reference,category,changeType,reviewStatus,existing,currency,currencyBefore,changes,possibleDuplicate,draftChanged,publicationRestricted,autoPriceEligible,reviewEligible,bulkAction:queueBulkAction({code,id,mode,changeType,reviewStatus,existing,currency,currencyBefore,changes,possibleDuplicate,draftChanged,publicationRestricted,autoPriceEligible,reviewEligible})})):filtered.slice((p-1)*size,p*size).map(r=>({...r,bulkAction:queueBulkAction(r)}))};}
export async function approveUrlProperty(root,{code,id,sha256,description},{validateXsd,serverRecords,site}={}){await assertNewIdentity(root,{code,id,sha256},{serverRecords,site});const s=(await registry(root)).find(x=>x.code===code);if(!s)throw Error('Ukjent XML-kilde.');if((await reviews(root,code)).get(id)?.status==='rejected')throw Error('Boligen er avvist.');const b=await read(root,base+'/'+code+'.xml');if(!b||hash(b)!==sha256)throw Error('Feed er endret. Last importkøen på nytt.');const v=await validateSnapshotAsync(b);if(validateXsd)await validateXsd(b);const n=v.nodes.find(x=>text(x,'id')===id);if(!n||!matches(n,s)||text(n,'price_freq')!=='sale')throw Error('Boligen er ikke tilgjengelig for import.');for(const cat of categories)if((await active(root,s,cat)).nodes.some(x=>text(x,'id')===id))throw Error('Boligen er allerede godkjent.');const cat=category(n),a=await active(root,s,cat),clean=publicNode(n);description=manualDescription(n,description,(await reviews(root,code)).get(id));if(description!==undefined){if(typeof description!=='string'||description.length>30000)throw Error('Ugyldig beskrivelse.');let desc=clean.children.find(x=>x.name==='desc');if(!desc){desc={name:'desc',attrs:{},parts:[],children:[]};clean.children.push(desc);}setField(desc,'no',description);}setField(clean,'wset_description_policy',description===undefined?'supplier':'manual');
 await writeActive(root,a,[...a.nodes,clean]);return {category:cat,id};}

/** Approve local selections with one validated write per source/category. The caller
 * serializes project mutations. Every failure is attributed to its original ID. */
export async function approveUrlProperties(root,items,{validateXsd,serverRecords,site,workingRoot=root}={}){
 if(!Array.isArray(items)||!items.length)throw Error('Velg boliger først.');
 const sources=new Map((await registry(root)).map(s=>[s.code,s]));
 const current=new Map((await listImportQueue(root,{serverRecords,site,selectionOnly:true})).rows.map(r=>[JSON.stringify([r.code,r.id]),r]));
 const results=[],groups=new Map(),seen=new Set();
 for(const input of items){const {code,id,sha256}=input||{},key=JSON.stringify([code,id]);if(seen.has(key))continue;seen.add(key);const row=current.get(key),source=sources.get(code);if(!row||row.sha256!==sha256||!source||source.mode==='server'){results.push({code,id,error:'Boligen er endret, har restriksjoner eller må avklares enkeltvis.'});continue;}if(!groups.has(code))groups.set(code,[]);groups.get(code).push(input);}
 for(const [code,group] of groups){const source=sources.get(code);let snapshot,decisions,existing;try{const b=await read(root,base+'/'+code+'.xml');snapshot=await validateSnapshotAsync(b);if(validateXsd)await validateXsd(b);decisions=await reviews(root,code);existing=new Map(await Promise.all(categories.map(async cat=>[cat,await active(workingRoot,source,cat)])));}catch(e){for(const x of group)results.push({code,id:x.id,error:e.message});continue;}
 const nodes=new Map(snapshot.nodes.map(n=>[text(n,'id'),n])),plans=new Map();
 for(const x of group){try{if(snapshot.hash!==x.sha256)throw Error('Feed er endret. Last importkøen på nytt.');const n=nodes.get(x.id);if(!n||!matches(n,source)||text(n,'price_freq')!=='sale'||decisions.get(x.id)?.status==='rejected')throw Error('Boligen er ikke tilgjengelig for import.');if([...existing.values()].some(a=>a.nodes.some(n=>text(n,'id')===x.id)))throw Error('Boligen er allerede godkjent.');const cat=category(n),clean=publicNode(n),description=manualDescription(n,x.description,decisions.get(x.id));if(description!==undefined){if(typeof description!=='string'||description.length>30000)throw Error('Ugyldig beskrivelse.');let desc=clean.children.find(c=>c.name==='desc');if(!desc){desc={name:'desc',attrs:{},parts:[],children:[]};clean.children.push(desc);}setField(desc,'no',description);}setField(clean,'wset_description_policy',description===undefined?'supplier':'manual');if(!plans.has(cat))plans.set(cat,[]);plans.get(cat).push({id:x.id,node:clean});}catch(e){results.push({code,id:x.id,error:e.message});}}
 for(const [cat,plan] of plans){try{const a=existing.get(cat),latest=await read(workingRoot,a.path);if((latest===null)!==(a.bytes===null)||latest&&!latest.equals(a.bytes))throw Error('Arbeidsfilen er endret. Oppdater registeret.');await writeActive(workingRoot,a,[...a.nodes,...plan.map(x=>x.node)]);for(const x of plan)results.push({code,id:x.id,category:cat});}catch(e){for(const x of plan)results.push({code,id:x.id,error:e.message});}}
 }return results;
}

/** Transfer secrets only within the privileged main process and only to the project's HTTPS origin. */
export function requireFeedServer(store,origin){
 if(!store?.connected||!origin)throw Error('Koble til prosjektets XML-server først.');
 const expected=new URL(origin),target=new URL(store.endpoint);
 if(expected.protocol!=='https:'||target.protocol!=='https:'||target.origin!==expected.origin||target.pathname!=='/api/property/cbpm-admin.php')throw Error('XML-server må tilhøre prosjektets registrerte HTTPS-domene.');
}
export async function provisionUrlSource(root,code,{crypt,store,origin,publishSettings=false,candidate,fetcher}={}){
 requireFeedServer(store,origin);const s=candidate||(await registry(root)).find(x=>x.code===code);if(!s)throw Error('XML-kilden finnes ikke.');if(s.enabled===false&&!publishSettings)throw Error('Aktiver XML-kilden først.');
 const check=await store.request('url-feed-status');if(!check.requirements||['php','dom','xmlreader','curl','sodium'].some(k=>check.requirements[k]!==true))throw Error('Webhotellet mangler PHP 8.3+, DOM, XMLReader, curl eller sodium.');if(s.autoReducedBadge&&check.automaticPriceBadge!==1)throw Error('Oppdater serverens eiendomsmotor før automatisk prisbadge aktiveres (MAL-12 v1.0.71 eller kompatibel).');
 const c=await connection(s,crypt);const willRun=publishSettings?s.mode==='server'&&s.enabled!==false&&(!s.acquisitionMode||s.acquisitionMode==='server'):true;
 if(willRun&&!['kyero-3','redsp-3','redsp-4'].every(f=>check.propertyFeedFormats?.includes(f))){const cached=await read(root,base+'/'+code+'.xml');const current=fetcher?await fetcher(c.url,c.auth):cached||await fetchFeedBytes(c.url,c.auth);const fmt=validateSnapshot(current).format;if(fmt!=='kyero-3'&&!(Array.isArray(check.propertyFeedFormats)&&check.propertyFeedFormats.includes(fmt)))throw Error('Nettsidemalens PHP-motor støtter ikke '+fmt+'. Oppdater malen før serverstyrt synkronisering.');}
 try{const reply=await store.request('url-feed-save',{source:{code:s.code,name:s.name,providerPreset:s.providerPreset||'',category:s.category,area:s.area,autoPrice:s.autoPrice,autoReducedBadge:s.autoReducedBadge===true,reducedDays:s.reducedDays??30,intervalMinutes:1440,mode:publishSettings?s.mode:'server',enabled:publishSettings?s.mode==='server'&&s.enabled!==false:true,sourceEnabled:s.enabled!==false,...(s.acquisitionMode?{acquisitionMode:s.acquisitionMode}:{}),url:c.url,auth:c.auth}});if(!candidate){const rows=await registry(root);await saveRegistry(root,rows.map(x=>x.code===code?{...x,serverConfigured:true}:x));}return reply;}catch(e){const message=String(e?.message||'');const safe=['Leverandørkilder må være serverstyrte.','Ugyldig innhentingsmetode.','Ugyldige synkroniseringsinnstillinger.','XML-kilde ikke installert.','Kildeinnstillinger endret under testen. Prøv igjen.'];throw Error('Kunne ikke lagre feedinnstillinger på PHP-endepunktet. '+(safe.find(x=>message.includes(x))||'Kontroller serverens API-status og PHP-logg. Ingen innloggingsdetaljer vises.'));}
}
/** Explicit settings deployment, separate from website publication. */
export async function deployUrlSettings(root,input,{crypt,store,origin,fetcher,validateXsd,unified=false}={}){
 if(unified){await unifySupplierSources(root);const old=(await listUnifiedSupplierSources(root)).find(s=>s.code===input.code);input={...input,mode:'server',acquisitionMode:input.acquisitionMode??old?.acquisitionMode??'server'};}
 requireFeedServer(store,origin);
 const old=(await listUrlSources(root)).find(x=>x.code===input.code);
 if(!old)throw Error('Lagre kilden før overføring.');
 const status=await store.request('url-feed-status'), remote=status.sources?.find(x=>x.code===old.code);if(unified){requireUnifiedEngine(status);if(status.acquisitionModes!==1)throw Error('PHP-endepunktet bekrefter ikke støtte for valg av innhentingsmetode (acquisitionModes).');}
 if(status.feedSettingsDeployment!==1)throw Error('PHP-endepunktet bekrefter ikke direkte lagring av feedinnstillinger (feedSettingsDeployment).');
 if(!['manual','local','server'].includes(input.mode)||typeof input.enabled!=='boolean')throw Error('Ugyldig innhentingsmetode eller aktivering.');
 if(remote?.enabled&&old.mode!=='server')throw Error('Serveren har en aktiv kilde som ikke samsvarer med lokal modus. Avklar under Synkronisering før overføring.');
 const prepared=await prepareUrlSource(root,input,{crypt,fetcher,validateXsd});
 if(!unified&&(old.mode==='server'||remote?.enabled)&& (input.mode!=='server'||input.enabled===false)){
  if(remote?.enabled)await store.request('url-feed-stop',{code:old.code});
  const stopped=await store.request('url-feed-status');if(stopped.sources?.find(x=>x.code===old.code)?.enabled)throw Error('Serverinnhenting kunne ikke stanses.');
 }
 const saved=visible(prepared.s);
 // Validate before remote writes, keep the old local configuration if deployment fails.
 await provisionUrlSource(root,saved.code,{crypt,store,origin,publishSettings:true,candidate:prepared.s,fetcher:prepared.connectionChanged?(fetcher||fetchFeedBytes):fetcher});
 const verified=await store.request('url-feed-status'), actual=verified.sources?.find(x=>x.code===saved.code);
 if(verified.feedDiagnostics===1){const c=await connection(prepared.s,crypt),check=await store.request('url-feed-verify',{code:saved.code,expectedUrl:c.url});if(check.urlMatches!==true)throw Error('Feedadressen på serveren samsvarer ikke med WSET.');}
 const expectedEnabled=saved.mode==='server'&&saved.enabled;
 if(!actual||actual.enabled!==expectedEnabled||actual.mode!==saved.mode||actual.sourceEnabled!==saved.enabled||actual.intervalMinutes!==saved.intervalMinutes||actual.autoPrice!==saved.autoPrice||!!actual.autoReducedBadge!==saved.autoReducedBadge||Number(actual.reducedDays??30)!==saved.reducedDays)throw Error('Serverinnstillinger kunne ikke bekreftes.');
 if(unified&&(actual.acquisitionMode??'server')!==saved.acquisitionMode)throw Error('Innhentingsmetoden kunne ikke bekreftes på serveren.');prepared.s.serverConfigured=true;return {source:await commitUrlSource(root,prepared),server:verified};
}
export async function downloadServerSnapshot(store,code,category=null,{cached=null,readOnly=false}={}){
 if(!codeOK(code))throw Error('Ugyldig XML-kilde.');let offset=0,total=null,sha=null;const chunks=[];
 do{const p=await store.request('url-feed-snapshot',{code,offset,sha256:sha,...(category?{category}:{}),...(readOnly?{readOnly:true}:{})});if(!Number.isSafeInteger(p.size)||p.size<10||p.size>max||p.offset!==offset||!/^([a-f0-9]{64})$/.test(p.sha256)||typeof p.chunk!=='string'||p.chunk.length>700000||(total!==null&&(total!==p.size||sha!==p.sha256)))throw Error('Ugyldig svar fra serverens XML-snapshot.');
  total=p.size;sha=p.sha256;const b=Buffer.from(p.chunk,'base64');if(!b.length||b.length>512*1024||offset+b.length>total)throw Error('Ugyldig XML-snapshotsegment.');if(offset===0&&Buffer.isBuffer(cached)&&cached.length===total&&hash(cached)===sha){if(!cached.subarray(0,b.length).equals(b))throw Error('Serverens XML-kontrollsum stemmer ikke.');return Buffer.from(cached);}chunks.push(b);offset+=b.length;
 }while(offset<total);
 const bytes=Buffer.concat(chunks);if(hash(bytes)!==sha)throw Error('Serverens XML-kontrollsum stemmer ikke.');return bytes;
}

// The private supplier snapshot is not a published register. Reuse only after the
// current authenticated server response proves its complete content digest.
export async function downloadServerSupplierSnapshot(root,store,code){
 if(!codeOK(code))throw Error('Ugyldig XML-kilde.');
 const source=(await registry(root)).find(x=>x.code===code);if(!source||source.enabled!==true)throw Error('XML-kilden er deaktivert.');
 const cached=await read(root,base+'/'+code+'.xml');
 return downloadServerSnapshot(store,code,null,{cached});
}

/** Reconcile an explicit server-managed source with its authoritative validated snapshot.
 * Recovery may run configured synchronization once; never reconfigure, remap a selected ID,
 * or publish an unconfirmed snapshot. Identity is refreshed after any server writes. */
export async function reconcileServerFeedState(root,code,{store,origin,crypt,validateXsd,refreshIdentity,identity={},allowRun=false,status,forceRun=false,migrateReviews=false,acquiredResult=null,queueAction=false}={}){
 requireFeedServer(store,origin);
 const source=(await registry(root)).find(x=>x.code===code);
 if(!source||source.mode!=='server'||source.enabled!==true||source.needsReconnect)throw Error('XML-kilden er ikke aktiv i servermodus.');
 status??=await store.request('url-feed-status');if(status.feedStateIntegrity!==1)throw Error('PHP-endepunktet bekrefter ikke integritetskontroll av leverandørfeed (feedStateIntegrity).');
 const c=await connection(source,crypt),readState=()=>store.request('url-feed-state',{code,expectedUrl:c.url,expectedAuth:c.auth});
 const check=r=>{if(!queueAction&&status.acquisitionModes===1&&r?.source?.acquisitionMode!==acquisitionMode(source))throw Error('Innhentingsmetoden ble endret. Kontroller innstillingene.');if(!r?.source||r.source.code!==code||r.urlMatches!==true||r.authMatches!==true)throw Error('Serverens feedtilkobling samsvarer ikke med WSET. Kontroller synkroniseringsinnstillingene.');const remote=r.source;if(remote.mode!=='server'||remote.enabled!==true||remote.sourceEnabled!==true||remote.category!==source.category||String(remote.area||'')!==String(source.area||'')||(!queueAction&&(remote.autoPrice!==source.autoPrice||!!remote.autoReducedBadge!==!!source.autoReducedBadge||Number(remote.reducedDays??30)!==Number(source.reducedDays??30))))throw Error('Serverens kildeinnstillinger samsvarer ikke med WSET. Kontroller synkroniseringsinnstillingene.');};
 let remote=await readState();check(remote);let ran=!!acquiredResult,runResult=acquiredResult;
 if(forceRun||!remote.ready){if(!allowRun)throw Error(remote.reason||'Serveren krever en vellykket synkronisering.');try{runResult=await store.request('url-feed-run',{code});if(runResult.ok!==true)throw Error(runResult.error||'Serverinnhenting feilet.');}catch(e){throw Error('Serverinnhenting feilet: '+e.message);}ran=true;remote=await readState();check(remote);}
 if(acquiredResult&&remote.sha256!==acquiredResult.sha256)throw Error('Serverens feed er endret under overføring. Oppdater Eiendomsfeed.');
 if(remote.ready!==true||!/^([a-f0-9]{64})$/.test(remote.sha256||''))throw Error(remote.reason||'Serverens validerte feed kunne ikke bekreftes.');
 const cached=await read(root,base+'/'+code+'.xml');
 const current=source.refreshRequired!==true&&source.last?.sha256===remote.sha256&&cached&&hash(cached)===remote.sha256;
 // Refresh reviews even when the snapshot is unchanged; do not import local decisions during publication preflight.
 if(!current||ran||forceRun||migrateReviews){const bytes=await downloadServerSupplierSnapshot(root,store,code);if(hash(bytes)!==remote.sha256)throw Error('Serverens feed er endret under kontroll. Oppdater Eiendomsfeed.');const validated=validateXsd?await validateXsd(bytes):null;await validateSnapshotAsync(bytes);await pullServerReviews(root,store,code,{snapshot:forceRun||migrateReviews?bytes:undefined});const latest=await readState();check(latest);if(latest.ready!==true||latest.sha256!==remote.sha256)throw Error('Serverens feed er endret under kontroll. Oppdater Eiendomsfeed.');const verifiedIdentity=refreshIdentity&&(ran||!Array.isArray(identity.serverRecords)||forceRun||migrateReviews)?await refreshIdentity():identity;const staged=await syncUrlSource(root,code,{...verifiedIdentity,crypt,fetcher:async()=>bytes,stageOnly:true,serverVerifiedSnapshot:true,validateXsd:validateXsd?async()=>validated:undefined});return {...staged,serverReady:true,ran,sha256:remote.sha256,...(runResult?{priceChanges:runResult.priceChanges||0,pricePending:runResult.pricePending||0,priceBlocked:runResult.priceBlocked||[],priceUpdates:runResult.priceUpdates||[],soldPublished:runResult.soldPublished||0}:{})};}
 await pullServerReviews(root,store,code);return {...source.last,serverReady:true,ran:false,sha256:remote.sha256};
}

/** WP01: read-only projection. No source migration, feed runs, review writes or publication.
 * Local snapshots are optional display data only; identity always comes from the server register. */
export async function readSupplierQueueView(root,{store,origin,crypt,status,validateXsd,serverRecords,site,registerSource,prior=[],build,transportError,category=''}={}){
 const sources=queueCategorySources(await registry(root),category).filter(s=>!s.fileSource&&s.enabled===true),readView=[],sourceStates=[];
 if(!Array.isArray(serverRecords))throw Error('Serverregister utilgjengelig.');
 const previous=new Map(prior.map(x=>[x.source.code,x]));
 for(const raw of sources){
  const source={...raw,mode:'server',acquisitionMode:acquisitionMode(raw)},publicSource=visible(source);let bytes,decisions,reason=null,fresh=false,selectable=false;
  try{
   if(category&&source.enabled!==true)throw Error('Leverandøren er deaktivert.');
   if(registerSource!=='server')throw Error('Serverregisteret er frakoblet.');
   if(transportError)throw Error(transportError);
   requireFeedServer(store,origin);
   if(Array.isArray(status?.sources)&&!status.sources.some(r=>r.code===source.code))throw Error('Kilden er ikke installert på server. Lagre leverandørinnstillingene.');
   const c=await connection(source,crypt),readState=()=>store.request('url-feed-state',{code:source.code,expectedUrl:c.url,expectedAuth:c.auth});
   // Authenticate the configured source before displaying data. Publication readiness
   // is independent of the existence of a checksum-verified server snapshot.
   const verifySource=r=>{const x=r?.source;if(!x||x.code!==source.code||r.urlMatches!==true||r.authMatches!==true)throw Error('Serverens feedtilkobling samsvarer ikke med WSET.');return x;};
   const selectionAllowed=r=>{const x=verifySource(r);return source.enabled===true&&x.mode==='server'&&x.enabled===true&&x.sourceEnabled===true&&x.category===source.category&&String(x.area||'')===String(source.area||'');};
   const readiness=r=>{if(!source.enabled)return 'Leverandøren er deaktivert.';if(!selectionAllowed(r))return 'Serverens kildeinnstillinger samsvarer ikke med WSET.';if(status?.unifiedPublication!==1||status?.feedStateIntegrity!==1)return 'Serverens publiseringskontrakt kan ikke bekreftes.';if(r.ready!==true||! /^[a-f0-9]{64}$/.test(r.sha256||''))return r.reason||'Serveren krever en ny validering.';return null;};
   const first=await readState(),remote=verifySource(first),expected=remote.last?.sha256||first.sha256;
   if(!/^[a-f0-9]{64}$/.test(expected||''))throw Error(first.reason||'Ingen bekreftet serverfeed. Kjør Synkroniser nå.');
   const disk=await read(root,base+'/'+source.code+'.xml');
   const cached=previous.get(source.code)?.bytes||disk;
   // ready=true includes the server's actual snapshot digest check. Keep both state checks and review validation.
   bytes=first.ready===true&&first.sha256===expected&&Buffer.isBuffer(cached)&&hash(cached)===expected?cached:await downloadServerSnapshot(store,source.code,null,{cached,readOnly:true});
   if(hash(bytes)!==expected)throw Error('Serverens feed er endret under kontroll.');
   if(validateXsd)await validateXsd(bytes);await validateSnapshotAsync(bytes);
   const reply=await store.request('url-feed-reviews',{code:source.code});
   if(!Array.isArray(reply.decisions)||reply.decisions.some(r=>typeof r.id!=='string'||!['linked','draft','rejected','cleared'].includes(r.status)||r.status==='linked'&&(!r.link||typeof r.link.source!=='string'||typeof r.link.id!=='string')))throw Error('Ugyldig serverbehandling.');
   const merged=await reviews(root,source.code);for(const row of reply.decisions){const old=merged.get(row.id);if(old&&old.status!=='draft'&&old.status!=='cleared'&&row.status!=='cleared'&&(old.status!==row.status||JSON.stringify(old.link)!==JSON.stringify(row.link)))throw Error('Lokal og serverbasert behandling er i konflikt.');merged.set(row.id,row);}decisions=[...merged.values()];
   const last=await readState(),verified=verifySource(last);if((verified.last?.sha256||last.sha256)!==expected)throw Error('Serverens feed er endret under kontroll.');
   selectable=selectionAllowed(first)&&selectionAllowed(last);reason=readiness(first)||readiness(last);fresh=!reason;
   publicSource.last={...publicSource.last,sha256:expected,at:verified.last?.at||remote.last?.at||null};
  }catch(e){reason=String(e.message||e);bytes=null;const old=previous.get(source.code);if(old){bytes=old.bytes;decisions=old.decisions;Object.assign(publicSource,old.source);}else{try{const disk=await read(root,base+'/'+source.code+'.xml');if(disk&&source.last?.sha256===hash(disk)){await validateSnapshotAsync(disk);bytes=disk;decisions=[...(await reviews(root,source.code)).values()];}}catch{/* no verified display data */}}}
  sourceStates.push({code:source.code,name:source.name,ready:fresh,selectable,hasData:!!bytes,enabled:source.enabled===true,sha256:bytes?hash(bytes):null,reason});
  if(bytes)readView.push({source:publicSource,bytes,decisions:decisions||[]});
 }
 const opts={serverRecords,site,unified:true,viewSnapshot:true,readView,category};
 const queue=await (build?build(opts):listImportQueue(root,opts));
 const complete=registerSource==='server'&&sourceStates.every(x=>x.ready||!x.enabled&&!x.hasData),known=sourceStates.every(x=>x.hasData||!x.enabled);
 const errors=sourceStates.filter(x=>x.reason).map(x=>x.name+' – '+x.reason);
 const readyCodes=new Set(sourceStates.filter(x=>x.selectable).map(x=>x.code));
 const result={...queue,viewSnapshot:true,registerSource,queueState:complete?'current':known?'stale':'partial',queueErrors:errors,sourceStates,countsKnown:known,actionsAllowed:registerSource==='server'&&readyCodes.size>0,refreshPending:false};
 if(!known){result.counts=null;}
 result.rows=result.rows.map(r=>readyCodes.has(r.code)?{...r,queueBlocked:false}:{...r,queueBlocked:true,bulkAction:null});
 return {result,readView};
}

// Only active-project, explicitly scheduled sources are eligible. Failures are recorded
// without losing the last valid snapshot. The Electron operation coordinator serializes writes.
export const isDueSource=(s,now)=>!s.needsReconnect&&s.enabled===true&&s.mode==='local'&&(s.syncRetryAt?now>=Date.parse(s.syncRetryAt):now-Math.max(Date.parse(s.attemptAt||'')||0,s.refreshRequired?0:Date.parse(s.last?.at||'')||0)>=86400000);
export async function dueUrlSources(root,now=Date.now()){return (await registry(root)).filter(s=>isDueSource(s,now)).map(s=>s.code);}
export async function runDueUrlSources(root,options={}){
 const now=options.now??Date.now(),results=[];
 for(const s of await registry(root)){if(options.onlyCode&&s.code!==options.onlyCode||!isDueSource(s,now))continue;
  try{const current=await registry(root),attempt=current.find(x=>x.code===s.code);if(!attempt||!isDueSource(attempt,now))continue;attempt.attemptAt=new Date(now).toISOString();await saveRegistry(root,current);results.push({code:s.code,ok:true,...await syncUrlSource(root,s.code,{...options,...(options.refreshIdentity?await options.refreshIdentity():{})})});}catch(e){const rows=await registry(root),current=rows.find(x=>x.code===s.code);if(!current)continue;const entry={at:new Date(now).toISOString(),error:priceErrorText(e)};current.attemptAt=entry.at;current.syncRetryCount=(current.syncRetryCount||0)+1;current.syncRetryAt=new Date(now+Math.min(60*60000,15*60000*2**Math.min(2,current.syncRetryCount-1))).toISOString();current.history=[entry,...(current.history||[])].slice(0,30);await saveRegistry(root,rows);results.push({code:s.code,ok:false,error:entry.error});}
 }return results;
}
// Cache only within the approved operation; PHP rechecks the exact snapshot and live identities under its lock.
async function prepareServerUrlProperty(root,input,options={},cache=new Map()){
 const {validateXsd,serverRecords,site}=options;let pending=cache.get(input.code);
 if(!pending){pending=(async()=>{const s=requireQueueSource((await registry(root)).find(x=>x.code===input.code));if(s.mode!=='server')throw Error('Kilden er ikke i servermodus.');const b=await read(root,base+'/'+s.code+'.xml');if(!b)throw Error('Feed mangler.');if(validateXsd)await validateXsd(b);const v=await validateSnapshotAsync(b);return {s,digest:hash(b),nodes:new Map(v.nodes.map(n=>[text(n,'id'),n])),rows:new Map(v.rows.map(r=>[r.identity.externalId,r])),decisions:await reviews(root,s.code),index:await identityCatalogue(root,serverRecords,site)};})();cache.set(input.code,pending);}
 const {s,digest,nodes,rows,decisions,index}=await pending;if(digest!==input.sha256)throw Error('Feed er endret. Hent importkøen på nytt.');const n=nodes.get(input.id),r=rows.get(input.id),decision=decisions.get(input.id);if(decision?.status==='rejected')throw Error('Boligen er avvist.');if(!n||!r||!matches(n,s)||text(n,'price_freq')!=='sale')throw Error('Boligen er ikke tilgjengelig for import.');
 if(propertyMatch(index,r,s.code,category(n),decision?.link).kind!=='new')throw Error('Boligen finnes allerede eller har mulig duplikat i eiendomsregisteret. Bruk eksisterende bolig eller avklar kobling.');
 publicNode(n);const description=manualDescription(n,input.description,decision);return {code:s.code,id:input.id,sha256:digest,category:category(n),...(description!==undefined?{description}:{})};
}
// A write may have committed even when the transport or acknowledgement fails.
export function unknownPropertyCommit(cause){const e=Error('Ubekreftet serverresultat. Servertransaksjonen kunne ikke bekreftes. Hent registeret før nytt forsøk.',{cause});e.commitUnknown=true;return e;}
export async function requestPropertyMutation(store,op,payload,verify){
 try{const reply=await store.request(op,payload);if(!reply||typeof reply!=='object'||Array.isArray(reply)||reply.error||!verify(reply))throw Error('Ubekreftet serverresultat.');return reply;}catch(e){throw unknownPropertyCommit(e);}
}
export function assertUniquePropertySelection(items){const seen=new Set();for(const x of items){if(!x||typeof x.code!=='string'||typeof x.id!=='string')throw Error('Ugyldig boligvalg.');const k=JSON.stringify([x.code,x.id]);if(seen.has(k))throw Error('Samme bolig er valgt flere ganger. Oppdater køen.');seen.add(k);}}
export async function approveServerUrlProperty(root,input,options={}){
 const {store}=options,prepared=await prepareServerUrlProperty(root,input,options);
 if(options.requireIntegrity&&(await store.request('url-feed-status')).registerIntegrity!==1)throw Error('Oppdater MAL-12 til STEP5 RC2 før servergodkjenning.');
 if(options.authorizePublication)await options.authorizePublication(prepared.category);
 const result=await requestPropertyMutation(store,'url-feed-approve-one',prepared,r=>r.id===prepared.id&&r.category===prepared.category);return {...result,published:true};
}
// Request size is a transport limit, not a selection limit. No automatic replay of an uncertain write.
export function serverApprovalChunks(items,maxItems=100,maxBytes=1024*1024){const out=[];let group=[],bytes=12;for(const item of items){const size=Buffer.byteLength(JSON.stringify(item))+1;if(size+12>maxBytes)throw Error('En enkelt bolig overskrider forespørselsgrensen.');if(group.length&&(group.length>=maxItems||bytes+size>maxBytes)){out.push(group);group=[];bytes=12;}group.push(item);bytes+=size;}if(group.length)out.push(group);return out;}
export async function approveServerUrlProperties(root,items,options={}){
 const {store}=options,ready=[],results=[],cache=new Map();if(!Array.isArray(items)||!items.length)throw Error('Velg boliger først.');
 assertUniquePropertySelection(items);const status=await store.request('url-feed-status');if(status.bulkApproval!==1)throw Error('Oppdater MAL-12 med støtte for samlet servergodkjenning.');if(options.requireIntegrity&&status.registerIntegrity!==1)throw Error('Oppdater MAL-12 før servergodkjenning.');
 for(const input of items){try{if(Array.isArray(status.sources)){const remote=status.sources.find(s=>s.code===input.code);if(!remote||remote.enabled!==true||remote.mode!=='server'||remote.sourceEnabled===false)throw Error('Serverkilden er ikke aktiv.');if(remote.refreshRequired===true||!remote.last?.sha256)throw Error('Serverens feed er ikke klar for publisering. Synkroniser kilden.');if(remote.last.sha256!==input.sha256)throw Error('Serverens feed er endret. Oppdater Eiendomsfeed og velg boligene på nytt.');}ready.push(await prepareServerUrlProperty(root,input,options,cache));}catch(e){results.push({code:input.code,id:input.id,error:e.message});}}
 // Receipt-capable servers already support a single atomic XML commit for the entire selection.
 // Keep the actual gateway byte limit; never silently split a modern publication into partial commits.
 const groups=status.bulkApprovalReceipt===1?(ready.length?[ready]:[]):serverApprovalChunks(ready);
 if(status.bulkApprovalReceipt===1&&ready.length){const size=Buffer.byteLength(JSON.stringify({items:ready,requestId:'00000000-0000-4000-8000-000000000000'}));if(size>2*1024*1024)throw Error(`Samlet boligvalg er ${size} byte og overskrider serverens grense på 2097152 byte. Ingen publisering sendt. Reduser valget eller tekstmengden.`);}
 const key=r=>JSON.stringify([r.code,r.id]);let stopped=false;
 for(const part of groups){if(stopped){for(const r of part)results.push({code:r.code,id:r.id,error:'Ikke sendt: tidligere transaksjon må kontrolleres.'});continue;}
  try{if(options.authorizePublication)for(const category of new Set(part.map(r=>r.category)))await options.authorizePublication(category);}catch(e){for(const r of part)results.push({code:r.code,id:r.id,error:e.message});stopped=true;continue;}
  const requestId=status.bulkApprovalReceipt===1?randomUUID():null;
  const confirm=reply=>{const expected=new Map(part.map(r=>[key(r),r])),seen=new Set();if(!reply||requestId&&reply.requestId!==requestId||!Array.isArray(reply.results)||reply.results.length!==part.length||status.unifiedPublication===1&&reply.results.some(r=>!r.error&&!r.alreadyApproved)&&reply.committed!==true)throw Error('Ubekreftet serverresultat.');for(const r of reply.results){const x=expected.get(key(r));if(!x||seen.has(key(r))||(!r.error&&r.category!==x.category))throw Error('Ubekreftet serverresultat.');seen.add(key(r));}return reply.results.map(r=>r.error?r:{...r,published:true});};
  try{const reply=await store.request('url-feed-approve-batch',{items:part,...(requestId?{requestId}:{})});results.push(...confirm(reply));}
  catch(e){if(e.httpStatus===423&&e.errorCode==='REGISTER_BUSY'&&e.mutationStarted===false){stopped=true;for(const r of part)results.push({code:r.code,id:r.id,error:'Serverregisteret er opptatt. Ingen publisering startet. Prøv igjen.',errorCode:'REGISTER_BUSY',commitUnknown:false});}else{let recovered=null;if(requestId){try{const receipt=await store.request('url-feed-approval-receipt',{requestId});recovered=confirm(receipt?.receipt);}catch{/* Missing/busy/invalid receipt is not proof of failure. Never replay a mutation. */}}
   if(recovered)results.push(...recovered);else{stopped=true;for(const r of part)results.push({code:r.code,id:r.id,error:'Publisering ikke bekreftet. Hent registeret før nytt forsøk. '+e.message,commitUnknown:true,...(requestId?{requestId}:{})});}}}

  if(options.persistProgress)try{await recordQueuePublicationResults(root,part,results.slice(-part.length));}catch{stopped=true;for(const r of results.slice(-part.length))r.refreshWarning='Serverresultatet er mottatt, men lokal behandlingslogg kunne ikke lagres.';}
  try{options.onProgress?.({completed:results.length,total:items.length,failed:results.filter(r=>r.error).length});}catch{/* UI progress must not change the server outcome */}
 }
 return results;
}
// Persist failures separately from review decisions. A changed feed does not authorize a retry of an old selection.
export async function recordQueuePublicationResults(root,items,results){const grouped=new Map(),byKey=new Map(results.map(r=>[JSON.stringify([r.code,r.id]),r]));for(const x of items){if(!codeOK(x.code))continue;if(!grouped.has(x.code))grouped.set(x.code,[]);grouped.get(x.code).push(x);}for(const [code,group] of grouped){const file=base+'/'+code+'.publication-errors.json',raw=await read(root,file),rows=new Map((raw?JSON.parse(raw):[]).map(r=>[r.id,r]));for(const x of group){const r=byKey.get(JSON.stringify([code,x.id]));if(!r)continue;if(r.error)rows.set(x.id,{id:x.id,sha256:x.sha256,at:new Date().toISOString(),error:String(r.error).replace(/https?:\/\/[^\s]+/gi,'[XML-kilde]').slice(0,1000),commitUnknown:!!r.commitUnknown,...(typeof r.requestId==='string'&&/^[a-f0-9-]{36}$/.test(r.requestId)?{requestId:r.requestId}:{})});else if(r.published)rows.delete(x.id);}await atomic(root,file,JSON.stringify([...rows.values()]));}}
export async function testServerFeedConnection(root,code,{crypt,store,origin}={}){requireFeedServer(store,origin);const s=(await registry(root)).find(x=>x.code===code);if(!s)throw Error('Ukjent XML-kilde.');const status=await store.request('url-feed-status');if(status.feedDiagnostics!==1)throw Error('Oppdater MAL-12 til v1.0.85 for serverdiagnostikk.');const c=await connection(s,crypt);return store.request('url-feed-diagnose',{code,expectedUrl:c.url});}

/** Server-mode review state is authoritative for confirmed decisions. Local-only legacy decisions stay pending until explicitly synchronized. */
export async function pullServerReviews(root,store,code,{snapshot}={}){
 if(!codeOK(code))throw Error('Ugyldig XML-kilde.');const reply=await store.request('url-feed-reviews',{code});
 if(!Array.isArray(reply.decisions)||reply.decisions.some(r=>typeof r.id!=='string'||!['linked','draft','rejected','cleared'].includes(r.status)||r.status==='linked'&&(!r.link||typeof r.link.source!=='string'||typeof r.link.id!=='string')))throw Error('Ugyldig serverbehandling.');
 const local=await reviews(root,code);const original=JSON.stringify([...local.values()]);const remote=new Map(reply.decisions.map(row=>[row.id,row]));
 if(snapshot){const v=await validateSnapshotAsync(snapshot),present=new Set(v.rows.map(r=>r.identity.externalId));for(const old of local.values()){if(remote.has(old.id)||!present.has(old.id))continue;const action=old.status==='linked'?'link':old.status==='rejected'?'reject':old.status==='draft'&&old.sha256===v.hash?'draft':null;if(!action)continue;const result=await store.request('url-feed-review',{code,id:old.id,sha256:v.hash,action,...(old.link?{source:old.link.source,existingId:old.link.id}:{}),...(action==='draft'?{description:old.description}:{})});if(!result.decision||result.decision.id!==old.id)throw Error('Ugyldig svar ved migrering av boligbehandling.');reply.decisions.push(result.decision);}}
 for(const row of reply.decisions){const old=local.get(row.id);if(old&&old.status!=='draft'&&old.status!=='cleared'&&row.status!=='cleared'&&(old.status!==row.status||JSON.stringify(old.link)!==JSON.stringify(row.link)))throw Error('Lokal og serverbasert behandling er i konflikt.');local.set(row.id,row);}
 const output=JSON.stringify([...local.values()]);if(output!==original){if(local.size&&original!=='[]')await atomic(root,base+'/backups/'+randomUUID()+'.reviews.json',original);await atomic(root,base+'/'+code+'.reviews.json',output);}return reply.decisions;
}
export async function reviewOnServer(root,store,input,options={}){
 await assertQueueSource(root,input.code);
 const previous=(await reviews(root,input.code)).get(input.id);if(input.action==='draft'&&input.description===undefined){const b=await read(root,base+'/'+input.code+'.xml');if(!b||hash(b)!==input.sha256)throw Error('Feed er endret.');const row=(await validateSnapshotAsync(b)).rows.find(r=>r.identity.externalId===input.id);input={...input,description:previous?.descriptionPolicy!=='supplier'&&previous?.description!==undefined?previous.description:row?.descriptions?.no??row?.descriptions?.en??''};}const result=await requestPropertyMutation(store,'url-feed-review',{...input,expectedReviewAt:previous?.at??null},r=>r.decision?.id===input.id&&r.decision.status===({link:'linked',draft:'draft',reject:'rejected'}[input.action]));try{await pullServerReviews(root,store,input.code);}catch{return {...result,refreshWarning:'Serverbeslutning mottatt, men kontroll av behandlingsregister feilet.'};}return result;
}

export async function hideServerMissing(root,store,input,{serverRecords,serverManifest,site}={},restore=false){
 await assertQueueSource(root,input.code);
 if(!serverRecords||!serverManifest)throw Error('Oppdatert serverregister kreves.');const s=(await registry(root)).find(x=>x.code===input.code);if(s?.mode!=='server')throw Error('Serverstyrt kilde kreves.');
 const b=await read(root,base+'/'+s.code+'.xml');if(!b||hash(b)!==input.sha256)throw Error('Feed er endret. Oppdater importkøen.');const row=(await identityRows(root,s,await validateSnapshotAsync(b),await identityCatalogue(root,serverRecords,site),await reviews(root,s.code))).find(r=>r.id===input.id&&r.changeType===(restore?'returned':'missing'));
 if(!row?.existing)throw Error('Ingen bekreftet manglende bolig.');return requestPropertyMutation(store,restore?'url-feed-restore-returned':'url-feed-hide-missing',{code:s.code,id:row.id,sha256:input.sha256,source:row.existing.source,existingId:row.existing.id,markingSha256:serverManifest[row.category+'/wset-listing-status.json']??null},r=>r.id===row.id&&(restore?(r.restored===true||r.available===true):(r.hidden===true||r.sold===true)));
}

/** Recompute the selected change against the current snapshot and current catalogue. */
export async function currentUrlChange(root,input,options,kind){
 await assertQueueSource(root,input.code);
 const s=(await registry(root)).find(x=>x.code===input.code);if(!s)throw Error('Ukjent XML-kilde.');
 const b=await read(root,base+'/'+s.code+'.xml');if(!b||hash(b)!==input.sha256)throw Error('Feed er endret. Oppdater importkøen.');
 const row=(await identityRows(root,s,await validateSnapshotAsync(b),await identityCatalogue(root,options.serverRecords,options.site),await reviews(root,s.code))).find(r=>r.id===input.id&&r.changeType===kind);
 if(!row?.existing)throw Error('Ingen bekreftet endring i kø.');if((kind==='changed'&&row.reviewEligible===false||kind==='price'&&row.autoPriceEligible===false)&&!row.publicationRestricted)throw Error('Leverandørdata er eldre enn godkjent data.');if(row.publicationRestricted)throw Error('Publiseringsrestriksjoner må avklares.');return row;
}
/** Reclassify once against a freshly verified catalogue, never trust UI rows. */
/** Independently compare confirmed supplier identities against the authoritative register. */
export function automaticPriceRows(source,snapshot,index,decisions){
 const rows=[];const owners=new Map();const nodes=new Map(snapshot.nodes.map(n=>[text(n,'id'),n]));
 for(const fresh of snapshot.rows){const id=fresh.identity.externalId,n=nodes.get(id),cat=category(n),decision=decisions.get(id);if(fresh.listing.saleOrRent!=='sale')continue;
  const direct=categories.map(c=>index.exact.get(JSON.stringify([sourceKey(source.code,c),id]))).filter(Boolean),linked=decision?.link&&index.exact.get(JSON.stringify([decision.link.source,decision.link.id]));
  const old=direct[0]||linked;if(!old||old.listing.saleOrRent!=='sale'||old.listing.publicationStatus==='archived')continue;const ownerKey=recordKey(old);owners.set(ownerKey,(owners.get(ownerKey)||0)+1);if(Number(fresh.listing.price)===Number(old.listing.price)&&fresh.listing.currency===old.listing.currency)continue;
  const row={code:source.code,id,reference:text(n,'ref'),sha256:snapshot.hash,mode:source.mode,matchKind:direct.length?'managed':'linked',existing:candidateSummary(old),listing:fresh.listing,price:text(n,'price'),priceBefore:old.listing.price,currency:fresh.listing.currency,currencyBefore:old.listing.currency};
  let reason=null;
  if(direct.length>1||direct.length&&linked&&recordKey(linked)!==recordKey(old)||/--wset-egne-boliger$/.test(old.identity.sourceCode))reason='Uavklart boligidentitet';
  else if(old.category!==cat||!matches(n,source))reason='Boligkategori eller kildeområde avviker';
  else if(fresh.publicationRestricted||old.publicationRestricted)reason='Publiseringsrestriksjon';
  else if(old.protectedFields?.some(f=>['price','currency'].includes(f)))reason='Manuell pris eller valuta er beskyttet';
  else if(row.currency!==row.currencyBefore)reason='Valuta er endret';
  else if(!Number.isSafeInteger(Number(row.price))||Number(row.price)<=0)reason='Ugyldig pris';
  else if(!priceSafe(fresh,old))reason='Leverandørdata er eldre eller feedformat er endret';
  rows.push({...row,reason});
 }
 // Multiple supplier IDs must not race for one published record.
 for(const r of rows)if(owners.get(JSON.stringify([r.existing.source,r.existing.id]))>1)r.reason='Flere leverandør-ID-er peker til samme bolig';
 return rows;
}
const priceBlock=r=>({reference:r.reference,id:r.id,oldPrice:r.priceBefore,newPrice:Number(r.price),currency:r.currency,reason:r.reason});
export function automaticPriceEligible(r){return r?.changeType==='price'&&r.autoPriceEligible===true&&r.reviewStatus!=='rejected'&&!r.draftChanged&&!r.publicationRestricted&&['managed','linked'].includes(r.matchKind)&&!!r.existing&&r.currency===r.currencyBefore&&Number.isSafeInteger(Number(r.price))&&Number(r.price)>0&&!r.existing.protectedFields?.some(f=>['price','currency'].includes(f));}
const priceErrorText=e=>String(e?.message||'Prisoppdatering feilet.').replace(/https?:\/\/[^\s]+/gi,'[adresse skjult]').slice(0,500);
const autoSource=s=>!!s&&s.enabled===true&&!s.refreshRequired&&!s.needsReconnect&&!s.fileSource&&s.mode!=='server'&&s.autoPrice===true;
// Retry only after a fresh authoritative read; completed snapshots are not polled forever.
const retryDelay=attempt=>Math.min(15*60000,60000*2**Math.min(4,Math.max(0,attempt-1)));
const priceDue=(s,now)=>{const a=s.priceReconciliation;return !a||a.sha256!==s.last?.sha256||a.version!==254||(a.error||a.pending>0)&&now>=Date.parse(a.nextAttemptAt||'1970-01-01');};
export async function pendingAutomaticPriceSources(root,now=Date.now()){const codes=[];for(const s of (await registry(root)).filter(s=>autoSource(s)&&s.last?.sha256&&priceDue(s,now)))try{await safeProjectPath(root,base+'/'+s.code+'.xml');codes.push(s.code);}catch(e){if(e.code!=='ENOENT')throw e;}return codes;}
const priceDetail=(r,at)=>({reference:r.reference,id:r.id,source:r.existing.source,existingId:r.existing.id,oldPrice:r.priceBefore,newPrice:Number(r.price),currency:r.currency,verifiedAt:at});
export async function reconcileAutomaticPrices(root,{getIdentity,publish,force=false,onlyCode,now=Date.now(),batchSize=1,budgetMs=180000,clock=Date.now,progress}={}){
 if(typeof getIdentity!=='function'||typeof publish!=='function')throw Error('Verifisert servertilgang kreves.');
 const results=[];let identity=null;const started=clock(),limit=Math.max(1,Math.min(50,Number.isSafeInteger(batchSize)?batchSize:1));
 const report=update=>{try{progress?.(update);}catch{}};
 for(const initial of (await registry(root)).filter(s=>autoSource(s)&&(!onlyCode||onlyCode===s.code))){
  const sources=await registry(root),s=sources.find(x=>x.code===initial.code);if(!autoSource(s))continue;
  if(!s.last?.sha256||!force&&!priceDue(s,now))continue;
  const at=new Date(now).toISOString();let pending=s.last.pricePending||0,error=null,details=[],unconfirmed=[],blocked=[];
  const validIdentity=()=>identity?.registerSource==='server'&&Array.isArray(identity.serverRecords);
  const verify=d=>identity.serverRecords.find(x=>x.identity.sourceCode===d.source&&x.identity.externalId===d.existingId&&x.listing.price===d.newPrice&&x.listing.currency===d.currency);
  try{
   const bytes=await read(root,base+'/'+s.code+'.xml');if(!bytes||hash(bytes)!==s.last.sha256)throw Error('Validert leverandørgrunnlag mangler eller er endret. Hent feed på nytt.');
   report({detail:"Henter og verifiserer serverregisteret"});identity=await getIdentity();if(!validIdentity())throw Error('Oppdatert serverregister kreves.');
   // Reconcile this validated supplier directly; never calculate the entire import queue.
   const snapshot=await validateSnapshotAsync(bytes),index=await identityCatalogue(root,identity.serverRecords,identity.site);
   const rows=automaticPriceRows(s,snapshot,index,await reviews(root,s.code)),eligible=rows.filter(r=>!r.reason);blocked=rows.filter(r=>r.reason).map(priceBlock);
   pending=rows.length;
   // A lost reply may already have committed. Verify previously attempted prices before writing again.
   for(const d of (s.priceReconciliation?.sha256===s.last.sha256?s.priceReconciliation.unconfirmed||[]:[])){
    const x=verify(d);if(x){if(d.badgeRequired&&!x.marking?.badges?.includes('reduced')){unconfirmed.push(d);error='Prisen er oppdatert, men merket Redusert pris kunne ikke bekreftes.';}else details.push({...d,verifiedAt:new Date().toISOString()});}
   }
   // One authoritative read per batch, not per listing. A fresh revision is
   // required after every attempted transaction, including lost replies.
   const total=eligible.length;let processed=0;
   // If a batch repeatedly fails, narrow subsequent attempts after a fresh
   // authoritative read. No immediate or blind replay of an uncertain write.
   const retries=s.priceReconciliation?.sha256===s.last.sha256&&s.priceReconciliation?.error?Math.min(6,s.priceReconciliation.attempt||0):0;
   const chunkSize=Math.max(1,Math.floor(limit/2**retries));
   for(let offset=0;offset<total;offset+=chunkSize){
    if(clock()-started>=budgetMs){error='Tidsbudsjett nådd før neste pristransaksjon. Nytt forsøk planlegges.';break;}
    const ids=new Set(eligible.slice(offset,offset+chunkSize).map(r=>r.id));
    const current=new Map(automaticPriceRows(s,snapshot,catalogueIndex(identity.serverRecords),await reviews(root,s.code)).filter(r=>ids.has(r.id)).map(r=>[r.id,r]));
    const batch=[];for(const id of ids){const row=current.get(id);if(!row){pending=Math.max(0,pending-1);continue;}if(row.reason){blocked.push(priceBlock(row));continue;}batch.push(row);}
    if(!batch.length){processed+=ids.size;continue;}
    const attempted=batch.map(row=>({row,d:{...priceDetail(row,at),badgeRequired:s.autoReducedBadge===true&&Number(row.price)<row.priceBefore}}));
    let publishError=null;report({detail:'Overfører samlet prisendring',total,completed:processed,reference:batch.length+' boliger'});
    try{await publish(batch,s,identity);}catch(e){publishError=priceErrorText(e);}
    report({detail:'Verifiserer priser etter transaksjon',total,completed:processed});
    try{identity=await getIdentity();if(!validIdentity())throw Error('Ny serverkontroll mangler.');
     for(const {row,d} of attempted){const x=verify(d);if(x){pending=Math.max(0,pending-1);if(d.badgeRequired&&!x.marking?.badges?.includes('reduced')){unconfirmed.push(d);error='Prisen er oppdatert, men merket Redusert pris kunne ikke bekreftes.';}else details.push({...d,verifiedAt:new Date().toISOString()});}else{unconfirmed.push(d);error=publishError||'Ny pris kunne ikke bekreftes i serverregisteret.';blocked.push({...priceBlock(row),reason:error});}}
    }catch(e){unconfirmed.push(...attempted.map(x=>x.d));error=publishError||priceErrorText(e);break;}
    processed+=ids.size;report({detail:'Prisbehandling kontrollert',total,completed:processed,failed:unconfirmed.length});
   }

  }catch(e){error=priceErrorText(e);unconfirmed=s.priceReconciliation?.sha256===s.last.sha256?s.priceReconciliation.unconfirmed||[]:[];}
  const count=details.length,current=await registry(root),saved=current.find(x=>x.code===s.code);
  if(saved&&saved.last?.sha256===s.last.sha256){
   const attempt=(error||pending>0)?(s.priceReconciliation?.sha256===s.last.sha256?(s.priceReconciliation.attempt||0):0)+1:0;
   saved.priceReconciliation={version:254,sha256:s.last.sha256,at,count,pending,blocked,...(error||pending>0?{...(error?{error}:{}),attempt,nextAttemptAt:new Date(now+(error?retryDelay(attempt):15*60000)).toISOString(),unconfirmed}:{})};
   saved.last={...saved.last,pricePending:pending,priceBlocked:blocked};if(error)saved.last.priceError=error;else delete saved.last.priceError;
   if(count||error||JSON.stringify(blocked)!==JSON.stringify(s.priceReconciliation?.blocked||[]))saved.history=[{at,kind:'automatic-price',priceChanges:count,priceUpdates:details,pricePending:pending,priceBlocked:blocked,...(error?{error}:{})},...(saved.history||[])].slice(0,30);
   await saveRegistry(root,current);
  }
  results.push({code:s.code,count,pending,priceBlocked:blocked,priceUpdates:details,...(error?{error}:{})});
 }return {results,identity};
}
export async function selectCurrentPriceChanges(root,items,options){
 if(!Array.isArray(options.serverRecords))throw Error('Oppdatert serverregister kreves.');
 const queue=await listImportQueue(root,{...options,viewSnapshot:true}),index=new Map(queue.rows.map(r=>[JSON.stringify([r.code,r.id]),r])),valid=[],errors=[];
 for(const x of items){const r=index.get(JSON.stringify([x.code,x.id]));if(!r||r.sha256!==x.sha256||r.mode==='server'||queueBulkAction(r)!=='price'||!r.existing)errors.push({code:x.code,id:x.id,error:'Prisendringen er endret eller må avklares.'});else valid.push(r);}
 return {valid,errors};
}
export async function acceptServerUrlPrice(root,store,input,options){
 if(!options.serverManifest||!options.serverRecords)throw Error('Oppdatert serverregister kreves.');
 const row=await currentUrlChange(root,input,options,'price');if(row.mode!=='server'||row.currency!==row.currencyBefore)throw Error('Kontroller driftsmodus og valuta.');
 const xmlSha256=options.serverManifest[row.existing.category+'/'+row.existing.filename];if(!xmlSha256)throw Error('Serverfil mangler.');
 return requestPropertyMutation(store,'url-feed-accept-price',{code:row.code,id:row.id,sha256:row.sha256,source:row.existing.source,existingId:row.existing.id,xmlSha256},r=>r.code===row.code&&r.id===row.id&&r.published===true);
}

const supplierFieldGroups={"type":["type","property_type"],"city":["town","city"],"province":["province","province"],"country":["country","country"],"locationDetail":["location_detail","location_detail"],"beds":["beds","beds"],"baths":["baths","baths"],"pool":["pool","has_pool"],"builtArea":["surface_area","built_area"],"plotArea":["surface_area","plot_area"],"location":["location","latitude","longitude"],"features":["features","features"],"images":["images","images"],"developmentRef":["development_ref","developmentRef"],"priceTo":["price_to","priceTo"],"partOwnership":["part_ownership","partOwnership"],"leasehold":["leasehold","leasehold"],"costa":["costa","costa"],"postalCode":["postal_code","postalCode"],"address":["address","address"],"locationDetail2":["location_detail_2","locationDetail2"],"bedsSingle":["beds_single","bedsSingle"],"bedsDouble":["beds_double","bedsDouble"],"toilets":["toilets_wc","toilets"],"floor":["floor","floor"],"numberOfFloors":["number_of_floors","numberOfFloors"],"orientation":["orientation","orientation"],"keyReady":["key_ready","keyReady"],"showHouse":["show_house","showHouse"],"offPlan":["off_plan","offPlan"],"deliveryDate":["delivery_date","deliveryDate"],"yearBuild":["year_build","yearBuild"],"monthsToDeliver":["months_to_deliver","monthsToDeliver"],"usableArea":["surface_area","usableArea"],"terraceArea":["surface_area","terraceArea"],"solariumArea":["surface_area","solariumArea"],"gardenArea":["surface_area","gardenArea"],"undergroundArea":["surface_area","undergroundArea"],"privatePool":["pools","privatePool"],"communalPool":["pools","communalPool"],"parkingSpaces":["parking","parkingSpaces"],"garageSpaces":["parking","garageSpaces"],"distanceToBeach":["distances","distanceToBeach"],"distanceToAirport":["distances","distanceToAirport"],"distanceToGolf":["distances","distanceToGolf"],"distanceToAmenities":["distances","distanceToAmenities"],"titles":["title","titles"],"structuredFeatures":["features","structuredFeatures"],"categories":["category","categories"],"views":["views","views"],"restrictions":["restrictions","restrictions"],"extraFeatures":["extra_features","extraFeatures"],"media":["media","media"],"energyRating":["energy_rating","energyRating"],"reference":["ref","reference"],"price":["price","price","currency"],"currency":["currency","price","currency"],"descriptions":["desc","descriptions"],"feedFormat":["wset_feed_format","feedFormat"],"prime":["prime","prime"],"priceFreq":["price_freq","offer_type"]};
const relatedTags={"wset_feed_restricted":["restrictions","wset_feed_format"],"address":["town","province","postal_code"],"town":["address"],"province":["address"],"postal_code":["address"],"location_detail":["location_detail_1"],"location_detail_1":["location_detail"],"pool":["pools"],"pools":["pool"],"surface_area":["terrace_m2","solarium_area_m2","usable_living_area_m2"],"terrace_m2":["surface_area"],"solarium_area_m2":["surface_area"],"usable_living_area_m2":["surface_area"],"distances":["distance_to_beach_m"],"distance_to_beach_m":["distances"],"features":["extra_features"],"extra_features":["features"],"price":["currency","price_to"],"currency":["price","price_to"],"price_to":["price","currency"]};
export const supplierTags=new Set(['wset_feed_restricted',...Object.values(supplierFieldGroups).map(v=>v[0]),...Object.values(relatedTags).flat()]);
export const groupFor=tag=>{const found=new Set([tag]);for(const k of found)for(const v of relatedTags[k]||[])found.add(v);return [...found];};
export const protectionFor=tag=>[...new Set([...Object.values(supplierFieldGroups).filter(v=>v[0]===tag).flatMap(v=>v.slice(1)),tag,...(tag==='address'?['city','province','postal_code','postalCode']:[]),...(['pool','pools'].includes(tag)?['has_pool']:[]),...(['location_detail','location_detail_1'].includes(tag)?['location_detail']:[]),...(['features','extra_features'].includes(tag)?['features','structuredFeatures']:[]),...(['title','desc'].includes(tag)?['descriptions','titles']:[])])];
const semanticNode=n=>n?JSON.stringify([n.name,Object.entries(n.attrs||{}).sort(([a],[b])=>a.localeCompare(b)),n.parts.join('').trim(),n.children.map(semanticNode)]):null;
// Compare the same sanitized XML that can actually be written; unknown supplier fields stay in the private snapshot.
function rawSupplierChanges(old,fresh){if(!old.sourceData||!fresh)return [];let clean;try{clean=publicNode(fresh);}catch{return [];}const previous=old.sourceData;return [...supplierTags].filter(tag=>tag!=='price_freq'&&!(tag==='currency'&&(text(previous,tag)||'EUR')===(text(clean,tag)||'EUR'))&&semanticNode(previous.children.find(n=>n.name===tag))!==semanticNode(clean.children.find(n=>n.name===tag))).map(tag=>({field:'xml:'+tag}));}
function reviewSupplierChanges(old,fresh,node){const normalized=propertyChanges(old,fresh),raw=rawSupplierChanges(old,node);if(!old.sourceData||fresh.publicationRestricted)return normalized;const changedTags=new Set(raw.map(c=>c.field.slice(4)));const relevant=normalized.filter(c=>['price','currency','restrictions','feedFormat'].includes(c.field)||supplierFieldGroups[c.field]&&groupFor(supplierFieldGroups[c.field][0]).some(t=>changedTags.has(t)));return [...relevant,...raw.filter(c=>!relevant.some(n=>supplierFieldGroups[n.field]?.[0]===c.field.slice(4)))];}
export function eligibleSupplierFields(row){const protectedFields=new Set(row.existing?.protectedFields||[]),wanted=new Set((row.changes||[]).map(c=>c.field));const primary=[...Object.entries(supplierFieldGroups).filter(([k])=>wanted.has(k)).map(([,v])=>v[0]),...[...wanted].filter(k=>k.startsWith('xml:')).map(k=>k.slice(4)).filter(k=>supplierTags.has(k))];const blocked=tag=>protectionFor(tag).some(f=>protectedFields.has(f))||tag==='desc'&&row.existing?.supplierDescriptionPolicy!=='supplier'||tag==='price_freq';return [...new Set(primary.flatMap(groupFor))].filter(tag=>!groupFor(tag).some(blocked));}

export function patchSupplierFields(bytes,existingId,fresh,fields){
 const xml=new TextDecoder('utf-8',{fatal:true}).decode(bytes);parsePropertyFeed(xml);const tree=parseTree(xml,{spans:true}),rows=tree.children.filter(n=>n.name==='property'&&text(n,'id')===existingId);if(rows.length!==1)throw Error('Boligidentiteten er ikke entydig.');const r=rows[0],allowed=supplierTags,edits=[],added=[];if(publicationRestricted(fresh)||text(fresh,'wset_feed_format')==='redsp-4'&&!fresh.children.some(n=>n.name==='restrictions')||text(fresh,'price_freq')!=='sale'||category(fresh)!==category(r)||olderThan(text(fresh,'date'),text(r,'date')))throw Error('Ugyldig leverandørendring eller publiseringsrestriksjon.');
 for(const tag of [...new Set(fields)]){if(!allowed.has(tag)||groupFor(tag).some(k=>!fields.includes(k))||tag==='price_freq'||tag==='desc'&&text(r,'wset_description_policy')!=='supplier')throw Error('Ugyldig eller beskyttet endringsfelt.');const old=r.children.filter(n=>n.name===tag),next=fresh.children.filter(n=>n.name===tag);if(old.length>1||next.length>1)throw Error('Tvetydig endringsfelt.');if(!next.length){if(old.length)edits.push([old[0].start,old[0].end,'']);continue;}const replacement=xmlNode(next[0]);if(old.length)edits.push([old[0].start,old[0].end,replacement]);else added.push(replacement);}
 const date=r.children.find(n=>n.name==='date'),freshDate=text(fresh,'date');if(date&&dateTime(freshDate)>dateTime(text(r,'date')))edits.push([date.start,date.end,xmlNode({name:'date',attrs:{},parts:[freshDate],children:[]})]);if(added.length)edits.push([r.closeStart,r.closeStart,added.join('')]);let out=xml;for(const [a,b,value] of edits.sort((a,b)=>b[0]-a[0]))out=out.slice(0,a)+value+out.slice(b);parsePropertyFeed(out);return Buffer.from(out);
}
export function patchSupplierRestriction(bytes,id){const xml=new TextDecoder('utf-8',{fatal:true}).decode(bytes);parsePropertyFeed(xml);const tree=parseTree(xml,{spans:true}),rows=tree.children.filter(n=>n.name==='property'&&text(n,'id')===id);if(rows.length!==1)throw Error('Boligidentiteten er ikke entydig.');const r=rows[0];if(text(r,'wset_feed_restricted')==='1')return bytes;const node=r.children.find(n=>n.name==='wset_feed_restricted'),marker='<wset_feed_restricted>1</wset_feed_restricted>',a=node?.start??r.closeStart,b=node?.end??r.closeStart;const out=Buffer.from(xml.slice(0,a)+marker+xml.slice(b));parsePropertyFeed(out.toString('utf8'));return out;}
export async function acceptUrlChanges(root,input,options,store){const row=await currentUrlChange(root,input,options,'changed'),fields=eligibleSupplierFields(row);if(!fields.length)throw Error('Ingen ubeskyttede faktafelt kan oppdateres.');const relative=row.existing.category+'/'+row.existing.filename;
 if(row.mode==='server'){const xmlSha256=options.serverManifest?.[relative];if(!xmlSha256||!store)throw Error('Servertilkobling kreves.');if((await store.request('url-feed-status')).universalChanges!==2)throw Error('Oppdater eiendomsmotoren til MAL-12 v1.0.74 før utvidede endringer godkjennes på server.');return requestPropertyMutation(store,'url-feed-accept-changes',{code:row.code,id:row.id,sha256:row.sha256,source:row.existing.source,existingId:row.existing.id,xmlSha256,fields},r=>r.code===row.code&&r.id===row.id&&r.published===true);}
 const workingRoot=options.workingRoot||root,path='project/property-feeds/'+relative,bytes=await read(workingRoot,path);if(!bytes||options.serverManifest&&options.serverManifest[relative]!==hash(bytes))throw Error('Arbeidsfilen avviker fra serveren.');const snap=await read(root,base+'/'+row.code+'.xml');if(!snap||hash(snap)!==row.sha256)throw Error('Feed er endret.');const fresh=(await validateSnapshotAsync(snap)).nodes.find(n=>text(n,'id')===row.id),next=patchSupplierFields(bytes,row.existing.id,publicNode(fresh),fields);if(next.equals(bytes))return {changed:false};return {changed:await writePriceWorkingCopy(workingRoot,{path,bytes,next}),staged:true};
}

/** One verified selection and one server commit per provider/action group. */
export async function acceptServerUrlChangeBatch(root,store,items,options,action){
 if(!['price','changes'].includes(action)||!Array.isArray(items)||!items.length||items.length>200||!options.serverManifest||!Array.isArray(options.serverRecords))throw Error('Ugyldig samlet boligoppdatering.');
 const code=items[0].code,status=await store.request('url-feed-status');if(status.bulkChanges!==1)throw Error('Oppdater MAL-12 til STEP5 RC4 før samlet boligoppdatering.');
 const index=new Map((await listImportQueue(root,{...options,viewSnapshot:true})).rows.map(r=>[JSON.stringify([r.code,r.id]),r])),ready=[],categories=new Set(),seen=new Set();
 for(const x of items){const r=index.get(JSON.stringify([x.code,x.id]));if(x.code!==code||seen.has(x.id)||!r||r.mode!=='server'||r.sha256!==x.sha256||queueBulkAction(r)!==action||!r.existing)throw Error('Boligvalget er endret. Oppdater importkøen.');seen.add(x.id);
  const xmlSha256=options.serverManifest[r.existing.category+'/'+r.existing.filename];if(!xmlSha256)throw Error('Serverfil mangler.');categories.add(r.existing.category);
  ready.push({code:r.code,id:r.id,sha256:r.sha256,source:r.existing.source,existingId:r.existing.id,xmlSha256,...(action==='changes'?{fields:eligibleSupplierFields(r)}:{})});
 }
 if(Buffer.byteLength(JSON.stringify({code,items:ready}))>2*1024*1024)throw Error('Valget overskrider serverens forespørselsgrense. Del opp valget.');
 if(options.authorizePublication)for(const category of categories)await options.authorizePublication(category);
 const reply=await requestPropertyMutation(store,action==='price'?'url-feed-accept-price-batch':'url-feed-accept-changes-batch',{code,items:ready},reply=>{const expected=new Set(ready.map(r=>r.id));return reply.committed===true&&Array.isArray(reply.results)&&reply.results.length===ready.length&&reply.results.every(r=>r&&r.code===code&&r.published===true&&expected.delete(r.id));});
 return reply.results;
}

/** Selection is derived from the current queue, never from a renderer-supplied action. */
export function queueBulkAction(row){
 if(row?.reviewStatus==='rejected')return 'restore-rejected';
 if(!row||row.publicationRestricted||row.draftChanged||(row.changeType==='price'&&row.autoPriceEligible===false||row.changeType==='changed'&&row.reviewEligible===false))return null;
 if(row.changeType==='new'&&!row.possibleDuplicate)return 'new';
 if(row.changeType==='price'&&row.currency===row.currencyBefore&&!row.existing?.protectedFields?.some(f=>['price','currency'].includes(f)))return 'price';
 if(row.changeType==='changed'&&eligibleSupplierFields(row).length)return 'changes';
 if(row.changeType==='link'&&row.existing)return 'link';
 if(row.changeType==='missing')return 'hide-missing';
 if(row.changeType==='returned')return 'restore-returned';
 return null;
}
export async function restoreRejectedUrlProperty(root,input,options){
 const row=(await listImportQueue(root,{...options,status:'rejected',selectionOnly:true,selectionScope:'all'})).rows.find(r=>r.code===input.code&&r.id===input.id&&r.sha256===input.sha256);
 if(!row||row.mode==='server')throw Error('Avvist bolig må gjenopprettes i riktig kilde.');
 const decisions=await reviews(root,row.code);if(decisions.get(row.id)?.status!=='rejected')throw Error('Importbeslutningen er endret.');decisions.delete(row.id);await atomic(root,base+'/'+row.code+'.reviews.json',JSON.stringify([...decisions.values()]));return {id:row.id,restored:true};
}

/** File snapshots use the same private supplier queue; never write a public XML file. */
export async function stageSupplierFile(root,source,{category='New',validateXsd,sourceCode=null}={}){
 if(!categories.includes(category))throw Error('Ugyldig kategori.');
 const fd=await open(source,'r');let bytes;try{const st=await fd.stat();if(!st.isFile()||st.size<10||st.size>max)throw Error('Ugyldig XML-størrelse.');bytes=await fd.readFile();const after=await fd.stat();if(bytes.length!==st.size||st.mtimeMs!==after.mtimeMs||st.ctimeMs!==after.ctimeMs)throw Error('Filen ble endret under lesing.');}finally{await fd.close();}
 const v=await validateSnapshotAsync(bytes);if(validateXsd)await validateXsd(bytes);
 if(!v.nodes.some(n=>category=== (text(n,'new_build')==='1'?'New':'Existing')&&text(n,'price_freq')==='sale'))throw Error('Ingen salgsboliger i valgt kategori.');
 const rows=await registry(root),key=hash('file:'+category+':'+resolve(source)),code=sourceCode||'url-'+key.slice(0,24),old=rows.find(x=>x.code===code);if(!codeOK(code)||old&&old.fileSource!==true)throw Error('Kildeidentiteten er i bruk.');
 const prior=await read(root,base+'/'+code+'.xml');if(prior)assertSnapshotContinuity((await validateSnapshotAsync(prior)).rows.length,v.rows.length);
 const now=new Date().toISOString(),last={at:now,count:v.rows.length,sha256:v.hash,format:v.format};
 const next={...old,code,name:old?.name||basename(source).slice(0,160),category,mode:'manual',enabled:false,fileSource:true,providerOrigin:'custom',urlHash:key,autoPrice:false,intervalMinutes:1440,last,history:[last,...(old?.history||[])].slice(0,30)};
 if(prior&&!prior.equals(bytes))await atomic(root,base+'/backups/'+randomUUID()+'.xml',prior);
 await atomic(root,base+'/'+code+'.xml',bytes);try{await saveRegistry(root,old?rows.map(x=>x.code===code?next:x):[...rows,next]);}catch(e){if(prior)await atomic(root,base+'/'+code+'.xml',prior);throw e;}
 return {code,count:v.rows.length,originalFilename:basename(source),staged:true};
}
/** Explicitly migrate an unregistered legacy file. Verify actual server inventory first. */
export async function migrateLegacyNewFile(root,filename,data,options={}){
 if(typeof filename!=='string'||!/^([a-zA-Z][a-zA-Z0-9_-]{0,49})\.xml$/i.test(filename)||filename.toLowerCase()==='wset-egne-boliger.xml'||/^url-[a-f0-9]{24}\.xml$/i.test(filename))throw Error('Velg gammel nybyggfil.');
 if(!data||!Array.isArray(data.files)||!data.manifest||data.files.some(f=>f.category==='New'&&f.filename.toLowerCase()===filename.toLowerCase()))throw Error('Kilden finnes på serveren eller er ikke verifisert.');
 const rel='project/property-feeds/New/'+filename,source=await safeProjectPath(root,rel),bytes=await readSafeProjectFile(root,rel,{maxBytes:max});
 const records=parsePropertyFeed(bytes.toString('utf8')).rows;
 if(records.some(r=>data.records.some(s=>s.identity.externalId===r.identity.externalId||s.identity.reference===r.identity.reference)))throw Error('Mulig eksisterende bolig på serveren. Avklar identitet først.');
 const backup='project/backups/property-feeds/legacy-new-'+randomUUID()+'.xml';await atomic(root,backup,bytes);
 const result=await stageSupplierFile(root,source,{...options,category:'New',sourceCode:'url-'+hash('legacy-new:'+filename).slice(0,24)});
 if(!(await readSafeProjectFile(root,rel,{maxBytes:max})).equals(bytes))throw Error('Lokal kilde endret. Original beholdes.');
 await rm(source);return {...result,backup};
}

async function queueLocalDecisions(root,code){if(!codeOK(code))throw Error('Ugyldig XML-kilde.');const b=await read(root,base+'/'+code+'.queue-work.json');if(!b)return new Map();const arr=JSON.parse(b);if(!Array.isArray(arr))throw Error('Ugyldig lokal købehandling.');return new Map(arr.map(x=>[x.id,x]));}
async function saveQueueLocalDecisions(root,code,rows){const bytes=JSON.stringify([...rows.values()]);if(Buffer.byteLength(bytes)>max)throw Error('Køregisteret er fullt.');await atomic(root,base+'/'+code+'.queue-work.json',bytes);}
// One immutable queue view and one atomic decision write per supplier per operation.
// Project mutation gate serializes callers; no public XML or server writes here.
export async function stageQueueApprovals(root,items,options={}){
 if(!Array.isArray(items)||!items.length)throw Error('Velg boliger først.');
 assertUniquePropertySelection(items);
 const sources=new Map((await registry(root)).map(s=>[s.code,s]));
 const current=new Map((await listImportQueue(root,{...options,viewSnapshot:true,selectionOnly:false})).rows.map(r=>[JSON.stringify([r.code,r.id]),r]));
 const results=new Map(),groups=new Map(),key=x=>JSON.stringify([x.code,x.id]);
 for(const x of items){try{requireQueueSource(sources.get(x.code));const row=current.get(key(x)),action=queueBulkAction(row);if(!row||row.sha256!==x.sha256||x.changeType&&row.changeType!==x.changeType||x.category&&row.category!==x.category||!action||row.reviewStatus==='rejected'||action==='restore-rejected')throw Error('Boligen er endret eller må avklares enkeltvis.');if(x.description!==undefined&&(typeof x.description!=='string'||x.description.length>30000))throw Error('Ugyldig beskrivelse.');if(!groups.has(x.code))groups.set(x.code,[]);groups.get(x.code).push({x,row,action});}catch(e){results.set(key(x),{code:x.code,id:x.id,error:e.message});}}
 for(const [code,group] of groups){try{await options.beforeWrite?.();const entries=await queueLocalDecisions(root,code),at=new Date().toISOString();for(const {x,row,action} of group)entries.set(row.id,{id:row.id,status:'approved',sha256:row.sha256,action,...(x.description!==undefined?{description:x.description}:{}),at});await options.beforeWrite?.();await saveQueueLocalDecisions(root,code,entries);for(const {x} of group)results.set(key(x),{id:x.id,code,approved:true,published:false,staged:true});}catch(e){for(const {x} of group)results.set(key(x),{id:x.id,code,error:e.message});}}
 return items.map(x=>results.get(key(x)));
}
export async function stageQueueApproval(root,input,options={}){
 const [result]=await stageQueueApprovals(root,[input],options);if(result.error)throw Error(result.error);return result;
}
export async function dismissQueueItem(root,input,options={},store=null){
 await assertQueueSource(root,input.code);
 const s=(await registry(root)).find(x=>x.code===input.code);if(!s)throw Error('Ukjent XML-kilde.');const b=await read(root,base+'/'+s.code+'.xml');if(!b||hash(b)!==input.sha256)throw Error('Feed er endret. Last importkøen på nytt.');
 const snapshot=await validateSnapshotAsync(b),row=(await identityRows(root,s,snapshot,await identityCatalogue(root,options.serverRecords,options.site),await reviews(root,s.code))).find(r=>r.id===input.id);
 if(!row||row.reviewStatus==='rejected'||!['new','link','duplicate'].includes(row.changeType))throw Error('Bare upubliserte køoppføringer kan slettes.');
 const decisions=await reviews(root,s.code),previous=decisions.get(row.id);
 if(previous?.status==='draft'){if(s.mode==='server'){if(!store)throw Error('Koble til serveren først.');await clearServerQueueReview(root,store,input,'delete-draft');}else{decisions.delete(row.id);await atomic(root,base+'/'+s.code+'.reviews.json',JSON.stringify([...decisions.values()]));}}
 const entries=await queueLocalDecisions(root,s.code);entries.set(row.id,{id:row.id,status:'dismissed',sha256:row.sha256,fetchedAt:s.last?.at??null});await saveQueueLocalDecisions(root,s.code,entries);return {id:row.id,deleted:true};
}
export async function clearServerQueueReview(root,store,input,action){
 await assertQueueSource(root,input.code);
 const previous=(await reviews(root,input.code)).get(input.id);if(previous?.status!==(action==='restore-rejected'?'rejected':'draft'))throw Error('Købehandlingen er endret.');
 const result=await requestPropertyMutation(store,'url-feed-review',{...input,action,expectedReviewAt:previous.at},r=>r.decision?.id===input.id&&r.decision.status==='cleared');
 const outcome={id:input.id,restored:action==='restore-rejected',deleted:action==='delete-draft'};try{const rows=await reviews(root,input.code);rows.set(input.id,result.decision);await atomic(root,base+'/'+input.code+'.reviews.json',JSON.stringify([...rows.values()]));}catch{outcome.refreshWarning='Serverbeslutning mottatt, men lokal behandlingslogg kunne ikke lagres.';}return outcome;
}

export async function approvedQueueDescription(root,input,cache=null){let decisions=cache?.get(input.code);if(!decisions){decisions=queueLocalDecisions(root,input.code);cache?.set(input.code,decisions);}const row=(await decisions).get(input.id);return row?.status==='approved'&&row.sha256===input.sha256?row.description:undefined;}

/** Explicit local cleanup only; never modifies the server or staged supplier files. */
export async function deleteLegacyNewFile(root,filename){
 if(typeof filename!=='string'||!/^([a-zA-Z][a-zA-Z0-9_-]{0,49})\.xml$/i.test(filename)||filename.toLowerCase()==='wset-egne-boliger.xml'||/^url-[a-f0-9]{24}\.xml$/i.test(filename))throw Error('Velg gammel nybyggfil.');
 const rel='project/property-feeds/New/'+filename,source=await safeProjectPath(root,rel),bytes=await readSafeProjectFile(root,rel,{maxBytes:max});
 const backup='project/backups/property-feeds/legacy-new-'+randomUUID()+'.xml';await atomic(root,backup,bytes);
 if(!(await readSafeProjectFile(root,rel,{maxBytes:max})).equals(bytes))throw Error('Lokal kilde endret. Original beholdes.');
 await rm(source);return {deleted:true,backup};
}
