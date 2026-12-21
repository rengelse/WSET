'use strict';
const fs=require('node:fs');
const {join}=require('node:path');
const {randomUUID}=require('node:crypto');
const LOGIN_ARG='--wset-login-start';
const defaults={version:1,autoStart:true,startHidden:true,closeToTray:true,language:'no',registered:false};
function createDesktopPreferences({app,root,platform=process.platform,exe=process.execPath,fsImpl=fs}){
 const file=join(root,'desktop-preferences.json'),supported=platform==='win32'&&app.isPackaged;
 const login={path:exe,args:[LOGIN_ARG]};let data={...defaults};let error=null;
 try{const raw=JSON.parse(fsImpl.readFileSync(file,'utf8'));if(raw.version!==1)throw Error('Unsupported desktop preferences');for(const k of ['autoStart','startHidden','closeToTray','registered'])if(typeof raw[k]==='boolean')data[k]=raw[k];if(['no','en','es'].includes(raw.language))data.language=raw.language;}catch(e){if(e.code!=='ENOENT'){error=String(e.message);data.autoStart=false;data.registered=true;}}
 function save(next){fsImpl.mkdirSync(root,{recursive:true});const temp=file+'.'+randomUUID()+'.tmp';try{fsImpl.writeFileSync(temp,JSON.stringify(next,null,2)+'\n',{flag:'wx',mode:0o600});fsImpl.renameSync(temp,file);data=next;}finally{try{fsImpl.unlinkSync(temp);}catch{}}}
 function actual(){const state=app.getLoginItemSettings(login);return !!state.openAtLogin&&state.executableWillLaunchAtLogin!==false;}
 function register(value){app.setLoginItemSettings({...login,openAtLogin:value,enabled:value});}
 function status(){let active=false;try{if(supported)active=actual();}catch(e){error=String(e.message);}return {supported,autoStart:active,startHidden:data.startHidden,closeToTray:data.closeToTray,language:data.language,error};}
 function initialize(){if(supported&&!data.registered){let prior;try{prior=actual();register(data.autoStart);if(actual()!==data.autoStart)throw Error('Windows did not apply the startup setting.');save({...data,registered:true});error=null;}catch(e){if(prior!==undefined)try{register(prior);}catch{}error=String(e.message);}}return status();}
 function update(input){if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Invalid desktop settings');const next={...data};for(const k of Object.keys(input)){if(['autoStart','startHidden','closeToTray'].includes(k)&&typeof input[k]==='boolean')next[k]=input[k];else if(k==='language'&&['no','en','es'].includes(input[k]))next[k]=input[k];else throw Error('Invalid desktop setting: '+k);}if(Object.hasOwn(input,'autoStart')&&!supported)throw Error('Windows startup requires installed WSET.');let prior;try{if(Object.hasOwn(input,'autoStart')){prior=actual();register(next.autoStart);if(actual()!==next.autoStart)throw Error('Windows did not apply the startup setting.');next.registered=true;}if(JSON.stringify(next)!==JSON.stringify(data))save(next);error=null;return status();}catch(e){if(prior!==undefined)try{register(prior);}catch{}error=String(e.message);throw e;}}
 return {initialize,status,update};
}
function createDesktopLifecycle({getWindow,getTray,preferences,requestQuit,isApproved,isUpdating,isClosing=()=>false}){
 let activationPending=false;
 function show(){activationPending=true;const w=getWindow();if(!w||w.isDestroyed())return false;if(w.isMinimized())w.restore();w.show();w.focus();activationPending=false;return true;}
 function ready({loginStart=false,forceShow=false}={}){if(forceShow||activationPending||!loginStart||!getTray()||!preferences.status().startHidden)return show();return false;}
 function onClose(event){if(isApproved()||isUpdating())return 'quit';event.preventDefault();const w=getWindow();if(getTray()&&preferences.status().closeToTray&&!isClosing()){w.hide();return 'hidden';}void quit();return 'requested';}
 function quit(){show();return requestQuit();}
 return {show,ready,onClose,quit};
}
module.exports={LOGIN_ARG,createDesktopPreferences,createDesktopLifecycle};
