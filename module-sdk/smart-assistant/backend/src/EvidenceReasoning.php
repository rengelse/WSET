<?php
declare(strict_types=1);
namespace WSET;
/** Strict evidence composition from independently matched, public, localized documents.
 * Not a language model. Never infers relationships between documents.
 */
final class EvidenceReasoning {
  private const JOINS = [
    'nb'=>'og', 'en'=>'and', 'es'=>'y', 'de'=>'und', 'da'=>'og',
    'fi'=>'ja', 'fr'=>'et', 'nl'=>'en', 'pl'=>'i', 'sv'=>'och', 'ru'=>'и'
  ];
  private const INTRO = [
    'nb'=>'Jeg fant informasjon om begge temaene:',
    'en'=>'I found information about both topics:',
    'es'=>'He encontrado información sobre ambos temas:',
    'de'=>'Ich habe Informationen zu beiden Themen gefunden:',
    'da'=>'Jeg fandt information om begge emner:',
    'fi'=>'Löysin tietoa molemmista aiheista:',
    'fr'=>'J’ai trouvé des informations sur les deux sujets :',
    'nl'=>'Ik vond informatie over beide onderwerpen:',
    'pl'=>'Znalazłem informacje na oba tematy:',
    'sv'=>'Jag hittade information om båda ämnena:',
    'ru'=>'Я нашёл информацию по обеим темам:'
  ];
  private const CONFLICT = [
    'nb'=>'De publiserte kildene gir motstridende opplysninger. Jeg kan ikke bekrefte hvilken som er riktig.',
    'en'=>'The published sources disagree. I cannot confirm which statement is correct.',
    'es'=>'Las fuentes publicadas se contradicen. No puedo confirmar cuál es correcta.',
    'de'=>'Die veröffentlichten Quellen widersprechen sich. Ich kann nicht bestätigen, welche richtig ist.',
    'da'=>'De offentliggjorte kilder er modstridende. Jeg kan ikke bekræfte, hvilken der er korrekt.',
    'fi'=>'Julkaistut lähteet ovat ristiriidassa. En voi vahvistaa, mikä tieto on oikea.',
    'fr'=>'Les sources publiées se contredisent. Je ne peux pas confirmer laquelle est correcte.',
    'nl'=>'De gepubliceerde bronnen spreken elkaar tegen. Ik kan niet bevestigen welke juist is.',
    'pl'=>'Opublikowane źródła są sprzeczne. Nie mogę potwierdzić, które jest poprawne.',
    'sv'=>'De publicerade källorna motsäger varandra. Jag kan inte bekräfta vilken som stämmer.',
    'ru'=>'Опубликованные источники противоречат друг другу. Я не могу подтвердить, какой из них верен.'
  ];
  private const PRIOR = [
    'nb'=>'Dette er det publiserte innholdet om', 'en'=>'Here is the published information about',
    'es'=>'Esta es la información publicada sobre', 'de'=>'Hier sind die veröffentlichten Informationen zu',
    'da'=>'Dette er den offentliggjorte information om', 'fi'=>'Tässä on julkaistu tieto aiheesta',
    'fr'=>'Voici les informations publiées concernant', 'nl'=>'Dit is de gepubliceerde informatie over',
    'pl'=>'Oto opublikowane informacje na temat', 'sv'=>'Här är den publicerade informationen om',
    'ru'=>'Вот опубликованная информация по теме'
  ];
  private static function safeUrl(mixed $url):?string {
    return is_string($url) && preg_match('~^/(?!/)[a-zA-Z0-9/_#.-]{1,200}$~D',$url) ? $url : null;
  }
  private static function source(array $doc,string $lang):?array {
    if(($doc['published']??false)!==true || !preg_match('~^[A-Za-z0-9_-]{1,64}$~D',(string)($doc['id']??'')))return null;
    $tr=$doc['translations'][$lang]??null;
    if(!is_array($tr)||!is_string($tr['title']??null)||!is_string($tr['body']??null)||trim($tr['body'])===''||strlen($tr['body'])>12000)return null;
    return ['id'=>$doc['id'],'title'=>$tr['title'],'body'=>$tr['body'],'url'=>self::safeUrl($doc['url']??null),'facts'=>is_array($doc['facts']??null)?$doc['facts']:[]];
  }
  private static function clipped(string $text):string {
    $text=trim($text);
    return mb_strlen_compat($text)>600 ? mb_substr_compat($text,0,600).'…' : $text;
  }
  public static function match(string $message,array $context,array $documents,string $locale):?array {
    $lang=Locale::base($locale);
    // Multi-source: only an explicit two-part question, with two independently supported answers.
    // Require punctuation followed by a conjunction and a question starter, to avoid splitting
    // ordinary phrases like "nøkkeloverlevering og adgang" or "rental and guest support".
    $conj=preg_quote(self::JOINS[$lang]??'and','~');
    $parts=preg_split('~[,;?!]\s*'.$conj.'\s+|\s+'.$conj.'\s+(?=(?:hvordan|hva|kan|how|what|can|cómo|qué|pueden|wie|was|kann|jak|czy|как|что|можно|hur|vad|kan|comment|que|hoe|wat|miten|mitä)\b)~iu',$message,3);
    if(is_array($parts) && count($parts)===2) {
      $found=[];
      foreach($parts as $part){
        $r=PublishedKnowledge::match(trim($part),$context,$documents,$locale);
        if($r===null || count($r['sources']??[])!==1)return null;
        $id=$r['sources'][0]['id'];
        $doc=null;
        foreach($documents as $d)if(($d['id']??null)===$id){$doc=$d;break;}
        $src=is_array($doc)?self::source($doc,$lang):null;
        if($src===null)return null;
        $found[]=$src;
      }
      if($found[0]['id']===$found[1]['id'])return null;
      // Conflict detection is ONLY for structured editorial assertions with matching keys;
      // we cannot safely infer contradictions from free-form paragraphs.
      $conflict=false;
      foreach($found[0]['facts'] as $key=>$value) {
        if(!is_string($key)||!preg_match('~^[a-z][a-z0-9_]{0,63}$~D',$key))continue;
        if(!is_scalar($value)||!array_key_exists($key,$found[1]['facts'])||!is_scalar($found[1]['facts'][$key]))continue;
        if((string)$value!==(string)$found[1]['facts'][$key]){$conflict=true;break;}
      }
      if($conflict){
        $context['last_intent']='knowledge_conflict';
        $context['turns']=min(1000,(int)($context['turns']??0)+1);
        return ['intent'=>'knowledge_conflict','answer'=>self::CONFLICT[$lang]??self::CONFLICT['en'],
          'sources'=>array_map(static fn($f)=>['id'=>$f['id'],'title'=>$f['title'],'url'=>$f['url']],$found),
          'context'=>$context,'items'=>[]];
      }
      $answers=[];$sources=[];
      foreach($found as $f){
        $answers[]=$f['title'].': '.self::clipped($f['body']);
        $sources[]=['id'=>$f['id'],'title'=>$f['title'],'url'=>$f['url']];
      }
      $context['knowledge_focus']=['kind'=>'published','id'=>$found[1]['id']];
      $context['last_intent']='knowledge_synthesis';
      $context['turns']=min(1000,(int)($context['turns']??0)+1);
      return ['intent'=>'knowledge_synthesis','answer'=>(self::INTRO[$lang]??self::INTRO['en']).' '.implode("\n\n",$answers),
        'sources'=>$sources,'context'=>$context,'items'=>[]];
    }
    // Precise contextual reference, only for an existing published source, never a new topic.
    $followups=[
      'nb'=>'(?:fortell|si)\s+(?:litt\s+)?mer\s+om\s+(?:dette|det)|utdyp\s+(?:dette|det)',
      'en'=>'(?:tell me more|more information)\s+about\s+(?:this|that)|expand\s+on\s+(?:this|that)',
      'es'=>'(?:cuéntame|dime)\s+más\s+sobre\s+(?:esto|eso)',
      'de'=>'erzähl(?:en sie)?\s+(?:mir\s+)?mehr\s+darüber',
      'da'=>'fortæl\s+(?:mig\s+)?mere\s+om\s+det',
      'fi'=>'kerro\s+lisää\s+tästä',
      'fr'=>'(?:parlez|dis)-moi\s+(?:en\s+)?plus\s+de\s+cela',
      'nl'=>'vertel\s+(?:me\s+)?meer\s+hierover',
      'pl'=>'powiedz\s+mi\s+więcej\s+o\s+tym',
      'sv'=>'berätta\s+mer\s+om\s+det',
      'ru'=>'расскажи(?:те)?\s+подробнее\s+об\s+этом'
    ];
    $pattern=$followups[$lang]??'';
    if($pattern==='' || !preg_match('~^\s*(?:'.$pattern.')\s*[?.!]*\s*$~iu',$message))return null;
    $focus=$context['knowledge_focus']??null;
    if(!is_array($focus)||($focus['kind']??'')!=='published')return null;
    foreach($documents as $doc){
      if(($doc['id']??null)!==($focus['id']??null))continue;
      $f=self::source($doc,$lang);
      if($f===null)return null;
      $context['last_intent']='knowledge_followup';
      $context['turns']=min(1000,(int)($context['turns']??0)+1);
      return ['intent'=>'knowledge_followup','answer'=>(self::PRIOR[$lang]??self::PRIOR['en']).' '.$f['title'].': '.self::clipped($f['body']),
        'sources'=>[['id'=>$f['id'],'title'=>$f['title'],'url'=>$f['url']]],'context'=>$context,'items'=>[]];
    }
    return null;
  }
}
