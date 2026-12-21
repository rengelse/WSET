// Host-owned validation for stored server and database profiles.
import {posix} from 'node:path';
export function databaseTarget(row,{password=false}={}){
 const host=row?.host,port=row?.port,database=row?.database,username=row?.username;
 if(typeof host!=='string'||!/^(?=.{1,253}$)[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/i.test(host)||host.includes('..')||!Number.isInteger(port)||port<1||port>65535||typeof database!=='string'||!/^[a-zA-Z0-9_.-]{1,64}$/.test(database)||typeof username!=='string'||!/^[a-zA-Z0-9_.-]{1,106}$/.test(username)||password&&(typeof row.password!=='string'||!row.password||Buffer.byteLength(row.password)>2048||row.password.includes('\0')))throw Error('Ugyldig databaseprofil.');
 return {host,port,database,username,...(password?{password:row.password}:{})};
}
export function validDatabaseTarget(row){try{databaseTarget(row);return true;}catch{return false;}}
export function privateAccount(account){if(typeof account!=='string'||!/^\/(?:[A-Za-z0-9_.-]+\/)*[A-Za-z0-9_.-]+$/.test(account)||account.split('/').some(x=>x==='.'||x==='..')||['www','public','public_html','storage','app','config','vendor'].includes(posix.basename(account).toLowerCase()))throw Error('Ugyldig privat kontomappe.');return account;}
export function serviceWeb(account,web){privateAccount(account);if(!['www','public','public_html'].some(n=>web===account+'/'+n))throw Error('Ugyldig webrot.');return web;}
export function catalogEndpoint(id,value,manager=false){if(!['furniture','rentals'].includes(id))throw Error('Ukjent katalogtjeneste.');const u=new URL(String(value));if(u.protocol!=='https:'||u.username||u.password||u.port||u.search||u.hash||![`/api/${id}-v1`,`/api/${id}-v1/`,`/api/${id}-v1/index.php`,...(manager?[`/api/${id}-v1/manage.php`]:[])].includes(u.pathname))throw Error('Oppgi tjenestens HTTPS API-adresse.');u.pathname=`/api/${id}-v1/${manager?'manage':'index'}.php`;return u.href;}
