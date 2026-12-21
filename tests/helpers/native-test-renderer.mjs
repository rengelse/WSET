// Test-only fixture; never used by production, no legacy or fabricated renderer.
import {readProjectTemplate} from '../../designer/core/template-contract.mjs';
import {withTemplateRenderer} from '../../designer/core/renderer-runtime.mjs';
import {bridgeReply} from '../../designer/core/template-renderer-sandbox.mjs';
import {runInNewContext} from 'node:vm';
export const nativeRoot=process.env.WSET_TEST_NATIVE_TEMPLATE_ROOT;
export const trustedExecutor=script=>JSON.parse(runInNewContext(script,{__wsetBridge:bridgeReply},{timeout:5000}));
let descriptor;
export function nativeTest(fn){return async t=>{
 if(!nativeRoot)throw Error('Native testfixture mangler: sett WSET_TEST_NATIVE_TEMPLATE_ROOT til utpakket native MAL (gjeldende MAL-12 v1.0.110 for aktiv verifisering).');
 descriptor??=await readProjectTemplate(nativeRoot,{executor:trustedExecutor});
 return withTemplateRenderer(descriptor,()=>fn(t));
};}
