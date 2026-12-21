<?php
declare(strict_types=1);
namespace WSET;
final class JsonSnapshotAdapter implements SourceAdapter {
  private const SIZES=['properties.json'=>8388608,'website.json'=>2097152,'published-knowledge.json'=>1048576];
  public function __construct(private string $dir, private bool $requirePublishedOnly=false,private string $locale='no'){}
  private function read(string $filename):array {
    $base=realpath($this->dir);
    $path=realpath($this->dir.DIRECTORY_SEPARATOR.$filename);
    if($base===false||$path===false||dirname($path)!==$base||!is_file($path))throw new \RuntimeException('Data source unavailable');
    $size=filesize($path);
    if($size===false||$size>self::SIZES[$filename])throw new \RuntimeException('Data source size exceeded');
    $decoded=json_decode((string)file_get_contents($path),true,64,JSON_THROW_ON_ERROR);
    if(!is_array($decoded))throw new \RuntimeException('Invalid data source');
    return $decoded;
  }
  public function properties():array {
    $rows=$this->read('properties.json');
    if(!array_is_list($rows)||count($rows)>10000)throw new \RuntimeException('Invalid property catalog');
    if($this->requirePublishedOnly) $rows=array_values(array_filter($rows,static fn($r)=>!is_array($r)||(WebsiteKnowledge::safeRecord($r)&&($r['publication_status']??'published')==='published'&&($r['offer_type']??'sale')==='sale')));
    foreach($rows as $row){
      if(!is_array($row)||!isset($row['id'],$row['title'],$row['city'],$row['type'])||!is_string($row['id'])||!is_string($row['title'])||!is_string($row['city'])||!is_string($row['type']))throw new \RuntimeException('Invalid property record');
      if(!preg_match('/^[a-zA-Z0-9_-]{1,80}$/D',$row['id']))throw new \RuntimeException('Invalid property identifier');
      if(strlen($row['title'])>300 || strlen($row['city'])>150)throw new \RuntimeException('Property string too long');
      if(isset($row['url']) && (!is_string($row['url'])||!preg_match('~^(?:/(?!/)[a-zA-Z0-9/_#.-]{1,200}|#[a-zA-Z0-9_-]{1,80})$~D',$row['url'])))throw new \RuntimeException('Unsafe property URL');
    }
    return $rows;
  }
  public function website():array {
    $data=$this->read('website.json');
    foreach(['services','staff','pages'] as $type)if(!isset($data[$type])||!is_array($data[$type])||!array_is_list($data[$type])||count($data[$type])>1000)throw new \RuntimeException('Invalid website registry');
    // A single approved content snapshot serves all public website languages.
    // Never invent missing translations; use only provided language records.
    foreach (['services','staff','pages'] as $type) {
      foreach ($data[$type] as &$item) {
        if(!is_array($item))continue;
        $lang=Locale::base($this->locale);
        $local=$item['translations'][$this->locale]??$item['translations'][$lang]??($lang==='nb'?($item['translations']['no']??null):null);
        if(is_array($local))foreach (['name','description','role','url'] as $field)
          if(isset($local[$field]) && is_string($local[$field]) && $local[$field]!=='')$item[$field]=$local[$field];
        unset($item['translations']);
      }
      unset($item);
    }
    return $data;
  }
  public function published():array {
    $rows=$this->read('published-knowledge.json');
    if(!array_is_list($rows)||count($rows)>300)throw new \RuntimeException('Invalid published knowledge');
    foreach($rows as $row){
      if(!is_array($row)||!isset($row['id'])||!is_string($row['id']))throw new \RuntimeException('Invalid published record');
      if($this->requirePublishedOnly && ($row['published']??false)!==true)throw new \RuntimeException('Unpublished record in public snapshot');
    }
    return $rows;
  }
}
