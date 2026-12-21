<?php
declare(strict_types=1);
namespace WSET;
/** Parses explicit price ceilings without assuming arbitrary bare numbers are budgets. */
final class PriceUnderstanding {
  public static function range(string $text):?array {
    $n='(\d{2,3}\s*k|\d{1,3}(?:[ .\x{00A0},]\d{3})+|\d{5,7})';
    if(!preg_match('~(?:mellom|between|entre|zwischen)\s*'.$n.'\s*(?:€|eur|euro)?\s*(?:og|and|y|und|[-–])\s*'.$n.'\s*(?:€|eur|euro)?~iu',$text,$m))return null;
    $values=[];foreach([$m[1],$m[2]] as $v){$v=strtolower(preg_replace('~[ .\x{00A0},]~u','',$v));$values[]=(int)$v*(str_ends_with($v,'k')?1000:1);}
    return $values[0]>=10000 && $values[1]<100000001 && $values[0]<=$values[1]?$values:null;
  }
  public static function maximum(string $text):?int {
    if(preg_match('~(?:maks(?:imum)?|max(?:imum)?|under|opptil|opp til|up to|hasta)\s*[:=]?\s*(\d{1,4})\s*(?:€|eur(?:o)?\b)~iu',$text,$small))return (int)$small[1];
    $prefix='(?:innen|rundt|cirka|ca\.?|omtrent|around|about|approximately|alrededor de|ungefähr|under|maks(?:imum)?|max(?:imum)?|opptil|opp til|budsjett(?:et)?(?:\s+(?:er|på|til))?|øke budsjettet til|senke budsjettet til|endre budsjettet til|up to|less than|budget(?: is| of| to)?|raise (?:the )?budget to|hasta|menos de|presupuesto|unter|bis zu|moins de|budget|poniżej|do kwoty|budżet|maksymalnie|максимум|до суммы|бюджет|не дороже|högst|enintään|höj budgeten till)';
    $amount='(?:€\s*)?(\d{1,3}(?:[ .\x{00A0},]\d{3})+|\d{2,7})(?:\s*(k|tusen|thousand|tys|тыс|mil|million|millones))?\s*(?:€|eur|euro)?';
    if(!preg_match('~'.$prefix.'\s*[:=]?\s*'.$amount.'~iu',$text,$m)) {
        // Price preceded by EUR symbol and a clear budget indicator elsewhere.
        if(!preg_match('~(?:budget|budsjett|presupuesto|preis|prix|budżet|бюджет|pris|cena)~iu',$text)
            || !preg_match('~€\s*(\d{1,3}(?:[ .\x{00A0},]\d{3})+|\d{2,7})~u',$text,$m))return null;
    }
    $raw=preg_replace('~[ .\x{00A0},]~u','',$m[1]);
    $value=(int)$raw;
    $multiplier=strtolower($m[2]??'');
    if(in_array($multiplier,['k','tusen','thousand','tys','тыс'],true))$value*=1000;
    elseif($multiplier==='mil')$value*=1000;
    elseif(in_array($multiplier,['million','millones'],true))$value*=1000000;
    return $value>=10000 && $value<=100000000?$value:null;
  }
}
