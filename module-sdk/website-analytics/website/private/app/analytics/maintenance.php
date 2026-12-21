<?php
declare(strict_types=1);
namespace Wset\Analytics;
if(PHP_SAPI!=='cli'){http_response_code(404);exit;}
require_once __DIR__.'/bootstrap.php';
try {
    $action=$argv[1]??'';
    if(!in_array($action,['check','install','prune'],true)) throw new \RuntimeException('Usage: php maintenance.php check|install|prune');
    $c=loadConfig();
    if($action==='check') {
        // Read-only preflight, does not create files or test a live MySQL connection.
        if(!in_array($c['backend'],\PDO::getAvailableDrivers(),true)) reject(503,'database_driver_missing');
        $dir=privateStorageDirectory(dirname(__DIR__,2).'/storage/analytics');
        $known=storageIdentityCheck($dir.'/storage-identity.json',storageIdentity($c));
        if($c['backend']==='sqlite'&&$known&&!safeStorageFile($dir.'/analytics.sqlite')) reject(503,'database_missing');
        echo "Preflight OK: ".$c['backend']."; connection/schema not tested.\n";
    } else {
        $db=Store::connect($c);
        if($action==='install')$db->install();else $db->prune(utcNow());
        echo "OK\n";
    }
} catch(ApiError $e){fwrite(STDERR,"Analytics maintenance failed: ".$e->getMessage()."\n");exit(1);}
catch(\Throwable $e){fwrite(STDERR,"Analytics maintenance failed; check database configuration and permissions.\n");exit(1);}
