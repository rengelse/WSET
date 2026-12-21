import test from 'node:test';import assert from 'node:assert/strict';
import {writeZip} from '../designer/core/project-archive.mjs';
import {parseFurnitureArchive} from '../designer/core/furniture-import-archive.mjs';
const feed={version:1,sourceId:'demo-source',suppliers:[{id:'supplier-a',name:'Demo'}],packages:[{id:'package-a',supplierId:'supplier-a',slug:'test',media:{cover:'images/living.jpg',gallery:[]}}]};
const pack=entries=>writeZip(entries.map(([name,data])=>({name,bytes:Buffer.isBuffer(data)?data:Buffer.from(data)})));
test('archive manifest includes an image and can be read without extraction',()=>{const zip=pack([['furniture.json',JSON.stringify(feed)],['images/living.jpg',Buffer.from([255,216,255,217])]]);const parsed=parseFurnitureArchive(zip);assert.equal(parsed.sourceId,'demo-source');assert.equal(parsed.feed.packages.length,1);assert.equal(parsed.images[0].name,'images/living.jpg');});
test('archive rejects undeclared images and unexpected files',()=>{assert.throws(()=>parseFurnitureArchive(pack([['furniture.json',JSON.stringify(feed)]])),/mangler/);assert.throws(()=>parseFurnitureArchive(pack([['furniture.json',JSON.stringify(feed)],['images/living.jpg','ok'],['evil.js','bad']])),/Ukjent fil/);});
test('archive rejects invalid source ID and unsafe paths',()=>{assert.throws(()=>parseFurnitureArchive(pack([['furniture.json',JSON.stringify({...feed,sourceId:'../bad'})]])),/kilde-ID/);assert.throws(()=>pack([['../evil.json','bad']]),/Ugyldig/);});
