import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,cp,readFile,readdir,mkdir,writeFile,chmod,rm} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {verifyRelease} from '../scripts/verify-release.mjs';
import updater from '../designer/core/application-updater.cjs';

const require=createRequire(import.meta.url);
const root=fileURLToPath(new URL('../',import.meta.url));
const pkg=require('../package.json');
const profile=require('../designer/core/release-license-config.json');
const installer=`WSET-Setup-${pkg.version}.exe`;
// Integration fixture: runs the real npm lifecycle, source config and release verifier.
// Only electron-builder itself is simulated: no Windows executable or real signing.
const fakeBuilder=String.raw`
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const cfg=require('./electron-builder.cjs'),profile=require('./designer/core/release-license-config.json'),pkg=require('./package.json');
assert.deepEqual(process.argv.slice(2),['--config','electron-builder.cjs','--win','nsis','--x64','--publish','never']);
assert.equal(cfg.directories.output,'dist');
assert.equal(cfg.win.artifactName,'WSET-Setup-'+'$'+'{version}.'+'$'+'{ext}');
assert.deepEqual(cfg.publish,[{provider:'github',owner:'rengelse',repo:'WSET',private:false,channel:'latest',releaseType:'release'}]);
assert.equal(cfg.detectUpdateChannel,false);
assert.equal(cfg.generateUpdatesFilesForAllChannels,false);
assert.equal(profile.channel,'production');
assert.equal(profile.service,'https://cbpms.alwaysdata.net');
assert.equal(createHash('sha256').update(Buffer.from(profile.offlineSigningKey,'base64url')).digest('hex'),'2da9d80ccd63a1eea78c3d4965b23a31e19c3291ebd85e7d166b58468205bc0f');
assert.equal(cfg.forceCodeSigning,process.env.WSET_QA_EXPECT_SIGNING==='1');
if(cfg.forceCodeSigning&&process.env.WSET_QA_MOCK_CERT!=='1'){console.error('QA: strict code signing requires certificate');process.exit(7);}
const output=cfg.directories.output,name=cfg.win.artifactName.replace('$'+'{version}',pkg.version).replace('$'+'{ext}','exe'),bytes=Buffer.from('MZ synthetic installer for release verifier test');
const hash=createHash('sha512').update(bytes).digest('base64');
fs.mkdirSync(output,{recursive:true});
fs.writeFileSync(path.join(output,name),bytes);
fs.writeFileSync(path.join(output,name+'.blockmap'),'synthetic blockmap');
fs.writeFileSync(path.join(output,'latest.yml'),'version: '+pkg.version+'\nfiles:\n  - url: '+name+'\n    sha512: '+hash+'\n    size: '+bytes.length+'\npath: '+name+'\nsha512: '+hash+'\nreleaseDate: 2026-12-21\n');
`;
async function fixture(t){
 const dir=await mkdtemp(join(tmpdir(),'wset391-build-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 for(const name of ['package.json','electron-builder.cjs','scripts','build','designer'])await cp(join(root,name),join(dir,name),{recursive:true});
 await writeFile(join(dir,'qa-fake-builder.cjs'),fakeBuilder);
 const bin=join(dir,'node_modules','.bin');await mkdir(bin,{recursive:true});
 if(process.platform==='win32')await writeFile(join(bin,'electron-builder.cmd'),'@"'+process.execPath+'" "%~dp0..\\..\\qa-fake-builder.cjs" %*\r\n');
 else {const sh=join(bin,'electron-builder');await writeFile(sh,'#!/bin/sh\nexec "'+process.execPath+'" "$(dirname "$0")/../../qa-fake-builder.cjs" "$@"\n');await chmod(sh,0o755);}
 return dir;
}
function run(dir,script,signing=false,certificate=false){
 const env={...process.env,WSET_QA_EXPECT_SIGNING:signing?'1':'0',WSET_QA_MOCK_CERT:certificate?'1':'0'};
 for(const key of ['WSET_REQUIRE_CODE_SIGNING','WSET_PRODUCTION_LICENSE_URL','WSET_OFFLINE_SIGNING_KEY','WSET_PRODUCTION_MODULE_TRUST_FILE'])delete env[key];
 const r=spawnSync(process.platform==='win32'?'npm.cmd':'npm',['run',script],{cwd:dir,env,shell:process.platform==='win32',encoding:'utf8',timeout:45000});
 if(r.error)throw r.error;
 return {status:r.status,output:r.stdout+'\n'+r.stderr};
}
const files=[installer,installer+'.blockmap','latest.yml'];
test('npm run dist, without signing certificate, keeps production license and standard dist assets',async t=>{
 const dir=await fixture(t),r=run(dir,'dist');
 assert.equal(r.status,0,r.output);
 assert.match(r.output,/Lisensnøkkel allerede konfigurert/);
 assert.match(r.output,/Verified:/);
 assert.deepEqual((await readdir(join(dir,'dist'))).sort(),[...files].sort());
 assert.deepEqual(await verifyRelease(join(dir,'dist'),pkg.version),files);
 assert.deepEqual(JSON.parse(await readFile(join(dir,'designer/core/release-license-config.json'))),profile);
 await assert.rejects(readdir(join(dir,'dist-private')),{code:'ENOENT'});
 await assert.rejects(readdir(join(dir,'dist-test')),{code:'ENOENT'});
 // Use actual fixture bytes/metadata with the unchanged GitHub updater validation.
 const bytes=await readFile(join(dir,'dist',installer)),sha512=createHash('sha512').update(bytes).digest('base64');
 const base='https://github.com/rengelse/WSET/releases/download/v'+pkg.version+'/';
 const release={draft:false,prerelease:false,tag_name:'v'+pkg.version,assets:await Promise.all(files.map(async name=>({name,browser_download_url:base+name,size:(await readFile(join(dir,'dist',name))).length})))};
 const info={version:pkg.version,path:installer,sha512,files:[{url:installer,sha512,size:bytes.length}]};
 for(const old of ['1.0.389','1.0.390'])assert.equal(updater.validateInfo(info,updater.releaseCandidate(release,old)),info);
 await writeFile(join(dir,'dist',installer),Buffer.concat([bytes,Buffer.from('tampered')]));
 await assert.rejects(verifyRelease(join(dir,'dist'),pkg.version));
});
test('npm run dist:production still requires signing and restores the original license profile on failure',async t=>{
 const dir=await fixture(t),file=join(dir,'designer/core/release-license-config.json'),before=await readFile(file);
 const r=run(dir,'dist:production',true);
 assert.notEqual(r.status,0,r.output);
 assert.match(r.output,/QA: strict code signing requires certificate/);
 assert.deepEqual(await readFile(file),before);
 await assert.rejects(readdir(join(dir,'dist')),{code:'ENOENT'});
 // Next normal build must not inherit the strict signing policy.
 const normal=run(dir,'dist');assert.equal(normal.status,0,normal.output);
 assert.deepEqual(await verifyRelease(join(dir,'dist'),pkg.version),files);
});
test('explicit signed build passes strict policy to builder and preserves output and license profile',async t=>{
 const dir=await fixture(t),file=join(dir,'designer/core/release-license-config.json'),before=await readFile(file);
 const r=run(dir,'dist:production',true,true);
 assert.equal(r.status,0,r.output);
 assert.deepEqual(await verifyRelease(join(dir,'dist'),pkg.version),files);
 assert.deepEqual(await readFile(file),before);
});

test('GitHub updater is enabled in packaged Windows production only (main process wiring)',async()=>{
 const {isApplicationUpdateEnabled}=updater;
 for(const isPackaged of [false,true])for(const platform of ['win32','linux','darwin'])for(const channel of ['production','local','test']){
  assert.equal(isApplicationUpdateEnabled({isPackaged,platform,channel}),isPackaged&&platform==='win32'&&channel==='production');
 }
 const main=await readFile(join(root,'designer/main.cjs'),'utf8');
 assert.match(main,/updateEnabled=isApplicationUpdateEnabled\(\{isPackaged:app\.isPackaged,platform:process\.platform,channel:releaseLicense\.channel\}\)/);
 assert.match(main,/enabled:updateEnabled,updater/);
 assert.doesNotMatch(main,/let updater=null,updateEnabled=false/);
});

test('actual update dialog allows check in production, reports new release, and stays disabled outside supported edition',async()=>{
 const {EventEmitter}=await import('node:events');
 const {runInNewContext}=await import('node:vm');
 const renderer=await readFile(join(root,'designer/ui/application-updater.js'),'utf8');
 const current=pkg.version,parts=current.split('-')[0].split('.'),next=parts.slice(0,2).concat(String(Number(parts[2])+1)).join('.'),name='WSET-Setup-'+next+'.exe';
 const base='https://github.com/rengelse/WSET/releases/download/v'+next+'/';
 const hash=createHash('sha512').update('fixture').digest('base64'),size=100;
 for(const channel of ['production','test']){
  const enabled=updater.isApplicationUpdateEnabled({isPackaged:true,platform:'win32',channel});
  const nodes=new Map(),win={};let fetches=0,downloads=0,stateListener;
  const element=id=>{if(!nodes.has(id))nodes.set(id,{hidden:false,disabled:false,textContent:'',open:false,handlers:{},addEventListener(name,fn){this.handlers[name]=fn;},setAttribute(){},showModal(){this.open=true;},close(){this.open=false;},focus(){}});return nodes.get(id);};
  const u=new EventEmitter();u.setFeedURL=cfg=>assert.equal(cfg.url,base);u.checkForUpdates=async()=>({updateInfo:{version:next,path:name,sha512:hash,files:[{url:name,sha512:hash,size}]}});
  u.downloadUpdate=async()=>{downloads++;return [];};
  const controller=updater.createApplicationUpdater({current,enabled,updater:u,fetcher:async()=>{fetches++;return {ok:true,json:async()=>({draft:false,prerelease:false,tag_name:'v'+next,assets:[name,name+'.blockmap','latest.yml'].map(n=>({name:n,browser_download_url:base+n,size}))})};},onState:s=>stateListener?.(s)});
  runInNewContext(renderer,{window:win,document:{getElementById:element}});
  win.wsetApplicationUpdates.mount({api:{updateStatus:async()=>controller.status(),updateCheck:()=>controller.check(),onUpdateState:fn=>stateListener=fn},prepare:async()=>true});
  await element('app-update-open').handlers.click();
  assert.equal(element('app-update-check').disabled,!enabled);
  if(enabled){
   await element('app-update-check').handlers.click();
   assert.equal(fetches,1);
   assert.equal(element('app-update-status').textContent,'Ny versjon tilgjengelig: v'+next);
   assert.equal(element('app-update-install').hidden,false);
  }else{
   assert.equal(fetches,0);
   assert.match(element('app-update-status').textContent,/ikke aktivert/);
   assert.equal(element('app-update-install').hidden,true);
  }
  assert.equal(downloads,0);
 }
});
