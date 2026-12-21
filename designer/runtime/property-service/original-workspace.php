<?php
declare(strict_types=1);
namespace Wset\Property;
require_once __DIR__.'/parity.php';
// Additive projection for the v1.0.286 workspace. Published records, not XML.
function originalWorkspaceInput(array $get): array {
    $scope=desktopEnum($get,'scope',['all','New','Existing'],'all');
    $view=desktopEnum($get,'development_view',['grouped','members','singles'],'grouped');
    $status=desktopEnum($get,'status',['','available','reserved','sold','hidden','draft']);
    $page=$get['page']??'1';if(!is_string($page)||!preg_match('/\A[1-9][0-9]{0,7}\z/D',$page))invalid('Ugyldig sidenummer.');
    $limit=pageLimit($get['limit']??'25');
    return ['scope'=>$scope,'view'=>$view,'status'=>$status,'page'=>(int)$page,'limit'=>$limit,'q'=>desktopText($get,'q'),'type'=>desktopText($get,'type'),'town'=>desktopText($get,'town'),'source'=>desktopSource($get)];
}
function originalWorkspaceFrom(array $f,bool $filtered=true): array {
    // A property has one project assignment. Multiple legacy assignments must be resolved explicitly.
    $from=" FROM ps_properties p LEFT JOIN ps_development_links d ON d.property_id=p.property_id AND p.category='New' LEFT JOIN ps_developments m ON m.development_key=d.development_key";
    $where=[$f['status']==='draft'?"p.lifecycle='draft'":"p.lifecycle NOT IN ('draft','archived')"];$args=[];
    if($f['scope']!=='all'){$where[]='p.category=?';$args[]=$f['scope'];}
    if($f['source']==='own')$where[]="p.origin='own'";
    elseif($f['source']!==''){$where[]='EXISTS (SELECT 1 FROM ps_property_source_links s WHERE s.property_id=p.property_id AND s.feed_id=?)';$args[]=$f['source'];}
    if($filtered){
        if($f['view']==='singles'&&$f['scope']==='New')$where[]='d.development_key IS NULL';
        if($f['view']==='members'&&$f['scope']==='New')$where[]='d.development_key IS NOT NULL';
        if($f['status']==='hidden')$where[]='p.visible=0';elseif(!in_array($f['status'],['','draft'],true)){$where[]='p.lifecycle=?';$args[]=$f['status'];}
        foreach(['type'=>'p.ps_search_type','town'=>'p.ps_search_town'] as $k=>$column)if($f[$k]!==''){$where[]="$column=?";$args[]=$f[$k];}
        if($f['q']!==''){$where[]="(LOWER(p.reference) LIKE LOWER(?) ESCAPE '!' OR LOWER(p.ps_search_town) LIKE LOWER(?) ESCAPE '!' OR LOWER(p.ps_search_type) LIKE LOWER(?) ESCAPE '!' OR LOWER(p.ps_search_province) LIKE LOWER(?) ESCAPE '!' OR LOWER(m.name) LIKE LOWER(?) ESCAPE '!' OR LOWER(d.development_key) LIKE LOWER(?) ESCAPE '!' OR EXISTS(SELECT 1 FROM ps_property_source_links s WHERE s.property_id=p.property_id AND LOWER(s.external_id) LIKE LOWER(?) ESCAPE '!'))";array_push($args,...array_fill(0,7,desktopLike($f['q'])));}
    }
    return [$from.' WHERE '.implode(' AND ',$where),$args];
}
function originalWorkspaceRevision(\PDO $db): array {return ['New'=>desktopRevision($db,'New'),'Existing'=>desktopRevision($db,'Existing')];}
function originalWorkspacePin(array $get,array $rev): void {if(isset($get['revision_new'])&&cursor($get['revision_new'])!==$rev['New']||isset($get['revision_existing'])&&cursor($get['revision_existing'])!==$rev['Existing'])throw new Failure('PAGE_STALE','Registeret er endret. Oppdater visningen.',409,true);}
function originalWorkspaceCards(\PDO $db,array $ids): array {
    if(!$ids)return [];
    if(count($ids)>200)invalid('For mange listeoppføringer.');
    $marks=implode(',',array_fill(0,count($ids),'?'));
    $sql="SELECT CAST(p.property_id AS CHAR) property_id,p.public_id,p.category,p.origin,p.lifecycle,p.visible,p.reference,p.price,p.currency,CAST(p.revision AS CHAR) revision,p.ps_search_type type,p.ps_search_town town,p.ps_search_province province,JSON_UNQUOTE(JSON_EXTRACT(p.fields_json,'$.title.no')) title_no,JSON_UNQUOTE(JSON_EXTRACT(p.fields_json,'$.title.en')) title_en,".listingExpr('p','beds').' beds,'.listingExpr('p','baths').' baths,'.listingExpr('p','built')." built,JSON_EXTRACT(p.fields_json,'$.badges') badges,JSON_UNQUOTE(JSON_EXTRACT(p.fields_json,'$.development_kind')) development_kind,JSON_UNQUOTE(JSON_EXTRACT(p.fields_json,'$.media[0].url')) thumbnail_url,JSON_UNQUOTE(JSON_EXTRACT(p.fields_json,'$.media[0].type')) thumbnail_type,d.development_key FROM ps_properties p LEFT JOIN ps_development_links d ON d.property_id=p.property_id AND p.category='New' WHERE p.property_id IN ($marks)";
    $by=[];foreach(query($db,$sql,$ids)->fetchAll(\PDO::FETCH_ASSOC) as $r){$r['badges']=$r['badges']===null?[]:json_decode($r['badges'],true,32,JSON_THROW_ON_ERROR);if($r['thumbnail_type']!=='image')$r['thumbnail_url']=null;unset($r['thumbnail_type']);$r['sources']=[];$by[$r['property_id']]=$r;}
    foreach(query($db,"SELECT CAST(s.property_id AS CHAR) property_id,s.feed_id,s.external_id,f.name,f.provider_profile FROM ps_property_source_links s JOIN ps_feeds f ON f.feed_id=s.feed_id WHERE s.property_id IN ($marks) ORDER BY s.feed_id,s.external_id",$ids)->fetchAll(\PDO::FETCH_ASSOC) as $s){$s['name']=supplierDisplayName($s['provider_profile'],$s['name']);unset($s['provider_profile']);$by[$s['property_id']]['sources'][]=$s;}
    return array_map(fn($id)=>$by[$id],$ids);
}
function originalWorkspaceGroupSummaries(\PDO $db,array $keys,string $source): array {
    if(!$keys)return [];
    $marks=implode(',',array_fill(0,count($keys),'?'));$f=['scope'=>'New','status'=>'','source'=>$source];[$from,$args]=originalWorkspaceFrom($f,false);
    $available="p.visible=1 AND p.lifecycle='available'";
    $sql="SELECT d.development_key,COUNT(*) property_count,SUM($available) available_count,SUM(JSON_UNQUOTE(JSON_EXTRACT(p.fields_json,'$.development_kind'))='unit') unit_count,SUM(JSON_UNQUOTE(JSON_EXTRACT(p.fields_json,'$.development_kind'))='variant') variant_count,SUM(($available) AND JSON_UNQUOTE(JSON_EXTRACT(p.fields_json,'$.development_kind'))='unit') available_unit_count,MIN(CASE WHEN $available AND p.price>0 THEN p.price END) min_price,MAX(CASE WHEN $available AND p.price>0 THEN p.price END) max_price,COUNT(DISTINCT CASE WHEN $available THEN p.currency END) currency_count,MIN(CASE WHEN $available THEN p.currency END) currency,MIN(CASE WHEN $available THEN CAST(NULLIF(".listingExpr('p','built').",'') AS DECIMAL(14,2)) END) min_area,MAX(CASE WHEN $available THEN CAST(NULLIF(".listingExpr('p','built').",'') AS DECIMAL(14,2)) END) max_area,MIN(CASE WHEN $available THEN CAST(NULLIF(".listingExpr('p','beds').",'') AS DECIMAL(14,2)) END) min_beds,MAX(CASE WHEN $available THEN CAST(NULLIF(".listingExpr('p','beds').",'') AS DECIMAL(14,2)) END) max_beds,GROUP_CONCAT(DISTINCT p.ps_search_town ORDER BY p.ps_search_town SEPARATOR ' / ') city,MIN(p.property_id) first_id".$from." AND d.development_key IN ($marks) GROUP BY d.development_key";
    $out=[];foreach(query($db,$sql,[...$args,...$keys])->fetchAll(\PDO::FETCH_ASSOC) as $r){if((int)$r['currency_count']!==1){$r['min_price']=$r['max_price']=$r['currency']=null;}$out[$r['development_key']]=$r;}
    foreach(query($db,"SELECT development_key,name,metadata_json,CAST(revision AS CHAR) revision FROM ps_developments WHERE development_key IN ($marks)",$keys)->fetchAll(\PDO::FETCH_ASSOC) as $m){if(!isset($out[$m['development_key']]))continue;$g=&$out[$m['development_key']];$g['name']=$m['name'];$g['metadata']=json_decode($m['metadata_json'],true,32,JSON_THROW_ON_ERROR);$g['revision']=$m['revision'];unset($g);}
    $first=array_map(fn($r)=>(string)$r['first_id'],array_values($out));$cards=originalWorkspaceCards($db,$first);$by=array_column($cards,null,'property_id');
    foreach($out as &$r){$r['first']=$by[(string)$r['first_id']];unset($r['first_id']);}unset($r);return $out;
}
function originalWorkspaceRegister(\PDO $db,array $get): array {
    $f=originalWorkspaceInput($get);
    return transaction($db,function($db)use($f,$get){
        $rev=originalWorkspaceRevision($db);originalWorkspacePin($get,$rev);
        if(query($db,"SELECT 1 FROM ps_development_links GROUP BY property_id HAVING COUNT(*)>1 LIMIT 1")->fetchColumn())throw new Failure('DEVELOPMENT_CONFLICT','En bolig har flere prosjektkoblinger. Krever avklaring.',409);
        $totals=['New'=>0,'Existing'=>0];$counts=['projects'=>0,'members'=>0,'singles'=>0,'existing'=>0];
        foreach(query($db,"SELECT p.category,COUNT(*) n,COUNT(d.development_key) members,COUNT(DISTINCT d.development_key) projects FROM ps_properties p LEFT JOIN ps_development_links d ON d.property_id=p.property_id AND p.category='New' WHERE p.lifecycle NOT IN ('draft','archived') GROUP BY p.category")->fetchAll(\PDO::FETCH_ASSOC) as $r){$totals[$r['category']]=(int)$r['n'];if($r['category']==='New'){$counts['members']=(int)$r['members'];$counts['projects']=(int)$r['projects'];$counts['singles']=(int)$r['n']-(int)$r['members'];}else $counts['existing']=(int)$r['n'];}
        [$from,$args]=originalWorkspaceFrom($f,false);
        $types=query($db,"SELECT DISTINCT p.ps_search_type v".$from." AND p.ps_search_type IS NOT NULL AND p.ps_search_type<>'' ORDER BY v",$args)->fetchAll(\PDO::FETCH_COLUMN);
        $towns=query($db,"SELECT DISTINCT p.ps_search_town v".$from." AND p.ps_search_town IS NOT NULL AND p.ps_search_town<>'' ORDER BY v",$args)->fetchAll(\PDO::FETCH_COLUMN);
        $sf=$f;$sf['source']='';[$sfFrom,$sfArgs]=originalWorkspaceFrom($sf,false);
        $sources=query($db,"SELECT DISTINCT s.feed_id AS `key`,f.name label,f.provider_profile FROM ps_property_source_links s JOIN ps_feeds f ON f.feed_id=s.feed_id WHERE s.property_id IN (SELECT p.property_id".$sfFrom.") ORDER BY f.name,s.feed_id",$sfArgs)->fetchAll(\PDO::FETCH_ASSOC);foreach($sources as &$source){$source['label']=supplierDisplayName($source['provider_profile'],$source['label']);unset($source['provider_profile']);}unset($source);
        [$match,$params]=originalWorkspaceFrom($f,true);
        $grouped=$f['view']==='grouped'&&$f['scope']!=='Existing'&&$f['status']!=='draft';
        $kind=$grouped?"CASE WHEN d.development_key IS NULL THEN 'property' ELSE 'development' END":"'property'";
        $identity=$grouped?"CASE WHEN d.development_key IS NULL THEN CAST(p.property_id AS CHAR) ELSE d.development_key END":"CAST(p.property_id AS CHAR)";
        $selection="SELECT $kind item_kind,$identity item_id,MIN(p.property_id) order_id".$match.' GROUP BY item_kind,item_id';
        $total=(int)query($db,'SELECT COUNT(*) FROM ('.$selection.') x',$params)->fetchColumn();
        $selectionCount=(int)query($db,'SELECT COUNT(DISTINCT p.property_id)'.$match,$params)->fetchColumn();
        $physicalCount=(int)query($db,'SELECT COUNT(*) FROM ps_properties')->fetchColumn();
        $pages=max(1,(int)ceil($total/$f['limit']));$page=min($f['page'],$pages);$offset=($page-1)*$f['limit'];
        $rows=query($db,'SELECT item_kind,item_id FROM ('.$selection.") x ORDER BY item_kind,order_id LIMIT ".$f['limit'].' OFFSET '.$offset,$params)->fetchAll(\PDO::FETCH_ASSOC);
        $ids=[];$keys=[];foreach($rows as $r){if($r['item_kind']==='property')$ids[]=$r['item_id'];else $keys[]=$r['item_id'];}
        $cards=array_column(originalWorkspaceCards($db,$ids),null,'property_id');$groups=originalWorkspaceGroupSummaries($db,$keys,$f['source']);$items=[];
        foreach($rows as $r)$items[]=['kind'=>$r['item_kind'],'data'=>$r['item_kind']==='property'?$cards[$r['item_id']]:$groups[$r['item_id']]];
        return ['revisions'=>$rev,'counts'=>$totals,'development_counts'=>$counts,'selection_count'=>$selectionCount,'physical_count'=>$physicalCount,'total'=>$total,'page'=>$page,'pages'=>$pages,'filters'=>['types'=>$types,'cities'=>$towns,'sources'=>$sources],'items'=>$items,'read_at'=>gmdate('c')];
    });
}
function originalWorkspaceMembers(\PDO $db,array $get): array {
    $f=originalWorkspaceInput($get+['scope'=>'New']);$group=inputText($get['development_key']??null,191,'prosjekt-ID');$f['scope']='New';$selectionFilter=$f;$f['status']='';
    return transaction($db,function($db)use($f,$get,$group,$selectionFilter){$rev=originalWorkspaceRevision($db);originalWorkspacePin($get,$rev);[$from,$args]=originalWorkspaceFrom($f,false);$from.=' AND d.development_key=?';$args[]=$group;
        $total=(int)query($db,'SELECT COUNT(*)'.$from,$args)->fetchColumn();$offset=($f['page']-1)*$f['limit'];$ids=query($db,'SELECT CAST(p.property_id AS CHAR)'.$from.' ORDER BY p.property_id LIMIT '.$f['limit'].' OFFSET '.$offset,$args)->fetchAll(\PDO::FETCH_COLUMN);
        $cards=originalWorkspaceCards($db,$ids);if($ids&&($get['selection_filters']??'')==='1'){[$match,$params]=originalWorkspaceFrom($selectionFilter,true);$marks=implode(',',array_fill(0,count($ids),'?'));$eligible=array_fill_keys(query($db,'SELECT DISTINCT CAST(p.property_id AS CHAR)'.$match.' AND p.property_id IN ('.$marks.')',[...$params,...$ids])->fetchAll(\PDO::FETCH_COLUMN),true);foreach($cards as &$card)$card['selection_eligible']=isset($eligible[$card['property_id']]);unset($card);}
        return ['revisions'=>$rev,'development_key'=>$group,'total'=>$total,'page'=>$f['page'],'items'=>$cards];
    });
}
function originalQueueInput(array $get): array {
    $f=originalWorkspaceInput($get+['scope'=>'New','status'=>'']);
    $f['scope']=category($get['category']??null);$f['queue_status']=desktopEnum($get,'queue_status',['','new','price','changed','restricted','duplicate','missing','returned','link','draft','rejected']);return $f;
}
function originalQueueFrom(array $feed,array $filter,bool $selected): array {
    $basis=queueBasis();$from=" FROM ($basis) q LEFT JOIN ps_feed_items i2 ON i2.snapshot_id=? AND i2.external_id=q.external_id LEFT JOIN ps_properties p2 ON p2.property_id=q.property_id WHERE q.kind<>'unchanged'";
    $args=[$feed['feed_id'],$feed['category'],$feed['snapshot_id'],'',$feed['snapshot_id'],$feed['feed_id'],'',$feed['snapshot_id']];
    $town='COALESCE('.listingExpr('i2','town').','.listingExpr('p2','town').')';$type='COALESCE('.listingExpr('i2','type').','.listingExpr('p2','type').')';
    if($selected){$s=$filter['queue_status'];$from.=$s==='rejected'?" AND q.review_decision='reject'":" AND (q.review_decision IS NULL OR q.review_decision<>'reject')";
        $from.=match($s){'new'=>" AND q.kind='new'",'price'=>" AND q.kind='price_changed'",'changed'=>" AND q.kind IN('changed','review_required')",'restricted'=>" AND q.kind='restricted'",'duplicate'=>" AND q.kind='possible_duplicate'",'missing'=>" AND q.kind='missing_unconfirmed'",'returned'=>" AND q.kind='returned'",'draft'=>" AND q.review_decision IN('draft','draft_changed')",'link'=>" AND 1=0",default=>''};
        if($filter['type']!==''){$from.=" AND $type=?";$args[]=$filter['type'];}
        if($filter['q']!==''){$from.=" AND (q.reference LIKE ? ESCAPE '!' OR q.external_id LIKE ? ESCAPE '!' OR $town LIKE ? ESCAPE '!' OR $type LIKE ? ESCAPE '!')";array_push($args,...array_fill(0,4,desktopLike($filter['q'])));}
    }
    return [$from,$args,$town,$type];
}
function queueThumbnail(?string $sourceFields,?string $published): ?string {
    if($sourceFields!==null){$f=json_decode($sourceFields,true,128,JSON_THROW_ON_ERROR);$media=sourceImageMedia(is_array($f['source_data']??null)?$f['source_data']:[]);return $media[0]['url']??null;}
    return $published;
}
function originalQueueBasisFeeds(array $feeds): array {
    return array_map(fn($f)=>array_intersect_key($f,array_flip(['feed_id','category','name','snapshot_id','coverage','actions_allowed'])),$feeds);
}
// Resolve latest review IDs from the same review table used by the command path.
function queueReviewPins(\PDO $db,array $rows): array {
    $groups=[];foreach($rows as $k=>$r)$groups[$r['feed_id']][$r['external_id']][]=$k;
    foreach($groups as $fid=>$items)foreach(array_chunk(array_keys($items),200) as $keys){
        $marks=implode(',',array_fill(0,count($keys),'?'));$ids=[];
        foreach(query($db,"SELECT external_id,CAST(MAX(decision_id) AS CHAR) id FROM ps_review_decisions WHERE feed_id=? AND external_id IN ($marks) GROUP BY external_id",[$fid,...$keys])->fetchAll(\PDO::FETCH_ASSOC) as $r)$ids[$r['external_id']]=cursor((string)$r['id']);
        foreach($keys as $ext)foreach($items[$ext] as $k)$rows[$k]['review_decision_id']=$ids[$ext]??'0';
    }
    return $rows;
}
function originalWorkspaceQueue(\PDO $db,array $get): array {
    $f=originalQueueInput($get);return transaction($db,function($db)use($f,$get){
        $cat=$f['scope'];$rev=desktopRevision($db,$cat);desktopPin($get,$rev);$feeds=desktopFeeds($db,$cat,null);$counts=array_fill_keys(['pending','new','price','changed','restricted','duplicate','missing','returned','link','draft','rejected'],0);$known=true;$hasSnapshot=false;$sources=[];$types=[];$available=[];$total=0;
        foreach($feeds as $feed){$sources[]=['code'=>$feed['feed_id'],'name'=>$feed['name']];if(!$feed['actions_allowed'])$known=false;if(!$feed['snapshot_id'])continue;$hasSnapshot=true;
            [$from,$args,$town,$type]=originalQueueFrom($feed,$f,false);
             $feedPending=0;$included=$f['source']===''||$f['source']===$feed['feed_id'];foreach(query($db,"SELECT q.kind,q.review_decision,$type AS facet_type,COUNT(*) n".$from.' GROUP BY q.kind,q.review_decision,facet_type',$args)->fetchAll(\PDO::FETCH_ASSOC) as $r){$n=(int)$r['n'];if($included&&$r['facet_type']!==null&&$r['facet_type']!=='')$types[$r['facet_type']]=true;if($r['review_decision']!=='reject')$feedPending+=$n;if($r['review_decision']==='reject'){$counts['rejected']+=$n;continue;}$counts['pending']+=$n;$key=match($r['kind']){'new'=>'new','price_changed'=>'price','changed','review_required'=>'changed','restricted'=>'restricted','possible_duplicate'=>'duplicate','missing_unconfirmed'=>'missing','returned'=>'returned',default=>null};if($key)$counts[$key]+=$n;if(in_array($r['review_decision'],['draft','draft_changed'],true))$counts['draft']+=$n;}
            if($f['source']!==''&&$f['source']!==$feed['feed_id'])continue;
            [$from,$args,$town,$type]=originalQueueFrom($feed,$f,true);$n=$f['queue_status']===''&&$f['type']===''&&$f['q']===''?$feedPending:(int)query($db,'SELECT COUNT(*)'.$from,$args)->fetchColumn();$total+=$n;$available[]=['feed'=>$feed,'from'=>$from,'args'=>$args,'town'=>$town,'type'=>$type,'n'=>$n];
        }
        // Pin all feeds, including rejected/unknown, and the register revision to prevent drift between pages.
        $basis=desktopFingerprint([$cat,$rev,originalQueueBasisFeeds($feeds),$f['source'],$f['type'],$f['q'],$f['queue_status']]);if(isset($get['basis'])&&!hash_equals($basis,desktopText($get,'basis',64)))throw new Failure('PAGE_STALE','Importkøen er endret.',409,true);
        $pages=max(1,(int)ceil($total/$f['limit']));$page=min($f['page'],$pages);$skip=($page-1)*$f['limit'];$items=[];
        foreach($available as $a){if($skip>=$a['n']){$skip-=$a['n'];continue;}$feed=$a['feed'];$town=$a['town'];$type=$a['type'];$sql="SELECT q.*,$town town,$type type,i2.fields_json source_fields_for_thumbnail,JSON_UNQUOTE(JSON_EXTRACT(p2.fields_json,'$.media[0].url')) published_thumbnail".$a['from'].' ORDER BY q.external_id COLLATE utf8mb4_bin LIMIT '.($f['limit']-count($items)).' OFFSET '.$skip;
            $db->setAttribute(mysqlBufferedQueryAttribute(),false);$stmt=null;try{$stmt=query($db,$sql,$a['args']);while($r=$stmt->fetch(\PDO::FETCH_ASSOC)){$r['thumbnail_url']=queueThumbnail($r['source_fields_for_thumbnail'],$r['published_thumbnail']);unset($r['source_fields_for_thumbnail'],$r['published_thumbnail']);$items[]=$r+['feed_id'=>$feed['feed_id'],'feed_name'=>$feed['name'],'snapshot_id'=>$feed['snapshot_id'],'coverage'=>$feed['coverage'],'actions_allowed'=>$feed['actions_allowed'],'last_success_at'=>$feed['last_success_at']];}}finally{if($stmt)$stmt->closeCursor();$db->setAttribute(mysqlBufferedQueryAttribute(),true);}$skip=0;if(count($items)===$f['limit'])break;}
        $typeList=array_keys($types);sort($typeList,SORT_STRING);return ['category'=>$cat,'revision'=>$rev,'basis'=>$basis,'counts_known'=>$known,'counts'=>$known?$counts:null,'last_validated_counts'=>$hasSnapshot?$counts:null,'total'=>$total,'page'=>$page,'pages'=>$pages,'filters'=>['sources'=>$sources,'types'=>$typeList],'feeds'=>$feeds,'items'=>queueReviewPins($db,$items)];
    });
}

// Cheap category-local status: no queue comparison or full XML payload.
function originalWorkspaceQueueStatus(\PDO $db,array $get): array {
    $cat=category($get['category']??null);return transaction($db,function($db)use($cat){$rev=desktopRevision($db,$cat);$feeds=desktopFeeds($db,$cat);foreach($feeds as &$f){$f['active_job']=query($db,"SELECT job_id,state FROM ps_jobs WHERE feed_id=? AND state IN('queued','running') ORDER BY created_at LIMIT 1",[$f['feed_id']])->fetch(\PDO::FETCH_ASSOC)?:null;}unset($f);return ['category'=>$cat,'revision'=>$rev,'feeds'=>$feeds];});
}
// One compact, pinned selection from the server, independent of the visible page.
function queueSelectionEligible(array $r): bool {
    if(empty($r['actions_allowed']))return false;
    if(($r['review_decision']??null)==='reject')return true;
    return !empty($r['field_hash'])&&in_array($r['kind'],['new','possible_duplicate','restricted','price_changed','changed','review_required','returned','missing_unconfirmed'],true);
}
function originalWorkspaceSelection(\PDO $db,array $get): array {
    $f=originalQueueInput($get);$pin=desktopText($get,'basis',64);if(!preg_match('/\A[0-9a-f]{64}\z/D',$pin))invalid('Køutvalg krever bekreftet datagrunnlag.');
    return transaction($db,function($db)use($f,$pin){
        $cat=$f['scope'];$rev=desktopRevision($db,$cat);$feeds=desktopFeeds($db,$cat,null);
        $basis=desktopFingerprint([$cat,$rev,originalQueueBasisFeeds($feeds),$f['source'],$f['type'],$f['q'],$f['queue_status']]);if(!hash_equals($basis,$pin))throw new Failure('PAGE_STALE','Importkøen er endret.',409,true);
        $total=0;$items=[];$bytes=0;
        foreach($feeds as $feed){if(!$feed['snapshot_id']||($f['source']!==''&&$f['source']!==$feed['feed_id']))continue;
            [$from,$args]=originalQueueFrom($feed,$f,true);
            $stmt=query($db,'SELECT q.*'.$from.' ORDER BY q.external_id COLLATE utf8mb4_bin',$args);
            while($row=$stmt->fetch(\PDO::FETCH_ASSOC)){$total++;$row+=['feed_id'=>$feed['feed_id'],'feed_name'=>$feed['name'],'snapshot_id'=>$feed['snapshot_id'],'actions_allowed'=>$feed['actions_allowed']];if(!queueSelectionEligible($row))continue;
                // Bounded response; never return a silently truncated selection.
                $bytes+=strlen(encode($row));if($bytes>12*1024*1024)throw new Failure('SELECTION_TOO_LARGE','Utvalget er for stort. Avgrens med leverandør eller filter.',413);
                $items[]=$row;
            }$stmt->closeCursor();
        }
        return ['category'=>$cat,'revision'=>$rev,'basis'=>$basis,'total'=>$total,'selectable_count'=>count($items),'items'=>queueReviewPins($db,$items)];
    });
}

function originalWorkspaceDetail(\PDO $db,array $get): array {
    $cat=category($get['category']??null);$fid=feedId($get['id']??null);$detail=desktopFeedDetail($db,$fid,$get);
    $detail['candidates']=[];$ref=$detail['item']['reference']??null;
    if(($detail['queue_row']['kind']??null)==='possible_duplicate'&&is_string($ref)&&$ref!==''){
        $ids=query($db,"SELECT CAST(property_id AS CHAR) FROM ps_properties WHERE category=? AND reference=? AND lifecycle<>'archived' ORDER BY property_id LIMIT 21",[$cat,$ref])->fetchAll(\PDO::FETCH_COLUMN);
        if(count($ids)>20)throw new Failure('DUPLICATE_AMBIGUOUS','For mange mulige duplikater. Avklar referansen.',409);
        $detail['candidates']=originalWorkspaceCards($db,$ids);
    }
    return $detail;
}
// Atomic editor command for the restored workspace. Existing R3 APIs remain unchanged.
function originalWorkspaceEdit(\PDO $db,array $b): array {
    onlyKeys($b,['operation_id','category','property_id','expected_revision','fields','marking','project']);
    $op=feedId($b['operation_id']??null);$cat=category($b['category']??null);$id=positiveId($b['property_id']??null);$rev=positiveId($b['expected_revision']??null);
    $patch=manualFields($b['fields']??[]);$mark=$b['marking']??null;$project=$b['project']??null;
    if($cat!=='New'&&(isset($patch['development_kind'])||array_key_exists('development_key',$patch)||$project!==null))invalid('Prosjekter gjelder kun New.');
    if($mark!==null){$mark=objectInput($mark);onlyKeys($mark,['status','visible']);if(!in_array($mark['status']??null,['available','reserved','sold','draft','archived'],true)||!is_bool($mark['visible']??null))invalid('Ugyldig salgsstatus eller synlighet.');}
    if($project!==null){$project=objectInput($project);onlyKeys($project,['mode','key','name']);if(!in_array($project['mode']??null,['assign','detach','reset','create'],true))invalid('Ugyldig prosjekthandling.');if($project['mode']==='assign')$project['key']=inputText($project['key']??null,191,'prosjekt-ID');if($project['mode']==='create'){$project['key']='manual:'.$op;$project['name']=longText($project['name']??null,200);if($project['name']==='')invalid('Prosjektnavn kreves.');}}
    if(!$patch&&$mark===null&&$project===null)invalid('Ingen endringer.');
    return executeOperation($db,$op,'development-service','workspace.edit',desktopFingerprint([$cat,$id,$rev,$patch,$mark,$project]),function($db)use($cat,$id,$rev,$patch,$mark,$project){
        lockCategory($db,$cat);$p=expectProperty($db,$id,$cat,$rev);if($p['lifecycle']==='archived')throw new Failure('STATUS_CONFLICT','Arkivert bolig kan ikke endres.',409);
        $f=json_decode($p['fields_json'],true,128,JSON_THROW_ON_ERROR);$status=$mark['status']??$p['lifecycle'];$visible=$mark['visible']??(bool)$p['visible'];
        if($status==='draft'&&($p['origin']!=='own'||$visible))invalid('Bare skjulte egne annonser kan være utkast.');
        if($status==='archived'&&$visible)invalid('Arkivert bolig kan ikke være synlig.');
        if($p['origin']==='supplier'&&(($p['lifecycle']==='sold'&&$status!=='sold'&&$status!=='archived')||(!(int)$p['visible']&&$visible)))throw new Failure('RESTORE_REQUIRED','Leverandørbolig krever bekreftet kildedata ved gjenaktivering.',409);
        if($project!==null){$mode=$project['mode'];if($mode==='assign'){$key=$project['key'];if(!query($db,'SELECT development_key FROM ps_developments WHERE development_key=? UNION SELECT development_key FROM ps_development_links WHERE development_key=? LIMIT 1',[$key,$key])->fetchColumn())throw new Failure('DEVELOPMENT_NOT_FOUND','Prosjektet finnes ikke.',404);$patch['development_key']=$key;}
            elseif($mode==='create'){$key=$project['key'];query($db,'INSERT INTO ps_developments(development_key,name,metadata_json) VALUES(?,?,?)',[$key,$project['name'],encode(['name'=>$project['name'],'description'=>'','reference'=>'','photos'=>[]])]);$patch['development_key']=$key;}
            elseif($mode==='detach')$patch['development_key']=null;
            else{if($p['origin']!=='supplier'||!isset($f['source_data'],$f['format']))throw new Failure('OVERRIDE_SOURCE','Leverandørgrunnlag mangler.',409);$basis=normalizeItem($f['source_data'],$f['format'],$cat);$patch['development_key']=$basis['development_ref']??null;query($db,"DELETE FROM ps_property_overrides WHERE property_id=? AND field_name='development_key'",[$id]);}
        }
        $f=overlay($f,$patch);if(isset($f['reference'])&&$f['reference']!==$p['reference']&&query($db,'SELECT property_id FROM ps_properties WHERE category=? AND reference=? AND property_id<>? LIMIT 1',[$cat,$f['reference'],$id])->fetchColumn())throw new Failure('POSSIBLE_DUPLICATE','Referansen finnes allerede.',409);
        $p=updateProperty($db,$p,$f,$status,$visible);if($p['origin']==='supplier'){if(($project['mode']??null)==='reset')unset($patch['development_key']);storeOverrides($db,$id,$patch,(string)$p['revision']);}return receipt($p)+['register_revision'=>bumpCategory($db,$cat)];
    });
}

// Read-only discovery of durable publication receipts. No XML, no new tables.
function originalWorkspacePlans(\PDO $db,array $c,array $get): array {
    $cat=category($get['category']??null);$limit=pageLimit($get['limit']??'10');if($limit>20)invalid('Maks 20 planer per oppslag.');
    $rows=query($db,"SELECT operation_id FROM ps_operations WHERE operation_type='desktop.plan' AND status='committed' AND JSON_UNQUOTE(JSON_EXTRACT(result_json,'$.category'))=? AND JSON_UNQUOTE(JSON_EXTRACT(result_json,'$.project_id'))=? ORDER BY committed_at DESC,operation_id DESC LIMIT ".$limit,[$cat,$c['project_id']])->fetchAll(\PDO::FETCH_COLUMN);
    $items=[];foreach($rows as $id)$items[]=desktopPlanStatus($db,$c,$id);return ['category'=>$cat,'items'=>$items];
}

// Own-ad editor: a saved draft is a hidden database record. Publication is explicit.
function originalOwnInput(array $b): array {
    onlyKeys($b,['operation_id','category','property_id','expected_revision','reference','fields','marking','publish','media','edit_published']);
    $op=feedId($b['operation_id']??null);$cat=category($b['category']??null);if($cat!=='Existing')invalid('Egne nye annonser gjelder Used.');
    $id=isset($b['property_id'])?positiveId($b['property_id']):null;$rev=$id===null?null:positiveId($b['expected_revision']??null);
    if($id===null&&isset($b['expected_revision']))invalid('Revisjon krever eksisterende annonse.');
    $ref=inputText($b['reference']??null,191,'referanse');if($id===null&&!preg_match('/\AWSET-[A-F0-9]{16}\z/D',$ref))invalid('Ugyldig egen referanse.');
    $fields=objectInput($b['fields']??[]);$hasAgent=array_key_exists('agent_id',$fields);$agent=$fields['agent_id']??null;unset($fields['agent_id']);
    if($hasAgent&&$agent!==null&&(!is_string($agent)||strlen($agent)>191||!preg_match('/\A[a-z][a-z0-9]*(?:-[a-z0-9]+)*\z/D',$agent)))invalid('Ugyldig megler-ID.');
    $patch=manualFields($fields);if($hasAgent){$patch['agent_id']=$agent;ksort($patch);}if(array_intersect(array_keys($patch),['reference','development_key','development_kind','media']))invalid('Referanse, prosjekt og medier håndteres separat.');
    $mark=objectInput($b['marking']??null);onlyKeys($mark,['status','visible']);if(!in_array($mark['status']??null,['available','reserved','sold'],true)||!is_bool($mark['visible']??null))invalid('Ugyldig salgsstatus.');
    if(!is_bool($b['publish']??null))invalid('Publiseringsvalg kreves.');if($id===null&&$b['publish'])invalid('Lagre utkast før publisering.');
    $edit=$b['edit_published']??false;if(!is_bool($edit)||($edit&&($id===null||$b['publish'])))invalid('Ugyldig valg for publisert annonse.');$media=null;if(array_key_exists('media',$b)){if(!is_array($b['media'])||!array_is_list($b['media'])||count($b['media'])>200)invalid('Ugyldig medieliste.');$media=[];$seen=[];foreach($b['media'] as $m){$m=objectInput($m);onlyKeys($m,['url','role']);$url=parityHttpsUrl($m['url']??null);if(isset($seen[$url])||!in_array($m['role']??null,['image','floorplan'],true))invalid('Ugyldig bilde eller medierolle.');$seen[$url]=true;$media[]=['url'=>$url,'role'=>$m['role']];}if($id===null&&$media)invalid('Lagre utkast før bilder lastes opp.');}
    return ['op'=>$op,'cat'=>$cat,'id'=>$id,'rev'=>$rev,'ref'=>$ref,'patch'=>$patch,'mark'=>$mark,'publish'=>$b['publish'],'media'=>$media,'edit_published'=>$edit];
}
function originalOwnPublishValidate(array $f): void {
    $l=$f['listing']??[];foreach(['type','town','province','country'] as $k)if(trim((string)($l[$k]??''))==='')invalid('Påkrevd boligfelt mangler: '.$k);
    if(!isset($f['price'],$f['currency'])||(float)$f['price']<=0||($l['price_freq']??null)!=='sale')invalid('Gyldig salgspris og valuta kreves.');
    if((trim((string)($l['latitude']??''))==='')!==(trim((string)($l['longitude']??''))===''))invalid('Begge koordinater må fylles ut.');
    $source=$f['desc_source']??'';if($source===''||trim((string)($f['descriptions'][$source]??''))==='')invalid('Beskrivelse på originalspråket kreves.');
    if(!array_filter($f['media']??[],fn($m)=>($m['type']??null)==='image'&&($m['role']??'image')==='image'))invalid('Minst ett boligfoto kreves.');
}
function originalOwnSave(\PDO $db,array $b): array {
    $in=originalOwnInput($b);return executeOperation($db,$in['op'],'development-service','workspace.own.save',desktopFingerprint($in),function($db)use($in){
        $cat=$in['cat'];$id=$in['id'];lockCategory($db,$cat);
        if($id===null){if(query($db,'SELECT property_id FROM ps_properties WHERE category=? AND reference=? LIMIT 1',[$cat,$in['ref']])->fetchColumn())throw new Failure('POSSIBLE_DUPLICATE','Egen referanse finnes allerede.',409);$f=overlay(['reference'=>$in['ref'],'listing'=>[],'descriptions'=>[],'title'=>[],'media'=>[]],$in['patch']);$f['draft_marking']=$in['mark'];$p=insertProperty($db,$cat,'own',$f,'draft',false);}
        else{$p=expectProperty($db,$id,$cat,$in['rev']);if($p['origin']!=='own'||($in['edit_published']?!in_array($p['lifecycle'],['available','reserved','sold'],true):$p['lifecycle']!=='draft')||$p['reference']!==$in['ref'])throw new Failure('DRAFT_CONFLICT','Annonsens eier, status eller referanse er endret.',409);$f=overlay(json_decode($p['fields_json'],true,128,JSON_THROW_ON_ERROR),$in['patch']);$f['draft_marking']=$in['mark'];if($in['media']!==null){$current=array_column($f['media']??[],null,'url');$next=[];foreach($in['media'] as $m){$old=$current[$m['url']]??null;if(!$old||($old['type']??null)!=='image')invalid('Bildet tilhører ikke dette utkastet.');$next[]=['type'=>'image','url'=>$m['url'],'role'=>$m['role']];}foreach($current as $m)if(($m['type']??null)!=='image')$next[]=$m;$f['media']=$next;}if($in['publish']||$in['edit_published']){originalOwnPublishValidate($f);unset($f['draft_marking']);}$live=$in['publish']||$in['edit_published'];$p=updateProperty($db,$p,$f,$live?$in['mark']['status']:'draft',$live&&$in['mark']['visible']);}
        return receipt($p)+['reference'=>$in['ref'],'register_revision'=>bumpCategory($db,$cat)];
    });
}
