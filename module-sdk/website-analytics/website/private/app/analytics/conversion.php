<?php
declare(strict_types=1);
namespace Wset\Analytics;
require_once __DIR__.'/store.php';

// No user, session, recipient, form content, URL or conversation identifiers.
function conversionEnabled(array $cfg): bool {
    return ($cfg['enabled']??false)===true&&($cfg['conversionEnabled']??false)===true;
}
function conversionId(mixed $v): bool {
    return is_string($v)&&preg_match('/\A[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\z/D',$v)===1;
}
function conversionDimensions(array $cfg,string $page,string $metric,array $d,bool $private): bool {
    if(!in_array($page,$cfg['pages']??[],true)||array_diff(array_keys($d),['source','channel','property'])||!in_array($d['source']??null,['website','real_estate','smart_assistant'],true))return false;
    $source=$d['source'];$property=array_key_exists('property',$d);$channel=array_key_exists('channel',$d);
    $estate=($cfg['realEstateEnabled']??false)===true;$ai=($cfg['assistantEnabled']??false)===true;
    if(($source==='real_estate'&&!$estate)||($source==='smart_assistant'&&!$ai))return false;
    if($property&&(!$estate||!is_string($d['property'])||!preg_match('/\A[1-9]\d{0,15}\z/D',$d['property'])))return false;
    return match($metric){
        'contact_click'=>!$private&&$channel&&in_array($d['channel'],['phone','email','whatsapp','other'],true),
        'contact_form_open'=>!$private&&$channel&&$d['channel']==='form',
        'contact_submission'=>$private&&$channel&&$d['channel']==='form',
        'favorite_add','favorite_remove','property_compare'=>!$private&&$estate&&$property&&!$channel&&$source==='real_estate',
        'recommendation_click'=>!$private&&$estate&&$ai&&$property&&!$channel&&$source==='smart_assistant',
        default=>false
    };
}
// Trusted renderer issues a short-lived token for a specific rendered action. No public signing API.
function conversionContext(array $cfg,string $page,string $metric,array $dims,?int $now=null): ?string {
    if(!conversionEnabled($cfg)||!conversionDimensions($cfg,$page,$metric,$dims,false))return null;
    $p=reEncode(json_encode(['site'=>$cfg['siteId'],'page'=>$page,'metric'=>$metric,'dims'=>$dims,'exp'=>($now??time())+900],JSON_THROW_ON_ERROR));
    return $p.'.'.hash_hmac('sha256','wset-conversion-v1:'.$p,$cfg['readKeyHash']);
}
function conversionRows(string $id,string $page,string $metric,array $dims): array {
    $rows=[[$metric,'total','all'],[$metric,'page',$page]];
    foreach($dims as $k=>$v)$rows[]=[$metric,$k,$v];
    return ['id'=>$id,'rows'=>$rows];
}
function conversionBrowserEvent(array $cfg,array $e,string $agent,?int $now=null): array {
    if(!conversionEnabled($cfg))return [];
    // Static pages have no PHP renderer. Permit only coarse, unverified contact intent.
    if(array_key_exists('action',$e)){
        if(count($e)!==5||array_diff(array_keys($e),['id','type','page','action','channel'])||($e['type']??null)!=='conversion'||!conversionId($e['id']??null)||!is_string($e['page']??null)||!in_array($e['action']??null,['contact_click','contact_form_open'],true))reject(400,'invalid_conversion_event');
        $dims=['source'=>'website','channel'=>$e['channel']??null];
        if(!conversionDimensions($cfg,$e['page'],$e['action'],$dims,false))reject(400,'invalid_conversion_event');
        if($agent===''||preg_match('/bot|crawler|spider|headless|preview|curl|wget|lighthouse/i',$agent))return [];
        return conversionRows($e['id'],$e['page'],$e['action'],$dims);
    }
    if(count($e)!==4||array_diff(array_keys($e),['id','type','page','context'])||($e['type']??null)!=='conversion'||!conversionId($e['id']??null)||!is_string($e['page']??null)||!is_string($e['context']??null)||strlen($e['context'])>1800||!preg_match('/\A([A-Za-z0-9_-]+)\.([a-f0-9]{64})\z/D',$e['context'],$m))reject(400,'invalid_conversion_event');
    if(!hash_equals(hash_hmac('sha256','wset-conversion-v1:'.$m[1],$cfg['readKeyHash']),$m[2]))reject(400,'invalid_conversion_context');
    $raw=reDecode($m[1]);$v=$raw===false?null:json_decode($raw,true,8);$now=$now??time();
    if(!is_array($v)||count($v)!==5||array_diff(array_keys($v),['site','page','metric','dims','exp'])||($v['site']??null)!==$cfg['siteId']||($v['page']??null)!==$e['page']||!is_string($v['metric']??null)||!is_array($v['dims']??null)||!is_int($v['exp']??null)||$v['exp']<=$now||$v['exp']>$now+900||!conversionDimensions($cfg,$e['page'],$v['metric'],$v['dims'],false))reject(400,'invalid_conversion_context');
    if($agent===''||preg_match('/bot|crawler|spider|headless|preview|curl|wget|lighthouse/i',$agent))return [];
    return conversionRows($e['id'],$e['page'],$v['metric'],$v['dims']);
}
// Called only by the private server after successful acceptance of a real form submission.
// $consent must be server-verified, current and include conversion scope.
function conversionSubmission(array $cfg,bool $consent,array $submission): array {
    if(!$consent||!conversionEnabled($cfg))return [];
    if(array_diff(array_keys($submission),['id','page','source','property'])||!conversionId($submission['id']??null)||!is_string($submission['page']??null))reject(400,'invalid_conversion_submission');
    $dims=['channel'=>'form','source'=>$submission['source']??null];
    if(array_key_exists('property',$submission))$dims['property']=$submission['property'];
    if(!conversionDimensions($cfg,$submission['page'],'contact_submission',$dims,true))reject(400,'invalid_conversion_submission');
    return conversionRows($submission['id'],$submission['page'],'contact_submission',$dims);
}
function recordContactSubmission(array $cfg,bool $consent,array $submission,?string $directory=null): bool {
    try{$event=conversionSubmission($cfg,$consent,$submission);return $event!==[]&&Store::connect($cfg,$directory)->record($event,utcNow());}
    catch(\Throwable $e){error_log('Website Analytics: contact event unavailable ('.get_class($e).')');return false;}
}
