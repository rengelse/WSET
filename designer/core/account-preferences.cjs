'use strict';
// Installation-local settings. Never store passwords or expose session tokens via IPC.
const fs=require('node:fs');const {join}=require('node:path');const {randomUUID}=require('node:crypto');
const DEFAULT_SERVICE='http://127.0.0.1:8790';
function createAccountPreferences(root,safeStorage,validate,version=1,policy={testMode:true,service:DEFAULT_SERVICE}){
 const config=join(root,'account-settings-v1.json'),session=join(root,'account-session-v'+version+'.bin');
 const available=()=>safeStorage.isEncryptionAvailable()&&safeStorage.getSelectedStorageBackend?.()!=='basic_text';
 const write=(file,data)=>{fs.mkdirSync(root,{recursive:true,mode:0o700});const tmp=file+'.'+randomUUID()+'.tmp';try{fs.writeFileSync(tmp,data,{mode:0o600,flag:'wx',flush:true});fs.renameSync(tmp,file);}finally{fs.rmSync(tmp,{force:true});}};
 function settings(){let service=policy.service;try{if(!policy.testMode)return {service,rememberAvailable:available(),testMode:false};const v=JSON.parse(fs.readFileSync(config,'utf8'));validate(v.service);service=v.service;}catch{}return {service,rememberAvailable:available(),testMode:policy.testMode};}
 function clear(){fs.rmSync(session,{force:true});}
 function setService(value){if(!policy.testMode)throw Error('Lisensserveren er fastsatt i denne utgivelsen.');const service=String(value||'').trim();validate(service);if(service!==settings().service){clear();write(config,JSON.stringify({service}));}return settings();}
 function remember(service,token){if(!available())throw Error('Sikker lagring av økter er ikke tilgjengelig på denne PC-en.');if(service!==settings().service||!/^[A-Za-z0-9_-]{43}$/.test(token))throw Error('Ugyldig økt.');write(session,safeStorage.encryptString(JSON.stringify({service,token})));}
 function read(){if(!available())return null;try{const r=JSON.parse(safeStorage.decryptString(fs.readFileSync(session)));if(r.service!==settings().service||!/^[A-Za-z0-9_-]{43}$/.test(r.token))throw Error('Ugyldig økt.');return r;}catch(e){if(e.code!=='ENOENT')clear();return null;}}
 return {settings,setService,remember,read,clear};
}
module.exports={createAccountPreferences,DEFAULT_SERVICE};
