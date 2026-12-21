import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
const ui=await readFile(new URL('../designer/ui/server-workspace.js',import.meta.url),'utf8');
const helper=ui.match(/ const preparedEntries=\(files,path=''\)=>\{[\s\S]*?\n \};/);
assert.ok(helper,'Virtual folder helper must exist');
const preparedEntries=runInNewContext(`(()=>{${helper[0]};return preparedEntries;})()`);
const source=[
 {name:'images/package-79ad5e07/hero.jpg',size:117900},
 {name:'images/package-79ad5e07/detail.jpg',size:94100},
 {name:'fragments/nl/packages/demo-terrace-and-sun.html',size:620},
 {name:'fragments/no/packages/demo-terrace-and-sun.html',size:720},
 {name:'wset-furniture-catalog.json',size:2048}
];
test('prepared FTP inventory presents directories rather than raw paths',()=>{
 const root=Array.from(preparedEntries(source));
 assert.deepEqual(root.map(r=>[r.name,r.type]),[
  ['fragments','directory'],['images','directory'],['wset-furniture-catalog.json','file']]);
 assert.deepEqual(Array.from(preparedEntries(source,'fragments')).map(r=>r.name),['nl','no']);
 assert.deepEqual(Array.from(preparedEntries(source,'fragments/nl')).map(r=>r.name),['packages']);
 const leaf=Array.from(preparedEntries(source,'fragments/nl/packages'));
 assert.deepEqual(leaf.map(r=>r.name),['demo-terrace-and-sun.html']);
 assert.equal(leaf[0].size,620);
 assert.deepEqual(Array.from(preparedEntries(source,'images/package-79ad5e07')).map(r=>r.name),['detail.jpg','hero.jpg']);
 assert.equal(source[0].name,'images/package-79ad5e07/hero.jpg','source paths must remain unchanged');
});
test('prepared inventory ignores unsafe relative segments instead of exposing traversal',()=>{
 const names=Array.from(preparedEntries([...source,{name:'../outside.txt',size:1},{name:'/root/key',size:1},{name:'files/./bad.txt',size:1}])).map(x=>x.name);
 assert.deepEqual(names,['fragments','images','wset-furniture-catalog.json']);
});
test('prepared folder browsing works in both panels without enabling manual transfer',()=>{
 assert.match(ui,/data-prepared-entry/);
 assert.match(ui,/preparedNavigation\(m\.prepared,side\)/);
 assert.match(ui,/preparedParent\(nav\.path\)/);
 assert.match(ui,/\['back','forward','parent','refresh'\]\.includes\(act\)/);
 assert.match(ui,/if\(entry\?\.type==='directory'\)navigatePrepared/);
 assert.match(ui,/api\.serverList\('remote',target\)/);
 assert.match(ui,/await api\.publicationStart\(\{kind:v\.kind/);
 assert.match(ui,/b\.disabled=!!m\.prepared\|\|busy\(\)/);
 assert.doesNotMatch(ui,/serverTransfer\(\{direction:'upload',.*prepared/);
});
