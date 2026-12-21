import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {migrateProjectForDesigner} from '../designer/core/project-migrations.mjs';
import {applyTranslationBatch} from '../designer/core/translation-content.mjs';
import {languageEntries,languageReport} from '../designer/engines/cbpm-astro-v1/lib/i18n-core.mjs';
import {workspaceLanguageData} from '../designer/core/language-workspace.mjs';
import {recordManualWebsite} from '../designer/core/translation-status.mjs';
import {previewDocument} from '../designer/core/preview-server.mjs';
import {nativeRoot,nativeTest} from './helpers/native-test-renderer.mjs';
const src=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const mal=file=>readFileSync(join(nativeRoot,file),'utf8');
const mapping=src('TRANSLATION-WP05-MAPPING.tsv').trim().split(/\r?\n/).slice(1).map(l=>l.split('\t'));
test('WP05 common mapping resolves to matching WSET/MAL keys and native source',()=>{
 const a=JSON.parse(src('designer/engines/cbpm-astro-v1/lib/default-ui-catalog.json')),b=JSON.parse(mal('src/lib/default-ui-catalog.json'));
 assert.equal(mapping.length,62);
 for(const [area,file,field,key,no,en] of mapping){
  for(const [l,v] of [['no',no],['en',en]]){assert.equal(a[l][key],v,key);assert.equal(b[l][key],v,key);}
  assert.ok(mal(file).includes(key),area+': '+key);
 }
});
test('WP05 missing text translation batch, manual edits and native preview use the same register',nativeTest(async()=>{
 const site=migrateProjectForDesigner(JSON.parse(mal('project/website.json')));
 const locale='pl';
 if(!site.languages.some(l=>l.code===locale))site.languages.push({code:locale,enabled:true,name:'Polski',order:4});
 site.languages.find(l=>l.code===locale).enabled=true;
 site.i18n.ui.pl??={};
 const values={'ui.common.team.details':'Zobacz profil','ui.common.serviceModal.contact':'Napisz do nas','ui.common.hero.pause':'Zatrzymaj','ui.common.country.spain':'HISZPANIA','ui.common.trust.agent':'Lokalny agent'};
 for(const k of Object.keys(values))delete site.i18n.ui.pl[k];
 const items=Object.entries(values).map(([key,value])=>{const row=languageEntries(site,locale,'no').find(e=>e.key===key);assert.ok(row.source,key);assert.ok(languageReport(site,locale).missing.includes(key));return {key,value,sourceText:row.source,expected:row.value};});
 const result=applyTranslationBatch(site,{source:'no',target:locale,items});
 result.i18n.ui.pl['ui.common.footer.contact']='Kontakt ręczny';recordManualWebsite(result,locale,'ui.common.footer.contact','Kontakt ręczny');
 const next=migrateProjectForDesigner(result);
 assert.equal(next.i18n.ui.pl['ui.common.footer.contact'],'Kontakt ręczny');
 for(const [key,v] of Object.entries(values))assert.equal(next.i18n.ui.pl[key],v);
 const before=structuredClone(next);
 const workspace=new Map(workspaceLanguageData(next,locale).entries.map(e=>[e.key,e]));
 for(const k of Object.keys(values))assert.equal(workspace.get(k)?.translationStatus,'translated',k);
 assert.equal(workspace.get('ui.common.footer.contact').translationStatus,'manual');
 assert.ok(workspace.get('ui.common.trust.agent').pageIds.includes('home'));
 for(const page of ['home','about','services']){
  const html=previewDocument(next,locale,page),messages=JSON.parse(/id="cbpm-ui-messages" type="application\/json">([^<]*)<\/script>/.exec(html)[1]);
  for(const [k,v] of Object.entries(values))assert.equal(messages[k],v);
  assert.equal(messages['ui.common.footer.contact'],'Kontakt ręczny');
  if(page==='home')assert.ok(html.includes('Lokalny agent'));
  if(page==='about')assert.ok(html.includes('Zobacz profil'));
  if(page==='services')assert.ok(html.includes('Napisz do nas'));
 }
 assert.deepEqual(next,before);
}));
