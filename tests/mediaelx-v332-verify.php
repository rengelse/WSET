<?php
// Server preflight: no DB connection, no network, no publication.
// --trees is a local unit-test path for environments without XMLReader; deploy never uses it.
use Wset\Property as P;
require $argv[1].'/public-catalogue.php';
require_once $argv[1].'/worker-lib.php';
function check332(bool $v,string $label): void {if(!$v)throw new RuntimeException($label);echo 'PASS: '.$label.PHP_EOL;}
function reject332(callable $f,string $code):void {try{$f();throw new RuntimeException('Expected '.$code);}catch(P\Failure $e){check332($e->errorCode===$code,$code);}}
$items=[];$trees=null;
if(($argv[3]??'')==='--trees'){$trees=json_decode(file_get_contents($argv[2]),true,128,JSON_THROW_ON_ERROR);foreach($trees as $tree)$items[]=P\normalizeItem($tree,'mediaelx-1','Existing');}
else{$r=P\parseFeed($argv[2],'mediaelx','Existing',function($x)use(&$items){$items[]=$x;});check332($r===['format'=>'mediaelx-1','item_count'=>2,'coverage'=>'unknown'],'real XMLReader feed detection and count');reject332(fn()=>P\parseFeed($argv[2],'redsp','New',static function($x){}),'XML_PROFILE');reject332(fn()=>P\parseFeed($argv[2],'mediaelx','New',static function($x){}),'XML_PROFILE');}
check332(count($items)===2,'two properties');
foreach($items as $i=>$item){$raw=$item['fields']['source_data'];$fields=P\canonicalItem($item+['fields_json'=>P\encode($item['fields'])]);$id=['996629','996630'][$i];$ref=['IV-G4SGFRXB','IV-EM5GZCAV'][$i];$num=[57,31][$i];$price=['1500000.0000','398000.0000'][$i];
check332($item['external_id']===$id&&$item['reference']===$ref&&$item['price']===$price,'source identity and price '.$id);
check332($fields['listing']['type']===['House','Apartment'][$i]&&$fields['listing']['town']===['Santa Pola','Torrevieja'][$i],'normalized type and source town '.$id);
check332(count($fields['media'])===$num&&str_ends_with($fields['media'][0]['url'],'-1.jpg')&&str_ends_with($fields['media'][$num-1]['url'],'-'.$num.'.jpg'),'ordered image references '.$id);
check332(isset($fields['title']['es'],$fields['descriptions']['es'],$fields['feature_text']['es'])&&!isset($fields['title']['no']),'language preservation '.$id);
check332(count($raw['children'])===count(P\stableTree($raw)['children'])&&P\childNode($raw,'comision')!==null&&P\childNode($raw,'catrastal_reference')!==null&&P\childNode($raw,'url')!==null,'private raw fields retained '.$id);
$row=['property_id'=>(string)($i+1),'category'=>'Existing','lifecycle'=>'available','visible'=>1,'fields_json'=>P\encode($fields),'reference'=>$ref,'price'=>$price,'currency'=>'EUR'];
$pub=P\publicCatalogueProjectRow($row,['base_url'=>'https://example.org'],'es','no',true);
check332($pub!==null&&$pub['new_build']===0&&count($pub['images'])===$num&&$pub['description_locale']==='es'&&count($pub['features'])>0,'existing public catalogue contract '.$id);
check332($pub['has_pool']===($i===0?1:0)&&$pub['built_area']===[176.0,182.0][$i],'public area and pool '.$id);
foreach(['source_data','comision','catrastal_reference','community','price_old','external_id','url','date','year_build','orientation'] as $k)if(array_key_exists($k,$pub))throw new RuntimeException('Private field leaked: '.$k);check332(!str_contains(P\encode($pub),'web19.mediaelx.info'),'no supplier URL or private fields '.$id);
}
$tree=$items[0]['fields']['source_data'];reject332(fn()=>P\normalizeItem($tree,'mediaelx-1','New'),'XML_CATEGORY');
$withNew=$tree;$withNew['children'][]=['name'=>'new_build','text'=>'1','attrs'=>[],'children'=>[]];reject332(fn()=>P\normalizeItem($withNew,'mediaelx-1','Existing'),'XML_CATEGORY');
$kyero=$tree;$kyero['children']=array_values(array_filter($tree['children'],fn($x)=>!in_array($x['name'],['type','pool','parking','features'],true)));$kyero['children'][]=['name'=>'type','text'=>'House','attrs'=>[],'children'=>[]];$kyero['children'][]=['name'=>'new_build','text'=>'0','attrs'=>[],'children'=>[]];
check332(P\normalizeItem($kyero,'kyero-3','Existing')['external_id']==='996629','existing Kyero normalization');
check332(P\profileAccepts('mediaelx','kyero-3')&&!P\profileAccepts('redsp','mediaelx-1')&&!P\profileAccepts('habihub','mediaelx-1')&&P\profileAccepts('redsp','redsp-4')&&P\profileAccepts('habihub','kyero-3'),'provider isolation');
check332(P\feedTransportRetryable(6,0)&&P\feedTransportRetryable(7,0)&&P\feedTransportRetryable(0,503)&&!P\feedTransportRetryable(60,0)&&!P\feedTransportRetryable(0,404)&&!P\publicIp('127.0.0.1')&&!P\publicIp('10.0.0.1'),'bounded retry classification / network protection');
$f=['enabled'=>1,'archived_at'=>null,'config_revision'=>40];$j=['job_type'=>'feed.fetch','attempts'=>1,'config_revision'=>40];check332(P\recoverableFetch($f,$j)&&!P\recoverableFetch($f,array_replace($j,['attempts'=>3]))&&!P\recoverableFetch($f,array_replace($j,['config_revision'=>39]))&&!P\recoverableFetch($f,array_replace($j,['job_type'=>'feed.upload'])),'interrupted fetch recovery boundaries');
