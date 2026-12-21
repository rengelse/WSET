<?php
declare(strict_types=1);
namespace WSET;
/** Deterministic reference resolution. Never guess which listing the user meant. */
final class Conversation {
    public static function action(string $message, array $context): array {
        $text=trim($message);
        $referential=(bool)preg_match('~\b(?:den|det|denne|den andre|første|andre|tredje|siste|nummer|nr\.?\s*\d+|bolig\s*\d|that|this|other|first|second|third|last|number|one|it|esa|ese|primera|segunda|tercera|pierwsz|drug|trzec|этот|эта|перв|втор|трет)\b|DEMO-\d+~iu',$text);
        $details=(bool)preg_match('~\b(?:fortell|mer om|detalj|vis|opplysninger|pris|soverom|bad|basseng|strand|tell|details|about|price|bedrooms|bathrooms|pool|beach|más|detalles|precio|habitaciones|piscina|więcej|szczegół|cena|комнат|цена|подробнее|бассейн)\b~iu',$text);
        $compare=(bool)preg_match('~sammenlign|forskjell|hvilken (?:av|er)|compare|difference|which is|compar|vergleich|porówn|сравн|сравни|jämför|vertaa|vergelij|sammenlign~iu',$text);
        if (!$referential && !$compare && !$details) return ['action'=>'none'];
        $ids=array_values(array_filter((array)($context['last_property_ids']??[]),'is_string'));
        if (preg_match('~DEMO-\d+~i',$text,$match)) return ['action'=>'detail','id'=>strtoupper($match[0])];
        if ($compare) return ['action'=>'compare'];
        if (!$ids) return ['action'=>$referential && $details?'clarify':'none'];
        $index=null;
        if (preg_match('~\b(?:nr\.?|nummer|number|bolig)\s*(\d+)\b~iu',$text,$number)) $index=(int)$number[1]-1;
        elseif (preg_match('~\b(?:første|first|primera|pierwsz|перв|nummer\s*1|number\s*1)\b~iu',$text)) $index=0;
        elseif (preg_match('~\b(?:den andre|the other|el otro|drugi|другой)\b~iu',$text)) {
            $focused=$context['focused_property_id']??null;
            if (count($ids)===2 && in_array($focused,$ids,true)) $index=$ids[0]===$focused?1:0;
            else return ['action'=>'clarify'];
        } elseif (preg_match('~\b(?:andre|second|segunda|drug|втор|nummer\s*2|number\s*2)\b~iu',$text)) $index=1;
        elseif (preg_match('~\b(?:tredje|third|tercera|trzec|трет|nummer\s*3|number\s*3)\b~iu',$text)) $index=2;
        elseif (preg_match('~\b(?:siste|last|última|ostatni|последн)\b~iu',$text)) $index=count($ids)-1;
        elseif ($referential) {
            $focused=$context['focused_property_id']??null;
            if ($focused!==null && (in_array($focused,$ids,true)||$focused===($context['viewed_property_id']??null))) return ['action'=>'detail','id'=>$focused];
            if (count($ids)===1) $index=0;
            else return ['action'=>'clarify'];
        } else return ['action'=>'none'];
        return isset($ids[$index]) ? ['action'=>'detail','id'=>$ids[$index]] : ['action'=>'clarify'];
    }
}
