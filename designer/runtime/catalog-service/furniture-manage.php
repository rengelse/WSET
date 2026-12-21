<?php
// Furniture Service 1.2.3. Installed alongside the immutable 1.0.0 read gateway.
declare(strict_types=1);
ini_set('display_errors','0');ini_set('log_errors','0');umask(0077);
header('Cache-Control: no-store');header('X-Content-Type-Options: nosniff');
const FM_POINTER='00000000-0000-4000-8000-000000000001';
const FM_LIMIT=8388608;
const FM_ASSET_LIMIT=15728640;
const FM_ROUTE='/api/furniture-v1/manage.php?route=media&asset=';
function fm_json($v): string{return json_encode($v,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES);}
function fm_reply(int $code,array $body): never{http_response_code($code);header('Content-Type: application/json; charset=utf-8');echo fm_json($body);exit;}
function fm_fail(string $code): never{throw new DomainException($code);}
function fm_check(bool $ok,string $code='INVALID_INPUT'): void{if(!$ok)fm_fail($code);}
function fm_id($v): bool{return is_string($v)&&preg_match('/^[a-zA-Z0-9_.-]{1,128}$/D',$v)===1;}
function fm_list($v,int $max): array{fm_check(is_array($v)&&array_is_list($v)&&count($v)<=$max);return $v;}
function fm_object($v): array{fm_check(is_array($v)&&(!array_is_list($v)||$v===[]));return $v;}
function fm_asset($v): bool{return is_string($v)&&preg_match('/^[a-f0-9]{64}\.(?:webp|png|jpg|jpeg|avif)$/D',$v)===1;}
function fm_src($v): bool{return is_string($v)&&preg_match('~^/assets/[a-zA-Z0-9_-]{1,200}\.(?:webp|png|jpg|jpeg|avif)$~D',$v)===1;}
function fm_dir(string $p,bool $create=false): string{if($create&&!file_exists($p)&&!is_link($p))@mkdir($p,0700);fm_check(is_dir($p)&&!is_link($p)&&realpath($p)===$p,'UNSAFE_PATH');return $p;}
function fm_file(string $dir,string $asset): string{fm_check(fm_asset($asset));return $dir.'/'.$asset;}
function fm_exists(string $path,string $asset): bool{return is_file($path)&&!is_link($path)&&realpath($path)===$path&&filesize($path)<=FM_ASSET_LIMIT&&hash_equals(substr($asset,0,64),hash_file('sha256',$path));}
function fm_media_refs(array $p,array $s): array{
 $out=[];$add=function($src,$kind,$order)use(&$out){if($src===null||$src==='')return;fm_check(fm_src($src),'UNSUPPORTED_MEDIA');$out[]=['src'=>$src,'kind'=>$kind,'order'=>$order];};
 $add($p['media']['cover']??'','cover',0);foreach(fm_list($p['media']['gallery']??[],80) as $i=>$src)$add($src,'gallery',$i);
 foreach(fm_list($p['rooms']??[],30) as $r)foreach(fm_list($r['items']??[],60) as $i=>$item)$add($item['image']??'','product',$i);
 $add($s['logo']??'','supplier',0);return $out;
}
// Explicit public projection: never pass the private object, supplier contacts or import metadata wholesale.
function fm_text($v): string{return is_string($v)?$v:'';}
function fm_local($v): object{$out=[];if(is_array($v))foreach($v as $k=>$t)if(is_string($k)&&preg_match('/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/iD',$k)&&is_string($t))$out[$k]=$t;return (object)$out;}
function fm_pick(array $o,array $keys): array{$r=[];foreach($keys as $k)if(isset($o[$k])&&(is_scalar($o[$k])||$o[$k]===null))$r[$k]=$o[$k];return $r;}
function fm_public(array $p,array $s,array $assets): array{
 $img=fn($src)=>$src?FM_ROUTE.$assets[$src]:'';
 $out=fm_pick($p,['id','slug','supplierId','category','bedrooms','featured','sortOrder','advisorId']);$out['status']='published';$out['isDemo']=false;
 foreach(['title','summary','description'] as $k)$out[$k]=fm_local($p[$k]??[]);
 $out['price']=fm_pick($p['price'],['kind','currency','amount','taxIncluded','deliveryIncluded','installationIncluded','validFrom']);
 if(array_key_exists('amount',$p['price'])&&$p['price']['amount']===null)$out['price']['amount']=null;
 $out['propertyTypes']=array_values(array_filter($p['propertyTypes']??[],'is_string'));$out['linkedProperties']=array_values(array_filter($p['linkedProperties']??[],'is_string'));
 $out['media']=['cover'=>$img($p['media']['cover']??''),'gallery'=>array_map($img,$p['media']['gallery']??[])];
 foreach(['highlights','options'] as $k)$out[$k]=array_map(fn($r)=>['id'=>fm_text($r['id']??''),'text'=>fm_local($r['text']??[])],$p[$k]??[]);
 $out['rooms']=array_map(function($r)use($img){return ['id'=>$r['id'],'title'=>fm_local($r['title']??[]),'items'=>array_map(function($i)use($img){return fm_pick($i,['id','quantity','unitPrice'])+['label'=>fm_local($i['label']??[]),'description'=>fm_local($i['description']??[]),'image'=>$img($i['image']??'')];},$r['items'])];},$p['rooms']);
 $out['delivery']=['description'=>fm_local($p['delivery']['description']??[]),'included'=>($p['delivery']['included']??false)===true];
 $out['faq']=array_map(fn($r)=>['id'=>fm_text($r['id']??''),'question'=>fm_local($r['question']??[]),'answer'=>fm_local($r['answer']??[])],$p['faq']??[]);
 $out['supplier']=['id'=>$s['id'],'name'=>$s['name'],'description'=>fm_local($s['description']??[]),'logo'=>$img($s['logo']??''),'website'=>is_string($s['website']??null)&&preg_match('~^https://[a-z0-9.-]+(?::[0-9]+)?(?:/[^\s]*)?$~iD',$s['website'])?$s['website']:''];return $out;
}
function fm_validate(array $catalog,array $assets): array{
 fm_check(($catalog['version']??null)===1&&count($assets)<=10000);$sup=[];$packs=[];$slugs=[];$refs=[];
 foreach(fm_list($catalog['suppliers']??null,150) as $s){fm_object($s);$id=$s['id']??null;fm_check(fm_id($id)&&!isset($sup[$id])&&is_string($s['name']??null)&&trim($s['name'])!==''&&in_array($s['status']??null,['active','inactive'],true));$sup[$id]=$s;if(!empty($s['logo'])){fm_check(fm_src($s['logo']),'UNSUPPORTED_MEDIA');$refs[$s['logo']]=true;}}
 foreach(fm_list($catalog['packages']??null,1000) as $p){fm_object($p);$id=$p['id']??null;$slug=$p['slug']??null;$sid=$p['supplierId']??null;
  fm_check(fm_id($id)&&!isset($packs[$id])&&is_string($slug)&&strlen($slug)<=191&&($slug===''||preg_match('/^[a-z0-9]+(?:-[a-z0-9]+)*$/D',$slug))&&($slug===''||!isset($slugs[$slug]))&&is_string($sid)&&($sid===''||isset($sup[$sid])));
  fm_check(in_array($p['status']??null,['draft','published','archived'],true)&&in_array($p['category']??null,['','complete','indoor','outdoor','premium','rental','other'],true)&&is_bool($p['isDemo']??false)&&is_array($p['title']??null));
  foreach($p['title'] as $lang=>$title)fm_check(is_string($lang)&&strlen($lang)<=16&&preg_match('/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/iD',$lang)&&is_string($title)&&strlen($title)<=600&&preg_match('//u',$title)===1&&!preg_match('/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/',$title));
  $price=fm_object($p['price']??null);fm_check(($price['currency']??null)==='EUR'&&in_array($price['kind']??null,['fixed','from','request'],true)&&($price['kind']==='request'||($price['amount']??null)===null||((is_int($price['amount'])||is_float($price['amount']))&&is_finite((float)$price['amount'])&&(float)$price['amount']>=0&&(float)$price['amount']<=100000000)));
  $rooms=[];foreach(fm_list($p['rooms']??null,30) as $r){fm_object($r);$rid=$r['id']??null;fm_check(fm_id($rid)&&!isset($rooms[$rid]));$rooms[$rid]=true;$items=[];foreach(fm_list($r['items']??null,60) as $i){fm_object($i);$iid=$i['id']??null;fm_check(fm_id($iid)&&!isset($items[$iid])&&is_int($i['quantity']??null)&&$i['quantity']>=0&&$i['quantity']<=999);$items[$iid]=true;}}
  foreach(['highlights','options','faq'] as $k)foreach(fm_list($p[$k]??[],60) as $r)fm_object($r);
  foreach(fm_list($p['linkedProperties']??[],150) as $r)fm_check(fm_id($r));fm_list($p['propertyTypes']??[],10);
  foreach(fm_media_refs($p,$sup[$sid]??[]) as $r)$refs[$r['src']]=true;
  $packs[$id]=$p;if($slug!=='')$slugs[$slug]=true;
 }
 fm_check(count($assets)===count($refs),'MEDIA_MAP');foreach($refs as $src=>$_)fm_check(fm_asset($assets[$src]??null)&&pathinfo($src,PATHINFO_EXTENSION)===pathinfo($assets[$src],PATHINFO_EXTENSION),'MEDIA_MAP');
 return [$sup,$packs];
}
function fm_eligible(array $p,array $s): bool{return in_array($p['status'],['draft','published'],true)&&($p['isDemo']??false)===false&&($s['status']??null)==='active'&&!empty($p['media']['cover'])&&!empty($p['slug'])&&!empty($p['category'])&&count(array_filter((array)fm_local($p['title']??[]),fn($t)=>trim($t)!==''))>0&&($p['price']['kind']==='request'||($p['price']['amount']??null)!==null);}
function fm_storage_slug(array $p): string{return $p['slug']!==''?$p['slug']:'~draft-'.hash('sha256',$p['id']);}
function fm_exec(PDO $db,string $sql,array $params=[]): PDOStatement{$q=$db->prepare($sql);$q->execute($params);return $q;}
function fm_pointer(PDO $db): ?array{$raw=fm_exec($db,'SELECT summary FROM cs_imports WHERE id=?',[FM_POINTER])->fetchColumn();return $raw===false?null:json_decode($raw,true,64,JSON_THROW_ON_ERROR);}
function fm_snapshot(PDO $db): array{
 $ptr=fm_pointer($db);$sup=$db->query('SELECT payload FROM cs_suppliers ORDER BY id')->fetchAll(PDO::FETCH_COLUMN);$rows=$db->query('SELECT id,payload,(public_payload IS NOT NULL) AS published FROM cs_entries ORDER BY id')->fetchAll(PDO::FETCH_ASSOC);
 fm_check($ptr!==null||(!$sup&&!$rows),'UNMANAGED_DATABASE');$catalog=['version'=>1,'suppliers'=>array_map(fn($v)=>json_decode($v,false,64,JSON_THROW_ON_ERROR),$sup),'packages'=>array_map(fn($r)=>json_decode($r['payload'],false,64,JSON_THROW_ON_ERROR),$rows)];
 if(isset($ptr['importMedia']))$catalog['importMedia']=(object)$ptr['importMedia'];
 return ['revision'=>$ptr['revision']??null,'catalog'=>$catalog,'assets'=>(object)($ptr['assets']??[]),'publishedIds'=>array_values(array_map(fn($r)=>$r['id'],array_filter($rows,fn($r)=>(int)$r['published']===1)))];
}
function fm_publication(?string $previous,bool $demo,bool $withdraw,bool $publish,callable $project): ?string{
 fm_check(!($withdraw&&$publish)&&!($demo&&$publish)&&(!$demo||$previous===null||$withdraw),'PUBLISHED_DEMO');if($withdraw)return null;if($publish)return $project();return $previous;
}
function fm_commit(PDO $db,array $body,string $dir,string $project,object $original): array{
 fm_check(!array_diff(array_keys($body),['projectId','catalog','assets','expectedRevision','publishIds','unpublishIds']));fm_check(($body['projectId']??null)===$project,'PROJECT_BINDING');$catalog=fm_object($body['catalog']??null);fm_check(!array_diff(array_keys($catalog),['version','suppliers','packages','importMedia']));$assets=fm_object($body['assets']??null);[$sup,$packs]=fm_validate($catalog,$assets);
 $rawSup=[];foreach($original->catalog->suppliers as $v)$rawSup[$v->id]=$v;$rawPack=[];foreach($original->catalog->packages as $v)$rawPack[$v->id]=$v;
 $withdraw=fm_list($body['unpublishIds']??[],1000);$publish=fm_list($body['publishIds']??null,1000);foreach($withdraw as $id)fm_check(is_string($id)&&isset($packs[$id])&&!in_array($id,$publish,true));fm_check(count(array_unique($publish,SORT_REGULAR))===count($publish));foreach($publish as $id){fm_check(is_string($id)&&isset($packs[$id]));$p=$packs[$id];fm_check(fm_eligible($p,$sup[$p['supplierId']]??[]),'NOT_PUBLISHABLE');}
 foreach(array_unique($assets) as $asset)fm_check(fm_exists(fm_file($dir,$asset),$asset),'MISSING_ASSET');
 $db->beginTransaction();try{
  $db->query('SELECT id FROM cs_meta WHERE id=1 FOR UPDATE')->fetchColumn();$ptr=fm_pointer($db);fm_check($ptr!==null||((int)$db->query('SELECT COUNT(*) FROM cs_entries')->fetchColumn()===0&&(int)$db->query('SELECT COUNT(*) FROM cs_suppliers')->fetchColumn()===0),'UNMANAGED_DATABASE');fm_check(array_key_exists('expectedRevision',$body)&&$body['expectedRevision']===($ptr['revision']??null),'REVISION_CONFLICT');
  $previous=$db->query('SELECT id,slug,status,is_demo,payload,public_payload,revision FROM cs_entries')->fetchAll(PDO::FETCH_ASSOC);$prior=[];foreach($previous as $r)$prior[$r['id']]=$r;
  $publicSlugs=[];foreach($prior as $id=>$old)if($old['public_payload']!==null&&!in_array((string)$id,$publish,true)&&!in_array((string)$id,$withdraw,true)){$slug=json_decode($old['public_payload'],true,64,JSON_THROW_ON_ERROR)['slug'];fm_check(!isset($publicSlugs[$slug]),'PUBLIC_SLUG_CONFLICT');$publicSlugs[$slug]=true;}foreach($publish as $id){$slug=$packs[$id]['slug'];fm_check(!isset($publicSlugs[$slug]),'PUBLIC_SLUG_CONFLICT');$publicSlugs[$slug]=true;}
  // One transaction, scoped deletes, and temporary slugs only when an existing slug changes.
  foreach($prior as $id=>$r){if(!isset($packs[$id])){fm_check($r['public_payload']===null,'PUBLISHED_DELETE');fm_exec($db,'DELETE FROM cs_entries WHERE id=?',[$id]);}elseif($r['slug']!==fm_storage_slug($packs[$id]))fm_exec($db,'UPDATE cs_entries SET slug=? WHERE id=?',['~wset-'.hash('sha256',$id),$id]);}
  $oldSup=[];foreach($db->query('SELECT id,payload FROM cs_suppliers')->fetchAll(PDO::FETCH_ASSOC) as $r)$oldSup[$r['id']]=$r['payload'];
  foreach($oldSup as $id=>$r)if(!isset($sup[$id]))fm_exec($db,'DELETE FROM cs_suppliers WHERE id=?',[$id]);
  foreach($sup as $id=>$s){$json=fm_json($rawSup[$id]);if(($oldSup[$id]??null)!==$json)fm_exec($db,'INSERT INTO cs_suppliers (id,payload) VALUES (?,?) ON DUPLICATE KEY UPDATE payload=VALUES(payload)',[$id,$json]);}
  foreach($packs as $id=>$p){$s=$sup[$p['supplierId']]??[];$demo=($p['isDemo']??false)===true;
   $public=fm_publication($prior[$id]['public_payload']??null,$demo,in_array((string)$id,$withdraw,true),in_array((string)$id,$publish,true),fn()=>fm_json(fm_public($p,$s,$assets)));
   $status=$public!==null?'published':($p['status']==='archived'?'archived':'draft');$private=fm_json($rawPack[$id]);$old=$prior[$id]??null;$refs=fm_media_refs($p,$s);$mediaChanged=false;
   foreach($refs as $r)if(($ptr['assets'][$r['src']]??null)!==$assets[$r['src']])$mediaChanged=true;
   if($old&&$old['payload']===$private&&$old['public_payload']===$public&&$old['status']===$status&&(int)$old['is_demo']===(int)$demo&&($oldSup[$p['supplierId']]??null)=== (isset($rawSup[$p['supplierId']])?fm_json($rawSup[$p['supplierId']]):null)&&!$mediaChanged)continue;
   if($old){fm_exec($db,'UPDATE cs_entries SET slug=?,status=?,is_demo=?,payload=?,public_payload=?,revision=revision+1 WHERE id=?',[fm_storage_slug($p),$status,(int)$demo,$private,$public,$id]);foreach(['cs_translations','cs_media','cs_rooms','cs_property_links'] as $table)fm_exec($db,'DELETE FROM '.$table.' WHERE entry_id=?',[$id]);}
   else fm_exec($db,'INSERT INTO cs_entries (id,slug,status,is_demo,payload,public_payload,revision) VALUES (?,?,?,?,?,?,1)',[$id,fm_storage_slug($p),$status,(int)$demo,$private,$public]);
   $langs=[];foreach(['title','summary','description'] as $k)foreach((array)fm_local($p[$k]??[]) as $lang=>$value)$langs[$lang][$k]=$value;
   foreach($langs as $lang=>$payload)fm_exec($db,'INSERT INTO cs_translations (entry_id,locale,payload) VALUES (?,?,?)',[$id,$lang,fm_json($payload)]);
   foreach(fm_media_refs($p,$s) as $i=>$r)fm_exec($db,'INSERT INTO cs_media (entry_id,media_id,path,kind,sort_order,payload) VALUES (?,?,?,?,?,?)',[$id,'media-'.$i,$assets[$r['src']],$r['kind'],$r['order'],fm_json($r)]);
   if($public!==null){$projection=json_decode($public,true,64,JSON_THROW_ON_ERROR);$urls=[$projection['media']['cover']??'',...($projection['media']['gallery']??[]),$projection['supplier']['logo']??''];foreach($projection['rooms']??[] as $room)foreach($room['items']??[] as $item)$urls[]=$item['image']??'';$j=0;foreach(array_unique($urls) as $url){if(!$url)continue;fm_check(str_starts_with($url,FM_ROUTE)&&fm_asset(substr($url,strlen(FM_ROUTE))),'PUBLIC_MEDIA');$asset=substr($url,strlen(FM_ROUTE));fm_exec($db,'INSERT INTO cs_media (entry_id,media_id,path,kind,sort_order,payload) VALUES (?,?,?,?,?,?)',[$id,'public-'.$j,$asset,'public',$j++,fm_json(['url'=>$url])]);}}
   foreach($p['rooms'] as $i=>$r){fm_exec($db,'INSERT INTO cs_rooms (entry_id,room_id,sort_order,payload) VALUES (?,?,?,?)',[$id,$r['id'],$i,fm_json($r)]);foreach($r['items'] as $j=>$item)fm_exec($db,'INSERT INTO cs_products (entry_id,room_id,product_id,sort_order,payload) VALUES (?,?,?,?,?)',[$id,$r['id'],$item['id'],$j,fm_json($item)]);}
   foreach(array_unique($p['linkedProperties']??[]) as $link)fm_exec($db,'INSERT INTO cs_property_links (entry_id,property_id,payload) VALUES (?,?,?)',[$id,$link,fm_json(['id'=>$link])]);
  }
  $revision=bin2hex(random_bytes(32));$hash=hash('sha256',fm_json($original->catalog));$summary=['revision'=>$revision,'assets'=>(object)$assets];if(isset($catalog['importMedia']))$summary['importMedia']=$original->catalog->importMedia;
  fm_exec($db,'INSERT INTO cs_imports (id,source_hash,state,summary) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE source_hash=VALUES(source_hash),summary=VALUES(summary)',[FM_POINTER,$hash,'snapshot',fm_json($summary)]);
  $hex=bin2hex(random_bytes(16));$uuid=substr($hex,0,8).'-'.substr($hex,8,4).'-'.substr($hex,12,4).'-'.substr($hex,16,4).'-'.substr($hex,20);
  fm_exec($db,'INSERT INTO cs_imports (id,source_hash,state,summary) VALUES (?,?,?,?)',[$uuid,$hash,'committed',fm_json(['revision'=>$revision,'packages'=>count($packs),'suppliers'=>count($sup),'publishIds'=>$publish,'unpublishIds'=>$withdraw])]);
  $published=$db->query("SELECT id FROM cs_entries WHERE status='published' AND is_demo=0 AND public_payload IS NOT NULL ORDER BY id")->fetchAll(PDO::FETCH_COLUMN);$db->commit();return ['revision'=>$revision,'publishedIds'=>$published,'packages'=>count($packs),'suppliers'=>count($sup)];
 }catch(Throwable $e){if($db->inTransaction())$db->rollBack();throw $e;}
}
function fm_canonical($v){if(is_object($v)){$fields=get_object_vars($v);ksort($fields,SORT_STRING);foreach($fields as $k=>$x)$fields[$k]=fm_canonical($x);return (object)$fields;}if(is_array($v))return array_map('fm_canonical',$v);return $v;}
function fm_same_public(string $a,string $b): bool{return fm_json(fm_canonical(json_decode($a,false,64,JSON_THROW_ON_ERROR)))===fm_json(fm_canonical(json_decode($b,false,64,JSON_THROW_ON_ERROR)));}
function fm_register(PDO $db): array{
 $v=fm_snapshot($db); $sup=[];foreach($v['catalog']['suppliers'] as $s)$sup[$s->id]=(array)json_decode(fm_json($s),true);
 $published=[];foreach($db->query('SELECT id,public_payload,revision,updated_at FROM cs_entries ORDER BY id')->fetchAll(PDO::FETCH_ASSOC) as $r)$published[$r['id']]=$r;
 $items=[];foreach($v['catalog']['packages'] as $obj){$row=json_decode(fm_json($obj),true,64,JSON_THROW_ON_ERROR);$r=$published[$row['id']];$public=$r['public_payload']===null?null:json_decode($r['public_payload'],true,64,JSON_THROW_ON_ERROR);$eligible=fm_eligible($row,$sup[$row['supplierId']]??[]);$candidate=$eligible?fm_public($row,$sup[$row['supplierId']],(array)$v['assets']):null;
 $items[]=['id'=>$row['id'],'title'=>(object)$row['title'],'publicTitle'=>$public===null?null:(object)$public['title'],'publicReference'=>$public===null?null:($public['reference']??$public['slug']),'reference'=>$row['reference']??$row['slug'],'published'=>$public!==null,'pending'=>$public===null||$candidate===null||!fm_same_public(fm_json($candidate),$r['public_payload']),'eligible'=>$eligible,'demo'=>(bool)($row['isDemo']??false),'revision'=>(int)$r['revision'],'updatedAt'=>$r['updated_at'],'details'=>['category'=>$row['category']??'','supplier'=>$sup[$row['supplierId']]['name']??'','price'=>$row['price']??null,'hasImage'=>!empty($row['media']['cover'])],'publicDetails'=>$public===null?null:['category'=>$public['category']??'','supplier'=>$public['supplier']['name']??'','price'=>$public['price']??null,'cover'=>$public['media']['cover']??'']];}
 return ['revision'=>$v['revision'],'items'=>$items];
}
function fm_distribution(PDO $db,array $request,string $dir,string $project): array{
 fm_check(!array_diff(array_keys($request),['expectedRevision','ids','action'])&&array_key_exists('expectedRevision',$request));$ids=fm_list($request['ids']??null,500);fm_check(count($ids)>0&&count(array_unique($ids,SORT_REGULAR))===count($ids));foreach($ids as $id)fm_check(fm_id($id));$action=$request['action']??null;fm_check(in_array($action,['distribute','unpublish'],true));
 $db->exec('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');$db->beginTransaction();$v=fm_snapshot($db);$db->commit();fm_check($request['expectedRevision']===$v['revision'],'REVISION_CONFLICT');
 if($action==='unpublish')foreach($ids as $id)fm_check(in_array($id,$v['publishedIds'],true),'NOT_PUBLISHED');
 $body=['projectId'=>$project,'catalog'=>$v['catalog'],'assets'=>$v['assets'],'expectedRevision'=>$v['revision'],'publishIds'=>$action==='distribute'?$ids:[],'unpublishIds'=>$action==='unpublish'?$ids:[]];$raw=fm_json($body);return fm_commit($db,json_decode($raw,true,64,JSON_THROW_ON_ERROR),$dir,$project,json_decode($raw,false,64,JSON_THROW_ON_ERROR));
}
function fm_read(int $limit): string{$body=file_get_contents('php://input',false,null,0,$limit+1);fm_check(is_string($body)&&strlen($body)<=$limit,'BODY_TOO_LARGE');return $body;}
function fm_main(): never{
 $db=null;try{
  $route=$_GET['route']??'';$method=$_SERVER['REQUEST_METHOD']??'';$routes=['health'=>'GET','snapshot'=>'GET','asset'=>'GET','media'=>'GET','upload'=>'POST','commit'=>'POST','register'=>'GET','distribution'=>'POST'];if(!is_string($route)||!isset($routes[$route]))fm_reply(404,['error'=>'ROUTE']);if($method!==$routes[$route]){header('Allow: '.$routes[$route]);fm_reply(405,['error'=>'METHOD']);}
  $storage=fm_dir(dirname(__DIR__,2).'/storage/furniture-service');$file=$storage.'/config.json';fm_check(is_file($file)&&!is_link($file)&&realpath($file)===$file,'CONFIG');$c=json_decode(file_get_contents($file),true,16,JSON_THROW_ON_ERROR);fm_check(($c['service']??null)==='furniture'&&($c['host']??null)==='mysql-cbpms.alwaysdata.net'&&($c['database']??null)==='cbpms_furniture_dev','CONFIG');
  if($route!=='media'){$token=$_SERVER['HTTP_X_WSET_TOKEN']??'';if(!is_string($token)||!preg_match('/^[a-f0-9]{64}$/D',$token)||!hash_equals($c['token_hash'],hash('sha256',$token)))fm_reply(401,['error'=>'AUTH']);if(($_SERVER['HTTP_X_WSET_PROJECT']??'')!==$c['projectId'])fm_reply(403,['error'=>'PROJECT_BINDING']);}
  $db=new PDO('mysql:host='.$c['host'].';port='.(int)($c['port']??3306).';dbname='.$c['database'].';charset=utf8mb4',$c['username'],$c['password'],[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_EMULATE_PREPARES=>false,PDO::ATTR_TIMEOUT=>5]);
  if(!in_array($route,['commit','distribution'],true))$db->exec('SET SESSION TRANSACTION READ ONLY');$m=$db->query('SELECT service,project_id,schema_version,install_state FROM cs_meta WHERE id=1')->fetch(PDO::FETCH_ASSOC);fm_check($m&&$m['service']==='furniture'&&$m['project_id']===$c['projectId']&&(int)$m['schema_version']===1&&$m['install_state']==='ready','SCHEMA');
  if($route==='health')fm_reply(200,['service'=>'furniture','version'=>'1.2.3','projectId'=>$m['project_id'],'schemaVersion'=>1]);
  if($route==='snapshot'){$db->exec('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');$db->beginTransaction();$v=fm_snapshot($db);$db->commit();fm_reply(200,$v);}
  if($route==='register'){$db->exec('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');$db->beginTransaction();$v=fm_register($db);$db->commit();fm_reply(200,$v);}
  $dir=fm_dir($storage.'/media',in_array($route,['upload','commit','distribution'],true));
  if($route==='distribution')fm_reply(200,fm_distribution($db,fm_object(json_decode(fm_read(65536),true,16,JSON_THROW_ON_ERROR)),$dir,$m['project_id']));
  if($route==='commit'){$raw=fm_read(FM_LIMIT);$body=fm_object(json_decode($raw,true,64,JSON_THROW_ON_ERROR));$original=json_decode($raw,false,64,JSON_THROW_ON_ERROR);fm_reply(200,fm_commit($db,$body,$dir,$m['project_id'],$original));}
  $asset=$_GET['asset']??'';$path=fm_file($dir,$asset);
  $ext=pathinfo($asset,PATHINFO_EXTENSION);$mime=['webp'=>'image/webp','jpg'=>'image/jpeg','jpeg'=>'image/jpeg','png'=>'image/png','avif'=>'image/avif'][$ext];
  if($route==='upload'){$bytes=fm_read(FM_ASSET_LIMIT);fm_check(hash_equals(substr($asset,0,64),hash('sha256',$bytes)),'ASSET_HASH');$info=@getimagesizefromstring($bytes);fm_check($info&&$info['mime']===$mime&&$info[0]>0&&$info[1]>0&&$info[0]*$info[1]<=100000000,'ASSET_TYPE');if(!fm_exists($path,$asset)){$tmp=tempnam($dir,'.asset-');fm_check($tmp!==false,'ASSET_WRITE');try{fm_check(file_put_contents($tmp,$bytes)===strlen($bytes)&&chmod($tmp,0600),'ASSET_WRITE');if(!@link($tmp,$path))fm_check(fm_exists($path,$asset),'ASSET_CONFLICT');}finally{@unlink($tmp);}}fm_reply(200,['asset'=>$asset]);}
  if($route==='media'){// Exact content-addressed URL must occur in a currently published public projection.
   $q=fm_exec($db,"SELECT e.id FROM cs_entries e JOIN cs_media m ON m.entry_id=e.id WHERE e.status='published' AND e.is_demo=0 AND e.public_payload IS NOT NULL AND m.kind='public' AND m.path=? LIMIT 1",[$asset]);if($q->fetchColumn()===false)fm_reply(404,['error'=>'NOT_FOUND']);
  }else{$ptr=fm_pointer($db);if(!in_array($asset,$ptr['assets']??[],true))fm_reply(404,['error'=>'NOT_FOUND']);}
  if(!fm_exists($path,$asset))fm_reply(404,['error'=>'NOT_FOUND']);header('Content-Type: '.$mime);header('Content-Length: '.filesize($path));readfile($path);exit;
 }catch(Throwable $e){if($db&&$db->inTransaction())$db->rollBack();$code=$e instanceof DomainException?$e->getMessage():'SERVICE_UNAVAILABLE';fm_reply($code==='REVISION_CONFLICT'?409:($e instanceof DomainException?400:503),['error'=>$code]);}
}
// Unit tests may load functions via CLI. The deployed web gateway always runs fm_main.
if(PHP_SAPI!=='cli'||!defined('FM_TEST_ONLY'))fm_main();
