/** Single selected translation service. External runtime requires independent content approval. */
import {join} from 'node:path';
import {selectedProgramModule} from './module-library.mjs';
import {createTranslationModule} from '../runtime/translation-engine/index.mjs';
import {approvedRuntimeSnapshot,loadApprovedRuntime} from './translation-runtime-trust.mjs';
export const TRANSLATION_RUNTIME_VERSION='1.0.0';
export const supportsTranslationRuntime=version=>version===TRANSLATION_RUNTIME_VERSION;
const legacy=selected=>selected?.version===TRANSLATION_RUNTIME_VERSION&&(selected.contractVersion??1)===1;
export async function translationRuntimeCompatible(libraryRoot,selected){if(legacy(selected))return true;try{await approvedRuntimeSnapshot(libraryRoot,selected);return true;}catch{return false;}}
const unavailable='Velg en kompatibel Translation Engine-versjon under Nettsteder → Moduler først.';
export function createTranslationModuleService({workspacePaths,resolveModule=selectedProgramModule,createRuntime=createTranslationModule,loadRuntime=loadApprovedRuntime}={}){
 let active=null,busy=false,closed=false;
 async function exclusive(fn){if(closed)throw Error('Oversettelsesmodulen er avsluttet.');if(busy)throw Error('En oversettelsesoperasjon pågår. Fullfør den først.');busy=true;try{return await fn();}finally{busy=false;}}
 async function release(){if(active){await active.runtime.close();active=null;}}
 async function resolve(){
  const paths=workspacePaths(),selected=await resolveModule({libraryRoot:paths.modules});
  if(!selected){await release();throw Error(unavailable);}
  let approved=null;
  if(!legacy(selected)){if(selected.contractVersion!==2){await release();throw Error(unavailable);}try{approved=await approvedRuntimeSnapshot(paths.modules,selected);}catch(e){await release();throw e;}}
  const settingsFile=join(paths.settings,'wset-translation.json');
  const identity=JSON.stringify([paths.modules,settingsFile,selected.version,selected.checksum,approved?.digest]);
  if(active?.identity!==identity){
   await release();
   const manifest={schema:'wset-program-module-v1',id:selected.id,version:selected.version,contractVersion:approved?2:1,adapter:'ollama-translategemma-v1',scope:'application',deployment:'local-only'};
   const profile=approved?.profile??{schema:'wset-translation-profile-v1',...selected.profile};
   const factory=approved?await loadRuntime(approved):createRuntime;
   const runtime=factory({manifest,profile,settingsFile});
   if(!runtime||runtime.version!==selected.version||['settings','configure','status','warm','install','translate','translateContent','downloadStatus','cancelInstall','close'].some(k=>typeof runtime[k]!=='function'))throw Error('Translation Engine-runtime har et inkompatibelt grensesnitt.');
   active={identity,runtime,selected};
  }
  return active;
 }
 const call=(method,...args)=>exclusive(async()=>{const {runtime}=await resolve();return runtime[method](...args);});
 return Object.freeze({
  settings:()=>call('settings'), configure:patch=>exclusive(async()=>{const {runtime,selected}=await resolve();if(patch&&typeof patch==='object'&&Object.hasOwn(patch,'provider')){if(patch.provider!==selected.profile.provider)throw Error('Oversettelsesmotoren støttes ikke av valgt modul.');if(legacy(selected)){const {provider,...rest}=patch;return Object.keys(rest).length?runtime.configure(rest):runtime.settings();}}return runtime.configure(patch);}),
  status:()=>exclusive(async()=>{const {runtime,selected}=await resolve();return {...await runtime.status(),moduleVersion:selected.version,models:selected.profile.models};}),
  warm:()=>call('warm'),install:()=>call('install'),translate:input=>call('translate',input),translateContent:input=>call('translateContent',input),
  // Only observation/cancellation of the current job bypasses the exclusive gate.
  downloadStatus:()=>active?.runtime.downloadStatus()??null,cancelInstall:()=>active?.runtime.cancelInstall()??false,
  preload:()=>exclusive(async()=>{const paths=workspacePaths();const selected=await resolveModule({libraryRoot:paths.modules});if(!selected||!await translationRuntimeCompatible(paths.modules,selected))return false;const {runtime}=await resolve();if((await runtime.settings()).preload)return runtime.warm();return false;}),
  changeSelection:fn=>exclusive(async()=>{await release();return fn();}),
  close:()=>exclusive(async()=>{await release();closed=true;}),
 });
}
