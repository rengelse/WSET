<?php
declare(strict_types=1);
namespace WSET;
/** Declarative user-initiated offers; never performs a booking, submission or navigation. */
final class UniversalActionContract {
    public const SCHEMA='wset-assistant-action-v1';
    private const TYPES=['navigate'=>'navigation','preview'=>'catalogue.detail','compare'=>'catalogue.compare','map'=>'catalogue.map','enquiry'=>'catalogue.enquiry'];
    /** $eligibleIds must be resolved by the server for this turn, never from client input. */
    public static function validate(array $offer,array $effectiveCapabilities,array $eligibleIds):array {
        $type=$offer['type']??null;
        if(($offer['schema']??null)!==self::SCHEMA||!is_string($type)||!isset(self::TYPES[$type])||($offer['requiresConfirmation']??null)!==true)throw new \InvalidArgumentException('Unsupported action');
        if(!in_array(self::TYPES[$type],AssistantCapabilityRegistry::validate($effectiveCapabilities),true))throw new \InvalidArgumentException('Action capability unavailable');
        $ids=$offer['targetIds']??null;
        if(!is_array($ids)||!array_is_list($ids)||!$ids||count($ids)>10||($type==='compare'&&count($ids)<2)||(in_array($type,['navigate','preview','enquiry'],true)&&count($ids)!==1))throw new \InvalidArgumentException('Invalid target count');
        $seen=[];foreach($ids as $id){if(!UniversalKnowledgeContract::id($id)||!in_array($id,$eligibleIds,true)||in_array($id,$seen,true))throw new \InvalidArgumentException('Unapproved action target');$seen[]=$id;}
        // No arbitrary URLs, command strings, payloads or form data; resolve targets from approved records.
        return ['schema'=>self::SCHEMA,'type'=>$type,'requiresConfirmation'=>true,'targetIds'=>$ids];
    }
}
