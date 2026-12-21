import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import config from '../electron-builder.cjs';
import locale from '../designer/core/chromium-locales.cjs';
import hook from '../scripts/verify-app-package.cjs';
const {CHROMIUM_LOCALES,chromiumLocale,configureChromiumLocale}=locale;
test('Only the three approved Chromium UI locales are configured',()=>{
 assert.deepEqual(CHROMIUM_LOCALES,['en-US','nb','es']);assert.deepEqual(config.win.electronLanguages,[...CHROMIUM_LOCALES]);
});
test('Norwegian and Spanish variants resolve to installed packs; others fall back to English',()=>{
 for(const x of ['nb','nb-NO','no','nn-NO','NB_no'])assert.equal(chromiumLocale(x),'nb');
 for(const x of ['es','es-ES','es-MX'])assert.equal(chromiumLocale(x),'es');
 for(const x of ['en-GB','en-US','de-DE','zh-CN','ar','',null,undefined])assert.equal(chromiumLocale(x),'en-US');
});
test('Before ready, locale switch uses explicit request or preferred Windows language, with safe fallback',()=>{
 for(const [requested,preferred,expected] of [['de-DE',['nb-NO'],'en-US'],['',['nb-NO'],'nb'],['',['es-MX'],'es'],['es-ES',['de-DE'],'es'],['',['de-DE'],'en-US']]){
  const calls=[];const app={commandLine:{getSwitchValue:()=>requested,appendSwitch:(...args)=>calls.push(args)},getPreferredSystemLanguages:()=>preferred};assert.equal(configureChromiumLocale(app),expected);assert.deepEqual(calls,[['lang',expected]]);
 }
 const app={commandLine:{getSwitchValue:()=>'',appendSwitch:()=>{}},getPreferredSystemLanguages:()=>{throw Error('not ready');}};assert.ok(CHROMIUM_LOCALES.includes(configureChromiumLocale(app)));
});
test('Staged package validation requires exactly three nonempty real locale packs',async t=>{
 const root=await fs.mkdtemp(join(tmpdir(),'wset105-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));const dir=join(root,'locales');await fs.mkdir(dir);
 for(const name of CHROMIUM_LOCALES)await fs.writeFile(join(dir,name+'.pak'),'abc');
 assert.deepEqual(hook.verifyChromiumLocales(root),{files:['en-US.pak','es.pak','nb.pak'],bytes:9});
 await fs.writeFile(join(dir,'de.pak'),'abc');assert.throws(()=>hook.verifyChromiumLocales(root),/Unexpected Chromium locales/);await fs.rm(join(dir,'de.pak'));
 await fs.rm(join(dir,'en-US.pak'));assert.throws(()=>hook.verifyChromiumLocales(root),/Unexpected Chromium locales/);await fs.writeFile(join(dir,'en-US.pak'),'');assert.throws(()=>hook.verifyChromiumLocales(root),/Invalid Chromium locale/);
});

test('Regional extras are removed only from the staged Chromium locales directory',async t=>{
 const root=await fs.mkdtemp(join(tmpdir(),'wset105-prune-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));const dir=join(root,'locales');await fs.mkdir(dir);await fs.mkdir(join(root,'resources'));
 for(const name of [...CHROMIUM_LOCALES,'es-419','de'])await fs.writeFile(join(dir,name+'.pak'),'abc');
 await fs.writeFile(join(root,'resources','de.pak'),'application translation');
 await fs.rm(join(dir,'en-US.pak'));assert.throws(()=>hook.pruneChromiumLocales(root));assert.ok((await fs.readdir(dir)).includes('es-419.pak'));
 await fs.writeFile(join(dir,'en-US.pak'),'abc');assert.deepEqual(hook.pruneChromiumLocales(root),{files:['en-US.pak','es.pak','nb.pak'],bytes:9});
 assert.equal(await fs.readFile(join(root,'resources','de.pak'),'utf8'),'application translation');
});
