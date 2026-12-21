<?php
declare(strict_types=1);
namespace WSET;
/** Local, deliberately bounded dialogue classification. Never treats a property fact question as a new search filter. */
final class ContextDialogue {
  public static function factQuestion(string $message,array $context):array {
    if (empty($context['last_property_ids'])) return [];
    $text=trim($message);
    // Explicitly addressed question or a follow-up about an already focused listing.
    $addressed=(bool)preg_match('~(?:\bden\b|\bdenne\b|\bdet\b|\bden\s+(?:første|andre|tredje)\b|\bthe\s+(?:first|second|third|other)\b|\bit\b|\bthat\b|\bthis\b|\besa?\b|\bpierwsz|\bdrug|\bэтот|\bэта|\bперв|\bвтор|bolig\s*\d+|nummer\s*\d+|nr\.?\s*\d+|DEMO-\d+)~iu',$text);
    $question=(bool)preg_match('~\?|^(?:har|er|hva|hvor|kan|does|is|what|how|has|tell|cuánto|cuánt|tiene|está|czy|ile|jak|есть|сколько|какая|какой|wie|hat|combien|a-t-il|finns|hur|onko|kuinka)\b~iu',$text);
    if (!$question || (!$addressed && empty($context['focused_property_id']))) return [];
    // A bare category-switch follow-up is a search, even after opening a specific listing.
    if(preg_match('~^(?:hva med|what about)\s+(?:en |a )?(?:bruktbolig(?:er)?|brukt bolig(?:er)?|nybygg|resale(?: homes?)?|new builds?)(?:\s+(?:i stedet|instead))?[?.! ]*$~iu',$text))return [];
    // Search commands must never become fact questions.
    if(preg_match('~\b(?:finn|søk|vis boliger|search|find|show homes|busco|buscar|szukam|ищу|найти)\b~iu',$text)) return [];
    $topics=[
      'price'=>'\bpris\b|koster|kostnad|price|cost|precio|cuesta|preis|prix|cena|koszt|цена|стоит|hinta|pris',
      'area'=>'størrelse|areal|kvadrat|m²|m2|stor er|size|area|square|superficie|fläche|oppervlakte|powierzch|площад|yta|pinta',
      'bedrooms'=>'soverom|sovrum|soveværel|bedroom|dormitorio|schlafzimmer|chambre|slaapkamer|sypial|спальн|makuuhuon',
      'bathrooms'=>'\bbad\b|bathroom|baño|badezimmer|salle de bain|badkamer|łazien|ванн|kylpyhuon',
      'pool'=>'basseng|\bpool\b|piscina|schwimmbad|piscine|zwembad|basen|бассейн|бассейном|uima-allas',
      'beach'=>'strand|sjøen|havet|beach|sea\b|playa|mar\b|plage|meer\b|stranden|plaży|моря|пляж|rannall',
    ];
    $found=[];
    foreach($topics as $key=>$pattern) if(preg_match('~(?:'.$pattern.')~iu',$text)) $found[]=$key;
    { // Additional explicit Norwegian fact topics; values remain source-bound.
      if(preg_match('~privat basseng|felles basseng~iu',$text)){$found=array_values(array_diff($found,['pool']));$found[]='pool_type';}
      if(preg_match('~nybygg|bruktbolig~iu',$text))$found[]='listing_category';
      if(preg_match('~havutsikt|sjøutsikt~iu',$text))$found[]='sea_view';
    }
    return array_slice($found,0,4);
  }
  public static function fact(array $item,string $field,string $locale):string {
    $language=Locale::base($locale);
    $terms=[
      'nb'=>['price'=>'Prisen er %s €.','area'=>'Boligen er på %s m².','bedrooms'=>'Boligen har %s soverom.','bathrooms'=>'Boligen har %s bad.','pool_yes'=>'Ja, boligen har basseng.','pool_no'=>'Nei, boligen har ikke basseng.','beach'=>'Det er %s meter til stranden.'],
      'en'=>['price'=>'The price is €%s.','area'=>'The property has %s m² of floor area.','bedrooms'=>'It has %s bedrooms.','bathrooms'=>'It has %s bathrooms.','pool_yes'=>'Yes, it has a pool.','pool_no'=>'No, it does not have a pool.','beach'=>'It is %s metres from the beach.'],
      'es'=>['price'=>'El precio es de %s €.','area'=>'La superficie es de %s m².','bedrooms'=>'Tiene %s dormitorios.','bathrooms'=>'Tiene %s baños.','pool_yes'=>'Sí, tiene piscina.','pool_no'=>'No, no tiene piscina.','beach'=>'Está a %s metros de la playa.'],
      'de'=>['price'=>'Der Preis beträgt %s €.','area'=>'Die Wohnfläche beträgt %s m².','bedrooms'=>'Es gibt %s Schlafzimmer.','bathrooms'=>'Es gibt %s Bäder.','pool_yes'=>'Ja, es gibt einen Pool.','pool_no'=>'Nein, es gibt keinen Pool.','beach'=>'Die Entfernung zum Strand beträgt %s Meter.'],
      'da'=>['price'=>'Prisen er %s €.','area'=>'Boligen er på %s m².','bedrooms'=>'Den har %s soveværelser.','bathrooms'=>'Den har %s badeværelser.','pool_yes'=>'Ja, den har pool.','pool_no'=>'Nej, den har ikke pool.','beach'=>'Der er %s meter til stranden.'],
      'fi'=>['price'=>'Hinta on %s €.','area'=>'Pinta-ala on %s m².','bedrooms'=>'Asunnossa on %s makuuhuonetta.','bathrooms'=>'Asunnossa on %s kylpyhuonetta.','pool_yes'=>'Kyllä, kohteessa on uima-allas.','pool_no'=>'Ei, kohteessa ei ole uima-allasta.','beach'=>'Rannalle on %s metriä.'],
      'fr'=>['price'=>'Le prix est de %s €.','area'=>'La surface est de %s m².','bedrooms'=>'Il y a %s chambres.','bathrooms'=>'Il y a %s salles de bain.','pool_yes'=>'Oui, le bien possède une piscine.','pool_no'=>'Non, il ne possède pas de piscine.','beach'=>'La plage se trouve à %s mètres.'],
      'nl'=>['price'=>'De prijs is %s €.','area'=>'De oppervlakte is %s m².','bedrooms'=>'Er zijn %s slaapkamers.','bathrooms'=>'Er zijn %s badkamers.','pool_yes'=>'Ja, de woning heeft een zwembad.','pool_no'=>'Nee, de woning heeft geen zwembad.','beach'=>'Het strand ligt op %s meter.'],
      'pl'=>['price'=>'Cena wynosi %s €.','area'=>'Powierzchnia wynosi %s m².','bedrooms'=>'Nieruchomość ma %s sypialnie.','bathrooms'=>'Nieruchomość ma %s łazienki.','pool_yes'=>'Tak, nieruchomość ma basen.','pool_no'=>'Nie, nieruchomość nie ma basenu.','beach'=>'Do plaży jest %s metrów.'],
      'sv'=>['price'=>'Priset är %s €.','area'=>'Bostaden är %s m².','bedrooms'=>'Den har %s sovrum.','bathrooms'=>'Den har %s badrum.','pool_yes'=>'Ja, den har pool.','pool_no'=>'Nej, den har inte pool.','beach'=>'Det är %s meter till stranden.'],
      'ru'=>['price'=>'Цена составляет %s €.','area'=>'Площадь составляет %s м².','bedrooms'=>'В объекте %s спален.','bathrooms'=>'В объекте %s ванных комнат.','pool_yes'=>'Да, бассейн есть.','pool_no'=>'Нет, бассейна нет.','beach'=>'До пляжа %s метров.'],
    ];
    $unknown=['nb'=>'Denne opplysningen er ikke oppgitt i boligdataene.','en'=>'This information is not specified in the property data.','es'=>'Este dato no consta en la ficha del inmueble.','de'=>'Diese Angabe ist nicht in den Objektdaten enthalten.','da'=>'Denne oplysning er ikke angivet.','fi'=>'Tietoa ei ole ilmoitettu.','fr'=>'Cette information n’est pas renseignée.','nl'=>'Deze informatie is niet vermeld.','pl'=>'Nie podano tej informacji.','sv'=>'Denna uppgift är inte angiven.','ru'=>'Эти сведения не указаны.'][$language];
    if($field==='pool_type')return match($item['pool_type']??null){'private'=>$language==='nb'?'Boligen har dokumentert privat basseng.':($language==='en'?'The property has a documented private pool.':$unknown),'shared'=>$language==='nb'?'Boligen har dokumentert felles basseng.':($language==='en'?'The property has a documented communal pool.':$unknown),default=>$unknown};
    if($field==='listing_category')return match($item['listing_category']??null){'new'=>$language==='nb'?'Boligen er registrert som nybygg.':($language==='en'?'The property is listed as a new build.':$unknown),'resale'=>$language==='nb'?'Boligen er registrert som bruktbolig.':($language==='en'?'The property is listed as resale.':$unknown),default=>$unknown};
    if($field==='sea_view')return ($item['sea_view']??null)===true?(['nb'=>'Annonsen oppgir havutsikt.','en'=>'The listing specifies sea views.'][$language]??$unknown):$unknown;
    $map=['price'=>'price_eur','area'=>'area_m2','bedrooms'=>'bedrooms','bathrooms'=>'bathrooms','beach'=>'distance_beach_m'];
    if($field==='pool') return is_bool($item['pool']??null)?$terms[$language][$item['pool']?'pool_yes':'pool_no']:$unknown;
    $value=$item[$map[$field]]??null;
    if($value===null) return $unknown;
    return sprintf($terms[$language][$field],number_format((int)$value,0,'',' '));
  }
  public static function preface(string $locale,int $turn):string {
    $prefix=[
      'nb'=>['Jeg fant %d boliger som passer:','Her er %d aktuelle boliger:'],
      'en'=>['I found %d matching properties:','Here are %d suitable listings:'],
      'es'=>['He encontrado %d viviendas:','Aquí tienes %d opciones:'],
      'de'=>['Ich habe %d passende Immobilien gefunden:','Hier sind %d passende Angebote:'],
      'da'=>['Jeg fandt %d boliger:','Her er %d relevante boliger:'],
      'fi'=>['Löysin %d sopivaa asuntoa:','Tässä on %d vaihtoehtoa:'],
      'fr'=>['J’ai trouvé %d biens:','Voici %d options adaptées :'],
      'nl'=>['Ik vond %d passende woningen:','Hier zijn %d opties:'],
      'pl'=>['Znalazłem %d nieruchomości:','Oto %d pasujących ofert:'],
      'sv'=>['Jag hittade %d bostäder:','Här är %d lämpliga bostäder:'],
      'ru'=>['Найдено объектов: %d.','Вот подходящие варианты: %d.'],
    ];
    $lines=$prefix[Locale::base($locale)]??$prefix['en'];
    return $lines[$turn%count($lines)];
  }
}
