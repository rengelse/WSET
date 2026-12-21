<?php
declare(strict_types=1);
namespace WSET;
/** Shared-host, lock-backed per-client rate limiting. A proxy may only be trusted by explicit host configuration. */
final class RequestThrottle {
  public static function enforce(string $address,string $directory,int $max=45,int $window=60):bool {
    if(!filter_var($address,FILTER_VALIDATE_IP))$address='unknown';
    if(!is_dir($directory) && !@mkdir($directory,0700,true) && !is_dir($directory))throw new \RuntimeException('Rate limit storage unavailable');
    $file=rtrim($directory,'/').'/'.hash('sha256',$address).'.rate';
    $handle=@fopen($file,'c+');
    if($handle===false)throw new \RuntimeException('Rate limit storage unavailable');
    try {
      if(!flock($handle,LOCK_EX))throw new \RuntimeException('Rate limit lock failure');
      $bytes=stream_get_contents($handle,16384);
      $times=is_string($bytes)?json_decode($bytes,true):null;
      if(!is_array($times))$times=[];
      $now=time();
      $times=array_values(array_filter($times,static fn($t)=>is_int($t)&&$t>$now-$window&&$t<=$now));
      if(count($times)>=$max)return false;
      $times[]=$now;
      rewind($handle);ftruncate($handle,0);fwrite($handle,json_encode($times,JSON_THROW_ON_ERROR));fflush($handle);
      return true;
    } finally {flock($handle,LOCK_UN);fclose($handle);}
  }
}
