/** Trusted host orchestration. One requested UTC period, independently validated snapshots. */
export const ANALYTICS_SCOPES=Object.freeze(['traffic','real_estate','smart_assistant','conversion','furniture']);
export function activeAnalyticsScopes(site,recoveredReportScopes=null){const a=site.websiteAnalytics||{};if(a.enabled===true&&Array.isArray(recoveredReportScopes)&&recoveredReportScopes.includes('traffic'))return ANALYTICS_SCOPES.filter(s=>recoveredReportScopes.includes(s));return a.enabled!==true?[]:['traffic',...(a.realEstate===true?['real_estate']:[]),...(a.assistant===true&&site.smartAssistant?.enabled===true?['smart_assistant']:[]),...(a.conversion===true?['conversion']:[]),...(a.furniture===true?['furniture']:[])];}
export function snapshotState(snapshot,range,{now=Date.now(),freshnessMs=300000}={}){if(!snapshot?.report)return 'missing';if(snapshot.range.from!==range.from||snapshot.range.to!==range.to||snapshot.range.windowEnd!==range.windowEnd||!Number.isFinite(Date.parse(snapshot.synced))||now-Date.parse(snapshot.synced)>=freshnessMs)return 'stale';return 'cached';}
export async function collectAnalyticsBatch({range,activeScopes,capabilities=ANALYTICS_SCOPES,read,update,signal,describeError=()=> 'Statistikkoppdatering mislyktes.',now=Date.now}){
 const reports={};let securityBlocked=false;
 for(const scope of ANALYTICS_SCOPES){signal?.throwIfAborted();if(!activeScopes.includes(scope)){reports[scope]={state:'disabled',snapshot:null};continue;}
  let snapshot=null,cacheError=null;try{snapshot=await read(scope,range);}catch(error){cacheError=describeError(error);}
  signal?.throwIfAborted();const supported=scope==='traffic'||capabilities.includes(scope);
  if(!supported||securityBlocked){reports[scope]={state:snapshot?.report?'stale':'unavailable',snapshot,error:!supported?'Valgt modul støtter ikke statistikkområdet.':'Rapporttilgang er ikke sikkerhetsverifisert.'};continue;}
  if(!update){reports[scope]={state:cacheError?'unavailable':snapshotState(snapshot,range,{now:now()}),snapshot,...(cacheError?{error:cacheError}:{})};continue;}
  try{const fresh=await update(scope,range);signal?.throwIfAborted();if(!fresh?.report||fresh.range.from!==range.from||fresh.range.to!==range.to||fresh.range.windowEnd!==range.windowEnd)throw Error('Invalid analytics snapshot period');reports[scope]={state:'fresh',snapshot:fresh};}
  catch(error){signal?.throwIfAborted();if(error.analyticsCode==='report_access_unverified')securityBlocked=true;reports[scope]={state:snapshot?.report?'stale':'unavailable',snapshot,error:describeError(error)};}
 }
 const enabled=Object.values(reports).filter(r=>r.state!=='disabled');return {range,reports,state:!enabled.length?'disabled':enabled.every(r=>r.state==='fresh')?'fresh':enabled.every(r=>['cached','fresh'].includes(r.state))?'cached':enabled.some(r=>r.snapshot?.report)?'partial':'unavailable'};
}
