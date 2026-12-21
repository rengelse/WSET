import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const path=x=>fileURLToPath(new URL(x,import.meta.url));
const runtime=path('../designer/runtime/property-service/'),verify=path('mediaelx-v332-verify.php');
const fixture=path('fixtures/mediaelx-v1-sample.xml'),trees=path('fixtures/mediaelx-v1-sample-trees.json');
const php=spawnSync('php',['-v']).status===0;
const xmlreader=php&&spawnSync('php',['-r','exit(class_exists("XMLReader")?0:1);']).status===0;
const sha=b=>createHash('sha256').update(b).digest('hex');
test('actual MediaELX fixture: real PHP normalizer, canonical model, public projection, security and recovery boundaries',{skip:!php},()=>{
 const manifest=JSON.parse(readFileSync(trees+'.manifest.json','utf8'));assert.equal(sha(readFileSync(fixture)),manifest.xmlSha256);assert.equal(sha(readFileSync(trees)),manifest.treesSha256);
 const r=spawnSync('php',[verify,runtime,trees,'--trees'],{encoding:'utf8'});assert.equal(r.status,0,r.stdout+r.stderr);assert.equal(r.stdout.split('\n').filter(x=>x.startsWith('PASS:')).length,23);
});
test('actual original XML through PHP XMLReader and full MediaELX adapter',{skip:!xmlreader},()=>{
 const r=spawnSync('php',[verify,runtime,fixture],{encoding:'utf8'});assert.equal(r.status,0,r.stdout+r.stderr);assert.match(r.stdout,/PASS: real XMLReader feed detection and count/);
});
