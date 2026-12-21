/** Distinguish website locale identifiers from verified translation/runtime capabilities.
 * Do not enable a locale merely because Chromium or the website accepts its code. */
import fieldLabels from '../engines/cbpm-astro-v1/lib/assistant-field-labels.json' with {type:'json'};
import {translationLanguage} from '../runtime/translation-engine/locale-contract.mjs';
export {translationLanguage,assertTranslationPair} from '../runtime/translation-engine/locale-contract.mjs';
export function assertAssistantLocales(locales,defaultLocale){
 if(!Array.isArray(locales)||!locales.length||new Set(locales).size!==locales.length||!locales.includes(defaultLocale))throw Error('Smart Assistant: ugyldige aktive språk eller standardspråk.');
 const unsupported=locales.filter(l=>typeof l!=='string'||!Object.hasOwn(fieldLabels,l)||!translationLanguage(l));
 if(unsupported.length)throw Error('Smart Assistant: språk uten verifisert serverstøtte: '+unsupported.join(', ')+'. Nettstedets språk er ikke endret.');
 return locales;
}
