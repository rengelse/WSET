// Electron main process only. No plaintext fallback; one writer per account/program file.
const fs=require('node:fs/promises'),path=require('node:path'),{randomUUID}=require('node:crypto');
module.exports=function electronOfflineVault(safeStorage,file){
 function ready(){if(!safeStorage.isEncryptionAvailable()||safeStorage.getSelectedStorageBackend?.()==='basic_text')throw Error('Operativsystemets sikre lisenslager er utilgjengelig.');}
 return {async read(){ready();try{const bytes=await fs.readFile(file);if(bytes.length>2*1024*1024)throw Error('Lisenslageret er for stort.');return JSON.parse(safeStorage.decryptString(bytes));}catch(e){if(e.code==='ENOENT')return null;throw e;}},async write(record){ready();const bytes=safeStorage.encryptString(JSON.stringify(record));await fs.mkdir(path.dirname(file),{recursive:true,mode:0o700});const tmp=file+'.'+randomUUID()+'.tmp';try{const fd=await fs.open(tmp,'wx',0o600);try{await fd.writeFile(bytes);await fd.sync();}finally{await fd.close();}await fs.rename(tmp,file);}finally{await fs.rm(tmp,{force:true});}}};
};
