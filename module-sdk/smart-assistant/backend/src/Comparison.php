<?php
declare(strict_types=1);
namespace WSET;
/** One evidence-only comparison path. Positions always refer to the last search/shortlist. */
final class Comparison {
    private const VERB='sammenlign|compare|comparar|compara|comparaison|comparez|vergleich\w*|sammenligne|vertaa|vergelij\w*|porówn\w*|jämför|сравн\w*';
    private const MARKER='(?:nr\.?|nummer|number|no\.?|n[úu]mero|n[°º]|numéro|numer|номер|nro\.?|#)';
    private const JOIN='(?:,|&|\+|og|and|y|und|ja|et|en|i|och|и|vs\.?|versus)';
    // Localized field labels; order is fixed and shared by all renderers.
    private const TEXT=[
      'nb'=>['Sammenligning','ikke oppgitt','Pris','Areal','Soverom','Bad','Basseng','Privat','Felles','Ja','Nei','Strandavstand','Laveste pris','Størst areal','Laveste pris per m²','Nærmest stranden','Lik verdi','Kan ikke avgjøres for alle valgte boliger.','Pris per m² krever dokumentert, sammenlignbart arealgrunnlag og gyldig pris for alle. Dette er ikke en verdivurdering.','Velg minst to ulike, gyldige bolignumre fra siste søkeliste (f.eks. 1 og 2).','En valgt bolig er ikke lenger tilgjengelig i katalogen. Gjør et nytt søk.','Boligkategori','Nybygg','Bruktbolig','Arealgrunnlag','Bygget areal','Bruksareal'],
      'en'=>['Comparison','not specified','Price','Area','Bedrooms','Bathrooms','Pool','Private','Shared','Yes','No','Beach distance','Lowest price','Largest area','Lowest price per m²','Closest to the beach','Tie','Cannot be determined for all selected properties.','Price per m² requires documented comparable area and valid prices for all. This is not a valuation.','Choose at least two distinct valid property numbers from the last search list (e.g. 1 and 2).','A selected property is no longer in the catalogue. Search again.','Listing category','New build','Resale','Area basis','Built area','Usable area'],
      'es'=>['Comparación','no indicado','Precio','Superficie','Dormitorios','Baños','Piscina','Privada','Comunitaria','Sí','No','Distancia a la playa','Precio más bajo','Mayor superficie','Menor precio por m²','Más cerca de la playa','Empate','No se puede determinar para todos los inmuebles seleccionados.','El precio por m² requiere superficies comparables documentadas y precios válidos. No es una tasación.','Elige al menos dos números distintos de la última lista (p. ej. 1 y 2).','Un inmueble seleccionado ya no está en el catálogo. Busca de nuevo.','Categoría','Obra nueva','Segunda mano','Tipo de superficie','Superficie construida','Superficie útil'],
      'de'=>['Vergleich','nicht angegeben','Preis','Fläche','Schlafzimmer','Bäder','Pool','Privat','Gemeinschaftlich','Ja','Nein','Strandentfernung','Niedrigster Preis','Größte Fläche','Niedrigster Preis pro m²','Am nächsten zum Strand','Gleichstand','Nicht für alle ausgewählten Immobilien bestimmbar.','Der Quadratmeterpreis erfordert vergleichbare dokumentierte Flächen und gültige Preise. Keine Wertermittlung.','Wählen Sie mindestens zwei verschiedene gültige Nummern der letzten Suchliste (z. B. 1 und 2).','Ein ausgewähltes Objekt fehlt im Katalog. Bitte erneut suchen.','Kategorie','Neubau','Bestand','Flächenbasis','Bebaute Fläche','Nutzfläche'],
      'da'=>['Sammenligning','ikke oplyst','Pris','Areal','Soveværelser','Badeværelser','Pool','Privat','Fælles','Ja','Nej','Strandafstand','Laveste pris','Størst areal','Laveste pris pr. m²','Tættest på stranden','Samme værdi','Kan ikke afgøres for alle valgte boliger.','Pris pr. m² kræver dokumenterede sammenlignelige arealer og gyldige priser. Dette er ikke en vurdering.','Vælg mindst to forskellige gyldige numre fra sidste søgeliste (fx 1 og 2).','En valgt bolig er ikke længere i kataloget. Søg igen.','Kategori','Nybyggeri','Brugt bolig','Arealgrundlag','Bygget areal','Brugsareal'],
      'fi'=>['Vertailu','ei ilmoitettu','Hinta','Pinta-ala','Makuuhuoneet','Kylpyhuoneet','Uima-allas','Yksityinen','Yhteinen','Kyllä','Ei','Etäisyys rannalle','Halvin hinta','Suurin pinta-ala','Alin neliöhinta','Lähimpänä rantaa','Tasatulos','Ei voida määrittää kaikille valituille kohteille.','Neliöhinta vaatii vertailukelpoiset dokumentoidut pinta-alat ja hinnat. Ei arviolausunto.','Valitse vähintään kaksi eri numeroa viimeisimmästä hakulistasta (esim. 1 ja 2).','Valittu kohde ei enää ole luettelossa. Tee uusi haku.','Kohdeluokka','Uudiskohde','Käytetty','Pinta-alan peruste','Rakennettu pinta-ala','Käyttöpinta-ala'],
      'fr'=>['Comparaison','non renseigné','Prix','Surface','Chambres','Salles de bain','Piscine','Privée','Commune','Oui','Non','Distance à la plage','Prix le plus bas','Plus grande surface','Prix au m² le plus bas','Le plus proche de la plage','Égalité','Impossible à déterminer pour tous les biens sélectionnés.','Le prix au m² exige des surfaces comparables documentées et des prix valides. Ce n’est pas une estimation.','Choisissez au moins deux numéros distincts de la dernière liste (p. ex. 1 et 2).','Un bien sélectionné a disparu du catalogue. Relancez la recherche.','Catégorie','Neuf','Ancien','Type de surface','Surface construite','Surface utile'],
      'nl'=>['Vergelijking','niet vermeld','Prijs','Oppervlakte','Slaapkamers','Badkamers','Zwembad','Privé','Gemeenschappelijk','Ja','Nee','Strandafstand','Laagste prijs','Grootste oppervlakte','Laagste prijs per m²','Dichtst bij het strand','Gelijk','Niet vast te stellen voor alle geselecteerde woningen.','Prijs per m² vereist gedocumenteerde vergelijkbare oppervlakten en geldige prijzen. Geen taxatie.','Kies minstens twee verschillende geldige nummers uit de laatste zoeklijst (bv. 1 en 2).','Een gekozen woning staat niet meer in de catalogus. Zoek opnieuw.','Categorie','Nieuwbouw','Bestaande bouw','Oppervlaktebasis','Bebouwde oppervlakte','Gebruiksoppervlakte'],
      'pl'=>['Porównanie','nie podano','Cena','Powierzchnia','Sypialnie','Łazienki','Basen','Prywatny','Wspólny','Tak','Nie','Odległość od plaży','Najniższa cena','Największa powierzchnia','Najniższa cena za m²','Najbliżej plaży','Remis','Nie można ustalić dla wszystkich wybranych obiektów.','Cena za m² wymaga porównywalnych udokumentowanych powierzchni i prawidłowych cen. To nie jest wycena.','Wybierz co najmniej dwa różne numery z ostatniej listy (np. 1 i 2).','Wybrany obiekt nie jest już w katalogu. Wyszukaj ponownie.','Kategoria','Nowe','Wtórne','Rodzaj powierzchni','Powierzchnia zabudowana','Powierzchnia użytkowa'],
      'sv'=>['Jämförelse','inte angivet','Pris','Yta','Sovrum','Badrum','Pool','Privat','Gemensam','Ja','Nej','Avstånd till strand','Lägsta pris','Störst yta','Lägsta pris per m²','Närmast stranden','Lika','Kan inte avgöras för alla valda bostäder.','Pris per m² kräver dokumenterade jämförbara ytor och giltiga priser. Detta är ingen värdering.','Välj minst två olika giltiga nummer från senaste söklistan (t.ex. 1 och 2).','En vald bostad finns inte längre i katalogen. Sök igen.','Kategori','Nyproduktion','Begagnad','Ytgrund','Byggd yta','Bruksyta'],
      'ru'=>['Сравнение','не указано','Цена','Площадь','Спальни','Ванные','Бассейн','Частный','Общий','Да','Нет','Расстояние до пляжа','Самая низкая цена','Наибольшая площадь','Наименьшая цена за м²','Ближе всего к пляжу','Равенство','Невозможно определить для всех выбранных объектов.','Цена за м² требует документированных сопоставимых площадей и действительных цен. Это не оценка стоимости.','Выберите не менее двух разных номеров из последнего списка (например, 1 и 2).','Выбранный объект отсутствует в каталоге. Повторите поиск.','Категория','Новостройка','Вторичное жильё','Тип площади','Площадь застройки','Полезная площадь'],
    ];
    public static function requested(string $message,string $locale,array $context):bool {
      if(preg_match('~\b(?:'.self::VERB.')\b~iu',$message)) return true;
      if(PropertyAdvisory::isRequest($message,$locale)) return true;
      if(!empty($context['last_property_ids']) && preg_match('~(?:mest for pengene|most for (?:the )?money|pris\s*(?:per|pr\.?|/)\s*m²|price per m²|nærmest stranden|closest to the beach)~iu',$message))return true;
      return !empty($context['last_property_ids']) && (bool)preg_match('~(?:hvilken|which|cuál|welche|vilken|hvilken|mikä|lequel|welke|któr|како).*(?:billigst|rimeligst|størst|cheapest|lowest|largest|más barato|mayor superficie|günstig|größ|billig|størst|halvin|suurin|moins cher|plus grand|goedkoop|grootst|najtań|największ|lägst|störst|дешев|больш|basseng|pool|piscina)~iu',$message);
    }
    /** Explicit numeric list is parsed as a whole; never silently drop invalid positions. */
    public static function select(string $message,array $context):array {
      $ids=array_values(array_filter((array)($context['last_property_ids']??[]),'is_string'));
      $prefix='(?:(?:bolig|property|home|vivienda)\s+)?(?:'.self::MARKER.'\s*)?';
      $list='\d+(?:\s*'.self::JOIN.'\s*'.$prefix.'\d+)*';
      $found=preg_match('~(?:'.self::VERB.')\s+(?:(?:bolig(?:ene|er)?|properties|property|homes?|viviendas?|immobilien|bostäder|objekte|biens|woningen|asuntoa|nieruchomości|объекты)\s+)?'.$prefix.'('.$list.')(?=\s|[.?!,;:]|$)~iu',$message,$m);
      if(!$found) $found=preg_match('~'.self::MARKER.'\s*('.$list.')(?=\s|[.?!,;:]|$)~iu',$message,$m);
      if($found){
        // Additional unexplained digits may be an unsupported selection; ask rather than compare a subset.
        $remainder=preg_replace('~(?:m2|m²|sqm)~iu','',str_replace($m[0],'',$message));
        if(preg_match('~\d~u',$remainder))return [];
        preg_match_all('~\d+~',$m[1],$numbers);
        $positions=array_values(array_unique(array_map('intval',$numbers[0])));
        if(count($positions)<2 || min($positions)<1 || max($positions)>count($ids))return [];
        return array_map(static fn($p)=>$ids[$p-1],$positions);
      }
      // Common ordinal pairs (first/third etc.) with explicit comparison wording.
      $ordinalGroups=[1=>'første|first|primera|primero|erste|ersten|första|ensimmäinen|premier|première|eerste|pierwsz\w*|перв\w*',2=>'andre|second|segunda|segundo|zweite|zweiten|andra|toinen|deuxième|tweede|drug\w*|втор\w*',3=>'tredje|third|tercera|tercero|dritte|dritten|kolmas|troisième|derde|trzec\w*|трет\w*'];
      if(preg_match('~\b(?:'.self::VERB.')\b~iu',$message)){
        preg_match_all('~\b(?:'.implode('|',$ordinalGroups).')\b~iu',$message,$ords);
        if($ords[0]){
          $positions=[];foreach($ords[0] as $ord)foreach($ordinalGroups as $n=>$pattern)if(preg_match('~^(?:'.$pattern.')$~iu',$ord))$positions[]=$n;
          if(preg_match('~\b(?:fjerde|fourth|quinta|cuarta|vierte|fjärde|femte|fifth|siste|last)\b~iu',$message))return [];
          $positions=array_values(array_unique($positions));
          if(count($positions)<2||max($positions)>count($ids))return [];
          return array_map(static fn($p)=>$ids[$p-1],$positions);
        }
      }
      // Do not broaden an unrecognized numbered/ordinal selection to all results.
      if(preg_match('~\d|\b(?:første|andre|tredje|first|second|third|primera|segunda|tercera|erste|zweite|dritte|första|andra|tredje)\b~iu',$message) && !preg_match('~(?:m2|m²|sqm)~iu',$message))return [];
      $all=(bool)preg_match('~\b(?:alle|all|todos|toutes|alla|kaikki|wszystkie|все)\b~iu',$message);
      $active=(array)($context['comparison_ids']??[]);
      if(!$all && count($active)>=2 && !array_diff($active,$ids))return $active;
      return count($ids)>=2?$ids:[];
    }
    public static function clarification(string $locale,bool $stale=false):string {return self::TEXT[Locale::base($locale)][$stale?20:19];}
    private static function number(mixed $v,bool $positive=false):?float {return is_numeric($v)&&is_finite((float)$v)&&(float)$v>=0&&(!$positive||(float)$v>0)?(float)$v:null;}
    private static function fmt(float $v):string {return rtrim(rtrim(number_format($v,2,',',' '),'0'),',');}
    public static function report(array $items,string $locale,array $searchIds=[]):array {
      $t=self::TEXT[Locale::base($locale)];$lines=[$t[0].':'];$metrics=[];$names=[];
      $bases=array_unique(array_map(static fn($p)=>$p['area_basis']??'',$items));
      $comparable=count($bases)===1 && in_array(reset($bases),['built','usable'],true);
      foreach($items as $i=>$p){
        $id=(string)$p['id'];$pos=array_search($id,$searchIds,true);$name=($pos===false?$i+1:$pos+1).'. '.$p['title'];$names[$i]=$name;
        $price=self::number($p['price_eur']??null,true);$area=self::number($p['area_m2']??null,true);$distance=self::number($p['distance_beach_m']??null);
        $ratio=$comparable&&$price!==null&&$area!==null?$price/$area:null;
        $metrics[]=['id'=>$id,'price_eur'=>$price,'area_m2'=>$area,'price_per_m2_eur'=>$ratio,'beach_distance_m'=>$distance];
        $show=static fn(?float $v,string $unit='')=>$v===null?$t[1]:self::fmt($v).$unit;
        $pool=match($p['pool_type']??null){'private'=>$t[7],'shared'=>$t[8],default=>match($p['pool']??null){true=>$t[9],false=>$t[10],default=>$t[1]}};
        $category=match($p['listing_category']??null){'new'=>$t[22],'resale'=>$t[23],default=>$t[1]};
        $basis=match($p['area_basis']??null){'built'=>$t[25],'usable'=>$t[26],default=>$t[1]};
        $lines[]=$name.' — '.($p['city']??'')."\n".implode(' · ',[$t[2].': '.$show($price,' €'),$t[3].': '.$show($area,' m²'),$t[24].': '.$basis,$t[4].': '.$show(self::number($p['bedrooms']??null)),$t[5].': '.$show(self::number($p['bathrooms']??null)),$t[6].': '.$pool,$t[21].': '.$category,$t[11].': '.$show($distance,' m'), '€/m²: '.$show($ratio)]);
      }
      $lines[]='';
      foreach(['price_eur'=>[12,false,' €'],'area_m2'=>[13,true,' m²'],'price_per_m2_eur'=>[14,false,' €/m²'],'beach_distance_m'=>[15,false,' m']] as $key=>[$label,$max,$unit]){
        $values=array_column($metrics,$key);
        // Comparing different area types as if equal is misleading, also for largest-area claims.
        if(in_array(null,$values,true)||($key==='area_m2'&&!$comparable)){$lines[]=$t[$label].': '.$t[17];continue;}
        $best=$max?max($values):min($values);$winners=[];
        foreach($values as $i=>$v)if($v===$best)$winners[]=$names[$i];
        $lines[]=$t[$label].': '.(count($winners)>1?$t[16].' — ':'').implode(' / ',$winners).' ('.self::fmt($best).$unit.').';
      }
      $lines[]=$t[18];
      return ['answer'=>implode("\n",$lines),'metrics'=>$metrics];
    }
    public static function summarize(array $items,string $locale):string {return count($items)<2?self::clarification($locale):self::report($items,$locale)['answer'];}
}
