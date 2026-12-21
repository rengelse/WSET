import {enabledPropertyModules,propertyPageEnabled,propertyCategoryId} from '../engines/cbpm-astro-v1/lib/property-modules.mjs';
import {propertyTextSelection} from '../engines/cbpm-astro-v1/lib/property-model.mjs';
const safeImage=v=>typeof v==='string'&&(/^https:\/\/[a-z0-9.-]+\//i.test(v)||/^\/__wset-property-image\/[a-zA-Z0-9_/-]+\.(?:jpe?g|png|webp|avif)$/i.test(v))?v:null;
/** Project-local, read-only equivalent of the public homepage projection. */
export function homepagePreview(site,listings,params){
 const locale=params.get('locale');if(!site.languages.some(l=>l.code===locale&&l.enabled!==false)||!propertyPageEnabled(site))return null;
 const featured=params.get('featured')==='1',developmentView=params.get('catalogue')==='developments';
 const active=new Set(enabledPropertyModules(site).map(m=>m.id)),areas=new Map();const rows=[];
 if(developmentView&&!active.has('developments'))return null;
 for(const item of listings||[]){if(developmentView&&propertyCategoryId(item)!=='developments')continue;if(item.publication_status!=='published'||item.offer_type!=='sale'||item.marking?.visible===false||item.publication_restricted||!active.has(propertyCategoryId(item)))continue;
  if(featured&&(item.marking?.status==='sold'||item.marking?.visible===false))continue;
  const id=String(item.id);if(!/^\d{1,16}$/.test(id))continue;const city=String(item.city||'').trim();if(city)areas.set(city,(areas.get(city)||0)+1);
  const d=propertyTextSelection(item.descriptions,locale,site.defaultLanguage);
  const rawType=String(item.property_type||''),typeKey='ui.property.provider.type.'+rawType.trim().toLowerCase().replace(/\s+/g,'-'),typeValue=site.i18n?.ui?.[locale]?.[typeKey]??site.i18n?.ui?.[site.defaultLanguage]?.[typeKey],type=typeof typeValue==='string'&&typeValue.trim()?typeValue:rawType;
  const coordinates=typeof item.longitude==='number'&&typeof item.latitude==='number'&&Number.isFinite(item.longitude)&&Number.isFinite(item.latitude)&&Math.abs(item.longitude)<=180&&Math.abs(item.latitude)<=90&&(item.longitude!==0||item.latitude!==0)?[item.longitude,item.latitude]:null;
  const image=(item.images||[]).filter(x=>x.kind==='photo'&&x.license_status==='approved').map(x=>safeImage(x.local_path)||safeImage(x.source_url)).find(Boolean)||null;
  rows.push({type:String(item.property_type||''),beds:item.beds??null,baths:item.baths??null,area:item.built_area??null,newBuild:propertyCategoryId(item)==='developments',searchText:[item.reference,item.property_type,item.city,item.province,d?.title,d?.description,...(item.features||[])].join(' '),recommended:featured&&!!item.marking?.badges?.includes('recommended'),id,reference:String(item.reference||''),title:String(d.title||[type,city].filter(Boolean).join(' · ')||item.reference||''),city,price:Number(item.price)||0,currency:String(item.currency||'EUR'),image,detail:`/${locale}/eiendommer/bolig.php?id=${id}`,coordinates,updated:String(item.updated_at||'')});
 }
 const count=rows.length,areaRows=[...areas].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).map(([city,count])=>({city,count}));
 const city=params.get('city')||'',max=params.get('max')||'',refs=(params.get('refs')||'').slice(0,600).split(',').map(x=>x.trim()).filter(Boolean);
 const cities=[...areas.keys()].sort((a,b)=>a.localeCompare(b)),types=[...new Set(rows.map(r=>r.type).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
 if(developmentView){const type=params.get('type')||'',beds=params.get('beds')||'',q=(params.get('q')||'').slice(0,240).trim().toLowerCase(),sort=params.get('sort');const filtered=rows.filter(r=>(!city||r.city===city)&&(!type||r.type===type)&&(!max||!Number.isFinite(Number(max))||Number(max)<0||(r.price>0&&r.price<=Number(max)))&&(!/^\d+$/.test(beds)||(r.beds!==null&&r.beds>=Number(beds)))&&(!q||q.split(/\s+/).every(word=>r.searchText.toLowerCase().includes(word))));filtered.sort((a,b)=>(sort==='price_asc'?a.price-b.price:sort==='price_desc'?b.price-a.price:b.updated.localeCompare(a.updated))||a.id.localeCompare(b.id));const requested=params.get('offset')||'0',offset=Math.min(/^\d+$/.test(requested)?Number(requested):0,Math.max(0,Math.floor((filtered.length-1)/12)*12));return {count:filtered.length,offset,cities,types,items:filtered.slice(offset,offset+12).map(({updated,recommended,searchText,...row})=>row),preview:true};}
 const filtered=rows.filter(r=>(!city||r.city===city)&&(!/^\d{1,9}$/.test(max)||Number(max)<=0||(r.currency==='EUR'&&r.price>0&&r.price<=Number(max)))&&(featured||!refs.length||refs.includes(r.reference)));
 filtered.sort((a,b)=>featured?Number(b.recommended)-Number(a.recommended)||(refs.includes(a.reference)?refs.indexOf(a.reference):Infinity)-(refs.includes(b.reference)?refs.indexOf(b.reference):Infinity)||b.updated.localeCompare(a.updated)||a.id.localeCompare(b.id):refs.length?refs.indexOf(a.reference)-refs.indexOf(b.reference):b.updated.localeCompare(a.updated)||a.id.localeCompare(b.id));
 return {count,areaCount:areas.size,areas:areaRows.slice(0,8),cities,types,matchingCount:filtered.length,items:filtered.slice(0,12).map(({updated,recommended,searchText,...row})=>featured?{...row,recommended}:row),preview:true};
}
/** Adapt only the known catalogue guards, never the editor/assistant guards.
 * Public template files remain byte-for-byte untouched. */
export function enableHomepagePreviewScript(source){return source.replaceAll("if(editor||!/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(locale))continue;","if(!/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(locale))continue;").replace("if(!blocks.length||document.getElementById('cbpm-editor-map'))return;","if(!blocks.length)return;").replaceAll('\\/api\\/property\\/image\\.php\\?file=', '\\/__wset-property-image\\/|\\/api\\/property\\/image\\.php\\?file=');}
