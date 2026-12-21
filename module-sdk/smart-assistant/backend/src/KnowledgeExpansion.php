<?php
declare(strict_types=1);
namespace WSET;
/** Small, data-driven FAQ retriever. Requires explicit phrase evidence, no statistical AI claims. */
final class KnowledgeExpansion {
  private const ANSWER_PREFIX = [
    'nb'=>'Ifølge informasjonen på nettstedet:', 'en'=>'According to the website:',
    'es'=>'Según la información del sitio web:', 'de'=>'Laut Website:',
    'da'=>'Ifølge oplysningerne på hjemmesiden:', 'fi'=>'Verkkosivuston tietojen mukaan:',
    'fr'=>'Selon les informations du site :', 'nl'=>'Volgens de website:',
    'pl'=>'Według informacji na stronie:', 'sv'=>'Enligt webbplatsen:',
    'ru'=>'Согласно информации на сайте:'
  ];
  private static function normal(string $s):string {
    $s=mb_strtolower_compat(trim($s));
    $s=preg_replace('~[^\p{L}\p{N}]+~u',' ',$s) ?? '';
    return trim(preg_replace('~\s+~u',' ',$s) ?? '');
  }
  private static function phraseMatches(string $haystack,string $phrase):bool {
    $phrase=self::normal($phrase);
    if ($phrase==='' || strlen($phrase)<6) return false;
    return str_contains(' '.$haystack.' ',' '.$phrase.' ');
  }
  public static function match(string $message,array $context,array $knowledge,string $locale):?array {
    // Retrieve only explicitly authored FAQ phrasings: do not guess from loose token overlap.
    $normalized=self::normal($message);
    if($normalized==='') return null;
    $best=null;$score=0;$tied=false;
    foreach((array)($knowledge['faqs']??[]) as $record){
      if(!is_array($record) || empty($record['id']) || !is_array($record['triggers']??null)) continue;
      $hit=0;
      foreach($record['triggers'] as $phrase){
        if(!is_string($phrase)) continue;
        if(self::phraseMatches($normalized,$phrase)) $hit=max($hit,strlen(self::normal($phrase)));
      }
      if($hit>$score){$best=$record;$score=$hit;$tied=false;}
      elseif($hit>0 && $hit===$score){$tied=true;}
    }
    if($best===null || $tied) return null;
    $lang=Locale::base($locale);
    $translated=$best['answers'][$lang]??null;
    $fallback=$best['answers']['en']??null;
    if(!is_string($translated) || trim($translated)===''){
      // Never present untranslated English as a natural answer in another language.
      if($lang!=='en' || !is_string($fallback)) return null;
      $translated=$fallback;
    }
    $context['knowledge_focus']=['kind'=>'faq','id'=>$best['id']];
    $context['last_intent']='faq';
    $context['turns']=min(1000,(int)($context['turns']??0)+1);
    return ['answer'=>(self::ANSWER_PREFIX[$lang]??self::ANSWER_PREFIX['en']).' '.$translated,
      'intent'=>'faq','items'=>[], 'context'=>$context];
  }
}
