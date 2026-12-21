<?php
declare(strict_types=1);
namespace WSET;
/** Optional guidance over current results and published routes. No booking or submission. */
final class CustomerJourney {
 private const COPY=[
 'no'=>['Hva anbefaler du?','Sammenlign','Jeg kan vise deg kontaktsiden for å be om en visning. Ingen visning er bestilt.','Hvilken bolig ønsker du å se? Velg en bolig fra listen først.'],
 'en'=>['What would you recommend?','Compare','I can open the contact page so you can request a viewing. No viewing has been booked.','Which property would you like to view? Select a property from the list first.'],
 'es'=>['¿Qué vivienda recomiendas?','Compara','Puedes solicitar una visita en la página de contacto. No se ha reservado ninguna visita.','¿Qué inmueble quieres visitar? Selecciona primero uno de la lista.'],
 'de'=>['Was empfehlen Sie?','Vergleiche','Über die Kontaktseite können Sie eine Besichtigung anfragen. Es wurde nichts gebucht.','Welche Immobilie möchten Sie besichtigen? Wählen Sie zuerst ein Objekt aus.'],
 'da'=>['Hvilken bolig anbefaler du?','Sammenlign','Du kan anmode om en fremvisning på kontaktsiden. Intet er booket.','Hvilken bolig vil du se? Vælg først en bolig på listen.'],
 'fi'=>['Mitä suosittelet?','Vertaa','Voit pyytää esittelyä yhteydenottosivulla. Varausta ei ole tehty.','Minkä asunnon haluat nähdä? Valitse ensin asunto listalta.'],
 'fr'=>['Que recommandez-vous ?','Comparez','Vous pouvez demander une visite sur la page de contact. Aucune visite n’a été réservée.','Quel bien souhaitez-vous visiter ? Sélectionnez d’abord un bien dans la liste.'],
 'nl'=>['Wat raad je aan?','Vergelijk','Via de contactpagina kunt u een bezichtiging aanvragen. Er is niets geboekt.','Welke woning wilt u bezichtigen? Kies eerst een woning uit de lijst.'],
 'pl'=>['Co polecasz?','Porównaj','Możesz poprosić o prezentację przez stronę kontaktową. Nie dokonano rezerwacji.','Którą nieruchomość chcesz obejrzeć? Najpierw wybierz obiekt z listy.'],
 'sv'=>['Vad rekommenderar du?','Jämför','Du kan begära en visning via kontaktsidan. Ingen visning är bokad.','Vilken bostad vill du se? Välj först en bostad i listan.'],
 'ru'=>['Что посоветуете?','Сравни','На странице контактов можно запросить просмотр. Просмотр не забронирован.','Какой объект вы хотите посмотреть? Сначала выберите объект из списка.']];
 public static function code(string $locale):string { $b=Locale::base($locale);return $b==='nb'?'no':$b; }
 public static function route(array $pages,string $locale,string $kind):?string {
  if(!in_array($kind,['contact','services'],true))return null;
  $wanted='/'.self::code($locale).'/'.$kind.'/';
  foreach($pages as $page)if(is_array($page)&&WebsiteKnowledge::safeRecord($page)&&($page['url']??null)===$wanted)return $wanted;
  return null;
 }
 public static function plan(array $result,array $cards,array $pages,string $locale):array {
  $lang=self::code($locale);$copy=self::COPY[$lang];$intent=$result['intent']??'';$ctx=(array)($result['context']??[]);
  $property=in_array($intent,['properties','detail','recommend','compare','property_advisory','journey_contact'],true);
  $service=in_array($intent,['services','service_detail','website_service','website_scope','semantic_knowledge','website_contact','pages','published_knowledge'],true);
  $steps=[];if($intent==='clarify'&&in_array($result['discovery_prompt']??null,['type','budget'],true))foreach(NeedsDiscovery::choices($result['discovery_prompt'],$locale) as $message)$steps[]=['type'=>'ask','message'=>$message];
  if(!$cards && in_array($intent,['properties','clarify'],true) && !empty($ctx['pending_alternatives']['options'])){
   foreach(AlternativeSearch::choices($ctx['pending_alternatives']['options'],$locale) as $message)$steps[]=['type'=>'ask','message'=>$message];
   return ['locale'=>$lang,'steps'=>$steps,'contact'=>null,'services'=>null];
  }
  $positions=[];$ids=(array)($ctx['last_property_ids']??[]);
  foreach($cards as $card){if(!preg_match('~^/(?:no|en|es|de|da|fi|fr|nl|pl|sv|ru)/eiendommer/bolig\.php\?id=([1-9][0-9]{0,15})$~D',$card['url']??'',$m))continue;$p=array_search($m[1],$ids,true);if($p!==false)$positions[]=$p+1;}
  if($property&&$intent!=='journey_contact') {
   if(in_array($intent,['properties','compare'],true)&&count($positions)>=2&&Recommendations::isRequest($copy[0]))$steps[]=['type'=>'ask','message'=>$copy[0]];
   if(in_array($intent,['properties','recommend'],true)&&count($positions)>=2&&count($positions)<=4&&count(array_unique($positions))===count($positions)){
    $question=$copy[1].' '.implode(', ',$positions);
    if(count(Comparison::select($question,$ctx))===count($positions))$steps[]=['type'=>'ask','message'=>$question];
   }
   $steps[]=['type'=>'refine'];
  }
  return ['locale'=>$lang,'steps'=>$steps,'contact'=>($property&&$cards||$service)?self::route($pages,$locale,'contact'):null,'services'=>$service&&$intent!=='website_contact'?self::route($pages,$locale,'services'):null];
 }
 public static function viewingRequested(string $message,string $locale):bool {
  $patterns=['no'=>'(?:jeg (?:vil|ønsker å|ønsker) (?:bestille |avtale |be om )?(?:en )?visning|kan jeg (?:få|avtale) (?:en )?visning|avtal (?:en )?visning)','en'=>'(?:i (?:would like|want) (?:to book |to arrange |to request )?a viewing|can i (?:book|arrange) a viewing|request a viewing)','es'=>'(?:quiero (?:solicitar |reservar )?una visita|solicitar una visita)','de'=>'(?:ich möchte eine besichtigung (?:anfragen|vereinbaren)|besichtigung anfragen)','da'=>'(?:jeg vil (?:gerne )?(?:bestille |aftale )?en fremvisning|bestil en fremvisning)','fi'=>'(?:haluaisin varata esittelyn|pyydä esittelyä)','fr'=>'(?:je voudrais (?:réserver |demander )?une visite|demander une visite)','nl'=>'(?:ik wil (?:graag )?een bezichtiging (?:aanvragen|boeken)|bezichtiging aanvragen)','pl'=>'(?:chcę umówić się na prezentację|poproś o prezentację)','sv'=>'(?:jag vill (?:boka |begära )?en visning|begär en visning)','ru'=>'(?:я хочу записаться на просмотр|запросить просмотр)'];
  return (bool)preg_match('~^'.$patterns[self::code($locale)].'[?.! ]*$~iu',trim($message));
 }
 public static function viewingText(string $locale,bool $ambiguous=false):string{return self::COPY[self::code($locale)][$ambiguous?3:2];}
}
