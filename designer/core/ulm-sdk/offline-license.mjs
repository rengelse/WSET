import {createPublicKey} from 'node:crypto';
import {publicString,publicKey,sha256,verified} from './protocol.mjs';
const DAY=86400000, DOMAIN='ULM offline license v1';
const check=(ok,message)=>{if(!ok)throw Error(message)};
const string=x=>typeof x==='string'&&x.length>0&&x.length<=256;
const code=x=>typeof x==='string'&&/^[a-z][a-z0-9.-]{0,63}$/.test(x);
const codes=x=>Array.isArray(x)&&x.length<=10000&&x.every(code)&&new Set(x).size===x.length;
const time=x=>Number.isSafeInteger(x)&&x>0;
// The caller must supply a pinned server key, local authenticated account ID, and protected installation key.
export function verifyOfflineLicense(envelope,{signingKey,identity,program,userId,now=Date.now()}){
 check(identity?.type==='private'&&identity.asymmetricKeyType==='ed25519','Enhetsnøkkel kreves.');
 const k=publicKey(signingKey),installation=sha256(Buffer.from(publicString(createPublicKey(identity)),'base64url'));
 const c=envelope?.claims;
 check(c&&envelope.keyId===sha256(Buffer.from(signingKey,'base64url'))&&verified(k,DOMAIN,c,envelope.signature),'Ugyldig lisenssignatur.');
 check(c.schemaVersion===1&&code(program)&&string(userId)&&c.program===program&&c.userId===userId&&c.installation===installation&&[c.id,c.licenseId,c.deviceId].every(string),'Lisensbeviset tilhører en annen konto, enhet eller et annet program.');
 check([now,c.issuedAt,c.refreshAt,c.expiresAt].every(time)&&c.issuedAt<=now&&c.issuedAt<c.expiresAt&&c.issuedAt<c.refreshAt&&c.refreshAt<=c.expiresAt&&c.expiresAt-c.issuedAt<=90*DAY,'Ugyldig lisensperiode eller systemklokke.');
 check(c.syncAt===undefined||time(c.syncAt)&&c.syncAt>c.issuedAt&&c.syncAt<=c.refreshAt,'Ugyldig synkroniseringsintervall.');
 check(now<c.expiresAt,'Lokalt lisensbevis er utløpt.');
 check(c.accountType&&[1,2,3].includes(c.accountType.slot)&&string(c.accountType.name)&&codes(c.features)&&codes(c.modules),'Ugyldige lisensrettigheter.');
 check(c.templates===undefined||(Array.isArray(c.templates)&&c.templates.length<=10000&&c.templates.every(id=>typeof id==='string'&&/^[a-z][a-z0-9.-]{0,128}$/.test(id))&&new Set(c.templates).size===c.templates.length),'Ugyldige maltildelinger.');
 check(c.projectPackages===undefined||(Array.isArray(c.projectPackages)&&c.projectPackages.length<=10000&&c.projectPackages.every(id=>typeof id==='string'&&/^[a-z][a-z0-9.-]{0,128}$/.test(id))&&new Set(c.projectPackages).size===c.projectPackages.length),'Ugyldige prosjekttildelinger.');
 check(c.authentication===undefined||(/^[a-f0-9]{64}$/.test(c.authentication?.revision)&&typeof c.authentication.allowPin==='boolean'),'Ugyldig autentiseringsrevisjon.');
 return {claims:structuredClone(c),refreshDue:now>=c.refreshAt,syncDue:now>=(c.syncAt??c.refreshAt)};
}
// A single account-scoped, encrypted vault record. Serialize all mutations within one process.
// The caller must enforce single-writer access across processes and independently authenticate the user.
export class OfflineLicenseCache{
 #tail=Promise.resolve();#context;#vault;#clock;
 constructor({vault,signingKey,identity,program,userId,clock=Date.now}){
  check(vault&&typeof vault.read==='function'&&typeof vault.write==='function','Beskyttet lisenslager kreves.');
  check(code(program)&&string(userId),'Program og bruker kreves.');publicKey(signingKey);
  this.#vault=vault;this.#context={signingKey,identity,program,userId};this.#clock=clock;
 }
 #run(fn){const task=this.#tail.then(fn);this.#tail=task.catch(()=>{});return task;}
 #validate(record,now){check(record===null||record?.version===1&&time(record.lastSeen)&&Number.isSafeInteger(record.latestIssuedAt)&&record.latestIssuedAt>=0,'Ugyldig lokalt lisenslager.');check(time(now)&&(!record||now>=record.lastSeen),'Systemklokken er stilt tilbake. Serververifisering kreves.');}
 accept(envelope){return this.#run(async()=>{const old=await this.#vault.read(),now=this.#clock();this.#validate(old,now);const result=verifyOfflineLicense(envelope,{...this.#context,now});check(!old||result.claims.issuedAt>old.latestIssuedAt,'Et eldre eller allerede brukt lisensbevis kan ikke erstatte lokal status.');await this.#vault.write({version:1,lastSeen:now,latestIssuedAt:result.claims.issuedAt,envelope:structuredClone(envelope)});return result;});}
 read(){return this.#run(async()=>{const record=await this.#vault.read(),now=this.#clock();this.#validate(record,now);if(!record?.envelope)return null;const result=verifyOfflineLicense(record.envelope,{...this.#context,now});check(result.claims.issuedAt===record.latestIssuedAt,'Lokalt lisenslager er inkonsistent.');await this.#vault.write({...record,lastSeen:now});return result;});}
 // A signed, nonce-bound decision may only replace the exact lease that was sent.
 applyRenewal(response,{nonce,previousId}){return this.#run(async()=>{
  const old=await this.#vault.read(),now=this.#clock();this.#validate(old,now);
  const d=response?.decision,c=old?.envelope?.claims;
  check(c&&c.id===previousId,'Lisensstatus er endret under synkronisering.');
  check(d&&response.keyId===sha256(Buffer.from(this.#context.signingKey,'base64url'))&&verified(publicKey(this.#context.signingKey),'ULM offline refresh response v1',d,response.signature),'Ugyldig signatur på lisenssvar.');
  check(d.schemaVersion===1&&d.nonce===nonce&&d.previousId===c.id&&['program','userId','licenseId','deviceId','installation'].every(k=>d[k]===c[k])&&time(d.serverTime)&&d.serverTime>=c.issuedAt,'Lisenssvaret tilhører en annen forespørsel.');
  if(d.status==='renewed'){
   const next=verifyOfflineLicense(d.lease,{...this.#context,now});
   check(d.reason===null&&next.claims.licenseId===c.licenseId&&next.claims.deviceId===c.deviceId&&next.claims.issuedAt>old.latestIssuedAt&&next.claims.issuedAt<=d.serverTime,'Ugyldig eller eldre lisensfornyelse.');
   await this.#vault.write({version:1,lastSeen:now,latestIssuedAt:next.claims.issuedAt,envelope:structuredClone(d.lease)});
   return {status:'renewed',...next};
  }
  check(['revoked','reauthenticate'].includes(d.status)&&d.lease===null&&string(d.reason),'Ukjent lisensstatus.');
  await this.#vault.write({version:1,lastSeen:now,latestIssuedAt:old.latestIssuedAt,envelope:null});
  return {status:d.status,reason:d.reason};
 });}
 // Read the signed credential for renewal. An expired lease is never returned as usable access.
 candidate(){return this.#run(async()=>{
  const record=await this.#vault.read(),now=this.#clock();this.#validate(record,now);if(!record?.envelope)return null;
  const c=record.envelope.claims;check(c&&time(c.issuedAt)&&c.issuedAt<=now,'Ugyldig systemklokke.');
  verifyOfflineLicense(record.envelope,{...this.#context,now:c.issuedAt});check(c.issuedAt===record.latestIssuedAt,'Lokalt lisenslager er inkonsistent.');
  await this.#vault.write({...record,lastSeen:now});return {envelope:structuredClone(record.envelope),refreshDue:now>=c.refreshAt,syncDue:now>=(c.syncAt??c.refreshAt)};
 });}
 // Explicit denial received by the host must call invalidate; a network failure must not call it.
 invalidate(){return this.#run(async()=>{const record=await this.#vault.read(),now=this.#clock();this.#validate(record,now);await this.#vault.write({version:1,lastSeen:now,latestIssuedAt:Math.max(now,record?.latestIssuedAt??0),envelope:null});});}
}
