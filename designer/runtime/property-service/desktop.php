<?php
declare(strict_types=1);
namespace Wset\Property;
require_once __DIR__.'/publication.php';
require_once __DIR__.'/config.php';
require_once __DIR__.'/performance-schema.php';

// Desktop projections are read-only. Keep the R1–R3 legacy contracts intact.
const DESKTOP_CAPABILITIES=['desktop_register','category_summary','category_queue','publication_plan','publication_batch_resume','job_list','development_groups_read','desktop_feed_detail','extended_edit_fields'];
function desktopText(array $get,string $key,int $max=191): string {return inputText($get[$key]??'',$max,$key,true);}
function desktopEnum(array $get,string $key,array $allowed,string $default=''): string {$v=$get[$key]??$default;if(!is_string($v)||!in_array($v,$allowed,true))invalid('Ugyldig '.$key.'.');return $v;}
function desktopSource(array $get): string {$v=desktopText($get,'source');return $v===''||$v==='own'?$v:feedId($v);}
function desktopPage(array $get): array {return [pageLimit($get['limit']??'50'),desktopText($get,'cursor',256)];}
function desktopFingerprint(mixed $v): string {return hash('sha256',encode($v));}
function desktopOffset(string $cursor,string $key): int {
    if($cursor==='')return 0;
    if(!preg_match('/\A([a-f0-9]{64}):([1-9][0-9]{0,9})\z/D',$cursor,$m))throw new Failure('CURSOR_INVALID','Ugyldig sidepeker.',422);
    if(!hash_equals($key,$m[1]))throw new Failure('PAGE_STALE','Datagrunnlag eller filter er endret. Start på første side.',409,true);
    return (int)$m[2];
}
function desktopNext(string $key,int $offset,int $limit,int $count): ?string {return $offset+$limit<$count?$key.':'.($offset+$limit):null;}
function desktopRevision(\PDO $db,string $cat): string {return (string)query($db,'SELECT revision FROM ps_category_revisions WHERE category=?',[$cat])->fetchColumn();}
function desktopPin(array $get,string $rev): void {if(isset($get['register_revision'])&&cursor($get['register_revision'])!==$rev)throw new Failure('PAGE_STALE','Registeret er endret.',409,true);}
function listingExpr(string $alias,string $field): string {return "NULLIF(JSON_UNQUOTE(JSON_EXTRACT($alias.fields_json,'$.listing.$field')),'null')";}
function desktopLike(string $v): string {return '%'.str_replace(['!','%','_'],['!!','!%','!_'],$v).'%';}
function desktopFilter(array $get): array {
    return ['q'=>desktopText($get,'q'),'source'=>desktopSource($get),'lifecycle'=>desktopEnum($get,'lifecycle',['','available','reserved','sold','draft','archived']),'visible'=>desktopEnum($get,'visible',['','0','1']),'type'=>desktopText($get,'type'),'town'=>desktopText($get,'town'),'sort'=>desktopEnum($get,'sort',['id_asc','id_desc','reference_asc','price_asc','price_desc','updated_desc'],'id_asc')];
}
// Narrow ID scan first. Only selected rows touch the large original JSON documents.
function desktopRegisterSql(string $cat,array $filter,int $limit,int $offset): array {
    $where=['p.category=?'];$params=[$cat];
    if($filter['q']!==''){$where[]="(p.reference LIKE ? ESCAPE '!' OR p.ps_search_town LIKE ? ESCAPE '!' OR p.ps_search_province LIKE ? ESCAPE '!' OR p.public_id LIKE ? ESCAPE '!')";array_push($params,...array_fill(0,4,desktopLike($filter['q'])));}
    if($filter['source']==='own')$where[]="p.origin='own'";elseif($filter['source']!==''){$where[]='EXISTS (SELECT 1 FROM ps_property_source_links l WHERE l.property_id=p.property_id AND l.feed_id=?)';$params[]=$filter['source'];}
    foreach(['lifecycle'=>'p.lifecycle','visible'=>'p.visible','type'=>'p.ps_search_type','town'=>'p.ps_search_town'] as $f=>$expr)if($filter[$f]!==''){$where[]="$expr=?";$params[]=$filter[$f];}
    $from=' FROM ps_properties p WHERE '.implode(' AND ',$where);
    $sort=match($filter['sort']){'id_desc'=>'p.property_id DESC','reference_asc'=>'p.reference IS NULL,p.reference,p.property_id','price_asc'=>'p.ps_price_null,p.price ASC,p.property_id','price_desc'=>'p.ps_price_null,p.price DESC,p.property_id','updated_desc'=>'p.updated_at DESC,p.property_id DESC',default=>'p.property_id'};
    return ['count'=>'SELECT COUNT(*)'.$from,'ids'=>'SELECT CAST(p.property_id AS CHAR) AS property_id'.$from." ORDER BY $sort LIMIT $limit OFFSET $offset",'params'=>$params];
}
function desktopRegisterProjectionSql(int $count): string {
    if($count<1||$count>200)throw new Failure('PERFORMANCE_PAGE','Ugyldig projeksjonsstørrelse.');
    return "SELECT CAST(p.property_id AS CHAR) AS property_id,p.public_id,p.category,p.origin,p.lifecycle,p.visible,p.reference,p.price,p.currency,CAST(p.revision AS CHAR) AS revision,p.updated_at,p.ps_search_town AS town,p.ps_search_type AS type,p.ps_search_province AS province,".listingExpr('p','beds').' AS beds,'.listingExpr('p','baths').' AS baths,'.listingExpr('p','built')." AS built,NULLIF(JSON_UNQUOTE(JSON_EXTRACT(p.fields_json,'$.media[0].url')),'null') AS thumbnail_url,NULLIF(JSON_UNQUOTE(JSON_EXTRACT(p.fields_json,'$.media[0].type')),'null') AS thumbnail_type,NULLIF(JSON_UNQUOTE(JSON_EXTRACT(p.fields_json,'$.title.no')),'null') AS title_no,NULLIF(JSON_UNQUOTE(JSON_EXTRACT(p.fields_json,'$.title.en')),'null') AS title_en FROM ps_properties p WHERE p.category=? AND p.property_id IN (".implode(',',array_fill(0,$count,'?')).')';
}
function desktopRegister(\PDO $db,string $cat,array $get,?array &$profile=null): array {
    $filter=desktopFilter($get);[$limit,$cur]=desktopPage($get);$started=microtime(true);
    return transaction($db,function($db)use($cat,$get,$filter,$limit,$cur,&$profile,$started){
        $rev=desktopRevision($db,$cat);desktopPin($get,$rev);$key=desktopFingerprint(['register',$cat,$rev,$filter]);$offset=desktopOffset($cur,$key);
        $sql=desktopRegisterSql($cat,$filter,$limit,$offset);$t=microtime(true);
        $total=(int)query($db,$sql['count'],$sql['params'])->fetchColumn();$countMs=(microtime(true)-$t)*1000;
        $t=microtime(true);$ids=$offset<$total?query($db,$sql['ids'],$sql['params'])->fetchAll(\PDO::FETCH_COLUMN):[];$idsMs=(microtime(true)-$t)*1000;
        $t=microtime(true);$rows=[];
        if($ids){$byId=[];foreach(query($db,desktopRegisterProjectionSql(count($ids)),[$cat,...$ids])->fetchAll(\PDO::FETCH_ASSOC) as $r){if($r['thumbnail_type']!=='image')$r['thumbnail_url']=null;unset($r['thumbnail_type']);$r['title']=$r['title_no']?:($r['title_en']?:null);unset($r['title_no'],$r['title_en']);$byId['id:'.$r['property_id']]=$r;}foreach($ids as $id){if(!isset($byId['id:'.$id]))throw new Failure('PERFORMANCE_PAGE','Registerprojeksjonen er ufullstendig.',503,true);$rows[]=$byId['id:'.$id];}}
        $projectionMs=(microtime(true)-$t)*1000;
        if($profile!==null){$profile=['count_ms'=>round($countMs,2),'ids_ms'=>round($idsMs,2),'projection_ms'=>round($projectionMs,2),'total_ms'=>round((microtime(true)-$started)*1000,2),'matched'=>$total,'returned'=>count($rows)];foreach(['count','ids'] as $part){$plan=query($db,'EXPLAIN '.$sql[$part],$sql['params'])->fetchAll(\PDO::FETCH_ASSOC);$profile[$part.'_explain']=array_map(fn($r)=>array_intersect_key($r,array_flip(['select_type','table','type','possible_keys','key','rows','Extra'])),$plan);}}
        return ['category'=>$cat,'revision'=>$rev,'total'=>$total,'items'=>$rows,'next_cursor'=>desktopNext($key,$offset,$limit,$total),'filters'=>$filter];
    });
}
function desktopQueueFilter(array $get): array {return ['q'=>desktopText($get,'q'),'kind'=>desktopEnum($get,'kind',['','new','changed','price_changed','possible_duplicate','returned','restricted','review_required','missing_unconfirmed']),'review'=>desktopEnum($get,'review',['','unreviewed','draft','draft_changed'])];}
function desktopFeeds(\PDO $db,string $cat,?string $id=null): array {
    $rows=query($db,'SELECT * FROM ps_feeds WHERE category=? AND enabled=1 AND archived_at IS NULL'.($id?' AND feed_id=?':'').' ORDER BY feed_id',$id?[$cat,$id]:[$cat])->fetchAll(\PDO::FETCH_ASSOC);
    if($id&&!$rows)throw new Failure('FEED_UNAVAILABLE','Leverandøren er ikke aktiv i valgt kategori.',409);
    $out=[];foreach($rows as $f){$s=snapshotInfo($db,$f);$fresh=snapshotUsable($f,$s);$out[]=['feed_id'=>$f['feed_id'],'name'=>supplierDisplayName($f['provider_profile'],$f['name']),'category'=>$cat,'config_revision'=>(string)$f['config_revision'],'snapshot_id'=>$s['snapshot_id']??null,'coverage'=>$s['coverage']??null,'status'=>$s===null?'no_validated_data':($fresh?'validated':'last_validated'),'actions_allowed'=>$fresh,'last_error_code'=>$f['last_error_code'],'last_success_at'=>$f['last_success_at']];}return $out;
}
function desktopQueueSql(array $feed,array $filter): array {
    $fid=$feed['feed_id'];$snap=$feed['snapshot_id'];$cat=$feed['category'];$basis=queueBasis();
    // Same R3 classifications and exclusions; join only for normalized list fields.
    $from=" FROM ($basis) q LEFT JOIN ps_feed_items i2 ON i2.snapshot_id=? AND i2.external_id=q.external_id LEFT JOIN ps_properties p2 ON p2.property_id=q.property_id WHERE q.kind<>'unchanged' AND (q.review_decision IS NULL OR q.review_decision<>'reject')";
    $params=[$fid,$cat,$snap,'',$snap,$fid,'',$snap];
    $town='COALESCE('.listingExpr('i2','town').','.listingExpr('p2','town').')';$type='COALESCE('.listingExpr('i2','type').','.listingExpr('p2','type').')';
    if($filter['q']!==''){$from.=" AND (q.reference LIKE ? ESCAPE '!' OR q.external_id LIKE ? ESCAPE '!' OR $town LIKE ? ESCAPE '!')";array_push($params,...array_fill(0,3,desktopLike($filter['q'])));}
    if($filter['kind']!==''){$from.=' AND q.kind=?';$params[]=$filter['kind'];}
    if($filter['review']==='unreviewed')$from.=" AND (q.review_decision IS NULL OR q.review_decision NOT IN('draft','draft_changed','reject'))";elseif($filter['review']!==''){$from.=' AND q.review_decision=?';$params[]=$filter['review'];}
    return [$from,$params,"q.*,$town AS town,$type AS type"];
}
function desktopQueueCounts(\PDO $db,array $f,array $filter): array {if(!$f['snapshot_id'])return [];[$from,$params]=desktopQueueSql($f,$filter);$out=[];foreach(query($db,'SELECT q.kind,COUNT(*) AS total'.$from.' GROUP BY q.kind',$params)->fetchAll(\PDO::FETCH_ASSOC) as $r)$out[$r['kind']]=(int)$r['total'];return $out;}
function desktopQueueRows(\PDO $db,array $f,array $filter,int $limit,int $offset): array {if(!$f['snapshot_id'])return [];[$from,$params,$select]=desktopQueueSql($f,$filter);$rows=query($db,'SELECT '.$select.$from.' ORDER BY q.external_id COLLATE utf8mb4_bin LIMIT '.$limit.' OFFSET '.$offset,$params)->fetchAll(\PDO::FETCH_ASSOC);return array_map(fn($r)=>$r+['feed_id'=>$f['feed_id'],'feed_name'=>$f['name'],'snapshot_id'=>$f['snapshot_id'],'actions_allowed'=>$f['actions_allowed']],$rows);}
function desktopQueueState(\PDO $db,string $cat,array $get,array $filter): array {
    $fid=isset($get['feed_id'])?feedId($get['feed_id']):null;$rev=desktopRevision($db,$cat);desktopPin($get,$rev);$feeds=desktopFeeds($db,$cat,$fid);$known=true;$total=0;$counts=[];
    foreach($feeds as &$f){$n=desktopQueueCounts($db,$f,$filter);$f['last_validated_counts']=$f['snapshot_id']?$n:null;$f['counts']=$f['actions_allowed']?$n:null;$f['row_count']=array_sum($n);$total+=$f['row_count'];if(!$f['actions_allowed'])$known=false;foreach($n as $k=>$v)$counts[$k]=($counts[$k]??0)+$v;}unset($f);
    return ['category'=>$cat,'revision'=>$rev,'feeds'=>$feeds,'counts_known'=>$known,'counts'=>$known?$counts:null,'total'=>$known?$total:null,'last_validated_total'=>$total,'status'=>!$feeds?'no_active_feeds':($known?'validated':'partial_or_stale')];
}
function desktopQueue(\PDO $db,string $cat,array $get): array {[$limit,$cur]=desktopPage($get);$filter=desktopQueueFilter($get);return transaction($db,function($db)use($cat,$get,$limit,$cur,$filter){$state=desktopQueueState($db,$cat,$get,$filter);$key=desktopFingerprint(['queue',$cat,$state['revision'],$state['feeds'],$filter]);$offset=desktopOffset($cur,$key);$skip=$offset;$items=[];foreach($state['feeds']as $f){if($skip>=$f['row_count']){$skip-=$f['row_count'];continue;}$items=array_merge($items,desktopQueueRows($db,$f,$filter,$limit-count($items),$skip));$skip=0;if(count($items)===$limit)break;}return $state+['items'=>$items,'next_cursor'=>desktopNext($key,$offset,$limit,$state['last_validated_total']),'filters'=>$filter];});}
function desktopSummary(\PDO $db,string $cat): array {return transaction($db,function($db)use($cat){$r=query($db,"SELECT COUNT(*) AS total,COALESCE(SUM(lifecycle NOT IN('draft','archived')),0) AS published,COALESCE(SUM(lifecycle NOT IN('draft','archived') AND visible=1),0) AS visible,COALESCE(SUM(lifecycle NOT IN('draft','archived') AND visible=0),0) AS hidden,COALESCE(SUM(lifecycle='draft'),0) AS drafts,COALESCE(SUM(lifecycle='archived'),0) AS archived,COALESCE(SUM(origin='own'),0) AS own FROM ps_properties WHERE category=?",[$cat])->fetch(\PDO::FETCH_ASSOC);return ['category'=>$cat,'register'=>array_map('intval',$r),'queue'=>desktopQueueState($db,$cat,[],desktopQueueFilter([]))];});}
function desktopJobs(\PDO $db,string $cat,array $get): array {[$limit,$cur]=desktopPage($get);if($cur!=='')invalid('Jobblisten bruker after_job.');$state=desktopEnum($get,'state',['','queued','running','completed','failed','cancelled']);$after=isset($get['after_job'])?feedId($get['after_job']):null;$params=[$cat];$where='f.category=?';if($state!==''){$where.=' AND j.state=?';$params[]=$state;}if(isset($get['feed_id'])){$where.=' AND f.feed_id=?';$params[]=feedId($get['feed_id']);}if($after){$where.=' AND j.job_id>?';$params[]=$after;}$rows=query($db,'SELECT j.job_id,j.feed_id,f.name,f.provider_profile,j.job_type,j.state,j.attempts,j.error_code,j.created_at,j.heartbeat_at,j.progress_json FROM ps_jobs j JOIN ps_feeds f ON f.feed_id=j.feed_id WHERE '.$where.' ORDER BY j.job_id LIMIT '.($limit+1),$params)->fetchAll(\PDO::FETCH_ASSOC);$more=count($rows)>$limit;if($more)array_pop($rows);foreach($rows as &$row){$row['name']=supplierDisplayName($row['provider_profile'],$row['name']);unset($row['provider_profile']);$progress=json_decode($row['progress_json']??'{}',true,32,JSON_THROW_ON_ERROR);unset($row['progress_json']);foreach(['automatic_price','automatic_content'] as $k)if(isset($progress[$k]))$row[$k]=$progress[$k];}unset($row);return ['category'=>$cat,'items'=>$rows,'next_after_job'=>$more?end($rows)['job_id']:null];}
function desktopGroups(\PDO $db,string $cat,array $get): array {if($cat!=='New')throw new Failure('CATEGORY_INVALID','Prosjektgrupper gjelder New.',422);[$limit,$cur]=desktopPage($get);$q=desktopText($get,'q');return transaction($db,function($db)use($cat,$get,$limit,$cur,$q){$rev=desktopRevision($db,$cat);desktopPin($get,$rev);$key=desktopFingerprint(['groups',$rev,$q]);$offset=desktopOffset($cur,$key);$from=" FROM ps_development_links d JOIN ps_properties p ON p.property_id=d.property_id WHERE p.category='New' AND p.lifecycle<>'archived'";$params=[];if($q!==''){$from.=" AND d.development_key LIKE ? ESCAPE '!'";$params[]=desktopLike($q);}$count=(int)query($db,'SELECT COUNT(DISTINCT d.development_key)'.$from,$params)->fetchColumn();$rows=query($db,'SELECT d.development_key,COUNT(*) AS property_count,MIN(p.price) AS min_price,MAX(p.price) AS max_price,COUNT(DISTINCT p.currency) AS currency_count,SUM(p.price IS NOT NULL AND p.currency IS NULL) AS unknown_currency,MIN(p.currency) AS currency'.$from.' GROUP BY d.development_key ORDER BY d.development_key LIMIT '.$limit.' OFFSET '.$offset,$params)->fetchAll(\PDO::FETCH_ASSOC);foreach($rows as &$r)if((int)$r['currency_count']!==1||(int)$r['unknown_currency']!==0){$r['min_price']=null;$r['max_price']=null;$r['currency']=null;}unset($r);return ['category'=>$cat,'revision'=>$rev,'total'=>$count,'items'=>$rows,'next_cursor'=>desktopNext($key,$offset,$limit,$count)];});}

// Frozen selection chunks and execution receipts are both stored in MariaDB.
// No filesystem plan dependency is introduced for the desktop API.
function desktopPlanInput(array $b): array {
    onlyKeys($b,['operation_id','category','feed_id','snapshot_id','register_revision','scope','external_ids','q','action']);
    $op=feedId($b['operation_id']??null);$cat=category($b['category']??null);$fid=feedId($b['feed_id']??null);$snap=feedId($b['snapshot_id']??null);$rev=cursor($b['register_revision']??null);
    $scope=desktopEnum($b,'scope',['all_new','selected'],'all_new');$action=desktopEnum($b,'action',['approve','price'],'approve');$q=desktopText($b,'q');$ids=$b['external_ids']??[];
    if(!is_array($ids)||!array_is_list($ids)||($scope==='selected'&&!$ids)||($scope==='all_new'&&($ids||$action!=='approve')))invalid('Ugyldig publiseringsutvalg.');
    $unique=[];foreach($ids as &$id){$id=inputText($id,191,'bolig-ID');if(isset($unique[$id]))invalid('Duplikat i publiseringsutvalg.');$unique[$id]=true;}unset($id);sort($ids,SORT_STRING);
    return ['operation_id'=>$op,'category'=>$cat,'feed_id'=>$fid,'snapshot_id'=>$snap,'register_revision'=>$rev,'scope'=>$scope,'action'=>$action,'q'=>$q,'external_ids'=>$ids];
}
function desktopPlanItem(array $r,string $action,string $scope): ?array {
    if(!$r['actions_allowed']||!$r['field_hash']||(int)$r['restricted']||in_array($r['review_decision'],['reject','draft','draft_changed'],true))return null;
    if($scope==='all_new'&&$r['kind']!=='new')return null;
    if($action==='price'&&!empty($r['price_block_reason']))return null;
    if($action==='approve'&&!in_array($r['kind'],['new','changed','price_changed','review_required'],true)||$action==='price'&&$r['kind']!=='price_changed')return null;
    if($r['property_id']!==null&&in_array($r['lifecycle'],['sold','archived'],true))return null;
    $x=['external_id'=>$r['external_id'],'field_hash'=>$r['field_hash'],'action'=>$action,'expected_review_id'=>$r['review_decision_id']??'0'];
    if($r['property_id']!==null)$x+=['property_id'=>(string)$r['property_id'],'expected_revision'=>(string)$r['property_revision']];return $x;
}
function desktopCreatePlan(\PDO $db,array $c,array $body): array {
    $b=desktopPlanInput($body);$id=$b['operation_id'];
    $result=executeOperation($db,$id,'development-service','desktop.plan',desktopFingerprint($b),function($db)use($b,$id,$c){
        $cat=$b['category'];$fid=$b['feed_id'];$snap=$b['snapshot_id'];$rev=desktopRevision($db,$cat);if($rev!==$b['register_revision'])throw new Failure('PAGE_STALE','Registeret er endret.',409,true);
        $f=desktopFeeds($db,$cat,$fid)[0];if(!$f['actions_allowed']||$f['snapshot_id']!==$snap)throw new Failure('SNAPSHOT_STALE','Leverandørgrunnlaget er endret.',409,true);
        $filter=desktopQueueFilter(['q'=>$b['q'],'kind'=>$b['scope']==='all_new'?'new':'']);$counts=desktopQueueCounts($db,$f,$filter);$n=array_sum($counts);$selected=array_fill_keys($b['external_ids'],true);$items=[];$batches=[];$total=0;
        for($offset=0;$offset<$n;$offset+=PUBLICATION_BATCH){foreach(desktopQueueRows($db,$f,$filter,PUBLICATION_BATCH,$offset) as $r){$ext=$r['external_id'];if($b['scope']==='selected'&&!isset($selected[$ext]))continue;$x=desktopPlanItem($r,$b['action'],$b['scope']);if(!$x)continue;unset($selected[$ext]);$items[]=$x;$total++;if(count($items)===PUBLICATION_BATCH){$batches[]=['operation_id'=>uuid(),'category'=>$cat,'feed_id'=>$fid,'snapshot_id'=>$snap,'items'=>$items];$items=[];}}}
        if($selected)throw new Failure('SELECTION_CHANGED','En eller flere valgte boliger kan ikke behandles med denne planen.',409,true);
        if($items)$batches[]=['operation_id'=>uuid(),'category'=>$cat,'feed_id'=>$fid,'snapshot_id'=>$snap,'items'=>$items];if(!$total)throw new Failure('NO_SELECTION','Ingen kvalifiserte boliger i utvalget.',409);
        $refs=[];foreach($batches as $index=>$batch){$ref=uuid();$chunk=['project_id'=>$c['project_id'],'plan_id'=>$id,'index'=>$index+1,'batch'=>$batch];$hash=desktopFingerprint($chunk);query($db,"INSERT INTO ps_operations(operation_id,request_hash,actor,operation_type,status,result_json,committed_at) VALUES(?,?,?,'desktop.plan.chunk','committed',?,UTC_TIMESTAMP(6))",[$ref,$hash,'development-service',encode($chunk)]);$refs[]=['id'=>$ref,'hash'=>$hash];}
        return ['project_id'=>$c['project_id'],'plan_id'=>$id,'category'=>$cat,'feed_id'=>$fid,'snapshot_id'=>$snap,'register_revision'=>$rev,'total'=>$total,'batches'=>count($batches),'status'=>'planned_not_published','batch_refs'=>$refs];
    });unset($result['result']['batch_refs'],$result['result']['project_id']);return $result;
}
function desktopLoadPlan(\PDO $db,array $c,string $id): array {
    $receipt=query($db,"SELECT result_json FROM ps_operations WHERE operation_id=? AND operation_type='desktop.plan' AND status='committed'",[$id])->fetchColumn();if(!$receipt)throw new Failure('PLAN_NOT_FOUND','Publiseringsplan finnes ikke.',404);
    $r=json_decode($receipt,true,128,JSON_THROW_ON_ERROR);if($r['project_id']!==$c['project_id']||$r['plan_id']!==$id||count($r['batch_refs'])!==$r['batches'])throw new Failure('PLAN_INVALID','Feil prosjekt eller plan.',409);
    $batches=[];$total=0;foreach($r['batch_refs'] as $index=>$ref){$row=query($db,"SELECT request_hash,result_json FROM ps_operations WHERE operation_id=? AND operation_type='desktop.plan.chunk' AND status='committed'",[$ref['id']])->fetch(\PDO::FETCH_ASSOC);if(!$row||!hash_equals($ref['hash'],$row['request_hash']))throw new Failure('PLAN_INVALID','Publiseringsplanens integritet er brutt.',503);$chunk=json_decode($row['result_json'],true,128,JSON_THROW_ON_ERROR);if(!hash_equals($ref['hash'],desktopFingerprint($chunk))||$chunk['project_id']!==$c['project_id']||$chunk['plan_id']!==$id||$chunk['index']!==$index+1)throw new Failure('PLAN_INVALID','Publiseringsplanens integritet er brutt.',503);$batch=$chunk['batch'];if($batch['category']!==$r['category']||$batch['feed_id']!==$r['feed_id']||$batch['snapshot_id']!==$r['snapshot_id'])throw new Failure('PLAN_INVALID','Publiseringsplanens grunnlag er endret.',503);$batches[]=$batch;$total+=count($batch['items']);}
    if($total!==$r['total'])throw new Failure('PLAN_INVALID','Publiseringsplanens antall stemmer ikke.',503);$r['batches']=$batches;return $r;
}
function desktopBatchReceipt(\PDO $db,array $batch): ?array {
    $r=query($db,'SELECT operation_type,request_hash,status,result_json FROM ps_operations WHERE operation_id=?',[$batch['operation_id']])->fetch(\PDO::FETCH_ASSOC);if(!$r)return null;
    [,$cat,$fid,$snap,$items]=batchInput($batch);if($r['operation_type']!=='property.batch'||!hash_equals($r['request_hash'],desktopFingerprint([$cat,$fid,$snap,$items]))||$r['status']!=='committed')throw new Failure('PLAN_RECEIPT_CONFLICT','Publiseringskvitteringen stemmer ikke med planen.',409);
    return json_decode($r['result_json'],true,128,JSON_THROW_ON_ERROR);
}
function desktopBatchNumber(mixed $v): int {if(is_string($v)&&ctype_digit($v)&&strlen($v)<=9)$v=(int)$v;if(!is_int($v)||$v<1)invalid('Ugyldig batchnummer.');return $v;}
function desktopPlanStatus(\PDO $db,array $c,string $id,array $get=[]): array {
    return transaction($db,function($db)use($c,$id,$get){$p=desktopLoadPlan($db,$c,$id);$only=isset($get['batch'])?desktopBatchNumber($get['batch']):null;if($only!==null&&$only>count($p['batches']))invalid('Batch finnes ikke.');$processed=0;$ok=0;$failed=0;$done=0;$next=null;$details=null;
        foreach($p['batches']as $i=>$b){$r=desktopBatchReceipt($db,$b);if($r){$processed+=$r['processed'];$ok+=$r['succeeded'];$failed+=$r['failed'];$done++;}elseif($next===null)$next=$i+1;if($only===$i+1)$details=['batch'=>$only,'operation_id'=>$b['operation_id'],'total'=>count($b['items']),'receipt'=>$r];}
        if($next!==null&&(planInvalidatedByDeletion($db,$p['category'],$p['register_revision'])||!query($db,'SELECT 1 FROM ps_feeds WHERE feed_id=?',[$p['feed_id']])->fetchColumn())){$next=null;$invalidated=true;}else $invalidated=false;
        return ['plan_id'=>$id,'category'=>$p['category'],'feed_id'=>$p['feed_id'],'snapshot_id'=>$p['snapshot_id'],'total'=>$p['total'],'batches'=>count($p['batches']),'completed_batches'=>$done,'processed'=>$processed,'succeeded'=>$ok,'failed'=>$failed,'remaining'=>$p['total']-$processed,'next_batch'=>$next,'status'=>$invalidated?'invalidated_by_deletion':($next===null?($failed?'completed_with_errors':'completed'):($done?'in_progress':'planned_not_published')),'batch_detail'=>$details];
    });
}
function desktopRunBatch(\PDO $db,array $c,array $b): array {
    onlyKeys($b,['plan_id','batch','confirm']);$id=feedId($b['plan_id']??null);$n=desktopBatchNumber($b['batch']??null);if(($b['confirm']??null)!==true)invalid('Eksplisitt bekreftelse kreves.');$p=desktopLoadPlan($db,$c,$id);if($n>count($p['batches']))invalid('Batch finnes ikke.');
    if($n>1&&!desktopBatchReceipt($db,$p['batches'][$n-2]))throw new Failure('BATCH_ORDER','Forrige transaksjon er ikke bekreftet.',409,true);
    $r=publishBatch($db,$p['batches'][$n-1],$p['register_revision']);return ['plan_id'=>$id,'batch'=>$n,'operation_id'=>$p['batches'][$n-1]['operation_id']]+$r;
}

// Compare canonicalized source trees, preserving list ordering and unknown fields.
function queueSourceDiff(?array $before,?array $after): array {
    if(!$before||!$after)return [];
    $index=function(array $tree): array {$out=[];foreach(comparisonTree($tree,true)['children'] as $node)$out[$node['name']][]=$node;return $out;};
    $short=function(string $v): string {return strlen($v)>240?(preg_replace('/^(.{0,120}).*$/su','$1…',$v)??''):$v;};
    $a=$index($before);$b=$index($after);$keys=array_unique([...array_keys($a),...array_keys($b)]);sort($keys,SORT_STRING);$out=[];
    foreach($keys as $k){
        $old=$a[$k]??null;$new=$b[$k]??null;if($old===$new)continue;
        $complex=count($old??[])>1||count($new??[])>1||!empty($old[0]['children'])||!empty($new[0]['children'])||!empty($old[0]['attrs'])||!empty($new[0]['attrs']);
        if(!$complex){$out[]=['field'=>$k,'before'=>$old===null?'—':$short($old[0]['text']),'after'=>$new===null?'—':$short($new[0]['text']),'complex'=>false];continue;}
        // Report actual changed paths, rather than identical previews of the first N unchanged children.
        $changes=[];$count=0;$record=function(string $path,?string $x,?string $y)use(&$changes,&$count,$short){
            if($x===$y)return;$count++;if(count($changes)<12)$changes[]=['path'=>$path,'before'=>$x===null?'—':$short($x),'after'=>$y===null?'—':$short($y)];
        };
        $walk=function(?array $x,?array $y,string $path)use(&$walk,$record){
            if($x===$y)return;
            if($x===null||$y===null||$x['name']!==$y['name']){$record($path,$x===null?null:encode($x),$y===null?null:encode($y));return;}
            $record($path,$x['text'],$y['text']);
            foreach(array_unique([...array_keys($x['attrs']),...array_keys($y['attrs'])]) as $attr)$record($path.'.@'.$attr,$x['attrs'][$attr]??null,$y['attrs'][$attr]??null);
            $xc=$x['children'];$yc=$y['children'];$n=max(count($xc),count($yc));
            for($i=0;$i<$n;$i++){$u=$xc[$i]??null;$v=$yc[$i]??null;$walk($u,$v,$path.'.'.($v['name']??$u['name']).'['.($i+1).']');}
        };
        for($j=0;$j<max(count($old??[]),count($new??[]));$j++)$walk($old[$j]??null,$new[$j]??null,$k.(max(count($old??[]),count($new??[]))>1?'['.($j+1).']':''));
        $out[]=['field'=>$k,'complex'=>true,'changes'=>$changes,'change_count'=>$count];
    }
    return $out;
}
function desktopFeedDetail(\PDO $db,string $id,array $get): array {
    $cat=category($get['category']??null);$pin=feedId($get['snapshot_id']??null);$ext=inputText($get['external_id']??null,191,'bolig-ID');
    return transaction($db,function($db)use($id,$cat,$pin,$ext,$get){$rev=desktopRevision($db,$cat);desktopPin($get,$rev);$f=desktopFeeds($db,$cat,$id)[0];if($f['snapshot_id']!==$pin)throw new Failure('PAGE_STALE','Datagrunnlaget er endret.',409,true);
        $i=query($db,'SELECT * FROM ps_feed_items WHERE snapshot_id=? AND external_id=?',[$pin,$ext])->fetch(\PDO::FETCH_ASSOC);if(!$i)throw new Failure('ITEM_NOT_FOUND','Boligen finnes ikke i valgt snapshot.',404);
        $fields=canonicalItem($i);$link=query($db,'SELECT property_id FROM ps_property_source_links WHERE feed_id=? AND external_id=?',[$id,$ext])->fetchColumn();$current=null;$protected=[];
        if($link){$p=propertyRow($db,(string)$link,$cat);$current=receipt($p)+['fields'=>desktopListingProjection(json_decode($p['fields_json'],true,128,JSON_THROW_ON_ERROR))];$protected=overrides($db,(string)$link);}
        [$from,$params,$select]=desktopQueueSql($f,desktopQueueFilter([]));$row=query($db,'SELECT '.$select.$from.' AND q.external_id=?',[...$params,$ext])->fetch(\PDO::FETCH_ASSOC)?:null;
        return ['category'=>$cat,'feed_id'=>$id,'snapshot_id'=>$pin,'revision'=>$rev,'status'=>$f['status'],'actions_allowed'=>$f['actions_allowed'],'item'=>['external_id'=>$ext,'field_hash'=>$i['field_hash'],'reference'=>$i['reference'],'restricted'=>(bool)$i['restricted'],'fields'=>$fields],'queue_row'=>$row,'published'=>$current,'overrides'=>$protected,'restriction_reasons'=>isset($fields['source_data'])?restrictionReasons($fields['source_data'],$fields['format']):[],'changes'=>queueSourceDiff($current['fields']['source_data']??null,$fields['source_data']??null),'comparison_available'=>isset($current['fields']['source_data'],$fields['source_data'])];
    });
}
