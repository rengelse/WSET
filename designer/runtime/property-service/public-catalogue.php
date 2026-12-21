<?php
declare(strict_types=1);
namespace Wset\Property;
// Public consumers expect JSON or HTML without PHP diagnostics in the response.
ini_set('display_errors','0');ini_set('log_errors','1');
// Additive, read-only catalogue contract. The v0.4.4 administrative API is unchanged.
if(!function_exists(__NAMESPACE__.'\\desktopListingProjection'))require_once __DIR__.'/publication.php';
if(!function_exists(__NAMESPACE__.'\\readConfig'))require_once __DIR__.'/config.php';
const PUBLIC_CATALOGUE_VERSION = 1;
const PUBLIC_ID_BASE = 8000000000000000;
const PUBLIC_ID_MAX = 9007199254740991;
const PUBLIC_LIFECYCLES = ['available','reserved','sold'];
function publicCatalogueConnection(): array {
    if(!in_array(VERSION,['0.4.4','0.4.5','0.4.6','0.4.7','0.4.8','0.4.9','0.4.10','0.4.11','0.4.12','0.4.13','0.4.14','0.4.15','0.4.16','0.4.17','0.4.18','0.4.19','0.4.20'],true))throw new Failure('PUBLIC_RUNTIME_VERSION','Public catalogue requires Property Service 0.4.4–0.4.20.',503);
    $c=readConfig();$db=connect($c);assertBinding($db,$c);
    $db->exec('SET SESSION TRANSACTION READ ONLY');
    return [$db,$c];
}
function publicCatalogueId(mixed $id): string {
    if(!is_scalar($id)||!preg_match('/^[1-9][0-9]{0,14}$/D',(string)$id)||(int)$id>PUBLIC_ID_MAX-PUBLIC_ID_BASE)throw new Failure('PUBLIC_ID_RANGE','Invalid public identity.',503);
    return (string)(PUBLIC_ID_BASE+(int)$id);
}
function publicCatalogueInternalId(mixed $id): ?string {
    if(!is_scalar($id)||!preg_match('/^[1-9][0-9]{15}$/D',(string)$id))return null;
    $n=(int)$id;return $n>PUBLIC_ID_BASE&&$n<=PUBLIC_ID_MAX?(string)($n-PUBLIC_ID_BASE):null;
}
function publicCatalogueCategories(array $categories): array {return array_values(array_intersect(['New','Existing'],$categories));}
function publicCatalogueNumber(mixed $n,bool $positive=false): ?float {
    if(!is_scalar($n)||!is_numeric($n)||!is_finite((float)$n)||(float)$n<0||($positive&&(float)$n===0.0))return null;return (float)$n;
}
function publicCatalogueText(mixed $s): string {return is_string($s)?trim($s):'';}
function publicCatalogueTrue(mixed $x): bool {return in_array($x,[true,1,'1','true','yes'],true);}
function publicCatalogueEligible(array $p,array $fields): bool {
    if(!in_array($p['category']??null,['New','Existing'],true)||!in_array($p['lifecycle']??null,PUBLIC_LIFECYCLES,true)||(int)($p['visible']??0)!==1||!empty($fields['restricted']))return false;
    $freq=publicCatalogueText($fields['listing']['price_freq']??'');return !in_array(strtolower($freq),['rent','month','week','day','night'],true);
}
/** Use the identical effective fields and media eligibility for projection and delivery. */
function publicCatalogueEffectiveFields(array $row): array {
    return desktopListingProjection(json_decode($row['fields_json'],true,128,JSON_THROW_ON_ERROR));
}
function publicCatalogueImageEligible(mixed $media): bool {
    return is_array($media)&&($media['type']??null)==='image'&&is_string($media['url']??null)&&empty($media['restricted']);
}
function publicCatalogueAttachedImage(array $fields,array $c,string $category,string $id): bool {
    foreach($fields['media']??[] as $media)if(publicCatalogueImageEligible($media)&&publicCatalogueAssetId($media['url'],$c,$category)===$id)return true;
    return false;
}
function publicCatalogueFeatures(array $f): array {
    $features=[];foreach(preg_split('/\r?\n/',publicCatalogueText($f['features_text']??''))?:[] as $s)if(trim($s)!=='')$features[]=trim($s);
    // Preserve explicit effective overrides; raw XML supplements only when the effective field is absent.
    if(!array_key_exists('features_text',$f)&&is_array($f['source_data']??null))foreach(childNode($f['source_data'],'extra_features')['children']??[] as $n)if(($n['name']??'')==='feature'&&publicCatalogueText($n['text']??'')!=='')$features[]=trim($n['text']);
    $map=['Air_Conditioning'=>'Air conditioning','Appliances'=>'Appliances','Armored_Door'=>'Armored door','bbq'=>'BBQ','garden'=>'Garden','gated'=>'Gated','gym'=>'Gym','heating'=>'Heating','jacuzzi'=>'Jacuzzi','lift'=>'Elevator/Lift','solarium'=>'Solarium: Yes','storage'=>'Storage / Trastero','furnished'=>'Furnished','patio'=>'Patio','electric_blinds'=>'Electric blinds'];
    foreach($f['structured_features']??[] as $k=>$v)if(isset($map[$k])&&publicCatalogueTrue($v))$features[]=$map[$k];
    if(publicCatalogueTrue($f['views']['sea_views']??false))$features[]='Views: Sea';
    $l=$f['listing']??[];if(publicCatalogueTrue($l['private_pool']??false))$features[]='Private Pool';if(publicCatalogueTrue($l['communal_pool']??false))$features[]='Communal Pool';
    if((publicCatalogueNumber($l['parking_spaces']??null)??0)>0)$features[]='Parking - Space';if((publicCatalogueNumber($l['garage_spaces']??null)??0)>0)$features[]='Garage';
    return array_values(array_unique($features));
}
/** Own media use a virtual public path, never an admin endpoint or a physical filename. */
function publicCatalogueAssetId(string $url,array $c,string $cat): ?string {
    $base=rtrim((string)$c['base_url'],'/').'/api/property-v2/index.php?';
    if(!str_starts_with($url,$base))return null;
    $q=[];parse_str(substr($url,strlen($base)),$q);
    if(($q['route']??null)!=='media-content'||($q['category']??null)!==$cat||!validUuid($q['id']??null)||$url!==$base.http_build_query(['route'=>'media-content','category'=>$cat,'id'=>$q['id']]))return null;
    return $q['id'];
}
function publicCatalogueMedia(string $url,array $c,string $cat,string $kind='photo'): ?array {
    if(($id=publicCatalogueAssetId($url,$c,$cat))!==null)return ['kind'=>$kind,'local_path'=>'images/service/'.$id.'.webp','source_url'=>null,'license_status'=>'approved'];
    if(strlen($url)>2048||!preg_match('/^[\x21-\x7e]+$/D',$url))return null;
    $p=parse_url($url);$host=$p['host']??'';
    if(!is_array($p)||($p['scheme']??'')!=='https'||isset($p['user'])||isset($p['pass'])||isset($p['fragment'])||isset($p['port'])&&$p['port']!==443||filter_var($host,FILTER_VALIDATE_IP)!==false||!preg_match('/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9-]{2,63}$/iD',$host)||preg_match('/\.(?:local|localhost|internal|test|example|invalid)$/iD',$host))return null;
    // No admin/legacy gateway URL is ever projected as a public image.
    if(preg_match('~/(?:api/property-v2|api/property/cbpm-admin\.php)(?:/|$)~i',(string)($p['path']??'')))return null;
    return ['kind'=>$kind,'source_url'=>$url,'local_path'=>null,'license_status'=>'approved'];
}
function publicCatalogueTexts(array $f,string $locale,string $fallback,bool $full): array {
    $d=is_array($f['descriptions']??null)?$f['descriptions']:[];$t=is_array($f['title']??null)?$f['title']:[];$all=[];
    foreach(array_unique(array_merge(array_keys($d),array_keys($t))) as $code)if(is_string($code)&&preg_match('/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})?$/D',$code))$all[$code]=['title'=>publicCatalogueText($t[$code]??''),'description'=>publicCatalogueText($d[$code]??'')];
    $supported=['no','en','es','de','da','fi','fr','nl','pl','sv','ru'];$available=[];foreach($all as $code=>$part)if(in_array($code,$supported,true)&&$part['description']!=='')$available[]=$code;
    $chosen='';foreach([$locale,'en',$fallback,'no',...$available] as $code)if(in_array($code,$available,true)){$chosen=$code;break;}
    $out=[];foreach(array_unique([$chosen,$fallback]) as $code)if($code!==''&&isset($all[$code]))$out[$code]=['title'=>$all[$code]['title'],'description'=>$full&&$code===$chosen?$all[$code]['description']:''];
    return [$out,$chosen];
}
/** Explicit public allowlist. No source_data, private addresses, decisions, raw fields, tokens or overrides returned. */
function publicCatalogueProjectRow(array $p,array $c,string $locale='no',string $fallback='no',bool $detail=false,bool $search=false): ?array {
    $f=publicCatalogueEffectiveFields($p);if(!publicCatalogueEligible($p,$f))return null;
    $l=$f['listing']??[];[$texts,$descriptionLocale]=publicCatalogueTexts($f,$locale,$fallback,$detail||$search);
    $group=$p['category']==='New'?publicCatalogueText($p['development_key']??''):'';$meta=$group!==''&&isset($p['development_meta'])?json_decode($p['development_meta'],true,64,JSON_THROW_ON_ERROR):[];
    $photos=[];foreach($f['media']??[] as $m){if(!publicCatalogueImageEligible($m))continue;$kind=($m['role']??'')==='floorplan'?'floorplan':'photo';$im=publicCatalogueMedia($m['url'],$c,$p['category'],$kind);if($im)$photos[]=$im;if(!$detail&&$group===''&&$im&&$kind==='photo')break;}
    $projectChoices=[];$owned=[];foreach($meta['photos']??[] as $url){if(!is_string($url))continue;$im=publicCatalogueMedia($url,$c,'New');if(!$im)continue;if($im['local_path']){$owned[]=$im['local_path'];$projectChoices[]=$im['local_path'];}else $projectChoices[]=$im['source_url'];}
    $lat=is_numeric($l['latitude']??null)?(float)$l['latitude']:null;$lon=is_numeric($l['longitude']??null)?(float)$l['longitude']:null;if($lat===null||$lon===null||!is_finite($lat)||!is_finite($lon)||abs($lat)>90||abs($lon)>180){$lat=$lon=null;}
    $features=publicCatalogueFeatures($f);$pool=array_key_exists('pool',$f)?publicCatalogueTrue($f['pool']):publicCatalogueTrue($l['private_pool']??false)||publicCatalogueTrue($l['communal_pool']??false);
    $r=['id'=>publicCatalogueId($p['property_id']),'reference'=>publicCatalogueText($p['reference']??''),'publication_status'=>'published','offer_type'=>'sale','new_build'=>$p['category']==='New'?1:0,'property_type'=>publicCatalogueText($l['type']??''),'city'=>publicCatalogueText($l['town']??''),'province'=>publicCatalogueText($l['province']??''),'country'=>publicCatalogueText($l['country']??''),'location_detail'=>publicCatalogueText($l['location_detail']??''),'latitude'=>$lat,'longitude'=>$lon,'price'=>publicCatalogueNumber($p['price']??null),'currency'=>publicCatalogueText($p['currency']??''),'beds'=>publicCatalogueNumber($l['beds']??null),'baths'=>publicCatalogueNumber($l['baths']??null),'built_area'=>publicCatalogueNumber($l['built']??null,true),'plot_area'=>publicCatalogueNumber($l['plot']??null,true),'has_pool'=>$pool?1:0,'availability'=>$p['lifecycle'],'descriptions'=>$texts,'description_locale'=>$descriptionLocale,'features'=>$features,'feature_text'=>isset($f['feature_text'][$locale])?[$locale=>publicCatalogueText($f['feature_text'][$locale])]:[],'images'=>$photos,'development_group'=>$group!==''?hash('sha256',$group):null,'development_name'=>publicCatalogueText($p['development_name']??''),'development_description'=>$detail?publicCatalogueText($meta['description']??''):'','development_kind'=>in_array($f['development_kind']??null,['unit','variant'],true)?$f['development_kind']:'unknown','development_photos'=>$projectChoices,'development_owned_photos'=>$owned,'updated_at'=>publicCatalogueText($p['updated_at']??'')];
    $badges=$f['badges']??[];if(isset($f['automatic_reduced_until'])&&$f['automatic_reduced_until']<=gmdate('Y-m-d H:i:s'))$badges=array_values(array_diff($badges,['reduced']));$r['badges']=array_values(array_intersect($badges,['new','exclusive','recommended','reduced']));
    if($detail&&array_key_exists('agent_ids',$f)){try{$r['agent_ids']=propertyAgentIds($f['agent_ids']);}catch(Failure $e){$r['agent_ids']=[];}}
    if($detail&&($p['origin']??null)==='own'&&is_string($f['agent_id']??null)&&strlen($f['agent_id'])<=191&&preg_match('/\A[a-z][a-z0-9]*(?:-[a-z0-9]+)*\z/D',$f['agent_id']))$r['agent_id']=$f['agent_id'];
    return $r;
}
function publicCatalogueSql(array $categories,?array $ids=null,?string $project=null): array {
    $cats=publicCatalogueCategories($categories);if(!$cats)return ['',[]];
    $params=$cats;$where=["p.category IN (".implode(',',array_fill(0,count($cats),'?')).")","p.visible=1","p.lifecycle IN ('available','reserved','sold')"];
    if($ids!==null){$ids=array_values(array_unique(array_filter(array_map(__NAMESPACE__.'\\publicCatalogueInternalId',$ids),static fn($x)=>$x!==null)));if(!$ids)return ['',[]];$where[]='p.property_id IN ('.implode(',',array_fill(0,count($ids),'?')).')';array_push($params,...$ids);}
    if($project!==null){if(!preg_match('/^[a-f0-9]{64}$/D',$project))return ['',[]];$where[]="p.category='New' AND SHA2(JSON_UNQUOTE(JSON_EXTRACT(p.fields_json,'$.development_key')),256)=?";$params[]=$project;}
    // The canonical development key and effective fields are on the published property; no snapshot/queue joins.
    $sql="SELECT p.property_id,p.category,p.origin,p.lifecycle,p.visible,p.reference,p.price,p.currency,p.updated_at,p.fields_json,NULLIF(JSON_UNQUOTE(JSON_EXTRACT(p.fields_json,'$.development_key')),'null') development_key,d.name development_name,d.metadata_json development_meta FROM ps_properties p LEFT JOIN ps_developments d ON p.category='New' AND d.development_key=JSON_UNQUOTE(JSON_EXTRACT(p.fields_json,'$.development_key')) WHERE ".implode(' AND ',$where).' ORDER BY p.property_id';
    return [$sql,$params];
}
/** Read one committed snapshot, stream large canonical rows and retain only the public projection. */
function publicCatalogueRead(\PDO $db,array $c,array $categories,string $locale='no',string $fallback='no',bool $detail=false,bool $search=false,?array $ids=null,?string $project=null): array {
    if($ids!==null&&count($ids)>400)throw new Failure('PUBLIC_INPUT','Too many selected listings.',422);
    [$sql,$params]=publicCatalogueSql($categories,$ids,$project);if($sql==='')return [];
    return transaction($db,function($db)use($c,$sql,$params,$locale,$fallback,$detail,$search){
        $attr=mysqlBufferedQueryAttribute();$db->setAttribute($attr,false);$s=null;$out=[];
        try{$s=query($db,$sql,$params);while($p=$s->fetch(\PDO::FETCH_ASSOC)){$r=publicCatalogueProjectRow($p,$c,$locale,$fallback,$detail,$search);if($r!==null)$out[]=$r;}}finally{if($s)$s->closeCursor();$db->setAttribute($attr,true);}
        return $out;
    });
}
/** Only attached image assets belonging to currently public properties/projects. No arbitrary BLOB lookup. */
function publicCatalogueImage(\PDO $db,array $c,array $categories,string $id): ?array {
    if(!validUuid($id)||!($cats=publicCatalogueCategories($categories)))return null;
    return transaction($db,function($db)use($c,$cats,$id){
        $marks=implode(',',array_fill(0,count($cats),'?'));
        $row=query($db,"SELECT a.category,a.mime,a.byte_count,a.sha256,p.fields_json,p.lifecycle,p.visible FROM ps_media_assets a JOIN ps_properties p ON p.property_id=a.property_id AND p.category=a.category WHERE a.asset_id=? AND p.category IN ($marks) AND p.visible=1 AND p.lifecycle IN ('available','reserved','sold')",[$id,...$cats])->fetch(\PDO::FETCH_ASSOC);
        $table='ps_media_assets';$allowed=false;
        if($row){$f=publicCatalogueEffectiveFields($row);$allowed=publicCatalogueEligible($row,$f)&&publicCatalogueAttachedImage($f,$c,$row['category'],$id);}
        elseif(in_array('New',$cats,true)){
            $table='ps_project_media_assets';$row=query($db,'SELECT a.mime,a.byte_count,a.sha256,a.development_key,d.metadata_json FROM ps_project_media_assets a JOIN ps_developments d ON d.development_key=a.development_key WHERE a.asset_id=?',[$id])->fetch(\PDO::FETCH_ASSOC);
            if($row){$meta=json_decode($row['metadata_json'],true,64,JSON_THROW_ON_ERROR);$attached=false;foreach($meta['photos']??[] as $url)if(is_string($url)&&publicCatalogueAssetId($url,$c,'New')===$id){$attached=true;break;}
                if($attached){$members=query($db,"SELECT p.category,p.lifecycle,p.visible,p.fields_json FROM ps_properties p JOIN ps_development_links l ON l.property_id=p.property_id WHERE l.development_key=? AND JSON_UNQUOTE(JSON_EXTRACT(p.fields_json,'$.development_key'))=l.development_key AND p.category='New' AND p.visible=1 AND p.lifecycle IN ('available','reserved','sold')",[$row['development_key']]);while($p=$members->fetch(\PDO::FETCH_ASSOC)){if(publicCatalogueEligible($p,publicCatalogueEffectiveFields($p))){$allowed=true;break;}}$members->closeCursor();}}
        }
        if(!$allowed||!$row||!in_array($row['mime'],['image/jpeg','image/png','image/webp','image/avif'],true)||(int)$row['byte_count']<1||(int)$row['byte_count']>5*1024*1024)return null;
        $bytes=query($db,"SELECT content FROM $table WHERE asset_id=?",[$id])->fetchColumn();if(!is_string($bytes)||strlen($bytes)!==(int)$row['byte_count']||!hash_equals($row['sha256'],hash('sha256',$bytes)))throw new Failure('PUBLIC_MEDIA_INTEGRITY','Image unavailable.',503);
        return ['mime'=>$row['mime'],'bytes'=>$bytes];
    });
}
