import {validateHttpReport} from './universal-http-contract.mjs';
/** Signed declarative desktop UI. No HTML, scripts, URLs or host command names. */
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const text=(s,n=100)=>typeof s==='string'&&s.length>0&&s.length<=n&&!/[\x00-\x1f\x7f<>]/.test(s);
export const uiId=s=>typeof s==='string'&&/^[a-z][a-z0-9-]{0,39}$/.test(s)&&!['constructor','prototype'].includes(s);
export const reportStages=['generation','beforePublish','afterPublish'];
export const metricKey=s=>uiId(s)&&!['public-files','private-files'].includes(s);
export function reportOperation(a){if(a?.op==='report'&&exact(a,['op','message'])&&text(a.message,240))return {type:'message',message:a.message};if(a?.op==='metric'&&exact(a,['op','key','value'])&&metricKey(a.key)&&typeof a.value==='number'&&Number.isFinite(a.value)&&Math.abs(a.value)<=1e15)return {type:'metric',key:a.key,value:a.value};return null;}
export function validateModuleUI(m){
 if(!Object.hasOwn(m,'ui'))return [];
 const u=m.ui;if(!exact(u,['panels','actions'])||!Array.isArray(u.panels)||!u.panels.length||u.panels.length>8||!Array.isArray(u.actions)||u.actions.length>8)throw Error('Ugyldig modul-UI.');
 const ids=new Set(),needs=new Set();
 for(const a of u.actions){if(!exact(a,['id','label','operations','runWasm',...(Object.hasOwn(a,'http')?['http']:[])])||!uiId(a.id)||ids.has(a.id)||!text(a.label)||typeof a.runWasm!=='boolean'||!Array.isArray(a.operations)||a.operations.length>20||a.operations.some(o=>!reportOperation(o))||(!a.operations.length&&!a.runWasm&&!a.http))throw Error('Ugyldig modulhandling.');ids.add(a.id);needs.add('report');if(Object.hasOwn(a,'http')){validateHttpReport(a.http);needs.add('network.https.report');if(a.http.auth==='bearer')needs.add('secrets.bearer');if(a.runWasm||a.operations.length)throw Error('HTTPS-rapporthandling må være separat.');}if(a.runWasm&&(!m.runtime||!m.runtime.permissions?.includes('report')))throw Error('Modulhandling krever WebAssembly med rapporttillatelse.');}
 const panels=new Set();for(const p of u.panels){if(!exact(p,['id','title','source','blocks'])||!uiId(p.id)||panels.has(p.id)||!text(p.title)||!(reportStages.includes(p.source)||(typeof p.source==='string'&&p.source.startsWith('action:')&&ids.has(p.source.slice(7))))||!Array.isArray(p.blocks)||!p.blocks.length||p.blocks.length>12)throw Error('Ugyldig rapportpanel.');panels.add(p.id);for(const b of p.blocks){if(b?.type==='metric'&&exact(b,['type','key','label'])&&uiId(b.key)&&text(b.label))continue;if(['messages','table'].includes(b?.type)&&exact(b,['type','label'])&&text(b.label))continue;throw Error('Ugyldig rapportkomponent.');}}
 return [...needs];
}
