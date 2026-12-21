'use strict';
const {createPublicKey}=require('node:crypto');
function validateReleaseConfig(config){
 if(!config||!['test','local','production'].includes(config.channel))throw Error('Ugyldig lisenskanal.');
 const u=new URL(config.service);if(u.username||u.password||u.search||u.hash||!['','/'].includes(u.pathname))throw Error('Ugyldig lisensserver.');
 if(config.channel==='production'&&(u.protocol!=='https:'||['localhost','127.0.0.1','[::1]'].includes(u.hostname)))throw Error('Produksjon krever ekstern HTTPS-lisensserver.');
 if(config.channel==='local'&&u.origin!=='http://127.0.0.1:8790')throw Error('Lokal lisensserver må være http://127.0.0.1:8790.');
 if(config.channel==='test'&&u.protocol!=='https:'&&u.origin!=='http://127.0.0.1:8790')throw Error('Ugyldig testserver.');
 const keys=config.moduleTrust;if(!keys||typeof keys!=='object'||Array.isArray(keys))throw Error('Ugyldig modultillit.');
 for(const [id,key] of Object.entries(keys)){if(!/^[A-Za-z0-9_-]{1,128}$/.test(id)||typeof key!=='string'||createPublicKey(key).asymmetricKeyType!=='ed25519')throw Error('Ugyldig modulnøkkel.');}

 const offlineSigningKey=config.offlineSigningKey??null;if(offlineSigningKey!==null&&(typeof offlineSigningKey!=='string'||!/^[A-Za-z0-9_-]{59}$/.test(offlineSigningKey)||createPublicKey({key:Buffer.from(offlineSigningKey,'base64url'),type:'spki',format:'der'}).asymmetricKeyType!=='ed25519'))throw Error('Ugyldig lisenssigneringsnøkkel.');
 if(config.channel==='production'&&!offlineSigningKey)throw Error('Produksjon krever betrodd offentlig lisenssigneringsnøkkel.');
 return Object.freeze({channel:config.channel,service:u.origin,moduleTrust:Object.freeze({...keys}),offlineSigningKey,testMode:config.channel==='test'});
}
const config=validateReleaseConfig(require('./release-license-config.json'));
// A configured trust root is bound to the intended server. No trust-on-first-use.
function activationTrust(release,service,security,env=process.env){
 const key=release.offlineSigningKey||(release.testMode?env.WSET_OFFLINE_SIGNING_KEY:null);
 if(!key)throw Error('WSET-installasjonen mangler en betrodd lisensnøkkel. Kontakt administrator for en konfigurert installasjon. Førstegangspassordet er ikke endret.');
 validateReleaseConfig({...release,offlineSigningKey:key});
 if(new URL(service).origin!==release.service)throw Error('Lisensserveren stemmer ikke med den betrodde utgivelseskonfigurasjonen. Kontakt administrator for riktig installasjon.');
 if(!security.available())throw Error('Sikker lokal lagring er utilgjengelig. Førstegangspassordet er ikke endret.');
 security.offlineIdentity(); // Check that device key can be opened before consuming a one-time password.
 return key;
}
module.exports={config,validateReleaseConfig,activationTrust};
