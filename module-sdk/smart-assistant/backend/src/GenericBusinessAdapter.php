<?php
declare(strict_types=1);
namespace WSET;
/** Business reference adapter: common website dialogue is owned by Core, optional catalogue here.
 * Only private, project-scoped, validated public inventory can be registered. */
final class GenericBusinessAdapter implements IndustryAdapter,CatalogueEvidenceSource,ProjectScopedAdapter,WebsiteTurnAwareAdapter {
    private array $rows=[];
    public function __construct(private string $projectId,?array $inventory=null){
        if(!UniversalAssistantContract::identifier($projectId))throw new \InvalidArgumentException('Invalid business project');
        if($inventory===null)return;
        if(($inventory['schema']??null)!=='wset-assistant-business-catalogue-v1'||($inventory['projectId']??null)!==$projectId||!is_array($inventory['records']??null)||!array_is_list($inventory['records'])||count($inventory['records'])>10000)throw new \InvalidArgumentException('Invalid business catalogue scope');
        foreach($inventory['records'] as $row){
            if(!is_array($row)||!is_string($row['id']??null)||!is_string($row['locale']??null))throw new \InvalidArgumentException('Invalid catalogue row');
            $item=UniversalCatalogueContract::validate($row,$row['id'],$row['locale']);
            if(isset($this->rows[$item['locale']][$item['id']]))throw new \InvalidArgumentException('Duplicate business item');
            $this->rows[$item['locale']][$item['id']]=$item;
        }
    }
    public function id():string{return 'generic-business';}
    public function projectId():string{return $this->projectId;}
    public function afterWebsiteTurn(array $context):array{return [];}
    public function capabilities():array{return $this->rows?['catalogue.search','catalogue.detail']:[];}
    public function catalogueRecord(string $id,string $locale):?array{return $this->rows[$locale][$id]??null;}
    public function respond(string $message,string $locale,array $context,array $capabilities):?array{
        $kind=BusinessDialogueLanguage::kind($message,$locale);$q=BusinessDialogueLanguage::normalize($message);$rows=$this->rows[$locale]??[];$matches=[];
        foreach($rows as $r){$title=BusinessDialogueLanguage::normalize($r['title']);if($title!==''&&str_contains(' '.$q.' ',' '.$title.' '))$matches[]=$r;}
        if(count($matches)>1)return null;
        $detail=in_array('catalogue.detail',$capabilities,true);$search=in_array('catalogue.search',$capabilities,true);
        if(!$matches&&in_array($kind,['detail','uncertain'],true)&&($context['locale']??null)===$locale&&is_string($context['itemId']??null)&&isset($rows[$context['itemId']]))$matches=[$rows[$context['itemId']]];
        if($matches&&$detail){$r=$matches[0];$answer=$r['title'].($r['subtitle']!==''?"\n".$r['subtitle']:'');if($r['price']!==null)$answer.="\n".$r['price']['amount'].' '.$r['price']['currency'];if($kind==='uncertain')$answer=BusinessDialogueLanguage::text($locale,10)."\n".$answer;
            return ['answer'=>$answer,'intent'=>'catalogue-detail','capability'=>'catalogue.detail','context'=>['itemId'=>$r['id'],'locale'=>$locale],'catalogueRefs'=>[['id'=>$r['id'],'position'=>1]],'actions'=>[['schema'=>UniversalActionContract::SCHEMA,'type'=>'preview','requiresConfirmation'=>true,'targetIds'=>[$r['id']]]]];
        }
        if($kind!=='product'||!$search)return null;
        $visible=array_slice(array_values($rows),0,10);$refs=[];$names=[];foreach($visible as $i=>$r){$refs[]=['id'=>$r['id'],'position'=>$i+1];$names[]=$r['title'];}
        return ['answer'=>$names?BusinessDialogueLanguage::text($locale,9)."\n".implode("\n",$names):BusinessDialogueLanguage::text($locale,11),'intent'=>'catalogue-search','capability'=>'catalogue.search','context'=>[],'catalogueRefs'=>$refs];
    }
}
