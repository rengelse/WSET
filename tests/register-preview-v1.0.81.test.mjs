import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {startDesignerPreview} from '../designer/core/preview-server.mjs';
import {initialRegisterSite} from '../designer/core/content-register.mjs';

test('Standalone native register refuses historical draft images and has no website without template',async()=>{
 const root=await mkdtemp(join(tmpdir(),'wset-v81-preview-'));
 const photo='12345678-1234-4234-8234-123456789abc.webp';
 const site=initialRegisterSite();
 site.propertyDrafts={items:[]};site.propertyDrafts.items.push({id:'wset-12345678-1234-4234-8234-123456789abc',data:{photos:[{file:photo,role:'photo'}]}});
 let preview;
 try{
  await mkdir(join(root,'project','property-draft-images'),{recursive:true});
  await writeFile(join(root,'project','property-draft-images',photo),Buffer.from('fixture-image'));
  preview=await startDesignerPreview({getSite:()=>site,getRoot:()=>root,getTemplate:()=>null});
  const ok=await fetch(preview.url+'/__wset-draft-image/'+'12345678-abcd-1234-abcd-123456789abc'+'/'+photo);
  assert.equal(ok.status,404);assert.notEqual(await ok.text(),'fixture-image');
  const wrong=await fetch(preview.url+'/__wset-draft-image/bad-token/'+photo);
  assert.equal(wrong.status,404);
  const rootPage=await fetch(preview.url+'/no/',{redirect:'manual'});
  assert.equal(rootPage.status,404);
  const map=await fetch(preview.url+'/__wset-draft-map');
  assert.equal(map.status,200);
  assert.match(await map.text(),/id="map"/);
 }finally{await preview?.close();await rm(root,{recursive:true,force:true});}
});
