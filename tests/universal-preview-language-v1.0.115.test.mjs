import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,mkdtemp,rm,symlink,cp} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {migrateProjectForDesigner} from '../designer/core/project-migrations.mjs';
import {startDesignerPreview} from '../designer/core/preview-server.mjs';
import {startTemplateGalleryPreview} from '../designer/core/template-gallery-preview.mjs';
import {readProjectTemplate} from '../designer/core/template-contract.mjs';
import {nativeRoot,trustedExecutor} from './helpers/native-test-renderer.mjs';
import {staticRoutes} from '../designer/engines/cbpm-astro-v1/lib/site-project.mjs';
import {createFolderTemplateLibrary} from '../designer/core/folder-template-library.mjs';
import {readDesignerProject,persistDesignerProject} from '../designer/core/project-storage.mjs';
import {prepareTemplateSwitch,disposeTemplateSwitch} from '../designer/core/template-switching.mjs';
import {analyzeTemplateCompatibility} from '../designer/core/template-compatibility.mjs';
import {runInNewContext} from 'node:vm';
const seed=JSON.parse(await readFile(new URL('./fixtures/website-seed.json',import.meta.url),'utf8'));
const lang=(code,enabled,order)=>({code,name:code,short:code.toUpperCase(),subtitle:code,flag:'',enabled,requiresComplete:false,order});
const roster=site=>({languages:site.languages,defaultLanguage:site.defaultLanguage});
test('legacy migration preserves exactly the configured website languages and default, regardless of migration markers',()=>{
 for(const languages of [[lang('es',true,7)],[lang('no',false,0),lang('de',true,15),lang('fr',true,5),lang('it',true,10),lang('pt-BR',true,20)],[...seed.languages,...['de','da','fi','fr','nl','pl','sv','ru'].map((code,i)=>lang(code,i%2===0,i+3))]]){
  for(const marker of [undefined,false,true]){
   const source={...structuredClone(seed),languages,defaultLanguage:languages.find(l=>l.enabled).code};
   if(marker!==undefined)source.redspLanguageRosterInstalled=marker;
   const before=structuredClone(source), migrated=migrateProjectForDesigner(source);
   assert.deepEqual(roster(migrated),roster(before));assert.deepEqual(source,before);assert.deepEqual(migrateProjectForDesigner(migrated),migrated);
   assert.deepEqual(new Set(staticRoutes(migrated).map(r=>r.locale)),new Set(languages.filter(l=>l.enabled).map(l=>l.code)));
  }
 }
});
test('editor UI locale switches between its three supported languages without changing the website roster',async()=>{
 const site=structuredClone(seed);site.languages.push(lang('de',true,30),lang('fr',true,40),lang('it',false,50));site.defaultLanguage='de';const before=structuredClone(site),store=new Map();
 const window={wsetPrefs:{setItem:(key,val)=>store.set(key,val),getItem:key=>store.get(key)}};
 const document={body:null,documentElement:{lang:'no',setAttribute(){}},getElementById(){return null},addEventListener(){}};
 runInNewContext(await readFile(new URL('../designer/ui/app-i18n.js',import.meta.url),'utf8'),{window,document});
 for(const code of ['no','en','es']){assert.equal(window.cbpmDesignerUi.setLanguage(code),true);assert.equal(document.documentElement.lang,code);assert.equal(store.get('cbpm-designer-ui-language'),code);assert.deepEqual(site,before);}
 assert.equal(window.cbpmDesignerUi.setLanguage('de'),false);assert.equal(window.cbpmDesignerUi.getLanguage(),'es');assert.deepEqual(site,before);
});
async function withServers(fn){
 const root=await mkdtemp(join(tmpdir(),'wset115-assets-'));let gallery,preview;
 try{if(!nativeRoot)throw Error('Mangler native MAL-12 testgrunnlag');await cp(nativeRoot,root,{recursive:true});const site=JSON.parse(await readFile(join(root,'project/website.json'),'utf8'));site.sitePages.find(p=>p.id==='furniture').enabled=true;const template=await readProjectTemplate(root,{executor:trustedExecutor});preview=await startDesignerPreview({getSite:()=>site,getRoot:()=>root,getTemplate:()=>template});
 await fn({root,site,preview,open:async()=>{await gallery?.close();gallery=await startTemplateGalleryPreview({root,site,template});return gallery;}});
 }finally{await gallery?.close();await preview?.close();await rm(root,{recursive:true,force:true});}
}
async function checkAsset(origin,name,expected){const response=await fetch(origin+'/'+name);assert.equal(response.status,200,name);assert.match(response.headers.get('content-type'),name.endsWith('.css')?/text\/css/:/text\/javascript/);assert.deepEqual(Buffer.from(await response.arrayBuffer()),expected);}
test('both previews serve native catalogue assets; missing assets never fall back; gallery CSP remains sandboxed',()=>withServers(async({root,preview,open})=>{
 const gallery=await open();
 for(const ext of ['css','js']){const name='furniture-packages.'+ext,bytes=Buffer.from(ext==='css'?'body {}':'// browser asset');await writeFile(join(root,'public',name),bytes);
  for(const origin of [preview.url,gallery.origin])await checkAsset(origin,name,bytes);
  const response=await fetch(gallery.origin+'/'+name,{method:'HEAD'});assert.equal(response.status,200);assert.match(response.headers.get('content-security-policy'),/sandbox allow-scripts/);assert.equal(await response.text(),'');
  await rm(join(root,'public',name));for(const origin of [preview.url,gallery.origin])assert.equal((await fetch(origin+'/'+name)).status,404,name);
 }
}));
test('both previews refuse disabled catalogue assets, unsafe sources and private routes',()=>withServers(async({root,site,preview,open})=>{
 await writeFile(join(root,'private.js'),'private');const gallery=await open();
 await rm(join(root,'public/furniture-packages.js'));await symlink(join(root,'private.js'),join(root,'public/furniture-packages.js'));
 await writeFile(join(root,'public/furniture-packages.css'),Buffer.alloc(2*1024*1024+1));
 for(const origin of [preview.url,gallery.origin]){
  for(const name of ['furniture-packages.js','furniture-packages.css'])assert.equal((await fetch(origin+'/'+name)).status,404,name);
  for(const name of ['private.js','project/website.json','src/lib/render-site.mjs','public/furniture-packages.js'])assert.notEqual((await fetch(origin+'/'+name)).status,200,name);
 }
 await rm(join(root,'public/furniture-packages.js'));await writeFile(join(root,'public/furniture-packages.js'),'// safe');site.sitePages.find(p=>p.id==='furniture').enabled=false;const disabled=await open();for(const origin of [preview.url,disabled.origin])assert.equal((await fetch(origin+'/furniture-packages.js')).status,404);
}));
const archive=process.env.WSET_MAL12_41_ZIP,older=process.env.WSET_MAL12_40_ZIP;
test('actual MAL-12 import without historical roster marker, persisted multilingual choices and gallery assets',{skip:!archive},async()=>{
 const root=await mkdtemp(join(tmpdir(),'wset115-mal12-'));let stage,gallery,preview;
 try{await mkdir(join(root,'library'));const lib=createFolderTemplateLibrary({getRoot:()=>join(root,'library'),scratchRoot:join(root,'scratch')});const {entry}=await lib.import(archive);const created=await lib.create(entry.key,join(root,'projects'));let data=await readDesignerProject(created.root);
 const raw=JSON.parse(await readFile(join(created.root,'project/website.json'),'utf8'));assert.deepEqual(roster(data.site),roster(raw));
 delete data.site.redspLanguageRosterInstalled;data.site.languages.find(l=>l.code==='en').enabled=false;data.site.languages.push(lang('de',true,30),lang('fr',true,40),lang('it',true,50));data.site.defaultLanguage='de';const expected=structuredClone(roster(data.site));
 await persistDesignerProject(data);data=await readDesignerProject(created.root);assert.deepEqual(roster(data.site),expected);
 preview=await startDesignerPreview({getSite:()=>data.site,getRoot:()=>data.root,getTemplate:()=>data.template});
 assert.equal((await fetch(preview.url+'/',{redirect:'manual'})).headers.get('location'),'/de/');assert.equal((await fetch(preview.url+'/en/')).status,404);
 for(const code of ['no','es','de','fr','it']){const r=await fetch(preview.url+'/'+code+'/');assert.equal(r.status,200);assert.match(await r.text(),new RegExp('<html lang="'+code+'"'));}
 stage=await lib.stagePreview(entry.key);gallery=await startTemplateGalleryPreview(stage);assert.deepEqual(roster(stage.site),roster(raw));for(const name of ['furniture-packages.css','furniture-packages.js'])await checkAsset(gallery.origin,name,await readFile(join(stage.root,'public',name)));
 }finally{await gallery?.close();await preview?.close();await stage?.dispose();await rm(root,{recursive:true,force:true});}
});
test('actual MAL-12 v1.0.40 to v1.0.41 update staging preserves saved multilingual roster and exact project bytes',{skip:!archive||!older},async()=>{
 const root=await mkdtemp(join(tmpdir(),'wset115-update-'));let stage,plan;
 try{await mkdir(join(root,'library'));const lib=createFolderTemplateLibrary({getRoot:()=>join(root,'library'),scratchRoot:join(root,'scratch')});const from=(await lib.import(older)).entry,to=(await lib.import(archive)).entry;const created=await lib.create(from.key,join(root,'projects'));let source=await readDesignerProject(created.root);
 source.site.languages.push(lang('fr',true,30),lang('de',false,40));source.site.defaultLanguage='fr';delete source.site.redspLanguageRosterInstalled;await persistDesignerProject(source);source=await readDesignerProject(created.root);const bytes=await readFile(join(source.root,'project/website.json'));
 stage=await lib.stagePreview(to.key);const target=await lib.mappingTarget(to.key,to.digest);plan=await prepareTemplateSwitch({source,target,staged:stage,intent:'update'});assert.deepEqual(roster(plan.site),roster(source.site));assert.deepEqual(await readFile(join(plan.candidate,'project/website.json')),bytes);assert.equal(plan.targetTemplate.templateVersion,'1.0.41');
 const invalid=structuredClone(source.site);invalid.sitePages.find(p=>p.id==='furniture').sections.push({id:'extra-hero',type:'hero',enabled:true,title:{no:'Extra',fr:'Extra'},text:{no:'Extra',fr:'Extra'}});const report=await analyzeTemplateCompatibility({source:{...source,site:invalid},target});assert.ok(report.rows.some(r=>r.group==='Seksjoner'&&r.id==='furniture/extra-hero'&&r.status==='blocked'));
 }finally{await disposeTemplateSwitch(plan);await stage?.dispose();await rm(root,{recursive:true,force:true});}
});
