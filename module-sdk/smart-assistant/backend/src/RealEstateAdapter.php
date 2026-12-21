<?php
declare(strict_types=1);
namespace WSET;
/** Reference industry adapter. No HTTP/session dependency. All legacy results remain intact.
 * Universal typed dispatch remains opt-in; legacy route is unchanged.
 */
final class RealEstateAdapter implements IndustryAdapter,CatalogueEvidenceSource {
    public const ID='real-estate';
    public const CAPABILITIES=['catalogue.search','catalogue.detail','catalogue.compare','catalogue.recommend','catalogue.map','catalogue.enquiry','catalogue.alternatives'];
    private RealEstateEngine $engine;
    public function __construct(string $dataDir,?SourceAdapter $source=null) {
        $this->engine=new RealEstateEngine($dataDir,$source);
    }
    public function id():string {return self::ID;}
    public function capabilities():array {return self::CAPABILITIES;}
    // Compatibility bridge: preserve every raw field including items, personalized,
    // advisory, sources, discovery_prompt and map_requested. Legacy context stays flat.
    public function legacyRespond(string $message,string $locale,array $context=[],array $activeLocales=DialogueLanguage::CODES):array {
        return $this->engine->respond($message,$locale,$context,$activeLocales);
    }
    public function journeyPages():array {return $this->engine->journeyPages();}
    public function journeyResponse(string $message,string $locale,array $context):?array {return $this->engine->journeyResponse($message,$locale,$context);}
    public function withViewedProperty(array $context,mixed $hint):array {return $this->engine->withViewedProperty($context,$hint);}
    public function mapResponse(string $message,string $locale,array $context):?array {return $this->engine->mapResponse($message,$locale,$context);}
    public function catalogueRecord(string $id,string $locale):?array {
        $item=$this->engine->publishedCatalogueItem($id);if($item===null||!preg_match('/^[1-9][0-9]{0,15}$/D',$id))return null;
        $url=$item['url']??'';if(!preg_match('~^/(?:no|en|es|de|da|fi|fr|nl|pl|sv|ru)/eiendommer/bolig\.php\?id=([1-9][0-9]{0,15})$~D',$url,$m)||$m[1]!==$id)return null;
        // The legacy source owns localized content. Keep its actual URL rather than inventing a translated record.
        $fields=[];foreach(['type'=>'','city'=>'','province'=>'','bedrooms'=>'','bathrooms'=>'','area_m2'=>'m²','area_basis'=>'','terrace_m2'=>'m²','distance_beach_m'=>'m','pool_type'=>'','sea_view'=>'','pool'=>'','walking_beach'=>'','listing_category'=>''] as $key=>$unit)$fields[]=['key'=>str_replace('_','-',$key),'value'=>$item[$key]??null,'unit'=>$unit];
        $images=[];foreach((array)($item['viewer_images']??[]) as $image)if(($v=PropertyViewer::mediaUrl($image))!==null&&!in_array($v,$images,true))$images[]=$v;
        $price=$item['price_eur']??null;$xy=$item['coordinates']??null;
        $contact=CustomerJourney::route($this->journeyPages(),$locale,'contact');
        $enquiry=null;
        if($contact!==null && $m[1]===$id && explode('/',$url)[1]===$locale){
            $enquiry=$contact.'?properties='.$id;
            $reference=$item['reference']??'';
            if(is_string($reference)&&preg_match('/^[a-zA-Z0-9_-]{1,100}$/D',$reference))$enquiry.='&property='.$reference;
        }
        return ['schema'=>UniversalCatalogueContract::SCHEMA,'id'=>$id,'locale'=>$locale,'sourceLocale'=>explode('/',$url)[1],'published'=>true,'title'=>$item['title'],'subtitle'=>$item['city']??'','reference'=>$item['reference']??'','url'=>$url,'price'=>is_numeric($price)&&is_finite((float)$price)&&$price>0?['amount'=>(float)$price,'currency'=>'EUR']:null,'attributes'=>$fields,'images'=>array_slice($images,0,50),'coordinates'=>is_array($xy)&&count($xy)===2?PropertyViewer::coordinates($xy[1],$xy[0]):null,'enquiryUrl'=>$enquiry];
    }
    private static function filters(array $criteria):array {
        $filters=[];$ranges=['min_price'=>['price','gte','EUR'],'max_price'=>['price','lte','EUR'],'min_area_m2'=>['area-m2','gte','m²'],'min_bedrooms'=>['bedrooms','gte',''],'max_beach_m'=>['distance-beach-m','lte','m']];
        foreach($criteria as $key=>$value){
            if(isset($ranges[$key])){[$field,$op,$unit]=$ranges[$key];if(!is_numeric($value))continue;$value=0+$value;}
            elseif(in_array($key,['city','province','type','pool','pool_type','listing_category','walking_beach','sea_view'],true)){[$field,$op,$unit]=[str_replace('_','-',$key),'eq',''];}
            else continue;
            $filters[]=['field'=>$field,'operator'=>$op,'value'=>$value,'unit'=>$unit];
        }return $filters;
    }
    /** Private universal typed route. Authorize the complete result before
     * returning any text or new state. Legacy search can combine several operations;
     * a mixed result requires every capability it uses. Ambiguous legacy clarifications
     * are not promoted to domain answers. Typed offers are resolved against published inventory.
     */
    public function respond(string $message,string $locale,array $context,array $capabilities):?array {
        if(!array_intersect(self::CAPABILITIES,$capabilities))return null;
        if(!in_array($locale,DialogueLanguage::CODES,true))throw new \InvalidArgumentException('Invalid adapter locale');
        // Language belongs to Core. Never let an old flat override win.
        unset($context['dialogue_language']);
        $localeFull=Locale::valid($locale);
        $journey=$this->journeyResponse($message,$localeFull,$context);
        $map=$journey===null?$this->mapResponse($message,$localeFull,$context):null;
        $raw=$journey??$map??$this->legacyRespond($message,$localeFull,$context,[$locale]);
        $intent=$raw['intent'];$next=$raw['context'];
        // Only domain answers may enter this envelope. Website evidence and contact
        // pages are handled by the future common knowledge route, never mislabeled.
        if(!empty($raw['sources'])||isset($next['knowledge_focus'])&&$next['knowledge_focus']!==($context['knowledge_focus']??null))return null;
        $pending=$context['pending_alternatives']??null;
        $validPending=is_array($pending)&&($pending['original']??null)===($context['criteria']??null)&&!empty($pending['options']);
        $alternativeChoice=$validPending&&(AlternativeSearch::selection($message,$pending['options'],$localeFull)!==null||AlternativeSearch::affirmative($message)||AlternativeSearch::decline($message)||(isset($context['criteria']['max_price'])&&NeedsDiscovery::bareBudget($message)!==null));
        $required=[];
        if($journey!==null && in_array($intent,['journey_contact','clarify'],true))$cap='catalogue.enquiry';
        elseif($map!==null && in_array($intent,['properties','clarify'],true))$cap='catalogue.map';
        else $cap=match($intent){
            'properties'=>!empty($raw['personalized'])?'catalogue.recommend':(!empty($next['pending_alternatives'])?'catalogue.alternatives':'catalogue.search'),
            'detail'=>'catalogue.detail','compare'=>'catalogue.compare','recommend'=>'catalogue.recommend',
            'clarify'=>isset($raw['discovery_prompt'])?'catalogue.search':($alternativeChoice?'catalogue.alternatives':null),
            default=>null
        };
        if($cap===null)return null;
        $required[]=$cap;
        if($map===null&&$journey===null&&$intent==='properties')$required[]='catalogue.search';
        if($alternativeChoice && $map===null && $journey===null)$required[]='catalogue.alternatives';
        if(array_diff($required,$capabilities))return null;
        unset($next['dialogue_language']);
        $refs=[];$offers=[];$ids=[];$mapIds=[];
        foreach(array_slice((array)($raw['items']??[]),0,10) as $item){
            $id=(string)($item['id']??'');$record=$this->catalogueRecord($id,$locale);if($record===null||in_array($id,$ids,true))continue;
            $position=array_search($id,(array)($next['last_property_ids']??[]),true);
            $refs[]=['id'=>$id,'position'=>$position===false?null:$position+1];$ids[]=$id;
            if($record['coordinates']!==null)$mapIds[]=$id;
        }
        $offer=static fn($type,$ids)=>['schema'=>UniversalActionContract::SCHEMA,'type'=>$type,'requiresConfirmation'=>true,'targetIds'=>$ids];
        if(count($ids)===1&&in_array('catalogue.detail',$capabilities,true)&&in_array($intent,['properties','recommend','detail'],true))$offers[]=$offer('preview',$ids);
        if($cap==='catalogue.compare'&&count($ids)>=2)$offers[]=$offer('compare',$ids);
        if($cap==='catalogue.map'&&$mapIds)$offers[]=$offer('map',$mapIds);
        if($cap==='catalogue.enquiry'&&count($ids)===1&&$this->catalogueRecord($ids[0],$locale)['enquiryUrl']!==null)$offers[]=$offer('enquiry',$ids);
        return ['answer'=>$raw['answer'],'intent'=>$intent,'capability'=>$cap,'context'=>$next,'catalogueRefs'=>$refs,'actions'=>$offers,'filters'=>in_array('catalogue.search',$capabilities,true)?self::filters($next['criteria']??[]):[]];
    }
}
