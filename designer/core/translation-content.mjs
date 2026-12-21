import {assertTranslationPair} from './locale-contract.mjs';
import {recordTranslation} from './translation-status.mjs';
import {languageEntries,applyLanguagePack,LANGUAGE_PACK_FORMAT} from '../engines/cbpm-astro-v1/lib/i18n-core.mjs';
export {translateContent} from '../runtime/translation-engine/translation-content.mjs';
export function applyTranslationBatch(site,{source,target,items}){
 assertTranslationPair(source,target);
 if(source===target||![source,target].every(c=>site.languages.some(l=>l.code===c))||!Array.isArray(items)||!items.length)throw Error('Ugyldig oversettelsesjobb.');
 const rows=new Map(languageEntries(site,target,source).map(e=>[e.key,e]));const messages=Object.create(null);for(const item of items){const row=rows.get(item.key);if(!row||row.source!==item.sourceText||row.value!==item.expected)throw Error('Teksten er endret. Oversett på nytt.');if(typeof item.value!=='string'||!item.value.trim()||Object.hasOwn(messages,item.key))throw Error('Ugyldig oversettelse.');messages[item.key]=item.value;}
 return recordTranslation(applyLanguagePack(site,{format:LANGUAGE_PACK_FORMAT,locale:target,reference:{},messages}),{source,target,items});
}
