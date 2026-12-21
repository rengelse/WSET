/** Runtime approval is separate from ZIP import and module selection. The approved
 * digest binds manifest, profile and executable bytes. The ZIP cannot grant trust. */
import {createHash} from 'node:crypto';
import {assertPublisherTrusted} from './universal-module-contract.mjs';
import {assertBackendApproved,approveBackendVersion} from './universal-backend.mjs';
import {readSafeProjectFile} from './safe-project-path.mjs';
import {inspectProgramFiles,PROGRAM_ID} from './program-module-contract.mjs';
const RELEASE_DIGESTS=Object.freeze({'1.0.1':'70aa0f5be341f1a70cbf553de606e2141968bbee46c9e9a262225281fd342eef'});
const FILES=['module.json','translation.json','runtime.mjs'];
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
export const TRUST_FILE='translation-runtime-trust.json';
async function runtimeSnapshot(libraryRoot,selected){
 if(!selected||selected.id!==PROGRAM_ID||selected.contractVersion!==2)throw Error('Programmodulen har ikke en ekstern runtime.');
 const entries=await Promise.all([...FILES,...(selected.publisher?['signature.json']:[])].map(async name=>({name:`modules/${PROGRAM_ID}/${name}`,bytes:await readSafeProjectFile(selected.root,name,{maxBytes:256*1024})})));
 const checked=inspectProgramFiles(entries);
 if(checked.publisher!==selected.publisher||checked.version!==selected.version||checked.contractVersion!==2||JSON.stringify(checked.profile)!==JSON.stringify(selected.profile))throw Error('Modulens innhold er endret.');
 const digest=hash(JSON.stringify(FILES.map(n=>[n,hash(checked.files.get(n))])));
 return {checked,digest};
}
export async function approveSignedTranslationRuntime(libraryRoot,selected){
 const {checked}=await runtimeSnapshot(libraryRoot,selected);if(!checked.publisher)throw Error('Runtime er ikke signert.');await assertPublisherTrusted(libraryRoot,checked.publisher,selected.id);await approveBackendVersion(libraryRoot,{id:selected.id,version:selected.version,checksum:selected.checksum},checked.files,'local-runtime');
}
export async function approvedRuntimeSnapshot(libraryRoot,selected){
 const {checked,digest}=await runtimeSnapshot(libraryRoot,selected);
 let approved=Object.hasOwn(RELEASE_DIGESTS,checked.version)&&RELEASE_DIGESTS[checked.version]===digest;
 // Local maintainer trust list: manually supplied via a separate trusted channel.
 // Never accept a replacement for a built-in release version.
 if(checked.publisher){await assertPublisherTrusted(libraryRoot,checked.publisher,selected.id);await assertBackendApproved(libraryRoot,{id:selected.id,version:selected.version,checksum:selected.checksum},checked.files,'local-runtime');approved=true;}
 if(!approved&&!Object.hasOwn(RELEASE_DIGESTS,checked.version)){
  let list;try{list=JSON.parse((await readSafeProjectFile(libraryRoot,TRUST_FILE,{maxBytes:64*1024})).toString('utf8'));}catch(e){if(e.code!=='ENOENT')throw Error('Ugyldig lokal runtime-tillitsliste.');}
  approved=list?.schema==='wset-translation-runtime-trust-v1'&&Array.isArray(list.releases)&&list.releases.some(r=>r?.version===checked.version&&r?.sha256===digest);
 }
 if(!approved)throw Error('Translation Engine-runtime er ikke godkjent. Kontroller utgiver og SHA-256 før du oppdaterer den lokale tillitslisten.');
 return {digest,bytes:checked.files.get('runtime.mjs'),profile:{schema:'wset-translation-profile-v1',...checked.profile}};
}
export async function loadApprovedRuntime(snapshot){
 // Execute the verified in-memory snapshot, not a subsequently replaceable disk path.
 // This is trusted code with host privileges, NOT a sandbox.
 const mod=await import('data:text/javascript;base64,'+snapshot.bytes.toString('base64'));
 if(typeof mod.createTranslationModule!=='function')throw Error('Ugyldig Translation Engine-runtime API.');
 return mod.createTranslationModule;
}
