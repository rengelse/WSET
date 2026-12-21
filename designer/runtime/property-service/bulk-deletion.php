<?php
declare(strict_types=1);
namespace Wset\Property;
require_once __DIR__.'/original-workspace.php';
// No persistent deletion table or archive. Receipt and revision pin are existing primitives.
function deletionFilter(array $input): array {
    onlyKeys($input,['scope','development_view','status','q','source','type','town']);
    return originalWorkspaceInput($input+['page'=>'1','limit'=>'25']);
}
function deletionUnfiltered(array $f): bool {return $f['scope']==='all'&&$f['view']==='grouped'&&$f['status']===''&&$f['q']===''&&$f['source']===''&&$f['type']===''&&$f['town']==='';}
function deletionInput(array $b): array {
    onlyKeys($b,['operation_id','mode','filter','items','except','revision_new','revision_existing','expected_count','confirm','missing']);
    $mode=$b['mode']??null;if(!in_array($mode,['items','matching','entire'],true)||($b['confirm']??null)!==true)invalid('Bekreftet permanent sletting kreves.');
    $op=feedId($b['operation_id']??null);$count=$b['expected_count']??null;if(!is_int($count)||$count<1)invalid('Ugyldig antall valgte boliger.');
    $f=deletionFilter(objectInput($b['filter']??null));$items=$b['items']??[];$except=$b['except']??[];
    if(!is_array($items)||!array_is_list($items)||!is_array($except)||!array_is_list($except)||count($items)>10000||count($except)>10000)invalid('Ugyldig utvalg. Bruk Velg alle for store utvalg.');
    $selected=[];foreach($items as $i){$i=objectInput($i);onlyKeys($i,['property_id','category','expected_revision']);$id=positiveId($i['property_id']??null);if(isset($selected[$id]))invalid('Duplikat i utvalg.');$cat=category($i['category']??null);if($f['scope']!=='all'&&$cat!==$f['scope'])invalid('Utvalg utenfor kategori.');$selected[$id]=['category'=>$cat,'revision'=>positiveId($i['expected_revision']??null)];}
    $ex=[];foreach($except as $id){$id=positiveId($id);if(isset($ex[$id]))invalid('Duplikat i unntak.');$ex[$id]=true;}
    if($mode==='items'?(!$selected||$ex||count($selected)!==$count):($selected||($mode==='entire'&&(!deletionUnfiltered($f)||$ex))))invalid('Ugyldig sletteomfang.');
    // Global revision pins mandatory even for one row, to guard shared assets and all matching selection.
    $rev=['New'=>cursor($b['revision_new']??null),'Existing'=>cursor($b['revision_existing']??null)];
    $missing=$b['missing']??[];
    if(!is_array($missing)||!array_is_list($missing)||($missing&&($mode!=='items'||count($missing)!==$count)))invalid('Ugyldig fraværsutvalg.');
    $pins=[];foreach($missing as $m){$m=objectInput($m);onlyKeys($m,['property_id','feed_id','snapshot_id','external_id','field_hash','expected_review_id']);
        $id=positiveId($m['property_id']??null);if(!isset($selected[$id])||isset($pins[$id]))invalid('Ugyldig fraværsreferanse.');
        $pins[$id]=['property_id'=>$id,'feed_id'=>feedId($m['feed_id']??null),'snapshot_id'=>feedId($m['snapshot_id']??null),'external_id'=>inputText($m['external_id']??null,191,'bolig-ID'),'field_hash'=>hashInput($m['field_hash']??null),'expected_review_id'=>cursor($m['expected_review_id']??null),'expected_revision'=>$selected[$id]['revision']];
    }
    $out=compact('op','mode','count','f','selected','ex','rev');if($pins)$out['missing']=$pins;return $out;
}
function deletionRows(\PDO $db,array $in): array {
    if($in['mode']==='entire'){$sql=' FROM ps_properties p';$args=[];}else{[$sql,$args]=originalWorkspaceFrom($in['f'],true);}
    $result=[];$excluded=[];
    // For explicit items do not scan the entire catalogue; check actual scope and revision.
    if($in['mode']==='items'){
        foreach(array_chunk(array_keys($in['selected']),200) as $ids){$marks=implode(',',array_fill(0,count($ids),'?'));foreach(query($db,'SELECT DISTINCT CAST(p.property_id AS CHAR) id,p.category,CAST(p.revision AS CHAR) revision'.$sql.' AND p.property_id IN ('.$marks.')',[...$args,...$ids])->fetchAll(\PDO::FETCH_ASSOC) as $r){$expected=$in['selected'][$r['id']];if($expected['category']!==$r['category']||$expected['revision']!==$r['revision'])throw new Failure('SELECTION_CHANGED','Boligen er endret. Velg på nytt.',409,true);$result[$r['id']]=$r['category'];}}
    }else{
        $stmt=query($db,'SELECT DISTINCT CAST(p.property_id AS CHAR) id,p.category'.$sql,$args);while($r=$stmt->fetch(\PDO::FETCH_ASSOC)){if(isset($in['ex'][$r['id']])){$excluded[$r['id']]=true;continue;}$result[$r['id']]=$r['category'];}$stmt->closeCursor();
        if(count($excluded)!==count($in['ex']))throw new Failure('SELECTION_CHANGED','Unntak er ikke lenger i utvalget.',409,true);
    }
    if(count($result)!==$in['count'])throw new Failure('SELECTION_CHANGED','Antall valgte boliger er endret. Velg på nytt.',409,true);return $result;
}
function deletionAsset(\PDO $db,array $c,array $a,array $ids): void {
    $url=assetUrl($c,$a['category'],$a['asset_id']);
    // Preserve referenced bytes by transferring ownership, never by retaining a deleted property.
    $survivors=[];foreach(query($db,'SELECT DISTINCT CAST(p.property_id AS CHAR) id,p.category FROM ps_property_media m JOIN ps_properties p ON p.property_id=m.property_id WHERE BINARY m.file_ref=?',[$url])->fetchAll(\PDO::FETCH_ASSOC) as $r)if(!isset($ids[$r['id']]))$survivors[]=$r;
    $projects=query($db,"SELECT development_key FROM ps_developments WHERE JSON_CONTAINS(metadata_json,JSON_QUOTE(?),'$.photos') ORDER BY development_key",[$url])->fetchAll(\PDO::FETCH_COLUMN);
    if($survivors){foreach($survivors as $r)if($r['category']===$a['category']){query($db,'UPDATE ps_media_assets SET property_id=? WHERE asset_id=?',[$r['id'],$a['asset_id']]);return;}}
    if($projects&&$a['category']==='New'){
        query($db,'INSERT INTO ps_project_media_assets(asset_id,development_key,mime,sha256,byte_count,content,created_at) SELECT asset_id,?,mime,sha256,byte_count,content,created_at FROM ps_media_assets WHERE asset_id=?',[$projects[0],$a['asset_id']]);
    }elseif($survivors||$projects)throw new Failure('SHARED_MEDIA_CONFLICT','Delt mediefil har referanse utenfor kategorien. Slettingen er ikke utført.',409);
    query($db,'DELETE FROM ps_media_assets WHERE asset_id=?',[$a['asset_id']]);
}
function deletionRemoveRows(\PDO $db,array $c,array $ids): void {
        foreach(array_chunk(array_keys($ids),200) as $chunk){$marks=implode(',',array_fill(0,count($chunk),'?'));
            foreach(query($db,"SELECT asset_id,category FROM ps_media_assets WHERE property_id IN ($marks)",$chunk)->fetchAll(\PDO::FETCH_ASSOC) as $a)deletionAsset($db,$c,$a,$ids);
            // Remove only prior decisions belonging to deleted source links. Feed definitions and snapshots stay intact.
            query($db,"DELETE r FROM ps_review_decisions r JOIN ps_property_source_links s ON s.feed_id=r.feed_id AND s.external_id=r.external_id WHERE s.property_id IN ($marks)",$chunk);
            foreach(['ps_property_source_links','ps_property_overrides','ps_property_media','ps_development_links'] as $table)query($db,"DELETE FROM $table WHERE property_id IN ($marks)",$chunk);
            $n=query($db,"DELETE FROM ps_properties WHERE property_id IN ($marks)",$chunk)->rowCount();if($n!==count($chunk))throw new Failure('SELECTION_CHANGED','Antall slettede boliger avviker.',409,true);
        }
}
function permanentDeletion(\PDO $db,array $c,array $b): array {
    $in=deletionInput($b);
    return executeOperation($db,$in['op'],'development-service','property.permanent-delete',desktopFingerprint($in),function($db)use($c,$in){
        // Consistent lock order: both category revisions before reads/writes. No DDL or autocommit.
        lockCategory($db,'New');lockCategory($db,'Existing');if(originalWorkspaceRevision($db)!==$in['rev'])throw new Failure('PAGE_STALE','Registeret er endret. Velg på nytt.',409,true);
        foreach($in['missing']??[] as $pin){$feed=readFeed($db,$pin['feed_id'],true);if($feed['category']!==$in['selected'][$pin['property_id']]['category'])throw new Failure('CATEGORY_INVALID','Feil leverandørkategori.',409);currentSnapshot($db,$feed,$pin['snapshot_id']);missingTarget($db,$feed,$pin['snapshot_id'],$pin);}
        $ids=deletionRows($db,$in);$counts=['New'=>0,'Existing'=>0];foreach($ids as $cat)$counts[$cat]++;
        deletionRemoveRows($db,$c,$ids);
        foreach($counts as $cat=>$n)if($n)bumpCategory($db,$cat);
        return ['deleted'=>count($ids),'counts'=>$counts,'revisions'=>originalWorkspaceRevision($db)];
    });
}
