// ULS 1.0.5 exposes metadata only. This module never submits or applies a configuration.
import {createHash} from 'node:crypto';
export const fields=Object.freeze(['name','protocol','host','port','tlsMode','remoteRoot','accountRoot','webRoot']);
const id=x=>typeof x==='string'&&/^[a-z][a-z0-9.-]{0,128}$/.test(x);
const revision=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
const fail=()=>{throw Error('Ugyldig eller endret prosjektkonfigurasjon.');};
export function scopeKey(scope){if(scope.program!=='wset'||!id(scope.project)||!['customer','user','license','service'].every(k=>typeof scope[k]==='string'&&scope[k].length>0))fail();return createHash('sha256').update(JSON.stringify([scope.service,scope.program,scope.customer,scope.project,scope.user,scope.license])).digest('hex');}
export function validateStatus(value,scope){
 if(!value||value.program!==scope.program||value.project!==scope.project||value.customer!==scope.customer||value.schemaVersion!==1||typeof value.configured!=='boolean'||!(value.revision===null||revision(value.revision))||!(value.updatedAt===null||typeof value.updatedAt==='string'&&Number.isFinite(Date.parse(value.updatedAt)))||value.configured&&!value.revision||((value.revision===null)!==(value.updatedAt===null)))fail();
 return {program:value.program,project:value.project,customer:value.customer,schemaVersion:1,configured:value.configured,revision:value.revision,updatedAt:value.updatedAt};
}
export function profileFields(profile){
 if(!profile||typeof profile.id!=='string'||!profile.id||!['sftp','ftps','ftp'].includes(profile.protocol)||!Number.isInteger(profile.port)||profile.port<1||profile.port>65535||!['explicit','implicit'].includes(profile.tlsMode)||!['www','public','public_html'].includes(profile.webRoot)||!(/^[a-zA-Z0-9.:-]+$/.test(profile.host||''))||!profile.name)fail();
 const out={};for(const key of fields){const v=profile[key];if(key!=='port'&&(typeof v!=='string'||v.length>2048||/[\x00-\x1f\x7f]/.test(v)))fail();out[key]=v;}return out;
}
export function compareFields(current,previous){return fields.map(field=>({field,value:current[field],state:!previous?'new':current[field]===previous[field]?'same':'changed'}));}
export function makeDraft({scope,profile,status,now=Date.now()}){const metadata=validateStatus(status,scope);if(metadata.configured)throw Error('Serveren har allerede en konfigurasjon. Feltkonflikter kan ikke avklares i ULS 1.0.5.');return {schema:1,scope:scopeKey(scope),sourceProfile:profile.id,baseRevision:metadata.revision,createdAt:new Date(now).toISOString(),configuration:{schemaVersion:1,serverProfile:profileFields(profile)}};}
export function viewDraft({scope,profile,draft,status}){const current=profileFields(profile);if(draft&&(draft.schema!==1||draft.scope!==scopeKey(scope)||!draft.configuration?.serverProfile))fail();const same=draft?.sourceProfile===profile.id;const remote=status?validateStatus(status,scope):null;return {fields:compareFields(current,same?draft.configuration.serverProfile:null),draft:draft?{createdAt:draft.createdAt,baseRevision:draft.baseRevision,sameProfile:same,conflict:remote?remote.configured||remote.revision!==draft.baseRevision:null}:null,remote};}
export async function requestStatus(client,scope){if(!client?.sessionToken())throw Error('Ny online-innlogging kreves for status.');return validateStatus(await client.projectConfigurationStatus(scope.project),scope);}
