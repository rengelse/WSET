/** Signed, opt-in private CLI capability. Credentials never enter public settings. */
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const id=v=>typeof v==='string'&&/^[a-z][a-z0-9_-]{0,39}$/.test(v)&&!['constructor','prototype'].includes(v);
const key=v=>typeof v==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,59}$/.test(v)&&!['constructor','prototype'].includes(v);
const label=v=>typeof v==='string'&&v.length>0&&v.length<=100&&!/[\x00-\x1f\x7f<>]/.test(v);
const path=v=>typeof v==='string'&&v.length<=240&&v.split('/').every(p=>/^[A-Za-z0-9_-][A-Za-z0-9_.-]{0,100}$/.test(p)&&!p.endsWith('.'));
function literal(v){return v===null||typeof v==='boolean'||Number.isSafeInteger(v)||label(v)||Array.isArray(v)&&v.length<=40&&v.every(x=>label(x)||Number.isSafeInteger(x));}
export function validatePrivateProvision(m){
 if(!Object.hasOwn(m,'privateProvisioning'))return [];
 const p=m.privateProvisioning;
 if(!exact(p,['schema','handler','protocol','secrets','actions',...(Object.hasOwn(p??{},'postPublish')?['postPublish']:[])])||p.schema!=='wset-private-provision-v1'||!label(p.protocol)||!/^[-a-z0-9]{3,80}$/.test(p.protocol)||!m.ui||!m.server?.files?.includes(p.handler)||m.server.endpoints?.some(e=>e.handler===p.handler)||!/^backend\/[a-z][a-z0-9_-]{0,50}\.php$/.test(p.handler)||!Array.isArray(p.secrets)||!p.secrets.length||p.secrets.length>8||!Array.isArray(p.actions)||!p.actions.length||p.actions.length>8)throw Error('Ugyldig privat modulkontrakt.');
 const secrets=new Set();for(const s of p.secrets){if(!exact(s,['id','label'])||!id(s.id)||!label(s.label)||secrets.has(s.id)||m.settings.some(x=>x.id===s.id))throw Error('Ugyldig privat nøkkelfelt.');secrets.add(s.id);}
 const actions=new Set();for(const a of p.actions){if(!exact(a,['id','label','request','result'])||!id(a.id)||!label(a.label)||actions.has(a.id)||!a.request||typeof a.request!=='object'||Array.isArray(a.request)||Object.keys(a.request).length>20||!Array.isArray(a.result)||a.result.length>12||new Set(a.result).size!==a.result.length||!a.result.every(key))throw Error('Ugyldig privat modulhandling.');actions.add(a.id);
 for(const [k,s] of Object.entries(a.request)){if(!key(k)||['schema','action'].includes(k)||!s||typeof s!=='object')throw Error('Ugyldig privat parameter.');
 const ok=s.source==='literal'&&exact(s,['source','value'])&&literal(s.value)||s.source==='setting'&&exact(s,['source','id'])&&m.settings.some(x=>x.id===s.id&&['text','select','boolean','multi-select'].includes(x.type))||s.source==='secret'&&exact(s,['source','id'])&&secrets.has(s.id)||['origin','languages','consent-revision'].includes(s.source)&&exact(s,['source'])||s.source==='package-json'&&exact(s,['source','file','path'])&&path(s.file)&& (s.file.startsWith('web/assets/')||s.file.startsWith(`app/wset-modules/${m.id}/`))&&s.file.endsWith('.json')&&Array.isArray(s.path)&&s.path.length>0&&s.path.length<=6&&s.path.every(key);
 if(!ok)throw Error('Ugyldig privat parameterkilde.');}
 }
 const permissions=['secrets.private','server.private-provision'];
 if(Object.hasOwn(p,'postPublish')){
  const auto=p.postPublish;
  if(!exact(auto,['enabledSetting','action'])||!m.settings.some(s=>s.id===auto.enabledSetting&&s.type==='boolean'&&s.default===false&&!s.hidden)||!actions.has(auto.action)||!p.actions.find(a=>a.id===auto.action).result.includes('ok')||!m.ui?.panels?.some(panel=>panel.source==='afterPublish'&&panel.blocks?.some(block=>block.type==='messages')))throw Error('Ugyldig automatisk etterpubliseringshandling.');
  permissions.push('server.post-publication');
 }
 return permissions;
}
export const validPrivateSecret=v=>typeof v==='string'&&v.length>0&&v.length<=4096&&!/[\x00-\x1f\x7f]/.test(v);
