import {validKeyword} from './analytics-keywords.mjs';
/** Versioned, data-only period metrics. No remote definitions or executable expressions; keyword text is untrusted data.
 * Base v1 aggregate rows remain mandatory and complete; extensions are non-additive period values.
 */
const definitions=Object.freeze({
 traffic:Object.freeze({unique_visitors:'count',new_visitors:'count',returning_visitors:'count',identified_visits:'count',returning_visits:'count',active_duration_ms:'milliseconds',active_duration_samples:'count',sessions_with_submission:'count'}),
 real_estate:Object.freeze({search_results_total:'count',search_results_samples:'count'}),
 smart_assistant:Object.freeze({response_duration_ms:'milliseconds',response_duration_samples:'count'}),
 conversion:Object.freeze({sessions_with_submission:'count',eligible_sessions:'count'}),
 furniture:Object.freeze({confirmed_furniture_enquiries:'count'})
});
// Closed dimension families except bounded keyword text in the three explicitly negotiated series.
const enumCheck=(values)=>value=>values.includes(value);
const page=value=>/^[A-Za-z0-9_-]{1,80}$/.test(value);
const packageId=value=>/^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/.test(value);
const propertyId=value=>/^[1-9]\d{0,15}$/.test(value);
const areaBand=enumCheck(['lt50','50_99','100_149','150_199','200_499','500_999','gte1000']);
const keywordPhrase=validKeyword;
const seriesDefinitions=Object.freeze({
 traffic:Object.freeze({country:value=>/^[A-Z]{2}$/.test(value),landing_page:page,exit_page:page,acquisition_channel:enumCheck(['direct','organic_search','paid_search','organic_social','paid_social','email','referral','display','other','unknown']),campaign_channel:enumCheck(['paid_search','paid_social','email','display','affiliate','other','unknown'])}),
 real_estate:Object.freeze({floor_area_band:areaBand,plot_area_band:areaBand,search_result_band:enumCheck(['zero','1_9','10_49','50_99','100_499','gte500']),map_search:enumCheck(['yes','no']),search_keyword:keywordPhrase,search_keyword_empty:keywordPhrase,search_keyword_results:keywordPhrase}),
 smart_assistant:Object.freeze({}),
 conversion:Object.freeze({verified_property_submission:propertyId}),
 furniture:Object.freeze({confirmed_enquiry_by_package:packageId})
});
function validateSeries(raw,scope){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Invalid analytics extension series');
 const known=seriesDefinitions[scope],series={};let rowCount=0;
 for(const [id,entry] of Object.entries(raw)){
  if(!Object.hasOwn(known,id)||!entry||typeof entry!=='object'||Array.isArray(entry)||!['measured','partial','unavailable','disabled'].includes(entry.state)||Object.keys(entry).some(k=>!['state','samples','rows'].includes(k))||!Array.isArray(entry.rows))throw Error('Invalid analytics extension series');
  const hasValue=['measured','partial'].includes(entry.state);if(hasValue?(!Number.isSafeInteger(entry.samples)||entry.samples<0):(entry.samples!==null||entry.rows.length!==0))throw Error('Invalid analytics series coverage');
  rowCount+=entry.rows.length;if(rowCount>80000)throw Error('Invalid analytics extension row count');
  let count=0;const seen=new Set(),rows=[];
  for(const r of entry.rows){if(!r||typeof r!=='object'||Array.isArray(r)||Object.keys(r).some(k=>!['value','count'].includes(k))||typeof r.value!=='string'||!known[id](r.value)||seen.has(r.value)||!Number.isSafeInteger(r.count)||r.count<0)throw Error('Invalid analytics extension breakdown');seen.add(r.value);count+=r.count;if(!Number.isSafeInteger(count))throw Error('Invalid analytics count overflow');rows.push({value:r.value,count:r.count});}
  if(hasValue&&count!==entry.samples)throw Error('Invalid analytics series coverage');series[id]={state:entry.state,samples:entry.samples,rows};
 }
 if(scope==='real_estate'&&['search_keyword','search_keyword_empty','search_keyword_results'].some(k=>Object.hasOwn(series,k))){const k=series.search_keyword,z=series.search_keyword_empty,h=series.search_keyword_results;if(!k||!z||!h||k.state!==z.state||k.state!==h.state)throw Error('Invalid keyword coverage');const counts=new Map(k.rows.map(r=>[r.value,r.count]));if(z.rows.some(r=>!counts.has(r.value)||r.count>counts.get(r.value))||h.rows.length!==k.rows.length||h.rows.some(r=>!counts.has(r.value)))throw Error('Invalid keyword totals');}
 return series;
}
export function validateReportExtensions(report,scope){
 if(report.schema!=='wset-analytics-report-v2')throw Error('Invalid analytics extension schema');
 if(report.complete!==true||!report.metrics||typeof report.metrics!=='object'||Array.isArray(report.metrics))throw Error('Invalid analytics report completeness');
 const known=definitions[scope];if(!known)throw Error('Invalid analytics extension scope');
 const metrics={};for(const [id,entry] of Object.entries(report.metrics)){
  if(!Object.hasOwn(known,id)||!entry||typeof entry!=='object'||Array.isArray(entry)||entry.unit!==known[id]||!['measured','partial','unavailable','disabled'].includes(entry.state)||Object.keys(entry).some(k=>!['unit','state','value','samples'].includes(k)))throw Error('Invalid analytics extension metric');
  const hasValue=['measured','partial'].includes(entry.state);
  if(hasValue?(!Number.isSafeInteger(entry.value)||entry.value<0):entry.value!==null)throw Error('Invalid analytics extension value');
  if(Object.hasOwn(entry,'samples')&&(!hasValue||!Number.isSafeInteger(entry.samples)||entry.samples<0))throw Error('Invalid analytics extension samples');
  metrics[id]={unit:entry.unit,state:entry.state,value:entry.value,...(Object.hasOwn(entry,'samples')?{samples:entry.samples}:{})};
 }
 if(scope==='traffic'&&['new_visitors','returning_visitors','identified_visits','returning_visits'].some(k=>Object.hasOwn(metrics,k))){
  const ids=['unique_visitors','new_visitors','returning_visitors','identified_visits','returning_visits'];
  const entries=ids.map(k=>metrics[k]);if(entries.some(e=>!e)||entries.some(e=>e.state!==entries[0].state))throw Error('Invalid visitor metric coverage');
  if(['measured','partial'].includes(entries[0].state)){
   const [u,n,r,i,rs]=entries.map(e=>e.value);
   if(entries.some(e=>e.samples!==i)||u>i||n>u||r>u||r>rs||rs>i||n+r<u||n+rs!==i)throw Error('Invalid visitor totals');
  }
 }
 if(scope==='conversion'&&metrics.sessions_with_submission?.state==='measured'&&metrics.eligible_sessions?.state==='measured'&&metrics.sessions_with_submission.value>metrics.eligible_sessions.value)throw Error('Invalid analytics conversion coverage');
 return {complete:true,metrics,...(Object.hasOwn(report,'series')?{series:validateSeries(report.series,scope)}:{})};
}
