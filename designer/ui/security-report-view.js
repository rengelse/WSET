'use strict';
/* Presentation only. Status and evidence originate in the authorized host. */
(()=>{
 const tr=s=>window.cbpmDesignerUi?.translate(s)||s;
 const label=(key,value)=>tr(key)+': '+(value??tr('Ikke verifisert'));
 const states={matches:'Samsvarer med registrerte verdier',changed:'Endret siden kontroll',unknown:'Ikke sammenlignet',not_applicable:'Ikke relevant'};
 const stages={audit_attempt:'Kontroll startet',audit_complete:'Lokal kontroll fullført – eksport ikke bekreftet',export_complete:'Lokal kontroll og eksport fullført',export_failed:'Eksporten ble ikke fullført',blocked:'Publisering blokkert av lokal kontroll',failed:'Kontroll ikke fullført',manual_https:'Manuell HTTPS-kontroll',after_publication:'Kontroll etter publisering',install:'Separat serverinstallasjon',rollback:'Tilbakeføring'};
 const severity={critical:'Kritiske',high:'Høye',medium:'Middels',low:'Lave',info:'Informasjon'};
 const checkStates={completed:'Kontroll fullført',incomplete:'Ufullstendig kontroll',not_verified:'Ikke verifisert',partial:'Delvis kontrollert',blocked:'Blokkert',error:'Kontrollfeil',review_required:'Krever gjennomgang'};
 const date=v=>v?window.cbpmDesignerUi?.formatDate(v)||v:tr('Ikke verifisert');
 function audit(report){return report?.report?.auditAfter||report?.report||null;}
 function summary(kind,report,evidence,{readError=false,target=null}={}){
  if(readError)return tr('Rapporten kunne ikke leses.');
  if(!report)return tr('Ingen lagret kontroll.');
  const a=audit(report),c=report.reportContext,lines=[];
  if(kind==='server'){
   const scope=report.verificationScope,verified=report.state==='verified';
   lines.push(tr(verified?(scope==='activation-canaries'?'Serverpolicy, headere og testmarkører kontrollert ved installasjon':scope==='publication-headers-and-policy-file'?'Serverpolicy og headere kontrollert etter publisering':'Tidligere serverkontroll – omfang ikke fastslått'):report.state==='rolled-back'?'Serverregler tilbakeført':report.state==='not-installed'?'Ingen WSET-administrert serverbeskyttelse':'Serverbeskyttelse ikke verifisert'));
   lines.push(label('Filisolasjon (testmarkører)',tr(verified&&scope==='activation-canaries'&&report.accessVerified===true?'Testmarkører avvist ved installasjon':'Ikke verifisert i denne kontrollen')));
   if(report.policyVersion!=null)lines.push(label('Serverpolicyversjon',report.policyVersion));
   if(report.artifactInventory)lines.push(label('Offentlig filinventar',report.artifactInventory.state+' · '+report.artifactInventory.artifactCount+' · '+tr('HTTP-tilgang ikke verifisert')));
   if(target&&['origin','profileId','accountRoot','webRoot'].some(k=>target[k]&&report[k]!==target[k]))lines.push(tr('Rapporten gjelder et annet servermål.'));
  }else if(kind==='local'){
   lines.push(tr(stages[c?.stage]||(report.status==='BLOCK'?'Publisering blokkert av lokal kontroll':report.status==='ALLOW_LOCAL_SCOPE'?'Lokal kontroll fullført – eksport ikke bekreftet':'Kontroll ikke fullført')));
   if(report.status==='BLOCK'&&c?.stage!=='blocked')lines.push(tr('Publisering blokkert av lokal kontroll'));
   lines.push(tr('Lokal pakkekontroll bekrefter ikke webhotellet.'));
   if(report.assetOptimization)lines.push(label('Optimaliserte ressurser',report.assetOptimization.optimized)+' · '+report.assetOptimization.beforeBytes+' → '+report.assetOptimization.afterBytes+' B');
  }else{
   lines.push(tr(report.status==='NOT_VERIFIED'||!a?'Kontroll ikke fullført':'Avgrenset HTTPS-kontroll – ikke full serververifisering'));
   if(a?.assessment)lines.push(label('Vurdering',tr(({BLOCK_RECOMMENDED:'Blokkering anbefalt',REVIEW_REQUIRED:'Krever gjennomgang',NO_CRITICAL_FINDINGS_IN_SCOPE:'Ingen kritiske funn innen kontrollomfanget'})[a.assessment]||a.assessment)));
   lines.push(tr('Publiserte filers kontrollsummer er ikke verifisert via HTTPS.'));
  }
  lines.push(label('Kontrolltidspunkt',date(c?.at||report.at||a?.createdAt)));
  if(c?.module?.version||a?.moduleVersion)lines.push(label('Kontrollert modulversjon',c?.module?.version||a.moduleVersion));
  if(c?.template)lines.push(label('Kontrollert mal',c.template.id+' · '+c.template.version));
  if(c?.origin||report.origin||kind==='live'&&a?.target)lines.push(label('Kontrollert domene',c?.origin||report.origin||a.target));
  if(c?.languages?.length)lines.push(label('Konfigurerte språk ved kontroll',c.languages.join(', ')));
  if(evidence?.binding==='legacy_unbound')lines.push(tr('Eldre rapport – mangler sikker kobling til versjon og eksport.'));
  else if(evidence?.binding==='recorded'){
   const fields=[['Modul', 'module'],['Mal','template'],['Prosjektinnstillinger','settings'],['Prosjektrevisjon','revision'],['HTTPS-domene','origin'],['Språk','languages'],['Analytics-innstilling','analytics'],['Eksportkvittering (ikke ny filkontroll)','exportReceipt']];
   lines.push(...fields.filter(([,k])=>evidence[k]&&evidence[k]!=='not_applicable').map(([k,v])=>label(k,tr(states[evidence[v]]||'Ikke sammenlignet'))));
  }
  if(a?.summary)lines.push(Object.entries(severity).map(([key,name])=>label(name,a.summary[key]??tr('Ikke verifisert'))).join(' · '));
  if(a?.checks)lines.push(...Object.entries(a.checks).map(([k,v])=>k+': '+tr(checkStates[v]||String(v))));
  return lines.join('\n');
 }
 function detail(report){
  if(!report)return '';
  const a=audit(report),list=v=>Array.isArray(v)?v.filter(f=>f&&typeof f==='object'):[],all=[...list(a?.findings),...list(report.websiteReview?.findings)];
  const seen=new Set(),findings=all.filter(f=>{const k=JSON.stringify(f);if(seen.has(k))return false;seen.add(k);return true;});
  const items=findings.map((f,i)=>[(i+1)+'. '+String(f.severity)+' · '+String(f.code)+' · '+String(f.path)+(f.line!=null?':'+f.line:''),String(f.message||''),f.recommendation?label('Anbefaling',f.recommendation):''].filter(Boolean).join('\n')).join('\n\n');
  // Complete diagnostics, including original audit, coverage, limitations, gate,
  // API inventory, per-language HTTPS evidence, and all findings. Never truncate.
  return [findings.length?tr('Alle funn')+' ('+findings.length+')\n\n'+items:'',tr('Fullstendige rapportdata')+'\n\n'+JSON.stringify(report,null,2)].filter(Boolean).join('\n\n');
 }
 window.wsetSecurityReportView={summary,detail};
})();
