/** Profile-based fresh installation and recovery. Original runtime bytes are pinned to v0.4.20.
 * New config only if absent; initialize schema only on explicit consent and empty DB.
 * Never migrate an existing database or overwrite unknown runtime. */
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {posix as p} from 'node:path';
import {assertDevelopmentTarget} from './server-lifecycle.mjs';
import {prepareServiceInstallation} from './server-service-registry.mjs';
import {createPropertyService} from './property-service-client.mjs';
export const recoveryRoot='app/property-service';
export const installProbe='wset-install-probe.php';
export const installProbeHash='0b0ea88776e931b82b410cb9bb30746c81d61ef2b63b056c05fc6aee63c824ad';
export const recoveryProbe='wset-recovery-probe.php';
export const recoveryHashes=Object.freeze({
  "api.php": "376d21a2c842031e3de95ff28a5e6343f18cc1ac5e521bcd82333fa72c23668e",
  "bulk-deletion.php": "7409d08b7fe50e14f512059c694f513e938c545af04906b4e6cec1ea3127cf48",
  "comparectl.php": "534b7ffae4589df972ee3cac3356b6e07b774db7410969a24f8a4528d5bb901e",
  "comparison-maintenance.php": "264c8f8a53bb38acee1bc5165157c6b5eb174cfb56d3a850df823043c5885d87",
  "config.php": "9670376cf793e016670cf60fdf67d903d9bd2b4eaf04ec24614e231b93d1eea3",
  "core.php": "7118a65b89224c5a763c296b98a98815044efed2e317aa8f534a95763939f132",
  "desktop.php": "0a94e7ac875523fbfefc2bf91b5d048886197568acd5afdf696b966f914abb08",
  "feed-deletion.php": "16c2bfe77087ff47bf2c10ca983cb50ec5bdea267905887a7cef6657f5634de8",
  "feed-network.php": "5693fe9369583a893344f0c1b8506e099097002d74900af056f102d1602f0dc7",
  "feed-parser.php": "7384384358eda13c043a555dbf63055af4e3afcc00cd83daf4a3ffe3bb64fa05",
  "feedctl.php": "3886c59147437783fa3898d23664b17525e849d2ffa07b7cc8c845c3aad59c4c",
  "feeds.php": "3dc9ec55a13c30adb8059df2768228ca9258941831fd3d2962ec08bbff86fe1e",
  "original-workspace.php": "c19448580294bd8fdac37f41e63802b2d36c6fe1d8b3c79d4c3ecb44fbe58521",
  "parity-schema.php": "8cafef27ef27e7f9aab7d69ca1143e098fd8d5d960e9bb05dacdf0a79dd4cc9d",
  "parity.php": "b4b94761eabee925b3957d3824eaa57d16c3a1c79d67dbd19768619ae2fb9116",
  "performance-schema.php": "1c5ea989d7c5b8ab1c936cf8ae71a83de8b0039cb6ab785fcb50e7db559f6ad2",
  "price-policy.php": "a20e7dd8aee0c87536472cb4caace3fcc1cd6b516be79ce6014de146e393fa6b",
  "propertyctl.php": "a39fe30ef14475a58b6c376120232192f9a247342308dee4102809a6c1a09f7a",
  "public-catalogue.php": "5ab809b05903e339c629aff7dcceb6ece85a86df9b35c69829e223cf84515616",
  "publication.php": "4bab47afbb210cb5d7aeb8da60e991d29dfce41035ed0056a1327f5e8fe57dd2",
  "schema.sql": "fe4bf7c900725218ab8faff9702e378cea4eea01d5ae3f6dafd944d3756b331c",
  "worker-lib.php": "a0e03b4c55d5590011d92f6846f14deb4ba5dd9f59019b16d9a195dfcd66165f",
  "worker.php": "5a16a3e00663eaa87b5aed19f95202c653e647715e5cc8f194a61d2a528a02ac",
  "wset-recovery-probe.php": "717569c19bc9ba2c59e28e5a409ce05df6d6613f7da392def447d52613183a72"
});
const sha=b=>createHash('sha256').update(b).digest('hex');
export async function recoveryPayload(){
 const result=new Map();for(const [name,digest] of Object.entries(recoveryHashes)){
  const bytes=await readFile(new URL('../runtime/property-service/'+name,import.meta.url));
  if(sha(bytes)!==digest)throw Error('Property Service gjenopprettingspakke har feil kontrollsum: '+name);
  result.set(name,bytes);
 }return result;
}
export function developmentRecoveryAllowed(profile,session,plan){
 try{assertDevelopmentTarget(profile,plan.account);return plan.web===plan.account+'/'+(profile.webRoot||'www')&&profile.fingerprint===session.fingerprint&&typeof session.lstat==='function'&&typeof session.realpath==='function'&&typeof session.propertyRecoveryProbe==='function';}catch{return false;}
}
async function checkDir(session,plan,remoteEntry,name){const e=await remoteEntry(session,p.join(plan.account,name));if(e&&e.type!=='directory')throw Error('Utrygg Property Service-sti: '+name);return !!e;}
export async function preparePropertyRecovery(session,plan,{remoteEntry,remoteBytes,local,allowDevelopmentRecovery=false,requestInstallation}){
 if(plan.rows.some(r=>r.dest===p.join(plan.account,recoveryRoot)||r.dest.startsWith(p.join(plan.account,recoveryRoot)+'/')||r.dest===p.join(plan.account,'storage/property-service')||r.dest.startsWith(p.join(plan.account,'storage/property-service')+'/')))throw Error('Nettsidearkivet kan ikke levere egen Property Service-runtime eller konfigurasjon.');
 const app=await checkDir(session,plan,remoteEntry,'app'),runtime=app&&await checkDir(session,plan,remoteEntry,recoveryRoot);
 const storage=await checkDir(session,plan,remoteEntry,'storage'),configDir=storage&&await checkDir(session,plan,remoteEntry,'storage/property-service');
 const config=configDir&&await remoteEntry(session,p.join(plan.account,'storage/property-service/config.json'));
 if(config&&config.type!=='file')throw Error('Property Service: CONFIG_UNAVAILABLE. Utrygg privat config.json. Ingen filer er endret.');
 const missingConfig=!config;
 if(missingConfig&&(!allowDevelopmentRecovery||typeof requestInstallation!=='function'))throw Error('Property Service: CONFIG_UNAVAILABLE. Privat config.json mangler. Installer i Server Manager på verifisert SFTP som prosjektadministrator. Ingen filer er endret.');
 const required=Object.keys(recoveryHashes).filter(n=>n!==recoveryProbe),existing=new Map();
 for(const name of required){const e=runtime?await remoteEntry(session,p.join(plan.account,recoveryRoot,name)):null;if(e&&e.type!=='file')throw Error('Utrygg Property Service-fil: '+name);if(e)existing.set(name,e);}
 if(existing.size===required.length&&!missingConfig)return plan; // Do not change complete existing service.
 if(!allowDevelopmentRecovery)throw Error('Property Service mangler. Gjenoppretting krever prosjektadministrator med Server Manager-tilgang, godkjent serverprofil og verifisert SFTP. Installer/gjenopprett separat på andre mål. Ingen filer er endret.');
 const payload=await recoveryPayload(),rows=[];
 for(const [name,bytes] of payload){const target=p.join(plan.account,recoveryRoot,name),e=runtime?await remoteEntry(session,target):null;
  if(e){if(e.type!=='file'||!await remoteBytes(session,target,local,1024*1024,plan.account).then(old=>old&&sha(old)===recoveryHashes[name]))throw Error('Property Service har ukjent eller avvikende fil: '+name+'. Ingen filer er endret.');continue;}
  rows.push({dest:target,type:'file',bytes,policy:'replace',expectedHash:null,private:true,phase:0});
 }
 let installation=null;
 if(missingConfig){
  const target=p.join(plan.account,recoveryRoot,installProbe),probeBytes=await readFile(new URL('../runtime/property-service/'+installProbe,import.meta.url));
  if(sha(probeBytes)!==installProbeHash)throw Error('Property Service installasjonspakke har feil kontrollsum.');
  const e=runtime?await remoteEntry(session,target):null;
  if(e){if(e.type!=='file'||!await remoteBytes(session,target,local,1024*1024,plan.account).then(old=>old&&sha(old)===installProbeHash))throw Error('Ukjent installasjonskontroll. Ingen filer er endret.');}
  else rows.push({dest:target,type:'file',bytes:probeBytes,policy:'replace',expectedHash:null,private:true,phase:0});
  const input=await requestInstallation();if(!input)throw Error('Property Service-installasjon avbrutt. Ingen serverfiler er endret.');
  installation=await prepareServiceInstallation('properties',session,input);
  rows.push({dest:p.join(plan.account,'storage/property-service/config.json'),type:'file',bytes:installation.bytes,policy:'replace',expectedHash:null,private:true,contactSecret:true,phase:1});
 }
 return {...plan,...(installation?{propertyInstallation:installation}:{}),propertyRecovery:{...(installation?{installation:true,initialize:installation.initialize,projectId:installation.projectId}:{}),count:rows.length,version:'0.4.20',developmentOnly:false},rows:[...rows,...plan.rows]};
}
export async function verifyPropertyRecovery(session,plan,{remoteEntry,remoteBytes,local,fetcher=fetch,verifyExisting}){
 if(!plan.propertyRecovery)return;
 // Recheck every file after activation, including preserved files. No config bytes read by WSET.
 for(const [name,digest] of Object.entries(recoveryHashes)){const target=p.join(plan.account,recoveryRoot,name);if((await remoteEntry(session,target))?.type!=='file'||!await remoteBytes(session,target,local,1024*1024,plan.account).then(old=>old&&sha(old)===digest))throw Error('Property Service integritetskontroll feilet: '+name);}
 let probe;const installation=plan.propertyInstallation;
 if(installation){const target=p.join(plan.account,recoveryRoot,installProbe);if((await remoteEntry(session,target))?.type!=='file'||!await remoteBytes(session,target,local,1024*1024,plan.account).then(old=>old&&sha(old)===installProbeHash))throw Error('Property Service installasjonskontroll har feil kontrollsum.');}
 try{probe=JSON.parse((installation?await session.propertyInstallationProbe(p.join(plan.account,recoveryRoot,installProbe),installation.initialize?'initialize-empty':'verify'):await session.propertyRecoveryProbe(p.join(plan.account,recoveryRoot,recoveryProbe))).toString('utf8'));}catch{throw Error('Property Service privat PHP-kontroll kunne ikke fullføres.'+(installation?.initialize?' Skjemaoppretting kan ha startet; kontroller databasen før nytt forsøk.':''));}
 if(probe?.ok!==true||probe.service_version!=='0.4.20'||probe.schema_verified!==true)throw Error('Property Service databasekontroll feilet: '+String(probe?.code||'INVALID_PROBE').replace(/[^A-Z0-9_]/g,'')+(probe?.schema_write_attempted?' · Skjemaoppretting startet; kontroller databasen før nytt forsøk.':''));
 if(installation){if(probe.initialized!==installation.initialize)throw Error('Property Service installasjonsmodus avviker. Kontroller databasen før nytt forsøk.');if(probe.project_id!==installation.projectId)throw Error('Property Service prosjektbinding avviker.');const client=createPropertyService({url:installation.url,token:installation.token,projectId:installation.projectId,fetcher});try{await client.verify();}catch(e){throw Error(String(e.message)+(installation.initialize?' · Databaseskjema kan være opprettet selv om filene tilbakeføres.':''));}return {databaseVerified:true,httpsVerified:true,tokenVerified:true};}
 if(typeof verifyExisting!=='function')throw Error('Verifisert API-profil kreves for gjenoppretting av eksisterende konfigurasjon.');
 await verifyExisting();
 return {databaseVerified:true,httpsVerified:true,tokenVerified:true};
}
