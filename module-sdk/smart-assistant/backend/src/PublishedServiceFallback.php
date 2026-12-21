<?php
declare(strict_types=1);
namespace WSET;
/** Read-only fallback for the legacy flattened, published service page. Never author services. */
final class PublishedServiceFallback {
 private const TEMPLATE=[
 'nb'=>['TJENESTEOMRÅDE','Viktig om fagarbeid:','Interiør og oppussing','Reparasjon og vedlikehold','Elektriske tjenester','Aircondition og klima','Basseng og uteområder','Utleie og eiendomsdrift'],
 'en'=>['SERVICE AREA','A note on regulated work:','Interiors & renovation','Repairs & maintenance','Electrical services','Air conditioning & climate','Pool & outdoor areas','Rentals & property care'],
 'es'=>['ÁREA DE SERVICIO','Sobre trabajos regulados:','Interiorismo y reformas','Reparación y mantenimiento','Servicios eléctricos','Aire acondicionado y climatización','Piscina y exteriores','Alquiler y gestión de inmuebles'],
 'de'=>['DIENSTLEISTUNGSBEREICH','Wichtig bei Facharbeiten:','Innenausbau und Renovierung','Reparatur und Wartung','Elektrodienstleistungen','Klimaanlagen und Raumklima','Pool und Außenbereiche','Vermietung und Immobilienverwaltung'],
 'da'=>['SERVICEOMRÅDE','Vigtigt om fagarbejde:','Interiør og renovering','Reparation og vedligeholdelse','Elektriske ydelser','Aircondition og indeklima','Pool og udeområder','Udlejning og ejendomsdrift'],
 'fi'=>['PALVELUALUE','Tärkeää ammattitöistä:','Sisustus ja remontointi','Korjaukset ja huolto','Sähköpalvelut','Ilmastointi ja sisäilma','Uima-allas ja ulkoalueet','Vuokraus ja kiinteistönhoito'],
 'fr'=>['DOMAINE DE SERVICE','Important concernant les travaux spécialisés :','Intérieur et rénovation','Réparations et entretien','Services électriques','Climatisation et confort intérieur','Piscine et extérieurs','Location et gestion immobilière'],
 'nl'=>['DIENSTENCATEGORIE','Belangrijk bij specialistisch werk:','Interieur en renovatie','Reparatie en onderhoud','Elektrische diensten','Airconditioning en binnenklimaat','Zwembad en buitenruimtes','Verhuur en vastgoedbeheer'],
 'pl'=>['OBSZAR USŁUG','Ważne informacje o pracach specjalistycznych:','Wnętrza i remonty','Naprawy i konserwacja','Usługi elektryczne','Klimatyzacja i komfort wnętrz','Baseny i tereny zewnętrzne','Wynajem i zarządzanie nieruchomością'],
 'sv'=>['TJÄNSTEOMRÅDE','Viktigt om fackarbete:','Interiör och renovering','Reparation och underhåll','Eltjänster','Luftkonditionering och inomhusklimat','Pool och utomhusmiljöer','Uthyrning och fastighetsförvaltning'],
 'ru'=>['НАПРАВЛЕНИЕ УСЛУГ','Важно о специальных работах:','Интерьер и ремонт','Ремонт и обслуживание','Электротехнические услуги','Кондиционирование и микроклимат','Бассейн и придомовая территория','Аренда и управление недвижимостью']];
 private const IDS=['renovation','maintenance','electrical','aircon','pool_service','rental'];
 public static function read(array $docs,array $pages,string $locale):array {
  $lang=Locale::base($locale);$spec=self::TEMPLATE[$lang];$url=null;
  foreach($pages as $p)if(WebsiteKnowledge::safeRecord($p)&&preg_match('~^/(?:no|en|es|de|da|fi|fr|nl|pl|sv|ru)/services/$~D',(string)($p['url']??'')))$url=$p['url'];
  if($url===null)return [];
  foreach($docs as $doc){
   if(($doc['id']??'')!=='page-services'||($doc['published']??false)!==true||!WebsiteKnowledge::safeRecord($doc))continue;
   $tr=$doc['translations'][$lang]??($lang==='nb'?($doc['translations']['no']??null):null);
   if(!is_array($tr)||!is_string($tr['body']??null)||!WebsiteKnowledge::safeRecord($tr))continue;
   $body=$tr['body'];$end=strpos($body,$spec[1]);
   // Require the known editorial boundary. Never consume the sample FAQ or CTA.
   if($end===false)continue;
   $parts=explode($spec[0].' ',substr($body,0,$end));array_shift($parts);$out=[];
   foreach($parts as $part){
    $part=trim($part);
    foreach(self::IDS as $i=>$id){$name=$spec[$i+2];
     if(!str_starts_with($part,$name.' '))continue;
     $description=trim(substr($part,strlen($name)));
     if($description===''||mb_strlen_compat($description)>600)continue;
     if(isset($out[$id]))return []; // ambiguous template
     $out[$id]=['id'=>$id,'name'=>$name,'description'=>$description,'url'=>$url,'page_derived'=>true];
    }
   }
   return array_values($out);
  }
  return [];
 }
 public static function disclaimer(string $locale):string {return [
 'nb'=>'Dette er tjenesteområder beskrevet på nettstedet, ikke bekreftet tilgjengelighet. Nøyaktig omfang må avklares før tjenesten tilbys. Kontaktskjemaet i denne publiserte versjonen kan være en demo.',
 'en'=>'These are service areas described on the website, not confirmed availability. Exact scope must be clarified before services are offered. The contact form in this published version may be a demo.',
 'es'=>'Son áreas descritas en la web, no disponibilidad confirmada. El alcance debe aclararse antes de ofrecer el servicio. El formulario puede ser una demostración.',
 'de'=>'Dies sind auf der Website beschriebene Leistungen, keine bestätigte Verfügbarkeit. Der Umfang ist vor dem Angebot zu klären. Das Kontaktformular kann eine Demo sein.',
 'da'=>'Dette er områder beskrevet på hjemmesiden, ikke bekræftet tilgængelighed. Omfanget skal afklares før tilbud. Kontaktformularen kan være en demo.',
 'fi'=>'Nämä ovat sivustolla kuvattuja palvelualueita, eivät vahvistettua saatavuutta. Laajuus on selvitettävä ennen palvelun tarjoamista. Lomake voi olla demo.',
 'fr'=>'Ces domaines sont décrits sur le site, sans disponibilité confirmée. Le périmètre doit être précisé avant toute prestation. Le formulaire peut être une démonstration.',
 'nl'=>'Dit zijn beschreven diensten, geen bevestigde beschikbaarheid. De omvang moet vóór aanbieding worden vastgesteld. Het contactformulier kan een demo zijn.',
 'pl'=>'Są to obszary opisane na stronie, bez potwierdzonej dostępności. Zakres trzeba ustalić przed zaoferowaniem usługi. Formularz może być demonstracyjny.',
 'sv'=>'Detta är beskrivna tjänsteområden, inte bekräftad tillgänglighet. Omfattningen måste klarläggas före erbjudande. Kontaktformuläret kan vara en demo.',
 'ru'=>'Это направления, описанные на сайте, а не подтверждённая доступность. Объём нужно уточнить до предложения услуги. Форма может быть демонстрационной.'][Locale::base($locale)];}
}
