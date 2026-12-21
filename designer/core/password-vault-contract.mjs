import {inspectSignedFiles} from './universal-module-contract.mjs';
export const VAULT_ID='password-vault';
export function validateVaultManifest(v){
 const keys=['schema','id','version','contractVersion','adapter','scope','deployment'];
 if(!v||Object.keys(v).length!==keys.length||keys.some(k=>!Object.hasOwn(v,k))||v.schema!=='wset-program-module-v1'||v.id!==VAULT_ID||!/^\d+\.\d+\.\d+$/.test(v.version)||v.contractVersion!==1||v.adapter!=='wset-password-vault-v1'||v.scope!=='application'||v.deployment!=='local-only')throw Error('Ugyldig Password Vault-kontrakt.');
 return {id:VAULT_ID,version:v.version,contractVersion:1,scope:'application',adapter:v.adapter};
}
export function inspectVaultFiles(entries){const files=new Map(),prefix=`modules/${VAULT_ID}/`;for(const {name,bytes} of entries){const rel=name.slice(prefix.length);if(!name.startsWith(prefix)||!['module.json','signature.json'].includes(rel)||files.has(rel)||bytes.length>4096)throw Error('Ugyldig Password Vault-fil.');files.set(rel,bytes);}if(files.size!==2)throw Error('Signert Password Vault-manifest kreves.');return {...validateVaultManifest(JSON.parse(files.get('module.json').toString('utf8'))),publisher:inspectSignedFiles(files),files,metadata:{name:'Password Vault',icon:'lock'}};}
