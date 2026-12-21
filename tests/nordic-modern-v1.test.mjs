import test from 'node:test';
import assert from 'node:assert/strict';
import {installedRenderers} from '../designer/core/renderer-runtime.mjs';
import {validateTemplateDescriptor} from '../designer/core/template-contract.mjs';
const descriptor=id=>({schema:'wset-template-v1',contractVersion:1,id:'property.'+id,name:'Historical template',category:'property',subcategory:'real-estate',templateVersion:'1.0.0',engine:'cbpm-astro-v1'});
// Supersedes host-owned Nordic-specific rendering. An old ID or rendererProfile cannot enable legacy code.
test('Nordic identity and legacy renderer profile do not authorize a Core renderer',()=>{
 const d=validateTemplateDescriptor(descriptor('nordic-modern'));
 assert.throws(()=>installedRenderers.resolve(d),/isolert renderer v2/);
 const old=validateTemplateDescriptor({...d,rendererProfile:{id:'property.nordic-modern',version:1}});
 assert.throws(()=>installedRenderers.resolve(old),/isolert renderer v2/);
});
