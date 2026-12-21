'use strict';
const {randomUUID}=require('node:crypto');
const {AsyncLocalStorage}=require('node:async_hooks');
const labels={'wset:property-service:read':'Leser eiendommer','wset:property-service:write':'Behandler eiendommer','property-service-scheduled':'Oppdaterer boligfeed',
 'wset:rental:database':'Behandler utleiekatalog','wset:project:export-zip':'Eksporterer prosjekt','wset:project:import-zip':'Importerer prosjekt',
 'wset:modules:deployment':'Kontrollerer / oppdaterer modul på webhotellet',
 'wset:analytics:verify':'Kontrollerer Analytics-tilkobling','wset:analytics:provision':'Installerer / oppdaterer Website Analytics','wset:analytics:recover':'Gjenoppretter Analytics-tilgang','wset:analytics:sync':'Synkroniserer statistikk','cbpm:export':'Genererer nettside','cbpm:save':'Lagrer nettsted','cbpm:saveAs':'Lagrer prosjektkopi','wset:publication:start':'Klargjør publisering','wset:translation:install':'Laster ned oversettelsesmodell','wset:translation:warm':'Starter oversettelsesmotor','wset:translation:translate':'Oversetter tekst','wset:translation:content':'Oversetter nettsideinnhold','wset:templates:switch-commit':'Bytter nettsidemal','wset:server:connect':'Kobler til server','wset:server:test':'Tester servertilkobling','wset:server:list':'Henter filliste','wset:server:transfer':'Klargjør filoverføring','wset:server:retry':'Klargjør nytt overføringsforsøk','wset:server:property-lifecycle':'Administrerer serverinstallasjon','wset:server:scheduled-tasks':'Administrerer planlagte oppgaver','wset:server:diagnostics':'Henter serverdiagnostikk','wset:server:operation':'Behandler serverfiler','wset:assistant:import':'Importerer modul','wset:dashboard:list':'Henter nettsteder','wset:analytics:cached':'Leser lokal statistikk','wset:analytics:status':'Kontrollerer statistikktilkobling','wset:translation:preload':'Klargjør oversettelsesmotor'};
// Presentation only: safety accounting retains all jobs, including passive reads.
const routineChannels=new Set(['property-service-scheduled','wset:property-service:read','wset:project-workspace:summary','wset:project-workspace:events','wset:project-workspace:status','wset:project-workspace:touch','cbpm:state','cbpm:health','wset:workspace:status','wset:dashboard:covers','wset:dashboard:list','wset:analytics:cached','wset:analytics:status','wset:publication:status','wset:modules:catalog','wset:modules:panel','wset:translation:status']);
const routineOperation=channel=>routineChannels.has(channel);
Object.assign(labels,{'wset:project-workspace:summary':'Oppdaterer driftsoversikt','wset:account:sync-license':'Synkroniserer lisens'});
function createOperationLifecycle({clock=Date.now}={}){
 const active=new Map(),scope=new AsyncLocalStorage();let closing=false;
 async function run(channel,fn,{cancel,canCancel,requestId}={}){
  if(closing)throw Error('WSET avsluttes.');
  const id=randomUUID(),entry={id,channel,finished:false,task:null,label:labels[channel]||channel.replace(/^wset:|^cbpm:/,'').replace(/:/g,' · '),started:clock(),cancel,canCancel,requestId,cancelling:false};active.set(id,entry);
  try{return await scope.run(id,fn);}finally{entry.finished=true;if(!entry.task)active.delete(id);}
 }
 // Adopt a detached transfer into the originating operation instead of exposing
 // a second progress row. A standalone transfer is also registered here.
 function attach({state,done,cancel}){
  let entry=active.get(scope.getStore());
  if(!entry||entry.task){const id=randomUUID(),initial=state();entry={id,channel:'server-transfer',label:initial.label,started:initial.started,finished:true,cancelling:false};active.set(id,entry);}
  const task={state,cancel};entry.task=task;
  const clear=()=>{if(entry.task!==task)return;entry.task=null;if(entry.finished)active.delete(entry.id);};
  Promise.resolve(done).then(clear,clear);
  return entry.id;
 }
 function cancellable(entry){return !entry.cancelling&&(entry.task?!!entry.task.state().cancellable:!!entry.cancel&&(!entry.canCancel||entry.canCancel()));}
 function cancel(id){const entry=active.get(id);if(!entry||!cancellable(entry))return false;const accepted=entry.task?entry.task.cancel():entry.cancel();if(accepted===false)return false;entry.cancelling=true;return true;}
 function list(){return [...active.values()].map(e=>{const task=e.task?.state();return {id:e.id,channel:e.channel,label:task?.label||e.label,started:e.started,lastActivity:task?.progress?.updatedAt||e.progress?.updatedAt||e.started,...(task?.progress||e.progress?{progress:task?.progress||e.progress}:{}),cancellable:cancellable(e),cancelling:e.cancelling||!!task?.cancelling};});}
 function report(update={}){const entry=active.get(scope.getStore());if(!entry)return;const detail=String(update.detail||'').slice(0,300),reference=String(update.reference||'').slice(0,120);const total=Number.isSafeInteger(update.total)&&update.total>0?update.total:null,completed=total!==null&&Number.isSafeInteger(update.completed)?Math.max(0,Math.min(total,update.completed)):null,failed=completed!==null&&Number.isSafeInteger(update.failed)?Math.max(0,Math.min(completed,update.failed)):null;entry.progress={detail,reference,total,completed,failed,...(update.state==='queued'?{state:'queued'}:{}),updatedAt:clock()};}
 return {run,attach,report,list,cancel,cancelRequest:requestId=>{const e=[...active.values()].find(x=>x.channel==='wset:analytics:sync'&&x.requestId===requestId);return e?cancel(e.id):false;},freeze:()=>{closing=true;},thaw:()=>{closing=false;},isClosing:()=>closing};
}
function networkMessage(error){if(error?.analyticsDiagnostic===true)return error.message;const message=String(error?.message||error||''),code=String(error?.cause?.code||error?.code||'');
 if(error?.name==='AbortError'||code==='ABORT_ERR')return 'Statistikkoppdateringen ble avbrutt.';
 if(error?.name==='TimeoutError'||/TIMEOUT|ETIMEDOUT/.test(code))return 'Webhotellet svarte ikke innen tidsgrensen.';
 if(/ENOTFOUND|EAI_AGAIN/.test(code))return 'Finner ikke nettstedets domene (DNS).';
 if(/CERT|TLS|SSL|SELF_SIGNED|UNABLE_TO_VERIFY/.test(code))return 'Kunne ikke etablere sikker HTTPS-tilkobling. Kontroller sertifikatet.';
 if(/ECONNREFUSED/.test(code))return 'Webhotellet avviste HTTPS-tilkoblingen.';
 if(/\(401\)/.test(message))return 'Analytics-lesenøkkelen ble avvist (401).';
 if(/\(403\)/.test(message))return 'Tilgang til statistikk avvist (403).';
 if(/\(404\)/.test(message))return 'Analytics-endepunktet finnes ikke (404). Kontroller publisering og domene.';
 if(/\(5\d\d\)/.test(message))return 'Webhotellet rapporterer en intern feil '+message.match(/\(5\d\d\)/)[0]+'.';
 if(/fetch failed|network error/i.test(message))return 'Kunne ikke koble til nettstedet via HTTPS. Kontroller domene, nettverk og sertifikat.';
 if(/invalid analytics|duplicate analytics|missing analytics response|unexpected token|\(200\)/i.test(message))return 'Ugyldig statistikkrespons fra webhotellet. Kontroller Analytics-versjon og serveroppsett.';
 return message;
}
// The same coordinator is used for title-bar close and application quit.
function createShutdownCoordinator({lifecycle,busy,list,cancel,confirm,hasUnsaved,persist,close,blocked=()=>false,wait=()=>new Promise(r=>setTimeout(r,100)),onError=async()=>{}}){
 let pending=false,approved=false,waiting=false;
 async function request(){
  if(pending||approved||blocked())return false;
  pending=true;
  try{
   if(busy()){
    const rows=list(),canCancel=rows.some(x=>x.cancellable);
    const detail=rows.map(x=>x.label+(x.started?' · '+Math.max(0,Math.floor((Date.now()-x.started)/1000))+' sek':'')+(x.cancellable?' · kan avbrytes':' · må fullføres')).join('\n');
    const answer=await confirm({title:'Avslutt WSET',message:'Følgende operasjoner pågår:',detail,buttons:['Tilbake til WSET','Vent og avslutt',...(canCancel?['Avbryt og avslutt']:[])],cancelId:0});
    if(answer.response!==1&&!(canCancel&&answer.response===2))return false;
    lifecycle.freeze();waiting=true;
    if(answer.response===2)for(const row of list())if(row.cancellable)cancel(row.id);
    while(waiting&&busy())await wait();
    if(!waiting)return false;waiting=false;
   }
   lifecycle.freeze();
   if(hasUnsaved()){const a=await confirm({type:'warning',title:'Ulagrede endringer',message:'Lagre endringene før du avslutter WSET?',buttons:['Avbryt','Lagre og avslutt','Forkast endringer'],cancelId:0});if(a.response!==1&&a.response!==2)return false;if(a.response===1)await persist();}
   approved=true;try{close();}catch(e){approved=false;throw e;}return true;
  }catch(e){await onError(e);return false;}
  finally{if(!approved)lifecycle.thaw();pending=false;waiting=false;}
 }
 return {request,pending:()=>pending,approved:()=>approved,waiting:()=>waiting,resume:()=>{if(!waiting)return false;waiting=false;return true;},veto:()=>{approved=false;lifecycle.thaw();}};
}
module.exports={createOperationLifecycle,createShutdownCoordinator,networkMessage,routineOperation};
