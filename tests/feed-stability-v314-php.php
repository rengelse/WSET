<?php
// Run the real feed.save/worker fence against an in-memory PDO SQL test double.
// No actual database or network access; unexpected statements fail the test.
require __DIR__.'/../designer/runtime/property-service/worker-lib.php';
use Wset\Property as P;
function check(bool $ok,string $name):void {if(!$ok)throw new RuntimeException($name);echo "PASS: $name\n";}
final class TestStmt314 extends PDOStatement {
    private mixed $result=null;
    public function __construct(private TestDb314 $db,private string $sql){}
    public function execute(?array $params=null):bool {$this->result=$this->db->run($this->sql,$params??[]);return true;}
    public function fetch(int $mode=PDO::FETCH_DEFAULT,int $cursorOrientation=PDO::FETCH_ORI_NEXT,int $cursorOffset=0):mixed{return $this->result;}
    public function fetchAll(int $mode=PDO::FETCH_DEFAULT,mixed ...$args):array{return $this->result;}
    public function fetchColumn(int $column=0):mixed{return is_array($this->result)?array_values($this->result)[$column]:$this->result;}
}
final class TestDb314 extends PDO {
    public array $feed,$snapshot,$jobs,$others=[];public int $policy=3;public bool $tx=false;public array $sql=[];private array $backup=[];
    public function __construct(string $cat='New'){$this->feed=['feed_id'=>'11111111-1111-4111-8111-111111111111','name'=>'Supplier','category'=>$cat,'provider_profile'=>$cat==='New'?'redsp':'mediaelx','source_url'=>'https://example.com/a.xml','scope_key'=>'default','legacy_source_code'=>null,'enabled'=>1,'mode'=>'wset','interval_seconds'=>300,'config_revision'=>3,'active_snapshot_id'=>'s','archived_at'=>null,'last_attempt_at'=>'old','last_error_code'=>'FEED_DNS'];$this->snapshot=['snapshot_id'=>'s','config_revision'=>3,'scope_key'=>'default'];$this->jobs=['queued'=>['state'=>'queued','config_revision'=>3,'lease_token'=>'','lease_valid'=>0],'running'=>['state'=>'running','config_revision'=>3,'lease_token'=>'token','lease_valid'=>1],'old'=>['state'=>'completed','config_revision'=>2,'lease_token'=>'','lease_valid'=>0]];}
    public function prepare(string $query,array $options=[]):PDOStatement|false{return new TestStmt314($this,$query);}
    public function query(string $query,?int $fetchMode=null,mixed ...$fetchModeArgs):PDOStatement|false{$s=$this->prepare($query);$s->execute();return $s;}
    public function beginTransaction():bool{$this->backup=[$this->feed,$this->snapshot,$this->jobs,$this->policy];return $this->tx=true;}
    public function inTransaction():bool{return $this->tx;}
    public function commit():bool{$this->tx=false;return true;}
    public function rollBack():bool{[$this->feed,$this->snapshot,$this->jobs,$this->policy]=$this->backup;$this->tx=false;return true;}
    public function run(string $sql,array $p):mixed{
        $this->sql[]=$sql;
        if(str_starts_with($sql,'SELECT * FROM ps_feeds ORDER BY'))return [$this->feed];
        if(str_starts_with($sql,'SELECT snapshot_id,config_revision,scope_key,content_hash,item_count'))return $this->snapshot+['item_count'=>22,'coverage'=>'unknown'];
        if(str_starts_with($sql,'SELECT job_id,state,config_revision,error_code,created_at FROM ps_jobs WHERE feed_id='))return false;
        if(str_starts_with($sql,'SELECT job_id,state FROM ps_jobs WHERE feed_id=')){foreach($this->jobs as $id=>$job)if(in_array($job['state'],['queued','running'],true)&&$job['config_revision']===$p[1])return ['job_id'=>$id,'state'=>$job['state']];return false;}
        if(str_starts_with($sql,'INSERT INTO ps_operations')||str_starts_with($sql,'UPDATE ps_operations'))return true;
        if(str_starts_with($sql,'SELECT revision FROM ps_category_revisions'))return 1;
        if(str_starts_with($sql,'SELECT * FROM ps_feeds WHERE feed_id='))return $this->feed;
        if(str_starts_with($sql,'SELECT feed_id,enabled FROM ps_feeds'))return array_merge([['feed_id'=>$this->feed['feed_id'],'enabled'=>$this->feed['enabled']]],$this->others);
        if(str_starts_with($sql,'UPDATE ps_feeds SET name=')){foreach(array_keys(P\feedConfig([],$this->feed)) as $i=>$k)$this->feed[$k]=$p[$i];$this->feed['config_revision']++;if(str_contains($sql,'last_attempt_at=NULL')){$this->feed['last_attempt_at']=null;$this->feed['last_error_code']=null;}return true;}
        if(str_starts_with($sql,'UPDATE ps_feed_snapshots SET config_revision=')){if($this->snapshot['config_revision']===$p[2]&&$this->snapshot['scope_key']===$p[3])$this->snapshot['config_revision']++;return true;}
        if(str_starts_with($sql,'UPDATE ps_jobs SET config_revision=')){foreach($this->jobs as &$j)if(in_array($j['state'],['queued','running'])&&$j['config_revision']===$p[1])$j['config_revision']++;unset($j);return true;}
        if(str_starts_with($sql,'UPDATE ps_feed_price_policies SET config_revision=')){if($this->policy===$p[1])$this->policy++;return true;}
        if(str_starts_with($sql,"UPDATE ps_jobs SET state='cancelled'")){foreach($this->jobs as &$j)if(in_array($j['state'],['queued','running'])){$j['state']='cancelled';$j['lease_token']=null;}unset($j);return true;}
        if(str_starts_with($sql,'SELECT state,config_revision,lease_token'))return $this->jobs[$p[0]]??false;
        if(str_starts_with($sql,'SELECT GET_LOCK')||str_starts_with($sql,'SELECT RELEASE_LOCK'))return 1;
        throw new RuntimeException('Unexpected statement: '.$sql);
    }
}
function save(TestDb314 $db,array $settings):array{return P\saveFeed($db,['operation_id'=>P\uuid(),'feed_id'=>$db->feed['feed_id'],'expected_revision'=>(string)$db->feed['config_revision'],'settings'=>$settings]);}
function fenced(TestDb314 $db,array $work):bool{try{P\assertJob($db,$work,true);return false;}catch(P\Failure $e){return $e->errorCode==='JOB_FENCED';}}
foreach(['New','Existing'] as $cat){
    $db=new TestDb314($cat);$work=['feed'=>$db->feed,'job_id'=>'running','token'=>'token'];
    save($db,['name'=>'Supplier','interval_seconds'=>300]);check($db->feed['config_revision']===3,"$cat identical save is a no-op");
    save($db,['name'=>'Updated','mode'=>'server','interval_seconds'=>900]);check($db->feed['config_revision']===4&&$db->snapshot['config_revision']===4&&P\snapshotUsable($db->feed,$db->snapshot),"$cat settings preserve validated data");
    check($db->jobs['queued']['state']==='queued'&&$db->jobs['queued']['config_revision']===4&&$db->jobs['running']['state']==='running'&&$db->jobs['running']['config_revision']===4&&$db->jobs['old']['config_revision']===2,"$cat queued and running jobs preserved, history untouched");
    check(!fenced($db,$work)&&$db->policy===4,"$cat active worker and already compatible price policy remain valid");
    save($db,['source_url'=>'https://example.com/b.xml']);check(!P\snapshotUsable($db->feed,$db->snapshot)&&$db->jobs['running']['state']==='cancelled'&&fenced($db,$work)&&$db->feed['last_attempt_at']===null,"$cat source changes fence old data and trigger a fresh schedule");
    save($db,['interval_seconds'=>1800]);check(!P\snapshotUsable($db->feed,$db->snapshot),"$cat stale source never becomes valid through settings change");
    $db=new TestDb314($cat);$work=['feed'=>$db->feed,'job_id'=>'running','token'=>'token'];save($db,['enabled'=>false]);check(!P\snapshotUsable($db->feed,$db->snapshot)&&fenced($db,$work),"$cat disable cancels jobs and blocks writes");save($db,['enabled'=>true]);check(P\snapshotUsable($db->feed,$db->snapshot)&&fenced($db,$work),"$cat reenable preserves proven source but never revives cancelled job");
    $db=new TestDb314($cat);$v=P\feedConfig([],$db->feed);try{P\assertSupplierSlot($db,$v,null);throw new RuntimeException('duplicate admitted');}catch(P\Failure $e){check($e->errorCode==='FEED_DUPLICATE',"$cat duplicate supplier creation blocked");}
    $db->others=[['feed_id'=>'historical','enabled'=>0]];check(P\assertSupplierSlot($db,$v,$db->feed)===null,"$cat existing disabled historical record preserved");$db->others[0]['enabled']=1;try{P\assertSupplierSlot($db,$v,$db->feed);throw new RuntimeException('duplicate enabled');}catch(P\Failure $e){check($e->errorCode==='FEED_DUPLICATE',"$cat second enabled supplier blocked");}
}
// Test actual PHP shared/exclusive file locking with simulated DB responses; no live private files.
$dir=P\privateRoot();if(is_dir($dir))throw new RuntimeException('Test directory already exists');mkdir($dir,0700,true);
try{$db=new TestDb314();$a=P\workerLock($db,'New');$b=P\workerLock($db,'Existing');check(is_resource($a)&&is_resource($b),'both category shared locks can coexist');check(P\workerLock($db)===null,'exclusive maintenance lock cannot overlap categories');P\workerUnlock($db,$a,'New');P\workerUnlock($db,$b,'Existing');$g=P\workerLock($db);check(is_resource($g),'exclusive maintenance lock works after workers finish');P\workerUnlock($db,$g);}finally{if(is_file($dir.'/worker.lock'))unlink($dir.'/worker.lock');rmdir($dir);@rmdir(dirname($dir));}
// The modern PDO class constant is preferred and diagnostics cannot contaminate a public JSON response.
if(!class_exists('Pdo\\Mysql')){class TestMysql314 {const ATTR_USE_BUFFERED_QUERY=1000;}class_alias(TestMysql314::class,'Pdo\\Mysql');}
check(P\mysqlBufferedQueryAttribute()===constant('Pdo\\Mysql::ATTR_USE_BUFFERED_QUERY'),'modern driver attribute selected');ini_set('display_errors','1');require __DIR__.'/../designer/runtime/property-service/public-catalogue.php';check(!filter_var(ini_get('display_errors'),FILTER_VALIDATE_BOOLEAN),'public runtime disables displayed diagnostics');

foreach(['New','Existing'] as $cat){
    $db=new TestDb314($cat);$id=$db->feed['feed_id'];$url='https://example.com/changed.xml?token=fixture';
    $saved=save($db,['source_url'=>$url]);check(!array_key_exists('source_url',$saved['result']),"$cat save receipt redacts URL");
    $reveal=P\revealFeedUrl($db,$id,$cat);check($reveal['source_url']===$url&&$reveal['config_revision']===(string)$db->feed['config_revision'],"$cat dedicated URL read returns stored revision and address");
    try{P\revealFeedUrl($db,$id,$cat==='New'?'Existing':'New');throw new RuntimeException('cross-category reveal');}catch(P\Failure $e){check($e->errorCode==='FEED_NOT_FOUND',"$cat cross-category reveal denied");}
    $db->feed['archived_at']='2026-12-15';try{P\revealFeedUrl($db,$id,$cat);throw new RuntimeException('archived reveal');}catch(P\Failure $e){check($e->errorCode==='FEED_NOT_FOUND',"$cat archived reveal denied");}
}

foreach(['redsp'=>'RedSP','habihub'=>'HabiHub','mediaelx'=>'MediaELX'] as $profile=>$label){
    $db=new TestDb314($profile==='mediaelx'?'Existing':'New');$db->feed['provider_profile']=$profile;$db->feed['name']='Incorrect legacy label';$before=$db->feed;
    $saved=save($db,['name'=>'Another supplier']);check($saved['result']['name']===$label&&$db->feed===$before&&$db->snapshot['config_revision']===3&&$db->jobs['running']['state']==='running',"$profile name is derived and name-only save cannot mutate feed identity, jobs or revision");
    check(P\snapshotMatchesSource($db->feed,$db->snapshot)&&P\feedPublic($db->feed)['name']===$label,"$profile canonical display and current snapshot");
    save($db,['source_url'=>'https://example.com/another.xml']);check(!P\snapshotMatchesSource($db->feed,$db->snapshot)&&$db->feed['name']===$label&&$db->feed['feed_id']===$before['feed_id']&&$db->jobs['running']['state']==='cancelled',"$profile URL change invalidates old statistics, preserves ID and fences job");
    save($db,['mode'=>'server','interval_seconds'=>900]);check(!P\snapshotMatchesSource($db->feed,$db->snapshot),"$profile operational change cannot revive stale statistics");
}

$db=new TestDb314();$db->feed['name']='HabiHub';$a=P\feedList($db)['items'][0];check($a['name']==='RedSP'&&$a['snapshot_current']===true&&$a['snapshot']['item_count']===22&&$a['active_job']['state']==='queued'&&!isset($a['source_url']),'feed list returns canonical identity, current count, active job and no URL');
save($db,['source_url'=>'https://example.com/new.xml']);$a=P\feedList($db)['items'][0];check($a['snapshot_current']===false&&$a['snapshot']['item_count']===22&&$a['active_job']===null,'feed list marks old count as historical and never returns cancelled job as active');
$db->snapshot['config_revision']=$db->feed['config_revision'];$a=P\feedList($db)['items'][0];check($a['snapshot_current']===true,'new validated revision is current');
