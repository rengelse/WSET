<?php
declare(strict_types=1);
namespace Wset\Property;
if(PHP_SAPI!=='cli'){http_response_code(404);exit;}
require_once __DIR__.'/worker-lib.php';ini_set('display_errors','0');umask(0077);
function prompt(string $label,?string $default=null): string {echo $label.($default!==null?' ['.$default.']':'').': ';$v=fgets(STDIN);if($v===false)throw new Failure('INPUT_ABORTED','Avbrutt.');$v=trim($v);return $v===''&&$default!==null?$default:$v;}
function hiddenUrl(): string {if(!stream_isatty(STDIN))throw new Failure('TERMINAL_REQUIRED','Bruk SSH-terminal.');$out=[];exec('stty -g < /dev/tty',$out,$rc);if($rc!==0||!isset($out[0]))throw new Failure('TERMINAL_REQUIRED','Kan ikke skjule URL.');exec('stty -echo < /dev/tty',$x,$rc);if($rc!==0)throw new Failure('TERMINAL_REQUIRED','Kan ikke skjule URL.');try{return prompt('HTTPS-feedadresse (skjult)');}finally{exec('stty '.escapeshellarg($out[0]).' < /dev/tty');echo "\n";}}
function configureCli(\PDO $db,?string $id): array {
    $old=$id?readFeed($db,$id):null;$profile=$old['provider_profile']??strtolower(prompt('Profil (redsp / mediaelx / habihub / kyero)','redsp'));$cat=$old['category']??(['redsp'=>'New','mediaelx'=>'Existing','habihub'=>'New'][$profile]??prompt('Kategori (New / Existing)','New'));
    $settings=['name'=>fixedSupplierProfile($profile)?supplierDisplayName($profile,''):prompt('Leverandørnavn',$old['name']??ucfirst($profile)),'category'=>$cat,'provider_profile'=>$profile,'scope_key'=>prompt('Kildeomfang',$old['scope_key']??'default'),'enabled'=>prompt('Aktiv (j/n)',$old&&!$old['enabled']?'n':'j')==='j','mode'=>prompt('Innhentingsmodus (manual / wset / server)',$old['mode']??'manual')];
    if(!$old||prompt('Endre feedadresse (j/n)','n')==='j')$settings['source_url']=hiddenUrl();if($settings['mode']!=='manual')$settings['interval_seconds']=(int)prompt('Intervall i sekunder',(string)($old['interval_seconds']??3600));
    $settings=feedConfig($settings,$old);if(prompt('Skriv SAVE for å lagre')!=='SAVE')throw new Failure('INPUT_ABORTED','Avbrutt uten endringer.');$body=['operation_id'=>uuid(),'settings'=>$settings];if($old)$body+=['feed_id'=>$id,'expected_revision'=>(string)$old['config_revision']];return saveFeed($db,$body);
}
try{$c=readConfig();$db=connect($c);assertBinding($db,$c);$cmd=$argv[1]??'help';$id=isset($argv[2])?feedId($argv[2]):null;
    if($cmd==='help'){echo "feedctl.php list | create | edit ID | refresh ID | job ID | queue ID | items ID | upload ID /private/file.xml | archive ID | restore ID | cancel JOB_ID\n";exit;}
    if($cmd==='list')$r=feedList($db);elseif($cmd==='create')$r=configureCli($db,null);elseif(!$id)throw new Failure('FEED_ID','ID kreves.');
    elseif($cmd==='edit')$r=configureCli($db,$id);elseif($cmd==='job')$r=readJob($db,$id);elseif($cmd==='cancel')$r=cancelJob($db,$id);
    elseif(in_array($cmd,['queue','items'],true))$r=snapshotPage($db,$id,['limit'=>'50'],$cmd==='queue');
    elseif(in_array($cmd,['refresh','archive','restore','upload'],true)){$f=readFeed($db,$id);$b=['feed_id'=>$id,'expected_revision'=>(string)$f['config_revision'],'operation_id'=>uuid()];if($cmd==='refresh')$r=enqueueFeed($db,$b);elseif($cmd==='upload'){$path=realpath($argv[3]??'');if(!$path||!is_file($path)||!str_starts_with($path,dirname(__DIR__,2).'/')||str_starts_with($path,$c['docroot'].'/')||filesize($path)>FEED_MAX_BYTES)throw new Failure('UPLOAD_FILE','Bruk en privat XML-fil under kontohjem.');$stream=fopen($path,'rb');try{$r=uploadFeed($db,$b+['sha256'=>hash_file('sha256',$path)],$stream);}finally{fclose($stream);}}else{$r=archiveFeed($db,$b,$cmd==='restore');}}
    else throw new Failure('COMMAND_INVALID','Ukjent kommando.');echo encode($r)."\n";
}catch(\Throwable $e){safeLog('feedctl',$e);fwrite(STDERR,'FAILED: '.($e instanceof Failure?$e->errorCode.' '.$e->getMessage():'INTERNAL_ERROR')."\n");exit(1);}
