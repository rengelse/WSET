<?php
declare(strict_types=1);
namespace WSET;
/** Universal internal dispatcher. Not the public HTTP entry point in module 28.
 * Construct only from a trusted private project descriptor and server-owned inventory/registry.
 * No dependency on property repositories, website templates, HTTP or sessions.
 */
final class AssistantCore {
    public const IMPLEMENTED=['conversation'];
    private array $project;
    private array $capabilities;
    private ?IndustryAdapter $adapter=null;
    private array $domainCapabilities=[];
    private ?UniversalWebsiteKnowledge $website=null;
    public function __construct(array $project,array $adapters,array $publishedCapabilities,?array $knowledgeSnapshot=null){
        $this->project=UniversalAssistantContract::validate($project);
        $implemented=self::IMPLEMENTED;
        if($knowledgeSnapshot!==null){
            $this->website=new UniversalWebsiteKnowledge($knowledgeSnapshot,$this->project['projectId']);
            $websiteCaps=$this->website->capabilities($this->project['locales']);
            $implemented=array_merge($implemented,$websiteCaps);
        }
        $this->capabilities=UniversalAssistantContract::capabilities($this->project,$adapters,$implemented,$publishedCapabilities);
        if($this->project['enabled']){
            $this->adapter=$adapters[$this->project['adapter']];
            $this->domainCapabilities=array_values(array_intersect($this->capabilities,$this->adapter->capabilities()));
        }
    }
    public function capabilities():array {return $this->capabilities;}
    public function respond(string $message,string $siteLocale,?array $state=null):array {
        if(!in_array('conversation',$this->capabilities,true))throw new \RuntimeException('Conversation unavailable');
        if(!preg_match('//u',$message))throw new \InvalidArgumentException('Invalid message encoding');
        $state=AssistantContext::read($state,$this->project);
        $active=$this->project['locales'];
        $site=Locale::base($siteLocale);$site=$site==='nb'?'no':$site;
        // An unrecognized locale must use project default, not Locale's Norwegian fallback.
        if(!in_array($siteLocale,DialogueLanguage::CODES,true)&&!in_array($siteLocale,Locale::SUPPORTED,true)&&$siteLocale!=='nb')$site=$this->project['defaultLocale'];
        if(!in_array($site,$active,true))$site=$this->project['defaultLocale'];
        $turn=CoreConversation::prepare($message,$site,$state['core'],$active);
        $locale=$turn['locale'];$message=$turn['message'];$requested=$turn['requested'];
        $state['core']['turns']=min(1000,$state['core']['turns']+1);
        $origin='core';$capability='conversation';$presentation=[];
        if($message===''){$intent='empty';$answer=Locale::phrase($locale,'empty');}
        elseif($requested!==null){
            if(in_array($requested,$active,true)){$state['core']['dialogue_language']=$requested;unset($state['core']['website']);$intent='language';$answer=DialogueLanguage::confirm($requested);}
            else {$intent='clarify';$answer=CoreSocialDialogue::text($locale,'language_unavailable');}
        }elseif(CoreSocialDialogue::greeting($message)){$intent='welcome';$answer=CoreSocialDialogue::text($locale,$intent);}
        elseif(CoreSocialDialogue::thanks($message)){$intent='thanks';$answer=CoreSocialDialogue::text($locale,$intent);}
        else {
            // Explicit list requests take precedence over a generic landing page of the same name.
            $kind=BusinessDialogueLanguage::kind($message,$turn['code']);
            $common=in_array($kind,['service','person','faq','contact'],true)?$this->website?->contextual($message,$turn['code'],$this->capabilities,null):null;
            $common??=$this->website?->respond($message,$turn['code'],$this->capabilities);
            $common??=$this->website?->contextual($message,$turn['code'],$this->capabilities,$state['core']['website']??null);
            if($common!==null){$intent=$common['intent'];$answer=$common['answer'];$capability=$common['capability'];$presentation=$common;
                unset($state['core']['website']);
                if(count($common['knowledgeIds'])===1)$state['core']['website']=['id'=>$common['knowledgeIds'][0],'locale'=>$turn['code']];
                // A website turn supersedes the last domain selection for business follow-ups only.
                if($this->adapter instanceof WebsiteTurnAwareAdapter)$state['domain']=AssistantContext::domain($this->adapter->afterWebsiteTurn($state['domain']));
            }
            else {
                unset($state['core']['website']);
                $result=$this->domainCapabilities?$this->adapter->respond($message,$turn['code'],$state['domain'],$this->domainCapabilities):null;
                if($result===null){$intent='clarify';$answer=CoreSocialDialogue::text($locale,$intent);}
                else {
                    $result=CoreTurnEnvelope::adapterResult($result,$this->domainCapabilities,$this->domainCapabilities,$this->adapter instanceof CatalogueEvidenceSource?$this->adapter:null,$turn['code']);
                    $origin='adapter';$capability=$result['capability'];$intent=$result['intent'];$answer=$result['answer'];$state['domain']=$result['context'];$presentation=$result;
                }
            }
        }
        return CoreTurnEnvelope::make($answer,$intent,$turn['code'],$origin,$capability,$state,$presentation);
    }
}
