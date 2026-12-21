import {publicIdentity} from '../engines/cbpm-astro-v1/lib/assistant-identity.mjs';
import {requestedCapabilities,runtimeProfile} from './assistant-industry.mjs';
export const EXPERIENCE_PATH='app/assistant/customer-experience.json';
export const experienceSupported=module=>!!module?.publisher&&module.releaseAbi==='assistant-v2'&&module.files?.has('backend/src/CustomerExperience.php')&&Number(module.version.split('.')[0])===2&&Number(module.version.split('.')[1])>=2;
export function experienceRequired(site){return runtimeProfile(site)==='legacy'&&(Array.isArray(site.smartAssistant?.runtimeCapabilities)||Object.values(site.smartAssistant?.identity?.shortcuts||{}).some(rows=>rows.length>4||rows.some(r=>r.enabled!==undefined||r.capability!==undefined)));}
export function experienceSettings(site){
 const a=site?.smartAssistant;if(a?.enabled!==true||runtimeProfile(site)!=='legacy')throw Error('Smart Assistant må være aktiv i ordinær driftsmodus.');
 const locales=site.languages.filter(l=>l.enabled!==false).map(l=>l.code),defaultLocale=site.defaultLanguage;
 if(!locales.includes(defaultLocale))throw Error('Assistentens standardspråk er ikke aktivt.');
 const identity=publicIdentity(site);if(identity)for(const k of ['welcome','subtitle','shortcuts'])if(identity[k])identity[k]=Object.fromEntries(Object.entries(identity[k]).filter(([l])=>locales.includes(l)));
 const name=a.displayName||'Smart Assistant';if(typeof name!=='string'||!name.trim()||name.length>70||/[<>\x00-\x1f\x7f]/.test(name))throw Error('Ugyldig assistentnavn.');
 return {schema:'wset-assistant-experience-v1',name,defaultLocale,identity,capabilities:requestedCapabilities(site,'real-estate')};
}
export function experienceBytes(settings){const b=Buffer.from(JSON.stringify(settings,null,2)+'\n');if(b.length>131072)throw Error('Assistentkonfigurasjonen er for stor.');return b;}
export function avatarCandidates(identity){return identity?.avatar?['assets/images/'+identity.avatar.slice('/assets/'.length),identity.avatar.slice(1)]:[];}
export function publishedExperience(site,pub){const v=experienceSettings(site);if(v.identity?.avatar){const found=avatarCandidates(v.identity).find(n=>pub.has(n));if(!found)throw Error('Assistentens avatar må være publisert.');v.identity.avatar='/'+found;}return experienceBytes(v);}
