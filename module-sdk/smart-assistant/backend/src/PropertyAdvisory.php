<?php
declare(strict_types=1);
namespace WSET;
/** Evidence-only comparison for the currently displayed properties. No LLM, external API or inferred investment advice. */
final class PropertyAdvisory {
  private const PATTERNS = [
    'nb'=>'mest (?:mulig )?(?:bolig|plass|areal) for pengene|pris\s*(?:per|pr\.?|/)\s*(?:m²|m2|kvadratmeter)|kvadratmeterpris|nærmest (?:strand|sjø)|hvilken .*anbefal|hvilken av disse|hva ville du valgt|best verdi',
    'en'=>'best value|value for money|most (?:space|home|house) for (?:the )?money|price per (?:sqm|square metre|square meter|m2)|closest to (?:the )?beach|which .*recommend|which .*choose',
    'es'=>'más (?:casa|espacio) por (?:el )?dinero|relación calidad.precio|precio por (?:m²|metro cuadrado)|más cerca de la playa|cuál .*recomiend|cuál elegir',
    'de'=>'preis.leistung|mehr (?:wohnfläche|platz) fürs geld|quadratmeterpreis|preis pro (?:m²|quadratmeter)|näher am strand|welche .*empfehl',
    'da'=>'mest (?:bolig|plads) for pengene|pris pr\.? (?:m²|kvadratmeter)|tættest på stranden|hvilken .*anbefal',
    'fi'=>'eniten (?:asuntoa|tilaa) rahalla|neliöhinta|hinta per (?:m²|neliömetri)|lähimpänä rantaa|mitä .*suosittel',
    'fr'=>'meilleur rapport qualité.prix|plus (?:de surface|d.espace) pour (?:le même prix|son argent)|prix au (?:m²|mètre carré)|plus proche de la plage|lequel .*recommand',
    'nl'=>'meeste (?:woonruimte|ruimte) voor (?:je|het) geld|prijs per (?:m²|vierkante meter)|dichtst bij het strand|welke .*aanrad',
    'pl'=>'najwięcej (?:metrażu|powierzchni) za (?:te )?pieniądze|cena za (?:m²|metr kwadratowy)|najbliżej plaży|którą .*poleca|opłacaln',
    'sv'=>'mest (?:bostad|yta) för pengarna|pris per (?:m²|kvadratmeter)|närmast stranden|vilken .*rekommender',
    'ru'=>'больше (?:площади|жилья) за (?:эти )?деньги|цена за (?:м²|квадратный метр)|ближе (?:к морю|к пляжу)|какую .*рекоменду|выгоднее'
  ];
  private const BEACH = '~(?:strand|stranden|sjø|sjøen|beach|sea|playa|mar|strandnära|plage|stranden|plaży|мор[юя]|пляж|ranta|stranden)~iu';
  private const VALUE = '~(?:for pengene|kvadratmeterpris|pris\s*(?:per|pr\.?|/)\s*(?:m²|m2|kvadratmeter)|value for money|best value|per (?:sqm|square metr|m2)|por (?:el )?dinero|precio por|preis.leistung|quadratmeterpreis|for pengene|rahalla|neliöhinta|rapport qualité.prix|prix au|voor (?:je|het) geld|prijs per|za (?:te )?pieniądze|opłacaln|för pengarna|за (?:эти )?деньги|выгоднее)~iu';
  private const RECOMMEND = '~(?:anbefal|ville du valgt|recommend|choose|recomiend|empfehl|anbefal|suosittel|recommand|aanrad|poleca|rekommender|рекоменду)~iu';
  public static function isRequest(string $message,string $locale):bool {
    $locale=Locale::base($locale);
    $pattern=self::PATTERNS[$locale]??self::PATTERNS['en'];
    // Allow mixed-language questions; conservative union of explicit advisory phrases.
    return (bool)preg_match('~(?:'.$pattern.')~iu',$message)
      && ((bool)preg_match(self::VALUE,$message) || (bool)preg_match('~(?:nærmest|closest|más cerca|näher|tættest|lähimpänä|plus proche|dichtst|najbliżej|närmast|ближе)~iu',$message));
  }
  // Legacy internal entrypoint; use the same evidence rules as Comparison.
  public static function advise(string $message,string $locale,array $items):array {
    if(count($items)<2)return ['answer'=>Comparison::clarification($locale),'metrics'=>[],'recommended_id'=>null,'reason'=>'insufficient_results'];
    return Comparison::report($items,$locale)+['recommended_id'=>null,'reason'=>'evidence_only'];
  }
}
