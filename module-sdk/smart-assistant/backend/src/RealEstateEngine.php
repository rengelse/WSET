<?php
declare(strict_types=1);
namespace WSET;
/** Existing domain engine, isolated behind RealEstateAdapter. Legacy branch order preserved. */
final class RealEstateEngine {
  private IntentParser $parser;
  private PropertyRepository $properties;
  private array $knowledge;
  private array $published;
  private bool $legacyServiceRegistryEmpty;
  private bool $propertyUnavailable=false;
  public function __construct(string $dataDir, ?SourceAdapter $source=null) {
    $source=$source??SourceRegistry::load($dataDir);
    try {$rows=$source->properties();}
    catch (\Throwable $e) {
      if(!$source instanceof CbpmLiveAdapter)throw $e;
      // Isolate the production catalogue only; corrupt website knowledge still fails closed.
      error_log('WSET property source unavailable: '.get_class($e));
      $this->propertyUnavailable=true;$rows=[];
    }
    $this->parser=new IntentParser($rows);
    $this->properties=new PropertyRepository($dataDir.'/properties.json',$rows);
    $site=WebsiteKnowledgeState::load($source);
    $this->legacyServiceRegistryEmpty=$site['legacyServiceRegistryEmpty'];
    $this->knowledge=$site['knowledge'];
    $this->published=$site['published'];
  }
  /** Read-only lookup from the same published inventory used for legacy search. */
  public function publishedCatalogueItem(string $id):?array {
    $item=$this->properties->find($id);
    return $item&&WebsiteKnowledge::safeRecord($item)&&($item['publication_status']??'published')==='published'&&($item['offer_type']??'sale')==='sale'?$item:null;
  }
  public function journeyPages():array {return $this->knowledge['pages'];}
  /** Explicit viewing requests are read-only; only the published contact page can be offered. */
  public function journeyResponse(string $message,string $locale,array $context):?array {
    if(!CustomerJourney::viewingRequested($message,$locale))return null;
    $url=CustomerJourney::route($this->journeyPages(),$locale,'contact');if($url===null)return null;
    $ids=(array)($context['last_property_ids']??[]);$focused=$context['focused_property_id']??null;
    if(!is_string($focused)||(!in_array($focused,$ids,true)&&$focused!==($context['viewed_property_id']??null)))$focused=count($ids)===1?$ids[0]:null;
    if($focused===null&&count($ids)>1)return $this->result(CustomerJourney::viewingText($locale,true),'clarify',$context,[],$locale);
    $item=is_string($focused)?$this->properties->find($focused):null;
    if($item&&WebsiteKnowledge::safeRecord($item)&&($item['publication_status']??'published')==='published'&&($item['offer_type']??'sale')==='sale')return $this->result(CustomerJourney::viewingText($locale),'journey_contact',$context,[$item],$locale);
    $result=$this->result(CustomerJourney::viewingText($locale),'website_contact',$context,[],$locale);
    $result['sources']=[['title'=>'Contact','url'=>$url]];return $result;
  }
  /** A page or explicit viewer selection is a hint, never a new source of property data. */
  public function withViewedProperty(array $context,mixed $hint):array {
    if(!is_array($hint)||!is_string($hint['property_id']??null)||!preg_match('/^[1-9][0-9]{0,15}$/D',$hint['property_id']))return $context;
    $id=$hint['property_id'];$source=$hint['view_source']??null;
    $ids=(array)($context['last_property_ids']??[]);
    if($source==='viewer') {if(!in_array($id,$ids,true))return $context;}
    elseif($source==='page'||$source==='map') {if(!is_string($hint['page']??null)||!preg_match($source==='page'?'~^/(no|en|es|de|da|fi|fr|nl|pl|sv|ru)/eiendommer/bolig\.php$~D':'~^/(no|en|es|de|da|fi|fr|nl|pl|sv|ru)/eiendommer/(?:index\.php)?$~D',$hint['page']))return $context;}
    else return $context;
    $item=$this->properties->find($id);
    if(!$item||!WebsiteKnowledge::safeRecord($item)||($item['publication_status']??'published')!=='published'||($item['offer_type']??'sale')!=='sale')return $context;
    // Never renumber an existing search list to accommodate a different detail page.
    if(!$ids)$context['last_property_ids']=[$id];
    $context['focused_property_id']=$id;
    $context['viewed_property_id']=$id;
    unset($context['knowledge_focus']);
    return $context;
  }
  /** Explicit map requests for the current result set; never navigate on the server. */
  public function mapResponse(string $message,string $locale,array $context):?array {
    $patterns=['nb'=>'^(?:vis(?: meg)? (?:alle(?: disse)?(?: boligene)?|disse boligene|disse|denne boligen|denne|den|boligen|(?:bolig |nr\.?\s*|nummer )\d+)|hvor ligger (?:den|denne|boligen|(?:bolig |nr\.?\s*|nummer )\d+))(?:\s+på kart(?:et)?)?[?.! ]*$','en'=>'^(?:show (?:me )?(?:all(?: these properties)?|these properties|these|this property|it|property \d+|number \d+) on (?:the )?map|where is (?:it|this property))[?.! ]*$','es'=>'^(?:muestra (?:estos inmuebles|este inmueble|todos) en el mapa|¿?dónde está este inmueble)[?.! ]*$','de'=>'^(?:zeige (?:diese immobilien|diese immobilie|alle) auf der karte)[?.! ]*$','da'=>'^vis (?:disse boliger|alle|denne bolig|boligen) på kortet[?.! ]*$','fi'=>'^näytä (?:nämä asunnot|tämä asunto|kaikki) kartalla[?.! ]*$','fr'=>'^affiche(?:z)? (?:ces biens|ce bien|tous les biens) sur la carte[?.! ]*$','nl'=>'^toon (?:deze woningen|deze woning|alle woningen) op de kaart[?.! ]*$','pl'=>'^pokaż (?:te nieruchomości|tę nieruchomość|wszystkie) na mapie[?.! ]*$','sv'=>'^visa (?:dessa bostäder|denna bostad|alla) på kartan[?.! ]*$','ru'=>'^покажи (?:эти объекты|этот объект|все объекты) на карте[?.! ]*$'];
    $base=Locale::base($locale);$pattern=$patterns[$base]??null;
    // Norwegian show commands without an explicit map target retain existing detail behaviour.
    if(!$pattern||!preg_match('~'.$pattern.'~iu',trim($message))||($base==='nb'&&!preg_match('~kart|^hvor ligger~iu',$message)))return null;
    if($this->propertyUnavailable)return $this->unavailable($locale,$context);
    $ids=(array)($context['last_property_ids']??[]);$focused=$context['focused_property_id']??null;
    $ref=Conversation::action($message,$context);
    $numbered=(bool)preg_match('~\b(?:bolig|nr\.?|nummer|property|number)\s*(\d+)~iu',$message,$numberMatch);
    $single=$numbered||(bool)preg_match('~(?:\b(?:denne|den|boligen|nr\.?|nummer|this|it|number|property)\b|este inmueble|diese immobilie\b|denna bostad|denne bolig|tämä asunto|ce bien|deze woning\b|tę nieruchomość|этот объект)~iu',$message);
    if($single){$id=$numbered?($ids[(int)$numberMatch[1]-1]??null):($ref['action']==='detail'?$ref['id']:($focused??(count($ids)===1?$ids[0]:null)));$ids=is_string($id)?[$id]:[];}
    $items=[];foreach(array_slice($ids,0,10) as $id){$item=is_string($id)?$this->properties->find($id):null;if($item&&WebsiteKnowledge::safeRecord($item)&&($item['publication_status']??'published')==='published'&&($item['offer_type']??'sale')==='sale')$items[]=$item;}
    if(!$items)return $this->result($this->clarify($locale),'clarify',$context,[],$locale);
    $copy=['nb'=>'Jeg kan vise de valgte boligene på kartet.','en'=>'I can show the selected properties on the map.','es'=>'Puedo mostrar los inmuebles seleccionados en el mapa.','de'=>'Ich kann die ausgewählten Immobilien auf der Karte zeigen.','da'=>'Jeg kan vise de valgte boliger på kortet.','fi'=>'Voin näyttää valitut asunnot kartalla.','fr'=>'Je peux afficher les biens sélectionnés sur la carte.','nl'=>'Ik kan de geselecteerde woningen op de kaart tonen.','pl'=>'Mogę pokazać wybrane nieruchomości na mapie.','sv'=>'Jag kan visa de valda bostäderna på kartan.','ru'=>'Могу показать выбранные объекты на карте.'];
    $result=$this->result($copy[$base]??$copy['en'],'properties',$context,$items,$locale);$result['map_requested']=true;return $result;
  }
  public function respond(string $message,string $locale,array $context=[],array $activeLocales=DialogueLanguage::CODES):array {
    $turn=CoreConversation::prepare($message,$locale,$context,$activeLocales);
    $requested=$turn['requested'];$code=$turn['code'];$locale=$turn['locale'];$message=$turn['message'];
    if ($message==='') return $this->result(Locale::phrase($locale,'empty'),'empty',$context,[],$locale);
    // Alternatives are tied to the exact previous search and are single-use.
    $pending=$context['pending_alternatives']??null;
    unset($context['pending_alternatives'],$context['pending_relaxation']);
    if(is_array($pending) && ($pending['original']??null)===($context['criteria']??null) && !empty($pending['options'])) {
      $options=$pending['options'];$choice=AlternativeSearch::selection($message,$options,$locale);
      if($choice!==null) {
        if($this->propertyUnavailable)return $this->unavailable($locale,$context);
        $selected=$options[$choice]['criteria'];
        if(!$this->properties->search($selected,1)) {
          $fresh=AlternativeSearch::proposals($this->properties,$context['criteria']);
          if($fresh)$context['pending_alternatives']=['original'=>$context['criteria'],'options'=>$fresh];
          return $this->result(AlternativeSearch::note($locale,true).' '.AlternativeSearch::answer($fresh,$locale),'clarify',$context,[],$locale);
        }
        return $this->alternativeResponse($selected,$context,$locale);
      }
      if(AlternativeSearch::affirmative($message)) {
        $context['pending_alternatives']=$pending;
        return $this->result(AlternativeSearch::answer($options,$locale),'clarify',$context,[],$locale);
      }
      if(AlternativeSearch::decline($message))return $this->result(AlternativeSearch::note($locale),'clarify',$context,[],$locale);
      // A new budget is an explicit modification, not a silent acceptance of a proposal.
      $budget=NeedsDiscovery::bareBudget($message);
      if($budget!==null && isset($context['criteria']['max_price'])) {
        if($this->propertyUnavailable)return $this->unavailable($locale,$context);
        $criteria=$context['criteria'];$criteria['max_price']=$budget;
        return $this->alternativeResponse($criteria,$context,$locale);
      }
    }
    if($requested!==null && in_array($requested,$activeLocales,true)) {
      $context['dialogue_language']=$code;
      return $this->result(DialogueLanguage::confirm($code),'language',$context,[],$locale);
    }
    if($requested!==null) return $this->result(Locale::phrase($locale,'unknown'),'clarify',$context,[],$locale);
    if(Locale::base($locale)==='nb' && preg_match('~^(?:jeg vil kjøpe bolig,? men trenger litt hjelp|jeg trenger hjelp til å kjøpe bolig)[?.! ]*$~iu',$message))return $this->result('Selvsagt. Hva er det viktigste for deg – område, budsjett eller boligtype? Vi kan starte med det du vet.','clarify',$context,[],$locale);
    if(Locale::base($locale)==='nb' && !empty($context['last_property_ids']) && preg_match('~^hvilken (?:ligger best til|har best beliggenhet)[?.! ]*$~iu',$message))return $this->result('Hva betyr best beliggenhet for deg – kort vei til stranden, et roligere område eller nærhet til butikker? Jeg kan sammenligne det som er dokumentert i annonsene.','clarify',$context,[],$locale);
    // Explicit reference queries must never silently become an unfiltered search.
    if(preg_match('~^(?:vis(?: meg)? (?:bolig )?|finn (?:bolig )?|bolig |referanse )?((?:N|SP)\d{3,12})[.?! ]*$~iu',$message,$ref)) {
      if($this->propertyUnavailable)return $this->unavailable($locale,$context);
      $matches=array_values(array_filter($this->properties->all(),static fn($p)=>strcasecmp((string)($p['reference']??''),$ref[1])===0));
      if(count($matches)!==1) return $this->result(Locale::phrase($locale,'none'),'clarify',$context,[],$locale);
      $item=$matches[0];$context['last_property_ids']=[$item['id']];$context['focused_property_id']=$item['id'];$context['last_intent']='detail';unset($context['comparison_ids']);
      return $this->result(Detail::describe($item,$locale),'detail',$context,[$item],$locale);
    }
    if(Locale::base($locale)==='nb' && preg_match('~\b(?:ikke|uten)\s+(?:en )?villa\b~iu',$message))return $this->result('Jeg forstår at du ikke ønsker villa. Vil du søke etter leilighet eller rekkehus?','clarify',$context,[],$locale);
    if(Locale::base($locale)==='nb' && preg_match('~^(?:god morgen|god kveld)[!. ]*$~iu',$message))return $this->result('Hei! Hva kan jeg hjelpe deg med?','welcome',$context,[],$locale);
    if(Locale::base($locale)==='nb' && preg_match('~^(?:ha det|farvel)[!. ]*$~iu',$message))return $this->result('Ha det fint! Du er velkommen tilbake.','thanks',$context,[],$locale);
    if(Locale::base($locale)==='nb' && preg_match('~^(?:hva kan du hjelpe meg med|kan du forklare litt enklere)[?.! ]*$~iu',$message))return $this->result('Jeg kan hjelpe med å finne og sammenligne boliger og vise publisert informasjon om tjenester. Hva ønsker du å se nærmere på?','clarify',$context,[],$locale);
    if(Locale::base($locale)==='nb' && preg_match('~^om (?:selskapet|oss)[?.! ]*$~iu',$message)) {
      foreach($this->published as $doc)if(($doc['id']??'')==='page-about') {
        $tr=$doc['translations']['nb']??$doc['translations']['no']??null;
        if(is_array($tr)&&is_string($tr['body']??null)){
          $context['last_intent']='published_knowledge';$context['knowledge_focus']=['kind'=>'published','id'=>'page-about'];
          $result=$this->result('På nettstedet står det: '.mb_substr_compat($tr['body'],0,600),'published_knowledge',$context,[],$locale);$result['sources']=[['title'=>$tr['title']??'Om oss','url'=>$doc['url']??'/no/about/']];return $result;
        }
      }
    }
    // Social turns and explicit recaps must not mutate listing filters or focus.
    $social=HumanDialogue::classify($message);
    if($social!==null) {
      $answer=HumanDialogue::response($social,$locale,$context);
      $context=CoreConversation::countSocial($context,$social);
      // Keep last_intent: a social turn must not break property/service follow-ups.
      return $this->result($answer,$social,$context,[],$locale);
    }
    // Begin discovery only for a broad purchase request or a standalone sea-view wish.
    // Do not intercept explicit searches, property references, or service questions.
    $discovering=isset($context['discovery_question']);
    $startDiscovery=NeedsDiscovery::entry($message,$locale) || (NeedsDiscovery::seaOnly($message) && empty($context['last_property_ids']));
    $skipDiscovery=$discovering && (NeedsDiscovery::skip($message,$locale) || (bool)preg_match('~\b(?:nullstill|start på nytt|clear filters|reset search|reiniciar búsqueda|сбросить фильтр)\b~iu',$message));
    $anyType=$discovering && ($context['discovery_question']==='type') && NeedsDiscovery::any($message,$locale);
    if($startDiscovery && !$discovering && empty($context['last_property_ids']) && empty($context['criteria'])) {
      if($this->propertyUnavailable)return $this->unavailable($locale,$context);
      $context['criteria']=NeedsDiscovery::seaOnly($message)?['sea_view'=>true]:[];
      $context['discovery_question']='type';$context['last_intent']='clarify';
      $context['turns']=min(1000,(int)($context['turns']??0)+1);
      return $this->result(NeedsDiscovery::question('type',$locale,$context['criteria']),'clarify',$context,[],$locale)+['discovery_prompt'=>'type'];
    }
    $site=WebsiteKnowledge::match($message,$context,$this->knowledge,$this->published,$locale,$this->legacyServiceRegistryEmpty);
    if($site!==null) {
      $reasoned=EvidenceReasoning::match($message,$context,$this->published,$locale);
      $site=(($site['page_derived']??false)||($site['structured_service']??false))?$site:($reasoned??$site);
      $result=$this->result($site['answer'],$site['intent'],$site['context'],$site['items'],$locale);
      $result['sources']=$site['sources']??[];
      return $result;
    }
    if($this->propertyUnavailable && (WebsiteKnowledge::explicitProperty($message)||Comparison::requested($message,$locale,$context)||ContextDialogue::factQuestion($message,$context)!==[]))return $this->unavailable($locale,$context);
    // Resolve comparisons before factual follow-ups or recommendation ranking.
    // Do not mutate hard/soft filters, focus or numbering of the last search.
    if (Comparison::requested($message,$locale,$context)) {
      return $this->compare($message,$locale,$context);
    }
    // Explicit requests for the reason behind a numbered recommendation. Revalidate against
    // current catalogue and hard requirements without renumbering or replacing the last search.
    if(Locale::base($locale)==='nb' && preg_match('~^hvorfor (?:anbefaler du|ikke)\s+(?:bolig\s+)?(?:nummer|nr\.?)\s*(\d+)[?.! ]*$~iu',$message,$why)) {
      $previous=(array)($context['last_property_ids']??[]);$pos=(int)$why[1]-1;
      if(!isset($previous[$pos]))return $this->result($this->clarify($locale),'clarify',$context,[],$locale);
      $hard=(array)($context['criteria']??[]);$soft=(array)($context['soft_requirements']??[]);$prefs=(array)($context['preferences']??[]);
      $eligible=array_values(array_filter($this->properties->search($hard,PHP_INT_MAX),static fn($item)=>in_array($item['id'],$previous,true)));
      $ranked=Recommendations::rank($eligible,$prefs,$soft,$hard);$selected=null;
      foreach($ranked as $row)if($row['item']['id']===$previous[$pos]){$selected=$row;break;}
      if($selected===null)return $this->result('Boligen er ikke lenger tilgjengelig med de valgte kriteriene. Gjør et nytt søk.','clarify',$context,[],$locale);
      $chosen=[$selected];$intro='Her er grunnlaget for å vurdere bolig '.($pos+1).'.';
      if(isset($ranked[0])&&$ranked[0]['item']['id']!==$selected['item']['id']){
        array_unshift($chosen,$ranked[0]);
        $intro.=' Begge er aktuelle treff; rekkefølgen er ikke en vurdering av boligens kvalitet. Her er de dokumenterte forskjellene.';
      }
      $positions=[];foreach($previous as $i=>$id)$positions[$id]=$i+1;
      $answer=$intro."\n".Recommendations::explain($chosen,$prefs,$locale,$hard,$soft,$positions);
      return $this->result($answer,'recommend',$context,array_column($chosen,'item'),$locale);
    }
    // Factual follow-ups must not silently mutate search criteria (e.g. "Does it have a pool?").
    $field=ContextDialogue::factQuestion($message,$context);
    if ($field!==[]) {
      $ref=Conversation::action($message,$context);
      if ($ref['action']==='clarify' || $ref['action']==='compare') {
        $context['last_intent']='clarify';
        $context['turns']=min(1000,(int)($context['turns']??0)+1);
        return $this->result($this->clarify($locale),'clarify',$context,[],$locale);
      }
      $id=$ref['action']==='detail' ? $ref['id'] : ($context['focused_property_id']??null);
      $known=is_string($id) && (in_array($id,(array)($context['last_property_ids']??[]),true)||$id===($context['viewed_property_id']??null));
      $property=$known?$this->properties->find($id):null;
      if($property===null) {
        $context['last_intent']='clarify';
        $context['turns']=min(1000,(int)($context['turns']??0)+1);
        return $this->result($this->clarify($locale),'clarify',$context,[],$locale);
      }
      $context['focused_property_id']=$id;
      $context['last_intent']='detail';
      $context['turns']=min(1000,(int)($context['turns']??0)+1);
      return $this->result(implode(' ',array_map(static fn(string $f):string=>ContextDialogue::fact($property,$f,$locale),$field)),'detail',$context,[$property],$locale);
    }
    if(!WebsiteKnowledge::explicitProperty($message)) {
    // Evidence-only synthesis of two independently verified published topics, and
    // explicitly scoped follow-ups. Preserve the property search state.
    $reasoned=EvidenceReasoning::match($message,$context,$this->published,$locale);
    if($reasoned!==null) {
      $result=$this->result($reasoned['answer'],$reasoned['intent'],$reasoned['context'],[],$locale);
      $result['sources']=$reasoned['sources'];
      return $result;
    }
    // v1.3: partial answers identify the supported part, and refuse unsupported claims.
    $partial=PartialKnowledge::match($message,$context,$this->published,$locale);
    if($partial!==null) {
      $result=$this->result($partial['answer'],$partial['intent'],$partial['context'],[],$locale);
      $result['sources']=$partial['sources'];
      return $result;
    }
    // v1.4: strictly scoped, localized knowledge paraphrase and applicability follow-ups.
    // No claim about inclusion is made when the source does not explicitly support it.
    $adapted=AdaptiveDialogue::match($message,$context,$this->published,$locale);
    if($adapted!==null) {
      $result=$this->result($adapted['answer'],$adapted['intent'],$adapted['context'],[],$locale);
      $result['sources']=$adapted['sources'];
      return $result;
    }
    // v1.3: concise, evidence-scoped answers to source/navigation follow-ups.
    $contextual=ContextualKnowledge::match($message,$context,$this->published,$locale);
    if($contextual!==null) {
      $result=$this->result($contextual['answer'],$contextual['intent'],$contextual['context'],[],$locale);
      $result['sources']=$contextual['sources'];
      return $result;
    }
    // Composite service + contact questions must not be swallowed by the generic staff-intent matcher.
    if (SemanticKnowledge::hasContactRequest($message)) {
      $compound=SemanticKnowledge::match($message,$context,$this->knowledge,$locale);
      if($compound!==null) return $this->result($compound['answer'],$compound['intent'],$compound['context'],$compound['items'],$locale);
    }
    // Narrow knowledge retrieval first, but never override an explicit property fact question.
    $knowledgeMatch=KnowledgeDialogue::match($message,$context,$this->knowledge,$locale);
    if($knowledgeMatch!==null) {
      // This does not modify property criteria or a focused listing.
      return $this->result($knowledgeMatch['answer'],$knowledgeMatch['intent'],$knowledgeMatch['context'],$knowledgeMatch['items'],$locale);
    }
    // Narrow multilingual paraphrase retrieval; never substitutes external or unverified facts.
    $semantic=SemanticKnowledge::match($message,$context,$this->knowledge,$locale);
    if($semantic!==null) {
      return $this->result($semantic['answer'],$semantic['intent'],$semantic['context'],$semantic['items'],$locale);
    }
    // Author-approved FAQ retrieval: exact curated phrasings, no invented business facts.
    $faq=KnowledgeExpansion::match($message,$context,$this->knowledge,$locale);
    if($faq!==null) return $this->result($faq['answer'],$faq['intent'],$faq['context'],$faq['items'],$locale);
    // Published page content is retrieved only after higher-priority structured intents and FAQ.
    // Keep numeric / listing filters with the property parser, not page matching.
    $likelyPropertySearch=(bool)preg_match('~(?:\b\d[\d .,.]*\s*(?:€|eur|euro|k)\b|\b(?:under|below|moins de|hasta|bis|poniżej|до)\s*\d|\b(?:soverom|bedrooms|dormitorios|schlafzimmer|спальн|sypialni)\b)~iu',$message);
    if(!$likelyPropertySearch) {
      $published=PublishedKnowledge::match($message,$context,$this->published,$locale);
      if($published!==null) {
        $result=$this->result($published['answer'],$published['intent'],$published['context'],[],$locale);
        $result['sources']=$published['sources'];
        return $result;
      }
    }
    }
    $advice=AdvisoryDialogue::match($message,$context,$this->knowledge,$locale);
    if($advice!==null) {
      return $this->result($advice['answer'],$advice['intent'],$advice['context'],$advice['items'],$locale);
    }
    $personal=PersonalizedProperty::interpret($message,(array)($context['soft_requirements']??[]));
    $analysis=$this->parser->parse($message,$context,$locale);
    if(preg_match('~\b(?:nullstill|start på nytt|clear filters|reset search|reiniciar búsqueda|сбросить фильтр)\b~iu',$message)) {
      $context['soft_requirements']=[];
    }
    if($personal['changed'] && ($analysis['intent']==='properties' || ($analysis['intent']==='unknown' && isset($context['criteria'])))) {
      $context['soft_requirements']=$personal['soft'];
      foreach($personal['soft_keys'] as $key) unset($analysis['criteria'][$key]);
      if(isset($personal['soft']['pool_type']) && in_array('pool_type',$personal['soft_keys'],true))unset($analysis['criteria']['pool']);
      foreach($personal['hard'] as $key=>$value) $analysis['criteria'][$key]=$value;
      $analysis['has_filter']=true;
      $analysis['intent']='properties';
    }
    if($analysis['intent']==='properties') {
      foreach($analysis['criteria'] as $key=>$value) unset($context['soft_requirements'][$key]);
    }
    if($discovering) {
      $budget=NeedsDiscovery::bareBudget($message);
      if($budget!==null && $context['discovery_question']==='budget') {
        $analysis['criteria']['max_price']=$budget;unset($analysis['criteria']['min_price']);
        $analysis['has_filter']=true;$analysis['intent']='properties';
      }
      if($anyType) {unset($analysis['criteria']['type']);$analysis['has_filter']=true;$analysis['intent']='properties';}
      if($skipDiscovery) {$analysis['intent']='properties';$analysis['has_filter']=true;}
      if($analysis['intent']==='properties' && !$analysis['conflict'] && !$skipDiscovery && !WebsiteKnowledge::explicitProperty($message) && !preg_match('~^(?:finn|vis|søk|find|show|search|buscar|muestra|suche|zeige|hitta|visa|zoek|toon|etsi|näytä|cherche|montre|szukaj|pokaż|найди|покажи)\b~iu',$message) && !isset($analysis['criteria']['max_price']) && !isset($analysis['criteria']['min_price']) && ($analysis['has_filter']||$anyType)) {
        if($this->propertyUnavailable)return $this->unavailable($locale,$context);
        $context['criteria']=$analysis['criteria'];$context['preferences']=$analysis['preferences'];
        $context['discovery_question']='budget';$context['last_intent']='clarify';
        $context['turns']=min(1000,(int)($context['turns']??0)+1);
        return $this->result(NeedsDiscovery::question('budget',$locale,$context['criteria']),'clarify',$context,[],$locale)+['discovery_prompt'=>'budget'];
      }
      if($analysis['intent']==='properties' || in_array($analysis['intent'],['services','staff','pages'],true))unset($context['discovery_question']);
    }
    if(Locale::base($locale)==='nb' && preg_match('~lettstelt bolig~iu',$message) && !$analysis['has_filter'])return $this->result('Ønsker du en leilighet eller en bolig på ett plan? Jeg kan ikke bekrefte vedlikeholdsbehov uten dokumenterte opplysninger.','clarify',$context,[],$locale);
    if($this->propertyUnavailable && ($analysis['intent']==='properties'||$analysis['intent']==='compare'||$analysis['lifestyle']||Conversation::action($message,$context)['action']==='detail'))return $this->unavailable($locale,$context);
    $intent=$analysis['intent'];$items=[];$answer='';$personalizedRank=[];
    // A new, explicit subject cancels an unanswered numeric clarification.
    if (($context['pending_measure']??null)!==null && in_array($intent,['staff','services','pages','welcome'],true)) {
      unset($context['pending_measure']);
    }
    $context['preferences']=$analysis['preferences'];
    $context['last_corrections']=$analysis['corrections'];
    if ($analysis['conflict']) {
      $context['last_intent']='clarify';
      return $this->result(ConversationTone::conflict($locale),'clarify',$context,[],$locale);
    }
    $guidance=DialogueGuidance::question($message,$analysis,$context);
    if($guidance!==null) {
      $context['last_intent']='clarify';
      $context['pending_measure']=$guidance;
      $context['turns']=min(1000,(int)($context['turns']??0)+1);
      return $this->result(DialogueGuidance::reply($guidance,$locale),'clarify',$context,[],$locale);
    }
    // An answer to a previous budget clarification must explicitly provide a price.
    if(($context['pending_measure']??null)==='price' && $analysis['has_filter'] && isset($analysis['criteria']['max_price'])) {
      unset($context['pending_measure']);
      $intent='properties';
    } elseif (($context['pending_measure']??null)==='area' && isset($analysis['criteria']['min_area_m2']) && $analysis['has_filter']) {
      unset($context['pending_measure']);
      $intent='properties';
    }
    $rankingRequested=Recommendations::isRequest($message);
    $references=Conversation::action($message,$context);
    if($rankingRequested && !in_array($intent,['services','staff','pages'],true) && ($analysis['has_filter'] || ($intent==='properties' && empty($context['last_property_ids']))))$intent='properties';
    // References and comparisons win over general search only in messages with no new search filters.
    if ($rankingRequested && !$analysis['has_filter'] && !empty($context['last_property_ids']) && !in_array($intent,['services','staff','pages'],true)) {
       // Revalidate previously shown IDs against the current published catalogue and hard criteria.
       $eligible=$this->properties->search((array)($context['criteria']??[]),PHP_INT_MAX);
       $previous=(array)$context['last_property_ids'];
       $items=array_values(array_filter($eligible,static fn($item)=>in_array($item['id'],$previous,true)));
       $intent='recommend';
       $personalizedRank=array_slice(Recommendations::rank($items,(array)($context['preferences']??[]),(array)($context['soft_requirements']??[]),(array)($context['criteria']??[])),0,4);
       $items=array_column($personalizedRank,'item');
       $answer=Recommendations::explain($personalizedRank,(array)($context['preferences']??[]),$locale,(array)($context['criteria']??[]),(array)($context['soft_requirements']??[]));
       unset($context['comparison_ids']);
       $context['last_property_ids']=array_column($items,'id');
       unset($context['focused_property_id']);
    } elseif (!$analysis['has_filter'] && $references['action']==='detail') {
       $item=$this->properties->find($references['id']);
       $known=in_array($references['id'],(array)($context['last_property_ids']??[]),true)||$references['id']===($context['viewed_property_id']??null);
       if ($item!==null && $known) {
         $intent='detail';$items=[$item];$answer=Detail::describe($item,$locale);
         $context['focused_property_id']=$item['id'];
       } else {$intent='clarify';$answer=$this->clarify($locale);}
    } elseif (!$analysis['has_filter'] && $references['action']==='clarify') {
       $intent='clarify';$answer=$this->clarify($locale);
    } elseif ($references['action']==='compare' || $intent==='compare') {
       return $this->compare($message,$locale,$context);
    } elseif ($intent==='welcome') $answer=Locale::phrase($locale,'welcome');
    elseif ($intent==='properties' || $analysis['lifestyle']) {
      [$answer,$items,$context,$personalizedRank]=$this->searchProperties($analysis,$context,$locale,$rankingRequested);
    } elseif ($intent==='services') {$items=$this->knowledge['services'];$answer=Locale::phrase($locale,'services');}
    elseif ($intent==='staff') {$items=$this->knowledge['staff'];$answer=Locale::phrase($locale,'staff');}
    elseif ($intent==='pages') {$items=$this->knowledge['pages'];$answer=Locale::phrase($locale,'pages');}
    else {
      $topic=($context['knowledge_focus']['kind']??'')==='service' ? 'unknown_service' :
         (!empty($context['last_property_ids']) ? 'unknown_property' : null);
      $answer=$topic!==null ? HumanDialogue::response($topic,$locale,$context) : Locale::phrase($locale,'unknown');
      $counts=(array)($context['social_reply_counts']??[]);
      if($topic!==null) {$counts[$topic]=min(1000,(int)($counts[$topic]??0)+1);$context['social_reply_counts']=$counts;}
    }
    $context['last_intent']=$intent;
    $context['turns']=min(1000,(int)($context['turns']??0)+1);
    $result=$this->result($answer,$intent,$context,$items,$locale);
    if(in_array($intent,['properties','recommend'],true) && $personalizedRank) $result['personalized']=['ranking'=>array_map(static fn($r)=>['id'=>$r['item']['id'],'score'=>$r['score'],'matched'=>$r['matched'],'unknown'=>$r['unknown'],'unmet'=>$r['unmet']],$personalizedRank),'hard_requirements'=>$context['criteria']??[],'soft_requirements'=>$context['soft_requirements']??[]];
    return $result;
  }
  private function searchProperties(array $analysis,array $context,string $locale,bool $rankingRequested=false):array {
    $personalizedRank=[];
      $context['criteria']=$analysis['criteria'];
      unset($context['pending_alternatives'],$context['pending_relaxation']);
      // Rank across every eligible snapshot listing BEFORE limiting visible cards.
      $items=$this->properties->search($analysis['criteria'],PHP_INT_MAX);
      if ($items) {
        $matchingCount=count($items);
        $hasWishes=!empty($context['soft_requirements']) || !empty($context['preferences']);
        if($hasWishes || $rankingRequested) {
          $personalizedRank=array_slice(Recommendations::rank($items,(array)($context['preferences']??[]),(array)($context['soft_requirements']??[]),$analysis['criteria']),0,4);
          $items=array_column($personalizedRank,'item');
          $answer=sprintf(ContextDialogue::preface($locale,(int)($context['turns']??0)),$matchingCount)."\n".Recommendations::explain($personalizedRank,(array)($context['preferences']??[]),$locale,$analysis['criteria'],(array)($context['soft_requirements']??[]));
        } else {
          $items=array_slice($items,0,10);
          $answer=sprintf(ContextDialogue::preface($locale,(int)($context['turns']??0)),$matchingCount);
        }
      } else {
        $answer='';
        if(!empty($analysis['preferences']['terrace_space'])&&Locale::base($locale)==='nb')$answer.=' Ønsket om stor terrasse er beholdt; jeg kan vurdere dokumentert terrasseareal når vi har treff, men vil ikke anta en størrelse.';
        if(!empty($analysis['criteria']['walking_beach'])) {
          $walking=['nb'=>'Gangavstand krever dokumenterte gangruter; oppgitt strandavstand alene er ikke nok.','en'=>'Walking distance requires documented walking routes; the listed beach distance alone is not enough.','es'=>'La distancia a pie requiere rutas peatonales documentadas; la distancia indicada a la playa no basta.','de'=>'Eine Gehentfernung erfordert dokumentierte Fußwege; die angegebene Strandentfernung reicht nicht aus.','da'=>'Gåafstand kræver dokumenterede gangruter; den angivne strandafstand er ikke nok.','fi'=>'Kävelyetäisyys vaatii dokumentoidun kävelyreitin; pelkkä rantaetäisyys ei riitä.','fr'=>'La distance à pied exige un itinéraire piéton documenté; la distance à la plage ne suffit pas.','nl'=>'Loopafstand vereist een gedocumenteerde wandelroute; alleen de strandafstand is niet genoeg.','pl'=>'Odległość piesza wymaga udokumentowanej trasy; sama odległość od plaży nie wystarcza.','sv'=>'Gångavstånd kräver dokumenterade gångvägar; angivet strandavstånd räcker inte.','ru'=>'Пешая доступность требует подтверждённого маршрута; одного расстояния до пляжа недостаточно.'];
          $answer.=' '.$walking[Locale::base($locale)];
        }
        $options=AlternativeSearch::proposals($this->properties,$analysis['criteria']);
        if($options)$context['pending_alternatives']=['original'=>$analysis['criteria'],'options'=>$options];
        $answer=AlternativeSearch::answer($options,$locale,$answer);
      }
      unset($context['comparison_ids']);
      $context['last_property_ids']=array_column($items,'id');
      unset($context['focused_property_id']);
    return [$answer,$items,$context,$personalizedRank];
  }
  private function alternativeResponse(array $criteria,array $context,string $locale):array {
    $analysis=['criteria'=>$criteria,'preferences'=>(array)($context['preferences']??[])];
    [$answer,$items,$context,$rank]=$this->searchProperties($analysis,$context,$locale);
    $context['last_intent']='properties';$context['turns']=min(1000,(int)($context['turns']??0)+1);
    unset($context['discovery_question'],$context['pending_measure'],$context['viewed_property_id']);
    $result=$this->result($answer,'properties',$context,$items,$locale);
    if($rank)$result['personalized']=['ranking'=>array_map(static fn($r)=>['id'=>$r['item']['id'],'score'=>$r['score'],'matched'=>$r['matched'],'unknown'=>$r['unknown'],'unmet'=>$r['unmet']],$rank),'hard_requirements'=>$criteria,'soft_requirements'=>$context['soft_requirements']??[]];
    return $result;
  }
  private function unavailable(string $locale,array $context):array {
    $text=['nb'=>'Boligkatalogen er midlertidig utilgjengelig. Jeg kan fortsatt hjelpe med publisert informasjon om selskapet og tjenestene.', 'en'=>'The property catalogue is temporarily unavailable. I can still help with published company and service information.', 'es'=>'El catálogo de viviendas no está disponible temporalmente. Puedo ayudarte con información publicada sobre la empresa y sus servicios.', 'de'=>'Der Immobilienkatalog ist vorübergehend nicht verfügbar. Ich kann weiterhin über veröffentlichte Unternehmensinformationen und Dienstleistungen informieren.', 'da'=>'Boligkataloget er midlertidigt utilgængeligt. Jeg kan stadig hjælpe med offentliggjorte oplysninger om virksomheden og dens ydelser.', 'fi'=>'Asuntoluettelo ei ole tilapäisesti käytettävissä. Voin edelleen auttaa julkaistuilla yritys- ja palvelutiedoilla.', 'fr'=>'Le catalogue immobilier est temporairement indisponible. Je peux toujours vous renseigner sur les informations publiées concernant la société et ses services.', 'nl'=>'De woningcatalogus is tijdelijk niet beschikbaar. Ik kan nog wel helpen met gepubliceerde bedrijfs- en diensteninformatie.', 'pl'=>'Katalog nieruchomości jest tymczasowo niedostępny. Nadal mogę pomóc w zakresie opublikowanych informacji o firmie i usługach.', 'sv'=>'Bostadskatalogen är tillfälligt otillgänglig. Jag kan fortfarande hjälpa till med publicerad företags- och tjänsteinformation.', 'ru'=>'Каталог недвижимости временно недоступен. Я могу помочь с опубликованной информацией о компании и услугах.'];
    return $this->result($text[Locale::base($locale)]??$text['en'],'clarify',$context,[],$locale);
  }
  private function compare(string $message,string $locale,array $context):array {
    $ids=Comparison::select($message,$context);$items=[];$stale=false;
    foreach($ids as $id){
      $item=$this->properties->find($id);
      if($item===null){$stale=true;break;}
      $items[]=$item;
    }
    $context['turns']=min(1000,(int)($context['turns']??0)+1);
    if($stale||count($items)<2){
      $context['last_intent']='clarify';
      return $this->result(Comparison::clarification($locale,$stale),'clarify',$context,[],$locale);
    }
    $context['comparison_ids']=$ids;
    $context['last_intent']='compare';
    $report=Comparison::report($items,$locale,(array)($context['last_property_ids']??[]));
    $result=$this->result($report['answer'],'compare',$context,$items,$locale);
    $result['advisory']=['metrics'=>$report['metrics'],'recommended_id'=>null,'reason'=>'evidence_only'];
    return $result;
  }
  private function clarify(string $locale):string {
     return Locale::phrase($locale,'clarify_property') ?: Locale::phrase($locale,'clarify');
  }
  private function result(string $answer,string $intent,array $context,array $items,string $locale):array {
    return CoreConversation::legacyResult($answer,$intent,$context,$items,$locale);
  }
}
