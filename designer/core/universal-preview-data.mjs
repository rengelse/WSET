/** Public read-only data declared in a signed, preview-approved website module.
 * No module-supplied code, credentials, request arguments, redirects or local network access. */
import {request} from 'node:https';
import {lookup} from 'node:dns';
import {isIP} from 'node:net';
const MAX_BYTES=65536, TIMEOUT=5000, MAX_CACHE=64, MAX_INFLIGHT=8;
const formats={xml:'application/xml',json:'application/json'};
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
export function publicIPv4(ip){
 if(isIP(ip)!==4)return false;
 const [a,b,c]=ip.split('.').map(Number);
 return !(a===0||a===10||a===127||a>=224||a===169&&b===254||a===172&&b>=16&&b<=31||a===192&&(b===0||b===168||b===88&&c===99)||a===100&&b>=64&&b<=127||a===198&&(b===18||b===19||b===51&&c===100)||a===203&&b===0&&c===113);
}
function validURL(value){
 if(typeof value!=='string'||value.length>500||!/^[\x21-\x7e]+$/.test(value))return false;
 try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.search&&!u.hash&&u.href===value&&!isIP(u.hostname)&&/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(u.hostname)&&!/(?:^|\.)(?:localhost|local|internal|test|invalid|example|onion|home|lan|arpa)$/.test(u.hostname)&&/^\/[A-Za-z0-9_./~-]*$/.test(u.pathname);}catch{return false;}
}
export function validatePreviewData(list){
 if(!Array.isArray(list)||!list.length||list.length>4)throw Error('Ugyldig offentlig forhåndsvisningsdata.');
 const names=new Set();for(const item of list){if(!exact(item,['name','url','format'])||typeof item.name!=='string'||!/^[a-z][a-z0-9_-]{0,39}$/.test(item.name)||names.has(item.name)||!Object.hasOwn(formats,item.format)||!validURL(item.url))throw Error('Ugyldig offentlig forhåndsvisningskilde.');names.add(item.name);}
}
// The actual connection uses the checked IPv4 address (no second DNS lookup).
function publicLookup(host,options,callback){
 lookup(host,{family:4,all:true},(err,addresses)=>{
  if(err)return callback(err);
  if(!addresses?.length||addresses.some(x=>!publicIPv4(x.address)))return callback(Error('Non-public preview data address'));
  const chosen=addresses[0];if(options?.all)return callback(null,[chosen]);callback(null,chosen.address,4);
 });
}
function checkedBytes(body,format){
 if(!Buffer.isBuffer(body)||body.length===0||body.length>MAX_BYTES)return null;
 const text=body.toString('utf8');if(text.includes('\uFFFD'))return null;
 if(format==='json'){try{JSON.parse(text);}catch{return null;}}
 else if(/<!DOCTYPE|<!ENTITY/i.test(text)||!/^\s*(?:<\?xml[^?]*\?>\s*)?</.test(text))return null;
 return body;
}
export async function fetchPublicPreviewData(source){
 validatePreviewData([source]);
 return new Promise(resolve=>{
  let req,timer,settled=false;
  const done=value=>{if(settled)return;settled=true;clearTimeout(timer);req?.destroy();resolve(value);};
  timer=setTimeout(()=>done(null),TIMEOUT);
  try{req=request(source.url,{method:'GET',family:4,autoSelectFamily:false,lookup:publicLookup,agent:false,rejectUnauthorized:true,headers:{Accept:formats[source.format], 'Accept-Encoding':'identity'}},res=>{
   const mime=String(res.headers['content-type']||'').split(';')[0].trim().toLowerCase();
   const matches=source.format==='xml'?mime==='application/xml'||mime==='text/xml'||mime.endsWith('+xml'):mime==='application/json'||mime.endsWith('+json');
   if(res.statusCode!==200||!matches||res.headers['content-encoding']&&res.headers['content-encoding']!=='identity'||Number(res.headers['content-length'])>MAX_BYTES){done(null);return;}
   const parts=[];let size=0;res.on('data',part=>{size+=part.length;if(size>MAX_BYTES)done(null);else if(!settled)parts.push(part);});
   res.on('end',()=>done(checkedBytes(Buffer.concat(parts),source.format)));res.on('error',()=>done(null));res.on('aborted',()=>done(null));
  });req.on('error',()=>done(null));req.end();}catch{done(null);}
 });
}
/** Cache only public responses, bounded in size and lifetime. No stale fallback
 * here: the consuming module validates its own dates and can retain last good data. */
export function createPreviewDataReader({fetcher=fetchPublicPreviewData,clock=Date.now}={}){
 const cache=new Map();let active=0;
 return async source=>{
  validatePreviewData([source]);const key=JSON.stringify([source.url,source.format]),now=clock();let entry=cache.get(key);
  if(entry?.pending)return entry.pending;if(entry&&now<entry.expires)return entry.value;
  if(active>=MAX_INFLIGHT)return null;
  if(!entry&&cache.size>=MAX_CACHE){const candidate=[...cache].find(([,e])=>!e.pending);if(!candidate)return null;cache.delete(candidate[0]);}
  entry={value:null,expires:0,pending:null};cache.set(key,entry);active++;
  entry.pending=(async()=>{try{entry.value=checkedBytes(await Promise.resolve().then(()=>fetcher(source)),source.format);}catch{entry.value=null;}finally{entry.expires=clock()+(entry.value?300000:60000);active--;entry.pending=null;}return entry.value;})();return entry.pending;
 };
}
export const previewDataMime=format=>formats[format]+'; charset=utf-8';
