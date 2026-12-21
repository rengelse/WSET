'use strict';
// App-only update coordinator. No workspace writes, no arbitrary renderer-supplied URLs.
const {EventEmitter}=require('node:events');
const {verifyInstaller}=require('./release-integrity.cjs');
const REPO='https://github.com/rengelse/WSET';
const API='https://api.github.com/repos/rengelse/WSET/releases/latest';
const VERSION=/^(\d+)\.(\d+)\.(\d+)(?:-rc\.(\d+(?:\.\d+)*))?$/;
// Only packaged Windows production releases use the approved GitHub latest channel.
function isApplicationUpdateEnabled({isPackaged,platform,channel}){return isPackaged===true&&platform==='win32'&&channel==='production';}
function parts(s){const m=VERSION.exec(s);if(!m)throw Error('Ugyldig WSET-versjon.');return {base:m.slice(1,4).map(BigInt),rc:m[4]?.split('.').map(BigInt)};}
function compare(a,b){const x=parts(a),y=parts(b);for(let i=0;i<3;i++)if(x.base[i]!==y.base[i])return x.base[i]>y.base[i]?1:-1;if(!x.rc||!y.rc)return x.rc?-1:y.rc?1:0;for(let i=0;i<Math.min(x.rc.length,y.rc.length);i++)if(x.rc[i]!==y.rc[i])return x.rc[i]>y.rc[i]?1:-1;return Math.sign(x.rc.length-y.rc.length);}
function releaseCandidate(raw,current){if(!raw||raw.draft!==false||raw.prerelease!==false||typeof raw.tag_name!=='string'||!raw.tag_name.startsWith('v'))throw Error('Ugyldig publisert WSET-release.');const version=raw.tag_name.slice(1);if(compare(version,current)<=0)return null;const installer=`WSET-Setup-${version}.exe`,base=`${REPO}/releases/download/v${version}/`;for(const name of [installer,installer+'.blockmap','latest.yml']){const a=raw.assets?.filter(x=>x.name===name);if(a?.length!==1||a[0].browser_download_url!==base+name||!Number.isSafeInteger(a[0].size)||a[0].size<=0)throw Error('Releasen mangler en gyldig fil: '+name);}return {version,installer,base,size:raw.assets.find(a=>a.name===installer).size,notes:typeof raw.body==='string'?raw.body.slice(0,20000):''};}
function validateInfo(info,c){const f=info?.files;if(info?.version!==c.version||!Array.isArray(f)||f.length!==1||f[0].url!==c.installer||!/^[A-Za-z0-9+/]{86}==$/.test(f[0].sha512||'')||!Number.isSafeInteger(f[0].size)||f[0].size<=0||f[0].size!==c.size||info.path!==c.installer||info.sha512!==f[0].sha512)throw Error('Release og latest.yml samsvarer ikke.');return info;}
function createApplicationUpdater({current,updater,fetcher=fetch,enabled=true,guard=async()=>{},confirm=async()=>true,beforeInstall=async()=>{},recover=async()=>{},onState=()=>{},verifyDownload=verifyInstaller}){
 let state={current,phase:enabled?'idle':'unsupported',version:null,notes:'',percent:null,error:null},candidate=null,locked=false,operation=false;
 const emit=patch=>{state={...state,...patch};onState({...state});return {...state};};
 const fail=e=>emit({phase:'error',error:String(e?.message||e).slice(0,1000),percent:null});
 if(enabled){updater.autoDownload=false;updater.autoInstallOnAppQuit=false;updater.allowPrerelease=true;updater.allowDowngrade=false;updater.disableWebInstaller=true;updater.disableDifferentialDownload=true;
 updater.on('download-progress',p=>{if(locked&&state.phase==='downloading')emit({percent:Math.max(0,Math.min(100,Number(p.percent)||0))});});
 updater.on('error',e=>{if(state.phase==='installing'){locked=false;operation=false;void Promise.resolve(recover()).catch(()=>{});fail(e);}});}
 async function check(){if(!enabled||operation||locked)return {...state};operation=true;candidate=null;emit({phase:'checking',version:null,notes:'',percent:null,error:null});try{const r=await fetcher(API,{headers:{Accept:'application/vnd.github+json','User-Agent':'WSET/'+current},redirect:'error',signal:AbortSignal.timeout(15000)});if(r.status===404)return emit({phase:'current'});if(!r.ok)throw Error('GitHub svarte HTTP '+r.status);const c=releaseCandidate(await r.json(),current);if(!c)return emit({phase:'current'});updater.setFeedURL({provider:'generic',url:c.base,channel:'latest',useMultipleRangeRequest:false});updater.allowDowngrade=false;const result=await updater.checkForUpdates();const info=validateInfo(result?.updateInfo,c);candidate={...c,sha512:info.sha512};return emit({phase:'available',version:c.version,notes:c.notes});}catch(e){return fail(e);}finally{operation=false;}}
 async function install(){if(!enabled||operation||locked||state.phase!=='available'||!candidate)throw Error('Kontroller tilgjengelig oppdatering først.');operation=true;locked=true;try{await guard();if(!await confirm(candidate)){return {...state};}await guard();emit({phase:'downloading',percent:0,error:null});const files=await updater.downloadUpdate();if(!Array.isArray(files)||!files.length)throw Error('Ingen verifisert installasjonspakke mottatt.');const file=files[0];await guard();await beforeInstall(candidate);await verifyDownload(file,candidate);emit({phase:'installing',percent:100});updater.quitAndInstall(true,true);return {...state};}catch(e){await Promise.resolve(recover()).catch(()=>{});return fail(e);}finally{if(state.phase!=='installing'){locked=false;operation=false;}}}
 return {check,install,status:()=>({...state}),isLocked:()=>locked};
}
// A one-time confirmation challenge is held in the main process while the updater
// lock is active. Closing/reloading the renderer or timing out cancels, never approves.
function createUpdateConfirmation({send,timeoutMs=300000}){
 const {randomUUID}=require('node:crypto');let pending=null;
 function settle(choice){if(!pending)return false;const p=pending;pending=null;clearTimeout(p.timer);p.resolve(choice);return true;}
 function request({current,version,dirty}){
  if(pending)throw Error('En oppdateringsbekreftelse pågår allerede.');
  const id=randomUUID(),allowed=dirty?['cancel','save','discard']:['cancel','install'];
  return new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>{if(pending?.id===id){pending=null;reject(Error('Oppdateringsbekreftelsen utløp. Prøv igjen.'));}},timeoutMs);timer.unref?.();
   pending={id,allowed,resolve,timer};
   try{send({id,current,version,dirty:!!dirty});}catch(e){clearTimeout(timer);pending=null;reject(e);}
  });
 }
 return {request,reply(input){if(!pending||input?.id!==pending.id||!pending.allowed.includes(input.choice))return false;return settle(input.choice);},cancel:()=>settle('cancel')};
}
module.exports={createApplicationUpdater,createUpdateConfirmation,isApplicationUpdateEnabled,compare,releaseCandidate,validateInfo,API};
