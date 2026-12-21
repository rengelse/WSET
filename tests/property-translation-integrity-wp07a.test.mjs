import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {runInNewContext} from 'node:vm';
import {randomUUID} from 'node:crypto';

const root=process.env.WSET_PROPERTY_EDITOR_TEST_ROOT||resolve(import.meta.dirname,'..');
const uiFile=n=>readFileSync(resolve(root,'designer/ui',n),'utf8');
const copy=v=>JSON.parse(JSON.stringify(v));
const fingerprint=v=>{let h=14695981039346656037n;for(const c of String(v??'').trim())h=BigInt.asUintN(64,(h^BigInt(c.codePointAt(0)))*1099511628211n);return h.toString(16).padStart(16,'0');};
const title='Exclusivo Chalet en Primera Línea de Mar en Santa Pola';
const good='Eksklusiv villa i første rekke mot havet i Santa Pola';
const bad='Un eksklusivt hus med utsikt over havet, beliggende i Santa Pola';
const originalFeatures='Piscina privada\nTerraza';
const translatedFeatures='Privat basseng\nTerrasse';
const initial=()=>({category:'Existing',descSource:'es',title:{es:title},desc:{es:'Descripción de la casa'},features:originalFeatures,featureText:{},photos:[],pool:true,marking:{status:'available',visible:true,badges:[]}});
const languages=[{code:'no',name:'Norsk'},{code:'en',name:'Engelsk'},{code:'es',name:'Español'},{code:'de',enabled:false}];
const site={defaultLanguage:'no',languages,i18n:{ui:{es:{'ui.property.detail.pool':'Piscina','ui.property.provider.feature.private-pool':'Piscina privada'}}}};
function harness(raw=initial(),options={}){
 let fixture=copy(raw),session=1,allow=true;
 const calls=[],confirmations=[],notifications=[];
 const window={addEventListener(){},wsetConfirm:{confirm:async(...args)=>{confirmations.push(args);return allow;}}};
 const document={querySelector:()=>null,querySelectorAll:()=>[],getElementById:()=>null};
 runInNewContext(uiFile('property-drafts.js'),{window,document,structuredClone,queueMicrotask,Intl,URL,console},{filename:'property-drafts.js',timeout:1000});
 const ui=window.wsetPropertyDrafts;
 const output=(input,fresh)=>{
  if(input.text===title&&input.target==='no')return fresh?good:bad;
  if(input.text==='Piscina privada')return input.target==='no'?'Privat basseng':'Private pool';
  if(input.text==='Terraza')return input.target==='no'?'Terrasse':'Terrace';
  return input.target+' '+input.text;
 };
 const invoke=async(input,fresh)=>{calls.push({...input,fresh});return {text:options.output?await options.output(input,fresh,output):output(input,fresh)};};
 ui.init({site:()=>site,projectSession:()=>session,publishedMode:()=>true,nativeRecords:()=>[{id:'1',lifecycle:'available',data:fixture}],translate:input=>invoke(input,false),translateFresh:input=>invoke(input,true),...options.config},(m)=>notifications.push(m),()=>{});
 ui.openPublished('1');
 const select=async code=>ui.click({dataset:{pdLanguage:code}});
 const snapshot=()=>copy(ui.snapshot());
 const status=code=>new RegExp('data-pd-lang-state="'+code+'">([^<]+)').exec(ui.render())?.[1];
 const edit=(field,value)=>ui.input({target:{dataset:{pdField:field},type:'text',value,hasAttribute:()=>false}});
 const open=(record=ui.snapshot())=>{fixture=copy(record);ui.openPublished('1');};
 const retry=field=>ui.click({dataset:{pdTranslateField:field}});
 const translate=()=>ui.click({dataset:{pdTranslate:'all'}});
 const review=()=>ui.click({dataset:{pdLanguageReview:''}});
 return {ui,select,snapshot,status,edit,open,retry,translate,review,calls,confirmations,notifications,allow:v=>allow=v,changeSession:()=>session++};
}

test('WP07A translate each highlight from the actual selected original locale; do not replace canonical feed text',async()=>{
 const raw=initial();raw.features='Private pool\nTerrace';raw.featureText.es=originalFeatures;
 const h=harness(raw);await h.translate();
 const s=h.snapshot();
 assert.equal(s.features,raw.features);
 assert.equal(s.featureText.es,originalFeatures);
 assert.equal(s.featureText.no,translatedFeatures);
 assert.equal(s.featureText.en,'Private pool\nTerrace');
 assert.equal(h.calls.length,8); // six fields; eight calls because two highlights × two languages.
 assert.ok(h.calls.every(c=>c.source==='es'&&['no','en'].includes(c.target)));
 assert.ok(h.calls.some(c=>c.text==='Piscina privada'));
 assert.ok(!h.calls.some(c=>c.text==='Private pool'));
 assert.equal(s.title.no,bad); // The provider output must not be silently rewritten.
 assert.equal(s.title.es,title);
 assert.equal(s.featureTextTranslation.no.sourceHash,fingerprint(originalFeatures));
 assert.equal(h.status('es'),'Original');assert.equal(h.status('no'),'Oversatt');
 assert.match(h.ui.render(),/6 av 6 planlagte tekstfelt oversatt/);
});

test('WP07A legacy and manual points are not silently overwritten; partial list is identified by field and explicit retry replaces it',async()=>{
 const x=initial();x.featureText={no:originalFeatures,en:'Private pool'};
 x.featureTextTranslation={en:{source:'es',sourceHash:fingerprint('Piscina privada'),targetHash:fingerprint('Private pool'),kind:'manual'}};
 const h=harness(x);assert.equal(h.snapshot().featureTextTranslation.no,undefined);
 await h.translate();
 assert.equal(h.calls.length,4); // old 4/4 symptom; high points deliberately protected
 assert.match(h.ui.render(),/4 av 4 planlagte tekstfelt oversatt\. 2 eksisterende felt beholdt/);
 assert.deepEqual(h.snapshot().featureText,x.featureText);
 assert.equal(h.status('en'),'Kontroller');
 await h.select('en');
 assert.match(h.ui.render(),/Høydepunkter<\/th><td[^>]*><span>Kontroller<\/span> · 1 av 2 punkter/);
 assert.match(h.ui.render(),/data-pd-translate-field="featureText"/);
 assert.doesNotMatch(h.ui.render(),/data-pd-language-review(?: |>|=)/);
 h.allow(false);await h.retry('featureText');assert.equal(h.calls.length,4);
 h.allow(true);await h.retry('featureText');
 assert.equal(h.calls.length,6);
 assert.deepEqual(h.calls.slice(-2).map(c=>[c.source,c.target,c.text,c.fresh,c.bypassCache]),[['es','en','Piscina privada',true,true],['es','en','Terraza',true,true]]);
 assert.equal(h.snapshot().featureText.en,'Private pool\nTerrace');
 assert.equal(h.snapshot().featureText.no,originalFeatures);
 await h.select('no');assert.match(h.ui.render(),/Høydepunkter<\/th><td[^>]*><span>Eksisterende<\/span> · Ikke kontrollert · 2 av 2 punkter · Identisk med original/);
 assert.equal(h.snapshot().featureTextTranslation.en.kind,'automatic');
 assert.equal(h.status('en'),'Oversatt');
});

test('WP07A a fresh title retry uses the same configured engine operation, no global replacements or automatic approval',async()=>{
 const h=harness();await h.translate();await h.select('no');
 assert.equal(h.snapshot().title.no,bad);
 h.allow(false);await h.retry('title');assert.equal(h.snapshot().title.no,bad);
 h.allow(true);await h.retry('title');
 const call=h.calls.at(-1);assert.deepEqual(call,{source:'es',target:'no',text:title,bypassCache:true,fresh:true});
 assert.equal(h.snapshot().title.no,good);
 assert.equal(h.snapshot().title.es,title);
 assert.equal(h.snapshot().featureText.no,translatedFeatures);
 assert.equal(h.status('no'),'Oversatt');
});

test('WP07A protected text stays on the established content translation path even on explicit retry',async()=>{
 const x=initial();x.desc.es='Descripción https://example.test/casa {name}';x.desc.no='Egen tekst';
 const h=harness(x);await h.select('no');await h.retry('desc');
 assert.equal(h.calls.length,1);
 assert.deepEqual(h.calls[0],{source:'es',target:'no',text:x.desc.es,fresh:false});
 assert.match(h.snapshot().desc.no,/https:\/\/example.test\/casa \{name\}/);
});

test('WP07A a failed or multiline point cannot partly replace an existing manual list',async()=>{
 const x=initial();x.featureText.no='Manuelt basseng\nManuell terrasse';
 const h=harness(x,{output:(input,fresh,normal)=>input.text==='Terraza'?'Terrasse\nEkstra punkt':normal(input,fresh)});
 await h.select('no');await h.retry('featureText');
 assert.equal(h.calls.length,2);
 assert.equal(h.snapshot().featureText.no,x.featureText.no);
 assert.equal(h.snapshot().featureTextTranslation.no,undefined);
 assert.match(h.ui.render(),/Høydepunkter · Norsk: Et høydepunkt må oversettes til nøyaktig ett tekstpunkt/);
});

test('WP07A explicit review is persisted separately, preserves automatic/manual provenance, and changed original invalidates review',async()=>{
 const h=harness();await h.translate();await h.select('no');h.edit('desc:no','Min manuelle boligtekst');
 await h.review();
 let s=h.snapshot();
 assert.equal(s.translationStatus.no,'reviewed');
 assert.equal(s.titleTranslation.no.kind,'automatic');
 assert.equal(s.descTranslation.no.kind,'manual');
 assert.equal(s.featureTextTranslation.no.kind,'automatic');
 assert.equal(h.status('no'),'Kontrollert');
 h.open(s);assert.equal(h.status('no'),'Kontrollert');
 await h.select('es');h.edit('desc:es','Nueva descripción');
 assert.equal(h.status('no'),'Utdatert');
 assert.equal(h.snapshot().translationStatus.no,'pending');
 const n=h.calls.length;await h.translate();
 assert.equal(h.calls.length,n+1);
 assert.equal(h.calls.at(-1).target,'en');
 assert.equal(h.snapshot().desc.no,'Min manuelle boligtekst');
 await h.select('no');assert.match(h.ui.render(),/Boligbeskrivelse<\/th><td[^>]*><span>Utdatert<\/span>/);
 await h.review();
 s=h.snapshot();
 assert.equal(s.translationStatus.no,'reviewed');assert.equal(s.descTranslation.no.kind,'manual');assert.equal(s.titleTranslation.no.kind,'automatic');
 assert.equal(s.descTranslation.no.sourceHash,fingerprint('Nueva descripción'));
});

test('WP07A loading legacy text does not manufacture manual metadata or inject Norwegian pool text into Spanish',()=>{
 const x=initial();x.features='Terraza';x.featureText={es:'Terraza',no:'Terrasse',en:'Terrace'};x.title.no='Hus';x.title.en='House';x.desc.no='Beskrivelse';x.desc.en='Description';x.pool=true;
 const h=harness(x),s=h.snapshot();
 assert.equal(s.features,'Terraza');assert.deepEqual(s.featureText,x.featureText);assert.equal(s.pool,true);
 assert.deepEqual(s.titleTranslation,{});assert.deepEqual(s.descTranslation,{});assert.deepEqual(s.featureTextTranslation,{});
 assert.equal(h.status('no'),'Eksisterende');
 assert.equal(h.ui.publicationReady(s),true); // fully populated historical records retain previous readiness
 h.open({...x,pool:false,features:'Piscina privada\nTerraza'});assert.equal(h.snapshot().pool,false); // explicit structured fact must survive reopen
});

test('WP07A localized original source editing updates explicit source and canonical text; existing translations remain intact',async()=>{
 const x=initial();x.features='Private pool\nTerrace';x.featureText={es:originalFeatures,en:'Private pool\nTerrace'};
 const h=harness(x);
 h.edit('featureText:es','Terraza\nJardín');
 const s=h.snapshot();
 assert.equal(s.features,'Terraza\nJardín');assert.equal(s.featureText.es,s.features);assert.equal(s.featureText.en,x.featureText.en);
 assert.equal(s.pool,false);
});

test('WP07A switching to an existing new original does not replace canonical provider features',async()=>{
 const x=initial();x.features='Provider canonical';x.featureText={es:originalFeatures,en:'Private pool\nTerrace'};x.title.en='House';x.desc.en='Description';
 const h=harness(x);
 h.ui.input({target:{value:'en',hasAttribute:n=>n==='data-pd-source-lang',dataset:{}}});
 const s=h.snapshot();assert.equal(s.descSource,'en');assert.equal(s.features,x.features);assert.equal(s.featureText.es,originalFeatures);
 assert.equal(s.translationStatus.en,'original');
 assert.match(h.ui.render(),/<li>Private pool<\/li><li>Terrace<\/li>/);
});

test('WP07A delayed result from a replaced project session cannot modify data',async()=>{
 let h,first=true;
 h=harness(initial(),{output:(input,fresh,normal)=>{if(first){first=false;h.changeSession();}return normal(input,fresh);}});
 await h.translate();
 assert.equal(h.snapshot().title.no,undefined);
 assert.equal(h.calls.length,1);
 assert.equal(h.ui.hasPending(),false);
});

// Read actual manager functions in a test VM. Test-only exports expose existing
// closures; no production test hooks, no fabricated implementation.
function managerVM(){
 const src=uiFile('property-manager.js');
 const exposed=src.replace(' window.cbpmPropertyManager={',' window.wp07aTest={psOwnRecord,psOwnBody,savePublished,psRecord,psPublishedData,setContext(c){options=c.options;psOwnRows=c.rows||[];psPublished=c.published||null;api=c.api;}};\n window.cbpmPropertyManager={');
 assert.notEqual(src,exposed);
 const window={};
 runInNewContext(exposed,{window,document:{},structuredClone,crypto:{randomUUID},Intl,URL,console},{filename:'property-manager.js',timeout:1000});
 return window.wp07aTest;
}
const nativeRow=()=>({property_id:'1',reference:'R1',category:'Existing',origin:'own',revision:'1',lifecycle:'draft',visible:0,price:'250000',currency:'EUR',fields:{listing:{type:'Villa',town:'Santa Pola',province:'Alicante',country:'Spain',price_freq:'sale'},title:{es:title},descriptions:{es:'Descripción'},features_text:originalFeatures,desc_source:'es',feature_text:{es:originalFeatures},pool:true,media:[]}});

test('WP07A draft save and reopen carry the existing Property Service translation_status and per-field hashes without changing original XML',async()=>{
 const manager=managerVM(),row=nativeRow(),record=copy(manager.psOwnRecord(row)),h=harness(record.data);await h.translate();await h.select('no');await h.review();
 const s=h.snapshot();manager.setContext({options:{site:()=>site,projectSession:()=>1},rows:[record]});
 const body=copy(manager.psOwnBody('1',s,false));
 assert.equal(body.fields.translation_status.no,'reviewed');
 assert.equal(body.fields.title_translation.no.kind,'automatic');
 assert.equal(body.fields.feature_text.no,translatedFeatures);
 assert.equal(body.fields.features_text,originalFeatures);assert.equal(body.fields.title.es,title);
 // A server response with the existing wire fields, not a new schema.
 const reopened=copy(manager.psOwnRecord({...row,fields:body.fields,revision:'2'}));
 h.open(reopened.data);assert.equal(h.status('no'),'Kontrollert');
 assert.deepEqual(h.snapshot().featureTextTranslation.no,body.fields.feature_text_translation.no);
});

test('WP07A published operator patch carries only changed language fields and review status, not raw source or unrelated languages',async()=>{
 const manager=managerVM(),row={...nativeRow(),lifecycle:'available',visible:1},source=manager.psRecord(row,true),baseline=copy(manager.psPublishedData(source)),h=harness(baseline);
 await h.translate();await h.select('no');await h.review();
 const s=h.snapshot(),calls=[];
 const published={scope:1,source,baseline,record:{id:'1',data:baseline,revision:'1',lifecycle:'available'}};
 manager.setContext({options:{site:()=>site,projectSession:()=>1},published,api:{propertyService:async req=>{
  calls.push(copy(req));
  if(req.route==='workspace-edit'){
   for(const [k,v] of Object.entries(req.body.fields))row.fields[k]=(v&&typeof v==='object'&&!Array.isArray(v))?{...row.fields[k],...v}:v;
   row.revision='2';return {};
  }
  if(req.route==='property')return copy(row);
  throw Error('unexpected route '+req.route);
 }}});
 const returned=copy(await manager.savePublished('1',s)),patch=calls[0].body.fields;
 assert.equal(calls[0].route,'workspace-edit');
 assert.equal(patch.translation_status.no,'reviewed');
 assert.equal(patch.feature_text.no,translatedFeatures);
 assert.equal(patch.title.no,bad);
 assert.ok(!('features_text'in patch));assert.ok(!('es'in patch.feature_text));assert.ok(!('es'in patch.title));
 h.open(returned.data);assert.equal(h.status('no'),'Kontrollert');assert.equal(h.snapshot().featureText.no,translatedFeatures);
});

test('WP07A actual approved Translation Engine v1.0.1 performs a new plain-text request on explicit retry; its cache and module selection remain unchanged',{skip:!process.env.WSET_TEST_TRANSLATION_RUNTIME_ZIP},async t=>{
 const {mkdtemp,mkdir,writeFile,rm}=await import('node:fs/promises');
 const {tmpdir}=await import('node:os');
 const {join}=await import('node:path');
 const {createTranslationModuleService}=await import('../designer/core/translation-module-service.mjs');
 const {importModule,changeProgramModule}=await import('../designer/core/module-management.mjs');
 const {moduleReference}=await import('../designer/core/module-library.mjs');
 const dir=await mkdtemp(join(tmpdir(),'wset-wp07a-engine-')),paths={modules:join(dir,'Modules'),settings:join(dir,'Settings')};
 await mkdir(paths.modules);await mkdir(paths.settings);
 await writeFile(join(paths.settings,'wset-translation.json'),JSON.stringify({model:'translategemma:12b',cache:true}));
 const service=createTranslationModuleService({workspacePaths:()=>paths,createRuntime:()=>{throw Error('No legacy fallback allowed');}});
 const savedFetch=globalThis.fetch,requests=[];
 globalThis.fetch=async(url,options={})=>{
  assert.match(url,/^http:\/\/127\.0\.0\.1:11434\/api\//);
  const path=url.split('/').at(-1);
  if(path==='tags')return Response.json({models:[{name:'translategemma:12b'}]});
  if(path==='chat'){
   const body=JSON.parse(options.body);requests.push(body);
   assert.equal(body.model,'translategemma:12b');assert.match(body.messages[0].content,/Norwegian Bokmål/);
   assert.ok(body.messages[0].content.endsWith(title));
   // Simulated Ollama responses demonstrate transport and cache behavior only.
   return Response.json({done:true,message:{content:requests.length===1?bad:good},eval_count:20,eval_duration:1000000000});
  }
  throw Error('Unexpected provider endpoint '+path);
 };
 t.after(async()=>{globalThis.fetch=savedFetch;await service.close();await rm(dir,{recursive:true,force:true});});
 const imported=await importModule({libraryRoot:paths.modules,archive:process.env.WSET_TEST_TRANSLATION_RUNTIME_ZIP});
 await service.changeSelection(()=>changeProgramModule({libraryRoot:paths.modules,input:{id:'translation-engine',action:'select',ref:moduleReference(imported)}}));
 assert.equal(await service.translateContent({source:'es',target:'no',text:title}),bad);
 assert.equal(await service.translateContent({source:'es',target:'no',text:title}),bad);
 assert.equal(requests.length,1);
 const x=initial();x.title.no=bad;
 const h=harness(x,{config:{translate:async input=>({text:await service.translateContent(input)}),translateFresh:input=>service.translate(input)}});
 await h.select('no');await h.retry('title');
 assert.equal(requests.length,2);assert.equal(h.snapshot().title.no,good);
 assert.equal((await service.settings()).cache,true);
 assert.equal((await service.status()).moduleVersion,'1.0.1');
});

test('WP07A saved localized highlights and title are consumed by the unchanged actual MAL-12 native property detail',{skip:!process.env.WSET_TEST_NATIVE_TEMPLATE_ROOT},async t=>{
 const {join}=await import('node:path');
 const {nativeTest,nativeRoot}=await import('./helpers/native-test-renderer.mjs');
 const {nativePreviewRow}=await import('../designer/core/native-workspace.mjs');
 const {propertyModulePreview}=await import('../designer/core/renderer-runtime.mjs');
 await nativeTest(async()=>{
  const manager=managerVM(),row=nativeRow(),record=copy(manager.psOwnRecord(row)),h=harness(record.data);
  await h.translate();await h.select('no');await h.retry('title');await h.review();
  manager.setContext({options:{site:()=>site,projectSession:()=>1},rows:[record]});
  const saved=copy(manager.psOwnBody('1',h.snapshot(),false));
  const native=nativePreviewRow({...row,lifecycle:'available',visible:1,fields:saved.fields},'https://cbpms.alwaysdata.net');
  assert.equal(native.feature_text.no,translatedFeatures);
  assert.equal(native.feature_text.en,'Private pool\nTerrace');
  assert.equal(native.descriptions.no.title,good);
  assert.ok(!('translation_status'in native));assert.ok(!('title_translation'in native));
  const project=JSON.parse(readFileSync(join(nativeRoot,'project/website.json'),'utf8'));
  const html=propertyModulePreview(project,'no','properties',{source:'server',listings:[native],detailId:String(native.id)});
  for(const value of [good,'Privat basseng','Terrasse'])assert.ok(html.includes(value),value);
  assert.doesNotMatch(html,/Un eksklusivt hus/);
 })(t);
});

test('v357 details panel is collapsed on opening, UI-only, keeps the active language and resets for the next property',async()=>{
 const x=initial();x.featureText={es:originalFeatures,no:'Privat basseng'};x.title.no='Hus';x.desc.no='Beskrivelse';
 const h=harness(x);assert.doesNotMatch(h.ui.render(),/data-pd-translation-toggle/);
 await h.select('no');const before=h.snapshot();assert.equal(h.ui.hasPending(),false);
 assert.match(h.ui.render(),/aria-expanded="false"/);assert.match(h.ui.render(),/hidden id="pd-translation-details"/);
 assert.match(h.ui.render(),/data-pd-lang-state="no">Kontroller/);
 assert.match(h.ui.render(),/2 av 3 tekstfelt utfylt/);
 await h.ui.click({dataset:{pdTranslationToggle:''}});
 assert.match(h.ui.render(),/aria-expanded="true"/);assert.doesNotMatch(h.ui.render(),/hidden id="pd-translation-details"/);
 assert.match(h.ui.render(),/Oversettelsesdetaljer – Norsk/);
 assert.match(h.ui.render(),/Kontroller<\/span> · 1 av 2 punkter/);
 assert.deepEqual(h.snapshot(),before);assert.equal(h.ui.hasPending(),false);assert.equal(h.calls.length,0);
 await h.select('en');assert.match(h.ui.render(),/aria-expanded="true"/);assert.match(h.ui.render(),/Oversettelsesdetaljer – Engelsk/);
 await h.select('es');assert.doesNotMatch(h.ui.render(),/data-pd-translation-toggle/);
 await h.select('no');assert.match(h.ui.render(),/aria-expanded="true"/);
 await h.ui.click({dataset:{pdTranslationToggle:''}});assert.match(h.ui.render(),/aria-expanded="false"/);
 await h.ui.click({dataset:{pdTranslationToggle:''}});h.open();await h.select('no');assert.match(h.ui.render(),/aria-expanded="false"/);
 assert.deepEqual(h.snapshot(),before);assert.equal(h.ui.hasPending(),false);
});

test('v357 all 16 translated highlights survive native WSET save projection and actual MAL-12 preview',{skip:!process.env.WSET_TEST_NATIVE_TEMPLATE_ROOT},async t=>{
 const {join}=await import('node:path'),{nativeTest,nativeRoot}=await import('./helpers/native-test-renderer.mjs');
 const {nativePreviewRow}=await import('../designer/core/native-workspace.mjs');
 const {propertyModulePreview}=await import('../designer/core/renderer-runtime.mjs');
 await nativeTest(async()=>{
  const row=nativeRow(),points=Array.from({length:16},(_,i)=>'Característica '+(i+1));
  row.fields.features_text=points.join('\n');row.fields.feature_text.es=row.fields.features_text;
  const manager=managerVM(),record=copy(manager.psOwnRecord(row)),h=harness(record.data);await h.translate();await h.select('no');await h.review();
  const savedState=h.snapshot(),expected=points.map(p=>'no '+p);
  assert.deepEqual(savedState.featureText.no.split('\n'),expected);
  assert.equal(savedState.translationStatus.no,'reviewed');
  manager.setContext({options:{site:()=>site,projectSession:()=>1},rows:[record]});
  const saved=copy(manager.psOwnBody('1',savedState,false));
  const native=nativePreviewRow({...row,lifecycle:'available',visible:1,fields:saved.fields},'https://cbpms.alwaysdata.net');
  assert.deepEqual(native.feature_text.no.split('\n'),expected);
  const project=JSON.parse(readFileSync(join(nativeRoot,'project/website.json'),'utf8'));
  const html=propertyModulePreview(project,'no','properties',{source:'server',listings:[native],detailId:String(native.id)});
  const block=html.match(/<aside class="cbpm-property-highlights">([\s\S]*?)<\/aside>/)?.[1];
  assert.ok(block);assert.deepEqual([...block.matchAll(/<li>(.*?)<\/li>/g)].map(m=>m[1]),expected);
 })(t);
});
