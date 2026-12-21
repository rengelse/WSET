<?php
declare(strict_types=1);
namespace WSET;
/** Shared turn preparation and counters. No catalogue, source or HTTP dependency. */
final class CoreConversation {
    public static function prepare(string $message,string $locale,array $context,array $activeLocales):array {
        $requested=DialogueLanguage::requested($message);
        $code=DialogueLanguage::code($locale,$message,$context,$activeLocales);
        $message=trim($message);
        if(preg_match_all('/./us',$message)>1000)throw new \InvalidArgumentException('Message too long');
        return ['message'=>$message,'requested'=>$requested,'code'=>$code,'locale'=>Locale::valid($code)];
    }
    public static function countSocial(array $context,string $kind):array {
        $counts=(array)($context['social_reply_counts']??[]);
        $counts[$kind]=min(1000,(int)($counts[$kind]??0)+1);
        $context['social_reply_counts']=$counts;
        $context['turns']=min(1000,(int)($context['turns']??0)+1);
        return $context;
    }
    public static function legacyResult(string $answer,string $intent,array $context,array $items,string $locale):array {
        return ['answer'=>$answer,'intent'=>$intent,'locale'=>$locale,'items'=>$items,'context'=>$context,'notice'=>getenv('WSET_ASSISTANT_REQUIRE_LIVE')==='1'?'':Locale::phrase($locale,'demo')];
    }
}
