import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {consentScript,estateConsentScript,aiConsentScript,conversionConsentScript,furnitureConsentScript} from '../designer/core/analytics-consent.mjs';
import {applyAnalyticsPublication,assertAnalyticsArchives,assertApprovedPayload} from '../designer/core/analytics-publication.mjs';
const scripts=[consentScript,estateConsentScript,aiConsentScript,conversionConsentScript,furnitureConsentScript];
test('Cookie settings script retains four independent scope keys, translations and approval gates',()=>{
 for(const [i,s] of scripts.entries()){
  assert.doesNotThrow(()=>new Function(s));assert.match(s,new RegExp('wset-analytics-consent-v'+(i+1)));assert.match(s,/wset-cookie-settings/);assert.match(s,/Godta alle/);assert.match(s,/Avvis valgfrie/);assert.match(s,/Innstillinger for informasjonskapsler/);assert.match(s,/180\*86400000/);assert.match(s,/window.addEventListener\?\.\('storage'/);assert.match(s,/const footer=document.querySelector\('footer'\)/);assert.match(s,/optional.checked=choice==='yes'/);
 }
 assert.match(estateConsentScript,/applyConsent\(value==='yes'\)/);assert.match(aiConsentScript,/void aiDecision\(estateAllowed\)/);assert.match(conversionConsentScript,/conversionDecision\(estateAllowed\)/);
});
const mod=process.env.WSET_TEST_ESTATE_ANALYTICS_ZIP;
test('Approved 1.1.0 module: static page and dynamic shell settings, without expanding collection scope', {skip:!mod},()=>{
 const prefix='modules/website-analytics/website/';const files=execFileSync('unzip',['-Z1',mod],{encoding:'utf8'}).trim().split('\n');const load=kind=>files.filter(n=>n.startsWith(prefix+kind+'/')&&!n.endsWith('/')).map(n=>({name:n.slice((prefix+kind+'/').length),bytes:execFileSync('unzip',['-p',mod,n])}));
 const payload={ref:{id:'website-analytics',version:'1.1.0'},publicFiles:load('public'),privateFiles:load('private')};assertApprovedPayload(payload);
 const pub=new Map([['no/index.html',Buffer.from('<html><head></head><body><footer></footer></body></html>')],['api/property/shell/no/all-open.php',Buffer.from('<html><head></head><body>')],['api/property/shell/no/all-close.php',Buffer.from('<footer></footer></body></html>')]]),priv=new Map(),manifest={files:{}};
 const site={websiteAnalytics:{enabled:true},sitePages:[{id:'home',slug:'home'}],languages:[{code:'no'}],projects:[]};const plan=applyAnalyticsPublication({pub,priv,manifest,site,payload});assert.deepEqual(plan.pages,['home']);assert.equal(plan.realEstate,false);assert.match(pub.get('no/index.html').toString(),/analytics\/collector\.js/);assert.match(pub.get('api/property/shell/no/all-open.php').toString(),/wset-cookie-settings-only/);assert.doesNotMatch(pub.get('api/property/shell/no/all-open.php').toString(),/wset-analytics-page/);assert.match(pub.get('api/property/shell/no/all-close.php').toString(),/analytics\/consent\.js/);assertAnalyticsArchives(pub,priv,{required:true,version:'1.1.0'});for(const [name,hash] of Object.entries(manifest.files))assert.equal(createHash('sha256').update(pub.get(name)).digest('hex'),hash);
 const bad=new Map(pub);bad.set('assets/analytics/consent.js',Buffer.from('tampered'));assert.throws(()=>assertAnalyticsArchives(bad,priv));
 const off=new Map([['no/index.html',Buffer.from('<html><head></head></html>')]]);assert.equal(applyAnalyticsPublication({pub:off,priv:new Map(),manifest:{files:{}},site:{...site,websiteAnalytics:{enabled:false}},payload:null}),null);assert.equal(off.size,1);
});
