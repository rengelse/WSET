<?php
declare(strict_types=1);
namespace Wset\Analytics;
require_once __DIR__.'/core.php';

// The only writable location is the private account storage directory, never a URL or client path.
function privateStorageDirectory(string $directory): string {
    $resolved=realpath($directory);
    if($resolved===false||!is_dir($resolved)||!is_writable($resolved)||is_link($directory)) reject(503,'storage_unavailable');
    // Reject symlinked storage parents as well. The account root itself may be host-managed.
    if(is_link(dirname($directory))) reject(503,'storage_unavailable');
    $web=realpath((string)($_SERVER['DOCUMENT_ROOT']??''));
    if(PHP_SAPI!=='cli'&&$web!==false&&($resolved===$web||str_starts_with($resolved,$web.DIRECTORY_SEPARATOR))) reject(503,'storage_not_private');
    return $resolved;
}
function safeStorageFile(string $path): bool {
    clearstatcache(true,$path);
    if(is_link($path)||(file_exists($path)&&!is_file($path))) reject(503,'storage_unsafe');
    return is_file($path);
}
function storageIdentity(array $c): array {
    return ['schema'=>1,'siteId'=>$c['siteId'],'backend'=>$c['backend'],'database'=>$c['backend']==='sqlite'?'analytics.sqlite':hash('sha256',$c['dsn'])];
}
function storageIdentityCheck(string $path,array $identity): bool {
    if(!safeStorageFile($path)) return false;
    $json=file_get_contents($path,false,null,0,4097);
    if($json===false||strlen($json)>4096) reject(503,'storage_identity_invalid');
    try {$stored=json_decode($json,true,8,JSON_THROW_ON_ERROR);} catch(\JsonException){reject(503,'storage_identity_invalid');}
    if($stored!==$identity) reject(503,'storage_migration_required');
    return true;
}
function installSchema(\PDO $db,string $backend): void {
    $sql=file_get_contents(__DIR__.($backend==='sqlite'?'/schema.sqlite.sql':'/schema.sql'));
    if($sql===false) reject(503,'schema_unavailable');
    if($backend==='sqlite') {
        $version=(int)$db->query('PRAGMA user_version')->fetchColumn();
        if($version===1) {
            // Additive table: legacy v1 readers can still read the unchanged traffic table.
            foreach(['wset_analytics_estate_daily','wset_analytics_assistant_daily','wset_analytics_conversion_daily'] as $table){
                if((int)$db->query("SELECT count(*) FROM sqlite_master WHERE type='table' AND name='".$table."'")->fetchColumn()===0){
                    foreach(explode(';',$sql) as $statement)if(str_contains($statement,'CREATE TABLE IF NOT EXISTS '.$table.' ('))$db->exec($statement);
                }
            }
            return;
        }
        if($version!==0) reject(503,'schema_version_unsupported');
        if((int)$db->query("SELECT count(*) FROM sqlite_master WHERE name NOT LIKE 'sqlite_%'")->fetchColumn()!==0) reject(503,'schema_version_unsupported');
        $db->beginTransaction();
        try {
            foreach(explode(';',$sql) as $statement) if(trim($statement)!=='') $db->exec($statement);
            $db->exec('PRAGMA user_version=1');$db->commit();
        } catch(\Throwable $e){if($db->inTransaction())$db->rollBack();throw $e;}
    } else {
        foreach(explode(';',$sql) as $statement) if(trim($statement)!=='') $db->exec($statement);
    }
}
function connectStorage(array $cfg,string $directory): \PDO {
    $cfg=normalizeStorageConfig($cfg);$backend=$cfg['backend'];
    if(!in_array($backend,\PDO::getAvailableDrivers(),true)) reject(503,'database_driver_missing');
    $directory=privateStorageDirectory($directory);$marker=$directory.'/storage-identity.json';$lockPath=$directory.'/.storage-init.lock';
    $identity=storageIdentity($cfg);$options=[\PDO::ATTR_ERRMODE=>\PDO::ERRMODE_EXCEPTION,\PDO::ATTR_DEFAULT_FETCH_MODE=>\PDO::FETCH_ASSOC];
    $oldMask=umask(0077);$lock=null;$tmp=null;
    try {
        safeStorageFile($lockPath);$lock=fopen($lockPath,'c+b');
        if($lock===false||!flock($lock,LOCK_EX)) reject(503,'storage_unavailable');
        $known=storageIdentityCheck($marker,$identity);
        if($backend==='sqlite') {
            $file=$directory.'/analytics.sqlite';$exists=safeStorageFile($file);
            foreach(['-journal','-wal','-shm'] as $suffix) safeStorageFile($file.$suffix);
            if($known&&!$exists) reject(503,'database_missing');
            $db=new \PDO('sqlite:'.$file,null,null,$options);
            if(version_compare((string)$db->query('SELECT sqlite_version()')->fetchColumn(),'3.24.0','<')) reject(503,'sqlite_version_unsupported');
            $db->exec('PRAGMA busy_timeout=5000');
            // Rollback journal avoids assuming the host supports WAL/shared-memory locking.
            $db->exec('PRAGMA synchronous=FULL');
            if($known&&(int)$db->query('PRAGMA user_version')->fetchColumn()!==1) reject(503,'schema_version_unsupported');
            installSchema($db,'sqlite');
        } else {
            $options[\PDO::ATTR_EMULATE_PREPARES]=false;
            $db=new \PDO($cfg['dsn'],$cfg['dbUser']??'', $cfg['dbPassword']??'', $options);
        }
        if(!$known) {
            $tmp=$directory.'/.storage-identity-'.bin2hex(random_bytes(12)).'.tmp';
            $json=json_encode($identity,JSON_THROW_ON_ERROR);
            if(file_put_contents($tmp,$json,LOCK_EX)!==strlen($json)||!rename($tmp,$marker)) reject(503,'storage_unavailable');
            $tmp=null;
        }
        return $db;
    } finally {
        if($tmp!==null&&is_file($tmp)) unlink($tmp);
        if(is_resource($lock)){flock($lock,LOCK_UN);fclose($lock);}
        umask($oldMask);
    }
}
