import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const app=await readFile(new URL('../designer/ui/app.js',import.meta.url),'utf8');
const model=vm.runInNewContext('('+app.slice(app.indexOf('function pageTreeModel('),app.indexOf(' function renderPagesTree(){')).trim()+')');
const page=(id,parent,sections=[])=>({id,editorParentId:parent,sections});
const card=(id,target)=>({id,type:'imageText',target});
test('Link identity, not localized title or slug, pairs a card with an explicit direct child',()=>{
 const list=[page('directory',null,[card('card-a','a'),card('card-b','b')]),page('a','directory'),page('b','directory')];
 const original=JSON.stringify(list),m=model(list,[]);assert.equal(m.nodes.get('directory').pairs.get('page:a').id,'card-a');assert.equal(m.nodes.get('directory').pairs.get('page:b').id,'card-b');assert.equal(JSON.stringify(list),original);
});
test('Duplicate target, unrelated page, and missing target remain unpaired and retain their original nodes',()=>{
 const m=model([page('root',null,[card('one','a'),card('two','a'),card('other','b'),card('missing','z')]),page('a','root'),page('b',null),page('c','root')],[]);assert.equal(m.nodes.get('root').pairs.size,0);assert.equal(m.nodes.get('root').children.length,2);assert.equal(m.nodes.size,4);
});
test('Nested pairs preserve direct relationships without reparenting',()=>{
 const m=model([page('root',null,[card('one','a')]),page('a','root',[card('two','b')]),page('b','a')],[]);assert.equal(m.nodes.get('root').pairs.get('page:a').id,'one');assert.equal(m.nodes.get('a').pairs.get('page:b').id,'two');assert.equal(m.nodes.get('b').parent.page.id,'a');
});
test('Actual MAL-12 links pair all 15 area cards with unique direct children',{skip:!process.env.WSET_MAL12_ROOT},async()=>{
 const site=JSON.parse(await readFile(process.env.WSET_MAL12_ROOT+'/project/website.json','utf8'));const m=model(site.sitePages,site.editorPageGroups);const root=m.nodes.get('areas');assert.equal(root.pairs.size,15);for(const child of root.children)assert.equal(root.pairs.get(child.key).target,child.page.id);
});
