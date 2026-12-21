<?php
declare(strict_types=1);
namespace WSET;
/** Contract vocabulary, not an assertion that a capability is implemented or enabled. */
final class AssistantCapabilityRegistry {
    public const CORE = ['conversation','website.pages','website.services','website.staff','website.faq','website.contact','navigation'];
    public const DOMAIN = ['catalogue.search','catalogue.detail','catalogue.compare','catalogue.recommend','catalogue.map','catalogue.enquiry','catalogue.alternatives'];
    public static function validate(mixed $ids): array {
        if(!is_array($ids)||!array_is_list($ids))throw new \InvalidArgumentException('Expected capability list');
        $known=array_merge(self::CORE,self::DOMAIN);$out=[];
        foreach($ids as $id){
            if(!is_string($id)||!in_array($id,$known,true)||in_array($id,$out,true))throw new \InvalidArgumentException('Invalid or duplicate capability');
            $out[]=$id;
        }
        return $out;
    }
    /** Only intersection of implemented, explicitly requested and published capabilities is eligible.
     * The caller derives published capabilities on the server; a browser cannot enable them.
     */
    public static function resolve(array $implemented,array $requested,array $published): array {
        return array_values(array_intersect(self::validate($requested),self::validate($implemented),self::validate($published)));
    }
}
