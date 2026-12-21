<?php
declare(strict_types=1);
namespace WSET;
/** Service/site routing over the existing approved snapshot. No external knowledge or guessed service coverage. */
final class WebsiteKnowledge {
  private const TEXT=[
    'nb'=>['Dette er relevant informasjon fra nettstedet:','Jeg kan ikke bekrefte pris, geografisk dekning, tilgjengelighet eller hva som er inkludert utover det som står i kildene.','Du kan bruke kontaktsiden for en konkret avklaring.','Jeg har ingen bekreftede, publiserte opplysninger som besvarer dette.','Her er den publiserte kontaktsiden:','Hvilken av tjenestene mener du?','Her er den publiserte siden:'],
    'en'=>['Here is relevant information from the website:','I cannot confirm price, service area, availability or inclusions beyond what the sources state.','Use the contact page to clarify your specific request.','I have no verified published information answering this.','Here is the published contact page:','Which of the services do you mean?','Here is the published page:'],
    'es'=>['Esta es la información relevante del sitio:','No puedo confirmar precios, zonas, disponibilidad ni inclusiones más allá de lo indicado en las fuentes.','Consulta la página de contacto para aclarar tu caso.','No tengo información publicada y verificada que responda a esto.','Esta es la página de contacto publicada:','¿A cuál de los servicios te refieres?','Esta es la página publicada:'],
    'de'=>['Hier sind relevante Informationen der Website:','Preise, Einsatzgebiet, Verfügbarkeit und Leistungsumfang kann ich nur gemäß den Quellen bestätigen.','Nutzen Sie die Kontaktseite zur konkreten Klärung.','Dazu liegen keine bestätigten veröffentlichten Informationen vor.','Hier ist die veröffentlichte Kontaktseite:','Welche Dienstleistung meinen Sie?','Hier ist die veröffentlichte Seite:'],
    'da'=>['Her er relevante oplysninger fra hjemmesiden:','Jeg kan ikke bekræfte pris, dækningsområde, tilgængelighed eller indhold ud over kilderne.','Brug kontaktsiden til at få din forespørgsel afklaret.','Jeg har ingen bekræftede offentliggjorte oplysninger om dette.','Her er den offentliggjorte kontaktside:','Hvilken af ydelserne mener du?','Her er den offentliggjorte side:'],
    'fi'=>['Tässä on sivuston asiaankuuluvaa tietoa:','En voi vahvistaa hintaa, palvelualuetta, saatavuutta tai sisältöä lähteitä laajemmin.','Voit tarkentaa asiaa yhteydenottosivun kautta.','Minulla ei ole tähän vahvistettua julkaistua tietoa.','Tässä on julkaistu yhteydenottosivu:','Mitä palvelua tarkoitat?','Tässä on julkaistu sivu:'],
    'fr'=>['Voici les informations pertinentes du site :','Je ne peux confirmer le prix, la zone, la disponibilité ou les prestations incluses au-delà des sources.','Utilisez la page de contact pour préciser votre demande.','Je ne dispose pas d’informations publiées et vérifiées répondant à cela.','Voici la page de contact publiée :','De quel service parlez-vous ?','Voici la page publiée :'],
    'nl'=>['Dit is relevante informatie van de website:','Ik kan prijs, werkgebied, beschikbaarheid of inbegrepen diensten niet buiten de bronnen bevestigen.','Gebruik de contactpagina voor een concrete vraag.','Ik heb hierover geen bevestigde gepubliceerde informatie.','Hier is de gepubliceerde contactpagina:','Welke dienst bedoelt u?','Hier is de gepubliceerde pagina:'],
    'pl'=>['Oto odpowiednie informacje ze strony:','Nie mogę potwierdzić ceny, obszaru, dostępności ani zakresu poza informacjami ze źródeł.','Skorzystaj ze strony kontaktowej w celu wyjaśnienia szczegółów.','Nie mam potwierdzonych opublikowanych informacji na ten temat.','Oto opublikowana strona kontaktowa:','Którą usługę masz na myśli?','Oto opublikowana strona:'],
    'sv'=>['Här är relevant information från webbplatsen:','Jag kan inte bekräfta pris, område, tillgänglighet eller innehåll utöver källorna.','Använd kontaktsidan för att få din fråga förtydligad.','Jag har inga bekräftade publicerade uppgifter om detta.','Här är den publicerade kontaktsidan:','Vilken av tjänsterna menar du?','Här är den publicerade sidan:'],
    'ru'=>['Вот соответствующая информация с сайта:','Я не могу подтвердить цену, район обслуживания, доступность или объём услуг сверх указанных в источниках.','Для уточнения воспользуйтесь страницей контактов.','У меня нет подтверждённой опубликованной информации по этому вопросу.','Вот опубликованная страница контактов:','Какую из услуг вы имеете в виду?','Вот опубликованная страница:']
  ];
  private const SCOPE='kost(?:er|nad)|pris|price|cost|precio|cuesta|preis|kosten|hinta|maksaa|prix|tarif|prijs|cena|koszt|стоим|цен[аыу]|garanti|guarantee|garantía|garantie|гарант|inkluder|inkludert|include|inclu[ye]|enthalten|sisäl|compris|inbegrepen|obejmuje|включ|tilgjengelig|available|disponib|verfügbar|saatav|beschikbaar|dostępn|доступ|dekker|dekningsområde|cover|cobertura|gebiet|palvelualue|zone|werkgebied|obszar|район';
  private const CONTACT='kontakt(?:side|siden|e)?|contact(?:o| page)?|get in touch|reach you|contacter|contactar|contatti|kontaktieren|yhteyttä|yhteystiedot|kontaktpagina|skontaktować|связаться|контакт';
  private const STAFF='ansatt|medarbeid|staff|employee|team|emplead|equipo|mitarbeiter|henkilöst|personnel|medewerker|pracown|сотрудник|команда|medarbet';
  private const OWNER='pass(?:e|er) på (?:bolig|leilighet|hus|den)|tilsyn|look after|take care of|cuidar|betreuen|passe på|huolehtia|surveiller|op het huis passen|dopilnować|присмотреть|ta hand om|leie (?:den|boligen|leiligheten) ut|leie ut|rent out|alquilar|vermieten|udleje|vuokrata|louer|verhuren|wynająć|сдавать|hyra ut';
  private const FOLLOW='^(?:[¿¡])?(?:hva koster (?:det|dette)|hva (?:er prisen|er inkludert)|hva innebærer (?:det|dette)|hvordan fungerer (?:det|dette)|gjelder det også.*|er det (?:inkludert|tilgjengelig).*|fortell (?:litt )?mer|hvor kan jeg lese mer|vis (?:meg )?kilden|how much (?:is|does) (?:it|that|this).*|what (?:is included|does it include)|does (?:it|that) also.*|tell me more|where can i read more|show (?:me )?the source|cuánto cuesta.*|qué incluye.*|was kostet (?:das|es).*|hvad koster det.*|mitä se maksaa.*|combien (?:cela|ça) coûte.*|wat kost (?:het|dat).*|ile to kosztuje.*|vad kostar det.*|сколько это стоит.*)[?.! ]*$';
  public static function safeRecord(array $r):bool {return WebsiteKnowledgeState::safeRecord($r);}
  public static function clean(array $data):array {return WebsiteKnowledgeState::clean($data);}
  private static function normal(string $s):string {return trim(preg_replace('~[^\pL\pN]+~u',' ',mb_strtolower_compat($s))??'');}
  private static function phrase(string $message,string $name):bool {
    $name=self::normal($name);return mb_strlen_compat($name)>=3 && str_contains(' '.self::normal($message).' ',' '.$name.' ');
  }
  private static function url(mixed $v):?string {
    // Only ordinary public localized website paths; no encoded traversal, private paths or API routes.
    return is_string($v)&&strlen($v)<=200&&!str_contains($v,'..')&&preg_match('~^/(?:no|en|es|de|da|fi|fr|nl|pl|sv|ru)/[A-Za-z0-9_/-]*$~D',$v)?$v:null;
  }
  private static function source(array $r):?array {
    $url=self::url($r['url']??null);$name=$r['name']??null;
    return $url!==null&&is_string($name)&&trim($name)!==''?['title'=>$name,'url'=>$url]:null;
  }
  public static function explicitProperty(string $message):bool {
    return (bool)preg_match('~(?:\b(?:finn|søk etter|søker etter|søker|vis|looking for|find|search for|show me|busco|buscar|suche|zeig|szukam|ищу|найти|hitta|etsi|cherche|zoek)\s+(?:(?:meg|me|etter|a|an|en|et|un|una|eine|några|une|een|noen)\s+){0,3}(?:bolig|leilighet|hus|villa|eiendom|property|properties|apartment|home|house|vivienda|piso|casa|immobil|wohnung|mieszkan|квартир|дом|bostad|asunto|maison|woning)|\b(?:kjøpe|buy|comprar|acheter|kaufen)\s+(?:en |a |un |une |eine )?(?:bolig|leilighet|property|house|home|vivienda|casa|maison|wohnung))~iu',$message);
  }
  public static function match(string $message,array $context,array $knowledge,array $documents,string $locale,bool $allowFallback=false):?array {
    if(self::explicitProperty($message))return null;
    $lang=Locale::base($locale);$t=self::TEXT[$lang];
    $concepts=array_unique(array_merge(KnowledgeDialogue::concepts($message),SemanticKnowledge::concepts($message)));
    if(preg_match('~pass(?:e|er) på (?:bolig|leilighet|hus|den)|look after (?:my|our|the)|take care of (?:my|our|the)|cuidar de|betreuen|surveiller|ta hand om~iu',$message))$concepts[]='maintenance';
    if(preg_match('~leie (?:den|boligen|leiligheten) ut|leie ut|rent (?:it|the property) out|rent out|hyra ut~iu',$message))$concepts[]='rental';
    $concepts=array_values(array_unique($concepts));
    $fallback=$allowFallback && $knowledge['services']===[];
    if($fallback)$knowledge['services']=PublishedServiceFallback::read($documents,$knowledge['pages'],$locale);
    if($fallback && preg_match('~(?:'.self::OWNER.'|auf das haus aufpassen)~iu',$message)) {
      $concepts[]='rental';
      if(!preg_match('~repar|vedlikehold|repair|maintenance|wartung~iu',$message))$concepts=array_values(array_diff($concepts,['maintenance']));
    }
    if($fallback && in_array('preparation',$concepts,true))$concepts[]='rental';
    if($fallback && preg_match('~aircondition|air conditioning|klimaanlegg|klimaanlag|climatisation|klimatyzac|ilmastointi|aire acondicionado|кондиционирован~iu',$message))$concepts[]='aircon';
    if($fallback && preg_match('~bassengservice|bassengoppfølging|vaske (?:opp )?bassenget|rengjøre bassenget|pool care|pool service~iu',$message))$concepts[]='pool_service';
    // A generic repair word is not evidence for an unrelated requested object.
    if($fallback && preg_match('~\breparasjon av\s+(?!bolig|hus|leilighet|eiendom|kjøkken|bad|gulv|terrasse|basseng|klima|elektr|dør|vindu)\pL+~iu',$message))$concepts=array_values(array_diff($concepts,['maintenance']));
    $concepts=array_values(array_unique($concepts));
    if(!$fallback)$concepts=DynamicServices::concepts($message,$concepts);
    $services=[];
    foreach($knowledge['services'] as $s){
      $id=$s['id']??null;$name=$s['name']??null;
      if(!is_string($id)||!is_string($name)||trim($name)==='')continue;
      if(in_array($id,$concepts,true)||self::phrase($message,$name)||(!$fallback&&DynamicServices::matches($s,$message,$concepts))){$services[$id]=$s;}
    }
    $overview=(bool)preg_match('~hvilke tjenester tilbyr dere|hva (?:dere|kan dere) tilbyr|hva tilbyr dere|vis meg hva dere tilbyr~iu',$message);
    if(!$fallback)$overview=$overview||DynamicServices::overview($message);
    if($overview)foreach($knowledge['services'] as $s)if(is_string($s['id']??null)&&is_string($s['name']??null))$services[$s['id']]=$s;
    $focus=$context['knowledge_focus']??[];
    $active=in_array($context['last_intent']??'',['service_detail','semantic_knowledge','website_service','website_scope','website_contact','website_clarify','website_unknown','services'],true);
    $follow=$active&&preg_match('~'.self::FOLLOW.'~iu',trim($message));
    $contact=(bool)preg_match('~(?:'.self::CONTACT.')~iu',$message)||SemanticKnowledge::hasContactRequest($message);
    $staff=(bool)preg_match('~(?:'.self::STAFF.')~iu',$message);
    $owner=(bool)preg_match('~(?:'.self::OWNER.')~iu',$message);
    $scope=(bool)preg_match('~(?:'.self::SCOPE.')~iu',$message)||(bool)preg_match('~\b(?:i|in|en|à)\s+\p{Lu}[\pL\pM-]+~u',$message);
    $company=(bool)preg_match('~(?:\b(?:dere|you|ustedes|vous|jullie|вы|ni)\b|können sie|kunnen jullie|palvelu|dienstleistung|tjeneste|service|servicio|usług|услуг)~iu',$message);
    $companyRequest=$overview || (!$fallback&&DynamicServices::request($message)&&$services!==[]) || ($company && (bool)preg_match('~(?:\b(?:kan|vil|tilbyr|garanterer)\s+dere\b|\b(?:can|do)\s+you\b)~iu',$message));
    $propertyActive=in_array($context['last_intent']??'',['properties','detail','recommend','compare','property_advisory'],true);
    if($propertyActive&&!$company&&!$owner&&!$contact&&!$staff&&!$follow && ($concepts===[] || preg_match('~(?:hva med|what about|med basseng|with (?:a )?pool|maks|budsjett|budget|soverom|bedroom|dormitorio)~iu',$message)))return null;
    // Explicit staff questions go to the filtered staff registry, not guessed assignments.
    if($staff&&!$services&&!$owner){
      $context['knowledge_focus']=['kind'=>'staff'];
      return self::result(Locale::phrase($locale,'staff').' '.$t[1],'staff',$context,$knowledge['staff'],[]);
    }
    if($concepts===[]&&!$owner&&!$contact&&!$follow&&ContextDialogue::factQuestion($message,$context)!==[]&&!preg_match('~(?:dere|you|ustedes|vous|jullie|вы|sie|ni)~iu',$message))return null;
    if($follow&&!$services){
      $ids=($focus['kind']??'')==='service'?[$focus['id']??null]:(array)($focus['ids']??[]);
      foreach($knowledge['services'] as $s)if(in_array($s['id']??null,$ids,true)&&is_string($s['name']??null))$services[$s['id']]=$s;
      if(count($services)>1){return self::result($t[5].' '.implode(', ',array_column($services,'name')).'.','website_clarify',$context,[],[]);}
    }
    $contacts=[];
    foreach($knowledge['pages'] as $p){
      if(!is_string($p['name']??null))continue;
      if(($p['id']??'')==='contact'||preg_match('~(?:^|/)(?:contact|kontakt|contacto)(?:/|$)~i',(string)($p['url']??''))||preg_match('~^(?:kontakt|contact|contacto|yhteystiedot|контакты)$~iu',$p['name'])){
        if(($src=self::source($p))!==null)$contacts[]=$src;
      }
    }
    if(!$services&&!$concepts&&!$owner&&!$follow&&!$contact&&!$companyRequest){
      // Exact published page names are useful even when there is no authored FAQ.
      $pages=array_values(array_filter($knowledge['pages'],static fn($p)=>is_string($p['name']??null)&&self::phrase($message,$p['name'])&&self::source($p)!==null));
      if(count($pages)!==1)return null;
      $p=$pages[0];$description=trim((string)($p['description']??''));
      return self::result($t[6].' '.$p['name'].($description!==''?' — '.mb_substr_compat($description,0,600):''),'website_page',$context,[],[self::source($p)]);
    }
    // For new topics, prefer an independently matched editorial document to a generic service summary.
    // Existing evidence composition and conflict handling remain in Assistant before this method.
    $dynamicMatch=!$fallback && $services!==[] && (DynamicServices::request($message)||array_diff(array_keys($services),$concepts)!==[]);
    $published=(!$dynamicMatch && !$fallback && !$overview && !$follow && !$contact && count($services)<=1 && !($companyRequest && !$services))?PublishedKnowledge::match($message,$context,$documents,$locale):null;
    if($published!==null){
      if($scope)$published['answer'].=' '.$t[1];
      return $published;
    }
    $lines=[];$sources=[];
    foreach(array_slice($services,0,8,true) as $s){
      $desc=trim((string)($s['description']??''));
      if($fallback && $overview && preg_match('~^(.+?[.!?])(?:\s|$)~u',$desc,$sentence))$desc=$sentence[1];
      $lines[]=$s['name'].($desc!==''?': '.mb_substr_compat($desc,0,600):'');
      if(($src=self::source($s))!==null)$sources[]=$src;
      elseif(!$fallback)foreach($knowledge['pages'] as $p)if(preg_match('~/(?:services|tjenester)/?$~D',(string)($p['url']??''))&&($src=self::source($p))!==null){$sources[]=$src;break;}
    }
    if($lines){
      $answer=$t[0]."\n".implode("\n\n",$lines);
      // The topic match establishes relevance, not availability, scope, location or price.
      $answer.="\n".$t[1];
      if($fallback)$answer.="\n".PublishedServiceFallback::disclaimer($locale);
      if($fallback && $lang==='nb' && $follow && preg_match('~kost|pris~iu',$message) && count($services)===1 && empty($focus['care_and_rental']))$answer='Jeg har ingen bekreftet pris eller avklart omfang for '.reset($services)['name'].'. '.PublishedServiceFallback::disclaimer($locale);
      if($fallback && $lang==='nb' && $follow && preg_match('~kost|pris~iu',$message) && !empty($focus['care_and_rental']))$answer='Mener du pris for tilsyn av boligen eller utleieoppfølging? Ingen pris er dokumentert. '.PublishedServiceFallback::disclaimer($locale);
      if(array_filter($concepts,static function($topic)use($services,$fallback,$message){foreach($services as $id=>$s)if($id===$topic||(!$fallback&&DynamicServices::topicMatches($s,$message,$topic)))return false;return true;}))$answer.=' '.$t[3];
      $context['knowledge_focus']=count($services)===1?['kind'=>'service','id'=>array_key_first($services)]:['kind'=>'services','ids'=>array_keys($services)];
      if($fallback && ($focus['care_and_rental']??false) && $follow)$context['knowledge_focus']['care_and_rental']=true;
      if($fallback && preg_match('~pass(?:e|er) på~iu',$message)&&preg_match('~leie (?:den|boligen) ut|leie ut~iu',$message))$context['knowledge_focus']['care_and_rental']=true;
      $intent=$scope||$follow?'website_scope':'website_service';
    } elseif($contact&&$contacts&&!$owner&&!$concepts&&!$follow&&!$staff){
      $answer=$t[4].' '.$contacts[0]['title'];$intent='website_contact';
    } else {$answer=$t[3];$intent='website_unknown';unset($context['knowledge_focus']);
      if($companyRequest||$owner||$concepts||$follow)foreach($knowledge['pages'] as $page)if(preg_match('~/(?:services|tjenester)/?$~D',(string)($page['url']??'')) && ($src=self::source($page))!==null){$sources[]=$src;break;}
    }
    if($contacts&&($contact||$scope||$follow||$intent==='website_unknown'||$owner)){
      if($intent!=='website_contact')$answer.="\n".$t[2];
      $sources=array_merge($sources,$contacts);
    }
    $result=self::result($answer,$intent,$context,[],array_values(array_unique($sources,SORT_REGULAR)));
    if($fallback && $lines)$result['page_derived']=true;
    if($dynamicMatch && $lines)$result['structured_service']=true;
    return $result;
  }
  private static function result(string $answer,string $intent,array $context,array $items,array $sources):array {
    $context['last_intent']=$intent;$context['turns']=min(1000,(int)($context['turns']??0)+1);
    return compact('answer','intent','context','items','sources');
  }
}
