/** Bounded, process-local cache of parsed XML. No authoritative state is stored here.
 * Callers must hash actual bytes or obtain a freshly verified remote digest before lookup. Values are serialized
 * to prevent mutable review/projection data contaminating later operations. */
import {serialize,deserialize} from 'node:v8';
import {createHash} from 'node:crypto';
export function createPropertyParseCache({maxBytes=64*1024*1024,maxEntries=64}={}){
 const entries=new Map();let used=0,hits=0,misses=0;
 const keyForDigest=(scope,sha)=>{if(!/^[a-f0-9]{64}$/.test(sha))throw Error('Ugyldig XML SHA-256.');return JSON.stringify([scope,sha]);};
 const digest=(scope,bytes)=>keyForDigest(scope,createHash('sha256').update(bytes).digest('hex'));
 function get(key){const b=entries.get(key);if(!b){misses++;return undefined;}hits++;entries.delete(key);entries.set(key,b);return deserialize(b);}
 function put(key,value){const b=serialize(value);if(b.length>maxBytes||maxEntries<1)return;const old=entries.get(key);if(old){used-=old.length;entries.delete(key);}while(entries.size&&(used+b.length>maxBytes||entries.size>=maxEntries)){const first=entries.keys().next().value;used-=entries.get(first).length;entries.delete(first);}entries.set(key,b);used+=b.length;}
 return {digest,keyForDigest,get,put,stats:()=>({hits,misses,entries:entries.size,bytes:used}),clear:()=>{entries.clear();used=hits=misses=0;}};
}
export const propertyParseCache=createPropertyParseCache();
