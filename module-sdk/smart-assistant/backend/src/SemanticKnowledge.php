<?php
declare(strict_types=1);
namespace WSET;
/** Lightweight concept retrieval. Curated paraphrases, not embeddings or a trained semantic model. */
final class SemanticKnowledge {
  private const CONCEPTS = [
    'maintenance'=>[
      'norsk'=>'passer på boligen|se til huset|holde boligen i orden|fikse noe som er ødelagt|ordne småfeil|sjekke huset',
      'other'=>'look after my home|look after the house|take care of the property|fix something broken|check on the house|cuidar de mi casa|cuidar de la vivienda|arreglar algo roto|revisar la casa|sich um mein haus kümmern|haus betreuen|auf das haus aufpassen|passe på huset|holde huset i orden|ta hand om huset|se efter huset|huolehtia asunnosta|pitää huolta talosta|prendre soin de la maison|surveiller la maison|op het huis passen|voor het huis zorgen|dopilnować domu|zaopiekować się domem|sprawdzić mieszkanie|присмотреть за домом|позаботиться о квартире|следить за домом'],
    'rental'=>[
      'norsk'=>'leie ut boligen|leietakere|gjester i ferieboligen|hjelp med gjester|nøkkeloverlevering til gjester',
      'other'=>'holiday guests|manage guests|letting my house|rent my apartment to tourists|guests checking in|huéspedes|alquilar mi casa|gestionar huéspedes|gäste betreuen|feriengäste|gäster i feriehuset|feriegæster|vuokralaiset|majoittujat|locataires|accueillir les voyageurs|gasten ontvangen|vakantiegasten|goście w apartamencie|obsługa gości|гости в квартире|сдавать квартиру|встречать гостей'],
    'preparation'=>[
      'norsk'=>'før vi ankommer|før vi kommer|gjøre boligen klar|huset klart til ankomst|etter at vi reiser|etter avreise|åpne huset for oss',
      'other'=>'before we arrive|before our arrival|get the house ready|prepare the house for us|prepare the house|after we leave|antes de llegar|poner la casa a punto|antes de nuestra llegada|bevor wir ankommen|haus vor ankunft vorbereiten|inden vi ankommer|gøre huset klar|ennen saavumme|valmistella asunto|avant notre arrivée|préparer la maison|voor onze aankomst|huis klaarzetten|przed naszym przyjazdem|przygotować dom|до нашего приезда|подготовить квартиру к приезду|innan vi kommer|förbereda huset'],
    'renovation'=>[
      'norsk'=>'endre kjøkkenet|nytt bad|pusse opp badet|modernisere huset|forbedre boligen|bygge om',
      'other'=>'new kitchen|new bathroom|remodel the kitchen|upgrade the bathroom|modernise my house|cocina nueva|reformar el baño|modernizar la casa|neue küche|bad modernisieren|nyt køkken|nyt badeværelse|uusi keittiö|uusi kylpyhuone|nouvelle cuisine|refaire la salle de bain|nieuwe keuken|badkamer vernieuwen|nowa kuchnia|nowa łazienka|новая кухня|обновить ванную|renovera badrummet|nytt kök'
    ]
  ];
  private const CONTACT='who should i contact|who do i contact|who can help me|who do i speak to|who handles this|hvem skal jeg kontakte|hvem kan hjelpe|hvem snakker jeg med|hvem tar seg av|hvem håndterer|con quién hablo|a quién contacto|quién me ayuda|wen kontaktiere ich|wer hilft mir|hvem kontakter jeg|keneen otan yhteyttä|qui contacter|à qui parler|met wie kan ik spreken|z kim się skontaktować|kto mi pomoże|с кем связаться|к кому обратиться|vem kontaktar jag';
  private const ASK='kan dere|kan noen|hjelper dere|tilbyr dere|ordner dere|jeg trenger|jeg ønsker|jeg vil|is it possible|can you|could you|do you|i need|i want|please help|pueden|podéis|necesito|quiero|können sie|ich brauche|kan i|kan ni|jeg har brug for|voitteko|tarvitsen|pouvez-vous|j’ai besoin|kunnen jullie|ik wil|czy możecie|potrzebuję|можете ли|мне нужно|kan ni|jag behöver|hjelp|help|ayuda|hilfe|aide|pomoc|помощь';
  private static function has(string $text,string $pattern):bool {return (bool)preg_match('~(?:'.$pattern.')~iu',$text);}
  public static function hasContactRequest(string $message):bool {return self::has($message,self::CONTACT);}
  public static function concepts(string $message):array {
    $ids=[];
    foreach(self::CONCEPTS as $id=>$definitions) if(self::has($message,$definitions['norsk'].'|'.$definitions['other']))$ids[]=$id;
    return $ids;
  }
  public static function match(string $message,array $context,array $knowledge,string $locale):?array {
    $message=trim($message);
    if($message==='' || preg_match('~DEMO-[0-9]+|torrevieja|guardamar|orihuela|pilar~iu',$message)) return null;
    // Explicit listing-search instructions must take priority over service advice.
    if (self::has($message,'finn (?:meg )?(?:en |et |noen )?(?:bolig|hus|leilighet)|søker (?:en |etter )?(?:bolig|leilighet|hus)|looking for (?:a |an )?(?:home|house|apartment)|find (?:me )?(?:a |an )?(?:property|apartment|house)|busco (?:un |una )?(?:piso|casa|vivienda)|ищу (?:квартир|дом)|szukam (?:mieszkan|domu)')) return null;
    // Property-related numeric constraints or clear listing lookups must retain higher priority.
    if (PriceUnderstanding::maximum($message)!==null || preg_match('~\d+\s*(?:soverom|bedrooms?|dormitorios?|m²|m2|спальн|pokoj)~iu',$message)) return null;
    $matches=[];
    foreach(self::CONCEPTS as $id=>$definitions) {
      if(self::has($message,$definitions['norsk'].'|'.$definitions['other'])) $matches[]=$id;
    }
    $contact=self::has($message,self::CONTACT);
    if($matches===[] || (count($matches)===1 && !$contact && !self::has($message,self::ASK))) return null;
    $matches=array_values(array_unique($matches));
    $items=[];
    foreach((array)($knowledge['services']??[]) as $entry) if(in_array((string)($entry['id']??''),$matches,true)) $items[]=$entry;
    if(!$items) return null;
    $lang=Locale::base($locale);
    $prefix=[
      'nb'=>'Dette er tjenestene som kan være relevante ut fra det du spør om:',
      'en'=>'These listed services may be relevant to your question:',
      'es'=>'Estos servicios registrados pueden ser relevantes para tu consulta:',
      'de'=>'Diese erfassten Dienstleistungen könnten zu Ihrer Frage passen:',
      'da'=>'Disse registrerede ydelser kan være relevante for dit spørgsmål:',
      'fi'=>'Nämä sivuston palvelut voivat liittyä kysymykseesi:',
      'fr'=>'Ces services indiqués sur notre site peuvent correspondre à votre demande :',
      'nl'=>'Deze vermelde diensten kunnen aansluiten bij uw vraag:',
      'pl'=>'Te opisane usługi mogą odpowiadać Twojemu pytaniu:',
      'sv'=>'Dessa registrerade tjänster kan passa din fråga:',
      'ru'=>'Эти услуги на сайте могут относиться к вашему вопросу:'
    ];
    $names=[];
    foreach($items as $entry) {
      $translated=$entry['translations'][$lang]['name']??null;
      $names[]=is_string($translated) && $translated!=='' ? $translated : (string)$entry['name'];
    }
    $answer=($prefix[$lang]??$prefix['en']).' '.implode(', ',$names).'.';
    $context['knowledge_focus']=count($items)===1 ? ['kind'=>'service','id'=>$items[0]['id']] : ['kind'=>'services'];
    if($contact) {
      $contacts=array_values(array_filter((array)($knowledge['pages']??[]),static fn($page):bool=>is_array($page) && (bool)preg_match('~contact|kontakt|contacto~iu',(string)($page['url']??'').' '.(string)($page['name']??''))));
      $contactPhrases=['nb'=>'For en konkret henvendelse kan du bruke kontaktsiden.','en'=>'For a specific enquiry, please use the contact page.','es'=>'Para una consulta concreta, utiliza la página de contacto.','de'=>'Für eine konkrete Anfrage nutzen Sie die Kontaktseite.','da'=>'Du kan bruge kontaktsiden til en konkret forespørgsel.','fi'=>'Voit käyttää yhteydenottosivua tarkempaan kyselyyn.','fr'=>'Pour une demande précise, utilisez la page de contact.','nl'=>'Voor een concrete vraag kunt u de contactpagina gebruiken.','pl'=>'W konkretnej sprawie skorzystaj ze strony kontaktowej.','sv'=>'För en konkret fråga kan du använda kontaktsidan.','ru'=>'Для конкретного вопроса используйте страницу контактов.'];
      $answer.=' '.($contactPhrases[$lang]??$contactPhrases['en']);
      $items=array_merge($items,$contacts);
    }
    $context['last_intent']='semantic_knowledge';
    $context['turns']=min(1000,(int)($context['turns']??0)+1);
    return ['answer'=>$answer,'intent'=>'semantic_knowledge','items'=>$items,'context'=>$context];
  }
}
