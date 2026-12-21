/** Universal project-owned renderer. The name is retained for API compatibility.
 * A manifest is an integrity check, not a trust grant. Source is never imported into Node. */
import {readSafeProjectFile} from './safe-project-path.mjs';
import {loadRendererGraph,graphReader,archiveGraphReader,createGraphPack} from './template-renderer-graph.mjs';
import {priceAttributes} from './price-contract.mjs';
import {applyGlobalMarkup} from '../engines/cbpm-astro-v1/lib/global-content.mjs';
const bindings=new WeakMap();
export function resolveReviewedPack(descriptor){return bindings.get(descriptor)?.pack??null;}
export async function bindProjectRenderer(root,descriptor,{executor}={}){
 const graph=await loadRendererGraph(descriptor,graphReader(root));
 if(!graph&&descriptor.renderContract?.version===2)throw Error('Rendererkontrakt: kildegraf mangler.');
 if(graph)bindings.set(descriptor,{graph,pack:createGraphPack(graph,executor),executor});
 return descriptor;
}
export async function bindArchiveRenderer(descriptor,files){
 const graph=await loadRendererGraph(descriptor,archiveGraphReader(files));
 if(graph)bindings.set(descriptor,{graph,pack:createGraphPack(graph)});
 return descriptor;
}
function annotatePropertyPrices(html,options){
 const records=new Map((options?.listings||[]).filter(p=>p.publication_status==='published'&&p.offer_type==='sale').map(p=>[String(p.id),p]));
 const attrs=p=>p&&p.price!=null&&p.price!==''?priceAttributes(Number(p.price),p.currency||'EUR'):'';
 html=html.replace(/<article class="cbpm-sale-card" data-property-id="([^"]+)">[\s\S]*?<\/article>/g,(block,id)=>block.replace('<strong class="cbpm-sale-price">',`<strong class="cbpm-sale-price"${attrs(records.get(id))}>`));
 if(options?.detailId!=null)html=html.replace('<strong class="cbpm-sale-large-price">',`<strong class="cbpm-sale-large-price"${attrs(records.get(String(options.detailId)))}>`);
 return html;
}
export function attachReviewedRenderer(base,descriptor){
 const pack=resolveReviewedPack(descriptor);
 if(!pack)return descriptor?.renderContract?Object.freeze({...base,requiresRendererBinding:true}):base;
 const global=(html,site,locale)=>applyGlobalMarkup(html,site,locale,{strict:true});
 return Object.freeze({...base,reviewedRenderer:true,rendererFingerprint:pack.fingerprint,hasPropertyRenderer:!!pack.renderPropertyPage,
 renderPage(args){const result=pack.renderPage(args);return {...result,html:global(result.html,args.site,args.locale)};},
 renderRawPage:pack.renderPage,renderSource:pack.renderSource,splitSections:pack.splitSections,sourceSections:pack.sourceSections,textEntries:pack.textEntries,
 renderPropertyPage(site,locale,id,options){if(!pack.renderPropertyPage)throw Error('Malen har ingen eiendomsrenderer.');return global(annotatePropertyPrices(pack.renderPropertyPage(site,locale,id,{...options,listings:options?.listings??[]}),options),site,locale);},
 renderFurnitureMain:pack.renderFurnitureMain,propertyPageShell:pack.propertyPageShell});
}
export async function verifyReviewedRenderer(root,descriptor){
 const prior=bindings.get(descriptor);
 let disk;try{disk=JSON.parse((await readSafeProjectFile(root,'project/template.json',{maxBytes:65536})).toString('utf8'));}catch(e){if(e.code==='ENOENT'&&!prior&&!descriptor.renderContract)return false;throw e;}
 const graph=await loadRendererGraph(descriptor,graphReader(root));
 if(!graph&&!prior)return false;
 // Compare the normalized public descriptor fields, not the archive's unrecognized metadata.
 const {validateTemplateDescriptor}=await import('./template-contract.mjs');
 if(JSON.stringify(validateTemplateDescriptor(disk))!==JSON.stringify(validateTemplateDescriptor(descriptor)))throw Error('Rendererkontrakt: malidentitet er endret.');
 if(prior&&(!graph||prior.graph.fingerprint!==graph.fingerprint))throw Error('Rendererkontrakt: kildekoden avviker. Åpne prosjektet på nytt etter kontrollert maloppdatering.');
 if(graph&&!prior)bindings.set(descriptor,{graph,pack:createGraphPack(graph)});
 return !!graph;
}

/** Compare the actual generated shell, not a second preview projection. Only known
 * publication asset-path relocation is normalized; labels, links, markup and order
 * must otherwise match. Called before WSET publication postprocessing. */
export function normalizeReviewedShell(html){
 return html.replace(/(?<![a-zA-Z0-9/:._-])\/assets\/icons\/flags\//g,'/assets/flags/')
  .replace(/(?<![a-zA-Z0-9/:._-])\/assets\/images\//g,'/assets/')
  .replace(/(?<![a-zA-Z0-9_/-])\/assets\/icons\/favicon\.svg/g,'/favicon.svg');
}
function shellPart(html,tag,cls){
 const re=new RegExp(`<${tag}\\b[^>]*class="[^"\\n]*\\b${cls}\\b[^"\\n]*"[^>]*>[\\s\\S]*?<\\/${tag}>`,'i');
 return html.match(re)?.[0];
}
export function verifyReviewedPublicationShells(files,site,routes,adapter){
 if(!adapter?.reviewedRenderer)return 0;
 let count=0;
 for(const {slug,locale,page} of routes){
  const path=slug+'/index.html', bytes=files.get(path);if(!bytes)throw Error('Rendererkontrakt: mangler '+path);
  const actual=bytes.toString('utf8'), expected=adapter.renderRawPage({site,locale,page,annotate:false}).html;
  for(const [tag,cls] of [['header','site-header'],['footer','footer']]){
   const a=shellPart(actual,tag,cls),b=shellPart(expected,tag,cls);
   if(!a||!b||normalizeReviewedShell(a)!==normalizeReviewedShell(b))throw Error(`Rendererkontrakt: ${tag} avviker i ${path}.`);
  }
  count++;
 }
 return count;
}
