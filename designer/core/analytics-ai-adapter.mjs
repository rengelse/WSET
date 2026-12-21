import {createHash} from 'node:crypto';
// Host-owned files. No dynamic module code execution in WSET.
export const aiConsentEndpoint=String.raw`<?php
declare(strict_types=1);
require_once dirname(__DIR__,3).'/app/analytics/host-assistant.php';
header('Cache-Control: no-store');header('Content-Type: application/json');header('X-Content-Type-Options: nosniff');
try {
 $cfg=\Wset\Analytics\loadConfig();
 if(!wsetAnalyticsOrigin($cfg)||($_SERVER['REQUEST_METHOD']??'')!=='POST'||($_SERVER['HTTP_X_WSET_ANALYTICS_CONSENT']??'')!=='1'||strtolower(trim(explode(';',(string)($_SERVER['CONTENT_TYPE']??''),2)[0]))!=='application/json')throw new RuntimeException('request');
 $raw=file_get_contents('php://input',false,null,0,513);
 if($raw===false||strlen($raw)>512)throw new RuntimeException('request');
 $body=json_decode($raw,true,8,JSON_THROW_ON_ERROR);
 if(!is_array($body)||!is_string($body['csrf']??null)||!is_bool($body['allow']??null))throw new RuntimeException('request');
 ini_set('session.use_strict_mode','1');session_set_cookie_params(['httponly'=>true,'secure'=>true,'samesite'=>'Lax','path'=>'/']);session_start();
 $token=$_SESSION['wset_assistant_csrf']??'';
 if(!is_string($token)||$token===''||!hash_equals($token,$body['csrf']))throw new RuntimeException('csrf');
 unset($_SESSION['wset_analytics_ai_consent']);
 if($body['allow']&&($cfg['enabled']??false)===true&&($cfg['assistantEnabled']??false)===true&&($_COOKIE['__Host-wset-wa-ai']??'')==='yes')$_SESSION['wset_analytics_ai_consent']=['site'=>$cfg['siteId'],'until'=>time()+86400];
 session_write_close();echo '{"ok":true}';
} catch(Throwable $e){if(session_status()===PHP_SESSION_ACTIVE)session_write_close();http_response_code(403);echo '{"error":"consent_unavailable"}';}
`;
export const aiHostAdapter=String.raw`<?php
declare(strict_types=1);
require_once __DIR__.'/bootstrap.php';
function wsetAnalyticsOrigin(array $cfg): bool {
 return in_array(strtolower((string)($_SERVER['HTTPS']??'')),['on','1'],true)&&($_SERVER['HTTP_ORIGIN']??'')===$cfg['origin']&&strtolower('https://'.($_SERVER['HTTP_HOST']??''))===strtolower($cfg['origin'])&&in_array($_SERVER['HTTP_SEC_FETCH_SITE']??'same-origin',['same-origin'],true);
}
function wsetAnalyticsConsent(array $cfg): bool {
 $decision=$_SESSION['wset_analytics_ai_consent']??null;
 $agent=(string)($_SERVER['HTTP_USER_AGENT']??'');if($agent===''||preg_match('/bot|crawler|spider|headless|preview|curl|wget|lighthouse/i',$agent))return false;
 return ($cfg['enabled']??false)===true&&($cfg['assistantEnabled']??false)===true&&wsetAnalyticsOrigin($cfg)&&($_COOKIE['__Host-wset-wa-ai']??'')==='yes'&&is_array($decision)&&($decision['site']??null)===$cfg['siteId']&&is_int($decision['until']??null)&&$decision['until']>=time();
}
function wsetAnalyticsUUID(): string {$b=random_bytes(16);$b[6]=chr((ord($b[6])&15)|64);$b[8]=chr((ord($b[8])&63)|128);$h=bin2hex($b);return substr($h,0,8).'-'.substr($h,8,4).'-'.substr($h,12,4).'-'.substr($h,16,4).'-'.substr($h,20);}
// No question, answer, request, session ID or context may enter the event.
function wsetAnalyticsNormalized(array $cfg, bool $new, string $intent, string $capability, string $lang, int $ms, bool $estate, bool $failed, array $ids=[],array $prefs=[]): array {
 $topic=match(true){in_array($intent,['clarify','website_clarify'],true)=>'clarification',$capability==='catalogue.map'=>'map',default=>\Wset\Analytics\assistantTopic($intent,$capability,$estate)};
 $outcome=$failed?'error':match(true){$intent==='knowledge_partial'=>'knowledge_gap',in_array($intent,['clarify','website_clarify'],true)=>'clarification',in_array($intent,['','website_unknown','unknown'],true)=>'unknown',default=>'answered'};
 $locale=strtolower(explode('-',str_replace('_','-',$lang))[0]);if($locale==='nb')$locale='no';if(!preg_match('/^[a-z]{2}$/D',$locale))$locale='und';
 $event=['id'=>wsetAnalyticsUUID(),'newConversation'=>$new&&!$failed,'topic'=>$topic,'outcome'=>$outcome,'language'=>$locale,'durationMs'=>max(0,min(600000,$ms))];
 if($estate&&($cfg['realEstateEnabled']??false)===true&&$topic==='recommendation'&&$outcome==='answered'){$valid=[];foreach($ids as $id)if((is_int($id)||is_string($id))&&preg_match('/^[1-9][0-9]{0,15}$/D',(string)$id))$valid[]=(string)$id;if($valid)$event['propertyIds']=array_slice(array_values(array_unique($valid)),0,10);}
 if($estate&&($cfg['realEstateEnabled']??false)===true&&in_array($topic,['property_search','recommendation'],true)&&$outcome==='answered'&&$prefs)$event['preferences']=$prefs;
 return $event;
}
function wsetAnalyticsPreferences(array $before,array $after): array {
 $out=[];foreach(['min_price'=>'min_price','max_price'=>'max_price','min_bedrooms'=>'beds'] as $k=>$target){if(!array_key_exists($k,$after)||($before[$k]??null)===$after[$k])continue;$v=$target==='beds'?\Wset\Analytics\reRooms($after[$k]):\Wset\Analytics\reBudget($after[$k]);if($v!==null)$out[$target]=$v;}
 if(($after['listing_category']??null)!==($before['listing_category']??null)&&in_array($after['listing_category']??null,['new','resale'],true))$out['market']=$after['listing_category'];
 if((($after['pool']??null)===true&&($before['pool']??null)!==true)||(in_array($after['pool_type']??null,['private','shared'],true)&&($before['pool_type']??null)!==$after['pool_type']))$out['pool']='yes';
 if(($after['sea_view']??null)===true&&($before['sea_view']??null)!==true)$out['sea_view']='yes';return $out;
}
function wsetAnalyticsCapture(bool $new, string $intent, string $capability, string $lang, int $ms, bool $estate, bool $failed, array $ids=[],array $before=[],array $after=[]): void {
 try {$cfg=\Wset\Analytics\loadConfig();if(!wsetAnalyticsConsent($cfg))return;\Wset\Analytics\recordAssistantTurn($cfg,true,wsetAnalyticsNormalized($cfg,$new,$intent,$capability,$lang,$ms,$estate,$failed,$ids,wsetAnalyticsPreferences($before,$after)));}catch(Throwable $e){/* optional telemetry must never change the response */}
}
`;
const sha=s=>createHash('sha256').update(s).digest('hex');
export function patchAssistantAnalytics(text,approvedHash=null){
 if(sha(text)!==(approvedHash||'dd852c49536fe8e0f3c93a7cd4459231b791728aa622538cc34a02400ef64aa1'))throw Error('Smart Assistant-runtime er ikke godkjent for AI-analyse.');
 const replace=(a,b)=>{if(text.split(a).length!==2)throw Error('Ukjent assistent-runtime.');text=text.replace(a,b);};
 replace('$statusFile = __DIR__',String.raw`// Optional host analytics, after existing request/session validation.
$waStart=null;$waNew=false;$waLang='und';
$waCapture=static function(bool $new,string $intent,string $capability,string $lang,int $start,bool $estate,bool $failed,array $ids=[],array $before=[],array $after=[]):void {
 try {$adapter=dirname(__DIR__).'/analytics/host-assistant.php';if(!is_file($adapter))return;require_once $adapter;if(function_exists('wsetAnalyticsCapture'))wsetAnalyticsCapture($new,$intent,$capability,$lang,(int)((hrtime(true)-$start)/1000000),$estate,$failed,$ids,$before,$after);}catch(Throwable $e){}
};
$statusFile = __DIR__`);
 replace("$turn=$runtime->respond(","$waStart=hrtime(true);$waNew=!is_string($conversation);$waLang=$body['language'];\n        $turn=$runtime->respond(");
 replace('        echo $encoded;exit;',String.raw`        $waEstate=($turn['context']['adapter']??null)==='real-estate';
        $waIds=[];if($waEstate)foreach((array)($response['universal']['catalogueItems']??[]) as $waItem)if(is_array($waItem))$waIds[]=$waItem['id']??null;
        $waCapture($waNew,(string)($turn['intent']??''),(string)($turn['capability']??''),(string)($turn['locale']??$waLang),$waStart,$waEstate,false,$waIds,(array)($context['domain']['criteria']??[]),(array)($turn['context']['domain']['criteria']??[]));
        $waStart=null;echo $encoded;exit;`);
 replace('    $result=($journeyV1?',"    $waStart=hrtime(true);$waNew=!is_string($conversation);$waLang=$lang;\n    $result=($journeyV1?");
 replace('    echo json_encode(ResponseContract::render(', '    $waResponse=ResponseContract::render(');
 replace("$journeyV1?$assistant->journeyPages():[]),\n        JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES|JSON_INVALID_UTF8_SUBSTITUTE|JSON_THROW_ON_ERROR);",String.raw`$journeyV1?$assistant->journeyPages():[]);
    $waEncoded=json_encode($waResponse,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES|JSON_INVALID_UTF8_SUBSTITUTE|JSON_THROW_ON_ERROR);
    // Match returned items to the authoritative private catalogue by exact URL, never parse an ID from a URL.
    $waIds=[];$waReturned=array_column($waResponse['properties']??[],'url');
    foreach(array_slice((array)($result['items']??[]),0,10) as $waItem)if(is_array($waItem)&&is_string($waItem['url']??null)&&in_array($waItem['url'],$waReturned,true))$waIds[]=$waItem['id']??null;
    $waCapture($waNew,(string)($result['intent']??''),!empty($result['personalized'])&&($result['intent']??'')==='properties'?'catalogue.recommend':'',(string)($result['locale']??$lang),$waStart,true,false,$waIds,(array)($context['criteria']??[]),(array)($result['context']['criteria']??[]));
    $waStart=null;echo $waEncoded;`);
 replace("} catch (\\Throwable $e) {\n    error_log", "} catch (\\Throwable $e) {\n    if($waStart!==null)$waCapture(false,'','',$waLang,$waStart,false,true);\n    error_log");
 return text;
}
