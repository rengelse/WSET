'use strict';
// Build-host only. Read ONLY the public key from an explicitly selected or known local ULM database.
// Never fetch a trust root from an untrusted HTTP response and never copy the server database or private key.
const fs=require('node:fs'),path=require('node:path'),{randomUUID,createHash}=require('node:crypto');
const {validateReleaseConfig}=require('../designer/core/release-license-config.cjs');
const LOCAL='http://127.0.0.1:8790';
function publicKeyFromLocalDatabase(dir){
 const root=path.resolve(dir),dbFile=path.join(root,'local-access.sqlite');
 if(!fs.existsSync(path.join(root,'LOCAL-TEST-ONLY'))||!fs.existsSync(dbFile))throw Error('Velg den eksisterende datamappen fra License Manager → Innstillinger → Server og database.');
 const {DatabaseSync}=require('node:sqlite');const db=new DatabaseSync(dbFile,{readOnly:true});
 try{const key=db.prepare('SELECT public_key FROM lm_signing_key WHERE id=1').get()?.public_key;
  if(!key)throw Error('Lisensserveren har ingen signeringsnøkkel. Start den fra License Manager først.');
  return validateReleaseConfig({channel:'test',service:LOCAL,moduleTrust:{},offlineSigningKey:key}).offlineSigningKey;
 }finally{db.close();}
}
function discoverLocalDataDir(env=process.env){
 if(env.WSET_ULM_DATA_DIR)return path.resolve(env.WSET_ULM_DATA_DIR);
 const base=env.APPDATA;if(!base)return null;
 const candidates=new Set();
 for(const name of ['Universal License Manager','universal-license-manager']){
  const home=path.join(base,name),file=path.join(home,'server-config.json');
  if(fs.existsSync(file)){const cfg=JSON.parse(fs.readFileSync(file,'utf8'));if(cfg.mode==='remote')continue;if(cfg.mode!=='local'||typeof cfg.dataDir!=='string'||!path.isAbsolute(cfg.dataDir))throw Error('Ugyldig lokal License Manager-konfigurasjon. Angi datamappen eksplisitt.');candidates.add(path.resolve(cfg.dataDir));}
  else if(fs.existsSync(path.join(home,'license-test-data','LOCAL-TEST-ONLY')))candidates.add(path.resolve(home,'license-test-data'));
 }
 if(candidates.size>1)throw Error('Flere lokale lisensdatabaser funnet. Angi riktig datamappe eksplisitt.');
 return [...candidates][0]||null;
}
function prepare({file=path.resolve(__dirname,'../designer/core/release-license-config.json'),localDataDir,replace=false,env=process.env}={}){
 const raw=JSON.parse(fs.readFileSync(file,'utf8')),current=validateReleaseConfig(raw);
 if(current.offlineSigningKey&&!localDataDir)return {config:current,changed:false};
 if(!['test','local'].includes(current.channel)||current.service!==LOCAL)throw Error('Ekstern lisensserver krever forhåndsgodkjent offentlig nøkkel i utgivelseskonfigurasjonen. Bruk produksjonsbygget.');
 const dir=localDataDir||discoverLocalDataDir(env);if(!dir)throw Error('Ingen lokal License Manager-database funnet. Kjør npm run license:configure -- --local-data-dir "DATAMAPPE" på bygge-PC-en, eller bruk produksjonsbygget.');
 const offlineSigningKey=publicKeyFromLocalDatabase(dir);
 if(current.offlineSigningKey===offlineSigningKey)return {config:current,changed:false};
 if(current.offlineSigningKey&&!replace)throw Error('Lisensnøkkelen er endret. Ingen endring utført. Kontroller lisensserveren og velg eksplisitt --replace ved planlagt nøkkelbytte.');
 const next={...raw,offlineSigningKey};const config=validateReleaseConfig(next);const tmp=file+'.'+randomUUID()+'.tmp';
 try{fs.writeFileSync(tmp,JSON.stringify(next,null,2)+'\n',{flag:'wx',mode:0o600,flush:true});fs.renameSync(tmp,file);}finally{fs.rmSync(tmp,{force:true});}
 return {config,changed:true};
}
if(require.main===module){try{const args=process.argv.slice(2);let localDataDir,replace=false;while(args.length){const a=args.shift();if(a==='--local-data-dir'&&args.length&&!localDataDir)localDataDir=args.shift();else if(a==='--replace')replace=true;else throw Error('Bruk --local-data-dir "DATAMAPPE" [--replace].');}if(replace&&!localDataDir)throw Error('--replace krever eksplisitt datamappe.');const r=prepare({localDataDir,replace});console.log('Lisensnøkkel '+(r.changed?'konfigurert':'allerede konfigurert')+' (SHA-256: '+createHash('sha256').update(Buffer.from(r.config.offlineSigningKey,'base64url')).digest('hex')+').');}catch(e){console.error(e.message);process.exitCode=1;}}
module.exports={prepare,discoverLocalDataDir,publicKeyFromLocalDatabase};
