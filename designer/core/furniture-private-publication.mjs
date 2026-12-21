/** WSET furniture publication v1.0.77.
 * Website builds install only the public read-only display runtime.
 * The private catalogue, fragments and images are delivered exclusively by
 * Furniture -> Overfor mobelpakker. No XML property data is changed.
 */
import {createHash} from 'node:crypto';
import {readSafeProjectFile} from './safe-project-path.mjs';
import {migrateLegacyLocales} from '../engines/cbpm-astro-v1/lib/i18n-core.mjs';
import {publishedFurnitureCatalog,fillOriginalDemoTranslations} from './furniture-catalog.mjs';
import {publishedFurniture} from '../engines/cbpm-astro-v1/lib/furniture-preview.mjs';
import {activeRenderer,withTemplateRenderer} from './renderer-runtime.mjs';
import {readProjectTemplate} from './template-contract.mjs';
function renderFurnitureMain(site,locale,page){
 const renderer=activeRenderer();if(typeof renderer.renderFurnitureMain!=='function')throw Error('Nettsidemalen mangler native møbelrenderer.');
 const result=renderer.renderFurnitureMain(migrateLegacyLocales(site),locale,page);if(!result||typeof result.html!=='string'||!/<main\b[^>]*\bid="main"/.test(result.html)||!result.html.includes('</main>'))throw Error('Ugyldig native møbelvisning.');return result;
}
const owner=/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$/;
const image=/^\/assets\/([A-Za-z0-9_-]+\.(?:webp|png|jpe?g|avif|svg))$/i;
const slug=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
import {FURNITURE_ROOT as FOLDER} from './import-storage-layout.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const safeLocale=s=>/^[a-z]{2,3}(?:-[a-zA-Z0-9]{2,8})*$/.test(s);
const htmlEscape=s=>String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;');
const safeAsset=s=>image.exec(s||'')?.[1]||null;
const furnitureBase=site=>site?.sitePages?.find(p=>p.id==='furniture')?.slug||'mobler-interior';
const furnitureIsVisible=site=>site?.sitePages?.some(p=>p.id==='furniture'&&p.enabled!==false)===true;
const furnitureRoute=(site,locale)=>`${locale}/${furnitureBase(site)}/`;
const imageURL=(id,file)=>`/api/furniture/image.php?package=${encodeURIComponent(id)}&file=${encodeURIComponent(file)}`;
const detailURL=(site,locale,key)=>`/${furnitureRoute(site,locale)}pakke.php?slug=${encodeURIComponent(key)}`;
function rewriteLinks(html,site,locale,packages){
 for(const p of packages){
  const before=`/${furnitureRoute(site,locale)}${p.slug}/`;
  html=html.replaceAll(`href="${before}"`,`href="${htmlEscape(detailURL(site,locale,p.slug))}"`);
 }
 return html;
}
function replacePackImages(html,p){
 const names=new Set([p.media?.cover,...(p.media?.gallery||[]),...(p.rooms||[]).flatMap(r=>(r.items||[]).map(i=>i.image))].map(safeAsset).filter(Boolean));
 for(const name of names)html=html.replaceAll(`/assets/${name}`,htmlEscape(imageURL(p.id,name)));
 return html;
}
/** Each selected package is an independent private publication unit. */
function furniturePackageFragments(site,packages){
 const fragments=new Map();
 const locales=(site.languages||[]).filter(x=>x.enabled!==false).map(x=>x.code);
 for(const locale of locales){
  if(!safeLocale(locale))throw Error('Ugyldig møbelkatalogspråk.');
  for(const p of packages){
   const isolated={...site,furnitureCatalog:{...site.furnitureCatalog,packages:[p]}};
   const listing=renderFurnitureMain(isolated,locale,'furniture').html;
   const card=/<article class="cbpm-furn-card"[\s\S]*?<\/article>/.exec(listing)?.[0];
   if(!card)throw Error('Møbelkort mangler for '+p.slug);
   const fragment=renderFurnitureMain(isolated,locale,'furniture-'+p.slug).html;
   const prefix=`${FOLDER}packages/${p.id}/fragments/${locale}/`;
   fragments.set(prefix+'card.html',Buffer.from(rewriteLinks(replacePackImages(card,p),site,locale,[p])));
   fragments.set(prefix+'detail.html',Buffer.from(rewriteLinks(replacePackImages(fragment,p),site,locale,[p])));
  }
 }
 return fragments;
}
/** Prepare ONLY selected packages. The root index is merged against the live
 * server catalogue immediately before a transaction; nonselected packages
 * cannot be silently removed, even when absent from the local project. */
export async function buildFurniturePrivateFiles(site,readAsset,{selectedIds=null}={}){
 if(typeof readAsset!=='function')throw Error('Møbelmedier mangler kildekontroll.');
 site=migrateLegacyLocales(site);fillOriginalDemoTranslations(site);
 const available=furnitureIsVisible(site)?publishedFurniture(site):[];
 if(selectedIds!==null&&(!Array.isArray(selectedIds)||selectedIds.length>1000||selectedIds.some(x=>typeof x!=='string'||!owner.test(x))||new Set(selectedIds).size!==selectedIds.length))throw Error('Ugyldig utvalg av møbelpakker.');
 const ids=selectedIds===null?new Set(available.map(x=>x.id)):new Set(selectedIds);
 const packages=available.filter(p=>ids.has(p.id));
 if(ids.size!==packages.length)throw Error('Valgte møbelpakker mangler eller er ikke publiserte.');
 const catalog=publishedFurnitureCatalog(site);
 catalog.packages=catalog.packages.filter(p=>ids.has(p.id));
 const suppliers=new Set(catalog.packages.map(p=>p.supplierId));
 catalog.suppliers=catalog.suppliers.filter(p=>suppliers.has(p.id));
 const index={format:'wset-furniture-catalog-v2',version:2,suppliers:catalog.suppliers,packages:packages.map(p=>({id:p.id,slug:p.slug,file:`packages/${p.id}/package.json`}))};
 const files=new Map(),referenced=new Set();let total=0;
 const add=(name,bytes)=>{total+=bytes.length;if(total>400*1024*1024||files.size>=5000||bytes.length>35*1024*1024)throw Error('Møbelpublisering er for stor.');files.set(name,bytes);};
 add(FOLDER,Buffer.alloc(0));add(FOLDER+'packages/',Buffer.alloc(0));
 add(FOLDER+'wset-furniture-catalog.json',Buffer.from(JSON.stringify(index,null,2)+'\n'));
 const pairs=new Set();
 for(const p of packages){
  if(!owner.test(p.id)||!slug.test(p.slug))throw Error('Møbelpakken har ugyldig filidentitet.');
  const prefix=`${FOLDER}packages/${p.id}/`;
  add(prefix,Buffer.alloc(0));add(prefix+'images/',Buffer.alloc(0));
  const publicRecord=catalog.packages.find(x=>x.id===p.id);
  if(!publicRecord)throw Error('Pakken mangler offentlig projeksjon.');
  add(prefix+'package.json',Buffer.from(JSON.stringify({format:'wset-furniture-package-v1',...publicRecord},null,2)+'\n'));
  const assets=[p.media?.cover,...(p.media?.gallery||[]),...(p.rooms||[]).flatMap(r=>(r.items||[]).map(item=>item.image))].filter(Boolean);
  for(const src of assets){const name=safeAsset(src);if(!name)throw Error('Ugyldig møbelbilde: '+src);
   const key=p.id+'\0'+name;if(pairs.has(key))continue;pairs.add(key);referenced.add(name);
   const bytes=await readAsset(name,p.id);
   if(!Buffer.isBuffer(bytes)||!bytes.length||bytes.length>15*1024*1024)throw Error('Møbelbilde mangler eller er ugyldig: '+src+' ('+p.id+')');
   add(prefix+'images/'+name,bytes);
  }
 }
 for(const [name,bytes] of furniturePackageFragments(site,packages))add(name,bytes);
 return {files,packages,referenced,checksum:sha(files.get(FOLDER+'wset-furniture-catalog.json')),selectedIds:[...ids]};
}
export async function projectFurnitureAsset(root,name,id){
 if(!safeAsset('/assets/'+name)||!owner.test(id))throw Error('Ugyldig bildeplassering.');
 for(const rel of [`public/assets/${name}`,`project/media/furniture/${id}/images/${name}`]){
  try{return await readSafeProjectFile(root,rel,{maxBytes:15*1024*1024});}
  catch(e){if(e.code!=='ENOENT')throw e;}
 }
 throw Error('Møbelbilde finnes ikke i prosjektet: '+name+' ('+id+')');
}
const phpImage=`<?php
/** WSET private furniture image endpoint; current package schema only. */
declare(strict_types=1);
$id = $_GET['package'] ?? ''; $file = $_GET['file'] ?? '';
if (!is_string($id) || !preg_match('/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$/D', $id) ||
    !is_string($file) || !preg_match('/^[A-Za-z0-9_-]+\\.(?:webp|png|jpe?g|avif|svg)$/iD', $file)) { http_response_code(400); exit; }
$root = dirname(__DIR__,3) . '/storage/imports/Interior/Furniture';
if (is_file(dirname(__DIR__,3).'/storage/property/import-targets.json')) { require_once dirname(__DIR__,3).'/app/properties/cbpm-xml-folders.php'; $root=cbpmImportTarget(dirname(__DIR__,3),'Furniture'); }
$raw = @file_get_contents($root . '/wset-furniture-catalog.json');
$catalog = $raw === false ? null : json_decode($raw, true);
if (!is_array($catalog) || ($catalog['format'] ?? '') !== 'wset-furniture-catalog-v2') { http_response_code(404); exit; }
$record = null;
foreach (($catalog['packages'] ?? []) as $entry) {
    if (!is_array($entry) || ($entry['id'] ?? null) !== $id) continue;
    if (($entry['file'] ?? null) !== 'packages/' . $id . '/package.json') { http_response_code(404); exit; }
    $recordFile = $root . '/' . $entry['file'];
    $item = @file_get_contents($recordFile);
    $record = $item === false ? null : json_decode($item, true);
    if (!is_array($record) || ($record['id'] ?? '') !== $id) { http_response_code(404); exit; }
    break;
}
if (!is_array($record)) { http_response_code(404); exit; }
$images = array_merge([$record['media']['cover'] ?? ''], $record['media']['gallery'] ?? []);
foreach (($record['rooms'] ?? []) as $room) foreach (($room['items'] ?? []) as $item) $images[] = $item['image'] ?? '';
if (!in_array('/assets/' . $file, $images, true)) { http_response_code(404); exit; }
$basePath = $root . '/packages/' . $id . '/images';
$imageRoot = realpath($basePath); $target = $imageRoot !== false ? realpath($imageRoot . '/' . $file) : false;
if ($imageRoot === false || $target === false || !str_starts_with($target, $imageRoot . DIRECTORY_SEPARATOR) || !is_file($target)) { http_response_code(404); exit; }
$ext = strtolower(pathinfo($file, PATHINFO_EXTENSION));
$mime = ['webp'=>'image/webp','jpg'=>'image/jpeg','jpeg'=>'image/jpeg','png'=>'image/png','avif'=>'image/avif','svg'=>'image/svg+xml'][$ext] ?? null;
if (!$mime) { http_response_code(400); exit; }
header('Content-Type: ' . $mime);
if ($ext === 'svg') header('Content-Security-Policy: sandbox');
header('X-Content-Type-Options: nosniff'); header('Cache-Control: public, no-cache, must-revalidate');
header('Content-Length: ' . (string)filesize($target)); readfile($target);
`;
function injectPHP(html,header,serve,{dynamicTitle=false,analytics=false}={}){
 const match=/<main\b[^>]*\bid=["']main["'][^>]*>[\s\S]*?<\/main>/i.exec(html);
 if(!match)throw Error('Nettsidemalen mangler <main id="main"> på møbelsiden.');
 if(!/<\/html>/i.test(html))throw Error('Møbelsiden mangler avsluttende HTML.');
 // Public shell comes from the VERIFIED compiled template, not project HTML.
 let shell=analytics?html.replace(/<\/head>/i,'<?php echo $waHead; ?></head>'):html;
 if(dynamicTitle){
  shell=shell.replace(/<title>[\s\S]*?<\/title>/i,`<title><?php echo htmlspecialchars($pageTitle, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); ?></title>`);
  // Heading and the page description are supplied by the private active catalogue.
  shell=shell.replace(/(<meta\s+name=["']description["']\s+content=)["'][^"']*["']/i, `$1"<?php echo htmlspecialchars($pageDescription, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); ?>"`);
 }
 const updated=/<main\b[^>]*\bid=["']main["'][^>]*>[\s\S]*?<\/main>/i.exec(shell);
 if(!updated)throw Error('Møbelsiden mistet hovedinnholdet under publisering.');
 return Buffer.from(header+shell.slice(0,updated.index)+serve+shell.slice(updated.index+updated[0].length));
}
// Load only the approved analytics module runtime. No client-generated package IDs
// are trusted: page and card contexts are signed from verified private records.
const furnitureAnalyticsPHP=String.raw`$waHead = '';
$waCfg = null;
try {
    $waBootstrap=dirname(__DIR__,3).'/app/analytics/bootstrap.php';
    if (is_file($waBootstrap)) {
        require_once $waBootstrap;
        $waCandidate=\Wset\Analytics\loadConfig();
        if (function_exists('Wset\\Analytics\\furnitureContext') && ($waCandidate['furnitureEnabled']??false)===true && ($waCandidate['enabled']??false)===true) $waCfg=$waCandidate;
    }
} catch (Throwable $waErr) { $waCfg=null; }
`;
function phpHeader(locale,{analytics=false}={}){return `<?php
/** Read-only furniture page; dynamic content lives outside webroot. */
declare(strict_types=1);
$root = dirname(__DIR__,3) . '/storage/imports/Interior/Furniture';
if (is_file(dirname(__DIR__,3).'/storage/property/import-targets.json')) { require_once dirname(__DIR__,3).'/app/properties/cbpm-xml-folders.php'; $root=cbpmImportTarget(dirname(__DIR__,3),'Furniture'); }
$locale = '${locale}';
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
${analytics?furnitureAnalyticsPHP:''}`}
const catalogueCheck=(messages)=>`$catalogFile = $root . '/wset-furniture-catalog.json';
$unpublished = !is_file($catalogFile);
$catalog = $unpublished ? ['packages' => []] : json_decode((string)file_get_contents($catalogFile), true);
if (!is_array($catalog) || (!$unpublished && ($catalog['format'] ?? '') !== 'wset-furniture-catalog-v2')) {
    http_response_code(503); header('Content-Type: text/plain; charset=UTF-8'); exit(base64_decode('${messages.catalogue}'));
}
function furnitureRecord(array $entry, string $root): ?array {
    $id = $entry['id'] ?? '';
    if (!is_string($id) || !preg_match('/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$/D', $id)) return null;
    if (($entry['file'] ?? null) !== 'packages/' . $id . '/package.json') return null;
    $filename = $root . '/' . $entry['file'];
    if (!is_file($filename) || filesize($filename) > 256 * 1024) return null;
    $data = json_decode((string)file_get_contents($filename), true);
    return is_array($data) && ($data['id'] ?? '') === $id && ($data['slug'] ?? '') === ($entry['slug'] ?? '') ? $data : null;
}
`;
const serveFragment=`<?php readfile($fragment); ?>`;
/** A furniture route may be absent from a template's compiled HTML output.
 * WSET owns the dynamic furniture presentation, so derive the HTML SHELL from
 * that locale's actual compiled homepage, not from a generic/dummy template.
 * The temporary HTML is removed when the final PHP document is installed.
 * Never synthesize a shell if the project has disabled the furniture page.
 */
/** Replace ONLY the furniture pages; other static pages, XML property runtime
 * and media paths are not rewritten. */
export function installFurniturePublicRuntime(pub,site){
 if(!furnitureIsVisible(site))return {changed:false,routes:0};
 site=migrateLegacyLocales(site);
 const root=furnitureBase(site);let routes=0;const waEnabled=site?.websiteAnalytics?.enabled===true&&site?.websiteAnalytics?.furniture===true;
 if(!pub.has('api/furniture/image.php'))pub.set('api/furniture/image.php',Buffer.from(phpImage));
 for(const lang of (site.languages||[]).filter(x=>x.enabled!==false)){
  const locale=lang.code;
  const message=(key,fallback)=>{const value=site.i18n?.ui?.[locale]?.[key]??site.i18n?.ui?.[site.defaultLanguage]?.[key];return Buffer.from(typeof value==='string'&&value.trim()?value:fallback).toString('base64');};
  const messages=Object.fromEntries(Object.entries({"catalogue":"Furniture catalogue unavailable.","entry":"Invalid catalogue entry.","package":"Missing furniture package.","id":"Invalid package ID.","card":"Furniture card unavailable.","page":"Furniture page unavailable.","unavailable":"Furniture package unavailable."}).map(([field,fallback])=>[field,message('ui.furniture.error.'+field,fallback)]));
  const base=`${locale}/${root}/`,listing=pub.get(base+'index.html');
  if(!listing)throw Error('Eksport mangler møbelkatalog for '+locale+'.');
  const shell=listing.toString('utf8');
  // This empty-state HTML contains NO furniture package data and is shown
  // until the first independent Furniture transfer. It uses the existing theme.
  const emptySite={...site,furnitureCatalog:{version:1,suppliers:[],packages:[]}};
  let emptyMain=renderFurnitureMain(emptySite,locale,'furniture').html;
  // Astro moves static public images into assets/images/. The private catalogue
  // image endpoint is separate and must not be rewritten.
  emptyMain=emptyMain.replace(/(src=["'])\/assets\/([A-Za-z0-9_-]+\.(?:webp|png|jpe?g|avif|svg))(["'])/gi,
   (match,before,file,after)=>pub.has('assets/images/'+file)?before+'/assets/images/'+file+after:match);
  // Never show a broken image when a project references a missing hero asset.
  // Prefer verified theme assets, otherwise retain the designed colour block.
  emptyMain=emptyMain.replace(/(<div class="cbpm-furn-hero-image">)(<img[^>]*>)(<\/div>)/i,(whole,open,img,close)=>{
   const src=/\bsrc="([^"]+)"/.exec(img)?.[1]||'';
   if(src.startsWith('/')&&pub.has(src.slice(1)))return whole;
   const available=['interior.webp','hero.webp','hero-square.webp'].find(file=>pub.has('assets/images/'+file));
   return open+(available?img.replace(/\bsrc="[^"]+"/,'src="/assets/images/'+available+'"'):'')+close;
  });
  const emptyEncoded=Buffer.from(emptyMain).toString('base64');
  const listingHeader=phpHeader(locale,{analytics:waEnabled})+catalogueCheck(messages)+(waEnabled?String.raw`
if ($waCfg!==null) {
  $waContext=\Wset\Analytics\furnitureContext($waCfg,'furniture','furniture_catalogue_view','all');
  if ($waContext!==null) {
    $waHead='<meta name="wset-analytics-page" content="furniture"><meta name="wset-analytics-furniture-view" content="'.htmlspecialchars($waContext,ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8').'">';
    $waHead.='<script defer src="/assets/analytics/collector.js"></script><script defer src="/assets/analytics/consent.js"></script>';
  }
}
`: '')+'/* WSET_FURNITURE_SEARCH_V1 */\n?>';
  const listingServe=`<?php
{
  $main = base64_decode('${emptyEncoded}');
  if (!$unpublished) {
    $cards = ''; $count = 0;
    foreach (($catalog['packages'] ?? []) as $entry) {
      if (!is_array($entry)) { http_response_code(503); header('Content-Type: text/plain; charset=UTF-8'); exit(base64_decode('${messages.entry}')); }
      $package = furnitureRecord($entry, $root);
      if (!is_array($package)) { http_response_code(503); header('Content-Type: text/plain; charset=UTF-8'); exit(base64_decode('${messages.package}')); }
      $id = $package['id'] ?? ''; $slug = $package['slug'] ?? '';
      if (!is_string($id) || !preg_match('/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$/D', $id) ||
          !is_string($slug) || !preg_match('/^[a-z0-9]+(?:-[a-z0-9]+)*$/D', $slug)) { http_response_code(503); header('Content-Type: text/plain; charset=UTF-8'); exit(base64_decode('${messages.id}')); }
      $card = '';
      $cardFile = $root . '/packages/' . $id . '/fragments/' . $locale . '/card.html';
      if (is_file($cardFile)) $card = (string)file_get_contents($cardFile);
      if ($card === '') { http_response_code(503); header('Content-Type: text/plain; charset=UTF-8'); exit(base64_decode('${messages.card}')); }
      ${waEnabled?String.raw`if ($waCfg!==null) {
        $waCard=\Wset\Analytics\furnitureContext($waCfg,'furniture','furniture_card_click',$id);
        if ($waCard!==null) $card=str_replace('<article class="cbpm-furn-card"','<article class="cbpm-furn-card" data-wa-furniture-card="'.htmlspecialchars($waCard,ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8').'"',$card);
      }
      `:''}$cards .= $card; $count++;
    }
    if ($count) {
      $main = str_replace('<!--WSET_FURNITURE_CARDS-->', $cards, $main);
      $main = str_replace('data-furn-carousel hidden', 'data-furn-carousel', $main);
      $main = preg_replace('/<div class="cbpm-furn-empty">[\\s\\S]*?<\\/div>/', '', $main, 1);
      // Keep the original locale-specific unit (møbelpakker / furniture packages).
      $main = preg_replace_callback('/(<div class="cbpm-furn-result-count" data-furn-count>)[0-9]+/', static function (array $match) use ($count): string { return $match[1] . $count; }, $main, 1);
    }
  }
  echo $main;
}
?>`;
  pub.set(base+'index.php',injectPHP(shell,listingHeader,listingServe,{analytics:waEnabled}));
  const detailHeader=phpHeader(locale,{analytics:waEnabled})+catalogueCheck(messages)+`if ($unpublished) { http_response_code(404); exit; }
$slug = $_GET['slug'] ?? '';
if (!is_string($slug) || !preg_match('/^[a-z0-9]+(?:-[a-z0-9]+)*$/D', $slug)) { http_response_code(404); exit; }
$furniturePackageUnavailable = base64_decode('${messages.unavailable}');
$selected = null; $entry = null;
foreach (($catalog['packages'] ?? []) as $row) {
    if (($row['slug'] ?? null) === $slug) { $entry = $row; $selected = furnitureRecord($row, $root); break; }
}
if (!is_array($selected) || ($selected['slug'] ?? '') !== $slug) { http_response_code(404); exit; }
$pageTitle = (string)($selected['title'][$locale] ?? $selected['title']['no'] ?? $selected['title']['en'] ?? 'Furniture');
$pageDescription = (string)($selected['summary'][$locale] ?? $selected['summary']['no'] ?? $selected['summary']['en'] ?? '');
$id = $selected['id'];
$fragment = $root . '/packages/' . $id . '/fragments/' . $locale . '/detail.html';
if (!is_file($fragment)) { http_response_code(503); header('Content-Type: text/plain; charset=UTF-8'); exit(base64_decode('${messages.page}')); }
${waEnabled?String.raw`if ($waCfg!==null) {
  $waView=\Wset\Analytics\furnitureContext($waCfg,'furniture-detail','furniture_detail_view',$id);
  $waEnquiry=\Wset\Analytics\furnitureContext($waCfg,'furniture-detail','furniture_enquiry_click',$id);
  if ($waView!==null && $waEnquiry!==null) {
    $waHead='<meta name="wset-analytics-page" content="furniture-detail"><meta name="wset-analytics-furniture-view" content="'.htmlspecialchars($waView,ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8').'">';
    $waHead.='<meta name="wset-analytics-furniture-enquiry" content="'.htmlspecialchars($waEnquiry,ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8').'">';
    $waHead.='<script defer src="/assets/analytics/collector.js"></script><script defer src="/assets/analytics/consent.js"></script>';
  }
}
`:''}/* WSET_FURNITURE_SEARCH_V1 */
?>`;
  // Use the already styled, verified furniture shell for every dynamic detail page.
  pub.set(base+'pakke.php',injectPHP(shell,detailHeader,serveFragment,{dynamicTitle:true,analytics:waEnabled}));
  // Publish exactly ONE directory index: PHP. The compiled HTML was a build
  // artifact only; never deploy a duplicate index.html or redirect.
  pub.delete(base+'index.html');
  // No individual package page belongs in the website ZIP. Package
  // slugs are resolved exclusively through pakke.php after a data transfer.
  for(const path of [...pub.keys()])if(path.startsWith(base)&&path!==base+'index.php'&&path!==base+'pakke.php')pub.delete(path);
  routes+=2;
 }
 // Never expose furniture media as public duplicate files.
 for(const name of [...pub.keys()])if(/^assets\/furniture\//.test(name))pub.delete(name);
 return {changed:true,routes};
}
/** Project-independent subset of FTP/SFTP publication payload. */
/** Content source and presentation target are explicitly separate. Never mutate either project. */
export async function furnitureExportEntries({root,site,selectedIds=null,contentOnly=false,targetRoot=null},{executor}={}){
 if(contentOnly&&!targetRoot)throw Error('Velg målprosjekt for møbelpublisering fra lokalt innhold.');
 if(!contentOnly&&targetRoot)throw Error('Et aktivt nettsted bruker sin egen nettsidemal.');
 const presentationRoot=contentOnly?targetRoot:root;
 const template=await readProjectTemplate(presentationRoot,{executor});
 const targetBytes=contentOnly?await readSafeProjectFile(presentationRoot,'project/website.json',{maxBytes:8*1024*1024}):null;
 const targetSite=contentOnly?JSON.parse(targetBytes.toString('utf8')):site;
 if(contentOnly&&!furnitureIsVisible(targetSite))throw Error('Aktiver Møbler & interiør i målprosjektet først.');
 const renderSite=contentOnly?{...targetSite,furnitureCatalog:structuredClone(site.furnitureCatalog)}:site;
 const {result,target}=await withTemplateRenderer(template,async()=>({result:await buildFurniturePrivateFiles(renderSite,(name,id)=>projectFurnitureAsset(root,name,id),{selectedIds}),target:{id:template.id,version:template.templateVersion,renderer:activeRenderer().rendererFingerprint,localeCodes:renderSite.languages.filter(l=>l.enabled!==false).map(l=>l.code),route:furnitureBase(renderSite),...(targetBytes?{projectDigest:sha(targetBytes)}:{})}}));
 const entries=[...result.files].map(([name,bytes])=>({name,bytes}));
 entries.push({name:'WSET-OVERFORING.json',bytes:Buffer.from(JSON.stringify({format:'wset-furniture-transfer-v2',packageCount:result.packages.length,target,files:entries.filter(e=>!e.name.endsWith('/')).map(e=>e.name)},null,2)+'\n')});
 entries.push({name:'LES-MEG.txt',bytes:Buffer.from('WSET Furniture: overfør kun storage/imports/Interior/Furniture/ til kontomappen UTENFOR www/. Bruk kun nettstedet som samsvarer med målmalen i WSET-OVERFORING.json. Installer eller oppdater nettsiden med oppdatert PHP-ruter først. Bare valgte pakker endres ved separat overføring; øvrige pakker beholdes. Ikke slett andre private data eller XML-kilder. WSET-OVERFORING.json og LES-MEG.txt skal ikke lastes opp.\n')});
 return {...result,entries,count:result.packages.length,target};
}
