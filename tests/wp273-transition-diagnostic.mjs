import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,rm,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {parseTree,parsePropertyFeed} from '../designer/core/property-xml.mjs';
import {validateSnapshot,saveUrlSource,syncUrlSource,listImportQueue,approveUrlProperty,acceptUrlChanges,eligibleSupplierFields,groupFor,supplierTags,publicNode,patchSupplierFields} from './legacy-reference/property-url-feeds.mjs';
const text=(n,k)=>n?.children.find(c=>c.name===k)?.parts.join('').trim()||'';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const xml=n=>`<${n.name}${Object.entries(n.attrs||{}).map(([k,v])=>` ${k}="${esc(v)}"`).join('')}>${esc(n.parts.join('').trim())}${n.children.map(xml).join('')}</${n.name}>`;
const node=(name,v)=>({name,attrs:{},parts:[String(v)],children:[]});
const set=(p,k,v)=>{const n=p.children.find(n=>n.name===k);if(n){n.parts=[String(v)];n.children=[];}else p.children.push(node(k,v));};
const drop=(p,keys)=>{p.children=p.children.filter(n=>!keys.includes(n.name));};
const wrap=(kind,p)=>{const [name,version]=kind.split('-');return Buffer.from(`<root><${name}><feed_version>${version}</feed_version></${name}>${xml(p)}</root>`);};
const restriction=(p,value)=>{const r=p.children.find(n=>n.name==='restrictions');set(r,'website',value);};
const sample=async kind=>{const bytes=await readFile(new URL(`./fixtures/universal-property-feeds/${kind}.xml`,import.meta.url));const root=parseTree(bytes.toString());return root.children.filter(n=>n.name==='property'&&text(n,'price_freq')==='sale').filter(n=>{try{publicNode(validateSnapshot(wrap(kind,n)).nodes[0]);return true;}catch{return false;}});};
const setup=async (kind,original,description)=>{const root=await mkdtemp(join(tmpdir(),'wset-step1-'));const s=await saveUrlSource(root,{name:'Demo',url:'https://feeds.example.org/list.xml',autoPrice:false});const sync=async p=>syncUrlSource(root,s.code,{fetcher:async()=>wrap(kind,p)});const queue=async options=>(await listImportQueue(root,options)).rows;await sync(original);const {code,id,sha256}=(await queue())[0];await approveUrlProperty(root,{code,id,sha256,...(description===undefined?{}:{description})});const cat=text(original,'new_build')==='1'?'New':'Existing',path=join(root,'project','property-feeds',cat,s.code+'.xml');return {root,s,cat,path,sync,queue,read:()=>readFile(path),record:async()=>parsePropertyFeed((await readFile(path)).toString()).rows[0],close:()=>rm(root,{recursive:true,force:true})};};
const field=(p,k)=>p.children.find(c=>c.name===k);
const comparable=n=>n?xml(n):null;
// Exercise the actual approval -> sync -> import queue -> update path against every mutable field
// group occurring in the supplied DEMO feeds. Mandatory identity/offer/category/date and restrictions
// use separate tests below; this matrix is deliberately not just a string/regex test.
const base=async()=>{const p=structuredClone((await sample('redsp-4'))[0]);set(p,'date','2026-12-10 10:00:00');set(p,'id','STEP-1');set(p,'ref','STEP-REF');set(p,'new_build','1');return p;};

for(const mode of ['restriction','rent','category'])test('diagnostic: '+mode,async()=>{const p=await base(),c=await setup('redsp-4',p);try{const fresh=structuredClone(p);set(fresh,'date','2026-12-11 10:00:00');if(mode==='restriction')restriction(fresh,1);else if(mode==='rent')set(fresh,'price_freq','month');else set(fresh,'new_build','0');const result=await c.sync(fresh);const rec=await c.record();const queue=await c.queue();console.log(JSON.stringify({mode,reportedRestricted:result.restricted,storedPublicationRestricted:rec.publicationRestricted,storedId:rec.identity.externalId,storedNewBuild:rec.listing?.newBuild,queue:queue.map(row=>({id:row.id,type:row.changeType,category:row.category,restricted:row.publicationRestricted,bulkAction:row.bulkAction}))}));assert.equal(rec.identity.externalId,'STEP-1');}finally{await c.close();}});
