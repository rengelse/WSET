import {mkdir,mkdtemp,writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {createSignedPropertyRuntime,createLocalPropertyRuntime,validateRuntimeReference} from './template-property-runtime.mjs';
import {validateTemplateArchive} from './project-archive.mjs';
const digest=b=>createHash('sha256').update(b).digest('hex');
export function licensedLibrary(library,allowed,{verifyTemplateProof}={}){
 const visible=item=>allowed().includes(item.template.id);
 const list=async()=>{const report=await library.list();return {...report,items:report.items.filter(visible),conflicts:(report.conflicts||[]).filter(visible)};};
 const requireKey=async key=>{const item=(await list()).items.find(i=>i.key===key);if(!item)throw Error('Malen er ikke tildelt kontoen.');return item;};
 const out={list,import:()=>{throw Error('Maler distribueres via License Manager.');}};
 for(const key of ['previews','create','stagePreview','mappingTarget','sourceTarget','source'])out[key]=async(id,...args)=>{await requireKey(id);return library[key](id,...args);};
 out.runtimeProfile=async ref=>{validateRuntimeReference(ref);const report=await list();const matches=report.items.filter(i=>i.template.id===ref.id&&i.template.templateVersion===ref.version&&i.digest===ref.digest);if(!report.complete||matches.length!==1)throw Error('Malversjon må finnes entydig i malbiblioteket.');const proof=await library.templateProof(ref.digest);let manifest=null;if(proof!==null){if(!verifyTemplateProof)throw Error('Signert malpakke kan ikke verifiseres.');manifest=await verifyTemplateProof(proof);}const target=await out.sourceTarget(matches[0].key,ref.digest);if(!allowed().includes(ref.id))throw Error('Malen er ikke tildelt kontoen.');return proof===null?createLocalPropertyRuntime(ref,target):createSignedPropertyRuntime(ref,target,manifest);};
 return out;
}
export async function syncTemplates({library,runtime,allowed,stillAllowed,scratchRoot}){
 const rows=[];if(!allowed.length)return rows;
 const catalog=await runtime.templateCatalog();
 for(const row of catalog){if(!allowed.includes(row.template)||!stillAllowed())continue;
  try{
   const old=(await library.list()).items.find(x=>x.template.id===row.template&&x.template.templateVersion===row.version);
   if(old){if(old.digest!==row.sha256)throw Error('Samme malversjon har annet lokalt innhold. Eksisterende fil er beholdt.');if(!stillAllowed())break;await library.recordTemplateProof(row);rows.push({id:row.template,version:row.version,status:'installed'});continue;}
   const bytes=await runtime.downloadTemplate(row);if(!stillAllowed())break;
   if(digest(bytes)!==row.sha256)throw Error('Malens kontrollsum stemmer ikke.');
   await mkdir(scratchRoot,{recursive:true});const dir=await mkdtemp(join(scratchRoot,'licensed-template-'));try{const checked=await validateTemplateArchive({bytes,scratchDir:join(dir,'validation')});if(checked.template.id!==row.template||checked.template.templateVersion!==row.version)throw Error('Malmetadata samsvarer ikke.');const file=join(dir,'template.zip');await writeFile(file,bytes,{flag:'wx'});if(!stillAllowed())break;const result=await library.import(file);if(result.entry.template.id!==row.template||result.entry.template.templateVersion!==row.version||result.entry.digest!==row.sha256)throw Error('Malmetadata samsvarer ikke.');if(!stillAllowed())break;await library.recordTemplateProof(row);rows.push({id:row.template,version:row.version,status:'installed'});}finally{await rm(dir,{recursive:true,force:true});}
  }catch(e){rows.push({id:row.template,version:row.version,status:'error',error:e.message});}
 }
 for(const id of allowed)if(!rows.some(r=>r.id===id))rows.push({id,status:'pending'});return rows;
}
