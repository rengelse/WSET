import {assertPropertyPublicationRuntime} from './import-storage-runtime.mjs';
import propertyFieldLabels from '../engines/cbpm-astro-v1/lib/assistant-field-labels.json' with {type:'json'};
/** Trusted publication adapter for audited Core renderer profiles.
 * Never run PHP or scripts from the imported module. No HTML scraping as knowledge:
 * final rendered main text is used solely to verify explicitly structured claims.
 */
import {activePages,activeLocales,routeFor,publishedContent} from '../engines/cbpm-astro-v1/lib/site-project.mjs';
import {enabledPropertyModules,moduleRoute,propertyPageEnabled} from '../engines/cbpm-astro-v1/lib/property-modules.mjs';
import {publicIdentity} from '../engines/cbpm-astro-v1/lib/assistant-identity.mjs';
import {assertUniversalRenderer,resolveIndustry,requestedCapabilities,ESTATE_CAPS} from './assistant-industry.mjs';
export const RUNTIME_PATH='app/assistant/snapshot/universal-runtime.json';
export const STATUS_PATH='app/assistant/status.php';
import {assertAssistantLocales} from './locale-contract.mjs';
const insist=(ok,msg)=>{if(!ok)throw Error('Smart Assistant: '+msg);};
const plain=v=>typeof v==='string'?v.replace(/\s+/g,' ').trim():'';
const tr=(v,l)=>typeof v==='string'?v:typeof v?.[l]==='string'?v[l]:'';
const safe=r=>r&&typeof r==='object'&&['published','active','enabled','visible','isVisible','isActive'].every(k=>![false,0,'0','false'].includes(r[k]))&&['sample','demo','isSample','isDemo','is_sample','is_demo','draft'].every(k=>![true,1,'1','true'].includes(r[k]))&&!['draft','hidden','unpublished','sample','demo','inactive'].includes(String(r.status??'').toLowerCase())&&(r.publication_status??'published')==='published';
const routeSafe=url=>typeof url==='string'&&url.length<=300&&/^\/(?!\/)[A-Za-z0-9_./-]*$/.test(url)&&!url.slice(1).includes('//')&&!/(?:^|\/)\.{1,2}(?:\/|$)/.test(url);
const decode=s=>s.replace(/&(?:#(\d+)|#x([0-9a-f]+)|([a-z]+));/gi,(raw,n,h,e)=>{if(n||h){const cp=n?Number(n):parseInt(h,16);return cp>0&&cp<=0x10ffff?String.fromCodePoint(cp):raw;}return ({amp:'&',quot:'"',apos:"'",lt:'<',gt:'>',nbsp:' '})[e.toLowerCase()]??raw;});
function mainText(buf){const html=buf?.toString('utf8')||'',main=html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1]||'';return plain(decode(main.replace(/<(script|style|svg|noscript|template)\b[^>]*>[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]*>/g,' ')));}
const present=(text,v)=>!!v&&text.includes(v);
const clean=(v,max,required=false)=>typeof v==='string'&&Buffer.byteLength(v,'utf8')<=max&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(v)&&(!required||!!v.trim());
const has=(map,name)=>!!map.get(name)?.length;
function resolveAvatar(identity,files,locales){if(!identity)return null;const result=structuredClone(identity);for(const k of ['welcome','subtitle','shortcuts'])if(result[k])result[k]=Object.fromEntries(Object.entries(result[k]).filter(([l])=>locales.includes(l)));if(result.avatar){const original=result.avatar.slice(1),organized='assets/images/'+original.slice('assets/'.length);const path=has(files,organized)?organized:has(files,original)?original:null;insist(path,'avatar mangler i offentlig eksport.');result.avatar='/'+path;}
 const text=(v,n,required=false)=>clean(v,n,required)&&!/[<>\x00-\x1f\x7f]/.test(v);
 for(const [k,n] of [['name',70]])if(result[k]!==undefined)insist(text(result[k],n),'ugyldig '+k);
 for(const [k,n] of [['subtitle',100],['welcome',500]])for(const v of Object.values(result[k]||{}))insist(text(v,n),'ugyldig '+k);
 for(const rows of Object.values(result.shortcuts||{}))for(const r of rows)insist(text(r.label,80,true)&&text(r.message,200,true),'ugyldig hurtigvalg.');
 return result;
}
function buildRecords(site,files,locales){const records=[],seen=new Set();const pages=activePages(site).filter(safe),data=publishedContent(site,{includeDemoTeam:false});
 function add(id,kind,locale,title,text,url){if(!title)return;insist(/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(id)&&clean(title,300,true)&&clean(text,12000)&&routeSafe(url),'ugyldig kunnskap: '+id);const key=locale+'/'+id;insist(!seen.has(key),'duplikat i kunnskap: '+key);seen.add(key);records.push({id,kind,locale,published:true,title,text,url});}
 for(const l of locales)for(const page of pages){const url=routeFor(l,page.id,site);insist(routeSafe(url)&&has(files,url.slice(1)+'index.html'),'mangler publisert rute '+url);const text=mainText(files.get(url.slice(1)+'index.html'));const title=plain(tr(page.title,l));if(!title)continue;
  const parts=[];for(const s of (page.sections||[]).filter(safe))for(const k of ['title','text','kicker']){const v=plain(tr(s[k],l));if(present(text,v))parts.push(v);}const desc=plain(tr(page.seoDescription,l));if(present(text,desc))parts.push(desc);
  if(page.id==='contact'){for(const k of ['displayName','phone','email','area']){const v=plain(site.brand?.[k]);if(present(text,v))parts.push(v);}add('contact','contact',l,title,[...new Set(parts)].join('\n'),url);}
  else add('page-'+page.id,'page',l,title,[...new Set(parts)].join('\n'),url);
  // Only known renderer sections that actually show the rows; reject sample content and hidden categories.
  const sections=(page.sections||[]).filter(safe);
  const services=sections.some(s=>s.type==='template'&&((s.source==='services'&&s.slot==='listing')||(s.source==='home'&&s.slot==='services')));
  const staff=sections.some(s=>s.type==='template'&&['about','home'].includes(s.source)&&s.slot==='team');
  // Prefer the canonical service/about page when its list is active; otherwise a verified home section.
  const canonical=(id,source,slot)=>pages.some(p=>p.id===id&&(p.sections||[]).some(s=>safe(s)&&s.type==='template'&&s.source===source&&s.slot===slot));
  if(services&&(page.id==='services'||!canonical('services','services','listing')))for(const row of data.services.filter(safe)){const category=data.categories.find(c=>c.id===row.type);if(!safe(category))continue;const name=plain(tr(row.title,l)),body=plain(tr(row.desc,l));if(!present(text,name))continue;const detail=[body,...(row.items||[]).map(x=>plain(tr(x,l)))].filter(v=>present(text,v));add('service-'+row.id,'service',l,name,detail.join('\n'),url);}
  if(staff&&(page.id==='about'||!canonical('about','about','team')))for(const row of data.team.filter(safe)){const name=plain(row.name);if(!present(text,name))continue;const role=plain(tr(row.role,l));add('person-'+row.id,'person',l,name,present(text,role)?role:'',url);}
 }
 insist(records.length<=10000,'for mange kunnskapsoppføringer.');return records;
}
export function buildUniversalPublication({site,template,projectId,files,privateFiles,propertyRuntime=null}){
 const profile=resolveIndustry(site,template);insist(profile,'universell profil er ikke valgt.');assertUniversalRenderer(template);
 insist(typeof projectId==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(projectId),'mangler stabil prosjekt-ID.');const id='project-'+projectId.toLowerCase();
 const locales=assertAssistantLocales(activeLocales(site).map(l=>l.code),site.defaultLanguage);
 const actual=JSON.parse(privateFiles.get('app/assistant/snapshot/active-locales.json')?.toString('utf8')||'null');insist(JSON.stringify(actual)===JSON.stringify(locales),'språk i servereksport avviker.');
 const required=['entry-api.php','status.php','src/UniversalRuntimeDispatcher.php','src/UniversalExportContract.php'];insist(required.every(p=>has(privateFiles,'app/assistant/'+p))&&['api/assistant/api.php','api/assistant/session.php','assets/js/smart-assistant.js','assets/js/smart-assistant-live.js','assets/css/smart-assistant.css'].every(p=>has(files,p)),'universelle runtime-filer mangler.');
 const records=buildRecords(site,files,locales),caps=new Set(['conversation']);const kinds={page:'website.pages',service:'website.services',person:'website.staff',faq:'website.faq',contact:'website.contact'};for(const r of records){caps.add(kinds[r.kind]);caps.add('navigation');}
 if(profile.adapter==='real-estate'&&propertyPageEnabled(site)&&enabledPropertyModules(site).length){
  assertPropertyPublicationRuntime(files,privateFiles,{propertyRuntime});
  // Existing verifyPropertyPublication checks configured module visibility and all locale routes before this step.
  insist(['api/property/json-catalogue.php','api/property/listing.php','api/property/image.php','api/property/media-url.php'].every(p=>has(files,p))&&locales.every(l=>has(files,l+'/eiendommer/index.php')&&has(files,l+'/eiendommer/bolig.php')&&enabledPropertyModules(site).every(m=>has(files,moduleRoute(l,m.id).slice(1)+'index.php'))),'eiendomskatalogen mangler publiserte ruter.');
  for(const c of ESTATE_CAPS)if(c!=='catalogue.map'&&c!=='catalogue.enquiry')caps.add(c);
  if(['api/property/property-map-data.php','assets/js/property-map.js','assets/js/maplibre-gl.js','assets/css/maplibre-gl.css'].every(p=>has(files,p)))caps.add('catalogue.map');
  if(records.some(r=>r.kind==='contact')&&has(files,'api/property-enquiry-preview.php')&&has(files,'api/property-enquiry.php'))caps.add('catalogue.enquiry');
 }
 const capabilities=requestedCapabilities(site,profile.adapter),publishedCapabilities=capabilities.filter(c=>caps.has(c));const project={schema:'wset-assistant-project-v1',projectId:id,...profile,enabled:true,locales,defaultLocale:site.defaultLanguage,capabilities};
 const knowledge={schema:'wset-assistant-knowledge-v1',projectId:id,records};const runtime={schema:'wset-assistant-runtime-v1',project,publishedCapabilities,knowledge};
 if(profile.adapter==='real-estate'&&publishedCapabilities.includes('catalogue.search'))runtime.fieldLabels=Object.fromEntries(locales.map(l=>[l,propertyFieldLabels[l]]));
 const bytes=Buffer.from(JSON.stringify(runtime));insist(bytes.length<=8388608,'runtime overstiger 8 MiB.');
 const identity=resolveAvatar(publicIdentity(site),files,locales);const publicConfigPatch={defaultLocale:project.defaultLocale,universalPresentation:{schema:'wset-assistant-presentation-v1',adapter:profile.adapter,capabilities:publishedCapabilities},...(identity?{identity}:{})};
 // Only patch the exact generated status format, never execute imported PHP.
 const old=privateFiles.get(STATUS_PATH).toString('utf8');const m=old.match(/return\s+\['ready'=>true,'locales'=>json_decode\('([^']*)',true,512,JSON_THROW_ON_ERROR\)\];\s*$/);insist(m&&JSON.stringify(JSON.parse(m[1]))===JSON.stringify(locales),'ukjent eller ugyldig serverstatus.');const status=Buffer.from(old.replace(m[0],m[0].replace(')];',"),'universal_runtime_required'=>true];")));
 insist(status.toString().includes("'universal_runtime_required'=>true"),'serverstatus ble ikke oppdatert.');
 return {runtime,bytes,status,publicConfigPatch,unavailableCapabilities:capabilities.filter(c=>!publishedCapabilities.includes(c))};
}
