import {readFile,lstat,readdir} from 'node:fs/promises';
import integrity from '../designer/core/release-integrity.cjs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
// Only simple top-level scalars produced by electron-builder are accepted here.
const scalar=(text,key)=>{const hits=[...text.matchAll(new RegExp('^'+key+':[ \\t]*(.+?)\\s*$','gm'))];if(hits.length!==1)throw Error('Missing or duplicate manifest '+key);return hits[0][1].trim().replace(/^(['"])(.*)\1$/,'$2');};
export async function verifyRelease(dir,version,channel='production'){
 const installer=`WSET-${channel==='test'?'Test-':''}Setup-${version}.exe`,manifest='latest.yml',blockmap=installer+'.blockmap';
 const names=await readdir(dir);assert.ok(names.includes(installer)&&names.includes(manifest)&&names.includes(blockmap),'Required release artifacts missing');
 assert.ok(!names.includes('rc.yml'),'Unexpected rc.yml: use a clean dist directory (single latest channel)');
 const text=await readFile(join(dir,manifest),'utf8');assert.equal(scalar(text,'version'),version);assert.equal(scalar(text,'path'),installer);
 const expectedHash=scalar(text,'sha512');
 // Verify the single files[] entry as well (updater normally uses files[] before legacy path/sha512).
 const entries=[...text.matchAll(/^\s*- url:[ \t]*(.+?)\s*\r?\n[ \t]+sha512:[ \t]*(.+?)\s*\r?\n[ \t]+size:[ \t]*(\d+)\s*$/gm)];
 assert.equal(entries.length,1,'Expected one installer in update manifest');const unquote=s=>s.trim().replace(/^(['"])(.*)\1$/,'$2');assert.equal(unquote(entries[0][1]),installer);assert.equal(unquote(entries[0][2]),expectedHash);await integrity.verifyInstaller(join(dir,installer),{installer,size:Number(entries[0][3]),sha512:expectedHash});
 const b=await lstat(join(dir,blockmap));assert.ok(b.isFile()&&!b.isSymbolicLink()&&b.size>0,'Invalid blockmap');
 return [installer,blockmap,manifest];
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const pkg=JSON.parse(await readFile(new URL('../package.json',import.meta.url),'utf8'));const config=JSON.parse(await readFile(new URL('../designer/core/release-license-config.json',import.meta.url),'utf8'));console.log('Verified:',(await verifyRelease(process.argv[2]||(config.channel==='test'?'dist-test':'dist'),pkg.version,config.channel)).join(', '));}
