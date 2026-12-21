<?php
declare(strict_types=1);
namespace WSET;
/** Opt-in, declarative actions. No arbitrary URLs, commands or side effects. */
final class ActionFramework {
    public const VERSION='1';
    /** Only an unambiguous, currently returned, published CBPM listing can be offered. */
    public static function propose(array $result,array $cards):array {
        if(!in_array($result['intent']??null,['properties','recommend','detail'],true) || count($cards)!==1 || count((array)($result['items']??[]))!==1) return [];
        $item=$result['items'][0]??null;
        if(!is_array($item)||!WebsiteKnowledge::safeRecord($item)||($item['publication_status']??'published')!=='published'||($item['offer_type']??'sale')!=='sale')return [];
        if(!is_string($item['id']??null)&&!is_int($item['id']??null))return [];
        $id=(string)$item['id'];$url=$cards[0]['url']??null;
        if(!preg_match('~^[1-9][0-9]{0,15}$~D',$id)||!is_string($url)||!preg_match('~^/(no|en|es|de|da|fi|fr|nl|pl|sv|ru)/eiendommer/bolig\.php\?id=([1-9][0-9]{0,15})$~D',$url,$parts)||$parts[2]!==$id||($item['url']??null)!==$url)return [];
        return [['type'=>'open_property','property_id'=>$id,'url'=>$url]];
    }
}
