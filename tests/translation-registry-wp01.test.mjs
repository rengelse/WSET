import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {migrateProjectForDesigner} from '../designer/core/project-migrations.mjs';
import {applyEditorCommand} from '../designer/core/editor-operations.mjs';
import {languageEntries,languageReport,createLanguagePack,applyLanguagePack} from '../designer/engines/cbpm-astro-v1/lib/i18n-core.mjs';
import {applyTranslationBatch} from '../designer/core/translation-content.mjs';
import {workspaceLanguageData} from '../designer/core/language-workspace.mjs';
import {nativeTest,nativeRoot} from './helpers/native-test-renderer.mjs';
import catalog from '../designer/engines/cbpm-astro-v1/lib/default-ui-catalog.json' with {type:'json'};
const seed=()=>JSON.parse(readFileSync(new URL('./fixtures/website-seed.json',import.meta.url)));
const keys=['ui.furniture.view','ui.rental.amenity.washing-machine','ui.property.development.available','ui.property.map.draw'];
const edit=(s,command)=>applyEditorCommand(s,command).site;
test('WP01 migrated projects expose the new website keys without changing the language roster or old overrides',()=>{
 const original=seed();original.websiteLocaleBasicsInstalled=true;original.websiteLocaleFullTextsInstalled=true;
 original.i18n.ui.no[keys[0]]='Egen knapp';original.i18n.ui.es[keys[0]]='Mi botón';original.i18n.ui.en[keys[0]]='';
 const snapshot=structuredClone(original);const site=migrateProjectForDesigner(original);
 assert.deepEqual(original,snapshot);assert.deepEqual(site.languages,original.languages);
 for(const [l,values] of Object.entries(original.i18n.ui))for(const [k,v] of Object.entries(values))assert.equal(site.i18n.ui[l][k],v);
 assert.equal(site.i18n.ui.no[keys[0]],'Egen knapp');assert.equal(site.i18n.ui.en[keys[0]],'');
 for(const k of keys)assert(languageEntries(site,'es').some(r=>r.key===k&&r.source));
 assert.deepEqual(migrateProjectForDesigner(site),site);
});
test('WP01 added language sees missing entries, existing batch applies a translation and protects against stale jobs',()=>{
 let site=migrateProjectForDesigner(seed());site=edit(site,{action:'language:add',code:'pl',name:'Polski'});
 for(const k of keys)assert(languageReport(site,'pl').missing.includes(k));
 const items=keys.map((key,i)=>{const row=languageEntries(site,'pl','no').find(e=>e.key===key);return {key,sourceText:row.source,expected:row.value,value:['Zobacz pakiet','Pralka','Dostępne jednostki','Narysuj obszar'][i]};});
 const next=applyTranslationBatch(site,{source:'no',target:'pl',items});
 for(const item of items){assert.equal(next.i18n.ui.pl[item.key],item.value);assert(!languageReport(next,'pl').missing.includes(item.key));}
 assert.throws(()=>applyTranslationBatch(next,{source:'no',target:'pl',items}),/endret/);
 const pack=createLanguagePack(next,'pl');const restored=applyLanguagePack(site,pack);for(const item of items)assert.equal(restored.i18n.ui.pl[item.key],item.value);
 assert.deepEqual(JSON.parse(JSON.stringify(next)).i18n,next.i18n);
});
test('WP01 new entries are visible to the real language workspace with the native MAL renderer',nativeTest(()=>{
 let site=migrateProjectForDesigner(seed());site=edit(site,{action:'language:add',code:'pl',name:'Polski'});const data=workspaceLanguageData(site,'pl');
 for(const key of keys){const row=data.entries.find(r=>r.key===key);assert.equal(row.kind,'ui');assert.equal(row.translationStatus,'missing');assert.equal(row.value,'');assert(row.source);}
}));
test('WP01 MAL source catalogue has the same new keys and values',()=>{
 assert(nativeRoot,'Set WSET_TEST_NATIVE_TEMPLATE_ROOT to the current MAL-12 fixture');
 const mal=JSON.parse(readFileSync(join(nativeRoot,'src/lib/default-ui-catalog.json'),'utf8'));
 const newKeys=Object.keys(catalog.no).filter(k=>/^ui\.(property|furniture|rental|common)\./.test(k));assert(newKeys.length>=401);
 for(const key of newKeys)for(const lang of Object.keys(catalog))assert.equal(mal[lang]?.[key],catalog[lang]?.[key],`${lang}:${key}`);
});
