<?php
declare(strict_types=1);
namespace Wset\Analytics;

final class ApiError extends \RuntimeException {
    public function __construct(public readonly int $status, string $code) { parent::__construct($code); }
}
function reject(int $status, string $code): never { throw new ApiError($status, $code); }
function config(array $c): array {
    $id=$c['siteId']??null; $origin=$c['origin']??null; $pages=$c['pages']??null;
    if (!is_string($id)||!preg_match('/\A[a-zA-Z0-9_-]{1,64}\z/D',$id) || !is_string($origin) || !preg_match('~\Ahttps://[a-zA-Z0-9.-]+(?::[0-9]{1,5})?\z~D',$origin) || !is_array($pages) || !array_is_list($pages) || !$pages || count($pages)>200) reject(503,'configuration_invalid');
    foreach ($pages as $key) {
        if (!is_string($key)||!preg_match('/\A[a-zA-Z0-9_-]{1,80}\z/D',$key)) reject(503,'configuration_invalid');
    }
    if (!is_string($c['readKeyHash']??null)||!preg_match('/\A[a-f0-9]{64}\z/D',$c['readKeyHash'])) reject(503,'configuration_invalid');
    foreach (['eventsPerMinute'=>[1,10000], 'retentionDays'=>[1,3650]] as $k=>[$min,$max]) if(!is_int($c[$k]??null)||$c[$k]<$min||$c[$k]>$max) reject(503,'configuration_invalid');
    if(array_key_exists('conversionEnabled',$c)&&!is_bool($c['conversionEnabled'])) reject(503,'configuration_invalid');
    if(array_key_exists('assistantEnabled',$c)&&!is_bool($c['assistantEnabled'])) reject(503,'configuration_invalid');
    if(isset($c['realEstateEnabled'])&&!is_bool($c['realEstateEnabled'])) reject(503,'configuration_invalid');
    return normalizeStorageConfig($c);
}
function normalizeStorageConfig(array $c): array {
    // Preserve existing MySQL installations: the v1.0.0 configuration used a DSN only.
    $backend=$c['backend']??(array_key_exists('dsn',$c)?'mysql':'sqlite');
    if(!in_array($backend,['sqlite','mysql'],true)) reject(503,'database_configuration');
    if($backend==='mysql') {
        if(!is_string($c['dsn']??null)||!str_starts_with($c['dsn'],'mysql:')||!preg_match('/(?:^mysql:|;)dbname=[^;]+/',$c['dsn'])) reject(503,'database_configuration');
        foreach(['dbUser','dbPassword'] as $key) if(isset($c[$key])&&!is_string($c[$key])) reject(503,'database_configuration');
    } elseif(array_key_exists('dsn',$c)||array_key_exists('dbUser',$c)||array_key_exists('dbPassword',$c)) {
        // Refuse contradictory configuration rather than accidentally starting an empty history.
        reject(503,'database_configuration');
    }
    $c['backend']=$backend;return $c;
}
function utcNow(): \DateTimeImmutable { return new \DateTimeImmutable('now',new \DateTimeZone('UTC')); }
function authorize(array $c, string $header): void {
    if (!preg_match('/\ABearer ([a-f0-9]{64})\z/D',$header,$m)||!hash_equals($c['readKeyHash'],hash('sha256',$m[1]))) reject(401,'unauthorized');
}
function checkCollect(array $c,array $server): void {
    if (($c['enabled']??false)!==true) reject(403,'collection_disabled');
    if (($server['REQUEST_METHOD']??'')!=='POST') reject(405,'method_not_allowed');
    if (($server['HTTP_ORIGIN']??'')!==$c['origin'] || (isset($server['HTTP_SEC_FETCH_SITE'])&&$server['HTTP_SEC_FETCH_SITE']!=='same-origin')) reject(403,'origin_rejected');
    if (!preg_match('~\Aapplication/json(?:\s*;.*)?\z~iD',$server['CONTENT_TYPE']??'')) reject(415,'content_type');
    if ((int)($server['CONTENT_LENGTH']??0)>2048) reject(413,'body_too_large');
}
function event(array $c,string $body,string $agent): array {
    if (strlen($body)>2048) reject(413,'body_too_large');
    try {$e=json_decode($body,true,8,JSON_THROW_ON_ERROR);} catch(\JsonException) {reject(400,'invalid_json');}
    if(is_array($e)&&($e['type']??null)==='conversion'){require_once __DIR__.'/conversion.php';return conversionBrowserEvent($c,$e,$agent);}
    if(is_array($e)&&($e['type']??null)==='real_estate') return realEstateEvent($c,$e,$agent);
    if(!is_array($e)||array_is_list($e)||array_diff(array_keys($e),['id','type','page','source','device','language'])||count($e)!==6) reject(400,'invalid_event');
    if(!is_string($e['id'])||!preg_match('/\A[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\z/D',$e['id'])) reject(400,'invalid_id');
    if(!in_array($e['type'],['page_view','visit_start'],true)||!is_string($e['page'])||!in_array($e['page'],$c['pages'],true)) reject(400,'invalid_event');
    foreach(['source'=>['direct','search','social','internal','other'],'device'=>['desktop','mobile','tablet','unknown']] as $k=>$allowed) if(!in_array($e[$k],$allowed,true)) reject(400,'invalid_dimension');
    if(!is_string($e['language'])||!preg_match('/\A(?:[a-z]{2}|und)\z/D',$e['language'])) reject(400,'invalid_language');
    if($agent===''||preg_match('/bot|crawler|spider|headless|preview|curl|wget|lighthouse/i',$agent)) return [];
    $metric=$e['type']; $rows=[[$metric,'total','all'],[$metric,'page',$e['page']],[$metric,'language',$e['language']]];
    if($metric==='visit_start') { $rows[]=[$metric,'source',$e['source']]; $rows[]=[$metric,'device',$e['device']]; }
    return ['id'=>$e['id'],'rows'=>$rows];
}
function range(string $from,string $to): array {
    $parse=static function(string $v): \DateTimeImmutable {
        $d=\DateTimeImmutable::createFromFormat('!Y-m-d',$v,new \DateTimeZone('UTC'));
        if(!$d||$d->format('Y-m-d')!==$v) reject(400,'invalid_date'); return $d;
    };
    $a=$parse($from);$b=$parse($to);
    if($a>$b||$a->diff($b)->days>92||$b>utcNow()->setTime(0,0)) reject(400,'invalid_range');
    return [$from,$to];
}

// Signed catalogue context is produced only by the trusted property renderer, never by a public signing endpoint.
function reEncode(string $v): string {return rtrim(strtr(base64_encode($v),'+/','-_'),'=');}
function reDecode(string $v): string|false {
    if(!preg_match('/\A[A-Za-z0-9_-]+\z/D',$v)) return false;
    $raw=base64_decode(strtr($v,'-_','+/'),true);return $raw!==false&&reEncode($raw)===$v?$raw:false;
}
function reLabel(mixed $v): ?string {
    if(!is_string($v))return null;
    $v=trim(preg_replace('/ +/',' ',$v));
    return strlen($v)<=70&&preg_match("/\\A[\\p{L}\\p{M}\\p{N} .’'\\-]+\\z/uD",$v)?$v:null;
}
function reArea(mixed $province,mixed $city): ?string {
    $province=reLabel($province)??'';$city=reLabel($city)??'';
    if($province===''&&$city==='')return null;
    $encoded=reEncode(json_encode([$province,$city],JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR));
    return strlen($encoded)<=160?$encoded:null;
}
function reType(mixed $v): ?string { $label=reLabel($v);return $label===null?null:reEncode($label); }
function reBudget(mixed $v): ?string {
    if(!is_int($v)&&!is_float($v)&&!(is_string($v)&&preg_match('/\A\d{1,10}(?:\.\d{1,2})?\z/D',$v)))return null;
    $n=(float)$v;if(!is_finite($n)||$n<0||$n>1000000000)return null;
    return match(true){$n<200000=>'lt200k',$n<300000=>'200k_300k',$n<500000=>'300k_500k',$n<750000=>'500k_750k',$n<1000000=>'750k_1m',default=>'gte1m'};
}
function reRooms(mixed $v): ?string {
    if(!is_int($v)&&!(is_string($v)&&preg_match('/\A\d{1,2}\z/D',$v)))return null;
    $n=(int)$v;return $n<1||$n>99?null:($n>=5?'5plus':(string)$n);
}
function reDimensionsValid(string $metric,array $d): bool {
    if(array_is_list($d)||count($d)>13)return false;
    $enums=['market'=>['new','resale','all'],'price'=>['lt200k','200k_300k','300k_500k','500k_750k','750k_1m','gte1m'],'result'=>['zero','nonzero'],'beds'=>['1','2','3','4','5plus'],'baths'=>['1','2','3','4','5plus'],'keyword'=>['yes'],'pool'=>['yes'],'parking'=>['yes'],'sea_view'=>['yes'],'garden'=>['yes']];
    $enums['min_price']=$enums['max_price']=$enums['price'];
    $allowed=$metric==='property_view'?['property','area','property_type','market','price']:($metric==='property_search'?['area','property_type','market','result','min_price','max_price','beds','baths','keyword','pool','parking','sea_view','garden']:[]);
    if(!$allowed||array_diff(array_keys($d),$allowed)||!isset($d['market'])||($metric==='property_view'&&(!isset($d['property'])||$d['market']==='all'))||($metric==='property_search'&&!isset($d['result'])))return false;
    foreach($d as $k=>$v){
        if(!is_string($v)||strlen($v)>160)return false;
        if($k==='property'){if(!preg_match('/\A[1-9]\d{0,15}\z/D',$v))return false;}
        elseif($k==='property_type'){ $raw=reDecode($v);if($raw===false||reType($raw)!==$v)return false; }
        elseif($k==='area'){ $raw=reDecode($v);if($raw===false)return false; $a=json_decode($raw,true);if(!is_array($a)||!array_is_list($a)||count($a)!==2||reArea($a[0],$a[1])!==$v)return false; }
        elseif(!in_array($v,$enums[$k]??[],true))return false;
    }
    return true;
}
function reToken(array $c,string $page,string $metric,array $dims,?int $now=null): ?string {
    if(($c['enabled']??false)!==true||($c['realEstateEnabled']??false)!==true||!in_array($page,$c['pages'],true)||!reDimensionsValid($metric,$dims))return null;
    $payload=reEncode(json_encode(['site'=>$c['siteId'],'page'=>$page,'metric'=>$metric,'dims'=>$dims,'exp'=>($now??time())+900],JSON_THROW_ON_ERROR));
    return $payload.'.'.hash_hmac('sha256','wset-real-estate-v1:'.$payload,$c['readKeyHash']);
}
// Accept the authoritative published catalogue record, not a query-string ID or arbitrary browser fields.
function propertyContext(array $c,string $page,array $r): ?string {
    if(($r['publication_status']??null)!=='published'||($r['offer_type']??null)!=='sale'||!in_array($r['new_build']??null,[0,1,'0','1'],true)||(!is_int($r['id']??null)&&!is_string($r['id']??null)))return null;
    $dims=['property'=>(string)$r['id'],'market'=>(int)$r['new_build']===1?'new':'resale'];
    if($a=reArea($r['province']??null,$r['city']??null))$dims['area']=$a;
    if($t=reType($r['property_type']??null))$dims['property_type']=$t;
    if(($r['currency']??null)==='EUR'&&($b=reBudget($r['price']??null))!==null)$dims['price']=$b;
    return reToken($c,$page,'property_view',$dims);
}
// Call only for an actual executed search, never on catalogue errors, pagination, sorting or favourites listing.
// Exact catalogue options come from the same authoritative inventory as the search engine.
function searchContext(array $c,string $page,array $filters,array $inventory,string $market,int $total,bool $executed): ?string {
    if(!$executed||$total<0||!in_array($market,['all','new','resale'],true))return null;
    $d=['market'=>$market,'result'=>$total===0?'zero':'nonzero'];
    $province=$filters['province']??'';$city=$filters['city']??'';$type=$filters['type']??'';
    // Never turn arbitrary free text or a fabricated filter into a dimension.
    if(is_string($province)&&is_string($city)&&($province!==''||$city!=='')){
        $matches=[];foreach($inventory as $r)if(is_array($r)&&($r['publication_status']??null)==='published'&&($r['offer_type']??null)==='sale'&&($province===''||$province===($r['province']??null))&&($city===''||$city===($r['city']??null))){
            if($a=reArea($city!==''?($r['province']??$province):$province,$city))$matches[$a]=true;
        }
        if(count($matches)===1)$d['area']=(string)array_key_first($matches);
        elseif(count($matches)>1&&($a=reArea($province,$city)))$d['area']=$a;
    }
    if(is_string($type)&&$type!=='')foreach($inventory as $r)if(is_array($r)&&($r['publication_status']??null)==='published'&&($r['offer_type']??null)==='sale'&&$type===($r['property_type']??null)){if($t=reType($type))$d['property_type']=$t;break;}
    foreach(['min'=>'min_price','max'=>'max_price'] as $k=>$v)if(($b=reBudget($filters[$k]??null))!==null)$d[$v]=$b;
    foreach(['beds','baths'] as $k)if(($b=reRooms($filters[$k]??null))!==null)$d[$k]=$b;
    foreach(['pool','parking','sea_view','garden'] as $k)if(($filters[$k]??null)==='1')$d[$k]='yes';
    if(is_string($filters['q']??null)&&trim($filters['q'])!=='')$d['keyword']='yes';
    return reToken($c,$page,'property_search',$d);
}
function realEstateEvent(array $c,array $e,string $agent,?int $now=null): array {
    if(($c['realEstateEnabled']??false)!==true)reject(403,'real_estate_disabled');
    if(count($e)!==4||array_diff(array_keys($e),['id','type','page','context'])||!is_string($e['id']??null)||!preg_match('/\A[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\z/D',$e['id'])||!is_string($e['page']??null)||!in_array($e['page'],$c['pages'],true)||!is_string($e['context']??null))reject(400,'invalid_event');
    $parts=explode('.',$e['context']);if(count($parts)!==2||strlen($parts[0])>1700||!hash_equals(hash_hmac('sha256','wset-real-estate-v1:'.$parts[0],$c['readKeyHash']),$parts[1]))reject(400,'invalid_context');
    $raw=reDecode($parts[0]);$v=$raw===false?null:json_decode($raw,true,8);$now??=time();
    if(!is_array($v)||($v['site']??null)!==$c['siteId']||($v['page']??null)!==$e['page']||!is_int($v['exp']??null)||$v['exp']<$now||$v['exp']>$now+900||!is_string($v['metric']??null)||!is_array($v['dims']??null)||!reDimensionsValid($v['metric'],$v['dims']))reject(400,'invalid_context');
    if($agent===''||preg_match('/bot|crawler|spider|headless|preview|curl|wget|lighthouse/i',$agent))return [];
    $metrics=[$v['metric']];if($v['metric']==='property_search'&&$v['dims']['result']==='zero')$metrics[]='property_search_empty';
    $rows=[];foreach($metrics as $m){$rows[]=[$m,'total','all'];foreach($v['dims'] as $k=>$val)$rows[]=[$m,$k,$val];}
    return ['id'=>$e['id'],'rows'=>$rows];
}
