/** Catalogue data selection only. Native templates own all furniture markup. */
const safeImage=s=>typeof s==='string'&&/^\/assets\/[a-zA-Z0-9_-]+\.(?:webp|png|jpe?g|avif|svg)$/.test(s)?s:'';
const safeSlug=s=>typeof s==='string'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s);
export function publishedFurniture(site){
 const data=site?.furnitureCatalog;
 if(data?.version!==1||!Array.isArray(data.suppliers)||!Array.isArray(data.packages))return [];
 const suppliers=new Map(data.suppliers.filter(x=>x?.status==='active'&&typeof x.id==='string').map(x=>[x.id,x.name||'']));
 return data.packages.filter(p=>p?.status==='published'&&suppliers.has(p.supplierId)&&safeSlug(p.slug)&&safeImage(p.media?.cover)&&p.price?.currency==='EUR'&&['fixed','from','request'].includes(p.price?.kind))
  .sort((a,b)=>(a.sortOrder||0)-(b.sortOrder||0)||a.slug.localeCompare(b.slug))
  .map(p=>({...p,supplierName:suppliers.get(p.supplierId)}));
}
export const furniturePageConfig=(site)=>site?.sitePages?.find(x=>x.id==='furniture');
export const furnitureEnabled=(site)=>furniturePageConfig(site)?.enabled!==false&&!!furniturePageConfig(site);
