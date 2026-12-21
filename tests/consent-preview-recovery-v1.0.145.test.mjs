import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {runInNewContext} from 'node:vm';
import {injectModuleHead} from '../designer/core/universal-website-assets.mjs';
import {markupTokens} from '../designer/core/publication-markup.mjs';
import {readProjectTemplate} from '../designer/core/template-contract.mjs';
import {bridgeReply} from '../designer/core/template-renderer-sandbox.mjs';
import {startDesignerPreview} from '../designer/core/preview-server.mjs';
import {inspectModuleZip,moduleReference,resolveUniversalReference} from '../designer/core/module-library.mjs';
import {approvePublisher} from '../designer/core/universal-module-contract.mjs';
import {importModule,changeUniversalModule,configureUniversalModule} from '../designer/core/module-management.mjs';
import {approveBackendVersion} from '../designer/core/universal-backend.mjs';
const asset='/assets/wset-modules/privacy-cookie-consent/consent.js',tag=`<script defer src="${asset}"></script>`;
const doc=(head='',body='')=>`<!doctype html><html><head>${head}</head><body>${body}</body></html>`;
test('Preview module insertion is confined to the real head; strict publication still rejects malformed body markup',()=>{
 const html=doc('<title>Test</title>','<a aria-label="Vedlikehold "bolig"">Test</a>');
 assert.throws(()=>injectModuleHead(html,[tag]),/HTML-attributt/);
 const result=injectModuleHead(html,[tag],{preview:true});assert.equal(result,html.replace('</head>',tag+'</head>'));
 assert.throws(()=>markupTokens(result),/HTML-attributt/);
 const tricky=doc('<script>const x="</head>";</script><!-- </head> -->','<div id="a" id="b">test</div>');
 assert.equal(injectModuleHead(tricky,[tag],{preview:true}),tricky.replace('</head><body>',tag+'</head><body>'));
});
test('Preview keeps strict resource checks within head and never silently accepts an invalid head',()=>{
 for(const head of [`<script nomodule src="${asset}"></script>`,`<link rel="stylesheet" href="${asset}">`,tag+tag])assert.throws(()=>injectModuleHead(doc(head),[tag],{preview:true}),/modulressurs/);
 assert.throws(()=>injectModuleHead(doc('<meta name="x" name="y">'),[tag],{preview:true}),/Duplisert HTML-attributt/);
 assert.throws(()=>injectModuleHead(doc('<base href="https://example.test/">'),[tag],{preview:true}),/base href/);
 assert.equal(injectModuleHead('<html><body>no head</body></html>',[tag],{preview:true}),null);
 assert.equal(injectModuleHead(doc(tag),[tag],{preview:true}),doc(tag));
});
const root=process.env.WSET_TEST_PCC_PREVIEW_TEMPLATE_ROOT,archive=process.env.WSET_TEST_PRIVACY_130_ZIP;
test('Actual signed consent v1.3.2 and MAL-12 v1.0.58: valid project edit, active and inactive Preview and exact signed assets',{skip:!root||!archive},async t=>{
 const libraryRoot=await mkdtemp(join(tmpdir(),'wset-pcc-preview-'));t.after(()=>rm(libraryRoot,{recursive:true,force:true}));
 let site=JSON.parse(await readFile(join(root,'project/website.json')));
 const template=await readProjectTemplate(root,{executor:s=>JSON.parse(runInNewContext(s,{__wsetBridge:bridgeReply},{timeout:5000}))});
 assert.equal(template.templateVersion,'1.0.58');
 const info=inspectModuleZip(await readFile(archive));assert.equal(info.id,'privacy-cookie-consent');assert.equal(info.version,'1.3.2');await approvePublisher(libraryRoot,info.publisher,info.id);
 const m=await importModule({libraryRoot,archive});const ref=moduleReference(m),selected=await resolveUniversalReference({libraryRoot,ref});await approveBackendVersion(libraryRoot,ref,selected.files,'preview');await changeUniversalModule({libraryRoot,input:{id:m.id,action:'select',ref}});
 site=await configureUniversalModule({libraryRoot,site,input:{id:m.id,enabled:true,settings:{}}});
 const home=site.sitePages.find(p=>p.id==='home');home.sections.find(s=>s.id==='home-reviews').enabled=false;home.sections.find(s=>s.id==='home-cta').enabled=true;
 const p=await startDesignerPreview({getSite:()=>site,getRoot:()=>root,getTemplate:()=>template,getUniversalLibraryRoot:()=>libraryRoot});try{
  const path='/__designer-preview/no/home/';const get=async url=>fetch(p.url+url);
  let r=await get(path);assert.equal(r.status,200);assert.match(await r.text(),/privacy-cookie-consent\/consent\.js/);
  // Valid project string which MAL-12 currently interpolates unescaped in aria-label.
  site.services[0].title.no='Vedlikehold "bolig"';
  r=await get(path);assert.equal(r.status,200);assert.match(r.headers.get('content-security-policy'),/connect-src 'self'/);assert.match(r.headers.get('content-security-policy'),/base-uri 'none'/);
  const html=await r.text();assert.match(html,/Vedlikehold "bolig"/);assert.match(html,/privacy-cookie-consent\/consent\.js/);assert.throws(()=>markupTokens(html),/HTML-attributt/);
  for(const name of selected.manifest.assets){const url='/assets/wset-modules/'+m.id+'/'+name.slice(7);const response=await get(url);assert.equal(response.status,200,url);assert.ok(Buffer.from(await response.arrayBuffer()).equals(selected.files.get(name)),url);}
  r=await get('/assets/wset-modules/'+m.id+'/settings.json');assert.equal(r.status,200);assert.ok(await r.json());
  site.universalModules[m.id].enabled=false;r=await get(path);assert.equal(r.status,200);assert.doesNotMatch(await r.text(),/privacy-cookie-consent\/consent\.js/);assert.equal((await get(asset)).status,404);
  site.universalModules[m.id].enabled=true;r=await get(path);assert.equal(r.status,200);assert.match(await r.text(),/privacy-cookie-consent\/consent\.js/);
 }finally{await p.close();}
});
