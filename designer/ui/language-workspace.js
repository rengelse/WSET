'use strict';
// Standalone language workspace: same project model and IPC as the visual editor.
(()=>{
 const message=(id,args,fallback)=>window.cbpmDesignerUi?.formatMessage(id,args)??fallback;
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const flags=['no','en','es','de','da','fi','fr','nl','pl','sv','ru'];
 const symbols={no:'🇳🇴',en:'🇬🇧',es:'🇪🇸',de:'🇩🇪',da:'🇩🇰',fi:'🇫🇮',fr:'🇫🇷',nl:'🇳🇱',pl:'🇵🇱',sv:'🇸🇪',ru:'🇷🇺'};
 const flag=l=>{const v=l.flag||'',code=Object.keys(symbols).find(k=>symbols[k]===v)||(v==='GB'?'en':flags.includes(v.toLowerCase())?v.toLowerCase():!v&&flags.includes(l.code)?l.code:null);return code?`<img class="lw-flag" src="./flags/${code}.svg" alt="">`:`<span class="lw-flag-text" data-lw-literal>${esc(v||l.code.toUpperCase())}</span>`;};
 const groupNames={pages:'Sider',sections:'Seksjoner',pageContent:'Sideinnhold',categories:'Kategorier',services:'Tjenester',projects:'Prosjekter',team:'Ansatte',reviews:'Kundeomtaler',assistant:'AI-chat',global:'Juridisk og globalt innhold',ui:'Maltekster og navigasjon'};
 const fieldNames={title:'Overskrift',seoTitle:'SEO-tittel',seoDescription:'SEO-beskrivelse',text:'Tekst',kicker:'Overtittel',buttonText:'Knappetekst',imageAlt:'Alt-tekst',alt:'Alt-tekst',caption:'Bildetekst',heroTitle:'Hovedoverskrift',heroIntro:'Ingress',desc:'Beskrivelse',place:'Sted',head:'Overskrift',body:'Omtale',by:'Navn',role:'Rolle',description:'Beskrivelse',subtitle:'Undertittel',welcome:'Velkomstmelding',extra:'Tilleggsinformasjon',intro:'Introduksjon',contact:'Kontakttekst'};
 function entryInfo(e,site){
  const [,kind,id,...tail]=e.key.split('.');
  const type=e.kind==='ui'||!e.key.startsWith('content.')?'ui':kind;
  const page=type==='ui'?(e.pageIds?.length===1?e.pageIds[0]:''):['pages','sections','pageContent'].includes(type)?id:({categories:'services',services:'services',projects:'projects',team:'about',reviews:'reviews'})[type]||'';
  const p=site.sitePages?.find(p=>p.id===page),src=site.defaultLanguage;
  const pageName=p?.title?.[src]||page;
  const collection=site[type]?.find?.(x=>x.id===id);
  const name=collection?.title?.[src]||collection?.name||collection?.head?.[src]||id;
  const field=fieldNames[type==='assistant'?id:tail.at(-1)]||(tail.includes('items')?'Listepunkt '+(Number(tail.at(-1))+1):tail.at(-1)||'Tekst');
  const group=page||type;
  const globalNames={footer:'Bunntekst',legal:'Juridisk informasjon',privacy:'Personvernerklæring',cookies:'Informasjonskapsler',terms:'Vilkår og betingelser',disclaimer:'Ansvarsfraskrivelse'};
  const label=type==='global'?`${globalNames[id]||id} · ${field}`:type==='ui'?'Maltekst':type==='pages'&&tail[0]==='title'?'Sidetittel':collection?`${name} · ${field}`:type==='sections'?`${tail[0]} · ${field}`:field;
  return {...e,type,page,group,groupName:pageName||groupNames[type]||type,label};
 }
 function create({host,api,change,toast,addLanguage,isActive,canConfigure=()=>false}){
  let site=null,root=null,loadedSite=null,request=0,data={},target='',source='',mode='overview',query='',pageFilter='all',kindFilter='all',status='all',groups=new Map(),drag=null,loading=false,loadError='',queue=Promise.resolve(true),drafts=new Map(),autoJob=null,autoStatus='';
  const languages=()=>[...(site?.languages||[])].sort((a,b)=>(a.order??0)-(b.order??0));
  const lang=code=>languages().find(l=>l.code===code);
  const report=code=>data[code]?.report;
  const keyFor=(code,key)=>JSON.stringify([code,key]);
  const value=e=>drafts.get(keyFor(target,e.key))?.value??e.value;
  function selectTarget(code){if(!lang(code))return;target=code;if(source===target&&target!==site.defaultLanguage)source=site.defaultLanguage;groups.clear();draw();}
  function ensureSelection(){if(!lang(source))source=site.defaultLanguage;if(!lang(target))target=languages().find(l=>l.code!==source&&l.enabled!==false)?.code||languages().find(l=>l.code!==source)?.code||source;}
  function progress(r){return r?`<div class="lw-progress"><span>${r.translated} / ${r.total}</span><progress max="${r.total||1}" value="${r.translated}" aria-label="Utfylte tekster"></progress></div>`:'<span class="lw-muted">…</span>';}
  function options(items,selected){return items.map(([id,name])=>`<option value="${esc(id)}" ${id===selected?'selected':''}>${esc(name)}</option>`).join('');}
  function select(id,label,items,selected){return `<label class="lw-select"><span>${esc(label)}</span><select id="${id}">${options(items,selected)}</select></label>`;}
  function summary(){const active=languages().filter(l=>l.enabled!==false&&l.code!==site.defaultLanguage);const reports=active.map(l=>report(l.code));if(!reports.every(Boolean))return '<span class="lw-muted">Laster språkstatus …</span>';const total=reports.reduce((n,r)=>n+r.total,0),done=reports.reduce((n,r)=>n+r.translated,0);return `<div class="lw-total"><span>Utfylte tekster · aktive målspråk</span><strong>${done} / ${total}</strong><progress max="${total||1}" value="${done}" aria-label="Utfylte tekster i aktive målspråk"></progress></div>`;}
  function overview(){return `<section class="lw-card lw-overview"><div class="lw-card-head"><h2>Språkoversikt</h2><button class="btn btn-primary" data-lw-action="add">+ Legg til språk</button></div><div class="lw-language-table"><div class="lw-language-header"><span>Språk</span><span>Kode</span><span>Utfylt</span><span>Aktiv</span><span></span></div>${languages().map((l,i)=>`<div class="lw-language-row ${l.code===target?'selected':''}" data-lw-row="${esc(l.code)}" draggable="true"><button class="lw-language-name" data-lw-target="${esc(l.code)}" aria-pressed="${l.code===target}"><span class="lw-grip" title="Dra for å endre rekkefølge">⠿</span>${flag(l)}<span class="lw-name"><strong data-lw-literal>${esc(l.name)}</strong>${l.code===site.defaultLanguage?'<small>Kildespråk</small>':''}</span></button><span class="lw-code">${esc(l.code.toUpperCase())}</span>${l.code===site.defaultLanguage?'<span class="lw-muted">Original</span>':progress(report(l.code))}<input class="switch" type="checkbox" data-lw-enabled="${esc(l.code)}" aria-label="Aktiver ${esc(l.name)}" ${l.enabled!==false?'checked':''} ${l.code===site.defaultLanguage?'disabled':''}><button class="lw-more" data-lw-settings="${esc(l.code)}" title="Språkinnstillinger" aria-label="Språkinnstillinger – ${esc(l.name)}">···</button></div>`).join('')}</div></section>`;}
  function filteredRows(){
   const rows=(data[target]?.entries||[]).map(e=>entryInfo(e,site));
   const sourceValues=new Map((data[source]?.entries||[]).map(e=>[e.key,e.value]));
   const prepared=rows.map(e=>({...e,reference:source===site.defaultLanguage?e.source:sourceValues.get(e.key)??'',value:value(e)}));
   const term=query.trim().toLocaleLowerCase();
   const filtered=prepared.filter(e=>(pageFilter==='all'||e.page===pageFilter||e.pageIds?.includes(pageFilter)||(pageFilter==='shared'&&!e.page))&&(kindFilter==='all'||e.type===kindFilter)&&(status==='all'||status==='missing'&&e.active&&e.source.trim()&&!e.value.trim()||status==='filled'&&e.value.trim()||status==='inactive'&&!e.active||status==='stale'&&e.translationStatus==='stale'||status==='manual'&&e.translationStatus==='manual'||status==='translated'&&e.translationStatus==='translated')&&(!term||[e.key,e.label,e.reference,e.value].some(v=>String(v).toLocaleLowerCase().includes(term))));
   return {prepared,filtered};
  }
  function translationRows(){const {prepared,filtered}=filteredRows();
   const term=query.trim().toLocaleLowerCase();const sections=new Map();for(const e of filtered){if(!sections.has(e.group))sections.set(e.group,[]);sections.get(e.group).push(e);}
   const ordered=[...sections].sort(([a],[b])=>{const order=k=>{const i=(site.sitePages||[]).findIndex(p=>p.id===k);return i<0?100:i};return order(a)-order(b)});
   const counts=prepared.reduce((acc,e)=>{if(e.active&&e.source.trim()){const r=acc[e.group]??={done:0,total:0};r.total++;if(e.value.trim())r.done++;}return acc},{});
   return `<div class="lw-results">Viser ${filtered.length} av ${prepared.length} tekster</div>${ordered.map(([id,entries],i)=>{const r=counts[id]||{done:0,total:0};const open=groups.has(id)?groups.get(id):i===0||!!term||status==='missing';return `<details class="lw-group" data-lw-group="${esc(id)}" ${open?'open':''}><summary><strong data-lw-literal>${esc(entries[0].groupName)}</strong><span>${entries.length} tekster</span><span class="${r.done===r.total?'lw-ok':'lw-muted'}">${r.done} / ${r.total} utfylt</span></summary><div class="lw-translation-head"><span>Element</span><span>Originaltekst (${esc(source.toUpperCase())})</span><span>Oversettelse (${esc(target.toUpperCase())})</span><span></span></div>${entries.map(e=>`<div class="lw-translation-row"><div class="lw-key" title="${esc(e.key)}"><span data-lw-literal>${esc(e.label)}</span>${!e.active?'<small>Skjult innhold</small>':''}<small class="lw-status-label">${esc(({missing:'Mangler',unknown:'Utfylt · ikke verifisert',manual:'Manuelt redigert',translated:'Oversatt',stale:'Utdatert'})[e.translationStatus]||'')}</small></div><div class="lw-original" data-lw-literal>${esc(e.reference)||'—'}</div><textarea rows="${e.value.length>100||e.reference.length>100?3:2}" maxlength="10000" data-lw-key="${esc(e.key)}" data-lw-locale="${esc(target)}" aria-label="${esc(e.label)} – ${esc(target)}" placeholder="Skriv oversettelse …">${esc(e.value)}</textarea><button type="button" class="btn btn-outline lw-auto-one" data-lw-auto-key="${esc(e.key)}" title="Oversett denne teksten" ${autoJob||loading||loadedSite!==site||source===target||!e.reference.trim()?'disabled':''}>↻</button></div>`).join('')}</details>`;}).join('')||'<div class="lw-empty-state">Ingen tekster samsvarer med filteret.</div>'}`;
  }
  function translations(){const r=report(target);const choices=languages().map(l=>[l.code,l.name+' ('+l.code.toUpperCase()+')']);const pages=(site.sitePages||[]).map(p=>[p.id,p.title?.[site.defaultLanguage]||p.id]);return `<section class="lw-card lw-editor"><div class="lw-card-head"><h2>${lang(target)?flag(lang(target)):''}<span>Oversettelser</span><span data-lw-literal>${esc(lang(target)?.name||'')}</span></h2><div class="lw-actions"><button class="btn btn-outline" data-lw-action="import">↑ Importer JSON</button><button class="btn btn-outline" data-lw-action="export">↓ Eksporter JSON</button></div></div><div class="lw-selects">${select('lw-source','Referansespråk',choices,source)}${select('lw-target','Oversett til',choices,target)}<div class="lw-target-progress"><span>${target===site.defaultLanguage?'Kildespråk':'Utfylte tekster'}</span>${progress(r)}</div></div>${source!==site.defaultLanguage?'<p class="lw-note">Referansespråket brukes som original ved automatisk oversettelse. JSON og språkstatus bruker prosjektets kildespråk.</p>':''}<div class="lw-filters"><input id="lw-search" type="search" value="${esc(query)}" placeholder="Søk i tekster …" aria-label="Søk i tekster">${select('lw-page','Side',[['all','Alle sider'],...pages,['shared','Felles maltekster']],pageFilter)}${select('lw-kind','Innholdstype',[['all','Alle kategorier'],...Object.entries(groupNames)],kindFilter)}${select('lw-status','Status',[['all','Alle statuser'],['missing','Mangler oversettelse'],['filled','Utfylt'],['stale','Utdatert'],['manual','Manuelt redigert'],['translated','Oversatt'],['inactive','Skjult innhold']],status)}</div><div class="lw-auto-actions"><button class="btn btn-outline" data-lw-action="auto-missing" ${autoJob||loading||loadedSite!==site||source===target?'disabled':''}>Oversett manglende</button><button class="btn btn-outline" data-lw-action="auto-visible" ${autoJob||loading||loadedSite!==site||source===target?'disabled':''}>Oversett viste tekster</button><button class="btn btn-outline" data-lw-action="auto-all-languages" ${autoJob||loading||loadedSite!==site?'disabled':''}>Alle aktive språk · manglende</button>${autoJob?'<button class="btn btn-outline" data-lw-action="auto-cancel">Stopp etter aktiv tekst</button>':''}<span role="status" data-lw-auto-status>${esc(autoStatus)}</span></div><p class="lw-note">Behold eventuelle &lt;em&gt;- og &lt;br&gt;-markeringer i teksten.</p><div id="lw-rows">${loading&&!data[target]?'<div class="lw-empty-state">Laster oversettelser …</div>':loadError?`<div class="lw-empty-state">${esc(loadError)} <button class="btn btn-outline" data-lw-action="retry">Prøv igjen</button></div>`:translationRows()}</div></section>`;}
  function draw(){if(!site||!isActive())return;const active=document.activeElement;const k=active?.dataset?.lwKey,c=active?.dataset?.lwLocale;const activeId=active?.id;const start=active?.selectionStart,end=active?.selectionEnd;const scroll=host.scrollTop;const rowScroll=host.querySelector('#lw-rows')?.scrollTop||0;host.innerHTML=`<header class="lw-header"><div><h1>Språk</h1><div class="lw-tabs"><button class="btn ${mode==='overview'?'btn-primary':'btn-outline'}" data-lw-mode="overview">Språkoversikt</button><button class="btn ${mode==='translations'?'btn-primary':'btn-outline'}" data-lw-mode="translations">Oversettelser</button></div></div>${summary()}${canConfigure()?'<button type="button" class="btn btn-outline" data-lw-action="configure-engine">Oversettelsesmotor</button>':''}</header><div class="lw-layout ${mode==='translations'?'lw-full':''}">${mode==='overview'?overview():''}${translations()}</div>`;host.scrollTop=scroll;const rows=host.querySelector('#lw-rows');if(rows)rows.scrollTop=rowScroll;const next=k?[...host.querySelectorAll('[data-lw-key]')].find(n=>n.dataset.lwKey===k&&n.dataset.lwLocale===c):activeId?host.querySelector('#'+CSS.escape(activeId)):null;if(autoJob){for(const control of host.querySelectorAll('button,input,select,textarea'))if(control.dataset.lwAction!=='auto-cancel')control.disabled=true;}if(next&&!autoJob){next.focus({preventScroll:true});if(typeof start==='number'&&typeof next.setSelectionRange==='function')next.setSelectionRange(start,end);}}
  async function load(){const snapshot=site,token=++request;loading=true;loadError='';draw();try{const list=await Promise.all(languages().map(async l=>[l.code,await api.languageEntries(l.code)]));if(token!==request||site!==snapshot)return;data=Object.fromEntries(list);loadedSite=snapshot;}catch(e){if(token!==request)return;loadError='Kunne ikke hente oversettelser: '+(e.message||String(e));}finally{if(token===request){loading=false;draw();}}}
  function render(nextSite,nextRoot){if(root!==nextRoot){root=nextRoot;data={};loadedSite=null;target='';source='';mode='overview';query='';pageFilter=kindFilter=status='all';groups.clear();drafts.clear();request++;}const changed=site!==nextSite;site=nextSite;ensureSelection();if(changed||loadedSite!==site&&!loading)void load();else draw();}
  function refreshRows(){const rows=host.querySelector('#lw-rows');if(rows)rows.innerHTML=translationRows();}
  function remember(el){const id=keyFor(el.dataset.lwLocale,el.dataset.lwKey),base=data[el.dataset.lwLocale]?.entries?.find(e=>e.key===el.dataset.lwKey)?.value;const previous=drafts.get(id);if(previous?.value===el.value)return;if(el.value===base&&!previous?.pending){drafts.delete(id);return;}drafts.set(id,{locale:el.dataset.lwLocale,key:el.dataset.lwKey,value:el.value,pending:false});}
  async function flushDrafts(){for(const [id,d] of drafts){if(d.pending)continue;d.pending=true;const origin=root;queue=queue.catch(()=>false).then(async()=>{if(root!==origin)return false;const ok=await change({action:'language:translate',locale:d.locale,key:d.key,value:d.value});if(drafts.get(id)===d){if(ok){drafts.delete(id);const entry=data[d.locale]?.entries?.find(e=>e.key===d.key);if(entry)entry.value=d.value;}else d.pending=false;}return ok;});}const ok=await queue;if(!ok)return false;if([...drafts.values()].some(d=>!d.pending))return flushDrafts();return !drafts.size;}
  async function autoTranslate(key,missing,allLanguages=false){
   if(autoJob||loading||loadedSite!==site||(!allLanguages&&source===target))return;const from=source,origin=root;const {filtered}=filteredRows();
   const sourceValues=new Map((data[from]?.entries||[]).map(e=>[e.key,e.value]));
   const tasks=allLanguages?languages().filter(l=>l.enabled!==false&&l.code!==from).flatMap(l=>(data[l.code]?.entries||[]).filter(e=>e.active&&!(drafts.get(keyFor(l.code,e.key))?.value??e.value).trim()).map(e=>({to:l.code,row:{...e,reference:from===site.defaultLanguage?e.source:sourceValues.get(e.key)||''}})).filter(t=>t.row.reference.trim())):filtered.filter(e=>e.reference.trim()&&(key?e.key===key:e.active&&(!missing||!e.value.trim()))).map(row=>({to:target,row}));
   if(!tasks.length){autoStatus='Ingen tekster å oversette.';draw();return;}
   if(allLanguages&&!(await window.wsetConfirm.confirm(`Oversette ${tasks.length} manglende tekster til aktive språk? Eksisterende tekster beholdes.`, {"title":"Oversett","label":"Oversett","type":"question","destructive":false,"icon":""})))return;
   if(tasks.some(t=>t.row.value.trim())&&!(await window.wsetConfirm.confirm(`Oversette ${tasks.length} tekster? Eksisterende oversettelser i utvalget erstattes.`, {"title":"Erstatt oversettelser","label":"Erstatt","type":"warning","destructive":false,"icon":""})))return;
   const job={cancel:false,done:null},originSite=site;autoJob=job;
   let finish;job.done=new Promise(resolve=>{finish=resolve;});
   let count=0,processed=0,engineMs=0,commitMs=0,pending=[],pendingTarget=null,commitFailed=false;
   const start=Date.now(),limit=12;
   function progress(){const eta=processed?Math.ceil((Date.now()-start)/1000/processed*(tasks.length-processed)):null;const done=Math.min(processed+1,tasks.length),total=tasks.length,code=(pendingTarget||tasks[processed]?.to||target).toUpperCase();autoStatus=eta===null?message('language.jobProgress',{done,total,code},`Oversetter ${done} av ${total} (${code}) …`):message('language.jobEta',{done,total,code,eta},`Oversetter ${done} av ${total} (${code}) · ca. ${eta} s igjen …`);const node=host.querySelector('[data-lw-auto-status]');if(node)node.textContent=autoStatus;}
   async function commit(){
    if(!pending.length)return;
    if(root!==origin||!isActive())throw Error('Prosjektet eller arbeidsområdet er endret.');
    const items=pending,to=pendingTarget;pending=[];pendingTarget=null;
    const before=Date.now();
    try{if(!await flushDrafts())throw Error('Kunne ikke lagre manuelle endringer.');if(!await change({action:'language:auto-translate',source:from,target:to,items},{languageBatch:true}))throw Error('Kunne ikke lagre oversettelsene.');count+=items.length;}catch(e){commitFailed=true;throw e;}finally{commitMs+=Date.now()-before;}
   }
   autoStatus='Starter oversettelse …';draw();
   try{
    for(const {row,to} of tasks){
     if(job.cancel||root!==origin||!isActive())break;
     if(pending.length&&pendingTarget!==to)await commit();
     if(job.cancel||root!==origin||!isActive())break;
     pendingTarget=to;progress();
     const before=Date.now();let result;try{result=await api.translateContent({source:from,target:to,text:row.reference});}finally{engineMs+=Date.now()-before;}
     if(root!==origin||!isActive())break;
     if(typeof result?.text!=='string'||!result.text.trim()||result.text.length>10000)throw Error('Ugyldig oversettelse.');
     pending.push({key:row.key,sourceText:row.reference,expected:row.value,value:result.text});processed++;
     // Stay under the existing 800000-byte command ceiling, including escaping.
     if(pending.length>=limit||JSON.stringify(pending).length>450000||job.cancel)await commit();
    }
    if(root===origin&&isActive())await commit();
    const engine=(engineMs/1000).toFixed(1),save=(commitMs/1000).toFixed(1);autoStatus=message('language.jobDone',{done:count,total:tasks.length,engine,save},`${count} av ${tasks.length} oversatt. Motor: ${engine} s · Lagring: ${save} s.`);
   }catch(e){
    let error=e.message||String(e);
    if(!commitFailed&&pending.length&&root===origin&&isActive()){try{await commit();}catch(commitError){error+=' · '+(commitError.message||commitError);}}
    autoStatus=message('language.jobError',{done:count,error},`${count} oversatt. ${error}`);
   }finally{
    if(autoJob===job)autoJob=null;
    // Recompute the authoritative page associations and status once at the end.
    if(root===origin&&isActive()){if(site!==originSite||loadedSite!==site)await load();else draw();}
    finish(!commitFailed);
   }
  }
  // Only a successfully committed automatic batch can update this provisional view.
  // The exact project model has already been validated by the existing IPC handler.
  function acceptBatch(nextSite,command){
   if(!autoJob||!site||!data[command.target]||command.target===site.defaultLanguage||loadedSite!==site||loading)return false;
   site=nextSite;loadedSite=nextSite;
   const rows=data[command.target].entries,byKey=new Map(rows.map(r=>[r.key,r]));
   for(const item of command.items){const entry=byKey.get(item.key);if(entry){entry.value=item.value;entry.translationStatus='translated';}}
   const required=rows.filter(e=>e.active&&e.source.trim()),missing=required.filter(e=>!e.value.trim()).map(e=>e.key);
   data[command.target].report={locale:command.target,total:required.length,translated:required.length-missing.length,missing,complete:!missing.length};
   // Refresh the existing controls/progress only once per committed batch.
   draw();return true;
  }
  async function flush(){const job=autoJob;if(job){job.cancel=true;if(!await job.done)return false;}return flushDrafts();}
  async function action(command){if(!await flush())return false;return change(command);}
  async function settings(code){if(!await flush())return;const l=lang(code);if(!l)return;const dlg=document.getElementById('lw-settings-dialog'),form=dlg.querySelector('form');form.elements.name.value=l.name;form.elements.subtitle.value=l.subtitle||'';form.elements.flag.value=l.flag||'';dlg.dataset.code=code;dlg.querySelector('.lw-settings-flag').innerHTML=flag(l);dlg.querySelector('[data-lw-remove]').disabled=code===site.defaultLanguage;const i=languages().findIndex(v=>v.code===code);dlg.querySelector('[data-lw-move="-1"]').disabled=i===0;dlg.querySelector('[data-lw-move="1"]').disabled=i===languages().length-1;dlg.showModal();}
  host.addEventListener('input',e=>{if(autoJob)return;const el=e.target;if(el.dataset.lwKey)remember(el);if(el.id==='lw-search'){query=el.value;refreshRows();}});
  host.addEventListener('change',async e=>{if(autoJob)return;const el=e.target;if(el.dataset.lwKey){remember(el);void flush();return;}if(el.dataset.lwEnabled){await action({action:'language:update',code:el.dataset.lwEnabled,field:'enabled',value:el.checked});return;}if(!['lw-source','lw-target','lw-page','lw-kind','lw-status'].includes(el.id))return;const v=el.value;if(!await flush())return;if(el.id==='lw-source'){source=v;groups.clear();draw();}else if(el.id==='lw-target')selectTarget(v);else{if(el.id==='lw-page')pageFilter=v;if(el.id==='lw-kind')kindFilter=v;if(el.id==='lw-status')status=v;groups.clear();refreshRows();}});
  host.addEventListener('toggle',e=>{const el=e.target;if(el.dataset?.lwGroup&&el.isConnected)groups.set(el.dataset.lwGroup,el.open);},true);
  host.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||b.disabled)return;const {lwMode,lwTarget,lwSettings,lwAction,lwAutoKey}=b.dataset;if(lwAction==='auto-cancel'){if(autoJob)autoJob.cancel=true;return;}if(autoJob)return;if(lwAction==='configure-engine'){if(canConfigure())window.wsetTranslationSettings?.open();return;}if(!await flush())return;if(lwAutoKey||lwAction==='auto-missing'||lwAction==='auto-visible'||lwAction==='auto-all-languages'){void autoTranslate(lwAutoKey,lwAction==='auto-missing',lwAction==='auto-all-languages');return;}if(lwMode){mode=lwMode;draw();return;}if(lwTarget){selectTarget(lwTarget);return;}if(lwSettings){await settings(lwSettings);return;}try{if(lwAction==='add'){addLanguage();return;}if(lwAction==='retry'){void load();return;}if(lwAction==='export'){const file=await api.languageExport(target);if(file)toast('Språkfil lagret: '+file);return;}if(lwAction==='import'){const picked=await api.languageImportSelect();if(!picked)return;const r=picked.inspection;if(!r.ok)throw Error(r.errors.join(' · '));if(!(await window.wsetConfirm.confirm(`Importer ${picked.pack.locale.toUpperCase()}?\n${r.changed} endringer, ${r.added} nye, ${r.ignored} ukjente nøkler. Eksisterende tekster slettes ikke.`, {"title":"Importer","label":"Importer","type":"question","destructive":false,"icon":""})))return;if(await action({action:'language:import',pack:picked.pack})){selectTarget(picked.pack.locale);toast('Språkfil importert. Husk å lagre prosjektet.');}}}catch(err){toast(err.message||String(err),true);}});
  host.addEventListener('dragstart',e=>{if(autoJob){e.preventDefault();return;}const row=e.target.closest('[data-lw-row]');if(!row||e.target.closest('input,textarea,select')){e.preventDefault();return;}drag=row.dataset.lwRow;e.dataTransfer.setData('text/plain',drag);e.dataTransfer.effectAllowed='move';});
  host.addEventListener('dragover',e=>{const row=e.target.closest('[data-lw-row]');if(drag&&row&&drag!==row.dataset.lwRow){e.preventDefault();e.dataTransfer.dropEffect='move';row.classList.add('lw-drag-over');}});
  host.addEventListener('dragleave',e=>e.target.closest('[data-lw-row]')?.classList.remove('lw-drag-over'));
  host.addEventListener('dragend',()=>{drag=null;host.querySelectorAll('.lw-drag-over').forEach(n=>n.classList.remove('lw-drag-over'));});
  host.addEventListener('drop',async e=>{const row=e.target.closest('[data-lw-row]'),from=drag;drag=null;if(!from||!row||from===row.dataset.lwRow)return;e.preventDefault();const rect=row.getBoundingClientRect();await action({action:'language:reorder',code:from,target:row.dataset.lwRow,after:e.clientY>rect.top+rect.height/2});});
  const dlg=document.getElementById('lw-settings-dialog');dlg.querySelector('form').addEventListener('submit',async e=>{e.preventDefault();if(e.submitter?.value==='cancel'){dlg.close();return;}const f=new FormData(e.target),code=dlg.dataset.code;if(await action({action:'language:settings',code,name:f.get('name'),subtitle:f.get('subtitle'),flag:f.get('flag')}))dlg.close();});
  dlg.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const code=dlg.dataset.code;if(b.dataset.lwMove){if(await action({action:'language:move',code,direction:Number(b.dataset.lwMove)}))dlg.close();}else if(b.hasAttribute('data-lw-remove')&&(await window.wsetConfirm.confirm(`Fjerne ${lang(code)?.name||code} fra prosjektet?`, {"title":"Bekreft fjerning","label":"Fjern","type":"warning","destructive":true,"icon":""}))){if(await action({action:'language:remove',code}))dlg.close();}else if(b.dataset.lwFlag){dlg.querySelector('[name=flag]').value=b.dataset.lwFlag;}});
  return {render,flush,selectTarget,acceptBatch};
 }
 window.wsetLanguageWorkspace={create,entryInfo};
})();
