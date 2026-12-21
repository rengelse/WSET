import {validDatabaseTarget} from './service-target.mjs';
import {catalogOperation,catalogTarget,catalogCompatible} from './catalog-service-installation.mjs';
/** Trusted host-owned adapters only. No module-supplied commands or scripts. */
import {prepareInstallation,validateInstallationInput,newInstallToken} from './property-service-installation.mjs';
export const services=Object.freeze([
 Object.freeze({id:'properties',name:'Eiendommer',service:'Property Service',deployment:'development'}),
 Object.freeze({id:'furniture',name:'Møbler',service:'Furniture Service',deployment:'catalog-development'}),
 Object.freeze({id:'rentals',name:'Utleie',service:'Rental Service',deployment:'catalog-development'})
]);
export function serviceFor(id){const s=services.find(x=>x.id===id);if(!s)throw Error('Ukjent databasetjeneste.');return s;}
export function propertyInstallCompatible(row){return validDatabaseTarget(row);}
export function propertyInstallRequest(row,{token='',saved=null,projectId,initializeEmpty=false,account,web}){if(!propertyInstallCompatible(row))throw Error('Ugyldig lagret eiendomsdatabase.');if(!saved?.url)throw Error('Konfigurer Property Service API-adresse.');return validateInstallationInput({row,url:saved.url,account,web,token:token||saved?.token||newInstallToken(),initializeEmpty,projectId:saved?.projectId||projectId,expectedProjectId:saved?.projectId??null});}
export {catalogTarget,catalogCompatible};
const adapters=Object.freeze({properties:Object.freeze({prepare:prepareInstallation}),furniture:Object.freeze({prepare:(session,input)=>catalogOperation('furniture',{...input,session})}),rentals:Object.freeze({prepare:(session,input)=>catalogOperation('rentals',{...input,session})})});
export async function prepareServiceInstallation(id,session,input){const s=serviceFor(id);if(!Object.hasOwn(adapters,s.id))throw Error(s.service+': serverruntime og databaseskjema er ikke tilgjengelig.');return adapters[s.id].prepare(session,input);}
