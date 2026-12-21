import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
// Separate consent cookie, signed by the private server key; no visitor ID.
export const conversionHost=String.raw`<?php
declare(strict_types=1);
require_once __DIR__.'/bootstrap.php';
function waConversionOrigin(array $cfg): bool {
 return in_array(strtolower((string)($_SERVER['HTTPS']??'')),['on','1'],true)&&($_SERVER['HTTP_ORIGIN']??'')===$cfg['origin']&&strtolower('https://'.($_SERVER['HTTP_HOST']??''))===strtolower($cfg['origin'])&&($_SERVER['HTTP_SEC_FETCH_SITE']??'same-origin')==='same-origin';
}
function waConversionToken(array $cfg,int $until): string {return $until.'.'.hash_hmac('sha256','wset-conversion-consent-v1:'.$cfg['siteId'].':'.$cfg['origin'].':'.$until,$cfg['readKeyHash']);}
function waConversionAllowed(array $cfg): bool {
 $cookie=$_COOKIE['__Host-wset-wa-conversion-proof']??'';$agent=(string)($_SERVER['HTTP_USER_AGENT']??'');
 return \Wset\Analytics\conversionEnabled($cfg)&&waConversionOrigin($cfg)&&$agent!==''&&!preg_match('/bot|crawler|spider|headless|preview|curl|wget|lighthouse/i',$agent)&&($_COOKIE['__Host-wset-wa-conversion']??'')==='yes'&&is_string($cookie)&&preg_match('/^([0-9]{1,12})\.[a-f0-9]{64}$/D',$cookie,$m)&&($until=(int)$m[1])>=time()&&$until<=time()+86400&&hash_equals(waConversionToken($cfg,$until),$cookie);
}
function waConversionSubmission(bool $property=false,?string $id=null): void {
 try {$cfg=\Wset\Analytics\loadConfig();if(!waConversionAllowed($cfg))return;$b=random_bytes(16);$b[6]=chr((ord($b[6])&15)|64);$b[8]=chr((ord($b[8])&63)|128);$h=bin2hex($b);$uuid=substr($h,0,8).'-'.substr($h,8,4).'-'.substr($h,12,4).'-'.substr($h,16,4).'-'.substr($h,20);
 $source=$property&&($cfg['realEstateEnabled']??false)===true?'real_estate':'website';$event=['id'=>$uuid,'page'=>'contact','source'=>$source];if($source==='real_estate'&&is_string($id)&&preg_match('/^[1-9][0-9]{0,15}$/D',$id))$event['property']=$id;
 \Wset\Analytics\recordContactSubmission($cfg,true,$event);
 }catch(Throwable $e){}
}
function waConversionAttributes(array $cfg,string $page,mixed $id): string {
 try{if(!is_string($id)&&!is_int($id))return '';$out='';foreach(['favorite_add','favorite_remove'] as $metric){$token=\Wset\Analytics\conversionContext($cfg,$page,$metric,['source'=>'real_estate','property'=>(string)$id]);if($token!==null)$out.=' data-wa-'.str_replace('_','-',$metric).'="'.htmlspecialchars($token,ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8').'"';}return $out;}catch(Throwable $e){return '';}
}
function waConversionAssistantActions(array &$response,array $items,string $capability,array $compared): void {
 try{$cfg=\Wset\Analytics\loadConfig();$page=(string)($_SERVER['HTTP_X_WSET_ANALYTICS_PAGE']??'');if(!waConversionAllowed($cfg)||($cfg['realEstateEnabled']??false)!==true||($cfg['assistantEnabled']??false)!==true||!in_array($page,$cfg['pages']??[],true)||!in_array($capability,['catalogue.recommend','catalogue.compare'],true))return;
 $records=[];foreach(array_slice($items,0,10) as $item){if(!is_array($item))continue;$id=$item['id']??null;$url=$item['url']??null;if((!is_string($id)&&!is_int($id))||!preg_match('/^[1-9][0-9]{0,15}$/D',(string)$id)||!is_string($url)||!preg_match('~^/[a-z]{2,3}(?:-[a-zA-Z0-9]{2,8})?/[a-zA-Z0-9_./?=&%-]*$~D',$url)||str_contains($url,'..'))continue;$records[(string)$id]=$url;}
 $actions=['recommendations'=>[],'comparisons'=>[]];if($capability==='catalogue.recommend'){foreach($records as $id=>$url){$token=\Wset\Analytics\conversionContext($cfg,$page,'recommendation_click',['source'=>'smart_assistant','property'=>(string)$id]);if($token!==null)$actions['recommendations'][]=['url'=>$url,'context'=>$token];}}
 else{$ids=[];foreach(array_slice($compared,0,10) as $id)if((is_string($id)||is_int($id))&&isset($records[(string)$id]))$ids[(string)$id]=true;if(count($ids)<2)return;foreach($ids as $id=>$_){$token=\Wset\Analytics\conversionContext($cfg,$page,'property_compare',['source'=>'real_estate','property'=>(string)$id]);if($token!==null)$actions['comparisons'][]=$token;}}
 if($actions['recommendations']||$actions['comparisons'])$response['wset_analytics_conversion']=$actions;
 }catch(Throwable $e){}
}
`;
export const conversionEndpoint=String.raw`<?php
declare(strict_types=1);
require_once dirname(__DIR__,3).'/app/analytics/host-conversion.php';
header('Cache-Control: no-store');header('Content-Type: application/json');header('X-Content-Type-Options: nosniff');
try{$cfg=\Wset\Analytics\loadConfig();if(!waConversionOrigin($cfg)||($_SERVER['REQUEST_METHOD']??'')!=='POST'||($_SERVER['HTTP_X_WSET_ANALYTICS_CONSENT']??'')!=='1'||strtolower(trim(explode(';',(string)($_SERVER['CONTENT_TYPE']??''),2)[0]))!=='application/json')throw new RuntimeException('request');
 $raw=file_get_contents('php://input',false,null,0,129);if($raw===false||strlen($raw)>128)throw new RuntimeException('request');$body=json_decode($raw,true,4,JSON_THROW_ON_ERROR);if(!is_array($body)||count($body)!==1||!is_bool($body['allow']??null))throw new RuntimeException('request');
 $allow=$body['allow']&&\Wset\Analytics\conversionEnabled($cfg)&&($_COOKIE['__Host-wset-wa-conversion']??'')==='yes';$until=time()+86400;setcookie('__Host-wset-wa-conversion-proof',$allow?waConversionToken($cfg,$until):'', ['expires'=>$allow?$until:1,'path'=>'/','secure'=>true,'httponly'=>true,'samesite'=>'Strict']);echo '{"ok":true}';
}catch(Throwable $e){http_response_code(403);echo '{"error":"consent_unavailable"}';}
`;
// contact endpoint: exact audited source only, after real SMTP success. No raw payload passed.
export function patchConversionContact(text,approved){if(!approved.includes(sha(text)))throw Error('Kontaktruntime er ikke godkjent for statistikk.');const guarded='    if (!$mail->send()) cbpm_reply(502);\n    cbpm_reply(200, true);';
 // MAL-12 SMTP v1.0.62+ has an explicit false-return guard. Preserve it exactly.
 if(sha(text)==='220c966cd1e3ab66c9d7a954a7a8cad302af8a4805c2a6fbd4c8a3894eccb601'){
  if(text.split(guarded).length!==2)throw Error('Ukjent kontaktintegrasjon.');
  return text.replace(guarded,String.raw`    if (!$mail->send()) cbpm_reply(502);
    try{$wa=dirname(__DIR__,2).'/app/analytics/host-conversion.php';if(is_file($wa)){require_once $wa;$waIds=$data['property_ids']??'';waConversionSubmission(is_string($waIds)&&$waIds!=='',is_string($waIds)&&!str_contains($waIds,',')?$waIds:null);}}catch(Throwable $waError){}
    cbpm_reply(200, true);`);
 }
 const needle='    $mail->send();\n    cbpm_reply(200, true);';if(text.split(needle).length!==2)throw Error('Ukjent kontaktintegrasjon.');return text.replace(needle,String.raw`    $waSent=$mail->send();
    try{if($waSent===true){$wa=dirname(__DIR__,2).'/app/analytics/host-conversion.php';if(is_file($wa)){require_once $wa;$waIds=$data['property_ids']??'';waConversionSubmission(is_string($waIds)&&$waIds!=='',is_string($waIds)&&!str_contains($waIds,',')?$waIds:null);}}}catch(Throwable $waError){}
    cbpm_reply(200, true);`);}
export function patchConversionSiteJS(text){const needle="credentials:'omit',cache:'no-store'";if(text.split(needle).length!==2)throw Error('Ukjent kontakttransport.');return text.replace(needle,"credentials:document.cookie.split(';').some(c=>c.trim()==='__Host-wset-wa-conversion=yes')?'same-origin':'omit',cache:'no-store'");}
export function patchConversionEstate(text){const needle="if (($waCfg['enabled']??false)===true && in_array($waPage,$waCfg['pages'],true)) {";if(text.split(needle).length!==2)throw Error('Ukjent eiendomsintegrasjon.');text=text.replace(needle,needle+String.raw`
                require_once dirname(__DIR__,3).'/app/analytics/host-conversion.php';
                $waMetaConversion='<meta name="wset-analytics-conversion" content="1">';`);
 text=text.replace("$waMeta.='<script defer", "$waMeta.=$waMetaConversion;\n                $waMeta.='<script defer");
 for(const row of ['$row','$record']){const attr=`data-cbpm-favourite="<?=cbpmEscape(${row}['id'])?>"`;if(text.split(attr).length!==2)throw Error('Ukjent favorittintegrasjon.');text=text.replace(attr,attr+`<?=isset($waCfg,$waPage)&&function_exists('waConversionAttributes')?waConversionAttributes($waCfg,$waPage,${row}['id']):''?>`);}
 return text;
}
export function patchConversionSearch(text){const needle='const set=new Set(saved());set.has(id)?set.delete(id):set.add(id);store([...set]);refreshFavouriteUI();';if(text.split(needle).length!==2)throw Error('Ukjent favorittfunksjon.');return text.replace(needle,`const set=new Set(saved()),was=set.has(id);was?set.delete(id):set.add(id);store([...set]);refreshFavouriteUI();if(saved().includes(id)!==was){const token=was?button.dataset.waFavoriteRemove:button.dataset.waFavoriteAdd;if(token)window.WsetAnalytics?.trackConversion(token);}`);}

// Only authoritative catalogue records already returned by Smart Assistant are signed.
export function patchConversionAssistant(text){
 const replace=(old,next)=>{if(text.split(old).length!==2)throw Error('Ukjent assistentintegrasjon for henvendelser.');text=text.replace(old,next);};
 replace('        $encoded=json_encode($response,',String.raw`        try{$waConversion=dirname(__DIR__).'/analytics/host-conversion.php';if(is_file($waConversion)){require_once $waConversion;waConversionAssistantActions($response,(array)($response['universal']['catalogueItems']??[]),($turn['context']['adapter']??null)==='real-estate'?(string)($turn['capability']??''):'', (array)($response['universal']['comparison']['targetIds']??[]));}}catch(Throwable $waError){}
        $encoded=json_encode($response,`);
 replace('    $waEncoded=json_encode($waResponse,',String.raw`    try{$waConversion=dirname(__DIR__).'/analytics/host-conversion.php';if(is_file($waConversion)){require_once $waConversion;$waIntent=(string)($result['intent']??'');$waCap=$waIntent==='compare'?'catalogue.compare':(($waIntent==='recommend'||($waIntent==='properties'&&!empty($result['personalized'])))?'catalogue.recommend':'');$waReturned=array_column($waResponse['properties']??[],'url');$waItems=array_values(array_filter((array)($result['items']??[]),static fn($r)=>is_array($r)&&is_string($r['url']??null)&&in_array($r['url'],$waReturned,true)));waConversionAssistantActions($waResponse,$waItems,$waCap,$waCap==='catalogue.compare'?array_column($waItems,'id'):[]);}}catch(Throwable $waError){}
    $waEncoded=json_encode($waResponse,`);
 return text;
}
export function patchConversionAssistantJS(text,approvedHash=null){
 if(sha(text)!==(approvedHash||'13f1cbd47b16fc416336e4eb71d517393b058d33d1c3d4a979d51e242b15afd5'))throw Error('Smart Assistant frontend er ikke godkjent for henvendelser.');
 const replace=(old,next)=>{if(text.split(old).length!==2)throw Error('Ukjent frontend for henvendelser.');text=text.replace(old,next);};
 replace("let csrf='',busy=false,resetting=false,resetFailed=false,controller=null,epoch=0;",String.raw`let csrf='',busy=false,resetting=false,resetFailed=false,controller=null,epoch=0;
 let waRecommendations=new Map();
 document.addEventListener('click',event=>{const link=event.target.closest?.('.wset-assistant-viewer:not(.wset-comparison-viewer) a[href]');if(!link)return;const token=waRecommendations.get(link.href);if(token)window.WsetAnalytics?.trackConversion(token);});`);
 replace("'X-WSET-Assistant-Universal':'1'","'X-WSET-Assistant-Universal':'1','X-WSET-Analytics-Page':document.querySelector('meta[name=\"wset-analytics-page\"]')?.content||''");
 replace('   ui.showResponse({','   const waBefore=new Set(document.querySelectorAll(\'.wset-assistant-property a[href]\'));\n   ui.showResponse({');
 replace("  resetting=true;resetFailed=false;epoch++;","  waRecommendations.clear();resetting=true;resetFailed=false;epoch++;");
 replace("   ui.setStatus('ready');",String.raw`   try{const actions=response.wset_analytics_conversion;waRecommendations=new Map();if(actions&&window.WsetAnalytics){const recommendations=new Map((Array.isArray(actions.recommendations)?actions.recommendations.slice(0,10):[]).filter(x=>x&&validPath(x.url)&&typeof x.context==='string').map(x=>[new URL(x.url,location.origin).href,x.context]));waRecommendations=recommendations;for(const link of document.querySelectorAll('.wset-assistant-property a[href]')){if(waBefore.has(link))continue;const token=recommendations.get(link.href);if(token)link.addEventListener('click',()=>window.WsetAnalytics?.trackConversion(token));}for(const token of Array.isArray(actions.comparisons)?actions.comparisons.slice(0,10):[])window.WsetAnalytics.trackConversion(token);}}catch{}
   ui.setStatus('ready');`);
 return text;
}
