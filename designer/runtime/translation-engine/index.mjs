// Trusted host entry point. Do not execute code extracted from an unverified module ZIP.
import {createTranslationEngine} from './translation-engine.mjs';
import {createManagedRuntime} from './translation-runtime.mjs';
import {translateContent} from './translation-content.mjs';
import {validateProgramManifest,validateTranslationProfile} from '../../core/program-module-contract.mjs';
export function createTranslationModule({manifest,profile,settingsFile,runtimeOptions,engineOptions={}}){
 const info=validateProgramManifest(manifest);
 if(info.version!=='1.0.0')throw Error('Runtime version does not match the module manifest.');
 validateTranslationProfile(profile);
 const runtime=createManagedRuntime(runtimeOptions);
 const engine=createTranslationEngine({...engineOptions,settingsFile,profile,runtime});
 return Object.freeze({version:info.version,settings:()=>engine.settings(),configure:patch=>engine.configure(patch),status:()=>engine.status(),install:()=>engine.install(),downloadStatus:()=>engine.downloadStatus(),cancelInstall:()=>engine.cancelInstall(),warm:()=>engine.warm(),translate:input=>engine.translate(input),translateContent:input=>translateContent(engine,input),close:async()=>{await runtime.stop();runtime.close();}});
}
