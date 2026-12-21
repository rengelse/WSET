<?php
declare(strict_types=1);
namespace Wset\Property;
require_once __DIR__.'/core.php';
const FEED_MAX_BYTES=268435456; // operational transport ceiling, not a listing count cap
const ITEM_MAX_BYTES=4194304;
function inputText(mixed $v,int $max,string $label,bool $empty=false): string {
    if(!is_string($v)||strlen($v)>$max||!preg_match('//u',$v)||preg_match('/[\x00-\x1f\x7f]/',$v)||(!$empty&&trim($v)===''))throw new Failure('INPUT_INVALID','Ugyldig '.$label.'.',422);
    return trim($v);
}
function scalarNode(array $n,string $name,bool $required=false): string {
    $nodes=array_values(array_filter($n['children'],fn($x)=>$x['name']===$name));
    if(count($nodes)>1||($nodes&&$nodes[0]['children']))throw new Failure('XML_FIELD','Ugyldig eller duplikat felt: '.$name,422);
    $v=trim($nodes[0]['text']??'');if($required&&$v==='')throw new Failure('XML_FIELD','Mangler felt: '.$name,422);return $v;
}
function childNode(array $n,string $name): ?array {foreach($n['children'] as $x)if($x['name']===$name)return $x;return null;}
// Keep the existing fail-closed rules; report concrete machine-readable reasons.
function restrictionReasons(array $n,string $format): array {
    $out=[];$add=function(string $field,string $value,string $code)use(&$out){$out[]=['field'=>$field,'value'=>$value,'code'=>$code];};
    if(scalarNode($n,'wset_feed_restricted')==='1')$add('wset_feed_restricted','1','legacy_block');
    $rs=array_values(array_filter($n['children'],fn($x)=>$x['name']==='restrictions'));
    if(!$rs){if($format==='redsp-4')$add('restrictions','','missing');return $out;}
    if(count($rs)!==1||trim($rs[0]['text'])!==''){$add('restrictions','','invalid');return $out;}
    $expected=['mandatory_contract','website','national_portals','international_portals','social_networks','only_intl_clients'];$seen=[];
    foreach($rs[0]['children'] as $x){$k=$x['name'];$v=trim($x['text']);
        if(!in_array($k,$expected,true)||isset($seen[$k])||$x['children']||!in_array($v,['0','1'],true))$add('restrictions.'.$k,(preg_replace('/^(.{0,128}).*$/su','$1',$v)??''),'invalid');
        elseif($v==='1'&&!in_array($k,['national_portals','international_portals','social_networks'],true))$add('restrictions.'.$k,$v,$k);
        $seen[$k]=true;
    }
    foreach($expected as $k)if(!isset($seen[$k]))$add('restrictions.'.$k,'','missing');
    return $out;
}
function restriction(array $n,string $format): bool {return restrictionReasons($n,$format)!==[];}
function normalizePrice(string $v): ?string {
    if($v==='')return null;
    if(!preg_match('/\A[0-9]{1,15}(?:\.[0-9]{1,4})?\z/D',$v))throw new Failure('XML_PRICE','Ugyldig prisformat.',422);
    [$whole,$fraction]=array_pad(explode('.',$v,2),2,'');return (ltrim($whole,'0')?:'0').'.'.str_pad($fraction,4,'0');
}
function stableTree(array $n): array {
    // Preserve ordered repeated fields (images/features); canonicalize attributes, ignore formatting whitespace.
    ksort($n['attrs'],SORT_STRING);$n['text']=trim($n['text']);$n['children']=array_map(__NAMESPACE__.'\\stableTree',$n['children']);return $n;
}
// Comparison is separate from the original raw identity hash used by review receipts.
// Never ignore unknown fields, restriction flags, repeated elements or image ordering.
function comparisonTree(array $n,bool $root=false): array {
    ksort($n['attrs'],SORT_STRING);$n['text']=trim($n['text']);if($root)$n['children']=array_values(array_filter($n['children'],fn($x)=>$x['name']!=='date'));
    $n['children']=array_map(fn($x)=>comparisonTree($x),$n['children']);
    // Aliases are safe only when the destination is not already present.
    $aliases=$root?['location_detail_1'=>'location_detail']:($n['name']==='surface_area'?['built_m2'=>'built','plot_m2'=>'plot']:[]);
    $names=array_column($n['children'],'name');foreach($n['children'] as &$child){$name=$child['name'];if(isset($aliases[$name])&&count(array_keys($names,$name,true))===1&&!in_array($aliases[$name],$names,true))$child['name']=$aliases[$name];}unset($child);
    // Unique sibling fields are an object. Lists (including images/features) keep their order.
    $names=array_column($n['children'],'name');if(($root||in_array($n['name'],['address','surface_area','location','energy_rating','title','desc','restrictions','category','views','pools','parking','distances'],true))&&$n['text']===''&&count($names)===count(array_unique($names)))usort($n['children'],fn($a,$b)=>strcmp($a['name'],$b['name']));
    if($root)foreach($n['children'] as &$child){if($child['name']==='price'&&$child['text']!=='')$child['text']=normalizePrice($child['text']);}unset($child);return $n;
}
function comparisonHash(array $fields): string {
    if(!is_array($fields['source_data']??null)||!is_bool($fields['restricted']??null))throw new Failure('COMPARISON_BASIS','Kildegrunnlag for sammenligning mangler.',422);
    return hash('sha256',encode(['version'=>1,'restricted'=>$fields['restricted'],'property'=>comparisonTree($fields['source_data'],true)]));
}
// MediaELX XML-M v1 uses localized elements instead of scalar Kyero fields.
function localizedSourceNode(?array $node): array {
    if($node===null)return [];$out=[];
    foreach($node['children'] as $x){$key=$x['name'];if(!preg_match('/\A[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})?\z/D',$key)||$x['children']||array_key_exists($key,$out))throw new Failure('XML_FIELD','Ugyldig eller duplikat språkfelt: '.$node['name'],422);$out[$key]=trim($x['text']);}
    if($node['children']&&trim($node['text'])!=='')throw new Failure('XML_FIELD','Blandet innhold i språkfelt: '.$node['name'],422);
    return $out;
}
function preferredSourceText(array $texts,array $order=['en','es','no']): string {
    foreach($order as $lang)if(($texts[$lang]??'')!=='')return $texts[$lang];foreach($texts as $v)if($v!=='')return $v;return '';
}
function mediaelxLocalizedField(array $n,string $key): array {
    $nodes=array_values(array_filter($n['children'],fn($x)=>$x['name']===$key));if(count($nodes)>1)throw new Failure('XML_FIELD','Duplikat felt: '.$key,422);return localizedSourceNode($nodes[0]??null);
}
function mediaelxScalarOrLocalized(array $n,string $key): string {
    $texts=mediaelxLocalizedField($n,$key);return $texts?preferredSourceText($texts):scalarNode($n,$key);
}
function mediaelxProjection(array $n): array {
    $type=mediaelxScalarOrLocalized($n,'type');$pool=strtolower(mediaelxScalarOrLocalized($n,'pool'));
    $listing=['type'=>$type];$fields=['listing'=>$listing];
    if(in_array($pool,['private','privada','privado','privat'],true)){$fields['pool']=true;$fields['listing']['private_pool']=true;}
    elseif(in_array($pool,['communal','community','shared','comunitaria','comunitario'],true)){$fields['pool']=true;$fields['listing']['communal_pool']=true;}
    elseif(in_array($pool,['0','no','none','sin piscina'],true))$fields['pool']=false;
    $features=childNode($n,'features');$text=[];$byLang=[];
    foreach($features['children']??[] as $x){if($x['name']!=='feature')continue;$langs=localizedSourceNode($x);$label=$langs?preferredSourceText($langs):trim($x['text']);if($label!=='')$text[]=$label;foreach($langs as $lang=>$value)if($value!=='')$byLang[$lang][]=$value;}
    if($text)$fields['features_text']=implode("\n",array_values(array_unique($text)));
    if($byLang){$fields['feature_text']=[];foreach($byLang as $lang=>$labels)$fields['feature_text'][$lang]=implode("\n",array_values(array_unique($labels)));}
    // Everything else, including commercial fields and unrecognized extensions, stays in source_data.
    return $fields;
}
function normalizeItem(array $n,string $format,string $cat): array {
    $id=inputText(scalarNode($n,'id',true),191,'bolig-ID');$ref=inputText(scalarNode($n,'ref'),191,'referanse',true);$dev=inputText(scalarNode($n,'development_ref'),191,'prosjektreferanse',true);
    $freq=strtolower(scalarNode($n,'price_freq',true));if($freq!=='sale')throw new Failure('XML_SCOPE','Kun salgsboliger er tillatt i dette registeret.',422);
    $mediaelx=$format==='mediaelx-1';if($mediaelx&&$cat!=='Existing')throw new Failure('XML_CATEGORY','MediaELX XML-M er kun godkjent for bruktboligprofilen.',422);$new=scalarNode($n,'new_build',!$mediaelx);if((childNode($n,'new_build')!==null||!$mediaelx)&&(!in_array($new,['0','1'],true)||($new==='1')!==($cat==='New')))throw new Failure('XML_CATEGORY','Boligens kategori stemmer ikke med leverandøren.',422);
    $price=normalizePrice(scalarNode($n,'price'));$currency=strtoupper(scalarNode($n,'currency'));if($currency!==''&&!preg_match('/\A[A-Z]{3}\z/D',$currency)||$price!==null&&$currency==='')throw new Failure('XML_CURRENCY','Ugyldig eller manglende valuta.',422);
    $restricted=restriction($n,$format);$tree=stableTree($n);$address=childNode($n,'address');$surface=childNode($n,'surface_area');
    $fields=['format'=>$format,'external_id'=>$id,'reference'=>$ref?:null,'development_ref'=>$dev?:null,'price'=>$price,'currency'=>$currency?:null,'restricted'=>$restricted,'listing'=>['type'=>$mediaelx?mediaelxScalarOrLocalized($n,'type'):scalarNode($n,'type'),'town'=>scalarNode($n,'town')?:($address?scalarNode($address,'town'):''),'province'=>scalarNode($n,'province')?:($address?scalarNode($address,'province'):''),'country'=>scalarNode($n,'country'),'beds'=>scalarNode($n,'beds'),'baths'=>scalarNode($n,'baths'),'built'=>$surface?(scalarNode($surface,'built')?:scalarNode($surface,'built_m2')):''],'source_data'=>$tree];
    if($mediaelx){$projection=mediaelxProjection($n);$fields['listing']=array_replace($fields['listing'],$projection['listing']);unset($projection['listing']);$fields+=$projection;}
    // Raw tree is retained privately. Supplier timestamps alone do not create a review difference.
    $basis=$fields;$basis['source_data']['children']=array_values(array_filter($tree['children'],fn($x)=>$x['name']!=='date'));
    $fields['comparison_hash_v1']=comparisonHash($fields);return ['external_id'=>$id,'reference'=>$ref?:null,'development_ref'=>$dev?:null,'price'=>$price,'currency'=>$currency?:null,'restricted'=>$restricted?1:0,'field_hash'=>hash('sha256',encode($basis)),'fields'=>$fields];
}
function readXmlNode(\XMLReader $r,int &$bytes,int &$nodes): array {
    if(++$nodes>30000||$r->depth>32)throw new Failure('XML_LIMIT','XML-element er for komplekst.',422);
    if($r->namespaceURI!==''||$r->prefix!=='')throw new Failure('XML_FORMAT','XML-navnerom støttes ikke i disse profilene.',422);
    $depth=$r->depth;$n=['name'=>$r->name,'attrs'=>[],'text'=>'','children'=>[]];$bytes+=strlen($r->name)+32;$empty=$r->isEmptyElement;
    if($r->moveToFirstAttribute()){do{if($r->namespaceURI!==''||$r->prefix!=='')throw new Failure('XML_FORMAT','XML-navnerom støttes ikke.',422);$bytes+=strlen($r->name)+strlen($r->value);$n['attrs'][$r->name]=$r->value;if($bytes>ITEM_MAX_BYTES||count($n['attrs'])>64)throw new Failure('XML_LIMIT','XML-attributter for store.',422);}while($r->moveToNextAttribute());$r->moveToElement();}
    if($empty)return $n;
    while($r->read()){
        switch($r->nodeType){case \XMLReader::ELEMENT:$n['children'][]=readXmlNode($r,$bytes,$nodes);break;
        case \XMLReader::END_ELEMENT:if($r->depth===$depth)return $n;break;
        case \XMLReader::TEXT:case \XMLReader::CDATA:case \XMLReader::SIGNIFICANT_WHITESPACE:case \XMLReader::WHITESPACE:$bytes+=strlen($r->value);if($bytes>ITEM_MAX_BYTES)throw new Failure('XML_LIMIT','Boligpost overstiger ressursgrensen.',422);$n['text'].=$r->value;break;
        case \XMLReader::DOC_TYPE:case \XMLReader::ENTITY_REF:throw new Failure('XML_DTD','DTD og eksterne entiteter er ikke tillatt.',422);}
        if($bytes>ITEM_MAX_BYTES)throw new Failure('XML_LIMIT','Boligpost overstiger ressursgrensen.',422);
    }throw new Failure('XML_INVALID','Ufullstendig XML-element.',422);
}
function parseFeed(string $path,string $profile,string $cat,callable $onItem): array {
    category($cat);if(!class_exists('XMLReader'))throw new Failure('XMLREADER_MISSING','XMLReader mangler.',503);
    if(!is_file($path)||is_link($path)||filesize($path)===0||filesize($path)>FEED_MAX_BYTES)throw new Failure('XML_SIZE','XML-filen er tom, mangler eller overskrider transportgrensen.',422);
    $previous=libxml_use_internal_errors(true);libxml_clear_errors();$r=new \XMLReader();$opened=false;$root=false;$closed=false;$format=null;$count=0;
    try{
        $opened=$r->open($path,null,LIBXML_NONET|LIBXML_COMPACT|(defined('LIBXML_NO_XXE')?LIBXML_NO_XXE:0));if(!$opened)throw new Failure('XML_INVALID','Kan ikke åpne XML.',422);
        foreach([\XMLReader::LOADDTD,\XMLReader::DEFAULTATTRS,\XMLReader::VALIDATE,\XMLReader::SUBST_ENTITIES]as $option)$r->setParserProperty($option,false);
        while($r->read()){
            if($r->nodeType===\XMLReader::DOC_TYPE||$r->nodeType===\XMLReader::ENTITY_REF)throw new Failure('XML_DTD','DTD og entiteter er ikke tillatt.',422);
            if($r->nodeType===\XMLReader::END_ELEMENT&&$r->depth===0){$closed=true;continue;}
            if($r->nodeType===\XMLReader::TEXT||$r->nodeType===\XMLReader::CDATA){if(trim($r->value)!=='')throw new Failure('XML_FORMAT','Uventet tekst utenfor boligpost.',422);continue;}
            if($r->nodeType!==\XMLReader::ELEMENT)continue;
            if(!$root){if($r->depth!==0||$r->name!=='root'||$r->namespaceURI!==''||$r->isEmptyElement)throw new Failure('XML_FORMAT','Forventet root-element.',422);$root=true;continue;}
            if($r->depth!==1||$r->namespaceURI!==''||$closed)throw new Failure('XML_FORMAT','Uventet XML-struktur.',422);
            $name=$r->name;$bytes=0;$nodes=0;$n=readXmlNode($r,$bytes,$nodes);
            if(in_array($name,['kyero','redsp','xml_mediaelx'],true)&&$format===null&&$count===0){$format=($name==='xml_mediaelx'?'mediaelx':$name).'-'.scalarNode($n,'feed_version',true);if(!profileAccepts($profile,$format)||($format==='mediaelx-1'&&$cat!=='Existing'))throw new Failure('XML_PROFILE','Leverandørformat stemmer ikke med valgt profil.',422);continue;}
            if($name!=='property'||$format===null)throw new Failure('XML_FORMAT','Ukjent element eller manglende feed-header.',422);
            $onItem(normalizeItem($n,$format,$cat));$count++;if(($count%100)===0&&libxml_get_last_error()!==false)throw new Failure('XML_INVALID','XML-validering feilet.',422);
        }
        if(libxml_get_last_error()!==false||!$root||!$closed||$format===null)throw new Failure('XML_INVALID','XML er ikke komplett eller gyldig.',422);
        if($count===0)throw new Failure('XML_EMPTY','Tom feed beholdes ikke som ny aktiv generasjon.',422);
        return ['format'=>$format,'item_count'=>$count,'coverage'=>'unknown']; // no supplier completeness contract yet
    }finally{if($opened)$r->close();libxml_clear_errors();libxml_use_internal_errors($previous);}
}
function profileAccepts(string $profile,string $format): bool {return match($profile){'redsp'=>in_array($format,['redsp-3','redsp-4','kyero-3'],true),'mediaelx'=>in_array($format,['kyero-3','mediaelx-1'],true),'habihub','kyero'=> $format==='kyero-3',default=>false};}
