<?php
declare(strict_types=1);
namespace Wset\Property;
require_once __DIR__.'/config.php';
require_once __DIR__.'/price-policy.php';
require_once __DIR__.'/original-workspace.php';
require_once __DIR__.'/bulk-deletion.php';
require_once __DIR__.'/feed-deletion.php';
const GET_ROUTES=['workspace-queue-status','workspace-queue-selection','feed-delete-preview','workspace-plans','workspace-register','workspace-members','workspace-queue','workspace-detail','health','feeds','feed-url','properties','operations','jobs','feed-items','feed-item','queue','property','category-summary','category-queue','job-list','development-groups','publication-plan','development-list','development-members','media-content','category-export','price-policy','media-list'];
const POST_ROUTES=['feed-delete','workspace-delete','project-media-upload','workspace-own-save','workspace-edit','feed-save','feed-archive','feed-restore','feed-refresh','feed-upload','job-cancel','publish','own-create','property-edit','property-status','publication-plan','publication-run','development-save','development-delete','media-upload','price-policy','media-remove'];
function requestJson(): array {
    $raw=file_get_contents('php://input',false,null,0,1048577);if(!is_string($raw)||strlen($raw)>1048576)throw new Failure('BODY_SIZE','JSON-forespørsel er for stor.',413);
    try{$v=json_decode($raw,true,32,JSON_THROW_ON_ERROR);}catch(\Throwable){throw new Failure('BODY_JSON','Ugyldig JSON.',422);}if(!is_array($v)||array_is_list($v))throw new Failure('BODY_JSON','JSON-objekt kreves.',422);return $v;
}
function dispatch(array $server,array $get): array {
    if(!isHttps($server))throw new Failure('HTTPS_REQUIRED','HTTPS er påkrevd.',403);
    $c=readConfig();authorize($server,$c);$method=$server['REQUEST_METHOD']??'';$route=$get['route']??'health';
    if(!is_string($route)||!in_array($route,array_merge(GET_ROUTES,POST_ROUTES),true))throw new Failure('ROUTE_NOT_FOUND','Endepunktet finnes ikke.',404);
    if(($method!=='GET'||!in_array($route,GET_ROUTES,true))&&($method!=='POST'||!in_array($route,POST_ROUTES,true)))throw new Failure('METHOD_NOT_ALLOWED','Metoden støttes ikke for endepunktet.',405);
    $cat=in_array($route,['properties','property','category-summary','category-queue','job-list','development-groups','development-list','development-members','media-content','category-export','media-list'],true)?category($get['category']??null):null;$limit=$route==='properties'?pageLimit($get['limit']??'50'):null;$after=$route==='properties'?cursor($get['after']??'0'):null;$id=$get['id']??null;
    if(in_array($route,['operations','jobs','feed-items','feed-item','queue','feed-url'],true))feedId($id);
    if(in_array($route,['property','media-list'],true))positiveId($id);if($route==='media-content'||$method==='GET'&&$route==='price-policy')feedId($id);if($route==='media-upload')mediaInput($get);if($route==='project-media-upload')projectMediaInput($get);
    if($method==='GET'&&$route==='publication-plan')feedId($id);
    if($route==='properties'&&isset($get['view'])&&$get['view']!=='desktop')invalid('Ugyldig registervisning.');
    if($route==='properties'&&($get['view']??null)==='desktop'){desktopFilter($get);desktopPage($get);}
    if($route==='category-queue'){desktopQueueFilter($get);desktopPage($get);}
    $db=connect($c);assertBinding($db,$c);
    if($method==='POST'){
        if(in_array($route,['media-upload','project-media-upload'],true)){$len=$server['CONTENT_LENGTH']??null;if($len!==null&&(!ctype_digit((string)$len)||(int)$len>MEDIA_MAX_BYTES))throw new Failure('MEDIA_SIZE','Mediefilen er for stor.',413);$bytes=file_get_contents('php://input',false,null,0,MEDIA_MAX_BYTES+1);if(!is_string($bytes))throw new Failure('MEDIA_READ','Kan ikke lese mediefilen.',422);return $route==='project-media-upload'?projectMediaUpload($db,$c,$get,$bytes):mediaUpload($db,$c,$get,$bytes);}
        if($route==='feed-upload'){$len=$server['CONTENT_LENGTH']??null;if($len!==null&&(!ctype_digit((string)$len)||(int)$len>FEED_MAX_BYTES))throw new Failure('UPLOAD_SIZE','Opplastingen overstiger ressursgrensen.',413);$stream=fopen('php://input','rb');if(!$stream)throw new Failure('UPLOAD_FILE','Kan ikke lese opplasting.');try{return uploadFeed($db,$get,$stream);}finally{fclose($stream);}}
        $b=requestJson();if(($route==='property-status'&&($b['status']??null)==='archived')||($route==='workspace-edit'&&($b['marking']['status']??null)==='archived'))throw new Failure('USE_PERMANENT_DELETE','Bruk permanent sletting med eksplisitt utvalg.',422);return match($route){'feed-delete'=>feedDelete($db,$c,$b),'workspace-delete'=>permanentDeletion($db,$c,$b),'workspace-own-save'=>originalOwnSave($db,$b),'workspace-edit'=>originalWorkspaceEdit($db,$b),'feed-save'=>saveFeed($db,$b),'feed-archive'=>archiveFeed($db,$b),'feed-restore'=>archiveFeed($db,$b,true),'feed-refresh'=>enqueueFeed($db,$b),'job-cancel'=>cancelJob($db,feedId($b['job_id']??null)),'publish'=>publishBatch($db,$b),'own-create','property-edit','property-status'=>propertyCommand($db,$b,$route),'publication-plan'=>desktopCreatePlan($db,$c,$b),'publication-run'=>desktopRunBatch($db,$c,$b),'development-save'=>developmentCommand($db,$b),'development-delete'=>developmentCommand($db,$b,true),'price-policy'=>pricePolicySave($db,$b),'media-remove'=>mediaRemove($db,$c,$b)};
    }
    switch($route){
        case 'health':return ['service_version'=>VERSION,'api_version'=>2,'stage'=>'R4.2','capabilities'=>array_merge(DESKTOP_CAPABILITIES,PARITY_CAPABILITIES,['original_workspace_read','original_workspace_edit','original_workspace_plans','original_own_drafts','permanent_deletion','global_selection','queue_global_selection','queue_missing_review','feed_permanent_deletion','feed_url_reveal','feed_source_integrity','own_property_agent','property_agents','complete_feed_automation']),'parity_schema'=>parityVerify($db),'production_ready'=>false,'database'=>verifySchema($db,$c),'performance_schema'=>performanceVerify($db),'mariadb_version'=>$db->query('SELECT VERSION()')->fetchColumn(),'runtime'=>runtimeInfo(),'public_runtime'=>'not_integrated','worker'=>'cli_cron','worker_schedule'=>workerScheduleStatus(),'authorization'=>'development_service_token'];
        case 'workspace-plans':return originalWorkspacePlans($db,$c,$get);
        case 'workspace-detail':return originalWorkspaceDetail($db,$get);
        case 'workspace-register':return originalWorkspaceRegister($db,$get);
        case 'workspace-members':return originalWorkspaceMembers($db,$get);
        case 'workspace-queue':return originalWorkspaceQueue($db,$get);
        case 'workspace-queue-status':return originalWorkspaceQueueStatus($db,$get);
        case 'workspace-queue-selection':return originalWorkspaceSelection($db,$get);
        case 'feed-delete-preview':return feedDeletionPreview($db,$get);
        case 'feeds':return feedList($db);
        case 'feed-url':return revealFeedUrl($db,$id,category($get['category']??null));
        case 'property':return propertyDetail($db,$cat,positiveId($id));
        case 'category-summary':return desktopSummary($db,$cat);
        case 'category-queue':return desktopQueue($db,$cat,$get);
        case 'job-list':return desktopJobs($db,$cat,$get);
        case 'price-policy':return pricePolicy($db,$id);
        case 'development-list':return developmentList($db,$cat,$get);
        case 'development-members':return developmentMembers($db,$cat,$get);
        case 'category-export':return categoryExport($db,$cat,$get);
        case 'media-list':return mediaList($db,$c,$cat,positiveId($id));
        case 'media-content':return mediaContent($db,$cat,$id);
        case 'development-groups':return desktopGroups($db,$cat,$get);
        case 'publication-plan':return desktopPlanStatus($db,$c,$id,$get);
        case 'properties':if(($get['view']??null)==='desktop')return desktopRegister($db,$cat,$get);return readProperties($db,$cat,$after,$limit,isset($get['register_revision'])?cursor($get['register_revision']):null);
        case 'operations':$r=query($db,'SELECT operation_id,operation_type,status,result_json,committed_at FROM ps_operations WHERE operation_id=?',[$id])->fetch(\PDO::FETCH_ASSOC);if(!$r)throw new Failure('OPERATION_NOT_FOUND','Operasjonen finnes ikke.',404);$r['result']=$r['result_json']===null?null:json_decode($r['result_json'],true,512,JSON_THROW_ON_ERROR);unset($r['result_json']);return $r;
        case 'jobs':return readJob($db,$id);
        case 'feed-items':return snapshotPage($db,$id,$get,false);
        case 'feed-item':if(($get['view']??null)==='desktop')return desktopFeedDetail($db,$id,$get);return itemDetail($db,$id,$get);
        case 'queue':return snapshotPage($db,$id,$get,true);
    }
    throw new Failure('ROUTE_NOT_FOUND','Endepunktet finnes ikke.',404);
}
function serve(): void {
    ini_set('display_errors','0');ini_set('log_errors','1');$start=microtime(true);$id=uuid();$status=200;$route=$_GET['route']??'health';$route=is_string($route)&&in_array($route,array_merge(GET_ROUTES,POST_ROUTES),true)?$route:'unknown';
    header('Content-Type: application/json; charset=utf-8');header('Cache-Control: no-store, private');header('X-Content-Type-Options: nosniff');header('X-Request-ID: '.$id);
    try{$data=dispatch($_SERVER,$_GET);if($route==='media-content'){header('Content-Type: '.$data['mime']);header('Content-Disposition: attachment');header('Content-Security-Policy: sandbox');header('Content-Length: '.strlen($data['_binary']));echo $data['_binary'];return;}if(in_array($route,['feed-refresh','feed-upload'],true))$status=202;$body=encode(['success'=>true,'data'=>$data,'request_id'=>$id]);}
    catch(\Throwable $e){$known=$e instanceof Failure;$status=$known?$e->httpStatus:500;if($status>=500)safeLog($route,$e,$id);if($status===401)header('WWW-Authenticate: Bearer realm="WSET Property Service"');if($status===405)header('Allow: '.(in_array($route,POST_ROUTES,true)?(in_array($route,GET_ROUTES,true)?'GET, POST':'POST'):'GET'));$body=encode(['success'=>false,'error'=>['code'=>$known?$e->errorCode:'INTERNAL_ERROR','message'=>$known?$e->getMessage():'Intern serverfeil. Oppgi request_id ved feilsøking.','retryable'=>$known&&$e->retryable],'request_id'=>$id]);}
    http_response_code($status);echo $body;error_log('WSET Property Service resource '.encode(['route'=>$route,'request_id'=>$id,'http_status'=>$status]+resourceInfo($start)));
}
