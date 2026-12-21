<?php
declare(strict_types=1);
namespace WSET;
/** Shared evidence ranking for both search and follow-up advice. Hard filters are applied by the repository first. */
final class Recommendations {
  public static function isRequest(string $message):bool {
    return (bool)preg_match('~(?:hvilken (?:bolig|av disse)|hva (?:vil du|ville du) anbefal|hva anbefaler du|hva ville du valgt|hva passer (?:oss|meg)|anbefal (?:en |noen )?bolig|best for (?:oss|meg)|which (?:one|home|property) (?:would|do|suits|is best)|what would you recommend|recommend (?:a |some )?(?:home|propert)|suits us|cuál .*recomiend|qué .*recomiend|recomienda (?:una |algunas )?vivienda|mejor para nosotros|welche .*empfehl|was .*empfehl|hvilken .*anbefal|vad .*rekommender|vilken .*rekommender|mitä .*suosittel|mikä .*sopii|quel .*recommand|que .*recommand|welke .*aanrad|wat .*aanrad|którą .*poleca|co .*poleca|какую .*рекоменду|что .*посовет|лучше для нас)~iu',$message);
  }
  public static function rank(array $items,array $preferences,array $soft=[],array $hard=[]):array {
    // A hard criterion is never also a soft scoring criterion. Do not double-count a beach wish.
    if(!empty($preferences['near_beach'])&&!isset($hard['max_beach_m'])&&!isset($hard['walking_beach'])&&!isset($soft['max_beach_m'])&&!isset($soft['walking_beach']))$soft['max_beach_m']=1500;
    $soft=array_diff_key($soft,$hard);
    $ranked=[];
    foreach($items as $item) {
      $matched=[];$unknown=[];$unmet=[];
      foreach($soft as $key=>$value) {
        $state=PersonalizedProperty::evaluate($item,$key,$value);
        if($state===true)$matched[]=$key;
        elseif($state===false)$unmet[]=$key;
        else $unknown[]=$key;
      }
      foreach(['quiet','year_round'] as $key)if(!empty($preferences[$key]))$unknown[]=$key;
      $area=self::positive($item['area_m2']??null);
      if(!empty($preferences['space'])&&$area===null&&!in_array('min_area_m2',$unknown,true))$unknown[]='space';
      $ranked[]=['item'=>$item,'score'=>count($matched),'matched'=>$matched,'unknown'=>$unknown,'unmet'=>$unmet,
        'space'=>!empty($preferences['space'])?$area:null,'terrace'=>!empty($preferences['terrace_space'])?self::positive($item['terrace_m2']??null):null,'price'=>self::positive($item['price_eur']??null)];
    }
    // Explicit matches first. With equal matches, larger documented area only if requested, then known lower price.
    usort($ranked,static fn($a,$b)=>($b['score']<=>$a['score']) ?: (($b['space']??-1)<=>($a['space']??-1)) ?: (($b['terrace']??-1)<=>($a['terrace']??-1)) ?: (($a['price']??INF)<=>($b['price']??INF)) ?: strcmp((string)$a['item']['id'],(string)$b['item']['id']));
    return $ranked;
  }
  private static function positive(mixed $v):?float {return is_numeric($v)&&is_finite((float)$v)&&(float)$v>0?(float)$v:null;}
  private static function num(mixed $v):string {return rtrim(rtrim(number_format((float)$v,2,'.',' '),'0'),'.');}
  // Each locale has the same keys and the same evidence semantics. No invented descriptions.
  private const COPY=[
    'nb'=>['Her er en kortliste basert på registrerte boligdata.','Jeg har ikke nok dokumenterte ønsker til å kåre én bolig som best for deg.','Oppfylte ønsker','Ønsker ikke oppfylt','Ikke dokumentert','Pris','Soverom','Areal','Basseng','Privat basseng','Felles basseng','Gangavstand til strand','Strandavstand','Boligtype','Rolig område','Helårstilbud','Plass','Nei','Ja','Kravene er beholdt.','Oppgi gjerne makspris, ønsket område eller antall soverom, så kan vi snevre inn søket.','Du kan be meg sammenligne boligene eller endre et kriterium.'],
    'en'=>['Here is a shortlist based on recorded listing data.','There is not enough documented preference evidence to name one best home for you.','Matched wishes','Unmet wishes','Not documented','Price','Bedrooms','Area','Pool','Private pool','Shared pool','Walking distance to beach','Beach distance','Property type','Quiet area','Year-round services','Space','No','Yes','Your requirements are retained.','Tell me your maximum price, preferred area or number of bedrooms to narrow the search.','You can ask me to compare these homes or change a criterion.'],
    'es'=>['Esta selección se basa en los datos de los anuncios.','No hay suficientes preferencias documentadas para elegir una vivienda como la mejor para ti.','Preferencias cumplidas','Preferencias no cumplidas','Sin documentar','Precio','Dormitorios','Superficie','Piscina','Piscina privada','Piscina comunitaria','A pie de la playa','Distancia a la playa','Tipo de vivienda','Zona tranquila','Servicios todo el año','Espacio','No','Sí','Se mantienen tus requisitos.','Indica el precio máximo, la zona o el número de dormitorios para afinar la búsqueda.','Puedes pedirme que compare estas viviendas o cambiar un criterio.'],
    'de'=>['Diese Auswahl beruht auf den erfassten Angebotsdaten.','Für eine eindeutige persönliche Empfehlung fehlen ausreichend belegte Wünsche.','Erfüllte Wünsche','Nicht erfüllte Wünsche','Nicht dokumentiert','Preis','Schlafzimmer','Fläche','Pool','Privatpool','Gemeinschaftspool','Strand zu Fuß erreichbar','Strandentfernung','Immobilientyp','Ruhige Lage','Ganzjährige Angebote','Platz','Nein','Ja','Ihre Anforderungen bleiben erhalten.','Nennen Sie Ihren Höchstpreis, Wunschort oder die Schlafzimmerzahl, um die Suche einzugrenzen.','Sie können die Immobilien vergleichen oder ein Kriterium ändern.'],
    'da'=>['Her er en kortliste baseret på registrerede boligdata.','Der er ikke nok dokumenterede ønsker til at udpege én bolig som bedst for dig.','Opfyldte ønsker','Ikke opfyldte ønsker','Ikke dokumenteret','Pris','Soveværelser','Areal','Pool','Privat pool','Fælles pool','Gåafstand til strand','Strandafstand','Boligtype','Roligt område','Helårstilbud','Plads','Nej','Ja','Dine krav er bevaret.','Angiv gerne makspris, ønsket område eller antal soveværelser.','Du kan bede mig sammenligne boligerne eller ændre et kriterium.'],
    'fi'=>['Tässä on ilmoitustietoihin perustuva valikoima.','Vahvistettuja toiveita ei ole riittävästi yhden parhaan asunnon valintaan.','Täyttyvät toiveet','Täyttymättömät toiveet','Ei vahvistettu','Hinta','Makuuhuoneet','Pinta-ala','Uima-allas','Oma uima-allas','Yhteinen uima-allas','Kävelymatka rannalle','Etäisyys rannalle','Asuntotyyppi','Rauhallinen alue','Ympärivuotiset palvelut','Tila','Ei','Kyllä','Vaatimuksesi säilyvät.','Kerro enimmäishinta, haluttu alue tai makuuhuoneiden määrä.','Voit pyytää asuntojen vertailua tai muuttaa hakuehtoa.'],
    'fr'=>['Voici une sélection fondée sur les données des annonces.','Les préférences confirmées ne suffisent pas pour désigner un seul bien comme le meilleur pour vous.','Préférences satisfaites','Préférences non satisfaites','Non documenté','Prix','Chambres','Surface','Piscine','Piscine privée','Piscine commune','Plage à pied','Distance de la plage','Type de bien','Quartier calme','Services toute l’année','Espace','Non','Oui','Vos exigences sont conservées.','Indiquez votre prix maximum, la zone ou le nombre de chambres souhaités.','Vous pouvez demander une comparaison ou modifier un critère.'],
    'nl'=>['Hier is een selectie op basis van de vastgelegde woninggegevens.','Er zijn onvoldoende bevestigde voorkeuren om één woning als beste aan te wijzen.','Vervulde wensen','Niet vervulde wensen','Niet gedocumenteerd','Prijs','Slaapkamers','Oppervlakte','Zwembad','Privézwembad','Gedeeld zwembad','Strand op loopafstand','Afstand tot strand','Woningtype','Rustige omgeving','Voorzieningen het hele jaar','Ruimte','Nee','Ja','Uw eisen blijven behouden.','Geef uw maximumprijs, gewenste gebied of aantal slaapkamers op.','U kunt woningen laten vergelijken of een criterium aanpassen.'],
    'pl'=>['Oto krótka lista na podstawie danych z ogłoszeń.','Brakuje potwierdzonych preferencji, aby wskazać jedną najlepszą nieruchomość.','Spełnione preferencje','Niespełnione preferencje','Brak danych','Cena','Sypialnie','Powierzchnia','Basen','Prywatny basen','Wspólny basen','Plaża w zasięgu spaceru','Odległość od plaży','Typ nieruchomości','Spokojna okolica','Usługi całoroczne','Przestrzeń','Nie','Tak','Twoje wymagania pozostają bez zmian.','Podaj maksymalną cenę, obszar lub liczbę sypialni.','Możesz poprosić o porównanie lub zmienić kryterium.'],
    'sv'=>['Här är ett urval baserat på registrerade bostadsuppgifter.','Det finns inte tillräckligt med bekräftade önskemål för att utse en bostad som bäst för dig.','Uppfyllda önskemål','Ej uppfyllda önskemål','Inte dokumenterat','Pris','Sovrum','Yta','Pool','Privat pool','Gemensam pool','Gångavstånd till strand','Strandavstånd','Bostadstyp','Lugnt område','Året runt-service','Utrymme','Nej','Ja','Dina krav är oförändrade.','Ange gärna maxpris, önskat område eller antal sovrum.','Du kan be mig jämföra bostäderna eller ändra ett kriterium.'],
    'ru'=>['Подборка основана на данных объявлений.','Недостаточно подтверждённых предпочтений, чтобы назвать один объект лучшим для вас.','Соответствует пожеланиям','Не соответствует пожеланиям','Нет подтверждённых данных','Цена','Спальни','Площадь','Бассейн','Частный бассейн','Общий бассейн','До пляжа пешком','Расстояние до пляжа','Тип жилья','Тихий район','Круглогодичные услуги','Пространство','Нет','Да','Ваши требования сохранены.','Укажите максимальную цену, район или число спален.','Можно сравнить эти объекты или изменить критерий.']
  ];
  private const ORDER=[
    'nb'=>'Jeg prioriterer dokumenterte ønsker. Ved like mange treff prioriteres større areal hvis du ønsker plass, deretter lavere oppgitt pris.',
    'en'=>'Documented preferences come first. Ties are sorted by larger area if space matters, then by lower known price.',
    'es'=>'Priorizo las preferencias documentadas. En caso de empate, mayor superficie si buscas espacio y después menor precio conocido.',
    'de'=>'Belegte Wünsche haben Vorrang. Bei Gleichstand folgt bei Platzwunsch die größere Fläche, dann der niedrigere bekannte Preis.',
    'da'=>'Dokumenterede ønsker prioriteres. Ved lighed vælges større areal, hvis plads ønskes, derefter lavere kendt pris.',
    'fi'=>'Vahvistetut toiveet ovat etusijalla. Tasatilanteessa painotetaan suurempaa pinta-alaa, jos tilaa toivotaan, ja sitten alempaa tiedossa olevaa hintaa.',
    'fr'=>'Les préférences documentées priment. À égalité, la surface supérieure est privilégiée si vous souhaitez de l’espace, puis le prix connu le plus bas.',
    'nl'=>'Vastgelegde wensen gaan voor. Bij gelijke scores volgt bij een ruimtewens de grotere oppervlakte en daarna de lagere bekende prijs.',
    'pl'=>'Pierwszeństwo mają potwierdzone preferencje. Przy remisie liczy się większa powierzchnia, jeśli jest pożądana, a następnie niższa znana cena.',
    'sv'=>'Dokumenterade önskemål prioriteras. Vid lika resultat väljs större yta om utrymme önskas, sedan lägre känt pris.',
    'ru'=>'В первую очередь учитываются подтверждённые пожелания. При равенстве — большая площадь, если она важна, затем меньшая известная цена.'
  ];
  public static function explain(array $ranked,array $preferences,string $locale,array $hard=[],array $soft=[],array $positions=[]):string {
    if(!$ranked)return Locale::phrase($locale,'none');
    $t=self::COPY[Locale::base($locale)]??self::COPY['en'];
    $lines=[$t[0]];
    if($hard)$lines[]=$t[19];
    $terraceLabel=['nb'=>'Terrasse','en'=>'Terrace','es'=>'Terraza','de'=>'Terrasse','da'=>'Terrasse','fi'=>'Terassi','fr'=>'Terrasse','nl'=>'Terras','pl'=>'Taras','sv'=>'Terrass','ru'=>'Терраса'][Locale::base($locale)];
    $hasEvidence=false;
    foreach($ranked as $row)if($row['matched']||$row['space']!==null||($row['terrace']??null)!==null){$hasEvidence=true;break;}
    if(!$hasEvidence)$lines[]=$t[1];
    else $lines[]=self::ORDER[Locale::base($locale)]??self::ORDER['en'];
    $labels=['pool'=>$t[8],'pool_type'=>$t[8],'walking_beach'=>$t[11],'max_beach_m'=>$t[12],'min_bedrooms'=>$t[6],'min_area_m2'=>$t[7],'type'=>$t[13],'quiet'=>$t[14],'year_round'=>$t[15],'space'=>$t[16]];
    foreach($ranked as $i=>$row) {
      $p=$row['item'];$facts=[];
      $facts[]=$t[5].': '.($row['price']===null?$t[4]:self::num($row['price']).' €');
      if(isset($p['bedrooms'])&&is_numeric($p['bedrooms'])&&is_finite((float)$p['bedrooms'])&&$p['bedrooms']>=0)$facts[]=$t[6].': '.self::num($p['bedrooms']);
      elseif(isset($hard['min_bedrooms'])||isset($soft['min_bedrooms']))$facts[]=$t[6].': '.$t[4];
      $area=self::positive($p['area_m2']??null);
      if($area!==null)$facts[]=$t[7].': '.self::num($area).' m²';
      elseif(!empty($preferences['space'])||isset($soft['min_area_m2']))$facts[]=$t[7].': '.$t[4];
      if(in_array($p['pool_type']??null,['private','shared'],true))$facts[]=$p['pool_type']==='private'?$t[9]:$t[10];
      elseif(is_bool($p['pool']??null))$facts[]=$t[8].': '.($p['pool']?$t[18]:$t[17]);
      if(isset($p['distance_beach_m'])&&is_numeric($p['distance_beach_m'])&&is_finite((float)$p['distance_beach_m'])&&$p['distance_beach_m']>=0)$facts[]=$t[12].': '.self::num($p['distance_beach_m']).' m';
      if(!empty($preferences['terrace_space']))$facts[]=$terraceLabel.': '.(($row['terrace']??null)===null?$t[4]:self::num($row['terrace']).' m²');
      if(is_bool($p['walking_beach']??null))$facts[]=$t[11].': '.($p['walking_beach']?$t[18]:$t[17]);
      if(isset($p['city'])&&trim((string)$p['city'])!=='')array_unshift($facts,(string)$p['city']);
      $lines[]=($positions[$p['id']]??($i+1)).'. '.str_replace(["\r","\n"],' ',(string)$p['title']).' — '.implode(' · ',$facts).'.';
      foreach(['matched'=>2,'unmet'=>3,'unknown'=>4] as $key=>$label) {
        $values=[];
        foreach($row[$key] as $feature){
          $name=$labels[$feature]??$feature;
          if($feature==='type'&&isset($soft[$feature]))$name.=': '.$soft[$feature];
          if($feature==='pool_type'&&isset($soft[$feature]))$name=$soft[$feature]==='private'?$t[9]:$t[10];
          if($feature==='pool'&&isset($soft[$feature]))$name.=': '.($soft[$feature]?$t[18]:$t[17]);
          if(in_array($feature,['min_bedrooms','min_area_m2','max_beach_m'],true)&&isset($soft[$feature]))$name.=' '.($feature==='max_beach_m'?'≤ ':'≥ ').self::num($soft[$feature]).($feature==='max_beach_m'?' m':($feature==='min_area_m2'?' m²':''));
          $values[]=$name;
        }
        if($values)$lines[]=$t[$label].': '.implode(', ',$values).'.';
      }
    }
    if(!empty($preferences['terrace_space']))$lines[]=$terraceLabel.': '.(['nb'=>'Større dokumentert terrasse prioriteres ved ellers like treff; ingen fast grense for stor terrasse er antatt.','en'=>'Larger documented terraces break otherwise equal matches; no fixed size is assumed.','es'=>'Se prioriza una terraza documentada mayor en caso de empate; no se presupone un tamaño mínimo.','de'=>'Bei sonst gleichen Treffern zählt die größere dokumentierte Terrasse; keine Mindestgröße wird angenommen.'][Locale::base($locale)]??'');
    $lines[]=$hasEvidence?$t[21]:$t[20];
    return implode("\n",$lines);
  }
}
