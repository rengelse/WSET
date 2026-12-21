/** Single production renderer contract. No host-owned website renderer or implicit fallback. */
import {attachReviewedRenderer} from './reviewed-renderer.mjs';
import {AsyncLocalStorage} from 'node:async_hooks';
import {validateLayout} from './template-layout-contract.mjs';
export const RENDERER_CONTRACT_VERSION=1;
const imageSlots=Object.freeze(Object.fromEntries(Object.entries({hero:{home:'hero',about:'hero-square',contact:'hero-square',rental:'med-courtyard',projects:'hero-terrace',services:'med-holiday',reviews:'med-holiday'},team:{home:'about-team'},intro:{about:'med-courtyard'},why:{home:'hero-square'},overview:{rental:'hero-square'}}).map(([k,v])=>[k,Object.freeze(v)])));
const globalImageSlots=Object.freeze(['hero','hero-square','hero-terrace','interior','repairs','electric','aircon','pool','keys','about-team','project-before','project-after','project-terrace','project-bathroom','project-pool','med-courtyard','med-holiday']);

const methods=['renderPage','renderSource','splitSections','sourceSections','textEntries','renderPropertyPage'];
// Explicit adapters are dependency injection for controlled tests; the installed
// production registry below never accepts a built-in or declarative renderer.
export function createRendererRegistry(adapters=[]){
 const entries=new Map();
 for(const adapter of adapters){
  if(!adapter||adapter.contractVersion!==1||typeof adapter.engine!=='string'||typeof adapter.id!=='string'||methods.some(m=>typeof adapter[m]!=='function'))throw Error('Ugyldig WSET-rendererkontrakt.');
  const key=adapter.engine+'\0'+adapter.id;if(entries.has(key))throw Error('Duplisert WSET-renderer: '+adapter.id);entries.set(key,Object.freeze({...adapter}));
 }
 return Object.freeze({resolve(descriptor){
  const explicit=descriptor&&entries.get(descriptor.engine+'\0'+descriptor.id);if(explicit)return explicit;
  if(descriptor?.contractVersion!==1||descriptor.engine!=='cbpm-astro-v1'||descriptor.renderContract?.version!==2||descriptor.renderContract.runtime!=='isolated-js'||descriptor.layout?.version!==2||descriptor.rendererProfile)throw Error('WSET krever en nettsidemal med isolert renderer v2 og layout v2. Ingen eldre renderer benyttes.');
  const layout=validateLayout(descriptor.layout);
  return attachReviewedRenderer({id:descriptor.id,engine:descriptor.engine,contractVersion:1,layout,sectionPresentation:descriptor.sectionPresentation,imageSlots,globalImageSlots,homepageMode:layout.mode,homepageMap:layout.discovery==='map',universalAssistantVersions:[],reviewedRenderer:true},descriptor);
 }});
}
export const installedRenderers=createRendererRegistry();
const scope=new AsyncLocalStorage();
export function activeRenderer(){const adapter=scope.getStore();if(!adapter)throw Error('Ingen aktiv, bundet nettsidemal.');return adapter;}
export function withTemplateRenderer(descriptor,fn,{registry=installedRenderers}={}){
 const adapter=registry.resolve(descriptor);if(adapter.requiresRendererBinding)throw Error('Rendererkontrakt: prosjektets renderer er ikke lastet.');return scope.run(adapter,fn);
}
export function rendererCapabilities(adapter){
 const mode=adapter.homepageMode||'classic';
 const universal=adapter.layout?.version===2;
 return ['hero.static',...(adapter.sectionPresentation===1?['home.section-presentation']:[]),...(!adapter.reviewedRenderer||adapter.hasPropertyRenderer?['property.catalogue']:[]),...(universal||mode!=='classic'?['hero.slideshow']:[]),...(mode!=='classic'?['home.property-search']:[]),...(universal||mode==='dynamic'?['hero.video','home.motion']:[]),...(mode==='dynamic'&&adapter.layout?.discovery!=='none'?['home.featured-properties','home.property-areas']:[]),...(adapter.homepageMap===true?['home.property-map']:[])];
}
export function rendererHints(descriptor){const adapter=installedRenderers.resolve(descriptor);const versions=(!adapter.rendererProfileId||adapter.id===adapter.rendererProfileId)?[...(adapter.universalAssistantVersions||[])]:[];return {...(adapter.reviewedRenderer?{renderContract:{version:2,runtime:'isolated-js'}}:{}),rendererProfileId:descriptor.layout?'universal-layout-v'+descriptor.layout.version:adapter.rendererProfileId||adapter.id,universalAssistantVersions:versions,universalAssistantTest:versions.length>0,capabilities:rendererCapabilities(adapter),...(descriptor.iconCatalog?{iconCatalog:structuredClone(descriptor.iconCatalog)}:{}),...(descriptor.serviceVisibility?{serviceVisibility:structuredClone(descriptor.serviceVisibility)}:{}),homepageMode:adapter.homepageMode||'classic',imageSlots:structuredClone(adapter.imageSlots||{}),globalImageSlots:[...(adapter.globalImageSlots||[])]};}
export function sectionImageKey(section){return (scope.getStore()?.imageSlots||imageSlots)?.[section.slot]?.[section.source];}
export function assertRegisteredRenderer(descriptor){installedRenderers.resolve(descriptor);return descriptor;}
function checkedPage(result,adapter){
 if(!result||typeof result.html!=='string'||typeof result.title!=='string'||typeof result.description!=='string'||typeof result.lang!=='string'||!/^[a-z]{2,3}(?:-[a-zA-Z0-9]{2,8})*$/.test(result.lang)||!(result.html.includes('<main id="main">')||(adapter.reviewedRenderer&&/<main id="main"[^>]*>/.test(result.html)))||!result.html.includes('</main>'))throw Error('Rendereren returnerte ugyldig side: '+adapter.id);
 return result;
}
export function renderDynamicSite(args){const a=activeRenderer(),r=checkedPage(a.renderPage(args),a);
 if(args.annotate&&args.site.sitePages?.some(p=>p.id===args.page)&&!(a.reviewedRenderer&&a.renderFurnitureMain&&args.page==='furniture')){
  const allowed=new Set(args.site.sitePages.find(p=>p.id===args.page).sections.filter(s=>s.enabled!==false).map(s=>s.id)),seen=new Set();
  for(const fragment of a.splitSections(r.html).sections){const id=fragment.match(/^\s*<[^>]*\bdata-cbpm-section="([^"]+)"/)?.[1];if(!id||!allowed.has(id)||seen.has(id))throw Error('Rendereren returnerte ugyldig seksjonsidentitet: '+a.id);seen.add(id);}
 }
 return r;
}
export function renderSite(args){const a=activeRenderer();return checkedPage(a.renderSource(args),a);}
export const splitMainSections=html=>activeRenderer().splitSections(html);
export const legacySectionMap=(page,html)=>activeRenderer().sourceSections(page,html);
export const templateTextEntries=fragment=>activeRenderer().textEntries(fragment);
export function propertyModulePreview(site,locale,id,options){const a=activeRenderer(),html=a.renderPropertyPage(site,locale,id,{...options,renderPage:renderDynamicSite});if(typeof html!=='string'||!html.includes('</body>'))throw Error('Rendereren returnerte ugyldig eiendomsvisning: '+a.id);return html;}
