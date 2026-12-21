<?php
declare(strict_types=1);
namespace WSET;
/** Evidence-only, single-criterion alternatives. A proposal never changes the active search. */
final class AlternativeSearch {
 private const KEYS=['type','sea_view','pool_type','pool','max_beach_m','walking_beach','city','province','min_bedrooms','min_area_m2','listing_category'];
 // intro, no options, choice prompt, decline, stale, budget format, relaxation format, count, field names in KEYS order
 private const COPY=[
 'nb'=>['Jeg fant ingen boliger som oppfyller alle kravene.','Skal vi justere ett av ønskene?','Hvilket alternativ passer deg best?','Vi beholder kriteriene dine.','Treffene har endret seg. Vi beholder kriteriene dine.','Øk budsjettet til %s €','Fjern krav om %s','%d treff',['boligtype','havutsikt','bassengtype','basseng','strandavstand','gangavstand til stranden','sted','provins','antall soverom','areal','boligkategori']],
 'en'=>['I found no properties matching every requirement.','Shall we adjust one of your criteria?','Which option suits you best?','We will keep your criteria.','The results have changed. Your criteria are unchanged.','Raise budget to €%s','Remove %s requirement','%d matches',['property type','sea view','pool type','pool','beach distance','walking distance to beach','town','province','bedroom count','floor area','listing category']],
 'es'=>['No encontré viviendas que cumplan todos los requisitos.','¿Ajustamos uno de tus criterios?','¿Qué opción prefieres?','Mantenemos tus criterios.','Los resultados han cambiado. Tus criterios se mantienen.','Subir presupuesto a %s €','Quitar requisito de %s','%d resultados',['tipo de vivienda','vistas al mar','tipo de piscina','piscina','distancia a la playa','distancia a pie a la playa','localidad','provincia','dormitorios','superficie','categoría']],
 'de'=>['Ich habe keine Immobilie gefunden, die alle Kriterien erfüllt.','Möchten Sie ein Kriterium ändern?','Welche Option passt am besten?','Wir behalten Ihre Kriterien bei.','Die Ergebnisse haben sich geändert. Ihre Kriterien bleiben erhalten.','Budget auf %s € erhöhen','Kriterium %s entfernen','%d Treffer',['Immobilientyp','Meerblick','Pooltyp','Pool','Strandentfernung','Fußweg zum Strand','Ort','Provinz','Schlafzimmerzahl','Fläche','Angebotskategorie']],
 'da'=>['Jeg fandt ingen boliger, der opfylder alle krav.','Skal vi ændre ét af dine ønsker?','Hvilken mulighed passer dig bedst?','Vi beholder dine kriterier.','Resultaterne har ændret sig. Dine kriterier bevares.','Hæv budgettet til %s €','Fjern krav om %s','%d resultater',['boligtype','havudsigt','pooltype','pool','strandafstand','gåafstand til stranden','by','provins','antal soveværelser','areal','boligkategori']],
 'fi'=>['En löytänyt asuntoja, jotka täyttävät kaikki ehdot.','Muutetaanko yhtä hakuehtoa?','Mikä vaihtoehto sopii sinulle parhaiten?','Pidetään hakuehdot ennallaan.','Tulokset ovat muuttuneet. Hakuehdot säilyvät.','Nosta budjetti: %s €','Poista ehto: %s','%d osumaa',['asuntotyyppi','merinäköala','allastyyppi','uima-allas','rantaetäisyys','kävelymatka rannalle','paikkakunta','maakunta','makuuhuoneiden määrä','pinta-ala','asuntoluokka']],
 'fr'=>['Je n’ai trouvé aucun bien répondant à tous les critères.','Souhaitez-vous ajuster un critère ?','Quelle option vous convient le mieux ?','Nous conservons vos critères.','Les résultats ont changé. Vos critères sont conservés.','Augmenter le budget à %s €','Retirer le critère : %s','%d résultats',['type de bien','vue sur mer','type de piscine','piscine','distance à la plage','distance à pied à la plage','ville','province','nombre de chambres','surface','catégorie']],
 'nl'=>['Ik heb geen woningen gevonden die aan alle eisen voldoen.','Zullen we één criterium aanpassen?','Welke optie past het beste bij u?','We behouden uw criteria.','De resultaten zijn gewijzigd. Uw criteria blijven behouden.','Budget verhogen naar € %s','Eis verwijderen: %s','%d resultaten',['woningtype','zeezicht','zwembadtype','zwembad','strandafstand','loopafstand tot strand','plaats','provincie','aantal slaapkamers','oppervlakte','woningcategorie']],
 'pl'=>['Nie znalazłem nieruchomości spełniających wszystkie kryteria.','Czy zmienimy jedno kryterium?','Która opcja najbardziej Ci odpowiada?','Zachowujemy Twoje kryteria.','Wyniki się zmieniły. Kryteria pozostają bez zmian.','Zwiększ budżet do %s €','Usuń wymóg: %s','%d wyników',['typ nieruchomości','widok na morze','typ basenu','basen','odległość od plaży','dojście pieszo do plaży','miejscowość','prowincja','liczba sypialni','powierzchnia','kategoria']],
 'sv'=>['Jag hittade inga bostäder som uppfyller alla krav.','Ska vi ändra ett av dina önskemål?','Vilket alternativ passar dig bäst?','Vi behåller dina kriterier.','Resultaten har ändrats. Dina kriterier behålls.','Höj budgeten till %s €','Ta bort krav på %s','%d träffar',['bostadstyp','havsutsikt','pooltyp','pool','strandavstånd','gångavstånd till stranden','ort','provins','antal sovrum','yta','bostadskategori']],
 'ru'=>['Я не нашёл объектов, отвечающих всем требованиям.','Изменим один из критериев?','Какой вариант вам подходит?','Сохраним ваши критерии.','Результаты изменились. Ваши критерии сохранены.','Увеличить бюджет до %s €','Убрать требование: %s','%d результатов',['тип жилья','вид на море','тип бассейна','бассейн','расстояние до пляжа','пешая доступность пляжа','город','провинция','число спален','площадь','категория']]];
 private static function copy(string $locale):array{return self::COPY[Locale::base($locale)];}
 public static function proposals(PropertyRepository $repo,array $criteria):array {
  if(!$criteria)return [];
  $options=[];
  foreach(self::KEYS as $key){
   if(!array_key_exists($key,$criteria))continue;
   $next=$criteria;unset($next[$key]);
   $matches=$repo->search($next,PHP_INT_MAX);
   if($matches)$options[]=['key'=>$key,'criteria'=>$next,'count'=>count($matches)];
  }
  // Prefer a minimal, concrete ceiling, never remove the customer's budget entirely.
  $budget=null;
  if(isset($criteria['max_price'])&&is_numeric($criteria['max_price'])){
   $next=$criteria;unset($next['max_price']);$minimum=null;
   foreach($repo->search($next,PHP_INT_MAX) as $row){
    $p=$row['price_eur']??null;
    if(!is_numeric($p)||!is_finite((float)$p)||(float)$p<=(float)$criteria['max_price']||(float)$p>100000000)continue;
    $price=(int)ceil((float)$p);$minimum=$minimum===null?$price:min($minimum,$price);
   }
   if($minimum!==null){$next['max_price']=$minimum;$matches=$repo->search($next,PHP_INT_MAX);if($matches)$budget=['key'=>'max_price','criteria'=>$next,'count'=>count($matches)];}
  }
  // Offer at most three choices, not three listings. Reserve one slot for a viable budget option.
  $options=array_slice($options,0,$budget===null?3:2);
  if($budget!==null)$options[]=$budget;
  return $options;
 }
 public static function label(array $option,string $locale):string {
  $c=self::copy($locale);$key=$option['key'];
  $label=$key==='max_price'?sprintf($c[5],number_format((int)$option['criteria']['max_price'],0,'',' ')):sprintf($c[6],$c[8][array_search($key,self::KEYS,true)]);
  return $label.' ('.sprintf($c[7],$option['count']).')';
 }
 public static function choices(array $options,string $locale):array{return array_map(static fn($p)=>self::label($p,$locale),$options);}
 public static function answer(array $options,string $locale,string $extra=''):string {
  $c=self::copy($locale);$text=$c[0].$extra;
  if(!$options)return $text.' '.$c[1];
  return $text.' '.$c[2]."\n".implode("\n",array_map(static fn($s,$i)=>($i+1).'. '.$s,self::choices($options,$locale),array_keys($options)));
 }
 public static function selection(string $message,array $options,string $locale):?int {
  $m=mb_strtolower_compat(trim($message));
  foreach(self::choices($options,$locale) as $i=>$label)if($m===mb_strtolower_compat($label))return $i;
  if(preg_match('~^(?:alternativ|alternative|option|opción|opcion|variante|mulighed|vaihtoehto|optie|opcja|alternativ|вариант)\s*([1-3])[.! ]*$~iu',$m,$n)&&isset($options[(int)$n[1]-1]))return (int)$n[1]-1;
  return self::affirmative($m)&&count($options)===1?0:null;
 }
 public static function affirmative(string $message):bool{return (bool)preg_match('~^(?:ja|yes|sí|si|tak|да|ja takk|yes please|show them|vis dem|pokaż|покажи|kyllä|oui|graag|tak proszę)[!. ]*$~iu',trim($message));}
 public static function decline(string $message):bool{return (bool)preg_match('~^(?:nei|no|nej|nein|ei|non|nee|nie|нет|behold kriteriene|keep my criteria)[!. ]*$~iu',trim($message));}
 public static function note(string $locale,bool $stale=false):string{return self::copy($locale)[$stale?4:3];}
}
