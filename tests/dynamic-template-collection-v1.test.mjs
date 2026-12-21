import test from 'node:test';
import assert from 'node:assert/strict';
import {installedRenderers} from '../designer/core/renderer-runtime.mjs';
import {validateTemplateDescriptor} from '../designer/core/template-contract.mjs';
const descriptor=id=>({schema:'wset-template-v1',contractVersion:1,id:'property.'+id,name:'Historical template',category:'property',subcategory:'real-estate',templateVersion:'1.0.0',engine:'cbpm-astro-v1'});
// Supersedes the retired host-owned registry expectation; modern rendering is covered by universal-template-v117 and unified-rendering-v1.0.138.
test('Historical template IDs do not authorize an implicit Core renderer',()=>{
 for(const id of ['mediterranean-premium','nordic-modern','exclusive-living','professional-services','coastal-lifestyle','dynamic-real-estate','property-explorer','cinematic-estates','interactive-property','mediterranean-editorial']){
  const d=validateTemplateDescriptor(descriptor(id));assert.throws(()=>installedRenderers.resolve(d),/isolert renderer v2/);
 }
});
