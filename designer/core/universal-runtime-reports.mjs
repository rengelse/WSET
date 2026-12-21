/** Local, bounded, per-project latest report per phase; never included in a website package. */
import {sha} from './universal-module-contract.mjs';
import {readSafeProjectFile} from './safe-project-path.mjs';
import {writeSafeReport} from './safe-report-write.mjs';
const kinds=['generation','beforePublish','afterPublish','manual'];
function filename(id,kind){if(typeof id!=='string'||!id||!kinds.includes(kind))throw Error('Ugyldig modulrapport.');return sha(id)+'-'+kind+'.json';}
export function runtimeReportStore(root){return {async save(id,kind,records){const file=filename(id,kind),bytes=Buffer.from(JSON.stringify({schema:'wset-runtime-report-v1',kind,at:new Date().toISOString(),records},null,2)+'\n');await writeSafeReport(root,file,bytes,2*1024*1024);},async read(id,kind){try{return JSON.parse(await readSafeProjectFile(root,filename(id,kind),{maxBytes:2*1024*1024}));}catch(e){if(e.code==='ENOENT')return null;throw e;}}};}
