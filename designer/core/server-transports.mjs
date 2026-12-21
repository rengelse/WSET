import {catalogCommand} from './catalog-service-installation.mjs';
import {upgradeArchive,upgradeCommandFor} from './server-lifecycle.mjs';
import {diagnosticCommand} from './server-diagnostics.mjs';
import {databaseInspectPhp} from './database-manager.mjs';
import {inspectPhp} from './property-service-installation.mjs';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createReadStream,createWriteStream} from 'node:fs';
import {Transform} from 'node:stream';
import {pipeline} from 'node:stream/promises';

export function fingerprint(key){return 'SHA256:'+createHash('sha256').update(key).digest('base64').replace(/=+$/,'');}
const meter=report=>{let bytes=0;return new Transform({transform(chunk,_encoding,done){bytes+=chunk.length;report(bytes);done(null,chunk);}});};
const sftpEntry=e=>({name:e.filename,type:e.attrs.isDirectory()?'directory':e.attrs.isFile()?'file':'link',size:e.attrs.size||0,modified:e.attrs.mtime?new Date(e.attrs.mtime*1000).toISOString():null});
export async function openSftp(profile,secrets,{trust,load=()=>import('ssh2'),requestTimeout=25000,transferIdleTimeout=30000,transferMaxTimeout=300000}={}){
 const imported=await load();const Client=imported.Client||imported.default.Client;
 const privateKey=profile.keyFile?await readFile(profile.keyFile):undefined;
 let expected=profile.fingerprint||'', observed='';
 async function attempt(){
  const conn=new Client();let channel,open=true,terminated=false;const pending=new Set();
  const disconnected=error=>{open=false;for(const stop of [...pending])stop(error instanceof Error?error:Error('SFTP-tilkoblingen ble lukket.'));};
  conn.on('close',()=>disconnected());
  conn.on('error',error=>disconnected(error));
  const terminate=error=>{disconnected(error);if(terminated)return;terminated=true;try{if(typeof conn.destroy==='function')conn.destroy();else conn.end();}catch{}};
  // A timed-out mutation has unknown outcome. Close the transport, never retry
  // it on the same channel; the publication journal handles recovery.
  function bounded(label,run,{idle=requestTimeout,max=requestTimeout}={}){
   if(!open)return Promise.reject(Error('SFTP-tilkoblingen er lukket. Koble til på nytt.'));
   return new Promise((resolve,reject)=>{let done=false,idleTimer,maxTimer;
    const finish=(error,value)=>{if(done)return;done=true;clearTimeout(idleTimer);clearTimeout(maxTimer);pending.delete(finish);error?reject(error):resolve(value);};
    const timeout=()=>{const error=Error('SFTP tidsavbrudd ('+label+'). Tilkoblingen er lukket; kontroller serverstatus før nytt forsøk.');error.code='ETIMEDOUT';finish(error);terminate(error);};
    const activity=()=>{if(done)return;clearTimeout(idleTimer);idleTimer=setTimeout(timeout,idle);};
    pending.add(finish);activity();maxTimer=setTimeout(timeout,max);
    Promise.resolve().then(()=>{if(done||!open)throw Error('SFTP-tilkoblingen er lukket.');return run(activity);}).then(value=>finish(null,value),finish);
   });
  }
  const transfer=async(label,run)=>{const controller=new AbortController();try{return await bounded(label,activity=>run(activity,controller.signal),{idle:transferIdleTimeout,max:transferMaxTimeout});}finally{controller.abort();}};
  try{await bounded('SSH-tilkobling',()=>new Promise((resolve,reject)=>{
   conn.once('error',reject);conn.once('ready',resolve);conn.once('close',()=>reject(new Error('SFTP-tilkoblingen ble lukket.')));
   conn.connect({host:profile.host,port:profile.port,username:profile.username,password:secrets.password||undefined,privateKey,passphrase:secrets.passphrase||undefined,readyTimeout:20000,keepaliveInterval:0,hostVerifier:key=>{observed=fingerprint(key);return !!expected&&observed===expected;}});
  }));channel=await bounded('åpne SFTP-kanal',()=>new Promise((resolve,reject)=>conn.sftp((err,s)=>err?reject(err):resolve(s))));}
  catch(error){terminate();throw error;}
  const call=(method,...args)=>bounded(method+' '+args.filter(x=>typeof x==='string').join(' → '),()=>new Promise((resolve,reject)=>channel[method](...args,(err,data)=>err?reject(err):resolve(data))));
  async function consume(remote,limit,consumeChunk,signal){
   signal?.throwIfAborted();let stream;const cancel=()=>{terminate();};signal?.addEventListener('abort',cancel,{once:true});
   try{return await transfer('les '+remote,async activity=>{stream=channel.createReadStream(remote);let size=0;try{for await(const chunk of stream){signal?.throwIfAborted();size+=chunk.length;if(size>limit)throw Error('Serverfil for stor: '+remote);consumeChunk(chunk);activity();}return size;}finally{stream.destroy();}});}finally{signal?.removeEventListener('abort',cancel);stream?.destroy();}
  }
  async function readBounded(remote,limit){const chunks=[];await consume(remote,limit,chunk=>chunks.push(chunk));return Buffer.concat(chunks);}
  async function hashFile(remote,limit,signal){const hash=createHash('sha256'),size=await consume(remote,limit,chunk=>hash.update(chunk),signal);return {size,sha256:hash.digest('hex')};}
  // Optional read-only digest on the authenticated SSH host. SFTP-only accounts
  // retain the original byte-stream verification. Never interpolate arbitrary shell text.
  let serverDigestAvailable=true;
  const safeDigestPath=remote=>typeof remote==='string'&&remote.length<=2048&&/^\/(?:[A-Za-z0-9_. -]+\/)*[A-Za-z0-9_. -]+$/.test(remote)&&!remote.split('/').some(x=>x==='.'||x==='..');
  async function hashFilesOnServer(paths){
   if(!serverDigestAvailable||typeof conn.exec!=='function'||!Array.isArray(paths)||!paths.length||new Set(paths).size!==paths.length||!paths.every(safeDigestPath))return null;
   const output={};
   // Bound command length and response; do not create remote files or require new software.
   for(let start=0;start<paths.length;){
    const batch=[];let length=13;while(start<paths.length&&batch.length<64&&length+paths[start].length+3<=16000){const remote=paths[start++];batch.push(remote);length+=remote.length+3;}
    const result=await bounded('server SHA-256',()=>new Promise(resolve=>{
     try{conn.exec("sha256sum -- "+batch.map(p=>"'"+p+"'").join(' '),{pty:false},(err,ch)=>{
      if(err){resolve(null);return;}let out='',size=0,exit=null,invalid=false;const limit=length+batch.length*70+4096;
      ch.on('data',b=>{size+=b.length;if(size>limit){invalid=true;ch.close();}else out+=b.toString('utf8');});
      ch.stderr.on('data',b=>{size+=b.length;invalid=true;if(size>limit)ch.close();});
      ch.on('error',()=>resolve(null));ch.on('exit',code=>{exit=code;});
      ch.on('close',code=>{if(invalid||(code??exit)!==0||!out.endsWith('\n'))return resolve(null);const lines=out.slice(0,-1).split('\n');if(lines.length!==batch.length)return resolve(null);const digests={};for(let i=0;i<batch.length;i++){const m=/^([a-f0-9]{64})  /.exec(lines[i]);if(!m||lines[i]!==m[1]+'  '+batch[i])return resolve(null);digests[batch[i]]=m[1];}resolve(digests);});
     });}catch{resolve(null);}
    }));
    if(result===null){serverDigestAvailable=false;return null;}Object.assign(output,result);
   }
   return output;
  }
  async function hashFileOnServer(remote){const result=await hashFilesOnServer([remote]);return result?.[remote]??null;}
  async function privatePhp(handler,request){
   if(typeof handler!=='string'||!/^\/(?:[A-Za-z0-9_.-]+\/)+app\/wset-modules\/[a-z][a-z0-9-]{2,60}\/[a-z][a-z0-9_-]{0,50}\.php$/.test(handler)||handler.split('/').some(x=>x==='.'||x==='..')||!Buffer.isBuffer(request)||request.length>8192)throw Error('Ugyldig privat PHP-kall.');
   // No supplied shell expressions, arguments, environment, PTY or secrets in command.
   return runPrivatePhp("php -f '"+handler+"' -- broker",request);
  }
  async function catalogProvision(request){
   if(!Buffer.isBuffer(request)||request.length>8192)throw Error('Ugyldig katalogkontroll.');
   return runPrivatePhp(await catalogCommand(),request,120000);
  }
  async function databaseInspect(request){
   if(!Buffer.isBuffer(request)||request.length>8192)throw Error('Ugyldig privat databasekontroll.');
   const command="php -d display_errors=0 -r '"+databaseInspectPhp.replaceAll("'","'\"'\"'")+"'";
   return runPrivatePhp(command,request,30000);
  }
  async function propertyInstallationInspect(request){
   if(!Buffer.isBuffer(request)||request.length>8192)throw Error('Ugyldig privat databasekontroll.');
   const command="php -d display_errors=0 -r '"+inspectPhp.replaceAll("'","'\"'\"'")+"'";
   return runPrivatePhp(command,request,30000);
  }
  async function propertyInstallationProbe(handler,mode){
   if(!/^\/(?:[A-Za-z0-9_.-]+\/)+app\/property-service\/wset-install-probe\.php$/.test(handler)||handler.split('/').some(x=>x==='.'||x==='..')||!['verify','initialize-empty'].includes(mode))throw Error('Ugyldig Property Service installasjonskontroll.');
   return runPrivatePhp("php -d display_errors=0 -f '"+handler+"'",Buffer.from(mode),120000);
  }
  async function propertyRecoveryProbe(handler){
   if(!/^\/(?:[A-Za-z0-9_.-]+\/)+app\/property-service\/wset-recovery-probe\.php$/.test(handler)||handler.split('/').some(x=>x==='.'||x==='..'))throw Error('Ugyldig Property Service gjenopprettingssti.');
   return runPrivatePhp("php -d display_errors=0 -f '"+handler+"'",Buffer.alloc(0),30000);
  }
  async function propertyLifecycleUpgrade(from,target){return runPrivatePhp(upgradeCommandFor(from,target),await upgradeArchive(from),180000);}
  async function propertyCommit(handler,request,timeout=300000){
   if(typeof handler!=='string'||!/^\/(?:[A-Za-z0-9_.-]+\/)*app\/properties\/cbpm-repository\.php$/.test(handler)||handler.split('/').some(x=>x==='.'||x==='..')||!Buffer.isBuffer(request)||request.length>4096)throw Error('Ugyldig privat eiendomstransaksjon.');
   return runPrivatePhp("php -d display_errors=stderr -d html_errors=0 -f '"+handler+"' -- wset-property-commit",request,timeout);
  }
  async function propertyCommitProbe(handler,web){return propertyCommit(handler,Buffer.from(JSON.stringify({web,probe:true})),30000);}
  async function deleteAnalyticsKeyword(handler,request){
   if(typeof handler!=='string'||!/^\/(?:[A-Za-z0-9_.-]+\/)*app\/analytics\/maintenance\.php$/.test(handler)||handler.split('/').some(x=>x==='.'||x==='..')||!Buffer.isBuffer(request)||request.length<2||request.length>101||request.at(-1)!==10||request.subarray(0,-1).includes(10)||request.includes(13))throw Error('Ugyldig privat Analytics-handling.');
   return runPrivatePhp("php -f '"+handler+"' -- delete-keyword",request);
  }
  function runPrivatePhp(command,request,maxWait=30000){
   return new Promise((resolve,reject)=>{let stream,finished=false,bytes=0;const chunks=[];const finish=(error,value)=>{if(finished)return;finished=true;clearTimeout(timer);if(error){try{stream?.close();}catch{}reject(Error('Privat PHP-handling mislyktes eller status er ukjent. Kontroller webhotellet; ikke gjenta automatisk.'));}else resolve(value);};const timer=setTimeout(()=>finish(true),maxWait);
    try{conn.exec(command,{pty:false},(err,ch)=>{if(finished){ch?.close();return;}if(err)return finish(true);stream=ch;let exitCode=null;ch.on('error',()=>finish(true));ch.on('exit',code=>{exitCode=code;});ch.on('data',chunk=>{bytes+=chunk.length;if(bytes>16384)return finish(true);chunks.push(chunk);});ch.stderr.on('data',chunk=>{bytes+=chunk.length;if(bytes>16384)finish(true);});ch.on('close',(code)=>{if((code??exitCode)!==0)return finish(true);finish(false,Buffer.concat(chunks));});ch.end(request);});}catch{finish(true);}
   });
  }
  // Bounded read-only SSH probe; a timeout closes only this channel.
  function diagnosticExec(signal){signal?.throwIfAborted();return new Promise((resolve,reject)=>{let ch,finished=false,bytes=0,exit=null;const chunks=[];const finish=(error,value)=>{if(finished)return;finished=true;clearTimeout(timer);pending.delete(disconnect);signal?.removeEventListener('abort',abort);if(error){try{ch?.close();}catch{}reject(error);}else resolve(value);};const disconnect=()=>finish(Error('SSH-forbindelsen ble lukket.'));const abort=()=>finish(Error('Diagnostikk avbrutt.'));const timer=setTimeout(()=>finish(Error('Diagnostikk: tidsavbrudd.')),10000);pending.add(disconnect);signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)return abort();try{conn.exec(diagnosticCommand,{pty:false},(err,stream)=>{if(finished){stream?.close();return;}if(err)return finish(Error('Serveren støtter ikke SSH-diagnostikk.'));ch=stream;ch.on('error',()=>finish(Error('SSH-diagnostikk feilet.')));ch.on('exit',code=>exit=code);ch.on('data',chunk=>{bytes+=chunk.length;if(bytes>65536)return finish(Error('Diagnostikkrespons for stor.'));chunks.push(Buffer.from(chunk));});ch.stderr?.on('data',chunk=>{bytes+=chunk.length;if(bytes>65536)finish(Error('Diagnostikkrespons for stor.'));});ch.on('close',code=>{if((code??exit)!==0)return finish(Error('SSH-diagnostikk feilet.'));finish(null,Buffer.concat(chunks).toString('utf8'));});ch.end();});}catch{finish(Error('SSH-diagnostikk er utilgjengelig.'));}});}
  async function readDiagnosticTail(remote,size){if(!Number.isSafeInteger(size)||size<0)throw Error('Ugyldig loggstørrelse.');if(size===0)return Buffer.alloc(0);return bounded('les loggutdrag',async activity=>{const chunks=[];let bytes=0;const stream=channel.createReadStream(remote,{start:Math.max(0,size-32768),end:size-1});try{for await(const chunk of stream){bytes+=chunk.length;if(bytes>32768)throw Error('Loggutdrag for stort.');chunks.push(chunk);activity();}return Buffer.concat(chunks);}finally{stream.destroy();}},{idle:10000,max:10000});}
  function openShell(size){
   if(!open)return Promise.reject(Error('SSH-tilkoblingen er lukket.'));
   return new Promise((resolve,reject)=>{let done=false;const timer=setTimeout(()=>{done=true;reject(Error('Tidsavbrudd ved åpning av SSH-terminal.'));},requestTimeout);try{conn.shell(size,(err,ch)=>{if(done){ch?.close();return;}done=true;clearTimeout(timer);err?reject(Error('Serveren avviste interaktiv SSH: '+err.message)):resolve(ch);});}catch(e){done=true;clearTimeout(timer);reject(e);}});
  }
  return {openShell,diagnosticExec,readDiagnosticTail,readBounded,hashFile,hashFileOnServer,hashFilesOnServer,privatePhp,catalogProvision,databaseInspect,propertyInstallationInspect,propertyInstallationProbe,propertyRecoveryProbe,propertyLifecycleUpgrade,propertyCommit,propertyCommitProbe,deleteAnalyticsKeyword,fingerprint:expected,isOpen:()=>open,realpath:p=>call('realpath',p),lstat:async p=>{try{const a=await call('lstat',p);return {type:a.isDirectory()?'directory':a.isFile()?'file':'link',size:a.size||0,modified:a.mtime?new Date(a.mtime*1000).toISOString():null};}catch(e){if(e.code===2)return undefined;throw e;}},list:async p=>(await call('readdir',p)).map(sftpEntry),mkdir:p=>call('mkdir',p),rename:(a,b)=>call('rename',a,b),
   replace:async(a,b)=>{if(typeof channel.ext_openssh_rename!=='function')throw Error('Serveren støtter ikke sikker erstatning.');return call('ext_openssh_rename',a,b);},unlink:p=>call('unlink',p),rmdir:p=>call('rmdir',p),
   upload:async(local,remote,report,options={})=>{await transfer('last opp '+remote,(activity,signal)=>pipeline(createReadStream(local),meter(n=>{activity();report(n);}),channel.createWriteStream(remote,{flags:'wx',...(options.private?{mode:options.contactSecret?0o600:0o640}:{})}),{signal}));if(options.contactSecret){await call('chmod',remote,0o600);const a=await call('lstat',remote);if((a.mode&0o777)!==0o600)throw Error('Private SMTP-filrettigheter kunne ikke verifiseres.');}},
   download:(remote,local,report)=>transfer('last ned '+remote,(activity,signal)=>pipeline(channel.createReadStream(remote),meter(n=>{activity();report(n);}),createWriteStream(local,{flags:'wx',mode:0o600}),{signal})),close:terminate};
 }
 try{return await attempt();}catch(error){
  if(expected&&observed&&observed!==expected)throw Error('SFTP-vertsnøkkelen har endret seg. Avbrutt. Verifiser serverens fingeravtrykk med administratoren før ny profil opprettes.');
  if(expected||!observed)throw error;
  if(!await trust(observed))throw Error('SFTP-vertsnøkkelen ble ikke godkjent.');
  expected=observed;return attempt();
 }
}
export async function openFtp(profile,secrets,{load=()=>import('basic-ftp')}={}){
 const imported=await load();const Client=imported.Client||imported.default.Client;const client=new Client(30000);
 try{await client.access({host:profile.host,port:profile.port,user:profile.username,password:secrets.password||'',secure:profile.protocol==='ftps'?(profile.tlsMode==='implicit'?'implicit':true):false,secureOptions:{rejectUnauthorized:true,servername:profile.host,minVersion:'TLSv1.2'}});}catch(error){client.close();throw error;}
 const transfer=async(fn,report)=>{client.trackProgress(info=>report(info.bytes));try{return await fn();}finally{client.trackProgress();}};
 return {isOpen:()=>!client.closed,list:async p=>(await client.list(p)).map(e=>({name:e.name,type:e.isDirectory?'directory':e.isFile?'file':'link',size:e.size||0,modified:e.modifiedAt?.toISOString()||null})),
  mkdir:async p=>{await client.send('MKD '+p);},rename:(a,b)=>client.rename(a,b),replace:(a,b)=>client.rename(a,b),unlink:p=>client.remove(p),rmdir:async p=>{await client.send('RMD '+p);},
  upload:async(local,remote,report,options={})=>{if(options.contactSecret&&profile.protocol!=='ftps')throw Error('SMTP-konfigurasjon krever kryptert overføring.');await transfer(()=>client.uploadFrom(local,remote),report);if(options.contactSecret)await client.send('SITE CHMOD 600 '+remote);},download:(remote,local,report)=>transfer(()=>client.downloadTo(createWriteStream(local,{flags:'wx',mode:0o600}),remote),report),close:()=>client.close()};
}
export async function openServerTransport(profile,secrets,options){return profile.protocol==='sftp'?openSftp(profile,secrets,options):openFtp(profile,secrets,options);}
