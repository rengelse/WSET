<?php
declare(strict_types=1);
namespace WSET;
/** Opt-in private project descriptor for future dispatcher. Not read by the legacy HTTP entry point. */
final class UniversalAssistantContract {
    public const SCHEMA='wset-assistant-project-v1';
    public static function identifier(mixed $v): bool {
        return is_string($v)&&preg_match('/^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$/D',$v)===1&&strlen($v)<=80;
    }
    public static function validate(array $config): array {
        if(($config['schema']??null)!==self::SCHEMA)throw new \InvalidArgumentException('Unsupported assistant project schema');
        foreach(['projectId','industry','adapter'] as $key)if(!self::identifier($config[$key]??null))throw new \InvalidArgumentException('Invalid '.$key);
        if(!is_bool($config['enabled']??null))throw new \InvalidArgumentException('Explicit enabled required');
        $locales=$config['locales']??null;
        if(!is_array($locales)||!array_is_list($locales)||!$locales)throw new \InvalidArgumentException('Missing locales');
        $seen=[];foreach($locales as $lang){if(!is_string($lang)||!in_array($lang,DialogueLanguage::CODES,true)||in_array($lang,$seen,true))throw new \InvalidArgumentException('Invalid locale');$seen[]=$lang;}
        if(!in_array($config['defaultLocale']??null,$locales,true))throw new \InvalidArgumentException('Default locale must be active');
        return ['schema'=>self::SCHEMA,'projectId'=>$config['projectId'],'industry'=>$config['industry'],'adapter'=>$config['adapter'],'enabled'=>$config['enabled'],'locales'=>$locales,'defaultLocale'=>$config['defaultLocale'],'capabilities'=>AssistantCapabilityRegistry::validate($config['capabilities']??null)];
    }
    /** Explicit registration only; unknown adapters never fall back to property search. */
    public static function capabilities(array $config,array $adapters,array $core,array $published): array {
        $config=self::validate($config);
        if(!$config['enabled'])return [];
        $adapter=$adapters[$config['adapter']]??null;
        if(!$adapter instanceof IndustryAdapter||$adapter->id()!==$config['adapter'])throw new \InvalidArgumentException('Adapter unavailable');
        if($adapter instanceof ProjectScopedAdapter && $adapter->projectId()!==$config['projectId'])throw new \InvalidArgumentException('Adapter project mismatch');
        $core=AssistantCapabilityRegistry::validate($core);
        $domain=AssistantCapabilityRegistry::validate($adapter->capabilities());
        if(array_diff($core,AssistantCapabilityRegistry::CORE)||array_diff($domain,AssistantCapabilityRegistry::DOMAIN))throw new \InvalidArgumentException('Capability ownership mismatch');
        return AssistantCapabilityRegistry::resolve(array_merge($core,$domain),$config['capabilities'],$published);
    }
}
