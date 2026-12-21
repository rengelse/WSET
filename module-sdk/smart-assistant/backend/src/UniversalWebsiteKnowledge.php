<?php
declare(strict_types=1);
namespace WSET;
/** Explicit, project-scoped website knowledge. Deterministic title matching, no invented facts. */
final class UniversalWebsiteKnowledge {
    public const KIND_CAP=['page'=>'website.pages','service'=>'website.services','person'=>'website.staff','faq'=>'website.faq','contact'=>'website.contact'];
    private array $records;
    public function __construct(array $snapshot,string $projectId){$this->records=UniversalKnowledgeContract::validate($snapshot,$projectId)['records'];}
    public function capabilities(array $activeLocales):array {
        $caps=[];foreach($this->records as $row)if(in_array($row['locale'],$activeLocales,true)&&isset(self::KIND_CAP[$row['kind']])){$caps[]=self::KIND_CAP[$row['kind']];$caps[]='navigation';}return array_values(array_unique($caps));
    }
    private static function words(string $s):string {return trim(preg_replace('/[^\p{L}\p{N}]+/u',' ',mb_strtolower_compat($s))??'');}
    public function respond(string $message,string $locale,array $caps):?array {
        $query=self::words($message);if($query==='')return null;$matches=[];
        foreach($this->records as $row){
            $cap=self::KIND_CAP[$row['kind']]??null;if($row['locale']!==$locale||$cap===null||!in_array($cap,$caps,true))continue;
            $score=0;foreach(array_merge([$row['title']],$row['aliases']??[]) as $label){$title=self::words($label);if($title!==''&&str_contains(' '.$query.' ',' '.$title.' '))$score=max($score,mb_strlen_compat($title));}
            if($score===0)continue;
            $matches[]=['record'=>$row,'score'=>$score];
        }
        // Prefer more specific titles; ambiguous equal matches require clarification.
        usort($matches,static fn($a,$b)=>$b['score']<=>$a['score']);
        if(!$matches && DynamicServices::request($message) && in_array('website.services',$caps,true)){
            foreach($this->records as $row){
                if($row['locale']!==$locale||$row['kind']!=='service')continue;
                if(DynamicServices::matches(['name'=>$row['title']],$message,[]))$matches[]=['record'=>$row,'score'=>1];
            }
        }
        if(!$matches||isset($matches[1])&&$matches[0]['score']===$matches[1]['score'])return null;
        $row=$matches[0]['record'];return $this->sourceResult($row,$caps,$locale,false);
    }
    /** Resolve explicit list intents and narrowly scoped follow-ups against current records. */
    public function contextual(string $message,string $locale,array $caps,?array $previous):?array {
        $kind=BusinessDialogueLanguage::kind($message,$locale);
        $eligible=array_values(array_filter($this->records,static fn($r)=>$r['locale']===$locale&&isset(self::KIND_CAP[$r['kind']])&&in_array(self::KIND_CAP[$r['kind']],$caps,true)));
        if(in_array($kind,['service','person','faq','contact','page'],true)){
            $rows=array_values(array_filter($eligible,static fn($r)=>$r['kind']===$kind));
            if(!$rows||($kind==='page'&&count($rows)>1))return null;
            if(count($rows)===1)return $this->sourceResult($rows[0],$caps,$locale,false);
            $rows=array_slice($rows,0,10);$ids=array_column($rows,'id');$actions=[];
            if(in_array('navigation',$caps,true))foreach($ids as $id)$actions[]=UniversalActionContract::validate(['schema'=>UniversalActionContract::SCHEMA,'type'=>'navigate','requiresConfirmation'=>true,'targetIds'=>[$id]],$caps,$ids);
            return ['answer'=>BusinessDialogueLanguage::text($locale,9)."\n".implode("\n",array_column($rows,'title')),'intent'=>'website-list','capability'=>self::KIND_CAP[$kind],'knowledgeIds'=>$ids,'sources'=>$rows,'actions'=>$actions];
        }
        if(in_array($kind,['detail','uncertain'],true)&&($previous['locale']??null)===$locale){
            foreach($eligible as $r)if($r['id']===($previous['id']??null))return $this->sourceResult($r,$caps,$locale,$kind==='uncertain');
        }
        return null;
    }
    private function sourceResult(array $r,array $caps,string $locale,bool $uncertain):array {
        $answer=($uncertain?BusinessDialogueLanguage::text($locale,10)."\n":'').$r['title'].($r['text']!==''?"\n".$r['text']:'');
        if(strlen($answer)>12000)$answer=mb_substr_compat($answer,0,2800);
        $actions=[];if(in_array('navigation',$caps,true))$actions[]=UniversalActionContract::validate(['schema'=>UniversalActionContract::SCHEMA,'type'=>'navigate','requiresConfirmation'=>true,'targetIds'=>[$r['id']]],$caps,[$r['id']]);
        return ['answer'=>$answer,'intent'=>'website-knowledge','capability'=>self::KIND_CAP[$r['kind']],'knowledgeIds'=>[$r['id']],'sources'=>[$r],'actions'=>$actions];
    }
}
