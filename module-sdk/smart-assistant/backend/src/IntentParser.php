<?php
declare(strict_types=1);
namespace WSET;
final class IntentParser {
    public function __construct(private array $catalogue=[]) {}
    private function city(string $text): ?string {
        $names=[];
        foreach($this->catalogue as $row) {
            $city=trim((string)($row['city']??''));
            if($city==='')continue;
            $names[$city][$city]=true;
            $first=explode(' ',$city)[0];
            if(strlen($first)>=4)$names[$first][$city]=true;
        }
        uksort($names,static fn($a,$b)=>strlen($b)<=>strlen($a));
        foreach($names as $name=>$cities) if(preg_match('~(?<![\pL\pN])'.preg_quote($name,'~').'(?![\pL\pN])~iu',$text))return count($cities)===1?array_key_first($cities):$name;
        return null;
    }
    private function province(string $text): ?string {
        $names=[];
        foreach($this->catalogue as $row)if(is_string($row['province']??null)&&trim($row['province'])!=='')$names[$row['province']]=true;
        uksort($names,static fn($a,$b)=>strlen($b)<=>strlen($a));
        foreach($names as $name=>$_)if(preg_match('~(?<![\pL\pN])'.preg_quote($name,'~').'(?![\pL\pN])~iu',$text))return $name;
        return null;
    }
    private const TOKENS = [
       'property'=>'bolig|boliger|leilighet|leiligheter|hus|rekkehus|villa|eiendom|kjøpe|kjøp|finn|søker|bostad|lägenhet|fastighet|hus|lejlighed|ejendom|asunto|asunnon|kiinteist|woning|woningen|huis|vastgoed|immobil|wohnung|haus|appartement|property|properties|apartment|flat|house|buy|find|search|vivienda|piso|casa|comprar|buscar|logement|maison|acheter|nieruchomo|mieszkan|dom|kupi|szukam|квартир|недвижим|дом|купить|ищу|найти',
       'service'=>'tjenest|service|vedlikehold|utleie|renover|oppussing|repar|maintenance|rental|renting|repair|renovation|services|servicio|mantenimiento|alquiler|reforma|dienst|wartung|vermiet|usług|wynajem|remont|услуг|аренд|ремонт|обслужив|tjänst|vedligehold|huolto|palvel|entretien|location|onderhoud|verhuur',
       'staff'=>'ansatt|personell|medarbeid|kontaktperson|hvem jobber|staff|employee|team|contact person|who works|personal|emplead|equipo|mitarbeiter|ansprechpartner|personel|pracown|kontakt|сотрудник|персонал|команда|yhteyshenkil|medarbet|medewerker',
       'page'=>'nettside|hjemmeside|naviger|lenke|side|website|webpage|page|link|site|página|sitio web|webseite|seite|strona|сайт|страниц|sida|pagina',
       'compare'=>'sammenlign|forskjell|hvilken av|compare|comparison|difference|better|comparar|comparación|vergleich|porówn|сравни|bättre|jämför|sammenlign|vertaa|comparaison|vergelijken',
       'greeting'=>'^(hei|hallo|heisann|hello|hi|hey|hola|buenas|bonjour|guten tag|hej|ciao|cześć|dzień dobry|привет|здравствуйте|moi|terve)[! .?]*$'
    ];
    public function parse(string $message, array $context, string $locale='nb-NO'): array {
        $normalized=LanguageUnderstanding::normalize(trim($message),$locale);
        $text=$normalized['text'];
        $text=preg_replace_callback('~\b(ett|en|to|tre|fire|one|two|three|four|dos|tres|drei|zwei)\s+(?=soverom|bedroom|dormitorio|schlafzimmer)~iu',static fn($m)=>(['ett'=>1,'en'=>1,'to'=>2,'tre'=>3,'fire'=>4,'one'=>1,'two'=>2,'three'=>3,'four'=>4,'dos'=>2,'tres'=>3,'drei'=>3,'zwei'=>2][strtolower($m[1])]).' ',$text);
        $has = static fn(string $pattern): bool => (bool) preg_match('~(?:'.$pattern.')~iu', $text);
        $intent = 'unknown';
        if ($has(self::TOKENS['greeting'])) $intent = 'welcome';
        elseif ($has(self::TOKENS['compare'])) $intent = 'compare';
        elseif ($has(self::TOKENS['staff'])) $intent = 'staff';
        elseif ($has(self::TOKENS['service'])) $intent = 'services';
        elseif ($has(self::TOKENS['property'])) $intent = 'properties';
        elseif ($has(self::TOKENS['page'])) $intent = 'pages';
        $criteria = $context['criteria'] ?? [];
        $preferences=Preferences::parse($text,(array)($context['preferences']??[]));
        $lifestyle=Preferences::changed((array)($context['preferences']??[]),$preferences);
        $poolPositive=(bool)preg_match('~(?:med basseng|with (?:a )?pool|con piscina|mit pool|z basenem|с бассейном)~iu',$text);
        $poolNegative=(bool)preg_match('~(?:uten (?:privat |felles )?basseng|without (?:a )?pool|sin piscina|ohne pool|bez basenu|без бассейна)~iu',$text);
        $conflict=$poolPositive && $poolNegative;
        $hasFilter = false;
        $city=$this->city($message);$province=$this->province($message);
        $explicitProvince=(bool)preg_match('~(?:provins(?:en)?|province|provincia|provinz|provinssi|prowincja|провинц)~iu',$message);
        $explicitCity=(bool)preg_match('~(?:\bby(?:en)?\b|\bcity\b|\bciudad\b|\bstadt\b)~iu',$message);
        if($province!==null && ($explicitProvince || ($city===null && !$explicitCity))) {$criteria['province']=$province;unset($criteria['city']);$hasFilter=true;}
        elseif($city!==null) {$criteria['city']=$city;unset($criteria['province']);$hasFilter=true;}
        elseif(preg_match('~(?:bolig(?:er)?|leilighet(?:er)?|villa|property|homes?|apartment|vivienda|piso|nybygg|bruktbolig|rekkehus)\s+(?:i|in|en)\s+([\p{Lu}][\pL\pM-]*(?:\s+[\p{Lu}][\pL\pM-]*)*)~u',$message,$place)) {$criteria['city']=$place[1];unset($criteria['province']);$hasFilter=true;}
        elseif(isset($criteria['city']) && !preg_match('~basseng|pool|villa|leilighet|nybygg|bruktbolig|soverom|budsjett|pris|strand|sjø|type~iu',$message) && preg_match('~^(?:Hva med|What about)\s+([\p{Lu}][\pL\pM-]*(?:\s+[\p{Lu}][\pL\pM-]*)*)[?.! ]*$~u',$message,$place)) {$criteria['city']=$place[1];unset($criteria['province']);$hasFilter=true;}
        $price=PriceUnderstanding::maximum($text);
        if($price===null && ($context['pending_measure']??null)==='price' && preg_match('~^\s*(?:€\s*)?(\d{1,3}(?:[ .\x{00A0},]\d{3})+|\d{5,7}|\d{2,3}\s*k)\s*(?:€|eur|euro)?[.!?]?\s*$~iu',$text,$m)) {
            $raw=preg_replace('~[ .\x{00A0},]~u','',$m[1]);
            $price=(int)$raw;
            if(str_ends_with(strtolower($raw),'k')) $price=(int)$raw*1000;
            if($price<10000 || $price>100000000)$price=null;
        }
        if($price===null && ($context['pending_measure']??null)==='price')$price=NeedsDiscovery::bareBudget($text);
        if($price!==null) {$criteria['max_price']=$price;unset($criteria['min_price']);$hasFilter=true;}
        $range=PriceUnderstanding::range($text);
        if($range!==null){$criteria['min_price']=$range[0];$criteria['max_price']=$range[1];$hasFilter=true;}
        if (preg_match('~(?:minst|minimum|at least|minimum|mindestens|al menos|au moins|co najmniej|не менее)\s*(\d{2,4})\s*(?:m²|m2|kvm|sqm|кв\.?\s*м)~iu',$text,$area)
            || (($context['pending_measure']??null)==='area' && preg_match('~^\s*(\d{2,4})\s*(?:m²|m2|kvm|sqm)?\s*$~iu',$text,$area))) {
            $size=(int)$area[1];
            if($size>=20 && $size<=1000) {$criteria['min_area_m2']=$size;$hasFilter=true;}
        }
        if (preg_match('~(?:minst|minimal|at least|minimum|al menos|mindestens|au moins|co najmniej|minimum|mindst|минимум|не менее)\s*(\d+)\s*(?:soverom|sovrum|soveværel|bedroom|dormitorio|schlafzimmer|chambre|pokoj|спальн|makuuhuon|slaapkamer)~iu',$text,$m)) {
            $criteria['min_bedrooms']=(int)$m[1];$hasFilter=true;
        } elseif (preg_match('~(\d+)\s*(?:soverom|sovrum|soveværel|bedroom|dormitorio|schlafzimmer|chambre|pokoj|спальн|makuuhuon|slaapkamer)~iu',$text,$m)) {
            $criteria['min_bedrooms']=(int)$m[1];$hasFilter=true;
        }
        $poolWord='basseng|pool|piscina|schwimmbad|schwimmbecken|basen|piscine|zwembad|бассей|uima-allas|swimmingpool';
        $poolUnimportant=$has('basseng (?:er )?ikke (?:viktig|nødvendig|et krav)|pool (?:is )?not important|pool optional|piscina no es importante|basen nie jest ważny|бассейн не важен');
        if($poolUnimportant) {unset($criteria['pool'],$criteria['pool_type']);$hasFilter=true;}
        elseif ($poolNegative) {$criteria['pool']=false;$hasFilter=true;}
        elseif ($has($poolWord)) {$criteria['pool']=true;$hasFilter=true;}
        if ($has('nær (?:sjø|strand|hav)|near (?:the )?(?:beach|sea)|close to (?:the )?(?:beach|sea)|cerca (?:de la )?(?:playa|mar)|strandnära|près de la plage|am strand|blisko plaży|рядом с морем|у моря')) {$criteria['max_beach_m']=1500;$hasFilter=true;}
        if ($has('gangavstand til (?:stranden|strand|sjøen|sjø)|walking distance (?:to|from) (?:the )?beach|a pie (?:de|a) la playa')) {unset($criteria['max_beach_m']);$criteria['walking_beach']=true;$hasFilter=true;}
        if (!$poolNegative && !$poolUnimportant && $has('privat(?:e|t)? (?:basseng|pool)|piscina privada|privater pool')) {$criteria['pool_type']='private';unset($criteria['pool']);$hasFilter=true;}
        elseif (!$poolNegative && !$poolUnimportant && $has('felles basseng|communal pool|shared pool|piscina comunitaria')) {$criteria['pool_type']='shared';unset($criteria['pool']);$hasFilter=true;}
        elseif ($has($poolWord)) {unset($criteria['pool_type']);}
        if ($has('bruktbolig|brukt bolig|resale|second.hand|segunda mano|gebrauchtimmobil')) {$criteria['listing_category']='resale';$hasFilter=true;}
        elseif ($has('nybygg|nybygd|new build|new construction|obra nueva|neubau')) {$criteria['listing_category']='new';$hasFilter=true;}
        if ($has('begge kategorier|both categories|nybygg og bruktbolig|new build and resale')) {unset($criteria['listing_category']);$hasFilter=true;}
        if ($has('leilighet|apartment|flat|piso|apartamento|wohnung|appartement|mieszkan|квартир|lägenhet|lejlighed|kerrostaloasunto')) {$criteria['type']='apartment';$hasFilter=true;}
        elseif ($has('rekkehus|townhouse|adosado|reihenhaus|szeregowiec|таунхаус|radhus')) {$criteria['type']='townhouse';$hasFilter=true;}
        elseif ($has('(?<![\pL\pN])villa(?:er|s)?(?![\pL\pN])|enebolig|detached house|вилла')) {$criteria['type']='villa';$hasFilter=true;}
        elseif ($has('(?<![\pL\pN])(?:bungalows?|бунгало|bungalower)(?![\pL\pN])')) {$criteria['type']='bungalow';$hasFilter=true;}
        if (NeedsDiscovery::seaOnly($message) || ($has('(?:med|with|con|mit|avec|met|z|с)\s+(?:'.NeedsDiscovery::seaPattern().')') && !$has('(?:ikke|uten|without|sin|ohne|sans|zonder|bez|без|not)\s+(?:(?:med|with|con|mit|avec|met|z|с)\s+)?(?:'.NeedsDiscovery::seaPattern().')'))) {$criteria['sea_view']=true;$hasFilter=true;}
        if ($has('alle typer|any type|all types|todo tipo|alle typen|wszystkie typy|любые типы')) {unset($criteria['type']);$hasFilter=true;}
        if ($has('nullstill|start på nytt|clear filters|reset search|reiniciar búsqueda|сбросить фильтр')) {$criteria=[];$preferences=[];$hasFilter=true;$intent='properties';}
        if ($intent==='unknown' && ($hasFilter || $lifestyle || (($context['last_intent']??'')==='properties' && $has('hva med|what about|og|also|instead|eller|a co|а если|y si|und|et si')))) $intent='properties';
        return ['intent'=>$intent,'criteria'=>$criteria,'has_filter'=>$hasFilter,'preferences'=>$preferences,'lifestyle'=>$lifestyle,'conflict'=>$conflict,'corrections'=>$normalized['corrections']];
    }
}
