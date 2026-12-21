<?php
declare(strict_types=1);
namespace Wset\Analytics;
require_once __DIR__.'/store.php';

// Private server-only contract. Never call with the browser's raw request or conversation state.
function assistantTopic(string $intent,string $capability='',bool $realEstate=false): string {
    return match(true){
        !$realEstate&&in_array($capability,['catalogue.search','catalogue.detail','catalogue.compare','catalogue.recommend'],true)=>'catalogue',
        in_array($intent,['recommend','property_advisory'],true)||$capability==='catalogue.recommend'=>'recommendation',
        $intent==='compare'||$capability==='catalogue.compare'=>'comparison',
        $intent==='detail'||$capability==='catalogue.detail'=>'property_detail',
        $intent==='properties'||$capability==='catalogue.search'=>'property_search',
        $intent==='journey_contact'||in_array($capability,['catalogue.enquiry','website.contact'],true)||$intent==='website_contact'=>'contact',
        $capability==='catalogue.map'=>'map',
        in_array($intent,['services','service_detail','website_service'],true)||$capability==='website.services'=>'services',
        $intent==='staff'||$capability==='website.staff'=>'staff',
        in_array($intent,['advice'],true)=>'advice',
        in_array($intent,['clarify','website_clarify'],true)=>'clarification',
        str_starts_with($intent,'knowledge_')||in_array($intent,['published_knowledge','semantic_knowledge','pages','website-knowledge','website-list','website_unknown','website_scope'],true)||in_array($capability,['website.pages','website.faq'],true)=>'website_knowledge',
        default=>'other'
    };
}
function assistantEvent(array $cfg,bool $consent,array $turn): array {
    if(!$consent||($cfg['enabled']??false)!==true||($cfg['assistantEnabled']??false)!==true)return [];
    $allowed=['id','newConversation','topic','outcome','language','durationMs','propertyIds','preferences','usage'];
    if(array_diff(array_keys($turn),$allowed)||!is_string($turn['id']??null)||!preg_match('/\A[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\z/D',$turn['id'])||!is_bool($turn['newConversation']??null)||!in_array($turn['topic']??null,['recommendation','comparison','property_detail','property_search','contact','map','services','staff','advice','clarification','website_knowledge','catalogue','other'],true)||!in_array($turn['outcome']??null,['answered','clarification','knowledge_gap','error','unknown'],true)||!is_string($turn['language']??null)||!preg_match('/\A(?:[a-z]{2}|und)\z/D',$turn['language'])||!is_int($turn['durationMs']??null)||$turn['durationMs']<0||$turn['durationMs']>600000)reject(400,'invalid_assistant_turn');
    $rows=[['assistant_turn','total','all'],['assistant_turn','topic',$turn['topic']],['assistant_turn','outcome',$turn['outcome']],['assistant_turn','language',$turn['language']],['assistant_turn','latency',match(true){$turn['durationMs']<250=>'lt250',$turn['durationMs']<1000=>'250_999',$turn['durationMs']<3000=>'1000_2999',$turn['durationMs']<10000=>'3000_9999',default=>'gte10000'}]];
    if($turn['newConversation'])$rows[]=['assistant_conversation','total','all'];
    if($turn['outcome']==='knowledge_gap'){$rows[]=['assistant_gap','total','all'];$rows[]=['assistant_gap','topic',$turn['topic']];}
    $ids=$turn['propertyIds']??[];$prefs=$turn['preferences']??[];
    if(!is_array($ids)||!array_is_list($ids)||count($ids)>10||!is_array($prefs)||count($prefs)>9||($prefs!==[]&&array_is_list($prefs)))reject(400,'invalid_assistant_estate');
    if(($ids||$prefs)&&(($cfg['realEstateEnabled']??false)!==true||$turn['outcome']!=='answered'))reject(400,'invalid_assistant_estate');
    if($ids&&$turn['topic']!=='recommendation')reject(400,'invalid_assistant_estate');
    foreach($ids as $id)if(!is_string($id)||!preg_match('/\A[1-9]\d{0,15}\z/D',$id))reject(400,'invalid_assistant_estate');
    foreach(array_unique($ids) as $id){$rows[]=['assistant_recommendation','property',$id];}
    if($ids)$rows[]=['assistant_recommendation','total','all',count(array_unique($ids))];
    if($prefs){
        if(!in_array($turn['topic'],['property_search','recommendation'],true))reject(400,'invalid_assistant_estate');
        $enums=['min_price'=>['lt200k','200k_300k','300k_500k','500k_750k','750k_1m','gte1m'],'beds'=>['1','2','3','4','5plus'],'baths'=>['1','2','3','4','5plus'],'market'=>['new','resale','all'],'pool'=>['yes'],'parking'=>['yes'],'sea_view'=>['yes'],'garden'=>['yes']];$enums['max_price']=$enums['min_price'];
        foreach($prefs as $k=>$v){if(!is_string($v)||!in_array($v,$enums[$k]??[],true))reject(400,'invalid_assistant_estate');$rows[]=['assistant_preference',$k,$v];}
        $rows[]=['assistant_preference','total','all'];
    }
    if(array_key_exists('usage',$turn)){
        $u=$turn['usage'];if(!is_array($u)||!$u||array_is_list($u)||array_diff(array_keys($u),['inputTokens','outputTokens','costMicros','currency'])||array_key_exists('costMicros',$u)!==array_key_exists('currency',$u))reject(400,'invalid_assistant_usage');
        foreach(['inputTokens'=>'assistant_input_tokens','outputTokens'=>'assistant_output_tokens','costMicros'=>'assistant_cost_micros'] as $key=>$metric){
            if(!array_key_exists($key,$u))continue;
            if(!is_int($u[$key])||$u[$key]<0||$u[$key]>1000000000||($key==='costMicros'&&!in_array($u['currency'],['USD','EUR'],true)))reject(400,'invalid_assistant_usage');
            $value=$key==='costMicros'?$u['currency']:'all';$rows[]=[$metric,$key==='costMicros'?'currency':'total',$value,$u[$key]];
            $rows[]=['assistant_usage_samples','kind',$key==='costMicros'?'cost_'.$value:$key];
        }
    }
    return ['id'=>$turn['id'],'rows'=>$rows];
}
// Optional adapter entry: config/DB failure must never prevent an assistant answer.
// $consent must be server-verified current analytics consent, not an arbitrary request flag.
function recordAssistantTurn(array $cfg,bool $consent,array $turn,?string $directory=null): bool {
    try {$e=assistantEvent($cfg,$consent,$turn);return $e!==[]&&Store::connect($cfg,$directory)->record($e,utcNow());}
    catch(\Throwable $e){error_log('Website Analytics: assistant event unavailable ('.get_class($e).')');return false;}
}
