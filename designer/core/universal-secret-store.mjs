/** Encrypted host data, isolated by project, signed release and exact endpoint. */
import {mkdir,writeFile,rename,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {canonicalDirectory,readSafeProjectFile} from './safe-project-path.mjs';
import {validBearer} from './universal-http.mjs';
function filename(scope){const {projectId,projectRoot,ref,action,url}=scope;if(!projectId||!projectRoot||!ref?.id||!ref?.version||! /^[a-f0-9]{64}$/.test(ref?.checksum)||!action||!url)throw Error('Ugyldig nøkkelområde.');return createHash('sha256').update(JSON.stringify([projectId,projectRoot,ref.id,ref.version,ref.checksum,action,url])).digest('hex')+'.json';}
export function moduleSecretStore(root,crypt,{validate=validBearer}={}){
 async function read(scope){try{const r=JSON.parse(await readSafeProjectFile(root,filename(scope),{maxBytes:32768}));if(r.schema!=='wset-module-secret-v1'||typeof r.ciphertext!=='string'||typeof r.revision!=='string')throw Error();return r;}catch(e){if(e.code==='ENOENT')return null;throw Error('Lokal API-nøkkel kunne ikke leses.');}}
 return {async revision(scope){return (await read(scope))?.revision??null;},async get(scope){const r=await read(scope);if(!r)return null;try{const v=await crypt.decrypt(r.ciphertext);if(!validate(v))throw Error();return v;}catch{throw Error('Lokal API-nøkkel kunne ikke dekrypteres.');}},async set(scope,value){const file=filename(scope);if(value!==null&&!validate(value))throw Error('Ugyldig API-nøkkel.');await mkdir(root,{recursive:true,mode:0o700});await canonicalDirectory(root);if(value===null){await rm(join(root,file),{force:true});return;}const ciphertext=await crypt.encrypt(value);if(typeof ciphertext!=='string'||!ciphertext||ciphertext===value)throw Error('Sikker nøkkellagring utilgjengelig.');const tmp=join(root,'.'+randomUUID()+'.tmp');try{await writeFile(tmp,JSON.stringify({schema:'wset-module-secret-v1',revision:randomUUID(),ciphertext})+'\n',{mode:0o600,flag:'wx'});await rename(tmp,join(root,file));}finally{await rm(tmp,{force:true});}}};
}
