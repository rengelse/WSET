/** Profile-based catalog targets. Never accept renderer-supplied commands, SQL or paths. */
import {readFile} from 'node:fs/promises';
import {randomBytes,createHash} from 'node:crypto';
import {databaseTarget,validDatabaseTarget,serviceWeb,catalogEndpoint} from './service-target.mjs';
export {catalogEndpoint};
import {assertDevelopmentTarget} from './server-lifecycle.mjs';
export const catalogIds=Object.freeze(['furniture','rentals']);
export const isCatalogService=id=>catalogIds.includes(id);
export function catalogTarget(id){if(!isCatalogService(id))throw Error('Ukjent katalogtjeneste.');return {host:'mysql-cbpms.alwaysdata.net',port:3306,database:`cbpms_${id}_dev`,url:`https://cbpms.alwaysdata.net/api/${id}-v1/index.php`};}
export function catalogCompatible(id,row){return isCatalogService(id)&&validDatabaseTarget(row);}
export function catalogSavedURL(id,profile,saved){if(saved?.url)return catalogEndpoint(id,saved.url);if(profile?.username==='cbpms'&&/(^|\.)alwaysdata\.net$/i.test(profile.host||'')&&(!profile.accountRoot||['/','/home/cbpms'].includes(profile.accountRoot))&&(profile.webRoot||'www')==='www')return catalogTarget(id).url;return '';}
export function catalogDatabaseKey(row){return createHash('sha256').update(JSON.stringify(databaseTarget(row,{password:true}))).digest('hex');}
export function catalogVerified(id,profile,row,saved){
 if(!saved?.verified||!catalogCompatible(id,row)||!catalogSavedURL(id,profile,saved))return false;
 if(saved.databaseKey)return saved.databaseKey===catalogDatabaseKey(row);
 const old=catalogTarget(id);
 return !saved.url&&catalogSavedURL(id,profile,saved)===old.url&&row.host===old.host&&row.port===old.port&&row.database===old.database;
}
export const newCatalogToken=()=>randomBytes(32).toString('hex');
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const file=name=>readFile(new URL('../runtime/catalog-service/'+name,import.meta.url),'utf8');
export async function catalogCommand(){
 const [installer,runtime,common,furniture,rentals,manager,rentalManager]=await Promise.all(['install.php','api.php','schema.sql','furniture.sql','rentals.sql','furniture-manage.php','rentals-manage.php'].map(file));
 const encode=s=>"base64_decode('"+Buffer.from(s).toString('base64')+"')";
 const code='$csRentalManager='+encode(rentalManager)+';$csFurnitureManager='+encode(manager)+';$csRuntime='+encode(runtime)+';$csSchema=[\'furniture\'=>'+encode(common+'\n'+furniture)+',\'rentals\'=>'+encode(common+'\n'+rentals)+'];'+installer.replace(/^<\?php\s*/,'');
 return "php -d display_errors=0 -r '"+code.replaceAll("'","'\"'\"'")+"'";
}
export async function catalogOperation(id,{session,profile,account,web,row,projectId,token,url,action}){
 assertDevelopmentTarget(profile,account);
 serviceWeb(account,web);catalogEndpoint(id,url);databaseTarget(row,{password:true});
 if(web!==account+'/'+(profile.webRoot||'www')||session.fingerprint!==profile.fingerprint||!catalogCompatible(id,row)||!uuid.test(projectId||'')||!/^[a-f0-9]{64}$/.test(token||'')||!['check','install'].includes(action)||typeof row.password!=='string'||!row.password||Buffer.byteLength(row.password)>2048||row.password.includes('\0'))throw Error('Ugyldig katalogmål eller databaseprofil.');
 if(typeof session.catalogProvision!=='function')throw Error('Verifisert SSH med PHP CLI kreves.');
 const payload=Buffer.from(JSON.stringify({service:id,action,projectId,account,web,...databaseTarget(row,{password:true}),token}));let result;
 try{result=JSON.parse((await session.catalogProvision(payload)).toString('utf8'));}catch{throw Error('Privat katalogkontroll feilet. Utfallet kan være ukjent; kontroller før nytt forsøk.');}finally{payload.fill(0);}
 if(result?.ok!==true)throw Error('Katalogtjeneste: '+(typeof result?.code==='string'&&/^[A-Z_]{2,64}$/.test(result.code)?result.code:'INVALID_RESPONSE'));
 if(result.service!==id||!(['1.0.0','1.1.0','1.2.0','1.2.1','1.2.2','1.2.3'].includes(result.version))||!['empty','schemaReady','runtime','config','gateway'].every(k=>typeof result[k]==='boolean')||result.empty&&result.schemaReady||action==='install'&&(result.version!=='1.2.3'||!result.schemaReady||!result.runtime||!result.config||!result.gateway))throw Error('Ugyldig installasjonsstatus.');
 return {empty:result.empty,schemaReady:result.schemaReady,runtime:result.runtime,config:result.config,gateway:result.gateway,serviceVersion:result.schemaReady?result.version:null,api:'Ikke verifisert'};
}
export async function verifyCatalog(id,projectId,token,endpoint,fetcher=fetch){
 const url=catalogEndpoint(id,endpoint)+'?route=health';let r;
 try{r=await fetcher(url,{redirect:'error',signal:AbortSignal.timeout(12000),headers:{'X-WSET-Token':token,Accept:'application/json'}});if(!r.ok)throw Error();const reader=r.body?.getReader();if(!reader)throw Error();const chunks=[];let size=0;try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096)throw Error();chunks.push(Buffer.from(value));}}finally{await reader.cancel().catch(()=>{});}const v=JSON.parse(Buffer.concat(chunks).toString('utf8'));if(v.service!==id||v.projectId!==projectId||v.version!=='1.0.0'||v.schemaVersion!==1)throw Error();return true;}catch{throw Error('API kunne ikke verifiseres via HTTPS. Kontroller PHP/gateway og tilkobling.');}
}
