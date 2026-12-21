/** Generates server parity vectors from the exact WSET XML update engine and supplied DEMO files.
 * Usage: node scripts/generate-xml-step1-parity.mjs /path/to/MAL/tests/fixtures/xml-step1-parity.json */
import {readFile,writeFile} from 'node:fs/promises';
import {parseTree} from '../designer/core/property-xml.mjs';
import {validateSnapshot,publicNode,supplierTags,groupFor,protectionFor,patchSupplierFields,patchSupplierRestriction} from '../designer/core/property-url-feeds.mjs';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const xml=n=>`<${n.name}${Object.entries(n.attrs||{}).map(([k,v])=>` ${k}="${esc(v)}"`).join('')}>${esc(n.parts.join('').trim())}${n.children.map(xml).join('')}</${n.name}>`;
const node=(name,v)=>({name,attrs:{},parts:[String(v)],children:[]});
const field=(p,k)=>p.children.find(c=>c.name===k),text=(p,k)=>field(p,k)?.parts.join('').trim()||'';
const set=(p,k,v)=>{const n=field(p,k);if(n){n.parts=[String(v)];n.children=[];}else p.children.push(node(k,v));};
const drop=(p,keys)=>{p.children=p.children.filter(n=>!keys.includes(n.name));};
const wrap=(kind,p)=>{const [name,version]=kind.split('-');return `<root><${name}><feed_version>${version}</feed_version></${name}>${xml(p)}</root>`;};
const valid=(kind,p)=>validateSnapshot(Buffer.from(wrap(kind,p))).nodes[0];
const policy=Object.fromEntries([...supplierTags].sort().map(k=>[k,{group:groupFor(k).sort(),protect:protectionFor(k).sort()}]));
const vectors=[];
const add=(name,kind,before,fresh,fields,{manual=false,restricted=false,fail=false,decision={}}={})=>{
 const old=publicNode(valid(kind,before));set(old,'wset_description_policy',manual?'manual':'supplier');const active=Buffer.from(wrap('kyero-3',old));const prior=restricted?patchSupplierRestriction(active,text(old,'id')):active;const expected=fail?null:patchSupplierFields(prior,text(old,'id'),publicNode(valid(kind,fresh)),fields).toString();vectors.push({name,format:kind,rawBefore:wrap(kind,before),rawFresh:wrap(kind,fresh),active:prior.toString(),fields,expected,decision});};
let v4;
for(const kind of ['kyero-3','redsp-3','redsp-4']){
 const raw=await readFile(new URL(`../tests/fixtures/universal-property-feeds/${kind}.xml`,import.meta.url),'utf8');const samples=parseTree(raw).children.filter(p=>p.name==='property'&&text(p,'price_freq')==='sale').filter(p=>{try{publicNode(valid(kind,p));return true;}catch{return false;}});if(kind==='redsp-4')v4=samples[0];const covered=new Set();
 for(const tag of supplierTags){if(['wset_feed_restricted','wset_feed_format','restrictions','price_freq'].includes(tag))continue;const group=groupFor(tag).sort(),key=group.join(',');if(covered.has(key))continue;const original=samples.find(p=>group.some(k=>field(p,k)));if(!original)continue;covered.add(key);const before=structuredClone(original),fresh=structuredClone(before);set(before,'date','2026-12-10 13:00:00');set(fresh,'date','2026-12-12 13:00:00');
  if(group.includes('price')){set(fresh,'price',123456);set(fresh,'currency',text(before,'currency')==='GBP'?'EUR':'GBP');drop(fresh,['price_to']);}else if(group.includes('town')){const address=field(fresh,'address');if(address){set(address,'town','Test City');drop(address,['address_number','address_detail','postal_code']);}if(field(fresh,'town'))set(fresh,'town','Test City');drop(fresh,['postal_code']);}else if(tag==='type')set(fresh,'type','Villa Test');else if(tag==='ref')set(fresh,'ref','TEST-NEW-REF');else drop(fresh,group);
  add(kind+':'+key,kind,before,fresh,group);
 }
}
const before=structuredClone(v4);set(before,'date','2026-12-10 13:00:00');const fresh=structuredClone(before);set(fresh,'date','2026-12-12 13:00:00');set(fresh,'year_build','2027');set(field(fresh,'desc'),'no','Ny leverandørtekst');
add('explicit restore from restriction','redsp-4',before,fresh,groupFor('wset_feed_restricted'),{restricted:true});
add('manual editorial text','redsp-4',before,fresh,['desc'],{manual:true,fail:true});
add('operator area override','redsp-4',before,fresh,groupFor('surface_area'),{decision:{fields:{built_area:150}},fail:true});
add('manual image approvals','redsp-4',before,fresh,['images'],{decision:{approvals:[]},fail:true});
add('incomplete price group','redsp-4',before,fresh,['currency'],{fail:true});
const older=structuredClone(fresh);set(older,'date','2026-12-01 00:00:00');add('stale facts','redsp-4',before,older,['year_build'],{fail:true});
if(!process.argv[2])throw Error('Output filename required.');await writeFile(process.argv[2],JSON.stringify({version:1,policy,vectors}));console.log(`${vectors.length} parity vectors written`);
