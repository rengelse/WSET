/** Profile-based bootstrap. No credentials in website archives or diagnostics. */
import {createHash,randomBytes} from 'node:crypto';
import {databaseTarget,serviceWeb} from './service-target.mjs';
import {endpoint} from './property-service-client.mjs';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const newInstallToken=()=>randomBytes(32).toString('hex');
export function validateInstallationInput(input){
 const row=databaseTarget(input?.row,{password:true}),url=endpoint(input.url),web=serviceWeb(input.account,input.web);
 if(typeof input.token!=='string'||!/^[0-9a-f]{64}$/.test(input.token)||!uuid.test(input.projectId||'')||typeof input.initializeEmpty!=='boolean'||(input.expectedProjectId!=null&&!uuid.test(input.expectedProjectId)))throw Error('Ugyldig databaseopplysninger eller prosjektbinding.');
 return {row,url,web,account:input.account,token:input.token,projectId:input.projectId,expectedProjectId:input.expectedProjectId??null,initializeEmpty:input.initializeEmpty};
}
// Executed over the verified SSH session, before any remote upload. Static shell command; input only on stdin.
export const inspectPhp=String.raw`ini_set('display_errors','0');ini_set('log_errors','0');
try {
 $v=json_decode(stream_get_contents(STDIN,8193),true,16,JSON_THROW_ON_ERROR);
 if(!is_array($v)||!preg_match('/^[a-zA-Z0-9][a-zA-Z0-9.-]{0,252}$/D',$v['host']??'')||!is_int($v['port']??null)||$v['port']<1||$v['port']>65535||!preg_match('/^[a-zA-Z0-9_.-]{1,64}$/D',$v['database']??'')||!preg_match('/^[a-zA-Z0-9_.-]{1,106}$/D',$v['username']??'')||!is_string($v['password']??null))throw new Exception('INPUT');
 if(!extension_loaded('pdo_mysql')){echo '{"ok":false,"code":"PDO_MYSQL_MISSING"}';exit;}
 $d=new PDO('mysql:host='.$v['host'].';port='.$v['port'].';dbname='.$v['database'].';charset=utf8mb4',$v['username'],$v['password'],[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_TIMEOUT=>5,PDO::ATTR_EMULATE_PREPARES=>false]);
 $d->exec('SET SESSION TRANSACTION READ ONLY');
 if($d->query('SELECT DATABASE()')->fetchColumn()!==$v['database']||stripos($d->query('SELECT VERSION()')->fetchColumn(),'MariaDB')===false){echo '{"ok":false,"code":"DATABASE_SCOPE"}';exit;}
 $tables=$d->query('SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE()')->fetchAll(PDO::FETCH_COLUMN);
 if(!$tables){echo '{"ok":true,"empty":true}';exit;}
 if(!in_array('ps_meta',$tables,true)){echo '{"ok":false,"code":"DATABASE_NOT_EMPTY"}';exit;}
 $m=$d->query('SELECT project_id,install_state FROM ps_meta WHERE id=1')->fetch(PDO::FETCH_ASSOC);
 if(!$m||$m['install_state']!=='ready'){echo '{"ok":false,"code":"INSTALL_INCOMPLETE"}';exit;}
 echo json_encode(['ok'=>true,'empty'=>false,'projectId'=>$m['project_id']]);
} catch(Throwable $e){echo '{"ok":false,"code":"DATABASE_UNAVAILABLE"}';}`;
export async function prepareInstallation(session,input){
 const v=validateInstallationInput(input);
 if(typeof session.propertyInstallationInspect!=='function')throw Error('Property Service: verifisert SSH med PHP CLI kreves.');
 let result;try{result=JSON.parse((await session.propertyInstallationInspect(Buffer.from(JSON.stringify(v.row)))).toString('utf8'));}catch{throw Error('Property Service: privat databasekontroll kunne ikke fullføres.');}
 if(result?.ok!==true||typeof result.empty!=='boolean')throw Error('Property Service: '+String(result?.code||'INVALID_INSPECTION').replace(/[^A-Z0-9_]/g,'')+'. Ingen filer eller data er endret.');
 if(result.empty&&!v.initializeEmpty)throw Error('Property Service: DATABASE_EMPTY. Velg eksplisitt opprettelse av tabeller dersom databasen skal være ny.');
 if(!result.empty&&(!uuid.test(result.projectId||'')||result.projectId!==(v.expectedProjectId??v.projectId)))throw Error('Property Service: SCHEMA_BINDING. Eksisterende database tilhører ikke tidligere tilknyttet register.');
 const projectId=result.empty?v.projectId:result.projectId;
 const config={project_id:projectId,db_host:v.row.host,db_port:v.row.port,db_name:v.row.database,db_user:v.row.username,db_password:v.row.password,base_url:new URL(v.url).origin,docroot:v.web,token_hash:createHash('sha256').update(v.token).digest('hex')};
 return {bytes:Buffer.from(JSON.stringify(config,null,2)+'\n'),token:v.token,projectId,initialize:result.empty,url:v.url};
}
