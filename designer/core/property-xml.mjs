/** Strict, network-free universal XML reader for locally selected files.
 * No DTD, external entities, namespaces, processing instructions or network fetch.
 * Format detection is based on the feed header; unknown property fields are retained privately. */
import {normalizeKyeroRecord} from '../engines/cbpm-astro-v1/lib/property-model.mjs';
// Explicit resource protection; no listing/image/language count limits.
export const MAX_PROPERTY_XML_BYTES=(()=>{const n=Number(process.env.WSET_PROPERTY_XML_MAX_BYTES);return Number.isSafeInteger(n)&&n>=25*1024*1024?n:128*1024*1024;})();
function entities(s){if(/&(?!(?:#(?:x[0-9a-fA-F]+|[0-9]+)|amp|lt|gt|quot|apos);)/.test(s))throw Error('Ukjent eller uavsluttet XML-entitet.');return s.replace(/&(#(?:x[0-9a-fA-F]+|[0-9]+)|amp|lt|gt|quot|apos);/g,(_,v)=>{
 if(v==='amp')return '&';if(v==='lt')return '<';if(v==='gt')return '>';if(v==='quot')return '"';if(v==='apos')return "'";
 const n=v[1]==='x'?parseInt(v.slice(2),16):parseInt(v.slice(1),10);
 if(n===0||n>0x10ffff||(n>=0xd800&&n<=0xdfff))throw Error('Ugyldig XML-tegnreferanse.');
 return String.fromCodePoint(n);
 });}
export function parseTree(xml,{spans=false}={}){
 if(typeof xml!=='string'||Buffer.byteLength(xml)>MAX_PROPERTY_XML_BYTES)throw Error('XML-fil overskrider konfigurert sikkerhetsgrense (byte).');
 if(/<!\s*(?:DOCTYPE|ENTITY)/i.test(xml))throw Error('DOCTYPE og ENTITY er ikke tillatt i XML-filer.');
 const tree={name:'#document',children:[],parts:[]},stack=[tree];let pos=0;
 while(pos<xml.length){
  if(xml[pos]!=='<'){
   const end=xml.indexOf('<',pos),to=end<0?xml.length:end;
   stack.at(-1).parts.push(entities(xml.slice(pos,to)));pos=to;continue;
  }
  if(xml.startsWith('<!--',pos)){const end=xml.indexOf('-->',pos+4);if(end<0)throw Error('Uavsluttet XML-kommentar.');pos=end+3;continue;}
  if(xml.startsWith('<![CDATA[',pos)){const end=xml.indexOf(']]>',pos+9);if(end<0)throw Error('Uavsluttet CDATA.');stack.at(-1).parts.push(xml.slice(pos+9,end));pos=end+3;continue;}
  if(xml.startsWith('<?xml',pos)&&pos<3){const end=xml.indexOf('?>',pos+5);if(end<0)throw Error('Ugyldig XML-deklarasjon.');pos=end+2;continue;}
  if(xml.startsWith('<!',pos)||xml.startsWith('<?',pos))throw Error('Ustøttet XML-direktiv.');
  let end=pos+1,quote=null;for(;end<xml.length;end++){const c=xml[end];if(quote){if(c===quote)quote=null;}else if(c==='"'||c==="'")quote=c;else if(c==='>')break;}
  if(end===xml.length)throw Error('Uavsluttet XML-element.');
  const tokenStart=pos,token=xml.slice(pos+1,end).trim();pos=end+1;
  if(token.startsWith('/')){
   const name=token.slice(1).trim();if(stack.length<2||name!==stack.at(-1).name)throw Error('Ubalanserte XML-elementer.');
   const closed=stack.pop();if(spans){closed.closeStart=tokenStart;closed.end=pos;}continue;
  }
  const selfClosing=token.endsWith('/'),inner=selfClosing?token.slice(0,-1).trim():token;
  const match=/^([A-Za-z_][A-Za-z0-9_.-]*)([\s\S]*)$/.exec(inner);if(!match)throw Error('Ugyldig XML-element.');
  const attrs=Object.create(null);let rest=match[2];
  while(rest.trim()){
   const a=/^\s+([A-Za-z_][A-Za-z0-9_.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/.exec(rest);
   if(!a||Object.hasOwn(attrs,a[1]))throw Error('Ugyldig XML-attributt.');attrs[a[1]]=entities(a[2]??a[3]);rest=rest.slice(a[0].length);
  }
  if(stack.length>64)throw Error('XML-filen er for kompleks.');
  const current={name:match[1],attrs,parts:[],children:[]};if(spans){current.start=tokenStart;current.openEnd=pos;if(selfClosing){current.closeStart=pos;current.end=pos;}}stack.at(-1).children.push(current);
  if(!selfClosing)stack.push(current);
 }
 if(stack.length!==1||tree.children.length!==1||tree.parts.join('').trim())throw Error('XML-filen er ikke gyldig eller har flere rotelementer.');
 return tree.children[0];
}
const first=(x,name)=>x?.children?.find(e=>e.name===name);
const all=(x,name)=>x?.children?.filter(e=>e.name===name)||[];
const value=(x,name)=>first(x,name)?.parts.join('').trim()||'';
/** Detect the header, not provider name, file name or URL. */
export function detectPropertyFormat(root){
 if(typeof root==='string')root=parseTree(root);
 const headers=root.children.filter(n=>['kyero','redsp'].includes(n.name));
 if(root.name!=='root'||headers.length!==1||all(headers[0],'feed_version').length!==1)throw Error('Ukjent eller tvetydig XML-feedformat (Kyero v3, RedSP v3/v4).');
 const key=headers[0].name+'-'+value(headers[0],'feed_version');
 if(!['kyero-3','redsp-3','redsp-4'].includes(key))throw Error('Ustøttet XML-feedformat: '+key);
 return key;
}
const make=(name,parts=[],children=[])=>({name,attrs:{},parts,children});
const copyAs=(name,node)=>node?{...structuredClone(node),name}:null;
const fields=(p,name)=>Object.fromEntries((first(p,name)?.children||[]).map(n=>[n.name,n.parts.join('').trim()]));
const strings=(p,name)=>all(first(p,name),'feature').map(n=>n.parts.join('').trim()).filter(Boolean);
const mapNum=(v,{zero=false}={})=>{if(v==null||String(v).trim()==='')return null;const n=Number(v);return Number.isFinite(n)&&n>=0&&(zero||n!==0)?n:null;};
const flag=v=>v==='1'?true:v==='0'?false:null;
const dates=v=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(v)||v<'1900-01-01')return null;const d=new Date(v+'T00:00:00Z');return Number.isFinite(+d)&&d.toISOString().slice(0,10)===v?v:null;};
const featureNumber=(features,pattern)=>{for(const f of features){const m=pattern.exec(f);if(m)return mapNum(m[1]);}return null;};
export const restrictionFields=['mandatory_contract','website','national_portals','international_portals','social_networks','only_intl_clients'];
export function publicationRestricted(node){if(value(node,'wset_feed_restricted')==='1')return true;const r=first(node,'restrictions');return !!r&&(all(node,'restrictions').length!==1||r.parts.join('').trim()!==''||!r.children.length||r.children.some(n=>!restrictionFields.includes(n.name)||(!['0','1'].includes(n.parts.join('').trim())||n.parts.join('').trim()!=='0'&&!['national_portals','international_portals','social_networks'].includes(n.name))||n.children.length)||restrictionFields.some(k=>all(r,k).length!==1));}
/** Backwards compatible XML projection: retain known extension fields; V4 gets
 * legacy town/province/surface_area/pool aliases and legacy text features. */
export function canonicalPropertyNode(p,format){
 if(format==='kyero-3')return p;
 const n=structuredClone(p),add=(name,node)=>{if(node&&!first(n,name))n.children.push(copyAs(name,node));};
 if(first(n,'wset_feed_format')){first(n,'wset_feed_format').parts=[format];first(n,'wset_feed_format').children=[];}else add('wset_feed_format',make('wset_feed_format',[format]));
 if(format!=='redsp-4')return n;
 for(const k of ['town','province','postal_code'])add(k,first(first(p,'address'),k));
 add('location_detail',first(p,'location_detail_1'));add('pool',first(first(p,'pools'),'pool'));
 const surface=first(n,'surface_area');if(surface)for(const [a,b] of [['built','built_m2'],['plot','plot_m2']])if(!first(surface,a)&&first(surface,b))surface.children.push(copyAs(a,first(surface,b)));
 const f=first(n,'features');if(f){for(const item of [...f.children])if(["Air_Conditioning","Appliances","Armored_Door","bbq","corner","coworking","domotics","electric_blinds","furnished","games_room","garden","gated","gym","heating","jacuzzi","laundry_room","lift","patio","safe_box","solarium","spa","storage"].includes(item.name)&&!item.children.length&&item.parts.join('').trim()==='1')f.children.push(make('feature',[item.name.replaceAll('_',' ')]));for(const item of strings(p,'extra_features'))f.children.push(make('feature',[item]));}
 return n;
}
export function normalizePropertyNode(p,{sourceCode='redsp',format='kyero-3'}={}){
 const n=canonicalPropertyNode(p,format),effectiveFormat=format==='kyero-3'&&['redsp-3','redsp-4'].includes(value(n,'wset_feed_format'))?value(n,'wset_feed_format'):format,s=first(n,'surface_area'),loc=first(n,'location');
 const images=all(first(n,'images'),'image').map(x=>({id:x.attrs.id,url:value(x,'url'),tags:all(first(x,'tags'),'tag').map(t=>t.parts.join('').trim())}));
 const raw={id:value(n,'id'),ref:value(n,'ref'),date:value(n,'date'),price:value(n,'price'),currency:value(n,'currency'),price_freq:value(n,'price_freq'),new_build:value(n,'new_build'),type:value(n,'type'),town:value(n,'town'),province:value(n,'province'),country:value(n,'country'),location_detail:value(n,'location_detail'),beds:value(n,'beds'),baths:value(n,'baths'),pool:value(n,'pool'),location:{latitude:value(loc,'latitude'),longitude:value(loc,'longitude')},surface_area:{built:value(s,'built'),plot:value(s,'plot')},energy_rating:fields(n,'energy_rating'),desc:fields(n,'desc'),features:strings(n,'features'),images};
 const out=normalizeKyeroRecord(raw,{sourceCode}),f=raw.features;
 const number=(key,re)=>mapNum(value(s,key)||value(n,key))??(re?featureNumber(f,re):null);
 const developmentRef=value(n,'development_ref');
 out.identity.developmentRef=developmentRef||null;
 // Group key is scoped to the persistent supplier source, never URL or display name.
 out.identity.developmentKey=developmentRef?JSON.stringify([sourceCode.replace(/^(?:new|existing)--/,''),developmentRef]):null;
 Object.assign(out.listing,{priceTo:mapNum(value(n,'price_to')),partOwnership:flag(value(n,'part_ownership')),leasehold:flag(value(n,'leasehold')),costa:value(n,'costa')||null,postalCode:value(n,'postal_code')||null,address:fields(n,'address'),locationDetail2:value(n,'location_detail_2')||null,bedsSingle:mapNum(value(n,'beds_single'),{zero:true}),bedsDouble:mapNum(value(n,'beds_double'),{zero:true}),toilets:mapNum(value(n,'toilets_wc'),{zero:true}),floor:/^-?\d+$/.test(value(n,'floor'))?Number(value(n,'floor')):null,numberOfFloors:mapNum(value(n,'number_of_floors')),orientation:value(n,'orientation')||null,keyReady:flag(value(n,'key_ready')),showHouse:flag(value(n,'show_house')),offPlan:flag(value(n,'off_plan')),deliveryDate:dates(value(n,'delivery_date')),yearBuild:mapNum(value(n,'year_build')),monthsToDeliver:mapNum(value(n,'months_to_deliver'),{zero:true}),usableArea:number('usable_living_area_m2',/Useable Build Space:\s*([\d.]+)/i),terraceArea:number('terrace_m2',/Terrace:\s*([\d.]+)/i),solariumArea:number('solarium_area_m2',/Solarium:\s*([\d.]+)/i),gardenArea:number('garden_m2'),undergroundArea:number('underground_m2'),privatePool:flag(value(first(n,'pools'),'private_pool'))??(f.includes('Private Pool')?true:null),communalPool:flag(value(first(n,'pools'),'communal_pool'))??(f.includes('Communal Pool')?true:null),parkingSpaces:mapNum(value(first(n,'parking'),'number_of_parking_spaces'),{zero:true})??featureNumber(f,/Number of Parking Spaces:\s*([\d.]+)/i),garageSpaces:mapNum(value(first(n,'parking'),'number_of_garage_spaces'),{zero:true}),distanceToBeach:number('distance_to_beach_m',/Beach:\s*([\d.]+)/i)??mapNum(value(first(n,'distances'),'distance_to_beach_m')),distanceToAirport:mapNum(value(first(n,'distances'),'distance_airport_m'))??featureNumber(f,/Airport:\s*([\d.]+)/i),distanceToGolf:mapNum(value(first(n,'distances'),'distance_golf_m')),distanceToAmenities:mapNum(value(first(n,'distances'),'distance_amenities_m'))??featureNumber(f,/Shops:\s*([\d.]+)/i)});
 if(out.listing.yearBuild!==null&&out.listing.yearBuild<1900)out.listing.yearBuild=null;
 if(out.listing.monthsToDeliver!==null&&out.listing.monthsToDeliver>120)out.listing.monthsToDeliver=null; // implausible supplier placeholder, raw retained
 if(out.listing.priceTo!==null&&out.listing.priceTo<out.listing.price)out.listing.priceTo=null;
 out.featureText=/(?:^|--)(?:wset-egne-boliger)$/.test(sourceCode||'')?Object.fromEntries(Object.entries(fields(n,'wset_feature_text')).filter(([k,v])=>/^[a-z]{2,3}(?:-[a-zA-Z0-9]{2,8})*$/.test(k)&&v.length<=6000)):{};out.titles=Object.fromEntries(Object.entries(fields(n,'title')).filter(([k,v])=>/^[a-z]{2,3}(?:-[a-zA-Z0-9]{2,8})*$/.test(k)&&v));out.structuredFeatures=Object.fromEntries(Object.entries(fields(n,'features')).filter(([k])=>k!=='feature').map(([k,v])=>[k,flag(v)??v]));out.categories=Object.fromEntries(Object.entries(fields(n,'category')).map(([k,v])=>[k,flag(v)??v]));out.views=Object.fromEntries(Object.entries(fields(n,'views')).map(([k,v])=>[k,flag(v)??v]));out.restrictions=fields(n,'restrictions');out.publicationRestricted=publicationRestricted(n)||(effectiveFormat==='redsp-4'&&!first(n,'restrictions'));
 out.extraFeatures=strings(n,'extra_features');out.feedFormat=effectiveFormat;
 out.media=first(n,'media')?structuredClone(first(n,'media')):null;
 // Full original element retained privately (including unknown attributes and fields).
 out.sourceData=structuredClone(p);
 for(const image of out.images){const original=images[image.order];image.tags=original?.tags||[];}
 return out;
}
export function parsePropertyFeed(xml,{sourceCode='redsp'}={}){
 const root=parseTree(xml),format=detectPropertyFormat(root),originalNodes=all(root,'property');
 if(root.parts.join('').trim()||root.children.some(n=>!['kyero','redsp','agent','property'].includes(n.name)))throw Error('Ukjent eller tvetydig XML-struktur.');
 if(!originalNodes.length&&root.children.some(n=>!['kyero','redsp'].includes(n.name)))throw Error('Tom XML må være et entydig snapshot, ikke en feilrespons.');
 const seen=new Set(),rows=[],nodes=[];
 for(const p of originalNodes){
  const keys=p.children.map(n=>n.name);if(new Set(keys).size!==keys.length)throw Error('Dupliserte XML-felt.');
  const row=normalizePropertyNode(p,{sourceCode,format}),id=row.identity.externalId;
  if(seen.has(id))throw Error('XML inneholder duplikat-ID: '+id);seen.add(id);rows.push(row);nodes.push(canonicalPropertyNode(p,format));
 }
 return {format,rows,nodes};
}
/** Legacy internal API. Strict Kyero header for already-published files; raw
 * supplier XML uses parsePropertyFeed. Extensions in managed Kyero XML persist. */
export function parseKyeroXML(xml,options={}){const parsed=parsePropertyFeed(xml,options);if(parsed.format!=='kyero-3')throw Error('Forventer Kyero v3 publiseringsformat.');return parsed.rows;}
export function exampleOwnXML(){return `<?xml version="1.0" encoding="UTF-8"?>
<root>
  <kyero><feed_version>3</feed_version></kyero>
  <property>
    <id>egen-001</id><ref>CBPM-001</ref>
    <date>2026-11-22</date><price>295000</price><currency>EUR</currency>
    <price_freq>sale</price_freq><new_build>0</new_build>
    <type>Apartment</type><town>Torrevieja</town><province>Alicante</province><country>Spain</country>
    <beds>2</beds><baths>1</baths><pool>0</pool>
    <surface_area><built>75</built><plot>0</plot></surface_area>
    <desc><no><![CDATA[Beskrivelse av egen eiendom.]]></no><en><![CDATA[Your property description.]]></en></desc>
    <features><feature>Terrace</feature></features>
    <images><image id="1"><url>images/CBPM-001/01.webp</url></image></images>
  </property>
</root>
`;}

/** Physical server XML filename contract mirrors cbpmSyncSourceCodeFromFilename.
 * Local file-generation rules remain unchanged. */
export const validServerXmlFilename=n=>typeof n==='string'&&/^[a-z][a-z0-9 _-]{0,63}\.xml$/i.test(n)&&!/[\r\n]/.test(n);
