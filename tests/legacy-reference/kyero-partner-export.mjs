/** Explicit public export of approved OWN listings. No supplier redistribution. */
import {buildOwnFeed} from './property-owned-feed.mjs';
import {parseTree} from '../../designer/core/property-xml.mjs';
import {markingFor,ownSource} from './property-markings.mjs';
import {readDraftImage} from './property-draft-images.mjs';
import {validateOfficialKyero} from '../../designer/core/kyero-schema.mjs';
import {assertFeedUrl} from './property-sync.mjs';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const node=n=>`<${n.name}${Object.entries(n.attrs||{}).map(([k,v])=>` ${k}="${esc(v)}"`).join('')}>${esc(n.parts.join('').trim())}${n.children.map(node).join('')}</${n.name}>`;
const child=(n,k)=>n.children.find(x=>x.name===k);
const value=(n,k)=>child(n,k)?.parts.join('').trim()||'';
const languages=new Set('de da en es fi fr it nl no pl pt ru sv'.split(' '));
async function jpeg(bytes){const {default:sharp}=await import('sharp');return sharp(bytes,{limitInputPixels:45_000_000,failOn:'error'}).flatten({background:'#ffffff'}).jpeg({quality:90}).toBuffer();}
export async function buildPartnerFeed({root,site,origin,slug='egne-boliger',validate=validateOfficialKyero,convert=jpeg,readImage=readDraftImage}){
 const u=new URL(assertFeedUrl(origin));if(u.pathname!=='/'||u.search)throw Error('Oppgi nettstedets HTTPS-domene uten sti.');
 if(!/^[a-z][a-z0-9-]{0,39}$/.test(slug))throw Error('Ugyldig feednavn. Bruk små bokstaver, tall og bindestrek.');
 const originals=['Existing','New'].map(c=>buildOwnFeed(site,c));const original={photos:originals.flatMap(f=>f.photos)};if(!originals.some(f=>f.bytes))throw Error('Ingen klargjorte egne boliger.');
 const nodes=originals.flatMap(f=>f.bytes?parseTree(f.bytes.toString()).children.filter(n=>n.name==='property'):[]);const prefix=`feeds/${slug}`,entries=[],out=[];let total=0;
 for(const n of nodes){const id=value(n,'id'),record=site.propertyDrafts.items.find(r=>r.id===id),m=markingFor(site,value(n,'new_build')==='1'?'new--wset-egne-boliger':ownSource,id);if(!m.visible||m.status!=='available')continue;
  child(n,'date').parts=[new Date(record.publication.updatedAt).toISOString().slice(0,19).replace('T',' ')];
  for(const container of ['surface_area','energy_rating']){const c=child(n,container);if(c){c.children=c.children.filter(x=>x.parts.join('').trim());if(!c.children.length)n.children=n.children.filter(x=>x!==c);}}
  // The public Kyero v3 XSD does not define WSET's optional localized title.
  n.children=n.children.filter(x=>!['title','wset_feature_text'].includes(x.name));
  const desc=child(n,'desc');desc.children=desc.children.filter(x=>languages.has(x.name));if(!desc.children.length)throw Error('En egen bolig mangler beskrivelse på et Kyero-støttet språk.');
  const imgs=child(n,'images');if(imgs.children.length>50)throw Error('En egen bolig har over 50 bilder. Reduser utvalget før eksport.');
  for(const im of imgs.children){const originalPath=value(im,'url'),photo=original.photos.find(p=>p.path===originalPath&&p.propertyId===id);if(!photo)throw Error('Ukjent boligbilde.');const name=`${prefix}/images/${id}/${photo.file.replace(/\.webp$/,'.jpg')}`,bytes=await convert(await readImage(root,photo.file,id,photo.role));if(!Buffer.isBuffer(bytes)||!bytes.length||bytes.length>15*1024*1024)throw Error('Konvertering av boligbilde feilet.');total+=bytes.length;if(total>300*1024*1024||entries.length>=4500)throw Error('Partnerfeed overskrider eksportgrensen.');entries.push({name,bytes});child(im,'url').parts=[u.origin+'/'+name];}
  out.push(n);
 }
 if(!out.length)throw Error('Ingen tilgjengelige, synlige egne boliger. Tom feed er ikke eksportert.');
 const xml=Buffer.from('<?xml version="1.0" encoding="UTF-8"?>\n<root><kyero><feed_version>3</feed_version></kyero>\n'+out.map(node).join('\n')+'\n</root>\n');
 const verification=await validate(xml);if(!verification?.schemaSha256)throw Error('Offisiell XSD-validering mangler.');
 entries.push({name:prefix+'/properties.xml',bytes:xml});return {entries,count:out.length,url:u.origin+'/'+prefix+'/properties.xml',verification};
}

export {buildNativePartnerFeed,buildNativeCategoryArchive} from '../../designer/core/native-property-export.mjs';
