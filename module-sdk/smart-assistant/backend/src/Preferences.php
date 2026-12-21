<?php
declare(strict_types=1);
namespace WSET;
/** Explicit, auditable preference extraction. Never infer amenities from lifestyle descriptions. */
final class Preferences {
  public static function parse(string $message, array $previous=[]):array {
    $text=$message;
    $preferences=$previous;
    $patterns=[
      'quiet'=>'rolig|stille|fredelig|ikke midt i turist|utenfor turist|quiet|peaceful|calm|not too touristy|tranquil|tranquilo|tranquila|ruhig|calme|rustig|spokoj|cich|тих|спокойн|lugnt|roligt|rauhalli|rolig',
      'year_round'=>'hele året|helårs|vinteren|bo fast|overvintre|all year|year.round|winter|permanent|todo el año|invierno|ganzjährig|winter|cały rok|zimą|круглый год|зимой|hiver|talvella',
      'near_beach'=>'nær sjø|nær strand|nær hav|kort vei til strand|strandnær|near the beach|near beach|near the sea|close to the beach|close to sea|cerca de la playa|cerca del mar|près de la plage|am meer|am strand|blisko plaż|над морем|у моря|рядом с пляж|nära stranden',
      'terrace_space'=>'(?:stor terrasse|større terrasse|large terrace|spacious terrace|terraza amplia|große terrasse)',
      'space'=>'mest mulig plass|god plass|romslig|stor bolig|mye plass|spacious|lots of space|large home|amplio|espacioso|geräumig|spacieux|przestronn|просторн|ruim|tilava',
    ];
    foreach ($patterns as $key=>$pattern) {
      if (preg_match('~(?:'.$pattern.')~iu',$text)) $preferences[$key]=true;
    }
    // Only acknowledge an explicit negation; ambiguous negatives are left untouched.
    if(preg_match('~ikke (?:så )?viktig (?:å bo )?nær (?:sjø|strand)|not (?:important|necessary) to be near (?:the )?beach~iu',$text)) unset($preferences['near_beach']);
    if(preg_match('~(?:terrasse (?:er )?ikke viktig|terrace (?:is )?not important)~iu',$text))unset($preferences['terrace_space']);
    return $preferences;
  }
  public static function changed(array $previous,array $current):bool {return $current!==$previous;}
}
