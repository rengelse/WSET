<?php
declare(strict_types=1);
namespace WSET;
/** Preserves legacy website snapshot semantics; does not open the property source. */
final class WebsiteKnowledgeState {
    public static function load(WebsiteKnowledgeSource $source):array {
        $website=$source->website();
        $empty=isset($website['services']) && $website['services']===[];
        $knowledge=self::clean($website);
        $published=array_values(array_filter($source->published(),static fn($r)=>is_array($r)&&self::safeRecord($r)));
        foreach($published as &$doc)if(!isset($doc['translations']['nb'])&&is_array($doc['translations']['no']??null))$doc['translations']['nb']=$doc['translations']['no'];
        unset($doc);
        return ['knowledge'=>$knowledge,'published'=>$published,'legacyServiceRegistryEmpty'=>$empty];
    }
  public static function safeRecord(array $r):bool {
    foreach(['published','active','enabled','visible','isVisible','isActive'] as $k) if(array_key_exists($k,$r) && in_array($r[$k],[false,0,'0','false'],true))return false;
    foreach(['sample','demo','isSample','isDemo','is_sample','is_demo','draft'] as $k) if(in_array($r[$k]??false,[true,1,'1','true'],true))return false;
    return !in_array(strtolower(is_string($r['status']??null)?$r['status']:''),['draft','hidden','unpublished','sample','demo','inactive'],true);
  }
  public static function clean(array $data):array {
    foreach(['services','staff','pages','faqs'] as $kind) $data[$kind]=array_values(array_filter((array)($data[$kind]??[]),static fn($r)=>is_array($r)&&self::safeRecord($r)));
    return $data;
  }
}
