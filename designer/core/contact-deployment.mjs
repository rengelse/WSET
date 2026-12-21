/** Contact-only deployment validation and live verification. No credentials in reports. */
import {createHash,randomUUID} from 'node:crypto';
import {readFile,writeFile,mkdir,rename,rm,lstat} from 'node:fs/promises';
import {join,posix} from 'node:path';
import {normalizeSmtp} from './contact-smtp.mjs';
import {remoteBytes,readPublicationOwnership} from './publication-transaction.mjs';
export const contactVendorFiles=['autoload.php','phpmailer/phpmailer/src/PHPMailer.php','phpmailer/phpmailer/src/SMTP.php','phpmailer/phpmailer/src/Exception.php'];
export const contactPublicFiles=['api/contact.php','api/contact-public.php'];
export const contactPrivateFiles=['app/contact/contact-lib.php',...contactVendorFiles.map(x=>'vendor/'+x)];
export const hasManagedSmtpFields=settings=>['host','username','from','to'].some(key=>typeof settings?.[key]==='string'&&settings[key].trim());
export const smtpSettings=site=>normalizeSmtp({...site.contactForm?.smtp,from:site.contactForm?.smtp?.from||site.brand?.email,to:site.contactForm?.smtp?.to||site.brand?.email});
const hash=b=>createHash('sha256').update(b).digest('hex');
export function contactFingerprint(site){return hash(JSON.stringify({mode:site.contactForm?.mode,settings:site.contactForm?.smtp,brandEmail:site.brand?.email}));}
export async function checkContactDependencies(root,site){
 if(site.contactForm?.mode!=='smtp')return;
 // Server-managed legacy SMTP remains supported. New managed settings must be complete.
 if(hasManagedSmtpFields(site.contactForm?.smtp))smtpSettings(site);
 for(const name of contactVendorFiles){const file=join(root,'server','contact','vendor',...name.split('/'));let info;try{info=await lstat(file);}catch{}if(!info?.isFile()||info.size===0)throw Error('Kontaktskjema: PHPMailer mangler i malen. Bruk en oppdatert mal med komplett, versjonslåst server/contact/vendor. Ingen nettsidefiler er publisert.');}
}
export function assertContactArchives(pub,priv,site){
 for(const name of [...pub.keys(),...priv.keys()])if(/(?:^|\/)cbpm-contact-config\.php$/i.test(name))throw Error('Privat SMTP-konfigurasjon skal aldri inngå i eksportarkivet.');
 if(site.contactForm?.mode!=='smtp')return;
 for(const name of contactPublicFiles)if(!pub.get(name)?.length)throw Error('Kontaktskjema: offentlig eksport mangler '+name);
 for(const name of contactPrivateFiles)if(!priv.get(name)?.length)throw Error('Kontaktskjema: privat eksport mangler '+name);
}
export async function checkContactOwner(session,target,owner,staging,{requireOwned=false}={}){
 let doc;try{({doc}=await readPublicationOwnership(session,target,owner,staging,{required:requireOwned}));}catch(error){if(error.message.includes("tilhører et annet prosjekt eller webrot"))throw Error("SMTP: kontomappen tilhører et annet nettsted eller webrot: "+target.web);throw error;}
 if(!doc){const old=await remoteBytes(session,posix.join(target.account,'cbpm-contact-config.php'),staging,10000,target.account);if(old!==null)throw Error('Eksisterende SMTP-konfigurasjon uten WSET-eierskap. Behold den som serveradministrert oppsett eller avklar eierskap før installasjon.');}
}
export async function contactRepairRow(session,target,owner,bytes,staging){
 await checkContactOwner(session,target,owner,staging,{requireOwned:true});
 for(const [base,names] of [[target.web,contactPublicFiles],[target.account,contactPrivateFiles]])for(const name of names){const b=await remoteBytes(session,posix.join(base,name),staging,4*1024*1024,target.account);if(!b?.length)throw Error('Kontaktskjema mangler på webhotellet: '+name+'. Publiser komplett nettside først.');}
 const dest=posix.join(target.account,'cbpm-contact-config.php'),old=await remoteBytes(session,dest,staging,10000,target.account),id=randomUUID(),source=join(staging,id);
 await writeFile(source,bytes,{flag:'wx',mode:0o600});
 return {id,dest,source,type:'file',policy:'replace',private:true,contactSecret:true,size:bytes.length,sourceHash:hash(bytes),expectedHash:old===null?null:hash(old),status:'waiting'};
}
export function createContactVerificationStore(root){
 const file=id=>join(root,hash(String(id))+'.json');
 return {async read(id,site,origin){try{const r=JSON.parse(await readFile(file(id),'utf8'));return r.fingerprint===contactFingerprint(site)&&r.origin===origin?r:null;}catch{return null;}},async clear(id){await rm(file(id),{force:true});},async save(id,site,origin,result){await mkdir(root,{recursive:true,mode:0o700});const dest=file(id),tmp=dest+'.'+randomUUID()+'.tmp';const r={fingerprint:contactFingerprint(site),origin,at:new Date().toISOString(),state:result.state,reference:result.reference||null};try{await writeFile(tmp,JSON.stringify(r),{flag:'wx',mode:0o600});await rename(tmp,dest);}finally{await rm(tmp,{force:true});}return r;}};
}
/** Explicit one-shot test of the real public form, no SMTP secret sent. No redirects/retries. */
export async function testPublishedContact({origin,site,send=false,fetcher=fetch}){
 const url=new URL(origin);if(url.protocol!=='https:'||url.origin!==origin||url.username||url.password||url.port)throw Error('Oppgi nettstedets HTTPS-domene.');
 const reference='WSET-'+randomUUID().slice(0,12);const options={method:send?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(35000),headers:{Accept:'application/json'}};
 if(send){const sender=String(site.contactForm?.smtp?.from||site.brand?.email||'').trim();if(!/^[^\s@\x00-\x1f]+@[^\s@\x00-\x1f]+\.[^\s@\x00-\x1f]+$/.test(sender))throw Error('Oppgi gyldig bedrifts-e-post før test.');options.headers['Content-Type']='application/json';options.headers.Origin=origin;options.body=JSON.stringify({name:'WSET kontaktskjema test',email:sender,phone:'',service:'WSET SMTP test',message:'Test av publisert kontaktskjema. Referanse: '+reference,locale:site.defaultLanguage||'no',website:'',property_ids:'',consent:true});}
 try{const response=await fetcher(new URL('/api/contact.php',url),options);if(response.status===404){await response.body?.cancel();return {state:'missing'};}if(!/^application\/json\b/i.test(response.headers.get('content-type')||'')){await response.body?.cancel();return {state:'unexpected-response'};}
 const reader=response.body?.getReader();if(!reader)return {state:'unexpected-response'};let chunks=[],length=0;try{while(true){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>4096){await reader.cancel();return {state:'unexpected-response'};}chunks.push(Buffer.from(value));}}finally{reader.releaseLock();}
 let body;try{body=JSON.parse(Buffer.concat(chunks).toString());}catch{return {state:'unexpected-response'};}
 if(!send&&response.status===405&&body?.ok===false)return {state:'endpoint-ready'};
 if(send&&response.status===200&&body?.ok===true)return {state:'form-accepted',reference};
 return {state:({404:'missing',422:'invalid-form',429:'rate-limited',502:'smtp-failed',503:'backend-unavailable'})[response.status]||'unexpected-response'};
 }catch{return {state:'network-unknown'};}
}
