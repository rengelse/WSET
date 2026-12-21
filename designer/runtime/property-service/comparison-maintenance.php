<?php
declare(strict_types=1);
namespace Wset\Property;
require_once __DIR__.'/publication.php';
// Derive accepted comparison metadata from exact accepted raw source only.
// Audit is read-only. Apply changes metadata only; never approve or republish a listing.
function comparisonAccepted(\PDO $db,array $feed,array $row,array $decision): ?string {
    $raw=$decision['accepted_field_hash']??null;if(!is_string($raw)||!preg_match('/\A[a-f0-9]{64}\z/D',$raw))return null;
    if(($decision['mode']??'primary')==='primary'){
        $f=json_decode($row['published_fields'],true,128,JSON_THROW_ON_ERROR);$h=exactComparison($f,$feed['category'],$raw);if($h!==null)return $h;
    }
    $s=query($db,"SELECT i.fields_json FROM ps_feed_items i JOIN ps_feed_snapshots s ON s.snapshot_id=i.snapshot_id WHERE s.feed_id=? AND s.state='validated' AND i.external_id=? AND i.field_hash=? ORDER BY s.validated_at DESC LIMIT 1",[$feed['feed_id'],$row['external_id'],$raw])->fetchColumn();
    return $s===false?null:exactComparison(json_decode($s,true,128,JSON_THROW_ON_ERROR),$feed['category'],$raw);
}
function comparisonMaintenance(\PDO $db,bool $apply=false): array {
    $out=[];foreach(['New','Existing'] as $category){$out[$category]=transaction($db,function($db)use($category,$apply){
        if($apply)lockCategory($db,$category);
        $stats=['feeds_checked'=>0,'feeds_skipped'=>0,'active_items'=>0,'linked_items'=>0,'raw_equal'=>0,'format_or_order_only'=>0,'content_changed'=>0,'accepted_basis_unavailable'=>0,'unlinked'=>0,'restricted_or_returned'=>0,'metadata_updates'=>0];
        $feeds=query($db,"SELECT * FROM ps_feeds WHERE category=? AND active_snapshot_id IS NOT NULL AND archived_at IS NULL ORDER BY feed_id".($apply?' FOR UPDATE':''),[$category])->fetchAll(\PDO::FETCH_ASSOC);
        foreach($feeds as $feed){$snap=snapshotInfo($db,$feed);if(!snapshotUsable($feed,$snap)){$stats['feeds_skipped']++;continue;}$stats['feeds_checked']++;
            $after='';do{$rows=query($db,"SELECT i.external_id,i.field_hash,i.fields_json,i.restricted,l.decision_json,p.lifecycle,p.fields_json published_fields FROM ps_feed_items i LEFT JOIN ps_property_source_links l ON l.feed_id=? AND l.external_id=i.external_id LEFT JOIN ps_properties p ON p.property_id=l.property_id WHERE i.snapshot_id=? AND i.external_id>? ORDER BY i.external_id LIMIT 20",[$feed['feed_id'],$snap['snapshot_id'],$after])->fetchAll(\PDO::FETCH_ASSOC);
                foreach($rows as $row){$after=$row['external_id'];$stats['active_items']++;$new=json_decode($row['fields_json'],true,128,JSON_THROW_ON_ERROR);$hash=exactComparison($new,$category,$row['field_hash']);if($hash===null)throw new Failure('COMPARISON_BASIS','Aktivt kildegrunnlag samsvarer ikke med lagret hash.',409);
                    if($apply&&($new['comparison_hash_v1']??null)!==$hash){query($db,"UPDATE ps_feed_items SET fields_json=JSON_SET(fields_json,'$.comparison_hash_v1',?) WHERE snapshot_id=? AND external_id=? AND field_hash=?",[$hash,$snap['snapshot_id'],$after,$row['field_hash']]);$stats['metadata_updates']++;}
                    if($row['decision_json']===null){$stats['unlinked']++;continue;}$stats['linked_items']++;$decision=json_decode($row['decision_json'],true,32,JSON_THROW_ON_ERROR);$accepted=($decision['accepted_field_hash']??null)===$row['field_hash']?$hash:comparisonAccepted($db,$feed,$row,$decision);
                    if((int)$row['restricted']||$row['lifecycle']==='sold')$stats['restricted_or_returned']++;elseif(($decision['accepted_field_hash']??null)===$row['field_hash'])$stats['raw_equal']++;elseif($accepted===null)$stats['accepted_basis_unavailable']++;elseif(hash_equals($accepted,$hash))$stats['format_or_order_only']++;else $stats['content_changed']++;
                    if($apply&&($decision['accepted_comparison_hash_v1']??null)!==$accepted){if($accepted===null)unset($decision['accepted_comparison_hash_v1']);else $decision['accepted_comparison_hash_v1']=$accepted;query($db,'UPDATE ps_property_source_links SET decision_json=? WHERE feed_id=? AND external_id=?',[encode($decision),$feed['feed_id'],$after]);$stats['metadata_updates']++;}
                }
            }while(count($rows)===20);
        }
        if($apply&&$stats['metadata_updates'])bumpCategory($db,$category);return $stats;
    });}return $out;
}
