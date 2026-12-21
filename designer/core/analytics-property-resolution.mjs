/** Read-only resolution of public estate identities. Never execute remote HTML, send credentials,
 * follow redirects, rewrite analytics IDs or infer a match from a supplier reference. */
import {checkedOrigin,enrichAnalyticsProperties} from './analytics-workspace.mjs';
import {propertyGroupRoute} from '../engines/cbpm-astro-v1/lib/property-modules.mjs';
const validId=id=>/^[1-9]\d{0,15}$/.test(id)&&Number.isSafeInteger(Number(id));
const entity=s=>s.replace(/&(?:amp|quot|apos|lt|gt|#\d{1,7}|#x[\da-f]{1,6});/gi,m=>{const v=m.slice(1,-1).toLowerCase();const named={amp:'&',quot:'"',apos:"'",lt:'<',gt:'>'};if(Object.hasOwn(named,v))return named[v];const n=v.startsWith('#x')?parseInt(v.slice(2),16):Number(v.slice(1));return n>0&&n<=0x10ffff&&!(n>=0xd800&&n<=0xdfff)?String.fromCodePoint(n):'�';});
function text(s,max=300){return entity(s||'').replace(/[\x00-\x1f\x7f]/g,' ').trim().slice(0,max);}
const plain=(html,tag,cls)=>{const m=html.match(new RegExp(`<${tag}\\s+class="${cls}"[^>]*>([^<]*)<\\/${tag}>`,'i'));return text(m?.[1]);};
const typeLabels=new Set(['Boligtype','Property type','Tipo de vivienda','Immobilientyp','Asuntotyyppi','Type de bien','Woningtype','Typ nieruchomości','Bostadstyp','Тип недвижимости']);
function priceValue(s){const m=s.match(/^(?:€\s*([\d ]+)|([\d ]+)\s+([A-Z]{3}))$/);if(!m)return {};const price=Number((m[1]||m[2]).replace(/ /g,''));return Number.isSafeInteger(price)&&price>0?{price,currency:m[1]?'EUR':m[3]}:{};}
function imageURL(value,origin){try{if(!value||value.length>2048||!/^https:\/\/|^\/api\/property\/image\.php\?/.test(value))return null;const u=new URL(entity(value),origin);if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash||!/^([a-z0-9-]+\.)+[a-z]{2,63}$/i.test(u.hostname)||/\.(?:local|localhost|internal|test|example|invalid)$/i.test(u.hostname))return null;if(value.startsWith('/')&&(u.origin!==origin||u.pathname!=='/api/property/image.php'||u.searchParams.size!==1||!/^images\/[\w-]+\/[\w.-]+\.(?:jpe?g|png|webp|avif)$/i.test(u.searchParams.get('file')||'')||u.searchParams.get('file').includes('..')))return null;return u.href;}catch{return null;}}
/** Parse only the existing WSET public property detail contract, not arbitrary text. */
export function parsePublicPropertyDetail(html,id,origin){
 id=String(id);if(!validId(id)||typeof html!=='string')return null;
 html=html.replace(/<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script\s*>|<style\b[^>]*>[\s\S]*?<\/style\s*>/gi,'');
 const summaries=[...html.matchAll(/<aside class="cbpm-sale-summary"[^>]*>([\s\S]*?)<\/aside>/g)];if(summaries.length!==1)return null;
 const summary=summaries[0][1];const buttons=[...summary.matchAll(/<button\b[^>]*\bclass="cbpm-sale-favourite cbpm-sale-detail-favourite"[^>]*\bdata-cbpm-favourite="([0-9]+)"[^>]*>/g)];if(buttons.length!==1||buttons[0][1]!==id)return null;
 const ref=plain(summary,'div','cbpm-sale-ref');const colon=ref.indexOf(':');const reference=colon>=0?ref.slice(colon+1).trim():'';if(!reference||reference.length>160)return null;
 const facts=html.match(/<section\b[^>]*\bid="cbpm-panel-facts"[^>]*>([\s\S]*?)<\/section>/)?.[1]||'';
 const pairs=[...facts.matchAll(/<dt>([^<]*)<\/dt><dd>([^<]*)<\/dd>/g)].map(m=>[text(m[1]),text(m[2])]);
 // The facts panel repeats the exact reference. Reject a partial or inconsistent detail page.
 if(!pairs.length||pairs[0][1]!==reference)return null;
 const property_type=pairs.find(([k])=>typeLabels.has(k))?.[1]||'';
 const city=plain(html,'p','cbpm-property-location').replace(/^⌖\s*/,'').split(' · ')[0];
 const title=plain(html,'h1','cbpm-property-title')||plain(summary,'p','cbpm-property-brief');
 const image=html.match(/<img\s+data-cbpm-gallery-main-image\s+src="([^"]+)"[^>]*>/)?.[1];
 const url=imageURL(image,origin);
 return {id,reference,property_type,city,title,...priceValue(plain(summary,'strong','cbpm-sale-large-price')),publication_status:'published',offer_type:'sale',images:url?[{kind:'photo',source_url:url,license_status:'approved'}]:[],catalogueSource:'public'};
}
async function readDetail({origin,locale,id,fetchImpl,signal}){
 const url=new URL(propertyGroupRoute(locale)+'bolig.php',origin);url.searchParams.set('id',id);
 const res=await fetchImpl(url,{headers:{Accept:'text/html'},redirect:'error',credentials:'omit',cache:'no-store',signal:AbortSignal.any([signal,AbortSignal.timeout(6000)])});
 if(!res.ok||!/^text\/html\b/i.test(res.headers.get('content-type')||'')||Number(res.headers.get('content-length'))>2*1024*1024){await res.body?.cancel();return null;}
 const reader=res.body?.getReader();if(!reader)return null;let n=0;const chunks=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>2*1024*1024)return null;chunks.push(Buffer.from(value));}return parsePublicPropertyDetail(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)),id,origin);}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
}
async function readNativePublicDetail({origin,locale,id,fetchImpl,signal}){
 if(!validId(id)||Number(id)<=8000000000000000)return null;
 const url=new URL('/api/property/catalogue.php',origin);url.searchParams.set('locale',locale);url.searchParams.set('module','all');url.searchParams.set('id',id);
 const res=await fetchImpl(url.href,{headers:{Accept:'application/json'},redirect:'error',credentials:'omit',cache:'no-store',signal:AbortSignal.any([signal,AbortSignal.timeout(6000)])});
 if(!res.ok||!/^application\/json\b/i.test(res.headers.get('content-type')||'')||Number(res.headers.get('content-length'))>2*1024*1024){await res.body?.cancel();return null;}
 const reader=res.body?.getReader();if(!reader)return null;let n=0;const chunks=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>2*1024*1024)return null;chunks.push(Buffer.from(value));}const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks))),r=data.item;if(data.format!=='wset-public-property-v1'||String(r?.id)!==id||!['available','reserved','sold'].includes(r.availability)||!r.reference)return null;const image=imageURL(r.image,origin);return {id,reference:text(String(r.reference)),property_type:text(String(r.type||'')),city:text(String(r.city||'')),title:text(String(r.title||'')),price:typeof r.price==='number'?r.price:null,currency:typeof r.currency==='string'?r.currency:'',publication_status:'published',offer_type:'sale',images:image?[{kind:'photo',source_url:image,license_status:'approved'}]:[],catalogueSource:'public'};}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
}
export function analyticsPropertyIds(result){return [...new Set([...(result?.summary?.breakdowns||[]).filter(x=>x.dimension==='property').map(x=>String(x.value)),...(result?.report?.rows||[]).filter(x=>x.dimension==='property').map(x=>String(x.value)),...(result?.report?.series?.verified_property_submission?.rows||[]).map(x=>String(x.value))])].filter(validId);}
/** Short-lived, project/session/origin-scoped cache. No private data or database mutations. */
export function createAnalyticsPropertyResolver({fetchImpl=globalThis.fetch,now=Date.now}={}){
 const cache=new Map();
 async function resolve({result,origin,locale='no',session,network=false,localRows=[],signal,remoteLookup,nativePublic=false}){
  if(!result?.summary)return result;
  const ids=analyticsPropertyIds(result),local=Array.isArray(localRows)?localRows:[];
  let base;try{base=checkedOrigin(origin);propertyGroupRoute(locale);}catch{return enrichAnalyticsProperties(result,local);}
  const prefix=JSON.stringify([session,base,locale,nativePublic])+':';const key=id=>prefix+id;
  const current=id=>{const v=cache.get(key(id));return v&&v.until>now()?v:null;};
  // Limit work to displayed rankings; other identifiers remain visible without guessed metadata.
  if(network){const queue=ids.slice(0,30).filter(id=>!current(id));const deadline=AbortSignal.timeout(15000);const combined=signal?AbortSignal.any([signal,deadline]):deadline;
   await Promise.all(Array.from({length:Math.min(5,queue.length)},async()=>{while(queue.length&&!combined.aborted){const id=queue.shift();try{const row=nativePublic&&Number(id)>8000000000000000?await readNativePublicDetail({origin:base,locale,id,fetchImpl,signal:combined}):await readDetail({origin:base,locale,id,fetchImpl,signal:combined});if(!combined.aborted)cache.set(key(id),{row,until:now()+(row?120000:15000)});}catch{/* Temporary failure does not invalidate statistics or other matches. */}}}));
   if(typeof remoteLookup==='function'&&!combined.aborted){
    const missing=ids.filter(id=>!current(id)?.row&&!local.some(r=>String(r.id)===id)).slice(0,5);
    for(const id of missing){if(combined.aborted)break;try{const r=await remoteLookup(id,combined);if(!combined.aborted&&String(r?.id)===id&&r.publication_status==='published'&&r.offer_type==='sale')cache.set(key(id),{row:{...r,id,catalogueSource:'public',images:(r.images||[]).filter(i=>i.license_status==='approved'&&imageURL(i.source_url,base)).map(i=>({...i,local_path:null,source_url:imageURL(i.source_url,base)}))},until:now()+120000});}catch{break;}}
   }
   signal?.throwIfAborted();
  }
  for(const [k,v] of cache)if(v.until<=now())cache.delete(k);while(cache.size>300)cache.delete(cache.keys().next().value);
  const resolved=ids.map(id=>current(id)?.row).filter(Boolean),publicIds=new Set(resolved.map(r=>r.id));
  return enrichAnalyticsProperties(result,[...local.filter(r=>!publicIds.has(String(r.id))),...resolved]);
 }
 return {resolve};
}
