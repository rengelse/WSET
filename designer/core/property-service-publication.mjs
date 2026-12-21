/** Public gateway and guarded private runtime recovery. Secrets are never included. */
import {createHash} from 'node:crypto';
import {posix as p} from 'node:path';
import {preparePropertyRecovery} from './property-service-recovery.mjs';
import {DEFAULT_IMPORT_TARGETS} from './import-storage-layout.mjs';
export const propertyGatewayPath='api/property-v2/index.php';
const previousGateway=Buffer.from(String.raw`<?php
declare(strict_types=1);
// WSET native Property Service gateway v1
ini_set('display_errors', '0');
ini_set('log_errors', '1');
$account = dirname(__DIR__, 3);
$runtime = $account . '/app/property-service/api.php';
try {
    if (!is_file($runtime) || !is_readable($runtime)) {
        throw new \RuntimeException('Property Service unavailable');
    }
    require_once $runtime;
    \Wset\Property\serve();
} catch (\Throwable $error) {
    http_response_code(503);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store, private');
    header('X-Content-Type-Options: nosniff');
    echo '{"success":false,"error":{"code":"SERVICE_UNAVAILABLE","message":"Property Service is not installed or unavailable.","retryable":true}}';
}
`);
export const propertyGateway=Buffer.from(String.raw`<?php
declare(strict_types=1);
// WSET native Property Service gateway v2
ini_set('display_errors', '0');
ini_set('log_errors', '1');
$account = dirname(__DIR__, 3);
$runtime = $account . '/app/property-service/api.php';
$code = 'SERVICE_NOT_INSTALLED';
try {
    if (is_link(dirname($runtime)) || is_link($runtime) || !is_file($runtime) || !is_readable($runtime)) {
        throw new \RuntimeException('Property Service unavailable');
    }
    $code = 'SERVICE_BOOT_FAILED';
    require_once $runtime;
    \Wset\Property\serve();
} catch (\Throwable $error) {
    error_log('WSET Property Service gateway: '.$code.' '.get_class($error).' '.basename($error->getFile()).':'.$error->getLine());
    http_response_code(503);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store, private');
    header('X-Content-Type-Options: nosniff');
    echo json_encode(['success'=>false,'error'=>['code'=>$code,'message'=>'Property Service unavailable.','retryable'=>true]]);
}
`);
const sha=b=>createHash('sha256').update(b).digest('hex');
export function assertPropertyGateway(pub,{required=false}={}){
 for(const [name,bytes] of pub)if(/^api\/property-v2(?:\/|$)/i.test(name)){
  if(name==='api/property-v2/'&&bytes.length===0)continue;
  if(name!==propertyGatewayPath||!bytes.equals(propertyGateway))throw Error('Ukjent Property Service API-inngang: '+name);
 }
 if(required&&!pub.get(propertyGatewayPath)?.equals(propertyGateway))throw Error('Property Service API-inngang mangler. Generer nettsiden på nytt.');
}
export function addPropertyGateway(pub,manifest){
 assertPropertyGateway(pub);const files=new Map(pub);files.set(propertyGatewayPath,propertyGateway);
 const next={...manifest,files:{...manifest.files,[propertyGatewayPath]:sha(propertyGateway)}};
 files.set('cbpm-publication-manifest.json',Buffer.from(JSON.stringify(next,null,2)+'\n'));
 return {files,manifest:next};
}
// Configuration metadata only; runtime hashes may be inspected during recovery. Never download credentials.
// Existing gateway is replaced only if it is our exact version or the simple
// previous bootstrap for this same account. Unknown custom gateways fail closed.
export async function preflightPropertyGateway(session,plan,{remoteEntry,remoteBytes,local,allowDevelopmentRecovery=false,requestInstallation}){
 if(!plan.nativeProperty)return plan;
 const dest=p.join(plan.web,propertyGatewayPath),row=plan.rows.find(r=>r.dest===dest);
 if(!row||row.type!=='file'||!row.bytes.equals(propertyGateway))throw Error('Native publisering mangler godkjent API-inngang.');
 plan=await preparePropertyRecovery(session,plan,{remoteEntry,remoteBytes,local,allowDevelopmentRecovery,requestInstallation});
 let exists=true;
 for(const dir of ['api','api/property-v2']){const e=await remoteEntry(session,p.join(plan.web,dir));if(!e){exists=false;break;}if(e.type!=='directory')throw Error('Utrygg Property Service API-mappe: '+dir);}
 const old=exists?await remoteBytes(session,dest,local,65536,plan.account):null;
 if(old&&!old.equals(propertyGateway)&&!old.equals(previousGateway)){
  const compact=old.toString('utf8').replace(/\s+/g,'');
  const prior=`<?phpdeclare(strict_types=1);require_once'${p.join(plan.account,'app/property-service/api.php')}';\\Wset\\Property\\serve();`.replace(/\s+/g,'');
  const relative=String.raw`<?phpdeclare(strict_types=1);require_oncedirname(__DIR__,3).'/app/property-service/api.php';\Wset\Property\serve();`;
  if(compact!==prior&&compact!==relative)throw Error('Eksisterende Property Service API-inngang er ikke gjenkjent. Beholdt uendret; avklar separat før publisering.');
 }
 return {...plan,rows:plan.rows.map(r=>r===row?{...r,expectedHash:old?sha(old):null}:r)};
}

/** Website/furniture/rental publication must never publish legacy property XML or operator status. */
export function isolateNativePublicationRows(plan){
 const targets=plan.importTargets||DEFAULT_IMPORT_TARGETS;
 return plan.rows.filter(row=>{
  const cat=['New','Existing'].find(c=>p.dirname(row.dest)===p.join(plan.account,targets[c]));
  if(!cat||row.type==='directory')return true;
  const file=p.basename(row.dest);return !(/\.xml$/i.test(file)||file==='wset-listing-status.json');
 });
}
