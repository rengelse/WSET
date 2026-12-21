import {createHash,createPublicKey,sign,verify} from 'node:crypto';
export const sha256=x=>createHash('sha256').update(x).digest('hex');
export function canonical(x){if(x===null||typeof x!=='object')return JSON.stringify(x);if(Array.isArray(x))return '['+x.map(canonical).join(',')+']';return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}';}
export const publicString=k=>k.export({type:'spki',format:'der'}).toString('base64url');
export function publicKey(s){if(typeof s!=='string'||!/^[A-Za-z0-9_-]{59}$/.test(s))throw Error('Invalid Ed25519 public key');const k=createPublicKey({key:Buffer.from(s,'base64url'),type:'spki',format:'der'});if(k.asymmetricKeyType!=='ed25519'||publicString(k)!==s)throw Error('Invalid Ed25519 public key');return k;}
export const signed=(key,domain,data)=>sign(null,Buffer.from(domain+'\n'+canonical(data)),key).toString('base64url');
export function verified(key,domain,data,signature){try{return typeof signature==='string'&&/^[A-Za-z0-9_-]{86}$/.test(signature)&&verify(null,Buffer.from(domain+'\n'+canonical(data)),key,Buffer.from(signature,'base64url'));}catch{return false}}
export const withoutProof=input=>Object.fromEntries(Object.entries(input).filter(([k])=>k!=='proof'));
export const requestData=(token,action,input,projectId)=>({session:sha256(token),action,input:withoutProof(input),projectId:projectId??null,nonce:input.proof?.nonce,time:input.proof?.time});
export const stableVersion=v=>typeof v==='string'&&/^\d{1,8}\.\d{1,8}\.\d{1,8}$/.test(v);
export function compatible(version,min){if(!min)return true;if(!stableVersion(version)||!stableVersion(min))return false;const a=version.split('.').map(Number),b=min.split('.').map(Number);for(let i=0;i<3;i++)if(a[i]!==b[i])return a[i]>b[i];return true;}
