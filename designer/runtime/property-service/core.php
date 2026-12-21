<?php
declare(strict_types=1);
namespace Wset\Property;
const VERSION = '0.4.20';
// PHP 8.5 deprecates the PDO alias. Do not evaluate it on newer PHP.
function mysqlBufferedQueryAttribute(): int {
    $modern='Pdo\\Mysql::ATTR_USE_BUFFERED_QUERY';
    if(defined($modern))return (int)constant($modern);
    return \PDO::MYSQL_ATTR_USE_BUFFERED_QUERY;
}
const SCHEMA_VERSION = 1;
const TABLES = ['ps_meta','ps_category_revisions','ps_feeds','ps_feed_snapshots','ps_feed_items','ps_properties','ps_property_source_links','ps_property_overrides','ps_property_media','ps_development_links','ps_review_decisions','ps_jobs','ps_operations'];
final class Failure extends \RuntimeException {
    public function __construct(public readonly string $errorCode, string $message, public readonly int $httpStatus=500, public readonly bool $retryable=false) { parent::__construct($message); }
}
function uuid(): string {
    $b=random_bytes(16); $b[6]=chr((ord($b[6])&15)|64); $b[8]=chr((ord($b[8])&63)|128);
    return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($b),4));
}
function validUuid(mixed $id): bool {return is_string($id) && preg_match('/\A[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\z/D',$id)===1;}
function encode(mixed $x): string {return json_encode($x,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES);}
function schemaHash(): string {return hash_file('sha256',__DIR__.'/schema.sql') ?: throw new Failure('SCHEMA_FILE','Schemafil mangler.');}
function validateDbConfig(array $c): void {
    if (!is_string($c['db_name']??null)||!preg_match('/\A[a-zA-Z0-9_.-]{1,64}\z/D',$c['db_name'])||!is_string($c['db_host']??null)||!preg_match('/\A[a-zA-Z0-9][a-zA-Z0-9.-]{0,252}\z/D',$c['db_host'])||str_contains($c['db_host'],'..')||!is_int($c['db_port']??null)||$c['db_port']<1||$c['db_port']>65535||!is_string($c['db_user']??null)||!preg_match('/\A[a-zA-Z0-9_.-]{1,106}\z/D',$c['db_user']))throw new Failure('DATABASE_SCOPE','Ugyldig databasekonfigurasjon.');
}
function connect(array $c): \PDO {
    validateDbConfig($c);
    if (!extension_loaded('pdo_mysql')) throw new Failure('PDO_MYSQL_MISSING','PHP mangler pdo_mysql.',503);
    try {
        $db=new \PDO('mysql:host='.$c['db_host'].';port='.$c['db_port'].';dbname='.$c['db_name'].';charset=utf8mb4',$c['db_user'],$c['db_password'],[\PDO::ATTR_ERRMODE=>\PDO::ERRMODE_EXCEPTION,\PDO::ATTR_EMULATE_PREPARES=>false,\PDO::ATTR_TIMEOUT=>5,\PDO::ATTR_PERSISTENT=>false]);
        $db->exec("SET SESSION time_zone = '+00:00'");
        $db->exec('SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ');
        $db->exec('SET SESSION innodb_lock_wait_timeout = 5');
        $db->exec("SET SESSION sql_mode = 'STRICT_TRANS_TABLES,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION'");
        if (stripos((string)$db->query('SELECT VERSION()')->fetchColumn(),'MariaDB')===false) throw new Failure('DATABASE_ENGINE','R1 krever MariaDB.',503);
        if ($db->query('SELECT DATABASE()')->fetchColumn()!==$c['db_name']) throw new Failure('DATABASE_SCOPE','Feil database.');
        return $db;
    } catch (\PDOException $e) {safeLog('database.connect',$e); throw new Failure('DATABASE_UNAVAILABLE','Databasetilkoblingen feilet. Kontroller bruker, passord og databasevert.',503,true);}
}
function safeLog(string $phase, \Throwable $e, ?string $requestId=null): void {
    // Raw DB error messages can contain secret input. Log only class/code/location.
    error_log('WSET Property Service '.encode(['phase'=>$phase,'request_id'=>$requestId,'class'=>get_class($e),'code'=>$e instanceof Failure?$e->errorCode:(string)$e->getCode(),'file'=>basename($e->getFile()),'line'=>$e->getLine(),'sqlstate'=>$e instanceof \PDOException?($e->errorInfo[0]??null):null,'db_error_number'=>$e instanceof \PDOException?($e->errorInfo[1]??null):null]));
}
function query(\PDO $db,string $sql,array $params=[]): \PDOStatement {$s=$db->prepare($sql); $s->execute($params); return $s;}
function tableNames(\PDO $db): array {return $db->query('SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() ORDER BY TABLE_NAME')->fetchAll(\PDO::FETCH_COLUMN);}
function meta(\PDO $db): array|false {return $db->query('SELECT project_id,schema_version,schema_hash,install_state FROM ps_meta WHERE id=1')->fetch(\PDO::FETCH_ASSOC);}
function assertBinding(\PDO $db,array $c,bool $ready=true): array {
    $m=meta($db);
    if (!$m || !hash_equals($c['project_id'],$m['project_id']) || (int)$m['schema_version']!==SCHEMA_VERSION || !hash_equals(schemaHash(),$m['schema_hash'])) throw new Failure('SCHEMA_BINDING','Databasebinding eller schemaversjon stemmer ikke.',503);
    if ($ready && $m['install_state']!=='ready') throw new Failure('INSTALL_INCOMPLETE','Databaseinstallasjonen er ikke ferdig.',503);
    return $m;
}
function schemaStatements(): array {return array_values(array_filter(array_map('trim',explode(';',preg_replace('/^--.*$/m','',file_get_contents(__DIR__.'/schema.sql')))),fn($s)=>$s!==''));}
function installSchema(\PDO $db,array $c): void {
    $lock='wset:ps:r1:'.substr(hash('sha256',$c['db_name']),0,24);
    if ((int)query($db,'SELECT GET_LOCK(?, 5)',[$lock])->fetchColumn()!==1) throw new Failure('INSTALL_LOCK','En annen installasjon pågår.',503,true);
    try {
        $tables=tableNames($db); $unexpected=array_diff($tables,array_merge(TABLES,['ps_developments','ps_media_assets','ps_feed_price_policies','ps_project_media_assets']));
        if ($unexpected) throw new Failure('DATABASE_NOT_EMPTY','Databasen inneholder andre tabeller. Ingen endringer utført.');
        $sql=schemaStatements();
        if (!$tables) {
            $db->exec($sql[0]);
            query($db,"INSERT INTO ps_meta(id,project_id,schema_version,schema_hash,install_state) VALUES(1,?,?,?,'installing')",[$c['project_id'],SCHEMA_VERSION,schemaHash()]);
        } elseif (!in_array('ps_meta',$tables,true)) {throw new Failure('INSTALL_UNBOUND','Databasen inneholder uidentifiserte Property Service-tabeller.');}
        else {assertBinding($db,$c,false);}
        if (meta($db)['install_state']==='ready') {verifySchema($db,$c); return;}
        foreach (array_slice($sql,1) as $statement) $db->exec($statement);
        // Add active-snapshot composite FK after both tables exist (DDL is not transactional).
        if (!(int)query($db,"SELECT COUNT(*) FROM information_schema.REFERENTIAL_CONSTRAINTS WHERE CONSTRAINT_SCHEMA=DATABASE() AND TABLE_NAME='ps_feeds' AND CONSTRAINT_NAME='fk_feed_active_snapshot'")->fetchColumn()) {
            $db->exec('ALTER TABLE ps_feeds ADD CONSTRAINT fk_feed_active_snapshot FOREIGN KEY(feed_id,active_snapshot_id) REFERENCES ps_feed_snapshots(feed_id,snapshot_id)');
        }
        $db->beginTransaction();
        try {
            $db->exec("INSERT INTO ps_category_revisions(category,revision) VALUES('New',0),('Existing',0) ON DUPLICATE KEY UPDATE category=VALUES(category)");
            verifySchema($db,$c,false);
            $db->exec("UPDATE ps_meta SET install_state='ready' WHERE id=1"); $db->commit();
        } catch (\Throwable $e) {if($db->inTransaction())$db->rollBack();throw $e;}
    } finally {query($db,'SELECT RELEASE_LOCK(?)',[$lock]);}
}
function verifySchema(\PDO $db,array $c,bool $ready=true): array {
    $m=assertBinding($db,$c,$ready); $tables=tableNames($db);
    if (array_diff(TABLES,$tables) || array_diff($tables,array_merge(TABLES,['ps_developments','ps_media_assets','ps_feed_price_policies','ps_project_media_assets']))) throw new Failure('SCHEMA_TABLES','Databasetabellene stemmer ikke med R1.',503);
    if (!(int)query($db,"SELECT COUNT(*) FROM information_schema.REFERENTIAL_CONSTRAINTS WHERE CONSTRAINT_SCHEMA=DATABASE() AND TABLE_NAME='ps_feeds' AND CONSTRAINT_NAME='fk_feed_active_snapshot'")->fetchColumn()) throw new Failure('SCHEMA_FK','Aktiv snapshot-relasjon mangler.',503);
    $engines=$db->query("SELECT ENGINE FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE()")->fetchAll(\PDO::FETCH_COLUMN);
    foreach($engines as $engine) if(strtolower((string)$engine)!=='innodb')throw new Failure('SCHEMA_ENGINE','Alle tabeller må bruke InnoDB.',503);
    $cats=$db->query('SELECT category,revision FROM ps_category_revisions ORDER BY category')->fetchAll(\PDO::FETCH_ASSOC);
    if(array_column($cats,'category')!==['New','Existing'])throw new Failure('SCHEMA_CATEGORIES','New/Existing mangler.',503);
    return ['schema_version'=>SCHEMA_VERSION,'project_id'=>$m['project_id'],'tables'=>count(TABLES),'physical_tables'=>count($tables),'categories'=>$cats,'engine'=>'InnoDB'];
}
function transaction(\PDO $db,callable $fn): mixed {
    if($db->inTransaction())throw new Failure('NESTED_TRANSACTION','Nøstet transaksjon er ikke tillatt.');
    $db->beginTransaction();try{$r=$fn($db);$db->commit();return $r;}catch(\Throwable $e){if($db->inTransaction())$db->rollBack();throw $e;}
}
// R1 primitive. Only trusted server-side callers; no mutation route is exposed yet.
// Reserve operation ID inside the same transaction as its effects and receipt.
function executeOperation(\PDO $db,string $id,string $actor,string $kind,string $hash,callable $effect): array {
    if(!validUuid($id)||!preg_match('/\A[0-9a-f]{64}\z/D',$hash)||$actor===''||$kind==='')throw new Failure('OPERATION_INPUT','Ugyldig operasjon.',422);
    return transaction($db,function($db)use($id,$actor,$kind,$hash,$effect){
        try {query($db,"INSERT INTO ps_operations(operation_id,request_hash,actor,operation_type,status) VALUES(?,?,?,?,'pending')",[$id,$hash,$actor,$kind]);}
        catch(\PDOException $e){
            if((int)($e->errorInfo[1]??0)!==1062)throw $e;
            $r=query($db,'SELECT request_hash,actor,operation_type,status,result_json FROM ps_operations WHERE operation_id=? FOR UPDATE',[$id])->fetch(\PDO::FETCH_ASSOC);
            if(!$r||!hash_equals($r['request_hash'],$hash)||$r['actor']!==$actor||$r['operation_type']!==$kind)throw new Failure('OPERATION_CONFLICT','Operasjons-ID er allerede brukt med annet grunnlag.',409);
            if($r['status']!=='committed')throw new Failure('OPERATION_PENDING','Operasjon er ikke ferdig.',409,true);
            return ['replayed'=>true,'result'=>json_decode($r['result_json'],true,512,JSON_THROW_ON_ERROR)];
        }
        $result=$effect($db); if(!is_array($result))throw new Failure('OPERATION_RESULT','Ugyldig operasjonsresultat.');
        query($db,"UPDATE ps_operations SET status='committed',result_json=?,committed_at=UTC_TIMESTAMP(6) WHERE operation_id=?",[encode($result),$id]);
        return ['replayed'=>false,'result'=>$result];
    });
}
function category(mixed $v): string {if(!is_string($v)||!in_array($v,['New','Existing'],true))throw new Failure('CATEGORY_INVALID','Kategori må være New eller Existing (Used).',422);return $v;}
function pageLimit(mixed $v): int {if(!is_string($v)||!preg_match('/\A[0-9]{1,3}\z/D',$v)||(int)$v<1||(int)$v>200)throw new Failure('LIMIT_INVALID','Sidestørrelse må være 1–200.',422);return (int)$v;}
function cursor(mixed $v): string {if(!is_string($v)||!preg_match('/\A(?:0|[1-9][0-9]{0,19})\z/D',$v)||strlen($v)===20&&strcmp($v,'18446744073709551615')>0)throw new Failure('CURSOR_INVALID','Ugyldig sidepeker.',422);return $v;}
function readProperties(\PDO $db,string $cat,string $after,int $limit,?string $expected=null): array {
    // Per page only; no total cap. Metadata columns intentionally explicit.
    return transaction($db,function($db)use($cat,$after,$limit,$expected){
        $rev=query($db,'SELECT revision FROM ps_category_revisions WHERE category=?',[$cat])->fetchColumn();if($expected!==null&&(string)$rev!==$expected)throw new Failure('PAGE_STALE','Registeret er endret. Start på første side.',409,true);
        $rows=query($db,'SELECT CAST(property_id AS CHAR) AS property_id,public_id,category,origin,lifecycle,visible,reference,price,currency,CAST(revision AS CHAR) AS revision,updated_at FROM ps_properties WHERE category=? AND property_id>? ORDER BY property_id LIMIT '.($limit+1),[$cat,$after])->fetchAll(\PDO::FETCH_ASSOC);
        $more=count($rows)>$limit;if($more)array_pop($rows);
        return ['category'=>$cat,'revision'=>(string)$rev,'items'=>$rows,'next_cursor'=>$more?(string)end($rows)['property_id']:null];
    });
}
function isHttps(array $s): bool {return strtolower((string)($s['HTTPS']??''))==='on'||($s['HTTPS']??'')==='1'||($s['HTTP_X_FORWARDED_PROTO']??'')==='https';}
function authorize(array $s,array $c): void {
    if(!isHttps($s))throw new Failure('HTTPS_REQUIRED','HTTPS er påkrevd.',403);
    $auth=$s['HTTP_AUTHORIZATION']??$s['REDIRECT_HTTP_AUTHORIZATION']??null; $alternate=$s['HTTP_X_WSET_TOKEN']??null;
    if($auth!==null){if(!is_string($auth)||!preg_match('/\ABearer ([0-9a-f]{64})\z/D',$auth,$m))throw new Failure('AUTH_REQUIRED','Gyldig API-token kreves.',401);$token=$m[1];if($alternate!==null&&$alternate!==$token)throw new Failure('AUTH_REQUIRED','Motstridende autentisering.',401);}
    else{$token=$alternate;}
    if(!is_string($token)||!preg_match('/\A[0-9a-f]{64}\z/D',$token)||!hash_equals($c['token_hash'],hash('sha256',$token)))throw new Failure('AUTH_REQUIRED','Gyldig API-token kreves.',401);
}
function runtimeInfo(): array {return ['php'=>PHP_VERSION,'sapi'=>PHP_SAPI,'extensions'=>array_combine(['pdo_mysql','xmlreader','dom','curl','openssl'],array_map('extension_loaded',['pdo_mysql','xmlreader','dom','curl','openssl'])),'memory_limit'=>ini_get('memory_limit'),'max_execution_time'=>ini_get('max_execution_time')];}
function resourceInfo(float $start): array {
    $rss=null;$peak=null; $raw=@file_get_contents('/proc/self/status');if(is_string($raw)){if(preg_match('/^VmRSS:\s+(\d+)\s+kB/m',$raw,$m))$rss=(int)$m[1];if(preg_match('/^VmHWM:\s+(\d+)\s+kB/m',$raw,$m))$peak=(int)$m[1];}
    return ['elapsed_ms'=>round((microtime(true)-$start)*1000,2),'php_peak_bytes'=>memory_get_peak_usage(true),'rss_kib'=>$rss,'process_peak_rss_kib'=>$peak];
}
