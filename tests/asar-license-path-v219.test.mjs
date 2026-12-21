import test from 'node:test';
import assert from 'node:assert/strict';
import {win32,posix} from 'node:path';
import {generateKeyPairSync} from 'node:crypto';
import hook from '../scripts/verify-app-package.cjs';
const key=generateKeyPairSync('ed25519').publicKey.export({type:'spki',format:'der'}).toString('base64url');
const config={channel:'test',service:'http://127.0.0.1:8790',moduleTrust:{},offlineSigningKey:key};
// Model the strict native-separator lookup of the affected ASAR implementation.
function fakeAsar(expected,value){return {extractFile(archive,entry){assert.equal(archive,'app.asar');if(entry!==expected)throw Error('ASAR file not found: '+entry);return Buffer.from(JSON.stringify(value));}};}
for(const [name,pathImpl,entry] of [['Windows',win32,'designer\\core\\release-license-config.json'],['POSIX',posix,'designer/core/release-license-config.json']]){
 test(`${name}: package verification extracts and validates the public key using the native ASAR path`,()=>{
  const asar=fakeAsar(entry,config);
  assert.equal(hook.verifyPackagedLicenseConfig(asar,'app.asar',pathImpl).offlineSigningKey,key);
  if(name==='Windows')assert.throws(()=>asar.extractFile('app.asar','designer/core/release-license-config.json'),/not found/);
 });
 test(`${name}: missing archive entry or signing key still blocks the build`,()=>{
  assert.throws(()=>hook.verifyPackagedLicenseConfig(fakeAsar('missing',config),'app.asar',pathImpl),/not found/);
  assert.throws(()=>hook.verifyPackagedLicenseConfig(fakeAsar(entry,{...config,offlineSigningKey:null}),'app.asar',pathImpl),/mangler betrodd/);
  assert.throws(()=>hook.verifyPackagedLicenseConfig(fakeAsar(entry,{...config,offlineSigningKey:'invalid'}),'app.asar',pathImpl),/Ugyldig/);
 });
}
