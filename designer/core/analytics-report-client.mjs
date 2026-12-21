import {validateReportExtensions} from './analytics-report-v2.mjs';
/** Trusted host calls this read-only client; token stays in host-managed secret storage. */
const MAX_BYTES=16*1024*1024;
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
function validateRange(from,to){if(!day(from)||!day(to)||from>to||(Date.parse(to)-Date.parse(from))/86400000>92)throw Error('Invalid report range');}
const types=new Set(['page_view','visit_start']);
const estateTypes=new Set(['property_view','property_search','property_search_empty']);
const bands=new Set(['lt200k','200k_300k','300k_500k','500k_750k','750k_1m','gte1m']);
const rooms=new Set(['1','2','3','4','5plus']);
const label=v=>typeof v==='string'&&Buffer.byteLength(v)<=70&&/^[\p{L}\p{M}\p{N} .’'\-]+$/u.test(v)&&v.trim()===v&&!/ {2}/.test(v);
function decode(v){if(!/^[A-Za-z0-9_-]+$/.test(v)||v.length>160)throw Error('Invalid analytics label');const b=Buffer.from(v,'base64url');if(b.toString('base64url')!==v)throw Error('Invalid analytics label');return new TextDecoder('utf-8',{fatal:true}).decode(b);}
export function dimensionLabel(d,v){if(d==='property_type'){const t=decode(v);if(!label(t))throw Error('Invalid property type');return t;}if(d==='area'){const a=JSON.parse(decode(v));if(!Array.isArray(a)||a.length!==2||!a.every(x=>x===''||label(x))||!a.some(Boolean)||Buffer.from(JSON.stringify(a)).toString('base64url')!==v)throw Error('Invalid area');return a.filter(Boolean).reverse().join(', ');}return v;}
function estateDimension(r){const d=r.dimension,v=r.value;if(d==='total')return v==='all';if(d==='area'||d==='property_type'){try{dimensionLabel(d,v);return true;}catch{return false;}}if(d==='market')return (r.metric==='property_view'?['new','resale']:['new','resale','all']).includes(v);if(r.metric==='property_view')return d==='property'?/^[1-9]\d{0,15}$/.test(v):d==='price'&&bands.has(v);if(d==='result')return r.metric==='property_search_empty'?v==='zero':['zero','nonzero'].includes(v);if(d==='min_price'||d==='max_price')return bands.has(v);if(d==='beds'||d==='baths')return rooms.has(v);return ['pool','parking','sea_view','garden','keyword'].includes(d)&&v==='yes';}
const enumValues={source:new Set(['direct','search','social','internal','other']),device:new Set(['desktop','mobile','tablet','unknown'])};
function validDimension(row){
 if(row.dimension==='total')return row.value==='all';
 if(row.dimension==='page')return /^[a-zA-Z0-9_-]{1,80}$/.test(row.value);
 if(row.dimension==='language')return /^(?:[a-z]{2}|und)$/.test(row.value);
 return row.metric==='visit_start'&&Object.hasOwn(enumValues,row.dimension)&&enumValues[row.dimension].has(row.value);
}
const assistantTypes=new Set(['assistant_turn','assistant_conversation','assistant_gap','assistant_recommendation','assistant_preference','assistant_input_tokens','assistant_output_tokens','assistant_cost_micros','assistant_usage_samples']);
const topics=new Set(['recommendation','comparison','property_detail','property_search','contact','map','services','staff','advice','clarification','website_knowledge','catalogue','other']);
function assistantDimension(r){
 const {metric,dimension:d,value:v}=r;
 if(metric==='assistant_cost_micros')return d==='currency'&&['USD','EUR'].includes(v);
 if(metric==='assistant_usage_samples')return d==='kind'&&['inputTokens','outputTokens','cost_USD','cost_EUR'].includes(v);
 if(d==='total')return v==='all';
 if(metric==='assistant_turn')return d==='topic'?topics.has(v):d==='outcome'?['answered','clarification','knowledge_gap','error','unknown'].includes(v):d==='language'?/^(?:[a-z]{2}|und)$/.test(v):d==='latency'&&['lt250','250_999','1000_2999','3000_9999','gte10000'].includes(v);
 if(metric==='assistant_gap')return d==='topic'&&topics.has(v);
 if(metric==='assistant_recommendation')return d==='property'&&/^[1-9]\d{0,15}$/.test(v);
 if(metric==='assistant_preference')return ['min_price','max_price'].includes(d)?bands.has(v):['beds','baths'].includes(d)?rooms.has(v):d==='market'?['new','resale','all'].includes(v):['pool','parking','sea_view','garden'].includes(d)&&v==='yes';
 return false;
}
export function validateReport(report,{siteId,from,to,scope='traffic'}){
 if(!['traffic','real_estate','smart_assistant','conversion','furniture'].includes(scope))throw Error('Invalid analytics scope');
 validateRange(from,to);
 if(!report||(scope!=='traffic'?report.scope!==scope:Object.hasOwn(report,'scope')&&report.scope!=='traffic')||!['wset-analytics-report-v1','wset-analytics-report-v2'].includes(report.schema)||report.siteId!==siteId||report.from!==from||report.to!==to||report.timezone!=='UTC'||typeof report.generatedAt!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(report.generatedAt)||!Number.isFinite(Date.parse(report.generatedAt))||!Array.isArray(report.rows)||report.rows.length>80000)throw Error('Invalid analytics response');
 const extensions=report.schema==='wset-analytics-report-v2'?validateReportExtensions(report,scope):{};
 const keys=new Set(),rows=[],totals=new Map();
 for(const r of report.rows){
  if(!r||!day(r.day)||r.day<from||r.day>to||!(scope==='traffic'?types:scope==='real_estate'?estateTypes:scope==='smart_assistant'?assistantTypes:scope==='conversion'?conversionTypes:furnitureTypes).has(r.metric)||typeof r.value!=='string'||typeof r.dimension!=='string'||!(scope==='traffic'?validDimension(r):scope==='real_estate'?estateDimension(r):scope==='smart_assistant'?assistantDimension(r):scope==='conversion'?conversionDimension(r):furnitureDimension(r))||!Number.isSafeInteger(r.count)||r.count<0)throw Error('Invalid analytics row');
  const key=JSON.stringify([r.day,r.metric,r.dimension,r.value]);if(keys.has(key))throw Error('Duplicate analytics row');keys.add(key);const group=JSON.stringify([r.metric,r.dimension,r.value]);const total=(totals.get(group)||0)+r.count;if(!Number.isSafeInteger(total))throw Error('Invalid analytics count overflow');totals.set(group,total);rows.push({day:r.day,metric:r.metric,dimension:r.dimension,value:r.value,count:r.count});
 }
 if(scope==='traffic'&&extensions.metrics?.identified_visits&&['measured','partial'].includes(extensions.metrics.identified_visits.state)){const i=extensions.metrics.identified_visits;const population=totals.get(JSON.stringify(['visit_start','total','all']))||0;if(i.value>population||(i.state==='measured'&&i.value!==population)||(i.state==='partial'&&i.value>=population))throw Error('Invalid visitor population coverage');}
 return {schema:report.schema,siteId,from,to,timezone:'UTC',generatedAt:report.generatedAt,rows,...extensions,...(scope!=='traffic'?{scope}: {})};
}
const diagnosticMessages=Object.freeze({window_not_ready:'Siste 24 timer er ikke ferdig innsamlet etter moduloppdatering',window_unsupported:'Siste 24 timer krever SQLite og oppdatert Analytics-modul',not_configured:'Privat Analytics-konfigurasjon mangler',storage_unavailable:'Privat lagringsmappe mangler eller kan ikke skrives til',storage_not_private:'Lagringsmappen ligger i offentlig webrot',storage_unsafe:'Utrygg lagringsfil eller symbolsk lenke',database_driver_missing:'PHP mangler nødvendig PDO-databasedriver',configuration_invalid:'Ugyldig serverkonfigurasjon',database_configuration:'Ugyldig databasekonfigurasjon',database_missing:'Eksisterende database mangler',storage_identity_invalid:'Ugyldig databaseidentitet',storage_migration_required:'Databasemigrering kreves',schema_unavailable:'Databaseskjema mangler',schema_version_unsupported:'Databaseskjemaet støttes ikke',sqlite_version_unsupported:'SQLite-versjonen støttes ikke',unauthorized:'Analytics-lesenøkkelen ble avvist',collection_disabled:'Innsamling er deaktivert',https_required:'Serveren krever HTTPS',real_estate_disabled:'Eiendomsstatistikk er deaktivert på serveren',unavailable:'Intern Analytics-feil; kontroller PHP-feilloggen',invalid_scope:'Statistikkområdet støttes ikke'});
async function reportFailure(res){
 let code=null;const reader=res.body?.getReader();
 if(reader){try{if(/^application\/json\b/i.test(res.headers.get('content-type')||'')){let size=0,parts=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096){parts=[];break;}parts.push(Buffer.from(value));}if(parts.length){const data=JSON.parse(Buffer.concat(parts).toString('utf8'));if(typeof data?.error==='string'&&Object.hasOwn(diagnosticMessages,data.error))code=data.error;}}}catch{}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}}
 const error=Error(code?`${diagnosticMessages[code]} (${res.status}, ${code}).`:`Analytics request failed (${res.status})`);error.analyticsDiagnostic=true;error.analyticsCode=code;return error;
}
export async function fetchReport({origin,siteId,token,from,to,fetchImpl=globalThis.fetch,signal,scope='traffic',windowEnd,keywordVersion='3',keywordFallback=true}={}){
 validateRange(from,to);if(!['traffic','real_estate','smart_assistant','conversion','furniture'].includes(scope))throw Error('Invalid analytics scope');const base=new URL(origin);
 if(base.protocol!=='https:'||base.username||base.password||base.pathname!=='/'||base.search||base.hash||typeof siteId!=='string'||!/^[a-zA-Z0-9_-]{1,64}$/.test(siteId)||typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))throw Error('Invalid analytics connection');
 const url=new URL('/api/analytics/report.php',base);url.searchParams.set('from',from);url.searchParams.set('to',to);if(scope!=='traffic')url.searchParams.set('scope',scope);if(windowEnd)url.searchParams.set('windowEnd',windowEnd);
 const res=await fetchImpl(url,{headers:{Authorization:`Bearer ${token}`,Accept:'application/json','X-WSET-Analytics-Report':'2,1','X-WSET-Analytics-Keywords':keywordVersion,...(scope==='traffic'?{'X-WSET-Analytics-Visitors':'1'}:{})},redirect:'error',credentials:'omit',cache:'no-store',signal:signal?AbortSignal.any([signal,AbortSignal.timeout(30000)]):AbortSignal.timeout(30000)});
 if(!res.ok||!/^application\/json\b/i.test(res.headers.get('content-type')||'')){const error=await reportFailure(res);if(windowEnd&&res.status===400&&!error.analyticsCode)throw Error('Siste 24 timer krever Website Analytics v1.5.2 på serveren.');throw error;}
 if(Number(res.headers.get('content-length'))>MAX_BYTES){await res.body?.cancel();throw Error('Analytics response too large');}
 const reader=res.body?.getReader();if(!reader)throw Error('Missing analytics response');let total=0;const parts=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>MAX_BYTES)throw Error('Analytics response too large');parts.push(value);}}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
 const bytes=new Uint8Array(total);let offset=0;for(const p of parts){bytes.set(p,offset);offset+=p.byteLength;}
 const raw=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));const clean=validateReport(raw,{siteId,from,to,scope});
 if(windowEnd){const keys=scope==='traffic'?['page_view','visit_start']:scope==='smart_assistant'?['assistant_turn']:[];if(raw.windowEnd!==windowEnd||!Array.isArray(raw.hourly)||raw.hourly.length!==(keys.length?24:0))throw Error('Serveren støtter ikke siste 24 timer.');for(const row of raw.hourly)if(!row||Object.keys(row).length!==keys.length||!keys.every(k=>Number.isSafeInteger(row[k])&&row[k]>=0))throw Error('Invalid hourly analytics');for(const key of keys)if(raw.hourly.reduce((a,r)=>a+r[key],0)!==clean.rows.filter(r=>r.metric===key&&r.dimension==='total').reduce((a,r)=>a+r.count,0))throw Error('Hourly totals mismatch');return {...clean,windowEnd,hourly:raw.hourly};}
 if(keywordFallback&&scope==='real_estate'&&clean.schema==='wset-analytics-report-v2'&&!clean.series?.search_keyword&&keywordVersion!=='1')return fetchReport({origin,siteId,token,from,to,fetchImpl,signal,scope,keywordVersion:keywordVersion==='3'?'2':'1',keywordFallback});
 return clean;
}

/** Do not read untrusted report bodies. A working endpoint must reject both anonymous and invalid credentials. */
export async function verifyReportAccess({origin,token,day,scope='traffic',fetchImpl=globalThis.fetch,signal}){
 const base=new URL(origin);if(base.protocol!=='https:'||base.username||base.password||base.pathname!=='/'||base.search||base.hash)throw Error('Invalid analytics connection');
 const url=new URL('/api/analytics/report.php',base);url.searchParams.set('from',day);url.searchParams.set('to',day);if(scope!=='traffic')url.searchParams.set('scope',scope);
 const wrong=token==='0'.repeat(64)?'1'.repeat(64):'0'.repeat(64);
 for(const key of [null,wrong]){const res=await fetchImpl(url,{headers:{Accept:'application/json','X-WSET-Analytics-Report':'2,1',...(key?{Authorization:'Bearer '+key}:{})},redirect:'error',credentials:'omit',cache:'no-store',signal:signal?AbortSignal.any([signal,AbortSignal.timeout(30000)]):AbortSignal.timeout(30000)});await res.body?.cancel();if(res.status!==401){const e=Error('Analytics sikkerhetskontroll feilet: rapport-API må avvise anonyme og ugyldige lesenøkler (forventet HTTP 401, fikk '+res.status+').');e.analyticsDiagnostic=true;e.analyticsCode='report_access_unverified';throw e;}}
}

/** Each breakdown is independent; never sum across dimensions. Search-empty is a subset of search. */
export function summarizeRealEstate(report,params){
 const clean=validateReport(report,{...params,scope:'real_estate'});
 const totals={property_view:0,property_search:0,property_search_empty:0};const groups=new Map();const days=new Map();
 function add(a,b){const n=a+b;if(!Number.isSafeInteger(n))throw Error('Analytics count overflow');return n;}
 for(const r of clean.rows){if(r.dimension==='total'){totals[r.metric]=add(totals[r.metric],r.count);const d=days.get(r.day)||{day:r.day,property_view:0,property_search:0,property_search_empty:0};d[r.metric]=add(d[r.metric],r.count);days.set(r.day,d);continue;}const k=JSON.stringify([r.metric,r.dimension,r.value]);const prev=groups.get(k);groups.set(k,{metric:r.metric,dimension:r.dimension,value:r.value,label:dimensionLabel(r.dimension,r.value),count:add(prev?.count||0,r.count)});}
 if(totals.property_search_empty>totals.property_search)throw Error('Invalid empty search total');
 return {totals,emptySearchRate:totals.property_search?totals.property_search_empty/totals.property_search:null,daily:[...days.values()].sort((a,b)=>a.day.localeCompare(b.day)),breakdowns:[...groups.values()].sort((a,b)=>b.count-a.count||a.value.localeCompare(b.value))};
}

/** Usage totals are null if no provider measurement exists; never mix currencies. */
export function summarizeAssistant(report,params){
 const clean=validateReport(report,{...params,scope:'smart_assistant'}), groups=new Map(), daily=new Map();
 const add=(a,b)=>{const n=a+b;if(!Number.isSafeInteger(n))throw Error('Analytics count overflow');return n;};
 for(const r of clean.rows){const k=JSON.stringify([r.metric,r.dimension,r.value]);const prev=groups.get(k);groups.set(k,{metric:r.metric,dimension:r.dimension,value:r.value,count:add(prev?.count??0,r.count)});if(r.dimension==='total'&&['assistant_turn','assistant_conversation','assistant_gap','assistant_recommendation','assistant_preference'].includes(r.metric)){const d=daily.get(r.day)||{day:r.day};d[r.metric]=r.count;daily.set(r.day,d);}}
 const count=(m,d='total',v='all')=>groups.get(JSON.stringify([m,d,v]))?.count??0;
 const measured=(m,kind,d='total',v='all')=>{const samples=count('assistant_usage_samples','kind',kind);const row=groups.get(JSON.stringify([m,d,v]));if((samples>0)!==Boolean(row))throw Error('Invalid usage coverage');return {total:samples>0?row.count:null,samples};};
 const turns=count('assistant_turn'),conversations=count('assistant_conversation'),gaps=count('assistant_gap'),errors=count('assistant_turn','outcome','error');
 if(conversations>turns||gaps>turns||errors>turns||gaps+errors>turns)throw Error('Invalid assistant totals');
 const usage={inputTokens:measured('assistant_input_tokens','inputTokens'),outputTokens:measured('assistant_output_tokens','outputTokens'),costMicros:{USD:measured('assistant_cost_micros','cost_USD','currency','USD'),EUR:measured('assistant_cost_micros','cost_EUR','currency','EUR')}};
 if([usage.inputTokens,usage.outputTokens,...Object.values(usage.costMicros)].some(v=>v.samples>turns))throw Error('Invalid usage samples');
 return {turns,conversations,gaps,errors,errorRate:turns?errors/turns:null,knowledgeGapRate:turns?gaps/turns:null,recommendationItems:count('assistant_recommendation'),preferenceTurns:count('assistant_preference'),usage,daily:[...daily.values()].sort((a,b)=>a.day.localeCompare(b.day)),breakdowns:[...groups.values()].filter(r=>r.dimension!=='total').sort((a,b)=>b.count-a.count||a.value.localeCompare(b.value))};
}

const furnitureTypes=new Set(['furniture_catalogue_view','furniture_detail_view','furniture_card_click','furniture_enquiry_click']);
function furnitureDimension({metric,dimension,value}){
 if(dimension==='total')return value==='all';
 if(dimension==='page')return value===(metric==='furniture_catalogue_view'||metric==='furniture_card_click'?'furniture':'furniture-detail');
 if(dimension==='package')return metric!=='furniture_catalogue_view'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/.test(value);
 return false;
}
export function summarizeFurniture(report,params){
 const clean=validateReport(report,{...params,scope:'furniture'});
 const totals=Object.fromEntries([...furnitureTypes].map(m=>[m,0])),daily=new Map(),groups=new Map();
 const add=(a,b)=>{const n=a+b;if(!Number.isSafeInteger(n))throw Error('Invalid analytics count');return n;};
 for(const row of clean.rows){if(row.dimension==='total'){
    totals[row.metric]=add(totals[row.metric],row.count);
    const current=daily.get(row.day)||{day:row.day,...Object.fromEntries([...furnitureTypes].map(m=>[m,0]))};current[row.metric]=add(current[row.metric],row.count);daily.set(row.day,current);
  } else if(row.dimension==='package'){
    const k=JSON.stringify([row.metric,row.value]);const old=groups.get(k);groups.set(k,{metric:row.metric,dimension:'package',value:row.value,count:add(old?.count||0,row.count)});
  }}
 for(const r of groups.values())if(r.count>totals[r.metric])throw Error('Invalid furniture totals');
 return {totals,daily:[...daily.values()].sort((a,b)=>a.day.localeCompare(b.day)),breakdowns:[...groups.values()].sort((a,b)=>b.count-a.count||a.value.localeCompare(b.value))};
}

const conversionTypes=new Set(['contact_click','contact_form_open','contact_submission','favorite_add','favorite_remove','property_compare','recommendation_click']);
function conversionDimension({metric,dimension:d,value:v}){
 if(d==='total')return v==='all';
 if(d==='page')return /^[a-zA-Z0-9_-]{1,80}$/.test(v);
 if(d==='source')return metric==='recommendation_click'?v==='smart_assistant':['favorite_add','favorite_remove','property_compare'].includes(metric)?v==='real_estate':['website','real_estate','smart_assistant'].includes(v);
 if(d==='property')return /^[1-9]\d{0,15}$/.test(v);
 if(d==='channel')return metric==='contact_click'?['phone','email','whatsapp','other'].includes(v):['contact_form_open','contact_submission'].includes(metric)&&v==='form';
 return false;
}
/** Counts actions, not people. No cross-event user linkage or session funnel. */
export function summarizeConversion(report,params,trafficReport=null){
 const clean=validateReport(report,{...params,scope:'conversion'}),groups=new Map(),daily=new Map();
 const add=(a,b)=>{const n=a+b;if(!Number.isSafeInteger(n))throw Error('Analytics count overflow');return n;};
 const totals=Object.fromEntries([...conversionTypes].map(k=>[k,0]));
 for(const r of clean.rows){
  if(r.dimension==='total'){totals[r.metric]=add(totals[r.metric],r.count);const d=daily.get(r.day)||{day:r.day};d[r.metric]=r.count;daily.set(r.day,d);continue;}
  const k=JSON.stringify([r.metric,r.dimension,r.value]),prev=groups.get(k);groups.set(k,{metric:r.metric,dimension:r.dimension,value:r.value,count:add(prev?.count??0,r.count)});
 }
 for(const r of groups.values())if(r.count>totals[r.metric])throw Error('Invalid conversion totals');
 let visits=null;
 if(trafficReport!==null){const t=validateReport(trafficReport,{...params,scope:'traffic'});visits=t.rows.filter(r=>r.metric==='visit_start'&&r.dimension==='total').reduce((n,r)=>add(n,r.count),0);}
 return {totals,visits,submissionsPerVisit:visits>0?totals.contact_submission/visits:null,daily:[...daily.values()].sort((a,b)=>a.day.localeCompare(b.day)),breakdowns:[...groups.values()].sort((a,b)=>b.count-a.count||a.value.localeCompare(b.value))};
}
// Export validated daily rows and separately identified, non-additive period extensions.
export function reportCSV(report,params){
 const r=validateReport(report,params),scope=params.scope??'traffic';
 const cell=v=>{let s=String(v??'');if(/^[\s\p{Cf}]*[=+@\-＝＋＠－]/u.test(s)||/^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
 const rows=[['site_id','scope','from','to','timezone','generated_at','day','metric','dimension','value','count']];
 const extended=r.schema==='wset-analytics-report-v2';
 if(extended)rows[0].push('record_type','state','unit','samples','metric_value','schema');
 const prefix=[r.siteId,scope,report.windowEnd?new Date(Date.parse(report.windowEnd)-86400000).toISOString():r.from,report.windowEnd?report.windowEnd:r.to,r.timezone,r.generatedAt];
 for(const x of r.rows)rows.push([...prefix,x.day,x.metric,x.dimension,dimensionLabel(x.dimension,x.value),x.count,...(extended?['daily_aggregate','recorded','count','','',r.schema]:[])]);
 if(extended){
  for(const [id,m] of Object.entries(r.metrics))rows.push([...prefix,'',id,'','','','period_metric',m.state,m.unit,m.samples??'',m.value??'',r.schema]);
  for(const [id,series] of Object.entries(r.series||{})){
   rows.push([...prefix,'',id,'','','','period_series',series.state,'count',series.samples??'','',r.schema]);
   for(const x of series.rows)rows.push([...prefix,'',id,id,x.value,x.count,'period_series_row',series.state,'count','','',r.schema]);
  }
 }
 return '\uFEFF'+rows.map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
}
