<?php
declare(strict_types=1);
namespace Wset\Property;
require_once __DIR__.'/../designer/runtime/property-service/price-policy.php';
function check($v,string $msg):void {if(!$v)throw new \RuntimeException($msg);}
function node(string $n,string $v='',array $children=[]):array{return ['name'=>$n,'attrs'=>[],'text'=>$v,'children'=>$children];}
function picture(string $url,bool $plan=false):array{return node('image','',[node('url',$url),...($plan?[node('tags','',[node('tag','floorplan')])]:[])]);}
function fixture(string $beds,array $images):array{
 $tree=node('property','',[node('id','x'),node('ref','X'),node('new_build','1'),node('price_freq','sale'),node('price','100000'),node('currency','EUR'),node('restrictions','',array_map(fn($key)=>node($key,'0'),['mandatory_contract','website','national_portals','international_portals','social_networks','only_intl_clients'])),node('type','villa'),node('beds',$beds),node('images','',$images)]);
 $item=normalizeItem($tree,'redsp-4','New');$item['fields_json']=encode($item['fields']);return canonicalItem($item);
}
$a=picture('https://example.com/a.jpg');$b=picture('https://example.com/b.jpg',true);
$old=fixture('2',[$a]);$old['descriptions']=['no'=>'Behold'];$old['agent_ids']=['test-agent'];$old['media'][]=['type'=>'image','url'=>'https://example.com/manual.jpg'];
$fresh=fixture('3',[$a,$b]);$policy=['specifications'=>true,'media'=>true,'media_complete'=>false];
[$result,$count,$basis]=automaticMergeFields($old,$fresh,[],$policy,'New');
check($result['listing']['beds']==='3','spec update');check(count($result['media'])===3,'manual photo preserved');check($result['media'][1]['role']==='floorplan','floorplan classification');check($result['descriptions']===$old['descriptions']&&$result['agent_ids']===$old['agent_ids'],'manual content preserved');check($basis!==null,'partial source basis');
[$protected,$count]=automaticMergeFields($old,$fresh,['listing.beds'=>'2','media'=>$old['media']],$policy,'New');check($protected===$old,'manual overrides respected');
[$pending,$count]=automaticMergeFields($old,fixture('2',[$b]),[],$policy,'New');check(count($pending['media'])===3&&$count['media_removal_pending']===1,'unknown completeness prevents deletion');
[$complete,$count]=automaticMergeFields($old,fixture('2',[$b]),[],array_replace($policy,['media_complete'=>true]),'New');check(count($complete['media'])===2,'confirmed removal preserves manual');
[$empty,$count]=automaticMergeFields($old,fixture('2',[]),[],$policy,'New');check($empty===$old&&$count['unsafe_media']===1,'empty media does not delete');
echo "PASS: selective merge, protected fields, protected media, missing images, floorplan and confirmed removal\n";
