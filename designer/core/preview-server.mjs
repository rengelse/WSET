import {isCataloguePreviewAsset,readCataloguePreviewAsset} from './preview-catalogue-assets.mjs';
import {verifyReviewedRenderer} from './reviewed-renderer.mjs';
import {createPreviewDataReader,previewDataMime} from './universal-preview-data.mjs';
import {resolvePreviewAssets} from './universal-preview.mjs';
import {injectModuleHead} from './universal-website-assets.mjs';
import {applyMediaHtml,mediaAssets,mediaTags,mediaScript,mediaCss} from './universal-media.mjs';
import {hasLegalContent,globalLegalJs,globalLegalCss} from '../engines/cbpm-astro-v1/lib/global-content.mjs';
import {randomUUID} from 'node:crypto';
import {prepareTextPage} from './universal-text.mjs';
import {hasDesign,pageDesignCss} from './design-styles.mjs';
import {createDrainablePreview} from './preview-request-lifecycle.mjs';
import {readFile} from 'node:fs/promises';
import {extname} from 'node:path';
import {readSafeProjectFile,openSafeProjectFile} from './safe-project-path.mjs';
import {readProjectRentalCatalogue,serializeRentalPublication} from './rental-catalog.mjs';
import {migrateLegacyLocales} from '../engines/cbpm-astro-v1/lib/i18n-core.mjs';
import {staticRoutes,publishedContent,validateSiteProject} from '../engines/cbpm-astro-v1/lib/site-project.mjs';
import {renderDynamicSite,withTemplateRenderer,installedRenderers,activeRenderer} from './renderer-runtime.mjs';
import {readProjectTemplate} from './template-contract.mjs';
import {previewEditorMap} from './preview-editor-map.mjs';
import {enabledPropertyModules,propertyPageEnabled,moduleLabel,moduleRoute} from '../engines/cbpm-astro-v1/lib/property-modules.mjs';
import {propertyModulePreview} from './renderer-runtime.mjs';
import {assistantMarkup} from '../engines/cbpm-astro-v1/lib/smart-assistant.mjs';
import {mediaRange} from './preview-range.mjs';
import {homepagePreview,enableHomepagePreviewScript} from './preview-homepage.mjs';
import {catalogueDetailRoute} from './dynamic-catalog-preview.mjs';

// Keep navigation within the lightweight Designer endpoint. Public/ordinary preview
// URLs, forms and renderer output are otherwise left untouched.
export function designerPropertyLinks(html){
 return html.replace(/(\s+href=["'])(\/[a-z]{2,3}(?:-[a-zA-Z0-9]{2,8})*\/eiendommer(?:\/(?:boliger-til-salgs|nybygg))?(?:\/bolig\.php)?\/?)(\?[^"']*)?(["'])/g,(match,opening,path,query='',closing)=>{
  const [,locale,,slug]=path.split('/');const category=slug==='nybygg'?'developments':slug==='boliger-til-salgs'?'properties':'all';
  const params=new URLSearchParams(query.slice(1).replace(/&amp;/g,'&'));
  if(path.endsWith('bolig.php')&&!params.has('id'))return match;
  // The design sample has individual listings, not aggregate project detail.
  if(params.has('project'))return match;
  params.set('category',category);
  return opening+'/__designer-preview/'+locale+'/properties/?'+params.toString().replace(/&/g,'&amp;')+closing;
 });
}

const types={'.mp4':'video/mp4','.webm':'video/webm','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.avif':'image/avif'};
const allowedFiles=new Set(['styles.css','designer-sections.css','site.js','favicon.svg','designer-preview-select.js','designer-preview.css','smart-assistant.css','smart-assistant.js']);
const policy="default-src 'none'; img-src 'self' data: https:; font-src 'self'; media-src 'self'; style-src 'self'; script-src 'self'; connect-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'";
const homepagePolicy=policy.replace("connect-src 'none'","connect-src 'self'");
const mapPolicy="default-src 'none'; img-src 'self' data: https: blob:; font-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; worker-src 'self' blob:; connect-src 'self' https://tiles.openfreemap.org https://*.openfreemap.org; frame-src 'none'; form-action 'none'; base-uri 'none'";
// Read only the current website project's local rental catalogue. The deployed
// endpoint uses the same canonical JSON projection; Preview can also read source XML.
export async function rentalPreviewResponse(root,site,params){
 const json=(status,value)=>({status,mime:'application/json; charset=utf-8',bytes:Buffer.from(JSON.stringify(value))});
 const enabled=site?.sitePages?.some(p=>['rental-listings','rental-detail'].includes(p.id)&&p.enabled!==false);
 if(!enabled)return json(404,{error:'not found'});
 try{
  // Only templates that explicitly include this endpoint opt into the contract.
  await readSafeProjectFile(root,'public/api/rentals/catalogue.php',{maxBytes:65536});
 }catch{return json(404,{error:'not found'});}
 try{
  const data=await readProjectRentalCatalogue(root,{allowEmpty:true});
  const published=serializeRentalPublication(data.catalog),catalog=JSON.parse(published);
  if(!params.has('image'))return [...params.keys()].length?json(400,{error:'invalid request'}):{status:200,mime:'application/json; charset=utf-8',bytes:published};
  const image=params.get('image');
  if([...params.keys()].length!==1||!catalog.rentals.some(r=>r.media.cover===image||r.media.gallery.includes(image)))return json(404,{error:'not found'});
  return {status:200,mime:types[extname(image).toLowerCase()],bytes:data.images.get(image)};

 }catch{return json(503,{error:'rental catalogue unavailable'});}
}
export function previewDocument(site,locale,page,{catalogueDetail=false}={}){
 // Use the generator's existing non-destructive locale migration before the
 // native renderer AND the embedded browser UI registry read the project.
 site=migrateLegacyLocales(site);
 const furniture=page==='furniture'||page.startsWith('furniture-');
 const nativeFurniture=furniture&&typeof activeRenderer().renderFurnitureMain==='function';
 if(furniture&&!nativeFurniture)throw Error('Malen mangler native møbelrenderer.');
 const rendered=renderDynamicSite({site,locale,page,annotate:true});
 const reviews=JSON.stringify(publishedContent(site).reviews).replace(/</g,'\\u003c');
 const uiMessages=JSON.stringify({...site.i18n?.ui?.[site.defaultLanguage],...site.i18n?.ui?.[locale]}).replace(/</g,'\\u003c');
 const prepared=!nativeFurniture&&site.sitePages.some(p=>p.id===(catalogueDetail?'furniture':page))?prepareTextPage(site,catalogueDetail?'furniture':page,locale,rendered.html):{html:rendered.html,map:new Map()};
 const previewHtml=prepared.html;
 const editorMap=JSON.stringify(previewEditorMap(site,locale,page,rendered.html,prepared)).replace(/</g,'\\u003c');
 const title=String(rendered.title).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 const description=String(rendered.description).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 return `<!doctype html><html lang="${rendered.lang}" data-default-locale="${site.defaultLanguage}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${title}</title><meta name="description" content="${description}"><link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/designer-sections.css">${furniture?'<link rel="stylesheet" href="/furniture-packages.css">':''}${hasDesign(site)?`<link rel="stylesheet" href="/__wset-design/${encodeURIComponent(locale)}/${encodeURIComponent(catalogueDetail?'furniture':page)}.css">`: ''}<link rel="icon" href="${site.brand?.faviconUrl||'/favicon.svg'}"></head><body data-current-page="${page}"><div id="app">${applyMediaHtml(previewHtml,site,catalogueDetail?'furniture':page)}</div><script id="review-data" type="application/json">${reviews}</script><script id="cbpm-ui-messages" type="application/json">${uiMessages}</script><script id="cbpm-editor-map" type="application/json">${editorMap}</script>${page==='home'?mediaTags:''}<link rel="stylesheet" href="/__wset-hero-video.css"><script src="/__wset-hero-video.js" defer></script><script src="/site.js" defer></script>${furniture?'<script src="/furniture-packages.js" defer></script>':''}<script src="/__wset-preview-bridge.js" defer></script>${assistantMarkup(site,locale,{preview:true})}</body></html>`;
}
/** Read-only loopback preview. Project/website.json, source and backups are never served. */
export async function startDesignerPreview({getSite:readSite,getRoot:readRoot,getTemplate,getModuleRoot:readModuleRoot=()=>null,getUniversalLibraryRoot=()=>null,readPreviewData=createPreviewDataReader(),readPropertyPreview=async()=>({source:"unavailable",listings:[]}),registry=installedRenderers}){
 const videoThumbnailToken=randomUUID();
 const lifecycle=createDrainablePreview(async(req,res)=>{
  const send=(status,mime,body,extra={})=>{
   res.writeHead(status,{'Content-Type':mime,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':policy,...extra});
   res.end(req.method==='HEAD'?undefined:body);
  };
  if(req.headers.host!==`127.0.0.1:${server.address()?.port}`){send(403,'text/plain','Forbidden');return;}
  if(req.method!=='GET'&&req.method!=='HEAD'){send(405,'text/plain; charset=utf-8','Method not allowed');return;}
  try{
   const siteAtStart=readSite(),rootAtStart=readRoot(),templateAtStart=getTemplate?.(),moduleAtStart=()=>readModuleRoot(siteAtStart);
   const getSite=()=>siteAtStart,getRoot=()=>rootAtStart,getModuleRoot=moduleAtStart;
   const propertyData=async(site=siteAtStart,request)=>{const result=await readPropertyPreview(rootAtStart,site,request);if(readRoot()!==rootAtStart||!readSite())throw Error('Prosjektet er endret.');return result?.source==='server'?result:{source:'unavailable',listings:[]};};
   if(!siteAtStart||!rootAtStart){send(404,'text/plain; charset=utf-8','Ingen nettside åpnet i WSET.');return;}
   if(/^\/__wset-(?:draft-image|draft-listing|property-image)(?:\/|$)/.test(decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname))){send(404,'text/plain','Not found');return;}
   if (!templateAtStart && getTemplate) {
    // An independent register is NOT a website. Only serve validated project
    // image assets through the same loopback origin; never render a page.
    const pathname=new URL(req.url,'http://127.0.0.1').pathname;
    const match=/^\/assets\/([A-Za-z0-9_-]+\.(?:webp|png|jpe?g|avif|svg))$/i.exec(pathname);
    if(match){try{
      const bytes=await readSafeProjectFile(rootAtStart,'public/assets/'+match[1],{maxBytes:20*1024*1024});
      send(200,types[extname(match[1]).toLowerCase()],bytes,{'Cross-Origin-Resource-Policy':'cross-origin'});
    }catch{send(404,'text/plain','Image not found');}return;}
    if(pathname==='/__wset-draft-map'){
      send(200,'text/html; charset=utf-8','<!doctype html><html lang="no"><head><meta charset="utf-8"><link rel="stylesheet" href="/__wset-draft-maplibre.css"><link rel="stylesheet" href="/__wset-draft-map.css"></head><body><div id="map"></div><p id="map-note">Laster kart …</p><script src="/__wset-draft-maplibre.js" defer></script><script src="/__wset-draft-map.js" defer></script></body></html>',{'Content-Security-Policy':mapPolicy});return;
    }
    if(['__wset-draft-map.js','__wset-draft-map.css','__wset-draft-maplibre.js','__wset-draft-maplibre.css'].includes(pathname.slice(1))){
      const filename=pathname.slice(1),ext=extname(filename),file=filename.includes('maplibre')?new URL('../../node_modules/maplibre-gl/dist/maplibre-gl'+ext,import.meta.url):new URL('../preview/draft-map'+ext,import.meta.url);
      try{send(200,types[ext],await readFile(file));}catch{send(404,'text/plain','Kartbibliotek mangler.');}return;
    }
    send(404,'text/plain','Registeret har ikke en nettsidemal.');return;
   }
   {const url=new URL(req.url,'http://127.0.0.1'),pathname=decodeURIComponent(url.pathname),filename=pathname.slice(1);
   if(filename==='__wset-analytics-map'){
    send(200,'text/html; charset=utf-8','<!doctype html><html lang="no"><head><meta charset="utf-8"><link rel="stylesheet" href="/__wset-draft-maplibre.css"><link rel="stylesheet" href="/__wset-analytics-map.css"></head><body><div id="map"></div><p id="map-note">Laster kart …</p><script src="/__wset-draft-maplibre.js" defer></script><script src="/__wset-analytics-map.js" defer></script></body></html>',{'Content-Security-Policy':mapPolicy});return;
   }
   if(['__wset-analytics-map.js','__wset-analytics-map.css'].includes(filename)){
    const ext=extname(filename);try{send(200,types[ext],await readFile(new URL('../preview/analytics-map'+ext,import.meta.url)));}catch{send(404,'text/plain','Kartressurs mangler.');}return;
   }
   if(filename==='__wset-draft-map'){
    send(200,'text/html; charset=utf-8','<!doctype html><html lang="no"><head><meta charset="utf-8"><link rel="stylesheet" href="/__wset-draft-maplibre.css"><link rel="stylesheet" href="/__wset-draft-map.css"></head><body><div id="map"></div><p id="map-note">Laster kart …</p><script src="/__wset-draft-maplibre.js" defer></script><script src="/__wset-draft-map.js" defer></script></body></html>',{'Content-Security-Policy':mapPolicy});return;
   }
   if(['__wset-draft-map.js','__wset-draft-map.css','__wset-draft-maplibre.js','__wset-draft-maplibre.css'].includes(filename)){
    const ext=extname(filename);const file=filename.includes('maplibre')?new URL('../../node_modules/maplibre-gl/dist/maplibre-gl'+ext,import.meta.url):new URL('../preview/draft-map'+ext,import.meta.url);
    try{send(200,types[ext],await readFile(file));}catch{send(404,'text/plain','Kartbibliotek mangler.');}return;
   }

   // Serve only the bundled/recognized language flag names, never arbitrary nested assets.
   if(/^assets\/flags\/(?:no|en|es|de|da|fi|fr|nl|pl|sv|ru)\.svg$/.test(filename)){
    send(200,types['.svg'],await readSafeProjectFile(getRoot(),'public/'+filename));return;
   }
   if(/^assets\/videos\/[a-zA-Z0-9_-]+\.(?:mp4|webm)$/i.test(filename)){
    const {handle,size}=await openSafeProjectFile(getRoot(),'public/'+filename,{maxBytes:60*1024*1024});
    const result=mediaRange(size,req.headers.range);
    // Only the trusted editor receives this per-session token. Ordinary preview
    // media retains its existing same-origin policy.
    const cors=url.searchParams.get('thumbnail')===videoThumbnailToken?{'Access-Control-Allow-Origin':'*'}:{};
    if(req.method==='HEAD'||result.status===416||!size){await handle.close();send(result.status,types[extname(filename).toLowerCase()],Buffer.alloc(0),{...result.headers,...cors});return;}
    // A socket can close before openSafeProjectFile resolves. Always release
    // the file handle, and keep this request active until the stream closes.
    if(res.destroyed){await handle.close();return;}
    const stream=handle.createReadStream({start:result.start,end:result.end,autoClose:true});
    await new Promise(resolve=>{
     stream.once('close',resolve);stream.on('error',()=>res.destroy());res.once('close',()=>stream.destroy());
     try{res.writeHead(result.status,{'Content-Type':types[extname(filename).toLowerCase()],'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':policy,...result.headers,...cors});if(res.destroyed)stream.destroy();else stream.pipe(res);}catch{stream.destroy();}
    });return;
   }
   if(/^assets\/[a-zA-Z0-9_-]+\.(?:webp|png|jpe?g|svg|avif)$/.test(filename)){
    const bytes=await readSafeProjectFile(getRoot(),'public/'+filename);send(200,types[extname(filename)]||'application/octet-stream',bytes);return;
   }
   }
   const template=getTemplate?templateAtStart:await readProjectTemplate(rootAtStart,{registry});
   // Only verify on document/design requests, not each image or JS fetch.
   const requestPath=new URL(req.url,'http://127.0.0.1').pathname;
   if(requestPath!=='/api/rentals/catalogue.php'&&(!/\.[a-z0-9]+$/i.test(requestPath)||requestPath.endsWith('.php')||requestPath.startsWith('/__wset-design/')))await verifyReviewedRenderer(rootAtStart,template);
   return await withTemplateRenderer(template,async()=>{
   const url=new URL(req.url,'http://127.0.0.1');
   const pathname=decodeURIComponent(url.pathname);
   if(pathname==='/'||pathname===''){
    send(302,'text/plain; charset=utf-8','',{'Location':`/${getSite().defaultLanguage}/`});return;
   }
   const filename=pathname.slice(1);
   const adapter=activeRenderer(),dynamic=adapter.homepageMode==='dynamic';
   let modules;const getModules=async()=>modules??=await resolvePreviewAssets(await getUniversalLibraryRoot(),getSite());
   const sendPage=async(html,csp)=>{
    const {tags}=await getModules();let result=html;
    if(tags.length){
     try{result=injectModuleHead(html,tags,{preview:true,document:pathname.slice(1)});if(result===null)throw Error('Mangler gyldig HTML head.');}
     catch(error){console.warn('Preview modulinnsetting:',error.message);send(500,'text/plain; charset=utf-8','Forhåndsvisning: Modulressursene kunne ikke settes inn i sidens HTML head. Kontroller nettsidemalen.');return;}
    }
    send(200,'text/html; charset=utf-8',result,{'Content-Security-Policy':tags.length?csp.replace("connect-src 'none'","connect-src 'self'"):csp});
   };
   if(pathname.startsWith('/assets/wset-modules/')){const asset=(await getModules()).files.get(pathname);if(!asset){send(404,'text/plain','Not found');return;}send(200,asset.mime,asset.bytes);return;}
   if(pathname.startsWith('/__wset-module-data/')){
    if(url.search||req.headers['sec-fetch-site']==='cross-site'){send(404,'text/plain','Not found');return;}
    const source=(await getModules()).data.get(pathname);if(!source){send(404,'text/plain','Not found');return;}
    const bytes=await readPreviewData(source);if(!bytes){send(503,'text/plain','Data unavailable');return;}
    // Recheck consent and project state after an asynchronous fetch.
    const current=(await resolvePreviewAssets(await getUniversalLibraryRoot(),readSite())).data.get(pathname);
    if(readRoot()!==rootAtStart||JSON.stringify(current)!==JSON.stringify(source)){send(404,'text/plain','Not found');return;}
    send(200,previewDataMime(source.format),bytes);return;
   }
   const pagePolicy=page=>['rental-listings','rental-detail'].includes(page)?homepagePolicy:page==='home'&&dynamic?(adapter.homepageMap===true?mapPolicy:homepagePolicy):policy;
   if(filename==='api/rentals/catalogue.php'){
    const data=await rentalPreviewResponse(getRoot(),getSite(),url.searchParams);
    if(readRoot()!==rootAtStart){send(404,'text/plain','Not found');return;}
    send(data.status,data.mime,data.bytes);return;
   }
   if([mediaAssets.js,mediaAssets.css].includes(pathname)){send(200,types[extname(pathname)],pathname===mediaAssets.js?mediaScript:mediaCss);return;}
   // Preview serves the template’s actual catalogue assets; missing assets are errors.
   if(isCataloguePreviewAsset(filename)){
    const asset=await readCataloguePreviewAsset(getRoot(),getSite(),filename);
    if(!asset){send(404,'text/plain; charset=utf-8','Katalogsiden er ikke aktiv.');return;}
    send(200,asset.mime,asset.bytes);return;
   }
   if(filename==='api/property/homepage.php'&&dynamic){const snapshot=await propertyData();if(snapshot.source==='unavailable'){send(503,'application/json; charset=utf-8',JSON.stringify({error:'CATALOGUE_UNAVAILABLE',registerSource:'unavailable'}));return;}const data=homepagePreview(getSite(),snapshot.listings,url.searchParams);if(data)Object.assign(data,{registerSource:snapshot.source,registerAt:snapshot.at||null});send(data?200:404,'application/json; charset=utf-8',JSON.stringify(data||{}));return;}

   const designMatch=pathname.match(/^\/__wset-design\/([a-zA-Z0-9-]+)\/([a-zA-Z0-9-]+)\.css$/);
   if(designMatch){const [,locale,page]=designMatch,site=getSite();if(!site.languages.some(l=>l.code===locale)||!site.sitePages.some(p=>p.id===page)){send(404,'text/plain','Not found');return;}send(200,types['.css'],pageDesignCss(site,page,locale));return;}
   if(['__wset-hero-video.js','__wset-hero-video.css'].includes(filename)){const ext=extname(filename);send(200,types[ext],await readFile(new URL('../preview/hero-video'+ext,import.meta.url)));return;}
   if(filename==='__wset-preview-bridge.js'||filename==='__wset-preview-selection.css'){
    const js=filename.endsWith('.js');const file=new URL(js?'../preview/bridge.js':'../preview/selection.css',import.meta.url);
    send(200,js?types['.js']:types['.css'],await readFile(file));return;
   }
   if(filename==='property-search.js'){
    if(!getSite()?.sitePages?.some(p=>p.id==='properties')&&!propertyPageEnabled(getSite())){send(404,'text/plain; charset=utf-8','Not found');return;}
    const bytes=await readSafeProjectFile(getRoot(),'server/property/runtime/property-search.js');
    send(200,'text/javascript; charset=utf-8',bytes);return;
   }
   if(['property-map.js','property-detail-map.js'].includes(filename)){
    const bytes=await readSafeProjectFile(getRoot(),'server/property/runtime/'+filename);
    send(200,'text/javascript; charset=utf-8',bytes);return;
   }
   if(filename==='maplibre-gl.js'||filename==='maplibre-gl.css'){
    try{
     const bytes=await readFile(new URL('../../node_modules/maplibre-gl/dist/'+filename,import.meta.url));
     send(200,filename.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8',bytes);
    }catch{send(404,'text/plain; charset=utf-8','Kartbibliotek mangler. Installer npm-avhengighetene.');}
    return;
   }
   if(filename==='property-modules.css'){
    if(!getSite()?.sitePages?.some(p=>p.id==='properties')&&!propertyPageEnabled(getSite())){send(404,'text/plain; charset=utf-8','Not found');return;}
    const bytes=await readSafeProjectFile(getRoot(),'server/property/runtime/property-modules.css');
    send(200,'text/css; charset=utf-8',bytes);return;
   }
   // Use the imported website's module source in preview, not stale editor copies.
   // Serving browser files is safe: they are never imported/executed by Electron's Node process.
   const assistantAssetMap={
    'smart-assistant.js':'modules/smart-assistant/frontend/smart-assistant.js',
    'smart-assistant-live.js':'modules/smart-assistant/frontend/smart-assistant-live.js',
    'smart-assistant.css':'modules/smart-assistant/styles/smart-assistant.css'
   };
   if(Object.hasOwn(assistantAssetMap,filename)){
    if(getSite()?.smartAssistant?.enabled!==true){send(404,'text/plain; charset=utf-8','Modulen er deaktivert.');return;}
    const approvedModuleRoot=await getModuleRoot();
    if(!approvedModuleRoot){send(404,'text/plain; charset=utf-8','Importer Smart Assistant modul-ZIP i WSET.');return;}
    const rel=assistantAssetMap[filename].replace(/^modules\/smart-assistant\//,'');
    send(200,types[extname(rel)],await readSafeProjectFile(approvedModuleRoot,rel));return;
   }
   if(allowedFiles.has(filename)||(/^assets\/[a-zA-Z0-9_-]+\.(?:webp|png|jpe?g|svg|avif)$/).test(filename)){
    let bytes=await readSafeProjectFile(getRoot(),'public/'+filename);
    if(filename==='site.js'&&dynamic)bytes=Buffer.from(enableHomepagePreviewScript(bytes.toString('utf8')));
    if(hasLegalContent(getSite())&&['site.js','styles.css'].includes(filename))bytes=Buffer.concat([bytes,Buffer.from(filename==='site.js'?globalLegalJs:globalLegalCss)]);
    send(200,types[extname(filename)]||'application/octet-stream',bytes);return;
   }
   const report=validateSiteProject(getSite(),{root:getRoot()});
   if(!report.ok){send(422,'text/plain; charset=utf-8','Prosjektet inneholder ugyldig innhold. Rett feilene før forhåndsvisning.');return;}
   // Designer-only draft endpoint: disabled pages remain previewable/editable,
   // but they are never included in the exported static website.
   const draftRoute=pathname.match(/^\/__designer-preview\/([a-zA-Z0-9-]+)\/([a-z][a-z0-9-]*)\/?$/);
   if(draftRoute){
    const [,locale,pageId]=draftRoute;
    const site=getSite();
    if(!site.languages.some(l=>l.code===locale)||!site.sitePages.some(p=>p.id===pageId)){
     send(404,'text/plain; charset=utf-8','Ukjent side eller språk.');return;
    }
    const draft=structuredClone(site);
    draft.sitePages.find(p=>p.id===pageId).enabled=true;
    if(pageId==='properties'){
     const requested=url.searchParams.get('category');
     const category=['properties','developments'].includes(requested)?requested:'all';
     if(category!=='all'){draft.propertyModules??={};const page=draft.sitePages?.find(p=>p.id==='properties');if(page)page.enabled=true;draft.propertyModules[category]={...draft.propertyModules[category],enabled:true,visibilityExplicit:true};}
     const categories=enabledPropertyModules(draft).filter(m=>category==='all'||m.id===category).map(m=>m.id==='developments'?'New':'Existing');
     const detailId=url.searchParams.get('id');
     const snapshot=await propertyData(draft,{mode:detailId===null?'designer-list':'designer-detail',categories,detailId});
     const html=propertyModulePreview(draft,locale,category,{...snapshot,detailId,filters:Object.fromEntries(url.searchParams)});
     await sendPage(designerPropertyLinks(html).replace('</body>','<script src="/__wset-preview-bridge.js" defer></script></body>'),mapPolicy);return;
    }
    await sendPage(previewDocument(draft,locale,pageId),pagePolicy(pageId));return;
   }
   const moduleMatch=pathname.match(/^\/([a-z]{2,3}(?:-[a-zA-Z0-9]{2,8})*)\/eiendommer(?:\/(boliger-til-salgs|nybygg))?(?:\/(bolig\.php))?\/?$/);
   const legacyMatch=pathname.match(/^\/([a-z]{2,3}(?:-[a-zA-Z0-9]{2,8})*)\/(nybygg)(?:\/(bolig\.php))?\/?$/);
   if(moduleMatch||legacyMatch){
    const site=getSite(),language=(moduleMatch||legacyMatch)[1];
    const category=moduleMatch ? (moduleMatch[2]==='boliger-til-salgs'?'properties':moduleMatch[2]==='nybygg'?'developments':'all') : 'developments';
    const detail=moduleMatch?moduleMatch[3]:legacyMatch[3];
    const active=enabledPropertyModules(site);
    if((category==='all'?!propertyPageEnabled(site):!active.some(m=>m.id===category))||!site.languages.some(l=>l.code===language&&l.enabled!==false)){
      send(404,'text/plain; charset=utf-8','Modulen er ikke aktiv.');return;
    }
    await sendPage(propertyModulePreview(site,language,category,{filters:Object.fromEntries(url.searchParams),detailId:detail?url.searchParams.get('id'):null,...await propertyData(site)}),mapPolicy.replace("form-action 'none'","form-action 'self'"));return;
   }
   const catalogDetail=catalogueDetailRoute(getSite(),pathname);
   if(catalogDetail){
    await sendPage(previewDocument(getSite(),catalogDetail.locale,catalogDetail.page,{catalogueDetail:true}),pagePolicy('furniture'));return;
   }
   const slug=pathname.replace(/^\/+|\/+$/g,'');
   const entry=staticRoutes(getSite()).find(p=>p.slug===slug);
   if(!entry){send(404,'text/plain; charset=utf-8','Siden finnes ikke i dette prosjektet.');return;}
   const html=previewDocument(getSite(),entry.locale,entry.page);
   await sendPage(html,pagePolicy(entry.page));
   },{registry});
  }catch(error){
   if(['WSET_UNSAFE_PATH','ENOENT','ENOTDIR','ELOOP'].includes(error.code)){send(404,'text/plain; charset=utf-8','Not found');return;}
   send(500,'text/plain; charset=utf-8',String(error.code||'').startsWith('WSET_RENDER_')?error.message:String(error.message||'').startsWith('Nettsidemalen støttes ikke')?'Nettsidemalen støttes ikke av denne WSET-versjonen.':(String(error.message||'').startsWith('Rendererkontrakt:')?'Malens rendererkontrakt avviker. Installer godkjent malversjon.':'Kunne ikke vise denne siden.'));
   console.warn('Preview:',error.message);
  }
 });
 const {server}=lifecycle;
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
 const address=server.address();
 return {url:`http://127.0.0.1:${address.port}`,videoThumbnailToken,suspend:lifecycle.suspend,resume:lifecycle.resume,close:lifecycle.close};
}
