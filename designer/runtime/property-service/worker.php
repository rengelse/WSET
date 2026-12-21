<?php
declare(strict_types=1);
namespace Wset\Property;
if(PHP_SAPI!=='cli'){http_response_code(404);exit;}
require_once __DIR__.'/worker-lib.php';require_once __DIR__.'/price-policy.php';umask(0077);ini_set('display_errors','0');
try{
    $cat=null;$only=null;$schedule=false;foreach(array_slice($argv,1) as $arg){if($arg==='--schedule')$schedule=true;elseif(str_starts_with($arg,'--category='))$cat=category(substr($arg,11));elseif(str_starts_with($arg,'--job='))$only=feedId(substr($arg,6));else throw new Failure('WORKER_ARGUMENT','Ukjent workerargument.');}
    $c=readConfig();$db=connect($c);assertBinding($db,$c);$lock=workerLock($db,$cat);if(!$lock){echo "WORKER_BUSY\n";exit(0);}
    try{
        $started=gmdate('c');if($schedule)workerScheduleMark($cat,$started);recoverWorker($db,$cat);if($schedule)expireAutomaticBadges($db,$cat);if($schedule)echo 'SCHEDULED: '.scheduleServer($db,$cat)."\n";
        $summary=runWorkerBatch(workerCandidates($db,$cat,$only),fn($id)=>claimJob($db,$id),fn($work)=>processJob($db,$work),function($work,$r)use($db){
            echo 'JOB_RESULT: '.encode(['job_id'=>$work['job_id']]+$r)."\n";
            if($r['phase']!=='completed')return;
            try{$prices=runAutomaticPrices($db,$work['feed']['feed_id'],$r['snapshot_id']);$progress=readJob($db,$work['job_id'])['progress'];$progress['automatic_price']=$prices;query($db,"UPDATE ps_jobs SET progress_json=? WHERE job_id=? AND state='completed'",[encode($progress),$work['job_id']]);echo 'AUTO_PRICE_RESULT: '.encode($prices)."\n";}catch(\Throwable $e){safeLog('price.auto',$e,$work['job_id']);$prices=['status'=>'failed','code'=>$e instanceof Failure?$e->errorCode:'INTERNAL_ERROR'];$progress=readJob($db,$work['job_id'])['progress'];$progress['automatic_price']=$prices;query($db,"UPDATE ps_jobs SET progress_json=? WHERE job_id=? AND state='completed'",[encode($progress),$work['job_id']]);echo 'AUTO_PRICE_RESULT: '.encode($prices)."\n";}
            try{$content=runAutomaticContent($db,$work['feed']['feed_id'],$r['snapshot_id']);}catch(\Throwable $e){safeLog('content.auto',$e,$work['job_id']);$content=['status'=>'failed','code'=>$e instanceof Failure?$e->errorCode:'INTERNAL_ERROR'];}
            $progress=readJob($db,$work['job_id'])['progress'];$progress['automatic_content']=$content;query($db,"UPDATE ps_jobs SET progress_json=? WHERE job_id=? AND state='completed'",[encode($progress),$work['job_id']]);echo 'AUTO_CONTENT_RESULT: '.encode($content)."\n";

        },fn()=>microtime(true));
        if($schedule)workerScheduleMark($cat,$started,true);if(!$summary['processed'])echo "NO_QUEUED_JOBS\n";echo 'WORKER_SUMMARY: '.encode($summary)."\n";
    }finally{workerUnlock($db,$lock,$cat);}exit($summary['failed']?1:0);
}catch(\Throwable $e){safeLog('worker.cli',$e);fwrite(STDERR,'WORKER_FAILED: '.($e instanceof Failure?$e->errorCode.' '.$e->getMessage():'INTERNAL_ERROR')."\n");exit(1);}
