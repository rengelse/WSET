<?php
declare(strict_types=1);
namespace WSET;
/** Auditable, bounded lexical retrieval over published, explicitly translated records.
 * Deliberately not embedding similarity or machine-learning inference.
 */
final class KnowledgeRanking {
  private const STOP = [
    'nb'=>['hva','hvor','hvordan','kan','dere','jeg','vi','er','det','den','de','om','på','med','for','til','av','og','i','en','et','som','hjelpe','meg','litt','mer','fortell','info','informasjon'],
    'en'=>['what','where','how','can','you','we','i','is','the','a','an','about','do','does','for','to','with','and','in','tell','me','more','information'],
    'es'=>['qué','que','cómo','como','dónde','donde','sobre','los','las','del','con','para','una','uno','por','pueden','puede','más','mas','información'],
    'de'=>['was','wie','wo','über','mit','für','das','die','der','und','kann','können','ich','mehr'],
    'da'=>['hvad','hvor','hvordan','kan','jeg','om','med','for','til','og','det','den','mere'],
    'fi'=>['mitä','missä','miten','voiko','minä','ja','on','tai','lisää'],
    'fr'=>['que','quoi','où','comment','sur','avec','pour','les','des','une','vous','plus'],
    'nl'=>['wat','waar','hoe','over','met','voor','het','een','kan','meer'],
    'pl'=>['co','gdzie','jak','czy','o','na','do','dla','jest','więcej'],
    'sv'=>['vad','var','hur','kan','jag','om','med','för','och','det','mer'],
    'ru'=>['что','где','как','можно','про','для','это','мне','и','или','больше'],
  ];
  private static function terms(string $text,string $lang):array {
    $lower=mb_strtolower_compat($text);
    $normalized=preg_replace('~[^\p{L}\p{N}]+~u',' ',$lower)??'';
    $tokens=preg_split('~\s+~u',trim($normalized),-1,PREG_SPLIT_NO_EMPTY)?:[];
    return array_values(array_unique(array_filter($tokens,static fn($t)=>mb_strlen_compat($t)>=3&&!in_array($t,self::STOP[$lang]??[],true))));
  }
  /** Returns scored candidates for diagnostics. Only approved published translations qualify. */
  public static function candidates(string $query,array $documents,string $locale):array {
    $lang=Locale::base($locale);$terms=self::terms($query,$lang);
    if(!$terms)return [];
    $ranked=[];
    foreach(array_slice($documents,0,300) as $doc){
      if(!is_array($doc)||($doc['published']??false)!==true||!is_string($doc['id']??null)||!preg_match('~^[A-Za-z0-9_-]{1,64}$~D',$doc['id']))continue;
      $tr=$doc['translations'][$lang]??null;
      if(!is_array($tr)||!is_string($tr['title']??null)||!is_string($tr['body']??null)||trim($tr['body'])===''||strlen($tr['body'])>12000)continue;
      $keywords=is_array($tr['keywords']??null)?array_filter($tr['keywords'],'is_string'):[];
      $title=self::terms($tr['title'],$lang);
      $aliases=self::terms(implode(' ',$keywords),$lang);
      $body=self::terms($tr['body'],$lang);
      $matched=array_values(array_intersect($terms,array_unique(array_merge($title,$aliases,$body))));
      if(count($matched)<2 && !(count($terms)===1 && ($title===$terms||in_array($terms[0],array_map(static fn($k)=>implode(' ',self::terms($k,$lang)),$keywords),true))))continue;
      $titleHits=array_intersect($matched,$title);$aliasHits=array_intersect($matched,$aliases);$bodyHits=array_intersect($matched,$body);
      // Coverage discourages two generic matching terms in a more specific query.
      $score=count($titleHits)*5+count(array_diff($aliasHits,$titleHits))*4+count(array_diff($bodyHits,array_merge($titleHits,$aliasHits)))+round(4*count($matched)/count($terms),2);
      $ranked[]=['id'=>$doc['id'],'score'=>$score,'matched_terms'=>$matched,'coverage'=>round(count($matched)/count($terms),3),'record'=>$doc,'translated'=>$tr];
    }
    usort($ranked,static fn($a,$b)=>($b['score']<=>$a['score'])?:strcmp($a['id'],$b['id']));
    return $ranked;
  }
  /** Conservative threshold and margin; ambiguity returns null rather than choosing arbitrarily. */
  public static function best(string $query,array $documents,string $locale):?array {
    $c=self::candidates($query,$documents,$locale);
    if(!$c||$c[0]['coverage']<0.5||$c[0]['score']<6)return null;
    if(isset($c[1])&&$c[0]['score']-$c[1]['score']<2)return null;
    return $c[0];
  }
}
