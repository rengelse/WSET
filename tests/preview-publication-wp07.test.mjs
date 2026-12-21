import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {nativeTest,nativeRoot} from './helpers/native-test-renderer.mjs';
import {migrateLegacyLocales} from '../designer/engines/cbpm-astro-v1/lib/i18n-core.mjs';
import {previewDocument} from '../designer/core/preview-server.mjs';
import {propertyModulePreview} from '../designer/core/renderer-runtime.mjs';

const parse=html=>JSON.parse(/id="cbpm-ui-messages" type="application\/json">([^<]*)<\/script>/.exec(html)[1]);
const mal=path=>import(pathToFileURL(join(nativeRoot,path)).href);
test('WP07 native WSET preview and public MAL document agree on legacy missing keys, explicit blanks and manual text',nativeTest(async()=>{
 const raw=JSON.parse(readFileSync(join(nativeRoot,'project/website.json'),'utf8'));
 raw.languages.push({code:'pl',name:'Polski',enabled:true,order:3});
 raw.i18n.ui.pl??={};
 raw.i18n.ui.pl['ui.common.footer.contact']='Kontakt ręczny & "pomoc"';
 raw.i18n.ui.pl['ui.common.hero.play']='';
 delete raw.i18n.ui.pl['ui.common.hero.pause'];
 delete raw.i18n.ui.pl['ui.property.preview.search.search'];
 const before=structuredClone(raw);
 const {renderDynamicSite}=await mal('src/lib/dynamic-site.mjs');
 const {renderSiteDocument}=await mal('src/lib/site-document.mjs');
 // Exactly the saved model migration used by the WSET generator, with no engine call.
 const site=migrateLegacyLocales(raw),locale='pl';
 for(const page of ['home','about','services','rental','furniture']){
  const args={site,locale,page};
  const publicHtml=renderSiteDocument({...args,rendered:renderDynamicSite(args)});
  const preview=previewDocument(raw,locale,page);
  assert.deepEqual(parse(preview),parse(publicHtml),page);
  assert.equal(parse(preview)['ui.common.footer.contact'],'Kontakt ręczny & "pomoc"');
  assert.equal(parse(preview)['ui.common.hero.play'],'');
 }
 const {propertyModulePreview:malPropertyPreview}=await mal('src/lib/property-preview.mjs');
 const expected=malPropertyPreview(site,locale,'all',{listings:[]});
 assert.deepEqual(parse(propertyModulePreview(raw,locale,'all',{listings:[]})),parse(expected));
 assert.deepEqual(raw,before);
}));
