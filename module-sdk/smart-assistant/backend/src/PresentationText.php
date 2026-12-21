<?php
declare(strict_types=1);
namespace WSET;
/** Human-readable presentation within the existing v1 text field. No new public keys. */
final class PresentationText {
    // criteria heading, preferences heading, card references heading, city, type, category, min/max price, area, bedrooms, pool, distance, walking, yes/no, private/shared, new/resale, apartment/villa/townhouse
    private const COPY=[
      'nb'=>['Aktive krav','Ønsker','Boligkort','Område','Boligtype','Kategori','Minst','Maks','Areal','Soverom','Basseng','Strandavstand','Gangavstand til strand','Ja','Nei','Privat','Felles','Nybygg','Bruktbolig','Leilighet','Villa','Rekkehus'],
      'en'=>['Active requirements','Preferences','Property cards','Location','Property type','Category','Min','Max','Area','Bedrooms','Pool','Beach distance','Walking distance to beach','Yes','No','Private','Shared','New build','Resale','Apartment','Villa','Townhouse'],
      'es'=>['Requisitos activos','Preferencias','Fichas de inmuebles','Zona','Tipo','Categoría','Mín','Máx','Superficie','Dormitorios','Piscina','Distancia a la playa','A pie a la playa','Sí','No','Privada','Comunitaria','Obra nueva','Segunda mano','Piso','Villa','Adosado'],
      'de'=>['Aktive Anforderungen','Wünsche','Immobilienkarten','Ort','Immobilientyp','Kategorie','Min','Max','Fläche','Schlafzimmer','Pool','Strandentfernung','Fußweg zum Strand','Ja','Nein','Privat','Gemeinschaftlich','Neubau','Bestand','Wohnung','Villa','Reihenhaus'],
      'da'=>['Aktive krav','Ønsker','Boligkort','Område','Boligtype','Kategori','Min','Maks','Areal','Soveværelser','Pool','Strandafstand','Gåafstand til strand','Ja','Nej','Privat','Fælles','Nybyggeri','Brugt bolig','Lejlighed','Villa','Rækkehus'],
      'fi'=>['Aktiiviset vaatimukset','Toiveet','Asuntokortit','Alue','Asuntotyyppi','Luokka','Min','Maks','Pinta-ala','Makuuhuoneet','Uima-allas','Etäisyys rannalle','Kävelymatka rannalle','Kyllä','Ei','Yksityinen','Yhteinen','Uudiskohde','Käytetty','Asunto','Villa','Rivitalo'],
      'fr'=>['Critères actifs','Préférences','Fiches des biens','Zone','Type de bien','Catégorie','Min','Max','Surface','Chambres','Piscine','Distance à la plage','Plage à pied','Oui','Non','Privée','Commune','Neuf','Ancien','Appartement','Villa','Maison mitoyenne'],
      'nl'=>['Actieve eisen','Voorkeuren','Woningkaarten','Gebied','Woningtype','Categorie','Min','Max','Oppervlakte','Slaapkamers','Zwembad','Strandafstand','Loopafstand tot strand','Ja','Nee','Privé','Gemeenschappelijk','Nieuwbouw','Bestaande bouw','Appartement','Villa','Rijtjeshuis'],
      'pl'=>['Aktywne wymagania','Preferencje','Karty nieruchomości','Obszar','Typ','Kategoria','Min','Maks','Powierzchnia','Sypialnie','Basen','Odległość od plaży','Pieszo do plaży','Tak','Nie','Prywatny','Wspólny','Nowe','Wtórne','Mieszkanie','Willa','Szeregowiec'],
      'sv'=>['Aktiva krav','Önskemål','Bostadskort','Område','Bostadstyp','Kategori','Min','Max','Yta','Sovrum','Pool','Strandavstånd','Gångavstånd till strand','Ja','Nej','Privat','Gemensam','Nyproduktion','Begagnad','Lägenhet','Villa','Radhus'],
      'ru'=>['Активные требования','Пожелания','Карточки объектов','Район','Тип жилья','Категория','Мин','Макс','Площадь','Спальни','Бассейн','Расстояние до пляжа','Пешком до пляжа','Да','Нет','Частный','Общий','Новостройка','Вторичное жильё','Квартира','Вилла','Таунхаус']
    ];
    private static function criteria(array $criteria,array $t,string $locale):array {
        $out=[];
        foreach($criteria as $key=>$value){
            $num=is_numeric($value)&&is_finite((float)$value)?number_format((float)$value,0,',',' '):null;
            $line=match($key){
                'province'=>is_string($value)?(['nb'=>'Provins','en'=>'Province','es'=>'Provincia','de'=>'Provinz','da'=>'Provins','fi'=>'Maakunta','fr'=>'Province','nl'=>'Provincie','pl'=>'Prowincja','sv'=>'Provins','ru'=>'Провинция'][Locale::base($locale)]).': '.str_replace(["\n","\r"],' ',$value):null,
                'city'=>is_string($value)?$t[3].': '.str_replace(["\n","\r"],' ',$value):null,
                'sea_view'=>$value===true?(['nb'=>'Havutsikt','en'=>'Sea view','es'=>'Vistas al mar','de'=>'Meerblick','da'=>'Havudsigt','fi'=>'Merinäköala','fr'=>'Vue sur mer','nl'=>'Zeezicht','pl'=>'Widok na morze','sv'=>'Havsutsikt','ru'=>'Вид на море'][Locale::base($locale)]).': '.$t[13]:null,
                'type'=>$value==='bungalow'?$t[4].': Bungalow':(is_string($value)&&isset(['apartment'=>19,'villa'=>20,'townhouse'=>21][$value])?$t[4].': '.$t[['apartment'=>19,'villa'=>20,'townhouse'=>21][$value]]:null),
                'listing_category'=>in_array($value,['new','resale'],true)?$t[5].': '.$t[$value==='new'?17:18]:null,
                'min_price','max_price'=>$num!==null?$t[$key==='min_price'?6:7].' '.$num.' €':null,
                'min_area_m2','min_bedrooms','max_beach_m'=>$num!==null?$t[$key==='min_area_m2'?8:($key==='min_bedrooms'?9:11)].': '.$t[$key==='max_beach_m'?7:6].' '.$num.($key==='min_area_m2'?' m²':($key==='max_beach_m'?' m':'')):null,
                'pool','walking_beach'=>is_bool($value)?$t[$key==='pool'?10:12].': '.$t[$value?13:14]:null,
                'pool_type'=>in_array($value,['private','shared'],true)?$t[10].': '.$t[$value==='private'?15:16]:null,
                default=>null
            };
            if($line!==null)$out[]=$line;
        }
        return $out;
    }
    public static function append(string $answer,array $result,array $positions,string $locale):string {
        $t=self::COPY[Locale::base($locale)];$intent=$result['intent']??'';
        if(in_array($intent,['properties','recommend'],true)){
            foreach(['criteria'=>0,'soft_requirements'=>1] as $key=>$label){
                $values=self::criteria((array)($result['context'][$key]??[]),$t,$locale);
                if($values)$answer.="\n\n".$t[$label].': '.implode(' · ',$values);
            }
        }
        // Card numbers are authoritative search positions, not a client-side guess.
        if($positions&&in_array($intent,['properties','recommend','compare','detail','property_advisory'],true)&&!in_array(null,$positions,true)&&count(array_unique($positions))===count($positions)){
            $answer.="\n\n".$t[2].': '.implode(', ',$positions);
        }
        return $answer;
    }
}
