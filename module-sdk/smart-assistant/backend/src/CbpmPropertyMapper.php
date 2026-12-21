<?php
declare(strict_types=1);
namespace WSET;
/** Map ONLY published public CBPM XML catalogue records to assistant search fields. */
final class CbpmPropertyMapper {
 public static function convert(array $rows,string $lang='no'):array {
  $out=[];$seen=[];
  foreach($rows as $r){
   if(!is_array($r)||!WebsiteKnowledge::safeRecord($r)||($r['publication_status']??'published')!=='published'||($r['offer_type']??'sale')!=='sale')continue;
   $id=(string)($r['id']??'');
   if(!preg_match('/^[0-9]{1,16}$/D',$id)||isset($seen[$id]))continue;
   $seen[$id]=true;
   $price=$r['price']??null;$area=$r['built_area']??null;$beds=$r['beds']??null;$baths=$r['baths']??null;
   $currency=strtoupper((string)($r['currency']??'EUR'));
   // No implicit FX conversion. Non-EUR listings have unknown EUR price.
   $money=$currency==='EUR'&&is_numeric($price)&&(float)$price>0?(float)$price:null;
   $place=trim((string)($r['city']??''));$kind=strtolower(trim((string)($r['property_type']??'')));
   $kind=match($kind){'town house','town-house'=>'townhouse', default=>$kind};
   // The published catalogue assigns new_build by its authoritative folder.
   $category=in_array($r['listing_category']??null,['new','resale'],true)?$r['listing_category']:null;
   if(in_array($r['new_build']??null,[0,1,'0','1',false,true],true))$category=(bool)$r['new_build']?'new':'resale';
   $poolType=in_array($r['pool_type']??null,['private','shared'],true)?$r['pool_type']:null;
   $poolTypes=[];$distances=[];$terraces=[];$seaView=null;
   foreach((array)($r['features']??[]) as $feature){
    if(!is_string($feature))continue;
    $feature=trim($feature);
    if(strcasecmp($feature,'Views: Sea')===0)$seaView=true;
    if(strcasecmp($feature,'Private Pool')===0)$poolTypes['private']=true;
    if(strcasecmp($feature,'Communal Pool')===0)$poolTypes['shared']=true;
    if(preg_match('~^Terrace:\s*(\d+(?:\.\d+)?)\s*Msq\.$~iD',$feature,$m) && (float)$m[1]>0 && (float)$m[1]<=10000)$terraces[$m[1]]=true;
    if(preg_match('~^Beach:\s*(\d+)\s*Meters$~iD',$feature,$m) && (float)$m[1]<=1000000)$distances[(int)$m[1]]=true;
   }
   // Contradictory or ambiguous feature labels are not evidence of exclusive pool type.
   if($poolType===null && count($poolTypes)===1)$poolType=array_key_first($poolTypes);
   if(($r['has_pool']??null)===0||($r['has_pool']??null)==='0'||($r['has_pool']??null)===false)$poolType=null;
   $beach=count($distances)===1?array_key_first($distances):null;
   $titles=$r['descriptions']??[];$localized=$titles[$lang]??$titles['en']??$titles['es']??$titles['no']??[];
   $title=trim((string)($localized['title']??''));
   if($title==='')$title=trim($kind.' · '.$place,' ·');
   $out[]=['id'=>$id,'reference'=>trim((string)($r['reference']??'')),'title'=>mbSafe($title,300),'city'=>mbSafe($place,150),'province'=>is_string($r['province']??null)&&trim($r['province'])!==''?mbSafe(trim($r['province']),150):null,'type'=>$kind,
    'price_eur'=>$money,'area_m2'=>is_numeric($area)&&(float)$area>0?(float)$area:null,
    'area_basis'=>'built', // source field is explicitly built_area
    'bedrooms'=>is_numeric($beds)&&(int)$beds>=0?(int)$beds:null,
    'bathrooms'=>is_numeric($baths)&&(int)$baths>=0?(int)$baths:null,
    'pool'=>array_key_exists('has_pool',$r)&&in_array($r['has_pool'],[true,false,0,1,'0','1'],true)?(bool)$r['has_pool']:null,
    'listing_category'=>$category,
    'pool_type'=>$poolType,'sea_view'=>$seaView,
    'terrace_m2'=>count($terraces)===1?(float)array_key_first($terraces):null,
    'distance_beach_m'=>$beach, // Provider-stated distance; never infer walking distance.
    'viewer_images'=>PropertyViewer::gallery($r),
    'coordinates'=>PropertyViewer::coordinates($r['latitude']??null,$r['longitude']??null),
    'url'=>'/'.$lang.'/eiendommer/bolig.php?id='.$id];
  }
  return $out;
 }
}
function mbSafe(string $v,int $max):string {return function_exists('mb_strcut')?mb_strcut($v,0,$max,'UTF-8'):substr($v,0,$max);}
