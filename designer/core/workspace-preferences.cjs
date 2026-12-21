'use strict';
// Small UI settings and task lists. No website data, passwords or arbitrary filesystem access.
const fs=require('node:fs'),path=require('node:path'),{randomUUID}=require('node:crypto');
const taskKey=/^wset-tasks-v1:([a-f0-9-]{36})$/i;
const TASK_FILE='.wset-tasks.json';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const allowed=k=>typeof k==='string'&&k.length<=4200&&(k==='cbpm-designer-ui-language'||/^wset-(?:width-[\w-]+|navigation-mode-rc18|tree-visible|inspector-visible|project-dashboard-view)$/.test(k)||/^wset-(?:tasks|workspace)-v1:[a-f0-9-]{36}$/i.test(k)||/^wset-furniture-language-v1:[a-f0-9]{16}$/.test(k));
function taskArray(value){
 if(typeof value!=='string'||value.length>200000)throw Error('Ugyldig oppgavedata.');
 const rows=JSON.parse(value);if(!Array.isArray(rows)||rows.some(t=>!t||typeof t!=='object'||Array.isArray(t)||typeof t.text!=='string'))throw Error('Ugyldig oppgaveliste.');return rows;
}
function ordinary(file,max=1024*1024){const st=fs.lstatSync(file);if(!st.isFile()||st.isSymbolicLink()||st.size>max||path.relative(fs.realpathSync(file),path.resolve(file))!=='')throw Error('Utrygg eller for stor prosjektfil: '+file);return fs.readFileSync(file,'utf8');}
function projectTaskPath(root,id){
 if(!uuid.test(id||'')||!path.isAbsolute(root))throw Error('Ugyldig prosjektidentitet.');
 const meta=JSON.parse(ordinary(path.join(root,'.wset-local-project.json')));if(meta.schema!==1||meta.id!==id)throw Error('Prosjektidentiteten er endret.');
 return path.join(root,TASK_FILE);
}
function readProjectTasks(root,id){const target=projectTaskPath(root,id);try{const doc=JSON.parse(ordinary(target,4*1024*1024));if(doc.schema!==1)throw Error('Ukjent oppgaveformat.');return JSON.stringify(taskArray(JSON.stringify(doc.tasks)));}catch(e){if(e.code==='ENOENT')return null;throw e;}}
function writeProjectTasks(root,id,value,{initial=false}={}){const rows=taskArray(value),target=projectTaskPath(root,id);const old=readProjectTasks(root,id);if(initial&&old!==null)return old;if(old===JSON.stringify(rows))return old;const tmp=target+'.tmp-'+randomUUID();try{fs.writeFileSync(tmp,JSON.stringify({schema:1,tasks:rows})+'\n',{flag:'wx',mode:0o600,flush:true});if(initial){try{fs.linkSync(tmp,target);}catch(e){if(e.code!=='EEXIST')throw e;return readProjectTasks(root,id);}}else{if(readProjectTasks(root,id)!==old)throw Error('Oppgavelisten ble endret. Last inn på nytt.');fs.renameSync(tmp,target);}return JSON.stringify(rows);}finally{fs.rmSync(tmp,{force:true});}}
function createWorkspacePreferences(file){
 let state={schema:1,values:{}};
 try{state=JSON.parse(fs.readFileSync(file,'utf8'));if(state.schema!==1||!state.values||typeof state.values!=='object')throw Error('Ugyldige WSET-innstillinger.');}catch(e){if(e.code!=='ENOENT')throw e;}
 const save=next=>{const bytes=JSON.stringify(next,null,2)+'\n';if(Buffer.byteLength(bytes)>4*1024*1024)throw Error('WSET-innstillingene er for store.');fs.mkdirSync(path.dirname(file),{recursive:true});const tmp=file+'.tmp-'+randomUUID();try{fs.writeFileSync(tmp,bytes,{flag:'wx',mode:0o600});fs.renameSync(tmp,file);state=next;}finally{fs.rmSync(tmp,{force:true});}};
 return {
  importValues(values){if(!values||typeof values!=='object'||Array.isArray(values))throw Error('Ugyldig innstillingsimport.');const next={...state.values};for(const [k,v] of Object.entries(values)){if(!allowed(k)||typeof v!=='string'||v.length>200000||Object.hasOwn(next,k))continue;if(taskKey.test(k)){try{taskArray(v);}catch{continue;}}next[k]=v;}if(JSON.stringify(next)!==JSON.stringify(state.values))save({...state,values:next});return true;},
  migrateTasks(root,id){const current=readProjectTasks(root,id);if(current!==null)return current;const legacy=state.values['wset-tasks-v1:'+id];return legacy===undefined?null:writeProjectTasks(root,id,legacy,{initial:true});},
  getProjectTasks(root,id,key){if(key!=='wset-tasks-v1:'+id)throw Error('Prosjektet er endret.');return this.migrateTasks(root,id);},
  setProjectTasks(root,id,key,value){if(key!=='wset-tasks-v1:'+id)throw Error('Prosjektet er endret.');this.migrateTasks(root,id);writeProjectTasks(root,id,value);return true;},
  get:k=>allowed(k)?state.values[k]??null:null,
  set(k,v){if(!allowed(k)||typeof v!=='string'||v.length>200000)throw Error('Ugyldig WSET-innstilling.');if(state.values[k]!==v)save({...state,values:{...state.values,[k]:v}});return true;}
 };
}
module.exports={createWorkspacePreferences,TASK_FILE,readProjectTasks,writeProjectTasks};
