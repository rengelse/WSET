/** Host-only network broker. DNS results are pinned; no redirect or private network access. */
import {resolve4} from 'node:dns/promises';
import {request} from 'node:https';
import {isIP} from 'node:net';
import {validateHttpReport} from './universal-http-contract.mjs';
export function publicIPv4(ip){if(isIP(ip)!==4)return false;const [a,b,c]=ip.split('.').map(Number);return !(a===0||a===10||a===127||a>=224||a===169&&b===254||a===172&&b>=16&&b<=31||a===192&&(b===168||b===0||b===88&&c===99)||a===100&&b>=64&&b<=127||a===198&&(b===18||b===19||b===51&&c===100)||a===203&&b===0&&c===113);}
export function validBearer(value){return typeof value==='string'&&value.length>=8&&value.length<=4096&&/^[A-Za-z0-9._~+\/=-]+$/.test(value);}
export async function getPublicJson(url,bearer,{resolve=resolve4,transport=request,timeoutMs=8000}={}){
 validateHttpReport({url,auth:bearer==null?'none':'bearer',metrics:[{key:'check',path:['check']}]});if(bearer!=null&&!validBearer(bearer))throw Error('Ugyldig lokal API-nøkkel.');
 const u=new URL(url);let timer;const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('HTTPS-kontroll nådde tidsgrensen.')),timeoutMs);});let req,expired=false;
 try{return await Promise.race([timeout,(async()=>{
  const ips=await resolve(u.hostname);if(!Array.isArray(ips)||!ips.length||ips.some(ip=>!publicIPv4(ip)))throw Error('HTTPS-adressen peker ikke entydig til offentlig IPv4.');
  // Do not start a socket after DNS has already timed out.
  if(expired)throw Error('HTTPS-kontroll nådde tidsgrensen.');
  return await new Promise((resolve,reject)=>{
   const headers={Accept:'application/json','Accept-Encoding':'identity','User-Agent':'WSET-Module-Report/1'};if(bearer)headers.Authorization='Bearer '+bearer;
   req=transport(u,{method:'GET',agent:false,family:4,autoSelectFamily:false,servername:u.hostname,rejectUnauthorized:true,headers,lookup:(_host,opts,cb)=>opts?.all?cb(null,[{address:ips[0],family:4}]):cb(null,ips[0],4)},res=>{
    if(res.statusCode!==200||!/^application\/(?:json|[a-z0-9.+-]+\+json)(?:\s*;|$)/i.test(res.headers['content-type']||'')||res.headers['content-encoding']&&res.headers['content-encoding']!=='identity'){res.destroy();reject(Error('HTTPS-rapport avvist: forventet HTTP 200 med JSON.'));return;}
    let length=0;const chunks=[];res.on('data',b=>{length+=b.length;if(length>256*1024){res.destroy();reject(Error('HTTPS-rapport for stor.'));}else chunks.push(b);});res.on('error',()=>reject(Error('HTTPS-rapport avbrutt.')));res.on('aborted',()=>reject(Error('HTTPS-rapport avbrutt.')));res.on('end',()=>{try{resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));}catch{reject(Error('Ugyldig JSON-rapport.'));}});
   });req.on('error',()=>reject(Error('HTTPS-tilkobling mislyktes.')));req.end();
  });
 })()]);}finally{expired=true;clearTimeout(timer);req?.destroy();}
}
export async function collectHttpMetrics(h,bearer,{fetchJson=getPublicJson}={}){
 validateHttpReport(h);if(h.auth==='bearer'&&!validBearer(bearer)||h.auth==='none'&&bearer!=null)throw Error('Gyldig lokal API-nøkkel mangler.');
 let json;try{json=await fetchJson(h.url,bearer);}catch{throw Error('HTTPS-rapport kunne ikke hentes. Kontroller adresse, tilkobling og nøkkel.');}
 return h.metrics.map(m=>{let v=json;for(const key of m.path){if(!v||typeof v!=='object'||Array.isArray(v)||!Object.hasOwn(v,key))throw Error('HTTPS-rapport mangler deklarert målefelt.');v=v[key];}if(typeof v!=='number'||!Number.isFinite(v)||Math.abs(v)>1e15||(bearer&&String(v).includes(bearer)))throw Error('HTTPS-rapport inneholder ugyldig målefelt.');return {type:'metric',key:m.key,value:v};});
}
