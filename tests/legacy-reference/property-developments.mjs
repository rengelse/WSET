import {randomUUID,createHash} from 'node:crypto';
// Operator metadata is local before publication and server-authoritative on a connected register.
export const DEVELOPMENT_PATH="app/properties/property-developments.json";
export const MAX_DEVELOPMENT_BYTES=8*1024*1024;
export const developmentImageFolder=group=>"development-"+createHash("sha256").update(group).digest("hex").slice(0,32);
export const isDevelopmentPhoto=(group,path)=>typeof path==="string"&&path.startsWith("images/"+developmentImageFolder(group)+"/")&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$/.test(path.split("/").at(-1))&&path.split("/").length===3;
export const emptyDevelopment=()=>({version:1,groups:[],assignments:[],classifications:[]});
export function validateDevelopment(d){
 if(!d||d.version!==1||![d.groups,d.assignments,d.classifications??[]].every(Array.isArray))throw Error("Ugyldig prosjektregister.");
 for(const [rows,key] of [[d.groups,"key"],[d.assignments,"property"],[d.classifications??[],"property"]]){const seen=new Set();for(const r of rows){if(!r||typeof r[key]!=="string"||!r[key]||seen.has(r[key]))throw Error("Ugyldig eller duplisert prosjektmetadata.");seen.add(r[key]);}}
 for(const g of d.groups){validName(g.name);if(typeof (g.description??"")!=="string"||(g.description??"").length>20000||g.photos!==undefined&&(!Array.isArray(g.photos)||g.photos.some(x=>typeof x!=="string"||!photoURL(x)&&!(g.ownedPhotos||[]).includes(x))||new Set(g.photos).size!==g.photos.length))throw Error("Ugyldig prosjektinformasjon.");if(g.ownedPhotos!==undefined&&(!Array.isArray(g.ownedPhotos)||g.ownedPhotos.some(x=>!isDevelopmentPhoto(g.key,x))||new Set(g.ownedPhotos).size!==g.ownedPhotos.length))throw Error("Ugyldige egne prosjektbilder.");}
 for(const a of d.assignments)if(a.group!==null&&typeof a.group!=="string")throw Error("Ugyldig prosjektkobling.");
 for(const c of d.classifications??[])if(!["unit","variant"].includes(c.kind))throw Error("Ugyldig oppføringstype.");
 return d;
}
export function photoURL(value){try{const u=new URL(value);return typeof value==="string"&&value.length<=2048&&/^[\x21-\x7e]+$/.test(value)&&u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&!u.hash&&/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9-]{2,63}$/i.test(u.hostname)&&!/^\d+(?:\.\d+){3}$/.test(u.hostname)&&!/(?:^|\.)(?:localhost|local|internal|test|example|invalid)$/i.test(u.hostname);}catch{return false;}}
const publicMember=r=>r.listing.saleOrRent==="sale"&&!r.publicationRestricted&&r.marking?.visible!==false;
export function projectPhotoChoices(members){return [...new Set(members.filter(publicMember).flatMap(r=>(r.images||[]).filter(i=>i.role!=="floorplan"&&photoURL(i.url)).map(i=>i.url)))];}
export const propertyKey=r=>JSON.stringify([r.identity.sourceCode,r.identity.externalId]);
const autoKey=r=>r.category==='New'&&r.identity.developmentRef?JSON.stringify(['feed',r.identity.sourceCode,r.identity.developmentRef]):null;
const store=site=>site?.propertyDevelopments||emptyDevelopment();
const validName=v=>{if(typeof v!=='string'||!v.trim()||v.trim().length>200)throw Error('Angi et prosjektnavn (maks 200 tegn).');return v.trim();};
const range=values=>{const n=values.filter(v=>typeof v==='number'&&Number.isFinite(v)&&v>=0);return n.length?[n.reduce((a,b)=>Math.min(a,b)),n.reduce((a,b)=>Math.max(a,b))]:null;};
const available=r=>r.listing.saleOrRent==='sale'&&!r.publicationRestricted&&r.marking?.visible!==false&&r.marking?.status==='available';
export function developmentGroups(records,site){
 const d=store(site),classification=new Map((d.classifications||[]).map(x=>[x.property,x.kind])),assign=new Map(d.assignments.map(x=>[x.property,x.group])),meta=new Map(d.groups.map(x=>[x.key,x])),groups=new Map(),singles=[];
 for(const original of records){const k=propertyKey(original),r={...original,developmentKind:classification.get(k)||'unknown'},g=r.category==='New'?(assign.has(k)?assign.get(k):autoKey(r)):null;if(!g){singles.push(r);continue;}if(!groups.has(g))groups.set(g,[]);groups.get(g).push(r);}
 const projects=[...groups].map(([key,members])=>{const m=meta.get(key),first=members[0],eligible=members.filter(available),currencies=[...new Set(eligible.map(r=>r.listing.currency).filter(Boolean))],priced=eligible.filter(r=>r.listing.currency===currencies[0]&&r.listing.price>0),prices=currencies.length===1?range(priced.map(r=>r.listing.price)):null;
 const cities=[...new Set(members.map(r=>r.listing.city).filter(Boolean))];const reference=key.startsWith('["feed",')?JSON.parse(key)[2]:null;const memberPhotos=projectPhotoChoices(members),allChoices=[...new Set([...(m?.ownedPhotos||[]),...memberPhotos])],choiceSet=new Set(allChoices),photos=(m?.photos||[]).filter(url=>choiceSet.has(url)),photoChoices=[...new Set([...photos,...allChoices])];
 return {key,name:m?.name||first.titles?.no||first.titles?.en||[first.listing.city,'Prosjekt',reference].filter(Boolean).join(' · '),reference:reference||m?.reference||null,description:m?.description||'',city:cities.join(' / '),image:photos[0]||memberPhotos[0]||'',photos,photoChoices,ownedPhotos:m?.ownedPhotos||[],count:members.length,availableCount:eligible.length,unitCount:members.filter(r=>r.developmentKind==='unit').length,variantCount:members.filter(r=>r.developmentKind==='variant').length,availableUnitCount:eligible.filter(r=>r.developmentKind==='unit').length,currency:prices?currencies[0]:null,prices,beds:range(eligible.map(r=>r.listing.beds)),area:range(eligible.map(r=>r.listing.builtArea)),members};});
 return {projects,singles};
}
export function developmentProjection(records,site,{query='',category='New',type='',city='',status='',page=1,pageSize=25,developmentView='grouped',source='',sourceNames={}}={}){
 const sourceKey=r=>r.filename==='wset-egne-boliger.xml'?'own':r.identity.sourceCode.replace(/^(?:new|existing)--/,'');
 const sourceLabel=r=>sourceKey(r)==='own'?'Egne annonser':(Object.hasOwn(sourceNames,sourceKey(r))?String(sourceNames[sourceKey(r)]):null)||r.filename||sourceKey(r);
 const allGroups=developmentGroups(records,site),sourceScope=records.filter(r=>category==='all'||r.category===category),sources=[...new Map(sourceScope.map(r=>[sourceKey(r),{key:sourceKey(r),label:sourceLabel(r)}])).values()].sort((a,b)=>a.label.localeCompare(b.label,'nb'));
 const {projects,singles}=source?developmentGroups(records.filter(r=>sourceKey(r)===source),site):allGroups,needle=String(query).trim().toLowerCase(),match=(r,g)=> (!type||r.listing.type===type)&&(!city||r.listing.city===city)&&(!status||(status==='hidden'?!r.marking.visible:r.marking.status===status))&&(!needle||[r.identity.reference,r.identity.externalId,r.listing.city,r.listing.type,r.listing.province,r.filename,g?.name,g?.reference].some(s=>String(s||'').toLowerCase().includes(needle)));
 const scoped=sourceScope.filter(r=>!source||sourceKey(r)===source),unique=k=>[...new Set(scoped.map(r=>r.listing[k]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'nb'));
 const items=[];if((category==='New'||category==='all')&&developmentView!=='singles')for(const g of projects){const matched=g.members.filter(r=>match(r,g));if(matched.length){if(developmentView==='members')for(const r of matched)items.push({kind:'property',record:r,groupKey:g.key});else items.push({kind:'development',group:g});}}
 if(developmentView!=='members'||category!=='New')for(const r of singles)if((category==='all'||r.category===category)&&match(r))items.push({kind:'property',record:r});
 const size=Math.max(1,Math.min(200,Number(pageSize)||25)),pages=Math.max(1,Math.ceil(items.length/size)),p=Math.max(1,Math.min(pages,Number(page)||1)),visible=items.slice((p-1)*size,p*size),rows=[],display=[];
 for(const item of visible){if(item.kind==='property'){display.push({kind:'property',index:rows.length,groupKey:item.groupKey});rows.push(item.record);}else{const {members,...g}=item.group;const indices=[];for(const r of members){indices.push(rows.length);rows.push(r);}display.push({kind:'development',...g,indices});}}
 return {records:rows,developmentRows:display,developmentChoices:[...projects.map(({key,name,reference})=>({key,name,reference})),...store(site).groups.filter(g=>!projects.some(p=>p.key===g.key)).map(({key,name,reference})=>({key,name,reference}))],developmentCounts:{projects:allGroups.projects.length,members:allGroups.projects.reduce((a,g)=>a+g.count,0),singles:allGroups.singles.filter(r=>r.category==='New').length,existing:records.filter(r=>r.category==='Existing').length},filters:{types:unique('type'),cities:unique('city'),sources},ownPublishedIds:records.filter(r=>r.filename==='wset-egne-boliger.xml').map(r=>r.identity.externalId),total:items.length,allTotal:records.length,page:p,pages};
}
export function changeDevelopment(site,records,command,{newPhotos=[]}={}){
 const next=structuredClone(site),d=next.propertyDevelopments??={version:1,groups:[],assignments:[]};if(d.version!==1||!Array.isArray(d.groups)||!Array.isArray(d.assignments))throw Error('Ugyldig prosjektregister.');
 const projects=developmentGroups(records,site).projects;const has=k=>projects.some(g=>g.key===k)||d.groups.some(g=>g.key===k);
 if(command.operation==='delete'){if(!has(command.group))throw Error('Prosjektet finnes ikke.');const keys=new Set((projects.find(g=>g.key===command.group)?.members||[]).map(propertyKey));d.groups=d.groups.filter(g=>g.key!==command.group);d.assignments=d.assignments.filter(a=>!keys.has(a.property)&&a.group!==command.group);for(const property of keys)d.assignments.push({property,group:null});return next;}
 if(command.operation==='addPhotos'){
  if(!has(command.group)||!newPhotos.length||newPhotos.some(x=>!isDevelopmentPhoto(command.group,x)))throw Error('Ugyldige prosjektbilder.');
  const current=projects.find(g=>g.key===command.group),old=d.groups.find(g=>g.key===command.group);if(!current)throw Error('Prosjektet har ingen boliger.');
  const updatedGroup={...old,key:command.group,name:old?.name||current.name,description:old?.description||'',ownedPhotos:[...new Set([...(old?.ownedPhotos||[]),...newPhotos])],photos:[...new Set([...(old?.photos||[]),...newPhotos])]};
  d.groups=d.groups.filter(g=>g.key!==command.group);d.groups.push(updatedGroup);return next;
 }
 if(command.operation==='rename'){if(!has(command.group))throw Error('Prosjektet finnes ikke.');const old=d.groups.find(g=>g.key===command.group);const description=String(command.description??old?.description??'');if(description.length>20000)throw Error('Prosjektbeskrivelsen er for lang.');d.groups=d.groups.filter(g=>g.key!==command.group);const choices=[...(old?.ownedPhotos||[]),...projectPhotoChoices(projects.find(g=>g.key===command.group)?.members||[])];let photos=old?.photos;if(command.photos!==undefined){if(!Array.isArray(command.photos)||new Set(command.photos).size!==command.photos.length||command.photos.some(x=>!choices.includes(x)))throw Error('Prosjektbilder må være godkjente bilder fra prosjektets synlige boliger.');photos=command.photos;}d.groups.push({...old,key:command.group,name:validName(command.name),description,...(photos!==undefined?{photos}:{})});return next;}
 const r=records.find(r=>r.identity.sourceCode===command.source&&r.identity.externalId===command.id&&r.category==='New');if(!r)throw Error('Nybygget finnes ikke i registeret.');const property=propertyKey(r);if(command.operation==='classify'){if(!['unit','variant','unknown'].includes(command.kind))throw Error('Ugyldig oppføringstype.');d.classifications=(d.classifications||[]).filter(x=>x.property!==property);if(command.kind!=='unknown')d.classifications.push({property,kind:command.kind});return next;}let group;
 if(command.operation==='create'){group='manual:'+randomUUID();d.groups.push({key:group,name:validName(command.name),description:''});}
 else if(command.operation==='assign'){group=command.group;if(typeof group!=='string'||!has(group))throw Error('Prosjektet finnes ikke.');}
 else if(command.operation==='detach')group=null;else if(command.operation==='reset')group=undefined;else throw Error('Ukjent prosjekthandling.');
 d.assignments=d.assignments.filter(x=>x.property!==property);if(group!==undefined)d.assignments.push({property,group});return next;
}
