import {readSafeProjectFile} from './safe-project-path.mjs';

// Shared project/gallery browser asset contract. Never execute imported JS in Node.
const assets = new Map([
 ['furniture-packages.css', {ext:'.css',mime:'text/css; charset=utf-8'}],
 ['furniture-packages.js', {ext:'.js',mime:'text/javascript; charset=utf-8'}]
]);
export const isCataloguePreviewAsset = name => assets.has(name);
export async function readCataloguePreviewAsset(root,site,name){
 const asset=assets.get(name);
 if(!asset||!site?.sitePages?.some(p=>p.id==='furniture'&&p.enabled!==false))return null;
 const bytes=await readSafeProjectFile(root,'public/'+name,{maxBytes:2*1024*1024});
 return {bytes,mime:asset.mime};
}
