/** Migration-only reader for encrypted credentials from pre-Property-Service projects. No fetch, write or sync. */
import {readSafeProjectFile} from './safe-project-path.mjs';
import {MAX_PROPERTY_XML_BYTES as max} from './property-xml.mjs';
import {assertFeedUrl} from './xml-http.mjs';
const base='project/.secret-property-url-feeds';
const codeOK=s=>typeof s==='string'&&/^url-[a-f0-9]{24}$/.test(s);
async function read(root,path,limit=max){try{return await readSafeProjectFile(root,path,{maxBytes:limit});}catch(e){if(e.code==='ENOENT')return null;throw e;}}
export async function registry(root){const b=await read(root,base+'/sources.json',max);if(!b)return [];const data=JSON.parse(b);if(!Array.isArray(data)||data.some(s=>!codeOK(s.code)))throw Error('Ugyldig privat XML-kilderegister.');return data.map(s=>({...s,intervalMinutes:1440}));}
const authModes=['none','basic','bearer','apiKey'];
export function cleanAuth(input,previous={mode:'none'}){
 const mode=input.authMode??previous.mode??'none';if(!authModes.includes(mode))throw Error('Ugyldig autentiseringsmetode.');
 if(mode==='none')return {mode};
 const same=previous.mode===mode,secret=String(input.authSecret||'')||(same?previous.secret:'')||'';
 if(!secret||secret.length>4096||/[\x00-\x1f\x7f]/.test(secret))throw Error('Oppgi gyldig passord eller tilgangsnøkkel.');
 if(mode==='basic'){const username=String(input.authUsername||(same?previous.username:'')||'').trim();if(!username||username.length>512||/[:\x00-\x1f\x7f]/.test(username))throw Error('Oppgi gyldig brukernavn (uten kolon).');return {mode,username,secret};}
 if(mode==='bearer'){if(!/^[A-Za-z0-9._~+\/-]+=*$/.test(secret))throw Error('Ugyldig Bearer-token.');return {mode,secret};}
 const header=String(input.authHeader||(same?previous.header:'X-API-Key')||'X-API-Key').trim();
 if(!/^x-[a-z0-9-]{1,63}$/i.test(header)&&!/^api[-_]?key$/i.test(header))throw Error('Bruk en API-nøkkelheader, for eksempel X-API-Key.');
 if(!/^[\x20-\x7e]+$/.test(secret))throw Error('Ugyldig API-nøkkel.');return {mode,header,secret};
}
export async function connection(s,crypt){if(s.needsReconnect)throw Error('Oppgi XML-adresse og eventuell autentisering etter prosjektimport.');if(!s.connectionCipher)return {url:assertFeedUrl(s.url),auth:{mode:'none'}};if(!crypt)throw Error('Sikker nøkkellagring er ikke tilgjengelig.');try{const c=JSON.parse(await crypt.decrypt(s.connectionCipher));if(c.code!==s.code)throw Error();return {url:assertFeedUrl(c.url),auth:cleanAuth({authMode:c.auth.mode,authUsername:c.auth.username,authHeader:c.auth.header,authSecret:c.auth.secret})};}catch{throw Error('XML-kildens tilgangsinformasjon kunne ikke dekrypteres.');}}
export async function vaultFeedPassword(root,code,crypt){const s=(await registry(root)).find(x=>x.code===code);if(!s||s.needsReconnect||!s.connectionCipher||!['basic','apiKey'].includes(s.authMode))return null;const c=await connection(s,crypt);return ['basic','apiKey'].includes(c.auth.mode)?c.auth.secret:null;}

export async function listHistoricalSupplierCredentials(root){return (await registry(root)).filter(s=>!s.needsReconnect&&s.connectionCipher&&['basic','apiKey'].includes(s.authMode)).map(s=>({code:s.code,name:s.name,authMode:s.authMode,authConfigured:true,needsReconnect:false}));}
