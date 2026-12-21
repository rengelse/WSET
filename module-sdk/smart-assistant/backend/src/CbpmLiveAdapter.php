<?php
declare(strict_types=1);
namespace WSET;
/** Production CBPM adapter. Loads the same public catalogue as the actual website. */
final class CbpmLiveAdapter implements SourceAdapter {
 private JsonSnapshotAdapter $websiteSnapshot;
 public function __construct(private string $webRoot, string $snapshotDir,private string $locale='no') {
  $this->websiteSnapshot=new JsonSnapshotAdapter($snapshotDir,true,$locale);
 }
 public function properties():array {
  // Check publication before loading the XML-backed reader. Disabled modules do not require XML or a database.
  $publicConfig=$this->webRoot.'/api/property/public-config.php';
  if(!is_file($publicConfig)||is_link($publicConfig))throw new \RuntimeException('Public property configuration unavailable');
  $config=require $publicConfig;
  if(!is_array($config)||!is_array($config['modules']??null))throw new \RuntimeException('Invalid public property configuration');
  if(empty($config['modules']['all']['enabled'])||!array_key_exists($this->locale,(array)($config['languages']??[]))||(empty($config['modules']['developments']['enabled'])&&empty($config['modules']['properties']['enabled'])))return [];
  $catalogue=$this->webRoot.'/api/property/json-catalogue.php';
  if(!is_file($catalogue)||is_link($catalogue))throw new \RuntimeException('Published property catalogue unavailable');
  require_once $catalogue;
  $media=$this->webRoot.'/api/property/media-url.php';
  if(is_file($media)&&!is_link($media))require_once $media;
  if(!function_exists('cbpmReadPublishedProperties'))throw new \RuntimeException('CBPM public catalogue API missing');
  $rows=\cbpmReadPublishedProperties();
  if(!is_array($rows)||count($rows)>10000)throw new \RuntimeException('Catalogue limit exceeded');
  $rows=array_values(array_filter($rows,static function($row)use($config):bool{
   if(!is_array($row)||!in_array($row['new_build']??null,[0,1,'0','1',true,false],true))return false;
   return !empty($config['modules'][(bool)$row['new_build']?'developments':'properties']['enabled']);
  }));
  return CbpmPropertyMapper::convert($rows,$this->locale);
 }
 public function website():array {return $this->websiteSnapshot->website();}
 public function published():array {return $this->websiteSnapshot->published();}
}
