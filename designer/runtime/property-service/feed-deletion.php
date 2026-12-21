<?php
declare(strict_types=1);
namespace Wset\Property;
require_once __DIR__.'/bulk-deletion.php';
require_once __DIR__.'/worker-lib.php';
function feedDeletionIds(\PDO $db,string $id): array {
    $rows=query($db,'SELECT DISTINCT CAST(p.property_id AS CHAR) id,p.category,CAST(p.revision AS CHAR) revision FROM ps_properties p JOIN ps_property_source_links s ON s.property_id=p.property_id WHERE s.feed_id=? ORDER BY p.property_id',[$id])->fetchAll(\PDO::FETCH_ASSOC);
    return $rows;
}
function feedDeletionBasis(\PDO $db,array $f): array {
    $rows=feedDeletionIds($db,$f['feed_id']);$revision=originalWorkspaceRevision($db);
    $shared=(int)query($db,'SELECT COUNT(DISTINCT s.property_id) FROM ps_property_source_links s JOIN ps_property_source_links o ON o.property_id=s.property_id AND o.feed_id<>s.feed_id WHERE s.feed_id=?',[$f['feed_id']])->fetchColumn();
    return ['feed_id'=>$f['feed_id'],'category'=>$f['category'],'name'=>supplierDisplayName($f['provider_profile'],$f['name']),'expected_revision'=>(string)$f['config_revision'],'count'=>count($rows),'shared'=>$shared,'basis'=>desktopFingerprint([$f['feed_id'],$f['config_revision'],$revision,$rows])];
}
function feedDeletionPreview(\PDO $db,array $get): array {
    $id=feedId($get['id']??null);return transaction($db,fn($db)=>feedDeletionBasis($db,readFeed($db,$id)));
}
function feedDeletionInput(array $b): array {
    onlyKeys($b,['operation_id','feed_id','category','expected_revision','basis','expected_count','mode','confirm']);
    $op=feedId($b['operation_id']??null);$id=feedId($b['feed_id']??null);$cat=category($b['category']??null);$rev=revisionInput($b['expected_revision']??null);$basis=$b['basis']??null;$count=$b['expected_count']??null;$mode=$b['mode']??null;
    if(!is_string($basis)||!preg_match('/\A[0-9a-f]{64}\z/D',$basis)||!is_int($count)||$count<0||!in_array($mode,['keep','delete'],true)||($b['confirm']??null)!==true)invalid('Bekreftet leverandørsletting kreves.');
    return compact('op','id','cat','rev','basis','count','mode');
}
function feedDelete(\PDO $db,array $c,array $b): array {
    $in=feedDeletionInput($b);$id=$in['id'];$cat=$in['cat'];
    // Exclude all worker activity (including scheduled pickup and snapshot cleanup).
    if((int)query($db,'SELECT GET_LOCK(?,0)',[workerLockName()])->fetchColumn()!==1)throw new Failure('WORKER_BUSY','Innhenting pågår. Prøv igjen når den er ferdig.',409,true);
    try{return executeOperation($db,$in['op'],'development-service','feed.delete',desktopFingerprint($in),function($db)use($in,$id,$cat,$c){
        lockCategory($db,'New');lockCategory($db,'Existing');$f=readFeed($db,$id,true);$p=feedDeletionBasis($db,$f);
        if($p['category']!==$cat||$p['expected_revision']!==$in['rev']||$p['count']!==$in['count']||!hash_equals($p['basis'],$in['basis']))throw new Failure('SELECTION_CHANGED','Leverandør eller tilknyttede boliger er endret. Bekreft på nytt.',409,true);
        if((int)query($db,"SELECT COUNT(*) FROM ps_jobs WHERE feed_id=? AND state='running'",[$id])->fetchColumn())throw new Failure('WORKER_BUSY','En innhentingsjobb er ikke avsluttet.',409,true);
        $ids=[];foreach(feedDeletionIds($db,$id) as $row)$ids[$row['id']]=$row['category'];
        if($in['mode']==='delete')deletionRemoveRows($db,$c,$ids);else{
            // Preserve the effective property contents and media, not an orphaned foreign key.
            query($db,'UPDATE ps_properties p JOIN (SELECT DISTINCT property_id FROM ps_property_source_links WHERE feed_id=?) s ON s.property_id=p.property_id SET p.revision=p.revision+1',[$id]);
            query($db,'DELETE FROM ps_property_source_links WHERE feed_id=?',[$id]);
        }
        // Feed configuration, decisions, snapshots and job history are permanently removed.
        query($db,'DELETE FROM ps_feed_price_policies WHERE feed_id=?',[$id]);
        query($db,'DELETE FROM ps_review_decisions WHERE feed_id=?',[$id]);
        query($db,'DELETE i FROM ps_feed_items i JOIN ps_feed_snapshots s ON s.snapshot_id=i.snapshot_id WHERE s.feed_id=?',[$id]);
        query($db,'DELETE FROM ps_feed_snapshots WHERE feed_id=?',[$id]);
        query($db,'DELETE FROM ps_jobs WHERE feed_id=?',[$id]);
        if(query($db,'DELETE FROM ps_feeds WHERE feed_id=?',[$id])->rowCount()!==1)throw new Failure('FEED_CONFLICT','Leverandør er endret.',409,true);
        bumpCategory($db,$cat);$deleted=$in['mode']==='delete'?count($ids):0;$counts=['New'=>0,'Existing'=>0];$counts[$cat]=$deleted;
        return ['feed_id'=>$id,'category'=>$cat,'deleted'=>true,'properties_deleted'=>$deleted,'properties_kept'=>count($ids)-$deleted,'counts'=>$counts,'revisions'=>originalWorkspaceRevision($db)];
    });}finally{query($db,'SELECT RELEASE_LOCK(?)',[workerLockName()]);}
}
