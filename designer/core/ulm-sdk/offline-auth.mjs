import {randomBytes,scrypt,timingSafeEqual,createPublicKey,createHmac} from 'node:crypto';
import {promisify} from 'node:util';
import {publicString,sha256,signed} from './protocol.mjs';
const derive=promisify(scrypt),check=(ok,msg)=>{if(!ok)throw Error(msg)};
const validPassword=x=>typeof x==='string'&&[...x].length>=8&&x.length<=1024;
const validPin=x=>typeof x==='string'&&/^\d{6,12}$/.test(x)&&!/^([0-9])\1+$/.test(x)&&!['123456','654321','12345678','87654321','123456789','987654321'].includes(x);
const revision=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const time=x=>Number.isSafeInteger(x)&&x>=0;
const fail=()=>{throw Error('Lokal innlogging feilet. Kontroller innloggingsmetode og kode.')};
// Main-process only. Auth vault and license cache must each have a single writer, scoped to server, user and program.
export class OfflineAuthentication{
 #vault;#cache;#clock;#scope;#pepper;#queue=Promise.resolve();#session=null;
 constructor({vault,cache,identity,signingKey,program,userId,clock=Date.now}){
  check(vault&&typeof vault.read==='function'&&typeof vault.write==='function'&&cache&&typeof cache.read==='function'&&typeof cache.accept==='function','Beskyttet autentiseringslager kreves.');
  check(identity?.type==='private'&&identity.asymmetricKeyType==='ed25519'&&typeof program==='string'&&typeof userId==='string'&&typeof signingKey==='string','Enhets- og kontobinding kreves.');
  this.#scope={program,userId,server:sha256(Buffer.from(signingKey,'base64url')),installation:sha256(Buffer.from(publicString(createPublicKey(identity)),'base64url'))};
  this.#pepper=Buffer.from(signed(identity,'ULM local credential pepper v1',this.#scope),'base64url');
  this.#vault=vault;this.#cache=cache;this.#clock=clock;
 }
 #run(fn){const p=this.#queue.then(fn);this.#queue=p.catch(()=>{});return p;}
 #now(){const n=this.#clock();check(time(n)&&n>0,'Ugyldig systemklokke.');return n;}
 async #lease(){const r=await this.#cache.read();check(r?.claims&&revision(r.claims.authentication?.revision)&&Object.entries(this.#scope).filter(([k])=>k!=='server').every(([k,v])=>r.claims[k]===v),'Ny aktivering kreves.');return r;}
 async #hash(secret,salt,method){const input=createHmac('sha256',this.#pepper).update(method+'\0'+secret).digest();try{return Buffer.from(await derive(input,Buffer.from(salt,'hex'),32,{N:32768,r:8,p:1,maxmem:64*1024*1024}));}finally{input.fill(0);}}
 async #make(secret,method){const salt=randomBytes(32).toString('hex');return {salt,hash:(await this.#hash(secret,salt,method)).toString('hex')};}
 #validVerifier(v){return !!v&&/^[a-f0-9]{64}$/.test(v.salt)&&/^[a-f0-9]{64}$/.test(v.hash);}
 async #record(lease){const r=await this.#vault.read(),now=this.#now();check(r?.version===1&&Object.entries(this.#scope).every(([k,v])=>r.scope?.[k]===v)&&r.revision===lease.claims.authentication.revision&&this.#validVerifier(r.password)&&(!r.pin||this.#validVerifier(r.pin))&&time(r.lastSeen)&&time(r.passwordFailures)&&time(r.pinFailures)&&time(r.passwordRetryAt),'Ny autentisering mot server kreves.');check(now>=r.lastSeen,'Systemklokken er stilt tilbake.');return r;}
 // Requires a live, device-proved LicenseClient session AND server verification of the supplied password.
 enroll({client,password,pin=null}){return this.#run(async()=>{
  this.#session=null;check(validPassword(password)&&(!pin||validPin(pin)),'Ugyldig passord eller PIN (6–12 sifre, ikke en enkel tallrekke).');
  const envelope=await client.enrollOfflineAuthentication(password);
  const c=envelope?.claims;check(revision(c?.authentication?.revision)&&Object.entries(this.#scope).filter(([k])=>k!=='server').every(([k,v])=>c[k]===v),'Ugyldig autentiseringsbevis.');
  const prior=await this.#vault.read();const keepPin=prior?.revision===c.authentication.revision&&Object.entries(this.#scope).every(([k,v])=>prior.scope?.[k]===v)&&this.#validVerifier(prior.pin);const passwordVerifier=await this.#make(password,'password');const pinVerifier=c.authentication.allowPin?(pin?await this.#make(pin,'pin'):keepPin?prior.pin:null):null;
  check(!pin||pinVerifier,'PIN er deaktivert av administrator.');
  const lease=await this.#cache.accept(envelope);
  await this.#vault.write({version:1,scope:this.#scope,revision:lease.claims.authentication.revision,password:passwordVerifier,pin:pinVerifier,lastSeen:this.#now(),passwordFailures:0,pinFailures:0,passwordRetryAt:0});
  return {enrolled:true,pinEnabled:!!pinVerifier};
 });}
 login({method='password',secret}){return this.#run(async()=>{
  this.#session=null;const lease=await this.#lease(),r=await this.#record(lease),now=this.#now();
  check(['password','pin'].includes(method),'Ukjent innloggingsmetode.');
  if(!lease.claims.authentication.allowPin&&r.pin){r.pin=null;r.pinFailures=0;await this.#vault.write({...r,lastSeen:now});}
  if(method==='pin'&&(!r.pin||r.pinFailures>=5))throw Error('PIN er sperret eller ikke aktivert. Bruk passord.');
  if(method==='password'&&now<r.passwordRetryAt)throw Error('For mange forsøk. Vent før nytt passordforsøk.');
  const v=r[method],format=method==='pin'?typeof secret==='string'&&/^\d{6,12}$/.test(secret):validPassword(secret);
  // Record the attempt before verification, so terminating the process cannot skip the counter.
  const field=method+'Failures';r[field]=Math.min(100,r[field]+1);r.lastSeen=now;
  if(method==='password'&&r[field]>=5)r.passwordRetryAt=now+Math.min(3600000,30000*2**Math.min(7,r[field]-5));
  await this.#vault.write(r);
  if(!format||!timingSafeEqual(await this.#hash(secret,v.salt,method),Buffer.from(v.hash,'hex')))fail();
  // Check again after the slow KDF, including revocation that may have arrived while authenticating.
  const latest=await this.#lease();check(latest.claims.authentication.revision===r.revision&&(method!=='pin'||latest.claims.authentication.allowPin),'Ny autentisering kreves.');
  r[field]=0;if(method==='password'){r.passwordRetryAt=0;r.pinFailures=0;}r.lastSeen=this.#now();await this.#vault.write(r);
  this.#session={revision:r.revision,method};return latest;
 });}
 access(){return this.#run(async()=>{if(!this.#session)return null;try{const lease=await this.#lease();check(lease.claims.authentication.revision===this.#session.revision&&(this.#session.method!=='pin'||lease.claims.authentication.allowPin),'Ny autentisering kreves.');return lease;}catch(e){this.#session=null;throw e;}});}
 status(){return this.#run(async()=>{try{const lease=await this.#lease(),r=await this.#record(lease);return {available:true,enrolled:true,enabled:!!r.pin&&r.pinFailures<5&&lease.claims.authentication.allowPin,locked:!!r.pin&&r.pinFailures>=5&&lease.claims.authentication.allowPin};}catch{return {available:true,enrolled:false,enabled:false,locked:false};}});}
 logout(){return this.#run(async()=>{this.#session=null;});}
 // Local PIN removal/replacement is allowed only following a fresh password login.
 setPin({password,pin=null}){return this.#run(async()=>{
  this.#session=null;const lease=await this.#lease(),r=await this.#record(lease),now=this.#now();
  check(!pin||lease.claims.authentication.allowPin&&validPin(pin),'PIN er ikke tillatt eller ugyldig.');
  check(now>=r.passwordRetryAt,'For mange forsøk. Vent før nytt passordforsøk.');
  r.passwordFailures=Math.min(100,r.passwordFailures+1);r.lastSeen=now;if(r.passwordFailures>=5)r.passwordRetryAt=now+Math.min(3600000,30000*2**Math.min(7,r.passwordFailures-5));await this.#vault.write(r);
  if(!validPassword(password)||!timingSafeEqual(await this.#hash(password,r.password.salt,'password'),Buffer.from(r.password.hash,'hex')))fail();
  const latest=await this.#lease();check(latest.claims.authentication.revision===r.revision&&(!pin||latest.claims.authentication.allowPin),'Ny autentisering kreves.');
  r.pin=pin?await this.#make(pin,'pin'):null;r.pinFailures=0;r.passwordFailures=0;r.passwordRetryAt=0;r.lastSeen=this.#now();await this.#vault.write(r);return {pinEnabled:!!r.pin};
 });}
}
