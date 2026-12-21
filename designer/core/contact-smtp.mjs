/** Provider-agnostic SMTP configuration. Secrets never enter website.json or generated ZIP files. */
import {createHash, randomUUID} from 'node:crypto';
import {readFile,writeFile,mkdir,rename,rm} from 'node:fs/promises';
import {join} from 'node:path';
import net from 'node:net';
import tls from 'node:tls';

const email=/^[^\s@\x00-\x1f]+@[^\s@\x00-\x1f]+\.[^\s@\x00-\x1f]+$/;
const safeText=(v,n=250)=>typeof v==='string'&&v.length<=n&&!/[\r\n\x00-\x1f\x7f]/.test(v);
export function normalizeSmtp(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Fyll inn SMTP-innstillingene.');
 const host=String(raw.host||'').trim().toLowerCase(),port=Number(raw.port??587),encryption=raw.encryption||'starttls';
 const username=String(raw.username||'').trim(),from=String(raw.from||'').trim(),to=String(raw.to||'').trim();
 if(!safeText(host,253)||!/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?|\[[0-9a-f:.]+\])$/i.test(host)||host.includes('..'))throw Error('Oppgi en gyldig SMTP-server.');
 if(!Number.isInteger(port)||port<1||port>65535)throw Error('SMTP-port må være fra 1 til 65535.');
 if(!['starttls','smtps'].includes(encryption))throw Error('Velg STARTTLS eller SSL/TLS.');
 if(!safeText(username,254)||!username)throw Error('Oppgi SMTP-brukernavn.');
 if(!safeText(from,254)||!email.test(from))throw Error('Oppgi gyldig avsenderadresse.');
 if(!safeText(to,254)||!email.test(to))throw Error('Oppgi gyldig mottakeradresse.');
 return {host,port,encryption,username,from,to};
}
export function privateContactConfig(raw,password){
 const smtp=normalizeSmtp(raw);
 if(typeof password!=='string'||password.length<1||password.length>4096||/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(password))throw Error('SMTP-passord mangler eller inneholder ugyldige tegn.');
 // This is a plaintext PHP config only on the PRIVATE server, never in a website archive.
 const payload=Buffer.from(JSON.stringify({...smtp,password})).toString('base64');
 return Buffer.from(`<?php\ndeclare(strict_types=1);\n// WSET private contact configuration. Must live ABOVE the public webroot.\nreturn json_decode(base64_decode('${payload}'), true, 512, JSON_THROW_ON_ERROR);\n`);
}
export function createContactPasswordStore(root,{encrypt,decrypt}){
 if(typeof root!=='string'||typeof encrypt!=='function'||typeof decrypt!=='function')throw Error('Sikker SMTP-lagring er utilgjengelig.');
 const file=id=>{if(!/^[a-z0-9-]{8,128}$/i.test(id||''))throw Error('Ugyldig prosjektidentitet.');return join(root,createHash('sha256').update(id).digest('hex')+'.json');};
 async function get(id){let raw;try{raw=JSON.parse(await readFile(file(id),'utf8'));}catch(e){if(e.code==='ENOENT')return null;throw Error('Kunne ikke lese kryptert SMTP-passord.');}
  if(raw?.schema!==1||typeof raw.cipher!=='string')throw Error('Ugyldig SMTP-nøkkelfil.');try{return decrypt(raw.cipher);}catch{throw Error('SMTP-passordet kan ikke dekrypteres på denne PC-en. Lagre det på nytt.');}}
 return {get,async status(id){return {hasPassword:!!(await get(id))};},async save(id,password){if(typeof password!=='string'||!password||password.length>4096||/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(password))throw Error('Ugyldig SMTP-passord.');const cipher=encrypt(password);if(!cipher||cipher===password)throw Error('Kryptering feilet.');await mkdir(root,{recursive:true,mode:0o700});const target=file(id),tmp=target+'.'+randomUUID()+'.tmp';try{await writeFile(tmp,JSON.stringify({schema:1,cipher})+'\n',{mode:0o600,flag:'wx'});await rename(tmp,target);}finally{await rm(tmp,{force:true}).catch(()=>{});}return {hasPassword:true};},async clear(id){await rm(file(id),{force:true});return {hasPassword:false};}};
}
/** Read SMTP responses over certificate-verified TLS. Never expose raw replies,
 * commands, credentials or credential-derived base64 in diagnostics. */
export async function testSmtp({smtp,password,send=false,timeoutMs=15000}){
 smtp=normalizeSmtp(smtp);
 if(typeof password!=='string'||!password)throw Error('Lagre SMTP-passordet først.');
 if(password.length>4096||/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(password))throw Error('SMTP-passordet inneholder ugyldige kontrolltegn. Lagre passordet på nytt.');
 let socket,buffer='',waiting=null,lines=[],pending=[],terminalError=null,stage='tilkobling',attempts=[];
 const transport=smtp.encryption==='smtps'?'SSL/TLS':'STARTTLS';
 const resultCode=r=>`kode ${r.code}${r.enhanced?' / '+r.enhanced:''}`;
 const protocolError=message=>Object.assign(Error(message),{smtpSafe:true});
 const networkError=e=>{
  const code=String(e?.code||'');
  if(['CERT_HAS_EXPIRED','CERT_NOT_YET_VALID','ERR_TLS_CERT_ALTNAME_INVALID','SELF_SIGNED_CERT_IN_CHAIN','DEPTH_ZERO_SELF_SIGNED_CERT','UNABLE_TO_VERIFY_LEAF_SIGNATURE','UNABLE_TO_GET_ISSUER_CERT_LOCALLY','CERT_SIGNATURE_FAILURE'].includes(code))return protocolError('Sertifikatkontroll feilet ('+code+'). Kontroller SMTP-servernavn og sertifikat.');
  if(['ENOTFOUND','EAI_AGAIN','ECONNREFUSED','ECONNRESET','ETIMEDOUT','EHOSTUNREACH','ENETUNREACH','EPIPE'].includes(code))return protocolError('Nettverksfeil ('+code+').');
  if(code.startsWith('ERR_SSL_')||code.startsWith('ERR_TLS_'))return protocolError('TLS-forhandling feilet. Kontroller server, port og kryptering.');
  return protocolError('Tilkoblingen ble avbrutt.');
 };
 function abort(error){if(terminalError)return;terminalError=error;const current=waiting;waiting=null;current?.reject(error);socket?.destroy();}
 function onData(chunk){
  if(terminalError)return;
  buffer+=chunk.toString('utf8');
  if(buffer.length>32768)return abort(protocolError('For langt SMTP-svar.'));
  while(buffer.includes('\n')){
   const i=buffer.indexOf('\n'),line=buffer.slice(0,i).replace(/\r$/,'');buffer=buffer.slice(i+1);
   if(!/^\d{3}(?:[ -].*|)$/.test(line)||lines.length>=100||(lines.length&&line.slice(0,3)!==lines[0].slice(0,3)))return abort(protocolError('Ugyldig SMTP-svar.'));
   lines.push(line);
   if(line[3]!=='-'){
    const code=Number(line.slice(0,3)),enhanced=line.slice(4).match(/^([245]\.\d{1,3}\.\d{1,3})(?:\s|$)/)?.[1];
    const answer={code,lines,enhanced};lines=[];
    if(waiting){const current=waiting;waiting=null;current.resolve(answer);}else{pending.push(answer);if(pending.length>8)return abort(protocolError('Uventede SMTP-svar.'));}
   }
  }
 }
 const onError=e=>abort(networkError(e));
 const onClose=()=>abort(protocolError('Tilkoblingen ble avbrutt.'));
 const onTimeout=()=>abort(protocolError('Tidsavbrudd.'));
 function bind(s){s.setTimeout(timeoutMs);s.on('timeout',onTimeout);s.on('data',onData);s.on('error',onError);s.on('close',onClose);}
 function unbind(s){s.setTimeout(0);s.removeListener('timeout',onTimeout);s.removeListener('data',onData);s.removeListener('error',onError);s.removeListener('close',onClose);}
 const read=()=>terminalError?Promise.reject(terminalError):pending.length?Promise.resolve(pending.shift()):new Promise((resolve,reject)=>{if(waiting)throw protocolError('SMTP-protokollfeil.');waiting={resolve,reject};});
 async function expect(codes){const r=await read();if(!codes.includes(r.code))throw protocolError('SMTP-serveren avviste forespørselen ('+resultCode(r)+').');return r;}
 async function exchange(value){if(terminalError)throw terminalError;socket.write(value+'\r\n');return read();}
 async function cmd(value,codes){const r=await exchange(value);if(!codes.includes(r.code))throw protocolError('SMTP-serveren avviste forespørselen ('+resultCode(r)+').');return r;}
 const tlsOptions={servername:smtp.host,rejectUnauthorized:true,minVersion:'TLSv1.2'};
 function connected(s,event){return new Promise((resolve,reject)=>{
  const finish=error=>{clearTimeout(timer);s.removeListener(event,ready);s.removeListener('error',failed);s.removeListener('close',closed);error?reject(error):resolve();};
  const ready=()=>finish(),failed=e=>finish(networkError(e)),closed=()=>finish(terminalError||protocolError('Tilkoblingen ble avbrutt.'));
  const timer=setTimeout(()=>{finish(protocolError('Tidsavbrudd.'));s.destroy();},timeoutMs);
  s.once(event,ready);s.once('error',failed);s.once('close',closed);
 });}
 const deadline=setTimeout(()=>abort(protocolError('Tidsavbrudd.')),timeoutMs*3);
 try{
  socket=smtp.encryption==='smtps'?tls.connect({host:smtp.host,port:smtp.port,...tlsOptions}):net.connect({host:smtp.host,port:smtp.port});
  bind(socket);stage=smtp.encryption==='smtps'?'TLS-tilkobling':'TCP-tilkobling';
  await connected(socket,smtp.encryption==='smtps'?'secureConnect':'connect');
  stage='SMTP-hilsen';await expect([220]);stage='EHLO';let hello=await cmd('EHLO wset.local',[250]);
  if(smtp.encryption==='starttls'){
   stage='STARTTLS';
   if(!hello.lines.some(l=>/^250[ -]STARTTLS(?:\s|$)/i.test(l)))throw protocolError('Serveren tilbyr ikke STARTTLS.');
   await cmd('STARTTLS',[220]);
   if(buffer||pending.length||lines.length)throw protocolError('Uventede data før TLS-forhandling.');
   unbind(socket);socket=tls.connect({socket,...tlsOptions});bind(socket);await connected(socket,'secureConnect');
   stage='EHLO etter STARTTLS';hello=await cmd('EHLO wset.local',[250]);
  }
  // Only capabilities advertised AFTER TLS. Accept AUTH and legacy AUTH= syntax,
  // including separate capability lines; do not match substrings of mechanisms.
  const advertised=new Set(hello.lines.flatMap(l=>l.match(/^250[ -]AUTH(?:[ =]+)([A-Z0-9_ -]+)$/i)?.[1]?.trim().toUpperCase().split(/ +/)||[]));
  const methods=['PLAIN','LOGIN'].filter(m=>advertised.has(m));
  stage='autentisering';
  if(!methods.length)throw protocolError('Serveren tilbyr ikke passordbasert AUTH PLAIN eller AUTH LOGIN. OAuth/API krever egen integrasjon.');
  const plain=Buffer.from('\0'+smtp.username+'\0'+password,'utf8').toString('base64');
  const user=Buffer.from(smtp.username,'utf8').toString('base64'),secret=Buffer.from(password,'utf8').toString('base64');
  async function authenticate(method){
   let r;
   if(method==='PLAIN'){
    r=await exchange('AUTH PLAIN '+plain);
    if(r.code===334)r=await exchange(plain);
   }else{
    r=await exchange('AUTH LOGIN');
    if(r.code===334){r=await exchange(user);if(r.code===334)r=await exchange(secret);}
   }
   if(r.code===334){await exchange('*');throw protocolError('AUTH '+method+' returnerte en uventet ekstra utfordring.');}
   return r;
  }
  let methodUsed;
  for(const method of methods){
   stage='autentisering (AUTH '+method+')';
   const r=await authenticate(method);attempts.push({method,code:r.code,...(r.enhanced?{enhanced:r.enhanced}:{})});
   if(r.code===235){methodUsed=method;break;}
   // At most one alternate advertised method, only after a final rejection.
   // Never retry temporary failures, disconnects, or a rejected TLS policy.
   if(![500,501,502,504,535].includes(r.code)||method===methods.at(-1)){
    const hint=r.code===535?' Kontroller full e-postadresse, lagret e-postpassord og eventuelle SMTP-begrensninger hos leverandøren.':r.code===454?' Midlertidig autentiseringsfeil; prøv senere.':'';
    throw protocolError('Autentisering avvist ('+attempts.map(a=>'AUTH '+a.method+': '+resultCode(a)).join('; ')+').'+hint);
   }
  }
  if(!methodUsed)throw protocolError('Ingen støttet autentiseringsmetode ble godkjent.');
  if(send){
   stage='avsender (MAIL FROM)';await cmd('MAIL FROM:<'+smtp.from+'>',[250]);stage='mottaker (RCPT TO)';await cmd('RCPT TO:<'+smtp.to+'>',[250,251]);stage='melding (DATA)';await cmd('DATA',[354]);
   const body='From: '+smtp.from+'\r\nTo: '+smtp.to+'\r\nSubject: WSET SMTP test\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\nDette er en testmelding fra WSET.\r\n';
   await cmd(body+'.',[250]);
  }
  socket.write('QUIT\r\n');return {ok:true,authenticated:true,sent:send,authentication:methodUsed,transport,attempts};
 }catch(e){throw Error('SMTP-test feilet ['+transport+', '+stage+']: '+(e?.smtpSafe?e.message:networkError(e).message));}
 finally{clearTimeout(deadline);socket?.destroy();}
}
