<?php
declare(strict_types=1);
namespace WSET;
/** Legacy public PHP facade. Existing consumers keep their signatures and flat state.
 * The property implementation is owned by the Real Estate adapter, not the core.
 */
final class Assistant {
    private RealEstateAdapter $adapter;
    public function __construct(string $dataDir, ?SourceAdapter $source=null) {
        $this->adapter=new RealEstateAdapter($dataDir,$source);
    }
    public function journeyPages():array {return $this->adapter->journeyPages();}
    public function journeyResponse(string $message,string $locale,array $context):?array {return $this->adapter->journeyResponse($message,$locale,$context);}
    public function withViewedProperty(array $context,mixed $hint):array {return $this->adapter->withViewedProperty($context,$hint);}
    public function mapResponse(string $message,string $locale,array $context):?array {return $this->adapter->mapResponse($message,$locale,$context);}
    public function respond(string $message,string $locale,array $context=[],array $activeLocales=DialogueLanguage::CODES):array {
        return $this->adapter->legacyRespond($message,$locale,$context,$activeLocales);
    }
}
