<?php
declare(strict_types=1);
namespace WSET;
/** Optional deployment configuration loaded only from a file outside the public document root. */
final class IntegrationConfig {
  public static function read(?string $path=null):array {
    $path=$path??(getenv('WSET_ASSISTANT_CONFIG')?:'');
    if($path==='') return ['mode'=>'demo'];
    $real=realpath($path);
    if($real===false || !is_file($real) || filesize($real)>32768)throw new \RuntimeException('Integration configuration unavailable');
    $public=realpath(dirname(__DIR__).'/public');
    if($public!==false && str_starts_with($real,$public.DIRECTORY_SEPARATOR))throw new \RuntimeException('Configuration file cannot be public');
    $config=json_decode((string)file_get_contents($real),true,32,JSON_THROW_ON_ERROR);
    if(!is_array($config)||!in_array($config['mode']??null,['demo','snapshot','cbpm'],true))throw new \RuntimeException('Invalid integration mode');
    if(in_array(($config['mode']??''),['snapshot','cbpm'],true)) {
      $dir=$config['snapshot_dir']??null;
      if(!is_string($dir)||$dir===''||realpath($dir)===false||!is_dir($dir))throw new \RuntimeException('Missing snapshot directory');
      $config['snapshot_dir']=realpath($dir);
      $public=realpath(dirname(__DIR__).'/public');
      if($public!==false && str_starts_with($config['snapshot_dir'].DIRECTORY_SEPARATOR,$public.DIRECTORY_SEPARATOR))throw new \RuntimeException('Snapshot folder cannot be public');
    }
    if(($config['mode']??'')==='cbpm') {
      $web=$config['web_root']??null;
      $real=is_string($web)?realpath($web):false;
      if(!$real||!is_dir($real)||!is_file($real.'/api/property/json-catalogue.php'))throw new \RuntimeException('CBPM catalogue root missing');
      if(str_starts_with($config['snapshot_dir'].DIRECTORY_SEPARATOR,$real.DIRECTORY_SEPARATOR))throw new \RuntimeException('Private snapshot must remain outside HTTP root');
      $config['web_root']=$real;
    }
    return $config;
  }
}
