'use strict';
// Host-owned implementation. Module ZIP is a signed entitlement descriptor, never executable code.
const {randomBytes,randomUUID,randomInt,scrypt,createCipheriv,createDecipheriv}=require('node:crypto');
const {promisify}=require('node:util');
const fs=require('node:fs/promises');
const {dirname}=require('node:path');
const derive=promisify(scrypt),idleMs=15*60*1000,maxBytes=8*1024*1024;
const categories=['Server / FTP','SMTP','XML / REDSP','Analytics','Domene / DNS','API-nøkler','Egne oppføringer'];
const legacySchema='wset-password-vault-v1',pinSchema='wset-password-vault-v2',legacyKdf='scrypt-65536-8-1',pinKdf='scrypt-65536-8-1-os-key';
const pinCode=code=>{if(typeof code!=='string'||!/^\d{6}$/.test(code))throw Error('PIN-koden må bestå av nøyaktig 6 sifre.');return code;};
const invalid=()=>Error('Feil kode eller ugyldig passordhvelv.');
function passcode(code){if(typeof code!=='string'||code.length<12||code.length>256)throw Error('Hovedkoden må ha mellom 12 og 256 tegn.');return code;}
function field(v,n){if(typeof v!=='string'||v.length>n||v.includes('\0'))throw Error('Ugyldig felt i passordhvelvet.');return v;}
function entry(v,id){if(!v||!categories.includes(v.category))throw Error('Ugyldig kategori.');const name=field(v.name,200).trim();if(!name)throw Error('Oppgi navn.');const password=field(v.password,4096);if(!password)throw Error('Oppgi passord eller tilgangsnøkkel.');return {id,name,category:v.category,project:field(v.project??'',200),username:field(v.username??'',500),password,host:field(v.host??'',2048),note:field(v.note??'',4096)};}
function decodeEnvelope(raw){if(!Buffer.isBuffer(raw)||raw.length>maxBytes)throw invalid();const e=JSON.parse(raw.toString('utf8'));const legacy=e?.schema===legacySchema&&e.kdf===legacyKdf,pin=e?.schema===pinSchema&&e.kdf===pinKdf&&typeof e.sealed==='string'&&e.sealed.length>0&&e.sealed.length<=8192;if(!(legacy||pin)||!/^([a-f0-9]{32})$/.test(e.salt)||!/^([a-f0-9]{24})$/.test(e.iv)||!/^([a-f0-9]{32})$/.test(e.tag)||typeof e.data!=='string'||! /^[A-Za-z0-9+/]+={0,2}$/.test(e.data))throw invalid();return e;}
const deriveKey=(code,salt)=>derive(code,Buffer.from(salt,'hex'),32,{N:65536,r:8,p:1,maxmem:96*1024*1024});
const keyFor=(code,salt)=>deriveKey(passcode(code),salt);
function encrypt(rows,key,salt,sealed=null){const schema=sealed?pinSchema:legacySchema,iv=randomBytes(12),c=createCipheriv('aes-256-gcm',key,iv);c.setAAD(Buffer.from(schema));const data=Buffer.concat([c.update(JSON.stringify(rows),'utf8'),c.final()]);const bytes=Buffer.from(JSON.stringify({schema,kdf:sealed?pinKdf:legacyKdf,salt,...(sealed?{sealed}:{}),iv:iv.toString('hex'),tag:c.getAuthTag().toString('hex'),data:data.toString('base64')}));if(bytes.length>maxBytes)throw Error('Passordhvelvet er fullt.');return bytes;}
function decrypt(e,key){try{const d=createDecipheriv('aes-256-gcm',key,Buffer.from(e.iv,'hex'));d.setAAD(Buffer.from(e.schema));d.setAuthTag(Buffer.from(e.tag,'hex'));const rows=JSON.parse(Buffer.concat([d.update(Buffer.from(e.data,'base64')),d.final()]).toString('utf8'));if(!Array.isArray(rows)||rows.length>1000||new Set(rows.map(r=>r.id)).size!==rows.length)throw invalid();return rows.map(r=>{if(!/^[a-f0-9-]{36}$/.test(r.id))throw invalid();return entry(r,r.id);});}catch{throw invalid();}}
async function readBounded(file){const stat=await fs.lstat(file);if(!stat.isFile()||stat.isSymbolicLink()||stat.size>maxBytes)throw invalid();return fs.readFile(file);}
async function atomic(file,bytes){await fs.mkdir(dirname(file),{recursive:true,mode:0o700});const tmp=file+'.'+randomUUID()+'.tmp';try{await fs.writeFile(tmp,bytes,{flag:'wx',mode:0o600,flush:true});await fs.rename(tmp,file);}finally{await fs.rm(tmp,{force:true});}}
function generatePassword(){const groups=['ABCDEFGHJKLMNPQRSTUVWXYZ','abcdefghijkmnopqrstuvwxyz','23456789','!@#$%&*+-=?'];const all=groups.join('');let result=groups.map(s=>s[randomInt(s.length)]);while(result.length<24)result.push(all[randomInt(all.length)]);for(let i=result.length-1;i>0;i--){const j=randomInt(i+1);[result[i],result[j]]=[result[j],result[i]];}return result.join('');}
function createPasswordVault(file,{clock=Date.now,timeout=idleMs,secureStorage}={}){
 let key=null,salt=null,sealed=null,rows=[],until=0,timer,epoch=0;
 const attemptsFile=file+'.attempts';
 function requireSecure(){if(!secureStorage?.available?.())throw Error('Sikker nøkkellagring er ikke tilgjengelig. Password Vault kan ikke åpnes.');}
 function lock(){epoch++;clearTimeout(timer);key?.fill(0);key=null;salt=null;sealed=null;rows=[];until=0;}
 function active(){if(key&&clock()>=until)lock();return !!key;}
 function touch(){if(!active())throw Error('Passordhvelvet er låst.');requireSecure();until=clock()+timeout;clearTimeout(timer);timer=setTimeout(lock,timeout);timer.unref?.();}
 function check(serial){if(epoch!==serial||!active())throw Error('Passordhvelvet er låst.');}
 function sameEpoch(serial){if(epoch!==serial)throw Error('Passordhvelvet er låst.');}
 async function envelope(){try{return decodeEnvelope(await readBounded(file));}catch(e){if(e.code==='ENOENT')return null;throw e;}}
 async function attempts(){requireSecure();let raw;try{raw=await readBounded(attemptsFile);}catch(e){if(e.code==='ENOENT')return {failures:0,until:0};throw e;}try{const a=JSON.parse(secureStorage.unseal(raw.toString('utf8')));if(!Number.isSafeInteger(a.failures)||a.failures<0||a.failures>32||!Number.isSafeInteger(a.until)||a.until<0)throw invalid();return a;}catch{throw Error('Sikkerhetsstatus for passordhvelvet kan ikke leses.');}}
 async function writeAttempts(a){await atomic(attemptsFile,Buffer.from(secureStorage.seal(JSON.stringify(a))));}
 async function attemptReady(){const a=await attempts();if(clock()<a.until)throw Error('For mange forsøk. Prøv igjen om '+Math.ceil((a.until-clock())/1000)+' sekunder.');return a;}
 async function failed(a){const failures=Math.min(32,a.failures+1),delay=failures<3?0:Math.min(300000,5000*2**(failures-3));await writeAttempts({failures,until:Math.trunc(clock()+delay)});throw invalid();}
 async function success(){await writeAttempts({failures:0,until:0});}
 async function pinKey(code,salt,sealed){requireSecure();pinCode(code);const secret=secureStorage.unseal(sealed);if(typeof secret!=='string'||!/^([a-f0-9]{64})$/.test(secret))throw invalid();const input=Buffer.concat([Buffer.from(code,'ascii'),Buffer.from(secret,'hex')]);try{return await deriveKey(input,salt);}finally{input.fill(0);}}
 async function newPin(code,confirm){requireSecure();pinCode(code);if(code!==confirm)throw Error('PIN-kodene er ikke like.');const salt=randomBytes(16).toString('hex'),secret=randomBytes(32);let sealed;try{sealed=secureStorage.seal(secret.toString('hex'));}finally{secret.fill(0);}return {salt,sealed,key:await pinKey(code,salt,sealed)};}
 async function status(){const e=await envelope(),secure=!!secureStorage?.available?.();const a=secure?await attempts():{until:0};if(!secure&&key)lock();return {configured:!!e,authentication:e?.schema===legacySchema?'legacy':'pin',secureStorage:secure,unlocked:active(),expiresAt:key?until:null,retryAfterMs:Math.max(0,a.until-clock())};}
 async function unlock(code,confirm,newCode,newConfirm){if(active())return status();requireSecure();const serial=epoch,a=await attemptReady(),e=await envelope();let next,oldKey,installed=false;try{let nextRows=[];if(e){if(e.schema===legacySchema){passcode(code);pinCode(newCode);if(newCode!==newConfirm)throw Error('PIN-kodene er ikke like.');try{oldKey=await keyFor(code,e.salt);nextRows=decrypt(e,oldKey);}catch{await failed(a);}sameEpoch(serial);next=await newPin(newCode,newConfirm);}else{pinCode(code);try{oldKey=await pinKey(code,e.salt,e.sealed);nextRows=decrypt(e,oldKey);}catch{await failed(a);}next={key:oldKey,salt:e.salt,sealed:e.sealed};oldKey=null;}}else next=await newPin(code,confirm);
 sameEpoch(serial);if(!e||e.schema===legacySchema)await atomic(file,encrypt(nextRows,next.key,next.salt,next.sealed));sameEpoch(serial);await success();sameEpoch(serial);key=next.key;salt=next.salt;sealed=next.sealed;rows=nextRows;installed=true;until=clock()+timeout;touch();return status();}finally{oldKey?.fill(0);if(!installed)next?.key.fill(0);}}
 function list(){touch();return rows.map(({password,...r})=>r);}
 function reveal(id){touch();const r=rows.find(r=>r.id===id);if(!r)throw Error('Oppføringen finnes ikke.');return r.password;}
 async function commit(next){touch();const serial=epoch;const bytes=encrypt(next,key,salt,sealed);await atomic(file,bytes);check(serial);rows=next;}
 async function save(v){touch();const old=v.id?rows.find(r=>r.id===v.id):null;if(v.id&&!old)throw Error('Oppføringen finnes ikke.');if(!old&&rows.length>=1000)throw Error('Passordhvelvet er fullt.');const r=entry({...v,password:v.password||old?.password||''},old?.id||randomUUID());await commit([...rows.filter(x=>x.id!==r.id),r]);return list();}
 async function remove(id){touch();if(!rows.some(r=>r.id===id))throw Error('Oppføringen finnes ikke.');await commit(rows.filter(r=>r.id!==id));return list();}
 async function changePin(code,newCode,confirm){touch();pinCode(code);pinCode(newCode);if(newCode!==confirm)throw Error('PIN-kodene er ikke like.');const serial=epoch,a=await attemptReady(),e=await envelope();let oldKey,next,installed=false,written=false;try{try{oldKey=await pinKey(code,e.salt,e.sealed);decrypt(e,oldKey);}catch{await failed(a);}check(serial);next=await newPin(newCode,confirm);check(serial);await atomic(file,encrypt(rows,next.key,next.salt,next.sealed));written=true;check(serial);await success();check(serial);key.fill(0);key=next.key;salt=next.salt;sealed=next.sealed;installed=true;touch();}finally{oldKey?.fill(0);if(!installed){next?.key.fill(0);if(written)lock();}}}
 // Portable backups intentionally use an independent strong passphrase, never a six-digit PIN.
 async function backup(code,confirm){touch();passcode(code);if(code!==confirm)throw Error('Kodene for sikkerhetskopien er ikke like.');const serial=epoch,s=randomBytes(16).toString('hex'),k=await keyFor(code,s);try{check(serial);return encrypt(rows,k,s);}finally{k.fill(0);}}
 async function restore(raw,code){touch();const serial=epoch,a=await attemptReady();passcode(code);let k,recovered;try{try{const e=decodeEnvelope(raw);if(e.schema!==legacySchema)throw invalid();k=await keyFor(code,e.salt);recovered=decrypt(e,k);}catch{await failed(a);}check(serial);await commit(recovered);await success();check(serial);return list();}finally{k?.fill(0);}}
 return {status,unlock,changePin,lock,touch,list,reveal,save,remove,backup,restore,generate:()=>{touch();return generatePassword();}};
}
module.exports={createPasswordVault,generatePassword,readBounded,idleMs,categories};
