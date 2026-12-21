/** Host-owned panel queries and explicit, bounded manual report actions. */
import {selectedProgramModule,moduleReference} from './module-library.mjs';
import {universalId,validateUniversalSettings,sha} from './universal-module-contract.mjs';
import {assertBackendApproved} from './universal-backend.mjs';
import {collectHttpMetrics} from './universal-http.mjs';
import {runWasm} from './universal-wasm.mjs';
import {reportStages,reportOperation,uiId} from './universal-ui-contract.mjs';
const sameRef=(a,b)=>a?.id===b.id&&a?.version===b.version&&a?.checksum===b.checksum;
const actionKey=(projectId,id,action)=>JSON.stringify(['wset-ui-action-v1',projectId,id,action]);
async function context({libraryRoot,project,input}){
 if(!project||typeof project.projectId!=='string'||!project.projectId||input?.projectId!==project.projectId||!universalId(input.id))throw Error('Prosjekt eller modul er endret.');
 const cfg=project.site?.universalModules?.[input.id];if(cfg?.enabled!==true)throw Error('Aktiver modulen på nettstedet først.');
 const selected=await selectedProgramModule({libraryRoot,id:input.id});if(!selected?.manifest.ui)throw Error('Modulpanelet er ikke tilgjengelig.');
 const ref=moduleReference(selected);if(!sameRef(input.ref,ref))throw Error('Modulversjonen er endret. Åpne panelet på nytt.');
 if(selected.manifest.server)await assertBackendApproved(libraryRoot,ref,selected.files);
 const settings=validateUniversalSettings(selected.manifest,cfg.settings,project.site);
 return {selected,ref,settings,ui:selected.manifest.ui,projectId:project.projectId,projectRoot:project.root,settingsHash:sha(JSON.stringify(settings))};
}
function safeRecord(r){if(r?.type==='message')return reportOperation({op:'report',message:r.message});if(r?.type==='metric')return reportOperation({op:'metric',key:r.key,value:r.value});if(r?.type==='fileCount'&&['public','private'].includes(r.scope)&&Number.isSafeInteger(r.count)&&r.count>=0)return {type:'fileCount',scope:r.scope,count:r.count};return null;}
function view(report,kind,ref,settingsHash){
 if(report?.schema!=='wset-runtime-report-v1'||report.kind!==kind||typeof report.at!=='string'||!Number.isFinite(Date.parse(report.at))||!Array.isArray(report.records))return null;
 const phases=kind==='generation'?['beforeGenerate','generate','finalizePackage','finalizeWebsite','beforeValidate']:kind==='manual'?['manual']:[kind];const records=[];let matched=false;
 for(const entry of report.records){if(!sameRef(entry?.ref,ref)||!phases.includes(entry.phase)||entry.status!=='passed'||!Array.isArray(entry.records))continue;if(entry.settingsHash!==settingsHash)continue;matched=true;for(const r of entry.records.slice(0,40)){const checked=safeRecord(r);if(checked)records.push({...checked,phase:entry.phase});}}
 return matched?{at:report.at,records:records.slice(0,120)}:null;
}
const reportKey=(c,a)=>a?.http?JSON.stringify(['wset-http-action-v1',c.projectId,c.projectRoot,c.ref.id,a.id]):actionKey(c.projectId,c.ref.id,a.id);
const credentialScope=(c,a)=>({projectId:c.projectId,projectRoot:c.projectRoot,ref:c.ref,action:a.id,url:a.http.url});
async function actionReportHash(c,a,vault){if(a?.http?.auth!=='bearer')return c.settingsHash;if(!vault)return null;const revision=await vault.revision(credentialScope(c,a));return revision?sha(JSON.stringify([c.settingsHash,revision])):null;}
export async function modulePanelData({libraryRoot,project,input,store,vault}){
 const c=await context({libraryRoot,project,input}),reports={},credentials={};
 for(const a of c.ui.actions)if(a.http?.auth==='bearer')credentials[a.id]=!!(vault&&await vault.revision(credentialScope(c,a)));
 for(const source of new Set(c.ui.panels.map(p=>p.source))){const manual=source.startsWith('action:'),kind=manual?'manual':source,key=manual?reportKey(c,c.ui.actions.find(a=>a.id===source.slice(7))):c.projectId;if(!manual&&!reportStages.includes(kind))continue;const hash=manual?await actionReportHash(c,c.ui.actions.find(a=>a.id===source.slice(7)),vault):c.settingsHash;reports[source]=hash?view(await store.read(key,kind),kind,c.ref,hash):null;}
 return {ref:c.ref,ui:c.ui,reports,credentials,privateProvisioning:c.selected.manifest.privateProvisioning||null};
}
export async function setModuleCredential({libraryRoot,project,input,store,vault,confirm}){
 const c=await context({libraryRoot,project,input}),a=c.ui.actions.find(a=>a.id===input.action);
 if(a?.http?.auth!=='bearer'||!vault||typeof confirm!=='function')throw Error('Ukjent nøkkelhandling.');
 if(!await confirm({name:c.selected.manifest.name,ref:c.ref,url:a.http.url,kind:input.value===null?'delete':'store'}))throw Error('Nøkkelhandling avbrutt.');
 await vault.set(credentialScope(c,a),input.value);return modulePanelData({libraryRoot,project,input,store,vault});
}
export async function runModulePanelAction({libraryRoot,project,input,store,vault,confirm,fetchJson}){
 const c=await context({libraryRoot,project,input});if(!uiId(input.action))throw Error('Ugyldig modulhandling.');const a=c.ui.actions.find(a=>a.id===input.action);if(!a)throw Error('Ukjent modulhandling.');
 if(a.http){
  if(typeof confirm!=='function'||!await confirm({name:c.selected.manifest.name,ref:c.ref,url:a.http.url,kind:'request',auth:a.http.auth}))throw Error('HTTPS-kontroll avbrutt.');
  const hash=await actionReportHash(c,a,vault);if(!hash)throw Error('Lokal API-nøkkel mangler.');
  const bearer=a.http.auth==='bearer'?await vault.get(credentialScope(c,a)):null;
  const records=await collectHttpMetrics(a.http,bearer,{fetchJson});
  if(hash!==await actionReportHash(c,a,vault))throw Error('API-nøkkelen er endret under kontrollen.');
  await store.save(reportKey(c,a),'manual',[{ref:c.ref,phase:'manual',status:'passed',settingsHash:hash,records}]);return modulePanelData({libraryRoot,project,input,store,vault});
 }
 const ops=[...a.operations];if(a.runWasm){const r=c.selected.manifest.runtime;if(!r?.permissions.includes('report'))throw Error('Rapporttillatelse mangler.');const out=await runWasm(c.selected.files.get(r.file),{schema:'wset-wasm-input-v1',phase:'manual',actionId:a.id,settings:c.settings,committed:false});if(!Array.isArray(out)||out.length>20||out.some(x=>!reportOperation(x)))throw Error('Modulhandlingen forsøkte en ikke tillatt operasjon.');ops.push(...out);}
 const records=ops.map(reportOperation);if(records.some(x=>!x))throw Error('Ugyldig handlingsresultat.');await store.save(actionKey(c.projectId,c.ref.id,a.id),'manual',[{ref:c.ref,phase:'manual',status:'passed',settingsHash:c.settingsHash,records}]);return modulePanelData({libraryRoot,project,input,store,vault});
}
