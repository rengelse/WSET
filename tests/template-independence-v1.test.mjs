import test from 'node:test';
import assert from 'node:assert/strict';
import {validateLayout,compatibleLayoutUpdate} from '../designer/core/template-layout-contract.mjs';
import {validateTemplateDescriptor,resolveTemplateDescriptor,assertSupportedTemplate} from '../designer/core/template-contract.mjs';
import {installedRenderers,rendererHints} from '../designer/core/renderer-runtime.mjs';
const layout={version:2,mode:'dynamic',lightHeader:true,heroMarker:'new-design',markerAfterClass:false,actions:false,heroArrangement:'editorial',discovery:'none',discoveryClass:''};
const descriptor={schema:'wset-template-v1',contractVersion:1,id:'property.unlisted-design',name:'Unlisted design',category:'property',subcategory:'property-management',templateVersion:'1.0.0',engine:'cbpm-astro-v1',layout,renderContract:{version:2,runtime:'isolated-js'}};
test('Unknown native v2 layout identity requires its own bound renderer, not a Core registration',()=>{
 assert.deepEqual(validateTemplateDescriptor(descriptor),descriptor);
 const hints=rendererHints(descriptor);assert.equal(hints.rendererProfileId,'universal-layout-v2');assert.ok(hints.capabilities.includes('hero.video'));assert.ok(!hints.capabilities.includes('home.featured-properties'));
 assert.equal(installedRenderers.resolve(descriptor).requiresRendererBinding,true);
});
test('Native layout data rejects invalid types, injected attributes, mixed profiles and executable metadata',()=>{
 for(const patch of [{version:3},{mode:'other'},{lightHeader:'true'},{heroMarker:'x" onclick="evil'},{discoveryClass:'../../file'},{entry:'evil.mjs'},{heroArrangement:'<script>'},{discovery:'map',mode:'classic'}])assert.throws(()=>validateLayout({...layout,...patch}),/malkontrakt/);
 assert.throws(()=>validateTemplateDescriptor({...descriptor,rendererProfile:{id:'property.nordic-modern',version:1}}),/malkontrakt/);
 assert.throws(()=>resolveTemplateDescriptor({descriptor,manifest:{...descriptor,layout:{...layout,heroMarker:'other'}}}),/Motstridende/);
 assert.throws(()=>validateTemplateDescriptor({...descriptor,renderContract:{version:2,runtime:'isolated-js',entry:'evil.mjs'}}),/malkontrakt/);
});
test('Only native v2 contracts support layout updates; removed v1 migration cannot activate old layouts',()=>{
 const next={...descriptor,templateVersion:'1.0.1'};
 assert.equal(compatibleLayoutUpdate(descriptor,next),true);
 const legacy={...descriptor,layout:{...layout,version:1},renderContract:{version:1,pack:'old'}};
 assert.equal(compatibleLayoutUpdate(legacy,next),false);assert.equal(compatibleLayoutUpdate(next,legacy),false);
 assert.throws(()=>assertSupportedTemplate(legacy),/isolert renderer v2/);
});
