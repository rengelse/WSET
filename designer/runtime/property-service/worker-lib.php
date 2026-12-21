<?php
declare(strict_types=1);
namespace Wset\Property;
require_once __DIR__.'/config.php';
require_once __DIR__.'/publication.php';
// Category workers share the maintenance lock; default/maintenance runs take it exclusively.
// The existing lock remains compatible with v0.4.5 and comparison maintenance.
function workerLock(\PDO $db,?string $cat=null) {
    if($cat!==null)category($cat);$p=privateRoot().'/worker.lock';if(is_link($p))throw new Failure('WORKER_LOCK','Ugyldig workerlås.');$f=fopen($p,'c+');if(!$f)throw new Failure('WORKER_LOCK','Kan ikke åpne workerlås.');chmod($p,0600);
    if(!flock($f,($cat===null?LOCK_EX:LOCK_SH)|LOCK_NB)){fclose($f);return null;}
    try{if((int)query($db,'SELECT GET_LOCK(?,0)',[workerLockName($cat)])->fetchColumn()!==1){fclose($f);return null;}return $f;}catch(\Throwable $e){fclose($f);throw $e;}
}
function workerLockName(?string $cat=null): string {return 'wset:ps:worker:'.substr(hash('sha256',readConfig()['db_name']),0,24).($cat===null?'':':'.category($cat));}
function workerUnlock(\PDO $db,$f,?string $cat=null): void {try{query($db,'SELECT RELEASE_LOCK(?)',[workerLockName($cat)]);}finally{fclose($f);}}
function scheduleServer(\PDO $db,?string $cat=null): int {
    $ids=query($db,"SELECT feed_id FROM ps_feeds WHERE enabled=1 AND archived_at IS NULL AND mode='server' AND interval_seconds IS NOT NULL AND (last_attempt_at IS NULL OR TIMESTAMPDIFF(SECOND,last_attempt_at,UTC_TIMESTAMP(6))>=interval_seconds)".($cat!==null?' AND category=?':'')." ORDER BY feed_id",$cat!==null?[$cat]:[])->fetchAll(\PDO::FETCH_COLUMN);$n=0;
    foreach($ids as $id){try{$r=transaction($db,function($db)use($id,$cat){$f=readFeed($db,$id,true);if(($cat!==null&&$f['category']!==$cat)||!$f['enabled']||$f['archived_at']!==null||$f['mode']!=='server'||!$f['interval_seconds'])return null;if($f['last_attempt_at']!==null&&(int)query($db,'SELECT TIMESTAMPDIFF(SECOND,?,UTC_TIMESTAMP(6))',[$f['last_attempt_at']])->fetchColumn()<(int)$f['interval_seconds'])return null;return enqueueFeedLocked($db,$f,'server');});if($r&&!$r['existing'])$n++;}catch(\Throwable $e){safeLog('worker.schedule',$e,$id);}}return $n;
}
function recoverableFetch(array $f,array $j): bool {
    return $j['job_type']==='feed.fetch'&&(int)$j['attempts']<3&&(int)$f['enabled']===1&&$f['archived_at']===null&&(string)$f['config_revision']===(string)$j['config_revision'];
}
function recoverWorker(\PDO $db,?string $cat=null): void {
    // Only recover jobs owned by this lock. Never touch another live category worker.
    $rows=query($db,"SELECT j.job_id,j.feed_id FROM ps_jobs j JOIN ps_feeds f ON f.feed_id=j.feed_id WHERE j.state='running' AND j.job_type IN('feed.fetch','feed.upload')".($cat!==null?' AND f.category=?':''),$cat!==null?[$cat]:[])->fetchAll(\PDO::FETCH_ASSOC);
    foreach($rows as $r)transaction($db,function($db)use($r){$f=readFeed($db,$r['feed_id'],true);$j=query($db,'SELECT state,config_revision,job_type,attempts FROM ps_jobs WHERE job_id=? FOR UPDATE',[$r['job_id']])->fetch(\PDO::FETCH_ASSOC);if(!$j||$j['state']!=='running')return;
        // An interrupted fetch can be downloaded again. Uploads cannot be recreated automatically.
        if(recoverableFetch($f,$j)){$path=stagePath($r['job_id']);if(!is_link($path)&&(!file_exists($path)||(is_file($path)&&unlink($path)))){query($db,"UPDATE ps_jobs SET state='queued',error_code=NULL,lease_token=NULL,lease_until=NULL,progress_json=? WHERE job_id=?",[encode(['phase'=>'queued','recovery'=>'WORKER_INTERRUPTED']),$r['job_id']]);return;}}
        query($db,"UPDATE ps_jobs SET state='failed',error_code='WORKER_INTERRUPTED',lease_token=NULL,lease_until=NULL,progress_json=? WHERE job_id=?",[encode(['phase'=>'failed','reason'=>'WORKER_INTERRUPTED']),$r['job_id']]);if((string)$f['config_revision']===(string)$j['config_revision'])query($db,"UPDATE ps_feeds SET last_error_code='WORKER_INTERRUPTED' WHERE feed_id=?",[$r['feed_id']]);});
    $staging=query($db,"SELECT s.snapshot_id FROM ps_feed_snapshots s JOIN ps_feeds f ON f.feed_id=s.feed_id WHERE s.state IN('staging','failed')".($cat!==null?' AND f.category=?':''),$cat!==null?[$cat]:[])->fetchAll(\PDO::FETCH_COLUMN);
    foreach($staging as $s){query($db,"UPDATE ps_feed_snapshots SET state='failed' WHERE snapshot_id=? AND state='staging'",[$s]);do{$n=query($db,'DELETE FROM ps_feed_items WHERE snapshot_id=? LIMIT 500',[$s])->rowCount();}while($n===500);}
    foreach(glob(privateRoot().'/feed-*.xml')?:[] as $path){if(is_link($path)||!preg_match('/^feed-([0-9a-f-]{36})\.xml$/D',basename($path),$m)||!validUuid($m[1]))continue;$j=query($db,'SELECT j.state,f.category FROM ps_jobs j JOIN ps_feeds f ON f.feed_id=j.feed_id WHERE j.job_id=?',[$m[1]])->fetch(\PDO::FETCH_ASSOC);if($cat!==null&&(!$j||$j['category']!==$cat))continue;if(($j&&in_array($j['state'],['failed','cancelled','completed'],true))||(!$j&&filemtime($path)<time()-3600))unlink($path);}
}
// Snapshot only job IDs, not feed data. At most one job per supplier per run;
// a failed supplier cannot continually jump ahead of another queued supplier.
function workerCandidates(\PDO $db,?string $cat=null,?string $only=null): array {
    $args=[];$sql="SELECT j.job_id,j.feed_id FROM ps_jobs j JOIN ps_feeds f ON f.feed_id=j.feed_id WHERE j.state='queued' AND j.job_type IN('feed.fetch','feed.upload')";
    if($cat!==null){$sql.=' AND f.category=?';$args[]=$cat;}if($only!==null){$sql.=' AND j.job_id=?';$args[]=$only;}
    return query($db,$sql.' ORDER BY j.created_at,j.job_id LIMIT 100',$args)->fetchAll(\PDO::FETCH_ASSOC);
}
function runWorkerBatch(array $candidates,callable $claim,callable $process,callable $emit,callable $clock,int $maxJobs=8,float $budget=60): array {
    $start=$clock();$seen=[];$done=0;$failed=0;$attempted=0;
    foreach($candidates as $candidate){if($attempted>=$maxJobs||($attempted>0&&$clock()-$start>=$budget))break;$id=$candidate['feed_id'];if(isset($seen[$id]))continue;$seen[$id]=true;$attempted++;$work=$claim($candidate['job_id']);if(!$work)continue;$result=$process($work);$done++;if($result['phase']!=='completed')$failed++;$emit($work,$result);}
    return ['attempted'=>$attempted,'processed'=>$done,'failed'=>$failed];
}
function claimJob(\PDO $db,?string $only=null): ?array {
    $r=query($db,"SELECT job_id,feed_id FROM ps_jobs WHERE state='queued' AND job_type IN('feed.fetch','feed.upload')".($only?' AND job_id=?':'')." ORDER BY created_at,job_id LIMIT 1",$only?[$only]:[])->fetch(\PDO::FETCH_ASSOC);if(!$r)return null;
    return transaction($db,function($db)use($r){$f=readFeed($db,$r['feed_id'],true);$j=query($db,'SELECT * FROM ps_jobs WHERE job_id=? FOR UPDATE',[$r['job_id']])->fetch(\PDO::FETCH_ASSOC);if(!$j||$j['state']!=='queued')return null;
        if(!$f['enabled']||$f['archived_at']!==null||(string)$f['config_revision']!==(string)$j['config_revision']){query($db,"UPDATE ps_jobs SET state='cancelled',error_code='CONFIG_CHANGED' WHERE job_id=?",[$j['job_id']]);return null;}
        $token=bin2hex(random_bytes(32));query($db,"UPDATE ps_jobs SET state='running',attempts=attempts+1,lease_token=?,lease_until=DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 15 MINUTE),heartbeat_at=UTC_TIMESTAMP(6),progress_json=? WHERE job_id=?",[$token,encode(['phase'=>'acquiring','processed'=>0]),$j['job_id']]);query($db,'UPDATE ps_feeds SET last_attempt_at=UTC_TIMESTAMP(6) WHERE feed_id=?',[$f['feed_id']]);return ['feed'=>$f,'job_id'=>$j['job_id'],'job_type'=>$j['job_type'],'token'=>$token];});
}
function assertJob(\PDO $db,array $work,bool $lock=false): array {
    $f=readFeed($db,$work['feed']['feed_id'],$lock);$j=query($db,'SELECT state,config_revision,lease_token,lease_until>UTC_TIMESTAMP(6) AS lease_valid FROM ps_jobs WHERE job_id=?'.($lock?' FOR UPDATE':''),[$work['job_id']])->fetch(\PDO::FETCH_ASSOC);
    if(!$j||$j['state']!=='running'||!hash_equals($work['token'],(string)$j['lease_token'])||!(int)$j['lease_valid']||!$f['enabled']||$f['archived_at']!==null||!sameFeedSource($f,$work['feed'])||($lock&&(string)$f['config_revision']!==(string)$j['config_revision']))throw new Failure('JOB_FENCED','Innhentingen er avbrutt eller leverandøren endret.',409);return $f;
}
function heartbeat(\PDO $db,array $work,int $count): void {
    $n=query($db,"UPDATE ps_jobs SET heartbeat_at=UTC_TIMESTAMP(6),lease_until=DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 15 MINUTE),progress_json=? WHERE job_id=? AND state='running' AND lease_token=? AND lease_until>UTC_TIMESTAMP(6)",[encode(['phase'=>'parsing','processed'=>$count]),$work['job_id'],$work['token']])->rowCount();if($n!==1)throw new Failure('JOB_FENCED','Jobben har mistet sin lease.',409);
}
function pruneSnapshots(\PDO $db,string $feedId): void {
    // Retain active + most recent preceding validated generation; preserve every reviewed snapshot.
    $f=readFeed($db,$feedId);$ids=query($db,"SELECT snapshot_id FROM ps_feed_snapshots WHERE feed_id=? AND state='validated' AND snapshot_id<>? ORDER BY validated_at DESC,snapshot_id DESC",[$feedId,$f['active_snapshot_id']??''])->fetchAll(\PDO::FETCH_COLUMN);array_shift($ids);
    foreach($ids as $id){if((int)query($db,'SELECT COUNT(*) FROM ps_review_decisions WHERE snapshot_id=?',[$id])->fetchColumn()!==0)continue;
        // R2 review writes are not exposed. Future R3 must share this retention contract.
        transaction($db,function($db)use($feedId,$id){$f=readFeed($db,$feedId,true);if($f['active_snapshot_id']===$id||(int)query($db,'SELECT COUNT(*) FROM ps_review_decisions WHERE snapshot_id=?',[$id])->fetchColumn())return;query($db,"UPDATE ps_feed_snapshots SET state='failed' WHERE snapshot_id=?",[$id]);});
        do{$n=query($db,'DELETE FROM ps_feed_items WHERE snapshot_id=? LIMIT 500',[$id])->rowCount();}while($n===500);
        query($db,"DELETE FROM ps_feed_snapshots WHERE snapshot_id=? AND state='failed'",[$id]);
    }
}
function processJob(\PDO $db,array $work): array {
    $start=microtime(true);$f=$work['feed'];$job=$work['job_id'];$path=stagePath($job);$snapshot=null;$count=0;$committed=false;
    try{
        assertJob($db,$work);if($work['job_type']==='feed.fetch'){if(file_exists($path))throw new Failure('STAGING_FILE','Uventet stagingfil.');downloadFeed($f['source_url'],$path);}elseif(!is_file($path)||is_link($path))throw new Failure('UPLOAD_MISSING','Opplastet XML mangler.',422);
        assertJob($db,$work);$digest=hash_file('sha256',$path);if($digest===false)throw new Failure('STAGING_FILE','Kan ikke lese stagingfil.');
        [$f,$old]=transaction($db,function($db)use($work){$current=assertJob($db,$work,true);return [$current,snapshotInfo($db,$current)];});
        if($old&&hash_equals($old['content_hash'],$digest)&&(string)$old['config_revision']===(string)$f['config_revision']&&$old['scope_key']===$f['scope_key']){
            $result=transaction($db,function($db)use($work,$job,$f,$old){assertJob($db,$work,true);$result=['phase'=>'completed','snapshot_id'=>$old['snapshot_id'],'item_count'=>(int)$old['item_count'],'coverage'=>$old['coverage'],'unchanged'=>true];query($db,'UPDATE ps_feeds SET last_success_at=UTC_TIMESTAMP(6),last_error_code=NULL WHERE feed_id=?',[$f['feed_id']]);query($db,"UPDATE ps_jobs SET state='completed',lease_token=NULL,lease_until=NULL,progress_json=?,heartbeat_at=UTC_TIMESTAMP(6) WHERE job_id=?",[encode($result),$job]);return $result;});$committed=true;return $result+['resources'=>resourceInfo($start)];
        }
        $snapshot=uuid();query($db,"INSERT INTO ps_feed_snapshots(snapshot_id,feed_id,config_revision,scope_key,content_hash,state) VALUES(?,?,?,?,?,'staging')",[$snapshot,$f['feed_id'],$f['config_revision'],$f['scope_key'],$digest]);
        $stmt=$db->prepare('INSERT INTO ps_feed_items(snapshot_id,external_id,reference,development_ref,price,currency,restricted,field_hash,fields_json) VALUES(?,?,?,?,?,?,?,?,?)');$db->beginTransaction();
        try{$parsed=parseFeed($path,$f['provider_profile'],$f['category'],function($item)use($db,$stmt,$snapshot,&$count,$work){try{$stmt->execute([$snapshot,$item['external_id'],$item['reference'],$item['development_ref'],$item['price'],$item['currency'],$item['restricted'],$item['field_hash'],encode($item['fields'])]);}catch(\PDOException $e){if((int)($e->errorInfo[1]??0)===1062)throw new Failure('XML_DUPLICATE','Duplikat av bolig-ID i feed.',422);throw $e;}$count++;if($count%50===0){$db->commit();assertJob($db,$work);heartbeat($db,$work,$count);$db->beginTransaction();}});$db->commit();}catch(\Throwable $e){if($db->inTransaction())$db->rollBack();throw $e;}
        // Preserve the previous continuity safeguard for sharp drops in the SAME scope/config.
        if($old&&$old['scope_key']===$f['scope_key']&&(string)$old['config_revision']===(string)$f['config_revision']&&(int)$old['item_count']>=10&&$count<(int)ceil((int)$old['item_count']/2))throw new Failure('FEED_SHARP_DROP','Feed har under halvparten av forrige gyldige antall. Tidligere data beholdes.',422);
        $result=transaction($db,function($db)use($work,$snapshot,$count,$parsed,$job,$f,$old){lockCategory($db,$f['category']);$current=assertJob($db,$work,true);query($db,"UPDATE ps_feed_snapshots SET state='validated',config_revision=?,item_count=?,coverage=?,validated_at=UTC_TIMESTAMP(6) WHERE snapshot_id=? AND state='staging'",[$current['config_revision'],$count,$parsed['coverage'],$snapshot]);if($old&&$old['scope_key']===$current['scope_key']&&(string)$old['config_revision']===(string)$current['config_revision']){
            query($db,"INSERT INTO ps_review_decisions(feed_id,external_id,snapshot_id,decision_type,basis_hash,actor,details_json)
                SELECT l.feed_id,l.external_id,?,'missing_returned',i.field_hash,'feed-worker','{}' FROM ps_property_source_links l
                JOIN ps_feed_items i ON i.snapshot_id=? AND i.external_id=l.external_id
                LEFT JOIN ps_feed_items prev ON prev.snapshot_id=? AND prev.external_id=l.external_id
                WHERE l.feed_id=? AND prev.external_id IS NULL",[$snapshot,$snapshot,$old['snapshot_id'],$f['feed_id']]);
        }query($db,'UPDATE ps_feeds SET active_snapshot_id=?,last_success_at=UTC_TIMESTAMP(6),last_error_code=NULL WHERE feed_id=?',[$snapshot,$f['feed_id']]);$result=['phase'=>'completed','snapshot_id'=>$snapshot,'item_count'=>$count,'coverage'=>$parsed['coverage'],'format'=>$parsed['format'],'unchanged'=>false];query($db,"UPDATE ps_jobs SET state='completed',lease_token=NULL,lease_until=NULL,heartbeat_at=UTC_TIMESTAMP(6),progress_json=? WHERE job_id=?",[encode($result),$job]);return $result;});$committed=true;
        try{pruneSnapshots($db,$f['feed_id']);}catch(\Throwable $e){safeLog('snapshot.retention',$e,$job);}return $result+['resources'=>resourceInfo($start)];
    }catch(\Throwable $e){if($db->inTransaction())$db->rollBack();$code=$e instanceof Failure?$e->errorCode:'FEED_INTERNAL';safeLog('feed.worker',$e,$job);
        if(!$committed){transaction($db,function($db)use($job,$f,$work,$snapshot,$code,$count){$current=readFeed($db,$f['feed_id'],true);$n=query($db,"UPDATE ps_jobs SET state='failed',error_code=?,lease_token=NULL,lease_until=NULL,progress_json=? WHERE job_id=? AND state='running' AND lease_token=?",[$code,encode(['phase'=>'failed','processed'=>$count]),$job,$work['token']])->rowCount();if($n&&sameFeedSource($current,$f))query($db,'UPDATE ps_feeds SET last_error_code=? WHERE feed_id=?',[$code,$f['feed_id']]);if($snapshot)query($db,"UPDATE ps_feed_snapshots SET state='failed' WHERE snapshot_id=? AND state='staging'",[$snapshot]);});if($snapshot&&(string)query($db,'SELECT state FROM ps_feed_snapshots WHERE snapshot_id=?',[$snapshot])->fetchColumn()==='failed'){do{$n=query($db,'DELETE FROM ps_feed_items WHERE snapshot_id=? LIMIT 500',[$snapshot])->rowCount();}while($n===500);}}
        return ['phase'=>'failed','error_code'=>$code,'processed'=>$count,'resources'=>resourceInfo($start)];
    }finally{if(is_file($path)&&!is_link($path))unlink($path);}
}
