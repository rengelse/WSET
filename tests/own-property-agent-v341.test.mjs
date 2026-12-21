import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const php=fileURLToPath(new URL('../designer/runtime/property-service/',import.meta.url));
test('own agent ID: opt-in only, strict validation, backward-compatible overlay and public detail only',()=>{
 const r=spawnSync('php',['-r',`require $argv[1].'original-workspace.php';require_once $argv[1].'public-catalogue.php';
 function check($x){if(!$x)throw new RuntimeException('assertion failed');}
 $b=['operation_id'=>'51bc051d-ecd5-4163-be9f-28cc19d85e93','category'=>'Existing','reference'=>'WSET-0123456789ABCDEF','fields'=>[],'marking'=>['status'=>'available','visible'=>true],'publish'=>false];
 $saved=['agent_id'=>'emma-garcia'];
 $old=\\Wset\\Property\\originalOwnInput($b);check(!array_key_exists('agent_id',$old['patch']));check(\\Wset\\Property\\overlay($saved,$old['patch'])===$saved);
 foreach(['emma-garcia',null] as $id){$b['fields']['agent_id']=$id;$in=\\Wset\\Property\\originalOwnInput($b);check(array_key_exists('agent_id',$in['patch']));check(\\Wset\\Property\\overlay($saved,$in['patch'])['agent_id']===$id);}
 foreach(['',[],true,'../bad','<script>',str_repeat('a',192)] as $id){$b['fields']['agent_id']=$id;try{\\Wset\\Property\\originalOwnInput($b);throw new RuntimeException('invalid accepted');}catch(\\Wset\\Property\\Failure $e){check($e->errorCode==='INPUT_INVALID');}}
 try{\\Wset\\Property\\manualFields(['agent_id'=>'emma-garcia']);throw new RuntimeException('imported edit accepted');}catch(\\Wset\\Property\\Failure $e){check($e->errorCode==='INPUT_INVALID');}
 $p=['origin'=>'own','property_id'=>'1','category'=>'Existing','lifecycle'=>'available','visible'=>1,'fields_json'=>json_encode($saved),'reference'=>'R1','price'=>'200000','currency'=>'EUR'];$c=['base_url'=>'https://example.test'];
 check(\\Wset\\Property\\publicCatalogueProjectRow($p,$c,'no','no',true)['agent_id']==='emma-garcia');check(!isset(\\Wset\\Property\\publicCatalogueProjectRow($p,$c)['agent_id']));
 foreach([['visible'=>0],['lifecycle'=>'draft']] as $patch)check(\\Wset\\Property\\publicCatalogueProjectRow(array_replace($p,$patch),$c,'no','no',true)===null);
 check(!isset(\\Wset\\Property\\publicCatalogueProjectRow(array_replace($p,['origin'=>'feed']),$c,'no','no',true)['agent_id']));check(!isset(\\Wset\\Property\\publicCatalogueProjectRow(array_replace($p,['fields_json'=>'{"agent_id":null}']),$c,'no','no',true)['agent_id']));
 echo 'PASS';`,php],{encoding:'utf8'});assert.equal(r.status,0,r.stderr+r.stdout);assert.equal(r.stdout,'PASS');
});
