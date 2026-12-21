<?php
declare(strict_types=1);
namespace WSET;
/** Private v1 turn envelope. Typed presentation is derived from current server-owned evidence. */
final class CoreTurnEnvelope {
    public const SCHEMA='wset-assistant-turn-v1';
    public static function adapterResult(array $result,array $capabilities,array $adapterCapabilities,?CatalogueEvidenceSource $source=null,string $locale='no'):array {
        foreach(array_keys($result) as $key)if(!in_array($key,['answer','intent','capability','context','catalogueRefs','actions','filters'],true))throw new \InvalidArgumentException('Unsupported adapter result field');
        $cap=$result['capability']??null;
        if(!is_string($cap)||!in_array($cap,$capabilities,true)||!in_array($cap,$adapterCapabilities,true)||!in_array($cap,AssistantCapabilityRegistry::DOMAIN,true))throw new \InvalidArgumentException('Adapter capability unavailable');
        if(!is_string($result['answer']??null)||!UniversalAssistantContract::identifier($result['intent']??null)||!is_array($result['context']??null))throw new \InvalidArgumentException('Invalid adapter result');
        self::validateAnswer($result['answer']);
        $filters=UniversalSearchContract::validate($result['filters']??[]);if($filters&&!in_array('catalogue.search',$capabilities,true))throw new \InvalidArgumentException('Search capability unavailable');
        return ['answer'=>$result['answer'],'intent'=>$result['intent'],'capability'=>$cap,'context'=>AssistantContext::domain($result['context']),'filters'=>$filters]+UniversalCataloguePresentation::resolve($result,$capabilities,$source,$locale);
    }
    public static function make(string $answer,string $intent,string $locale,string $origin,string $capability,array $context,array $presentation=[]):array {
        self::validateAnswer($answer);
        return ['schema'=>self::SCHEMA,'answer'=>$answer,'intent'=>$intent,'locale'=>$locale,'origin'=>$origin,'capability'=>$capability,'knowledgeIds'=>$presentation['knowledgeIds']??[],'sources'=>$presentation['sources']??[],'catalogueItems'=>$presentation['catalogueItems']??[],'actions'=>$presentation['actions']??[],'filters'=>$presentation['filters']??[],'comparison'=>$presentation['comparison']??null,'context'=>$context];
    }
    private static function validateAnswer(string $answer):void {
        if(trim($answer)===''||strlen($answer)>12000||!preg_match('//u',$answer)||preg_match('/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/',$answer))throw new \InvalidArgumentException('Invalid answer text');
    }
}
