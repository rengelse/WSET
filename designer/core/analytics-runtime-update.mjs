import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import {reportProgress} from './deployment-progress.mjs';
import {remoteBytes,remoteEntry,assertAccount,runPublicationTransaction} from './publication-transaction.mjs';
import {inspectAnalyticsRecovery} from './analytics-server-automation.mjs';
import {assertApprovedPayload,approvedAnalyticsRuntimeReleases} from './analytics-publication.mjs';
import {signedCentralFiles} from './analytics-central-consent.mjs';
const p=path.posix,sha=b=>createHash('sha256').update(b).digest('hex');
// Exact byte fingerprints from the reviewed 1.5.1–1.5.5 module releases.
const releases=Object.freeze({
  "1.5.1": {
    "private/app/analytics/assistant.php": "a739b9d240673a0c767941222c44f71e19f8c733901f17fba9a3085428149c4e",
    "private/app/analytics/bootstrap.php": "ee81a5d0a8e1494ab59ee77bcb4f967d2946fcd2bd978f9026c1cb697db20624",
    "private/app/analytics/config.example.php": "2188474ec503f8ace5211dcaaf83a94ce8a6b0df2bc25117cb763c006bc890fe",
    "private/app/analytics/conversion.php": "710424b3c7335637429717f3dbaa342980aff5046bb8fa5f0e69bd61ac987ade",
    "private/app/analytics/core.php": "9901bd8ac40ea3dad6adaa8de733665c1f24b03b3d5ab570269e1040d2dad40d",
    "private/app/analytics/furniture.php": "86a9d4911958a8a8c74abf8d1cb96d20ae65c01a285337275ccf44e2fe34d8e0",
    "private/app/analytics/maintenance.php": "9709ea7dc99f0d8cd6de01577a9c253799743807317c832c73fc92975cc82a1e",
    "private/app/analytics/schema.sql": "aaa5e8122a171b1a796b94de723b4fd0dafda146561931f59b542c48022f6171",
    "private/app/analytics/schema.sqlite.sql": "6bbc1453904afc40bab1c9a2ae3ea9c3b82420828509a9d8cb499f1185f582e0",
    "private/app/analytics/storage.php": "020f2c4cb354bb912b0d04885a13394c91469bfefe1f346a438c721a84e455f5",
    "private/app/analytics/store.php": "b3618c5b7c7cc2cfe0c8927aad7eac8f0ff9323eddc7bf555aa57e6dd5afd9af",
    "public/api/analytics/collect.php": "5e3bc6176ec58d6adf38a72fa419735b4e52aae5d67d023d6bd2f6c861a2bc41",
    "public/api/analytics/report.php": "bac2f3aa524be3347a2417b45f98cda8644329c9dfca5fd7b9d50a1bd5725d43",
    "public/assets/analytics/collector.js": "62e6d29cb9c06826414b2ec96a08a556ab7fe40546798c786996dd63b48c9efe"
},
  "1.5.2": {
    "private/app/analytics/assistant.php": "a739b9d240673a0c767941222c44f71e19f8c733901f17fba9a3085428149c4e",
    "private/app/analytics/bootstrap.php": "ee81a5d0a8e1494ab59ee77bcb4f967d2946fcd2bd978f9026c1cb697db20624",
    "private/app/analytics/config.example.php": "2188474ec503f8ace5211dcaaf83a94ce8a6b0df2bc25117cb763c006bc890fe",
    "private/app/analytics/conversion.php": "710424b3c7335637429717f3dbaa342980aff5046bb8fa5f0e69bd61ac987ade",
    "private/app/analytics/core.php": "9901bd8ac40ea3dad6adaa8de733665c1f24b03b3d5ab570269e1040d2dad40d",
    "private/app/analytics/furniture.php": "86a9d4911958a8a8c74abf8d1cb96d20ae65c01a285337275ccf44e2fe34d8e0",
    "private/app/analytics/maintenance.php": "9709ea7dc99f0d8cd6de01577a9c253799743807317c832c73fc92975cc82a1e",
    "private/app/analytics/schema.sql": "aaa5e8122a171b1a796b94de723b4fd0dafda146561931f59b542c48022f6171",
    "private/app/analytics/schema.sqlite.sql": "a7150e93d739b7d91f2d0eee01f6ed811b28af5f3988124630b11026a2d3d030",
    "private/app/analytics/storage.php": "40d104c5f2eee61a792b28ce327f51b941eb775a2dbf2076626eec14ccb8030e",
    "private/app/analytics/store.php": "f6022d187ad6276db8ca1b6cde23c0412f06dff97361e3b6f28a0c8f2e5473fc",
    "public/api/analytics/collect.php": "5e3bc6176ec58d6adf38a72fa419735b4e52aae5d67d023d6bd2f6c861a2bc41",
    "public/api/analytics/report.php": "91eb72085a38d1c964177fb4f3884cc3f37f780557ee126f0e8a7d290620f2bc",
    "public/assets/analytics/collector.js": "62e6d29cb9c06826414b2ec96a08a556ab7fe40546798c786996dd63b48c9efe"
  },
  "1.5.3": {
    "private/app/analytics/assistant.php": "a739b9d240673a0c767941222c44f71e19f8c733901f17fba9a3085428149c4e",
    "private/app/analytics/bootstrap.php": "ee81a5d0a8e1494ab59ee77bcb4f967d2946fcd2bd978f9026c1cb697db20624",
    "private/app/analytics/config.example.php": "2188474ec503f8ace5211dcaaf83a94ce8a6b0df2bc25117cb763c006bc890fe",
    "private/app/analytics/conversion.php": "710424b3c7335637429717f3dbaa342980aff5046bb8fa5f0e69bd61ac987ade",
    "private/app/analytics/core.php": "d780884880a1e135cd8a1e57576fc3da0f0dd7dc4c0026b8c454a460a1fea2b1",
    "private/app/analytics/furniture.php": "86a9d4911958a8a8c74abf8d1cb96d20ae65c01a285337275ccf44e2fe34d8e0",
    "private/app/analytics/maintenance.php": "9709ea7dc99f0d8cd6de01577a9c253799743807317c832c73fc92975cc82a1e",
    "private/app/analytics/schema.sql": "aaa5e8122a171b1a796b94de723b4fd0dafda146561931f59b542c48022f6171",
    "private/app/analytics/schema.sqlite.sql": "a7150e93d739b7d91f2d0eee01f6ed811b28af5f3988124630b11026a2d3d030",
    "private/app/analytics/storage.php": "40d104c5f2eee61a792b28ce327f51b941eb775a2dbf2076626eec14ccb8030e",
    "private/app/analytics/store.php": "449e737d4324823b87b3ba681b6aa6f1c056f2d08abca4de1416941021ef71fd",
    "public/api/analytics/collect.php": "5e3bc6176ec58d6adf38a72fa419735b4e52aae5d67d023d6bd2f6c861a2bc41",
    "public/api/analytics/report.php": "923eca863e2ddfbff9a0351fd5a8503797165fc9f02259bc698c95ed8db5e06b",
    "public/assets/analytics/collector.js": "62e6d29cb9c06826414b2ec96a08a556ab7fe40546798c786996dd63b48c9efe"
  },
  "1.5.4": {
    "private/app/analytics/assistant.php": "a739b9d240673a0c767941222c44f71e19f8c733901f17fba9a3085428149c4e",
    "private/app/analytics/bootstrap.php": "ee81a5d0a8e1494ab59ee77bcb4f967d2946fcd2bd978f9026c1cb697db20624",
    "private/app/analytics/config.example.php": "2188474ec503f8ace5211dcaaf83a94ce8a6b0df2bc25117cb763c006bc890fe",
    "private/app/analytics/conversion.php": "710424b3c7335637429717f3dbaa342980aff5046bb8fa5f0e69bd61ac987ade",
    "private/app/analytics/core.php": "615973f76cbe8536df763b6ddb80b806c5a4e86701745fce7f484fda31770147",
    "private/app/analytics/furniture.php": "86a9d4911958a8a8c74abf8d1cb96d20ae65c01a285337275ccf44e2fe34d8e0",
    "private/app/analytics/maintenance.php": "9709ea7dc99f0d8cd6de01577a9c253799743807317c832c73fc92975cc82a1e",
    "private/app/analytics/schema.sql": "aaa5e8122a171b1a796b94de723b4fd0dafda146561931f59b542c48022f6171",
    "private/app/analytics/schema.sqlite.sql": "a7150e93d739b7d91f2d0eee01f6ed811b28af5f3988124630b11026a2d3d030",
    "private/app/analytics/storage.php": "40d104c5f2eee61a792b28ce327f51b941eb775a2dbf2076626eec14ccb8030e",
    "private/app/analytics/store.php": "1272b2e0736ab9f6ec18eb6e4fe156192c24ec8389ea58637d74089e4fc904aa",
    "public/api/analytics/collect.php": "5e3bc6176ec58d6adf38a72fa419735b4e52aae5d67d023d6bd2f6c861a2bc41",
    "public/api/analytics/report.php": "4c3280f72724319be9963a40c953ee66f5d63a32b5e0d2b4d8ecbf149aa43d9a",
    "public/assets/analytics/collector.js": "62e6d29cb9c06826414b2ec96a08a556ab7fe40546798c786996dd63b48c9efe"
  },
  "1.5.5": {
    "public/assets/analytics/collector.js": "62e6d29cb9c06826414b2ec96a08a556ab7fe40546798c786996dd63b48c9efe",
    "public/api/analytics/report.php": "bcbf7429f5b83184f1a7da95d07e0531c258953edd6e96cd4bad2ee185a274b2",
    "public/api/analytics/collect.php": "5e3bc6176ec58d6adf38a72fa419735b4e52aae5d67d023d6bd2f6c861a2bc41",
    "private/app/analytics/assistant.php": "a739b9d240673a0c767941222c44f71e19f8c733901f17fba9a3085428149c4e",
    "private/app/analytics/config.example.php": "2188474ec503f8ace5211dcaaf83a94ce8a6b0df2bc25117cb763c006bc890fe",
    "private/app/analytics/furniture.php": "86a9d4911958a8a8c74abf8d1cb96d20ae65c01a285337275ccf44e2fe34d8e0",
    "private/app/analytics/storage.php": "40d104c5f2eee61a792b28ce327f51b941eb775a2dbf2076626eec14ccb8030e",
    "private/app/analytics/core.php": "795aabae248ac412809c72eef90a51a342be380fdecbca42114c9c7bd03f8820",
    "private/app/analytics/maintenance.php": "9a5a39185b6fe6d574b81d62a0ef4044346b4ee88b6896a76f78a0fa33d51605",
    "private/app/analytics/store.php": "d8df7f18c382aec31eb4eb8d5c7391d238282f297b725744adb096e98e2d8d47",
    "private/app/analytics/bootstrap.php": "ee81a5d0a8e1494ab59ee77bcb4f967d2946fcd2bd978f9026c1cb697db20624",
    "private/app/analytics/schema.sql": "aaa5e8122a171b1a796b94de723b4fd0dafda146561931f59b542c48022f6171",
    "private/app/analytics/schema.sqlite.sql": "a7150e93d739b7d91f2d0eee01f6ed811b28af5f3988124630b11026a2d3d030",
    "private/app/analytics/conversion.php": "710424b3c7335637429717f3dbaa342980aff5046bb8fa5f0e69bd61ac987ade"
  }
});
const files=['private/app/analytics/maintenance.php','private/app/analytics/core.php','private/app/analytics/schema.sqlite.sql','private/app/analytics/storage.php','private/app/analytics/store.php','public/api/analytics/report.php'];
const dest=(target,k)=>p.join(k.startsWith('private/')?target.account:target.web,k.slice(k.indexOf('/')+1));
const manifestName='.wset-publication-ownership.json';
// Historical pins are read-only compatibility evidence, not a list of allowed
// future versions. New releases use the approved signed payload inventory.
const collector='public/assets/analytics/collector.js',collect='public/api/analytics/collect.php';
// The 1.5.1–1.5.5 raw collector/collect pair was identical. Exact historical
// central variant obtained from the original 1.5.5 signed package, for recovery
// even when an older package is no longer present in the local library.
const legacyCentral=Object.freeze({
 'public/assets/analytics/collector.js':'6bf0c0e097376779a5e81cd0de8d054d64de56c24ae288e32302398ad235c943',
 'public/api/analytics/collect.php':'863965f34aa9d0a72881a3464988b04b3ae67cf8c976c4cbf56a6455b9b2050d',
 'public/assets/analytics/consent-bridge.js':'48667fb9c13384cc5e265b33fbcdfe933bd0370b518493158dd719cefc35266e',
 'public/api/analytics/consent-receipt.php':'fd9a0d6ba23702f50c7ca93eb45bee4ba2f40e5fa7e651d2d1ac3c3230067e85',
 'private/app/analytics/central-consent.php':'a55ab60946d93da0e1dba3c290f1f34820f22b4015d7daafc35d56b749fd4fd9',
 'private/app/analytics/host-assistant.php':'7632d657d2ae7bea99a671e17c1eccf29a3b7bc27ed506df6ce0d452771f3ad8',
 'private/app/analytics/host-conversion.php':'5319d2b406345e47e8b17276fb25dd800867ed0b9e55f2936734a836858b348d',
 'public/api/analytics/assistant-consent.php':'f528ffb03bbc9a2a97f31159b0b29074da1fb0474269e9e583b145240b5ce342',
 'public/api/analytics/conversion-consent.php':'b727a328dce9d7a8dfa179d720473431c85d192039763bae259e6c4d1e652378'
});
const centralKeys=Object.keys(legacyCentral).filter(k=>k!==collector&&k!==collect);
const centralGuards=['public/assets/analytics/consent-bridge.js','private/app/analytics/central-consent.php','public/api/analytics/consent-receipt.php'];
const runtimeKeys=Object.keys(releases['1.5.5']);
const same=(a,b,keys=Object.keys(a))=>keys.every(k=>a[k]===b[k]);
const exact=(a,b)=>Object.keys(a).length===Object.keys(b).length&&same(a,b);
const stable=v=>typeof v==='string'&&/^(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})$/.test(v);
function compare(a,b){if(!stable(a)||!stable(b))throw Error('Analytics: runtime-oppdatering krever stabil semantisk versjon.');const x=a.split('.').map(Number),y=b.split('.').map(Number);return x[0]-y[0]||x[1]-y[1]||x[2]-y[2];}
const backendKeys=runtimeKeys.filter(k=>k!==collector);
export const analyticsRuntimeFingerprint=runtime=>sha(JSON.stringify(Object.entries(runtime).sort(([a],[b])=>a<b?-1:a>b?1:0)));
const compatibleBackendFiles=new Set(['private/app/analytics/core.php','private/app/analytics/store.php','private/app/analytics/maintenance.php','public/api/analytics/report.php']);
function declaredTransition(source,target,changes){
 // Explicit content-bound, publisher-signed, separately approved contract.
 // Only existing application/report PHP may change. Schemas, bootstrap,
 // storage, config, consent and other services cannot be migrated here.
 return target.update?.fromRuntime.includes(analyticsRuntimeFingerprint(source.runtime))&&changes.every(k=>k===collector||compatibleBackendFiles.has(k));
}
function candidates(){
 const signed=approvedAnalyticsRuntimeReleases().filter(r=>stable(r.version)&&Object.keys(r.runtime).length===runtimeKeys.length&&runtimeKeys.every(k=>Object.hasOwn(r.runtime,k)));
 // Historical server releases may predate the current local library. Their
 // central consent variant is usable only with an approved exact raw pair.
 return [...signed,...Object.entries(releases).filter(([version,runtime])=>!signed.some(r=>r.version===version&&exact(r.runtime,runtime))).map(([version,runtime])=>({version,runtime,central:{...runtime,...legacyCentral}}))];
}
function releaseTarget(payload){
 assertApprovedPayload(payload);
 const ref=payload.ref;
 const release=candidates().find(r=>r.version===ref.version&&r.checksum===ref.checksum);
 if(!release||compare(ref.version,'1.5.2')<0)throw Error('Analytics: valgt versjon har ingen verifisert, databevarende runtime-oppdatering.');
 const incoming=new Map([...payload.privateFiles.map(f=>['private/'+f.name,f.bytes]),...payload.publicFiles.map(f=>['public/'+f.name,f.bytes])]);
 const actual=Object.fromEntries([...incoming].map(([k,b])=>[k,sha(b)]));
 if(!exact(release.runtime,actual))throw Error('Analytics: modulens runtime avviker fra godkjent overgang.');
 return {release,incoming};
}
async function readRuntime(session,target,staging){
 const hashes={};for(const k of [...runtimeKeys,...centralKeys]){const b=await remoteBytes(session,dest(target,k),staging,2*1024*1024,target.account);hashes[k]=b?sha(b):null;}
 const central=centralGuards.some(k=>!!hashes[k]);
 const pool=candidates();
 const matches=pool.filter(r=>central?r.central&&same(r.central,hashes,[...runtimeKeys,...centralKeys]):same(r.runtime,hashes,runtimeKeys));
 if(!matches.length){
  const closest=pool.map(r=>({version:r.version,diff:(central?[...runtimeKeys,...centralKeys]:runtimeKeys).filter(k=>(central?r.central?.[k]:r.runtime[k])!==hashes[k])})).sort((a,b)=>a.diff.length-b.diff.length)[0];
  throw Error('Analytics: serverens runtime er ukjent eller ufullstendig. Nærmeste kjente versjon: '+closest?.version+'. Avvik: '+(closest?.diff.map(k=>k+' ('+(hashes[k]?'avvikende kontrollsum':'mangler')+')').join(', ')||'samtykkebro / samtykkekontroll')+'. Ingen filer er endret.');
 }
 matches.sort((a,b)=>compare(b.version,a.version));
 return {hashes,central,matches};
}
function targetRuntime(release,incoming,central){
 if(!central)return {desired:release.runtime,incoming};
 if(!release.central)throw Error('Analytics: valgt modul støtter ikke eksisterende sentral samtykkekontrakt.');
 const adapted=signedCentralFiles(incoming.get(collector),incoming.get(collect));
 for(const k of [collector,collect]){const b=Buffer.from(adapted[k]);if(sha(b)!==release.central[k])throw Error('Analytics: samtykkeruntime avviker fra godkjent innhold.');incoming.set(k,b);}
 return {desired:Object.fromEntries(runtimeKeys.map(k=>[k,release.central[k]])),incoming};
}
function knownTransition(source,target){
 // Previously reviewed migrations remain supported, but no new PHP/schema
 // migration is inferred from signatures or semantic versions alone.
 const old=Object.keys(releases).find(v=>same(source.runtime,releases[v],backendKeys));
 const next=Object.keys(releases).find(v=>same(target.runtime,releases[v],backendKeys));
 return !!old&&!!next&&compare(old,next)<=0;
}
function deletionCapable(r){return same(r.runtime,releases['1.5.5'],backendKeys)||r.update?.keywordDelete==='stdin-v1';}
export async function maintainAnalyticsRuntime({session, target, payload, staging, journalDir, profile, siteId, approve, verify, allowMissing=false,approveMissing,progress}){
 reportProgress(progress,'runtime');await assertAccount(session,target.account);
 // Never create an installation or a database from the maintenance path.
 const storage=p.join(target.account,'storage'),dir=p.join(storage,'analytics');
 const absent=async()=>{if(!allowMissing&&!approveMissing)throw Error('Analytics: eksisterende privat lagring mangler. Ingen database opprettes.');
  // A new installation is permitted only after confirming an empty private storage
  // directory. Existing runtime is handled by the normal signed ownership checks.
  let runtimePresent=false;
  for(const parts of [['app','analytics'],[target.webRoot||p.basename(target.web),'api','analytics'],[target.webRoot||p.basename(target.web),'assets','analytics']]){let d=target.account;for(const part of parts){d=p.join(d,part);const e=await remoteEntry(session,d);if(!e)break;if(e.type!=='directory')throw Error('Analytics: utrygg runtime-sti.');if(d===p.join(target.account,...parts))runtimePresent=true;}}
  if(approveMissing){reportProgress(progress,'approval');return await approveMissing({runtimePresent,account:target.account,web:target.web})?null:{started:false};}
  if(runtimePresent)throw Error('Analytics: eksisterende runtime uten privat konfigurasjon. Gjenopprett serverbackup før ny installasjon.');
  return null;
 };
 for(const d of [storage,dir]){const e=await remoteEntry(session,d);if(!e)return absent();if(e.type!=='directory')throw Error('Analytics: utrygg privat mappe.');}
 const config=await remoteEntry(session,p.join(dir,'config.php'));
 if(!config){if((allowMissing||approveMissing)&&!(await session.list(dir)).length)return absent();throw Error('Analytics: privat konfigurasjon mangler. Ingen database opprettes.');}
 if(!siteId)throw Error('Analytics er allerede installert. Velg Koble til eksisterende Analytics før vedlikehold.');
 const info=await inspectAnalyticsRecovery(session,target,staging);
 if(info.siteId!==siteId)throw Error('Analytics: serverens nettsted-ID avviker fra lokal rapporttilgang.');
 const {release,incoming:raw}=releaseTarget(payload),selected=release.version;
 const {hashes,central,matches}=await readRuntime(session,target,staging);
 const {desired,incoming}=targetRuntime(release,raw,central);
 const exactTarget=same(desired,hashes,runtimeKeys);
 const source=exactTarget?(matches.find(r=>r.version===selected)||matches[0]):matches[0],installed=source.version;
 if(!exactTarget&&compare(installed,selected)>0)throw Error('Analytics: nedgradering er blokkert.');
 if(central&&!same(release.central,hashes,centralKeys))throw Error('Analytics: overgang krever endring av samtykkekontrakten. Ingen filer er endret.');
 const changes=runtimeKeys.filter(k=>hashes[k]!==desired[k]);
 if(changes.some(k=>k!==collector)&&!(knownTransition(source,release)&&changes.every(k=>files.includes(k)||k===collector))&&!declaredTransition(source,release,changes))throw Error('Analytics: overgang krever ikke-godkjent databevarende backend-oppdatering. Ingen filer er endret.');
 const manifestPath=p.join(target.account,manifestName),oldManifest=await remoteBytes(session,manifestPath,staging,4*1024*1024,target.account);
 let manifest=null;if(oldManifest){try{manifest=JSON.parse(oldManifest);}catch{throw Error('Analytics: ugyldig eierskapsmanifest.');}if(manifest.schema!==1||manifest.owner!==info.siteId||manifest.web!==target.web||!manifest.files||typeof manifest.files!=='object'||Array.isArray(manifest.files))throw Error('Analytics: eierskapsmanifestet avviker fra serveridentiteten.');}
 reportProgress(progress,'approval');if(!await approve({installed,selected,count:changes.length,siteId:info.siteId,backend:info.backend}))return {started:false};
 // Authenticate the existing HTTPS report and reject wrong site/key before any write.
 reportProgress(progress,'https');await verify(info);
 const recheck=async expected=>{const now=await inspectAnalyticsRecovery(session,target,staging);if(now.siteId!==info.siteId||now.markerHash!==info.markerHash||!now.old.equals(info.old))throw Error('Analytics: konfigurasjon eller lagringsidentitet ble endret under vedlikehold.');for(const [k,h] of Object.entries(expected)){const b=await remoteBytes(session,dest(target,k),staging,2*1024*1024,target.account);if((b?sha(b):null)!==h)throw Error('Analytics: runtime endret under vedlikehold.');}};
 const rows=[];async function add(destination,bytes,expectedHash,privateFile){const id=randomUUID(),source=pLocal(staging,id);await writeFile(source,bytes,{flag:'wx',mode:0o600});rows.push({id,dest:destination,type:'file',policy:'replace',source,size:bytes.length,sourceHash:sha(bytes),expectedHash,private:privateFile,status:'waiting'});}
 for(const k of changes)await add(dest(target,k),incoming.get(k),hashes[k],k.startsWith('private/'));
 // Preserve original publication owner and unrelated inventory; refresh only existing changed entries.
 if(manifest&&changes.length){let edited=false;for(const k of changes){const key=k.startsWith('private/')?k.slice(8):'web/'+k.slice(7);if(Object.hasOwn(manifest.files,key)){if(manifest.files[key]!==hashes[k])throw Error('Analytics: eierskapsmanifestet har avvikende runtime-hash.');manifest.files[key]=desired[k];edited=true;}}if(edited)await add(manifestPath,Buffer.from(JSON.stringify(manifest,null,2)+'\n'),sha(oldManifest),true);}
 let verification;
 if(rows.length){const expected={...hashes};for(const k of changes)expected[k]=desired[k];const tx=await runPublicationTransaction({session,account:target.account,rows,staging,journalDir,profile,cancelled:()=>false,progress,beforeActivate:()=>recheck(hashes),beforeCommit:async()=>{await recheck(expected);verification=await verify(info,selected);await recheck(expected);}});if(!tx.committed||tx.recovery)throw Error(rows.find(r=>r.status==='failed'&&r.error!=='Tilbakeført etter avbrutt publisering.')?.error||'Analytics: oppdatering feilet. Kontroller serverens gjenopprettingsstatus.');}
 else {reportProgress(progress,'final-verify');await recheck(hashes);verification=await verify(info,selected);await recheck(hashes);}
 return {started:true,changed:changes.length,installedVersion:selected,verification};
}
export async function deleteAnalyticsKeywordOnServer({session,target,staging,value,siteId,verify,approve}){
 const {assertKeyword}=await import('./analytics-keywords.mjs');assertKeyword(value);
 if(typeof session.deleteAnalyticsKeyword!=='function')throw Error('Sletting krever SFTP med SSH/PHP CLI.');
 const info=await inspectAnalyticsRecovery(session,target,staging);if(info.siteId!==siteId||!info.scopes.includes('real_estate'))throw Error('Analytics: nettsted-ID eller eiendomsstatistikk avviker.');
 const check=async()=>{const found=await readRuntime(session,target,staging).catch(e=>{throw Error('Sletting krever verifisert Analytics-runtime: '+e.message);});const release=found.matches.find(deletionCapable);if(!release)throw Error('Sletting krever verifisert Analytics med kompatibel vedlikeholdskontrakt.');return {release,hashes:found.hashes};};
 const initial=await check();await verify(info,initial.release.version);if(!await approve())return {started:false};
 const now=await inspectAnalyticsRecovery(session,target,staging);if(now.siteId!==info.siteId||now.markerHash!==info.markerHash||!now.old.equals(info.old))throw Error('Analytics: serveridentitet er endret.');const current=await check();if(!exact(initial.hashes,current.hashes))throw Error('Analytics: runtime endret under vedlikehold.');
 const raw=await session.deleteAnalyticsKeyword(dest(target,'private/app/analytics/maintenance.php'),Buffer.from(value+'\n','utf8'));
 const match=/^Deleted aggregate rows: (\d+)\r?\nOK\r?\n$/.exec(raw.toString('utf8'));const deleted=match?Number(match[1]):NaN;if(!Number.isSafeInteger(deleted))throw Error('Slettestatus ukjent. Kontroller statistikken; ikke gjenta automatisk.');return {started:true,deleted};
}
const pLocal=(dir,name)=>path.join(dir,name);
