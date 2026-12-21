import {createPublicKey,createHash} from 'node:crypto';
import {open,rm} from 'node:fs/promises';
import {publicString,signed,publicKey,verified,sha256} from './protocol.mjs';
const check=(ok,message)=>{if(!ok)throw Error(message)};
// The host must separately authenticate its local account before using cached rights.
// This coordinator never creates a server session or changes installed files.
export class OfflineLicenseSync{
 #cache;#identity;#signingKey;#url;#fetch;#running=null;#timer=null;#active=false;#generation=0;#failures=0;#onStatus;#onError;
 constructor({cache,identity,signingKey,baseURL,allowLoopback=false,endpointPath='/license-test/v1',fetcher=fetch,onStatus=()=>{},onError=()=>{}}){
  const url=new URL(baseURL);check(!url.username&&!url.password&&!url.search&&!url.hash&&(url.protocol==='https:'||(allowLoopback&&url.protocol==='http:'&&url.hostname==='127.0.0.1')),'HTTPS kreves.');
  check(identity?.type==='private'&&identity.asymmetricKeyType==='ed25519'&&cache&&typeof cache.applyRenewal==='function','Lisenslager og enhetsnøkkel kreves.');
  this.#signingKey=signingKey?publicKey(signingKey):null;this.#cache=cache;this.#identity=identity;check(['/license-test/v1','/v1'].includes(endpointPath)&&url.pathname==='/','Ugyldig lisensendepunkt.');this.#url=url.origin+endpointPath;this.#fetch=fetcher;this.#onStatus=onStatus;this.#onError=onError;
 }
 async #call(action,input={}){const r=await this.#fetch(this.#url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action,input}),redirect:'error',signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error('Lisenssynkronisering feilet (HTTP '+r.status+').');return r.json();}
 refresh({force=false}={}){if(this.#running)return this.#running;this.#running=this.#refresh(force).finally(()=>{this.#running=null});return this.#running;}
 async #refresh(force){
  const prior=await this.#cache.candidate();if(!prior)return {status:'activation-required'};if(!force&&!(prior.syncDue??prior.refreshDue))return {status:'current'};
  const {nonce}=await this.#call('offline.refresh.challenge');check(typeof nonce==='string'&&/^[A-Za-z0-9_-]{43}$/.test(nonce),'Ugyldig lisensutfordring.');
  const input={nonce,previous:prior.envelope,deviceKey:publicString(createPublicKey(this.#identity))};
  const response=await this.#call('offline.refresh',{...input,proof:signed(this.#identity,'ULM offline refresh request v1',input)});
  return this.#cache.applyRenewal(response,{nonce,previousId:prior.envelope.claims.id});
 }
 // Explicit delivery only; the host calls after local authentication. Never run on ordinary login by default.
 async #templateRequest(operation,params){
  const local=await this.#cache.read(),prior=await this.#cache.candidate();check(local&&prior&&local.claims.id===prior.envelope.claims.id,'Gyldig lokal lisens kreves.');
  if(operation==='download')check(local.claims.templates?.includes(params.template),'Malen er ikke tildelt.');
  const {nonce}=await this.#call('offline.refresh.challenge');check(typeof nonce==='string'&&/^[A-Za-z0-9_-]{43}$/.test(nonce),'Ugyldig lisensutfordring.');
  const input={nonce,previous:prior.envelope,deviceKey:publicString(createPublicKey(this.#identity)),operation,params};return {result:await this.#call('offline.template',{...input,proof:signed(this.#identity,'ULM offline template request v1',input)}),claims:local.claims};
 }
 #verifyTemplate(row,claims){const m=row?.manifest;check(this.#signingKey&&m&&m.program===claims.program&&claims.templates?.includes(m.template)&&m.template===row.template&&m.version===row.version&&m.sha256===row.sha256&&m.size===row.size&&/^[a-z][a-z0-9.-]{0,128}$/.test(m.template)&&typeof m.version==='string'&&/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(m.version)&&m.version.length<=80&&/^[0-9a-f]{64}$/.test(m.sha256)&&Number.isInteger(m.size)&&m.size>=22&&m.size<=64*1024*1024&&verified(this.#signingKey,'ULM template package v1',m,row.signature),'Ugyldig signert malpakke.');return m;}
 async verifyTemplateProof(row){const local=await this.#cache.read();check(local,'Gyldig lokal lisens kreves.');return this.#verifyTemplate(row,local.claims);}
 async templateCatalog(){const {result,claims}=await this.#templateRequest('catalog',{});check(Array.isArray(result.templates),'Ugyldig malkatalog.');for(const row of result.templates)this.#verifyTemplate(row,claims);return result.templates;}
 async downloadTemplate(row){const local=await this.#cache.read();check(local,'Gyldig lokal lisens kreves.');const m=this.#verifyTemplate(row,local.claims),chunks=[];for(let offset=0;offset<m.size;){const {result:r}=await this.#templateRequest('download',{template:m.template,version:m.version,sha256:m.sha256,offset});const bytes=Buffer.from(r.data,'base64');check(r.template===m.template&&r.version===m.version&&r.sha256===m.sha256&&r.size===m.size&&r.offset===offset&&r.nextOffset===offset+bytes.length&&bytes.length>0&&bytes.length<=384*1024&&r.nextOffset<=m.size,'Ugyldig nedlastingsdel.');chunks.push(bytes);offset=r.nextOffset;}const result=Buffer.concat(chunks);check(result.length===m.size&&sha256(result)===m.sha256,'Malpakkens kontrollsum stemmer ikke.');const latest=await this.#cache.read();check(latest?.claims.templates?.includes(m.template),'Maltildelingen er fjernet.');return result;}
 async #projectRequest(operation,params){
  const local=await this.#cache.read(),prior=await this.#cache.candidate();check(local&&prior&&local.claims.id===prior.envelope.claims.id,'Gyldig lokal lisens kreves.');
  if(operation==='download')check(local.claims.projectPackages?.includes(params.project),'Prosjektet er ikke tildelt.');
  const {nonce}=await this.#call('offline.refresh.challenge');check(typeof nonce==='string'&&/^[A-Za-z0-9_-]{43}$/.test(nonce),'Ugyldig lisensutfordring.');
  const input={nonce,previous:prior.envelope,deviceKey:publicString(createPublicKey(this.#identity)),operation,params};return {result:await this.#call('offline.project',{...input,proof:signed(this.#identity,'ULM offline project request v1',input)}),claims:local.claims};
 }
 #verifyProject(row,claims){const m=row?.manifest;check(this.#signingKey&&m&&m.program===claims.program&&claims.projectPackages?.includes(m.project)&&m.project===row.project&&m.version===row.version&&m.sha256===row.sha256&&m.size===row.size&&/^[a-z][a-z0-9.-]{0,128}$/.test(m.project)&&typeof m.version==='string'&&/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(m.version)&&m.version.length<=80&&/^[0-9a-f]{64}$/.test(m.sha256)&&Number.isInteger(m.size)&&m.size>=22&&m.size<=2*1024**3&&verified(this.#signingKey,'ULM project package v1',m,row.signature),'Ugyldig signert prosjektpakke.');return m;}
 async projectCatalog(){const {result,claims}=await this.#projectRequest('catalog',{});check(Array.isArray(result.projects),'Ugyldig prosjektkatalog.');for(const row of result.projects)this.#verifyProject(row,claims);return result.projects;}
 async #downloadProjectChunks(row,consume){const local=await this.#cache.read();check(local,'Gyldig lokal lisens kreves.');const m=this.#verifyProject(row,local.claims),hash=createHash('sha256');for(let offset=0;offset<m.size;){const {result:r}=await this.#projectRequest('download',{project:m.project,version:m.version,sha256:m.sha256,offset});const bytes=Buffer.from(r.data,'base64');check(r.project===m.project&&r.version===m.version&&r.sha256===m.sha256&&r.size===m.size&&r.offset===offset&&r.nextOffset===offset+bytes.length&&bytes.length>0&&bytes.length<=384*1024&&r.nextOffset<=m.size,'Ugyldig nedlastingsdel.');await consume(bytes);hash.update(bytes);offset=r.nextOffset;}check(hash.digest('hex')===m.sha256,'Prosjektpakkens kontrollsum stemmer ikke.');const latest=await this.#cache.read();check(latest?.claims.projectPackages?.includes(m.project),'Prosjekttildelingen er fjernet.');return m.size;}
 async downloadProject(row){check(row?.size<=64*1024**2,'Store prosjektpakker må lastes ned direkte til fil.');const chunks=[];await this.#downloadProjectChunks(row,b=>chunks.push(b));return Buffer.concat(chunks);}
 async downloadProjectToFile(row,path){const f=await open(path,'wx',0o600);try{const size=await this.#downloadProjectChunks(row,b=>f.writeFile(b));await f.sync();await f.close();return {size,sha256:row.sha256};}catch(e){await f.close().catch(()=>{});await rm(path,{force:true});throw e;}}

 // Start after local authentication; startup never waits for network. One request at a time.
 // Poll local due-time once a minute; network errors use bounded exponential retry.
 start(){if(this.#active)return;this.#active=true;this.#generation++;this.#failures=0;this.#schedule(0,this.#generation);}
 #schedule(ms,generation){if(!this.#active||generation!==this.#generation)return;this.#timer=setTimeout(()=>this.#tick(generation),ms);this.#timer.unref?.();}
 async #tick(generation){try{const result=await this.refresh();if(generation!==this.#generation)return;this.#failures=0;this.#onStatus(result);if(['revoked','reauthenticate','activation-required'].includes(result.status)){this.stop();return;}}catch(e){if(generation!==this.#generation)return;this.#failures=Math.min(7,this.#failures+1);try{this.#onError(e)}catch{}}finally{this.#schedule(Math.min(3600000,60000*2**Math.max(0,this.#failures-1)),generation);}}
 stop(){this.#active=false;this.#generation++;clearTimeout(this.#timer);this.#timer=null;}
}
