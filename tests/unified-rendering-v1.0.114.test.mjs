import test from 'node:test';
import assert from 'node:assert/strict';
import {globalDefaults,applyGlobalMarkup} from '../designer/engines/cbpm-astro-v1/lib/global-content.mjs';
// Renderer registration/source/parity coverage superseded by universal-template-v117.test.mjs.
test('v114 configured footer retains nested native legal navigation and escaped explicit dialog text',()=>{
 const site={languages:[{code:'no'}],defaultLanguage:'no',brand:{displayName:'Test'},globalContent:null};site.globalContent=globalDefaults(site);site.globalContent.footer.configured=true;site.globalContent.footer.showCopyright=false;site.globalContent.legal.configured=true;site.globalContent.legal.documents.legal.body.no='Test & tekst';
 const html='<footer class="footer"><div class="footer-bottom"><span>© Test</span><div class="essence-footer-legal"><a class="footer-link" href="/no/personvern/">Personvern</a></div></div></footer>';
 const result=applyGlobalMarkup(html,site,'no',{strict:true});assert.doesNotMatch(result,/© Test/);assert.match(result,/<a class="footer-link" href="\/no\/personvern\/">Personvern<\/a><\/div><\/div>/);assert.match(result,/Test &amp; tekst/);assert.match(result,/data-wset-legal-open=/);
});
