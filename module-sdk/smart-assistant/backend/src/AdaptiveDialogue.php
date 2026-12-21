<?php
declare(strict_types=1);
namespace WSET;
/** Conservative, evidence-bound follow-up handling; not generative reasoning. */
final class AdaptiveDialogue {
  private const EXPLAIN=[
    'nb'=>'(?:hva (?:innebærer|betyr) (?:det|dette)|kan du forklare (?:det|dette)|hva går (?:det|dette) ut på)',
    'en'=>'(?:what does (?:that|this) (?:mean|involve)|can you explain (?:that|this)|what is involved)',
    'es'=>'(?:qué (?:significa|implica) (?:eso|esto)|que (?:significa|implica) (?:eso|esto)|puedes explicar (?:eso|esto))',
    'de'=>'(?:was bedeutet das|was beinhaltet das|kannst du das erklären)',
    'da'=>'(?:hvad betyder det|hvad indebærer det|kan du forklare det)',
    'fi'=>'(?:mitä se tarkoittaa|mitä siihen kuuluu|voitko selittää sen)',
    'fr'=>'(?:qu.est.ce que cela signifie|qu.est.ce que cela implique|pouvez-vous expliquer cela)',
    'nl'=>'(?:wat betekent dat|wat houdt dat in|kun je dat uitleggen)',
    'pl'=>'(?:co to oznacza|na czym to polega|czy możesz to wyjaśnić)',
    'sv'=>'(?:vad betyder det|vad innebär det|kan du förklara det)',
    'ru'=>'(?:что это значит|что это включает|можешь это объяснить)'
  ];
  private const INCLUSION=[
    'nb'=>'(?:gjelder det også|er det også inkludert|omfatter det også)',
    'en'=>'(?:does that also (?:include|cover|apply)|is that also included)',
    'es'=>'(?:eso también incluye|eso tambien incluye|también cubre|tambien cubre)',
    'de'=>'(?:gilt das auch|ist das auch enthalten)',
    'da'=>'(?:gælder det også|er det også inkluderet)',
    'fi'=>'(?:koskeeko se myös|sisältyykö siihen myös)',
    'fr'=>'(?:est.ce que cela comprend aussi|cela s.applique.t.il aussi)',
    'nl'=>'(?:geldt dat ook|valt dat er ook onder)',
    'pl'=>'(?:czy to obejmuje również|czy to też obejmuje)',
    'sv'=>'(?:gäller det också|ingår det också)',
    'ru'=>'(?:это также включает|это тоже касается|это также распространяется)'
  ];
  private const PREFIX=[
    'nb'=>'Dette er det som er dokumentert på nettstedet:',
    'en'=>'This is what the website documents:',
    'es'=>'Esto es lo que documenta el sitio web:',
    'de'=>'Das ist auf der Website dokumentiert:',
    'da'=>'Dette er dokumenteret på hjemmesiden:',
    'fi'=>'Tämä on dokumentoitu sivustolla:',
    'fr'=>'Voici ce qui est indiqué sur le site :',
    'nl'=>'Dit staat op de website vermeld:',
    'pl'=>'Oto informacje potwierdzone na stronie:',
    'sv'=>'Det här är dokumenterat på webbplatsen:',
    'ru'=>'Вот что указано на сайте:'
  ];
  private const UNVERIFIED=[
    'nb'=>'Jeg kan ikke bekrefte at dette også omfattes. Den publiserte kilden gir ikke tilstrekkelig informasjon om det.',
    'en'=>'I cannot confirm that this is also covered. The published source does not give enough information.',
    'es'=>'No puedo confirmar que esto también esté incluido. La fuente publicada no da información suficiente.',
    'de'=>'Ich kann nicht bestätigen, dass dies ebenfalls abgedeckt ist. Die veröffentlichte Quelle reicht dafür nicht aus.',
    'da'=>'Jeg kan ikke bekræfte, at det også er omfattet. Den offentliggjorte kilde giver ikke nok oplysninger.',
    'fi'=>'En voi vahvistaa, että tämä sisältyy palveluun. Julkaistu lähde ei anna riittävästi tietoa.',
    'fr'=>'Je ne peux pas confirmer que cela soit également inclus. La source publiée est insuffisante.',
    'nl'=>'Ik kan niet bevestigen dat dit ook inbegrepen is. De gepubliceerde bron biedt onvoldoende informatie.',
    'pl'=>'Nie mogę potwierdzić, że to również jest objęte usługą. Opublikowane źródło nie podaje wystarczających informacji.',
    'sv'=>'Jag kan inte bekräfta att detta också ingår. Den publicerade källan ger inte tillräckligt med information.',
    'ru'=>'Не могу подтвердить, что это также входит в услугу. В опубликованном источнике недостаточно информации.'
  ];
  /** Handle only bounded, explicit referring expressions with an existing published focus. */
  public static function match(string $message,array $context,array $documents,string $locale):?array {
    $lang=Locale::base($locale);
    $focus=$context['knowledge_focus']??null;
    if(!is_array($focus)||($focus['kind']??null)!=='published'||!is_string($focus['id']??null))return null;
    $question=trim($message);
    if(mb_strlen_compat($question)>180)return null;
    $explain=(bool)preg_match('~^\s*[¿¡]?(?:'.self::EXPLAIN[$lang].')\s*[?.!؟]*\s*$~iu',$question);
    $include=(bool)preg_match('~^\s*[¿¡]?(?:'.self::INCLUSION[$lang].')\b.{2,90}[?.!؟]*\s*$~iu',$question);
    if(!$explain&&!$include)return null;
    foreach($documents as $doc){
      if(!is_array($doc)||($doc['id']??null)!==$focus['id']||($doc['published']??null)!==true)continue;
      $tr=$doc['translations'][$lang]??null;
      if(!is_array($tr)||!is_string($tr['title']??null)||!is_string($tr['body']??null)||trim($tr['body'])==='')return null;
      $body=trim($tr['body']);
      if(mb_strlen_compat($body)>600)$body=mb_substr_compat($body,0,600).'…';
      $url=$doc['url']??null;
      $url=is_string($url)&&preg_match('~^/(?!/)[a-zA-Z0-9/_#.-]{1,200}$~D',$url)?$url:null;
      $context['last_intent']='knowledge_adaptive';
      $context['turns']=min(1000,(int)($context['turns']??0)+1);
      return ['answer'=>$explain?self::PREFIX[$lang].' '.$body:self::UNVERIFIED[$lang],
        'intent'=>'knowledge_adaptive','context'=>$context,'items'=>[],
        'sources'=>[['id'=>$doc['id'],'title'=>$tr['title'],'url'=>$url]]];
    }
    return null;
  }
}
