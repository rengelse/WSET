import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm,readdir,symlink} from 'node:fs/promises';
import {join} from 'node:path';import {tmpdir} from 'node:os';
import {ensureEntityFolders,reconcileEntityMedia,entityRoot,entityMediaAssignments} from '../designer/core/entity-media-storage.mjs';
import {organizeEntityPublication} from '../designer/core/entity-media-publication.mjs';
import {readDraftImage} from './legacy-reference/property-draft-images.mjs';
import {createHash} from 'node:crypto';
const h=b=>createHash('sha256').update(b).digest('hex');
const uuid='wset-12345678-1234-1234-1234-1234567890ab';
const json=ob=>Buffer.from(JSON.stringify(ob));
test('v1.0.73 only owned manual properties/furniture get directories; source XML stays untouched',async()=>{
 const root=await mkdtemp(join(tmpdir(),'wset-entity-'));
 try{await mkdir(join(root,'project/property-draft-images'),{recursive:true});await mkdir(join(root,'public/assets'),{recursive:true});
 await writeFile(join(root,'project/property-draft-images/a1234567-1234-1234-1234-1234567890ab.webp'),Buffer.from('PRIVATE'));
 await writeFile(join(root,'public/assets/photo-0123456789ab.webp'),Buffer.from('IMAGE'));
 await writeFile(join(root,'project/property-feeds.xml'),Buffer.from('original XML stays unchanged'));
 const site={propertyDrafts:{items:[{id:uuid,data:{photos:[{file:'a1234567-1234-1234-1234-1234567890ab.webp',role:'photo'}]}}]},furnitureCatalog:{packages:[{id:'demo-one',media:{cover:'/assets/photo-0123456789ab.webp',gallery:[]},rooms:[]}]},media:{items:[]}};
 const first=await reconcileEntityMedia(root,site);assert.equal(first.entities,2);assert.equal(first.copied,2);
 assert.equal((await readDraftImage(root,'a1234567-1234-1234-1234-1234567890ab.webp',uuid)).toString(),'PRIVATE');
 assert.equal((await readFile(join(root,'project/media/furniture/demo-one/images/photo-0123456789ab.webp'))).toString(),'IMAGE');
 assert.equal((await readFile(join(root,'project/property-feeds.xml'))).toString(),'original XML stays unchanged');
 assert.equal((await reconcileEntityMedia(root,site)).copied,0);
 assert.equal((await readFile(join(root,'public/assets/photo-0123456789ab.webp'))).toString(),'IMAGE');
 const folders=await readdir(join(root,'project/media/properties',uuid));assert.ok(folders.includes('floorplans')&&folders.includes('videos'));
 assert.ok(entityMediaAssignments(site).get('/assets/photo-0123456789ab.webp').some(x=>x.id==='demo-one'));
 await assert.rejects(()=>ensureEntityFolders(root,'properties','new--remote-feed'));
 await assert.rejects(()=>ensureEntityFolders(root,'furniture','../unsafe'));
 }finally{await rm(root,{recursive:true,force:true});}
});
test('v1.0.73 publication relocates exclusively owned furniture files and rewrites all references',()=>{
 const photo=Buffer.from('contents'),html=Buffer.from('<img src="/assets/images/pic.webp">'),index=json({cover:'/assets/images/pic.webp'});
 const pub=new Map([['assets/images/pic.webp',photo],['assets/images/hero.webp',Buffer.from('hero')],['no/mobler-interior/index.html',html],['no/mobler-interior/catalogue.js',index],['cbpm-publication-manifest.json',json({files:{}})]]);
 const manifest={files:Object.fromEntries([...pub].filter(([k])=>k!=='cbpm-publication-manifest.json').map(([k,v])=>[k,h(v)]))};
 const site={furnitureCatalog:{suppliers:[{id:'s',status:'active'}],packages:[{id:'package-1',supplierId:'s',status:'published',media:{cover:'/assets/pic.webp'}}]}};
 const done=organizeEntityPublication({pub,manifest,site});assert.equal(done.relocated,1);assert.equal(pub.has('assets/images/pic.webp'),false);
 assert.equal(pub.get('assets/furniture/package-1/images/pic.webp').toString(),'contents');assert.match(pub.get('no/mobler-interior/index.html').toString(),/assets\/furniture\/package-1\/images\/pic.webp/);assert.match(pub.get('no/mobler-interior/catalogue.js').toString(),/assets\/furniture\/package-1\/images\/pic.webp/);
 for(const [name,bytes] of pub)if(name!=='cbpm-publication-manifest.json')assert.equal(manifest.files[name],h(bytes));assert.equal(manifest.files['assets/images/pic.webp'],undefined);
});
test('v1.0.73 shared assets retain compatibility aliases; drafts excluded from publication',()=>{
 const pub=new Map([['assets/images/p.webp',Buffer.from('same')],['index.html',Buffer.from('<img src="/assets/images/p.webp">')]]);
 const site={propertyDrafts:{items:[{id:uuid,data:{photos:[{file:'secret.webp'}]}}]},furnitureCatalog:{suppliers:[{id:'s',status:'active'}],packages:[{id:'p1',supplierId:'s',status:'published',media:{cover:'/assets/p.webp'}},{id:'p2',supplierId:'s',status:'published',media:{cover:'/assets/p.webp'}},{id:'draft',supplierId:'s',status:'draft',media:{cover:'/assets/missing.webp'}}]}};
 const manifest={files:{}};const result=organizeEntityPublication({pub,manifest,site});assert.equal(result.shared,1);
 assert.equal(pub.has('assets/images/p.webp'),true);assert.ok(pub.has('assets/furniture/p1/images/p.webp'));assert.ok(pub.has('assets/furniture/p2/images/p.webp'));assert.equal([...pub.keys()].some(k=>k.includes('properties')||k.includes('secret')),false);
});

test('v1.0.73 photo role change remains readable and copies into new floorplan folder',async()=>{
 const root=await mkdtemp(join(tmpdir(),'wset-entity-role-'));const photo='a1234567-1234-1234-1234-1234567890ab.webp';
 try{
  const dir=join(root,'project/media/properties',uuid,'images');await mkdir(dir,{recursive:true});await writeFile(join(dir,photo),Buffer.from('PHOTO'));
  const site={propertyDrafts:{items:[{id:uuid,data:{photos:[{file:photo,role:'floorplan'}]}}]}};
  assert.equal((await readDraftImage(root,photo,uuid,'floorplan')).toString(),'PHOTO');
  assert.equal((await reconcileEntityMedia(root,site)).copied,1);
  assert.equal((await readFile(join(root,'project/media/properties',uuid,'floorplans',photo))).toString(),'PHOTO');
 }finally{await rm(root,{recursive:true,force:true});}
});
test('v1.0.73 preserves old image URL when a furniture image also appears on the home page',()=>{
 const photo=Buffer.from('same');const pub=new Map([['assets/images/pic.webp',photo],['index.html',Buffer.from('<img src="/assets/images/pic.webp">')],['no/mobler-interior/index.html',Buffer.from('<img src="/assets/images/pic.webp">')]]);
 const manifest={files:{}};
 const site={furnitureCatalog:{suppliers:[{id:'s',status:'active'}],packages:[{id:'p1',supplierId:'s',status:'published',media:{cover:'/assets/pic.webp'}}]}};
 const done=organizeEntityPublication({pub,manifest,site});assert.equal(done.shared,1);assert.equal(done.relocated,0);
 assert.equal(pub.has('assets/images/pic.webp'),true);assert.ok(pub.has('assets/furniture/p1/images/pic.webp'));
 assert.match(pub.get('index.html').toString(),/assets\/images\/pic.webp/);assert.match(pub.get('no/mobler-interior/index.html').toString(),/assets\/furniture\/p1\/images\/pic.webp/);
});

test('v1.0.73 exports reused cover/product image into both entity subfolders',()=>{
 const image=Buffer.from('reused');const pub=new Map([['assets/images/pic.webp',image],['no/mobler-interior/index.html',Buffer.from('content')]]);
 const manifest={files:{}};
 const site={furnitureCatalog:{suppliers:[{id:'supplier',status:'active'}],packages:[{id:'one',supplierId:'supplier',status:'published',media:{cover:'/assets/pic.webp'},rooms:[{id:'living',items:[{image:'/assets/pic.webp'}]}]}]}};
 organizeEntityPublication({pub,manifest,site});
 assert.deepEqual(pub.get('assets/furniture/one/images/pic.webp'),image);
 assert.deepEqual(pub.get('assets/furniture/one/products/living/pic.webp'),image);
});

test('v1.0.73 does not publish assets of a disabled furniture catalogue page',()=>{
 const image=Buffer.from('image');const pub=new Map([['assets/images/unused.webp',image]]);
 const site={sitePages:[{id:'furniture',enabled:false}],furnitureCatalog:{suppliers:[{id:'supplier',status:'active'}],packages:[{id:'one',supplierId:'supplier',status:'published',media:{cover:'/assets/unused.webp'}}]}};
 const result=organizeEntityPublication({pub,manifest:{files:{}},site});
 assert.equal(result.changed,false);assert.equal(pub.size,1);
});
