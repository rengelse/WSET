<?php
declare(strict_types=1);
namespace WSET;
/** Private publication selection. Missing descriptor alone opts into legacy compatibility. */
final class UniversalRuntimeDispatcher {
    public const SCHEMA='wset-assistant-runtime-v1';
    public const FILE='universal-runtime.json';
    public const PUBLIC_SCHEMA='wset-assistant-public-turn-v1';
    private array $effective=[];
    private function __construct(private array $project,private array $published,private array $knowledge,private ?array $inventory,private array $fieldLabels){}
    public static function load(string $snapshot,array $statusLocales):?self {
        $file=$snapshot.'/'.self::FILE;
        // A broken symlink or an unreadable/invalid configured file must not activate legacy mode.
        if(!file_exists($file)&&!is_link($file))return null;
        try {
            if(is_link($file)||!is_file($file))throw new \RuntimeException('Invalid runtime file');
            $raw=file_get_contents($file,false,null,0,8388609);
            if($raw===false||strlen($raw)>8388608)throw new \RuntimeException('Runtime file unavailable');
            $data=json_decode($raw,true,64,JSON_THROW_ON_ERROR);
            if(!is_array($data)||($data['schema']??null)!==self::SCHEMA||!is_array($data['project']??null)||!is_array($data['knowledge']??null))throw new \InvalidArgumentException('Invalid runtime schema');
            $p=UniversalAssistantContract::validate($data['project']);
            if(!$p['enabled']||array_diff($p['locales'],$statusLocales)||!in_array($p['adapter'],['real-estate','generic-business'],true))throw new \InvalidArgumentException('Runtime unavailable');
            if(($p['adapter']==='real-estate')!==($p['industry']==='real-estate'))throw new \InvalidArgumentException('Industry/adapter mismatch');
            $pub=AssistantCapabilityRegistry::validate($data['publishedCapabilities']??null);
            $knowledge=UniversalKnowledgeContract::validate($data['knowledge'],$p['projectId']);
            $inventory=$data['catalogue']??null;
            if($inventory!==null&&(!is_array($inventory)||$p['adapter']!=='generic-business'))throw new \InvalidArgumentException('Invalid catalogue configuration');
            $labels=UniversalExportContract::fieldLabels($data['fieldLabels']??[],$p['locales']);
            return new self($p,$pub,$knowledge,$inventory,$labels);
        } catch(\Throwable $e){throw new \RuntimeException('Invalid private assistant runtime',0,$e);}
    }
    public function scope():string {
        // Invalidate existing conversation when adapter, project, or capability policy changes.
        return hash('sha256',json_encode([$this->project,$this->published],JSON_THROW_ON_ERROR));
    }
    public function locales():array{return $this->project['locales'];}
    public function respond(string $message,string $siteLocale,?array $context,string $snapshot,?string $webRoot,mixed $viewHint=null):array {
        $state=AssistantContext::read($context,$this->project);
        // The live source is localized at construction; use Core's resolved language.
        $lang=CoreConversation::prepare($message,$siteLocale,$state['core'],$this->locales())['code'];
        try {
            if($this->project['adapter']==='generic-business')$adapter=new GenericBusinessAdapter($this->project['projectId'],$this->inventory);
            else {
                $config=['mode'=>'snapshot','snapshot_dir'=>$snapshot];
                if($webRoot!==null&&is_file($webRoot.'/api/property/json-catalogue.php'))$config=['mode'=>'cbpm','web_root'=>$webRoot,'snapshot_dir'=>$snapshot];
                $adapter=new RealEstateAdapter($snapshot,SourceRegistry::load($snapshot,$config,$lang));
            }
            $core=new AssistantCore($this->project,[$adapter->id()=>$adapter],$this->published,$this->knowledge);
            $this->effective=$core->capabilities();
            if(!in_array('conversation',$this->effective,true))throw new \RuntimeException('Conversation disabled');
            // A view hint is not conversation state. Only the real-estate adapter may
            // resolve it against the current published inventory, with detail enabled.
            if($adapter instanceof RealEstateAdapter && in_array('catalogue.detail',$this->effective,true)){
                $domain=$adapter->withViewedProperty($state['domain'],$viewHint);
                if($domain!==$state['domain']){ $state['domain']=$domain; unset($state['core']['website']); }
            }
        }catch(\Throwable $e){throw new \RuntimeException('Assistant runtime unavailable',0,$e);}
        return $core->respond($message,$siteLocale,$state);
    }
    public function publicResponse(array $turn,string $conversation,bool $typed):array {
        // Never expose private Core/domain context or the publication descriptor.
        $navigation=in_array('navigation',$this->effective,true);
        $sources=[];$evidence=[];
        foreach(array_slice($turn['sources'],0,10) as $source){
            $row=['id'=>$source['id'],'kind'=>$source['kind'],'locale'=>$source['locale'],'title'=>$source['title']];
            if($navigation&&UniversalKnowledgeContract::path($source['url'])){$row['url']=$source['url'];$sources[]=['title'=>$row['title'],'url'=>$row['url']];}
            $evidence[]=$row;
        }
        $out=['schema'=>'wset-smart-assistant-v1','conversation_id'=>$conversation,'text'=>$turn['answer'],'properties'=>[],'sources'=>$sources];
        if($typed){
            // Only the selected dialogue locale is projected; no private metadata map is exposed.
            $labels=$this->fieldLabels[$turn['locale']]??[];
            foreach($turn['catalogueItems'] as &$item)foreach($item['attributes'] as &$attr)if(isset($labels[$attr['key']]))$attr['label']=$labels[$attr['key']];unset($item,$attr);
            foreach($turn['filters'] as &$filter)if(isset($labels[$filter['field']]))$filter['label']=$labels[$filter['field']];unset($filter);
            if(is_array($turn['comparison'])){foreach($turn['comparison']['rows'] as &$row)if(isset($labels[$row['key']]))$row['label']=$labels[$row['key']];unset($row);}
            $out['universal']=['schema'=>self::PUBLIC_SCHEMA,'capabilities'=>$this->effective,'adapter'=>$this->project['adapter'],'locale'=>$turn['locale'],'intent'=>$turn['intent'],'capability'=>$turn['capability'],'sources'=>$evidence,'catalogueItems'=>$turn['catalogueItems'],'actions'=>$turn['actions'],'filters'=>$turn['filters'],'comparison'=>$turn['comparison']];}
        return $out;
    }
}
