<?php
declare(strict_types=1);
namespace WSET;
/** Evidence-first conversational retrieval over published, read-only website records. */
final class KnowledgeDialogue {
  private const SERVICE_TERMS = [
    'maintenance'=>'vedlikehold|tilsyn|reparasjon|reparasjoner|maintenance|repair|repairs|mantenimiento|reparaci|wartung|instandhaltung|konserwacj|napraw|обслужив|ремонт|underhåll|reparation|vedligehold|huolto|korjaus|entretien|onderhoud',
    'rental'=>'utleie|leie ut|utleiehjelp|rental|rent out|letting|alquiler|arrendamiento|vermietung|wynajem|аренд|uthyrning|udlejning|vuokra|location|verhuur',
    'preparation'=>'klargjør|ankomst|avreise|prepare|arrival|departure|preparaci|llegada|salida|vorbereit|ankunft|przygotow|przyjazd|подготов|приезд|förbered|ankomst|valmistel|saapumi|prépar|arrivée|voorbereid|aankomst',
    'renovation'=>'oppussing|renover|oppgrader|renovat|refurbish|reform|umbau|sanier|remont|moderniz|реконструк|отделк|renover|renovointi|rénovation|verbouw'
  ];
  private const CONTACT = 'kontakt|contact|snakke med|prate med|hvem kan|who can|speak to|talk to|hablar con|contactar|ansprech|sprechen mit|skontakt|porozmawia|связаться|поговорить|tala med|prata med|puhua|contacter|parler à|spreken met';
  private const FOLLOWUP = 'hva innebærer|hvordan fungerer|kan dere|gjør dere|fortell mer|mer om|hva med|how does|what does|do you|tell me more|and what about|can you|qué incluye|cómo funciona|podéis|y qué|was umfasst|wie funktioniert|können sie|a co|na czym polega|czy możecie|что включает|как работает|можете ли|och hur|vad ingår|kan ni|hvordan|mitä sisältää|pouvez-vous|comment ça marche|wat houdt|kunnen jullie';
  public static function concepts(string $message):array {
    $ids=[];
    foreach(self::SERVICE_TERMS as $id=>$pattern) if(preg_match('~(?:'.$pattern.')~iu',$message))$ids[]=$id;
    return $ids;
  }
  public static function match(string $message,array $context,array $knowledge,string $locale):?array {
    $text=trim($message);
    if($text==='') return null;
    $serviceId=null;
    foreach(self::SERVICE_TERMS as $id=>$pattern) {
      if(preg_match('~(?:'.$pattern.')~iu',$text)) {$serviceId=$id;break;}
    }
    // An explicit property location or listing identifier takes precedence over old service context.
    if(preg_match('~\b(?:torrevieja|guardamar|orihuela|pilar)\b|DEMO-[0-9]+~iu',$text)) return null;
    $isContact=(bool)preg_match('~(?:'.self::CONTACT.')~iu',$text);
    $about=(bool)preg_match('~(?:'.self::FOLLOWUP.')~iu',$text);
    $prior=$context['knowledge_focus']??null;
    if($serviceId===null && $about && is_array($prior) && ($prior['kind']??'')==='service') $serviceId=$prior['id']??null;
    if ($serviceId!==null) {
      foreach ((array)($knowledge['services']??[]) as $service) {
        if(($service['id']??'')!==$serviceId) continue;
        $context['knowledge_focus']=['kind'=>'service','id'=>$serviceId];
        $context['last_intent']='service_detail';
        $context['turns']=min(1000,(int)($context['turns']??0)+1);
        $answer=self::serviceAnswer($service,$locale,$isContact,$knowledge);
        return ['answer'=>$answer,'intent'=>'service_detail','items'=>[$service],'context'=>$context];
      }
    }
    if($isContact && preg_match('~(?:person|ansatt|medarbeid|rådgiv|hvem|staff|employee|adviser|team|personal|emplead|asesor|mitarbeiter|berater|pracown|doradc|сотрудник|консультант|medarbet|rådgiv|henkil|conseiller|medewerker|adviseur)~iu',$text)) {
      $people=(array)($knowledge['staff']??[]);
      $context['knowledge_focus']=['kind'=>'staff'];
      $context['last_intent']='staff';
      $context['turns']=min(1000,(int)($context['turns']??0)+1);
      return ['answer'=>Locale::phrase($locale,'staff'),'intent'=>'staff','items'=>$people,'context'=>$context];
    }
    if($isContact && $about && is_array($prior) && ($prior['kind']??'')==='service') {
      $context['last_intent']='staff';
      $context['turns']=min(1000,(int)($context['turns']??0)+1);
      return ['answer'=>self::contactPrompt($locale,$knowledge),'intent'=>'pages','items'=>self::contactPage($knowledge),'context'=>$context];
    }
    return null;
  }
  private static function serviceAnswer(array $service,string $locale,bool $contact,array $knowledge):string {
    $base=Locale::base($locale);
    $labels=[
      'nb'=>'Dette er det vi har registrert om %s: %s', 'en'=>'Here is what our website says about %s: %s',
      'es'=>'Esto es lo que indica nuestra web sobre %s: %s','de'=>'Unsere Website informiert über %s: %s',
      'da'=>'Dette står der om %s på hjemmesiden: %s','fi'=>'Sivustollamme kerrotaan palvelusta %s: %s',
      'fr'=>'Voici ce que notre site indique concernant %s : %s','nl'=>'Dit staat op onze website over %s: %s',
      'pl'=>'Na naszej stronie podano o usłudze %s: %s','sv'=>'Det här står på vår webbplats om %s: %s',
      'ru'=>'Вот что указано на нашем сайте об услуге %s: %s'];
    $name=(string)($service['name']??'');
    $desc=(string)($service['description']??'');
    $translation=$service['translations'][$base]??null;
    if(is_array($translation)) {$name=(string)($translation['name']??$name);$desc=(string)($translation['description']??$desc);}
    $answer=sprintf($labels[$base]??$labels['en'],$name,$desc);
    if($contact) $answer.=' '.self::contactPrompt($locale,$knowledge);
    // Never invent staff assignments, prices, availability, or promised service scopes.
    return $answer;
  }
  private static function contactPage(array $knowledge):array {
    return array_values(array_filter((array)($knowledge['pages']??[]),static fn(array $page):bool=>(bool)preg_match('~kontakt|contact|contacto~iu',(string)($page['name']??'').' '.(string)($page['url']??''))));
  }
  private static function contactPrompt(string $locale,array $knowledge):string {
    $phrases=['nb'=>'For detaljer eller en konkret forespørsel kan du bruke kontaktsiden.', 'en'=>'For details or a specific request, please use the contact page.', 'es'=>'Para más información o una consulta concreta, utiliza la página de contacto.', 'de'=>'Für eine konkrete Anfrage nutzen Sie bitte die Kontaktseite.', 'da'=>'Du kan bruge kontaktsiden til en konkret forespørgsel.', 'fi'=>'Voit lähettää tarkemman kyselyn yhteydenottosivun kautta.', 'fr'=>'Pour une demande précise, utilisez la page de contact.', 'nl'=>'Voor een specifieke aanvraag kunt u de contactpagina gebruiken.', 'pl'=>'W sprawie konkretnego zapytania skorzystaj ze strony kontaktowej.', 'sv'=>'För en konkret förfrågan kan du använda kontaktsidan.', 'ru'=>'Для конкретного запроса воспользуйтесь страницей контактов.'];
    return $phrases[Locale::base($locale)]??$phrases['en'];
  }
}
