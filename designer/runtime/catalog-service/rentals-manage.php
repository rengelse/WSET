<?php
// Rental Service 1.2.3. Installed alongside the immutable 1.0.0 read gateway.
declare(strict_types=1);
ini_set('display_errors','0');ini_set('log_errors','0');umask(0077);
header('Cache-Control: no-store');header('X-Content-Type-Options: nosniff');
const RM_POINTER='00000000-0000-4000-8000-000000000001';
const RM_LIMIT=8388608;
const RM_ASSET_LIMIT=15728640;
const RM_ROUTE='/api/rentals-v1/manage.php?route=media&asset=';
function rm_json($v): string{return json_encode($v,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES);}
function rm_reply(int $code,array $body): never{http_response_code($code);header('Content-Type: application/json; charset=utf-8');echo rm_json($body);exit;}
function rm_fail(string $code): never{throw new DomainException($code);}
function rm_check(bool $ok,string $code='INVALID_INPUT'): void{if(!$ok)rm_fail($code);}
function rm_id($v): bool{return is_string($v)&&preg_match('/^[a-zA-Z0-9_.-]{1,128}$/D',$v)===1;}
function rm_list($v,int $max): array{rm_check(is_array($v)&&array_is_list($v)&&count($v)<=$max);return $v;}
function rm_object($v): array{rm_check(is_array($v)&&(!array_is_list($v)||$v===[]));return $v;}
function rm_asset($v): bool{return is_string($v)&&preg_match('/^[a-f0-9]{64}\.(?:webp|png|jpg|jpeg|avif)$/D',$v)===1;}
function rm_dir(string $p,bool $create=false): string{if($create&&!file_exists($p)&&!is_link($p))@mkdir($p,0700);rm_check(is_dir($p)&&!is_link($p)&&realpath($p)===$p,'UNSAFE_PATH');return $p;}
function rm_file(string $dir,string $asset): string{rm_check(rm_asset($asset));return $dir.'/'.$asset;}
function rm_exists(string $path,string $asset): bool{return is_file($path)&&!is_link($path)&&realpath($path)===$path&&filesize($path)<=RM_ASSET_LIMIT&&hash_equals(substr($asset,0,64),hash_file('sha256',$path));}
function rm_keys(array $v,array $allowed): void{rm_check(!array_diff(array_keys($v),$allowed));}
function rm_text($v,int $max,bool $required=true): string{rm_check(is_string($v)&&strlen($v)<=$max*4&&preg_match('//u',$v)===1&&preg_match_all('/./us',$v)+preg_match_all('/[\x{10000}-\x{10FFFF}]/u',$v)<=$max&&!preg_match('/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/',$v)&&(!$required||trim($v)!==''));return $v;}
function rm_local($v,int $max,bool $required=true): array{$v=rm_object($v);rm_check(count($v)<=40&&(!$required||count($v)>0));foreach($v as $lang=>$text){rm_check(is_string($lang)&&strlen($lang)<=16&&preg_match('/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/D',$lang));rm_text($text,$max,$required);}return $v;}
function rm_num($v,float $min,float $max,bool $integer=false): void{rm_check((is_int($v)||is_float($v))&&is_finite((float)$v)&&$v>=$min&&$v<=$max&&(!$integer||floor($v)==$v));}
function rm_portable($v): bool{return !preg_match('/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/iD',$v);}
function rm_media_refs(array $p): array{$media=rm_object($p['media']??null);rm_keys($media,['cover','gallery']);$gallery=rm_list($media['gallery']??null,50);$seen=[];$out=[];foreach([$media['cover']??null,...$gallery] as $i=>$src){if($i===0&&$src==='')continue;rm_check(is_string($src)&&preg_match('~^images/'.preg_quote($p['id'],'~').'/([a-zA-Z0-9][a-zA-Z0-9_-]{0,119}\.(?:webp|png|jpg|jpeg|avif))$~iD',$src,$m)&&str_starts_with($src,'images/'.$p['id'].'/')&&rm_portable($m[1]),'UNSUPPORTED_MEDIA');if($i){$key=strtolower($src);rm_check(!isset($seen[$key]));$seen[$key]=true;}$out[]=['src'=>$src,'kind'=>$i?'gallery':'cover','order'=>max(0,$i-1)];}return $out;}
function rm_validate(array $catalog,array $assets): array{
 rm_keys($catalog,['format','version','rentals']);rm_check(($catalog['format']??null)==='wset-rental-catalog-v1'&&($catalog['version']??null)===1&&strlen(rm_json($catalog))<=2097152&&count($assets)<=25500);$rows=[];$ids=[];$slugs=[];$refs=[];$references=[];
 foreach(rm_list($catalog['rentals']??null,500) as $p){$p=rm_object($p);rm_keys($p,['id','slug','reference','isDemo','status','title','description','type','town','province','country','guests','beds','baths','areaM2','price','media','amenities','houseRules']);$id=$p['id']??null;$slug=$p['slug']??null;$ref=rm_text($p['reference']??null,80,false);
  rm_check(is_string($id)&&preg_match('/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/D',$id)&&rm_portable($id)&&is_string($slug)&&strlen($slug)<=100&&($slug===''||preg_match('/^[a-z0-9]+(?:-[a-z0-9]+)*$/D',$slug))&&!isset($ids[strtolower($id)])&&($slug===''||!isset($slugs[$slug]))&&($ref===''||!isset($references[strtolower($ref)])));$ids[strtolower($id)]=true;if($slug!=='')$slugs[$slug]=true;if($ref!=='')$references[strtolower($ref)]=true;
  rm_check(is_bool($p['isDemo']??null)&&in_array($p['status']??null,['published','draft','disabled'],true));rm_local($p['title']??null,500,false);rm_local($p['description']??null,20000,false);rm_local($p['houseRules']??[],10000,false);
  foreach(['type'=>80,'town'=>120,'province'=>120,'country'=>80] as $k=>$max)rm_text($p[$k]??null,$max,false);foreach(['guests'=>1,'beds'=>0,'baths'=>0,'areaM2'=>1] as $k=>$min){rm_check(array_key_exists($k,$p));if($p[$k]!==null)rm_num($p[$k],$min,$k==='areaM2'?100000:100,$k!=='areaM2');}
  $price=rm_object($p['price']??null);rm_keys($price,['currency','unit','from']);rm_check(($price['currency']??null)==='EUR'&&($price['unit']??null)==='night');rm_check(array_key_exists('from',$price));if($price['from']!==null){rm_num($price['from'],0.01,1000000);rm_check(abs($price['from']*100-round($price['from']*100))<0.000001);}
  $amenities=rm_list($p['amenities']??null,80);$a=[];foreach($amenities as $v){rm_check(is_string($v)&&strlen($v)<=80&&preg_match('/^[a-z0-9]+(?:-[a-z0-9]+)*$/D',$v)&&!isset($a[$v]));$a[$v]=true;}
  foreach(rm_media_refs($p) as $r)$refs[$r['src']]=true;$rows[$id]=$p;
 }
 rm_check(count($assets)===count($refs),'MEDIA_MAP');foreach($refs as $src=>$_)rm_check(rm_asset($assets[$src]??null)&&strtolower(pathinfo($src,PATHINFO_EXTENSION))===pathinfo($assets[$src],PATHINFO_EXTENSION),'MEDIA_MAP');return $rows;
}
function rm_missing(array $p): array{$missing=[];$same=false;foreach($p['title']??[] as $lang=>$t)if(trim($t)!==''&&trim($p['description'][$lang]??'')!=='')$same=true;if(!$same)$missing[]='TITLE_DESCRIPTION';foreach(['slug','reference','type','town','province','country'] as $k)if(trim($p[$k]??'')==='')$missing[]=strtoupper($k);foreach(['guests','beds','baths','areaM2'] as $k)if(($p[$k]??null)===null)$missing[]=strtoupper($k);if(($p['price']['from']??null)===null)$missing[]='PRICE';if(empty($p['media']['cover']))$missing[]='COVER';return $missing;}
function rm_eligible(array $p): bool{return in_array($p['status'],['draft','published'],true)&&$p['isDemo']===false&&!rm_missing($p);}
// The private SQL index needs a unique key even for a blank user-facing slug.
function rm_storage_slug(array $p): string{return $p['slug']!==''?$p['slug']:'~draft-'.hash('sha256',$p['id']);}
function rm_public(array $p,array $assets): array{rm_check(rm_eligible($p),'NOT_PUBLISHABLE');$out=[];foreach(['id','slug','reference','title','description','type','town','province','country','guests','beds','baths','areaM2','price','amenities','houseRules'] as $k)if(array_key_exists($k,$p))$out[$k]=$p[$k];foreach(['title','description','houseRules'] as $k)$out[$k]=(object)($out[$k]??[]);$out['status']='published';$out['isDemo']=false;$img=fn($src)=>RM_ROUTE.$assets[$src];$out['media']=['cover'=>$img($p['media']['cover']),'gallery'=>array_map($img,$p['media']['gallery'])];return $out;}
function rm_exec(PDO $db,string $sql,array $params=[]): PDOStatement{$q=$db->prepare($sql);$q->execute($params);return $q;}
function rm_pointer(PDO $db): ?array{$raw=rm_exec($db,'SELECT summary FROM cs_imports WHERE id=?',[RM_POINTER])->fetchColumn();return $raw===false?null:json_decode($raw,true,64,JSON_THROW_ON_ERROR);}
function rm_snapshot(PDO $db): array{$ptr=rm_pointer($db);$rows=$db->query('SELECT id,payload,(public_payload IS NOT NULL) AS published FROM cs_entries ORDER BY id')->fetchAll(PDO::FETCH_ASSOC);rm_check($ptr!==null||!$rows,'UNMANAGED_DATABASE');$catalog=['format'=>'wset-rental-catalog-v1','version'=>1,'rentals'=>array_map(fn($r)=>json_decode($r['payload'],false,64,JSON_THROW_ON_ERROR),$rows)];return ['revision'=>$ptr['revision']??null,'catalog'=>$catalog,'assets'=>(object)($ptr['assets']??[]),'publishedIds'=>array_values(array_map(fn($r)=>$r['id'],array_filter($rows,fn($r)=>(int)$r['published']===1)))];}
function rm_publication(?string $previous,bool $demo,bool $withdraw,bool $publish,callable $project): ?string{
 rm_check(!($withdraw&&$publish)&&!($demo&&$publish)&&(!$demo||$previous===null||$withdraw),'PUBLISHED_DEMO');if($withdraw)return null;if($publish)return $project();return $previous;
}
function rm_commit(PDO $db,array $body,string $dir,string $project,object $original): array{
 rm_keys($body,['projectId','catalog','assets','expectedRevision','publishIds','unpublishIds']);rm_check(($body['projectId']??null)===$project,'PROJECT_BINDING');$catalog=rm_object($body['catalog']??null);$assets=rm_object($body['assets']??null);$rows=rm_validate($catalog,$assets);$raw=[];foreach($original->catalog->rentals as $p)$raw[$p->id]=$p;
 $withdraw=rm_list($body['unpublishIds']??[],500);$publish=rm_list($body['publishIds']??null,500);foreach($withdraw as $id)rm_check(is_string($id)&&isset($rows[$id])&&!in_array($id,$publish,true));$selected=[];foreach($publish as $id){rm_check(is_string($id)&&isset($rows[$id])&&!isset($selected[$id])&&rm_eligible($rows[$id]),'NOT_PUBLISHABLE');$selected[$id]=true;}
 foreach(array_unique($assets) as $asset)rm_check(rm_exists(rm_file($dir,$asset),$asset),'MISSING_ASSET');
 $db->beginTransaction();try{
  $db->query('SELECT id FROM cs_meta WHERE id=1 FOR UPDATE')->fetchColumn();$ptr=rm_pointer($db);rm_check($ptr!==null||(int)$db->query('SELECT COUNT(*) FROM cs_entries')->fetchColumn()===0,'UNMANAGED_DATABASE');rm_check(array_key_exists('expectedRevision',$body)&&$body['expectedRevision']===($ptr['revision']??null),'REVISION_CONFLICT');
  // The existing rental manifest has no season-price contract. Never discard future/externally managed rows.
  rm_check((int)$db->query('SELECT COUNT(*) FROM cs_season_prices')->fetchColumn()===0,'SEASON_PRICES_UNSUPPORTED');
  $prior=[];foreach($db->query('SELECT id,slug,status,is_demo,payload,public_payload,revision FROM cs_entries')->fetchAll(PDO::FETCH_ASSOC) as $r)$prior[$r['id']]=$r;
  $publicSlugs=[];foreach($prior as $id=>$old)if($old['public_payload']!==null&&!in_array((string)$id,$publish,true)&&!in_array((string)$id,$withdraw,true)){$slug=json_decode($old['public_payload'],true,64,JSON_THROW_ON_ERROR)['slug'];rm_check(!isset($publicSlugs[$slug]),'PUBLIC_SLUG_CONFLICT');$publicSlugs[$slug]=true;}foreach($publish as $id){$slug=$rows[$id]['slug'];rm_check(!isset($publicSlugs[$slug]),'PUBLIC_SLUG_CONFLICT');$publicSlugs[$slug]=true;}
  foreach($prior as $id=>$old)if(!isset($rows[$id])){rm_check($old['public_payload']===null,'PUBLISHED_DELETE');rm_exec($db,'DELETE FROM cs_entries WHERE id=?',[$id]);}
  // Do not allow a slug swap to overwrite another listing or change identities implicitly.
  foreach($rows as $id=>$p)foreach($prior as $oldId=>$old)if((string)$id!==(string)$oldId&&isset($rows[$oldId])&&rm_storage_slug($p)===$old['slug'])rm_fail('SLUG_CONFLICT');
  foreach($rows as $id=>$p){$old=$prior[$id]??null;$public=rm_publication($old['public_payload']??null,$p['isDemo'],in_array((string)$id,$withdraw,true),isset($selected[$id]),fn()=>rm_json(rm_public(array_replace($p,['status'=>'published']),$assets)));$private=rm_json($raw[$id]);$status=$public!==null?'published':($p['status']==='disabled'?'hidden':'draft');$demo=(int)$p['isDemo'];$refs=rm_media_refs($p);$mediaChanged=false;foreach($refs as $r)if(($ptr['assets'][$r['src']]??null)!==$assets[$r['src']])$mediaChanged=true;
   if($old&&$old['payload']===$private&&$old['public_payload']===$public&&$old['status']===$status&&(int)$old['is_demo']===$demo&&!$mediaChanged)continue;
   if($old){rm_exec($db,'UPDATE cs_entries SET slug=?,status=?,is_demo=?,payload=?,public_payload=?,revision=revision+1 WHERE id=?',[rm_storage_slug($p),$status,$demo,$private,$public,$id]);foreach(['cs_translations','cs_media','cs_amenities'] as $table)rm_exec($db,'DELETE FROM '.$table.' WHERE entry_id=?',[$id]);}else rm_exec($db,'INSERT INTO cs_entries (id,slug,status,is_demo,payload,public_payload,revision) VALUES (?,?,?,?,?,?,1)',[$id,rm_storage_slug($p),$status,$demo,$private,$public]);
   $langs=[];foreach(['title','description','houseRules'] as $k)foreach($p[$k]??[] as $lang=>$value)$langs[$lang][$k]=$value;foreach($langs as $lang=>$payload)rm_exec($db,'INSERT INTO cs_translations (entry_id,locale,payload) VALUES (?,?,?)',[$id,$lang,rm_json($payload)]);
   foreach($refs as $i=>$r)rm_exec($db,'INSERT INTO cs_media (entry_id,media_id,path,kind,sort_order,payload) VALUES (?,?,?,?,?,?)',[$id,'media-'.$i,$assets[$r['src']],$r['kind'],$r['order'],rm_json($r)]);
   if($public!==null){$projection=json_decode($public,true,64,JSON_THROW_ON_ERROR);$urls=[$projection['media']['cover'],...$projection['media']['gallery']];$j=0;foreach(array_unique($urls) as $url){rm_check(str_starts_with($url,RM_ROUTE)&&rm_asset(substr($url,strlen(RM_ROUTE))),'PUBLIC_MEDIA');$asset=substr($url,strlen(RM_ROUTE));rm_exec($db,'INSERT INTO cs_media (entry_id,media_id,path,kind,sort_order,payload) VALUES (?,?,?,?,?,?)',[$id,'public-'.$j,$asset,'public',$j++,rm_json(['url'=>$url])]);}}
   foreach($p['amenities'] as $v)rm_exec($db,'INSERT INTO cs_amenities (entry_id,amenity) VALUES (?,?)',[$id,$v]);
  }
  $revision=bin2hex(random_bytes(32));$hash=hash('sha256',rm_json($original->catalog));$summary=['revision'=>$revision,'assets'=>(object)$assets];rm_exec($db,'INSERT INTO cs_imports (id,source_hash,state,summary) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE source_hash=VALUES(source_hash),summary=VALUES(summary)',[RM_POINTER,$hash,'snapshot',rm_json($summary)]);
  $hex=bin2hex(random_bytes(16));$uuid=substr($hex,0,8).'-'.substr($hex,8,4).'-'.substr($hex,12,4).'-'.substr($hex,16,4).'-'.substr($hex,20);rm_exec($db,'INSERT INTO cs_imports (id,source_hash,state,summary) VALUES (?,?,?,?)',[$uuid,$hash,'committed',rm_json(['revision'=>$revision,'rentals'=>count($rows),'publishIds'=>$publish,'unpublishIds'=>$withdraw])]);
  $published=$db->query("SELECT id FROM cs_entries WHERE status='published' AND is_demo=0 AND public_payload IS NOT NULL ORDER BY id")->fetchAll(PDO::FETCH_COLUMN);$db->commit();return ['revision'=>$revision,'publishedIds'=>$published,'rentals'=>count($rows)];
 }catch(Throwable $e){if($db->inTransaction())$db->rollBack();throw $e;}
}
function rm_canonical($v){if(is_object($v)){$fields=get_object_vars($v);ksort($fields,SORT_STRING);foreach($fields as $k=>$x)$fields[$k]=rm_canonical($x);return (object)$fields;}if(is_array($v))return array_map('rm_canonical',$v);return $v;}
function rm_same_public(string $a,string $b): bool{return rm_json(rm_canonical(json_decode($a,false,64,JSON_THROW_ON_ERROR)))===rm_json(rm_canonical(json_decode($b,false,64,JSON_THROW_ON_ERROR)));}
function rm_register(PDO $db): array{
 $v=rm_snapshot($db);
 $published=[];foreach($db->query('SELECT id,public_payload,revision,updated_at FROM cs_entries ORDER BY id')->fetchAll(PDO::FETCH_ASSOC) as $r)$published[$r['id']]=$r;
 $items=[];foreach($v['catalog']['rentals'] as $obj){$row=json_decode(rm_json($obj),true,64,JSON_THROW_ON_ERROR);$r=$published[$row['id']];$public=$r['public_payload']===null?null:json_decode($r['public_payload'],true,64,JSON_THROW_ON_ERROR);$eligible=rm_eligible($row);$candidate=$eligible?rm_public(array_replace($row,['status'=>'published']),(array)$v['assets']):null;
 $items[]=['id'=>$row['id'],'title'=>(object)$row['title'],'publicTitle'=>$public===null?null:(object)$public['title'],'publicReference'=>$public===null?null:($public['reference']??$public['slug']),'reference'=>$row['reference']??$row['slug'],'published'=>$public!==null,'pending'=>$public===null||$candidate===null||!rm_same_public(rm_json($candidate),$r['public_payload']),'eligible'=>$eligible,'demo'=>(bool)($row['isDemo']??false),'revision'=>(int)$r['revision'],'updatedAt'=>$r['updated_at'],'details'=>['category'=>$row['type']??'','town'=>$row['town']??'','beds'=>$row['beds']??null,'guests'=>$row['guests']??null,'price'=>$row['price']??null,'hasImage'=>!empty($row['media']['cover'])],'publicDetails'=>$public===null?null:['category'=>$public['type']??'','town'=>$public['town']??'','beds'=>$public['beds']??null,'guests'=>$public['guests']??null,'price'=>$public['price']??null,'cover'=>$public['media']['cover']??'']];}
 return ['revision'=>$v['revision'],'items'=>$items];
}
function rm_distribution(PDO $db,array $request,string $dir,string $project): array{
 rm_check(!array_diff(array_keys($request),['expectedRevision','ids','action'])&&array_key_exists('expectedRevision',$request));$ids=rm_list($request['ids']??null,500);rm_check(count($ids)>0&&count(array_unique($ids,SORT_REGULAR))===count($ids));foreach($ids as $id)rm_check(rm_id($id));$action=$request['action']??null;rm_check(in_array($action,['distribute','unpublish'],true));
 $db->exec('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');$db->beginTransaction();$v=rm_snapshot($db);$db->commit();rm_check($request['expectedRevision']===$v['revision'],'REVISION_CONFLICT');
 if($action==='unpublish')foreach($ids as $id)rm_check(in_array($id,$v['publishedIds'],true),'NOT_PUBLISHED');
 $body=['projectId'=>$project,'catalog'=>$v['catalog'],'assets'=>$v['assets'],'expectedRevision'=>$v['revision'],'publishIds'=>$action==='distribute'?$ids:[],'unpublishIds'=>$action==='unpublish'?$ids:[]];$raw=rm_json($body);return rm_commit($db,json_decode($raw,true,64,JSON_THROW_ON_ERROR),$dir,$project,json_decode($raw,false,64,JSON_THROW_ON_ERROR));
}
function rm_read(int $limit): string{$body=file_get_contents('php://input',false,null,0,$limit+1);rm_check(is_string($body)&&strlen($body)<=$limit,'BODY_TOO_LARGE');return $body;}
function rm_main(): never{
 $db=null;try{
  $route=$_GET['route']??'';$method=$_SERVER['REQUEST_METHOD']??'';$routes=['health'=>'GET','snapshot'=>'GET','asset'=>'GET','media'=>'GET','upload'=>'POST','commit'=>'POST','register'=>'GET','distribution'=>'POST'];if(!is_string($route)||!isset($routes[$route]))rm_reply(404,['error'=>'ROUTE']);if($method!==$routes[$route]){header('Allow: '.$routes[$route]);rm_reply(405,['error'=>'METHOD']);}
  $storage=rm_dir(dirname(__DIR__,2).'/storage/rentals-service');$file=$storage.'/config.json';rm_check(is_file($file)&&!is_link($file)&&realpath($file)===$file,'CONFIG');$c=json_decode(file_get_contents($file),true,16,JSON_THROW_ON_ERROR);rm_check(($c['service']??null)==='rentals'&&($c['host']??null)==='mysql-cbpms.alwaysdata.net'&&($c['database']??null)==='cbpms_rentals_dev','CONFIG');
  if($route!=='media'){$token=$_SERVER['HTTP_X_WSET_TOKEN']??'';if(!is_string($token)||!preg_match('/^[a-f0-9]{64}$/D',$token)||!hash_equals($c['token_hash'],hash('sha256',$token)))rm_reply(401,['error'=>'AUTH']);if(($_SERVER['HTTP_X_WSET_PROJECT']??'')!==$c['projectId'])rm_reply(403,['error'=>'PROJECT_BINDING']);}
  $db=new PDO('mysql:host='.$c['host'].';port='.(int)($c['port']??3306).';dbname='.$c['database'].';charset=utf8mb4',$c['username'],$c['password'],[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_EMULATE_PREPARES=>false,PDO::ATTR_TIMEOUT=>5]);
  if(!in_array($route,['commit','distribution'],true))$db->exec('SET SESSION TRANSACTION READ ONLY');$m=$db->query('SELECT service,project_id,schema_version,install_state FROM cs_meta WHERE id=1')->fetch(PDO::FETCH_ASSOC);rm_check($m&&$m['service']==='rentals'&&$m['project_id']===$c['projectId']&&(int)$m['schema_version']===1&&$m['install_state']==='ready','SCHEMA');
  if($route==='health')rm_reply(200,['service'=>'rentals','version'=>'1.2.3','projectId'=>$m['project_id'],'schemaVersion'=>1]);
  if($route==='snapshot'){$db->exec('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');$db->beginTransaction();$v=rm_snapshot($db);$db->commit();rm_reply(200,$v);}
  if($route==='register'){$db->exec('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');$db->beginTransaction();$v=rm_register($db);$db->commit();rm_reply(200,$v);}
  $dir=rm_dir($storage.'/media',in_array($route,['upload','commit','distribution'],true));
  if($route==='distribution')rm_reply(200,rm_distribution($db,rm_object(json_decode(rm_read(65536),true,16,JSON_THROW_ON_ERROR)),$dir,$m['project_id']));
  if($route==='commit'){$raw=rm_read(RM_LIMIT);$body=rm_object(json_decode($raw,true,64,JSON_THROW_ON_ERROR));$original=json_decode($raw,false,64,JSON_THROW_ON_ERROR);rm_reply(200,rm_commit($db,$body,$dir,$m['project_id'],$original));}
  $asset=$_GET['asset']??'';$path=rm_file($dir,$asset);
  $ext=pathinfo($asset,PATHINFO_EXTENSION);$mime=['webp'=>'image/webp','jpg'=>'image/jpeg','jpeg'=>'image/jpeg','png'=>'image/png','avif'=>'image/avif'][$ext];
  if($route==='upload'){$bytes=rm_read(RM_ASSET_LIMIT);rm_check(hash_equals(substr($asset,0,64),hash('sha256',$bytes)),'ASSET_HASH');$info=@getimagesizefromstring($bytes);rm_check($info&&$info['mime']===$mime&&$info[0]>0&&$info[1]>0&&$info[0]*$info[1]<=100000000,'ASSET_TYPE');if(!rm_exists($path,$asset)){$tmp=tempnam($dir,'.asset-');rm_check($tmp!==false,'ASSET_WRITE');try{rm_check(file_put_contents($tmp,$bytes)===strlen($bytes)&&chmod($tmp,0600),'ASSET_WRITE');if(!@link($tmp,$path))rm_check(rm_exists($path,$asset),'ASSET_CONFLICT');}finally{@unlink($tmp);}}rm_reply(200,['asset'=>$asset]);}
  if($route==='media'){// Exact content-addressed URL must occur in a currently published public projection.
   $q=rm_exec($db,"SELECT e.id FROM cs_entries e JOIN cs_media m ON m.entry_id=e.id WHERE e.status='published' AND e.is_demo=0 AND e.public_payload IS NOT NULL AND m.kind='public' AND m.path=? LIMIT 1",[$asset]);if($q->fetchColumn()===false)rm_reply(404,['error'=>'NOT_FOUND']);
  }else{$ptr=rm_pointer($db);if(!in_array($asset,$ptr['assets']??[],true))rm_reply(404,['error'=>'NOT_FOUND']);}
  if(!rm_exists($path,$asset))rm_reply(404,['error'=>'NOT_FOUND']);header('Content-Type: '.$mime);header('Content-Length: '.filesize($path));readfile($path);exit;
 }catch(Throwable $e){if($db&&$db->inTransaction())$db->rollBack();$code=$e instanceof DomainException?$e->getMessage():'SERVICE_UNAVAILABLE';rm_reply($code==='REVISION_CONFLICT'?409:($e instanceof DomainException?400:503),['error'=>$code]);}
}
// Unit tests may load functions via CLI. The deployed web gateway always runs rm_main.
if(PHP_SAPI!=='cli'||!defined('RM_TEST_ONLY'))rm_main();
