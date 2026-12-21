<?php
// Private runtime. Gateway provides fixed service ID; no direct web access.
ini_set('display_errors','0'); ini_set('log_errors','0');
header('Content-Type: application/json; charset=utf-8'); header('Cache-Control: no-store'); header('X-Content-Type-Options: nosniff');
function cs_reply(int $code,array $body): void {http_response_code($code); echo json_encode($body,JSON_UNESCAPED_UNICODE|JSON_INVALID_UTF8_SUBSTITUTE|JSON_THROW_ON_ERROR); exit;}
try {
 if (!in_array($csService??'', ['furniture','rentals'],true)) cs_reply(503,['error'=>'SERVICE_UNAVAILABLE']);
 if (($_SERVER['REQUEST_METHOD']??'')!=='GET') {header('Allow: GET');cs_reply(405,['error'=>'METHOD']);}
 $route=$_GET['route']??'catalog'; if (!is_string($route)||!in_array($route,['health','catalog','detail'],true)) cs_reply(404,['error'=>'ROUTE']);
 $file=dirname(__DIR__,2).'/storage/'.$csService.'-service/config.json';
 if(!is_file($file)||is_link($file)) cs_reply(503,['error'=>'SERVICE_UNAVAILABLE']);
 $c=json_decode(file_get_contents($file),true,16,JSON_THROW_ON_ERROR);
 if(($c['service']??null)!==$csService) cs_reply(503,['error'=>'SERVICE_UNAVAILABLE']);
 if($route==='health') {
  $token=$_SERVER['HTTP_X_WSET_TOKEN']??''; if(!is_string($token)||!preg_match('/^[a-f0-9]{64}$/D',$token)||!hash_equals($c['token_hash'],hash('sha256',$token))) cs_reply(401,['error'=>'AUTH']);
 }
 $db=new PDO('mysql:host='.$c['host'].';port='.(int)($c['port']??3306).';dbname='.$c['database'].';charset=utf8mb4',$c['username'],$c['password'],[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_EMULATE_PREPARES=>false,PDO::ATTR_TIMEOUT=>5]);
 $db->exec('SET SESSION TRANSACTION READ ONLY');
 $m=$db->query('SELECT service,project_id,schema_version,install_state FROM cs_meta WHERE id=1')->fetch(PDO::FETCH_ASSOC);
 if(!$m||$m['service']!==$csService||$m['project_id']!==$c['projectId']||(int)$m['schema_version']!==1||$m['install_state']!=='ready') cs_reply(503,['error'=>'SCHEMA']);
 if($route==='health') cs_reply(200,['service'=>$csService,'version'=>'1.0.0','schemaVersion'=>1,'projectId'=>$m['project_id']]);
 $where="status='published' AND is_demo=0 AND public_payload IS NOT NULL";
 if($route==='detail') {
  $id=$_GET['id']??''; if(!is_string($id)||!preg_match('/^[a-zA-Z0-9_.-]{1,128}$/D',$id)) cs_reply(400,['error'=>'ID']);
  $q=$db->prepare('SELECT public_payload FROM cs_entries WHERE '.$where.' AND id=?');$q->execute([$id]);$v=$q->fetchColumn();if($v===false)cs_reply(404,['error'=>'NOT_FOUND']);cs_reply(200,['item'=>json_decode($v,true,64,JSON_THROW_ON_ERROR)]);
 }
 $after=$_GET['after']??'';if(!is_string($after)||!preg_match('/^[a-zA-Z0-9_.-]{0,128}$/D',$after))cs_reply(400,['error'=>'CURSOR']);
 $q=$db->prepare('SELECT id,public_payload FROM cs_entries WHERE '.$where.' AND id>? ORDER BY id LIMIT 21');$q->execute([$after]);$rows=$q->fetchAll(PDO::FETCH_ASSOC);$more=count($rows)>20;if($more)array_pop($rows);
 cs_reply(200,['items'=>array_map(fn($r)=>json_decode($r['public_payload'],true,64,JSON_THROW_ON_ERROR),$rows),'next'=>$more?$rows[count($rows)-1]['id']:null]);
} catch(Throwable $e){cs_reply(503,['error'=>'SERVICE_UNAVAILABLE']);}
