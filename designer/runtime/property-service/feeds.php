<?php
declare(strict_types=1);
namespace Wset\Property;
require_once __DIR__.'/feed-network.php';
function feedId(mixed $v): string {if(!validUuid($v))throw new Failure('FEED_ID','Ugyldig ID.',422);return $v;}
function revisionInput(mixed $v): string {if(is_int($v))$v=(string)$v;$v=cursor($v);if($v==='0')throw new Failure('REVISION_INVALID','Revisjon må være positiv.',422);return $v;}
function supplierDisplayName(string $profile,string $fallback): string {return match($profile){'redsp'=>'RedSP','habihub'=>'HabiHub','mediaelx'=>'MediaELX',default=>$fallback};}
function feedConfig(array $x,?array $old=null): array {
    $keys=['name','category','provider_profile','source_url','scope_key','legacy_source_code','enabled','mode','interval_seconds'];
    foreach(array_keys($x)as $k)if(!in_array($k,$keys,true))throw new Failure('INPUT_INVALID','Ukjent leverandørfelt.',422);
    $x=$x+($old??[]);$cat=category($x['category']??null);$profile=$x['provider_profile']??null;
    $profiles=['redsp'=>'New','habihub'=>'New','mediaelx'=>'Existing','kyero'=>null];
    if(!is_string($profile)||!array_key_exists($profile,$profiles)||($profiles[$profile]!==null&&$profiles[$profile]!==$cat))throw new Failure('FEED_PROFILE','Ugyldig leverandørprofil eller kategori.',422);
    if($old&&($cat!==$old['category']||$profile!==$old['provider_profile']))throw new Failure('FEED_IMMUTABLE','Leverandørprofil og kategori kan ikke endres.',409);
    $name=fixedSupplierProfile($profile)?supplierDisplayName($profile,''):inputText($x['name']??null,255,'navn');$url=feedUrl($x['source_url']??null);$scope=inputText($x['scope_key']??'default',191,'kildeomfang');
    $legacy=$x['legacy_source_code']??null;if($legacy!==null)$legacy=inputText($legacy,191,'tidligere kilde-ID');
    if($old&&$legacy!==$old['legacy_source_code'])throw new Failure('FEED_IMMUTABLE','Tidligere kilde-ID kan ikke endres.',409);
    $enabled=$x['enabled']??true;if(!in_array($enabled,[true,false,0,1,'0','1'],true))throw new Failure('INPUT_INVALID','Ugyldig aktiv-status.',422);
    $mode=$x['mode']??'manual';if(!in_array($mode,['manual','wset','server'],true))throw new Failure('INPUT_INVALID','Ugyldig innhentingsmodus.',422);
    $interval=$x['interval_seconds']??null;if($mode==='manual')$interval=null;else{if(is_string($interval)&&ctype_digit($interval))$interval=(int)$interval;if(!is_int($interval)||$interval<300||$interval>31536000)throw new Failure('INPUT_INVALID','Intervall må være 300–31536000 sekunder.',422);}
    return ['name'=>$name,'category'=>$cat,'provider_profile'=>$profile,'source_url'=>$url,'scope_key'=>$scope,'legacy_source_code'=>$legacy,'enabled'=>(int)(bool)$enabled,'mode'=>$mode,'interval_seconds'=>$interval];
}
function readFeed(\PDO $db,string $id,bool $lock=false): array {
    $r=query($db,'SELECT * FROM ps_feeds WHERE feed_id=?'.($lock?' FOR UPDATE':''),[$id])->fetch(\PDO::FETCH_ASSOC);if(!$r)throw new Failure('FEED_NOT_FOUND','Leverandøren finnes ikke.',404);return $r;
}
function feedPublic(array $r): array {
    $r['name']=supplierDisplayName($r['provider_profile'],$r['name']);unset($r['source_url'],$r['secret_ref']);return $r;
}
function revealFeedUrl(\PDO $db,string $id,string $cat): array {
    $r=readFeed($db,$id);if($r['category']!==$cat||$r['archived_at']!==null||!fixedSupplierProfile($r['provider_profile']))throw new Failure('FEED_NOT_FOUND','Leverandøren finnes ikke i valgt kategori.',404);
    return ['feed_id'=>$r['feed_id'],'category'=>$r['category'],'config_revision'=>(string)$r['config_revision'],'source_url'=>$r['source_url']];
}
// A successful snapshot remains usable when a later acquisition fails.
function snapshotUsable(array $f,?array $s): bool {
    return snapshotMatchesSource($f,$s)&&(int)$f['enabled']===1&&$f['archived_at']===null;
}
// A disabled supplier may still have a valid last acquisition for its current source.
function snapshotMatchesSource(array $f,?array $s): bool {
    return $s!==null&&(string)$s['config_revision']===(string)$f['config_revision']&&$s['scope_key']===$f['scope_key'];
}
// Only carry a validation forward when the source identity is unchanged and the old revision was validated.
function sameFeedSource(array $old,array $next): bool {
    foreach(['category','provider_profile','source_url','scope_key','legacy_source_code'] as $k)if($old[$k]!==$next[$k])return false;
    return true;
}
// Serialize supplier configuration within its category; no cross-category lock.
function lockFeedCategory(\PDO $db,string $cat): void {query($db,'SELECT revision FROM ps_category_revisions WHERE category=? FOR UPDATE',[$cat])->fetchColumn();}
function fixedSupplierProfile(string $profile): bool {return in_array($profile,['redsp','habihub','mediaelx'],true);}
function assertSupplierSlot(\PDO $db,array $v,?array $old): void {
    if(!fixedSupplierProfile($v['provider_profile']))return;
    $rows=query($db,'SELECT feed_id,enabled FROM ps_feeds WHERE category=? AND provider_profile=? AND archived_at IS NULL FOR UPDATE',[$v['category'],$v['provider_profile']])->fetchAll(\PDO::FETCH_ASSOC);
    foreach($rows as $r){if($old&&$r['feed_id']===$old['feed_id'])continue;
        // Keep legacy disabled records intact, but never create another or activate two.
        if(!$old||((int)$v['enabled']===1&&(int)$r['enabled']===1))throw new Failure('FEED_DUPLICATE','Leverandøren finnes allerede i kategorien.',409);
    }
}
function feedChangeKind(array $old,array $v): string {
    foreach($v as $k=>$value){if($k==='name'&&fixedSupplierProfile($v['provider_profile']))continue;if($value===null?$old[$k]!==null:(string)$value!==(string)$old[$k])return sameFeedSource($old,$v)?((int)$old['enabled']!==(int)$v['enabled']?'activation':'operational'):'source';}
    return 'none';
}
function saveFeed(\PDO $db,array $body): array {
    $op=feedId($body['operation_id']??null);$id=isset($body['feed_id'])?feedId($body['feed_id']):null;$rev=$id?revisionInput($body['expected_revision']??null):null;$patch=$body['settings']??null;
    if(!is_array($patch))throw new Failure('INPUT_INVALID','Innstillinger mangler.',422);
    $hash=hash('sha256',encode(['id'=>$id,'revision'=>$rev,'settings'=>$patch]));
    return executeOperation($db,$op,'development-service','feed.save',$hash,function($db)use($id,$rev,$patch){
        $cat=$id?readFeed($db,$id)['category']:category($patch['category']??null);lockFeedCategory($db,$cat);
        $old=$id?readFeed($db,$id,true):null;if($old&&((string)$old['config_revision']!==$rev||$old['archived_at']!==null))throw new Failure('FEED_CONFLICT','Leverandøren er endret eller arkivert.',409);
        $v=feedConfig($patch,$old);assertSupplierSlot($db,$v,$old);
        if(!$old){$id=uuid();query($db,'INSERT INTO ps_feeds(feed_id,name,category,provider_profile,source_url,scope_key,legacy_source_code,enabled,mode,interval_seconds) VALUES(?,?,?,?,?,?,?,?,?,?)',[$id,...array_values($v)]);}
        else{
            $kind=feedChangeKind($old,$v);
            if($kind!=='none'){
                $sameSource=$kind!=='source';query($db,'UPDATE ps_feeds SET name=?,category=?,provider_profile=?,source_url=?,scope_key=?,legacy_source_code=?,enabled=?,mode=?,interval_seconds=?,config_revision=config_revision+1'.($sameSource?'':',last_attempt_at=NULL,last_error_code=NULL').' WHERE feed_id=?',[...array_values($v),$id]);
                // The revision is an optimistic settings token. Carry only proven source-compatible data and jobs.
                // Never adopt an already stale generation with unknown source identity.
                if($sameSource&&$old['active_snapshot_id'])query($db,"UPDATE ps_feed_snapshots SET config_revision=config_revision+1 WHERE snapshot_id=? AND feed_id=? AND state='validated' AND config_revision=? AND scope_key=?",[$old['active_snapshot_id'],$id,$old['config_revision'],$old['scope_key']]);
                if($kind==='operational'){
                    query($db,"UPDATE ps_jobs SET config_revision=config_revision+1 WHERE feed_id=? AND config_revision=? AND state IN('queued','running')",[$id,$old['config_revision']]);
                    // Preserve an explicitly enabled price policy only when it was already compatible.
                    query($db,'UPDATE ps_feed_price_policies SET config_revision=config_revision+1 WHERE feed_id=? AND config_revision=?',[$id,$old['config_revision']]);
                }else cancelOldJobs($db,$id);
            }
        }
        return feedPublic(readFeed($db,$id));
    });
}
function cancelOldJobs(\PDO $db,string $id): void {query($db,"UPDATE ps_jobs SET state='cancelled',error_code='CONFIG_CHANGED',lease_token=NULL,lease_until=NULL WHERE feed_id=? AND state IN('queued','running')",[$id]);}
function archiveFeed(\PDO $db,array $body,bool $restore=false): array {
    $id=feedId($body['feed_id']??null);$op=feedId($body['operation_id']??null);$rev=revisionInput($body['expected_revision']??null);$kind=$restore?'feed.restore':'feed.archive';
    return executeOperation($db,$op,'development-service',$kind,hash('sha256',encode([$id,$rev])),function($db)use($id,$rev,$restore){$cat=readFeed($db,$id)['category'];lockFeedCategory($db,$cat);$f=readFeed($db,$id,true);if((string)$f['config_revision']!==$rev)throw new Failure('FEED_CONFLICT','Leverandøren er endret.',409);if($restore&&$f['archived_at']!==null){assertSupplierSlot($db,$f,null);query($db,'UPDATE ps_feeds SET archived_at=NULL,enabled=0,config_revision=config_revision+1 WHERE feed_id=?',[$id]);cancelOldJobs($db,$id);}elseif(!$restore&&$f['archived_at']===null){query($db,'UPDATE ps_feeds SET archived_at=UTC_TIMESTAMP(6),enabled=0,config_revision=config_revision+1 WHERE feed_id=?',[$id]);cancelOldJobs($db,$id);}return feedPublic(readFeed($db,$id));});
}
function enqueueFeedLocked(\PDO $db,array $f,string $trigger,?string $jobId=null): array {
    if(!(int)$f['enabled']||$f['archived_at']!==null)throw new Failure('FEED_DISABLED','Leverandøren er deaktivert.',409);
    if(!in_array($trigger,['manual','wset','server','upload'],true)||($trigger==='wset'&&$f['mode']!=='wset')||($trigger==='server'&&$f['mode']!=='server')||($trigger==='upload'&&$f['mode']==='server'))throw new Failure('FEED_MODE','Innhentingsmetoden stemmer ikke.',409);
    $existing=query($db,"SELECT job_id FROM ps_jobs WHERE feed_id=? AND state IN ('queued','running') AND config_revision=? ORDER BY created_at LIMIT 1 FOR UPDATE",[$f['feed_id'],$f['config_revision']])->fetchColumn();
    if($existing){if($trigger==='upload')throw new Failure('JOB_ACTIVE','En annen innhenting pågår.',409,true);return ['job_id'=>$existing,'existing'=>true];}
    $id=$jobId??uuid();query($db,"INSERT INTO ps_jobs(job_id,feed_id,job_type,state,config_revision,progress_json) VALUES(?,?,?,'queued',?,?)",[$id,$f['feed_id'],$trigger==='upload'?'feed.upload':'feed.fetch',$f['config_revision'],encode(['trigger'=>$trigger,'phase'=>'queued'])]);return ['job_id'=>$id,'existing'=>false];
}
function enqueueFeed(\PDO $db,array $body): array {
    $id=feedId($body['feed_id']??null);$rev=revisionInput($body['expected_revision']??null);$op=feedId($body['operation_id']??null);$trigger=$body['trigger']??'manual';if(!in_array($trigger,['manual','wset'],true))throw new Failure('FEED_MODE','Ugyldig trigger.',422);
    return executeOperation($db,$op,'development-service','feed.refresh',hash('sha256',encode([$id,$rev,$trigger])),function($db)use($id,$rev,$trigger){$f=readFeed($db,$id,true);if((string)$f['config_revision']!==$rev)throw new Failure('FEED_CONFLICT','Leverandøren er endret.',409);return enqueueFeedLocked($db,$f,$trigger);});
}
function readJob(\PDO $db,string $id): array {
    $j=query($db,'SELECT job_id,feed_id,job_type,state,config_revision,attempts,error_code,progress_json,created_at,heartbeat_at FROM ps_jobs WHERE job_id=?',[$id])->fetch(\PDO::FETCH_ASSOC);if(!$j)throw new Failure('JOB_NOT_FOUND','Jobben finnes ikke.',404);$j['progress']=$j['progress_json']?json_decode($j['progress_json'],true,32,JSON_THROW_ON_ERROR):null;unset($j['progress_json']);return $j;
}
function cancelJob(\PDO $db,string $id): array {
    $j=readJob($db,$id);return transaction($db,function($db)use($id,$j){readFeed($db,$j['feed_id'],true);query($db,"UPDATE ps_jobs SET state='cancelled',error_code='CANCELLED',lease_token=NULL,lease_until=NULL WHERE job_id=? AND state IN('queued','running')",[$id]);return readJob($db,$id);});
}
function stagePath(string $job): string {return privateRoot().'/feed-'.$job.'.xml';}
// One bounded raw upload from WSET/local file, authenticated before streaming. No in-memory body copy.
function uploadFeed(\PDO $db,array $get,$stream): array {
    $id=feedId($get['feed_id']??null);$rev=revisionInput($get['expected_revision']??null);$op=feedId($get['operation_id']??null);$digest=$get['sha256']??null;
    if(!is_string($digest)||!preg_match('/\A[0-9a-f]{64}\z/D',$digest))throw new Failure('UPLOAD_HASH','SHA-256 kreves.',422);
    $hash=hash('sha256',encode([$id,$rev,$digest]));$f=readFeed($db,$id);if((string)$f['config_revision']!==$rev)throw new Failure('FEED_CONFLICT','Leverandøren er endret.',409);
    $job=uuid();$path=stagePath($job);$out=fopen($path,'xb');if(!$out)throw new Failure('UPLOAD_FILE','Kan ikke opprette stagingfil.');chmod($path,0600);$keep=false;
    try{$n=stream_copy_to_stream($stream,$out,FEED_MAX_BYTES+1);if($n===false||$n<1||$n>FEED_MAX_BYTES||!fflush($out))throw new Failure('UPLOAD_SIZE','Ugyldig størrelse eller skrivefeil.',422);fclose($out);$out=null;if(!hash_equals($digest,hash_file('sha256',$path)))throw new Failure('UPLOAD_HASH','Kontrollsum stemmer ikke.',422);
        $keep=true; // if commit response is uncertain, retain file for recovery; orphan cleanup handles it
        $r=executeOperation($db,$op,'development-service','feed.upload',$hash,function($db)use($id,$rev,$job){$f=readFeed($db,$id,true);if((string)$f['config_revision']!==$rev)throw new Failure('FEED_CONFLICT','Leverandøren er endret.',409);return enqueueFeedLocked($db,$f,'upload',$job);});$keep=!$r['replayed'];return $r;
    }catch(Failure $e){$keep=false;throw $e;}finally{if(is_resource($out))fclose($out);if(!$keep&&is_file($path))unlink($path);}
}
function snapshotInfo(\PDO $db,array $f): ?array {
    if(!$f['active_snapshot_id'])return null;$s=query($db,"SELECT snapshot_id,config_revision,scope_key,content_hash,item_count,coverage,validated_at FROM ps_feed_snapshots WHERE snapshot_id=? AND feed_id=? AND state='validated'",[$f['active_snapshot_id'],$f['feed_id']])->fetch(\PDO::FETCH_ASSOC);if(!$s)throw new Failure('SNAPSHOT_INVALID','Aktiv generasjon mangler.',503);return $s;
}
function feedList(\PDO $db): array {return transaction($db,function($db){$rows=$db->query('SELECT * FROM ps_feeds ORDER BY category,name,feed_id')->fetchAll(\PDO::FETCH_ASSOC);return ['items'=>array_map(function($f)use($db){$r=feedPublic($f);$r['snapshot']=snapshotInfo($db,$f);$r['snapshot_current']=snapshotMatchesSource($f,$r['snapshot']);$r['active_job']=query($db,"SELECT job_id,state FROM ps_jobs WHERE feed_id=? AND config_revision=? AND state IN('queued','running') ORDER BY created_at LIMIT 1",[$f['feed_id'],$f['config_revision']])->fetch(\PDO::FETCH_ASSOC)?:null;$r['latest_job']=query($db,"SELECT job_id,state,config_revision,error_code,created_at FROM ps_jobs WHERE feed_id=? ORDER BY created_at DESC,job_id DESC LIMIT 1",[$f['feed_id']])->fetch(\PDO::FETCH_ASSOC)?:null;return $r;},$rows)];});}
// MariaDB SHA2/JSON text follows the connection collation, while stored hashes are ASCII.
// Compare canonical hexadecimal hashes byte-for-byte and keep the UNION digest ASCII.
function queueBasis(): string {
    return "SELECT i.external_id,i.reference,i.price,i.currency,i.restricted,i.field_hash,CAST(p.property_id AS CHAR) AS property_id,p.public_id,p.lifecycle,CAST(p.revision AS CHAR) AS property_revision,CASE WHEN i.restricted=1 THEN 'restricted' WHEN p.property_id IS NULL AND refs.reference IS NOT NULL THEN 'possible_duplicate' WHEN p.property_id IS NULL THEN 'new' WHEN p.lifecycle='sold' OR (SELECT d.decision_type FROM ps_review_decisions d WHERE d.feed_id=f.feed_id AND d.external_id=i.external_id ORDER BY d.decision_id DESC LIMIT 1) IN ('missing_dismissed','missing_returned') THEN 'returned' WHEN BINARY JSON_UNQUOTE(JSON_EXTRACT(l.decision_json,'$.accepted_field_hash'))=BINARY i.field_hash OR (CHAR_LENGTH(JSON_UNQUOTE(JSON_EXTRACT(l.decision_json,'$.accepted_comparison_hash_v1')))=64 AND BINARY JSON_UNQUOTE(JSON_EXTRACT(l.decision_json,'$.accepted_comparison_hash_v1'))=BINARY JSON_UNQUOTE(JSON_EXTRACT(i.fields_json,'$.comparison_hash_v1'))) THEN 'unchanged' WHEN NOT(p.price<=>i.price) OR NOT(p.currency<=>i.currency) THEN 'price_changed' WHEN JSON_EXTRACT(l.decision_json,'$.accepted_field_hash') IS NULL THEN 'review_required' ELSE 'changed' END AS kind,CASE WHEN p.property_id IS NULL THEN 'link_required' WHEN COALESCE(JSON_UNQUOTE(JSON_EXTRACT(l.decision_json,'$.mode')),'primary')<>'primary' THEN 'link_required' WHEN p.lifecycle IN('sold','archived') THEN 'status_conflict' WHEN NOT(p.currency<=>i.currency) THEN 'currency_conflict' WHEN i.price IS NULL THEN 'invalid_price' WHEN EXISTS(SELECT 1 FROM ps_property_overrides o WHERE o.property_id=p.property_id AND o.field_name IN('price','currency')) THEN 'protected_price' ELSE NULL END AS price_block_reason,(SELECT CASE WHEN d.decision_type='draft' AND d.basis_hash<>i.field_hash THEN 'draft_changed' WHEN d.decision_type='reject' AND JSON_UNQUOTE(JSON_EXTRACT(d.details_json,'$.dismissal_version'))='1' AND d.basis_hash<>i.field_hash AND (JSON_EXTRACT(d.details_json,'$.comparison_hash') IS NULL OR JSON_EXTRACT(i.fields_json,'$.comparison_hash_v1') IS NULL OR NOT(JSON_UNQUOTE(JSON_EXTRACT(d.details_json,'$.comparison_hash'))<=>JSON_UNQUOTE(JSON_EXTRACT(i.fields_json,'$.comparison_hash_v1')))) THEN NULL ELSE d.decision_type END FROM ps_review_decisions d WHERE d.feed_id=f.feed_id AND d.external_id=i.external_id ORDER BY d.decision_id DESC LIMIT 1) AS review_decision,COALESCE((SELECT CAST(d.decision_id AS CHAR) FROM ps_review_decisions d WHERE d.feed_id=f.feed_id AND d.external_id=i.external_id ORDER BY d.decision_id DESC LIMIT 1),'0') AS review_decision_id FROM ps_feed_items i JOIN ps_feeds f ON f.feed_id=? LEFT JOIN ps_property_source_links l ON l.feed_id=f.feed_id AND l.external_id=i.external_id LEFT JOIN ps_properties p ON p.property_id=l.property_id LEFT JOIN (SELECT reference FROM ps_properties WHERE category=? AND reference IS NOT NULL GROUP BY reference) refs ON refs.reference=i.reference WHERE i.snapshot_id=? AND i.external_id>? UNION ALL SELECT l.external_id,p.reference,p.price,p.currency,0,CONVERT(SHA2(CONCAT('missing:',mf.scope_key,':',p.property_id),256) USING ascii) COLLATE ascii_general_ci,CAST(p.property_id AS CHAR),p.public_id,p.lifecycle,CAST(p.revision AS CHAR),'missing_unconfirmed','link_required',(SELECT CASE WHEN d.decision_type='missing_dismissed' AND BINARY d.basis_hash=BINARY SHA2(CONCAT('missing:',mf.scope_key,':',p.property_id),256) THEN 'reject' ELSE NULL END FROM ps_review_decisions d WHERE d.feed_id=l.feed_id AND d.external_id=l.external_id ORDER BY d.decision_id DESC LIMIT 1),COALESCE((SELECT CAST(d.decision_id AS CHAR) FROM ps_review_decisions d WHERE d.feed_id=l.feed_id AND d.external_id=l.external_id ORDER BY d.decision_id DESC LIMIT 1),'0') FROM ps_property_source_links l JOIN ps_feeds mf ON mf.feed_id=l.feed_id JOIN ps_properties p ON p.property_id=l.property_id LEFT JOIN ps_feed_items i ON i.snapshot_id=? AND i.external_id=l.external_id WHERE l.feed_id=? AND l.external_id>? AND i.external_id IS NULL AND p.lifecycle NOT IN('sold','archived')";
}
function snapshotPage(\PDO $db,string $id,array $get,bool $queue): array {
    $limit=pageLimit($get['limit']??'50');$after=inputText($get['after']??'',191,'sidepeker',true);$pin=$get['snapshot_id']??null;if($pin!==null)feedId($pin);if($after!==''&&$pin===null)throw new Failure('SNAPSHOT_REQUIRED','Sidepeker krever snapshot-ID.',422);
    if($queue&&$after!==''&&!isset($get['register_revision']))throw new Failure('REVISION_INVALID','Køside krever registerrevisjon.',422);
    return transaction($db,function($db)use($id,$get,$queue,$limit,$after,$pin){$f=readFeed($db,$id);if(isset($get['category'])&&category($get['category'])!==$f['category'])throw new Failure('CATEGORY_INVALID','Leverandøren har annen kategori.',422);$s=snapshotInfo($db,$f);$rev=(string)query($db,'SELECT revision FROM ps_category_revisions WHERE category=?',[$f['category']])->fetchColumn();
        if($pin!==null&&$pin!==($s['snapshot_id']??null)||isset($get['register_revision'])&&$rev!==cursor($get['register_revision']))throw new Failure('PAGE_STALE','Datagrunnlaget er endret. Start på første side.',409,true);
        $fresh=snapshotUsable($f,$s);
        $base=['feed_id'=>$id,'category'=>$f['category'],'snapshot'=>$s,'register_revision'=>$rev,'status'=>$s===null?'no_validated_data':($fresh?'validated':'last_validated'),'actions_allowed'=>$queue&&$fresh,'coverage'=>$s['coverage']??null];
        if(!$s)return $base+['items'=>[],'next_cursor'=>null,'counts_known'=>false];
        if(!$queue){$rows=query($db,'SELECT external_id,reference,development_ref,price,currency,restricted,field_hash FROM ps_feed_items WHERE snapshot_id=? AND external_id>? ORDER BY external_id LIMIT '.($limit+1),[$s['snapshot_id'],$after])->fetchAll(\PDO::FETCH_ASSOC);}
        else{
            // Exact source identity only; alias and development matching remain explicit review, never auto-merge.
            $basis=queueBasis();
            $filtered=" FROM ($basis) q WHERE q.kind<>'unchanged' AND (q.review_decision IS NULL OR q.review_decision<>'reject')";
            $params=fn($cursor)=>[$id,$f['category'],$s['snapshot_id'],$cursor,$s['snapshot_id'],$id,$cursor];
            $rows=query($db,'SELECT q.*'.$filtered.' ORDER BY q.external_id COLLATE utf8mb4_bin LIMIT '.($limit+1),$params($after))->fetchAll(\PDO::FETCH_ASSOC);
            if($after===''){$totals=query($db,'SELECT q.kind,COUNT(*) AS total'.$filtered.' GROUP BY q.kind',$params(''))->fetchAll(\PDO::FETCH_ASSOC);$counts=[];foreach($totals as $t)$counts[$t['kind']]=(int)$t['total'];$base['counts']=$counts;}

        }
        $more=count($rows)>$limit;if($more)array_pop($rows);return $base+['items'=>$rows,'next_cursor'=>$more?end($rows)['external_id']:null,'counts_known'=>$fresh&&isset($base['counts'])];
    });
}

function itemDetail(\PDO $db,string $id,array $get): array {return transaction($db,function($db)use($id,$get){$f=readFeed($db,$id);$s=snapshotInfo($db,$f);$pin=feedId($get['snapshot_id']??null);$ext=inputText($get['external_id']??null,191,'bolig-ID');if(!$s||$s['snapshot_id']!==$pin)throw new Failure('PAGE_STALE','Datagrunnlaget er endret.',409,true);$r=query($db,'SELECT external_id,reference,development_ref,price,currency,restricted,field_hash,fields_json FROM ps_feed_items WHERE snapshot_id=? AND external_id=?',[$pin,$ext])->fetch(\PDO::FETCH_ASSOC);if(!$r)throw new Failure('ITEM_NOT_FOUND','Boligen finnes ikke.',404);$r['fields']=json_decode($r['fields_json'],true,128,JSON_THROW_ON_ERROR);unset($r['fields_json']);return ['snapshot_id'=>$pin,'item'=>$r];});}
