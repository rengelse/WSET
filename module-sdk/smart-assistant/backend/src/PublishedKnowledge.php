<?php
declare(strict_types=1);
namespace WSET;
/** Read-only retrieval of editorially published website content; NOT general semantic AI. */
final class PublishedKnowledge {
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
  private const PREFIX=[
    'nb'=>'På nettstedet står det:', 'en'=>'The website says:', 'es'=>'El sitio web indica:',
    'de'=>'Auf der Website steht:', 'da'=>'På hjemmesiden står der:', 'fi'=>'Sivustolla kerrotaan:',
    'fr'=>'Le site indique :', 'nl'=>'Op de website staat:', 'pl'=>'Na stronie podano:',
    'sv'=>'På webbplatsen står det:', 'ru'=>'На сайте указано:'
  ];
  private static function normalized(string $value):string {
    $value=mb_strtolower_compat($value);
    return trim(preg_replace('~\s+~u',' ',preg_replace('~[^\p{L}\p{N}]+~u',' ',$value)??'')??'');
  }
  private static function terms(string $value,string $language):array {
    $terms=preg_split('~\s+~u',self::normalized($value),-1,PREG_SPLIT_NO_EMPTY)?:[];
    return array_values(array_unique(array_filter($terms,static fn($word)=>mb_strlen_compat($word)>=3 && !in_array($word,self::STOP[$language]??[],true))));
  }
  public static function load(string $dataDir):array {
    $path=$dataDir.'/published-knowledge.json';
    if(!is_file($path))return [];
    $bytes=file_get_contents($path);
    if($bytes===false || strlen($bytes)>1024*1024)throw new \RuntimeException('Invalid published knowledge size');
    $decoded=json_decode($bytes,true,512,JSON_THROW_ON_ERROR);
    if(!is_array($decoded) || !array_is_list($decoded))throw new \RuntimeException('Invalid published knowledge schema');
    if(count($decoded)>300)throw new \RuntimeException('Too many published documents');
    return $decoded;
  }
  public static function match(string $message,array $context,array $documents,string $locale):?array {
    $lang=Locale::base($locale);
    $winner=KnowledgeRanking::best($message,$documents,$locale);
    if($winner===null)return null;
    $record=$winner['record'];$tr=$winner['translated'];
    // Use only editorial text, never synthesize unsupported statements.
    $body=trim($tr['body']);
    if(mb_strlen_compat($body)>600)$body=mb_substr_compat($body,0,600).'…';
    $context['knowledge_focus']=['kind'=>'published','id'=>$record['id']];
    $context['last_intent']='published_knowledge';
    $context['turns']=min(1000,(int)($context['turns']??0)+1);
    $url=$record['url']??null;
    // Only root-relative public paths or anchors; no javascript or external URLs.
    $url=is_string($url) && preg_match('~^/(?!/)[a-zA-Z0-9/_#.-]{1,200}$~D',$url)?$url:null;
    return ['answer'=>self::PREFIX[$lang].' '.$body,'intent'=>'published_knowledge',
      'items'=>[],'context'=>$context,'sources'=>[['id'=>$record['id'],'title'=>$tr['title'],'url'=>$url]]];
  }
}
