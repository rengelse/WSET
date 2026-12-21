<?php
declare(strict_types=1);
namespace WSET;
/** Reference publisher preflight. Input is trusted renderer output, never HTTP input.
 * Produces a publication plan; does not write a live deployment or discover private content. */
final class UniversalExportContract {
    public const SCHEMA='wset-assistant-export-v1';
    private static function require(bool $ok,string $message):void {if(!$ok)throw new \InvalidArgumentException($message);}
    private static function text(mixed $v,int $max,bool $required=false):bool {
        return is_string($v)&&strlen($v)<=$max&&preg_match('//u',$v)===1&&!preg_match('/[<>\x00-\x1f\x7f]/',$v)&&(!$required||trim($v)!=='');
    }
    /** Optional publisher-owned labels for both facts and filters, keyed by active locale and canonical field. */
    public static function fieldLabels(mixed $labels,array $locales):array {
        self::require(is_array($labels)&&count($labels)<=count($locales),'Invalid field labels');$out=[];
        foreach($labels as $lang=>$fields){self::require(in_array($lang,$locales,true)&&is_array($fields)&&count($fields)<=100,'Invalid label locale');
            foreach($fields as $key=>$label){self::require(UniversalAssistantContract::identifier($key)&&self::text($label,120,true),'Invalid field label');$out[$lang][$key]=$label;}}
        return $out;
    }
    private static function identity(mixed $value,array $locales,array $assets):?array {
        if($value===null)return null;
        self::require(is_array($value)&&($value['schema']??null)==='wset-assistant-identity-v1'&&in_array($value['profile']??null,['standard','alba','luna','clara','custom'],true),'Invalid identity profile');
        $out=['schema'=>$value['schema'],'profile'=>$value['profile']];
        foreach(['name'=>70] as $k=>$limit)if(array_key_exists($k,$value)){self::require(self::text($value[$k],$limit),'Invalid identity '.$k);$out[$k]=$value[$k];}
        if(isset($value['tone'])){self::require(in_array($value['tone'],['neutral','warm','casual','professional'],true),'Invalid identity tone');$out['tone']=$value['tone'];}
        if(isset($value['accent'])){self::require(is_string($value['accent'])&&($value['accent']===''||preg_match('/^#[0-9a-f]{6}$/iD',$value['accent'])===1),'Invalid accent');$out['accent']=$value['accent'];}
        if(isset($value['avatar'])){ $v=$value['avatar'];self::require(is_string($v)&&($v===''||(UniversalKnowledgeContract::path($v)&&preg_match('~^/(?:assets|uploads)/(?:[A-Za-z0-9_-]+/)*[A-Za-z0-9_-]+\.(?:png|jpe?g|webp|avif)$~iD',$v)===1&&isset($assets[$v]))),'Avatar missing or unsafe');$out['avatar']=$v;}
        if(array_key_exists('typing',$value)){self::require(is_bool($value['typing']),'Invalid typing flag');$out['typing']=$value['typing'];}
        if(array_key_exists('minResponseMs',$value)){self::require(is_int($value['minResponseMs'])&&$value['minResponseMs']>=0&&$value['minResponseMs']<=1500,'Invalid response pause');$out['minResponseMs']=$value['minResponseMs'];}
        foreach(['subtitle'=>100,'welcome'=>500,'shortcuts'=>0] as $k=>$limit)if(array_key_exists($k,$value)){
            self::require(is_array($value[$k]),'Invalid identity localization');$map=[];
            foreach($value[$k] as $lang=>$v){self::require(in_array($lang,$locales,true),'Inactive identity locale');
                if($k==='shortcuts'){self::require(is_array($v)&&array_is_list($v)&&count($v)<=4,'Invalid shortcuts');$rows=[];foreach($v as $row){self::require(is_array($row)&&self::text($row['label']??null,80,true)&&self::text($row['message']??null,200,true),'Invalid shortcut');$rows[]=['label'=>$row['label'],'message'=>$row['message']];}$map[$lang]=$rows;}
                else {self::require(self::text($v,$limit),'Invalid identity text');$map[$lang]=$v;}}
            // Empty maps must serialize as objects for the browser contract.
            $out[$k]=(object)$map;
        }
        return $out;
    }
    public static function build(array $input):array {
        self::require(($input['schema']??null)===self::SCHEMA&&is_array($input['project']??null)&&is_array($input['knowledge']??null),'Invalid export schema');
        $p=UniversalAssistantContract::validate($input['project']);
        self::require($p['enabled']&&in_array($p['adapter'],['real-estate','generic-business'],true)&&(($p['industry']==='real-estate')===($p['adapter']==='real-estate')),'Invalid enabled industry profile');
        $status=$input['statusLocales']??null;self::require(is_array($status)&&array_is_list($status)&&$status=== $p['locales'],'Deployment locales must match project locales in order');
        $renderer=AssistantCapabilityRegistry::validate($input['rendererCapabilities']??null);
        $routes=$input['publishedRoutes']??null;self::require(is_array($routes)&&array_is_list($routes)&&count($routes)<=50000,'Invalid route evidence');$routeIndex=[];
        foreach($routes as $r){self::require(is_array($r)&&in_array($r['locale']??null,$p['locales'],true)&&UniversalKnowledgeContract::path($r['url']??null),'Invalid published route');$routeIndex[$r['locale']][$r['url']]=true;}
        $assets=$input['publicAssets']??null;self::require(is_array($assets)&&array_is_list($assets)&&count($assets)<=100000,'Invalid asset evidence');$assetIndex=[];foreach($assets as $a){self::require(UniversalKnowledgeContract::path($a)&&!str_contains($a,'?'),'Invalid public asset');$assetIndex[$a]=true;}
        $knowledge=UniversalKnowledgeContract::validate($input['knowledge'],$p['projectId']);
        foreach($knowledge['records'] as $r)self::require(isset($routeIndex[$r['locale']][$r['url']]),'Knowledge route not published for locale');
        $core=array_merge(['conversation'],(new UniversalWebsiteKnowledge($knowledge,$p['projectId']))->capabilities($p['locales']));
        $inventory=$input['catalogue']??null;$domain=[];
        if($p['adapter']==='real-estate'){
            self::require($inventory===null,'Real estate uses existing published property source');
            // Renderer is responsible for proving that its actual property source and routes support these features.
            $domain=RealEstateAdapter::CAPABILITIES;
        }else{
            self::require($inventory===null||is_array($inventory),'Invalid inventory');
            $adapter=new GenericBusinessAdapter($p['projectId'],$inventory);$domain=$adapter->capabilities();
            if($inventory!==null){$rows=[];foreach($inventory['records'] as $r){$row=$adapter->catalogueRecord($r['id'],$r['locale']);self::require(isset($routeIndex[$row['locale']][$row['url']])&&in_array($row['sourceLocale'],$p['locales'],true),'Catalogue route or locale not published');
                if($row['enquiryUrl']!==null)self::require(isset($routeIndex[$row['locale']][$row['enquiryUrl']]),'Catalogue enquiry route not published');
                foreach($row['images'] as $image)if(str_starts_with($image,'/'))self::require(isset($assetIndex[explode('?',$image,2)[0]])&&!str_contains($image,'?'),'Catalogue image not a published static asset');
                $rows[]=$row;}$inventory=['schema'=>'wset-assistant-business-catalogue-v1','projectId'=>$p['projectId'],'records'=>$rows];}
        }
        $published=AssistantCapabilityRegistry::resolve(array_merge($core,$domain),$p['capabilities'],$renderer);
        self::require(in_array('conversation',$published,true),'Conversation not available in publication');
        $labels=self::fieldLabels($input['fieldLabels']??[],$p['locales']);
        $runtime=['schema'=>UniversalRuntimeDispatcher::SCHEMA,'project'=>$p,'publishedCapabilities'=>$published,'knowledge'=>$knowledge];
        if($inventory!==null)$runtime['catalogue']=$inventory;if($labels)$runtime['fieldLabels']=$labels;
        self::require(strlen(json_encode($runtime,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES))<=8388608,'Runtime exceeds 8 MiB');
        $public=['defaultLocale'=>$p['defaultLocale'],'universalPresentation'=>['schema'=>'wset-assistant-presentation-v1','adapter'=>$p['adapter'],'capabilities'=>$published]];
        $identity=self::identity($input['identity']??null,$p['locales'],$assetIndex);if($identity!==null)$public['identity']=$identity;
        return ['runtimePath'=>'app/assistant/snapshot/universal-runtime.json','runtime'=>$runtime,'statusPatch'=>['universal_runtime_required'=>true],'publicConfigPatch'=>$public,'unavailableCapabilities'=>array_values(array_diff($p['capabilities'],$published))];
    }
}
