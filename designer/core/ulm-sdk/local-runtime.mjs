import {rm} from 'node:fs/promises';
import {OfflineLicenseCache} from './offline-license.mjs';
import {OfflineAuthentication} from './offline-auth.mjs';
import {OfflineLicenseSync} from './offline-sync.mjs';
// One instance per protected account scope. No server token is returned by this API.
export class LocalLicenseRuntime {
 constructor({identity,signingKey,program,userId,licenseVault,authVault,baseURL,endpointPath,allowLoopback=false,fetcher=fetch,clock=Date.now,onStatus=()=>{},onError=()=>{}}){
  const scope={identity,signingKey,program,userId,clock};this.cache=new OfflineLicenseCache({...scope,vault:licenseVault});this.auth=new OfflineAuthentication({...scope,vault:authVault,cache:this.cache});this.sync=new OfflineLicenseSync({cache:this.cache,identity,signingKey,baseURL,endpointPath,allowLoopback,fetcher,onStatus,onError});
 }
 async enroll(client,password){return this.auth.enroll({client,password});}
 async login(method,secret){return this.auth.login({method,secret});}
 async access(){const result=await this.auth.access();if(!result)throw Error('Lokal innlogging kreves.');return result;}
 async verifyTemplateProof(row){await this.access();const proof=await this.sync.verifyTemplateProof(row);await this.access();return proof;}
 async templateCatalog(){await this.access();const rows=await this.sync.templateCatalog();await this.access();return rows;}
 async downloadTemplate(row){await this.access();const bytes=await this.sync.downloadTemplate(row);await this.access();return bytes;}
 async projectCatalog(){await this.access();const rows=await this.sync.projectCatalog();await this.access();return rows;}
 async downloadProject(row){await this.access();const bytes=await this.sync.downloadProject(row);await this.access();return bytes;}
 async downloadProjectToFile(row,path){await this.access();const result=await this.sync.downloadProjectToFile(row,path);try{await this.access();return result;}catch(e){await rm(path,{force:true});throw e;}}
 async status(){return this.auth.status();}
 start(){this.sync.start();}
 async logout(){this.sync.stop();await this.auth.logout();}
}
