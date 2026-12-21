import test from 'node:test';
import assert from 'node:assert/strict';
import {markupTokens} from '../designer/core/publication-markup.mjs';
import {injectModuleHead} from '../designer/core/universal-website-assets.mjs';
import {verifyFinalPublicationLayout,verifyProtectedResourceParity} from '../designer/core/publication-layout-integrity.mjs';
import {versionPublicationAssets,verifyPublicationAssetVersions} from '../designer/core/publication-asset-versions.mjs';
const bad='<img src="/assets/a.webp" alt="Private value "SECRET"">';
const doc=body=>'<html><head></head><body><header class="site-header"><a class="brand">Brand</a></header>\n'+body+'<footer class="footer">Footer</footer></body></html>';
const tag='<script src="/assets/wset-modules/test/test.js"></script>';
const routes=[{locale:'no',page:'home',slug:'no'}];
function check(fn,file,phase,line){assert.throws(fn,e=>{assert.match(e.message,/Ugyldig HTML-attributt i img/);assert.ok(e.message.includes('fil: '+file));assert.ok(e.message.includes('trinn: '+phase));assert.ok(e.message.includes('linje '+line+', kolonne '));assert.match(e.message,/siste kjente attributt: alt/);assert.match(e.message,/dobbel anførsel/);assert.doesNotMatch(e.message,/SECRET|Private value|a\.webp/);return true;});}
test('Actual malformed img error locates the route, source line and previous known attribute without exposing values',()=>{
 check(()=>markupTokens(doc(bad),{document:'no/index.html',phase:'Test'}),'no/index.html','Test',2);
});
test('Raw export layout validation names the document before module insertion, even without any module',()=>{
 const files=new Map([['no/index.html',Buffer.from(doc(bad))]]);
 check(()=>verifyFinalPublicationLayout(files,routes,{checkNamedAssets:false,phase:'Rå Astro-eksport før modulinnsetting'}),'no/index.html','Rå Astro-eksport før modulinnsetting',2);
});
test('PHP paired shell error is attributed to the actual closing fragment and original PHP line',()=>{
 const open='<?php\n$x=1;\n?>\n'+doc('').split('<footer')[0];const close='<?php\n$x=2;\n?>\n'+bad+'<footer class="footer">Footer</footer></body></html>';
 const files=new Map([['no/index.html',Buffer.from(doc(''))],['api/property/shell/no/all-open.php',Buffer.from(open)],['api/property/shell/no/all-close.php',Buffer.from(close)]]);
 check(()=>verifyFinalPublicationLayout(files,routes,{checkNamedAssets:false}),'api/property/shell/no/all-close.php','Layoutkontroll',4);
});
test('Module insertion names the malformed file while Preview remains usable',()=>{
 check(()=>injectModuleHead(doc(bad),[tag],{document:'no/index.html'}),'no/index.html','Publisering – modulinnsetting',2);
 assert.ok(injectModuleHead(doc(bad),[tag],{document:'no/index.html',preview:true}).includes(tag));
});
test('Resource versioning and Security parity retain the strict check and name the affected file',()=>{
 const files=new Map([['no/index.html',Buffer.from(doc(bad))]]);const manifest={files:{}};
 check(()=>versionPublicationAssets(files,manifest),'no/index.html','Ressursversjonering',2);
 assert.equal(files.get('no/index.html').toString(),doc(bad));assert.deepEqual(manifest,{files:{}});
 check(()=>verifyPublicationAssetVersions(files),'no/index.html','Ressursversjonering',2);
 check(()=>verifyProtectedResourceParity(files,files),'no/index.html','Website Security – ressursparitet',2);
});
test('Valid img with escaped quotes is still accepted unchanged, including the strict publication path',()=>{
 const html=doc('<img src="/assets/a.webp" alt="A &quot;quoted&quot; title">');const files=new Map([['no/index.html',Buffer.from(html)]]);
 assert.equal(verifyFinalPublicationLayout(files,routes,{checkNamedAssets:false}),1);
 assert.equal(injectModuleHead(html,[tag],{document:'no/index.html'}),html.replace('</head>',tag+'</head>'));
});
