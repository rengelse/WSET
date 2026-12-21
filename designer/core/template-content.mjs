/** Explicit opt-in import of ordinary editable content from the exact licensed
 * active template archive. Never reads or replaces the customer's content as a template. */
import {createHash} from 'node:crypto';
import {open,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {readBoundedZipFile,readSafeProjectZipEntries} from './project-archive.mjs';
import {safeProjectPath,readSafeProjectFile} from './safe-project-path.mjs';
import {safeId,safeAssetPath,validateSiteProject} from '../engines/cbpm-astro-v1/lib/site-project.mjs';
import {bindRecordImage} from './media-references.mjs';
import {validateTemplateDescriptor} from './template-contract.mjs';
import {entriesForSite} from '../engines/cbpm-astro-v1/lib/i18n-core.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const sectionTypes=new Set(['hero','text','imageText','gallery','cta','services','projects','reviews','team']);
const clone=structuredClone;
const normalized=t=>String(t||'').normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
const titleValues=t=>typeof t==='string'?[t]:Object.values(t||{}).filter(v=>typeof v==='string');
const sameTitle=(a,b)=>{const values=new Set(titleValues(b).map(normalized).filter(Boolean));return titleValues(a).some(v=>values.has(normalized(v)));};
const duplicate=(items,item,kind)=>items.some(r=>r.id===item.id||(kind==='service'||r.type===item.type)&&sameTitle(r.title,item.title));
const copyFields=(item,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(item,k)).map(k=>[k,clone(item[k])]));
const sectionFields=['id','type','enabled','title','text','kicker','buttonText','imageAlt','image','imageRight','target','images','sectionBackground'];
const serviceFields=['id','type','img','icon','title','desc','items','enabled','isVisible','isSample','showOnHome','showOnServices'];
export async function loadTemplateContent(library,template){
 const list=await library.list();
 const candidates=list.items.filter(e=>isDeepStrictEqual(e.template,template)&&e.supported);
 if(list.complete===false||candidates.length!==1||list.conflicts?.some(e=>e.template.id===template.id&&e.template.templateVersion===template.templateVersion))throw Error('Aktiv malversjon må finnes entydig i malbiblioteket.');
 const entry=candidates[0],bytes=await readBoundedZipFile(await library.source(entry.key));
 if(sha(bytes)!==entry.digest)throw Error('Malversjonen er endret. Synkroniser og prøv igjen.');
 const files=new Map(readSafeProjectZipEntries(bytes).map(f=>[f.name,f.bytes]));
 const descriptor=validateTemplateDescriptor(JSON.parse(files.get('project/template.json').toString('utf8')));
 if(!isDeepStrictEqual(descriptor,template))throw Error('Malmetadata samsvarer ikke.');
 const seed=JSON.parse(files.get('project/website.json').toString('utf8'));
 return {seed,files,digest:entry.digest};
}
function choices(site,seed,{kind,pageId}){
 if(kind==='section'){
  if(!safeId(pageId)||pageId==='properties')throw Error('Ugyldig side for malinnhold.');
  const page=site.sitePages.find(p=>p.id===pageId);if(!page)throw Error('Fant ikke siden.');
  const candidates=seed.sitePages.find(p=>p.id===pageId)?.sections||[];
  return candidates.filter(s=>safeId(s.id)&&sectionTypes.has(s.type)&&!duplicate(page.sections,s,kind)&&(!s.target||site.sitePages.some(p=>p.id===s.target)));
 }
 if(kind==='service')return (seed.services||[]).filter(s=>safeId(s.id)&&!duplicate(site.services||[],s,kind)&&(site.categories?.some(c=>c.id===s.type)||seed.categories?.some(c=>c.id===s.type)));
 throw Error('Ugyldig type malinnhold.');
}
export function listTemplateContent(site,source,input){
 return {digest:source.digest,items:choices(site,source.seed,input).map(s=>({id:s.id,title:clone(s.title||{}),type:s.type,isSample:s.isSample===true,enabled:s.enabled!==false&&s.isVisible!==false,...(input.kind==='service'&&!site.categories?.some(c=>c.id===s.type)?{categoryTitle:clone(source.seed.categories.find(c=>c.id===s.type).title)}:{})}))};
}
export async function insertTemplateContent({root,site,source,kind,pageId,id,digest}){
 if(!safeId(id)||digest!==source.digest)throw Error('Malinnholdet er endret. Åpne velgeren på nytt.');
 const found=choices(site,source.seed,{kind,pageId}).find(s=>s.id===id);
 if(!found)throw Error('Oppføringen finnes allerede eller er ikke tilgjengelig i aktiv mal.');
 const next=clone(site),item=copyFields(found,kind==='section'?sectionFields:serviceFields);
 const planned=new Map(),created=[];let addedCategory=null;
 async function image(src){
  if(!safeAssetPath(src))throw Error('Ugyldig bildefil i malen.');
  const bytes=source.files.get('public'+src);if(!bytes?.length)throw Error('Bildefil mangler i malen: '+src);
  const hash=sha(bytes);
  let dest=src;
  for(let attempt=0;attempt<2;attempt++){
   const name='public'+dest;
   const prior=planned.get(name);if(prior){if(sha(prior)===hash)return dest;throw Error('Bildefilkonflikt i malen.');}
   try{const existing=await readSafeProjectFile(root,name,{maxBytes:65*1024*1024});if(sha(existing)===hash)return dest;}
   catch(e){if(e.code!=='ENOENT')throw e;planned.set(name,bytes);return dest;}
   dest='/assets/template-'+hash+src.slice(src.lastIndexOf('.'));
  }
  throw Error('Bildefilkonflikt. Ingen eksisterende bilder er overskrevet.');
 }
 try{
  if(kind==='section'){
   if(item.image||['hero','imageText'].includes(item.type))item.image=await image(item.image||(item.type==='hero'?'/assets/hero.webp':'/assets/hero-square.webp'));
   if(item.images)for(const g of item.images)g.src=await image(g.src);
   next.sitePages.find(p=>p.id===pageId).sections.push(item);
  }else{
   if(!next.categories?.some(c=>c.id===item.type)){
    const category=source.seed.categories.find(c=>c.id===item.type);
    addedCategory=copyFields(category,['id','title','enabled']);addedCategory.order=Math.max(0,...(next.categories||[]).map(c=>Number(c.order)||0))+10;(next.categories??=[]).push(addedCategory);
   }
   if(item.img){const path=source.seed.brand?.images?.[item.img]||'/assets/'+item.img+'.webp';const dest=await image(path);
    const key='media-'+sha(dest);
    if(next.brand?.images?.[key]&&next.brand.images[key]!==dest)throw Error('Bildereferansen finnes allerede med annen verdi.');
    bindRecordImage(next,item,dest);
   }
   item.order=Math.max(0,...(next.services||[]).map(x=>Number(x.order)||0))+10;
   (next.services??=[]).push(item);
  }
  // No false translations: if an enabled strict language lacks imported text,
  // retain the content as an editable draft until translated via existing UI.
  const prefix=kind==='section'?'sections.'+pageId+'.'+id+'.':'services.'+id+'.';
  const required=new Set([next.defaultLanguage,...next.languages.filter(l=>l.enabled!==false&&l.requiresComplete===true).map(l=>l.code)]);
  const missing=entry=>{
   const values=entry.index===undefined?entry.object[entry.field]:entry.object[entry.index];
   return titleValues(values).some(v=>v.trim())&&[...required].some(code=>!String(values?.[code]||'').trim());
  };
  const entries=entriesForSite(next);
  if(entries.some(e=>e.key.startsWith(prefix)&&missing(e))){item.enabled=false;if(kind==='service')item.isVisible=false;}
  if(addedCategory&&entries.some(e=>e.key==='categories.'+addedCategory.id+'.title'&&missing(e)))addedCategory.enabled=false;
  const validation=validateSiteProject(next,{root,checkAssets:false});
  if(!validation.ok)throw Error(validation.errors.join('\n'));
  const dir=await safeProjectPath(root,'public/assets',{kind:'directory',create:true});
  for(const [name,bytes] of planned){const dest=join(dir,name.slice('public/assets/'.length));
   const handle=await open(dest,'wx');created.push(dest);try{await handle.writeFile(bytes);await handle.sync();}finally{await handle.close();}
  }
  const full=validateSiteProject(next,{root});
  if(!full.ok)throw Error(full.errors.join('\n'));
  return {site:next,selection:kind==='section'?{pageId,sectionId:id}:null,record:kind==='service'?{collection:'services',id}:null,draft:item.enabled===false||item.isVisible===false||(kind==='service'&&next.categories.find(c=>c.id===item.type)?.enabled===false)};
 }catch(e){for(const path of created.reverse())await rm(path,{force:true});throw e;}
}
