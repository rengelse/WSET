/** Host-owned SEO adapter for the independently transferred furniture catalogue.
 * Only generated PHP shells bearing the host marker may be transformed. */
import {markupTokens,attribute} from './publication-markup.mjs';
import {literalMarkup} from './universal-website-assets.mjs';
export const FURNITURE_SEARCH_SLOT='/* WSET_FURNITURE_SEARCH_V1 */';
const helperPath='api/furniture/search.php';
const sitemapPath='sitemap-dynamic-furniture.php';
const php=String.raw`<?php
/** Read-only WSET furniture search adapter. Never exposes catalogue records. */
declare(strict_types=1);
if (isset($_SERVER['SCRIPT_FILENAME']) && realpath($_SERVER['SCRIPT_FILENAME'])===__FILE__) { http_response_code(404); exit; }
function wsetFurnSearchConfig(): array { return json_decode(base64_decode('__CONFIG__'), true, 16, JSON_THROW_ON_ERROR); }
function wsetFurnSearchEsc(string $s): string { return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }
function wsetFurnSearchRoot(): string { $account=dirname(__DIR__,3);if(is_file($account.'/storage/property/import-targets.json')){require_once $account.'/app/properties/cbpm-xml-folders.php';return cbpmImportTarget($account,'Furniture');}return $account.'/storage/imports/Interior/Furniture'; }
function wsetFurnSearchRead(string $path,int $limit): array {
    clearstatcache(true,$path);
    if(realpath($path)!==$path || !is_file($path) || filesize($path)>$limit) throw new RuntimeException('Catalogue unavailable');
    $raw=@file_get_contents($path,false,null,0,$limit+1);
    if(!is_string($raw)||strlen($raw)>$limit) throw new RuntimeException('Catalogue unavailable');
    $data=json_decode($raw,true,64,JSON_THROW_ON_ERROR);
    if(!is_array($data)) throw new RuntimeException('Catalogue unavailable');
    return $data;
}
function wsetFurnSearchCatalog(string $root, array $catalog, ?string $onlySlug=null): array {
    if(($catalog['format']??null)!=='wset-furniture-catalog-v2'||!is_array($catalog['packages']??null)||count($catalog['packages'])>10000) throw new RuntimeException('Catalogue unavailable');
    $records=[];$ids=[];
    foreach($catalog['packages'] as $entry){
        if(!is_array($entry))throw new RuntimeException('Catalogue unavailable');
        $id=$entry['id']??null;$slug=$entry['slug']??null;
        if(!is_string($id)||!preg_match('/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$/D',$id)||!is_string($slug)||!preg_match('/^[a-z0-9]+(?:-[a-z0-9]+)*$/D',$slug)||strlen($slug)>200||isset($ids[$id])||array_key_exists($slug,$records)||($entry['file']??null)!=='packages/'.$id.'/package.json') throw new RuntimeException('Catalogue unavailable');
        if($onlySlug!==null && $slug!==$onlySlug){$ids[$id]=true;$records[$slug]=null;continue;}
        $record=wsetFurnSearchRead($root.'/'.$entry['file'],256*1024);
        if(($record['format']??null)!=='wset-furniture-package-v1'||($record['id']??null)!==$id||($record['slug']??null)!==$slug||isset($record['status'])&&$record['status']!=='published') throw new RuntimeException('Catalogue unavailable');
        $ids[$id]=true;$records[$slug]=$id;
    }
    return $onlySlug===null?$records:array_filter($records,static fn($id)=>$id!==null);
}
function wsetFurnSearchFragment(string $root,string $id,string $locale,string $part): bool {
    $path=$root.'/packages/'.$id.'/fragments/'.$locale.'/'.$part.'.html';
    clearstatcache(true,$path);
    return realpath($path)===$path && is_file($path) && is_readable($path) && filesize($path)>0;
}
function wsetFurnSearchLocales(array $config,string $root,array $records,?string $slug): array {
    if(!$records)return [];
    $available=[];
    foreach($config['routes'] as $route){
        $locale=$route['locale'];$ok=true;
        if($slug!==null){$ok=isset($records[$slug])&&wsetFurnSearchFragment($root,$records[$slug],$locale,'detail');}
        else foreach($records as $id){if(!wsetFurnSearchFragment($root,$id,$locale,'card')){$ok=false;break;}}
        if($ok)$available[$locale]=$route['url'].($slug!==null?'pakke.php?slug='.rawurlencode($slug):'');
    }
    return $available;
}
function wsetFurnSearchHead(array $catalog,bool $unpublished,string $root,string $locale,?string $slug,string $extra): string {
    $noindex='<meta name="robots" content="noindex,follow'.$extra.'">';
    if($unpublished)return $noindex;
    try{
        $records=wsetFurnSearchCatalog($root,$catalog,$slug);
        $urls=wsetFurnSearchLocales(wsetFurnSearchConfig(),$root,$records,$slug);
        if(!isset($urls[$locale])){if($records)http_response_code(503);return $noindex;}
        $html='<meta name="robots" content="index,follow'.$extra.'"><link rel="canonical" href="'.wsetFurnSearchEsc($urls[$locale]).'">';
        foreach($urls as $lang=>$url)$html.='<link rel="alternate" hreflang="'.wsetFurnSearchEsc($lang).'" href="'.wsetFurnSearchEsc($url).'">';
        return $html;
    }catch(Throwable $e){http_response_code(503);return $noindex;}
}
function wsetFurnSearchSitemap(): void {
    header('Content-Type: application/xml; charset=UTF-8');header('Cache-Control: no-store');header('X-Robots-Tag: noindex');
    if(!in_array($_SERVER['REQUEST_METHOD']??'GET',['GET','HEAD'],true)){http_response_code(405);header('Allow: GET, HEAD');return;}
    try{
        $root=wsetFurnSearchRoot();$config=wsetFurnSearchConfig();$file=$root.'/wset-furniture-catalog.json';
        // Missing catalogue may mean first transfer or a transient storage failure.
        // Never declare removals from an unavailable catalogue.
        $records=wsetFurnSearchCatalog($root,wsetFurnSearchRead($file,4*1024*1024));
        $urls=[];
        if($records){
            $listing=wsetFurnSearchLocales($config,$root,$records,null);
            if(count($listing)!==count($config['routes']))throw new RuntimeException('Incomplete catalogue');
            $urls=array_values($listing);
            foreach(array_keys($records) as $slug){
                $detail=wsetFurnSearchLocales($config,$root,$records,(string)$slug);
                if(count($detail)!==count($config['routes']))throw new RuntimeException('Incomplete catalogue');
                foreach($detail as $url)$urls[]=$url;
                if(count($urls)>50000)throw new RuntimeException('Sitemap limit');
            }
        }
        $xml='<?xml version="1.0" encoding="UTF-8"?>'."\n".'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'."\n";
        foreach($urls as $url)$xml.='<url><loc>'.htmlspecialchars($url,ENT_XML1|ENT_QUOTES,'UTF-8').'</loc></url>'."\n";
        $xml.='</urlset>'."\n";
        if(strlen($xml)>50*1024*1024)throw new RuntimeException('Sitemap limit');
        if(($_SERVER['REQUEST_METHOD']??'GET')!=='HEAD')echo $xml;
    }catch(Throwable $e){http_response_code(503);header('Content-Type: text/plain; charset=UTF-8');header('Retry-After: 300');if(($_SERVER['REQUEST_METHOD']??'GET')!=='HEAD')echo 'Furniture sitemap temporarily unavailable';}
}
`;
export function planFurnitureSearch(pub,routes,{origin,excludedIds}){
 const updates=new Map(),creates=new Map(),selected=[];
 if(excludedIds.has('furniture'))return {updates,creates,count:0,sitemap:null};
 for(const r of routes.filter(r=>r.page==='furniture')){
  const file=r.slug+'/index.php',detail=r.slug+'/pakke.php';
  if(!pub.has(file))continue;
  const source=pub.get(file).toString('utf8');
  if(!source.includes(FURNITURE_SEARCH_SLOT))continue; // not a host-generated shell
  if(!pub.has(detail)||r.slug.split('/').length!==2||r.slug.split('/')[0]!==r.locale)throw Error('SEO: ugyldig dynamisk møbelrute.');
  selected.push({...r,file,detail,url:origin+'/'+r.slug.split('/').map(encodeURIComponent).join('/')+'/'});
 }
 if(!selected.length)return {updates,creates,count:0,sitemap:null};
 if(new Set(selected.map(r=>r.locale.toLowerCase())).size!==selected.length)throw Error('SEO: duplisert møbelspråk.');
 for(const name of [helperPath,sitemapPath])if([...pub.keys()].some(n=>n.toLowerCase()===name))throw Error('SEO: eksisterende møbelressurs: '+name);
 for(const r of selected)for(const [file,isDetail] of [[r.file,false],[r.detail,true]]){
  let src=pub.get(file).toString('utf8');
  if(src.split(FURNITURE_SEARCH_SLOT).length!==2)throw Error('SEO: ugyldig møbelintegrasjon: '+file);
  const literal=literalMarkup(src);if(literal===null)throw Error('SEO: uleselig møbeldokument.');
  const tokens=markupTokens(literal,{stopAfterHead:true,document:file,phase:'SEO møbler'});
  const head=tokens.find(t=>t.type==='open'&&t.name==='head'),end=tokens.find(t=>t.type==='close'&&t.name==='head');
  if(!head||!end)throw Error('SEO: mangler møbeldokumenthode.');
  const tags=tokens.filter(t=>t.type==='open'&&t.start>=head.end&&t.end<=end.start);
  const robots=tags.filter(t=>t.name==='meta'&&attribute(t,'name').toLowerCase()==='robots');if(robots.length>1)throw Error('SEO: duplisert robots-meta: '+file);
  const extra=robots.length?attribute(robots[0],'content').split(',').map(x=>x.trim()).filter(x=>x&&!/^(?:noindex|nofollow|index|follow|none|all)$/i.test(x)):[];
  // Only literal robots/canonical/hreflang tags; title/body/Analytics stay intact.
  const remove=tags.filter(t=>robots.includes(t)||t.name==='link'&&(attribute(t,'rel').toLowerCase().split(/\s+/).includes('canonical')||attribute(t,'rel').toLowerCase().split(/\s+/).includes('alternate')&&t.attrs.has('hreflang')));
  src=src.slice(0,end.start)+'<?php echo $wsetFurnitureSearchHead; ?>'+src.slice(end.start);
  for(const tag of remove.sort((a,b)=>b.start-a.start))src=src.slice(0,tag.start)+src.slice(tag.end);
  const extraEncoded=Buffer.from(extra.length?','+extra.join(','):'').toString('base64');
  // Encode template-originated directives rather than interpolating PHP syntax.
  src=src.replace(FURNITURE_SEARCH_SLOT,`require_once dirname(__DIR__,2).'/api/furniture/search.php';\n$wsetFurnitureSearchHead = wsetFurnSearchHead($catalog,$unpublished,$root,$locale,${isDetail?'$slug':'null'},htmlspecialchars(base64_decode('${extraEncoded}'),ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8'));`);
  if(isDetail){
   // A known catalogue entry with an unreadable record is not a removed page.
   const guard="if (!is_array($selected) || ($selected['slug'] ?? '') !== $slug) { http_response_code(404); exit; }";
   if(src.split(guard).length!==2)throw Error('SEO: uventet møbelstatuskontroll.');
   src=src.replace(guard,"if (is_array($entry) && !is_array($selected)) { http_response_code(503); header('Content-Type: text/plain; charset=UTF-8'); exit($furniturePackageUnavailable ?? 'Furniture package unavailable.'); }\n"+guard);
  }
  updates.set(file,Buffer.from(src));
 }
 const config=Buffer.from(JSON.stringify({routes:selected.map(r=>({locale:r.locale,url:r.url}))})).toString('base64');
 creates.set(helperPath,Buffer.from(php.replace('__CONFIG__',config)));
 creates.set(sitemapPath,Buffer.from("<?php\nrequire __DIR__ . '/api/furniture/search.php';\nwsetFurnSearchSitemap();\n"));
 return {updates,creates,count:selected.length,sitemap:sitemapPath};
}
