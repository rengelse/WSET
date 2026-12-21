<?php
declare(strict_types=1);
namespace WSET;
/** Only resolves records from the server-owned adapter inventory, not from turn payload data. */
final class UniversalCataloguePresentation {
    public static function resolve(array $result,array $caps,?CatalogueEvidenceSource $source,string $locale):array {
        $refs=$result['catalogueRefs']??[];$offers=$result['actions']??[];
        if(!is_array($refs)||!array_is_list($refs)||count($refs)>10||!is_array($offers)||!array_is_list($offers)||count($offers)>20)throw new \InvalidArgumentException('Invalid presentation list');
        if(($refs||$offers)&&$source===null)throw new \InvalidArgumentException('No catalogue evidence source');
        $items=[];$positions=[];
        foreach($refs as $ref){if(!is_array($ref)||!UniversalKnowledgeContract::id($ref['id']??null)||isset($items[$ref['id']]))throw new \InvalidArgumentException('Invalid catalogue reference');$id=$ref['id'];$pos=$ref['position']??null;if($pos!==null&&(!is_int($pos)||$pos<1||$pos>10000||isset($positions[$pos])))throw new \InvalidArgumentException('Invalid catalogue position');if($pos!==null)$positions[$pos]=true;
            $row=$source->catalogueRecord($id,$locale);if($row===null)throw new \InvalidArgumentException('Catalogue record not published');$row=UniversalCatalogueContract::validate($row,$id,$locale);
            if(!in_array('catalogue.map',$caps,true))$row['coordinates']=null;if(!in_array('catalogue.enquiry',$caps,true))$row['enquiryUrl']=null;
            $items[$id]=$row+['position'=>$pos];
        }
        $actions=[];foreach($offers as $offer){if(!is_array($offer))throw new \InvalidArgumentException('Invalid action');$a=UniversalActionContract::validate($offer,$caps,array_column($items,'id'));if($a['type']==='navigate')throw new \InvalidArgumentException('Catalogue cannot authorize page navigation');foreach($a['targetIds'] as $id){if($a['type']==='map'&&$items[$id]['coordinates']===null)throw new \InvalidArgumentException('Map evidence missing');if($a['type']==='enquiry'&&$items[$id]['enquiryUrl']===null)throw new \InvalidArgumentException('Enquiry route missing');}if(!in_array($a,$actions,true))$actions[]=$a;}
        $comparison=null;
        foreach($actions as $action)if($action['type']==='compare'){
            $keys=[];foreach($action['targetIds'] as $id)foreach($items[$id]['attributes'] as $a)if(!in_array($a['key'],$keys,true))$keys[]=$a['key'];
            $rows=[];foreach($keys as $key){$cells=[];foreach($action['targetIds'] as $id){$cell=null;foreach($items[$id]['attributes'] as $a)if($a['key']===$key){$cell=['value'=>$a['value'],'unit'=>$a['unit']];break;}$cells[]=$cell;}$rows[]=['key'=>$key,'cells'=>$cells];}
            $comparison=['targetIds'=>$action['targetIds'],'prices'=>array_map(static fn($id)=>$items[$id]['price'],$action['targetIds']),'rows'=>$rows];break;
        }
        return ['catalogueItems'=>array_values($items),'actions'=>$actions,'comparison'=>$comparison];
    }
}
