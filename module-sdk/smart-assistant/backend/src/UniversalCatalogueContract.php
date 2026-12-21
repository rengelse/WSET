<?php
declare(strict_types=1);
namespace WSET;
/** Presentation-neutral published catalogue entry. Values are typed, never HTML. */
final class UniversalCatalogueContract {
    public const SCHEMA='wset-assistant-catalogue-item-v1';
    private static function text(mixed $v,int $max,bool $required=false):string {
        if(!is_string($v)||strlen($v)>$max||!preg_match('//u',$v)||preg_match('/[\x00-\x1f\x7f]/',$v)||($required&&trim($v)===''))throw new \InvalidArgumentException('Invalid catalogue text');return $v;
    }
    private static function media(mixed $v):bool {
        if(!is_string($v)||strlen($v)>2048||preg_match('/[^\x21-\x7e]/',$v)||str_contains($v,'\\')||str_contains(rawurldecode($v),'..'))return false;
        if(UniversalKnowledgeContract::path($v))return true;
        // Approved local media delivery may encode slash-separated file names in a query parameter.
        if(preg_match('~^/[A-Za-z0-9_./-]+\?[A-Za-z0-9_-]+=[A-Za-z0-9_.-]+(?:%2F[A-Za-z0-9_.-]+)+$~D',$v))return UniversalKnowledgeContract::path(explode('?',$v,2)[0]);
        $p=parse_url($v);return is_array($p)&&($p['scheme']??'')==='https'&&!isset($p['user'])&&!isset($p['pass'])&&!isset($p['fragment'])&&($p['port']??443)===443&&preg_match('/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/iD',$p['host']??'')&&!preg_match('/\.(?:local|localhost|internal|test|example|invalid)$/iD',$p['host']??'');
    }
    public static function validate(array $row,string $id,string $locale):array {
        if(($row['schema']??null)!==self::SCHEMA||($row['id']??null)!==$id||!UniversalKnowledgeContract::id($id)||($row['locale']??null)!==$locale||!in_array($locale,DialogueLanguage::CODES,true)||($row['published']??null)!==true||!WebsiteKnowledgeState::safeRecord($row)||($row['publication_status']??'published')!=='published'||($row['isSample']??false)!==false||!UniversalKnowledgeContract::path($row['url']??null))throw new \InvalidArgumentException('Unapproved catalogue record');
        $sourceLocale=$row['sourceLocale']??$locale;if(!in_array($sourceLocale,DialogueLanguage::CODES,true))throw new \InvalidArgumentException('Invalid source locale');
        $price=$row['price']??null;
        if($price!==null){if(!is_array($price)||(!is_int($price['amount']??null)&&!is_float($price['amount']??null))||!is_finite((float)$price['amount'])||$price['amount']<0||!is_string($price['currency']??null)||!preg_match('/^[A-Z]{3}$/D',$price['currency']))throw new \InvalidArgumentException('Invalid price');$price=['amount'=>$price['amount'],'currency'=>$price['currency']];}
        $attrs=$row['attributes']??[];if(!is_array($attrs)||!array_is_list($attrs)||count($attrs)>40)throw new \InvalidArgumentException('Invalid attributes');$fields=[];$seen=[];
        foreach($attrs as $a){if(!is_array($a)||!UniversalAssistantContract::identifier($a['key']??null)||isset($seen[$a['key']]))throw new \InvalidArgumentException('Invalid attribute key');$seen[$a['key']]=true;$v=$a['value']??null;if(is_string($v))$v=self::text($v,500);elseif($v!==null&&!is_bool($v)&&!is_int($v)&&!(is_float($v)&&is_finite($v)))throw new \InvalidArgumentException('Invalid attribute value');$fields[]=['key'=>$a['key'],'value'=>$v,'unit'=>self::text($a['unit']??'',40)];}
        $images=$row['images']??[];if(!is_array($images)||!array_is_list($images)||count($images)>50)throw new \InvalidArgumentException('Invalid images');$media=[];foreach($images as $v){if(!self::media($v))throw new \InvalidArgumentException('Unsafe image');if(!in_array($v,$media,true))$media[]=$v;}
        $xy=$row['coordinates']??null;if($xy!==null&&(!is_array($xy)||!array_is_list($xy)||count($xy)!==2||(!is_int($xy[0])&&!is_float($xy[0]))||(!is_int($xy[1])&&!is_float($xy[1]))||!is_finite((float)$xy[0])||!is_finite((float)$xy[1])||abs($xy[0])>180||abs($xy[1])>85.051129||($xy[0]==0&&$xy[1]==0)))throw new \InvalidArgumentException('Invalid coordinates');
        $enquiry=$row['enquiryUrl']??null;if($enquiry!==null&&!UniversalKnowledgeContract::path($enquiry))throw new \InvalidArgumentException('Unsafe enquiry URL');
        return ['schema'=>self::SCHEMA,'id'=>$id,'locale'=>$locale,'sourceLocale'=>$sourceLocale,'published'=>true,'title'=>self::text($row['title']??null,300,true),'subtitle'=>self::text($row['subtitle']??'',300),'reference'=>self::text($row['reference']??'',128),'url'=>$row['url'],'price'=>$price,'attributes'=>$fields,'images'=>$media,'coordinates'=>$xy,'enquiryUrl'=>$enquiry];
    }
}
