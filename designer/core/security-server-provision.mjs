/** WSET transport for the module's audited Apache baseline. No arbitrary directives or remote commands. */
import {createHash,randomUUID} from 'node:crypto';
import {posix as p} from 'node:path';
import {remoteBytes,remoteEntry,assertAccount,readPublicationOwnership} from './publication-transaction.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
const POLICY=Buffer.from("# BEGIN WSPP MANAGED SERVER POLICY v1\nOptions -Indexes\nRewriteEngine On\n# Private directories and hidden paths. Allow ACME /.well-known/ challenges.\nRewriteRule \"(^|/)(app|storage|config|project|server|vendor|node_modules|imports|backups?|logs|cbpm-private|assistant-private-staging|private-metadata|secrets|databases?|private|reports)(/|$)\" - [F,END,NC]\nRewriteRule \"(^|/)\\.(?!well-known(?:/|$))\" - [F,END,NC]\n<FilesMatch \"(?i)(^\\.(?!well-known$)|^(?:website\\.json|config(?:\\.local)?\\.php|analytics-config\\.php|config\\.json|settings\\.local\\.json|credentials\\.json|auth\\.json|secrets\\.json|composer\\.(?:json|lock)|package(?:-lock)?\\.json|module\\.json|id_rsa|id_ed25519|private-payload\\.php|cbpm-private-init\\.php|wp-config\\.php|cbpm-publication-manifest\\.json|wset-publication-manifest\\.json|publication-manifest\\.json|wset-structured-webroot-v1\\.json|[^/]*files-to-remove\\.txt)$|\\.(?:sqlite(?:3)?(?:-wal|-shm)?|db(?:-wal|-shm)?|sql|pem|key|p12|pfx|zip|tar|7z|rar|tgz|bak|old|dump|log|bkp|backup|jks|keystore|kdbx|swp|map)$|~$)\">\n    Require all denied\n</FilesMatch>\nHeader always setifempty X-Content-Type-Options \"nosniff\"\nHeader always setifempty Referrer-Policy \"strict-origin-when-cross-origin\"\nHeader always setifempty X-Frame-Options \"SAMEORIGIN\"\n# END WSPP MANAGED SERVER POLICY v1\n");
// Only this declarative ABI can extend the immutable access-control baseline.
// No raw directives, expressions, external reporting endpoints or executable policy code.
const POLICY_SCHEMA='wset-security-server-policy-v2';
const CSP_DIRECTIVES=new Set('default-src script-src script-src-elem script-src-attr style-src style-src-elem style-src-attr img-src font-src connect-src media-src object-src frame-src child-src worker-src manifest-src base-uri form-action frame-ancestors upgrade-insecure-requests block-all-mixed-content'.split(' '));
const CSP_KEYWORDS=new Set(["'self'","'none'","'unsafe-inline'","'unsafe-eval'","'wasm-unsafe-eval'","'strict-dynamic'","'unsafe-hashes'","'report-sample'"]);
function exactKeys(v,keys){return !!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));}
function cspValue(v){
 if(typeof v!=='string'||v.length>8192||!/^[A-Za-z0-9 .:/_+*=';-]+$/.test(v)||v!==v.trim())fail('ugyldig CSP-verdi.');
 const seen=new Set();for(const directive of v.split(';')){const parts=directive.trim().split(/ +/),name=parts.shift();if(!CSP_DIRECTIVES.has(name)||seen.has(name))fail('ukjent eller duplisert CSP-direktiv.');seen.add(name);
  const empty=['upgrade-insecure-requests','block-all-mixed-content'].includes(name);if(empty?parts.length!==0:!parts.length)fail('ugyldig CSP-direktiv.');
  if(parts.includes("'none'")&&parts.length!==1)fail('CSP none må stå alene.');
  for(const x of parts)if(!(CSP_KEYWORDS.has(x)||/^'(?:sha256|sha384|sha512)-[A-Za-z0-9+/=]+'$/.test(x)||/^(?:https:|data:|blob:|wss:)$/.test(x)||/^https:\/\/(?:\*\.)?[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+(?::[0-9]{1,5})?(?:\/[A-Za-z0-9._/-]*)?$/.test(x)||/^wss:\/\/(?:\*\.)?[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+(?::[0-9]{1,5})?$/.test(x)))fail('ugyldig CSP-kilde.');
 }if(!seen.has('default-src'))fail('CSP må deklarere default-src.');return v;
}
export function validateSecurityPolicyDescriptor(v){
 if(!exactKeys(v,['schema','policyVersion','platform','headers'])||v.schema!==POLICY_SCHEMA||v.platform!=='apache-2.4'||!Number.isSafeInteger(v.policyVersion)||v.policyVersion<2||v.policyVersion>1000000||!v.headers||typeof v.headers!=='object'||Array.isArray(v.headers))fail('ugyldig deklarativ serverpolicy.');
 const out={};for(const [k,x] of Object.entries(v.headers)){
  if(k==='Content-Security-Policy'||k==='Content-Security-Policy-Report-Only')out[k]=cspValue(x);
  else if(k==='Strict-Transport-Security'){if(typeof x!=='string'||!/^max-age=(?:0|[1-9][0-9]{0,7})(?:; includeSubDomains)?$/.test(x)||Number(x.match(/\d+/)[0])>63072000)fail('ugyldig HSTS-verdi.');out[k]=x;}
  else if(k==='Permissions-Policy'){if(typeof x!=='string'||x.length>2048||!/^[-a-z]+=(?:\(\)|\(self\))(?:, [-a-z]+=(?:\(\)|\(self\)))*$/.test(x))fail('ugyldig Permissions-Policy.');const names=x.split(', ').map(a=>a.split('=')[0]);if(new Set(names).size!==names.length)fail('duplisert Permissions-Policy.');out[k]=x;}
  else fail('ikke godkjent header i deklarativ serverpolicy.');
 }if(!Object.keys(out).length)fail('tom sikkerhetspolicy.');return {schema:POLICY_SCHEMA,policyVersion:v.policyVersion,platform:v.platform,headers:Object.fromEntries(Object.entries(out).sort(([a],[b])=>a.localeCompare(b,'en')))};
}
function policyBytes(descriptor){if(!descriptor)return POLICY;const d=validateSecurityPolicyDescriptor(descriptor);const extra=Object.entries(d.headers).map(([k,v])=>`Header onsuccess unset ${k}\nHeader always set ${k} "${v}"\n`).join('');return Buffer.from(POLICY.toString('utf8').replace('# END WSPP MANAGED SERVER POLICY v1\n',`# Declarative security policy ${d.policyVersion}\n${extra}# END WSPP MANAGED SERVER POLICY v1\n`));}
function checkedPolicy(policy){if(Buffer.isBuffer(policy)){if(!policy.equals(POLICY))fail('modulens Apache-policy er ikke kompatibel.');return null;}return validateSecurityPolicyDescriptor(policy);}
function verifyHeaders(headers,descriptor){
 const frame=headers.get('x-frame-options')?.toUpperCase(),ref=headers.get('referrer-policy')?.toLowerCase();
 if(headers.get('x-content-type-options')?.toLowerCase()!=='nosniff'||!['DENY','SAMEORIGIN'].includes(frame)||!['no-referrer','same-origin','strict-origin','strict-origin-when-cross-origin'].includes(ref))fail('sikkerhetsheadere mangler eller er ikke effektive.');
 for(const [k,v] of Object.entries(descriptor?.headers||{}))if(headers.get(k)!==v)fail('deklarert sikkerhetsheader mangler eller avviker: '+k);
}
const MAX=128*1024;
const rootFile=web=>p.join(web,'.htaccess');
const recordFile=({account,web})=>p.join(account,'.wset-security-policy-'+hash(web).slice(0,24)+'.json');
const fail=message=>{throw Error('Website Security: '+message);};
function simple(bytes){if(bytes===null)return true;const text=bytes.toString('utf8');return bytes.length<=MAX&&Buffer.from(text).equals(bytes)&&text.split(/\r?\n/).every(line=>{const s=line.trim();return !/[\\\x00-\x08\x0b-\x1f\x7f]/.test(line)&&(!s||s.startsWith('#')&&!/WSPP MANAGED SERVER POLICY/.test(s)||/^Options\s+-Indexes$/i.test(s)||/^DirectoryIndex\s+(?:index\.php|index\.html)(?:\s+(?:index\.php|index\.html))?$/i.test(s));});}
function apply(base,descriptor=null){if(!simple(base))fail('ukjente eller endrede Apache-regler. Manuell vurdering kreves.');const bytes=Buffer.concat([base||Buffer.alloc(0),base?.length&&base.at(-1)!==10?Buffer.from('\n'):Buffer.alloc(0),policyBytes(descriptor)]);if(descriptor&&bytes.length>MAX)fail('samlet serverpolicy for stor.');return bytes;}
function serialize(r){return Buffer.from(JSON.stringify(r,null,2)+'\n');}
async function current(s,plan,local,owner,assertPolicyApproved){
 const dest=rootFile(plan.web),record=recordFile(plan);
 const old=await remoteBytes(s,dest,local,MAX,plan.account),raw=await remoteBytes(s,record,local,MAX*2,plan.account);
 if(!raw){if(old?.includes(Buffer.from('WSPP MANAGED SERVER POLICY')))fail('serverregler finnes uten WSETs tilbakeføringsgrunnlag. Ingen endring.');return {dest,record,old,raw,meta:null,base:old};}
 let m;try{m=JSON.parse(raw);}catch{fail('ugyldig privat policyregister.');}
 if(![1,2].includes(m.schema)||m.owner!==owner||m.web!==plan.web||typeof m.origin!=='string'||!(m.original===null||typeof m.original==='string'))fail('policyregisteret tilhører et annet prosjekt eller mål.');
 const base=m.original===null?null:Buffer.from(m.original,'base64');
 if(base!==null&&base.toString('base64')!==m.original)fail('ugyldig tilbakeføringsgrunnlag.');
 const descriptor=m.schema===2?validateSecurityPolicyDescriptor(m.policy):null;
 if(descriptor){if(typeof assertPolicyApproved!=='function')fail('lokal policygodkjenning mangler.');await assertPolicyApproved(descriptor);}
 const expected=apply(base,descriptor);if(m.applied!==hash(expected)||!old?.equals(expected))fail('serverreglene er endret eller mangler. Manuell vurdering kreves.');
 return {dest,record,old,raw,meta:m,base,descriptor};
}
function row(dest,bytes,old,privateFile=false){return {dest,type:bytes===null?'delete':'file',policy:'replace',bytes:bytes||Buffer.alloc(0),expectedHash:old===null?null:hash(old),private:privateFile};}
function metadata(plan,owner,origin,base,applied,descriptor=null){return {schema:descriptor?2:1,owner,web:plan.web,origin,original:base===null?null:base.toString('base64'),applied:hash(applied),...(descriptor?{policy:descriptor}:{})};}
async function checkTree(s,plan,local){let seen=0,entries=0;const pending=[plan.web];while(pending.length){const dir=pending.pop();if(++seen>5000)fail('for mange mapper for sikker kompatibilitetskontroll.');for(const e of await s.list(dir)){if(++entries>50000)fail('for mange filer for sikker kompatibilitetskontroll.');if(!e.name||e.name==='.'||e.name==='..')continue;if(/[\\/\x00-\x1f]/.test(e.name))fail('ugyldig serversti.');const name=p.join(dir,e.name);if(e.type==='link'||e.type==='symlink')fail('symbolsk lenke i webrot: '+name);if(e.type==='directory')pending.push(name);else if(e.name.toLowerCase()==='.htaccess'&&dir!==plan.web){const b=await remoteBytes(s,name,local,MAX,plan.account);if(!simple(b))fail('ukjent katalogregel: '+name);}}}}
function checkedOrigin(origin){let u;try{u=new URL(origin);}catch{fail('ugyldig HTTPS-domene.');}if(u.protocol!=='https:'||u.username||u.password||u.port||u.pathname!=='/'||u.search||u.hash)fail('oppgi HTTPS-domene uten sti eller port.');return u.origin;}
async function request(fetcher,origin,name){return fetcher(origin+'/'+name,{redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(12000),headers:{'Cache-Control':'no-cache'}});}
async function discard(r){await r.body?.cancel?.().catch(()=>{});}
async function rootStatus(fetcher,origin){const r=await request(fetcher,origin,'');await discard(r);if(r.status<200||r.status>=500)fail('webrot svarer med HTTP '+r.status+'.');return r.status;}
async function exactBody(r,token){const reader=r.body?.getReader();if(!reader)return false;let b=Buffer.alloc(0);try{while(true){const {done,value}=await reader.read();if(done)break;b=Buffer.concat([b,Buffer.from(value)]);if(b.length>token.length)return false;}return b.equals(token);}finally{await reader.cancel().catch(()=>{});}}
/** Plan only. HTTPS probe checks actual host mapping and policy effectiveness before commit. */
export async function securityServerPlan(s,plan,local,{owner,origin,action,policy,assertPolicyApproved,fetcher=fetch}){
 origin=checkedOrigin(origin);if(!['install','rollback'].includes(action))fail('ugyldig operasjon.');
 await assertAccount(s,plan.account);if((await remoteEntry(s,plan.web))?.type!=='directory')fail('webrot er ikke en vanlig mappe.');
 await readPublicationOwnership(s,plan,owner,local);
 const c=await current(s,plan,local,owner,assertPolicyApproved);if(c.meta&&c.meta.origin!==origin)fail('serverpolicy er knyttet til et annet domene.');
 const descriptor=action==='install'?checkedPolicy(policy):null;
 if(descriptor){if(typeof assertPolicyApproved!=='function')fail('lokal policygodkjenning mangler.');await assertPolicyApproved(descriptor);}
 if(action==='install'){if(c.descriptor&&(!descriptor||descriptor.policyVersion<c.descriptor.policyVersion||descriptor.policyVersion===c.descriptor.policyVersion&&JSON.stringify(descriptor)!==JSON.stringify(c.descriptor)))fail('policyversjonen kan ikke nedgraderes eller erstattes med annet innhold. Bruk eksplisitt tilbakeføring først.');await checkTree(s,plan,local);}
 else if(!c.meta)fail('ingen administrert serverpolicy å tilbakeføre.');
 const rootEntries=await s.list(plan.web),hasIndex=rootEntries.some(x=>/^index\.(html|php)$/i.test(x.name)&&x.type==='file');
 const baseline=await rootStatus(fetcher,origin),next=action==='install'?apply(c.base,descriptor):c.base;
 const meta=action==='install'?serialize(metadata(plan,owner,origin,c.base,next,descriptor)):null;
 const token=Buffer.from('WSET verification '+randomUUID()),name='wset-security-check-'+randomUUID(),good=name+'.txt',blocked=name+'.bak';
 const probes=[{name:good,bytes:token},...(action==='install'?[{name:blocked,bytes:token},{name:name+'.map',bytes:token},{name:name+'.sql',bytes:token}]:[])];
 const rows=[row(c.record,meta,c.raw,true),row(c.dest,next,c.old),...probes.map(x=>row(p.join(plan.web,x.name),x.bytes,null))];
 return {...plan,rows,security:{action,origin,baseline,hasIndex,probes,fetcher,descriptor}};
}
export async function verifySecurityActivation(s,plan,local){
 const {action,origin,baseline,hasIndex,probes,fetcher,descriptor}=plan.security;const r=await request(fetcher,origin,probes[0].name);
 const headers=r.headers,ok=r.status===200&&await exactBody(r,probes[0].bytes);if(!ok){await discard(r);fail('HTTPS-domenet samsvarer ikke med valgt webrot, eller kontrollfilen kan ikke leses.');}
 if(action==='install'){
  verifyHeaders(headers,descriptor);
  for(const probe of probes.slice(1)){const denied=await request(fetcher,origin,probe.name);await discard(denied);if(![403,404].includes(denied.status))fail('sensitiv kontrollfil ble ikke blokkert. HTTP '+denied.status+'.');}
 }
 const actual=await rootStatus(fetcher,origin),emptyRootChange=!hasIndex&&(action==='install'?baseline===200&&actual===403:baseline===403&&actual===200);if(actual!==baseline&&!emptyRootChange)fail('webrotens HTTP-status endret seg.');
 for(const x of probes){const dest=p.join(plan.web,x.name),b=await remoteBytes(s,dest,local,1024,plan.account);if(!b?.equals(x.bytes))fail('kontrollfilen er endret.');await s.unlink(dest);if(await remoteEntry(s,dest))fail('kontrollfilen kunne ikke fjernes.');}
 return {state:action==='install'?'verified':'rolled-back',origin,at:new Date().toISOString(),headersVerified:action==='install',accessVerified:action==='install',webRootVerified:true,verificationScope:'activation-canaries',canaryTypes:action==='install'?['bak','map','sql']:[],...(descriptor?{policyVersion:descriptor.policyVersion}:{})};
}
/** Ordinary publication must not remove independently provisioned rules. */
export async function preserveSecurityPolicy(s,plan,local,owner,protocol,assertPolicyApproved){
 if(plan.kind!=='website')return plan;
 const record=recordFile(plan);if(!await remoteEntry(s,record)){
  const old=await remoteBytes(s,rootFile(plan.web),local,MAX,plan.account);if(old?.includes(Buffer.from('WSPP MANAGED SERVER POLICY')))fail('serverregler finnes uten tilbakeføringsgrunnlag.');return plan;
 }
 if(!['sftp','ftps'].includes(protocol))fail('administrert serverpolicy krever SFTP eller FTPS.');
 const c=await current(s,plan,local,owner,assertPolicyApproved);const rows=plan.rows.map(x=>({...x}));
 for(const r of rows)if(r.type==='file'&&r.dest.startsWith(plan.web+'/')&&p.basename(r.dest).toLowerCase()==='.htaccess'&&r.dest!==c.dest&&!simple(r.bytes))fail('ny katalogregel er ikke kompatibel: '+r.dest);
 const incoming=rows.find(x=>x.dest===c.dest);let base=c.base;
 if(incoming){if(incoming.type!=='file'||!simple(incoming.bytes))fail('ny rotregel er ikke kompatibel.');if(base===null)base=incoming.bytes;else if(!base.equals(incoming.bytes)&&incoming.bytes.toString('utf8').trim()!=='Options -Indexes')fail('ny rotregel avviker fra installert policy.');}
 const next=apply(base,c.descriptor),replacement=row(c.dest,next,c.old);if(incoming)rows[rows.indexOf(incoming)]=replacement;else rows.push(replacement);
 if(base!==c.base)rows.push(row(c.record,serialize(metadata(plan,owner,c.meta.origin,base,next,c.descriptor)),c.raw,true));
 return {...plan,rows};
}

/** Read-only bounded name inventory, never downloads files or follows symlinks.
 * This reports residual development artifacts, not their public HTTP reachability.
 * Deletion belongs exclusively to the existing verified ownership transaction. */
export async function inspectPublicArtifacts(s,web,{maxEntries=10000,maxDirs=1000,maxMillis=15000}={}){
 const started=Date.now(),pending=[web],paths=[];let entries=0,dirs=0,complete=true,artifactCount=0;
 outer:while(pending.length){
  if(++dirs>maxDirs||Date.now()-started>=maxMillis){complete=false;break;}
  const dir=pending.pop();let list;try{list=await s.list(dir);}catch{complete=false;break;}
  for(const e of list){
   if(++entries>maxEntries||Date.now()-started>=maxMillis){complete=false;break outer;}
   if(!e.name||e.name==='.'||e.name==='..')continue;
   if(/[\\/\x00-\x1f\x7f]/.test(e.name)||e.type==='link'||e.type==='symlink'){complete=false;continue;}
   const name=p.join(dir,e.name);
   if(e.type==='directory')pending.push(name);
   else if(e.type==='file'&&/\.(?:map|ts|tsx|jsx|vue|astro|bak|sql|dump)$/i.test(e.name)){
    artifactCount++;if(paths.length<100)paths.push(name.slice(web.length+1));
   }
  }
 }
 return {state:!complete?'incomplete':artifactCount?'review-required':'completed',entries,dirs:Math.min(dirs,maxDirs),artifactCount,paths,httpAccessVerified:false};
}
/** Read-only post-publication check: separate from the upload result and installation probes. */
export async function verifyPublishedSecurity(s,plan,local,{owner,origin,locale,locales=null,assertPolicyApproved,fetcher=fetch}){
 origin=checkedOrigin(origin);if(typeof locale!=='string'||!/^[A-Za-z0-9-]{1,35}$/.test(locale))fail('ugyldig språk for sikkerhetsverifisering.');
 const c=await current(s,plan,local,owner,assertPolicyApproved);if(!c.meta)return {state:'not-installed',origin,at:new Date().toISOString(),headersVerified:false,accessVerified:false,message:'Ingen administrert serverpolicy funnet.'};
 if(c.meta.origin!==origin)fail('serverpolicy er knyttet til et annet domene.');
 const languages=locales===null?[locale]:locales;
 if(!Array.isArray(languages)||!languages.length||languages.length>100||new Set(languages).size!==languages.length||!languages.includes(locale)||languages.some(x=>typeof x!=='string'||!/^[A-Za-z0-9-]{1,35}$/.test(x)))fail('ugyldige publiserte språk.');
 const ordered=[locale,...languages.filter(x=>x!==locale)],verified=[],unchecked=ordered.slice(12),failed=[];
 for(const language of ordered.slice(0,12)){try{const r=await request(fetcher,origin,encodeURIComponent(language)+'/');try{if(r.status!==200||!/^text\/html(?:;|$)/i.test(r.headers.get('content-type')||''))fail('publisert språkside kunne ikke verifiseres: HTTP '+r.status+'.');verifyHeaders(r.headers,c.descriptor);verified.push(language);}finally{await discard(r);}}catch{failed.push(language);}}
 const complete=!unchecked.length&&!failed.length;
 const artifactInventory=await inspectPublicArtifacts(s,plan.web);
 return {artifactInventory,state:complete?'verified':'not-verified',origin,at:new Date().toISOString(),headersVerified:complete,accessVerified:false,webRootVerified:false,verificationScope:'publication-headers-and-policy-file',policyVersion:c.descriptor?.policyVersion||1,verifiedLanguages:verified,failedLanguages:failed,uncheckedLanguages:unchecked,message:complete?'Serverpolicy og headere kontrollert for publiserte språkforsider. Filisolasjon ikke testet på nytt. Offentlig filinventar: '+artifactInventory.state+' ('+artifactInventory.artifactCount+' mulige utviklingsfiler).':'Ikke alle publiserte språkforsider kunne verifiseres. Filisolasjon ikke testet på nytt.'};
}
