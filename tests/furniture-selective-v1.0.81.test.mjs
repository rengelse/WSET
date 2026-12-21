import {nativeTest,nativeRoot,trustedExecutor} from './helpers/native-test-renderer.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,writeFile,mkdir,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {buildFurniturePrivateFiles} from '../designer/core/furniture-private-publication.mjs';
import {mergeFurniturePublication} from '../designer/core/publication-transaction.mjs';
import {furniturePlan} from '../designer/core/server-publication.mjs';
const supplier={id:'supplier-v81',name:'Test',status:'active'};
const pkg=(id,slug)=>({id,slug,supplierId:supplier.id,status:'published',title:{no:slug},summary:{no:'Test'},category:'complete',price:{kind:'request',currency:'EUR'},media:{cover:'/assets/test.webp'},rooms:[]});
const site={defaultLanguage:'no',languages:[{code:'no',enabled:true}],sitePages:[{id:'furniture',slug:'mobler-interior',enabled:true}],furnitureCatalog:{version:1,suppliers:[supplier],packages:[pkg('package-a','a'),pkg('package-b','b')]}};
function planFrom(files){return furniturePlan({result:{entries:[...files].map(([name,bytes])=>({name,bytes})),count:1},accountRoot:'/customer',webRoot:'www'});}
function mockServer(index,withFolder=true,legacy=false){const root='/customer/storage/imports/'+(legacy?'Furniture':'Interior/Furniture');let content=index?Buffer.from(JSON.stringify(index)):null;const files=new Map(content?[[root+'/wset-furniture-catalog.json',content]]:[]);const dirs=new Set(['/','/customer','/customer/storage','/customer/storage/imports',...(legacy?[]:['/customer/storage/imports/Interior']),...(withFolder?[root]:[])]);
 return {setIndex(x){content=Buffer.from(JSON.stringify(x));files.set(root+'/wset-furniture-catalog.json',content)},lstat:async path=>files.has(path)?{type:'file',size:files.get(path).length}:dirs.has(path)?{type:'directory'}:null,list:async dir=>{if(!dirs.has(dir))throw Error('Missing dir');return [...files].filter(([name])=>name.startsWith(dir+'/')).map(([name,bytes])=>({name:name.split('/').at(-1),size:bytes.length,type:'file'}))},download:async(src,dest)=>{await writeFile(dest,files.get(src));}};
}
test('Furniture selection produces only selected independent package directory and image set',nativeTest(async()=>{
 const result=await buildFurniturePrivateFiles(site,async()=>Buffer.from('img'),{selectedIds:['package-b']});
 const names=[...result.files.keys()];
 assert.ok(names.includes('storage/imports/Interior/Furniture/packages/package-b/package.json'));
 assert.ok(!names.some(n=>n.includes('/package-a/')));
 assert.deepEqual(JSON.parse(result.files.get('storage/imports/Interior/Furniture/wset-furniture-catalog.json')).packages.map(p=>p.id),['package-b']);
 await assert.rejects(buildFurniturePrivateFiles(site,async()=>Buffer.from('img'),{selectedIds:['unknown']}),/mangler|publiserte/);
}));
test('Merging selective upload retains unselected server packages and prevents slug conflict',nativeTest(async()=>{
 const selected=await buildFurniturePrivateFiles(site,async()=>Buffer.from('img'),{selectedIds:['package-b']});
 const plan=planFrom(selected.files),dir=await mkdtemp(join(tmpdir(),'wset-v81-merge-'));
 const preserved={id:'package-a',slug:'a',file:'packages/package-a/package.json'};
 const remote=mockServer({format:'wset-furniture-catalog-v2',version:2,packages:[preserved],suppliers:[supplier]});
 try{await mergeFurniturePublication(remote,plan,dir);const index=JSON.parse(plan.rows.find(x=>x.dest.endsWith('wset-furniture-catalog.json')).bytes);
  assert.deepEqual(index.packages.map(x=>x.id),['package-a','package-b']);
  assert.deepEqual(index.packages.find(x=>x.id==='package-a'),preserved);
  assert.equal(index.packages.find(x=>x.id==='package-b').file,'packages/package-b/package.json');
  assert.match(plan.rows.find(x=>x.dest.endsWith('wset-furniture-catalog.json')).expectedHash,/^[a-f0-9]{64}$/);
  remote.setIndex({format:'wset-furniture-catalog-v2',version:2,packages:[{id:'different-id',slug:'b',file:'packages/different-id/package.json'}],suppliers:[supplier]});
  await assert.rejects(mergeFurniturePublication(remote,planFrom(selected.files),dir),/samme nettadresse/);
 }finally{await rm(dir,{recursive:true,force:true});}
}));
test('First-time Furniture transfer is prepared when target folder does not yet exist',nativeTest(async()=>{
 const selected=await buildFurniturePrivateFiles(site,async()=>Buffer.from('img'),{selectedIds:['package-b']});
 const plan=planFrom(selected.files),dir=await mkdtemp(join(tmpdir(),'wset-v81-new-'));
 try{await mergeFurniturePublication(mockServer(null,false),plan,dir);assert.equal(plan.rows.find(x=>x.dest.endsWith('wset-furniture-catalog.json')).expectedHash,null);}
 finally{await rm(dir,{recursive:true,force:true});}
}));

test('v1.0.84 new Interior namespace does not import obsolete Furniture catalogues',nativeTest(async()=>{
 const selected=await buildFurniturePrivateFiles(site,async()=>Buffer.from('img'),{selectedIds:['package-b']});
 const plan=planFrom(selected.files),dir=await mkdtemp(join(tmpdir(),'wset-v83-legacy-'));
 const remote=mockServer({format:'wset-furniture-catalog-v1',packages:[pkg('package-a','a')],suppliers:[supplier]},true,true);
 try{await mergeFurniturePublication(remote,plan,dir);const index=JSON.parse(plan.rows.find(x=>x.dest.endsWith('wset-furniture-catalog.json')).bytes);
 assert.deepEqual(index.packages.map(x=>x.id),['package-b']);
 assert.equal(plan.rows.find(x=>x.dest.endsWith('wset-furniture-catalog.json')).expectedHash,null);
 }finally{await rm(dir,{recursive:true,force:true});}
}));
