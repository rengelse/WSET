<?php
declare(strict_types=1);
namespace WSET;
/** Read-only viewer payload, bound to current published response cards. */
final class PropertyViewer {
 public static function mediaUrl(mixed $url):?string {
  if(!is_string($url)||strlen($url)>2048||!preg_match('/^[\x21-\x7e]+$/D',$url)||str_contains($url,'\\'))return null;
  if(preg_match('~^/api/property/image\.php\?file=images%2F[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}%2F[a-zA-Z0-9][a-zA-Z0-9_.-]{0,119}\.(?:jpe?g|png|webp|avif)$~iD',$url)&&!str_contains($url,'..'))return $url;
  $p=parse_url($url);
  if(!is_array($p)||($p['scheme']??'')!=='https'||isset($p['user'])||isset($p['pass'])||isset($p['fragment'])||($p['port']??443)!==443)return null;
  $host=$p['host']??'';
  if(filter_var($host,FILTER_VALIDATE_IP)!==false||!preg_match('/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9-]{2,63}$/iD',$host)||preg_match('/\.(?:local|localhost|internal|test|example|invalid)$/iD',$host))return null;
  return $url;
 }
 public static function coordinates(mixed $lat,mixed $lon):?array {
  if(!is_numeric($lat)||!is_numeric($lon))return null;
  $lat=(float)$lat;$lon=(float)$lon;
  if(!is_finite($lat)||!is_finite($lon)||abs($lat)>85.051129||abs($lon)>180||($lat==0.0&&$lon==0.0))return null;
  return [$lon,$lat];
 }
 public static function gallery(array $row):array {
  $out=[];
  foreach((array)($row['images']??[]) as $image){
   if(!is_array($image)||($image['kind']??null)!=='photo'||($image['license_status']??null)!=='approved'||!function_exists('cbpmPropertyImageURL'))continue;
   $source=is_string($image['source_url']??null)?$image['source_url']:null;
   $local=is_string($image['local_path']??null)?$image['local_path']:null;
   $url=self::mediaUrl(\cbpmPropertyImageURL($source,$local,'approved'));
   if($url!==null&&!in_array($url,$out,true))$out[]=$url;
   if(count($out)>=50)break;
  }return $out;
 }
 public static function render(array $result,array $cards,string $locale,bool $mapsV1=false):array {
  $out=[];$cardUrls=array_column($cards,'url');
  foreach(array_slice((array)($result['items']??[]),0,10) as $item){
   if(!is_array($item)||!WebsiteKnowledge::safeRecord($item)||($item['publication_status']??'published')!=='published'||($item['offer_type']??'sale')!=='sale')continue;
   $url=$item['url']??'';$id=(string)($item['id']??'');
   if(!is_string($url)||!in_array($url,$cardUrls,true)||!preg_match('~^/(no|en|es|de|da|fi|fr|nl|pl|sv|ru)/eiendommer/bolig\.php\?id=([1-9][0-9]{0,15})$~D',$url,$m)||$m[2]!==$id)continue;
   $images=[];foreach((array)($item['viewer_images']??[]) as $image){$v=self::mediaUrl($image);if($v!==null&&!in_array($v,$images,true))$images[]=$v;if(count($images)>=50)break;}
   $context=(array)($result['context']??[]);$advice='';
   // Only show a personalized evaluation when this item was actually ranked in the response.
   $ranking=(array)($result['personalized']['ranking']??[]);
   if(in_array($id,array_map('strval',array_column($ranking,'id')),true)||($result['intent']??'')==='recommend'){
    $prefs=(array)($context['preferences']??[]);$soft=(array)($context['soft_requirements']??[]);$hard=(array)($context['criteria']??[]);
    $rank=Recommendations::rank([$item],$prefs,$soft,$hard);
    $position=array_search($id,(array)($context['last_property_ids']??[]),true);
    $advice=Recommendations::explain($rank,$prefs,$locale,$hard,$soft,[$id=>$position===false?1:$position+1]);
   }
   $number=static fn($v,$zero=false)=>is_numeric($v)&&is_finite((float)$v)&&($zero?(float)$v>=0:(float)$v>0)?(float)$v:null;
   $out[$url]=['property_id'=>$id,'url'=>$url,'reference'=>mbSafe((string)($item['reference']??''),100),'images'=>$images,'area_basis'=>in_array($item['area_basis']??null,['built','usable'],true)?$item['area_basis']:null,'terrace_m2'=>$number($item['terrace_m2']??null),'distance_beach_m'=>$number($item['distance_beach_m']??null,true),'pool_type'=>in_array($item['pool_type']??null,['private','shared'],true)?$item['pool_type']:null,'listing_category'=>in_array($item['listing_category']??null,['new','resale'],true)?$item['listing_category']:null,'advice'=>mbSafe($advice,6000)];
   if($mapsV1){$xy=$item['coordinates']??null;$out[$url]['coordinates']=is_array($xy)&&array_is_list($xy)&&count($xy)===2?self::coordinates($xy[1],$xy[0]):null;}
  }return array_values($out);
 }
}
