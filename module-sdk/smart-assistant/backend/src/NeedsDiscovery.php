<?php
declare(strict_types=1);
namespace WSET;
/** Bounded, optional discovery. Explicit searches always bypass the interview. */
final class NeedsDiscovery {
 private const COPY=[
 // entry pattern, type question, budget question, skip, any type, sea view term
 'nb'=>['jeg vil kjøpe(?: (?:en )?bolig)?|jeg ønsker å kjøpe(?: (?:en )?bolig)?|jeg ser etter bolig','Hva slags bolig ser du etter?','Hvilket budsjett ser du for deg?','Vis boliger nå','Alle typer','havutsikt|sjøutsikt'],
 'en'=>['i want to buy(?: (?:a )?(?:home|property))?|i am looking for a home','What kind of property are you looking for?','What budget do you have in mind?','Show properties now','Any type','sea views?|ocean views?'],
 'es'=>['quiero comprar(?: (?:una )?vivienda)?|busco vivienda','¿Qué tipo de vivienda buscas?','¿Qué presupuesto tienes en mente?','Ver viviendas ahora','Todo tipo','vistas al mar'],
 'de'=>['ich möchte kaufen|ich möchte eine immobilie kaufen','Welche Art von Immobilie suchen Sie?','Welches Budget haben Sie im Sinn?','Jetzt Immobilien anzeigen','Alle Typen','meerblick'],
 'da'=>['jeg vil købe(?: (?:en )?bolig)?','Hvilken type bolig leder du efter?','Hvilket budget har du i tankerne?','Vis boliger nu','Alle typer','havudsigt'],
 'fi'=>['haluan ostaa(?: asunnon)?','Millaista asuntoa etsit?','Millaista budjettia olet ajatellut?','Näytä asunnot nyt','Kaikki asuntotyypit','merinäköala'],
 'fr'=>['je veux acheter(?: un bien)?|je souhaite acheter(?: un bien)?','Quel type de bien recherchez-vous ?','Quel budget envisagez-vous ?','Voir les biens maintenant','Tous les types','vue sur mer'],
 'nl'=>['ik wil kopen(?: een woning)?|ik wil een woning kopen','Welk type woning zoekt u?','Welk budget heeft u in gedachten?','Toon nu woningen','Alle typen','zeezicht'],
 'pl'=>['chcę kupić(?: nieruchomość)?','Jakiego typu nieruchomości szukasz?','Jaki budżet masz na myśli?','Pokaż nieruchomości teraz','Wszystkie typy','widok na morze'],
 'sv'=>['jag vill köpa(?: (?:en )?bostad)?','Vilken typ av bostad letar du efter?','Vilken budget har du tänkt dig?','Visa bostäder nu','Alla typer','havsutsikt'],
 'ru'=>['хочу купить(?: жильё| жилье| недвижимость)?|я хочу купить недвижимость','Какой тип жилья вы ищете?','На какой бюджет вы рассчитываете?','Показать объекты сейчас','Любой тип','вид на море']];
 public static function seaPattern():string{return implode('|',array_column(self::COPY,5));}
 public static function entry(string $message,string $locale):bool{return (bool)preg_match('~^(?:'.self::COPY[Locale::base($locale)][0].')[?.! ]*$~iu',trim($message));}
 public static function seaOnly(string $message):bool{return (bool)preg_match('~^(?:(?:med|with|con|mit|avec|met|z|с)\s+)?(?:'.self::seaPattern().')[?.! ]*$~iu',trim($message));}
 public static function skip(string $message,string $locale):bool{return rtrim(trim($message),'?.! ')===self::COPY[Locale::base($locale)][3];}
 public static function any(string $message,string $locale):bool{return rtrim(trim($message),'?.! ')===self::COPY[Locale::base($locale)][4];}
 public static function question(string $kind,string $locale,array $criteria=[]):string{
  $lang=Locale::base($locale);$text=self::COPY[$lang][$kind==='type'?1:2];
  if($lang==='nb'&&$kind==='type'&&($criteria['sea_view']??null)===true)return 'Havutsikt, skjønner. Hva slags bolig ser du etter?';
  if($lang==='nb'&&$kind==='budget'&&($criteria['type']??null)==='bungalow'&&($criteria['sea_view']??null)===true)return 'En bungalow med havutsikt, altså. Hvilket budsjett ser du for deg?';
  return $text;
 }
 public static function choices(string $kind,string $locale):array {
  $t=self::COPY[Locale::base($locale)];
  // Keep quick options minimal and include a direct search escape hatch.
  return $kind==='type'?[$t[4],$t[3]]:[$t[3]];
 }
 public static function bareBudget(string $text):?int {
  if(!preg_match('~^\s*(?:€\s*)?(\d{1,3}(?:[ .\x{00A0},]\d{3})+|\d{2,7})(?:\s*(k|tusen|thousand|tausend|mil|mille|duizend|tys\.?|тыс\.?|tuhatta))?\s*(?:€|eur|euro)?[.!?]?\s*$~iu',$text,$m))return null;
  $v=(int)preg_replace('~[ .\x{00A0},]~u','',$m[1]);if(!empty($m[2]))$v*=1000;
  return $v>=10000&&$v<=100000000?$v:null;
 }
}
