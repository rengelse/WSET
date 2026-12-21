/** Signed, read-only HTTPS report capability. No runtime-supplied URL or headers. */
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const field=s=>typeof s==='string'&&/^[A-Za-z][A-Za-z0-9_-]{0,59}$/.test(s)&&!['constructor','prototype','__proto__'].includes(s);
export function validateHttpReport(h){
 if(!exact(h,['url','auth','metrics'])||typeof h.url!=='string'||h.url.length>1000||!['none','bearer'].includes(h.auth)||!Array.isArray(h.metrics)||!h.metrics.length||h.metrics.length>12)throw Error('Ugyldig HTTPS-rapportkontrakt.');
 let u;try{u=new URL(h.url);}catch{throw Error('Ugyldig HTTPS-adresse.');}
 if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash||u.href!==h.url||!/^([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(u.hostname)||u.hostname.endsWith('.localhost')||u.hostname.endsWith('.local')||u.hostname.endsWith('.internal'))throw Error('Kun en eksplisitt offentlig HTTPS-adresse er tillatt.');
 const keys=new Set();for(const m of h.metrics){if(!exact(m,['key','path'])||!field(m.key)||! /^[a-z][a-z0-9-]{0,39}$/.test(m.key)||['public-files','private-files'].includes(m.key)||keys.has(m.key)||!Array.isArray(m.path)||!m.path.length||m.path.length>5||!m.path.every(field))throw Error('Ugyldig HTTPS-målefelt.');keys.add(m.key);}
 return h;
}
