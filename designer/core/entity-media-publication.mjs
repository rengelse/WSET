/** Export-time entity media organizer. Operates on VERIFIED archive bytes only.
 * Do not touch any XML-fed property data, remote image URLs or private feed files.
 * Old paths remain for shared/unknown uses; single-owner images are relocated
 * only with a complete rewrite of their internal references and manifest hashes.
 */
import {createHash} from 'node:crypto';
const safeEntity=/^[a-z0-9][a-z0-9_-]{0,99}$/i;
const safeAsset=/^\/assets\/([a-zA-Z0-9_-]+\.(?:webp|png|jpe?g|avif))$/i;
const format=/\.(?:html|php|js|mjs|css|json|xml|svg|txt)$/i;
const furnitureRoute=/(?:^|\/)(?:mobler|møbler|furniture|muebles|mobilier|meubles|interior)[^/]*\//i;
const furnitureBase=site=>site?.sitePages?.find(page=>page.id==='furniture')?.slug||'mobler-interior';
const isFurnitureFile=(name,site)=>furnitureRoute.test(name)||name.split('/')[1]===furnitureBase(site);
const isFurnitureDetail=(name,site,slug)=>name.split('/')[1]===furnitureBase(site)&&name.split('/')[2]===slug;
const embeds=(content,source)=>content.includes('/'+source)||content.includes(source)||(source.startsWith('assets/images/')&&content.includes('/assets/'+source.split('/').at(-1)));
function usedOutsideFurniture(pub,source,site){
 // Do not retire a legacy URL if the template hardcodes it in a home page,
 // general CSS, shared JS or another content page (even when website.json
 // has no reference to it). Only entity-specific outputs are rewritten.
 for(const [name,bytes] of pub){
  if(!/\.(?:html|php|css|js|mjs)$/i.test(name))continue;
  if(isFurnitureFile(name,site))continue;
  if(embeds(bytes.toString('utf8'),source))return true;
 }
 return false;
}
const h=bytes=>createHash('sha256').update(bytes).digest('hex');
export function organizeEntityPublication({pub,manifest,site}){
 // Do not add public furniture assets when the furniture page is hidden or
 // missing in a real WSET project. This does not change demo/supplier status.
 if(Array.isArray(site?.sitePages)&&!site.sitePages.some(p=>p.id==='furniture'&&p.enabled!==false))
  return {changed:false,relocated:0,shared:0};
 const suppliers=new Set((site?.furnitureCatalog?.suppliers||[]).filter(s=>s.status==='active').map(s=>s.id));
 const owners=new Map(),data=site?.furnitureCatalog?.packages||[];
 for(const p of data){
  if(p.status!=='published'||!suppliers.has(p.supplierId)||!safeEntity.test(p.id))continue;
  const list=[...(p.media?.cover?[{src:p.media.cover,role:'images'}]:[]),...(p.media?.gallery||[]).map(src=>({src,role:'images'}))];
  for(const room of p.rooms||[])for(const product of room.items||[])if(product.image)list.push({src:product.image,role:`products/${safeEntity.test(room.id)?room.id:'room'}`});
  for(const entry of list){const name=safeAsset.exec(entry.src)?.[1];if(!name)continue;
   const source=pub.has('assets/images/'+name)?'assets/images/'+name:pub.has('assets/'+name)?'assets/'+name:null;
   if(!source)throw Error('Møbelpakke '+p.id+' mangler publisert bilde: '+entry.src);
   const current=owners.get(source)||new Map();
   if(!current.has(p.id))current.set(p.id,{roles:[entry.role],slug:p.slug,linkedProperties:(p.linkedProperties||[]).length>0});
   else if(!current.get(p.id).roles.includes(entry.role))current.get(p.id).roles.push(entry.role);
   owners.set(source,current);
  }
 }
 if(!owners.size)return {changed:false,relocated:0,shared:0};
 // An image also referenced outside the furniture catalogue must keep its old URL.
 const other=structuredClone(site);delete other.furnitureCatalog;delete other.media;
 const otherText=JSON.stringify(other),replacements=new Map(),entityRewrites=new Map(),multiOwnerRewrites=new Map();let shared=0,relocated=0;
 for(const [source,refs] of owners){
  const bytes=pub.get(source);if(!bytes)throw Error('Eksportbilde mangler: '+source);
  // The public PHP property configuration may embed furniture images inside base64.
  // Retain the old alias whenever a package is linked to a property; otherwise
  // a furniture-only relocation could break a PHP property detail thumbnail.
  const name=source.split('/').at(-1),globallyUsed=otherText.includes('/assets/'+name)||otherText.includes('/assets/images/'+name)||usedOutsideFurniture(pub,source,site)||[...refs.values()].some(ref=>ref.linkedProperties);
  for(const [id,meta] of refs)for(const role of meta.roles){
   const dest=`assets/furniture/${id}/${role}/${name}`;
   if(pub.has(dest)&&!pub.get(dest).equals(bytes))throw Error('Eksportkollisjon: '+dest);
   pub.set(dest,bytes);
  }
  if(refs.size===1){
   const [[id,meta]]=refs;const role=meta.roles.includes('images')?'images':meta.roles[0];
   const dest=`assets/furniture/${id}/${role}/${name}`;
   if(!globallyUsed){replacements.set(source,dest);relocated++;}
   else{entityRewrites.set(source,dest);shared++;}
  }else{
   // Shared images cannot be rewritten globally: the catalogue may show the
   // same photo for multiple packages. Rewrite each *detail* page to its own
   // package directory and retain the old alias for the listing and API JSON.
   multiOwnerRewrites.set(source,[...refs].map(([id,meta])=>({slug:meta.slug,dest:`assets/furniture/${id}/${meta.roles.includes('images')?'images':meta.roles[0]}/${name}`})));
   shared++;
  }
 }
 // Shared old URLs can still be used on the home page. Change references only
 // inside furniture-specific output pages; keep the public compatibility file.
 if(entityRewrites.size){
  for(const [path,bytes] of [...pub]){
   if(!isFurnitureFile(path,site)||!format.test(path))continue;
   let next=bytes.toString('utf8');
   for(const [source,dest] of entityRewrites){
    const filename=source.split('/').at(-1);
    next=next.replaceAll('/'+source,'/'+dest).replaceAll(source,dest);
    if(source.startsWith('assets/images/'))next=next.replaceAll('/assets/'+filename,'/'+dest);
   }
   if(next!==bytes.toString('utf8'))pub.set(path,Buffer.from(next));
  }
 }
 // For images used by multiple packages, each package detail page points
 // at its OWN image copy. The catalogue keeps the original shared URL.
 if(multiOwnerRewrites.size){
  for(const [path,bytes] of [...pub]){
   if(!isFurnitureFile(path,site)||!format.test(path))continue;
   let next=bytes.toString('utf8');
   for(const [source,targets] of multiOwnerRewrites){
    const dest=targets.find(target=>isFurnitureDetail(path,site,target.slug))?.dest;
    if(!dest)continue;
    const name=source.split('/').at(-1);
    next=next.replaceAll('/'+source,'/'+dest).replaceAll(source,dest);
    if(source.startsWith('assets/images/'))next=next.replaceAll('/assets/'+name,'/'+dest);
   }
   if(next!==bytes.toString('utf8'))pub.set(path,Buffer.from(next));
  }
 }
 if(replacements.size){
  for(const [path,bytes] of [...pub]){
   if(!format.test(path))continue;
   let content=bytes.toString('utf8'),next=content;
   for(const [source,dest] of replacements){
    const name=source.split('/').at(-1);
    // Both absolute and relative references occur in older CBPM exports.
    next=next.replaceAll('/'+source,'/'+dest).replaceAll(source,dest);
    if(source.startsWith('assets/images/'))next=next.replaceAll('/assets/'+name,'/'+dest);
   }
   if(next!==content)pub.set(path,Buffer.from(next));
  }
  // Verify no file still references a retired URL before deleting its alias.
  for(const [source] of replacements){
   const oldUrl='/'+source;
   for(const [path,bytes] of pub){if(!format.test(path))continue;
    if(bytes.toString('utf8').includes(oldUrl))throw Error('En gammel bildeadresse er fortsatt i bruk: '+source+' i '+path);
   }
   pub.delete(source);
  }
 }
 for(const [name,bytes] of pub)if(name!=='cbpm-publication-manifest.json'&&!name.endsWith('/'))manifest.files[name]=h(bytes);
 for(const name of Object.keys(manifest.files))if(!pub.has(name))delete manifest.files[name];
 if(pub.has('cbpm-publication-manifest.json'))pub.set('cbpm-publication-manifest.json',Buffer.from(JSON.stringify(manifest,null,2)+'\n'));
 return {changed:true,relocated,shared};
}
