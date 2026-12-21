import {createHash} from 'node:crypto';
import {validatePublicationOwnership} from './publication-transaction.mjs';
import {posix as p} from 'node:path';
import {selectedProgramModule,moduleReference} from './module-library.mjs';
import {validateUniversalSettings,activeModuleLanguages,universalId} from './universal-module-contract.mjs';
import {assertBackendApproved} from './universal-backend.mjs';
import {validatePrivateProvision,validPrivateSecret} from './private-provision-contract.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
const same=(a,b)=>a?.id===b?.id&&a?.version===b?.version&&a?.checksum===b?.checksum;
const safeAccount=a=>typeof a==='string'&&a.length<=500&&/^\/(?:[A-Za-z0-9_.-]+\/)*[A-Za-z0-9_.-]+$/.test(a)&&!a.split('/').some(x=>x==='.'||x==='..');
const webRoots=['www','public','public_html'];
export function provisioningTarget(profile,account,webRoot,origin,{verifiedRoot=false}={}){
 if(profile?.protocol!=='sftp'||!profile.fingerprint||!(safeAccount(account)||verifiedRoot&&account==='/')||!webRoots.includes(webRoot)||['www','public','public_html','storage','app','vendor','config'].includes(p.basename(account).toLowerCase()))throw Error('Privat oppsett krever godkjent SFTP-vert, absolutt kontomappe og gyldig webrot.');
 let u;try{u=new URL(origin);}catch{}if(!u||u.protocol!=='https:'||u.origin!==origin||u.username||u.password||u.port||u.hostname==='localhost')throw Error('Registrer nettstedets HTTPS-domene i prosjektinformasjonen.');
 return {profileId:profile.id,host:profile.host,port:profile.port,username:profile.username,fingerprint:profile.fingerprint,account,webRoot,origin};
}
export function provisionSecretScope(project,ref,target,id){return {projectId:project.projectId,projectRoot:project.root,ref,action:'private-'+id,url:JSON.stringify(target)};}
const parse=bytes=>{try{return JSON.parse(bytes.toString('utf8'));}catch{throw Error('Ugyldig publisert konfigurasjon.');}};
// Verify published ownership and byte identity, including all signed backend dependencies.
export async function verifyPrivateDeployment({session,project,selected,plan,target,action,locked=false}){
 const account=target.account,web=p.join(account,target.webRoot),base=`app/wset-modules/${selected.id}/`;
 if(plan?.account!==account||plan?.web!==web||plan.kind!=='website')throw Error('Generert nettsted samsvarer ikke med servermålet.');
 if(typeof session.readBounded!=='function'||typeof session.privatePhp!=='function'||typeof session.realpath!=='function'||typeof session.lstat!=='function')throw Error('Serveren støtter ikke privat SSH/PHP-oppsett.');
 async function dir(name){if((await session.lstat(name))?.type!=='directory'||await session.realpath(name)!==name)throw Error('Utrygg servermappe.');}
 await dir(account);await dir(web);
 async function read(rel,limit){const dest=p.join(account,rel);if(!dest.startsWith(account==='/'?'/':account+'/'))throw Error('Ugyldig serversti.');const parents=[];for(let d=p.dirname(dest);d!==account;d=p.dirname(d))parents.unshift(d);for(const d of parents)await dir(d);const stat=await session.lstat(dest);if(stat?.type!=='file'||!Number.isSafeInteger(stat.size)||stat.size<0||stat.size>limit||await session.realpath(dest)!==dest)throw Error('Serverfil mangler eller er utrygg. Publiser nettstedet på nytt.');const b=await session.readBounded(dest,limit);if(b.length!==stat.size)throw Error('Serverfil endret under kontroll.');return b;}
 if(!locked&&await session.lstat(p.join(account,'.wset-transfer-publication-lock')))throw Error('En publisering pågår på serveren.');
 const ownership=validatePublicationOwnership(await read('.wset-publication-ownership.json',4*1024*1024),{owner:project.projectId,web});
 const verified=new Map();
 async function verify(key,expected){if(verified.has(key))return verified.get(key);const rel=key.startsWith('web/')?target.webRoot+'/'+key.slice(4):key;const dest=p.join(account,rel);const row=plan.rows.find(r=>r.dest===dest&&r.type==='file'&&r.policy==='replace');if(!row||!Buffer.isBuffer(row.bytes)||row.bytes.length>1024*1024||expected&&!row.bytes.equals(expected)||ownership.files[key]!==hash(row.bytes))throw Error('Publisert modul eller konfigurasjon er utdatert. Generer og publiser på nytt.');const bytes=await read(rel,1024*1024);if(!bytes.equals(row.bytes))throw Error('Serverfil avviker fra den godkjente publiseringen.');verified.set(key,bytes);return bytes;}
 for(const file of selected.manifest.server.files)await verify(base+file.slice(8),selected.files.get(file));
 // Verify the complete module-owned deployed namespace, not merely the CLI entrypoint.
 for(const row of plan.rows){if(row.type!=='file'||row.policy!=='replace')continue;const rel=p.relative(account,row.dest);if(rel.startsWith(base))await verify(rel);else if(rel.startsWith(target.webRoot+`/assets/wset-modules/${selected.id}/`))await verify('web/'+rel.slice(target.webRoot.length+1));}
 for(const source of Object.values(action.request))if(source.source==='package-json')await verify(source.file);
 let consentRevision;
 if(Object.values(action.request).some(s=>s.source==='consent-revision')){
  const provider=parse(await verify('web/assets/wset-consent-provider.json')),id=provider.module;
  if(provider.schema!=='wset-consent-provider-v2'||!universalId(id))throw Error('Publisert samtykkekontrakt mangler.');
  const prefix='web/assets/wset-modules/'+id+'/',contract=parse(await verify(prefix+'consent-provider.json')),settings=parse(await verify(prefix+'settings.json'));
  if(contract.schema!=='wset-module-data-v1'||contract.module!==id||contract.scope!=='public'||contract.values?.schema!=='wset-universal-consent-provider-v2'||contract.values?.apiVersion!==2||contract.values?.defaultDeny!==true||settings.__reviewApproved!==true||!(/^[a-f0-9]{64}$/.test(settings.__reviewFingerprint||'')))throw Error('Publisert samtykkepolicy er ikke godkjent.');
  consentRevision=settings.__reviewFingerprint;
 }
 return {consentRevision,handler:p.join(account,base,selected.manifest.privateProvisioning.handler.slice(8)),packageValue(source){let value=parse(verified.get(source.file));for(const key of source.path){if(!value||typeof value!=='object'||!Object.hasOwn(value,key))throw Error('Forventet publisert verdi mangler.');value=value[key];}if(!['string','number','boolean'].includes(typeof value)||typeof value==='string'&&value.length>1000)throw Error('Ugyldig publisert verdi.');return value;}};
}
export async function privateProvisionContext({libraryRoot,project,input}){
 if(!project?.projectId||input?.projectId!==project.projectId||!universalId(input.id)||project.site?.universalModules?.[input.id]?.enabled!==true)throw Error('Aktiver riktig modul i prosjektet først.');
 const selected=await selectedProgramModule({libraryRoot,id:input.id});if(!selected?.manifest.privateProvisioning)throw Error('Modulen støtter ikke privat oppsett.');const ref=moduleReference(selected);if(!same(ref,input.ref))throw Error('Modulversjonen er endret.');validatePrivateProvision(selected.manifest);await assertBackendApproved(libraryRoot,ref,selected.files);
 return {selected,ref,contract:selected.manifest.privateProvisioning,settings:validateUniversalSettings(selected.manifest,project.site.universalModules[input.id].settings,project.site)};
}
export async function executePrivateProvision({context,project,target,session,plan,input,vault,confirm}){
 const {selected,ref,contract,settings}=context;
 const scope=id=>provisionSecretScope(project,ref,target,id);
 const statuses=async()=>Object.fromEntries(await Promise.all(contract.secrets.map(async s=>[s.id,!!await vault.revision(scope(s.id))])));
 if(input.operation==='status')return {credentials:await statuses()};
 if(input.operation==='store'){
  if(!contract.secrets.some(s=>s.id===input.secret)||!(input.value===null||validPrivateSecret(input.value)))throw Error('Ugyldig privat nøkkelfelt.');
  if(!await confirm('Lagre eller slette lokal privat nøkkel',target))throw Error('Avbrutt.');await vault.set(scope(input.secret),input.value);return {credentials:await statuses()};
 }
 if(input.operation!=='run')throw Error('Ukjent privat operasjon.');
 const action=contract.actions.find(a=>a.id===input.action);if(!action)throw Error('Ukjent privat modulhandling.');
 if(!await confirm(action.label,target))throw Error('Avbrutt.');
 // First check ownership before creating even a lock on the selected account.
 await verifyPrivateDeployment({session,project,selected,plan,target,action});
 const lock=p.join(target.account,'.wset-transfer-publication-lock');
 if(typeof session.mkdir!=='function'||typeof session.rmdir!=='function')throw Error('Serveren mangler sikker publiseringslås.');
 try{await session.mkdir(lock);}catch{throw Error('Kunne ikke reservere serverens publiseringslås.');}
 try{
 const verified=await verifyPrivateDeployment({session,project,selected,plan,target,action,locked:true});
 const request={schema:contract.protocol,action:action.id};
 for(const [key,s] of Object.entries(action.request)){
  if(s.source==='literal')request[key]=s.value;
  else if(s.source==='setting')request[key]=settings[s.id];
  else if(s.source==='origin')request[key]=target.origin;
  else if(s.source==='languages')request[key]=activeModuleLanguages(project.site);
  else if(s.source==='consent-revision')request[key]=verified.consentRevision;
  else if(s.source==='package-json')request[key]=verified.packageValue(s);
  else if(s.source==='secret'){const value=await vault.get(scope(s.id));if(!validPrivateSecret(value))throw Error('Lagre den private nøkkelen først.');request[key]=value;}
  else throw Error('Ugyldig privat parameter.');
 }
 const payload=Buffer.from(JSON.stringify(request));if(payload.length>8192){payload.fill(0);throw Error('Privat forespørsel er for stor.');}
 let result;try{result=parse(await session.privatePhp(verified.handler,payload));}catch{throw Error('Privat serverhandling feilet eller utfallet er ukjent. Kontroller serverstatus før ny handling.');}finally{payload.fill(0);}
 if(result?.schema!==contract.protocol||result.action!==action.id)throw Error('Serveren returnerte ikke forventet svar. Utfallet er ukjent.');
 const fields={};for(const k of action.result){const v=result[k];if(typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=1e12)fields[k]=v;}
 return {credentials:await statuses(),result:fields,action:action.id,at:new Date().toISOString()};
 }finally{try{await session.rmdir(lock);}catch{throw Error('Serverens publiseringslås kunne ikke frigjøres. Kontroller serveren før videre oppsett.');}}
}

// Select only explicitly enabled, signed and reviewed actions from the current package.
// Never use the renderer to supply an action ID or the target of an automatic call.
export function postPublicationCandidates(payloads){
 const candidates=[];
 for(const payload of payloads){
  const manifest=parse(payload.files.get('module.json'));
  const auto=manifest.privateProvisioning?.postPublish;
  if(!auto||payload.settings[auto.enabledSetting]!==true)continue;
  validatePrivateProvision(manifest);
  if(!manifest.permissions.includes('server.post-publication'))throw Error('Tillatelse til etterpublisering mangler.');
  candidates.push({ref:payload.ref,action:auto.action,name:manifest.name,label:manifest.privateProvisioning.actions.find(a=>a.id===auto.action).label,settingsHash:hash(JSON.stringify(payload.settings))});
 }
 return candidates;
}
// One attempt per opted-in module per committed transaction. Report a bounded,
// sanitized outcome; never replay an uncertain operation automatically.
export async function runPostPublicationActions({candidates,libraryRoot,project,plan,session,profile,origin,vault,ready=true,isCurrent=()=>true,save=async()=>{}}){
 const reports=[];
 for(const candidate of candidates){
  const entry={ref:candidate.ref,phase:'afterPublish',status:'passed',settingsHash:candidate.settingsHash,records:[]};
  const message=text=>({type:'message',message:text});
  const status=text=>{entry.records=[message('Automatisk etterpublisering: '+text)];};
  reports.push(entry);
  if(!ready||!isCurrent()||profile?.protocol!=='sftp'||!profile.fingerprint||session?.fingerprint!==profile.fingerprint||!origin){status('Ikke kjørt – publisering, sikkerhet, domene eller SFTP-tilgang er ikke bekreftet.');await save(reports);continue;}
  let context,target;
  try{
   context=await privateProvisionContext({libraryRoot,project,input:{projectId:project.projectId,id:candidate.ref.id,ref:candidate.ref}});
   const auto=context.contract.postPublish;
   if(!auto||auto.action!==candidate.action||context.settings[auto.enabledSetting]!==true||hash(JSON.stringify(context.settings))!==candidate.settingsHash||!isCurrent())throw Error('Endret modul eller prosjekt.');
   target=provisioningTarget(profile,plan.account,plan.webRoot,origin,{verifiedRoot:true});
  }catch{status('Ikke kjørt – modul, godkjenning eller servermål er endret.');await save(reports);continue;}
  status('Påbegynt – utfallet er ikke bekreftet. Ikke gjenta automatisk.');
  // If the local report cannot be written, do not start a side effect.
  await save(reports);
  try{
   const response=await executePrivateProvision({context,project,target,session,plan,input:{operation:'run',action:candidate.action},vault,confirm:async()=>isCurrent()});
   status(response.result.ok===true?'Fullført – serveren bekreftet handlingen.':response.result.ok===false?'Serveren rapporterte feil – kontroller modulstatus.':'Ukjent utfall – kontroller før ny handling.');
   for(const [key,value] of Object.entries(response.result)){
    const label=key.replaceAll('_','-').toLowerCase();
    if(/^[a-z][a-z0-9-]{0,39}$/.test(label)&&!['constructor','prototype','public-files','private-files'].includes(label))entry.records.push({type:'metric',key:label,value:typeof value==='boolean'?Number(value):value});
   }
  }catch{status('Ikke fullført eller ukjent utfall – kontroller nøkkel, server og modulstatus før ny handling.');}
  await save(reports);
 }
 return reports;
}
