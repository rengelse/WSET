/** WSET owns packaging and private data transport; the template owns furniture presentation.
 * This is the last website-content transform before Website Security protects
 * the complete site, including PHP listings and dynamically rendered details.
 */
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {installFurniturePublicRuntime} from './furniture-private-publication.mjs';
import {preparePrivateImportArchive,preparePublicImportRuntime,stripFurnitureWebsiteData} from './import-storage-runtime.mjs';
import {publishedFurniture} from '../engines/cbpm-astro-v1/lib/furniture-preview.mjs';
import {writeZip} from './project-archive.mjs';

const sha=b=>createHash('sha256').update(b).digest('hex');
const PUBLIC_MANIFEST='cbpm-publication-manifest.json';
const archive= (files,privateFiles=false)=>writeZip([...files].map(([name,bytes])=>({name,bytes})),{privateFiles});

export function finalizeFurnitureWebsite({archive:publicArchive,privateArchive,manifest,site,zipFiles,propertyRuntime=null}){
 const pub=preparePublicImportRuntime(zipFiles(publicArchive),{propertyRuntime});
 const priv=stripFurnitureWebsiteData(preparePrivateImportArchive(zipFiles(privateArchive)));
 const embedded=pub.get(PUBLIC_MANIFEST);
 if(!embedded)throw Error('Møbelvisning må ferdigstilles før Website Security flytter publiseringsmanifestet.');
 let before;try{before=JSON.parse(embedded.toString('utf8'));}catch{throw Error('Møbelvisning: publiseringsmanifest er ugyldig.');}
 if(!isDeepStrictEqual(before,manifest))throw Error('Møbelvisning: publiseringsmanifestet avviker før siste publiseringssteg.');

 const installed=installFurniturePublicRuntime(pub,site);
 // The website release contains only the PHP presentation shell. Shared site
 // assets remain; independently published package images and drafts do not.
 for(const name of [...pub.keys()])if(name.startsWith('assets/furniture/'))pub.delete(name);
 const names=new Set();
 for(const item of publishedFurniture(site))for(const src of [item.media?.cover,...(item.media?.gallery||[]),...(item.rooms||[]).flatMap(r=>(r.items||[]).map(x=>x.image))]){
  const match=/^\/assets\/([a-zA-Z0-9_-]+\.(?:webp|png|jpe?g|avif|svg))$/i.exec(src||'');if(match)names.add(match[1]);
 }
 for(const name of names){
  for(const asset of ['assets/images/'+name,'assets/'+name]){
   if(!pub.has(asset))continue;
   const linked=site.furnitureCatalog?.packages?.some(p=>p.status==='published'&&p.linkedProperties?.length&&[p.media?.cover,...(p.media?.gallery||[]),...(p.rooms||[]).flatMap(r=>(r.items||[]).map(x=>x.image))].includes('/assets/'+name));
   if(linked)continue;
   const other=structuredClone(site);delete other.furnitureCatalog;delete other.media;
   if(JSON.stringify(other).includes('/assets/'+name))continue;
   if([...pub].some(([file,bytes])=>file!==asset&&/\.(?:html|php|js|mjs|css|json|xml)$/i.test(file)&&bytes.toString('utf8').includes('/'+asset)))continue;
   pub.delete(asset);
  }
 }
 for(const [name,bytes] of pub)if(name!==PUBLIC_MANIFEST&&!name.endsWith('/'))manifest.files[name]=sha(bytes);
 for(const name of Object.keys(manifest.files))if(!pub.has(name))delete manifest.files[name];
 pub.set(PUBLIC_MANIFEST,Buffer.from(JSON.stringify(manifest,null,2)+'\n'));
 return {archive:archive(pub),privateArchive:archive(priv,true),routes:installed.routes};
}
