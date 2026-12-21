<?php
declare(strict_types=1);
// WSET recovery-only CLI probe. No schema installation, writes or credentials in output.
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
ini_set('display_errors','0'); ini_set('log_errors','1');
try {
    require_once __DIR__.'/api.php';
    $c = \Wset\Property\readConfig();
    $db = \Wset\Property\connect($c);
    $db->exec('SET SESSION TRANSACTION READ ONLY');
    \Wset\Property\verifySchema($db,$c);
    \Wset\Property\parityVerify($db);
    \Wset\Property\performanceVerify($db);
    echo json_encode(['ok'=>true,'service_version'=>\Wset\Property\VERSION,'schema_verified'=>true]);
} catch (\Throwable $e) {
    $code = $e instanceof \Wset\Property\Failure ? $e->errorCode : 'BOOT_FAILED';
    error_log('WSET recovery probe: '.$code.' '.get_class($e).' '.basename($e->getFile()).':'.$e->getLine());
    echo json_encode(['ok'=>false,'code'=>$code]);
}
