<?php
declare(strict_types=1);
namespace Wset\Property;
if(PHP_SAPI!=='cli'){http_response_code(404);exit;}
require_once __DIR__.'/worker-lib.php';require_once __DIR__.'/comparison-maintenance.php';
try{$apply=in_array('--apply',$argv,true);$c=readConfig();$db=connect($c);assertBinding($db,$c);$lock=$apply?workerLock($db):null;if($apply&&!$lock)throw new Failure('WORKER_BUSY','Worker pågår.');try{echo encode(['mode'=>$apply?'metadata_only':'read_only','categories'=>comparisonMaintenance($db,$apply)])."\nCOMPARISON_CHECK_PASSED\n";}finally{if($lock)workerUnlock($db,$lock);}}catch(\Throwable $e){safeLog('comparison',$e);fwrite(STDERR,'COMPARISON_FAILED: '.($e instanceof Failure?$e->errorCode.' '.$e->getMessage():'INTERNAL_ERROR')."\n");exit(1);}
