'use strict';
// Main process. Require a server session OR a verified local authenticated lease.
function active(account){return !!(account?.user?.id&&account.user.enabled!==false&&typeof account.deviceId==='string'&&account.deviceId.length>0&&account.license?.program==='wset'&&account.license.active===true&&!account.passwordChangeRequired&&(!account.localLicense||Number.isSafeInteger(account.offlineExpiresAt)&&account.offlineExpiresAt>Date.now())&&(!account.license.expires||Date.parse(account.license.expires)>Date.now()));}
function assertActive(account){if(!active(account))throw Error('Aktiv WSET-lisens og godkjent enhet kreves. Logg inn.');return account;}
// The legacy full local editor is a privileged system workspace, not a customer
// permission bypass. Policy accounts continue in their isolated workspace.
function fullEditor(account,{testMode=true}={}){if(!active(account)||account.user.system!==true)return false;const grant=account.desktopWorkspace;return (grant?.version===1&&grant?.scope==='local-system-administration'&&grant?.allowed===true)|| (testMode&&!account.accessPolicy); }
function createLicenseGate({getClient,getAccount,onInvalid,allowed=fullEditor}){
 let pending=null;
 function assert(){const a=getAccount();if(!(getClient()?.local||getClient()?.sessionToken())||!allowed(a))throw Error('Aktiv WSET-lisens og godkjent enhet kreves. Logg inn.');return a;}
 async function verify(){let prior;const client=getClient();try{prior=assert();}catch(e){if(client?.local)await onInvalid(client,e);throw e;}if(pending?.client===client&&pending.account===prior)return pending.promise;
  const item={client,account:prior};item.promise=(async()=>{try{const next=client.local?await client.localAccess():await client.call('me');if(getClient()!==client||getAccount()?.user?.id!==prior.user.id)throw Error('Innloggingen er endret.');if(!(client.local||client.sessionToken())||!allowed(next)||next.user.id!==prior.user.id||next.license.id!==prior.license.id||next.deviceId!==prior.deviceId)throw Error('Lisens, enhet eller rettighet er ikke lenger gyldig.');return next;}catch(error){if(getClient()===client)await onInvalid(client,error);throw error;}finally{if(pending===item)pending=null;}})();pending=item;return item.promise;
 }
 return {assert,verify};
}
module.exports={active,assertActive,fullEditor,createLicenseGate};
