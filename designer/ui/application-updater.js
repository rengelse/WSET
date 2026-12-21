'use strict';
(()=>{
 function mount({api,prepare,refresh}){
  if(!api.updateStatus)return;
  const $=id=>document.getElementById(id),d=$('app-update-dialog'),alert=$('app-update-alert'),check=$('app-update-check'),install=$('app-update-install'),close=$('app-update-close'),progress=$('app-update-progress'),notes=$('app-update-notes'),status=$('app-update-status'),overview=$('app-update-overview'),panel=$('app-update-confirm'),cancel=$('app-update-cancel'),discard=$('app-update-discard'),approve=$('app-update-approve');
  let current=null,working=false,pending=null;
  const busy=()=>working||['downloading','installing'].includes(current?.phase);
  function render(s){current=s;const active=busy();$('app-version').textContent='v'+s.current;$('app-update-installed').textContent='Installert: v'+s.current;alert.hidden=!['available','downloading','installing'].includes(s.phase);alert.textContent=s.phase==='available'?'↑ Oppdatering':'↑ Oppdaterer …';alert.title=s.version?'WSET '+s.version:'Programoppdatering';check.disabled=active||s.phase==='checking'||s.phase==='unsupported';install.hidden=s.phase!=='available';install.disabled=active;close.disabled=active&&!pending;progress.hidden=!['downloading','installing'].includes(s.phase);progress.value=s.percent||0;notes.hidden=!s.notes;notes.setAttribute('data-no-translate','');notes.textContent=s.notes||'';
   const labels={idle:'Kontroller tilgjengelig ny versjon.',unsupported:'Programoppdateringer er ikke aktivert i denne utgaven.',checking:'Kontrollerer GitHub Releases …',current:'Du har nyeste publiserte versjon.',available:'Ny versjon tilgjengelig: v'+s.version,downloading:'Laster ned og verifiserer … '+Math.round(s.percent||0)+' %',installing:'Installerer og starter WSET på nytt …',error:'Oppdateringen kunne ikke fullføres: '+(s.error||'Ukjent feil')};status.textContent=labels[s.phase]||'';
  }
  // Use one modal throughout the update flow, with a separate confirmation view.
  function ask({from,to,dirty,draft=false}){
   if(pending)throw Error('En bekreftelse pågår allerede.');
   $('app-update-title').textContent='Oppdater WSET';$('app-update-versions').hidden=draft;
   $('app-update-from').textContent='v'+from;$('app-update-to').textContent='v'+to;
   $('app-update-confirm-heading').textContent=draft?'Du har en ulagret boligkladd':dirty?'Du har ulagrede endringer':'Installer ny versjon';
   $('app-update-confirm-text').textContent=draft?'Lagre boligkladden før WSET oppdateres?':dirty?'Lagre endringene i det aktive prosjektet før WSET oppdateres?':'WSET lastes ned, verifiseres og startes på nytt etter installasjon.';
   discard.hidden=!dirty||draft;approve.textContent=draft?'Lagre og fortsett':dirty?'Lagre og oppdater':'Oppdater nå';
   overview.hidden=true;panel.hidden=false;close.disabled=false;
   return new Promise(resolve=>{pending={resolve,choice:draft||dirty?'save':'install'};cancel.focus();});
  }
  function answer(choice){if(!pending)return;const p=pending;pending=null;panel.hidden=true;overview.hidden=false;$('app-update-title').textContent='Programoppdateringer';close.disabled=busy();p.resolve(choice);}
  async function open(){if(!d.open)d.showModal();try{render(await api.updateStatus());}catch(e){status.textContent=e.message;}}
  alert.addEventListener('click',open);$('app-update-open').addEventListener('click',open);close.addEventListener('click',()=>{if(pending)answer('cancel');else if(!busy())d.close();});d.addEventListener('cancel',e=>{if(pending){e.preventDefault();answer('cancel');}else if(busy())e.preventDefault();});d.addEventListener('close',()=>answer('cancel'));
  cancel.addEventListener('click',()=>answer('cancel'));discard.addEventListener('click',()=>{if(!discard.hidden)answer('discard');});approve.addEventListener('click',()=>{if(pending)answer(pending.choice);});
  api.onUpdateConfirm?.(async request=>{
   let choice='cancel';try{if(working&&d.open)choice=await ask({from:request.current,to:request.version,dirty:request.dirty});}catch{}
   try{await api.updateConfirmReply({id:request.id,choice});}catch(e){status.textContent=e.message;}
  });
  check.addEventListener('click',async()=>{try{render(await api.updateCheck());}catch(e){status.textContent=e.message;}});
  install.addEventListener('click',async()=>{if(busy()||current?.phase!=='available')return;working=true;render(current);try{if(!await prepare(async()=>await ask({from:current.current,to:current.version,draft:true})==='save'))return;render(await api.updateInstall());}catch(e){status.textContent=e.message;}finally{answer('cancel');working=false;if(current?.phase!=='installing'){const message=status.textContent;try{await refresh?.();}catch{}render(current);if(message)status.textContent=message;}}});
  api.onUpdateState?.(render);api.updateStatus().then(render).catch(()=>{});
 }
 window.wsetApplicationUpdates={mount};
})();
