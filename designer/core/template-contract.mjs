/** Versioned design identity, independent of the archive and website engine.
 * Metadata is declarative only: never execute code or resolve paths from it.
 */
import {readSafeProjectFile} from './safe-project-path.mjs';
import {join} from 'node:path';
import {validateLayout} from './template-layout-contract.mjs';
import {bindProjectRenderer} from './reviewed-renderer.mjs';
import {installedRenderers} from './renderer-runtime.mjs';
export const TEMPLATE_SCHEMA='wset-template-v1';
export const TEMPLATE_PATH='project/template.json';
export const SUPPORTED_ENGINE='cbpm-astro-v1';
const slug=/^[a-z][a-z0-9-]{0,63}$/;
const version=/^\d+\.\d+\.\d+(?:-[a-zA-Z0-9]+(?:[.-][a-zA-Z0-9]+)*)?$/;
// Declarative, bounded SVG geometry only. No raw markup, URLs, events, CSS or executable attributes.
export function validateIconCatalog(value){
 const fail=()=>{throw Error('Ugyldig ikonregister i nettsidemalen.');};
 const plain=v=>v&&typeof v==='object'&&!Array.isArray(v);
 const idPattern=/^[a-z][a-z0-9-]{0,63}$/;
 if(!plain(value)||Object.keys(value).length!==2||value.version!==1||!Array.isArray(value.icons)||value.icons.length<1||value.icons.length>64||JSON.stringify(value).length>48000)fail();
 const seen=new Set(),icons=[];
 for(const entry of value.icons){
  if(!plain(entry)||Object.keys(entry).length!==3||typeof entry.id!=='string'||!idPattern.test(entry.id)||seen.has(entry.id)||!plain(entry.labels)||!Array.isArray(entry.shapes)||entry.shapes.length<1||entry.shapes.length>12)fail();
  seen.add(entry.id);const labels={};
  if(Object.keys(entry.labels).length!==3)fail();
  for(const lang of ['no','en','es']){const label=entry.labels[lang];if(typeof label!=='string'||!label.trim()||label.length>80||/[\x00-\x1f\x7f<>]/.test(label))fail();labels[lang]=label;}
  const shapes=entry.shapes.map(shape=>{
   if(!plain(shape)||!['path','circle','rect'].includes(shape.tag))fail();
   const required=shape.tag==='path'?['d']:shape.tag==='circle'?['cx','cy','r']:['x','y','width','height'];
   const optional=shape.tag==='rect'?['rx','ry','fill','stroke']:['fill','stroke'];
   if(Object.keys(shape).some(k=>!['tag',...required,...optional].includes(k))||required.some(k=>!Object.hasOwn(shape,k)))fail();
   const clean={tag:shape.tag};
   for(const k of [...required,...optional])if(Object.hasOwn(shape,k)){
    const v=shape[k];
    if(k==='d'){if(typeof v!=='string'||v.length===0||v.length>1800||!/^\s*[Mm][MmZzLlHhVvCcSsQqTtAa0-9.,+\-\s]*$/.test(v))fail();}
    else if(k==='fill'||k==='stroke'){if(!['none','currentColor'].includes(v))fail();}
    else if(typeof v!=='number'||!Number.isFinite(v)||Math.abs(v)>100||(['r','width','height','rx','ry'].includes(k)&&v<0))fail();
    clean[k]=v;
   }
   return clean;
  });
  icons.push({id:entry.id,labels,shapes});
 }
 return {version:1,icons};
}

// Validate only explicit icon edits against the active template. Legacy templates
// keep their existing field behavior; merely loading/switching does not rewrite values.
export function assertTemplateIconSelection(descriptor,command){
 if(command.action!=='collection:update'||command.field!=='icon'||!descriptor?.iconCatalog)return;
 if(command.collection!=='services'||typeof command.value!=='string'||!descriptor.iconCatalog.icons.some(i=>i.id===command.value))throw Error('Velg et ikon fra den aktive malen.');
}
export function validateTemplateDescriptor(value,{engine=SUPPORTED_ENGINE}={}){
 const fail=()=>{throw Error('Ugyldig eller ustøttet WSET-malkontrakt.');};
 if(!value||typeof value!=='object'||Array.isArray(value)||value.schema!==TEMPLATE_SCHEMA||value.contractVersion!==1||value.engine!==engine)fail();
 const {id,name,category,subcategory,templateVersion}=value;
 if(typeof category!=='string'||!slug.test(category)||typeof subcategory!=='string'||!slug.test(subcategory)||typeof id!=='string'||id.split('.').length!==2||id.split('.')[0]!==category||!slug.test(id.split('.')[1])||typeof name!=='string'||!name.trim()||name.length>120||/[\x00-\x1f\x7f]/.test(name)||typeof templateVersion!=='string'||templateVersion.length>80||!version.test(templateVersion))fail();
 let rendererProfile,layout,renderContract;
 if(Object.hasOwn(value,'layout')){if(category!=='property'||Object.hasOwn(value,'rendererProfile'))fail();layout=validateLayout(value.layout);}
 if(Object.hasOwn(value,'rendererProfile')){
  const p=value.rendererProfile;
  if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).length!==2||!Object.hasOwn(p,'id')||!Object.hasOwn(p,'version')||p.version!==1||category!=='property'||typeof p.id!=='string'||!/^property\.[a-z][a-z0-9-]{0,63}$/.test(p.id))fail();
  rendererProfile={id:p.id,version:1};
 }
 if(Object.hasOwn(value,'renderContract')){
  const c=value.renderContract;
  if(!layout||!c||typeof c!=='object'||Array.isArray(c)||Object.keys(c).length!==2)fail();
  if(c.version===1&&typeof c.pack==='string'&&slug.test(c.pack))renderContract={version:1,pack:c.pack};
  else if(c.version===2&&c.runtime==='isolated-js')renderContract={version:2,runtime:'isolated-js'};
  else fail();
 }
 const iconCatalog=Object.hasOwn(value,'iconCatalog')?validateIconCatalog(value.iconCatalog):null;
 if(iconCatalog&&renderContract?.version!==2)fail();
 let serviceVisibility;
 if(Object.hasOwn(value,'serviceVisibility')){
  const v=value.serviceVisibility;
  if(renderContract?.version!==2||!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).length!==2||v.version!==1||!Array.isArray(v.homeDefaultHidden)||v.homeDefaultHidden.length>100||v.homeDefaultHidden.some(id=>typeof id!=='string'||!(/^[a-z][a-z0-9-]{0,79}$/).test(id))||new Set(v.homeDefaultHidden).size!==v.homeDefaultHidden.length)fail();
  serviceVisibility={version:1,homeDefaultHidden:[...v.homeDefaultHidden]};
 }
 if(Object.hasOwn(value,'sectionPresentation')&&(value.sectionPresentation!==1||renderContract?.version!==2))fail();
 return {schema:TEMPLATE_SCHEMA,contractVersion:1,id,name,category,subcategory,templateVersion,engine,...(value.sectionPresentation===1?{sectionPresentation:1}:{}),...(renderContract?{renderContract}:{}),...(rendererProfile?{rendererProfile}:{}),...(layout?{layout}:{}),...(iconCatalog?{iconCatalog}:{}),...(serviceVisibility?{serviceVisibility}:{})};
}
export function assertSupportedTemplate(descriptor,{registry=installedRenderers}={}){
 const validated=validateTemplateDescriptor(descriptor);
 registry.resolve(validated);return validated;
}
export function parseTemplateDescriptor(bytes){
 try{return JSON.parse(bytes.toString('utf8'));}catch{throw Error('Ugyldig JSON i WSET-malkontrakt.');}
}
export function resolveTemplateDescriptor({descriptor,manifest,packageVersion,engine=SUPPORTED_ENGINE,catalogOnly=false,registry=installedRenderers}={}){
 const a=descriptor===undefined?null:validateTemplateDescriptor(descriptor,{engine});
 const b=manifest===undefined?null:validateTemplateDescriptor(manifest,{engine});
 if(a&&b&&JSON.stringify(a)!==JSON.stringify(b))throw Error('Motstridende malmetadata i prosjektarkivet.');
 const resolved=a||b;
 if(!resolved)throw Error('Malen mangler eksplisitt WSET-malkontrakt. Ingen eldre standardmal benyttes.');
 if(packageVersion!==undefined&&packageVersion!==resolved.templateVersion)throw Error('Motstridende versjonsnummer i malmetadata.');
 return catalogOnly?resolved:assertSupportedTemplate(resolved,{registry});
}
export async function readProjectTemplate(root,{registry=installedRenderers,executor,deferRenderer=false}={}){
 let descriptor;try{descriptor=parseTemplateDescriptor(await readSafeProjectFile(root,TEMPLATE_PATH));}catch(e){if(e.code!=='ENOENT')throw e;}
 let packageVersion;try{packageVersion=JSON.parse(await readSafeProjectFile(root,'package.json')).version;}catch(e){if(e.code!=='ENOENT')throw e;}
 const result=resolveTemplateDescriptor({descriptor,packageVersion,registry});
 return deferRenderer?result:bindProjectRenderer(root,result,{executor});
}
