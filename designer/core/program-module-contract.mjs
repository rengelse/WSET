import {inspectSignedFiles} from './universal-module-contract.mjs';
/** Program contract: v1 is declarative; v2 permits exactly one runtime payload.
 * Inspection is data-only. Separate host trust verification is mandatory before execution. */
export const PROGRAM_ID='translation-engine';
export const PROGRAM_FILES=Object.freeze(['module.json','translation.json']);
const schema='wset-program-module-v1',adapter='ollama-translategemma-v1';
const version=/^[0-9]+\.[0-9]+\.[0-9]+(?:[-+][A-Za-z0-9.+-]+)?$/;
const validObject=(v,keys)=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
function parse(bytes){if(!Buffer.isBuffer(bytes)||bytes.length>256*1024)throw Error('Programmodulens datafil er for stor.');try{return JSON.parse(bytes.toString('utf8'));}catch{throw Error('Ugyldig JSON i programmodul.');}}
export function validateProgramManifest(v){
 if(!validObject(v,['schema','id','version','contractVersion','adapter','scope','deployment'])||v.schema!==schema||v.id!==PROGRAM_ID||typeof v.version!=='string'||v.version.length>80||!version.test(v.version)||![1,2].includes(v.contractVersion)||v.adapter!==adapter||v.scope!=='application'||v.deployment!=='local-only')throw Error('Ugyldig eller ukjent programmodulkontrakt.');
 return {id:PROGRAM_ID,version:v.version,adapter,contractVersion:v.contractVersion};
}
export function validateTranslationProfile(v){
 // These are the models supported by the existing trusted adapter. No arbitrary model/endpoint or command.
 const allowed=['translategemma:4b','translategemma:12b','translategemma:27b'];
 if(!validObject(v,['schema','provider','models','defaultModel'])||v.schema!=='wset-translation-profile-v1'||v.provider!=='ollama-translategemma'||!Array.isArray(v.models)||!v.models.length||v.models.some(m=>!allowed.includes(m))||new Set(v.models).size!==v.models.length||!v.models.includes(v.defaultModel))throw Error('Ugyldig oversettelsesprofil.');
 return {provider:v.provider,models:[...v.models],defaultModel:v.defaultModel};
}
export function inspectProgramFiles(entries){
 const prefix=`modules/${PROGRAM_ID}/`,files=new Map();
 for(const {name,bytes} of entries){const rel=name.slice(prefix.length);if(!name.startsWith(prefix)||![...PROGRAM_FILES,'runtime.mjs','signature.json'].includes(rel)||files.has(rel))throw Error('Programmodulen inneholder en ikke godkjent fil: '+name);files.set(rel,bytes);}
 if(PROGRAM_FILES.some(n=>!files.has(n)))throw Error('Programmodulen mangler nødvendige datafiler.');
 const info=validateProgramManifest(parse(files.get('module.json'))),profile=validateTranslationProfile(parse(files.get('translation.json')));
 if(info.contractVersion===1&&files.has('runtime.mjs')||info.contractVersion===2&&(!files.has('runtime.mjs')||!files.get('runtime.mjs').length||files.get('runtime.mjs').length>256*1024))throw Error('Ugyldig runtime-payload i programmodul.');
 if(files.has('signature.json')&&(info.contractVersion!==2||info.version==='1.0.1'))throw Error('Signert runtime krever en ny v2-utgivelse.');
 const publisher=files.has('signature.json')?inspectSignedFiles(files):undefined;
 return {...info,scope:'application',profile,metadata:{},files,publisher};
}
