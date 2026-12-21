<?php
declare(strict_types=1);
// CLI only. Existing databases are never migrated by this installer.
if(PHP_SAPI!=='cli'){http_response_code(404);exit;}
ini_set('display_errors','0');ini_set('log_errors','1');umask(0077);
$started=false;
try {
 require_once __DIR__.'/api.php';
 require_once __DIR__.'/performance-schema.php';
 $mode=trim(stream_get_contents(STDIN,32));
 if(!in_array($mode,['verify','initialize-empty'],true))throw new \Wset\Property\Failure('INSTALL_INPUT','Ugyldig installasjonsmodus.');
 $c=\Wset\Property\readConfig();$db=\Wset\Property\connect($c);
 if($mode==='initialize-empty'){
  // Do not resume or migrate an existing/partially initialized schema here.
  $lock='wset:ps:r1:'.substr(hash('sha256',$c['db_name']),0,24);
  if((int)\Wset\Property\query($db,'SELECT GET_LOCK(?, 5)',[$lock])->fetchColumn()!==1)throw new \Wset\Property\Failure('INSTALL_LOCK','Installasjon pågår.');
  try {
   if(\Wset\Property\tableNames($db))throw new \Wset\Property\Failure('DATABASE_NOT_EMPTY','Databasen er ikke tom.');
   $started=true;\Wset\Property\installSchema($db,$c);\Wset\Property\parityMigrate($db,$c);\Wset\Property\performanceMigrate($db,$c);
  } finally {\Wset\Property\query($db,'SELECT RELEASE_LOCK(?)',[$lock]);}
 }
 $db->exec('SET SESSION TRANSACTION READ ONLY');
 \Wset\Property\verifySchema($db,$c);\Wset\Property\parityVerify($db);\Wset\Property\performanceVerify($db);
 echo json_encode(['ok'=>true,'service_version'=>\Wset\Property\VERSION,'schema_verified'=>true,'project_id'=>$c['project_id'],'initialized'=>$started]);
} catch(Throwable $e){
 $code=$e instanceof \Wset\Property\Failure?$e->errorCode:'BOOT_FAILED';
 error_log('WSET install probe: '.$code.' '.get_class($e).' '.basename($e->getFile()).':'.$e->getLine());
 echo json_encode(['ok'=>false,'code'=>$code,'schema_write_attempted'=>$started]);
}
