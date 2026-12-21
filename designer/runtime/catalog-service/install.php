<?php
// CLI only. Runtime files are host-owned, embedded by the desktop transport.
ini_set('display_errors','0');ini_set('log_errors','0');umask(0077);
function cs_fail($code){throw new RuntimeException($code);}
function cs_dir($p,$create=false,$mode=0700){if(is_link($p))cs_fail('UNSAFE_PATH');if(!file_exists($p)){if(!$create)return false;if(!mkdir($p,$mode))cs_fail('DIRECTORY');}if(!is_dir($p)||realpath($p)!==$p)cs_fail('UNSAFE_PATH');return true;}
function cs_file($p,$bytes){if(is_link($p))cs_fail('UNSAFE_PATH');if(!file_exists($p))return false;if(!is_file($p)||realpath($p)!==$p||filesize($p)!==strlen($bytes)||!hash_equals(hash('sha256',$bytes),hash_file('sha256',$p)))cs_fail('FILE_CONFLICT');return true;}
function cs_write($p,$bytes,$mode){if(cs_file($p,$bytes))return;$tmp=tempnam(dirname($p),'.wset-');if($tmp===false)cs_fail('FILE_WRITE');try{if(file_put_contents($tmp,$bytes)!==strlen($bytes)||!chmod($tmp,$mode)||!link($tmp,$p))cs_fail('FILE_WRITE');}finally{@unlink($tmp);}}
$lock=null;$db=null;$dbLocked=false;$out=[];
try{
 if(PHP_SAPI!=='cli')cs_fail('CLI');
 $v=json_decode(stream_get_contents(STDIN,8193),true,16,JSON_THROW_ON_ERROR);
 if(!is_array($v)||!in_array($v['service']??null,['furniture','rentals'],true)||!in_array($v['action']??null,['check','install'],true)||!preg_match('/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/Di',$v['projectId']??'')||!preg_match('/^[a-zA-Z0-9_.-]{1,106}$/D',$v['username']??'')||!preg_match('/^[a-zA-Z0-9][a-zA-Z0-9.-]{0,252}$/D',$v['host']??'')||!is_int($v['port']??null)||$v['port']<1||$v['port']>65535||!preg_match('/^[a-zA-Z0-9_.-]{1,64}$/D',$v['database']??'')||!is_string($v['password']??null)||strlen($v['password'])<1||strlen($v['password'])>2048||!preg_match('/^[a-f0-9]{64}$/D',$v['token']??''))cs_fail('INPUT');
 $s=$v['service'];$install=$v['action']==='install';$account=$v['account']??'';$web=$v['web']??'';$database=$v['database'];
 if(!preg_match('~^/(?:[A-Za-z0-9_.-]+/)*[A-Za-z0-9_.-]+$~D',$account)||in_array('.',explode('/',$account),true)||in_array('..',explode('/',$account),true)||!in_array($web,[$account.'/www',$account.'/public',$account.'/public_html'],true)||!cs_dir($account)||!cs_dir($web))cs_fail('TARGET');
 $runtime=$account.'/app/'.$s.'-service';$storage=$account.'/storage/'.$s.'-service';$gateway=$web.'/api/'.$s.'-v1';
 $config=json_encode(['service'=>$s,'projectId'=>$v['projectId'],'host'=>$v['host'],'database'=>$database,...($v['port']===3306?[]:['port'=>$v['port']]),'username'=>$v['username'],'password'=>$v['password'],'token_hash'=>hash('sha256',$v['token'])],JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR)."\n";
 $gatewayBytes="<?php\n\$csService = '".$s."';\nrequire '".$account."/app/".$s."-service/api.php';\n";
 if($install){$candidate=$account.'/.wset-transfer-publication-lock';if(!@mkdir($candidate,0700))cs_fail('SERVER_BUSY');$lock=$candidate;}
 // Validate every ancestor before touching any file; no symlink traversal.
 foreach([$account.'/app',$account.'/storage',$web.'/api',$runtime,$storage,$gateway] as $p){if(file_exists($p)||is_link($p))cs_dir($p);}
 $files=['runtime'=>[$runtime.'/api.php',$csRuntime,0644],'config'=>[$storage.'/config.json',$config,0600],'gateway'=>[$gateway.'/index.php',$gatewayBytes,0644]];
 $files['manager']=[$runtime.'/manage.php',$s==='furniture'?$csFurnitureManager:$csRentalManager,0644];
 $files['managerGateway']=[$gateway.'/manage.php',"<?php\nrequire '".$account."/app/".$s."-service/manage.php';\n",0644];
 $previous=['furniture'=>'f8a70fa63c43d268d64a2ae3bd074ead1733e987cca886c54784d83b6da92863','rentals'=>'fc03d12c1bf9e8883712f2df41e49b8304e3953131cd60acfc199fa2866418dd'];$previous120=['furniture'=>'6d791afc81e7e230fe26becaac76346f5fb20a4a6e7feb8b04be38589ac4fd3d','rentals'=>'6d19b1558f4906af835e6db639371892efd43b9b31acb073ba04276675d31fcf'];$previous121=['furniture'=>'7db54b5279e5ac85c62f3f2d0d9294654471a531fda9d21a38ffe98a6869d90d','rentals'=>'81a60581d593e1f1ab959da77e1df4fd7f7f64d34ffc830c85140f38e88260fb'];$upgrade=false;$oldVersion=null;
 $legacyRuntime='e2df37d3814f0fb10625cf10735cc768008f998777fcdc0b58027223e0fbd9ca';$legacyManagers=['furniture'=>'e899c1e8f9a766c6513606b70d9e0494bff7533da1e758664817da1906757818','rentals'=>'6433cb15e3837483d25b7902de2526d51de60ca83f3b29fe33891297ab562f23'];
 $states=[];$replace=[];foreach($files as $k=>$f){
  if(in_array($k,['manager','runtime'],true)&&is_file($f[0])&&!is_link($f[0])&&realpath($f[0])===$f[0]){
   $h=hash_file('sha256',$f[0]);$known=$k==='runtime'?[$legacyRuntime]:[$legacyManagers[$s],$previous[$s],$previous120[$s],$previous121[$s]];
   if(in_array($h,$known,true)){$replace[$k]=$h;$states[$k]=true;continue;}
  }
  $states[$k]=cs_file($f[0],$f[1]);
 }
 if(!extension_loaded('pdo_mysql'))cs_fail('PDO_MYSQL_MISSING');
 $db=new PDO('mysql:host='.$v['host'].';port='.$v['port'].';dbname='.$database.';charset=utf8mb4',$v['username'],$v['password'],[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_EMULATE_PREPARES=>false,PDO::ATTR_TIMEOUT=>5]);
 if($db->query('SELECT DATABASE()')->fetchColumn()!==$database||stripos($db->query('SELECT VERSION()')->fetchColumn(),'MariaDB')===false)cs_fail('DATABASE_SCOPE');
 if($install){$q=$db->prepare('SELECT GET_LOCK(?,0)');$q->execute([(strlen($database)<=59?'wset-'.$database:'wset-'.substr(hash('sha256',$database),0,48))]);if((int)$q->fetchColumn()!==1)cs_fail('DATABASE_BUSY');$dbLocked=true;}else{$db->exec('SET SESSION TRANSACTION READ ONLY');}
 $schema=$csSchema[$s];preg_match_all('/CREATE TABLE (cs_[a-z_]+) /',$schema,$matches);$expected=$matches[1];sort($expected);
 $tables=$db->query('SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE()')->fetchAll(PDO::FETCH_COLUMN);sort($tables);
 $empty=count($tables)===0;$ready=false;
 // Verify required columns as well as table names and register binding.
 $columns=['cs_meta'=>'id service project_id schema_version install_state','cs_entries'=>'id slug status is_demo payload public_payload revision updated_at','cs_translations'=>'entry_id locale payload','cs_media'=>'entry_id media_id path kind sort_order payload','cs_imports'=>'id source_hash state summary created_at'];
 if($s==='furniture')$columns+=['cs_suppliers'=>'id payload','cs_rooms'=>'entry_id room_id sort_order payload','cs_products'=>'entry_id room_id product_id sort_order payload','cs_property_links'=>'entry_id property_id payload'];else $columns+=['cs_amenities'=>'entry_id amenity','cs_season_prices'=>'entry_id price_id starts_on ends_on currency amount payload'];
 $verifyColumns=function()use($db,$columns){$q=$db->query('SELECT TABLE_NAME,COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() ORDER BY TABLE_NAME,ORDINAL_POSITION');$actual=[];foreach($q->fetchAll(PDO::FETCH_NUM) as $r)$actual[$r[0]][]=$r[1];foreach($columns as $table=>$list)if(($actual[$table]??[])!==explode(' ',$list))cs_fail('SCHEMA_COLUMNS');};
 if(!$empty){if($tables!==$expected)cs_fail('DATABASE_NOT_EMPTY_OR_INCOMPLETE');$verifyColumns();$m=$db->query('SELECT service,project_id,schema_version,install_state FROM cs_meta WHERE id=1')->fetch(PDO::FETCH_ASSOC);if(!$m||$m['service']!==$s||$m['project_id']!==$v['projectId']||(int)$m['schema_version']!==1||$m['install_state']!=='ready')cs_fail('SCHEMA_BINDING');$ready=true;}
 if($install){
  if($empty){if(in_array(true,$states,true))cs_fail('EMPTY_DATABASE_WITH_EXISTING_FILES');foreach(explode(';',$schema) as $sql){if(trim($sql)!=='')$db->exec($sql);} $verifyColumns();$q=$db->prepare("INSERT INTO cs_meta (id,service,project_id,schema_version,install_state) VALUES (1,?,?,1,'ready')");$q->execute([$s,$v['projectId']]);$ready=true;}
  foreach([$account.'/app'=>0755,$account.'/storage'=>0700,$web.'/api'=>0755,$runtime=>0700,$storage=>0700,$gateway=>0755] as $p=>$mode)cs_dir($p,true,$mode);
  foreach(array_keys($files) as $k){$f=$files[$k];if(isset($replace[$k])){if(!$ready||is_link($f[0])||!hash_equals($replace[$k],hash_file('sha256',$f[0])))cs_fail('FILE_CONFLICT');$tmp=tempnam(dirname($f[0]),'.wset-');if($tmp===false)cs_fail('FILE_WRITE');try{if(file_put_contents($tmp,$f[1])!==strlen($f[1])||!chmod($tmp,$f[2])||!rename($tmp,$f[0]))cs_fail('FILE_WRITE');}finally{if(file_exists($tmp))@unlink($tmp);}}else cs_write($f[0],$f[1],$f[2]);$states[$k]=cs_file($f[0],$f[1]);}
  $replace=[];

 }
 $states['runtime']=$states['runtime']&&$states['manager'];$states['gateway']=$states['gateway']&&$states['managerGateway'];
 $out=['ok'=>true,'empty'=>$empty&&!$install,'schemaReady'=>$ready,'version'=>$states['runtime']&&$states['gateway']?($replace?'1.2.2':'1.2.3'):'1.0.0','service'=>$s]+$states;
}catch(Throwable $e){$code=$e->getMessage();$out=['ok'=>false,'code'=>preg_match('/^[A-Z_]{2,64}$/D',$code)?$code:'DATABASE_OR_INSTALL_FAILED'];}
finally{if($dbLocked){try{$q=$db->prepare('SELECT RELEASE_LOCK(?)');$q->execute([(strlen($database)<=59?'wset-'.$database:'wset-'.substr(hash('sha256',$database),0,48))]);}catch(Throwable $ignored){}}if($lock!==null&&!@rmdir($lock))$out=['ok'=>false,'code'=>'LOCK_RELEASE_FAILED'];}
echo json_encode($out,JSON_THROW_ON_ERROR);
