<?php
declare(strict_types=1);
namespace WSET;
/** Explicit mandatory requirements remain SQL/search filters; optional wishes affect ranking only. */
final class PersonalizedProperty {
  public static function interpret(string $message,array $priorSoft):array {
    $soft=$priorSoft; $hard=[]; $softKeys=[]; $seen=false;
    // Split at contrast markers so "must have 3 bedrooms, but a pool would be nice" is parsed correctly.
    $parts=preg_split('~\s*(?:(?<!\d),(?!\d)|;|\bmen\b|\bog(?=\s+(?:helst|gjerne|må))|\band(?=\s+(?:preferably|must))|\bbut\b|\bpero\b|\baber\b|\bmais\b|\bale\b|\bно\b)\s*~iu',$message) ?: [$message];
    foreach ($parts as $part) {
      $optional=(bool)preg_match('~\b(?:helst|gjerne|fordel|ønskelig|prefer|preferably|ideally|nice to have|would be nice|optional|sería ideal|preferiblemente|si es posible|am liebsten|wäre schön|de préférence|mile widzian|najlepiej|желательно|хотелось бы)\b~iu',$part);
      $mandatory=(bool)preg_match('~\b(?:må(?:\s+\p{L}+){0,2}\s+ha|må være|krever|absolutt|nødvendig|must have|must be|required|essential|need at least|necesito|imprescindible|obligatorio|muss|erforderlich|doit|koniecznie|musi|обязательно|необходимо)\b~iu',$part);
      if(preg_match('~(?:ikke (?:viktig|nødvendig|et krav)|not important|doesn.t matter)~iu',$part))continue;
      if(!$optional && !$mandatory) continue;
      $values=self::extract($part);
      foreach($values as $key=>$value) {
        $seen=true;
        if($optional && !$mandatory) {$soft[$key]=$value;$softKeys[$key]=true;}
        else {$hard[$key]=$value;unset($soft[$key]);}
      }
    }
    if(preg_match('~\b(?:ikke (?:viktig|nødvendig|et krav)|not important|doesn.t matter|no importa|не важно)\b~iu',$message)) {
      foreach(self::extract($message) as $key=>$value) {unset($soft[$key]);$softKeys[$key]=true;$seen=true; if(in_array($key,['pool','pool_type'],true)){unset($soft['pool'],$soft['pool_type']);$softKeys['pool']=true;$softKeys['pool_type']=true;}}
    }
    return ['soft'=>$soft,'hard'=>$hard,'soft_keys'=>array_keys($softKeys),'changed'=>$seen];
  }
  private static function extract(string $text):array {
    $v=[];
    if(preg_match('~\b(?:privat(?:e|t)? (?:basseng|pool)|piscina privada)\b~iu',$text))$v['pool_type']='private';
    elseif(preg_match('~\b(?:felles basseng|communal pool|shared pool|piscina comunitaria)\b~iu',$text))$v['pool_type']='shared';
    elseif(preg_match('~\b(?:basseng|pool|piscina|schwimmbad|basen|piscine|бассейн)\b~iu',$text)) $v['pool']=!preg_match('~(?:uten|without|sin|ohne)\s+(?:basseng|pool|piscina)~iu',$text);
    if(preg_match('~\b(?:villa|enebolig|detached house|вилла)\b~iu',$text))$v['type']='villa';
    elseif(preg_match('~\b(?:rekkehus|townhouse|adosado|szeregowiec|таунхаус)\b~iu',$text))$v['type']='townhouse';
    elseif(preg_match('~\b(?:leilighet|apartment|flat|piso|mieszkanie|квартира)\b~iu',$text))$v['type']='apartment';
    if(preg_match('~\b(\d{1,2}|ett|en|to|tre|fire|one|two|three|four|dos|tres|drei|zwei|trzy|dwa|две|три)\s*(?:soverom|bedrooms?|dormitorios?|schlafzimmer|sypialni|спальни|спален)\b~iu',$text,$m)) {
      $nums=['ett'=>1,'en'=>1,'to'=>2,'tre'=>3,'fire'=>4,'one'=>1,'two'=>2,'three'=>3,'four'=>4,'dos'=>2,'tres'=>3,'drei'=>3,'zwei'=>2,'trzy'=>3,'dwa'=>2,'две'=>2,'три'=>3];
      $number=$nums[strtolower($m[1])]??(int)$m[1];
      if($number>=1 && $number<=12)$v['min_bedrooms']=$number;
    }
    if(preg_match('~\b(\d{2,4})\s*(?:m²|m2|sqm|kvm)\b~iu',$text,$m) && (int)$m[1]>=20 && (int)$m[1]<=1000) $v['min_area_m2']=(int)$m[1];
    if(preg_match('~\b(?:nær (?:sjøen|sjø|stranden|strand)|near (?:the )?(?:beach|sea)|close to (?:the )?beach|cerca (?:de la )?playa|blisko plaży|рядом с морем)\b~iu',$text))$v['max_beach_m']=1500;
    if(preg_match('~gangavstand til (?:strand|sjø)|walking distance (?:to|from) (?:the )?beach|a pie (?:de|a) la playa~iu',$text))$v['walking_beach']=true;
    return $v;
  }
  /** Three-valued evidence: missing or invalid is unknown, never a match. */
  public static function evaluate(array $item,string $key,mixed $required):?bool {
    $column=match($key){'pool'=>'pool','pool_type'=>'pool_type','walking_beach'=>'walking_beach','type'=>'type','min_bedrooms'=>'bedrooms','min_area_m2'=>'area_m2','max_beach_m'=>'distance_beach_m',default=>null};
    if($column===null || !isset($item[$column]))return null;
    $actual=$item[$column];
    if(in_array($key,['min_bedrooms','min_area_m2','max_beach_m'],true)) {
      if(!is_numeric($actual)||!is_finite((float)$actual)||(float)$actual<0||($key==='min_area_m2'&&(float)$actual<=0))return null;
      return $key==='max_beach_m'?(float)$actual<=(float)$required:(float)$actual>=(float)$required;
    }
    if(in_array($key,['pool','walking_beach'],true)&&!is_bool($actual))return null;
    if($key==='pool_type'&&!in_array($actual,['private','shared'],true))return null;
    if($key==='type'&&(!is_string($actual)||trim($actual)===''))return null;
    return $actual===$required;
  }
}
