<?php
declare(strict_types=1);
// WP06 baseline only. No web access or production path. Inputs created by profile.py.
if(PHP_SAPI!=='cli'||count($argv)!==5)exit(2);
[$script,$fixture,$base,$mode,$count]=$argv;
if(!is_file($base.'/.wp06-test-only')||!in_array($mode,['changed','identical','metadata-only'],true))exit(2);
require $base.'/engine/cbpm-repository.php';
$count=(int)$count;$start=hrtime(true);$catalogueCalls=0;$writesActual=0;
$prior=$fixture.'/prior.xml';$incoming=$fixture.($mode==='changed'?'/next.xml':'/prior.xml');
$bytes=file_get_contents($incoming);if($bytes===false)throw new RuntimeException('fixture read');
$metadata=$mode==='identical'?"previous\n":"next\n";
$paths=['approved.xml','source.xml','provider.xml'];$writes=[];
foreach($paths as $p)$writes[$base.'/'.$p]=['bytes'=>$bytes,'perm'=>0600];
$writes[$base.'/state.json']=['bytes'=>$metadata,'perm'=>0600];
// Deliberately synthetic catalogue callback; excludes actual DOM/registry rebuild.
$catalogue=static function()use($count,&$catalogueCalls){$catalogueCalls++;$rows=[];for($i=0;$i<$count;$i++)$rows[]=['id'=>$i+1,'source_code'=>'new--benchmark','external_id'=>'p-'.$i,'price'=>250000,'currency'=>'EUR','description'=>str_repeat('sample text ',120).$i,'images'=>array_map(fn($j)=>'https://example.invalid/image/'.$i.'/'.$j.'.jpg',range(1,10))];return $rows;};
$writer=static function($path,$bytes,$perm)use(&$writesActual){$writesActual++;cbpmRepoAtomic($path,$bytes,$perm);};
cbpmRepoWriteTransaction($base,$writes,$writer,null,$catalogue);
$expected=hash_file('sha256',$incoming);foreach($paths as $p)if(hash_file('sha256',$base.'/'.$p)!==$expected)throw new RuntimeException('digest mismatch');
if(file_get_contents($base.'/state.json')!==$metadata||file_exists($base.'/.publication-recovery.json'))throw new RuntimeException('state mismatch');
$disk=0;foreach(new RecursiveIteratorIterator(new RecursiveDirectoryIterator($base.'/backups',FilesystemIterator::SKIP_DOTS)) as $f)if($f->isFile())$disk+=$f->getSize();
echo json_encode(['records'=>$count,'mode'=>$mode,'input_bytes'=>strlen($bytes),'php_peak_bytes'=>memory_get_peak_usage(true),'elapsed_internal_ms'=>round((hrtime(true)-$start)/1e6,2),'catalogue_calls'=>$catalogueCalls,'activated_writes'=>$writesActual,'journal_bytes'=>$disk,'integrity'=>'verified'],JSON_THROW_ON_ERROR).PHP_EOL;
