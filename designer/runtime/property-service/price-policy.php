<?php
declare(strict_types=1);
namespace Wset\Property;
require_once __DIR__.'/parity.php';
function pricePolicy(\PDO $db,string $fid): array {$f=readFeed($db,$fid);$p=query($db,'SELECT config_revision,enabled,revision,automation_json FROM ps_feed_price_policies WHERE feed_id=?',[$fid])->fetch(\PDO::FETCH_ASSOC);$a=json_decode($p['automation_json']??'{}',true,16,JSON_THROW_ON_ERROR);$valid=(bool)$p&&(string)$p['config_revision']===(string)$f['config_revision']&&(bool)$f['enabled']&&$f['archived_at']===null;return ['automation_supported'=>true,'badge_enabled'=>(bool)($a['badge_enabled']??false),'badge_days'=>(int)($a['badge_days']??30),'specifications'=>(bool)($a['specifications']??false),'media'=>(bool)($a['media']??false),'policy_current'=>$valid,'feed_id'=>$fid,'category'=>$f['category'],'feed_revision'=>(string)$f['config_revision'],'policy_revision'=>(string)($p['revision']??'0'),'enabled'=>(bool)($p['enabled']??false),'effective'=>(bool)($p['enabled']??false)&& (string)$p['config_revision']===(string)$f['config_revision']&&(bool)$f['enabled']&&$f['archived_at']===null];}
function pricePolicySave(\PDO $db,array $b): array {onlyKeys($b,['operation_id','feed_id','category','expected_feed_revision','expected_policy_revision','enabled','badge_enabled','badge_days','specifications','media']);$extra=[];foreach(['badge_enabled','specifications','media'] as $k)if(array_key_exists($k,$b)){if(!is_bool($b[$k]))invalid('Ugyldig automatikkvalg.');$extra[$k]=$b[$k];}if(array_key_exists('badge_days',$b)){if(!is_int($b['badge_days'])||!in_array($b['badge_days'],[7,14,30,60,90],true))invalid('Ugyldig visningsperiode.');$extra['badge_days']=$b['badge_days'];}$op=feedId($b['operation_id']??null);$fid=feedId($b['feed_id']??null);$cat=category($b['category']??null);$fr=positiveId($b['expected_feed_revision']??null);$pr=cursor((string)($b['expected_policy_revision']??''));$enabled=$b['enabled']??null;if(!is_bool($enabled))invalid('Aktiver prisautomatikk eksplisitt.');return executeOperation($db,$op,'development-service','price.policy',desktopFingerprint([$fid,$cat,$fr,$pr,$enabled,$extra]),function($db)use($fid,$cat,$fr,$pr,$enabled,$extra){lockCategory($db,$cat);$f=readFeed($db,$fid,true);if($f['category']!==$cat||(string)$f['config_revision']!==$fr)throw new Failure('FEED_CONFLICT','Leverandøren er endret.',409);if(($enabled||in_array(true,$extra,true))&&(!(bool)$f['enabled']||$f['archived_at']!==null))throw new Failure('FEED_UNAVAILABLE','Leverandøren er ikke aktiv.',409);$old=query($db,'SELECT revision FROM ps_feed_price_policies WHERE feed_id=? FOR UPDATE',[$fid])->fetchColumn();if((string)($old===false?'0':$old)!==$pr)throw new Failure('PRICE_POLICY_CONFLICT','Prisinnstillingen er endret.',409);$current=pricePolicy($db,$fid);$settings=array_replace(array_intersect_key($current,array_flip(['badge_enabled','badge_days','specifications','media'])),$extra);query($db,'INSERT INTO ps_feed_price_policies(feed_id,config_revision,enabled,automation_json) VALUES(?,?,?,?) ON DUPLICATE KEY UPDATE config_revision=VALUES(config_revision),enabled=VALUES(enabled),automation_json=VALUES(automation_json),revision=revision+1',[$fid,$fr,(int)$enabled,encode($settings)]);return pricePolicy($db,$fid);});}
// Only primary, sole-source, available visible sales. No alias, currency changes or protected prices.
function automaticPriceEligible(array $r): bool {return ($r['lifecycle']??null)==='available'&&(bool)($r['visible']??false)&&!(bool)($r['restricted']??true)&&($r['mode']??null)==='primary'&&(int)($r['link_count']??0)===1&&($r['old_currency']??null)!==null&&($r['currency']??null)===$r['old_currency']&&is_string($r['price']??null)&&preg_match('/\A[0-9]{1,15}\.0000\z/D',$r['price'])&&(float)$r['price']>0&&!(bool)($r['protected']??true);}
function runAutomaticPrices(\PDO $db,string $fid,string $snap): array {$f=readFeed($db,$fid);$cat=$f['category'];$policy=pricePolicy($db,$fid);if(!$policy['effective'])return ['status'=>'disabled','updated'=>0];$after='';$updated=0;$skipped=0;$batches=0;$failures=[];
 do{$id=uuid();$receipt=executeOperation($db,$id,'development-service','price.auto',desktopFingerprint([$fid,$snap,$after,$policy['policy_revision']]),function($db)use($fid,$snap,$cat,$after,$policy){lockCategory($db,$cat);$f=readFeed($db,$fid,true);$p=pricePolicy($db,$fid);if(!$p['effective']||$p['policy_revision']!==$policy['policy_revision'])throw new Failure('PRICE_POLICY_CONFLICT','Prisinnstillingen er endret.',409);currentSnapshot($db,$f,$snap);
 $rows=query($db,"SELECT p.price AS old_price,i.external_id,i.field_hash,JSON_UNQUOTE(JSON_EXTRACT(i.fields_json,'$.comparison_hash_v1')) AS comparison_hash,i.price,i.currency,i.restricted,CAST(p.property_id AS CHAR) AS property_id,CAST(p.revision AS CHAR) AS property_revision,p.lifecycle,p.visible,p.currency AS old_currency,JSON_UNQUOTE(JSON_EXTRACT(l.decision_json,'$.mode')) AS mode,(SELECT COUNT(*) FROM ps_property_source_links l2 WHERE l2.property_id=p.property_id) AS link_count,EXISTS(SELECT 1 FROM ps_property_overrides o WHERE o.property_id=p.property_id AND o.field_name IN('price','currency')) AS protected FROM ps_feed_items i JOIN ps_property_source_links l ON l.feed_id=? AND l.external_id=i.external_id JOIN ps_properties p ON p.property_id=l.property_id WHERE i.snapshot_id=? AND i.external_id>? AND NOT(p.price<=>i.price) ORDER BY i.external_id LIMIT 200",[$fid,$snap,$after])->fetchAll(\PDO::FETCH_ASSOC);
 $n=0;$skip=0;$errors=[];$changes=[];foreach($rows as $r){if(!automaticPriceEligible($r)){$skip++;continue;}$review=lastReview($db,$fid,$r['external_id'],$r['field_hash'],$r['comparison_hash']);if(in_array($review['decision_type']??null,['reject','draft','draft_changed','missing_returned','missing_dismissed'],true)){$skip++;continue;}$x=['external_id'=>$r['external_id'],'field_hash'=>$r['field_hash'],'action'=>'price','property_id'=>$r['property_id'],'expected_revision'=>$r['property_revision'],'expected_review_id'=>$review['decision_id']??'0','fields'=>[]];$db->exec('SAVEPOINT ps_auto');try{applyDecision($db,$f,$snap,$x);$changes[]=['property_id'=>$r['property_id'],'old_price'=>$r['old_price'],'new_price'=>$r['price'],'currency'=>$r['currency']];$n++;}catch(Failure $e){if($e->httpStatus>=500)throw $e;$db->exec('ROLLBACK TO SAVEPOINT ps_auto');$skip++;$errors[$e->errorCode]=($errors[$e->errorCode]??0)+1;}$db->exec('RELEASE SAVEPOINT ps_auto');}if($n)bumpCategory($db,$cat);return ['feed_id'=>$fid,'updated'=>$n,'skipped'=>$skip,'errors'=>$errors,'price_changes'=>$changes,'last'=>count($rows)?end($rows)['external_id']:$after,'more'=>count($rows)===200];})['result'];$updated+=$receipt['updated'];$skipped+=$receipt['skipped'];foreach($receipt['errors'] as $k=>$n)$failures[$k]=($failures[$k]??0)+$n;$after=$receipt['last'];$batches++;}while($receipt['more']);return ['status'=>'completed','updated'=>$updated,'skipped'=>$skipped,'batches'=>$batches,'errors'=>$failures];}

// The automatic marker is owned separately from manually selected badges.
function automaticPriceBadge(\PDO $db,string $cat,array $r,array $policy): void {
 $p=propertyRow($db,$r['property_id'],$cat,true);$f=json_decode($p['fields_json'],true,128,JSON_THROW_ON_ERROR);
 $protected=overrides($db,$r['property_id']);$auto=isset($f['automatic_reduced_until']);$badges=$f['badges']??[];
 $before=$f;
 if($auto&&((float)$r['price']>(float)$r['old_price']||array_key_exists('badges',$protected))){if(!array_key_exists('badges',$protected))$badges=array_values(array_diff($badges,['reduced']));unset($f['automatic_reduced_until']);}
 if($policy['badge_enabled']&&(float)$r['price']<(float)$r['old_price']&&!array_key_exists('badges',$protected)&&(!in_array('reduced',$badges,true)||isset($f['automatic_reduced_until']))){if(!in_array('reduced',$badges,true))$badges[]='reduced';$f['automatic_reduced_until']=gmdate('Y-m-d H:i:s',time()+86400*$policy['badge_days']);}
 if($badges!==($f['badges']??[]))$f['badges']=$badges;
 if($f!==$before)updateProperty($db,$p,$f,$p['lifecycle'],(bool)$p['visible']);
 // Store actual price delta in durable operation receipt (caller).
}
function expireAutomaticBadges(\PDO $db,?string $cat): int {
 $count=0;foreach($cat?[$cat]:['New','Existing'] as $category){do{$n=transaction($db,function($db)use($category){lockCategory($db,$category);$rows=query($db,"SELECT CAST(property_id AS CHAR) id FROM ps_properties WHERE category=? AND JSON_UNQUOTE(JSON_EXTRACT(fields_json,'$.automatic_reduced_until'))<=? LIMIT 200",[$category,gmdate('Y-m-d H:i:s')])->fetchAll(\PDO::FETCH_COLUMN);foreach($rows as $id){$p=propertyRow($db,$id,$category,true);$f=json_decode($p['fields_json'],true,128,JSON_THROW_ON_ERROR);if(!array_key_exists('badges',overrides($db,$id)))$f['badges']=array_values(array_diff($f['badges']??[],['reduced']));unset($f['automatic_reduced_until']);updateProperty($db,$p,$f,$p['lifecycle'],(bool)$p['visible']);}if($rows)bumpCategory($db,$category);return count($rows);});$count+=$n;}while($n===200);}return $count;
}

// Selectively accept source nodes, never accept unrelated changes. Missing or empty nodes
// are not evidence of a supplier deletion. Preserve all localized text and explicit overrides.
function automaticNodeMap(array $tree): array {
 $out=[];foreach($tree['children']??[] as $node){$k=$node['name'];if(array_key_exists($k,$out))$out[$k]=null;else $out[$k]=$node;}return $out;
}
function automaticValidImages(array $node): bool {
 if(empty($node['children']))return false;$seen=[];
 foreach($node['children'] as $image){if(($image['name']??null)!=='image')return false;$url=trim((string)(childNode($image,'url')['text']??''));$p=parse_url($url);if(!is_array($p)||($p['scheme']??'')!=='https'||empty($p['host'])||isset($p['user'])||isset($p['pass'])||isset($seen[$url]))return false;$seen[$url]=true;}return true;
}
function automaticMergeFields(array $old,array $fresh,array $protected,array $policy,string $cat): array {
 $counts=['specifications'=>0,'media'=>0,'protected'=>0,'unsafe_media'=>0,'media_removal_pending'=>0];$basis=$old['source_data']??null;$incoming=$fresh['source_data']??null;
 if(!is_array($basis)||!is_array($incoming)||($old['format']??null)!==($fresh['format']??null))return [$old,$counts,null];
 guardSourceDate($old,$fresh);$oldNodes=automaticNodeMap($basis);$newNodes=automaticNodeMap($incoming);$replace=[];
 // Each group has explicit ownership. Do not accept unrecognized fields in mixed containers.
 $groups=['type'=>['type'],'beds'=>['beds'],'baths'=>['baths'],'beds_single'=>['beds_single'],'beds_double'=>['beds_double'],'toilets_wc'=>['toilets'],'floor'=>['floor'],'number_of_floors'=>['number_of_floors'],'orientation'=>['orientation'],'key_ready'=>['key_ready'],'show_house'=>['show_house'],'off_plan'=>['off_plan'],'delivery_date'=>['delivery_date'],'year_build'=>['year_build'],'months_to_deliver'=>['months_to_deliver'],'surface_area'=>['built','plot','usable_area','terrace_area','solarium_area','garden_area','underground_area','distance_to_beach','distance_to_airport','distance_to_golf','distance_to_amenities'],'pools'=>['private_pool','communal_pool','@pool'],'pool'=>['@pool','private_pool','communal_pool'],'parking'=>['parking_spaces','garage_spaces'],'distances'=>['distance_to_beach','distance_to_airport','distance_to_golf','distance_to_amenities'],'features'=>['@structured_features','@features_text','@feature_text'],'views'=>['@views'],'category'=>['@categories']];
 if($policy['specifications'])foreach($groups as $node=>$keys){
  $n=$newNodes[$node]??null;$o=$oldNodes[$node]??null;if(!$n||$n===$o||(!$n['children']&&trim($n['text'])===''))continue;
  // Require every old child to remain explicit, do not silently clear omitted values.
  if($o&&$o['children']){$nn=automaticNodeMap($n);$complete=true;foreach($o['children'] as $child)if(!isset($nn[$child['name']])){$complete=false;break;}if(!$complete)continue;}
  if($node==='features'){// Free-text and localized descriptions retain their existing review workflow.
   if(array_filter($n['children'],fn($x)=>$x['name']==='feature')||array_filter($o['children']??[],fn($x)=>$x['name']==='feature'))continue;
  }
  $blocked=false;foreach($keys as $key){$field=str_starts_with($key,'@')?substr($key,1):'listing.'.$key;foreach($protected as $k=>$v)if($k===$field||str_starts_with($k,$field.'.')||$k==='listing'){$blocked=true;break 2;}}
  if($blocked){$counts['protected']++;continue;}
  $numeric=['beds','baths','beds_single','beds_double','toilets','floor','number_of_floors','built','plot','usable_area','terrace_area','solarium_area','garden_area','underground_area','parking_spaces','garage_spaces','distance_to_beach','distance_to_airport','distance_to_golf','distance_to_amenities'];
  foreach($keys as $key){$v=$fresh['listing'][$key]??null;if(in_array($key,$numeric,true)&&$v!==null&&$v!==''&&(!is_numeric($v)||!is_finite((float)$v)||($key!=='floor'&&(float)$v<0)))continue 2;}
  // Mixed nodes with unknown children must stay in manual review instead of accepting those changes.
  $allowed=['surface_area'=>['built','built_m2','plot','plot_m2','usable_living_area_m2','terrace_m2','solarium_area_m2','garden_m2','underground_m2','distance_to_beach_m','distance_airport_m','distance_golf_m','distance_amenities_m'],'pools'=>['pool','private_pool','communal_pool'],'parking'=>['number_of_parking_spaces','number_of_garage_spaces'],'distances'=>['distance_to_beach_m','distance_airport_m','distance_golf_m','distance_amenities_m']];
  if(isset($allowed[$node])&&array_diff(array_column($n['children'],'name'),$allowed[$node]))continue;

  // Project the supplier values using the same normalizer as publication.
  $changed=false;foreach($keys as $key){if(str_starts_with($key,'@')){$k=substr($key,1);if(array_key_exists($k,$fresh)&&($old[$k]??null)!==$fresh[$k]){$old[$k]=$fresh[$k];$changed=true;}}
   elseif(array_key_exists($key,$fresh['listing']??[])&&$fresh['listing'][$key]!==''&&($old['listing'][$key]??null)!==$fresh['listing'][$key]){$old['listing'][$key]=$fresh['listing'][$key];$changed=true;}}
  if($changed){$replace[$node]=$n;$counts['specifications']++;}
 }
 if($policy['media']&&($newNodes['images']??null)!==($oldNodes['images']??null)){
  $n=$newNodes['images']??null;$o=$oldNodes['images']??null;
  $priorMedia=sourceImageMedia($basis);$actual=$old['media']??[];$priorUrls=array_column($priorMedia,'url');$sourcePart=array_values(array_filter($actual,fn($m)=>in_array($m['url'],$priorUrls,true)));
  $extraPart=array_values(array_filter($actual,fn($m)=>!in_array($m['url'],$priorUrls,true)));
  $additive=$sourcePart===$priorMedia&&$extraPart&&count(array_filter($extraPart,fn($m)=>str_contains($m['url'],'/api/property-v2/index.php?')&&str_contains($m['url'],'route=media-content')))===count($extraPart);
  if(array_key_exists('media',$protected)&&!$additive)$counts['protected']++;
  elseif(!$n||!automaticValidImages($n))$counts['unsafe_media']++;
  else {
   $previous=array_column(sourceImageMedia($basis),'url');$current=$old['media']??[];$source=sourceImageMedia($incoming);$next=[];$seen=[];$removal=array_diff($previous,array_column($source,'url'));$defer=$removal&&empty($policy['media_complete']);if($defer)$counts['media_removal_pending']++;
   foreach($source as $m){$next[]=$m;$seen[$m['url']]=true;}
   foreach($current as $m)if(($defer||!in_array($m['url'],$previous,true))&&!isset($seen[$m['url']])){$next[]=$m;$seen[$m['url']]=true;}
   // Never silently accept an empty or over-limit gallery.
   if(count($next)>200||!$source)$counts['unsafe_media']++;
   elseif($next!==$current){$old['media']=$next;if(!$defer)$replace['images']=$n;$counts['media']++;}elseif(!$defer&&$next===$current){$replace['images']=$n;}
  }
 }
 if(!$replace)return [$old,$counts,null];
 $children=[];foreach($basis['children'] as $node){$k=$node['name'];$children[]=$replace[$k]??$node;unset($replace[$k]);}foreach($replace as $node)$children[]=$node;
 $basis['children']=$children;$basis=stableTree($basis);$normalized=normalizeItem($basis,$old['format'],$cat);$old['source_data']=$basis;$old['comparison_hash_v1']=$normalized['fields']['comparison_hash_v1'];
 return [$old,$counts,$normalized];
}
function runAutomaticContent(\PDO $db,string $fid,string $snap): array {
 $f=readFeed($db,$fid);$cat=$f['category'];$policy=pricePolicy($db,$fid);
 $total=['status'=>'disabled','specifications'=>0,'media'=>0,'protected'=>0,'unsafe_media'=>0,'media_removal_pending'=>0,'skipped'=>0];if(!$policy['policy_current']||!($policy['specifications']||$policy['media']))return $total;
 $total['status']='completed';$after='';
 do{$receipt=executeOperation($db,uuid(),'development-service','content.auto',desktopFingerprint([$fid,$snap,$after,$policy['policy_revision']]),function($db)use($fid,$snap,$cat,$after,$policy){
  lockCategory($db,$cat);$f=readFeed($db,$fid,true);$p=pricePolicy($db,$fid);if(!$p['policy_current']||$p['policy_revision']!==$policy['policy_revision'])throw new Failure('PRICE_POLICY_CONFLICT','Automatikkinnstillingen er endret.',409);$snapshot=currentSnapshot($db,$f,$snap);$p['media_complete']=$snapshot['coverage']==='complete';
  $rows=query($db,"SELECT i.external_id,i.field_hash,i.fields_json,i.development_ref,i.restricted,i.price,i.currency,CAST(p.property_id AS CHAR) property_id,p.lifecycle,p.visible,l.decision_json,(SELECT COUNT(*) FROM ps_property_source_links l2 WHERE l2.property_id=p.property_id) link_count FROM ps_feed_items i JOIN ps_property_source_links l ON l.feed_id=? AND l.external_id=i.external_id JOIN ps_properties p ON p.property_id=l.property_id WHERE i.snapshot_id=? AND i.external_id>? AND NOT(JSON_UNQUOTE(JSON_EXTRACT(l.decision_json,'$.accepted_field_hash'))<=>i.field_hash) ORDER BY i.external_id LIMIT 100",[$fid,$snap,$after])->fetchAll(\PDO::FETCH_ASSOC);
  $counts=['specifications'=>0,'media'=>0,'protected'=>0,'unsafe_media'=>0,'media_removal_pending'=>0,'skipped'=>0];$changed=false;
  foreach($rows as $i){$link=json_decode($i['decision_json']??'{}',true,32,JSON_THROW_ON_ERROR);if($i['lifecycle']!=='available'||!$i['visible']||$i['restricted']||($link['mode']??null)!=='primary'||(int)$i['link_count']!==1){$counts['skipped']++;continue;}
   $fresh=canonicalItem($i);$review=lastReview($db,$fid,$i['external_id'],$i['field_hash'],$fresh['comparison_hash_v1']??null);if(in_array($review['decision_type']??null,['reject','draft','draft_changed','missing_returned','missing_dismissed'],true)){$counts['skipped']++;continue;}
   $prop=propertyRow($db,$i['property_id'],$cat,true);$old=json_decode($prop['fields_json'],true,128,JSON_THROW_ON_ERROR);
   // Verify the accepted raw source before creating a new partial comparison basis.
   if(!is_string($link['accepted_field_hash']??null)||exactComparison($old,$cat,$link['accepted_field_hash'])===null){$counts['skipped']++;continue;}
   try{[$next,$c,$basis]=automaticMergeFields($old,$fresh,overrides($db,$i['property_id']),$p,$cat);}catch(Failure $e){if($e->httpStatus>=500)throw $e;$counts['skipped']++;continue;}
   foreach($c as $k=>$v)$counts[$k]+=$v;if(!$basis&&$next===$old)continue;
   $prop=updateProperty($db,$prop,$next,$prop['lifecycle'],(bool)$prop['visible']);if($c['media']&&array_key_exists('media',overrides($db,$i['property_id'])))storeOverrides($db,$i['property_id'],['media'=>$next['media']],(string)$prop['revision']);if($basis){$accepted=$i;$accepted['field_hash']=$basis['field_hash'];$accepted['comparison_override']=$basis['fields']['comparison_hash_v1'];acceptLink($db,$f,$accepted,$prop);}$changed=true;
  }if($changed)bumpCategory($db,$cat);return $counts+['last'=>$rows?end($rows)['external_id']:$after,'more'=>count($rows)===100];
 })['result'];foreach($total as $k=>$v)if($k!=='status')$total[$k]+=$receipt[$k];$after=$receipt['last'];}while($receipt['more']);return $total;
}
