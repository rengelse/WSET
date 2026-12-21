<?php
declare(strict_types=1);
// Real PHP journal + real public projection; XML parser boundary simulated explicitly.
$source=dirname(__DIR__);$account=sys_get_temp_dir().'/rc6b-'.bin2hex(random_bytes(8));$base=$account.'/storage/property';$app=$account.'/app/properties';$web=$account.'/www';$api=$web.'/api/property';
foreach([$base,$app,$api,$account.'/storage/imports/Property/New'] as $p)mkdir($p,0700,true);
foreach(['cbpm-sync-lib.php','cbpm-xml-folders.php'] as $f)copy($source.'/server/property/sync/'.$f,$app.'/'.$f);
copy($source.'/server/property/repository/cbpm-repository.php',$app.'/cbpm-repository.php');
foreach(['json-catalogue.php','property-developments.php'] as $f)copy($source.'/server/property/runtime/'.$f,$api.'/'.$f);
copy($source.'/server/property/runtime/property-localization.php',$app.'/property-localization.php');
// Do not mock transaction, metadata, public reader or lock. Replace ONLY XML input
// boundary because this test also runs without the PHP DOM/XMLReader extensions.
$folder=file_get_contents($app.'/cbpm-xml-folders.php');$start=strpos($folder,'function cbpmXmlReadSource(');if($start===false)throw new RuntimeException('XML boundary not found');
$tail=substr($folder,$start);$end=strpos($tail,"\nfunction ",1);if($end===false)$end=strlen($tail);
file_put_contents($app.'/cbpm-xml-folders.php',substr($folder,0,$start).'function cbpmXmlReadSource(array $source): array { return json_decode((string)file_get_contents($source["path"]),true,512,JSON_THROW_ON_ERROR); }' . substr($tail,$end));
require $app.'/cbpm-repository.php';require $api.'/json-catalogue.php';$_SERVER['DOCUMENT_ROOT']=$web;
function check(bool $ok,string $msg):void{if(!$ok)throw new RuntimeException($msg);echo "PASS: $msg\n";}
function reject(callable $fn,string $msg):void{try{$fn();}catch(Throwable){check(true,$msg);return;}throw new RuntimeException('Expected rejection: '.$msg);}
function clean(string $dir):void{foreach(scandir($dir) as $f){if($f==='.'||$f==='..')continue;$p=$dir.'/'.$f;if(is_dir($p)&&!is_link($p))clean($p);else unlink($p);}rmdir($dir);}
function row(string $id,int $price):array{return ['external_id'=>$id,'source_code'=>'new--test','reference'=>$id,'price'=>$price,'offer_type'=>'sale','images'=>[],'descriptions'=>[],'availability'=>'available','new_build'=>1];}
try{
 cbpmRepoBindWebRoot($base,$web);$ops=$base.'/operators.json';$xml=$account.'/storage/imports/Property/New/test.xml';$operator=['format'=>2,'nextId'=>1,'ids'=>[],'decisions'=>['new--test:b'=>['status'=>'archived']]];
 cbpmRepoAtomic($base.'/config.json',cbpmRepoEncode(['format'=>2,'sources'=>[],'policy'=>['pageEnabled'=>true]]));cbpmRepoAtomic($ops,cbpmRepoEncode($operator));cbpmRepoAtomic($xml,cbpmRepoEncode([row('a',100),row('b',200)]));
 $markFile=dirname($xml).'/wset-listing-status.json';
 $writeMarks=static fn($mark)=>cbpmRepoAtomic($markFile,cbpmRepoEncode(['version'=>1,'items'=>[$mark]]));
 $mark=['source'=>'new--test','id'=>'a','status'=>'sold','visible'=>true,'badges'=>['exclusive'],'autoReducedUntil'=>0];
 $writeMarks($mark);$marked=cbpmReadPublishedProperties();check(count($marked)===1&&$marked[0]['availability']==='sold','Sold property remains visible');check($marked[0]['wset_marking']['badges']===['exclusive','reduced'],'Existing badges and permanent automatic reduction retained');
 $html=cbpmWsetMarks($marked[0],'no');check(str_contains($html,'Solgt')&&str_contains($html,'Eksklusiv')&&str_contains($html,'Redusert pris'),'Norwegian marking rendered');
 $mark['autoReducedUntil']=time()-1;$writeMarks($mark);check(cbpmReadPublishedProperties()[0]['wset_marking']['badges']===['exclusive'],'Expired reduction omitted');
 $mark['visible']=false;$writeMarks($mark);check(cbpmReadPublishedProperties()===[],'Hidden property remains hidden');unlink($markFile);
 $prior=cbpmReadPublishedProperties();check(count($prior)===1&&$prior[0]['price']===100,'Actual catalogue excludes archived property before transaction');
 $next=$operator;$next['decisions']['new--test:c']=['status'=>'archived'];$writes=[$xml=>['bytes'=>cbpmRepoEncode([row('a',150),row('b',200),row('c',300)]),'perm'=>0640],$ops=>['bytes'=>cbpmRepoEncode($next),'perm'=>0600]];
 $reader=cbpmRepoCatalogueReader($base);check(is_callable($reader),'Existing public projection is reused by commit');
 cbpmRepoWithLock($base,fn()=>cbpmRepoWriteTransaction($base,$writes,function($path,$bytes,$perm)use($prior,$account){cbpmRepoAtomic($path,$bytes,$perm);check(cbpmReadPublishedProperties()===$prior,'Catalogue serves complete previous revision during partial activation');check(is_dir($account.'/.wset-transfer-publication-lock'),'Snapshot read never removes writer lock');},null,$reader));
 $after=cbpmReadPublishedProperties();check(count($after)===1&&$after[0]['price']===150,'New complete projection visible after commit; newly archived row remains hidden');
 // Recreate the exact read window after the journal commit and before marker cleanup.
 $dirs=glob($base.'/backups/transaction-*',GLOB_ONLYDIR);check(count($dirs)===1,'Single existing transaction journal');
 $dir=$dirs[0];$journalPath=$dir.'/manifest.json';$committed=cbpmRepoJson($journalPath);
 check($committed['state']==='committed'&&$committed['catalogueVersion']===2&&is_array($committed['nextCatalogue']),'Committed journal contains both full revisions');
 $markerPath=$base.'/.publication-recovery.json';$marker=['schema'=>1,'transaction'=>$committed['id'],'catalogueVersion'=>2,'previousCatalogue'=>$committed['previousCatalogue']];
 $lock=cbpmAcquireAccountPublicationLock($account,0);
 try{
  cbpmRepoAtomic($markerPath,cbpmRepoEncode($marker));
  check(cbpmReadPublishedProperties()===$after,'Atomic committed state selects next catalogue even before marker cleanup');
  $prepared=$committed;$prepared['state']='prepared';unset($prepared['nextCatalogue']);cbpmRepoAtomic($journalPath,cbpmRepoEncode($prepared));
  check(cbpmReadPublishedProperties()===$prior,'Prepared state selects complete previous catalogue');
  $prepared['state']='rolled-back';cbpmRepoAtomic($journalPath,cbpmRepoEncode($prepared));
  check(cbpmReadPublishedProperties()===$prior,'Verified rolled-back state selects previous catalogue during cleanup');
  $prepared['state']='recovery-required';cbpmRepoAtomic($journalPath,cbpmRepoEncode($prepared));reject(fn()=>cbpmReadPublishedProperties(),'Uncertain rollback never exposes a catalogue');
  $missing=$committed;unset($missing['nextCatalogue']);cbpmRepoAtomic($journalPath,cbpmRepoEncode($missing));reject(fn()=>cbpmReadPublishedProperties(),'Committed v2 journal without next projection fails closed');
  cbpmRepoAtomic($journalPath,cbpmRepoEncode($committed));$nextPath=$dir.'/next-catalogue.json';$next=file_get_contents($nextPath);cbpmRepoAtomic($nextPath,'[1]');reject(fn()=>cbpmReadPublishedProperties(),'Corrupt committed next projection fails closed');cbpmRepoAtomic($nextPath,$next);
  $marker['catalogueVersion']=1;cbpmRepoAtomic($markerPath,cbpmRepoEncode($marker));reject(fn()=>cbpmReadPublishedProperties(),'Marker and journal version mismatch fails closed');
 }finally{cbpmRepoAtomic($journalPath,cbpmRepoEncode($committed));unlink($markerPath);rmdir($lock);}
 check(cbpmReadPublishedProperties()===$after,'No permanent catalogue fallback after marker cleanup');
 $writes[$xml]['bytes']=cbpmRepoEncode([row('a',999),row('b',200),row('c',300)]);$writes[$ops]['bytes']=cbpmRepoEncode($operator);
 reject(fn()=>cbpmRepoWithLock($base,fn()=>cbpmRepoWriteTransaction($base,$writes,function($path,$bytes,$perm)use($after){cbpmRepoAtomic($path,$bytes,$perm);check(cbpmReadPublishedProperties()===$after,'Previous committed revision remains visible before injected error');throw new RuntimeException('injected write failure');},null,$reader)),'Failed write rejected');
 check(cbpmReadPublishedProperties()===$after,'Rollback restores exact preceding public revision');
 $writes[$ops]['bytes']='{broken';reject(fn()=>cbpmRepoWithLock($base,fn()=>cbpmRepoWriteTransaction($base,$writes,null,null,$reader)),'Invalid new public metadata stops commit');check(cbpmReadPublishedProperties()===$after,'Public projection verification rolls back corrupt metadata');
 $lock=cbpmAcquireAccountPublicationLock($account,0);reject(fn()=>cbpmReadPublishedProperties(),'Unrelated transfer without verified revision remains fail-closed');check(is_dir($lock),'Reader does not release unrelated lock');rmdir($lock);
 $original=file_get_contents($ops);file_put_contents($ops,'{broken');reject(fn()=>cbpmReadPublishedProperties(),'Old revision is never used as ordinary fallback for corrupted metadata');file_put_contents($ops,$original);
 $writes[$ops]['bytes']=cbpmRepoEncode($operator);$writes[$xml]['bytes']=cbpmRepoEncode([row('a',170),row('b',200),row('c',300)]);
 reject(fn()=>cbpmRepoWithLock($base,fn()=>cbpmRepoWriteTransaction($base,$writes,function($path,$bytes,$perm)use($base){$marker=json_decode(file_get_contents($base.'/.publication-recovery.json'),true);$snap=$base.'/backups/'.$marker['transaction'].'/previous-catalogue.json';file_put_contents($snap,'[1]');reject(fn()=>cbpmReadPublishedProperties(),'Corrupted snapshot is rejected');throw new RuntimeException('injected corrupt snapshot');},null,$reader)),'Corrupted snapshot test aborts transaction');
 check(cbpmReadPublishedProperties()===$after,'Corrupt snapshot never changes active catalogue');
 // Real concurrent PHP processes and the same file mutex, journal and catalogue.
 if(function_exists('pcntl_fork')){
  $writes[$xml]['bytes']=cbpmRepoEncode([row('a',180),row('b',200),row('c',300)]);
  $writes[$ops]['bytes']=cbpmRepoEncode($operator); // C becomes visible only on commit.
  $pid=pcntl_fork();if($pid<0)throw new RuntimeException('Could not fork transaction test');
  if($pid===0){try{cbpmRepoWithLock($base,fn()=>cbpmRepoWriteTransaction($base,$writes,static function($path,$bytes,$perm){cbpmRepoAtomic($path,$bytes,$perm);usleep(200000);},null,$reader));exit(0);}catch(Throwable $e){fwrite(STDERR,$e->getMessage()."\n");exit(1);}}
  $seenOld=false;$seenNew=false;$consistent=true;$status=0;$deadline=microtime(true)+5;
  try{
   do{clearstatcache(true,$markerPath);if(is_file($markerPath))break;usleep(10000);}while(microtime(true)<$deadline);
   if(!is_file($markerPath))throw new RuntimeException('Concurrent writer never activated marker');
   do{
    $rows=cbpmReadPublishedProperties();$prices=array_column($rows,'price');sort($prices);
    $seenOld=$seenOld||$prices===[150];$seenNew=$seenNew||$prices===[180,300];
    if($prices!==[150]&&$prices!==[180,300])$consistent=false;
    usleep(20000);$done=pcntl_waitpid($pid,$status,WNOHANG);
   }while($done===0&&microtime(true)<$deadline);
   if($done===0){pcntl_waitpid($pid,$status);$done=$pid;}
   check($done===$pid&&pcntl_wifexited($status)&&pcntl_wexitstatus($status)===0,'Concurrent writer completed in separate PHP process');
   $prices=array_column(cbpmReadPublishedProperties(),'price');sort($prices);$seenNew=$seenNew||$prices===[180,300];
   check($consistent&&$seenOld&&$seenNew,'Concurrent public reads saw only complete old or new projections');
  }finally{if(!isset($done)||$done===0)pcntl_waitpid($pid,$status);}
 }

}finally{clean($account);}
