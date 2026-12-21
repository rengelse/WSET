/** Stable identity and conservative candidate detection across all sources.
 * Reference/ID equality across sources is evidence, not permission to merge. */
const norm=v=>String(v??'').trim().toLowerCase();
export const recordKey=r=>JSON.stringify([r.identity.sourceCode,r.identity.externalId]);
export const sourceKey=(code,category)=>(category==='New'?'new':'existing')+'--'+code;
export function catalogueIndex(records){const exact=new Map(),ids=new Map(),refs=new Map(),publicIds=new Set();for(const r of records){if(!r.identity||!r.listing)throw Error('Ugyldig eiendomsregister.');const k=recordKey(r);if(exact.has(k)||r.publicId!=null&&publicIds.has(String(r.publicId)))throw Error('Registerintegritet: duplisert bolig-ID.');if(r.publicId!=null)publicIds.add(String(r.publicId));exact.set(k,r);for(const [map,value] of [[ids,r.identity.externalId],[refs,r.identity.reference],[refs,r.sourceReference]]){const n=norm(value);if(n){if(!map.has(n))map.set(n,[]);map.get(n).push(r);}}}return {exact,ids,refs};}
export function propertyMatch(index,incoming,code,category,link){const id=incoming.identity.externalId,ref=incoming.identity.reference;
 const direct=index.exact.get(JSON.stringify([sourceKey(code,category),id]));
 if(direct)return {kind:'managed',record:direct};
 if(link){const record=index.exact.get(JSON.stringify([link.source,link.id]));if(record&&record.category===category)return {kind:'linked',record};if(record)return {kind:'conflict',candidates:[record],reason:'Tidligere kobling har en annen kategori.'};/* Deleted target: continue against the current register. */}
 // Only a shared *reference* within the same development is a distinct-unit exception.
 // Incoming ID collisions (including ID/reference collisions and case variants) are never exempt.
 const source=sourceKey(code,category),development=norm(incoming.identity.developmentRef);
 const byId=norm(id)?[...(index.ids.get(norm(id))||[]),...(index.refs.get(norm(id))||[])]:[];
 const byRef=norm(ref)?[...(index.ids.get(norm(ref))||[]),...(index.refs.get(norm(ref))||[]).filter(r=>!(r.identity.sourceCode===source&&norm(r.identity.externalId)!==norm(id)&&development&&development===norm(r.identity.developmentRef)))]:[];
 const candidates=[...new Map([...byId,...byRef].map(r=>[recordKey(r),r])).values()];
 if(!candidates.length)return {kind:'new'};
 // Same reference or ID and corroborating location/type/category -> possible legacy match, still requires explicit user confirmation.
 const strong=candidates.filter(r=>r.category===category&&(norm(r.identity.externalId)===norm(id)||norm(r.identity.reference)===norm(ref))&&['city','province','type'].every(k=>norm(r.listing[k])&&norm(r.listing[k])===norm(incoming.listing[k]))&&!['existing--wset-egne-boliger','new--wset-egne-boliger'].includes(r.identity.sourceCode)&&!/--url-[a-f0-9]{24}$/.test(r.identity.sourceCode));
 if(candidates.length===1&&strong.length===1)return {kind:'legacy',record:strong[0],candidates};
 return {kind:'conflict',candidates,reason:'Samsvar i ID eller referanse må avklares.'};
}
const stable=v=>v&&typeof v==='object'?(Array.isArray(v)?v.map(stable):Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])]))):v;
const different=(a,b)=>JSON.stringify(stable(a??null))!==JSON.stringify(stable(b??null));
const nodeValue=n=>n?{name:n.name,attrs:n.attrs||{},text:n.parts?.join('').trim()||'',children:(n.children||[]).map(nodeValue)}:null;
export function propertyChanges(before,after){
 const changes=[];const add=(field,a,b,values=true)=>{if(different(a,b))changes.push(values?{field,before:a??null,after:b??null}:{field});};
 const listingFields=['price','currency','type','city','province','country','beds','baths','builtArea','plotArea','pool','location','locationDetail','priceTo','partOwnership','leasehold','costa','postalCode','address','locationDetail2','bedsSingle','bedsDouble','toilets','floor','numberOfFloors','orientation','keyReady','showHouse','offPlan','deliveryDate','yearBuild','monthsToDeliver','usableArea','terraceArea','solariumArea','gardenArea','undergroundArea','privatePool','communalPool','parkingSpaces','garageSpaces','distanceToBeach','distanceToAirport','distanceToGolf','distanceToAmenities'];
 for(const field of listingFields){add(field,before.listing[field],after.listing[field]);}
 add('reference',before.sourceReference??before.identity?.reference,after.identity?.reference);
 add('feedFormat',before.feedFormat,after.feedFormat);
 add('developmentRef',before.identity?.developmentRef,after.identity?.developmentRef);
 for(const field of ['features','images','descriptions','titles','structuredFeatures','categories','views','restrictions','extraFeatures'])add(field,before[field],after[field],false);
 add('media',nodeValue(before.media),nodeValue(after.media),false);
 // Compare energy rating directly: normalized listing does not expose both grades.
 const child=(r,k)=>r.sourceData?.children?.find(n=>n.name===k);
 add('energyRating',nodeValue(child(before,'energy_rating')),nodeValue(child(after,'energy_rating')),false);
 return changes;
}
export function candidateSummary(r){return {source:r.identity.sourceCode,id:r.identity.externalId,reference:r.identity.reference,category:r.category,filename:r.filename,price:r.listing.price,currency:r.listing.currency,town:r.listing.city,type:r.listing.type,marking:r.marking,protectedFields:r.protectedFields||[],supplierDescriptionPolicy:r.sourceData?.children?.find(n=>n.name==='wset_description_policy')?.parts?.join('').trim()||'legacy'};}
