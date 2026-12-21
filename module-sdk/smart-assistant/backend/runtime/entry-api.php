<?php
declare(strict_types=1);
use WSET\Assistant;
use WSET\Locale;
use WSET\DialogueLanguage;
use WSET\RequestThrottle;
use WSET\ResponseContract;
use WSET\SourceRegistry;
use WSET\UniversalRuntimeDispatcher;

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');
ini_set('display_errors','0');
if (($_SERVER['REQUEST_METHOD']??'') !== 'POST') {
    http_response_code(405); header('Allow: POST'); echo '{"error":"Method not allowed"}'; exit;
}
$statusFile = __DIR__.'/status.php';
if (!is_file($statusFile) || !is_array($state=require $statusFile) || ($state['ready']??false)!==true) {
    http_response_code(503); echo '{"error":"Assistant not active"}'; exit;
}
$host = $_SERVER['HTTP_HOST'] ?? '';
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '') {
    $originParts = parse_url($origin);
    $hostParts = parse_url('http://'.$host);
    if (!is_array($originParts) || !is_array($hostParts) ||
        !in_array($originParts['scheme']??'', ['http','https'],true) ||
        strcasecmp((string)($originParts['host']??''),(string)($hostParts['host']??'')) !== 0 ||
        ($originParts['port']??null)!==($hostParts['port']??null)) {
        http_response_code(403); echo '{"error":"Origin rejected"}'; exit;
    }
}
if ((int)($_SERVER['CONTENT_LENGTH']??0)>4096) {
    http_response_code(413); echo '{"error":"Request too large"}'; exit;
}
if (strtolower(trim(explode(';',(string)($_SERVER['CONTENT_TYPE']??''),2)[0]))!=='application/json') {
    http_response_code(415); echo '{"error":"JSON required"}'; exit;
}
ini_set('session.use_strict_mode','1');
session_set_cookie_params([
    'httponly'=>true,'secure'=>!empty($_SERVER['HTTPS'])&&$_SERVER['HTTPS']!=='off',
    'samesite'=>'Lax','path'=>'/'
]);
session_start();
try {
    // Enforce the actual byte limit even when Content-Length is missing.
    $raw=file_get_contents('php://input',false,null,0,4097);
    if ($raw===false || strlen($raw)>4096) {
        http_response_code(413); echo '{"error":"Request too large"}'; exit;
    }
    $body=json_decode($raw,true,32,JSON_THROW_ON_ERROR);
    if (!is_array($body) || ($body['schema']??null)!=='wset-smart-assistant-v1' ||
        !is_string($body['csrf']??null) ||
        (isset($body['action']) && $body['action']!=='reset')) {
        http_response_code(400); echo '{"error":"Invalid payload"}'; exit;
    }
    $token = $_SESSION['wset_assistant_csrf']??'';
    if (!is_string($token) || $token==='' || !hash_equals($token,$body['csrf'])) {
        http_response_code(403); echo '{"error":"Invalid CSRF"}'; exit;
    }
    // Server-authoritative reset: do not merely empty sessionStorage in the browser.
    // Preserve anti-CSRF and throttling state; remove all search and dialogue context.
    if (($body['action']??null)==='reset') {
        require_once __DIR__.'/conversation-reset.php';
        wsetAssistantResetConversation($_SESSION);
        echo json_encode(['schema'=>'wset-smart-assistant-v1','reset'=>true],JSON_THROW_ON_ERROR);
        exit;
    }
    if (!is_string($body['message']??null) || !is_string($body['language']??null) ||
        strlen($body['message'])>4000 || trim($body['message'])==='' ||
        !in_array($body['language'],(array)($state['locales']??[]),true)) {
        http_response_code(400); echo '{"error":"Invalid payload"}'; exit;
    }
    $conversation=$_SESSION['wset_assistant_conversation']??null;
    $incoming=$body['conversation_id']??null;
    // Do not silently attach a fresh tab (without a reference list) to an existing conversation.
    if ($incoming!==$conversation || ($incoming!==null && !is_string($incoming))) {
        http_response_code(409); echo '{"error":"Conversation expired"}'; exit;
    }
    $now=time();$times=array_values(array_filter((array)($_SESSION['wset_assistant_times']??[]),
        static fn($t)=>is_int($t)&&$t>=$now-60));
    if (count($times)>=20) {
        http_response_code(429); header('Retry-After: 60'); echo '{"error":"Rate limit"}'; exit;
    }
    $times[]=$now;$_SESSION['wset_assistant_times']=$times;
    require __DIR__.'/src/bootstrap.php';
    require_once __DIR__.'/response-contract.php';
    putenv('WSET_ASSISTANT_REQUIRE_LIVE=1');
    $privateAccount = dirname(__DIR__, 2);
    if (!RequestThrottle::enforce((string)($_SERVER['REMOTE_ADDR']??'unknown'),
        $privateAccount.'/storage/cache/assistant-rate')) {
        http_response_code(429);header('Retry-After: 60');echo '{"error":"Rate limit"}';exit;
    }
    $activeLocales=(array)$state['locales'];
    $context=(array)($_SESSION['wset_assistant_context']??[]);
    $lang=DialogueLanguage::code($body['language'],$body['message'],$context,$activeLocales);
    $webRoot=realpath(dirname(__DIR__,2).'/'.($state['web_root']??'www'));
    // In production, the absolute public path is passed by the tiny webroot bridge.
    $webRoot=realpath((string)($GLOBALS['WSET_ASSISTANT_WEB_ROOT']??'')) ?: $webRoot;
    $snapshot=__DIR__.'/snapshot';
    $runtime=UniversalRuntimeDispatcher::load($snapshot,$activeLocales);
    if(($state['universal_runtime_required']??false)===true && $runtime===null)throw new \RuntimeException('Required universal runtime missing');
    $scope=$runtime?->scope()??'legacy-real-estate';
    $oldScope=$_SESSION['wset_assistant_scope']??'legacy-real-estate';
    if($oldScope!==$scope && (is_string($conversation)||$context!==[])){
        require_once __DIR__.'/conversation-reset.php';
        wsetAssistantResetConversation($_SESSION);
        http_response_code(409); echo '{"error":"Conversation expired"}'; exit;
    }
    if($runtime!==null){
        if(!in_array($body['language'],$runtime->locales(),true)){
            http_response_code(400); echo '{"error":"Invalid payload"}'; exit;
        }
        $turn=$runtime->respond($body['message'],$body['language'],$context?:null,$snapshot,is_string($webRoot)?$webRoot:null,$body['context']??null);
        $conversation=is_string($conversation)?$conversation:'c_'.bin2hex(random_bytes(16));
        $response=$runtime->publicResponse($turn,$conversation,($_SERVER['HTTP_X_WSET_ASSISTANT_UNIVERSAL']??'')==='1');
        $encoded=json_encode($response,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES|JSON_INVALID_UTF8_SUBSTITUTE|JSON_THROW_ON_ERROR);
        $_SESSION['wset_assistant_context']=$turn['context'];
        $_SESSION['wset_assistant_conversation']=$conversation;
        $_SESSION['wset_assistant_scope']=$scope;
        echo $encoded;exit;
    }
    $sourceMode=is_string($webRoot) && is_file($webRoot.'/api/property/json-catalogue.php') ? 'cbpm' : 'snapshot';
    $config=['mode'=>$sourceMode,'snapshot_dir'=>$snapshot];
    if ($sourceMode==='cbpm')$config['web_root']=$webRoot;
    $source=SourceRegistry::load($snapshot,$config,$lang);
    $assistant=new Assistant($snapshot,$source);
    $mapsV1=($_SERVER['HTTP_X_WSET_ASSISTANT_MAPS']??'')==='1'&&($_SERVER['HTTP_X_WSET_ASSISTANT_VIEWER']??'')==='1';
    if($mapsV1)$context=$assistant->withViewedProperty($context,$body['context']??null);
    $journeyV1=($_SERVER['HTTP_X_WSET_ASSISTANT_JOURNEY']??'')==='1';
    $result=($journeyV1?$assistant->journeyResponse($body['message'],Locale::valid($lang),$context):null)??($mapsV1?$assistant->mapResponse($body['message'],Locale::valid($lang),$context):null)??$assistant->respond($body['message'],Locale::valid($lang),$context,$activeLocales);
    // A viewed page outside the result list is a one-turn hint. Do not let it leak into later searches.
    if(isset($result['context']['viewed_property_id'])){
        unset($result['context']['viewed_property_id']);
        if(!in_array($result['context']['focused_property_id']??null,(array)($result['context']['last_property_ids']??[]),true))unset($result['context']['focused_property_id']);
    }
    $_SESSION['wset_assistant_context']=$result['context']??[];
    $_SESSION['wset_assistant_scope']=$scope;
    if (!is_string($conversation)){
        $conversation='c_'.bin2hex(random_bytes(16));
        $_SESSION['wset_assistant_conversation']=$conversation;
    }
    echo json_encode(ResponseContract::render($result,$lang,$conversation,($_SERVER['HTTP_X_WSET_ASSISTANT_ACTIONS']??'')==='1',($_SERVER['HTTP_X_WSET_ASSISTANT_VIEWER']??'')==='1',$mapsV1,$journeyV1,$journeyV1?$assistant->journeyPages():[]),
        JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES|JSON_INVALID_UTF8_SUBSTITUTE|JSON_THROW_ON_ERROR);
} catch (\InvalidArgumentException|\JsonException $e) {
    http_response_code(400); echo '{"error":"Invalid request"}';
} catch (\Throwable $e) {
    error_log('WSET assistant unavailable: '.get_class($e));
    http_response_code(503); echo '{"error":"Temporarily unavailable"}';
}
