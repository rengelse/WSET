<?php
declare(strict_types=1);
namespace WSET;
/** Private server-side state for one project and one selected adapter. Never accept from browser. */
final class AssistantContext {
    public const SCHEMA='wset-assistant-context-v1';
    public static function fresh(array $project):array {
        return ['schema'=>self::SCHEMA,'projectId'=>$project['projectId'],'adapter'=>$project['adapter'],'core'=>['turns'=>0],'domain'=>[]];
    }
    public static function read(?array $state,array $project):array {
        if($state===null)return self::fresh($project);
        if(($state['schema']??null)!==self::SCHEMA||($state['projectId']??null)!==$project['projectId']||($state['adapter']??null)!==$project['adapter'])throw new \InvalidArgumentException('Conversation scope mismatch');
        if(!is_array($state['core']??null)||!is_array($state['domain']??null))throw new \InvalidArgumentException('Invalid conversation state');
        $core=$state['core'];$turns=$core['turns']??null;
        if(!is_int($turns)||$turns<0||$turns>1000)throw new \InvalidArgumentException('Invalid turn count');
        $out=self::fresh($project);$out['core']['turns']=$turns;
        // Locale removed from project configuration must not survive into a new turn.
        if(isset($core['dialogue_language'])){
            if(!is_string($core['dialogue_language'])||!in_array($core['dialogue_language'],DialogueLanguage::CODES,true))throw new \InvalidArgumentException('Invalid dialogue language');
            if(in_array($core['dialogue_language'],$project['locales'],true))$out['core']['dialogue_language']=$core['dialogue_language'];
        }
        if(isset($core['website'])){
            $w=$core['website'];if(!is_array($w)||!UniversalKnowledgeContract::id($w['id']??null)||!in_array($w['locale']??null,DialogueLanguage::CODES,true))throw new \InvalidArgumentException('Invalid website context');
            if(in_array($w['locale'],$project['locales'],true))$out['core']['website']=['id'=>$w['id'],'locale'=>$w['locale']];
        }
        $out['domain']=self::domain($state['domain']);
        return $out;
    }
    public static function domain(array $state):array {
        self::validateValue($state,0);
        $encoded=json_encode($state,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE);
        if(strlen($encoded)>65536)throw new \InvalidArgumentException('Domain state too large');
        return $state;
    }
    private static function validateValue(mixed $value,int $depth):void {
        if($depth>12)throw new \InvalidArgumentException('Domain state too deep');
        if(is_array($value)){
            if(count($value)>1000)throw new \InvalidArgumentException('Domain state too large');
            foreach($value as $key=>$v){if(is_string($key)&&(strlen($key)>160||!preg_match('//u',$key)||preg_match('/[\x00-\x1f\x7f]/',$key)))throw new \InvalidArgumentException('Invalid state key');self::validateValue($v,$depth+1);}
        }elseif(is_string($value)){if(strlen($value)>16000||!preg_match('//u',$value))throw new \InvalidArgumentException('Invalid state text');}
        elseif(!is_null($value)&&!is_bool($value)&&!is_int($value)&&!(is_float($value)&&is_finite($value)))throw new \InvalidArgumentException('Invalid state value');
    }
}
