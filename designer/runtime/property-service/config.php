<?php
declare(strict_types=1);
namespace Wset\Property;
if (!function_exists(__NAMESPACE__.'\\uuid')) require_once __DIR__.'/core.php';
function privateRoot(): string {return dirname(__DIR__,2).'/storage/property-service';}
function readConfig(): array {
    $path=privateRoot().'/config.json';
    if(is_link(privateRoot())||is_link($path)||!is_file($path)||!is_readable($path)||(fileperms($path)&0077)!==0)throw new Failure('CONFIG_UNAVAILABLE','Privat konfigurasjon mangler eller har feil rettigheter.',503);
    try{$c=json_decode(file_get_contents($path),true,32,JSON_THROW_ON_ERROR);}catch(\Throwable $e){throw new Failure('CONFIG_INVALID','Privat konfigurasjon er ugyldig.',503);}
    if(!is_array($c)||!validUuid($c['project_id']??null)||!is_string($c['token_hash']??null)||!preg_match('/\A[0-9a-f]{64}\z/D',$c['token_hash'])||!is_string($c['db_user']??null)||!is_string($c['db_password']??null)||!is_string($c['base_url']??null))throw new Failure('CONFIG_INVALID','Privat konfigurasjon er ufullstendig.',503);
    validateDbConfig($c);return $c;
}
function writePrivate(string $path,string $content): void {
    if(is_link($path))throw new Failure('PRIVATE_PATH','Ugyldig privat fil.');
    $dir=dirname($path);$tmp=$dir.'/.tmp-'.bin2hex(random_bytes(12));$f=fopen($tmp,'xb');if(!$f)throw new Failure('PRIVATE_WRITE','Kan ikke opprette privat fil.');
    try{if(!chmod($tmp,0600)||fwrite($f,$content)!==strlen($content)||!fflush($f))throw new Failure('PRIVATE_WRITE','Kan ikke skrive privat fil.');fclose($f);$f=null;if(!rename($tmp,$path))throw new Failure('PRIVATE_WRITE','Kan ikke aktivere privat fil.');}finally{if(is_resource($f))fclose($f);if(is_file($tmp))unlink($tmp);}
}

function workerScheduleStatus(): array {
    $out=[];foreach(['New','Existing'] as $cat){$path=privateRoot().'/worker-schedule-'.$cat.'.json';$r=null;if(!is_link($path)&&is_file($path)&&filesize($path)<=2048){try{$v=json_decode(file_get_contents($path),true,8,JSON_THROW_ON_ERROR);if(is_array($v)&&is_string($v['started_at']??null))$r=['started_at'=>$v['started_at'],'finished_at'=>is_string($v['finished_at']??null)?$v['finished_at']:null];}catch(\Throwable){}}$out[$cat]=$r;}return $out;
}
function workerScheduleMark(?string $cat,string $started,bool $finished=false): void {
    foreach($cat===null?['New','Existing']:[category($cat)] as $c)try{writePrivate(privateRoot().'/worker-schedule-'.$c.'.json',encode(['started_at'=>$started,'finished_at'=>$finished?gmdate('c'):null]));}catch(\Throwable $e){safeLog('worker.schedule.marker',$e);}
}
