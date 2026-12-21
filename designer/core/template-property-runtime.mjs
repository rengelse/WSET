/** Native Property export ABI v1. Trust originates in the exact licensed library archive selected by the user.
 * Signed deliveries retain ULM proof; local sources are distinctly identified.
 * Neither editable project nor generated publication manifest can grant trust.
 * This code defines paths and deterministic host transforms, never MAL versions.
 */
import {createHash} from 'node:crypto';
import {patchEstatePublicationRenderer} from './analytics-publication.mjs';
import {rewriteCentralConsentReference} from './analytics-central-consent.mjs';

const sha=b=>createHash('sha256').update(b).digest('hex');
const src='server/property/runtime/';
const names=['catalogue.php','json-catalogue.php','listing.php','image.php','media-url.php','homepage.php','property-developments.php','property-map-data.php','property-ui-locales.php'];
const listing='api/property/listing.php';
const retired=Buffer.from("<?php\ndeclare(strict_types=1);\nhttp_response_code(410);\nheader('Content-Type: application/json');\necho json_encode(['error'=>'LEGACY_PROPERTY_ADMIN_RETIRED']);\n");
const profiles=new WeakMap();
export function validateRuntimeReference(ref){
 if(!ref||typeof ref.id!=='string'||!/^[a-z][a-z0-9.-]{0,128}$/.test(ref.id)||typeof ref.version!=='string'||!/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(ref.version)||ref.version.length>80||typeof ref.digest!=='string'||!/^[a-f0-9]{64}$/.test(ref.digest)||(Object.hasOwn(ref,'trust')&&ref.trust!=='local'))throw Error('Ugyldig referanse til signert malruntime.');
 return ref;
}
// Public export layout ABI. Compare against the host's own deterministic rules;
// never execute code from a MAL archive in order to decide what bytes to trust.
export function organizePropertyRuntimeReferences(source){
 return source
  .replace(/(?<![a-zA-Z0-9/:._-])\/assets\/flags\//g,'/assets/icons/flags/')
  .replace(/(?<![a-zA-Z0-9/:._-])\/assets\/(?!css\/|js\/|images\/|icons\/|fonts\/|i18n\/|videos\/|wset-modules\/)/g,'/assets/images/')
  .replace(/(?<![a-zA-Z0-9_/-])\/favicon\.svg(?=["'\s?#<)]|$)/g,'/assets/icons/favicon.svg')
  .replace(/(?<![a-zA-Z0-9_/-])\/(styles|designer-sections|smart-assistant|smart-assistant-coastal-air|property-modules|maplibre-gl|designer-preview|furniture-packages)\.css(?=["'\s?#<)]|$)/g,'/assets/css/$1.css')
  .replace(/(?<![a-zA-Z0-9_/-])\/(site|smart-assistant|smart-assistant-live|smart-assistant-coastal-air|property-search|property-map|property-detail-map|maplibre-gl|designer-preview-select|furniture-packages)\.js(?=["'\s?#<)]|$)/g,'/assets/js/$1.js');
}
const hashes=files=>Object.freeze(Object.fromEntries([...files].map(([n,b])=>[n,sha(b)])));
// Internal-only: called by licensedLibrary after verifying the signed envelope
// with the active local license AND reading the exact hash-checked archive.
export function createSignedPropertyRuntime(ref,target,manifest){
 validateRuntimeReference(ref);
 if(!manifest||manifest.template!==ref.id||manifest.version!==ref.version||manifest.sha256!==ref.digest||target.digest!==ref.digest||manifest.size!==target.size||target.template.id!==ref.id||target.template.templateVersion!==ref.version)throw Error('Signert malpakke samsvarer ikke med aktiv mal.');
 return createPropertyRuntime({id:ref.id,version:ref.version,digest:ref.digest},target);
}
// Internal-only: the host resolves an entitled, uniquely versioned, digest-pinned
// archive from the user-selected template library. This is local source trust,
// not a fabricated or inferred ULM signature. Existing exact build approval
// still governs execution of template code.
export function createLocalPropertyRuntime(ref,target){
 validateRuntimeReference(ref);
 if(target.digest!==ref.digest||target.template.id!==ref.id||target.template.templateVersion!==ref.version||!Number.isSafeInteger(target.size)||target.size<=0)throw Error('Lokal malpakke samsvarer ikke med aktiv mal.');
 return createPropertyRuntime({id:ref.id,version:ref.version,digest:ref.digest,trust:'local'},target);
}
function createPropertyRuntime(ref,target){
 const files=new Map(target.files.map(f=>[f.name,f.bytes]));
 if(![...files.keys()].some(n=>n.startsWith(src)))return null; // historical, non-native templates
 const bytes=name=>{const b=files.get(src+name);if(!Buffer.isBuffer(b)||!b.length)throw Error('Malpakke mangler native runtime: '+name);return b;};
 const raw=new Map(names.map(n=>['api/property/'+n,bytes(n)]));raw.set('api/property/cbpm-admin.php',retired);
 const privateHash=sha(bytes('property-localization.php'));
 const organized=new Map([...raw].map(([n,b])=>[n,Buffer.from(organizePropertyRuntimeReferences(b.toString('utf8')))]));
 const variants=[],add=(map,host)=>variants.push(Object.freeze({pub:hashes(map),host}));
 for(const base of [raw,organized]){
  add(base,false);
  // Analytics adapters retain their own strict anchors. Unknown anchors do not
  // grant a transformed variant; an enabled incompatible module will fail.
  for(const conversion of [false,true])for(const ai of [false,true]){
   let text;try{text=patchEstatePublicationRenderer(base.get(listing).toString('utf8'),{conversion,ai});}catch{continue;}
   const patched=new Map(base);patched.set(listing,Buffer.from(text));add(patched,true);
   const central=new Map([...patched].map(([n,b])=>[n,Buffer.from(rewriteCentralConsentReference(b.toString('utf8')))]));add(central,true);
  }
  const central=new Map([...base].map(([n,b])=>[n,Buffer.from(rewriteCentralConsentReference(b.toString('utf8')))]));add(central,true);
 }
 const handle=Object.freeze({});
 profiles.set(handle,Object.freeze({ref:Object.freeze({...ref}),private:privateHash,variants:Object.freeze(variants)}));return handle;
}
function checked(profile){const value=profiles.get(profile);if(!value)throw Error('Ugyldig signert malruntime.');return value;}
export function runtimeReference(profile){return checked(profile).ref;}
export function assertRuntimeTemplate(profile,template){if(profile){const ref=runtimeReference(profile);if(ref.id!==template?.id||ref.version!==template?.templateVersion)throw Error('Signert malruntime tilhører en annen malversjon.');}}
export function signedRuntimeResult(pub,{propertyRuntime,allowHostTransforms=true}){
 const profile=checked(propertyRuntime);
 const actual=new Map(Object.keys(profile.variants[0].pub).map(n=>[n,pub.has(n)?sha(pub.get(n)):null]));
 const choices=profile.variants.filter(v=>allowHostTransforms||!v.host).map(v=>Object.entries(v.pub).flatMap(([name,hash])=>actual.get(name)===hash?[]:[actual.get(name)===null?'mangler '+name:'kontrollsum avviker: '+name+' (SHA-256 '+actual.get(name)+')']));
 choices.sort((a,b)=>a.length-b.length);
 return {profile,issues:choices[0]};
}
export async function resolveBackupPropertyRuntime(meta,resolveTemplateRuntime){
 if(!Object.hasOwn(meta,'templateRuntime')||meta.templateRuntime===null)return null;
 const ref=validateRuntimeReference(meta.templateRuntime);
 const profile=await resolveTemplateRuntime?.(ref);
 const actual=profile?runtimeReference(profile):null;
 if(!actual||actual.id!==ref.id||actual.version!==ref.version||actual.digest!==ref.digest||(!ref.trust&&actual.trust==='local'))throw Error('Synkroniser eller gjenopprett nøyaktig godkjent malpakke med opprinnelig tillit før gjenoppretting eller publisering.');
 return profile;
}
