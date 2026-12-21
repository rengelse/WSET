import {propertyGateway,propertyGatewayPath} from './property-service-publication.mjs';
import {signedRuntimeResult} from './template-property-runtime.mjs';
import {validateSecurityPolicyDescriptor} from './security-server-provision.mjs';
import {writeSafeReport} from './safe-report-write.mjs';
import {verifyProtectedResourceParity} from './publication-layout-integrity.mjs';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {join,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {selectedHybridModule,moduleReference} from './module-library.mjs';
import {SECURITY_ID,SECURITY_FILES,inspectSecurityFiles} from './security-module-contract.mjs';
import {readSafeProjectFile} from './safe-project-path.mjs';
import {readBoundedZipFile,readSafeProjectZipEntries,writeZip} from './project-archive.mjs';
import {buildEnvironment} from './build-trust.mjs';
export const SECURITY_MANIFEST='app/wset-security/publication-manifest.json';
const PUBLIC_MANIFEST='cbpm-publication-manifest.json';
const STRUCTURE='wset-structured-webroot-v1.json';
export const SECURITY_STRUCTURE_METADATA='app/wset-security/'+STRUCTURE;
// This is local publication metadata, not a deployed runtime resource.
export function isLocalSecurityMetadata(name){return name===SECURITY_MANIFEST||name===SECURITY_STRUCTURE_METADATA;}
const sha=b=>createHash('sha256').update(b).digest('hex');
export async function resolveSecurityPayload(libraryRoot,site){
 if(site?.websiteSecurity?.enabled!==true)return null;
 const found=await selectedHybridModule({libraryRoot,id:SECURITY_ID});if(!found)throw Error('Velg godkjent Website Security under Moduler.');
 if(found.publisher)await (await import('./universal-backend.mjs')).assertBackendApproved(libraryRoot,moduleReference(found),found.files,'local-runtime');
 const checked=inspectSecurityFiles([...found.files].map(([n,bytes])=>({name:`modules/${SECURITY_ID}/${n}`,bytes})));return {ref:moduleReference(found),files:checked.files,publisher:found.publisher,libraryRoot};
}
async function checkedPayload(payload){if(payload?.ref?.id!==SECURITY_ID||!(payload.files instanceof Map))throw Error('Website Security: godkjent modul mangler.');const checked=inspectSecurityFiles([...payload.files].map(([n,bytes])=>({name:`modules/${SECURITY_ID}/${n}`,bytes})));if(checked.version!==payload.ref.version)throw Error('Modulversjon avviker.');if(checked.publisher){const {assertPublisherTrusted}=await import('./universal-module-contract.mjs');await assertPublisherTrusted(payload.libraryRoot,checked.publisher,SECURITY_ID);await (await import('./universal-backend.mjs')).assertBackendApproved(payload.libraryRoot,payload.ref,checked.files,'local-runtime');}return checked.files;}
// Runtime code is snapshotted from independently pinned bytes, not an arbitrary ZIP entrypoint.
async function withRuntime(payload,fn){
 const files=await checkedPayload(payload),root=await mkdtemp(join(tmpdir(),'wset-security-'));
 try{const runtime=join(root,'runtime');await mkdir(runtime,{mode:0o700});for(const [n,b] of files){const f=join(runtime,...n.split('/'));await mkdir(dirname(f),{recursive:true});await writeFile(f,b,{flag:'wx',mode:0o600});}return await fn(root,runtime);}finally{await rm(root,{recursive:true,force:true});}
}
function invokePython(runtime,request,timeout=240000,entry=join(runtime,'wset_entry.py')){return new Promise((resolve,reject)=>{
 const win=process.platform==='win32',child=spawn(win?'py':'python3',[...(win?['-3']:[]),'-I','-B',entry],{cwd:runtime,env:buildEnvironment(),windowsHide:true,stdio:['pipe','pipe','ignore']});
 let chunks=[],len=0,done=false;const finish=(e,r)=>{if(done)return;done=true;clearTimeout(timer);e?reject(e):resolve(r);};
 const timer=setTimeout(()=>{child.kill();finish(Error('Website Security: tidsgrense nådd.'));},timeout);
 child.on('error',()=>finish(Error('Website Security krever lokal Python 3.10+ (py -3 på Windows) og Node.js 18+.')));
 child.stdout.on('data',b=>{len+=b.length;if(len>8*1024*1024){child.kill();finish(Error('Website Security: rapport for stor.'));}else chunks.push(b);});
 child.stdin.on('error',()=>{});child.stdin.end(JSON.stringify(request));
 child.on('close',code=>{let r;try{r=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{}if(code!==0||r?.schema!=='wspp-wset-result-v1'||r.operation!==request.operation)return finish(Error('Website Security: kontrollen kunne ikke fullføres. Kontroller Python, Node.js og publiseringspakken.'));finish(null,r);});
});}
const map=b=>new Map(readSafeProjectZipEntries(b,{deployment:true}).map(x=>[x.name,x.bytes]));
/** Exact host-owned API declarations. Unknown files stay undeclared; a
 * declaration is not evidence of effective authentication or methods at runtime.
 * The native runtime handle is issued only by the existing signed loader. */
export function securityApiContracts(pub,{propertyRuntime=null,analyticsPayload=null}={}){
 const contracts={};
 if(pub.get(propertyGatewayPath)?.equals(propertyGateway))contracts[propertyGatewayPath]={access:'protected',methods:['GET','POST']};
 if(propertyRuntime&&signedRuntimeResult(pub,{propertyRuntime}).issues.length===0){
  for(const name of ['api/property/catalogue.php','api/property/image.php'])contracts[name]={access:'public',methods:['GET','HEAD']};
 }
 // Existing Analytics protected-report ABI; its signed/approved inventory
 // is already validated by the analytics assembly stage. No guessing about other endpoints.
 if(analyticsPayload?.publicFiles?.some(f=>f.name==='api/analytics/report.php'))contracts['api/analytics/report.php']={access:'protected',methods:['GET']};
 return contracts;
}
// The signed capability opts into an independent, host-bounded pre-version stage.
const OPTIMIZER_ASSETS=Object.freeze(['css/styles.css','css/designer-sections.css','css/property-modules.css','css/furniture-packages.css','js/site.js','js/property-search.js','js/property-map.js','js/property-detail-map.js','js/furniture-packages.js'].map(n=>'assets/'+n));
export async function optimizePublicationAssets({payload,archive,privateArchive,manifest}){
 const marker=payload?.files?.get('asset-optimizer-v1.json');
 if(!marker)return null; // Old releases: exact prior publication path.
 if(!payload.publisher||marker.toString('utf8')!=='{"schema":"wset-asset-optimizer-v1"}')throw Error('Website Security: ugyldig optimaliseringskontrakt.');
 return withRuntime(payload,async(root,runtime)=>{
  const pub=map(archive),assets=OPTIMIZER_ASSETS.filter(n=>pub.has(n));
  const publicPath=join(root,'01-WWW.zip'),privatePath=join(root,'02-UTENFOR-WWW.zip');
  await writeFile(publicPath,archive,{mode:0o600});await writeFile(privatePath,privateArchive,{mode:0o600});
  const r=await invokePython(runtime,{operation:'optimize-assets',public:publicPath,private:privatePath,assets});
  const report={schema:'wset-asset-optimization-v1',optimized:0,beforeBytes:0,afterBytes:0,assets:[]};
  if(r.status==='UNCHANGED'&&Array.isArray(r.assets)&&!r.assets.length){
   if(!['original_audit_requires_review','precompressed_assets','integrity_scan_limit','integrity_bound_assets','asset_budget'].includes(r.reason))throw Error('Website Security: ukjent optimaliseringsstatus.');
   return {archive,manifest,report:{...report,status:r.reason}};
  }
  if(r.status!=='OK'||!Array.isArray(r.assets)||r.assets.length!==assets.length)throw Error('Website Security: ufullstendig optimalisering.');
  const next=structuredClone(manifest),seen=new Set();
  for(const a of r.assets){
   if(!assets.includes(a.path)||seen.has(a.path)||!['optimized','unchanged','skipped'].includes(a.status))throw Error('Website Security: uventet optimalisert ressurs.');
   seen.add(a.path);const b=pub.get(a.path);
   if(a.beforeSha256!==sha(b)||a.beforeBytes!==b.length||next.files[a.path]!==sha(b))throw Error('Website Security: ressursens kildehash avviker.');
   if(a.status==='optimized'){
    if(typeof a.code!=='string'||a.code.length>2*1024*1024)throw Error('Website Security: ugyldig optimalisert ressurs.');
    const out=Buffer.from(a.code,'base64');
    if(out.toString('base64')!==a.code||!out.length||out.length>=b.length||a.afterBytes!==out.length||a.afterSha256!==sha(out))throw Error('Website Security: optimalisert ressurs avviker.');
    pub.set(a.path,out);next.files[a.path]=sha(out);report.optimized++;
   }else if(a.code!==undefined||a.afterBytes!==b.length||a.afterSha256!==sha(b))throw Error('Website Security: uendret ressurs avviker.');
   report.beforeBytes+=b.length;report.afterBytes+=a.afterBytes;
   report.assets.push({path:a.path,status:a.status,beforeBytes:a.beforeBytes,afterBytes:a.afterBytes,beforeSha256:a.beforeSha256,afterSha256:a.afterSha256});
  }
  if(!report.optimized)return {archive,manifest,report:{...report,status:'unchanged'}};
  if(pub.has(PUBLIC_MANIFEST))pub.set(PUBLIC_MANIFEST,Buffer.from(JSON.stringify(next,null,2)+'\n'));
  return {archive:writeZip([...pub].map(([name,bytes])=>({name,bytes}))),manifest:next,report:{...report,status:'optimized'}};
 });
}
export async function protectPublication({payload,archive,privateArchive,propertyRuntime=null,analyticsPayload=null,onReport=async()=>{}}){
 return withRuntime(payload,async(root,runtime)=>{
  const publicPath=join(root,'01-WWW.zip'),privatePath=join(root,'02-UTENFOR-WWW.zip'),output=join(root,'protected');
  await writeFile(publicPath,archive,{mode:0o600});await writeFile(privatePath,privateArchive,{mode:0o600});
  const contracts=securityApiContracts(map(archive),{propertyRuntime,analyticsPayload});
  const result=await invokePython(runtime,{operation:'protect',public:publicPath,private:privatePath,output,contracts});
  if(result.status!=='ALLOW_LOCAL_SCOPE'){await onReport(result);throw Error('Website Security blokkerer generering. Se sikkerhetsrapporten under nettstedinnstillinger.');}
  const pub=map(await readBoundedZipFile(join(output,'01-WWW-PROTECTED.zip'))),priv=map(privateArchive),original=map(archive);
  // Analytics publication has exact host-approved file hashes. No code or aliases in this namespace may change.
  for(const [n,b] of original)if(n.startsWith('assets/analytics/')&&!pub.get(n)?.equals(b))throw Error('Website Security: beskyttet Analytics-fil ble endret.');
  for(const n of pub.keys())if(n.startsWith('assets/analytics/')&&!original.has(n))throw Error('Website Security: uventet Analytics-fil.');
  if(priv.has(SECURITY_MANIFEST))throw Error('Website Security: konflikt med privat manifest.');
  const moved=!pub.has(PUBLIC_MANIFEST);
  let manifest;try{manifest=JSON.parse(moved?await readFile(join(output,'private-metadata',PUBLIC_MANIFEST),'utf8'):pub.get(PUBLIC_MANIFEST).toString('utf8'));}catch{throw Error('Website Security: publiseringsmanifest mangler.');}
  if(moved)priv.set(SECURITY_MANIFEST,Buffer.from(JSON.stringify(manifest,null,2)+'\n'));
  for(const [n,b] of pub)if(n!==PUBLIC_MANIFEST&&!n.endsWith('/')&&manifest.files?.[n]!==sha(b))throw Error('Website Security: filhash avviker.');
  for(const n of Object.keys(manifest.files||{}))if(!pub.has(n)||n===PUBLIC_MANIFEST)throw Error('Website Security: ufullstendig manifest.');
  // The signed protector may externalize this exact known metadata contract.
  // Require a byte-identical private copy, not a blanket exception for deleted JSON.
  let relocatedStructure=false;
  if(original.has(STRUCTURE)&&!pub.has(STRUCTURE)){
   let metadata,copy;try{metadata=JSON.parse(original.get(STRUCTURE).toString('utf8'));copy=await readFile(join(output,'private-metadata',STRUCTURE));}catch{throw Error('Website Security: flyttet strukturmetadata mangler eller er ugyldig.');}
   if(metadata?.format!==1||metadata.mode!=='structured-test'||Object.keys(metadata).some(k=>!['format','mode','publicLanguages','assetDirectories'].includes(k))||!copy.equals(original.get(STRUCTURE))||!result.report?.removed?.includes(STRUCTURE))throw Error('Website Security: flyttet strukturmetadata avviker.');
   if(priv.has(SECURITY_STRUCTURE_METADATA))throw Error('Website Security: konflikt med privat strukturmetadata.');
   priv.set(SECURITY_STRUCTURE_METADATA,copy);relocatedStructure=true;
  }
  if(!securityOwnsAssets(payload)){
   for(const [n,b] of original)if(n!==PUBLIC_MANIFEST&&!(n===STRUCTURE&&relocatedStructure)&&!n.endsWith('/')&&!pub.get(n)?.equals(b))throw Error('Website Security: audit-only endret offentlig fil: '+n);
   for(const n of pub.keys())if(!original.has(n)&&!n.endsWith('/'))throw Error('Website Security: audit-only la til offentlig fil: '+n);
  }
  verifyProtectedResourceParity(original,pub,result.report);
  const removed=[...original.keys()].filter(n=>!n.endsWith('/')&&!pub.has(n));
  await onReport(result);
  return {archive:writeZip([...pub].map(([name,bytes])=>({name,bytes}))),privateArchive:writeZip([...priv].map(([name,bytes])=>({name,bytes})),{privateFiles:true}),manifest,removed,ref:payload.ref,report:result};
 });
}
export async function verifySecurityWebsite(payload,url,analytics=false,languages=null){return withRuntime(payload,(_root,runtime)=>invokePython(runtime,{operation:'live',url,analytics,...(languages?{languages}:{})},240000));}
// Local reports only; never added to Publish, Backup or website archives.
export function securityReports(root){
 const filename=(id,kind)=>{if(!['local','live','server'].includes(kind))throw Error('Ugyldig rapporttype.');return sha(String(id))+'-'+kind+'.json';};
 return {async save(id,kind,result){await writeSafeReport(root,filename(id,kind),Buffer.from(JSON.stringify(result,null,2)+'\n'),8*1024*1024);},async read(id,kind){try{return JSON.parse(await readSafeProjectFile(root,filename(id,kind),{maxBytes:8*1024*1024}));}catch(e){if(e.code==='ENOENT')return null;throw e;}}};
}

// Provisioning ABI: immutable legacy baseline, approved declarative extensions, no raw directives.
export function securityOwnsAssets(payload){return !!payload && payload.ref?.version==='1.6.0';}
// A local, content-bound receipt is issued only after signed-module and runtime approval.
// It is not part of the public export and cannot be supplied by the remote host.
const policyReceiptKey=descriptor=>sha(Buffer.from(JSON.stringify(validateSecurityPolicyDescriptor(descriptor))));
const policyReceiptDir=root=>join(root,'.security-policy-approvals');
async function recordPolicyApproval(payload,descriptor){const key=policyReceiptKey(descriptor);await writeSafeReport(policyReceiptDir(payload.libraryRoot),key+'.json',Buffer.from(JSON.stringify({schema:'wset-security-policy-approval-v1',key,publisher:payload.publisher,ref:payload.ref})+'\n'),4096);}
export async function assertApprovedSecurityPolicy(libraryRoot,descriptor){const key=policyReceiptKey(descriptor);let receipt;try{receipt=JSON.parse(await readSafeProjectFile(libraryRoot,'.security-policy-approvals/'+key+'.json',{maxBytes:4096}));}catch{throw Error('Website Security: lokal godkjenning av installert policy mangler. Installer godkjent signert policy på nytt eller gjenopprett lokalt modulbibliotek.');}if(receipt?.schema!=='wset-security-policy-approval-v1'||receipt.key!==key||receipt.ref?.id!==SECURITY_ID||!/^\d+\.\d+\.\d+$/.test(receipt.ref?.version||'')||!/^[a-f0-9]{64}$/.test(receipt.ref?.checksum||'')||!/^[a-f0-9]{64}$/.test(receipt.publisher||''))throw Error('Website Security: ugyldig lokal policygodkjenning.');await (await import('./universal-module-contract.mjs')).assertPublisherTrusted(libraryRoot,receipt.publisher,SECURITY_ID);}
export async function resolveSecurityPolicy(payload){
 if(!payload?.publisher)throw Error('Separat serverbeskyttelse krever godkjent signert Website Security 1.7.0 eller nyere.');
 return withRuntime(payload,async(root,runtime)=>{
  // Descriptor bytes are part of the approved signed module inventory. Never execute them.
  if(payload.files.has('server-policy.json')){const descriptor=await readFile(join(runtime,'server-policy.json'));if(descriptor.length>16384)throw Error('Website Security: serverpolicy for stor.');const policy=validateSecurityPolicyDescriptor(JSON.parse(descriptor.toString('utf8')));await recordPolicyApproval(payload,policy);return policy;}
  const entry=join(root,'policy_entry.py');
  await writeFile(entry,`import json,sys\nfrom pathlib import Path\nsys.path.insert(0,str(Path(__file__).resolve().parent / 'runtime'))\nfrom apache_adapter import apache_policy\nprint(json.dumps({'schema':'wspp-wset-result-v1','operation':'policy','policy':apache_policy()}))\n`,{flag:'wx',mode:0o600});
  const result=await invokePython(runtime,{operation:'policy'},15000,entry);
  if(typeof result.policy!=='string'||sha(Buffer.from(result.policy))!=='8f439b5cecaa96c44d8347858045538ea5e3ac7f7f2c2656a4ca09479f5cdab7')throw Error('Serverpolicyen er ikke kompatibel med WSETs verifiserte Apache-grunnprofil. Ingen serverfiler er endret.');
  return Buffer.from(result.policy);
 });
}
