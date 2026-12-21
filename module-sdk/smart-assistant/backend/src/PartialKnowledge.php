<?php
declare(strict_types=1);
namespace WSET;
/** Conservatively answers ONE supported sub-question and explicitly declines the other. */
final class PartialKnowledge {
  private const INTRO=[
    'nb'=>'Jeg kan bekrefte dette fra nettstedet:', 'en'=>'I can confirm the following from the website:',
    'es'=>'Puedo confirmar lo siguiente en el sitio:', 'de'=>'Folgendes kann ich anhand der Website bestätigen:',
    'da'=>'Jeg kan bekræfte dette fra hjemmesiden:', 'fi'=>'Voin vahvistaa verkkosivustolta seuraavan:',
    'fr'=>'Je peux confirmer ceci d’après le site :', 'nl'=>'Dit kan ik bevestigen op basis van de website:',
    'pl'=>'Mogę potwierdzić na podstawie strony:', 'sv'=>'Jag kan bekräfta följande från webbplatsen:',
    'ru'=>'На сайте я могу подтвердить следующее:'
  ];
  private const MISSING=[
    'nb'=>'Den andre delen av spørsmålet har jeg ikke tilstrekkelig publisert informasjon til å besvare.',
    'en'=>'I do not have enough published information to answer the other part of your question.',
    'es'=>'No dispongo de suficiente información publicada para responder a la otra parte.',
    'de'=>'Für den anderen Teil der Frage liegen keine ausreichenden veröffentlichten Angaben vor.',
    'da'=>'Jeg har ikke tilstrækkelig offentliggjort information til at besvare den anden del.',
    'fi'=>'Kysymyksen toiseen osaan ei ole riittävästi julkaistua tietoa.',
    'fr'=>'Je ne dispose pas de suffisamment d’informations publiées pour répondre à l’autre partie.',
    'nl'=>'Voor het andere deel van de vraag is onvoldoende gepubliceerde informatie beschikbaar.',
    'pl'=>'Nie mam wystarczających opublikowanych informacji, by odpowiedzieć na drugą część.',
    'sv'=>'Jag har inte tillräckligt med publicerade uppgifter för att besvara den andra delen.',
    'ru'=>'Для ответа на вторую часть вопроса недостаточно опубликованных данных.'
  ];
  public static function match(string $message,array $context,array $documents,string $locale):?array {
    $lang=Locale::base($locale);
    $joins=['nb'=>'og','en'=>'and','es'=>'y','de'=>'und','da'=>'og','fi'=>'ja','fr'=>'et','nl'=>'en','pl'=>'i','sv'=>'och','ru'=>'и'];
    $join=preg_quote($joins[$lang]??'and','~');
    $starters='(?:hvordan|hva|kan|how|what|can|cómo|qué|pueden|wie|was|kann|jak|czy|как|что|можно|hur|vad|comment|que|hoe|wat|miten|mitä)';
    $parts=preg_split('~[,;?!]\s*'.$join.'\s+|\s+'.$join.'\s+(?='.$starters.'\b)~iu',$message,3);
    if(!is_array($parts)||count($parts)!==2)return null;
    // Do not handle numbers/listing criteria; the existing property parser owns them.
    if(preg_match('~\b(?:\d+[\d ,.]*\s*(?:€|eur|euro|k|m²)|soverom|bedroom|dormitorio|спальн|sypialni)\b~iu',$message))return null;
    $hits=[];
    foreach($parts as $part) $hits[]=KnowledgeRanking::best(trim($part),$documents,$locale);
    if(($hits[0]===null)===($hits[1]===null))return null;
    $winning=$hits[0]??$hits[1];
    $record=$winning['record'];$tr=$winning['translated'];
    $body=trim($tr['body']);
    if(mb_strlen_compat($body)>450)$body=mb_substr_compat($body,0,450).'…';
    $url=$record['url']??null;
    $url=is_string($url)&&preg_match('~^/(?!/)[a-zA-Z0-9/_#.-]{1,200}$~D',$url)?$url:null;
    // Explicitly abandon published focus: a partial answer is ambiguous for "this" follow-ups.
    unset($context['knowledge_focus']);
    $context['last_intent']='knowledge_partial';
    $context['turns']=min(1000,(int)($context['turns']??0)+1);
    return ['intent'=>'knowledge_partial','answer'=>self::INTRO[$lang].' '.$tr['title'].': '.$body.' '.self::MISSING[$lang],
      'context'=>$context,'items'=>[],'sources'=>[['id'=>$record['id'],'title'=>$tr['title'],'url'=>$url]]];
  }
}
