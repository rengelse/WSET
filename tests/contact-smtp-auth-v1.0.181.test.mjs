import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import tls from 'node:tls';
import {spawn,spawnSync} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {createContactPasswordStore} from '../designer/core/contact-smtp.mjs';

const username='fixture@example.com',password='  Søker!a&b  ',plain=Buffer.from('\0'+username+'\0'+password).toString('base64');
const clientUrl=new URL('../designer/core/contact-smtp.mjs',import.meta.url).href;
const openssl=spawnSync('openssl',['version'],{stdio:'ignore'}).status===0;
async function fixture(t,{encryption='smtps',capabilities=['AUTH PLAIN LOGIN'],plainCode=235,loginCode=235,challenge=false,preTlsAuth=false,mailCode=250,trust=true,noStarttls=false,stall=false}={}){
 const dir=await mkdtemp(join(tmpdir(),'wset-smtp-tls-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const cert=join(dir,'cert.pem'),key=join(dir,'key.pem');
 const gen=spawnSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','2','-subj','/CN=localhost','-addext','subjectAltName=DNS:localhost','-keyout',key,'-out',cert],{stdio:'ignore'});assert.equal(gen.status,0);
 const context=tls.createSecureContext({key:await readFile(key),cert:await readFile(cert)});
 const commands=[],sockets=new Set();let tlsUsed=false;
 const track=s=>{sockets.add(s);s.on('error',()=>{});s.on('close',()=>sockets.delete(s));};
 function serve(s,secure,greet=true){
  track(s);let buf='',state='';if(secure)tlsUsed=true;
  const reply=x=>s.write(x+'\r\n');if(greet&&!stall)reply('220 localhost test');
  function data(chunk){buf+=chunk.toString();while(buf.includes('\r\n')){
   const i=buf.indexOf('\r\n'),line=buf.slice(0,i);buf=buf.slice(i+2);
   commands.push({line,secure});
   if(state==='data'){if(line==='.') {state='';reply('250 2.0.0 accepted');}continue;}
   if(state==='plain'){state='';reply(line===plain?`${plainCode} ${plainCode===235?'2.7.0':'5.7.8'} ${password}`:'535 5.7.8 wrong');continue;}
   if(state==='user'){state=line===Buffer.from(username).toString('base64')?'pass':'badpass';reply('334 UGFzc3dvcmQ6');continue;}
   if(state==='pass'||state==='badpass'){const good=state==='pass'&&line===Buffer.from(password).toString('base64');state='';reply(good?`${loginCode} ${loginCode===235?'2.7.0':'5.7.8'} ${plain}`:'535 5.7.8 wrong');continue;}
   if(line.startsWith('EHLO')){const caps=secure?capabilities:[...(noStarttls?[]:['STARTTLS']),...(preTlsAuth?['AUTH PLAIN LOGIN']:[])];reply(['250-localhost',...caps.map((v,i)=>'250'+(i===caps.length-1?' ':'-')+v),...(caps.length?[]:['250 OK'])].join('\r\n'));}
   else if(line==='STARTTLS'){reply('220 ready');s.removeListener('data',data);const upgraded=new tls.TLSSocket(s,{isServer:true,secureContext:context});serve(upgraded,true,false);return;}
   else if(line.startsWith('AUTH PLAIN ')){if(challenge){state='plain';reply('334 ');}else reply(line.slice(11)===plain?`${plainCode} ${plainCode===235?'2.7.0':'5.7.8'} ${password}`:'535 5.7.8 wrong');}
   else if(line==='AUTH LOGIN'){state='user';reply('334 VXNlcm5hbWU6');}
   else if(line.startsWith('MAIL FROM:'))reply(`${mailCode} ${mailCode===250?'2.1.0':'5.7.1'} ${password}`);
   else if(line.startsWith('RCPT TO:'))reply('250 accepted');else if(line==='DATA'){state='data';reply('354 send');}else if(line==='QUIT'){s.end('221 bye\r\n');}else reply('500 unknown');
  }}s.on('data',data);
 }
 const server=encryption==='smtps'?tls.createServer({secureContext:context,key:await readFile(key),cert:await readFile(cert)},s=>serve(s,true)):net.createServer(s=>serve(s,false));
 server.on('connection',track);server.on('tlsClientError',()=>{});server.listen(0);await once(server,'listening');
 t.after(async()=>{for(const s of sockets)s.destroy();await new Promise(r=>server.close(r));});
 async function run(send=false){
  const code=`import {testSmtp} from ${JSON.stringify(clientUrl)};let input='';for await(const chunk of process.stdin)input+=chunk;try{console.log(JSON.stringify(await testSmtp(JSON.parse(input))))}catch(e){console.log(JSON.stringify({error:e.message}))}`;
  const env={...process.env};if(trust)env.NODE_EXTRA_CA_CERTS=cert;else delete env.NODE_EXTRA_CA_CERTS;
  const child=spawn(process.execPath,['--input-type=module','-e',code],{env,stdio:['pipe','pipe','pipe']});let output='',err='';child.stdout.on('data',b=>output+=b);child.stderr.on('data',b=>err+=b);
  child.stdin.end(JSON.stringify({smtp:{host:'localhost',port:server.address().port,encryption,username,from:username,to:username},password,send,timeoutMs:1200}));
  const [status]=await once(child,'close');assert.equal(status,0,err);return JSON.parse(output);
 }
 return {run,commands,get tlsUsed(){return tlsUsed;}};
}
const tlsTest=(name,fn)=>test(name,{skip:!openssl,timeout:12000},fn);
tlsTest('SMTPS: PLAIN succeeds, exact UTF-8 password incl. spaces, sends test only once',async t=>{const f=await fixture(t);const r=await f.run(true);assert.equal(r.authentication,'PLAIN');assert.equal(r.sent,true);assert.equal(f.commands.filter(c=>c.line==='DATA').length,1);assert.ok(f.commands.every(c=>c.secure));});
tlsTest('STARTTLS: 535 PLAIN -> LOGIN success, no cleartext credentials',async t=>{const f=await fixture(t,{encryption:'starttls',plainCode:535,preTlsAuth:true});const r=await f.run();assert.equal(r.authentication,'LOGIN');assert.deepEqual(r.attempts.map(a=>a.code),[535,235]);assert.ok(f.commands.filter(c=>!c.secure).every(c=>c.line.startsWith('EHLO')||c.line==='STARTTLS'));});
tlsTest('AUTH=LOGIN and split capability lines recognized',async t=>{const f=await fixture(t,{capabilities:['AUTH XOAUTH2','AUTH=LOGIN']});assert.equal((await f.run()).authentication,'LOGIN');});
tlsTest('PLAIN continuation challenge supported',async t=>{const f=await fixture(t,{capabilities:['AUTH PLAIN'],challenge:true});assert.equal((await f.run()).authentication,'PLAIN');});
tlsTest('Both 535 failures show method/code, not raw response or credentials',async t=>{const f=await fixture(t,{plainCode:535,loginCode:535});const r=await f.run(true);assert.match(r.error,/AUTH PLAIN: kode 535 \/ 5\.7\.8; AUTH LOGIN: kode 535/);for(const s of [password,username,plain,Buffer.from(password).toString('base64')])assert.ok(!r.error.includes(s));assert.ok(!f.commands.some(c=>c.line.startsWith('MAIL FROM')));});
tlsTest('Temporary 454 rejection does not retry',async t=>{const f=await fixture(t,{plainCode:454});assert.match((await f.run()).error,/454/);assert.ok(!f.commands.some(c=>c.line==='AUTH LOGIN'));});
tlsTest('Only exact post-TLS capabilities used; OAuth only does not send credentials',async t=>{const f=await fixture(t,{encryption:'starttls',preTlsAuth:true,capabilities:['AUTH XOAUTH2 XPLAIN LOGINPLUS']});assert.match((await f.run()).error,/tilbyr ikke/);assert.ok(!f.commands.some(c=>c.line.startsWith('AUTH')));});
tlsTest('Untrusted certificate rejected before authentication',async t=>{const f=await fixture(t,{trust:false});assert.match((await f.run()).error,/Sertifikatkontroll/);assert.ok(!f.commands.some(c=>c.line.startsWith('AUTH')));});
tlsTest('Missing STARTTLS fails closed',async t=>{const f=await fixture(t,{encryption:'starttls',noStarttls:true,preTlsAuth:true});assert.match((await f.run()).error,/tilbyr ikke STARTTLS/);assert.ok(!f.commands.some(c=>c.line.startsWith('AUTH')));});
tlsTest('MAIL FROM rejection distinguished from login',async t=>{const f=await fixture(t,{mailCode:550});const r=await f.run(true);assert.match(r.error,/avsender \(MAIL FROM\).*550/);assert.ok(!r.error.includes(password));assert.ok(!f.commands.some(c=>c.line==='DATA'));});
tlsTest('Greeting timeout reports stage and does not hang',async t=>{const f=await fixture(t,{stall:true});assert.match((await f.run()).error,/SMTP-hilsen.*Tidsavbrudd/);});
test('Password store preserves UTF-8/spacing and remains project isolated',async t=>{const dir=await mkdtemp(join(tmpdir(),'wset-auth-vault-'));t.after(()=>rm(dir,{recursive:true,force:true}));const vault=createContactPasswordStore(dir,{encrypt:s=>Buffer.from(s).toString('base64'),decrypt:s=>Buffer.from(s,'base64').toString()});await vault.save('project-a',password);assert.equal(await vault.get('project-a'),password);assert.equal(await vault.get('project-b'),null);});
test('Local test allowed in demo and uses in-memory settings; live test retains mode gate',async()=>{const main=await readFile(new URL('../designer/main.cjs',import.meta.url),'utf8');const local=main.split("handleAuthorized('wset:contact:test'")[1].split("handleAuthorized('wset:contact:live-status'")[0];assert.doesNotMatch(local,/mode!==/);assert.match(local,/contactVault\(\)\)\.get\(project.projectId\)/);assert.match(main.split("handleAuthorized('wset:contact:live-test'")[1].split("handleAuthorized('wset:contact:repair'")[0],/mode!==\x27smtp\x27/);});
