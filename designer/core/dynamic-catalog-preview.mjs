/** Native furniture route resolution; no host-owned presentation. */
import {furnitureEnabled,publishedFurniture,furniturePageConfig} from '../engines/cbpm-astro-v1/lib/furniture-preview.mjs';

const localePath=/^[a-z]{2,3}(?:-[a-zA-Z0-9]{2,8})*$/;
const packageSlug=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const cataloguePageVisible=(site)=>furnitureEnabled(site);
export const isCataloguePage=(page)=>page==='furniture';
export function catalogueDetailRoute(site,pathname){
 const page=furniturePageConfig(site);
 if(!page||page.enabled===false||!page.slug||!/^[a-z][a-z0-9-]*$/.test(page.slug))return null;
 // Exact path/segment matching prevents shadowing unrelated website routes.
 const segments=pathname.split('/').filter(Boolean);
 if(segments.length!==3||!localePath.test(segments[0])||segments[1]!==page.slug||!packageSlug.test(segments[2]))return null;
 const [locale,,slug]=segments;
 if(!site.languages?.some(l=>l.code===locale&&l.enabled!==false))return null;
 const item=publishedFurniture(site).find(p=>p.slug===slug);
 return item?{locale,page:'furniture-'+slug,slug,item}:null;
}
