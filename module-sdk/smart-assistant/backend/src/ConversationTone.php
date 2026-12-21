<?php
declare(strict_types=1);
namespace WSET;
final class ConversationTone {
  public static function matchIntro(string $locale,array $preferences,int $count):string {
    $lang=Locale::base($locale);
    $templates=[
      'nb'=>'Jeg har tatt hensyn til ønskene du nevnte. Her er %d boliger vi kan se nærmere på:',
      'en'=>'I have kept your preferences in mind. Here are %d properties worth a closer look:',
      'es'=>'He tenido en cuenta tus preferencias. Aquí tienes %d viviendas que podemos examinar:',
      'de'=>'Ich habe Ihre Wünsche berücksichtigt. Hier sind %d Immobilien für einen genaueren Blick:',
      'da'=>'Jeg har taget hensyn til dine ønsker. Her er %d boliger, vi kan se nærmere på:',
      'fi'=>'Otin toiveesi huomioon. Tässä on %d asuntoa tarkempaan tarkasteluun:',
      'fr'=>'J’ai tenu compte de vos préférences. Voici %d biens à examiner :',
      'nl'=>'Ik heb rekening gehouden met uw wensen. Hier zijn %d woningen om nader te bekijken:',
      'pl'=>'Uwzględniłem Twoje preferencje. Oto %d nieruchomości do sprawdzenia:',
      'sv'=>'Jag har tagit hänsyn till dina önskemål. Här är %d bostäder att titta närmare på:',
      'ru'=>'Я учёл ваши пожелания. Вот %d объектов, которые стоит рассмотреть:',
    ];
    return sprintf($templates[$lang]??$templates['en'],$count);
  }
  public static function alternatives(string $locale,string $label,int $count):string {
    $names=[
      'nb'=>['max_beach_m'=>'avstanden til stranden','pool'=>'kravet om basseng','type'=>'boligtypen','min_area_m2'=>'minstearealet','min_bedrooms'=>'antallet soverom','max_price'=>'pristaket','city'=>'området'],
      'en'=>['max_beach_m'=>'the beach distance','pool'=>'the pool requirement','type'=>'the property type','min_area_m2'=>'the floor-area requirement','min_bedrooms'=>'the bedroom requirement','max_price'=>'the price ceiling','city'=>'the location'],
      'es'=>['max_beach_m'=>'la distancia a la playa','pool'=>'el requisito de piscina','type'=>'el tipo de vivienda','min_bedrooms'=>'los dormitorios','max_price'=>'el presupuesto máximo','city'=>'la zona'],
      'de'=>['max_beach_m'=>'die Strandentfernung','pool'=>'die Pool-Anforderung','type'=>'den Immobilientyp','min_bedrooms'=>'die Zimmerzahl','max_price'=>'das Preislimit','city'=>'den Standort'],
      'da'=>['max_beach_m'=>'afstanden til stranden','pool'=>'kravet om pool','type'=>'boligtypen','min_bedrooms'=>'antal soveværelser','max_price'=>'prisgrænsen','city'=>'området'],
      'fi'=>['max_beach_m'=>'rantaetäisyyttä','pool'=>'allasvaatimusta','type'=>'asuntotyyppiä','min_bedrooms'=>'makuuhuoneiden määrää','max_price'=>'enimmäishintaa','city'=>'aluetta'],
      'fr'=>['max_beach_m'=>'la distance à la plage','pool'=>'le critère de piscine','type'=>'le type de bien','min_bedrooms'=>'le nombre de chambres','max_price'=>'le plafond de prix','city'=>'la zone'],
      'nl'=>['max_beach_m'=>'de afstand tot het strand','pool'=>'de zwembadwens','type'=>'het woningtype','min_bedrooms'=>'het aantal slaapkamers','max_price'=>'het prijsplafond','city'=>'de locatie'],
      'pl'=>['max_beach_m'=>'odległość od plaży','pool'=>'wymóg basenu','type'=>'typ nieruchomości','min_bedrooms'=>'liczbę sypialni','max_price'=>'limit ceny','city'=>'lokalizację'],
      'sv'=>['max_beach_m'=>'avståndet till stranden','pool'=>'poolkravet','type'=>'bostadstypen','min_bedrooms'=>'antal sovrum','max_price'=>'prisgränsen','city'=>'området'],
      'ru'=>['max_beach_m'=>'расстояние до пляжа','pool'=>'требование бассейна','type'=>'тип недвижимости','min_bedrooms'=>'число спален','max_price'=>'ценовой предел','city'=>'район'],
    ];
    $lang=Locale::base($locale);$label=$names[$lang][$label]??$label;
    $templates=[
      'nb'=>'Ingen boliger oppfyller alle kravene akkurat nå. Hvis vi justerer %s, finnes det %d mulige alternativer. Vil du se dem?',
      'en'=>'No homes match every requirement. If we relax %s, there are %d possible alternatives. Would you like to see them?',
      'es'=>'Ninguna vivienda cumple todos los requisitos. Si flexibilizamos %s, hay %d alternativas posibles. ¿Quieres verlas?',
      'de'=>'Keine Immobilie erfüllt alle Kriterien. Wenn wir %s lockern, gibt es %d Alternativen. Möchten Sie diese sehen?',
      'da'=>'Ingen boliger opfylder alle krav. Hvis vi ændrer %s, er der %d alternativer. Vil du se dem?',
      'fi'=>'Yksikään asunto ei täytä kaikkia ehtoja. Jos joustamme ehdosta %s, vaihtoehtoja on %d. Haluatko nähdä ne?',
      'fr'=>'Aucun bien ne remplit tous les critères. Si nous assouplissons %s, il existe %d alternatives. Voulez-vous les voir ?',
      'nl'=>'Geen woningen voldoen aan alle eisen. Als we %s versoepelen, zijn er %d alternatieven. Wilt u die zien?',
      'pl'=>'Żadna nieruchomość nie spełnia wszystkich warunków. Jeśli zmienimy %s, pojawi się %d alternatyw. Chcesz je zobaczyć?',
      'sv'=>'Inga bostäder uppfyller alla krav. Om vi ändrar %s finns det %d alternativ. Vill du se dem?',
      'ru'=>'Ни один объект не соответствует всем условиям. Если смягчить требование %s, найдётся %d вариантов. Показать их?',
    ];
    return sprintf($templates[Locale::base($locale)]??$templates['en'],$label,$count);
  }
  public static function conflict(string $locale):string {
    $messages=['nb'=>'Jeg oppfatter både «med basseng» og «uten basseng». Hva ønsker du at jeg skal søke etter?', 'en'=>'You mentioned both “with a pool” and “without a pool”. Which should I search for?', 'es'=>'Has mencionado «con piscina» y «sin piscina». ¿Qué prefieres?', 'de'=>'Sie haben sowohl „mit Pool“ als auch „ohne Pool“ genannt. Was bevorzugen Sie?', 'da'=>'Du har nævnt både med og uden pool. Hvad foretrækker du?', 'fi'=>'Mainitsit sekä uima-altaan että ilman allasta. Kumpaa haluat?', 'fr'=>'Vous avez indiqué à la fois « avec piscine » et « sans piscine ». Que préférez-vous ?', 'nl'=>'U noemde zowel met als zonder zwembad. Welke optie heeft uw voorkeur?', 'pl'=>'Wspomniano zarówno o basenie, jak i jego braku. Którą opcję wybrać?', 'sv'=>'Du nämnde både med och utan pool. Vilket föredrar du?', 'ru'=>'Вы указали и «с бассейном», и «без бассейна». Какой вариант выбрать?'];
    return $messages[Locale::base($locale)]??$messages['en'];
  }
}
