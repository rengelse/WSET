'use strict';
// Build-time only. Run on the staged Windows app BEFORE NSIS is created.
const fs=require('node:fs');const path=require('node:path');
const {createRequire}=require('node:module');
const allowed=require('../build/app-files.json');
function verifyInventory(entries,expected=allowed){
 const known=new Set(['package.json',...expected]),found=new Set();
 const dirs=new Set([...known].flatMap(p=>p.split('/').slice(0,-1).map((_,i)=>p.split('/').slice(0,i+1).join('/'))));
 for(const raw of entries){const name=raw.replaceAll('\\','/').replace(/^\/+|\/+$/g,'');if(!name)continue;
  if(known.has(name)){found.add(name);continue;}if(dirs.has(name))continue;
  if(name==='node_modules'||name.startsWith('node_modules/'))continue;
  throw Error('WSET package contains unapproved file: '+name);
 }
 for(const file of known)if(!found.has(file))throw Error('WSET package missing program file: '+file);
}
function directoryFiles(root,rel=''){const out=[];for(const d of fs.readdirSync(path.join(root,rel),{withFileTypes:true})){const p=rel?rel+'/'+d.name:d.name;if(d.isSymbolicLink())throw Error('Unexpected packaged resource link: '+p);if(d.isDirectory()){out.push(p,...directoryFiles(root,p));}else if(d.isFile())out.push(p);else throw Error('Unexpected resource: '+p);}return out;}
// Check the source tree before builder applies its allowlist. The afterPack check
// alone cannot detect a new source file omitted from both the archive and list.
function verifySourceInventory(root=path.resolve(__dirname,'..'),expected=allowed){
 const entries=['package.json',...directoryFiles(path.join(root,'designer')).map(p=>'designer/'+p)];
 verifyInventory(entries,expected);
}
function verifyChromiumLocales(appOutDir){
 const expected=require('../designer/core/chromium-locales.cjs').CHROMIUM_LOCALES.map(s=>s+'.pak').sort();
 const root=path.join(appOutDir,'locales');
 const files=fs.readdirSync(root,{withFileTypes:true}).filter(d=>d.name.toLowerCase().endsWith('.pak'));
 const actual=files.map(d=>d.name).sort();
 if(JSON.stringify(actual)!==JSON.stringify(expected))throw Error('Unexpected Chromium locales: '+actual.join(', ')+'; expected '+expected.join(', '));
 for(const d of files)if(!d.isFile()||fs.statSync(path.join(root,d.name)).size===0)throw Error('Invalid Chromium locale file: '+d.name);
 return {files:actual,bytes:actual.reduce((sum,n)=>sum+fs.statSync(path.join(root,n)).size,0)};
}
function pruneChromiumLocales(appOutDir){
 // Some builder versions also retain regional variants, e.g. es-419 for es.
 // Never touch application translations or the Electron download/cache.
 const root=path.join(appOutDir,'locales');
 const wanted=new Set(require('../designer/core/chromium-locales.cjs').CHROMIUM_LOCALES.map(s=>s+'.pak'));
 for(const name of wanted){const st=fs.lstatSync(path.join(root,name));if(!st.isFile()||st.size===0)throw Error('Invalid Chromium locale file: '+name);}
 for(const d of fs.readdirSync(root,{withFileTypes:true})){
  if(!d.name.toLowerCase().endsWith('.pak')||wanted.has(d.name))continue;
  if(!d.isFile())throw Error('Invalid Chromium locale file: '+d.name);
  fs.unlinkSync(path.join(root,d.name));
 }
 return verifyChromiumLocales(appOutDir);
}
// @electron/asar traverses directory names using the build host's path separator.
// Use a native relative path (not the POSIX paths used in the source allowlist).
function verifyPackagedLicenseConfig(asar,archive,pathImpl=path,expected=null){
 const entry=pathImpl.join('designer','core','release-license-config.json');
 const release=JSON.parse(asar.extractFile(archive,entry).toString('utf8'));
 const trusted=require('../designer/core/release-license-config.cjs').validateReleaseConfig(release);
 if(!trusted.offlineSigningKey)throw Error('WSET installasjonspakken mangler betrodd lisensnøkkel. Bygg med npm run dist.');
 if(expected&&!require('node:util').isDeepStrictEqual(trusted,expected))throw Error('WSET package license profile mismatch');
 return trusted;
}
async function afterPack(context){
 const chromiumLocales=pruneChromiumLocales(context.appOutDir);
 const resources=path.join(context.appOutDir,'resources'),archive=path.join(resources,'app.asar');
 // electron-builder's app-builder-lib already depends on @electron/asar.
 const asar=createRequire(require.resolve('app-builder-lib/package.json'))('@electron/asar');
 const entries=asar.listPackage(archive);verifyInventory(entries);
 const pkg=JSON.parse(asar.extractFile(archive,'package.json').toString('utf8'));
 if(pkg.version!==require('../package.json').version)throw Error('Packaged WSET version mismatch');
 const expected=require('../designer/core/release-license-config.cjs').validateReleaseConfig(JSON.parse(fs.readFileSync(path.join(__dirname,'../designer/core/release-license-config.json'),'utf8')));
 verifyPackagedLicenseConfig(asar,archive,path,expected);
 const resourceNames=fs.readdirSync(resources);
 for(const name of resourceNames)if(!['app.asar','app.asar.unpacked','app-update.yml','elevate.exe','wset-install-owner.txt'].includes(name))throw Error('Unapproved packaged resource: '+name);
 const unpacked=path.join(resources,'app.asar.unpacked');if(fs.existsSync(unpacked))for(const name of directoryFiles(unpacked))if(name!=='node_modules'&&!name.startsWith('node_modules/'))throw Error('Unapproved unpacked application resource: '+name);
 // Fail the Windows build if the native video tools were not unpacked.
 if(context.electronPlatformName==='win32'){for(const file of ['ffmpeg-static/ffmpeg.exe','@derhuerst/ffprobe-static/ffprobe.exe']){const binary=path.join(resources,'app.asar.unpacked','node_modules',file);if(!fs.existsSync(binary)||!fs.statSync(binary).isFile()||fs.statSync(binary).size<100000)throw Error('WSET package missing native video tool: '+file);const fd=fs.openSync(binary,'r');try{const magic=Buffer.alloc(2);fs.readSync(fd,magic,0,2,0);if(magic.toString()!=='MZ')throw Error('WSET package contains non-Windows video tool: '+file);}finally{fs.closeSync(fd);}if(process.platform==='win32')require('node:child_process').execFileSync(binary,['-version'],{windowsHide:true,timeout:15000,stdio:'ignore'});}}
 const files=directoryFiles(context.appOutDir).filter(p=>fs.statSync(path.join(context.appOutDir,p)).isFile());
 const footprint=files.map(p=>({path:p,bytes:fs.statSync(path.join(context.appOutDir,p)).size})).sort((a,b)=>b.bytes-a.bytes);
 console.log('WSET standalone package verified. Largest staged files:',footprint.slice(0,12));
 fs.writeFileSync(path.join(path.dirname(context.appOutDir),'wset-footprint.json'),JSON.stringify({version:pkg.version,chromiumLocales,bytes:footprint.reduce((n,x)=>n+x.bytes,0),files:footprint},null,2)+'\n');
}
module.exports=afterPack;module.exports.verifyInventory=verifyInventory;module.exports.verifySourceInventory=verifySourceInventory;

module.exports.verifyChromiumLocales=verifyChromiumLocales;
module.exports.pruneChromiumLocales=pruneChromiumLocales;

module.exports.verifyPackagedLicenseConfig=verifyPackagedLicenseConfig;
