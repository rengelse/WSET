/** WSET v1.0.67 – project-scoped, supplier-neutral furniture catalogue.
 * Stored only in project/website.json; no credentials, no vendor lock-in.
 * The public projection deliberately excludes drafts, archived packages and
 * internal supplier contact fields. Frontend rendering is a separate release.
 */
import {randomUUID,createHash} from 'node:crypto';

export const furnitureCategories=Object.freeze(['complete','indoor','outdoor','premium','rental','other']);
export const furnitureStatuses=Object.freeze(['draft','published','archived']);
export const furniturePropertyTypes=Object.freeze(['apartment','villa','townhouse','newbuild','rental','outdoor']);
const imagePattern=/^\/assets\/[a-zA-Z0-9_-]+\.(?:webp|png|jpg|jpeg|avif|svg)$/;
const idPattern=/^[a-z][a-z0-9-]{1,95}$/;
const slugPattern=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const externalIdPattern=/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,95}$/;
const emailPattern=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const plain=(value,max=500)=>{
 if(typeof value!=='string')return '';
 const text=value.trim();
 if(text.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(text))throw Error('Tekstfeltet er for langt eller inneholder ugyldige tegn.');
 return text;
};
const locales=site=>[...new Set((site?.languages||[]).map(l=>l.code).filter(code=>/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i.test(code)))];
const localized=(value,site,max=6000)=>{
 const o={};
 if(typeof value==='string')return {[site?.defaultLanguage||'no']:plain(value,max)};
 if(!value||typeof value!=='object'||Array.isArray(value))return o;
 for(const lang of locales(site))if(typeof value[lang]==='string'&&value[lang].trim())o[lang]=plain(value[lang],max);
 return o;
};
const image=path=>{if(!path)return '';if(typeof path!=='string'||!imagePattern.test(path))throw Error('Velg bilde fra WSETs mediebibliotek.');return path;};
const uniqueText=(values,max=120,maxItems=80)=>{
 if(!Array.isArray(values)||values.length>maxItems)throw Error('For mange oppføringer.');
 return [...new Set(values.map(v=>plain(v,max)).filter(Boolean))];
};
const uid=prefix=>`${prefix}-${randomUUID()}`;
const entityId=(value,prefix)=>value?plain(value,96):uid(prefix);
const iso=()=>new Date().toISOString();
const money=value=>{if(value===''||value===null||value===undefined)return null;const n=Number(value);if(!Number.isFinite(n)||n<0||n>100000000||Math.round(n*100)!==n*100)throw Error('Pris må være et gyldig positivt beløp.');return n;};
const integer=(value,max=99)=>{const n=Number(value??0);if(!Number.isInteger(n)||n<0||n>max)throw Error('Ugyldig antall.');return n;};
const contentList=(input,site,key,max=50)=>{
 if(!Array.isArray(input)||input.length>max)throw Error('For mange listeelementer.');
 return input.map(item=>({
  id:entityId(item?.id,'item'),[key]:localized(item?.[key],site,300),
  ...(key==='label'&&'quantity' in (item||{})?{quantity:integer(item.quantity,999)}:{}),
  ...(key==='label'&&item?.description!==undefined?{description:localized(item.description,site,700)}:{}),
  ...(key==='label'&&item?.image!==undefined?{image:image(item.image)}:{}),
  ...(key==='label'&&item?.unitPrice!==undefined?{unitPrice:money(item.unitPrice)}:{})
 }));
};
const normalizeSupplier=(source,site,old)=>{
 if(!source||typeof source!=='object'||Array.isArray(source))throw Error('Ugyldig leverandør.');
 const id=entityId(source.id,'supplier'),name=plain(source.name,120);
 if(!name)throw Error('Leverandørnavn er påkrevd.');
 const email=plain(source.email,180),website=plain(source.website,300),phone=plain(source.phone,45);
 if(email&&!emailPattern.test(email))throw Error('Ugyldig e-postadresse for leverandøren.');
 if(website&&!/^https:\/\/[a-z0-9.-]+(?:[:][0-9]+)?(?:\/[^\s]*)?$/i.test(website))throw Error('Leverandørnettside må bruke HTTPS.');
 if(phone&&!/^[+0-9 ()-]{3,45}$/.test(phone))throw Error('Ugyldig telefonnummer.');
 return {id,name,description:localized(source.description,site,1200),email,phone,website,logo:image(source.logo),status:source.status==='inactive'?'inactive':'active',createdAt:old?.createdAt||iso(),updatedAt:iso()};
};
const normalizePackage=(source,site,old,suppliers,allowIncomplete=false)=>{
 if(!source||typeof source!=='object'||Array.isArray(source))throw Error('Ugyldig møbelpakke.');
 const id=entityId(source.id,'package'),title=localized(source.title,site,150),slug=plain(source.slug,96).toLowerCase();
 if(!allowIncomplete&&!Object.values(title).some(Boolean))throw Error('Pakken må ha et navn på minst ett språk.');
 if((!allowIncomplete||slug)&&!slugPattern.test(slug))throw Error('Ugyldig nettadresse (slug). Bruk små bokstaver, tall og bindestrek.');
 const supplierId=plain(source.supplierId,96);
 if((!allowIncomplete||supplierId)&&!suppliers.some(s=>s.id===supplierId))throw Error('Velg en registrert leverandør.');
 const category=plain(source.category,30);
 if((!allowIncomplete||category)&&!furnitureCategories.includes(category))throw Error('Ukjent pakkekategori.');
 const status=old?.status||'draft'; // only dedicated status command can publish or archive
 const p=source.price||{};const priceKind=plain(p.kind||'request',20);
 if(!['fixed','from','request'].includes(priceKind))throw Error('Ugyldig pristype.');
 const amount=money(p.amount);
 if(!allowIncomplete&&priceKind!=='request'&&amount===null)throw Error('Oppgi pris eller velg «Pris på forespørsel».');
 const gallery=uniqueText(source.media?.gallery||[],240,80).map(image),cover=image(source.media?.cover||'');
 const rooms=(source.rooms||[]);
 if(!Array.isArray(rooms)||rooms.length>30)throw Error('For mange rom.');
 const faqs=(source.faq||[]);
 if(!Array.isArray(faqs)||faqs.length>50)throw Error('For mange spørsmål.');
 const normalizedFaq=faqs.map(f=>({id:entityId(f?.id,'faq'),question:localized(f?.question,site,350),answer:localized(f?.answer,site,2000)}));
 const refs=uniqueText(source.linkedProperties||[],100,150);
 return {
  id,slug,supplierId,status,category,title,
  summary:localized(source.summary,site,600),description:localized(source.description,site,10000),
  price:{kind:priceKind,currency:'EUR',amount:priceKind==='request'?null:amount,
   taxIncluded:p.taxIncluded===true,deliveryIncluded:p.deliveryIncluded===true,installationIncluded:p.installationIncluded===true,
   validFrom:plain(p.validFrom,10)},
  advisorId:plain(source.advisorId,96),
  bedrooms:integer(source.bedrooms,30),propertyTypes:uniqueText(source.propertyTypes||[],30,10).filter(x=>furniturePropertyTypes.includes(x)),
  featured:source.featured===true,isDemo:source.isDemo===true,sortOrder:integer(source.sortOrder,1000000),
  media:{cover,gallery},
  highlights:contentList(source.highlights||[],site,'text',40),
  rooms:rooms.map((r,i)=>({
   id:entityId(r?.id||old?.rooms?.[i]?.id,'room'),title:localized(r?.title,site,120),
   items:contentList((r?.items||[]).map((item,j)=>({...item,id:item?.id||old?.rooms?.[i]?.items?.[j]?.id||''})),site,'label',60)
  })),
  options:contentList(source.options||[],site,'text',60),
  delivery:{description:localized(source.delivery?.description,site,3000),included:source.delivery?.included===true},
  faq:normalizedFaq,linkedProperties:refs,
  source:old?.source||null,createdAt:old?.createdAt||iso(),updatedAt:iso()
 };
};
export function emptyFurnitureCatalog(){return {version:1,suppliers:[],packages:[]};}
export function furnitureCatalog(site){const data=site?.furnitureCatalog;return data&&typeof data==='object'&&!Array.isArray(data)?data:emptyFurnitureCatalog();}
export function furnitureLocale(value,lang='no',fallback='en'){
 if(typeof value==='string')return value;
 if(!value||typeof value!=='object')return '';
 return value[lang]||value[fallback]||Object.values(value).find(v=>typeof v==='string'&&v.trim())||'';
}
export function validateFurnitureCatalog(site,{allowIncomplete=false}={}){
 const data=site?.furnitureCatalog,errors=[];
 if(data===undefined)return errors; // old projects remain fully compatible
 if(!data||typeof data!=='object'||Array.isArray(data)||data.version!==1||!Array.isArray(data.suppliers)||!Array.isArray(data.packages))return ['Ugyldig møbelkatalog.'];
 if(data.suppliers.length>150||data.packages.length>1000)return ['For mange leverandører eller møbelpakker.'];
 const supplierIds=new Set(),ids=new Set(),slugs=new Set();
 for(const s of data.suppliers){
  if(!s||typeof s!=='object'||Array.isArray(s)){errors.push('Ugyldig leverandør.');continue;}
  if(!idPattern.test(s.id||'')||supplierIds.has(s.id)||!s.name||typeof s.name!=='string')errors.push('Ugyldig eller duplisert leverandør.');
  supplierIds.add(s.id);
  if(s.logo&&!imagePattern.test(s.logo))errors.push('Ugyldig leverandørbilde.');
 }
 for(const p of data.packages){
  if(!p||typeof p!=='object'||Array.isArray(p)){errors.push('Ugyldig møbelpakke.');continue;}
  if(!idPattern.test(p.id||'')||ids.has(p.id)||typeof p.slug!=='string'||(!allowIncomplete||p.slug)&&!slugPattern.test(p.slug)||!!p.slug&&slugs.has(p.slug))errors.push('Ugyldig eller duplisert møbelpakke/nettadresse.');
  ids.add(p.id);if(p.slug)slugs.add(p.slug);
  if(typeof p.supplierId!=='string'||(!allowIncomplete||p.supplierId)&&!supplierIds.has(p.supplierId))errors.push('Møbelpakke uten leverandør.');
  if(p.advisorId&&typeof p.advisorId!=='string')errors.push('Ugyldig rådgiverreferanse.');
  if(p.isDemo!==undefined&&typeof p.isDemo!=='boolean')errors.push('Ugyldig DEMO-status.');
  if(!furnitureStatuses.includes(p.status)||typeof p.category!=='string'||(!allowIncomplete||p.category)&&!furnitureCategories.includes(p.category))errors.push('Ugyldig status eller kategori.');
  if(!p.title||typeof p.title!=='object'||Array.isArray(p.title)||(!allowIncomplete&&!Object.values(p.title).some(v=>typeof v==='string'&&v.trim()))||Object.values(p.title).some(v=>typeof v!=='string'))errors.push('Møbelpakke mangler navn.');
  if(!Array.isArray(p.rooms)||p.rooms.length>30)errors.push('Ugyldig romliste.');
  else for(const room of p.rooms){
   if(!room||!Array.isArray(room.items)||room.items.length>60){errors.push('Ugyldig produktliste i møbelpakke.');continue;}
   for(const item of room.items){
    if(!item||!Number.isInteger(item.quantity)||item.quantity<0||item.quantity>999)errors.push('Ugyldig produktantall.');
    if(item?.image!==undefined&&item.image&&!imagePattern.test(item.image))errors.push('Ugyldig produktbilde.');
    if(item?.unitPrice!==undefined&&item.unitPrice!==null&&(!Number.isFinite(item.unitPrice)||item.unitPrice<0||item.unitPrice>100000000))errors.push('Ugyldig produktpris.');
    if(item?.description!==undefined&&(!item.description||typeof item.description!=='object'||Array.isArray(item.description)))errors.push('Ugyldig produktbeskrivelse.');
   }
  }
  if(p.media?.cover&&!imagePattern.test(p.media.cover))errors.push('Ugyldig forsidebilde i møbelpakke.');
  if(p.media?.gallery!==undefined&&!Array.isArray(p.media.gallery))errors.push('Ugyldig bildegalleri i møbelpakke.');
  else for(const src of p.media?.gallery||[])if(!imagePattern.test(src))errors.push('Ugyldig bildegalleri i møbelpakke.');
  const price=p.price;
  if(!price||typeof price!=='object'||!['fixed','from','request'].includes(price.kind)||price.currency!=='EUR'||(price.kind!=='request'&&!(allowIncomplete&&price.amount===null)&&(!Number.isFinite(price.amount)||price.amount<0)))errors.push('Ugyldig pakkepris.');
  if(!allowIncomplete&&p.status==='published'&&(!p.media?.cover||!p.title||!p.supplierId))errors.push('Publisert møbelpakke mangler hovedbilde eller nøkkeldata.');
 }
 return errors;
}
export function applyFurnitureCommand(site,command,{allowIncomplete=false}={}){
 const next=structuredClone(site),catalog=structuredClone(furnitureCatalog(next));
 if(catalog.version!==1)throw Error('Ukjent møbelkatalogversjon.');
 const action=command.action;
 if(action==='furniture:supplier:save'){
  const existing=catalog.suppliers.find(s=>s.id===command.supplier?.id);
  const value=normalizeSupplier(command.supplier,next,existing);
  if(catalog.suppliers.some(s=>s.id!==value.id&&s.name.toLocaleLowerCase()===value.name.toLocaleLowerCase()))throw Error('Leverandøren finnes allerede.');
  if(existing)catalog.suppliers[catalog.suppliers.indexOf(existing)]=value;else catalog.suppliers.push(value);
 }else if(action==='furniture:demo:seed'){
  const result=seedFurnitureDemoCatalog(next,catalog);
  if(result.added===0)throw Error('Demopakkene er allerede lagt til.');
 }else if(action==='furniture:demo:remove'){
  catalog.packages=catalog.packages.filter(p=>!p.isDemo);
  if(!catalog.packages.some(p=>p.supplierId==='supplier-demo-studio'))catalog.suppliers=catalog.suppliers.filter(s=>s.id!=='supplier-demo-studio');
 }else if(action==='furniture:supplier:delete'){
  if(catalog.packages.some(p=>p.supplierId===command.id))throw Error('Leverandøren er koblet til møbelpakker. Flytt pakkene først.');
  if(!catalog.suppliers.some(s=>s.id===command.id))throw Error('Fant ikke leverandøren.');
  catalog.suppliers=catalog.suppliers.filter(s=>s.id!==command.id);
 }else if(action==='furniture:package:save'){
  const old=catalog.packages.find(p=>p.id===command.package?.id);
  const value=normalizePackage(command.package,next,old,catalog.suppliers,allowIncomplete);
  if(value.slug&&catalog.packages.some(p=>p.id!==value.id&&p.slug===value.slug))throw Error('Nettadressen brukes av en annen pakke.');
  if(old)catalog.packages[catalog.packages.indexOf(old)]=value;else catalog.packages.push(value);
 }else if(action==='furniture:package:status'){
  const entry=catalog.packages.find(p=>p.id===command.id);
  if(!entry)throw Error('Fant ikke møbelpakken.');
  if(!furnitureStatuses.includes(command.status))throw Error('Ugyldig publiseringsstatus.');
  if(command.status==='published'){
   const supplier=catalog.suppliers.find(s=>s.id===entry.supplierId);
   if(supplier?.status!=='active'||!entry.media?.cover)throw Error('Publisering krever aktiv leverandør og et hovedbilde.');
   if(!Object.values(entry.title||{}).some(Boolean))throw Error('Pakken mangler navn.');
  }
  entry.status=command.status;entry.updatedAt=iso();
 }else if(action==='furniture:package:duplicate'){
  const old=catalog.packages.find(p=>p.id===command.id);if(!old)throw Error('Fant ikke møbelpakken.');
  const copy=structuredClone(old);copy.id=uid('package');copy.slug=old.slug+'-kopi';let count=2;
  while(catalog.packages.some(p=>p.slug===copy.slug))copy.slug=old.slug+'-kopi-'+count++;
  copy.status='draft';copy.createdAt=iso();copy.updatedAt=iso();catalog.packages.push(copy);
 }else if(action==='furniture:feed:sync'){
  const feed=command.feed;
  if(!feed||feed.version!==1||!Array.isArray(feed.suppliers)||!Array.isArray(feed.packages)||feed.suppliers.length>100||feed.packages.length>500)throw Error('Ugyldig møbelimport.');
  const sourceId=plain(command.sourceId,90);
  if(!/^[a-z0-9][a-z0-9._-]{1,89}$/.test(sourceId))throw Error('Oppgi en stabil kilde-ID for importen.');
  // A submitted feed is processed atomically through the existing change/undo pipeline.
  const idMap=new Map(),externalSuppliers=new Set(),externalPackages=new Set();
  for(const entry of feed.suppliers){
   const ext=plain(entry?.id,96);if(!externalIdPattern.test(ext)||externalSuppliers.has(ext))throw Error('Ugyldig eller duplisert leverandør-ID i import.');
   externalSuppliers.add(ext);
   const stored=catalog.suppliers.find(s=>s.source?.sourceId===sourceId&&s.source?.externalId===ext);
   const existing=stored||catalog.suppliers.find(s=>s.name.toLowerCase()===String(entry.name||'').trim().toLowerCase());
   const value=normalizeSupplier({...entry,id:existing?.id||''},next,existing);
   value.source={sourceId,externalId:ext};
   if(existing)catalog.suppliers[catalog.suppliers.indexOf(existing)]=value;else catalog.suppliers.push(value);
   idMap.set(ext,value.id);
  }
  for(const entry of feed.packages){
   const ext=plain(entry?.id,96);if(!externalIdPattern.test(ext)||externalPackages.has(ext))throw Error('Ugyldig eller duplisert pakke-ID i import.');
   externalPackages.add(ext);
   const supplierId=idMap.get(entry.supplierId);
   if(!supplierId)throw Error('Møbelpakken refererer til en ukjent leverandør i importen.');
   const old=catalog.packages.find(p=>p.source?.sourceId===sourceId&&p.source?.externalId===ext);
   const candidate=normalizePackage({...entry,id:old?.id||'',supplierId},next,old,catalog.suppliers);
   if(catalog.packages.some(p=>p.id!==candidate.id&&p.slug===candidate.slug))throw Error('Nettadressen er allerede i bruk: '+candidate.slug);
   // A local edit after import must not be silently overwritten by a later feed.
   const fields=value=>{const obj=structuredClone(value);delete obj.source;delete obj.createdAt;delete obj.updatedAt;delete obj.status;return JSON.stringify(obj);};
   const fingerprint=value=>createHash('sha256').update(fields(value)).digest('hex');
   if(old&&old.source?.fingerprint&&fingerprint(old)!==old.source.fingerprint){
    throw Error('Lokal endring må avklares før import: '+old.slug);
   }
   candidate.status=old?.status||(entry.isDemo===true&&entry.status==='published'&&candidate.media.cover?'published':'draft');
   if(old&&fields(candidate)===fields(old))continue;
   candidate.source={sourceId,externalId:ext,lastImportedAt:candidate.updatedAt,fingerprint:fingerprint(candidate)};
   if(old)catalog.packages[catalog.packages.indexOf(old)]=candidate;else catalog.packages.push(candidate);
  }
 }else if(action==='furniture:catalog:import'){
  const payload=command.catalog;
  if(!payload||payload.version!==1||!Array.isArray(payload.suppliers)||!Array.isArray(payload.packages)||payload.suppliers.length>100||payload.packages.length>200)throw Error('Ugyldig eller for stor møbelkatalogimport.');
  const ids=new Map();
  for(const item of payload.suppliers){
   const external=plain(item?.id,96);if(!external||ids.has(external))throw Error('Leverandør-ID mangler eller er duplisert i importen.');
   const value=normalizeSupplier({...item,id:''},next,null);
   if(catalog.suppliers.some(s=>s.name.toLocaleLowerCase()===value.name.toLocaleLowerCase()))throw Error('Leverandøren finnes fra før: '+value.name+'. Slå sammen manuelt før import.');
   ids.set(external,value.id);catalog.suppliers.push(value);
  }
  for(const item of payload.packages){
   const value=normalizePackage({...item,id:'',supplierId:ids.get(item.supplierId)||''},next,null,catalog.suppliers);
   if(catalog.packages.some(p=>p.slug===value.slug))throw Error('Pakken finnes allerede: '+value.slug);
   value.status='draft'; // import never publishes content without review
   catalog.packages.push(value);
  }
 }else if(action==='furniture:package:delete'){
  const old=catalog.packages.find(p=>p.id===command.id);if(!old)throw Error('Fant ikke møbelpakken.');
  if(old.status==='published')throw Error('Arkiver pakken før du sletter den.');
  catalog.packages=catalog.packages.filter(p=>p.id!==command.id);
 }else throw Error('Ukjent møbelkataloghandling.');
 next.furnitureCatalog=catalog;
 const errors=validateFurnitureCatalog(next,{allowIncomplete});if(errors.length)throw Error(errors.join('\n'));
 return next;
}
/** Export-safe, vendor-neutral contract for future template renderers. */
export function publishedFurnitureCatalog(site){
 const source=furnitureCatalog(site),activeSuppliers=new Map(source.suppliers.filter(s=>s.status==='active').map(s=>[s.id,s]));
 const packages=source.packages.filter(p=>p.status==='published'&&activeSuppliers.has(p.supplierId))
  .sort((a,b)=>(a.sortOrder||0)-(b.sortOrder||0)||a.slug.localeCompare(b.slug))
  .map(p=>{const publicPackage=structuredClone(p);delete publicPackage.source;return publicPackage;});
 const used=new Set(packages.map(p=>p.supplierId));
 const suppliers=source.suppliers.filter(s=>used.has(s.id)).map(s=>({id:s.id,name:s.name,description:s.description,logo:s.logo,website:s.website}));
 return {version:1,suppliers,packages};
}

/** Four original fictional content examples. Not based on supplier prices or catalogues.
 * Idempotent, optional and explicitly flagged as DEMO in the public projection.
 * Uses universally shipped template images to avoid broken media references.
 */
export const furnitureDemoDefinitions=Object.freeze([
 {slug:'demo-coastal-essentials',category:'complete',bedrooms:2,amount:12900,cover:'/assets/interior.webp',gallery:['/assets/project-after.webp','/assets/hero-terrace.webp'],
  title:{no:'Coastal Essentials',en:'Coastal Essentials',es:'Coastal Essentials'},summary:{no:'Lyst og praktisk innredningseksempel for en leilighet med to soverom.',en:'A bright and practical two-bedroom apartment furnishing concept.',es:'Concepto luminoso para amueblar un apartamento de dos dormitorios.'},
  rooms:[['Stue',['Sofa','Salongbord','TV-benk','Belysning']],['Spisestue',['Spisebord','4 stoler']],['Soverom',['Dobbeltseng','Nattbord','Lamper']]],propertyTypes:['apartment','newbuild']},
 {slug:'demo-villa-living',category:'premium',bedrooms:3,amount:28900,cover:'/assets/hero-terrace.webp',gallery:['/assets/interior.webp','/assets/project-after.webp'],
  title:{no:'Villa Living',en:'Villa Living',es:'Villa Living'},summary:{no:'Luftig designkonsept med møblering for en større villa på Costa Blanca.',en:'An airy furnishing concept for a larger Costa Blanca villa.',es:'Un concepto de mobiliario luminoso para una villa en Costa Blanca.'},
  rooms:[['Stue',['Sofagruppe','Salongbord','Dekor']],['Spisestue',['Spisebord','6 stoler']],['Soverom',['Senger','Nattbord','Belysning']]],propertyTypes:['villa','newbuild']},
 {slug:'demo-terrace-outdoor',category:'outdoor',bedrooms:0,amount:7400,cover:'/assets/project-terrace.webp',gallery:['/assets/hero-terrace.webp','/assets/interior.webp'],
  title:{no:'Terrace & Sun',en:'Terrace & Sun',es:'Terrace & Sun'},summary:{no:'Et solfylt utendørskonsept for terrasse og avslapning.',en:'A sunny outdoor terrace and relaxation furniture concept.',es:'Concepto de mobiliario de exterior para terraza y descanso.'},
  rooms:[['Uteplass',['Utendørs sofagruppe','Sofabord','Spisestoler','Puter']]],propertyTypes:['outdoor','villa','apartment']},
 {slug:'demo-rental-ready',category:'rental',bedrooms:2,amount:10900,cover:'/assets/project-after.webp',gallery:['/assets/interior.webp','/assets/project-bathroom.webp'],
  title:{no:'Rental Ready',en:'Rental Ready',es:'Rental Ready'},summary:{no:'Slitesterkt og stilrent møbleringseksempel for ferieutleie.',en:'A durable, stylish furnishing concept for holiday rentals.',es:'Concepto resistente y elegante para alquileres vacacionales.'},
  rooms:[['Stue',['Sofa','Spiseplass','TV-benk']],['Soverom',['Senger','Nattbord','Gardiner']]],propertyTypes:['rental','apartment']}
]);
export function seedFurnitureDemoCatalog(site,catalog=furnitureCatalog(site),{localize=true}={}){
 let added=0;
 const sid='supplier-demo-studio';
 if(!catalog.suppliers.some(s=>s.id===sid))catalog.suppliers.push(normalizeSupplier({id:sid,name:'CBPM Demo Studio (DEMO)',status:'active',description:{no:'Fiktiv leverandør for designkontroll. Ingen ekte tilbud.'}},site));
 for(const [i,def] of furnitureDemoDefinitions.entries()){
  if(catalog.packages.some(p=>p.slug===def.slug))continue;
  const words={
   'Stue':['Living room','Salón'],'Spisestue':['Dining room','Comedor'],'Soverom':['Bedroom','Dormitorio'],'Uteplass':['Outdoor terrace','Terraza'],
   'Sofa':['Sofa','Sofá'],'Salongbord':['Coffee table','Mesa de centro'],'TV-benk':['TV cabinet','Mueble TV'],'Belysning':['Lighting','Iluminación'],
   'Spisebord':['Dining table','Mesa de comedor'],'4 stoler':['Four chairs','Cuatro sillas'],'Dobbeltseng':['Double bed','Cama doble'],
   'Nattbord':['Bedside table','Mesita de noche'],'Lamper':['Lamps','Lámparas'],'Sofagruppe':['Lounge sofa set','Conjunto de sofás'],
   'Dekor':['Decor','Decoración'],'6 stoler':['Six chairs','Seis sillas'],'Senger':['Beds','Camas'],
   'Utendørs sofagruppe':['Outdoor lounge set','Conjunto de sofás exterior'],'Sofabord':['Side table','Mesa auxiliar'],
   'Spisestoler':['Dining chairs','Sillas de comedor'],'Puter':['Cushions','Cojines'],'Spiseplass':['Dining area','Zona de comedor'],
   'Gardiner':['Curtains','Cortinas']
  };
  const localizedWord=no=>({no,en:words[no]?.[0]||no,es:words[no]?.[1]||no});
  const rooms=def.rooms.map(([room,items])=>({title:localizedWord(room),items:items.map(label=>({label:localizedWord(label),quantity:1}))}));
  const input={id:'package-'+def.slug,slug:def.slug,supplierId:sid,category:def.category,title:def.title,
   summary:def.summary,description:{no:'Dette er en fiktiv demonstrasjonspakke for å vise hvordan møbelkatalogen fungerer. Bilder, produkter og eksempelpris representerer ikke et faktisk tilbud.',en:'This is a fictional package for demonstrating the website layout. Images, items and example prices are not a real offer.',es:'Paquete ficticio para mostrar el diseño web. Las imágenes, artículos y precios son ilustrativos.'},
   isDemo:true,featured:i<2,sortOrder:(i+1)*10,bedrooms:def.bedrooms,propertyTypes:def.propertyTypes,
   price:{kind:'from',amount:def.amount,currency:'EUR',taxIncluded:false,deliveryIncluded:false,installationIncluded:false,validFrom:''},
   media:{cover:def.cover,gallery:def.gallery},rooms,highlights:[{text:{no:'DEMO · Kun eksempel',en:'DEMO · Example only',es:'DEMO · Solo ejemplo'}}],
   options:[{text:{no:'Farger, tekstiler og utførelse kan illustreres som tilvalg.',en:'Colours, fabrics and finishes can be shown as options.',es:'Colores, telas y acabados pueden mostrarse como opciones.'}}],
   delivery:{description:{no:'Eksempel på informasjon om levering og montering. Ingen faktisk leveranse tilbys.',en:'Illustrative delivery and installation description. No actual delivery is offered.',es:'Información ilustrativa sobre entrega e instalación. No es una oferta real.'},included:false},faq:[{question:{no:'Er dette en ekte pakke?',en:'Is this a real package?',es:'¿Es un paquete real?'},answer:{no:'Nei. Dette er en demopakke som viser design og funksjoner.',en:'No. This is a demo package used to showcase the site.',es:'No. Es un paquete de demostración.'}}]};
  const p=normalizePackage(input,site,null,catalog.suppliers);p.status='published';catalog.packages.push(p);added++;
 }
 if(localize)fillOriginalDemoTranslations(site,catalog);
 return {added};
}

// Only original, explicitly flagged fixtures may receive these default translations.
const demoTranslations={
 "Coastal Essentials": {
  "de": "Coastal Essentials",
  "fr": "Coastal Essentials",
  "sv": "Coastal Essentials",
  "nl": "Coastal Essentials"
 },
 "Villa Living": {
  "de": "Villa Living",
  "fr": "Villa Living",
  "sv": "Villa Living",
  "nl": "Villa Living"
 },
 "Terrace & Sun": {
  "de": "Terrace & Sun",
  "fr": "Terrace & Sun",
  "sv": "Terrace & Sun",
  "nl": "Terrace & Sun"
 },
 "Rental Ready": {
  "de": "Rental Ready",
  "fr": "Rental Ready",
  "sv": "Rental Ready",
  "nl": "Rental Ready"
 },
 "Lyst og praktisk innredningseksempel for en leilighet med to soverom.": {
  "de": "Helles, praktisches Einrichtungskonzept für eine Wohnung mit zwei Schlafzimmern.",
  "fr": "Un concept d’ameublement lumineux et pratique pour un appartement de deux chambres.",
  "sv": "Ljust och praktiskt inredningsexempel för en lägenhet med två sovrum.",
  "nl": "Een licht en praktisch inrichtingsconcept voor een appartement met twee slaapkamers."
 },
 "Luftig designkonsept med møblering for en større villa på Costa Blanca.": {
  "de": "Luftiges Einrichtungskonzept für eine größere Villa an der Costa Blanca.",
  "fr": "Un concept d’ameublement aéré pour une grande villa sur la Costa Blanca.",
  "sv": "Luftigt inredningskoncept för en större villa på Costa Blanca.",
  "nl": "Een luchtig inrichtingsconcept voor een grotere villa aan de Costa Blanca."
 },
 "Et solfylt utendørskonsept for terrasse og avslapning.": {
  "de": "Ein sonniges Outdoor-Konzept für Terrasse und Entspannung.",
  "fr": "Un concept de mobilier extérieur ensoleillé pour la terrasse et la détente.",
  "sv": "Ett soligt utomhuskoncept för terrass och avkoppling.",
  "nl": "Een zonnig buitenconcept voor terras en ontspanning."
 },
 "Slitesterkt og stilrent møbleringseksempel for ferieutleie.": {
  "de": "Robustes und stilvolles Einrichtungskonzept für Ferienvermietung.",
  "fr": "Un concept d’ameublement résistant et élégant pour la location de vacances.",
  "sv": "Slitstarkt och stilrent inredningsexempel för semesteruthyrning.",
  "nl": "Een duurzaam en stijlvol inrichtingsconcept voor vakantieverhuur."
 },
 "Stue": {
  "de": "Wohnzimmer",
  "fr": "Salon",
  "sv": "Vardagsrum",
  "nl": "Woonkamer"
 },
 "Spisestue": {
  "de": "Esszimmer",
  "fr": "Salle à manger",
  "sv": "Matsal",
  "nl": "Eetkamer"
 },
 "Soverom": {
  "de": "Schlafzimmer",
  "fr": "Chambre",
  "sv": "Sovrum",
  "nl": "Slaapkamer"
 },
 "Uteplass": {
  "de": "Außenbereich",
  "fr": "Terrasse",
  "sv": "Uteplats",
  "nl": "Buitenruimte"
 },
 "Sofa": {
  "de": "Sofa",
  "fr": "Canapé",
  "sv": "Soffa",
  "nl": "Bank"
 },
 "Salongbord": {
  "de": "Couchtisch",
  "fr": "Table basse",
  "sv": "Soffbord",
  "nl": "Salontafel"
 },
 "TV-benk": {
  "de": "TV-Möbel",
  "fr": "Meuble TV",
  "sv": "TV-bänk",
  "nl": "Tv-meubel"
 },
 "Belysning": {
  "de": "Beleuchtung",
  "fr": "Éclairage",
  "sv": "Belysning",
  "nl": "Verlichting"
 },
 "Spisebord": {
  "de": "Esstisch",
  "fr": "Table à manger",
  "sv": "Matbord",
  "nl": "Eettafel"
 },
 "4 stoler": {
  "de": "Vier Stühle",
  "fr": "Quatre chaises",
  "sv": "Fyra stolar",
  "nl": "Vier stoelen"
 },
 "Dobbeltseng": {
  "de": "Doppelbett",
  "fr": "Lit double",
  "sv": "Dubbelsäng",
  "nl": "Tweepersoonsbed"
 },
 "Nattbord": {
  "de": "Nachttisch",
  "fr": "Table de chevet",
  "sv": "Sängbord",
  "nl": "Nachtkastje"
 },
 "Lamper": {
  "de": "Lampen",
  "fr": "Lampes",
  "sv": "Lampor",
  "nl": "Lampen"
 },
 "Sofagruppe": {
  "de": "Sofagarnitur",
  "fr": "Ensemble de canapés",
  "sv": "Soffgrupp",
  "nl": "Zithoek"
 },
 "Dekor": {
  "de": "Dekoration",
  "fr": "Décoration",
  "sv": "Dekor",
  "nl": "Decoratie"
 },
 "6 stoler": {
  "de": "Sechs Stühle",
  "fr": "Six chaises",
  "sv": "Sex stolar",
  "nl": "Zes stoelen"
 },
 "Senger": {
  "de": "Betten",
  "fr": "Lits",
  "sv": "Sängar",
  "nl": "Bedden"
 },
 "Utendørs sofagruppe": {
  "de": "Outdoor-Sofagarnitur",
  "fr": "Salon de jardin",
  "sv": "Soffgrupp för utomhusbruk",
  "nl": "Loungeset voor buiten"
 },
 "Sofabord": {
  "de": "Beistelltisch",
  "fr": "Table d’appoint",
  "sv": "Soffbord",
  "nl": "Bijzettafel"
 },
 "Spisestoler": {
  "de": "Esszimmerstühle",
  "fr": "Chaises de salle à manger",
  "sv": "Matstolar",
  "nl": "Eetkamerstoelen"
 },
 "Puter": {
  "de": "Kissen",
  "fr": "Coussins",
  "sv": "Kuddar",
  "nl": "Kussens"
 },
 "Spiseplass": {
  "de": "Essbereich",
  "fr": "Coin repas",
  "sv": "Matplats",
  "nl": "Eethoek"
 },
 "Gardiner": {
  "de": "Vorhänge",
  "fr": "Rideaux",
  "sv": "Gardiner",
  "nl": "Gordijnen"
 },
 "Dette er en fiktiv demonstrasjonspakke for å vise hvordan møbelkatalogen fungerer. Bilder, produkter og eksempelpris representerer ikke et faktisk tilbud.": {
  "de": "Dies ist ein fiktives Demopaket, das die Funktion des Möbelkatalogs zeigt. Bilder, Produkte und Beispielpreis sind kein tatsächliches Angebot.",
  "fr": "Ce pack fictif illustre le fonctionnement du catalogue de mobilier. Les images, produits et prix indicatifs ne constituent pas une offre réelle.",
  "sv": "Detta är ett fiktivt demonstrationspaket som visar hur möbelkatalogen fungerar. Bilder, produkter och exempelpris är inte ett verkligt erbjudande.",
  "nl": "Dit fictieve demopakket laat zien hoe de meubelcatalogus werkt. Afbeeldingen, producten en voorbeeldprijs vormen geen echt aanbod."
 },
 "DEMO · Kun eksempel": {
  "de": "DEMO · Nur Beispiel",
  "fr": "DÉMO · Exemple uniquement",
  "sv": "DEMO · Endast exempel",
  "nl": "DEMO · Alleen voorbeeld"
 },
 "Farger, tekstiler og utførelse kan illustreres som tilvalg.": {
  "de": "Farben, Textilien und Ausführungen können als Optionen dargestellt werden.",
  "fr": "Les couleurs, textiles et finitions peuvent être illustrés en option.",
  "sv": "Färger, textilier och utförande kan visas som tillval.",
  "nl": "Kleuren, stoffen en afwerkingen kunnen als opties worden getoond."
 },
 "Eksempel på informasjon om levering og montering. Ingen faktisk leveranse tilbys.": {
  "de": "Beispielinformationen zu Lieferung und Montage. Es wird keine tatsächliche Lieferung angeboten.",
  "fr": "Exemple d’informations sur la livraison et l’installation. Aucune livraison réelle n’est proposée.",
  "sv": "Exempel på information om leverans och montering. Ingen verklig leverans erbjuds.",
  "nl": "Voorbeeldinformatie over levering en montage. Er wordt geen echte levering aangeboden."
 },
 "Er dette en ekte pakke?": {
  "de": "Ist dies ein echtes Paket?",
  "fr": "S’agit-il d’un pack réel ?",
  "sv": "Är detta ett riktigt paket?",
  "nl": "Is dit een echt pakket?"
 },
 "Nei. Dette er en demopakke som viser design og funksjoner.": {
  "de": "Nein. Dies ist ein Demopaket zur Darstellung des Designs und der Funktionen.",
  "fr": "Non. Ce pack de démonstration illustre le design et les fonctionnalités.",
  "sv": "Nej. Detta är ett demopaket som visar design och funktioner.",
  "nl": "Nee. Dit is een demopakket dat het ontwerp en de functies toont."
 }
};

function demoMaps(p){
 return [p.title,p.summary,p.description,p.delivery?.description,...(p.highlights||[]).map(x=>x.text),...(p.options||[]).map(x=>x.text),...(p.faq||[]).flatMap(x=>[x.question,x.answer]),...(p.rooms||[]).flatMap(r=>[r.title,...(r.items||[]).map(i=>i.label)])].filter(x=>x&&typeof x==='object'&&!Array.isArray(x));
}
export function fillOriginalDemoTranslations(site,catalog=furnitureCatalog(site)){
 const candidates=(catalog.packages||[]).filter(p=>p.isDemo===true&&p.id==='package-'+p.slug&&p.supplierId==='supplier-demo-studio'&&furnitureDemoDefinitions.some(d=>d.slug===p.slug));
 if(!candidates.length)return;
 const reference={...site,languages:[{code:'no'},{code:'en'},{code:'es'}],defaultLanguage:'no'};
 const originals=emptyFurnitureCatalog();seedFurnitureDemoCatalog(reference,originals,{localize:false});
 for(const p of candidates){
  const original=originals.packages.find(x=>x.slug===p.slug);
  if(!original)continue;
  const source=new Map(demoMaps(original).map(x=>[x.no,x]));
  for(const map of demoMaps(p)){
   const old=source.get(map.no),translations=demoTranslations[map.no];
   if(!old||!translations||['en','es'].some(l=>map[l]&&map[l]!==old[l]))continue;
   for(const lang of locales(site))if(translations[lang]&&!Object.hasOwn(map,lang))map[lang]=translations[lang];
  }
 }
}
