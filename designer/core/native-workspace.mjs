/** Native read-only workspace projection. No legacy filesystem, credentials or raw source records leave main. */
import {createHash} from 'node:crypto';
const categories=['New','Existing'];
const publicBase=8000000000000000;
const text=x=>typeof x==='string'?x.trim():'';
const number=x=>x!==null&&x!==''&&x!==undefined&&Number.isFinite(Number(x))&&Number(x)>=0?Number(x):null;
const truth=x=>[true,1,'1','true','yes'].includes(x);
const child=(node,name)=>node?.children?.find?.(n=>n.name===name);
const val=(node,name)=>text(child(node,name)?.text);
const invalid=()=>{throw Error('Ugyldig eller endret Property Service-register.');};
export function nativePublicId(id){const n=Number(id);return /^[1-9]\d{0,14}$/.test(String(id))&&Number.isSafeInteger(publicBase+n)?publicBase+n:null;}
function publicImage(raw,origin,category,kind='photo'){
 try{if(typeof raw!=='string'||raw.length>2048||!/^[\x21-\x7e]+$/.test(raw))return null;const u=new URL(raw);if(u.protocol!=='https:'||u.username||u.password||u.hash||u.port||!/^([a-z0-9-]+\.)+[a-z]{2,63}$/i.test(u.hostname)||/\.(?:local|localhost|internal|test|example|invalid)$/i.test(u.hostname))return null;
 if(u.pathname==='/api/property-v2/index.php'){const id=u.searchParams.get('id');if(u.origin!==origin||u.searchParams.size!==3||u.searchParams.get('route')!=='media-content'||u.searchParams.get('category')!==category||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id||''))return null;return {kind,source_url:origin+'/api/property/image.php?file='+encodeURIComponent('images/service/'+id+'.webp'),local_path:null,license_status:'approved'};}
 if(/\/(?:api\/property-v2|api\/property\/cbpm-admin\.php)(?:\/|$)/i.test(u.pathname))return null;
 return {kind,source_url:u.href,local_path:null,license_status:'approved'};
 }catch{return null;}
}
export function nativePreviewRow(row,origin,development=null){
 const f=row.fields;if(!f||!categories.includes(row.category)||!['available','reserved','sold'].includes(row.lifecycle)||!truth(row.visible)||f.restricted)return null;
 const id=nativePublicId(row.property_id);if(!id)invalid();
 const l=f.listing||{},tree=f.source_data,loc=child(tree,'location'),area=child(tree,'surface_area'),pools=child(tree,'pools');
 const value=(key,fallback)=>Object.hasOwn(l,key)?l[key]:fallback;
 if(['rent','month','week','day','night'].includes(text(value('price_freq',val(tree,'price_freq'))).toLowerCase()))return null;
 const lat=Number(value('latitude',val(loc,'latitude'))),lon=Number(value('longitude',val(loc,'longitude'))),coordinates=value('latitude',val(loc,'latitude'))!==''&&value('longitude',val(loc,'longitude'))!==''&&value('latitude',val(loc,'latitude'))!=null&&value('longitude',val(loc,'longitude'))!=null&&Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180;
 const descriptions=Object.fromEntries([...new Set([...Object.keys(f.descriptions||{}),...Object.keys(f.title||{})])].filter(k=>/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(k)).map(k=>[k,{title:text(f.title?.[k]),description:text(f.descriptions?.[k])}]));
 const features=text(f.features_text??(child(tree,'features')?.children||[]).filter(n=>n.name==='feature').map(n=>text(n.text)).join('\n')).split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 const featureMap={Air_Conditioning:'Air conditioning',Appliances:'Appliances',Armored_Door:'Armored door',bbq:'BBQ',garden:'Garden',gated:'Gated',gym:'Gym',heating:'Heating',jacuzzi:'Jacuzzi',lift:'Elevator/Lift',solarium:'Solarium: Yes',storage:'Storage / Trastero',furnished:'Furnished',patio:'Patio',electric_blinds:'Electric blinds'};
 for(const [k,v] of Object.entries(f.structured_features||Object.fromEntries((child(tree,'features')?.children||[]).map(n=>[n.name,n.text]))))if(featureMap[k]&&truth(v))features.push(featureMap[k]);
 if(truth(f.views?.sea_views??val(child(tree,'views'),'sea_views')))features.push('Views: Sea');
 const privatePool=truth(value('private_pool',val(pools,'private_pool'))),communalPool=truth(value('communal_pool',val(pools,'communal_pool')));
 if(privatePool)features.push('Private Pool');if(communalPool)features.push('Communal Pool');if(number(value('parking_spaces',val(child(tree,'parking'),'number_of_parking_spaces')))>0)features.push('Parking - Space');if(number(value('garage_spaces',val(child(tree,'parking'),'number_of_garage_spaces')))>0)features.push('Garage');
 const sourcePlans=new Set((child(tree,'images')?.children||[]).filter(n=>(child(n,'tags')?.children||[]).some(t=>t.name==='tag'&&text(t.text)==='floorplan')).map(n=>val(n,'url')));
 const images=(Array.isArray(f.media)?f.media:[]).filter(m=>m?.type==='image'&&!m.restricted).map(m=>publicImage(m.url,origin,row.category,(m.role==='floorplan'||(!Object.hasOwn(m,'role')&&sourcePlans.has(m.url)))?'floorplan':'photo')).filter(Boolean);
 const group=row.category==='New'?text(f.development_key):'';
 const photos=group?(development?.metadata?.photos||[]).map(url=>publicImage(url,origin,'New')?.source_url).filter(Boolean):[];
 return {id,...(Object.hasOwn(f,"agent_ids")?{agent_ids:f.agent_ids===null?null:Array.isArray(f.agent_ids)?f.agent_ids:[]}:{}),...(typeof f.agent_id==="string"?{agent_id:f.agent_id}:{}),reference:text(row.reference),publication_status:'published',offer_type:'sale',new_build:row.category==='New'?1:0,property_type:text(l.type),city:text(l.town),province:text(l.province),country:text(l.country),location_detail:text(value('location_detail',val(tree,'location_detail')||val(tree,'location_detail_1'))),latitude:coordinates?lat:null,longitude:coordinates?lon:null,price:number(row.price),currency:text(row.currency),beds:number(l.beds),baths:number(l.baths),built_area:number(l.built),plot_area:number(value('plot',val(area,'plot')||val(area,'plot_m2'))),has_pool:truth(f.pool??(privatePool||communalPool||truth(val(tree,'pool'))))?1:0,availability:row.lifecycle,marking:{visible:true,status:row.lifecycle},descriptions,features:[...new Set(features)],display_features:[...new Set(features)],feature_text:Object.fromEntries(Object.entries(f.feature_text||{}).filter(([k,v])=>/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(k)&&typeof v==='string')),images,development_group:group?createHash('sha256').update(group).digest('hex'):null,development_name:group?text(development?.name):'',development_description:group?text(development?.metadata?.description):'',development_kind:['unit','variant'].includes(f.development_kind)?f.development_kind:'unknown',development_photos:photos,development_owned_photos:photos.filter(u=>u.startsWith(origin+'/api/property/image.php?')),updated_at:text(row.updated_at)};
}
/** Read a revision-pinned complete snapshot. If the budget or a revision fails, no partial catalogue is returned. */
export async function readNativePreview(client,{current=()=>true,deadline=45000,now=Date.now}={}){
 const start=now(),origin=new URL(client.url).origin;const check=()=>{if(!current()||now()-start>deadline)throw Error('Forhåndsvisning avbrutt eller tidsgrense nådd.');};
 async function pages(route,category,scope,revision=null){let cursor='',total=null;const rows=[],seen=new Set(),cursors=new Set();let bytes=0;do{check();const p=await client.request(route,{query:{category,limit:20,...(scope?{scope}:{}),...(cursor?{cursor}:{}),...(revision!==null?{register_revision:revision}:{})}});check();if(p?.category!==category||(scope&&p.scope!==scope)||!Array.isArray(p.items)||!/^\d+$/.test(String(p.revision))||!Number.isSafeInteger(p.total)||p.total<0||(revision!==null&&String(p.revision)!==revision)||(total!==null&&p.total!==total))invalid();revision=String(p.revision);total=p.total;for(const r of p.items){const key=route==='development-list'?r.development_key:r.property_id;if(!key||seen.has(String(key))||(route!=='development-list'&&r.category!==category))invalid();seen.add(String(key));bytes+=Buffer.byteLength(JSON.stringify(r));if(bytes>64*1024*1024)throw Error('Forhåndsvisningens minnebudsjett er overskredet.');rows.push(r);}const next=p.next_cursor||'';if(next&&(!p.items.length||cursors.has(next)))invalid();cursors.add(next);cursor=next;}while(cursor);if(rows.length!==total)invalid();return {rows,revision};}
 const listings=[];
 for(const category of categories){const {rows,revision}=await pages('category-export',category,'registered');const meta=category==='New'&&rows.some(r=>r.fields?.development_key)?new Map((await pages('development-list','New',null,revision)).rows.map(r=>[r.development_key,r])):new Map();for(const r of rows){const row=nativePreviewRow(r,origin,meta.get(r.fields?.development_key));if(row)listings.push(row);}}
 check();return {source:'server',listings,at:new Date(now()).toISOString()};
}
// Designer-only sample uses the existing lightweight register and reads individual
// properties on demand. No full catalogue export enters the renderer sandbox.
const designerSampleSize=3;
const allowedCategories=requested=>categories.filter(c=>requested.includes(c));
function designerRead(client,{current=()=>true,deadline=45000,now=Date.now}={}){
 const start=now(),origin=new URL(client.url).origin;
 const check=()=>{if(!current()||now()-start>deadline)throw Error('Forhåndsvisning avbrutt eller tidsgrense nådd.');};
 return {origin,check,async request(route,query){check();const result=await client.request(route,{query});check();return result;},snapshot(listings){check();return {source:'server',listings,at:new Date(now()).toISOString()};}};
}
export async function readNativeDesignPreview(client,requested,options={}){
 const selected=allowedCategories(requested),read=designerRead(client,options),listings=[],seen=new Set();
 if(!selected.length)return read.snapshot(listings);
 let revisions=null;const pin=()=>revisions?{revision_new:revisions.New,revision_existing:revisions.Existing}:{};
 const validatePage=(p,page,limit)=>{
  if(!p||!Array.isArray(p.items)||p.page!==page||!Number.isSafeInteger(p.total)||p.total<0||p.items.length!==Math.max(0,Math.min(limit,p.total-(page-1)*limit))||!categories.every(c=>/^\d+$/.test(String(p.revisions?.[c]))))invalid();
  const next=Object.fromEntries(categories.map(c=>[c,String(p.revisions[c])]));if(revisions&&categories.some(c=>next[c]!==revisions[c]))invalid();revisions=next;
 };
 async function add(card,development=null){
  if(!card||!selected.includes(card.category)||!nativePublicId(card.property_id)||!/^\d+$/.test(String(card.revision)))invalid();
  const key=String(card.property_id);if(seen.has(key))return false;seen.add(key);
  if(!truth(card.visible)||!['available','reserved','sold'].includes(card.lifecycle))return false;
  const row=await read.request('property',{category:card.category,id:key});
  if(String(row?.property_id)!==key||row.category!==card.category||String(row.revision)!==String(card.revision)||!row.fields)invalid();
  const projected=nativePreviewRow(row,read.origin,development);if(!projected)return false;
  // The listing card needs a cover image, not its full gallery or floor plans.
  // The detail route independently reads the complete real listing.
  const cover=projected.images.find(i=>i.kind==='photo');
  listings.push({...projected,images:cover?[cover]:[],development_photos:[],development_owned_photos:[],development_description:''});
  return true;
 }
 const limit=designerSampleSize;let total=null;
 for(let page=1;;page++){
  const p=await read.request('workspace-register',{scope:selected.length===2?'all':selected[0],development_view:'grouped',page,limit,...pin()});
  validatePage(p,page,limit);if(total!==null&&p.total!==total||p.pages!==Math.max(1,Math.ceil(p.total/limit)))invalid();total=p.total;
  for(const item of p.items){
   if(item.kind==='property'){await add(item.data);}
   else if(item.kind==='development'){
    const group=item.data;if(!group?.development_key||group.first?.category!=='New')invalid();
    if(!await add(group.first,group)){
     // A project's first registered property may be hidden/restricted. Select
     // an actual eligible member rather than fabricating a public representative.
     let memberTotal=null;
     for(let memberPage=1;;memberPage++){
      const m=await read.request('workspace-members',{development_key:group.development_key,page:memberPage,limit,...pin()});
      validatePage(m,memberPage,limit);if(m.development_key!==group.development_key||memberTotal!==null&&m.total!==memberTotal)invalid();memberTotal=m.total;
      let added=false;for(const member of m.items){if(member.category!=='New'||member.development_key!==group.development_key)invalid();if(await add(member,group)){added=true;break;}}
      if(added||memberPage*limit>=memberTotal)break;
     }
    }
   }else invalid();
   if(listings.length===designerSampleSize)return read.snapshot(listings);
  }
  if(page*limit>=total)return read.snapshot(listings);
 }
}
export async function readNativePreviewDetail(client,requested,detailId,options={}){
 const selected=allowedCategories(requested),read=designerRead(client,options);
 const id=String(detailId??''),n=Number(id),raw=String(n-publicBase);
 if(!/^\d{16}$/.test(id)||nativePublicId(raw)!==n)return read.snapshot([]);
 for(const category of selected){
  let row;try{row=await read.request('property',{category,id:raw});}catch(error){if(error.code==='PROPERTY_NOT_FOUND')continue;throw error;}
  if(String(row?.property_id)!==raw||row.category!==category||!row.fields)invalid();
  const projected=nativePreviewRow(row,read.origin);
  return read.snapshot(projected?[projected]:[]);
 }
 return read.snapshot([]);
}
export async function readNativeHealth(client,{current=()=>true}={}){
 if(!client)return {source:'unavailable',counts:null};
 try{const results=await Promise.all(categories.map(category=>client.request('category-summary',{query:{category}})));if(!current())return {source:'unavailable',counts:null};const counts={};for(let i=0;i<categories.length;i++){const r=results[i];if(r?.category!==categories[i]||!r.register||!['total','published','visible','hidden','drafts','archived'].every(k=>Number.isSafeInteger(r.register[k])&&r.register[k]>=0))invalid();counts[r.category]=Object.fromEntries(['total','published','visible','hidden','drafts','archived'].map(k=>[k,r.register[k]]));}return {source:'server',counts,at:new Date().toISOString()};}catch{return {source:'unavailable',counts:null};}
}
