<?php
declare(strict_types=1);
namespace WSET;
/** Presentation of accepted hard filters, not an executable query or a client-controlled mutation. */
final class UniversalSearchContract {
    public static function validate(mixed $filters):array {
        if(!is_array($filters)||!array_is_list($filters)||count($filters)>40)throw new \InvalidArgumentException('Invalid filters');
        $out=[];$seen=[];foreach($filters as $f){
            if(!is_array($f)||!UniversalAssistantContract::identifier($f['field']??null)||!in_array($f['operator']??null,['eq','gte','lte'],true))throw new \InvalidArgumentException('Invalid filter');
            $key=$f['field'].':'.$f['operator'];if(isset($seen[$key]))throw new \InvalidArgumentException('Duplicate filter');$seen[$key]=true;
            $v=$f['value']??null;$numeric=is_int($v)||(is_float($v)&&is_finite($v));
            if(!$numeric&&!is_bool($v)&&!(is_string($v)&&trim($v)!==''&&strlen($v)<=300&&preg_match('//u',$v)&&!preg_match('/[\x00-\x1f\x7f]/',$v)))throw new \InvalidArgumentException('Invalid filter value');
            if($f['operator']!=='eq'&&!$numeric)throw new \InvalidArgumentException('Numeric range required');
            $unit=$f['unit']??'';if(!is_string($unit)||strlen($unit)>40||!preg_match('//u',$unit)||preg_match('/[\x00-\x1f\x7f]/',$unit))throw new \InvalidArgumentException('Invalid filter unit');
            $out[]=['field'=>$f['field'],'operator'=>$f['operator'],'value'=>$v,'unit'=>$unit];
        }return $out;
    }
}
