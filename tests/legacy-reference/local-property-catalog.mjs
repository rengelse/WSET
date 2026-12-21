import {developmentProjection,developmentGroups,propertyKey} from './property-developments.mjs';
import {createHash} from 'node:crypto';
import {markingFor} from './property-markings.mjs';
/** Read-only project catalogue composed from the exact XML feed files included in export.
 * No database, network calls, server-side status claims or duplicate source IDs. */
import {readSafeProjectFile,safeProjectPath} from '../../designer/core/safe-project-path.mjs';
import {listLocalFeeds} from './local-property-feeds.mjs';
import {parsePropertyFeed,MAX_PROPERTY_XML_BYTES} from '../../designer/core/property-xml.mjs';
import {isLocalPropertyImagePath,localPropertyImagePreviewUrl} from '../../designer/engines/cbpm-astro-v1/lib/property-image-path.mjs';
// Cache parsing only, not file reads, visibility or publication decisions.
// Exact content and source identity are required; memory is deliberately bounded.
export function createFeedParseCache({maxEntries=8,maxBytes=8*1024*1024,maxRows=10000,parse=(xml,opts)=>parsePropertyFeed(xml,opts).rows}={}){
 const cache=new Map();let retained=0;
 return {read(bytes,sourceCode,scope=''){
  const key=scope+'\0'+sourceCode+'\0'+createHash('sha256').update(bytes).digest('hex');
  const hit=cache.get(key);if(hit){cache.delete(key);cache.set(key,hit);return structuredClone(hit.rows);}
  const rows=parse(bytes.toString('utf8'),{sourceCode});
  if(bytes.length<=maxBytes&&rows.length<=maxRows&&maxEntries>0){
   const cost=bytes.length+Buffer.byteLength(JSON.stringify(rows));
   if(cost<=maxBytes){while(cache.size&&(cache.size>=maxEntries||retained+cost>maxBytes)){const k=cache.keys().next().value;retained-=cache.get(k).cost;cache.delete(k);}cache.set(key,{rows:structuredClone(rows),cost});retained+=cost;}
  }
  return rows;
 },clear(){cache.clear();retained=0;}};
}
const feedCache=createFeedParseCache();
export async function localPropertyCatalog(root,{query='',category='all',type='',city='',page=1,pageSize=50,site,status='',identity=null,developmentView=null,ownImportsOnly=false,ignoreLegacyNew=false}={}){
 const inventory=await listLocalFeeds(root),records=[],errors=inventory.errors.filter(e=>!ignoreLegacyNew||!/^New\/(?!url-[a-f0-9]{24}\.xml:)/i.test(e));
 const availableImages=new Set((inventory.images||[]).map(row=>row.path));
 for(const feed of inventory.files){
  if(ignoreLegacyNew&&feed.category==='New'&&feed.filename!=='wset-egne-boliger.xml'&&!/^url-[a-f0-9]{24}\.xml$/i.test(feed.filename))continue;
  if(ownImportsOnly&&(feed.category!=='Existing'||feed.filename==='wset-egne-boliger.xml'||/^url-[a-f0-9]{24}\.xml$/i.test(feed.filename)))continue;
  try{
   const sourceCode=(feed.category==='New'?'new':'existing')+'--'+feed.filename.toLowerCase().replace(/\.xml$/,'');
   const data=(await readSafeProjectFile(root,`project/property-feeds/${feed.category}/${feed.filename}`,{maxBytes:MAX_PROPERTY_XML_BYTES}));
   for(const item of feedCache.read(data,sourceCode,root)){
    if(item.listing.saleOrRent!=='sale')continue;
    if(feed.category==='Existing'||feed.filename==='wset-egne-boliger.xml')for(const image of item.images||[]){
     if(isLocalPropertyImagePath(image.url)&&!availableImages.has(image.url))errors.push(`${feed.filename}: mangler bilde ${image.url} i Existing/images/`);
    }
    const marking=markingFor(site,sourceCode,item.identity.externalId);
    records.push({...item,marking:item.listing.saleOrRent==='sale'&&!item.publicationRestricted?marking:{...marking,visible:false},category:feed.category,filename:feed.filename});
   }
  }catch(error){errors.push(`${feed.category}/${feed.filename}: ${error.message}`);}
 }
 if(developmentView&&!identity)return {files:inventory.files,errors,counts:{New:records.filter(r=>r.category==='New').length,Existing:records.filter(r=>r.category==='Existing').length},...developmentProjection(records,site,{query,category,type,city,status,page,pageSize,developmentView})};
 const needle=String(query).trim().toLocaleLowerCase();
 const scoped=records.filter(r=>category==='all'||r.category===category);
 const unique=key=>[...new Set(scoped.map(r=>r.listing[key]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'nb'));
 const filtered=scoped.filter(r=>(!identity||(r.identity.sourceCode===identity.source&&r.identity.externalId===identity.id))&&(!status||(status==='hidden'?!r.marking.visible:r.marking.status===status))&&(!type||r.listing.type===type)&&(!city||r.listing.city===city)&&(!needle||[r.identity.reference,r.identity.externalId,r.listing.city,r.listing.type,r.listing.province,r.filename].some(s=>String(s||'').toLocaleLowerCase().includes(needle))));
 const counts={New:records.filter(r=>r.category==='New').length,Existing:records.filter(r=>r.category==='Existing').length};
 const n=Math.max(1,Math.min(200,Number(pageSize)||50)),p=Math.max(1,Math.min(Math.ceil(filtered.length/n)||1,Number(page)||1));
 return {files:inventory.files,errors,counts,filters:{types:unique('type'),cities:unique('city')},total:filtered.length,allTotal:records.length,page:p,pages:Math.max(1,Math.ceil(filtered.length/n)),records:filtered.slice((p-1)*n,p*n)};
}

/** Read-only website preview of local XML sources, never a publication decision.
 * Unlike the remote PHP catalogue, these are operator-owned *unpublished* files.
 * They are projected only into the loopback editor, with no new database; parsed XML may be reused after fresh content verification. */
export function analyticsSourceCode(category,filename){const m=/^([a-z][a-z0-9 _-]{0,63})\.xml$/i.exec(filename);if(!m)return null;return (category==='New'?'new':'existing')+'--'+m[1].trim().replace(/[ _]+/g,'-').toLowerCase();}
/** Public projection shared by local preview and verified server register. Never expose raw XML or operator secrets. */
export function projectPropertyPreviewRows(records,site,{imageURL=x=>x,analyticsIds=false}={}){
 const rows=[],members=[],ids=new Set(),metadata=new Map((site?.propertyDevelopments?.groups||[]).map(g=>[g.key,g]));
 for(const r of records){
  const item=r.listing,baseMark=r.marking||markingFor(site,r.identity.sourceCode,r.identity.externalId),marking=r.publicAvailability?{...baseMark,status:r.publicAvailability}:baseMark;
  if(item.saleOrRent!=='sale'||!marking.visible||r.publicationRestricted||['hidden','archived','rejected'].includes(item.publicationStatus))continue;
  const idSource=analyticsIds?analyticsSourceCode(r.category,r.filename):r.identity.sourceCode;if(!idSource)continue;
  const id=r.publicId??parseInt(createHash('sha256').update(idSource+'\0'+r.identity.externalId).digest('hex').slice(0,12),16);
  if(!Number.isSafeInteger(id)||id<=0||ids.has(id))throw Error('Duplisert eller ugyldig offentlig eiendoms-ID.');ids.add(id);
  members.push({...r,marking});
  rows.push({id,marking,reference:r.identity.reference,publication_status:'published',offer_type:'sale',new_build:r.category==='New'?1:0,property_type:item.type,city:item.city,province:item.province,country:item.country,location_detail:item.locationDetail,price:item.price,currency:item.currency,updated_at:r.operatorModifiedAt??item.sourceModifiedAt??'',beds:item.beds,baths:item.baths,built_area:item.builtArea,plot_area:item.plotArea,has_pool:item.pool===true,features:r.features||[],display_features:r.features||[],feature_text:r.featureText||{},development_ref:r.identity.developmentRef,development_key:r.identity.developmentKey,latitude:item.location?.latitude??null,longitude:item.location?.longitude??null,
   descriptions:Object.fromEntries([...new Set([...Object.keys(r.descriptions||{}),...Object.keys(r.titles||{})])].map(lang=>[lang,{description:r.descriptions?.[lang]||'',title:r.titles?.[lang]||''}])),
   images:(r.images||[]).flatMap(image=>{const url=imageURL(image.url);return url?[{kind:image.role==='floorplan'?'floorplan':'photo',source_url:isLocalPropertyImagePath(image.url)?null:url,local_path:isLocalPropertyImagePath(image.url)?url:null,license_status:'approved'}]:[];})});
 }
 const annotations=new Map();for(const g of developmentGroups(members,site).projects)for(const r of g.members)annotations.set(propertyKey(r),{g,kind:r.developmentKind});
 for(let i=0;i<rows.length;i++){const {g,kind}=annotations.get(propertyKey(members[i]))||{};Object.assign(rows[i],{development_group:g?createHash('sha256').update(g.key).digest('hex'):null,development_kind:kind||'unknown',development_name:g?metadata.get(g.key)?.name||'':'',development_description:g?.description||'',development_photos:(g?.photos||[]).map(imageURL).filter(Boolean),development_owned_photos:(g?.ownedPhotos||[]).map(imageURL).filter(Boolean)});}
 return rows;
}
export function serverPropertyPreviewListings(data,origin){
 if(!Array.isArray(data?.records))throw Error('Serverregister mangler.');
 // Never substitute local media from another revision. Use the existing public image bridge.
 let base=null;try{const u=new URL(origin);if(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&u.pathname==='/'&&!u.search&&!u.hash)base=u.origin;}catch{}
 const imageURL=path=>{if(isLocalPropertyImagePath(path))return base?base+'/api/property/image.php?file='+encodeURIComponent(path):null;if(typeof path!=='string'||path.length>2048||!/^https:\/\/[^\s]+$/i.test(path)||!/^[\x21-\x7e]+$/.test(path))return null;try{const u=new URL(path);return u.protocol==='https:'&&!u.username&&!u.password&&!u.hash&&!u.port&&/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9-]{2,63}$/i.test(u.hostname)&&!(/\.(?:local|localhost|internal|test|example|invalid)$/i.test(u.hostname))&&!/^\d+(?:\.\d+){3}$/.test(u.hostname)?path:null;}catch{return null;}};
 // A cache from an older version may lack mapped PHP IDs; refresh before using it.
 if(data.records.some(r=>!Number.isSafeInteger(r.publicId)))throw Error('Oppdater eiendomsregisteret for å hente offentlige bolig-ID-er.');
 return projectPropertyPreviewRows(data.records,{propertyDevelopments:data.developments||{version:1,groups:[],assignments:[],classifications:[]}},{imageURL});
}
export async function localPropertyPreviewListings(root,site,{analyticsIds=false}={}){
 for(const folder of ['project/property-feeds','project/property-feeds/New','project/property-feeds/Existing','project/property-feeds/Existing/images'])await safeProjectPath(root,folder,{kind:'directory'}).catch(e=>{if(e.code!=='ENOENT')throw e;});
 const inventory=await listLocalFeeds(root);
 if(!inventory.files.length)return inventory.errors.length?[]:null;
 const records=[],availableImages=new Set((inventory.images||[]).map(x=>x.path));
 for(const feed of inventory.files){
  const sourceCode=(feed.category==='New'?'new':'existing')+'--'+feed.filename.toLowerCase().replace(/\.xml$/,'');
  const xml=await readSafeProjectFile(root,`project/property-feeds/${feed.category}/${feed.filename}`,{maxBytes:MAX_PROPERTY_XML_BYTES});
  for(const r of feedCache.read(xml,sourceCode,root))records.push({...r,category:feed.category,filename:feed.filename,marking:markingFor(site,sourceCode,r.identity.externalId)});
 }
 return projectPropertyPreviewRows(records,site,{analyticsIds,imageURL:x=>isLocalPropertyImagePath(x)?(availableImages.has(x)?localPropertyImagePreviewUrl(x):null):x});
}
