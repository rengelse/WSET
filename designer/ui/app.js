'use strict';
(()=>{
 const $=id=>document.getElementById(id),api=window.cbpm,propertyManager=window.cbpmPropertyManager;
 const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const decode=s=>String(s||'').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'");
 let previewOnly=false,treeSearch='',treeCollapsed=false,area='overview',navMode='expanded',focusMode=false,treeVisible=true,inspectorVisible=true,managerReady=false;
 let mediaSearch='',mediaFilter='all',mediaCategory='all',mediaUsageFilter='all',mediaView='grid',mediaSort='name',mediaPage=1,mediaBusy=false,translationSearch='',translationFilter='all';
 let propertyView='all',languageWorkspace=null,catalogPreviewSlug=null;
 let assistantExperienceReady=false,assistantTab='general',assistantLocale='',globalLocale='',globalDoc='legal',pendingAssistantShortcuts=null;
 let securityPresentation=null;
 window.addEventListener('wset-ui-language-change',()=>securityPresentation?.());
 let settingsCategory='profile',settingsPage='home',settingsLocale='',settingsTarget='',settingsWrite=Promise.resolve(true),settingsBusy=false;
 const propertyCategories=[['developments','Nybygg'],['properties','Bruktboliger']];
 const propertyLabel=id=>propertyCategories.find(([key])=>key===id)?.[1]||'Eiendommer';
 const propertyOn=id=>{const m=current.site.propertyModules?.[id];return m?.visibilityExplicit!==true||m.enabled!==false;};
 let projectChanging=false;
 let sessionAccess=null;
 const projectLicensed=()=>sessionAccess?.features?.includes('project.manage')===true;
 const editingLicensed=()=>projectLicensed()&&sessionAccess?.features?.includes('website.edit')===true;
 const serverLicensed=()=>projectLicensed()&&sessionAccess?.features?.includes('server.manage')===true;
 const publicationRights=Object.freeze({New:'publish.newbuild',Existing:'publish.resale',Furniture:'publish.furniture',Rentals:'publish.rental'});
 const publicationLicensed=kind=>kind==='website'?editingLicensed():projectLicensed()&&Object.hasOwn(publicationRights,kind)&&sessionAccess?.features?.includes(publicationRights[kind])===true;
 const publicationDenied='Publisering er ikke inkludert i lisensen.';
 const feature=r=>projectLicensed()&&sessionAccess?.features?.includes(r)===true;
 const moduleConfig=id=>feature('module.'+id+'.configure')&&sessionAccess?.modules?.includes(id)===true;
 const hasModules=()=>feature('modules.manage')&&!!sessionAccess?.modules?.some(id=>id!=='xml-feed-import');
 const exportLicensed=()=>projectLicensed()&&sessionAccess?.features?.includes('project.export')===true;
 const templateLicensed=()=>editingLicensed()&&!!sessionAccess?.templates?.length;
 const uiAdmin=projectLicensed;
 function uiCan(...rights){return projectLicensed()&&rights.some(r=>(r!=='server.manage'||serverLicensed())&&(editingLicensed()||!(r.startsWith('website.')||['templates.manage','business.configure','contact.configure','translations.edit'].includes(r)))&&(!r.startsWith('analytics.')||sessionAccess.modules?.includes('website-analytics')));}
 const areaAllowed=a=>a==='modules'?hasModules():a==='templates'?templateLicensed():['overview','library'].includes(a)||projectLicensed()&&(!['website','languages'].includes(a)||editingLicensed())&&(a!=='server'||serverLicensed())&&(a!=='analytics'||sessionAccess.modules?.includes('website-analytics')&&(feature('analytics.read')||moduleConfig('website-analytics')))&&(!['properties','furniture','rentals','media'].includes(a)||feature({properties:'properties.edit',furniture:'furniture.edit',rentals:'properties.edit',media:'media.edit'}[a]));
 let current=null,tab='pages',pageId='home',sectionId=null,locale='no',recordId=null,mediaId=null,media=[],templateEntries=[],device='desktop',counter=0,timer,languageData=null,inspectorPane='content',lastPreviewScroll=0,pendingPreviewScroll=0,dragItem=null;
 const areaTabs={website:['pages','categories','services','projects','team','reviews'],properties:['propertyManager'],media:['media'],languages:['languages'],settings:['brand']};
 const areaNames={modules:'Moduler',library:'Mine prosjekter',templates:'Malbibliotek',server:'Server Manager',publishing:'Publisering',overview:'Oversikt',analytics:'Statistikk',website:'Rediger nettsted',properties:'Eiendommer',furniture:'Møbelpakker',rentals:'Utleieboliger',media:'Medier',languages:'Språk',settings:'Innstillinger'};
 const utilityAreas=['templates','modules','server','publishing','analytics','furniture','rentals'];
 const sitesAreas=['overview','templates','modules','analytics'];let lastSitesArea='overview';
 // The active project and the last website workspace are separate from the current navigation area.
 const projectScope=()=>current?.projectSession||current?.root;
 const sameProject=scope=>!!scope&&projectScope()===scope;
 let integrationScope=null,integrationTask=null,integrationRegister=null,integrationAnalytics=null;
 async function automaticAnalytics(scope){
  if(!sameProject(scope)||!current.site.websiteAnalytics?.enabled||!moduleConfig('website-analytics'))return null;
  const a=await api.analyticsStatus();if(!sameProject(scope)||!current.site.websiteAnalytics?.enabled)return null;
  if(a.recoveryRequired)return {error:'Rapporttilgangen må gjenopprettes. Lesenøkkelen endres aldri automatisk.'};
  // Startup is HTTPS report verification only. Do not connect to the file
  // server, maintain runtime, install, repair or rotate credentials here.
  if(a.configured){
   const v=await api.analyticsVerify({});
   return {verification:v,...(v.state==='verified'?{}:{error:v.message})};
  }
  if(!a.selected)return null;
  return {error:'Godkjenn første Analytics-installasjon for servermålet.'};
 }
 function startServerIntegration({retry=false}={}){
  const scope=projectScope();if(!scope||current.contentOnly||!sessionAccess)return Promise.resolve();
  if(integrationScope!==scope){integrationScope=scope;integrationTask=null;integrationRegister=null;integrationAnalytics=null;}
  if(integrationTask)return integrationTask;
  if(!retry&&(integrationRegister||integrationAnalytics))return Promise.resolve();
  const task=(async()=>{
   if(sameProject(scope)&&current.site.websiteAnalytics?.enabled&&moduleConfig('website-analytics')){try{const r=await automaticAnalytics(scope);if(sameProject(scope))integrationAnalytics=r;}catch(e){if(sameProject(scope))integrationAnalytics={error:e.message};}}
  })();integrationTask=task;void task.finally(()=>{if(integrationTask===task)integrationTask=null;});return task;
 }

 const contextKey=root=>'wset-workspace-v1:'+(current?.root===root&&current.projectId?current.projectId:root);
 const workspaceMemory=new Map();
 const pageBranchMemory=new Map();
 const openPageBranches=()=>{const key=current?.projectId||current?.root;if(!pageBranchMemory.has(key))pageBranchMemory.set(key,new Set());return pageBranchMemory.get(key);};
 let serviceItemWrite=Promise.resolve(true),contextWrite=Promise.resolve(true),selectionEpoch=0,inlineSession=null,templateRequest=0,selectedDesignTarget=null,designRole='heading',globalDesignRole='heading',globalDesignOpen=false;const templateOpenGroups=new Map();const contextExtraOpen=new Set();
 const contextExtraKey=t=>JSON.stringify([t.root,t.pageId,t.sectionId,t.locale,t.id]);
 const templateContext=()=>JSON.stringify([current?.root,pageId,sectionId]);
 function completeInline(ok){const session=inlineSession;inlineSession=null;session?.resolve(ok);if(current)updateTop();}
 async function flushInline(){if(!inlineSession)return true;const session=inlineSession;try{$('site-preview').contentWindow.postMessage({kind:'wset-inline-flush'},current.previewBase)}catch{}return Promise.race([session.done,new Promise(resolve=>setTimeout(()=>{if(inlineSession===session){toast('Fullfør tekstredigeringen med Enter eller Escape.',true);resolve(false);}else resolve(true);},3500))]);}
 let navigationEpoch=0,scrollSaveTimer,previewIdentity=null,previewLoaded=false,restoringScroll=false,previewExpectedUrl=null,previewReadyTimer,previewRefreshTimer;
 function storeContext(){
  if(!current||area!=='website')return;
  const context={tab,pageId,propertyView,sectionId,locale,recordId,inlineSelection:{...inlineSelection},device,inspectorPane,treeCollapsed,treeSearch,previewOnly,designRole,designTarget:designTarget(),scroll:Math.max(0,lastPreviewScroll),updated:new Date().toISOString()};
  workspaceMemory.set(current.root,context);
  try{(window.wsetPrefs||localStorage).setItem(contextKey(current.root),JSON.stringify(context))}catch{}
 }
 function readContext(root){if(workspaceMemory.has(root))return workspaceMemory.get(root);try{const value=JSON.parse((window.wsetPrefs||localStorage).getItem(contextKey(root)));return value&&typeof value==='object'&&!Array.isArray(value)?value:{}}catch{return {}}}
 function updatePreviewMode(){const b=$('preview-mode');b.setAttribute('aria-pressed',String(previewOnly));b.querySelector('.editor-preview-label').textContent=previewOnly?'Rediger':'Forhåndsvis';b.title=previewOnly?'Tilbake til redigering':'Forhåndsvis uten redigeringsmarkeringer';b.setAttribute('aria-label',b.title);}
 async function resume(){
  if(!current)return;
  if(!await ensureEditing())return;
  if(workspaceProtected()&&!media.length){try{media=await api.mediaList();}catch(e){toast(e.message,true);}}
  const sourceArea=area,sourceEpoch=navigationEpoch,sourceScope=projectScope();
  if(!await commitContextField()||!await flushInline()){if(sourceArea==='overview'&&area==='overview'&&sameProject(sourceScope))toast('Kunne ikke fortsette redigeringen. Kontroller eventuelle ulagrede endringer.',true);return;}
  if(!sameProject(sourceScope)||navigationEpoch!==sourceEpoch||area!==sourceArea)return;
  if(area==='properties'&&tab==='propertyManager'&&!(await propertyManager.canLeave()))return;
  if(area==='rentals'&&!(await window.wsetRentalEditor?.canLeave()))return;
  if(area==='website')storeContext();
  const epoch=++navigationEpoch,root=current.root,c=readContext(root);
  healthRequest++;area='website';focusMode=false;tab=areaTabs.website.includes(c.tab)?c.tab:'pages';
  pageId=current.site.sitePages.some(p=>p.id===c.pageId)?c.pageId:(current.site.sitePages.find(p=>p.id==='home')||current.site.sitePages[0])?.id;
  propertyView=pageId==='properties'&&propertyCategories.some(([id])=>id===c.propertyView)?c.propertyView:'all';
  sectionId=page()?.sections.some(s=>s.id===c.sectionId)?c.sectionId:null;
  locale=current.site.languages.some(l=>l.code===c.locale)?c.locale:current.site.defaultLanguage;
  recordId=c.recordId||null;for(const key of Object.keys(inlineSelection))delete inlineSelection[key];
  if(c.inlineSelection&&typeof c.inlineSelection==='object')for(const group of ['categories','services','projects','team','reviews'])if(typeof c.inlineSelection[group]==='string')inlineSelection[group]=c.inlineSelection[group];
  device=['desktop','tablet','mobile'].includes(c.device)?c.device:'desktop';
  selectedDesignTarget=c.designTarget?.root===current.root&&c.designTarget.pageId===pageId&&c.designTarget.sectionId===sectionId&&c.designTarget.locale===locale&&typeof c.designTarget.id==='string'&&typeof c.designTarget.text==='string'?c.designTarget:null;designRole=['heading','body','button','accent'].includes(c.designRole)?c.designRole:c.designRole==='element'&&selectedDesignTarget?'element':'heading';inspectorPane=c.inspectorPane==='publish'?'advanced':['content','images','appearance','advanced'].includes(c.inspectorPane)?c.inspectorPane:'content';
  treeCollapsed=c.treeCollapsed===true;treeSearch=typeof c.treeSearch==='string'?c.treeSearch:'';$('tree-search').value=treeSearch;
  previewOnly=c.previewOnly===true;updatePreviewMode();lastPreviewScroll=Math.max(0,Number(c.scroll)||0);
  document.querySelectorAll('[data-device]').forEach(b=>{b.classList.toggle('selected',b.dataset.device===device);b.setAttribute('aria-pressed',String(b.dataset.device===device))});$('preview-sheet').className='preview-sheet '+(device==='desktop'?'':device);
  // Show the workspace immediately, even while template fields are loading.
  templateEntries=[];renderAll();refreshPreview(true,{reuse:true});
  await loadTemplate();if(epoch!==navigationEpoch||current?.root!==root||area!=='website')return;
  renderInspector();focusPreview(false);
 }
 const labels={categories:'Kategorier',services:'Tjenester',projects:'Prosjekter',team:'Ansatte',reviews:'Kundeomtaler'};
 const singular={categories:'kategori',services:'tjeneste',projects:'prosjekt',team:'ansatt',reviews:'omtale'};
 const inlineSelection={};
 function sectionCollection(p,s){
  if(!p||!s)return null;
  if(['services','projects','reviews','team'].includes(s.type))return s.type;
  if(s.type!=='template')return null;
  if(['services','projects','reviews','team'].includes(s.slot))return s.slot;
  if(s.slot==='listing'&&['services','projects','reviews'].includes(p.id))return p.id;
  return null;
 }
 const legacyImageSlots=['hero','hero-square','hero-terrace','interior','repairs','electric','aircon','pool','keys','about-team','project-before','project-after','project-terrace','project-bathroom','project-pool','med-courtyard','med-holiday'];
 const originalSlots=()=>current?.rendererHints?.globalImageSlots??legacyImageSlots;
 const local=value=>typeof value==='string'?value:(value?.[locale]??value?.[current?.site.defaultLanguage]??'');
 const pages=()=>[...current.site.sitePages].sort((a,b)=>(a.order??0)-(b.order??0));
 const allLocales=()=>[...current.site.languages].sort((a,b)=>(a.order??0)-(b.order??0));
 const page=()=>current.site.sitePages.find(x=>x.id===pageId)||current.site.sitePages[0];
 const section=()=>page()?.sections.find(x=>x.id===sectionId);
 const records=(collection=tab)=>[...(current.site[collection]||[])].sort((a,b)=>(a.order??0)-(b.order??0));
 const selectedRecordId=(collection)=>tab==='pages' ? (records(collection).some(x=>x.id===inlineSelection[collection])?inlineSelection[collection]:records(collection)[0]?.id) : recordId;
 const record=(collection=tab,id=selectedRecordId(collection))=>records(collection).find(x=>x.id===id);
 const asset=()=>media.find(x=>x.id===mediaId);
 const groupPage={categories:'services',services:'services',projects:'projects',team:'about',reviews:'reviews'};
 const types={template:'Malseksjon',hero:'Hovedbilde',text:'Tekst',imageText:'Bilde og tekst',gallery:'Galleri',cta:'Kontaktfelt',services:'Tjenester',projects:'Prosjekter',reviews:'Kundeomtaler',team:'Ansatte',divider:'Seksjonsskille'};
 const sectionLabel=s=>s.type==='divider'?types.divider:s.type==='template'?({hero:'Hovedbilde',trust:'Trygghet',services:'Tjenester',why:'Hvorfor velge oss',projects:'Prosjekter',reviews:'Kundeomtaler',team:'Ansatte',cta:'Kontakt',listing:'Oversikt',faq:'Spørsmål og svar',process:'Arbeidsflyt',overview:'Introduksjon',intro:'Om oss',values:'Verdier',form:'Kontaktskjema',share:'Del omtale'}[s.slot]||s.slot):local(s.title)||types[s.type];
 function toast(msg,error=false){const e=$('toast');e.textContent=msg;e.classList.toggle('is-error',error);e.hidden=false;clearTimeout(timer);timer=setTimeout(()=>e.hidden=true,5000)}
 const input=(caption,action,field,value,{localized=false,textarea=false,note='',max=10000,extra=''}={})=>`<div class="field"><label>${esc(caption)}</label>${textarea?`<textarea data-command="${action}" data-field="${field}" ${localized?'data-localized="1"':''} ${extra} maxlength="${max}">${esc(value)}</textarea>`:`<input type="text" data-command="${action}" data-field="${field}" ${localized?'data-localized="1"':''} ${extra} value="${esc(value)}" maxlength="${max}">`}${note?`<small class="field-note">${esc(note)}</small>`:''}</div>`;
 const check=(caption,action,field,value,{extra='',disabled=false}={})=>`<div class="field-check"><label>${esc(caption)}</label><input class="switch" type="checkbox" data-command="${action}" data-field="${field}" ${extra} ${value?'checked':''} ${disabled?'disabled':''} aria-label="${esc(caption)}"></div>`;
 const select=(caption,command,field,value,options,extra='')=>`<div class="field"><label>${esc(caption)}</label><select data-command="${command}" data-field="${field}" ${extra}>${options.map(x=>`<option value="${esc(x.value)}" ${x.value===value?'selected':''}>${esc(x.label)}</option>`).join('')}</select></div>`;
 const info=(text)=>`<div class="lock-note">${esc(text)}</div>`;
 const localizedValue=(obj,field)=>local(obj?.[field]);
 function mediaSrc(m,preset='gallery'){
  const paths=m?.variants?.[preset];return paths?.at(-1)||m?.src||'';
 }
 function mediaChoice(label,target,field,currentValue,preset='gallery',{allowEmpty=false,cssClass=''}={}){
  const video=preset==='video',m=media.find(x=>(x.paths||[x.src]).includes(currentValue));
  const valid=video?/^\/assets\/videos\/[a-zA-Z0-9_-]+\.(mp4|webm)$/i:/^\/assets\/[a-zA-Z0-9_-]+\.(webp|png|jpg|jpeg|avif|svg)$/i;
  const thumb=currentValue&&valid.test(currentValue)?(video?`<video class="image-choice-thumb" src="${esc(current.previewBase+currentValue)}" controls muted playsinline preload="metadata"></video>`:`<img class="image-choice-thumb" src="${esc(current.previewBase+currentValue)}" alt="${esc(label)}" loading="lazy">`):'';
  const name=m?mediaFilename(m):currentValue?.split('/').at(-1);
  return `<div class="field media-choice ${esc(cssClass)}"><label>${esc(label)}</label>${thumb}${currentValue?`<span class="media-choice-name" title="${esc(name)}">${esc(name)}</span>`:'<span class="media-choice-name">Ingen medier valgt</span>'}<button type="button" class="btn btn-outline media-upload-in-context" data-upload-media-target="${esc(JSON.stringify(target))}" data-upload-media-field="${esc(field)}" data-upload-media-preset="${esc(preset)}" data-current-image="${esc(currentValue||'')}" data-media-allow-empty="${allowEmpty}">${video?(currentValue?'Bytt video':'Velg video'):(currentValue?'Bytt bilde':'Velg bilde')}</button>${currentValue?`<button type="button" class="btn btn-quiet media-open-library" data-open-media-src="${esc(currentValue)}">Åpne i Medier</button>`:''}</div>`;
 }
 // One project-scoped chooser for all editor media fields. Selection is staged until confirmation.
 async function pickVisualMedia({preset='gallery',value='',allowEmpty=false,excludeId='',allowImport=true,brandField='' }={}){
  const scope=projectScope(),epoch=navigationEpoch,video=preset==='video',logo=['logo','favicon'].includes(preset);
  if(!scope||document.querySelector('.visual-media-picker'))return null;
  const alive=()=>sameProject(scope)&&navigationEpoch===epoch;
  let pickerMedia;try{const latest=await api.mediaList(logo?{logoOnly:true}:undefined);if(!alive()||document.querySelector('.visual-media-picker'))return null;pickerMedia=latest;if(!logo)media=latest;}catch(err){toast('Kunne ikke lese mediebiblioteket: '+err.message,true);return null;}
  const d=document.createElement('dialog');d.className='visual-media-picker';d.setAttribute('aria-labelledby','vmp-title');
  d.innerHTML=`<div class="vmp-shell"><header class="vmp-head"><h2 id="vmp-title">${brandField==='footerLogoUrl'?'Velg footer-logo':brandField==='logoUrl'||brandField==='lightLogoUrl'?'Velg header-logo':video?'Velg video':'Velg bilde'}</h2><button type="button" class="icon-close" data-vmp="cancel" aria-label="Lukk">×</button></header>${['logoUrl','lightLogoUrl'].includes(brandField)?`<div class="vmp-brand-scope"><label for="vmp-brand-scope">Logoplassering på hele nettstedet</label><select id="vmp-brand-scope"><option value="both">Begge header-varianter (alle sider)</option><option value="${brandField}">Kun ${brandField==='logoUrl'?'lys':'mørk'} header</option></select><small>Footer endres ikke.</small></div>`:brandField==='footerLogoUrl'?'<p class="vmp-brand-scope">Footer på alle sider. Header endres ikke.</p>':''}<div class="vmp-tools"><input type="search" data-vmp-search placeholder="Søk etter medier …" aria-label="Søk etter medier"><select data-vmp-category aria-label="Kategori"><option value="all">Alle kategorier</option>${mediaCategories().map(([id,name])=>`<option value="${esc(id)}">${esc(name)}</option>`).join('')}<option value="uncategorized">Ukategorisert</option></select><select data-vmp-sort aria-label="Sorter"><option value="name">Filnavn</option><option value="newest">Nyeste først</option><option value="size">Største først</option></select>${allowImport?`<button type="button" class="btn btn-outline" data-vmp="import">${video?'Importer video':'Importer bilde'}</button>`:''}</div><div class="vmp-main"><section class="vmp-results"><p class="vmp-count" role="status"></p><div class="vmp-grid"></div><div class="vmp-pages"></div></section><aside class="vmp-preview" aria-label="Forhåndsvisning"></aside></div><p class="vmp-status" role="status"></p><footer class="vmp-footer"><span class="vmp-selected"></span>${allowEmpty?'<button type="button" class="btn btn-outline" data-vmp="clear">Fjern valg</button>':''}<button type="button" class="btn btn-outline" data-vmp="cancel">Avbryt</button><button type="button" class="btn btn-primary" data-vmp="use">${video?'Bruk valgt video':'Bruk valgt bilde'}</button></footer></div>`;
  document.body.append(d);const q=selector=>d.querySelector(selector),grid=q('.vmp-grid'),details=q('.vmp-preview');
  const pool=()=>pickerMedia.filter(m=>m.id!==excludeId&&(video?m.kind==='video':logo?m.kind==='logo':m.kind!=='video'));
  let selected=pool().find(m=>(m.paths||[m.src]).includes(value))?.id||'',selectedPath=value,page=1,busy=false,imported=false,result=null;
  const selectedItem=()=>pool().find(m=>m.id===selected);
  const pathFor=m=>m?(m.id===selected&&selectedPath&&(m.paths||[m.src]).includes(selectedPath)?selectedPath:video?m.src:mediaSrc(m,preset)):'';
  function preview(){const m=selectedItem(),src=pathFor(m);details.innerHTML=m?`${video?`<video src="${esc(current.previewBase+src)}" controls muted playsinline preload="metadata"></video>`:`<img src="${esc(current.previewBase+src)}" alt="" loading="lazy">`}<strong title="${esc(mediaFilename(m))}">${esc(mediaFilename(m))}</strong><span>${esc(mediaSize(m.bytes))} · ${esc(m.src.split('.').at(-1).toUpperCase())}</span><span class="vmp-resolution">${m.width&&m.height?`${m.width} × ${m.height} px`:''}</span><span>${m.used?'I bruk':'Ingen registrert bruk'}</span>`:'<p>Velg et medie for å se forhåndsvisning.</p>';
   const player=details.querySelector('video');if(player){player.onloadedmetadata=()=>{details.querySelector('.vmp-resolution').textContent=`${player.videoWidth} × ${player.videoHeight} px · ${window.wsetVideoThumbnails?.formatDuration(player.duration)||''}`;};player.onerror=()=>{details.querySelector('.vmp-resolution').textContent='Videoen kan ikke spilles av i forhåndsvisningen. Importer originalen på nytt for automatisk optimalisering.';};}
   const image=details.querySelector('img');if(image)image.onload=()=>{details.querySelector('.vmp-resolution').textContent=`${image.naturalWidth} × ${image.naturalHeight} px`;};
   q('.vmp-selected').textContent=m?mediaFilename(m):'Ingen medier valgt';q('[data-vmp="use"]').disabled=busy||!src;
  }
  function render({updatePreview=true}={}){if(!alive())return;const term=q('[data-vmp-search]').value.trim().toLocaleLowerCase(),category=q('[data-vmp-category]').value,sort=q('[data-vmp-sort]').value;
   const list=pool().filter(m=>inMediaCategory(m,category)&&(!term||[mediaFilename(m),...(m.categories||[]).map(mediaCategoryName),...(m.entities||[]).map(e=>e.name)].some(v=>String(v).toLocaleLowerCase().includes(term))));list.sort((a,b)=>sort==='newest'?(b.modified||0)-(a.modified||0):sort==='size'?(b.bytes||0)-(a.bytes||0):mediaFilename(a).localeCompare(mediaFilename(b),'no'));
   const pages=Math.max(1,Math.ceil(list.length/24));page=Math.min(pages,Math.max(1,page));const items=list.slice((page-1)*24,page*24);
   q('.vmp-count').textContent=`${list.length} ${video?'videoer':'bilder'}`;
   grid.innerHTML=items.map(m=>`<button type="button" class="mw-tile vmp-tile ${m.id===selected?'active':''}" data-vmp-id="${esc(m.id)}" aria-pressed="${m.id===selected}">${video?`<span class="mw-video-thumb" data-mw-video="${esc(m.id)}"><img alt="" hidden><span class="mw-video-play" aria-hidden="true">▶</span><span class="mw-video-duration" hidden></span></span>`:`<img src="${esc(mediaPreview(m))}" loading="lazy" alt="">`}<span class="mw-tile-name" data-no-translate title="${esc(mediaFilename(m))}">${esc(mediaFilename(m))}</span><small>${esc(m.width&&m.height?`${m.width} × ${m.height} px`:mediaSize(m.bytes))}</small></button>`).join('')||(video?'<p class="mw-empty">Ingen videoer i denne visningen. Velg Importer video for å legge til en fil.</p>':'<p class="mw-empty">Ingen medier i denne visningen.</p>');
   q('.vmp-pages').innerHTML=pages>1?`<button type="button" class="btn btn-outline" data-vmp-page="${page-1}" ${page===1?'disabled':''}>Forrige</button><span>${page} / ${pages}</span><button type="button" class="btn btn-outline" data-vmp-page="${page+1}" ${page===pages?'disabled':''}>Neste</button>`:'';
   if(updatePreview)preview();if(video)window.wsetVideoThumbnails?.sync({root:current.root,base:current.previewBase,token:current.videoThumbnailToken,items,host:grid,isCurrent:()=>alive()&&d.open});
  }
  const close=()=>{if(!busy)d.close();};
  d.addEventListener('cancel',e=>{e.preventDefault();close();});
  q('[data-vmp-search]').oninput=()=>{page=1;render({updatePreview:false});};for(const el of d.querySelectorAll('select'))el.onchange=()=>{page=1;render({updatePreview:false});};
  d.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||busy||!alive())return;
   if(b.dataset.vmpId){selected=b.dataset.vmpId;selectedPath=selectedItem()&&(selectedItem().paths||[selectedItem().src]).includes(value)?value:'';render();grid.querySelector('.active')?.focus();return;}
   if(b.dataset.vmpPage){page=Number(b.dataset.vmpPage);render({updatePreview:false});return;}
   if(b.dataset.vmp==='cancel'){close();return;}
   if(b.dataset.vmp==='clear'){result={src:'',id:'',brandScope:q('#vmp-brand-scope')?.value||brandField};close();return;}
   if(b.dataset.vmp==='use'){const m=selectedItem(),src=pathFor(m);if(m&&src){result={src,id:m.id,brandScope:q('#vmp-brand-scope')?.value||brandField};close();}return;}
   if(b.dataset.vmp==='import'&&allowImport){
    busy=true;for(const el of d.querySelectorAll('button,input,select'))el.disabled=true;q('.vmp-status').textContent='Importerer …';
    const stopProgress=video?api.onVideoImportProgress?.(p=>{if(alive()&&busy)q('.vmp-status').textContent=p.message+(Number.isFinite(p.percent)?' '+p.percent+' %':'');}):null;
    try{const state=video?await api.importHeroVideo({libraryOnly:true}):logo?await api.logoUpload():await api.mediaUpload();if(!state||!alive())return;current=state;imported=true;const list=await api.mediaList(logo?{logoOnly:true}:undefined);if(!alive())return;pickerMedia=list;if(!logo)media=list;const item=video?list.find(m=>m.src===state.videoSrc):list.find(m=>m.id===state.uploaded?.id);selected=item?.id||'';selectedPath='';q('[data-vmp-search]').value='';q('[data-vmp-category]').value='all';q('[data-vmp-sort]').value='name';const ordered=pool().sort((a,b)=>mediaFilename(a).localeCompare(mediaFilename(b),'no'));page=Math.max(1,Math.floor(ordered.findIndex(m=>m.id===selected)/24)+1);q('.vmp-status').textContent='Importert til mediebiblioteket. Velg Bruk for å knytte til feltet.';}catch(err){q('.vmp-status').textContent=err.message||String(err);}finally{stopProgress?.();busy=false;for(const el of d.querySelectorAll('button,input,select'))el.disabled=false;if(alive()){if(q('.vmp-status').textContent==='Importerer …')q('.vmp-status').textContent='';render();}else d.close();}
   }
  });
  const done=new Promise(resolve=>d.addEventListener('close',resolve,{once:true}));d.showModal();render();q('[data-vmp-search]').focus();await done;
  if(video)window.wsetVideoThumbnails?.cancel();d.remove();if(imported&&alive()){if(logo)updateTop();else{renderAll();refreshPreview();}}return alive()?result:null;
 }
 async function chooseFieldMedia(ds){
  const initialScope=projectScope();if(!await commitContextField()||!await flushInline()||!sameProject(initialScope))return;
  const scope=projectScope(),target=JSON.parse(ds.uploadMediaTarget),field=ds.uploadMediaField,preset=ds.uploadMediaPreset||'gallery',value=ds.currentImage||'';
  const picked=await pickVisualMedia({preset,value,allowEmpty:ds.mediaAllowEmpty==='true'});if(!picked||!sameProject(scope)||picked.src===value)return;
  const command=target.kind==='section'&&['dynamicVideo','nordicSlide2','nordicSlide3'].includes(field)?{action:'section:update',pageId:target.pageId,id:target.id,field,value:picked.src}:target.kind==='slot'?{action:'media:slot',key:target.key,src:picked.src}:picked.src?{action:'media:assign',target,field,src:picked.src}:{action:'media:clear',target,field};
  if(area==='settings')await queueSettingsChange(command);else await change(command);
 }
 async function choosePreviewBrand(field){
  if(!['logoUrl','lightLogoUrl','footerLogoUrl'].includes(field))return;
  const scope=projectScope(),epoch=navigationEpoch;if(!await commitContextField()||!await flushInline()||!sameProject(scope)||epoch!==navigationEpoch)return;
  const value=current.site.brand?.[field]||'';
  const picked=await pickVisualMedia({preset:'logo',value,allowEmpty:true,brandField:field});
  if(!picked||!sameProject(scope)||epoch!==navigationEpoch)return;
  if(picked.brandScope==='both'){if(current.site.brand.logoUrl===picked.src&&current.site.brand.lightLogoUrl===picked.src)return;await change({action:'media:header-logo',src:picked.src});return;}
  if(picked.src===value)return;
  await change(picked.src?{action:'media:assign',target:{kind:'brand'},field,src:picked.src}:{action:'media:clear',target:{kind:'brand'},field});
 }
 async function chooseGalleryMedia(action,target){const scope=projectScope();if(!await commitContextField()||!await flushInline()||!sameProject(scope))return;const picked=await pickVisualMedia();if(picked?.src&&sameProject(scope))await change({action,...target,src:picked.src});}
 async function chooseReplacementMedia(refId,src){const scope=projectScope();if(!await commitContextField()||!await flushInline()||!sameProject(scope))return;const old=media.find(m=>(m.paths||[m.src]).includes(src));if(!old?.placements?.some(r=>r.id===refId)){toast('Fant ikke bildeplasseringen.',true);return;}const picked=await pickVisualMedia({excludeId:old.id});if(!picked?.id||!sameProject(scope))return;try{const state=await api.mediaReplace({id:old.id,all:false,referenceIds:[refId],source:'library',replacementId:picked.id});if(!state||!sameProject(scope))return;current=state;const list=await api.mediaList();if(!sameProject(scope))return;media=list;renderAll();refreshPreview();}catch(err){toast(err.message||String(err),true);}}
 function updateProjectContext(){
  const name=$('project-name'),empty=$('project-empty'),context=$('project-context');
  name.textContent=current?(current.site.brand?.displayName||current.root.split(/[\\/]/).filter(Boolean).at(-1)||current.root):'';
  name.hidden=!current;empty.hidden=!!current;context.title=current?.root||'';
 }
 function updateTop(){
  workspaceChrome();
  const shortcutDirty=pendingAssistantShortcuts&&sameProject(pendingAssistantShortcuts.scope);updateProjectContext();$('dirty-tag').hidden=!current.dirty&&!shortcutDirty&&!window.wsetPropertyDrafts?.hasPending();$('save-btn').disabled=!current.dirty&&!shortcutDirty&&!inlineSession&&!window.wsetPropertyDrafts?.hasPending();
  $('undo-btn').disabled=!current.canUndo||exportBusy||(workspaceProtected()&&!workspaceEditing());$('redo-btn').disabled=!current.canRedo||exportBusy||(workspaceProtected()&&!workspaceEditing());
  $('page-heading').textContent=pageId==='properties'&&propertyView!=='all'?propertyLabel(propertyView):local(page()?.title)||'Forsiden';
  $('preview-status').textContent=page()?.enabled===false?'Siden er skjult i publisering':pageId==='properties'?(propertyView!=='all'&&!propertyOn(propertyView)?'Kategorien er skjult i publisering':'Lokale XML-filer · serverdata ikke kontrollert'):'Klikk for å velge · Dobbeltklikk på tekst for å redigere';
  $('validation-short').textContent=current.contentOnly?'Innhold lagret lokalt, uten nettside':current.report.ok?current.report.warnings.length?`${current.report.warnings.length} advarsler`:'Prosjektdata er gyldige':current.report.errors.slice(0,2).join(' · ');
  $('validation-short').style.color=current.report.ok?'#597669':'#af4b4b';
  $('preview-lang').innerHTML=allLocales().map(l=>`<option value="${esc(l.code)}" ${locale===l.code?'selected':''}>${esc(l.flag)} ${esc(l.name)}${l.enabled===false?' · utkast':''}</option>`).join('');
 }
 // Administrative hierarchy only: no inferred relationships from slugs or menu visibility.
 function pageTreeModel(list,definitions){
  const nodes=new Map(),groups=new Map(),roots=[];
  for(const p of list)if(p&&typeof p.id==='string'&&!nodes.has(p.id))nodes.set(p.id,{key:'page:'+p.id,page:p,children:[],parent:null});
  for(const g of Array.isArray(definitions)?definitions:[])if(g&&typeof g.id==='string'&&!groups.has(g.id))groups.set(g.id,{key:'group:'+g.id,group:g,children:[],parent:null});
  // Reject cyclic or excessively deep parent chains; unresolved pages remain reachable at root.
  function validParent(p){const parent=nodes.get(p.editorParentId);if(!parent||p.id==='home')return null;const seen=new Set([p.id]);let n=parent;while(n){if(seen.has(n.page.id)||seen.size>=24)return null;seen.add(n.page.id);n=nodes.get(n.page.editorParentId);}return parent;}
  for(const node of nodes.values()){const p=node.page;node.parent=validParent(p)||(p.id!=='home'?groups.get(p.editorGroupId):null)||null;if(node.parent)node.parent.children.push(node);}
  const added=new Set();for(const node of nodes.values()){const root=node.parent?.group?node.parent:node.parent?null:node;if(root&&!added.has(root.key)){added.add(root.key);roots.push(root);}}
  // Pair a section with its explicitly linked direct child only when the link is unique.
  // Ambiguous links and unmatched children remain independently accessible.
  for(const node of nodes.values()){
   const sections=Array.isArray(node.page.sections)?node.page.sections:[];
   const links=new Map();
   for(const section of sections){const child=nodes.get(section.target);if(child?.parent!==node)continue;const list=links.get(child.key)||[];list.push(section);links.set(child.key,list);}
   node.pairs=new Map();
   for(const child of node.children){const list=links.get(child.key);if(list?.length===1)node.pairs.set(child.key,list[0]);}
  }
  return {roots,nodes};
 }
 function renderPagesTree(){
  const query=treeSearch.trim().toLocaleLowerCase(),model=pageTreeModel(pages(),current.site.editorPageGroups),open=openPageBranches();
  const selectedNode=model.nodes.get(pageId);
  // Selecting a different page (including a restored context) reveals its ancestors, without preventing manual collapse.
  const pairKey=child=>'linked:'+child.key;
  const revealPair=child=>{for(const sibling of child.parent.children)if(sibling!==child)open.delete(pairKey(sibling));open.add(pairKey(child));};
  if(open.selectedPage!==pageId){
   for(let n=selectedNode;n;n=n.parent){if(n!==selectedNode||n.pairs?.size)open.add(n.key);if(n.parent?.pairs?.has(n.key))revealPair(n);}
   open.selectedPage=pageId;
  }
  const selectionKey=JSON.stringify([pageId,sectionId]);
  if(open.selectedSection!==selectionKey){
   if(selectedNode?.pairs?.size)for(const child of selectedNode.children)if(selectedNode.pairs.get(child.key)?.id===sectionId){open.add(selectedNode.key);revealPair(child);}
   open.selectedSection=selectionKey;
  }
  const label=node=>String(node.page?local(node.page.title)||node.page.id:local(node.group.title)||node.group.id);
  const nameMatch=node=>!query||label(node).toLocaleLowerCase().includes(query);
  const match=node=>nameMatch(node)||(node.page?.sections||[]).some(s=>sectionLabel(s).toLocaleLowerCase().includes(query));
  const visible=(node,inherited=false)=>inherited||match(node)||node.children.some(child=>visible(child));
  const expanded=node=>!!query||open.has(node.key);
  const branchButton=node=>`<button type="button" class="tree-branch-toggle" data-tree-branch="${esc(node.key)}" aria-expanded="${expanded(node)}" ${query?'disabled':''} aria-label="${esc(label(node))} – ${esc(window.cbpmDesignerUi?.translate('Undersider')||'Undersider')}" title="${esc(label(node))}">${expanded(node)?'⌄':'›'}</button>`;
  function renderChildren(node,inherited=false,forceOpen=false){
   const allChildren=inherited||Boolean(query&&nameMatch(node));
   const pairs=node.pairs||new Map();
   const orderedPairs=node.page?.sections?.flatMap(s=>node.children.filter(c=>pairs.get(c.key)===s))||[];
   const unpaired=node.children.filter(c=>!pairs.has(c.key));
   return node.children.length&&(forceOpen||expanded(node))?`<div class="tree-child-pages" role="group" aria-label="${esc(label(node))}">${orderedPairs.map(child=>renderLinked(node,child,pairs.get(child.key),allChildren)).join('')}${node.page&&unpaired.length?'<div class="tree-subpage-heading"><span>Undersider</span><span class="tree-count">'+unpaired.length+'</span></div>':''}${unpaired.map(child=>renderNode(child,allChildren)).join('')}</div>`:'';
  }
  function renderNode(node,inherited=false){
   if(!visible(node,inherited))return '';
   const children=renderChildren(node,inherited);
   if(node.group)return `<div class="tree-admin-group"><div class="tree-admin-group-row">${branchButton(node)}<button type="button" class="tree-admin-group-label" data-tree-branch="${esc(node.key)}" aria-expanded="${expanded(node)}" ${query?'disabled':''}>${esc(label(node))}</button><span class="tree-count">${node.children.length}</span></div>${children}</div>`;
   const p=node.page;
   if(!node.children.length)return renderPage(node,p);
   // A parent is both a real overview page and an administrative container.
   // Keep the two actions distinct: expanding the container never selects the overview.
   return `<div class="tree-page-group"><div class="tree-page-group-head ${p.id===pageId?'active':''}"><button type="button" class="tree-page-group-label" data-tree-branch="${esc(node.key)}" aria-expanded="${expanded(node)}" ${query?'disabled':''}><span class="tree-group-chevron" aria-hidden="true">${expanded(node)?'⌄':'›'}</span><span class="tree-group-title" data-no-translate>${esc(label(node))}</span><span class="tree-count">${node.children.length}</span></button></div><div class="tree-page-overview">${renderPage(node,p,true)}</div>${children}</div>`;
  }
  function renderLinked(parent,child,card,inherited){
   if(!visible(child,inherited)&&!(query&&sectionLabel(card).toLocaleLowerCase().includes(query)))return '';
   const key=pairKey(child),isOpen=!!query||open.has(key);
   const active=pageId===child.page.id||(pageId===parent.page.id&&sectionId===card.id);
   // Domain-specific captions only; grouping and navigation always use IDs from the contract.
   const area=parent.page.id==='areas',cardLabel=area?'Områdekort':'Presentasjonskort',detailLabel=area?'Områdeside':'Detaljside';
   const groupTitle=esc(label(child));
   return `<div class="tree-linked-group"><div class="tree-page-group-head ${active?'active':''}"><button type="button" class="tree-page-group-label" data-tree-branch="${esc(key)}" aria-expanded="${isOpen}" ${query?'disabled':''}><span class="tree-group-chevron" aria-hidden="true">${isOpen?'⌄':'›'}</span><span class="tree-group-title" data-no-translate>${groupTitle}</span></button></div>${isOpen?`<div class="tree-linked-content" role="group" aria-label="${groupTitle}">${renderSection(parent.page,card,parent.page.sections.indexOf(card),cardLabel)}${renderPage(child,child.page,false,detailLabel)}${renderChildren(child,inherited,true)}</div>`:''}</div>`;
  }
  function renderPage(node,p,overview=false,displayLabel=''){
   const selected=p.id===pageId;
   const title=esc(local(p.title)||p.id);
   return `<div class="sidebar-page-wrap" data-tree-drag-page="${esc(p.id)}" draggable="${p.id!=='home'}"><div class="page-row ${selected?'active':''} ${p.enabled===false?'is-hidden':''}"><button type="button" class="page-select" data-page="${esc(p.id)}" aria-current="${selected?'page':'false'}" ${overview?`title="${title}"`:''}><span class="page-icon" data-tree-chevron="${esc(p.id)}" aria-hidden="true">${selected&&!treeCollapsed?'⌄':'›'}</span>${overview?`<span class="tree-overview-name">Oversikt</span>`:`<span class="page-name${displayLabel?' tree-linked-page-name':''}">${displayLabel?esc(displayLabel):title}${p.enabled===false?' · Skjult':''}</span>`}<span class="page-drag-handle" aria-hidden="true">${p.id==='home'||displayLabel?'':'⠿'}</span></button><input class="switch editor-tree-switch" type="checkbox" data-toggle-page="${esc(p.id)}" ${p.enabled!==false?'checked':''} ${p.id==='home'?'disabled':''} aria-label="Vis ${title}" title="Vis ${title}"><details class="page-actions"><summary aria-label="Sidehandlinger" title="Sidehandlinger">···</summary><div class="page-action-menu"><button type="button" class="sidebar-page-delete" data-delete-page-shortcut="${esc(p.id)}" title="Slett ${title}" aria-label="Slett ${title}" ${['home','properties'].includes(p.id)?'disabled':''}>Slett side</button></div></details></div></div>${selected&&!treeCollapsed?sectionsForSelectedPage(node):''}`;
  }
  return `<div class="sidebar-flat-pages sidebar-hierarchy">${model.roots.map(node=>renderNode(node)).join('')||'<p class="side-hint">Ingen sider funnet.</p>'}</div>`;
  function sectionsForSelectedPage(node){
   const selectedPage=pages().find(p=>p.id===pageId);
   if(!selectedPage)return '';
   if(selectedPage.id==='properties')return `<div class="sidebar-sections property-tree" role="group" aria-label="Boligkategorier">${propertyCategories.map(([id,name])=>`<div class="tree-section-row ${propertyView===id?'active':''}"><button type="button" class="sidebar-section-item" data-tree-property="${id}" aria-current="${propertyView===id?'true':'false'}"><span class="tree-dot ${propertyOn(id)&&selectedPage.enabled!==false?'':'muted'}"></span><span class="tree-section-title">${name}</span></button><input class="switch property-tree-switch" type="checkbox" data-toggle-property="${id}" ${propertyOn(id)?'checked':''} ${selectedPage.enabled===false?'disabled':''} aria-label="Vis ${name}" title="Vis ${name}"></div>`).join('')}</div>`;
   const title=esc(local(selectedPage.title));
   const paired=new Set(node?.pairs?.values()||[]);
   return `<div class="sidebar-sections" role="group" aria-label="Seksjoner på ${title}">${selectedPage.sections.map((s,i)=>paired.has(s)?'':renderSection(selectedPage,s,i)).join('')}<button type="button" class="tree-add-section" data-tree-add-section data-section-page="${esc(selectedPage.id)}">+ Legg til seksjon</button></div>`;
  }
  function renderSection(selectedPage,s,i,displayLabel=''){
    const active=pageId===selectedPage.id&&sectionId===s.id,group=sectionCollection(selectedPage,s),list=group?records(group):[];
    const children=active&&group?`<div class="tree-records" role="group" aria-label="${esc(labels[group])}">${list.map((r,j)=>`<div class="tree-record-row ${selectedRecordId(group)===r.id?'active':''}" draggable="true" data-tree-drag-record="${esc(r.id)}" data-tree-group="${group}"><button type="button" class="tree-record-select" data-tree-record="${esc(r.id)}" data-tree-group="${group}" aria-current="${selectedRecordId(group)===r.id?'true':'false'}"><span class="tree-dot ${r.enabled===false||r.isVisible===false?'muted':''}"></span><span>${esc(local(r.title||r.head||r.role)||r.name||r.id)}</span></button><span class="tree-record-actions"><button type="button" data-tree-move-record="${esc(r.id)}" data-tree-group="${group}" data-direction="-1" ${j===0?'disabled':''} aria-label="Flytt opp">↑</button><button type="button" data-tree-move-record="${esc(r.id)}" data-tree-group="${group}" data-direction="1" ${j===list.length-1?'disabled':''} aria-label="Flytt ned">↓</button></span></div>`).join('')}<button type="button" class="tree-add-record" data-tree-add-record="${group}">+ Legg til ${esc(singular[group])}</button>${group==='services'?'<button type="button" class="tree-add-record" data-template-content="service">+ Legg til tjeneste fra mal</button>':''}</div>`:'';
    return `<div class="tree-section-block"><div class="tree-section-row ${active?'active':''} ${s.enabled===false?'is-hidden':''}" draggable="${pageId===selectedPage.id}" data-section-page="${esc(selectedPage.id)}" data-tree-drag-section="${esc(s.id)}"><button type="button" data-sidebar-section="${esc(s.id)}" data-section-page="${esc(selectedPage.id)}" class="sidebar-section-item" aria-current="${active?'true':'false'}"><span class="tree-section-index">${i+1}</span><span class="tree-section-title">${esc(displayLabel||sectionLabel(s))}</span>${s.enabled===false?'<span class="tree-hidden-pill">Skjult</span>':''}${group?`<span class="tree-count">${list.length}</span>`:''}</button><input class="switch editor-tree-switch" type="checkbox" data-toggle-section="${esc(s.id)}" data-section-page="${esc(selectedPage.id)}" ${s.enabled!==false?'checked':''} aria-label="Vis ${esc(sectionLabel(s))}" title="Vis ${esc(sectionLabel(s))}"><span class="tree-move-actions"><button type="button" data-sidebar-move-section="${esc(s.id)}" data-section-page="${esc(selectedPage.id)}" data-direction="-1" ${i===0?'disabled':''} aria-label="Flytt seksjon opp">↑</button><button type="button" data-sidebar-move-section="${esc(s.id)}" data-section-page="${esc(selectedPage.id)}" data-direction="1" ${i===selectedPage.sections.length-1?'disabled':''} aria-label="Flytt seksjon ned">↓</button></span></div>${children}</div>`;
  }
 }
 function renderPrimaryNavigation(){
  document.body?.classList.toggle('area-website',area==='website');
  document.body?.classList.toggle('area-properties',area==='properties');
  document.body?.classList.toggle('area-furniture',area==='furniture');
  document.body?.classList.toggle('area-media',area==='media');
  document.body?.classList.toggle('area-languages',area==='languages');
  document.body?.classList.toggle('area-settings',area==='settings');
  document.body?.classList.toggle('nav-compact',navMode==='compact');
  document.body?.classList.toggle('wset-focus',focusMode);
  document.body?.classList.toggle('wset-tree-hidden',!treeVisible);
  document.body?.classList.toggle('wset-inspector-hidden',!inspectorVisible);
  document.body?.classList.toggle('area-overview',(area==='overview'||utilityAreas.includes(area))&&!focusMode);
  document.querySelectorAll('[data-area]').forEach(button=>{const active=button.dataset.area===area||(button.dataset.area==='library'&&sitesAreas.includes(area));button.classList.toggle('active',active);button.setAttribute('aria-current',active?'page':'false')});
  document.querySelectorAll('#editor-tabs [data-tab]').forEach(button=>button.hidden=button.dataset.areaFor!==area);
  $('editor-tabs').hidden=true;$('content-type').hidden=area!=='website';$('content-type').value=tab;
  document.querySelectorAll('[data-area]').forEach(b=>{b.hidden=false;const locked=!areaAllowed(b.dataset.area);b.disabled=locked||(current?.contentOnly?!['library','templates','modules','properties','furniture','media','server'].includes(b.dataset.area):!current&&!['overview','library','templates','modules','server','properties','furniture'].includes(b.dataset.area));b.classList.toggle('license-locked',locked);if(b.dataset.area==='server'){b.classList.toggle('workspace-nav-locked',locked);b.title=locked?'Server Manager – ikke tildelt kontoen.':'Server Manager';}else if(['properties','furniture','rentals','media'].includes(b.dataset.area)){b.classList.toggle('workspace-nav-locked',locked);b.title=locked?areaNames[b.dataset.area]+' – ikke tildelt kontoen.':areaNames[b.dataset.area];}b.setAttribute('aria-disabled',String(b.disabled));});

  $('workspace-heading').textContent=sitesAreas.includes(area)?'Oversikt':areaNames[area]||'Nettstedet';
  const hints={overview:'Prosjektoversikt og snarveier.',website:'Velg side, seksjon eller innhold.',properties:'Lokalt eiendomsregister og XML-kilder.',furniture:'Pakker, leverandører og innhold.',rentals:'Publiserte utleieboliger og pågående jobber.',media:'Bilder og filvalg for nettstedet.',languages:'Språk og oversettelser på nettstedet.',settings:'Prosjektets bedriftsprofil, kontaktskjema og eksport.'};
  $('workspace-hint').textContent=hints[area]||'';
  $('template-badge').textContent='MAL';
  $('template-description').textContent=current?.contentOnly?'Lokalt innhold':current?.template?.name||'Prosjektets nettsidemal';
  $('nav-collapse-btn').setAttribute('aria-expanded',String(navMode==='expanded'));
  $('nav-collapse-btn').setAttribute('aria-label',navMode==='expanded'?'Kompakt meny':'Utvid meny');
  $('nav-collapse-btn').title=navMode==='expanded'?'Kompakt meny':'Utvid meny';
  $('focus-mode-btn').setAttribute('aria-pressed',String(focusMode));
  $('focus-mode-btn').setAttribute('aria-label',focusMode?'Avslutt fokusmodus':'Fokusmodus');
  $('focus-mode-btn').title=focusMode?'Avslutt fokusmodus (Esc)':'Maksimal arbeidsflate';
  for(const [id,visible,label] of [['toggle-tree-btn',treeVisible,'sidetreet'],['toggle-inspector-btn',inspectorVisible,'redigeringspanelet']]){const button=$(id);button.setAttribute('aria-pressed',String(visible));button.title=(visible?'Skjul ':'Vis ')+label+(id==='toggle-tree-btn'?' (Ctrl+Shift+1)':' (Ctrl+Shift+2)');button.setAttribute('aria-label',button.title);button.classList.toggle('selected',visible);}
  $('preview-status').textContent=previewOnly?'Forhåndsvisning uten redigeringsmarkeringer':'Klikk for å velge · Dobbeltklikk på tekst for å redigere';
 }
 let overviewTasks=null,overviewRequest=0;
 // Project operations workspace is separate from the preserved website overview.
 const workspaceEnabled=()=>!!api?.workspaceUnlock;
 const workspaceProtected=()=>workspaceEnabled()&&!!current&&!current.contentOnly;
 const workspaceEditing=()=>uiCan('website.edit')&&(!workspaceProtected()||current.workspaceAccess?.unlocked===true);
 const lockedCategories=new Set(['profile','contact','identity','appearance','seo','global','legal','form']);
 const lockGlyph='<svg class="workspace-lock-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>';
 let workspaceData=null,workspaceRequest=null,workspaceFilter='all',workspacePinPending=null,workspaceLastPoll=0,workspaceLastTouch=0,workspaceIdleTimer=null,workspacePolling=false,workspaceEventMutation=0;
 const workspaceRoute=async route=>{if(route?.startsWith('queue:')){await chooseArea('properties','propertyManager');if(area==='properties')await propertyManager.openQueue?.(route.split(':')[1]);}else if(route==='feed'){settingsCategory='property-feeds';await chooseArea('settings','brand');}else if(route==='server')await chooseArea('server');else if(route==='update')$('app-update-open').click();else await chooseArea('properties','propertyManager');};
 function workspaceChrome(){const enabled=workspaceEnabled();$('workspace-project-picker').hidden=!enabled;$('workspace-mode').hidden=!workspaceProtected();$('workspace-mode').disabled=!editingLicensed();$('workspace-bell').hidden=!workspaceProtected();const locked=workspaceProtected()&&!workspaceEditing();document.body.classList.toggle('workspace-locked',locked);$('workspace-mode').innerHTML=(locked?lockGlyph:'')+esc(locked?'Driftsmodus':'Redigeringsmodus');$('workspace-mode').title=locked?'Lås opp redigeringsmodus':'Lås redigeringsmodus';$('workspace-mode').classList.toggle('workspace-mode-active',locked);for(const key of ['website','languages']){const nav=document.querySelector(`[data-area="${key}"]`);if(nav){nav.classList.toggle('workspace-nav-locked',locked||!editingLicensed());nav.title=!editingLicensed()?'Redigering er ikke tildelt kontoen.':locked?areaNames[key]+' – krever PIN':areaNames[key];}}if(area==='properties'&&tab==='propertyManager')return;if(workspaceProtected()){$('workspace-footer-status').textContent=workspaceData?.registerSource==='server'?'Eiendomsregister: webhotell':workspaceData?.registerSource==='server-cache'?'Eiendomsregister: krever servertilkobling':workspaceData?.registerSource==='local'?'Eiendomsregister: ikke tilkoblet':workspaceData?.registerSource==='unavailable'?'Eiendomsregister utilgjengelig':'Eiendomsregister: ikke kontrollert';}else $('workspace-footer-status').textContent='Lokalt nettsted · Eiendomsregister på server';}
 function setWorkspaceAccess(value){if(current&&value)current.workspaceAccess=value;workspaceChrome();}
 function scheduleWorkspaceIdle(){clearTimeout(workspaceIdleTimer);if(!workspaceProtected()||!workspaceEditing()||!Number.isFinite(current.workspaceAccess?.expiresAt))return;workspaceIdleTimer=setTimeout(()=>void checkWorkspaceExpiry(),Math.max(500,current.workspaceAccess.expiresAt-Date.now()+50));}
 async function ensureEditing(){if(!uiCan('website.edit')){toast('Redigering er ikke tildelt kontoen.',true);return false;}if(!workspaceProtected()||workspaceEditing())return true;if(workspacePinPending)return false;const scope=projectScope(),dlg=$('workspace-pin-dialog'),configured=current.workspaceAccess?.configured===true;const f=$('workspace-pin-form');f.reset();$('workspace-pin-error').textContent='';$('workspace-pin-title').textContent=configured?'Lås opp redigeringsmodus':'Opprett PIN-kode';$('workspace-pin-description').textContent=configured?'Denne funksjonen krever redigeringsmodus. Oppgi PIN-koden for å fortsette.':'Velg en prosjektspesifikk PIN-kode. Den beskytter redigering av nettstedet.';$('workspace-pin-confirm-row').hidden=configured;$('workspace-pin-confirm').required=!configured;$('workspace-pin-submit').textContent=configured?'Lås opp':'Opprett og lås opp';dlg.showModal();$('workspace-pin').focus();return new Promise(resolve=>{workspacePinPending={resolve,scope};});}
 function finishWorkspacePin(ok){const pending=workspacePinPending;workspacePinPending=null;$('workspace-pin-form').reset();if($('workspace-pin-dialog').open)$('workspace-pin-dialog').close();pending?.resolve(ok);}
 async function lockWorkspace(automatic=false){if(!workspaceProtected()||!workspaceEditing())return;if(!await commitContextField()||!await flushInline()||!await settingsWrite){if(automatic){const s=await api.workspaceAccessStatus().catch(()=>null);if(s&&!s.unlocked){setWorkspaceAccess(s);toast('Redigeringsmodus er låst. Lås opp igjen for å fullføre tekstredigeringen.',true);if(await ensureEditing())scheduleWorkspaceIdle();}}return;}try{const scope=projectScope(),s=await api.workspaceLock();if(!sameProject(scope))return;setWorkspaceAccess(s);clearTimeout(workspaceIdleTimer);if(area==='website'){storeContext();$('site-preview').src='about:blank';previewIdentity=null;area='overview';}if(area==='settings'&&lockedCategories.has(settingsCategory))settingsCategory='property-feeds';if(area==='languages'){++navigationEpoch;tab='pages';area='overview';for(const id of ['language-dialog','lw-settings-dialog']){const d=$(id);if(d?.open)d.close();}}renderAll();if(automatic)toast('Redigeringsmodus låst etter inaktivitet.');}catch(e){toast(e.message,true);}}
 async function checkWorkspaceExpiry(){if(!workspaceProtected()||!workspaceEditing()||projectChanging)return;const scope=projectScope(),s=await api.workspaceAccessStatus().catch(()=>null);if(!s||!sameProject(scope))return;if(s.unlocked){setWorkspaceAccess(s);scheduleWorkspaceIdle();return;}setWorkspaceAccess(s);clearTimeout(workspaceIdleTimer);if(area==='website'){storeContext();$('site-preview').src='about:blank';previewIdentity=null;area='overview';}if(area==='settings'&&lockedCategories.has(settingsCategory))settingsCategory='property-feeds';if(area==='languages'){++navigationEpoch;tab='pages';area='overview';for(const id of ['language-dialog','lw-settings-dialog']){const d=$(id);if(d?.open)d.close();}}renderAll();toast('Redigeringsmodus er låst. Lagrede og registrerte prosjektendringer er beholdt.');}
 const workspaceGlyph=name=>window.wsetKpi.glyph(name);
 const workspaceEventKind=e=>{const k=e.key||e.route||'';return k.startsWith('queue:')?k.split(':')[1]:k.startsWith('feed-error')?'error':k.startsWith('server-feed')?'sync':k==='register-error'?'missing':k==='app-update'?'info':e.severity==='critical'?'missing':e.severity==='important'?'warning':'info';};
 function workspaceNotifyRows(events,compact=false){if(!events.length)return `<p class="workspace-muted">Ingen varsler.</p>`;return events.map(e=>{const kind=workspaceEventKind(e),severity=e.severity||'info',label={critical:'Kritisk',important:'Viktig',info:'Info'}[severity]||'Info';return `<button type="button" class="workspace-event ${e.readAt?'is-read':''}" data-workspace-event="${esc(e.id)}"><span class="workspace-event-icon kind-${esc(kind)}">${workspaceGlyph(kind)}</span><span><strong>${esc(e.title)}</strong><small>${esc(e.detail||'')}</small>${e.resolvedAt?'<small>Behandlet / ikke lenger aktiv</small>':''}</span><span class="workspace-event-meta"><time>${esc(workspaceDate(e.at))}</time>${compact?'':`<span class="workspace-severity ${esc(severity)}">${label}</span>`}</span><span aria-hidden="true">›</span></button>`;}).join('');}
 const workspaceDate=at=>at?new Date(at).toLocaleString(document.documentElement.lang==='no'?'nb-NO':document.documentElement.lang,{dateStyle:'short',timeStyle:'short'}):'–';
 function renderWorkspaceNotifications(){const events=workspaceData?.events||[],unread=workspaceData?.unread||0;$('workspace-unread').hidden=!unread;$('workspace-unread').textContent=unread>99?'99+':String(unread);$('workspace-notifications').querySelector('[data-workspace-unread-count]').textContent=unread?`(${unread} uleste)`:'';const names={all:'Alle',critical:'Kritiske',important:'Viktige',info:'Info',activity:'Aktivitetslogg'};for(const b of $('workspace-notifications').querySelectorAll('[data-workspace-filter]')){const k=b.dataset.workspaceFilter;b.innerHTML=(k==='all'?'':workspaceGlyph(k==='activity'?'history':k==='critical'?'missing':k==='important'?'warning':'info'))+names[k]+' ('+(k==='activity'?(workspaceData?.activity||[]).length:events.filter(x=>k==='all'||x.severity===k).length)+')';b.classList.toggle('active',workspaceFilter===k);b.setAttribute('aria-pressed',String(workspaceFilter===k));}$('workspace-notification-list').innerHTML=workspaceFilter==='activity'?((workspaceData?.activity||[]).map(a=>{const names={'wset:property:url-review':'Importbeslutning','wset:property:url-approve':'Bolig godkjent','wset:property:url-sync':'Leverandørfeed hentet','feed-sync':'Automatisk synkronisering','feed-sync-failed':'Automatisk synkronisering feilet','wset:publication:start':'Publisering startet','cbpm:property:local-import':'XML importert',unlock:'Redigeringsmodus åpnet',lock:'Driftsmodus aktivert'};return `<div class="workspace-log-entry"><strong>${esc(names[a.kind]||a.kind)}</strong><small>${esc(a.detail||'')} · ${esc(workspaceDate(a.at))}</small></div>`;}).join('')||'<p class="workspace-muted">Ingen registrert aktivitet.</p>'):events.filter(x=>workspaceFilter==='all'||x.severity===workspaceFilter).map(e=>`<div class="workspace-event-row">${workspaceNotifyRows([e])}<button type="button" class="workspace-event-delete" data-workspace-delete="${esc(e.id)}" title="Slett varsel" aria-label="Slett varsel">×</button></div>`).join('')||'<p class="workspace-muted">Ingen varsler.</p>';}
 function renderWorkspaceData(){if(!workspaceProtected())return;workspaceChrome();renderWorkspaceNotifications();const d=workspaceData,q=d?.queue,metrics=[['published','Publiserte boliger',d?.published,'properties',d?.registerSource==='server-cache'?'Siste serverkopi':d?.registerSource==='server'?'Aktive i serverregister':'Ikke bekreftet på server'],['new','Nye i importkø',q?.new,'queue:new','Til godkjenning'],['price','Prisendringer',q?.price,'queue:price','Til gjennomgang'],['missing','Mangler i feed',q?.missing,'queue:missing','Krever vurdering']];$('workspace-ops-metrics').innerHTML=metrics.map(([kind,title,n,route,detail])=>window.wsetKpi.render({icon:kind,tone:window.wsetKpi.toneFor(kind),label:title,value:n==null?'–':n.toLocaleString('nb-NO'),action:{'data-workspace-route':route},note:kind!=='published'&&d?.queueState&&d.queueState!=='current'?(d.queueState==='stale'?'Sist tilgjengelige data':'Ukjent / ufullstendig'):detail})).join('');$('workspace-ops-side').querySelector('[data-workspace-recent]').innerHTML=workspaceNotifyRows((d?.events||[]).slice(0,4),true);
 const activity=d?.propertyActivity,series=[['approved','Godkjente boliger','published','#21834c'],['prices','Prisjusteringer','price','#1769d2'],['changed','Andre boligoppdateringer','changed','#c47a10'],['availability','Skjult / gjenaktivert','returned','#7955aa']];let chart='<p class="workspace-muted">Ingen registrert boligaktivitet tilgjengelig.</p>';if(activity?.days?.length){const days=activity.days,maxValue=Math.max(0,...days.flatMap(day=>series.map(([k])=>Number(day[k])||0))),step=Math.max(1,Math.ceil(maxValue/4)),max=step*4,x=i=>40+i*350/Math.max(1,days.length-1),y=v=>112-(Number(v)||0)/max*90;const lines=series.map(([key,label,icon,color])=>{const points=days.map((day,i)=>[x(i),y(day[key])]);const fill=key==='prices'?`<path d="M${points[0][0]} 112 L${points.map(p=>p.join(' ')).join(' L')} L${points.at(-1)[0]} 112 Z" fill="${color}" opacity=".07"/>`:'';return `${fill}<path d="M${points.map(p=>p.join(' ')).join(' L')}" fill="none" stroke="${color}" stroke-width="2.2"/>${points.map((p,i)=>`<circle cx="${p[0]}" cy="${p[1]}" r="2.8" fill="${color}"><title>${esc(label)} ${esc(days[i].day)}: ${esc(days[i][key])}</title></circle>`).join('')}`;}).join('');chart=`<svg viewBox="0 0 410 140" role="img" aria-label="Registrert boligaktivitet per dag">${[0,1,2,3,4].map(i=>`<path d="M40 ${y(i*step)}H390" stroke="#dce5ee"/><text x="34" y="${y(i*step)+3}" text-anchor="end" font-size="10" fill="#61758b">${i*step}</text>`).join('')}${lines}${days.map((day,i)=>`<text x="${x(i)}" y="130" text-anchor="middle" font-size="10" fill="#61758b">${esc(day.day.slice(8)+'.'+day.day.slice(5,7))}</text>`).join('')}</svg><div class="workspace-chart-legend">${series.map(([k,label,icon,color])=>`<span><i style="background:${color}"></i>${label}</span>`).join('')}</div>`;}
 $('workspace-activity').querySelector('[data-workspace-activity]').innerHTML=`<div class="workspace-activity-layout"><div>${series.map(([k,label,icon,color])=>`<div class="workspace-activity-stat"><span class="kind-${icon}">${workspaceGlyph(icon)}</span><strong>${activity?esc(activity.totals[k]):'–'}</strong>${label}</div>`).join('')}<small>${activity?esc(activity.syncs):'–'} registrerte feedinnhentinger</small></div><div>${chart}</div></div><small class="workspace-activity-note">Registrerte handlinger i WSET, inkludert lokale arbeidsendringer. Serveraktivitet utenfor WSET er ikke inkludert.</small>`;
 }
 async function pollWorkspace(force=false){if(!workspaceProtected()||projectChanging||workspacePolling||(!force&&(document.hidden||(area!=='overview'&&$('workspace-notifications').hidden)||Date.now()-workspaceLastPoll<55000)))return;const scope=projectScope(),mutation=workspaceEventMutation;workspacePolling=true;workspaceLastPoll=Date.now();const request=api.workspaceSummary({force:force===true});workspaceRequest=request;try{const d=await request;if(!sameProject(scope))return;workspaceData=mutation===workspaceEventMutation?d:{...d,events:workspaceData?.events||[],unread:workspaceData?.unread||0,activity:workspaceData?.activity||[]};renderWorkspaceData();}catch(e){if(sameProject(scope)&&force)toast('Kunne ikke oppdatere driftsstatus: '+e.message,true);}finally{if(workspaceRequest===request)workspaceRequest=null;workspacePolling=false;}}
 function renderOperationalOverview(){ renderTasks();renderWorkspaceData();void pollWorkspace();refreshSitesCatalogue();}
 function setOverviewMode(){const exportButton=document.querySelector('[data-overview-export]');if(exportButton){const allowed=exportLicensed();exportButton.disabled=!allowed;exportButton.textContent=allowed?'Eksporter prosjekt':'🔒 Eksporter prosjekt';exportButton.title=allowed?'Eksporter prosjekt-ZIP':'Eksportere komplett prosjekt er ikke inkludert i lisensen.';}const ops=workspaceProtected()&&!workspaceEditing(),host=$('overview-workspace');host.classList.toggle('workspace-operational',ops);$('workspace-mode-header').hidden=!workspaceProtected();for(const b of host.querySelectorAll('[data-workspace-mode]')){const active=ops?b.dataset.workspaceMode==='operations':b.dataset.workspaceMode==='editing';b.classList.toggle('active',active);b.disabled=b.dataset.workspaceMode==='editing'&&!uiCan('website.edit');b.setAttribute('aria-pressed',String(active));}$('workspace-ops-metrics').hidden=!ops;$('workspace-ops-side').hidden=!ops;$('workspace-activity').hidden=!ops;}
 function toggleWorkspaceBell(open){const panel=$('workspace-notifications');panel.hidden=!open;$('workspace-bell').setAttribute('aria-expanded',String(open));if(open){renderWorkspaceNotifications();void pollWorkspaceEvents();}}
 async function pollWorkspaceEvents(){if(!workspaceProtected()||!api.workspaceEvents)return;const scope=projectScope(),mutation=workspaceEventMutation;try{const r=await api.workspaceEvents();if(sameProject(scope)&&mutation===workspaceEventMutation){workspaceData={...workspaceData,...r};renderWorkspaceData();}}catch(e){if(sameProject(scope))toast(e.message,true);}}
 async function markWorkspaceEvent(id){const scope=projectScope(),mutation=++workspaceEventMutation;try{const r=await api.workspaceReadEvent(id);if(!sameProject(scope)||mutation!==workspaceEventMutation)return;workspaceData={...workspaceData,...r};renderWorkspaceData();}catch(e){toast(e.message,true);}}
 async function deleteWorkspaceEvent(id){if(id==='all'&&!(await window.wsetConfirm.confirm('Slette alle varsler? Aktivitetsloggen beholdes.', {"title":"Bekreft sletting","label":"Slett","type":"warning","destructive":true,"icon":""})))return;const scope=projectScope(),mutation=++workspaceEventMutation;try{const r=await api.workspaceDeleteEvent(id);if(!sameProject(scope)||mutation!==workspaceEventMutation)return;workspaceData={...workspaceData,...r};renderWorkspaceData();}catch(e){toast(e.message,true);}}
 async function openWorkspaceProjectMenu(){const menu=$('workspace-project-menu'),button=$('workspace-project-picker');if(!menu.hidden){menu.hidden=true;button.setAttribute('aria-expanded','false');return;}menu.hidden=false;button.setAttribute('aria-expanded','true');menu.innerHTML='<p>Henter prosjekter …</p>';try{const result=await api.workspaceProjects();if(menu.hidden)return;const items=(result.items||[]).filter(p=>!p.archived&&p.readable!==false);menu.innerHTML=items.map(p=>`<button type="button" data-workspace-project="${esc(p.root)}">${esc(p.name||p.root)}${p.root===current?.root?' ✓':''}</button>`).join('')+'<button type="button" data-workspace-projects>Mine prosjekter …</button>';}catch(e){menu.innerHTML='<button type="button" data-workspace-projects>Mine prosjekter …</button>';}}
 function initProjectWorkspace(){if(!workspaceEnabled())return;workspaceChrome();for(const [selector,kind] of [['.ov-tasks h2','tasks'],['#workspace-activity h2','chart'],['#workspace-recent h2','bell'],['#workspace-notifications h2','bell']]){const el=document.querySelector(selector);if(el&&!el.querySelector('.workspace-glyph'))el.insertAdjacentHTML('afterbegin',workspaceGlyph(kind));}$('workspace-project-picker').onclick=openWorkspaceProjectMenu;$('workspace-project-menu').onclick=async e=>{const b=e.target.closest('button');if(!b)return;$('workspace-project-menu').hidden=true;$('workspace-project-picker').setAttribute('aria-expanded','false');if(b.hasAttribute('data-workspace-projects'))return openProjectLibrary(e);if(b.dataset.workspaceProject!==current?.root)await applyProject(()=>api.openRecent(b.dataset.workspaceProject),null,'overview');};$('workspace-bell').onclick=()=>toggleWorkspaceBell($('workspace-notifications').hidden);$('workspace-mode').onclick=async()=>{if(workspaceEditing())await lockWorkspace();else if(await ensureEditing()){if(area!=='properties')area='overview';renderAll();}};
 $('workspace-pin-form').onsubmit=async e=>{e.preventDefault();const pending=workspacePinPending;if(!pending)return;const submit=$('workspace-pin-submit');submit.disabled=true;try{const next=await api.workspaceUnlock({pin:$('workspace-pin').value,confirmation:$('workspace-pin-confirm').value});if(!sameProject(pending.scope))return finishWorkspacePin(false);current=next;try{media=await api.mediaList();}catch{}workspaceChrome();scheduleWorkspaceIdle();finishWorkspacePin(true);}catch(err){$('workspace-pin-error').textContent=err.message||String(err);$('workspace-pin').value='';$('workspace-pin').focus();}finally{submit.disabled=false;}};
 for(const id of ['workspace-pin-cancel','workspace-pin-close'])$(id).onclick=()=>{if(!$('workspace-pin-submit').disabled)finishWorkspacePin(false);};$('workspace-pin-dialog').addEventListener('cancel',e=>{e.preventDefault();if(!$('workspace-pin-submit').disabled)finishWorkspacePin(false);});
 $('workspace-notifications').onclick=async e=>{const b=e.target.closest('button');if(!b)return;if(b.hasAttribute('data-workspace-close-bell'))return toggleWorkspaceBell(false);if(b.dataset.workspaceFilter){workspaceFilter=b.dataset.workspaceFilter;return renderWorkspaceNotifications();}if(b.hasAttribute('data-workspace-read-all'))return markWorkspaceEvent('all');if(b.dataset.workspaceDelete)return deleteWorkspaceEvent(b.dataset.workspaceDelete);if(b.dataset.workspaceEvent){const event=workspaceData?.events?.find(x=>x.id===b.dataset.workspaceEvent);if(event){await markWorkspaceEvent(event.id);toggleWorkspaceBell(false);await workspaceRoute(event.route);}}};
 $('overview-workspace').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.workspaceMode==='operations'){if(workspaceEditing())await lockWorkspace();return;}if(b.dataset.workspaceMode==='editing'){if(await ensureEditing())renderAll();return;}if(b.hasAttribute('data-workspace-open-bell'))return toggleWorkspaceBell(true);if(b.dataset.workspaceRoute)return workspaceRoute(b.dataset.workspaceRoute);if(b.dataset.workspaceEvent){const event=workspaceData?.events?.find(x=>x.id===b.dataset.workspaceEvent);if(event){await markWorkspaceEvent(event.id);await workspaceRoute(event.route);}}});
 document.addEventListener('click',e=>{if(!e.target.closest('#workspace-project-menu,#workspace-project-picker,#project-context')){$('workspace-project-menu').hidden=true;$('workspace-project-picker').setAttribute('aria-expanded','false');}});$('project-context').onclick=openWorkspaceProjectMenu;
 const touch=()=>{if(!workspaceProtected()||!workspaceEditing()||!Number.isFinite(current.workspaceAccess?.expiresAt)||Date.now()-workspaceLastTouch<10000)return;workspaceLastTouch=Date.now();const scope=projectScope();void api.workspaceTouch().then(s=>{if(sameProject(scope)&&s.unlocked){setWorkspaceAccess(s);scheduleWorkspaceIdle();}}).catch(()=>{});};for(const name of ['pointerdown','keydown','input','pointermove'])document.addEventListener(name,touch,{passive:true});setInterval(()=>{void checkWorkspaceExpiry();void pollWorkspace();},15000);
 }
 function taskKey(){return current?.projectId&&!current.contentOnly?'wset-tasks-v1:'+current.projectId:null;}
 function renderTasks(){overviewTasks?.mount();}
 function renderOverview(){
  const request=++overviewRequest,root=current.root,id=current.projectId,live=()=>request===overviewRequest&&current?.root===root&&area==='overview';
  $('overview-template-info').textContent=[current.template?.name,current.template?.templateVersion].filter(Boolean).join(' · ')||'Mal ikke registrert';
  renderProjectCount();void refreshProjectCount();
  $('overview-project-name').textContent=current.site.brand?.displayName||current.root.split(/[\\/]/).filter(Boolean).at(-1)||'Nettsted';
  $('overview-project-name').title=$('overview-project-name').textContent;
  $('overview-project-root').textContent=root;
  const saveStatus=$('overview-save-status');saveStatus.textContent=current.dirty?'Ulagrede endringer':'Prosjektet er lagret lokalt';const c=readContext(root);if(c.updated){const label=document.createElement('span'),date=document.createElement('span');label.textContent=' · Sist redigert: ';saveStatus.append(label,date);window.cbpmDesignerUi.setFormatted(date,'date',c.updated);}
  const checks=overviewSetupChecks(),done=checks.filter(([ok])=>ok).length;
  $('overview-setup-label').textContent=`${done} av ${checks.length} fullført (${Math.round(done/checks.length*100)} %)`;$('overview-setup-progress').max=checks.length;$('overview-setup-progress').value=done;
  const routes=[['settings','profile'],['settings','profile'],['settings','identity'],['settings','identity'],['website',''],['settings','form']];
  $('overview-setup-checks').innerHTML=checks.map(([ok,label],i)=>`<button type="button" data-overview-area="${routes[i][0]}" data-overview-setting="${routes[i][1]}"><span class="sw-check ${ok?'ok':''}" aria-label="${ok?'Angitt':'Ikke angitt'}">${ok?'✓':'–'}</span><span>${esc(label)}</span><span aria-hidden="true">›</span></button>`).join('');
  $('overview-cover').hidden=true;$('overview-cover').removeAttribute('src');$('overview-cover-placeholder').hidden=false;
  if(id&&api.dashboardCovers)api.dashboardCovers([id]).then(covers=>{if(live()&&covers[id]){$('overview-cover').src=covers[id];$('overview-cover').hidden=false;$('overview-cover-placeholder').hidden=true;}}).catch(()=>{});
  renderTasks();refreshHealth();
  $('dashboard-modules').innerHTML='<p>Kontrollerer modulbibliotek …</p>';
  getSitesCatalogue().then(result=>{if(!live())return;const library=result.library||[];const cards=library.filter(m=>m.presentation?.installed).map(m=>{const state=window.wsetModuleManagement.status(m),version=m.selection?.version;return `<button type="button" class="health-area ov-module" data-overview-area="modules"><strong>${esc(m.name)}</strong><span class="ov-module-state ${state.ok?'is-ok':''}">${esc(state.label)}</span><small>${version?'v'+esc(version):'Ikke valgt'}</small></button>`;});$('dashboard-modules').innerHTML=cards.join('')||'<p class="ov-empty">Ingen moduler importert.</p>';}).catch(()=>{if(live())$('dashboard-modules').textContent='Kunne ikke kontrollere modulbibliotek.';});
 }
 // Presentation only: retain each canonical issue and its exact destination.
 function renderOverviewIssues(issues){
  const count=issues.length,host=$('health-issues');
  $('health-issue-total').textContent=`${count} kontrollpunkter`;
  if(!count){host.innerHTML='<p class="health-empty">Ingen avvik funnet i de tilgjengelige lokale kontrollene.</p>';return;}
  const groups=new Map();
  for(const issue of issues){const key=issue.area;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(issue);}
  const label=key=>key==='languages'?'Oversettelser':areaNames[key]||key||'Øvrige';
  const action=i=>`<button class="btn btn-outline" type="button" data-overview-area="${esc(i.area)}" ${i.tab?`data-overview-tab="${esc(i.tab)}"`:''}>Åpne ${esc(areaNames[i.area]||i.area)}</button>`;
  const summaries=[...groups].map(([key,rows])=>{
   const stats=[['error','feil'],['warning','advarsler'],['info','info']].map(([severity,name])=>{const n=rows.filter(i=>i.severity===severity).length;return n?`${n} ${name}`:'';}).filter(Boolean).join(' · ');
   const target={area:key,tab:rows.every(i=>i.tab===rows[0].tab)?rows[0].tab:null};
   return `<div class="ov-issue-group"><div><strong>${esc(label(key))}</strong><small>${rows.length} kontrollpunkter${stats?' · '+esc(stats):''}</small></div>${action(target)}</div>`;
  }).join('');
  const details=[...groups].map(([key,rows])=>`<section class="ov-issue-detail-group"><h3>${esc(label(key))}</h3>${rows.map(i=>`<div class="health-issue health-${esc(i.severity)}"><span class="health-level">${i.severity==='error'?'Feil':i.severity==='warning'?'Advarsel':'Info'}</span><div><strong>${esc(i.title)}</strong><p>${esc(i.detail)}</p></div>${action(i)}</div>`).join('')}</section>`).join('');
  host.innerHTML=summaries+`<details class="ov-issue-details"><summary><span class="ov-show-issues">Vis alle ${count} kontrollpunkter</span><span class="ov-hide-issues">Skjul detaljer</span></summary>${details}</details>`;
 }
 let healthRequest=0;
 async function refreshHealth(){
  const request=++healthRequest,root=current?.root;
  $('health-loading').hidden=false;$('health-loading').textContent='Laster prosjektstatus …';$('health-dashboard').hidden=true;$('health-issue-total').textContent='';$('health-issues').innerHTML='<p class="health-empty">Laster kontrollpunkter …</p>';
  try{
   const h=await api.health();
   if(request!==healthRequest||root!==current?.root||area!=='overview')return;
   $('health-loading').hidden=true;$('health-dashboard').hidden=false;
   const tile=(value,title,description,icon,target)=>window.wsetKpi.render({value,label:title,note:description,icon:icon==='briefcase'?'published':icon,tone:target==='properties'?'positive':'info',action:{'data-overview-area':target}});
   $('health-metrics').innerHTML=tile(`${h.metrics.pages.active} / ${h.metrics.pages.total}`,'Aktive nettsider',`${h.metrics.pages.hidden} skjulte`,'globe','website')+tile(h.metrics.properties.count??'–','Publiserte eiendommer',(h.metrics.properties.inspected?'Property Service · '+h.metrics.properties.categories.New.published+' nybygg · '+h.metrics.properties.categories.Existing.published+' brukt':'Registerstatus ikke bekreftet'),'briefcase','properties')+tile(h.metrics.languages.active,'Aktive språk',`${h.metrics.languages.total-h.metrics.languages.translated} manglende tekster`,'globe','languages')+tile(media.length,'Medier i biblioteket',`${h.metrics.media.count} importerte`,'image','media')+window.wsetKpi.render({value:'Kontrollerer …',label:'Siste publisering',note:'',icon:'ok',action:{'data-overview-area':'publishing'},publication:true,valueId:'overview-publication-date',noteId:'overview-publication-status'});
   if(api.workspaceProjects)api.workspaceProjects().then(r=>{if(request!==healthRequest||root!==current?.root||area!=='overview')return;const p=r.items?.find(p=>p.id===current.projectId||p.root===root)?.publication;const at=p?.lastPublication;const latest=p?.latest;const ok=!!at&&!(latest?.kind==='website'&&latest.outcome!=='completed');$('overview-publication-date').closest('.ov-publication').dataset.kpiTone=ok?'positive':'info';window.cbpmDesignerUi.setFormatted($('overview-publication-date'),'date',at,undefined,'Ikke bekreftet');$('overview-publication-status').textContent=latest?.kind==='website'&&latest.outcome!=='completed'?'Siste forsøk: '+({failed:'Feilet',partial:'Delvis',cancelled:'Avbrutt'}[latest.outcome]||'Ikke fullført'):at?'Bekreftet overføring · live ikke kontrollert':'Ingen bekreftet publisering';}).catch(()=>{if(request===healthRequest&&root===current?.root&&area==='overview')$('overview-publication-date').textContent='Ikke kontrollert';});else $('overview-publication-date').textContent='Ikke kontrollert';
   renderOverviewIssues(h.issues);
   $('health-areas').innerHTML=h.areas.map(a=>`<button type="button" class="health-area" data-overview-area="${esc(a.id)}"><strong>${esc(a.title)}</strong><span>${esc(a.detail)}</span><span aria-hidden="true">›</span></button>`).join('');
   $('health-languages').innerHTML=h.languages.map(l=>`<div class="health-locale"><strong>${esc(l.name||l.code)} (${esc(l.code)})</strong><span>${l.translated}/${l.total} · ${l.missing} mangler</span><div class="health-progress"><div style="width:${l.total?Math.round(l.translated/l.total*100):100}%"></div></div></div>`).join('')||'<p>Ingen aktive språk.</p>';
   $('health-publish').innerHTML=`<strong>Publiseringsstatus</strong><p>${esc(h.export.status)}</p><small>Ingen bekreftelse av live nettsted. ${h.validity.ok?'Lokal prosjektvalidering bestått.':`${h.validity.errors} lokale valideringsfeil.`}</small>`;
  }catch(error){if(request!==healthRequest)return;$('health-loading').hidden=false;$('health-loading').textContent='Kunne ikke hente prosjektstatus: '+(error.message||String(error));$('health-dashboard').hidden=true;$('health-issues').innerHTML='<p class="health-empty">Kontrollpunktene kunne ikke hentes.</p>';}
 }
 async function chooseArea(next,requestedTab=null){
  if(next==='library')next='overview';if(!areaAllowed(next)){toast('Funksjonen er ikke tildelt kontoen.',true);return;}
  if(!await commitContextField()||!await flushInline())return;
  if(!areaNames[next]||(next===area&&!requestedTab))return;
  if(!current){if(['properties','furniture'].includes(next)){await openRegister(next);return;}if(!['overview','library','templates','modules','server','analytics'].includes(next))return;++navigationEpoch;area=next;if(sitesAreas.includes(next))lastSitesArea=next;renderEmptyWorkspace();return;}
  if(current.contentOnly&&!['overview','properties','furniture','media','server','templates','modules'].includes(next))return;
  if(area==='properties'&&tab==='propertyManager'&&!(await propertyManager.canLeave()))return;
  if(area==='rentals'&&!(await window.wsetRentalEditor?.canLeave()))return;
  if(area==='furniture'&&next!=='furniture'&&!await window.wsetFurnitureWorkspace?.canLeave?.())return;
  if(next==='website'&&!requestedTab){await resume();return;}
  if(['website','languages'].includes(next)&&!await ensureEditing())return;
  if(next==='settings'&&workspaceProtected()&&!workspaceEditing()&&lockedCategories.has(settingsCategory))settingsCategory='property-feeds';
  if(next==='website'&&requestedTab==='property-settings'){if(!current.site.sitePages.some(p=>p.id==='properties'))return;storeContext();navigationEpoch++;area='website';focusMode=false;tab='pages';pageId='properties';propertyView='all';sectionId=null;selectedDesignTarget=null;templateEntries=[];inspectorPane='advanced';treeCollapsed=false;renderAll();refreshPreview(false);return;}
  storeContext();clearTimeout(scrollSaveTimer);const epoch=++navigationEpoch;area=next;if(sitesAreas.includes(next))lastSitesArea=next;focusMode=false;if(next!=='overview')healthRequest++;
  if(next!=='overview'&&!utilityAreas.includes(next))tab=requestedTab&&areaTabs[next].includes(requestedTab)?requestedTab:areaTabs[next][0];
  if(!utilityAreas.includes(next)&&next!=='overview'&&labels[tab])recordId=records()[0]?.id||null;
  if(next==='media'){try{media=await api.mediaList()}catch(error){toast(error.message,true);} }
  if(epoch!==navigationEpoch)return;
  renderAll();if(next==='website')refreshPreview(false);
 }
 function filterMedia(items,query,kind){
  const term=String(query||'').trim().toLocaleLowerCase();
  return items.filter(m=>(kind==='all'||(kind==='original'&&m.original)||(kind==='uploaded'&&!m.original)||(kind==='logo'&&m.kind==='logo'))&&(!term||[m.id,m.kind,m.src].some(v=>String(v||'').toLocaleLowerCase().includes(term))));
 }
 function filterTranslations(entries,query,filter){
  const term=String(query||'').trim().toLocaleLowerCase();
  return entries.filter(e=>e.active&&String(e.source||'').trim()&&(filter!=='missing'||!String(e.value||'').trim())&&(!term||[e.key,e.source,e.value].some(v=>String(v||'').toLocaleLowerCase().includes(term))));
 }
 function applyTranslationFilter(){
  const entries=document.querySelectorAll('.language-entry');let shown=0;
  entries.forEach(el=>{const match=(!translationSearch||el.dataset.searchText.includes(translationSearch.toLocaleLowerCase()))&&(translationFilter!=='missing'||el.dataset.missing==='true');el.hidden=!match;if(match)shown++;});
  const status=$('translation-results');if(status)status.textContent=`Viser ${shown} av ${entries.length} tekster`;
 }
 function renderSidebar(){
  document.querySelectorAll('.editor-tab').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));
  $('pages-pane').hidden=tab!=='pages';$('property-manager-pane').hidden=tab!=='propertyManager';if(tab==='propertyManager')propertyManager.renderSidebar();$('brand-pane').hidden=tab!=='brand';$('collections-pane').hidden=!labels[tab];$('media-pane').hidden=tab!=='media';$('languages-pane').hidden=tab!=='languages';
  if(tab==='pages')$('pages-list').innerHTML=renderPagesTree();
  if(labels[tab]){
   $('collection-heading').textContent=labels[tab].toUpperCase();
   $('new-record-btn').title='Legg til '+singular[tab];$('new-record-btn').setAttribute('aria-label','Legg til '+singular[tab]);
   $('collection-list').innerHTML=records().map(r=>`<button class="content-record ${recordId===r.id?'active':''}" data-record="${esc(r.id)}"><span>${esc(local(r.title||r.head||r.role)||r.name||r.id)}</span><small>${esc(r.id)} · ${r.isSample===true?'demo – kun forhåndsvisning':r.enabled===false||r.isVisible===false?'skjult':'aktiv'}</small></button>`).join('')||'<p class="empty-state">Ingen oppføringer ennå.</p>';
   if(tab==='services')$('collection-list').innerHTML+='<button type="button" class="btn btn-outline full-button" data-template-content="service">+ Legg til tjeneste fra mal</button>';
   if(tab==='team'&&!records('team').some(r=>r.isSample===true))$('collection-list').innerHTML+='<button type="button" class="btn btn-outline full-button" data-add-demo-team>+ Hent eksempelansatte fra malen</button>';
  }
  if(tab==='languages')$('languages-list').innerHTML=allLocales().map(l=>`<button class="content-record ${locale===l.code?'active':''}" data-select-language="${esc(l.code)}"><span>${esc(l.flag)} ${esc(l.name)}</span><small>/${esc(l.code)}/ · ${l.enabled===false?'Utkast':'Publisert'}</small></button>`).join('');
  if(tab==='media'){
   const filtered=filterMedia(media.filter(m=>m.kind!=='video'),mediaSearch,mediaFilter);
   $('media-list').innerHTML=filtered.map(m=>`<button class="media-tile ${mediaId===m.id?'selected':''}" data-media="${esc(m.id)}"><img src="${esc(mediaPreview(m))}" loading="lazy" alt=""><span>${esc(m.id)}</span></button>`).join('')||'<p class="empty-state media-empty">Ingen bilder samsvarer med søket.</p>';
   $('media-results').textContent=`Viser ${filtered.length} av ${media.length} bilder`;
   $('media-search').value=mediaSearch;$('media-filter').value=mediaFilter;
  }
  if(tab==='brand'){
   const b=current.site.brand;
   $('brand-form').innerHTML=input('Firmanavn','brand:update','displayName',b.displayName)+input('Kortnavn','brand:update','shortName',b.shortName)+input('Logo-tekst','brand:update','logoSubtitle',b.logoSubtitle)+input('Juridisk navn','brand:update','legalName',b.legalName)+input('Dekningsområde','brand:update','area',b.area)+input('Telefon','brand:update','phone',b.phone)+input('E-post','brand:update','email',b.email)+input('WhatsApp','brand:update','whatsapp',b.whatsapp)+`<hr class="separation"><div class="group-head"><h3>KONTAKTSKJEMA</h3></div>`+select('Skjemamodus','contact:update','mode',current.site.contactForm?.mode||'demo',[{value:'demo',label:'Demo – ingen e-post sendes'},{value:'smtp',label:'Aktivt – PHP/SMTP på webserver'}])+input('Personvernerklæring (HTTPS-adresse)','contact:update','privacyUrl',current.site.contactForm?.privacyUrl||'',{note:'Må være fylt ut før skjemaet kan aktiveres. SMTP-passord lagres på serveren, aldri i prosjektet.'});
  }
 }
 function editorLanguageSwitch(){
  if(area==='website')return '';
  return `<div class="inspector-language"><span>Rediger språk</span><div class="inspector-language-buttons" role="group" aria-label="Språk for innhold">${allLocales().map(l=>`<button type="button" class="${locale===l.code?'selected':''}" data-inspector-lang="${esc(l.code)}" aria-pressed="${locale===l.code?'true':'false'}" title="${esc(l.name)}${l.enabled===false?' – utkast':''}">${esc(l.flag||'🌐')} ${esc(l.code.toUpperCase())}</button>`).join('')}</div></div>`;
 }
 function inlineContentInspector(group){
  const chosen=selectedRecordId(group),item=record(group,chosen);
  const fromTemplate=group==='services'?'<button type="button" class="btn btn-outline full-button" data-template-content="service">+ Legg til tjeneste fra mal</button>':'';
  if(!item)return group==='team'?`<div class="team-portrait-panel"><h3>INGEN ANSATTPROFIL ER OPPRETTET</h3><p class="field-note">Ingen ansattprofil er opprettet ennå. Opprett en ansattprofil, legg inn kontaktinformasjon og språk, og velg et portrett.</p><label class="field"><span>Navn på ansatt</span><input id="new-team-name" type="text" maxlength="160" placeholder="Skriv navn på ansatt" autocomplete="off"></label><button type="button" class="btn btn-outline full-button" data-add-record="team">+ Opprett ansattprofil</button><button type="button" class="btn btn-outline full-button" data-add-demo-team>+ Hent eksempelansatte fra malen</button></div>`:fromTemplate+info(`Ingen ${singular[group]} er valgt. Opprett en ny oppføring under seksjonen til venstre.`);
  return fromTemplate+`<div class="chosen-record"><span class="eyebrow">VALGT ${esc(singular[group].toUpperCase())}</span><strong>${esc(local(item.title||item.head||item.role)||item.name||item.id)}</strong><small>${item.isSample===true?'DEMO · kun i forhåndsvisning':item.enabled===false||item.isVisible===false?'Utkast · ikke publisert':'Synlig på nettsiden'}</small></div>`+collectionInspector(group,chosen,inspectorPane);
 }
 function templateTextInspector(group){
  const groups=new Map();const values=group?records(group).flatMap(r=>Object.values(r).flatMap(v=>typeof v==='string'?[v]:v&&typeof v==='object'&&!Array.isArray(v)?Object.values(v):[])).map(v=>String(v)):[];
  const homeHero=page()?.id==='home'&&section()?.slot==='hero';
  const heroParts=homeHero?['heroTitle','heroIntro'].flatMap(k=>local(current.site.pages.home[k]).split(/<[^>]*>/).map(x=>x.trim())):[];
  for(const [i,e] of templateEntries.entries()){
   if(!e.overridden&&(heroParts.includes(e.original)||values.includes(e.original)))continue;
   const key=e.group||'Seksjonsinnhold';if(!groups.has(key))groups.set(key,[]);groups.get(key).push({e,i});
  }
  const open=templateOpenGroups.get(templateContext())||new Set(['Seksjonsinnhold']);
  return [...groups].map(([name,items])=>`<details class="template-copy-details wset-content-group" data-copy-group="${esc(name)}" ${open.has(name)?'open':''}><summary>${esc(name)}</summary>${items.map(({e,i})=>`<div class="field"><label>${esc(e.label||'Tekst')}</label><textarea data-template-index="${i}" rows="${String(e.value).length>90?3:1}" maxlength="10000">${esc(e.overridden?e.value:decode(e.value))}</textarea></div>`).join('')}</details>`).join('');
 }
 const designRoles=[['heading','Overskrifter'],['body','Brødtekst'],['accent','Fremhevet tekst'],['button','Knapper']];
 const designFonts=[['system','System'],['arial','Arial'],['georgia','Georgia'],['verdana','Verdana'],['times','Times New Roman'],['tahoma','Tahoma']];
 function designTarget(){return selectedDesignTarget&&current&&selectedDesignTarget.root===current.root&&selectedDesignTarget.pageId===pageId&&selectedDesignTarget.sectionId===sectionId&&selectedDesignTarget.locale===locale?selectedDesignTarget:null;}
 function contextualTarget(){const t=designTarget();return area==='website'&&tab==='pages'&&inspectorPane==='content'&&t?.contextual?t:null;}
 function contextTranslationKey(t){const id=t.id.split(':');if(id[0]==='section')return `content.sections.${pageId}.${sectionId}.${id[1]}`;if(id[0]==='hero')return `content.pageContent.home.${id[1]}`;if(id[0]==='record'&&id[3]!=='name')return `content.${id[1]}.${id[2]}.${id.slice(3).join('.')}`;return null;}
 function contextualPanel(t){
  const d=current.site.wsetDesign?.sections?.[pageId]?.[sectionId]?.elements?.[locale]?.[t.id]||{},c=t.computed||{};
  const attrs='data-design-scope="element" data-design-role="heading"';
  const val=k=>d[k]??c[k]??'';
  const field=(name,html)=>`<div class="field"><label>${esc(name)}</label>${html}</div>`;
  const displayValue=k=>{const value=val(k);return k==='size'&&value!==''&&Number.isFinite(Number(value))?String(Math.round(Number(value)*10)/10):value;};
  const opt=(v,l,selected)=>`<option value="${esc(v)}" ${selected?'selected':''}>${esc(l)}</option>`;
  const font=c.fontFamily||'';const match=designFonts.find(([v,l])=>v==='system'?/^system-ui/i.test(font):font.split(',')[0].trim().replace(/^["']|["']$/g,'').toLowerCase()===l.toLowerCase());
  const f=d.font||match?.[0]||'';
  const styleSelect=(k,label,opts,value)=>field(label,`<select ${attrs} data-design-property="${k}" aria-label="${esc(label)}">${opts.map(([v,l])=>opt(v,l,String(v)===String(value))).join('')}</select>`);
  const num=(k,label,min,max,step=1)=>field(label,`<div class="wset-context-number"><input ${attrs} data-design-property="${k}" type="number" min="${min}" max="${max}" step="${step}" value="${esc(displayValue(k))}" aria-label="${esc(label)}" placeholder="Standard">${k==='size'||k==='radius'?'<span class="wset-context-unit" aria-hidden="true">px</span>':''}</div>`);
  const color=(k,label)=>field(label,`<div class="wset-context-color"><span class="wset-color-picker"><input ${attrs} data-design-property="${k}" type="color" value="${/^#[0-9a-f]{6}$/i.test(val(k))?esc(val(k)):'#000000'}" aria-label="${esc(label)}"><span class="wset-color-chevron" aria-hidden="true"></span></span><input ${attrs} data-design-property="${k}" type="text" value="${esc(val(k))}" maxlength="7" placeholder="Arv / standard" aria-label="${esc(label)} (HEX)"></div>`);
  const toggle=(k,on,off,label,glyph,active)=>`<button type="button" ${attrs} data-context-toggle="${k}" data-design-value="${active?off:on}" aria-label="${esc(label)}" title="${esc(label)}" aria-pressed="${active}">${glyph}</button>`;
  let controls='',reset='';
  if(t.styleable){controls=`<div class="wset-context-format"><div class="wset-context-pair">${styleSelect('font','Skrifttype',[['',font?font.split(',')[0]+' (mal)':'Arv / standard'],...designFonts],f)}${num('size','Størrelse',10,96,.1)}</div>
   <div class="wset-context-toolbar" role="group" aria-label="Formatering">${toggle('weight','700','400','Fet','<b>B</b>',Number(val('weight'))>=600)}${toggle('italic','italic','normal','Kursiv','<i>I</i>',val('italic')==='italic')}${toggle('decoration','underline','none','Understreking','<u>U</u>',val('decoration')==='underline')}<span class="wset-context-separator"></span>${[['left','Venstre','≡'],['center','Midtstilt','≡'],['right','Høyre','≡']].map(([v,l,g])=>`<button type="button" ${attrs} data-context-toggle="align" data-design-value="${v}" aria-label="${l}" title="${l}" aria-pressed="${val('align')===v||val('align')===(v==='left'?'start':v==='right'?'end':'')}" class="wset-align-${v}"><span></span><span></span><span></span></button>`).join('')}</div>${color('color','Tekstfarge')}`;
   if(t.button)controls+=`${color('background','Bakgrunnsfarge')}${num('radius','Avrunding (px)',0,40)}`;
   controls+=`<details class="wset-context-extra" ${contextExtraOpen.has(contextExtraKey(t))?'open':''}><summary>Avansert formatering</summary>${styleSelect('weight','Skriftvekt',[['','Arv / standard'],['400','Normal'],['500','Medium'],['600','Halvfet'],['700','Fet'],['800','Ekstra fet']],val('weight'))}${num('lineHeight','Linjehøyde',1,2.5,.1)}</details></div>`;
   reset=`<button type="button" class="wset-context-reset" ${attrs} data-design-reset><svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8a6 6 0 1 1 0 4M4 3v5h5"/></svg>Tilbakestill formatering</button>`;
  }else controls='<p class="wset-design-context">Formatering styres av malen eller seksjonen.</p>';
  const link=t.button&&t.id==='section:buttonText'&&['cta','text','imageText'].includes(section()?.type)?select('Knappen åpner side','section:update','target',section().target||'contact',current.site.sitePages.map(x=>({value:x.id,label:local(x.title)}))):'';
  return `<div class="wset-context-editor">${controls}<div class="field wset-context-text-field"><label>${esc(t.label||'Tekst')}</label><textarea data-context-text ${typeof t.expected!=='string'?'disabled':''} aria-label="Rediger tekst" maxlength="10000" rows="${t.text.length>90?4:2}">${esc(t.text)}</textarea></div>${contextTranslationKey(t)?`<div class="field"><label>Oversett til</label><select id="context-translate-target">${current.site.languages.filter(l=>l.enabled!==false&&l.code!==locale).map(l=>`<option value="${esc(l.code)}">${esc(l.name)}</option>`).join('')}</select><button type="button" class="btn btn-outline" data-context-translate>Oversett tekstfelt</button></div>`:''}${link}${reset}<div class="wset-context-footer"><button type="button" class="wset-context-back" data-context-back>‹ Hele seksjonen</button></div></div>`;
 }
 function designPanel(global=false){
  const target=global?null:designTarget();const role=global?globalDesignRole:designRole;
  const scope=global?'global':role==='element'&&target?'element':'section';const actualRole=role==='element'?'heading':role;
  const d=current.site.wsetDesign||{},sec=d.sections?.[pageId]?.[sectionId];
  const style=(scope==='global'?d.global?.[actualRole]:scope==='element'?sec?.elements?.[locale]?.[target.id]:sec?.roles?.[actualRole])||{};
  const attrs=`data-design-scope="${scope}" data-design-role="${actualRole}"`;
  const field=(key,label,control)=>`<div class="field wset-design-field"><label>${esc(label)}</label>${control}</div>`;
  const options=(list,value)=>list.map(([v,label])=>`<option value="${esc(v)}" ${String(value??'')===String(v)?'selected':''}>${esc(label)}</option>`).join('');
  const sel=(key,label,list)=>field(key,label,`<select ${attrs} data-design-property="${key}" aria-label="${esc(label)}">${options([['','Arv / standard'],...list],style[key])}</select>`);
  const number=(key,label,min,max,step=1)=>field(key,label,`<input ${attrs} data-design-property="${key}" aria-label="${esc(label)}" type="number" min="${min}" max="${max}" step="${step}" value="${esc(style[key]??'')}" placeholder="Arv / standard">`);
  const color=(key,label)=>field(key,label,`<div class="wset-design-color"><input ${attrs} data-design-property="${key}" type="color" value="${/^#[0-9a-f]{6}$/i.test(style[key]||'')?esc(style[key]):'#103c45'}" title="Velg farge" aria-label="${esc(label)}"><input ${attrs} data-design-property="${key}" type="text" maxlength="7" value="${esc(style[key]||'')}" placeholder="Arv / standard" aria-label="${esc(label)} (HEX)"></div>`);
  let out=`<div class="wset-design-controls"><div class="field"><label>Teksttype</label><select data-design-choose="${global?'global':'section'}" aria-label="Teksttype">${options([...designRoles,...(target?[['element','Valgt tekstelement']]:[])],scope==='element'?'element':actualRole)}</select></div>`;
  if(scope==='element')out+=`<p class="wset-design-context">${esc(target.text.slice(0,100))} · ${esc(locale.toUpperCase())}</p>`;
  else out+=`<p class="wset-design-context">${global?'Alle statiske innholdssider':'Valgt seksjon'} · Alle språk</p>`;
  out+=sel('font','Skrifttype',designFonts)+`<div class="wset-design-pair">${number('size','Størrelse (px)',10,96)}${number('lineHeight','Linjehøyde',1,2.5,.1)}</div>`;
  out+=color('color','Tekstfarge')+`<div class="wset-design-pair">${sel('weight','Skriftvekt',[['400','Normal'],['500','Medium'],['600','Halvfet'],['700','Fet'],['800','Ekstra fet']])}${sel('italic','Skriftstil',[['normal','Normal'],['italic','Kursiv']])}</div>`;
  out+=sel('align','Tekstjustering',[['left','Venstre'],['center','Midtstilt'],['right','Høyre']]);
  if(scope!=='element'&&actualRole==='button')out+=color('background','Bakgrunnsfarge')+number('radius','Avrunding (px)',0,40);
  out+=`<button type="button" class="btn btn-outline full-button" ${attrs} data-design-reset>Tilbakestill til standard</button></div>`;
  return out;
 }
 function designCommand(node,reset=false){const scope=node.dataset.designScope;const property=reset?'reset':node.dataset.contextToggle||node.dataset.designProperty;let value=reset?null:String(node.dataset.designValue??node.value).trim();if(value==='')value=null;else if(['size','radius','lineHeight'].includes(property))value=Number(value);
  const t=designTarget();return {action:'design:update',scope,role:node.dataset.designRole,property,value,...(scope==='global'?{}:{pageId,sectionId,locale,targetId:t?.id})};}
 function sectionPresentationPanel(p,s){
  if(p.id!=='home'||!current.rendererHints?.capabilities?.includes('home.section-presentation'))return '';
  const tones={olive:'Olivengrønn',forest:'Mørkegrønn',gold:'Gull',white:'Hvit',cream:'Krem',sand:'Sand',sage:'Lys olivengrønn'};
  const options=keys=>keys.map(value=>({value,label:tones[value]}));
  if(s.type==='divider')return select('Høyde','section:update','dividerHeight',s.dividerHeight||'40',['24','40','56','80','104'].map(value=>({value,label:value+' px'})))+
   select('Bakgrunnsfarge','section:update','dividerTone',s.dividerTone||'olive',options(['olive','forest','gold','cream','sand','sage']))+
   check('Vis dekorasjon','section:update','dividerDecoration',s.dividerDecoration!==false);
  if(s.type==='hero'||(s.type==='template'&&s.slot==='hero'))return '';
  const colors=s.type==='services'||(s.type==='template'&&s.slot==='services')?['olive','forest']:['white','cream','sand','sage'];
  return select('Seksjonsbakgrunn','section:update','sectionBackground',s.sectionBackground||'',[{value:'',label:'Malens standard'},...options(colors)]);
 }
 function pageInspector(){
  const p=page(),s=section();if(!p)return info('Ingen side valgt.');
  let out='';
  if(!s){
   if(p.id==='properties'&&propertyView!=='all'){
    if(inspectorPane==='content')return propertyCategoryFields('content');
    if(inspectorPane==='publish')return propertyCategoryFields('settings');
    return '';
   }
   if(inspectorPane==='content'){
    out+=editorLanguageSwitch();
    out+=`<div class="group-head"><h3>SIDEINFORMASJON</h3><span class="pill">/${esc(p.slug)}/</span></div>`;
    out+=input('Sidetittel','page:update','title',p.title?.[locale]||'',{localized:true,max:140});
    if(!['home','properties'].includes(p.id))out+=input('Nettadresse (slug)','page:update','slug',p.slug,{max:100,note:'Påvirker lenkene til siden på alle språk.'});
    if(p.id==='properties')out+=propertyCategoryFields('content');
    
    if(p.id!=='properties')out+='<div class="group-head"><h3>LEGG TIL SEKSJON</h3></div><div class="add-section"><select id="section-type" aria-label="Seksjonstype">'+['hero','text','imageText','gallery','cta','services','projects','reviews','team',...(p.id==='home'&&current.rendererHints?.capabilities?.includes('home.section-presentation')?['divider']:[])].map(t=>`<option value="${t}">${types[t]}</option>`).join('')+'</select><button type="button" data-add-section>+ Legg til</button></div><button type="button" class="btn btn-outline full-button" data-template-content="section">+ Legg til seksjon fra mal</button>';
   }else if(inspectorPane==='publish'){
    out+=check('Vis side på nettsiden','page:update','enabled',p.enabled!==false,{disabled:p.id==='home'});
    out+=check('Vis i hovedmeny','page:update','showInNavigation',p.showInNavigation!==false);
    if(p.id==='properties')out+=propertyCategoryFields('settings');
    else out+=info(p.enabled!==false?'Denne siden er med i publiseringen. Skjuler du siden, forsvinner også lenken ved neste eksport.':'Denne siden er et utkast og blir ikke eksportert.');
   }else if(inspectorPane==='advanced'){
    out+=input('SEO-tittel · '+locale.toUpperCase(),'page:update','seoTitle',p.seoTitle?.[locale]||'',{localized:true,max:140});
    out+=input('SEO-beskrivelse · '+locale.toUpperCase(),'page:update','seoDescription',p.seoDescription?.[locale]||'',{localized:true,textarea:true,max:300});
    out+='<div class="group-head"><h3>SIDEHANDLINGER</h3></div>';
    out+=`<div class="arrow-group"><button class="btn btn-outline" data-move-page="-1">↑ Flytt side</button><button class="btn btn-outline" data-move-page="1">↓ Flytt side</button></div>`;
    if(!['home','properties'].includes(p.id))out+='<hr class="separation"><button class="danger-button" data-delete-page>Fjern side og alle seksjoner</button>';
   }else out+=info('Velg en seksjon i sidetreet for å redigere bildene som hører til den.');
   return out;
  }
  const group=sectionCollection(p,s);
  if(contextualTarget())return contextualPanel(contextualTarget());
  if(inspectorPane==='appearance')return sectionPresentationPanel(p,s)+(s.type==='divider'?'':designPanel());
  if(s.type==='divider'&&inspectorPane==='content')return sectionPresentationPanel(p,s);
  if(inspectorPane==='content'){
   out+=editorLanguageSwitch();
   if(group)out+=inlineContentInspector(group);
   if(s.type==='template'&&p.id==='home'&&s.slot==='team'&&(current.rendererHints?.imageSlots?.team?.home??(!current.rendererHints?'about-team':null))){
    out+=`<div class="team-media-shortcut"><strong>Illustrasjonsbilde for personell på forsiden</strong><p>Dette er det store bildet i Team-seksjonen på forsiden. Det er ikke et portrett knyttet til en ansatt.</p>${mediaChoice('Bilde i personellseksjonen',{kind:'section',pageId:p.id,id:s.id},'image',s.image||current.site.brand.images?.[current.rendererHints?.imageSlots?.team?.home||'about-team']||`/assets/${current.rendererHints?.imageSlots?.team?.home||'about-team'}.webp`,'hero',{uploadLabel:'Bytt / last opp bilde for personellseksjonen'})}</div>`;
   }
   if(s.type==='template'&&p.id==='home'&&s.slot==='hero'){
    out+=input(`Hovedoverskrift · ${locale.toUpperCase()}`,'content:update','heroTitle',current.site.pages.home.heroTitle?.[locale]||'',{localized:true,textarea:true,note:'Linjeskift og utheving med br/em er støttet.'});
    out+=input(`Ingress · ${locale.toUpperCase()}`,'content:update','heroIntro',current.site.pages.home.heroIntro?.[locale]||'',{localized:true,textarea:true});
   }
   if(s.type!=='template'&&['hero','text','imageText','gallery','cta'].includes(s.type)){
    out+=input('Overtittel','section:update','kicker',s.kicker?.[locale]||'',{localized:true});
    out+=input(`Overskrift · ${locale.toUpperCase()}`,'section:update','title',s.title?.[locale]||'',{localized:true,textarea:true});
    out+=input(`Tekst · ${locale.toUpperCase()}`,'section:update','text',s.text?.[locale]||'',{localized:true,textarea:true});
   }
   if(['cta','text','imageText'].includes(s.type))out+=input('Knappetekst','section:update','buttonText',s.buttonText?.[locale]||'',{localized:true})+select('Knappen åpner side','section:update','target',s.target||'contact',current.site.sitePages.map(x=>({value:x.id,label:local(x.title)})));
   if(s.type==='gallery')out+=(s.images||[]).map((img,i)=>`<div class="gallery-copy"><strong>Bilde ${i+1}</strong>${input('Alternativtekst','gallery:update','alt',img.alt?.[locale]||'',{localized:true,extra:`data-image-index="${i}"`})}${input('Bildetekst','gallery:update','caption',img.caption?.[locale]||'',{localized:true,extra:`data-image-index="${i}"`})}</div>`).join('')||info('Galleriet er tomt. Legg til bilder under Bilder.');
   if(s.type==='template')out+=templateTextInspector(group);
  }else if(inspectorPane==='images'){
   if(group)out+=inlineContentInspector(group);
   if(s.type==='template'){
    const templateImageSlots=current.rendererHints?.imageSlots??{hero:{home:'hero',about:'hero-square',contact:'hero-square',rental:'med-courtyard',projects:'hero-terrace',services:'med-holiday',reviews:'med-holiday'},team:{home:'about-team'},intro:{about:'med-courtyard'},why:{home:'hero-square'},overview:{rental:'hero-square'}};
    const slot=templateImageSlots[s.slot]?.[s.source];
    if(slot)out+=mediaChoice(s.slot==='team'?'Illustrasjonsbilde i personellseksjonen på forsiden (ikke ansattportrett)':'Bilde i seksjonen',{kind:'section',pageId:p.id,id:s.id},'image',s.image||(s.slot==='hero'&&s.source!=='home'&&current.site.pages?.[s.source]?.heroImageUrl)||current.site.brand.images?.[slot]||`/assets/${slot}.webp`,'hero');
   }
   if(['hero','imageText'].includes(s.type))out+=mediaChoice('Seksjonsbilde',{kind:'section',pageId:p.id,id:s.id},'image',s.image||(s.type==='hero'?'/assets/hero.webp':'/assets/hero-square.webp'),s.type==='hero'?'hero':'card');
   if(p.id==='home'&&s.type==='template'&&s.source==='home'&&s.slot==='hero'&&(current.rendererHints?.capabilities?.includes('hero.slideshow')??['slideshow','dynamic'].includes(current.rendererHints?.homepageMode))){
    out+=`<hr class="separation"><div class="group-head"><h3>BILDEVISNING</h3></div>`+select('Visning','section:update','nordicHeroMode',s.nordicHeroMode||(current.rendererHints?.homepageMode==='classic'?'static':'slideshow'),[{value:'static',label:'Statisk bilde'},{value:'slideshow',label:'Bildeslideshow'},...((current.rendererHints?.capabilities?.includes('hero.video')??current.rendererHints?.homepageMode==='dynamic')?[{value:'video',label:'Bakgrunnsvideo'}]:[])])+select('Intervall','section:update','nordicInterval',s.nordicInterval||'6',['4','6','8','10'].map(value=>({value,label:value+' sekunder'})))+((current.rendererHints?.capabilities?.includes('home.property-search'))?select('Eiendomssøk','section:update','nordicSearch',s.nordicSearch||'on',[{value:'on',label:'Vis'},{value:'off',label:'Skjul'}]):'');
    for(const [field,src] of [['nordicSlide2','/assets/hero-terrace.webp'],['nordicSlide3','/assets/hero-square.webp']])out+=mediaChoice('Bilde '+field.slice(-1),{kind:'section',pageId:p.id,id:s.id},field,s[field]||src,'hero');
   }
   if(p.id==='home'&&s.type==='template'&&s.source==='home'&&s.slot==='hero'&&(current.rendererHints?.capabilities?.includes('hero.video')??current.rendererHints?.homepageMode==='dynamic')){
    const choices=[{value:'on',label:'På'},{value:'off',label:'Av'}];
    const mediaModes=[{value:'',label:'Malens standard'}];
    const rateOptions=Array.from({length:36},(_,i)=>{const value=String((25+i*5)/100);return {value,label:value.replace('.',',')+'×'};});
    out+='<hr class="separation"><div class="group-head"><h3>MEDIEINNSTILLINGER</h3></div>';
    if(s.nordicHeroMode==='video')out+=select('Avspillingshastighet','section:update','mediaPlaybackRate',s.mediaPlaybackRate||'1',rateOptions);
    out+=select('Tilpasning','section:update','mediaFit',s.mediaFit||'',[{value:'',label:'Malens standard'},{value:'cover',label:'Fyll området'},{value:'contain',label:'Vis hele mediet'}]);
    out+=select('Fokuspunkt','section:update','mediaFocus',s.mediaFocus||'',mediaModes.concat([['top-left','Øverst venstre'],['top','Øverst'],['top-right','Øverst høyre'],['left','Venstre'],['center','Sentrert'],['right','Høyre'],['bottom-left','Nederst venstre'],['bottom','Nederst'],['bottom-right','Nederst høyre']].map(([value,label])=>({value,label}))));
    out+=select('Ekstra mørklegging','section:update','mediaOverlay',s.mediaOverlay??'',mediaModes.concat(Array.from({length:17},(_,i)=>({value:String(i*5),label:i*5+' %'}))));
    out+='<hr class="separation"><div class="group-head"><h3>VIDEO OG BEVEGELSE</h3></div>'+mediaChoice('Bakgrunnsvideo',{kind:'section',pageId:p.id,id:s.id},'dynamicVideo',s.dynamicVideo||'','video',{allowEmpty:true})+select('Bevegelse','section:update','dynamicMotion',s.dynamicMotion||'on',choices);
    if(current.rendererHints?.capabilities?.includes('home.featured-properties'))out+=select(current.rendererHints.capabilities.includes('home.property-map')?'Kart og boligliste':'Eiendomskarusell','section:update','dynamicFeatured',s.dynamicFeatured||'on',choices)+input('Utvalgte referanser (kommadelt; tom = nyeste)','section:update','dynamicReferences',s.dynamicReferences||'');
    if(current.rendererHints?.capabilities?.includes('home.property-areas'))out+=select('Boligområder','section:update','dynamicAreas',s.dynamicAreas||'on',choices);
   }
   if(s.type==='gallery'){
    out+=`<div class="group-head"><h3>GALLERIBILDER</h3><span class="pill">${s.images?.length||0}</span></div>`;
    out+=(s.images||[]).map((img,i)=>`<div class="image-in-record"><img src="${esc(current.previewBase+img.src)}" alt=""><span>Bilde ${i+1}</span><button class="btn btn-outline" data-replace-ref="${esc(`section:${p.id}:${s.id}:gallery:${i}`)}" data-current-image="${esc(img.src)}">Bytt</button><button type="button" data-remove-gallery="${i}" class="danger-button">Fjern</button></div>`).join('');
    out+='<button class="btn btn-outline full-button" data-add-gallery>+ Legg til i galleri</button>';
   }
   if(!out)out+=info('Ingen egne bilder i denne seksjonen. Velg et tjenestekort eller en oppføring for å redigere tilhørende bilder.');
  }else if(inspectorPane==='publish'){
   out+=check('Vis hele seksjonen','section:update','enabled',s.enabled!==false);
   if(group)out+=inlineContentInspector(group);
   if(s.type!=='divider')out+=info(s.enabled===false?'Seksjonen er skjult. Publiserte enkeltoppføringer vises heller ikke før seksjonen aktiveres.':'Seksjonen er aktiv. Du kan skjule individuelle kort uten å skjule hele seksjonen.');
  }else{
   out+='<div class="group-head"><h3>SEKSJONSHANDLINGER</h3></div>';
   out+=`<div class="arrow-group"><button class="btn btn-outline" data-move-section="${esc(s.id)}" data-direction="-1">↑ Opp</button><button class="btn btn-outline" data-move-section="${esc(s.id)}" data-direction="1">↓ Ned</button></div>`;
   if(s.type!=='template')out+=`<button class="btn btn-outline full-button" data-duplicate-section="${esc(s.id)}">Dupliser seksjon som utkast</button>`;
   if(group)out+=inlineContentInspector(group);
   out+=`<hr class="separation"><button class="danger-button" data-delete-section="${esc(s.id)}">Fjern hele seksjonen</button>`;
  }
  return out;
 }
 // Universal icon picker consumes validated declarative geometry from the active template.
 function iconChoice(record,group,field,fallback){
  const choices=current.rendererHints?.iconCatalog?.icons;if(!choices?.length)return fallback;
  const lang=window.cbpmDesignerUi?.getLanguage?.()||'no';
  const shape=({tag,...attrs})=>'<'+tag+' '+Object.entries(attrs).map(([k,v])=>k+'="'+esc(v)+'"').join(' ')+'/>';
  const found=choices.find(i=>i.id===record[field]);
  return '<div class="field wset-icon-field"><label>Ikon</label>'+(found?'':'<p class="sw-note">Velg et ikon fra den aktive malen.</p>')+
   '<div class="wset-icon-grid" role="group" aria-label="Velg ikon">'+choices.map(i=>{
    const label=i.labels[lang]||i.labels.no;
    return `<button type="button" class="btn btn-outline wset-icon-option" data-wset-icon-choice="${esc(i.id)}" data-icon-group="${esc(group)}" data-icon-record="${esc(record.id)}" data-icon-field="${esc(field)}" aria-pressed="${i.id===record[field]}" aria-label="${esc(label)}" title="${esc(label)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${i.shapes.map(shape).join('')}</svg><span data-wset-ui-value>${esc(label)}</span></button>`;
   }).join('')+'</div></div>';
 }
 function serviceItemFields(record){
  const items=Array.isArray(record.items)?record.items:[];
  return '<div class="field wset-service-items"><label>Tjenestepunkter</label>'+items.map((row,i)=>{
   // Show actual selected-language value, not fallback text that could overwrite
   // a missing translation merely by visiting the field.
   const value=typeof row==='string'?(locale===current.site.defaultLanguage?row:''):(row?.[locale]??'');
   const extra=`data-service-item-index="${i}" data-service-item-record="${esc(record.id)}" data-service-item-locale="${esc(locale)}"`;
   return `<div class="wset-service-item-row"><textarea rows="2" maxlength="600" aria-label="Tjenestepunkt" ${extra}>${esc(value)}</textarea><button type="button" class="btn btn-outline wset-service-item-delete" data-service-item-delete="${i}" data-service-item-record="${esc(record.id)}" aria-label="Slett tjenestepunkt" title="Slett tjenestepunkt"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/></svg></button></div>`;
  }).join('')+`<button type="button" class="btn btn-outline full-button" data-service-item-add data-service-item-record="${esc(record.id)}"${items.length>=12?' disabled':''}>+ Legg til tjenestepunkt</button><small class="field-note">Teksten gjelder valgt språk. Sletting fjerner punktet på alle språk.</small></div>`;
 }
 function collectionInspector(group=tab,id=selectedRecordId(group),pane=inspectorPane){
  const fromTemplate=tab!=='pages'&&group==='services'?'<button type="button" class="btn btn-outline full-button" data-template-content="service">+ Legg til tjeneste fra mal</button>':'';
  const r=record(group,id);if(!r)return fromTemplate+info(`Velg eller opprett en oppføring under ${labels[group]}.`);
  const cmd='collection:update',extra=`data-collection="${group}" data-record-id="${esc(r.id)}"`;
  let out=fromTemplate;
  const text=(caption,key,opts={})=>input(caption,cmd,key,opts.plain?r[key]??'':key==='items'?(r.items||[]).map(x=>local(x)).join('\n'):localizedValue(r,key),{localized:!opts.plain,textarea:opts.textarea!==false,note:opts.note||'',extra});
  if(pane==='content'){
   if(tab!=='pages')out+=editorLanguageSwitch();
   if(group==='categories')out+=text('Kategorinavn','title');
   if(group==='services')out+=text('Tjenestenavn','title')+text('Beskrivelse','desc')+serviceItemFields(r)+select('Tjenestekategori',cmd,'type',r.type,current.site.categories.map(c=>({value:c.id,label:local(c.title)})),extra)+iconChoice(r,group,'icon',text('Ikon (navn)','icon',{plain:true,textarea:false}));
   if(group==='projects')out+=text('Prosjektnavn','title')+text('Sted / kategori','place')+text('Beskrivelse','desc')+select('Kategori',cmd,'type',r.type,current.site.categories.map(c=>({value:c.id,label:local(c.title)})),extra);
   if(group==='team'){
    out+=text('Navn','name',{plain:true,textarea:false})+text('Rolle','role')+text('Beskrivelse','description');
    out+=text('Språk (ISO-koder, f.eks. no,es,en)','spokenLanguages',{plain:true,textarea:false,note:'Små flagg vises automatisk på kortet og i detaljvisningen.'});
    out+=text('Telefon (internasjonalt format)','phone',{plain:true,textarea:false})+text('E-post','email',{plain:true,textarea:false})+text('WhatsApp (internasjonalt nummer)','whatsapp',{plain:true,textarea:false});
    out+=`<div class="team-media-shortcut"><strong>Portrettbilde for ${esc(r.name||'den ansatte')}</strong><p>Velg eller last opp et bilde direkte her. Dette er portrettet som vises på ansattkortet på Om oss-siden, ikke illustrasjonen på forsiden.</p>${mediaChoice('Ansattportrett',{kind:'team',id:r.id},'portrait',r.portrait||'','portrait',{allowEmpty:true,uploadLabel:'Bytt / last opp ansattportrett',cssClass:'team-portrait-choice'})}${r.portrait?'<button type="button" class="danger-button full-button" data-remove-team-portrait>Fjern portrett</button>':''}</div>`;
   }
   if(group==='reviews')out+=text('Overskrift','head')+text('Kundeuttalelse','body')+text('Avsender / kategori','by')+text('Kilde','source',{plain:true,textarea:false});
  }else if(pane==='images'){
   if(group==='services')out+=mediaChoice('Bilde på tjenestekort',{kind:'service',id:r.id},'img',current.site.brand.images?.[r.img]||`/assets/${r.img}.webp`,'card');
   if(group==='projects'){
    out+=mediaChoice('Prosjektbilde',{kind:'project',id:r.id},'img',current.site.brand.images?.[r.img]||`/assets/${r.img}.webp`,'card');
    out+=mediaChoice('Før-bilde',{kind:'project',id:r.id},'beforeUrl',r.beforeUrl||'','gallery');
    out+=mediaChoice('Etter-bilde',{kind:'project',id:r.id},'afterUrl',r.afterUrl||'','gallery');
    out+=`<div class="group-head"><h3>PROSJEKTGALLERI</h3><span class="pill">${r.gallery?.length||0}</span></div>`;
    out+=(r.gallery||[]).map((src,i)=>`<div class="image-in-record"><img src="${esc(current.previewBase+(typeof src==='string'?src:src.url))}" alt=""><button class="btn btn-outline" data-replace-ref="${esc(`projects:${r.id}:gallery:${i}`)}" data-current-image="${esc(typeof src==='string'?src:src.url)}">Bytt</button><button type="button" class="danger-button" data-remove-project-gallery="${i}">Fjern</button></div>`).join('');
    out+='<button class="btn btn-outline full-button" data-add-project-gallery>+ Legg til i galleri</button>';
   }
   if(group==='team'){
    out+=`<div class="team-portrait-panel"><h3>ANSATTPORTRETT</h3><p class="field-note">Dette portrettet tilhører kun ${esc(r.name||'den ansatte')}, ikke hele teamseksjonen.</p>`;
    out+=mediaChoice('Portrett for '+(r.name||'ansatt'),{kind:'team',id:r.id},'portrait',r.portrait||'','portrait',{allowEmpty:true,uploadLabel:'Last opp portrett for denne ansatte',cssClass:'team-portrait-choice'});
    out+=r.portrait?'<button type="button" class="danger-button full-button" data-remove-team-portrait>Fjern portrett</button>':'';
    out+='</div>';
   }
   if(!out)out+=info('Denne oppføringen har ingen egne bildefelt.');
  }else if(pane==='publish'){
   if(['services','projects','team','reviews'].includes(group))out+=check('Vis denne oppføringen på nettsiden','collection:publish','visible',r.enabled!==false&&r.isVisible!==false&&(group!=='team'||r.published!==false),{extra});
   else out+=check('Aktiv kategori','collection:update','enabled',r.enabled!==false,{extra});
   if(Object.hasOwn(r,'isSample'))out+=check(group==='team'?'Eksempelprofil (vises kun i forhåndsvisning)':'Merket som eksempelinnhold','collection:update','isSample',r.isSample!==false,{extra});
   if(group==='team'&&r.isSample===true)out+=info('DEMO: Denne profilen vises bare i WSET-forhåndsvisningen, ikke på det publiserte nettstedet. Fjern markeringen «Eksempelprofil» først når opplysningene er erstattet med en ekte ansatt.');
   if(group==='services'&&current.rendererHints?.serviceVisibility?.version===1){
    const defaults=current.rendererHints.serviceVisibility.homeDefaultHidden;
    out+=check('Vis på forsiden',cmd,'showOnHome',r.showOnHome??!defaults.includes(r.id),{extra});
    out+=check('Vis under Tjenester',cmd,'showOnServices',r.showOnServices!==false,{extra});
    out+=info('Velg hvor tjenesten vises. Hovedbryteren må være aktiv.');
   }
   if(group==='projects')out+=check('Fremhev på forsiden',cmd,'featuredOnHome',r.featuredOnHome!==false,{extra});
   if(group==='reviews'){
    out+=check('Bekreftet samtykke fra kunde',cmd,'permissionConfirmed',r.permissionConfirmed===true,{extra});
    out+=info('Ekte kundeomtaler kan bare publiseres når samtykke er bekreftet. Eksempelomtaler merkes som demo.');
   }
   if(group==='team'&&(r.enabled===false||r.isVisible===false))out+=info('Ansattprofilen er skjult. Aktiver den her for å vise portrett og profil på nettsiden.');
  }else{
   out+=`<div class="group-head"><h3>OPPFØRING</h3><span class="pill">${esc(r.id)}</span></div>`;
   out+=`<div class="arrow-group"><button class="btn btn-outline" data-move-record="-1">↑ Opp</button><button class="btn btn-outline" data-move-record="1">↓ Ned</button></div>`;
   out+=`<button class="btn btn-outline full-button" data-duplicate-record>Dupliser som utkast</button>`;
   out+=`<hr class="separation"><button class="danger-button" data-delete-record>Fjern ${esc(singular[group])}</button>`;
  }
  return out;
 }
 const standardMediaCategories=[['background','Bakgrunnsbilder'],['website','Nettsidebilder'],['services','Tjenester'],['projects','Prosjekter'],['team','Ansatte'],['reviews','Kundeomtaler'],['graphics','Logo og grafikk'],['video','Video']];
 function mediaCategories(){
  const lang=current.site?.defaultLanguage||'no';
  const entityGroups=(current.site?.furnitureCatalog?.packages||[]).map(p=>[`furniture:${p.id}`,'Møbelpakke / '+(typeof (p.title||p.name)==='string'?(p.title||p.name):(p.title||p.name)?.[lang]||(p.title||p.name)?.no||(p.title||p.name)?.en||p.slug||p.id)]);
  return [...standardMediaCategories,...entityGroups,...(current.site.media?.workspace?.categories||[]).map(c=>[c.id,c.name])];
 }
 function mediaCategoryName(id){return mediaCategories().find(c=>c[0]===id)?.[1]||id;}
 function inMediaCategory(m,id){return id==='all'||(id==='uncategorized'?!(m.categories||[]).length:(m.categories||[]).includes(id)||(id.startsWith('furniture:')&&(m.entities||[]).some(e=>id===`furniture:${e.id}`)));}
 function mediaFilename(m){return m.originalName||m.id;}
 function mediaPreview(m){return current.previewBase+m.src;}
 function mediaSize(n){return !Number.isFinite(n)?'–':n>=1048576?(n/1048576).toFixed(1).replace('.',',')+' MB':Math.ceil(n/1024)+' KB';}
 function renderMediaWorkspace(){
  const host=$('media-workspace'),cats=mediaCategories(),selected=asset();if(!['all','uncategorized',...cats.map(c=>c[0])].includes(mediaCategory))mediaCategory='all';
  const term=mediaSearch.trim().toLocaleLowerCase();const filtered=media.filter(m=>inMediaCategory(m,mediaCategory)&&(mediaUsageFilter==='all'||(mediaUsageFilter==='used'?m.used:!m.used))&&(!term||[m.id,mediaFilename(m),...(m.categories||[]).map(mediaCategoryName)].some(v=>String(v).toLocaleLowerCase().includes(term))));
  filtered.sort((a,b)=>mediaSort==='newest'?(b.modified||0)-(a.modified||0):mediaSort==='size'?(b.bytes||0)-(a.bytes||0):mediaFilename(a).localeCompare(mediaFilename(b),'no'));
  const pageSize=24,totalPages=Math.max(1,Math.ceil(filtered.length/pageSize));mediaPage=Math.max(1,Math.min(mediaPage,totalPages));const visible=filtered.slice((mediaPage-1)*pageSize,mediaPage*pageSize);
  const active=selected&&filtered.some(m=>m.id===selected.id)?selected:null;
  const glyph=path=>`<svg class="pm-ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
  const picture='<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',folder='<path d="M3 7V5h7l2 2h9v13H3z"/>',categoryIcon=id=>glyph(({all:picture,background:picture,website:picture,services:'<path d="m12 3 10 6-10 6L2 9l10-6zm-10 12 10 6 10-6"/>',projects:folder,team:'<circle cx="9" cy="7" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M17 4a3 3 0 0 1 0 6m1 4a5 5 0 0 1 3 5v2"/>',reviews:'<path d="M3 5h18v12H9l-6 4z"/>',graphics:'<path d="m12 2 3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z"/>',video:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m10 8 6 4-6 4z"/>',uncategorized:'<path d="M3 3h9l9 9-9 9-9-9z"/><circle cx="8" cy="8" r="1"/>'})[id]||folder);
  const catButton=([id,name])=>`<button type="button" class="mw-category ${mediaCategory===id?'active':''}" data-mw-category="${esc(id)}" aria-pressed="${mediaCategory===id}">${categoryIcon(id)}<span ${id.startsWith('custom-')?'data-no-translate':''}>${esc(name)}</span><small>${media.filter(m=>inMediaCategory(m,id)).length}</small></button>`;
  const opts=(pairs,value)=>pairs.map(([id,name])=>`<option value="${esc(id)}" ${id===value?'selected':''} ${id.startsWith('custom-')?'data-no-translate':''}>${esc(name)}</option>`).join('');
  const card=m=>`<button class="mw-tile ${m.kind==='video'?'mw-video-tile':''} ${m.kind==='logo'||/\.svg$/i.test(m.src)?'mw-logo-tile':''} ${active?.id===m.id?'active':''}" data-mw-item="${esc(m.id)}" aria-pressed="${active?.id===m.id}" type="button">${m.kind==='video'?`<span class="mw-video-thumb" data-mw-video="${esc(m.id)}"><img alt="" hidden><span class="mw-video-play" aria-hidden="true">▶</span><span class="mw-video-duration" hidden></span></span>`:`<img src="${esc(mediaPreview(m))}" loading="lazy" alt="">`}<span class="mw-tile-name" data-no-translate title="${esc(mediaFilename(m))}">${esc(mediaFilename(m))}</span><span class="mw-tile-tags">${[...(m.categories||[]).map(mediaCategoryName),...(m.entities||[]).map(e=>e.name)].map(c=>`<small>${esc(c)}</small>`).join('')||'<small>Ukategorisert</small>'}</span>${mediaView==='list'?`<small>${esc(mediaSize(m.bytes))}</small><small>${m.used?'I bruk':'Ingen registrert bruk'}</small>`:m.kind==='video'?`<span class="mw-video-meta"><small>${esc(m.src.split('.').at(-1).toUpperCase())}</small><small>${esc(mediaSize(m.bytes))}</small></span>`:''}</button>`;
  const detailState=active&&host.querySelector('.mw-tile.active')?.dataset.mwItem===active.id?new Map([...host.querySelectorAll('.mw-detail details')].map(d=>[d.querySelector('summary')?.textContent,d.open])):null;
  host.innerHTML=`<header class="pm-workspace-head pm-property-header mw-header"><div class="pm-heading-row"><h1>Medier</h1><div class="pd-actions mw-actions"><details class="pm-action-menu"><summary class="btn btn-primary pm-icon-button">${glyph('<path d="M12 16V3m-5 5 5-5 5 5M4 15v6h16v-6"/>')}Importer ▾</summary><div class="pm-action-items"><button class="btn btn-outline" data-mw-action="import" ${mediaBusy?'disabled title="Legg til egne boligbilder i boligredigeringen"':''}>Importer medier</button><button class="btn btn-outline" data-mw-action="import-logo" ${mediaBusy?'disabled':''}>Importer logo / SVG</button><button class="btn btn-outline" data-mw-action="import-video" ${mediaBusy?'disabled':''}>Importer video</button></div></details><details class="pm-action-menu"><summary class="btn btn-outline">Handlinger ▾</summary><div class="pm-action-items"><button class="btn btn-outline" data-mw-action="organize" title="Organiser eksisterende møbelmedier uten å slette eldre filer" ${mediaBusy?'disabled':''}>Organiser mapper</button></div></details></div></div><div class="pm-header-nav" aria-hidden="true"></div></header>${mediaBusy?'<p id="mw-video-progress" class="vmp-status" role="status">Importerer …</p>':''}<div class="mw-layout ${active?'has-detail':''}"><aside class="mw-categories"><div class="mw-cat-head"><h2>Kategorier</h2><button class="btn btn-outline" data-mw-action="new-category" title="Ny kategori">+</button></div>${[['all','Alle medier'],...cats,['uncategorized','Ukategorisert']].map(catButton).join('')}${mediaCategory.startsWith('custom-')?'<div class="mw-actions mw-category-actions"><button class="btn btn-outline" data-mw-action="rename-category">Endre navn</button><button class="btn btn-outline" data-mw-action="remove-category">Fjern kategori</button></div>':''}</aside><div class="mw-main"><div class="mw-tools pm-register-tools"><input id="mw-search" type="search" placeholder="Søk etter medier …" aria-label="Søk etter medier" value="${esc(mediaSearch)}"><select id="mw-status" aria-label="Bruk">${opts([['all','Alle medier'],['used','I bruk'],['unused','Ikke i bruk']],mediaUsageFilter)}</select><select id="mw-sort" aria-label="Sorter">${opts([['name','Filnavn'],['newest','Nyeste først'],['size','Største først']],mediaSort)}</select><div class="pm-view-switch"><button type="button" data-mw-view="list" title="Listevisning" aria-label="Listevisning" aria-pressed="${mediaView==='list'}" class="${mediaView==='list'?'active':''}">${glyph('<path d="M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1"/>')}</button><button type="button" data-mw-view="grid" title="Kortvisning" aria-label="Kortvisning" aria-pressed="${mediaView==='grid'}" class="${mediaView==='grid'?'active':''}">${glyph('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>')}</button></div></div><p class="mw-count">${filtered.length} medier</p><div class="mw-gallery ${mediaView==='list'?'mw-list':''}">${visible.map(card).join('')||'<p class="mw-empty">Ingen medier i denne visningen.</p>'}</div>${totalPages>1?`<div class="mw-pagination pm-register-footer"><span>Viser ${(mediaPage-1)*pageSize+1}–${Math.min(mediaPage*pageSize,filtered.length)} av ${filtered.length}</span><div class="pm-pagination"><button class="btn btn-outline" data-mw-page="${mediaPage-1}" ${mediaPage===1?'disabled':''}>Forrige</button><span>${mediaPage} / ${totalPages}</span><button class="btn btn-outline" data-mw-page="${mediaPage+1}" ${mediaPage===totalPages?'disabled':''}>Neste</button></div></div>`:''}</div>${active?mediaDetails(active):''}</div>`;
  if(detailState)host.querySelectorAll('.mw-detail details').forEach(d=>{const key=d.querySelector('summary')?.textContent;if(detailState.has(key))d.open=detailState.get(key);});
  const scope=projectScope();window.wsetVideoThumbnails?.sync({root:current.root,base:current.previewBase,token:current.videoThumbnailToken,items:visible,host,isCurrent:()=>area==='media'&&sameProject(scope)});
  const videoPlayer=host.querySelector('.mw-detail video');if(videoPlayer){videoPlayer.onerror=()=>{const status=document.createElement('p');status.className='vmp-status';status.textContent='Videoen kan ikke spilles av. Importer originalen på nytt for automatisk optimalisering.';videoPlayer.after(status);};}
 }
 function mediaDetails(m){
  if(m.kind==='video')return `<aside class="mw-detail"><div class="mw-detail-head"><h2>Videoinformasjon</h2><button class="btn btn-quiet" data-mw-action="close-detail" aria-label="Lukk videoinformasjon">×</button></div><video class="mw-image" src="${esc(mediaPreview(m))}" controls muted playsinline preload="metadata"></video><p class="mw-usage ${m.used?'used':''}">${m.used?'I bruk':'Ingen registrert bruk'}</p><details open><summary>Filinformasjon</summary><dl><dt>Filnavn</dt><dd>${esc(mediaFilename(m))}</dd><dt>Størrelse</dt><dd>${mediaSize(m.bytes)}</dd><dt>Oppløsning</dt><dd>${m.width&&m.height?`${m.width} × ${m.height} px`:'–'}</dd><dt>Varighet</dt><dd>${m.duration?esc(window.wsetVideoThumbnails?.formatDuration(m.duration)||'–'):'–'}</dd><dt>Kodek</dt><dd>${esc(m.codec||'–')}</dd></dl></details><details><summary>Brukes på</summary><ul class="mw-refs">${(m.usage||[]).map(x=>`<li>${esc(x.title)}</li>`).join('')||'<li>Ingen registrert bruk</li>'}</ul></details>${m.removable?'<button class="btn btn-outline mw-remove" data-mw-action="remove-video">Fjern fra mediebiblioteket</button>':''}</aside>`;
  const currentCategories=m.categories||[],manual=m.manual||[],inferred=m.inferred||[];
  return `<aside class="mw-detail"><div class="mw-detail-head"><h2>Bildeinformasjon</h2><button class="btn btn-quiet" data-mw-action="close-detail" title="Lukk bildeinformasjon" aria-label="Lukk bildeinformasjon">×</button></div><img class="mw-image" src="${esc(mediaPreview(m))}" alt="">${m.placements?.length||(!m.legacy&&!m.used&&m.original)?'<button class="btn btn-primary mw-replace-primary" data-mw-action="replace">Bytt bilde</button>':''}<p class="mw-usage ${m.used?'used':''}">${m.used?`I bruk · ${m.placements?.length||(m.usage||[]).length} registrerte referanser`:'Ingen registrerte referanser'}</p><details open><summary>Filinformasjon</summary><dl><dt>Filnavn</dt><dd>${esc(mediaFilename(m))}</dd><dt>Format</dt><dd>${esc(mediaFilename(m).split('.').at(-1).toUpperCase())}</dd><dt>Størrelse</dt><dd>${mediaSize(m.bytes)}</dd><dt>Oppløsning</dt><dd>${m.width&&m.height?`${m.width} × ${m.height} px`:'–'}</dd><dt>Original</dt><dd>${m.legacy?'Malfil / eksisterende nettfil':'Bevart'}</dd></dl></details><details><summary>Kategorier</summary><div class="mw-category-edit">${mediaCategories().filter(([id])=>!id.startsWith('furniture:')&&!id.startsWith('property:')).map(([id,name])=>`<label><input type="checkbox" data-mw-assign="${esc(id)}" ${currentCategories.includes(id)?'checked':''} ${inferred.includes(id)?'disabled':''}>${esc(name)}${inferred.includes(id)?'<small>Automatisk</small>':''}</label>`).join('')}</div></details><details><summary>Brukes på</summary><ul class="mw-refs">${(m.placements||[]).map((x,i)=>`<li><button class="mw-ref-link" data-mw-ref="${i}" title="Åpne i redigering">${esc(x.title)} <span aria-hidden="true">›</span></button></li>`).join('')||(m.usage||[]).map(x=>`<li>${esc(x.title)}</li>`).join('')||'<li>Ingen registrert bruk</li>'}</ul></details>${mediaAltControls(m)}${!m.legacy&&m.kind!=='logo'&&m.original?`<details><summary>Fokuspunkt</summary><label>Horisontalt <input type="range" id="mw-x" min="0" max="100" value="${m.focusX??50}"></label><label>Vertikalt <input type="range" id="mw-y" min="0" max="100" value="${m.focusY??50}"></label><button class="btn btn-outline" data-mw-action="reframe">Oppdater utsnitt</button></details>`:''}<details><summary>Bruk i bildeplass</summary><label>Bildeplass<select id="mw-slot">${originalSlots().map(x=>`<option>${esc(x)}</option>`).join('')}</select></label><label>Variant<select id="mw-preset"><option value="hero">Hovedbilde</option><option value="card">Kort</option><option value="portrait">Portrett</option><option value="gallery">Galleri</option></select></label><button class="btn btn-outline" data-mw-action="assign-slot">Bruk bildet</button></details><div class="mw-actions mw-detail-actions">${!m.legacy&&m.original?'<button class="btn btn-outline" data-mw-action="download">Lagre original som …</button>':''}<button class="btn btn-outline mw-remove" data-mw-action="remove" title="Fjern bildet eller en bildetilknytning">Fjern bilde</button></div></aside>`;
 }
 function mediaAltControls(m){
  const paths=new Set(m.paths||[m.src]),fields=[];for(const p of current.site.sitePages||[])for(const s of p.sections||[]){if(s.type==='imageText'&&paths.has(s.image||'/assets/hero-square.webp'))fields.push({label:local(p.title)+' / '+sectionLabel(s),action:'section:update',pageId:p.id,id:s.id,field:'imageAlt',value:s.imageAlt?.[locale]||''});if(s.type==='gallery')for(const [index,img] of (s.images||[]).entries())if(paths.has(img.src))fields.push({label:local(p.title)+' / '+sectionLabel(s)+' · '+(index+1),action:'gallery:update',pageId:p.id,id:s.id,index,field:'alt',value:img.alt?.[locale]||''});}
  if(!fields.length)return '';return `<details><summary>Alt-tekst</summary><label>Språk<select id="mw-alt-lang">${allLocales().map(l=>`<option value="${esc(l.code)}" ${l.code===locale?'selected':''}>${esc(l.name)}</option>`).join('')}</select></label>${fields.map(({label,value,...command})=>`<label>${esc(label)}<input type="text" maxlength="1000" data-mw-alt="${esc(JSON.stringify(command))}" value="${esc(value)}"></label>`).join('')}</details>`;
 }
 async function mediaWorkspaceAction(action){
  const m=asset(),root=current.root,projectAtStart=projectScope(),importCategory=mediaCategory;
  if(action==='close-detail'){mediaId=null;renderMediaWorkspace();return;}
  if(action==='organize'){
   if(mediaBusy)return;mediaBusy=true;renderMediaWorkspace();
   try{const result=await api.mediaOrganize();if(!sameProject(projectAtStart))return;
    media=await api.mediaList();toast(`Mapper kontrollert for ${result.entities} enheter. ${result.copied} filer kopiert uten sletting.`);}
   catch(error){toast(error.message||String(error),true);}
   finally{mediaBusy=false;if(area==='media'&&sameProject(projectAtStart))renderMediaWorkspace();}
   return;
  }
  if(action==='new-category'||action==='rename-category'){const name=await mediaNameDialog(action==='rename-category'?mediaCategoryName(mediaCategory):'');if(name&&sameProject(projectAtStart))await change({action:action==='new-category'?'media:category-add':'media:category-rename',id:mediaCategory,name});return;}
  if(action==='remove-category'){if((await window.wsetConfirm.confirm('Fjerne kategorien? Bildene beholdes.', {"title":"Bekreft fjerning","label":"Fjern","type":"warning","destructive":true,"icon":""}))){const id=mediaCategory;mediaCategory='all';await change({action:'media:category-remove',id});}return;}
  if(action==='import'||action==='import-logo'){if(mediaBusy)return;mediaBusy=true;renderMediaWorkspace();try{const result=await api.mediaBatch({logo:action==='import-logo',...(importCategory.startsWith('furniture:')?{entity:{kind:'furniture',id:importCategory.slice('furniture:'.length)}}:{})});if(!result||!sameProject(projectAtStart))return;current=result;const imported=result.uploaded||[];if(!['all','uncategorized'].includes(importCategory)&&!importCategory.startsWith('furniture:'))for(const item of imported){if(!sameProject(projectAtStart))return;const categorized=await api.change({action:'media:categorize',id:item.id,categories:[importCategory]},current.projectSession);if(!sameProject(projectAtStart))return;current=categorized;}const latestMedia=await api.mediaList();if(!sameProject(projectAtStart))return;media=latestMedia;mediaUsageFilter='all';mediaSearch='';mediaPage=1;mediaId=imported.at(-1)?.id||null;updateTop();toast(result.errors?.length?`${imported.length} importert. ${result.errors.join(' · ')}`:`${imported.length} medier importert.`,!!result.errors?.length);}catch(e){toast(e.message,true)}finally{mediaBusy=false;if(area==='media'&&sameProject(projectAtStart))renderMediaWorkspace();}return;}
  if(action==='import-video'){if(mediaBusy)return;mediaBusy=true;renderMediaWorkspace();const stopProgress=api.onVideoImportProgress?.(p=>{const status=$('mw-video-progress');if(status&&sameProject(projectAtStart))status.textContent=p.message+(Number.isFinite(p.percent)?' '+p.percent+' %':'');});try{const result=await api.importHeroVideo({libraryOnly:true});if(!result||!sameProject(projectAtStart))return;current=result;const list=await api.mediaList();if(!sameProject(projectAtStart))return;media=list;mediaCategory='video';mediaUsageFilter='all';mediaSearch='';mediaPage=1;mediaId=media.find(m=>m.src===result.videoSrc)?.id||null;toast('Video importert. Velg den i hero-seksjonen.');}catch(e){toast(e.message,true);}finally{stopProgress?.();mediaBusy=false;if(area==='media'&&sameProject(projectAtStart))renderMediaWorkspace();}return;}
  if(action==='remove-video'&&m?.kind==='video'&&m.removable){if((await window.wsetConfirm.confirm('Fjern video fra mediebiblioteket? Filen beholdes slik at endringen kan angres.', {"title":"Bekreft fjerning","label":"Fjern","type":"warning","destructive":true,"icon":""}))){if(await change({action:'media:remove',id:m.id,src:m.src})){mediaId=null;renderMediaWorkspace();}}return;}
  if(!m||m.kind==='video')return;
  if(action==='assign-slot'){await change({action:'media:slot',key:$('mw-slot').value,src:mediaSrc(m,$('mw-preset').value)});return;}
  if(action==='remove'){await removeFromMedia(m);return;}
  try{if(action==='replace'){await replaceFromMedia(m);return;}if(action==='download'){await api.mediaDownload(m.id);return;}if(action==='reframe'){const result=await api.mediaReframe({id:m.id,focusX:Number($('mw-x').value),focusY:Number($('mw-y').value)});if(!sameProject(projectAtStart))return;current=result;const latestMedia=await api.mediaList();if(!sameProject(projectAtStart))return;media=latestMedia;renderAll();toast('Fokuspunkt oppdatert.');}}catch(e){toast(e.message,true)}
 }
 async function removeFromMedia(m){
  if(mediaBusy)return;const root=current.root,projectAtStart=projectScope(),d=$('mw-remove-dialog'),list=$('mw-remove-refs'),submit=$('mw-remove-submit');
  $('mw-remove-thumb').src=current.previewBase+m.src;$('mw-remove-filename').textContent=mediaFilename(m);
  const refs=m.placements||[],detachable=refs.filter(r=>r.detachable);
  $('mw-remove-title').textContent=m.removable?'Fjern fra mediebiblioteket':'Fjern fra nettstedet';
  $('mw-remove-note').textContent=m.removable?'Bildet fjernes fra biblioteket. Filen beholdes på disk slik at endringen kan angres.':detachable.length?'Velg én plassering å fjerne bildet fra. Bildet beholdes i biblioteket.':'Bildet har en eksisterende referanse eller er nødvendig for malen. Bytt bildet i stedet.';
  list.innerHTML=m.removable?'':refs.map((r,i)=>`<label class="mw-remove-ref"><input type="radio" name="mw-remove-ref" value="${i}" ${r.detachable?'':'disabled'}><span>${esc(r.title)}${r.detachable?'':'<small>Krever et bilde – bruk Bytt bilde</small>'}</span></label>`).join('');
  submit.textContent=m.removable?'Fjern fra biblioteket':'Fjern fra plassering';submit.disabled=!m.removable;
  list.onchange=()=>{submit.disabled=!list.querySelector('input:checked');};
  d.returnValue='cancel';const ok=await new Promise(resolve=>{d.addEventListener('close',()=>resolve(d.returnValue==='ok'),{once:true});d.showModal();});
  if(!ok||!sameProject(projectAtStart))return;
  if(m.removable){if(await change({action:'media:remove',id:m.id,src:m.src})){mediaId=null;renderMediaWorkspace();toast('Bildet er fjernet fra biblioteket.');}}
  else {const ref=refs[Number(list.querySelector('input:checked')?.value)];if(ref?.detachable&&await change({action:'media:detach',referenceId:ref.id,src:ref.src}))toast('Bildet er fjernet fra plasseringen.');}
 }
 async function replaceFromMedia(m,onlyRef=null){
  if(mediaBusy)return;const root=current.root,projectAtStart=projectScope(),refs=(m.placements||[]).filter(r=>!onlyRef||r.id===onlyRef),d=$('mw-replace-dialog');
  if(!refs.length&&(m.legacy||m.used))return;
  const scope=$('mw-replace-scope'),list=$('mw-replace-choices'),submit=$('mw-replace-submit'),gallery=$('mw-replace-gallery'),search=$('mw-replace-search'),source=[...d.querySelectorAll('input[name="mw-source"]')];let replacementId='';
  const sourceValue=()=>source.find(x=>x.checked)?.value||'file';
  $('mw-replace-thumb').src=current.previewBase+m.src;$('mw-replace-filename').textContent=mediaFilename(m);$('mw-replace-context').textContent=refs.length===1?refs[0].title:refs.length?`${refs.length} plasseringer`:'Kun i biblioteket';scope.innerHTML=refs.length>1?'<option value="selected">Velg plasseringer</option><option value="all">Alle plasseringer</option>':'<option value="all">Denne plasseringen</option>';
  $('mw-replace-scope-label').hidden=refs.length<2;
  list.innerHTML=refs.map((r,i)=>`<label><input type="checkbox" value="${i}" ${refs.length===1?'checked':''}> ${esc(r.title)}</label>`).join('');
  source[0].checked=true;source[1].disabled=!refs.length;search.value='';
  const selected=()=>scope.value==='all'?refs:refs.filter((r,i)=>list.querySelector(`input[value="${i}"]`)?.checked);
  const update=()=>{const chosen=selected();list.hidden=scope.value==='all';const pool=media.filter(x=>x.kind!=='video'&&x.id!==m.id&&chosen.length&&chosen.every(r=>['logo','favicon'].includes(r.preset)?x.kind==='logo':x.kind!=='logo'));if(!pool.some(x=>x.id===replacementId))replacementId='';const library=sourceValue()==='library';$('mw-replace-item-label').hidden=!library;const visible=pool.filter(x=>mediaFilename(x).toLowerCase().includes(search.value.toLowerCase()));gallery.innerHTML=visible.map(x=>`<button type="button" class="mw-replace-tile ${x.id===replacementId?'active':''}" data-replacement-id="${esc(x.id)}" aria-pressed="${x.id===replacementId}"><img src="${esc(current.previewBase+x.src)}" alt="" loading="lazy"><span>${esc(mediaFilename(x))}</span></button>`).join('')||'<p class="dialog-help">Ingen kompatible bilder.</p>';submit.textContent=library?'Bytt bilde':'Velg bildefil';submit.disabled=(!chosen.length&&refs.length>0)||(library&&!replacementId);};
  gallery.onclick=e=>{const b=e.target.closest('[data-replacement-id]');if(b){replacementId=b.dataset.replacementId;update();gallery.querySelector('.active')?.focus();}};scope.onchange=list.onchange=update;source.forEach(r=>r.onchange=update);search.oninput=update;update();d.returnValue='cancel';
  const ok=await new Promise(resolve=>{d.addEventListener('close',()=>resolve(d.returnValue==='ok'),{once:true});d.showModal();});if(!ok||!sameProject(projectAtStart))return;
  if(selected().some(r=>r.kind!=='assistant')&&!await ensureEditing())return;
  const request={id:m.id,all:!onlyRef&&scope.value==='all',referenceIds:selected().map(r=>r.id),source:sourceValue(),replacementId};
  mediaBusy=true;try{const result=await api.mediaReplace(request);if(!result||!sameProject(projectAtStart))return;current=result;const latestMedia=await api.mediaList();if(!sameProject(projectAtStart))return;media=latestMedia;mediaId=result.replacementId;mediaCategory='all';mediaSearch='';mediaUsageFilter='all';mediaPage=1;renderAll();refreshPreview();toast(result.replacedCount?`Bilde byttet på ${result.replacedCount} plassering(er).`:'Bildet er erstattet.');}catch(e){toast(e.message,true)}finally{mediaBusy=false;if(area==='media'&&sameProject(projectAtStart))renderMediaWorkspace();}
 }
 async function openMediaReference(ref){
  if(!ref||!current||!await commitContextField()||!await flushInline())return;
  if(ref.kind==='assistant'){settingsCategory='assistant';await chooseArea('settings','brand');return;}
  if(ref.kind==='brand'){if(!await ensureEditing())return;settingsCategory='identity';await chooseArea('settings','brand');return;}
  if(ref.kind==='section'){if(!current.site.sitePages.some(p=>p.id===ref.pageId&&p.sections.some(s=>s.id===ref.sectionId)))return;storeContext();navigationEpoch++;area='website';tab='pages';pageId=ref.pageId;sectionId=ref.sectionId;propertyView='all';}
  else if(['services','projects','team','reviews'].includes(ref.kind)){if(!current.site[ref.kind]?.some(r=>r.id===ref.recordId))return;storeContext();navigationEpoch++;area='website';tab=ref.kind;recordId=ref.recordId;pageId=({services:'services',projects:'projects',team:'about',reviews:'reviews'})[ref.kind];sectionId=null;propertyView='all';}
  else return;
  selectedDesignTarget=null;designRole='heading';inspectorPane='images';previewOnly=false;updatePreviewMode();focusMode=false;treeCollapsed=false;templateEntries=[];renderAll();refreshPreview(false);await loadTemplate();if(area==='website'){renderInspector();const el=[...$('inspector-body').querySelectorAll('[data-replace-ref],[data-upload-media-target]')].find(b=>{if(b.dataset.replaceRef)return b.dataset.replaceRef===ref.id;const t=JSON.parse(b.dataset.uploadMediaTarget);return b.dataset.uploadMediaField===ref.field&&(ref.kind==='section'?t.kind==='section'&&t.id===ref.sectionId:t.id===ref.recordId);});el?.scrollIntoView({block:'nearest'});el?.focus({preventScroll:true});}
 }
 async function openMediaBySrc(src){
  const root=current.root;await chooseArea('media');if(current?.root!==root||area!=='media')return;const m=media.find(x=>(x.paths||[x.src]).includes(src));if(!m){toast('Fant ikke bildet i mediebiblioteket.',true);return;}mediaCategory='all';mediaUsageFilter='all';mediaSearch='';mediaPage=1;mediaId=m.id;renderMediaWorkspace();
 }
 function mediaNameDialog(value){const d=$('mw-category-dialog'),field=$('mw-category-name');field.value=value;return new Promise(resolve=>{d.addEventListener('close',()=>resolve(d.returnValue==='ok'?field.value.trim():null),{once:true});d.showModal();field.focus();});}
 function mediaInspector(){
  const m=asset();if(m?.kind==='video')return info('Video administreres under Medier eller dynamisk forside.');if(!m)return info('Velg et bilde for å se det og knytte det til nettsiden. Bruk + for å importere et nytt foto.');
  let out=`<div class="group-head"><h3>BILDE</h3><span class="pill">${m.legacy?'Malfil':'Importert'}</span></div><img class="media-inspector-preview" src="${esc(mediaPreview(m))}" alt=""><p class="field-note">${esc(m.id)}${m.width?` · ${m.width}×${m.height} piksler`:''}</p>`;
  out+=info(m.kind==='logo'?'Logoen er lagret uten beskjæring, med automatisk tilpassede størrelser og egne favicon-varianter.':'Originalen beholdes. Nye bilder er behandlet i fire formater tilpasset ulike plasseringer. Bildet kan gjenbrukes uten ny opplasting.');
  if(!m.legacy&&m.original&&m.kind!=='logo'){out+=`<div class="field"><label>Fokus X: <span id="focus-x-label">${m.focusX??50}</span>%</label><input type="range" id="focus-x" min="0" max="100" value="${m.focusX??50}"></div><div class="field"><label>Fokus Y: <span id="focus-y-label">${m.focusY??50}</span>%</label><input type="range" id="focus-y" min="0" max="100" value="${m.focusY??50}"></div><button class="btn btn-outline full-button" data-reframe>Beskjær med valgt fokus</button>`;}
  out+=select('Bytt global bildeplass','_slotKey','key','hero',originalSlots().map(x=>({value:x,label:x})));
  out+=select('Bildevariant','_mediaPreset','preset','hero',[{value:'hero',label:'Hovedbilde 16:9'},{value:'card',label:'Kort 4:3'},{value:'portrait',label:'Portrett 4:5'},{value:'gallery',label:'Galleri 3:2'}]);
  out+='<button class="btn btn-outline full-button" data-assign-slot>Bruk i valgt bildeplass</button>';
  return out;
 }
 // Dedicated project settings workspace. Uses the same command/history/media contracts as Nettsider.
 const coreSettingsCategories=[
  ['profile','Bedriftsprofil','Grunnopplysninger om virksomheten','briefcase'],
  ['identity','Logo og identitet','Logo, favicon og visuell profil','image'],
  ['appearance','Globalt utseende','Farger og typografi','palette'],
  ['legal','Juridisk og personvern','Juridiske dokumenter og synlighet','briefcase'],
  ['global','Topptekst og bunntekst','Felles tekster og visningsvalg','image'],
  ['form','Kontaktskjema','Innstillinger for henvendelser','mail'],
  ['property-feeds','Eiendomsfeed New','Innkommende nybyggdata','database'],
  ['property-feeds-resale','Eiendomsfeed Used','Innkommende bruktboligdata','database']
 ];
 const settingsIcons={server:'<rect x="3" y="3" width="18" height="7" rx="2"/><rect x="3" y="14" width="18" height="7" rx="2"/><path d="M7 6.5h.01M7 17.5h.01"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',home:'<path d="M3 11l9-8 9 8M5 10v11h14V10M10 21v-7h4v7"/>',check:'<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',database:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0"/>',briefcase:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3M3 13h18"/>',phone:'<path d="M5 3l4 1 1 5-3 2a15 15 0 006 6l2-3 5 1 1 4c-1 3-4 3-7 2C7 18 3 12 3 6c0-2 1-3 2-3z"/>',image:'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8" cy="8" r="2"/><path d="M3 18l6-6 4 4 3-3 5 5"/>',palette:'<path d="M12 3a9 9 0 100 18h1c2 0 2-3 0-3s-2-3 0-3h4a5 5 0 005-5c0-4-5-7-10-7z"/><circle cx="7" cy="10" r="1"/><circle cx="11" cy="7" r="1"/><circle cx="16" cy="8" r="1"/>',search:'<circle cx="10" cy="10" r="6"/><path d="M15 15l6 6"/>',mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 6l9 7 9-7"/>',chat:'<path d="M4 4h16v12H9l-5 4z"/><path d="M8 9h8M8 12h5"/>',pin:'<path d="M12 22s7-8 7-13a7 7 0 10-14 0c0 5 7 13 7 13z"/><circle cx="12" cy="9" r="2"/>'};
 const swIcon=name=>`<svg class="sw-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${settingsIcons[name]||settingsIcons.briefcase}</svg>`;
 const swGroup=(title,icon,body)=>`<section class="sw-group"><h3>${swIcon(icon)}${esc(title)}</h3><div class="sw-group-body">${body}</div></section>`;
 const swGrid=(body,cols=2)=>`<div class="sw-fields sw-cols-${cols}">${body}</div>`;
 function overviewSetupChecks(){const b=current.site.brand||{},c=current.site.contactForm||{},p=current.site.sitePages.find(p=>p.id==='home'),l=current.site.defaultLanguage;return [
  [!!(b.displayName?.trim()&&b.shortName?.trim()),'Firmanavn og kortnavn'],
  [!!(b.phone?.trim()&&b.email?.trim()),'Telefon og e-post'],
  [!!(b.logoUrl||b.lightLogoUrl),'Opplastet logo'],
  [!!b.faviconUrl,'Eget favicon'],
  [!!(p?.seoTitle?.[l]?.trim()&&p?.seoDescription?.[l]?.trim()),'Egne SEO-felter på forsiden'],
  [c.mode==='smtp','SMTP valgt (levering ikke testet)']];}
 let settingsModules=[],settingsRequest=0,settingsCatalogScope=null;
 async function refreshSettingsWorkspace(){
  const scope=projectScope(),host=$('settings-workspace');if(settingsCatalogScope===scope){renderSettingsWorkspace();return;}const request=++settingsRequest;
  // Clear stale controls immediately, including when switching projects.
  settingsModules=[];host.innerHTML='<p role="status">Kontrollerer modulbibliotek …</p>';
  try{const result=await api.moduleCatalog();if(request!==settingsRequest||!sameProject(scope)||area!=='settings')return;settingsModules=(result.settingsLibrary||result.library||[]).filter(m=>m.presentation?.settings);settingsCatalogScope=scope;}
  catch(e){if(request!==settingsRequest||!sameProject(scope)||area!=='settings')return;toast('Kunne ikke kontrollere modulbibliotek: '+(e.message||e),true);}
  renderSettingsWorkspace();
 }
 function settingsBrandInspector(b){
  const mode=b.logoMode||'symbol-text',name=b.shortName||b.displayName||'',target=esc(JSON.stringify({kind:'brand'}));
  const actions=(field,preset,value)=>`<div class="sw-action-row sw-brand-actions"><button type="button" class="btn btn-outline" data-upload-media-target="${target}" data-upload-media-field="${field}" data-upload-media-preset="${preset}" data-current-image="${esc(value)}" data-media-allow-empty="true">${value?'Bytt':'Velg'} ${preset==='favicon'?'ikon':'logo'}</button>${value?`<button type="button" class="btn btn-outline" data-sw-brand-clear="${field}">Fjern</button><button type="button" class="btn btn-quiet" data-open-media-src="${esc(value)}">Åpne i Medier</button>`:''}</div>`;
  const image=(src,alt)=>src?`<img src="${esc(current.previewBase+src)}" alt="${esc(alt)}" loading="lazy">`:'';
  const variant=(field,title,dark)=>{const value=b[field]||'',src=value;return `<article class="sw-brand-variant"><h4>${title}</h4><div class="sw-brand-preview ${dark?'on-dark':'on-light'}"><div class="sw-brand-lockup">${mode!=='text-only'?image(src,title):''}${mode!=='logo-only'||!src?`<strong>${esc(name)}</strong>`:''}</div></div><div class="sw-brand-variant-foot"><p class="sw-brand-state">${mode==='text-only'?'Kun tekst vises':value?'Egen logo valgt':'Ingen logo valgt'}</p>${value?`<small class="sw-brand-filename" title="${esc(value)}">${esc(value.split('/').at(-1))}</small>`:''}${actions(field,'logo',value)}</div></article>`;};
  const favicon=b.faviconUrl||'';
  return `<div class="sw-fields sw-cols-2 sw-brand-top">`+swGroup('Logovisning','image',`<fieldset class="sw-brand-mode"><legend>Visning på nettsiden</legend>${[['symbol-text','Symbol + firmanavn'],['logo-only','Kun opplastet logo'],['text-only','Kun tekst']].map(([value,label])=>`<label><input type="radio" name="sw-logo-mode" data-command="brand:update" data-field="logoMode" value="${value}" ${mode===value?'checked':''}>${label}</label>`).join('')}</fieldset>`+input('Logo-tekst','brand:update','logoSubtitle',b.logoSubtitle||''))+swGroup('Favicon','image',`<div class="sw-brand-favicon"><div class="sw-browser-tab">${image(favicon,'Favicon')||swIcon('image')}<span>${esc(b.displayName||name||'Nettsted')}</span><span aria-hidden="true">×</span></div><p class="sw-brand-state">${favicon?'Eget nettleserikon valgt':'Ingen eget nettleserikon valgt'}</p>${actions('faviconUrl','favicon',favicon)}</div>`)+`</div>`+swGroup('Logovarianter','image',`<div class="sw-brand-variants">${variant('logoUrl','Header – lys bakgrunn',false)}${variant('lightLogoUrl','Header – mørk bakgrunn',true)}${variant('footerLogoUrl','Footer-logo',true)}</div><p class="sw-note">Logoplasseringene er uavhengige og gjelder hele nettstedet. Logoene vises uten beskjæring.</p>`);
 }
 // URL-feed settings use the same workspace and card components as other core functions.
 
 const isPropertyFeedPage=key=>['property-feeds','property-feeds-resale'].includes(key);
 async function mountPropertyFeeds(host){return window.wsetPropertyServiceWorkspace.mountFeeds(host,settingsCategory==='property-feeds-resale'?'Existing':'New',{swGroup,swGrid,swIcon});}
 function renderSettingsWorkspace(){const host=$('settings-workspace');if(isPropertyFeedPage(settingsCategory)&&host.querySelector('[data-settings-category="'+settingsCategory+'"] [data-property-feed-host]')&&window.wsetPropertyServiceWorkspace?.hasPendingSettings())return;const scroll=host.scrollTop,b=current.site.brand||{},c=current.site.contactForm||{},assistant=current.site.smartAssistant||{};const categoryAllowed=x=>x[4]?moduleConfig(x[4].id)&&x[4].configurationAllowed!==false:x[0]==='form'?feature('contact.configure'):isPropertyFeedPage(x[0])?feature('feeds.configure'):editingLicensed();const visibleCore=coreSettingsCategories;const settingsCategories=[...visibleCore,...settingsModules.map(m=>[m.presentation.settings.route,m.name,m.description,m.presentation.settings.icon,m])];const selected=settingsCategories.find(x=>x[0]===settingsCategory&&categoryAllowed(x)&&(!lockedCategories.has(x[0])||workspaceEditing()))||settingsCategories.find(x=>categoryAllowed(x)&&(!lockedCategories.has(x[0])||workspaceEditing()))||settingsCategories.find(x=>x[0]===settingsCategory)||settingsCategories[0];if(!selected){host.textContent='Ingen innstillinger er tildelt denne kontoen.';return;}settingsCategory=selected[0];
  const selectedLocked=!categoryAllowed(selected)||workspaceProtected()&&!workspaceEditing()&&lockedCategories.has(selected[0]);
  const nav=x=>{const denied=!categoryAllowed(x),locked=denied||workspaceProtected()&&!workspaceEditing()&&lockedCategories.has(x[0]);return `<button ${denied?'disabled':''} type="button" class="sw-nav-button ${selected[0]===x[0]?'active':''} ${locked?'workspace-setting-locked':''}" data-sw-category="${esc(x[0])}" aria-pressed="${selected[0]===x[0]}" ${locked?'title="'+(denied?'Innstillingen er ikke inkludert i lisensen':'Krever redigeringsmodus')+'"':''}>${swIcon(x[3])}<span><strong>${esc(x[1])}</strong><small>${esc(x[2])}</small></span>${locked?lockGlyph:''}</button>`;};
  const navGroups=[['Virksomhet',['profile','identity']],['Nettsted',['appearance','global','legal','form']],['XML & eiendomsfeeder',['property-feeds','property-feeds-resale']]];
  const navGroup=(label,items)=>items.length?`<section class="sw-nav-group" aria-label="${esc(label)}"><h2>${esc(label)}</h2>${items.map(nav).join('')}</section>`:'';
  const grouped=navGroups.map(([label,ids])=>navGroup(label,ids.map(id=>visibleCore.find(x=>x[0]===id)).filter(Boolean))).join('')+navGroup('Moduler',settingsCategories.filter(x=>x[4]));
  const renderShell=body=>{host.innerHTML=`<header class="sw-header"><h1>Nettstedinnstillinger</h1></header><div class="sw-layout"><nav class="sw-card sw-nav sw-grouped-nav" aria-label="Innstillingskategorier">${grouped}</nav><section class="sw-card sw-main" data-settings-category="${esc(settingsCategory)}"><h2>${swIcon(selected[3])}${esc(selected[1])}</h2>${body}</section></div>`;host.scrollTop=scroll;};
  if(selectedLocked){renderShell('<p>'+lockGlyph+' '+(!categoryAllowed(selected)?'Innstillingen er ikke inkludert i lisensen.':'Krever redigeringsmodus.')+'</p>');return;}

  const brand=(label,key)=>input(label,'brand:update',key,b[key]||'',{extra:`aria-label="${esc(label)}"`});
  const contactFields=()=>swGrid(brand('Telefon','phone')+brand('E-post','email')+brand('WhatsApp','whatsapp'),3);
  let body='';
  if(selected[4]?.presentation.settings.kind==='universal')body='<div data-settings-module-host></div>';
  if(settingsCategory==='profile')body=swGroup('Grunnopplysninger','briefcase',swGrid(brand('Firmanavn','displayName')+brand('Kortnavn','shortName')+brand('Juridisk navn','legalName')+brand('Organisasjonsnummer / CIF','registrationNumber')))+swGroup('Forretningsadresse','pin',brand('Gateadresse','streetAddress')+swGrid(brand('Postnummer','postalCode')+brand('Sted / by','city')+brand('Land','country'),3)+`<p class="sw-note">Adresse og registreringsnummer lagres i prosjektet. Malen bestemmer om de vises på nettstedet.</p>`)+swGroup('Kontaktinformasjon','phone',contactFields())+swGroup('Sosiale medier','briefcase',swGrid(brand('Facebook','facebookUrl')+brand('Instagram','instagramUrl')+brand('LinkedIn','linkedinUrl'),3)+`<p class="sw-note">Bruk HTTPS-lenker til virksomhetens profiler. Tomme felt skjules i maler som støtter dem.</p>`);
  if(settingsCategory==='identity')body=settingsBrandInspector(b);
  if(settingsCategory==='appearance')body=swGroup('Globalt utseende','palette',designPanel(true));
  if(settingsCategory==='legal'||settingsCategory==='global'){
   const g=current.site.globalContent||{},defaults=current.globalDefaults||{};
   if(!current.site.languages.some(l=>l.code===globalLocale))globalLocale=current.site.defaultLanguage;
   const options=(items,value)=>items.map(x=>`<option value="${esc(x.value)}" ${x.value===value?'selected':''}>${esc(x.label)}</option>`).join('');
   const languageSelect=`<div class="field"><label for="sw-global-locale">Nettstedsspråk</label><select id="sw-global-locale">${options(allLocales().map(l=>({value:l.code,label:l.name})),globalLocale)}</select></div>`;
   const extra=(section,id='')=>`data-global-section="${section}" data-global-id="${id}"`;
   const flag=(section,caption,field,value,id='')=>check(caption,'global-content:update',field,value,{extra:extra(section,id)});
   const text=(section,caption,field,record,id='',textarea=true)=>input(caption,'global-content:update',field,record?.[field]?.[globalLocale]??'',{localized:true,textarea,max:10000,extra:`${extra(section,id)} data-settings-locale="${esc(globalLocale)}" aria-label="${esc(caption)}"`});
   const translate=(configured)=>globalLocale!==current.site.defaultLanguage&&configured?`<button class="btn btn-outline" data-sw-action="global-translate" ${settingsBusy?'disabled':''}>Oversett manglende fra standardspråket</button> <button class="btn btn-outline" data-sw-action="global-retranslate" ${settingsBusy?'disabled':''}>Oversett valgte språk på nytt</button>`:'';
   if(settingsCategory==='legal'){
    const labels={legal:'Juridisk informasjon',privacy:'Personvernerklæring',cookies:'Informasjonskapsler',terms:'Vilkår og betingelser',disclaimer:'Ansvarsfraskrivelse'};
    const legal=g.legal||defaults.legal||{},doc=legal.documents?.[globalDoc]||{};
    const shown=doc.title?.[globalLocale]??doc.title?.[current.site.defaultLanguage]??labels[globalDoc],copy=doc.body?.[globalLocale]??doc.body?.[current.site.defaultLanguage]??'';
    body=swGroup('Juridiske dokumenter','briefcase',swGrid(`<div class="field"><label for="sw-global-doc">Dokument</label><select id="sw-global-doc">${options(Object.entries(labels).map(([value,label])=>({value,label})),globalDoc)}</select></div>`+languageSelect)+swGrid(flag('legal','Vis dokument på nettstedet','enabled',doc.enabled===true,globalDoc)+flag('legal','Vis bedriftsopplysninger fra Bedriftsprofil','includeCompany',doc.includeCompany===true,globalDoc))+text('legal','Tittel','title',doc,globalDoc,false)+text('legal','Dokumentinnhold','body',doc,globalDoc)+translate(legal.configured)+`<p class="sw-note">Dokumenter med tom tittel eller tom tekst vises ikke. Kontroller juridiske tekster og oversettelser før publisering. Kontaktskjemaets personvernlenke administreres fortsatt under Kontaktskjema.</p>`)+swGroup('Forhåndsvisning','briefcase',`<details class="sw-legal-preview"><summary>${esc(shown||labels[globalDoc])}</summary>${doc.includeCompany?`<p>${esc([b.legalName||b.displayName,b.registrationNumber,[b.streetAddress,b.postalCode,b.city,b.country].filter(Boolean).join(', '),b.email,b.phone].filter(Boolean).join('\n'))}</p>`:''}<p>${esc(copy)}</p></details>`);
   }else{
    const f=g.footer||defaults.footer||{},h=g.header||defaults.header||{};
    body=swGroup('Topptekst','image',flag('header','Vis kontaktknapp i toppmeny','showContact',h.showContact!==false)+flag('header','Vis flytende kontaktknapp','showFloating',h.showFloating!==false))+swGroup('Bunntekst','image',languageSelect+flag('footer','Vis copyright','showCopyright',f.showCopyright!==false)+flag('footer','Vis årstall (oppdateres ved generering)','showYear',f.showYear===true)+flag('footer','Vis tilleggsinformasjon / demotekst','showExtra',f.showExtra!==false)+text('footer','Tilleggsinformasjon','extra',f)+flag('footer','Vis introduksjonstekst','showIntro',f.showIntro!==false)+text('footer','Introduksjonstekst','intro',f)+flag('footer','Bruk dekningsområde fra Bedriftsprofil','useBrandArea',f.useBrandArea===true)+flag('footer','Vis kontakttekst','showContact',f.showContact!==false)+text('footer','Kontakttekst','contact',f)+translate(f.configured)+`<p class="sw-note">Skjul tilleggsinformasjon for å fjerne hele mal- og demoteksten i alle språk. Tomt tekstfelt skjuler den valgte teksten på dette språket.</p>`)+swGroup('Forhåndsvisning','image',`<div class="sw-footer-preview">${f.showCopyright!==false?`<span>© ${f.showYear?new Date().getFullYear()+' · ':''}${esc(b.shortName||b.displayName||'')} · ${esc(b.displayName||'')}</span>`:''}${f.showExtra!==false?`<span data-global-extra-preview>${esc(f.extra?.[globalLocale]??f.extra?.[current.site.defaultLanguage]??'')}</span>`:''}</div>`);
   }
  }
  if(isPropertyFeedPage(settingsCategory))body='<div data-property-feed-host></div>';
  if(settingsCategory==='form'){
   const smtp=c.smtp||{},smtpInput=(label,key,value,placeholder='')=>`<div class="field"><label>${esc(label)}</label><input type="text" data-command="contact:update" data-field="smtp.${key}" maxlength="254" value="${esc(value)}" placeholder="${esc(placeholder)}" autocomplete="off"></div>`;
   body=`<p class="sw-contact-intro sw-note">Styrer kontaktskjemaer og SMTP-innstillinger for nettsiden.</p><div class="sw-contact-layout">`+
   swGroup('1. Skjema og personvern','mail',`<div class="sw-contact-pair">`+select('Skjemamodus','contact:update','mode',c.mode||'demo',[{value:'demo',label:'Demo – ingen e-post sendes'},{value:'smtp',label:'Aktivt – PHP/SMTP på webserver'}])+input('Personvernerklæring (HTTPS-adresse)','contact:update','privacyUrl',c.privacyUrl||'',{note:'Må være fylt ut når skjemaet skal brukes på en publisert nettside.'})+`</div><div class="sw-contact-pair sw-contact-company"><div class="field"><label for="sw-contact-company-email">Bedriftens e-post</label><input id="sw-contact-company-email" type="text" readonly value="${esc(b.email||'Ikke angitt')}"></div><div class="sw-action-row"><button type="button" class="btn btn-outline" data-sw-category="profile">Rediger kontaktinformasjon</button></div></div>`)+
   swGroup('2. SMTP-innstillinger','mail',`<div class="sw-contact-pair sw-contact-provider"><div class="field"><label>Leverandørprofil (kun server, port og kryptering)</label><button type="button" class="btn btn-outline" data-sw-action="contact-provider-domene">Domene.no – STARTTLS 587</button></div><p class="sw-note">Bruk SMTP fra valgfritt webhotell eller e-postleverandør. Innstillingene lagres per nettsted, mens passordet krypteres lokalt og er aldri en del av prosjekt-ZIP eller offentlig nettside.</p></div><div class="sw-contact-endpoint">`+smtpInput('SMTP-server','host',smtp.host||'','smtp.dittdomene.no')+smtpInput('Port','port',smtp.port||587,'587')+
     select('Kryptering','contact:update','smtp.encryption',smtp.encryption||'starttls',[{value:'starttls',label:'STARTTLS (typisk 587)'},{value:'smtps',label:'SSL/TLS (typisk 465)'}])+`</div>`+
     smtpInput('SMTP-brukernavn','username',smtp.username||'','kontakt@dittdomene.no')+
     `<div class="sw-contact-pair">`+smtpInput('Avsenderadresse','from',smtp.from||b.email||'','kontakt@dittdomene.no')+smtpInput('Mottakeradresse','to',smtp.to||b.email||'','post@dittdomene.no')+`</div>`+
     `<section class="sw-contact-secret"><div class="sw-contact-pair sw-contact-password"><div class="field"><label for="sw-smtp-password">SMTP-passord / app-passord</label><input type="password" id="sw-smtp-password" data-contact-password maxlength="4096" placeholder="Lagre nytt passord" autocomplete="new-password"></div>
      <p class="sw-note" role="status" data-contact-password-status>Kontrollerer lokal kryptert lagring …</p></div>
      <div class="sw-action-row"><button class="btn btn-primary" type="button" data-sw-action="contact-password-save">Lagre passord sikkert</button><button class="btn btn-outline" type="button" data-sw-action="contact-password-clear">Fjern lagret passord</button></div></section>`)+
   swGroup('3. Testing og verifisering','mail',`<div class="sw-contact-test-grid"><section class="sw-contact-test"><h4>Lokal test fra denne PC-en</h4><p class="sw-note">Kontrollerer SMTP-tilkobling og autentisering fra denne PC-en, ikke fra webhotellet.</p><div class="sw-action-row"><button class="btn btn-outline" type="button" data-sw-action="contact-test">Test lokal SMTP-tilkobling</button><button class="btn btn-primary" type="button" data-sw-action="contact-test-send">Send lokal testmelding</button></div></section>
      <section class="sw-contact-test"><h4>Publisert kontaktskjema – webhotellet</h4><p class="sw-note" data-contact-live-status role="status">Kontrollerer status …</p><p class="sw-note">Test fra nettsiden er en ekte innsending. Bekreft mottak i innboksen. En lokal SMTP-test bekrefter ikke webhotellet.</p><div class="sw-action-row"><button class="btn btn-outline" type="button" data-sw-action="contact-live-test">Kontroller PHP-endepunkt</button><button class="btn btn-primary" type="button" data-sw-action="contact-live-send">Send test fra nettsiden</button></div></section></div><p class="sw-note sw-contact-save-note">Lokal test kan kjøres i demomodus uten å lagre prosjektet. Lagre før testing fra webhotellet.</p>`)+
   swGroup('4. Installasjon på webhotellet','mail',`<p class="sw-note">Koble til nettstedets SFTP/FTPS-profil under Server Manager først. Kun privat SMTP-konfigurasjon oppdateres; nettsiden må være publisert.</p><div class="sw-contact-install"><div class="field"><label>Aktiv serverprofil</label><input type="text" readonly data-contact-server-name value="Kontrollerer status …"></div><div class="field"><label>Kontomappe utenfor webrot</label><input type="text" readonly data-contact-account value="" autocomplete="off"></div><div class="field"><label>Offentlig webrot</label><select data-contact-web disabled><option value="">–</option><option value="www">www</option><option value="public">public</option><option value="public_html">public_html</option></select></div></div><div class="sw-action-row"><button type="button" class="btn btn-outline" data-sw-action="contact-repair" disabled>Installer/reparer SMTP</button><button type="button" class="btn btn-outline" data-sw-action="contact-refresh">Oppdater serverstatus</button></div><p class="sw-note" data-contact-server-status role="status">Kontrollerer status …</p>
      <details class="sw-smtp-help sw-contact-help" open><summary>Publisering og sikkerhet</summary><p class="sw-note">Direkte publisering over SFTP/FTPS installerer konfigurasjonen sikkert i kontomappen utenfor webrot. Manuell ZIP-eksport tar aldri med passord. Malen må inneholde komplett PHPMailer-bibliotek. WSET kontrollerer dette før generering. Test det publiserte skjemaet etter installasjon. Kontroll av PHP-endepunktet er ikke en SMTP-test. OAuth/API-leverandører krever egen integrasjon.</p></details>`)+`</div>`;
  }
  if(settingsCategory==='security'){
   const enabled=current.site.websiteSecurity?.enabled===true;
   body=swGroup('Website Security','search',`<div class="field-check"><label>Aktiver Website Security</label><input class="switch" type="checkbox" data-security-toggle ${enabled?'checked':''} disabled aria-label="Aktiver Website Security"></div><p class="sw-note" data-security-status>Kontrollerer modul …</p><p class="sw-note">Kontrollerer publiseringspakken ved Generer nettside. WSET eier cacheversjonering fra Security 1.7.0. Serverbeskyttelse installeres separat.</p><h3>Serverbeskyttelse (Apache 2.4)</h3><p class="sw-note">Installer eller reparer separat, også før første publisering. Sikkerhetsheadere og blokkering av sensitive filer kontrolleres via HTTPS. Signert policy kan inkludere HSTS og CSP i rapportmodus; rapportmodus håndhever ikke CSP. Deaktivering av modulen fjerner ikke installerte serverregler; bruk Tilbakefør.</p><div class="field"><label>HTTPS-domene</label><input type="url" data-sec-origin placeholder="https://ditt-domene.no" disabled></div><div class="field"><label>Serverprofil (SFTP)</label><select data-sec-profile disabled><option value="">Velg serverprofil</option></select></div><div class="field"><label>Kontomappe (utenfor webrot)</label><input data-sec-account placeholder="/" disabled></div><div class="field"><label>Offentlig webrot</label><select data-sec-web disabled><option value="www">www/</option><option value="public">public/</option><option value="public_html">public_html/</option></select></div><div class="sw-action-row"><button class="btn btn-primary" data-sec-install disabled>Installer / reparer serverbeskyttelse</button><button class="btn btn-outline" data-sec-rollback disabled>Tilbakefør serverregler</button></div><pre class="sw-note" data-sec-result data-no-translate role="status" style="white-space:pre-wrap;overflow-wrap:anywhere">Ikke kontrollert.</pre><details data-security-detail="server"><summary>Vis full rapport</summary><pre data-security-full="server" style="white-space:pre-wrap;overflow-wrap:anywhere"></pre></details><h3>Siste lokale kontroll</h3><pre data-security-local style="white-space:pre-wrap;overflow-wrap:anywhere"></pre><details data-security-detail="local"><summary>Vis full rapport</summary><pre data-security-full="local" style="white-space:pre-wrap;overflow-wrap:anywhere"></pre></details><h3>Publisert nettsted</h3><button class="btn btn-outline" data-security-verify disabled>Kontroller publisert nettsted</button><pre data-security-live style="white-space:pre-wrap;overflow-wrap:anywhere"></pre><details data-security-detail="live"><summary>Vis full rapport</summary><pre data-security-full="live" style="white-space:pre-wrap;overflow-wrap:anywhere"></pre></details>`);
  }
  if(settingsCategory==='analytics'){
   const enabled=current.site.websiteAnalytics?.enabled===true;
   body=`<div class="sw-assistant-activation"><div class="field-check"><label>Aktiver Website Analytics</label><input class="switch" role="switch" type="checkbox" data-analytics-toggle ${enabled?'checked':'disabled'} aria-label="Aktiver Website Analytics"></div><span class="sw-assistant-state">${enabled?'PÅ':'AV'}</span></div><p class="sw-note" data-wa-module-status>Kontrollerer modul …</p>`+((current.site.websiteAnalytics?.realEstate===true||current.site.sitePages?.some(p=>p.id==='properties'&&p.enabled!==false))?`<div class="sw-assistant-activation"><div class="field-check"><label>Eiendomsstatistikk</label><input class="switch" role="switch" type="checkbox" data-analytics-estate ${current.site.websiteAnalytics?.realEstate?'checked':''} disabled aria-label="Aktiver eiendomsstatistikk"></div></div><p class="sw-note">Krever Analytics v1.1.0. Generer og publiser på nytt for å aktivere.</p>`:'')+((current.site.smartAssistant?.enabled===true||current.site.websiteAnalytics?.assistant===true)?`<div class="sw-assistant-activation"><div class="field-check"><label>AI-analyse</label><input class="switch" role="switch" type="checkbox" data-analytics-assistant ${current.site.websiteAnalytics?.assistant?'checked':''} disabled aria-label="Aktiver AI-analyse"></div></div><p class="sw-note">Krever Analytics v1.2.0 og aktiv Smart Assistant. Generer og publiser på nytt.</p>`:'')+`<div class="sw-assistant-activation"><div class="field-check"><label>Henvendelser og engasjement</label><input class="switch" role="switch" type="checkbox" data-analytics-conversion ${current.site.websiteAnalytics?.conversion?'checked':''} disabled aria-label="Aktiver henvendelser"></div></div><p class="sw-note">Krever Analytics v1.3.0. Generer og publiser på nytt.</p>`+((current.site.websiteAnalytics?.furniture===true||current.site.sitePages?.some(p=>p.id==='furniture'&&p.enabled!==false))?`<div class="sw-assistant-activation"><div class="field-check"><label>Møbler & interiør – statistikk</label><input class="switch" role="switch" type="checkbox" data-analytics-furniture ${current.site.websiteAnalytics?.furniture?'checked':''} disabled aria-label="Aktiver møbelstatistikk"></div></div><p class="sw-note">Krever Website Analytics med støtte for møbelstatistikk. Sporer katalog, pakkevisninger, karusellklikk og klikk på tilbudsknappen etter samtykke.</p>`:'')+swGroup('Servertilkobling','search',`<div class="wset-register-status" data-wa-auto-status aria-live="polite">Kontrollerer serverstatus …</div><details data-wa-manual><summary>Serveroppsett og gjenoppretting</summary><div class="field"><label>HTTPS-domene</label><input type="url" data-wa-origin placeholder="https://ditt-domene.no" disabled></div><div class="field"><label>Serverprofil (SFTP / FTPS)</label><select data-wa-profile disabled><option value="">Velg serverprofil</option></select></div><div class="field"><label>Kontomappe (utenfor webrot)</label><input data-wa-account placeholder="/" disabled></div><div class="field"><label>Offentlig webrot</label><select data-wa-web disabled><option value="www">www/</option><option value="public">public/</option><option value="public_html">public_html/</option></select></div><p class="sw-note" data-wa-install-status></p><button class="btn btn-primary" data-sw-action="analytics-provision" disabled>Installer og etabler tilkobling / reparer</button><button class="btn btn-outline" data-sw-action="analytics-recover" disabled>Koble til eksisterende Analytics</button><button class="btn btn-outline" data-sw-action="analytics-reinstall" disabled>Opprett ny Analytics-installasjon</button><button class="btn btn-outline" data-sw-action="analytics-verify" disabled>Kontroller servertilkobling</button><p class="sw-note" data-wa-verified role="status">Kontrollerer status …</p><p class="sw-note">Installer eller reparer Analytics separat før eller etter nettstedspublisering. Kun nye eller endrede Analytics-filer og nødvendig privat konfigurasjon overføres. SQLite initialiseres via HTTPS. Eksisterende database beholdes. Etter PC-bytte eller tapt lesenøkkel: velg Koble til eksisterende Analytics for å gjenopprette rapporttilgang uten å publisere nettsiden. Ved manuell ZIP-publisering kan privat konfigurasjon fortsatt lagres under Avanserte innstillinger etter generering. Ved sentral samtykkeprovider er innsamling blokkert inntil gyldig samtykke på publisert nettsted. Gjennomgå samtykke og personvernerklæring før produksjon.</p></details><details><summary>Avanserte innstillinger</summary><button class="btn btn-outline" data-sw-action="analytics-configure" disabled>Registrer kun domene</button><p class="sw-note">Manuell eksport kun ved ekstern publisering. MySQL/MariaDB krever ferdig konfigurert database. Ikke erstatt eksisterende privat config.php manuelt.</p><button class="btn btn-outline" data-sw-action="analytics-config-file" disabled>Lagre privat serverkonfigurasjon</button></details>`);
  }
  if(settingsCategory==='assistant'){
   const advancedOpen=host.querySelector('.sw-assistant-advanced')?.open===true;
   let conversation='',shortcuts='',functions='',server='',previewPanel='',localeControl='';
   const id=assistant.identity?.schema==='wset-assistant-identity-v1'?assistant.identity:null;
   const presets={standard:{name:assistant.displayName||'Smart Assistant',tone:'neutral',color:'#e4eae9'},alba:{name:'Alba',tone:'warm',color:'#e9b775'},luna:{name:'Luna',tone:'casual',color:'#c5c6e7'},clara:{name:'Clara',tone:'professional',color:'#a9d7cf'},custom:{name:assistant.displayName||'Smart Assistant',tone:'neutral',color:'#e4eae9'}};
   const profile=id&&Object.hasOwn(presets,id.profile)?id.profile:'legacy',preset=presets[profile]||presets.standard;
   if(!current.site.languages.some(l=>l.code===assistantLocale))assistantLocale=current.site.defaultLanguage;
   const lang=assistantLocale, fallback=current.site.defaultLanguage, localized=(k)=>id?.[k]?.[lang]??id?.[k]?.[fallback]??'';
   const name=id?.name||preset.name, color=/^#[0-9a-f]{6}$/i.test(id?.accent||'')?id.accent:preset.color;
   const opts=(items)=>items.map(([value,label])=>({value,label}));
   const action='assistant:identity',localExtra=`data-settings-locale="${esc(lang)}"`;
   const field=(label,k,max,textarea=false)=>input(label,action,k,id?.[k]?.[lang]||'',{localized:true,textarea,max,extra:localExtra});
   const m=selected[4],moduleState=m.selectionValid?(assistant.enabled===true?'active':'inactive'):assistant.enabled===true?'enabled-missing':m.selection?'invalid':'unselected';
   const moduleHeader=window.wsetModuleManagement.settingsHeader({...m,presentation:{...m.presentation,state:moduleState}});
   const projectName=current.site.brand?.displayName||current.root.split(/[\\/]/).filter(Boolean).at(-1)||'Nettsted';
   const activation=`<section class="mm-ws-activation"><label class="mm-ws-toggle"><span><strong>Aktiver på nettstedet</strong><small>${esc(projectName)}</small></span><input type="checkbox" role="switch" class="switch" data-command="assistant:update" data-field="enabled" aria-label="Aktiver Smart Assistant" ${assistant.enabled===true?'checked':'disabled'}></label><p class="sw-note" data-assistant-availability hidden></p></section>`;
   body='';
   if(assistant.enabled===true){
   const runtime=assistant.runtimeProfile||'legacy',category=current.template?.category||'',suggested=category==='property'?'Real Estate':'Generic Business';
   const capNames=[['website.pages','Nettsideinformasjon'],['website.services','Tjenester'],['website.staff','Ansatte'],['website.faq','FAQ'],['website.contact','Kontakt'],['navigation','Navigasjon'],['catalogue.search','Katalogsøk'],['catalogue.detail','Detaljvisning'],['catalogue.compare','Sammenligning'],['catalogue.recommend','Anbefalinger'],['catalogue.map','Kart'],['catalogue.enquiry','Forespørsler'],['catalogue.alternatives','Alternative søk']];
   const industry=assistant.industry||'auto';const estate=runtime==='legacy'&&assistantExperienceReady||runtime==='real-estate'||(runtime==='auto'&&(industry==='real-estate'||(industry==='auto'&&category==='property')));
   const universalRenderer=current.rendererHints?.universalAssistantTest===true;
   const runtimeFields=select('Bransjeprofil','assistant:runtime','profile',runtime,opts([['legacy','Kompatibilitetsmodus (eksisterende)'],...(universalRenderer?[['auto','Automatisk fra prosjektkategori'],...(category==='property'?[['real-estate','Real Estate – eiendom']]:[]),['generic-business','Generic Business – generell bedrift']]:runtime!=='legacy'?[[runtime,'Eksisterende universell profil (ikke godkjent for denne malen)']]:[])]));
   const industryField=runtime!=='legacy'?select('Prosjektbransje','assistant:runtime','industry',industry,opts([['auto','Automatisk fra mal'],['real-estate','Eiendom'],['business','Generell bedrift'],['craft','Håndverk'],['travel','Reiseliv'],['restaurant','Restaurant'],['hospitality','Overnatting'],['automotive','Bil'],['commerce','Handel']])):'';
   const capabilities=runtime!=='legacy'||assistantExperienceReady?`<div class="sw-assistant-capabilities">${capNames.filter(([k])=>estate||!k.startsWith('catalogue.')).map(([k,label])=>check(estate&&k==='catalogue.search'?'Eiendomssøk':estate&&k==='catalogue.detail'?'Eiendomsdetaljer':label,'assistant:runtime',k,!assistant.runtimeCapabilities||assistant.runtimeCapabilities.includes(k))).join('')}</div>`:'';
   const identitySelect=select('Identitetsprofil',action,'profile',profile,opts([['legacy','Eksisterende / uten profil'],['standard','Smart Assistant'],['alba','Alba – varm'],['luna','Luna – uformell'],['clara','Clara – profesjonell'],['custom','Egendefinert']]));
   const reserve=input('Standardnavn (reserve)','assistant:update','displayName',assistant.displayName||'Smart Assistant',{max:70});
   const advancedFields=profile==='legacy'?reserve:reserve+swGrid(input('Minste responstid (ms)',action,'minResponseMs',String(id.minResponseMs??850),{max:4,note:'0–1500 ms.'})+check('Animert skriveindikator',action,'typing',id.typing!==false));
   if(profile==='legacy')body+=swGroup('Identitet og personlighet','chat',identitySelect+`<p class="sw-note">Velg en identitetsprofil for å konfigurere avatar, stil og samtaletekster.</p>`);
   else{
    const draft=pendingAssistantShortcuts&&sameProject(pendingAssistantShortcuts.scope)&&pendingAssistantShortcuts.locale===lang?pendingAssistantShortcuts:null;const rows=draft?.rows??id.shortcuts?.[lang],mode=draft?'custom':Array.isArray(rows)?rows.length?'custom':'hidden':'default';
    body+=swGroup('Identitet og personlighet','chat',swGrid(identitySelect+input('Visningsnavn (valgfritt)',action,'name',id.name||'',{max:70,note:`Standard: ${preset.name}`})+select('Kommunikasjonsstil',action,'tone',id.tone||'',opts([['','Profilens standard'],['neutral','Nøytral'],['warm','Vennlig'],['casual','Uformell'],['professional','Profesjonell']]))+input('Avatarfarge (hex)',action,'accent',id.accent||'',{max:7,note:`Standard: ${preset.color}`}))+`<div class="sw-assistant-media">${mediaChoice('Avatar / profilbilde',{kind:'assistant'},'avatar',id.avatar||'','portrait',{allowEmpty:true,uploadLabel:'Last opp avatar'})}</div>`);
    const languages=allLocales().map(l=>`<option value="${esc(l.code)}" ${l.code===lang?'selected':''}>${esc(l.name)}</option>`).join('');
    const welcome=localized('welcome').replaceAll('{name}',name)||'Profilens innebygde velkomst vises i nettsideforhåndsvisningen.';
    const previewRows=assistantPreviewShortcuts(lang);const shortcutLimit=assistantExperienceReady?8:Math.max(4,rows?.length||0);
    const shortcutFields=renderAssistantShortcutCards(rows||[],mode,shortcutLimit,capNames,estate,lang,assistant);
    localeControl=`<div class="field sw-assistant-locale"><label for="sw-assistant-locale">Nettstedsspråk for samtaletekster</label><select id="sw-assistant-locale">${languages}</select></div>`;
    conversation=swGroup('Språk og samtale','chat',field('Undertittel','subtitle',100)+field('Velkomstmelding','welcome',500,true)+`<p class="sw-note">Bruk {name} for assistentens navn. Tomme felt bruker reserveteksten.</p>`+(lang!==fallback?`<button type="button" class="btn btn-outline" data-sw-action="assistant-translate" ${settingsBusy?'disabled':''}>Oversett manglende assistenttekster</button>`:''));
    shortcuts=swGroup('Hurtigvalg','chat',select('Visning av hurtigvalg',action,'shortcutMode',mode,opts([['default','Bruk standard / reserve'],['hidden','Skjul alle'],['custom','Egne hurtigvalg']]),`data-localized="1" ${localExtra}`)+shortcutFields);
    const preview=`<div class="sw-assistant-preview"><div class="sw-assistant-head"><div class="sw-assistant-avatar" style="background:${color}">${id.avatar?`<img src="${esc(current.previewBase+id.avatar)}" alt="">`:esc(profile==='standard'?'✦':name.slice(0,1).toUpperCase())}</div><div><strong>${esc(name)}</strong><small>${esc(localized('subtitle')||'AI-assistent')}</small></div></div><div class="sw-assistant-body"><p>${esc(welcome)}</p>${Array.isArray(previewRows)?previewRows.map(r=>`<span data-no-translate>${esc(r.label)}</span>`).join(''):'<small>Standard hurtigvalg</small>'}</div></div><p class="sw-note">Lokal illustrasjon, ingen live API-kall.</p>`;
    previewPanel=preview;
   }
   functions=swGroup('Bransje og funksjoner','chat',swGrid(runtimeFields+industryField)+capabilities+(runtime==='legacy'&&!assistantExperienceReady?info('Individuell funksjonsstyring er ikke tilgjengelig i ordinær driftsmodus med denne modulversjonen. Eksisterende funksjonalitet er beholdt.'): '')+(runtime!=='legacy'?info(universalRenderer?'Universell testmodus. Direkte serverpublisering er blokkert. Samtale er alltid aktiv. FAQ og generell produktkatalog er ikke tilgjengelige fra denne rendereren.':'Denne rendereren er ikke godkjent for universell testeksport. Velg kompatibilitetsmodus.'):'') );
   body+=`<details class="sw-group sw-assistant-advanced" ${advancedOpen?'open':''}><summary>${swIcon('chat')}Avanserte innstillinger</summary><div class="sw-group-body">${advancedFields}</div></details>`;
   }
   const enabled=assistant.enabled===true;
   if(!enabled)assistantTab='general';
   const tabs=[['general','Generelt'],['conversation','Språk og samtale'],['shortcuts','Hurtigvalg'],['functions','Funksjoner'],['server','Serverinstallasjon']];
   const profileNote='<p class="sw-note">Velg en identitetsprofil under Generelt for å konfigurere samtaletekster og hurtigvalg.</p>';
   const panel=(key,content)=>`<section id="sw-assistant-panel-${key}" role="tabpanel" aria-labelledby="sw-assistant-tab-${key}" data-assistant-panel="${key}" ${assistantTab===key?'':'hidden'}>${content}</section>`;
   body=`<div class="sw-assistant-workspace mm-ws">${moduleHeader}${activation}<div class="sw-assistant-tabs mm-localized-tabs" role="tablist" aria-label="Smart Assistant">${tabs.map(([key,label])=>`<button type="button" role="tab" id="sw-assistant-tab-${key}" aria-controls="sw-assistant-panel-${key}" aria-selected="${assistantTab===key}" data-assistant-tab="${key}" class="btn btn-outline" ${!enabled&&key!=='general'?'disabled':''}>${esc(label)}</button>`).join('')}</div>${localeControl}<div class="sw-assistant-layout ${previewPanel?'has-preview':''}"><div class="sw-assistant-panels">${panel('general',body)}${panel('conversation',conversation||profileNote)}${panel('shortcuts',shortcuts||profileNote)}${panel('functions',functions)}${panel('server',`<div data-assistant-deployment-host></div><p class="sw-note" data-assistant-deployment-empty>Serverinstallasjon er tilgjengelig når en kompatibel, godkjent modul er aktivert.</p>`)}</div>${previewPanel?`<aside class="sw-assistant-preview-column"><h3>Forhåndsvisning</h3>${previewPanel}</aside>`:''}</div><div class="sw-assistant-footer"><button class="btn btn-primary" type="button" data-sw-action="assistant-save">Lagre endringer</button></div></div>`;
  }
  if(settingsCategory==='seo'){
   const p=current.site.sitePages.find(p=>p.id===settingsPage)||current.site.sitePages[0];settingsPage=p?.id||'';if(!current.site.languages.some(l=>l.code===settingsLocale))settingsLocale=current.site.defaultLanguage;
   const opts=(items,value)=>items.map(x=>`<option value="${esc(x.value)}" ${x.value===value?'selected':''}>${esc(x.label)}</option>`).join('');const langs=allLocales().map(l=>({value:l.code,label:l.name}));const targets=langs.filter(l=>l.value!==settingsLocale);if(!targets.some(l=>l.value===settingsTarget))settingsTarget=targets[0]?.value||'';
   const seoField=(label,key,textarea=false)=>input(label,'page:update',key,p?.[key]?.[settingsLocale]||'',{localized:true,textarea,max:2000,extra:`data-page-id="${esc(settingsPage)}" data-settings-locale="${esc(settingsLocale)}" aria-label="${esc(label)}"`});
   body=swGroup('Metadata per side','search',swGrid(`<div class="field"><label for="sw-seo-page">Nettside</label><select id="sw-seo-page">${opts(pages().map(x=>({value:x.id,label:local(x.title)})),settingsPage)}</select></div><div class="field"><label for="sw-seo-locale">Språk</label><select id="sw-seo-locale">${opts(langs,settingsLocale)}</select></div>`)+seoField('SEO-tittel','seoTitle')+seoField('SEO-beskrivelse','seoDescription',true)+`<p class="sw-note">Tomme felt bruker malens standardmetadata. Nettstedets eksisterende noindex-policy endres ikke.</p>`+(targets.length?`<div class="sw-seo-translate"><div class="field"><label for="sw-seo-target">Oversett til</label><select id="sw-seo-target">${opts(targets,settingsTarget)}</select></div><button class="btn btn-outline" data-sw-action="translate" ${settingsBusy?'disabled':''}>Oversett manglende SEO-tekst</button></div>`:''));
  }
  renderShell(body);
  if(categoryAllowed(selected)&&isPropertyFeedPage(settingsCategory)){void mountPropertyFeeds(host.querySelector('[data-property-feed-host]'));}
  // Legacy module settings (e.g. Smart Assistant) use the same server UI as universal modules.
  if(selected[4]?.presentation.settings.kind==='legacy'&&!['security','analytics'].includes(settingsCategory)){
   const scope=projectScope(),category=settingsCategory,main=host.querySelector('.sw-main');
   const deploymentHost=category==='assistant'?main.querySelector('[data-assistant-deployment-host]'):main;
   window.wsetModuleManagement.mountDeployment(deploymentHost,{api,module:selected[4],project:{id:current.projectId,name:current.site.brand?.displayName},alive:()=>sameProject(scope)&&area==='settings'&&settingsCategory===category&&main.isConnected,canRun:()=>feature('modules.manage')});
   if(category==='assistant'&&deploymentHost?.querySelector('[data-mm-deployment]'))main.querySelector('[data-assistant-deployment-empty]').hidden=true;
  }
  if(settingsCategory==='form'){
   const scope=projectScope(),indicator=host.querySelector('[data-contact-password-status]');
   api.contactSecretStatus().then(status=>{if(!sameProject(scope)||!indicator?.isConnected)return;indicator.textContent=status.hasPassword?'SMTP-passord lagret kryptert på denne PC-en.':status.secureStorage?'Ingen SMTP-passord lagret på denne PC-en.':'Sikker passordlagring er ikke tilgjengelig på denne maskinen.';}).catch(error=>{if(indicator?.isConnected)indicator.textContent=error.message;});
   const live=host.querySelector('[data-contact-live-status]'),repair=host.querySelector('[data-sw-action="contact-repair"]'),refresh=host.querySelector('[data-sw-action="contact-refresh"]'),serverName=host.querySelector('[data-contact-server-name]'),account=host.querySelector('[data-contact-account]'),web=host.querySelector('[data-contact-web]'),reason=host.querySelector('[data-contact-server-status]');
   const alive=()=>sameProject(scope)&&indicator?.isConnected&&area==='settings'&&settingsCategory==='form';
   const tr=s=>window.cbpmDesignerUi?.translate(s)||s;const put=(el,s)=>{if(el.textContent!==s)el.textContent=s;};
   let pending=false,timer=null;
   async function syncServer(){if(!alive()||pending)return;clearTimeout(timer);pending=true;try{
    // The same IPC snapshot used by Server Manager; independent of HTTPS/report state.
    const s=await api.serverStatus();if(!alive())return;
    const p=s.profiles.find(x=>x.id===s.profileId),connected=s.connected&&!!p,secure=connected&&['sftp','ftps'].includes(p.protocol),configured=secure&&!!p.accountRoot&&['www','public','public_html'].includes(p.webRoot);
    serverName.value=connected?p.name+' · '+p.protocol.toUpperCase():tr(s.connected?'Ukjent serverprofil':'Ikke tilkoblet');account.value=connected?p.accountRoot||'':'';web.value=connected?p.webRoot||'':'';
    delete repair.dataset.profileId;if(configured)repair.dataset.profileId=p.id;
    const msg=!connected?(s.connected?'Ukjent serverprofil':'Koble til serveren under Server Manager.'):!secure?'SMTP-installasjon krever SFTP eller FTPS.':s.busy?'Serveroperasjon pågår.':!configured?'Definer kontomappe og offentlig webrot under Server Manager → Tilkoblinger.':'Serverprofil klar. Installasjonsmål kontrolleres før overføring.';
    repair.disabled=!configured||s.busy||repair.dataset.running==='true';put(reason,tr(msg));
   }catch{if(alive()){serverName.value=tr('Serverstatus utilgjengelig');account.value='';web.value='';delete repair.dataset.profileId;repair.disabled=true;put(reason,tr('Kunne ikke hente serverstatus. Prøv Oppdater serverstatus.'));}}finally{pending=false;if(alive())timer=setTimeout(syncServer,1500);}}
   refresh.addEventListener('click',()=>void syncServer());void syncServer();
   if(typeof api.contactLiveStatus==='function')api.contactLiveStatus().then(status=>{if(!alive())return;put(live,status.verificationUnavailable?tr('Kunne ikke hente verifikasjonsstatus.'):(status.origin||tr('Registrer HTTPS-domene i prosjektinformasjonen.'))+' · '+(status.report?contactReportText(status.report)+' · '+new Date(status.report.at).toLocaleString():tr('Ikke verifisert')));}).catch(()=>{if(alive())put(live,tr('Kunne ikke hente verifikasjonsstatus.'));});

  }
  if(selected[4]?.presentation.settings.kind==='universal'){window.wsetModuleManagement.mount(host.querySelector('[data-settings-module-host]'),{api,toast,settingsModule:selected[4].id,onProject:next=>{if(next?.projectSession===current?.projectSession){current=next;updateTop();}}});return;}
  if(settingsCategory==='security'){
   const scope=projectScope(),toggle=host.querySelector('[data-security-toggle]'),button=host.querySelector('[data-security-verify]');
   const sec=k=>host.querySelector('[data-sec-'+k+']'),install=sec('install'),rollback=sec('rollback'),profile=sec('profile'),origin=sec('origin'),account=sec('account'),web=sec('web');let securityState=null,running=false;
   const buttons=()=>{const a=securityState,ready=!!a&&!running&&!a.server?.busy&&!!profile.value&&!!origin.value.trim()&&!!account.value.trim();install.disabled=!ready||!a.enabled||!a.selected||a.selected.version==='1.6.0';rollback.disabled=!ready;};
   const defaults=()=>{const a=securityState,p=a?.server?.profiles.find(x=>x.id===profile.value),accountPath=p?.accountRoot||'/';account.value=accountPath;web.value=p?.webRoot||'www';account.readOnly=true;web.disabled=true;buttons();};
   const tr=s=>window.cbpmDesignerUi?.translate(s)||s;
   const presentation=window.wsetSecurityReportView;
   const reports=()=>{const a=securityState;if(!a||!sameProject(scope)||!toggle.isConnected)return;
    const target={origin:origin.value.trim(),profileId:profile.value,accountRoot:account.value.trim(),webRoot:web.value};
    for(const [kind,r,node] of [['local',a.local,host.querySelector('[data-security-local]')],['live',a.live,host.querySelector('[data-security-live]')],['server',a.provision,sec('result')]]){
     const details=host.querySelector('[data-security-detail="'+kind+'"]'),full=host.querySelector('[data-security-full="'+kind+'"]');
     node.textContent=presentation.summary(kind,r,a.evidence?.[kind],{readError:a.reportReadErrors?.includes(kind),target:kind==='server'?target:null});
     details.hidden=!r;if(details.open&&r)full.textContent=presentation.detail(r);
    }
    host.querySelector('[data-security-status]').textContent=a.selected?tr('Valgt modul')+' '+a.selected.version+' · '+(a.origin||tr('HTTPS-domene ikke registrert')):tr('Importer og velg Website Security under Moduler.');
   };
   securityPresentation=reports;
   for(const kind of ['local','live','server'])host.querySelector('[data-security-detail="'+kind+'"]').ontoggle=()=>{if(toggle.isConnected)reports();};
   const configure=a=>{securityState=a;const profiles=a.server?.profiles||[];profile.replaceChildren(new Option(tr('Velg serverprofil'),''),...profiles.map(p=>new Option(p.name+' · '+p.protocol.toUpperCase()+' · '+p.host,p.id)));profile.value=profiles.find(p=>p.id===a.provision?.profileId)?.id||profiles.find(p=>p.id===a.server?.profileId)?.id||(profiles.length===1?profiles[0].id:'');origin.value=a.provision?.origin||a.origin||'';for(const field of [profile,origin,account,web])field.disabled=!!a.server?.busy;defaults();reports();};
   profile.onchange=()=>{defaults();reports();};origin.oninput=account.oninput=web.onchange=()=>{buttons();reports();};
   const runProvision=async action=>{running=true;buttons();for(const field of [profile,origin,account,web])field.disabled=true;try{const invoke=progressId=>api.securityProvision({action,origin:origin.value.trim(),profileId:profile.value,accountRoot:account.value.trim(),webRoot:web.value,progressId});const result=await (window.wsetDeploymentProgress?.run({api,kind:'security',name:origin.value.trim(),invoke})??invoke());if(result?.started)toast(action==='install'?'Serverbeskyttelse installert og verifisert.':'Serverregler tilbakeført.');}catch(e){toast(e.message,true);}finally{running=false;await refresh();}};
   install.onclick=()=>runProvision('install');rollback.onclick=()=>runProvision('rollback');
   const refresh=async()=>{try{const a=await api.securityStatus();if(!sameProject(scope)||!toggle.isConnected)return;toggle.disabled=!a.selected&&!a.enabled;button.disabled=!a.enabled||!a.selected||!a.origin;configure(a);}catch(e){if(toggle.isConnected){host.querySelector('[data-security-status]').textContent=e.message;for(const node of [host.querySelector('[data-security-local]'),host.querySelector('[data-security-live]'),sec('result')])node.textContent=tr('Rapporten kunne ikke leses.');}}};
   toggle.onchange=async()=>{toggle.disabled=true;try{const next=await api.securityEnable(toggle.checked);if(sameProject(scope)){current=next;renderAll();}}catch(e){toast(e.message,true);if(sameProject(scope))renderSettingsWorkspace();}};
   button.onclick=async()=>{button.disabled=true;try{await (window.wsetDeploymentProgress?.run({api,kind:'verify',name:'Website Security',invoke:progressId=>api.securityVerify({progressId})})??api.securityVerify());}catch(e){toast(e.message,true);}finally{await refresh();}};void refresh();
  }
  if(settingsCategory==='analytics'){
   const scope=projectScope(),toggle=host.querySelector('[data-analytics-toggle]');Promise.resolve(integrationTask).then(()=>api.analyticsStatus?.()).then(a=>{if(!sameProject(scope)||!toggle?.isConnected)return;toggle.disabled=!a.enabled&&!a.selected;host.querySelector('[data-wa-module-status]').textContent=a.selected?'Valgt Website Analytics '+a.selected.version:'Importer og velg godkjent Website Analytics under Oversikt → Moduler.';const estate=host.querySelector('[data-analytics-estate]');if(estate)estate.disabled=!estate.checked&&(!a.enabled||!a.selected?.capabilities?.includes('real_estate')||!current.site.sitePages?.some(p=>p.id==='properties'&&p.enabled!==false));const ai=host.querySelector('[data-analytics-assistant]');if(ai)ai.disabled=!ai.checked&&(!a.enabled||!a.selected?.capabilities?.includes('smart_assistant')||current.site.smartAssistant?.enabled!==true);const furniture=host.querySelector('[data-analytics-furniture]');if(furniture)furniture.disabled=!furniture.checked&&(!a.enabled||!a.selected?.capabilities?.includes('furniture')||!current.site.sitePages?.some(p=>p.id==='furniture'&&p.enabled!==false));const conversion=host.querySelector('[data-analytics-conversion]');if(conversion)conversion.disabled=!conversion.checked&&(!a.enabled||!a.selected?.capabilities?.includes('conversion'));const origin=host.querySelector('[data-wa-origin]');origin.value=a.origin||a.suggestedOrigin||'';origin.disabled=!a.enabled||!a.selected||a.configured;host.querySelector('[data-sw-action=analytics-configure]').disabled=origin.disabled;host.querySelector('[data-sw-action=analytics-config-file]').disabled=!a.enabled||!a.configured||!!a.recoveredReportScopes;host.querySelector('[data-sw-action=analytics-verify]').disabled=!a.enabled||!a.configured;const v=a.verification,installation=v?.installation,auto=host.querySelector('[data-wa-auto-status]'),manual=host.querySelector('[data-wa-manual]'),autoError=integrationAnalytics?.error;auto.innerHTML=`<div><strong>${!a.enabled?'Deaktivert':v?.state==='verified'&&!autoError?'Tilkoblet':'Krever oppmerksomhet'}</strong></div><div>${esc(a.origin||a.suggestedOrigin||'HTTPS-domene ikke registrert')}</div><div>${esc(autoError||(v?.state==='verified'?'API og database verifisert':v?.message||'Ikke verifisert'))}</div><div>${v?.at?'Sist kontrollert: '+esc(new Date(v.at).toLocaleString('nb-NO')):''}</div>`;manual.open=!!(a.enabled&&(autoError||v?.state!=='verified'));const profile=host.querySelector('[data-wa-profile]'),account=host.querySelector('[data-wa-account]'),web=host.querySelector('[data-wa-web]'),profiles=(a.server?.profiles||[]).filter(p=>['sftp','ftps'].includes(p.protocol));profile.innerHTML='<option value="">Velg serverprofil</option>'+profiles.map(p=>`<option value="${esc(p.id)}">${esc(p.name)} · ${esc(p.protocol.toUpperCase())} · ${esc(p.host)}</option>`).join('');profile.value=profiles.find(p=>p.id===installation?.profileId)?.id||profiles.find(p=>p.id===a.server?.profileId)?.id||(profiles.length===1?profiles[0].id:'');const defaults=()=>{const p=profiles.find(p=>p.id===profile.value),accountPath=p?.accountRoot||'/';account.value=accountPath;web.value=p?.webRoot||'www';account.readOnly=true;};defaults();const provision=host.querySelector('[data-sw-action=analytics-provision]'),recover=host.querySelector('[data-sw-action=analytics-recover]'),ready=a.enabled&&!!a.selected&&!a.server?.busy;profile.disabled=!ready;account.disabled=!ready;web.disabled=true;provision.textContent=installation?.runtimeVersion&&a.selected?.version&&installation.runtimeVersion!==a.selected.version?'Oppdater Analytics':installation?.filesInstalled||v?.state==='verified'?'Kontroller / reparer Analytics':'Installer / reparer Analytics';const update=()=>{const blocked=!ready||!origin.value.trim()||!profile.value||!account.value.trim();provision.disabled=blocked||!!a.recoveryRequired;recover.disabled=blocked;host.querySelector('[data-sw-action=analytics-reinstall]').disabled=blocked||v?.backend==='mysql';};profile.onchange=()=>{defaults();update();};account.oninput=origin.oninput=update;update();host.querySelector('[data-wa-install-status]').textContent=(a.recoveredReportScopes?'Gjenopprettet rapporttilgang. Analytics kan vedlikeholdes med verifisert servertilgang. Full publisering krever originalprosjektet. ': '')+(!profiles.length?'Opprett en SFTP- eller FTPS-profil under Server Manager.':installation?.filesInstalled?(installation.runtimeVersion?'Sist filverifisert Analytics-versjon: '+installation.runtimeVersion+'.':'Analytics-filer installert ved siste installasjon.'):installation?'Installasjon ikke fullført.':'Installasjon ikke bekreftet.')+' · Sikker filtilkobling: '+(installation?.transferVerified?'sist godkjent':a.server?.connected&&a.server.profileId===profile.value?'valgt profil er tilkoblet':'ikke verifisert')+' · Database/API: '+(v?.state==='verified'?'verifisert': 'ikke verifisert');host.querySelector('[data-wa-verified]').textContent=v?.state==='verified'?'Sist verifisert: '+new Date(v.at).toLocaleString('nb-NO')+' · HTTPS, autentisering og rapportdatabase OK'+(v.accessVerified?' · Anonym og ugyldig nøkkel avvist':' · Tilgangskontroll ikke kontrollert i denne versjonen')+(v.backend?' · '+v.backend:''):v?.state==='failed'?'Siste kontroll feilet: '+v.message:v?.state==='disabled'?'Deaktivert ved siste publisering.':a.recoveryRequired?'Lokal lesenøkkel kan ikke åpnes. Velg Koble til eksisterende Analytics.':'Ikke verifisert på server. Installer eller koble til eksisterende Analytics.';}).catch(e=>{if(toggle?.isConnected)host.querySelector('[data-wa-module-status]').textContent=e.message;});
  }
  if(settingsCategory==='assistant'){
   const toggle=host.querySelector('[data-command="assistant:update"][data-field="enabled"]'),note=host.querySelector('[data-assistant-availability]'),scope=projectScope();
   Promise.resolve().then(()=>api.assistantModuleStatus()).then(module=>{
    if(!sameProject(scope)||!toggle?.isConnected)return;
    const ready=module?.experience===true;if(assistantExperienceReady!==ready&&!pendingAssistantShortcuts){assistantExperienceReady=ready;renderSettingsWorkspace();return;}toggle.disabled=!toggle.checked&&!module;note.hidden=!!module;if(!module)note.textContent='Velg en Smart Assistant-versjon under Oversikt → Moduler.';
   }).catch(error=>{if(!sameProject(scope)||!toggle?.isConnected)return;toggle.disabled=!toggle.checked;note.hidden=false;note.textContent=error.message||'Kontroller valgt versjon under Moduler.';});
  }
 }
 function contactReportText(r){return ({'endpoint-ready':'PHP-endepunkt svarer (e-post ikke testet)','form-accepted':'Skjema rapporterte sendt. Bekreft mottak: '+(r.reference||''),'smtp-failed':'Webhotellet rapporterte feil ved SMTP-sending','backend-unavailable':'Backend, bibliotek eller SMTP-konfigurasjon utilgjengelig','rate-limited':'Innsendingsgrense nådd – ikke gjenta nå','invalid-form':'Testdata ble avvist','missing':'Kontaktskjema mangler','network-unknown':'Nettverksfeil eller ukjent leveringsstatus – ikke gjenta automatisk','unexpected-response':'Uventet svar – ikke verifisert'})[r.state]||'Ikke verifisert';}
 function queueSettingsChange(payload,keep=false){const scope=projectScope();const task=settingsWrite.catch(()=>false).then(()=>sameProject(scope)?change(payload,{keepSettingsForm:keep}):false);settingsWrite=task;void task.then(()=>{if(settingsWrite===task)settingsWrite=Promise.resolve(true);},()=>{if(settingsWrite===task)settingsWrite=Promise.resolve(true);});return task;}
 function updateAssistantSettingsPreview(){if(!current||area!=='settings'||settingsCategory!=='assistant')return;const a=current.site.smartAssistant?.identity||{},preview=$('settings-workspace').querySelector('.sw-assistant-preview');if(preview){const p={alba:'Alba',luna:'Luna',clara:'Clara'},name=a.name||p[a.profile]||current.site.smartAssistant.displayName||'Smart Assistant',l=assistantLocale,f=current.site.defaultLanguage;preview.querySelector('.sw-assistant-head strong').textContent=name;preview.querySelector('.sw-assistant-head small').textContent=a.subtitle?.[l]??a.subtitle?.[f]??'AI-assistent';preview.querySelector('.sw-assistant-body p').textContent=(a.welcome?.[l]??a.welcome?.[f]??'Profilens innebygde velkomst vises i nettsideforhåndsvisningen.').replaceAll('{name}',name);const avatar=preview.querySelector('.sw-assistant-avatar');if(!avatar.querySelector('img'))avatar.textContent=a.profile==='standard'?'✦':name.slice(0,1).toUpperCase();avatar.style.background=a.accent||({alba:'#e9b775',luna:'#c5c6e7',clara:'#a9d7cf'}[a.profile]||'#e4eae9');const body=preview.querySelector('.sw-assistant-body');body.querySelectorAll('span,small').forEach(x=>x.remove());const rows=assistantPreviewShortcuts(l);if(Array.isArray(rows)){for(const row of rows){const el=document.createElement('span');el.textContent=row.label;el.dataset.noTranslate='';body.append(el);}}else{const el=document.createElement('small');el.textContent='Standard hurtigvalg';body.append(el);}const mode=$('settings-workspace').querySelector('[data-field=shortcutMode]');if(mode&&!pendingAssistantShortcuts)mode.value=Array.isArray(a.shortcuts?.[l])?(a.shortcuts[l].length?'custom':'hidden'):'default';}}
 function assistantShortcutSuggestions(locale){
  const data={no:[['Finn min drømmebolig','Hjelp meg med å finne en bolig som passer mine ønsker.'],['Boliger under €300 000','Vis tilgjengelige boliger under 300 000 euro.'],['Sammenlign boliger','Hjelp meg med å sammenligne boliger.'],['Utforsk områder','Fortell meg om områdene på Costa Blanca.'],['Kontakt en megler','Jeg ønsker å komme i kontakt med en megler.']],en:[['Find my dream home','Help me find a property that meets my needs.'],['Homes under €300,000','Show available properties below 300,000 euros.'],['Compare properties','Help me compare properties.'],['Explore areas','Tell me about the areas on the Costa Blanca.'],['Contact an agent','I would like to contact a real estate agent.']],es:[['Encuentra mi casa ideal','Ayúdame a encontrar una vivienda que se adapte a mis necesidades.'],['Viviendas por menos de 300.000 €','Muestra viviendas disponibles por menos de 300.000 euros.'],['Comparar viviendas','Ayúdame a comparar viviendas.'],['Explorar zonas','Cuéntame sobre las zonas de la Costa Blanca.'],['Contactar con un agente','Quiero contactar con un agente inmobiliario.']]};return (data[locale]||[]).map(([label,message],i)=>({label,message,...(assistantExperienceReady?{capability:['catalogue.search','catalogue.search','catalogue.compare','website.pages','website.contact'][i]}:{})}));
 }
 function assistantShortcutDraft(locale=assistantLocale){const d=pendingAssistantShortcuts;return d&&sameProject(d.scope)&&d.locale===locale?d:null;}
 function assistantPreviewShortcuts(locale){const a=current.site.smartAssistant||{},id=a.identity||{};return (assistantShortcutDraft(locale)?.rows??id.shortcuts?.[locale]??id.shortcuts?.[current.site.defaultLanguage])?.filter(r=>r.label&&r.message&&r.enabled!==false&&(!r.capability||!a.runtimeCapabilities||a.runtimeCapabilities.includes(r.capability)));}
 function assistantShortcutRows(){return structuredClone(assistantShortcutDraft()?.rows??current.site.smartAssistant?.identity?.shortcuts?.[assistantLocale]??[]).filter(r=>r.label||r.message);}
 function shortcutCapabilityLabel(key,capNames,estate){return key?(estate&&key==='catalogue.search'?'Eiendomssøk':estate&&key==='catalogue.detail'?'Eiendomsdetaljer':capNames.find(([k])=>k===key)?.[1]||key):'Ingen';}
 function renderAssistantShortcutCards(rows,mode,limit,capNames,estate,locale,assistant){
  rows=rows.filter(r=>r.label||r.message);const custom=mode==='custom',full=rows.length>=limit;
  const cards=rows.map((r,i)=>{const blocked=r.capability&&assistant.runtimeCapabilities&&!assistant.runtimeCapabilities.includes(r.capability);return `<article class="sw-quick-card" data-quick-index="${i}"><div class="sw-quick-order"><span class="sw-quick-grip" draggable="true" data-quick-drag="${i}" title="Dra for å endre rekkefølge" aria-hidden="true">⠿</span>${assistantExperienceReady?`<input class="switch" role="switch" type="checkbox" data-quick-enabled="${i}" aria-label="Aktiver hurtigvalg" ${r.enabled!==false?'checked':''}>`:''}</div><div class="sw-quick-copy"><strong data-no-translate>${esc(r.label)}</strong><p data-no-translate>${esc(r.message)}</p>${assistantExperienceReady?`<small class="sw-quick-binding">Tilknyttet funksjon: <b>${esc(shortcutCapabilityLabel(r.capability,capNames,estate))}</b></small>${blocked?'<small class="sw-quick-blocked">Skjult – funksjonen er deaktivert</small>':''}`:''}</div><div class="sw-quick-buttons"><button type="button" class="btn btn-outline" data-shortcut-edit="${i}">Rediger</button><button type="button" class="btn btn-outline" data-shortcut-clear="${i}">Fjern</button><div class="sw-quick-arrows"><button type="button" class="btn btn-outline" data-shortcut-move="-1" data-shortcut-index="${i}" aria-label="Flytt opp" title="Flytt opp" ${i===0?'disabled':''}>↑</button><button type="button" class="btn btn-outline" data-shortcut-move="1" data-shortcut-index="${i}" aria-label="Flytt ned" title="Flytt ned" ${i===rows.length-1?'disabled':''}>↓</button></div></div></article>`}).join('');
  return `<div class="sw-assistant-shortcuts"><p class="sw-note">Hurtigvalg er ferdige knapper kunden kan bruke for å starte en samtale.</p><div class="sw-quick-toolbar"><small class="sw-quick-count"><b>${rows.length}</b> / ${limit} <span>hurtigvalg opprettet</span></small><div class="sw-quick-add"><button type="button" class="btn btn-outline" data-sw-action="assistant-shortcut-suggestions" ${full||!assistantShortcutSuggestions(locale).length?'disabled':''}>Legg til fra forslag</button><button type="button" class="btn btn-primary" data-sw-action="assistant-shortcut-new" ${full?'disabled':''}>Opprett eget hurtigvalg</button></div></div>${!custom?`<p class="sw-note">${mode==='hidden'?'Hurtigvalg er skjult for dette språket.':'Standard / reservevalg brukes for dette språket.'}</p>`:cards||'<p class="sw-quick-empty">Ingen egne hurtigvalg ennå.</p>'}<p class="sw-note">Hurtigvalg lagres med Lagre endringer.</p></div>`;
 }
 function setAssistantShortcutRows(rows){pendingAssistantShortcuts={scope:projectScope(),locale:assistantLocale,rows};updateTop();renderSettingsWorkspace();}
 function openAssistantShortcutDialog(kind,index,rows){
  const scope=projectScope(),locale=assistantLocale,a=current.site.smartAssistant||{},estate=assistantExperienceReady||a.runtimeProfile==='real-estate';const row=rows[index]||{},suggestions=assistantShortcutSuggestions(locale),limit=assistantExperienceReady?8:Math.max(4,rows.length);if(kind!=='edit'&&rows.length>=limit)return;
  const caps=[['website.pages','Nettsideinformasjon'],['website.services','Tjenester'],['website.staff','Ansatte'],['website.faq','FAQ'],['website.contact','Kontakt'],['navigation','Navigasjon'],['catalogue.search','Katalogsøk'],['catalogue.detail','Detaljvisning'],['catalogue.compare','Sammenligning'],['catalogue.recommend','Anbefalinger'],['catalogue.map','Kart'],['catalogue.enquiry','Forespørsler'],['catalogue.alternatives','Alternative søk']];
  if(row.capability&&!caps.some(([k])=>k===row.capability))caps.push([row.capability,row.capability==='conversation'?'Samtale':row.capability]);
  const dialog=document.createElement('dialog');dialog.className='sw-quick-dialog';dialog.setAttribute('aria-labelledby','sw-quick-dialog-title');
  dialog.innerHTML=`<form><h3 id="sw-quick-dialog-title">${kind==='edit'?'Rediger hurtigvalg':kind==='suggestions'?'Legg til fra forslag':'Opprett eget hurtigvalg'}</h3>${kind==='suggestions'?`<label>Velg fra forslag<select name="preset" required><option value="">Velg</option>${suggestions.map((r,i)=>`<option data-no-translate value="${i}">${esc(r.label)}</option>`).join('')}</select></label>`:''}<label>Knappetekst<input name="label" type="text" maxlength="80" required value="${esc(row.label||'')}"><small>Teksten kunden ser på knappen.</small></label><label>Melding<textarea name="message" rows="3" maxlength="200" required>${esc(row.message||'')}</textarea><small>Meldingen som sendes til assistenten.</small></label>${assistantExperienceReady?`<label>Tilknyttet funksjon<select name="capability"><option value="">Ingen</option>${caps.map(([k])=>`<option value="${esc(k)}" ${row.capability===k?'selected':''}>${esc(shortcutCapabilityLabel(k,caps,estate))}</option>`).join('')}</select><small>Hurtigvalget skjules hvis funksjonen er deaktivert.</small></label>`:''}<div class="sw-quick-dialog-actions"><button type="button" class="btn btn-outline" data-quick-cancel>Avbryt</button><button class="btn btn-primary" type="submit">${kind==='edit'?'Bruk endringer':'Legg til hurtigvalg'}</button></div></form>`;
  document.body.append(dialog);const form=dialog.querySelector('form'),label=form.elements.label,message=form.elements.message,cap=form.elements.capability;
  form.elements.preset?.addEventListener('change',()=>{const v=form.elements.preset.value,r=v===''?null:suggestions[Number(v)];if(r){label.value=r.label;message.value=r.message;if(cap)cap.value=r.capability||'';}});
  for(const field of [label,message])field.addEventListener('input',()=>field.setCustomValidity(''));
  dialog.querySelector('[data-quick-cancel]').onclick=()=>dialog.close();dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  form.addEventListener('submit',e=>{e.preventDefault();for(const f of [label,message]){if(!f.value.trim()){f.setCustomValidity('Fyll ut feltet.');f.reportValidity();return;}}if(!sameProject(scope)||locale!==assistantLocale||settingsCategory!=='assistant'){dialog.close();return;}const text=message.value.trim().replace(/\s*\r?\n\s*/g,' ');for(const [f,v] of [[label,label.value.trim()],[message,text]]){if(/[<>\u0000-\u001f\u007f]/.test(v)){f.setCustomValidity(window.cbpmDesignerUi?.translate('Feltet inneholder ugyldige tegn.')||'Feltet inneholder ugyldige tegn.');f.reportValidity();return;}}const next={...row,label:label.value.trim(),message:text};if(cap){if(cap.value)next.capability=cap.value;else delete next.capability;}if(kind==='edit')rows[index]=next;else rows.push(next);dialog.close();setAssistantShortcutRows(rows);});
  dialog.showModal();(form.elements.preset||label).focus();
 }
 async function commitAssistantShortcuts(){
  const draft=pendingAssistantShortcuts;if(!draft||!sameProject(draft.scope))return true;
  const rows=draft.rows.filter(r=>r.label||r.message);if(rows.some(r=>!r.label||!r.message)){toast('Fyll ut både knappetekst og melding, eller tøm begge feltene.',true);return false;}
  if(!await queueSettingsChange({action:'assistant:identity',field:'shortcuts',locale:draft.locale,value:rows},true))return false;
  if(pendingAssistantShortcuts===draft)pendingAssistantShortcuts=null;
  updateTop();updateAssistantSettingsPreview();if(!rows.length&&area==='settings'&&settingsCategory==='assistant')renderSettingsWorkspace();return true;
 }
 async function settingsFieldChanged(e){const n=e.target;if(n.closest('[data-settings-module-host]'))return;
  if(n.matches('[data-quick-enabled]')){const rows=assistantShortcutRows(),r=rows[Number(n.dataset.quickEnabled)];if(r){r.enabled=n.checked;setAssistantShortcutRows(rows);}return;}
  if(settingsCategory==='assistant'&&pendingAssistantShortcuts&&sameProject(pendingAssistantShortcuts.scope)){
   if(n.dataset.field==='shortcutMode'&&n.value!=='custom'){pendingAssistantShortcuts=null;updateTop();}
   else if(!await commitAssistantShortcuts()){renderSettingsWorkspace();return;}
  }
  if(n.matches('[data-analytics-estate]')){const scope=projectScope();n.disabled=true;try{const next=await api.analyticsEstate(n.checked);if(sameProject(scope)){current=next;renderAll();}}catch(e){toast(e.message,true);if(sameProject(scope))renderSettingsWorkspace();}return;}
  if(n.matches('[data-analytics-furniture]')){const scope=projectScope();n.disabled=true;try{const next=await api.analyticsFurniture(n.checked);if(sameProject(scope)){current=next;renderAll();}}catch(e){toast(e.message,true);if(sameProject(scope))renderSettingsWorkspace();}return;}
  if(n.matches('[data-analytics-conversion]')){const scope=projectScope();n.disabled=true;try{const next=await api.analyticsConversion(n.checked);if(sameProject(scope)){current=next;renderAll();}}catch(e){toast(e.message,true);if(sameProject(scope))renderSettingsWorkspace();}return;}
  if(n.matches('[data-analytics-assistant]')){const scope=projectScope();n.disabled=true;try{const next=await api.analyticsAssistant(n.checked);if(sameProject(scope)){current=next;renderAll();}}catch(e){toast(e.message,true);if(sameProject(scope))renderSettingsWorkspace();}return;}
  if(n.matches('[data-analytics-toggle]')){const scope=projectScope();n.disabled=true;try{if(!n.checked&&!await window.wsetConfirm.ask({title:'Deaktiver Website Analytics',message:'Generer og publiser på nytt med WSET for å deaktivere innsamling på serveren. Eksisterende statistikk beholdes.',buttons:['Avbryt','Deaktiver'],cancelId:0,type:'warning'})){n.checked=true;return;}const next=await api.analyticsEnable(n.checked);if(sameProject(scope)){current=next;if(n.checked){await Promise.resolve(integrationTask);if(sameProject(scope))void startServerIntegration({retry:true});}else integrationAnalytics=null;renderAll();}}catch(e){toast(e.message,true);if(sameProject(scope))renderSettingsWorkspace();}finally{if(n.isConnected)n.disabled=false;}return;}
  if(['sw-global-locale','sw-global-doc'].includes(n.id)){const value=n.value;if(await settingsWrite&&area==='settings'){if(n.id==='sw-global-locale')globalLocale=value;else globalDoc=value;renderSettingsWorkspace();}return;}
  if(n.id==='sw-assistant-locale'){const value=n.value;if(await settingsWrite&&area==='settings'){assistantLocale=value;renderSettingsWorkspace();}return;}
  if(['sw-seo-page','sw-seo-locale','sw-seo-target'].includes(n.id)){const id=n.id,value=n.value;if(!await settingsWrite||area!=='settings')return;if(id==='sw-seo-page')settingsPage=value;if(id==='sw-seo-locale')settingsLocale=value;if(id==='sw-seo-target')settingsTarget=value;renderSettingsWorkspace();return;}
  if(n.dataset.designChoose==='global'){globalDesignRole=n.value;renderSettingsWorkspace();return;}
  if(n.dataset.designProperty){await queueSettingsChange(designCommand(n));return;}
  if(n.dataset.mediaTarget){const target=JSON.parse(n.dataset.mediaTarget);await queueSettingsChange(n.value?{action:'media:assign',target,field:n.dataset.mediaField,src:n.value}:{action:'media:clear',target,field:n.dataset.mediaField});return;}
  const cmd=eventPayload(n);if(!cmd)return;if(cmd.action==='global-content:update'){cmd.section=n.dataset.globalSection;cmd.id=n.dataset.globalId;const keep=n.matches('input[type=text],textarea');if(await queueSettingsChange(cmd,keep)&&keep&&area==='settings'){const g=current.site.globalContent||{},f=g.footer||current.globalDefaults?.footer||{},d=g.legal?.documents?.[globalDoc];const v=(o,k)=>o?.[k]?.[globalLocale]??o?.[k]?.[current.site.defaultLanguage]??'';const legal=$('settings-workspace').querySelector('.sw-legal-preview');if(legal&&d){legal.querySelector('summary').textContent=v(d,'title')||'Dokument';legal.querySelector('p:last-child').textContent=v(d,'body');}const footer=$('settings-workspace').querySelector('.sw-footer-preview');if(footer){const old=footer.querySelector('[data-global-extra-preview]');if(old)old.textContent=v(f,'extra');}}return;}if(cmd.action==='assistant:identity'){if(cmd.field==='shortcutMode'&&cmd.value==='custom'){setAssistantShortcutRows(assistantShortcutRows());return;}const keep=n.matches('input[type=text],textarea');if(await queueSettingsChange(cmd,keep)&&keep&&area==='settings'&&settingsCategory==='assistant'){updateAssistantSettingsPreview();}return;}if(cmd.action==='assistant:update'&&cmd.field==='enabled')cmd.value=cmd.value===true||cmd.value==='true';await queueSettingsChange(cmd,n.matches('input[type=text],textarea'));
 }
 async function settingsClicked(e){if(e.target.closest('[data-settings-module-host],[data-property-feed-host]'))return;const b=e.target.closest('button');if(!b||b.disabled)return;const root=current.root,ds={...b.dataset};
  if(settingsCategory==='assistant'&&(ds.shortcutMove!==undefined||ds.shortcutClear!==undefined||ds.shortcutEdit!==undefined||['assistant-shortcut-new','assistant-shortcut-suggestions'].includes(ds.swAction))){
   const rows=assistantShortcutRows();if(ds.shortcutEdit!==undefined||ds.swAction){openAssistantShortcutDialog(ds.shortcutEdit!==undefined?'edit':ds.swAction==='assistant-shortcut-suggestions'?'suggestions':'new',Number(ds.shortcutEdit),rows);return;}
   if(ds.shortcutClear!==undefined){const i=Number(ds.shortcutClear);if(!rows[i])return;rows.splice(i,1);}
   else{const i=Number(ds.shortcutIndex),j=i+Number(ds.shortcutMove);if(i<0||j<0||i>=rows.length||j>=rows.length)return;[rows[i],rows[j]]=[rows[j],rows[i]];}
   setAssistantShortcutRows(rows);return;
  }
  if(ds.assistantTab&&settingsCategory==='assistant'){
   const scope=projectScope();if(!await commitContextField()||!sameProject(scope)||settingsCategory!=='assistant')return;
   assistantTab=ds.assistantTab;const h=$('settings-workspace');for(const tab of h.querySelectorAll('[data-assistant-tab]')){const active=tab.dataset.assistantTab===assistantTab;tab.setAttribute('aria-selected',String(active));}for(const panel of h.querySelectorAll('[data-assistant-panel]'))panel.hidden=panel.dataset.assistantPanel!==assistantTab;return;
  }
  if(ds.swAction==='assistant-save'){ $('save-btn').click();return; }
  if(ds.swAction==='contact-refresh')return; // handled by the mounted contact status panel
  if(ds.swAction==='contact-provider-domene'){
   const scope=projectScope();b.disabled=true;try{for(const [key,value] of Object.entries({host:'mail1.no1.essentialhosting.net',port:'587',encryption:'starttls'})){if(!sameProject(scope))return;if(!await queueSettingsChange({action:'contact:update',field:'smtp.'+key,value},true))return;}toast('Domene.no-profil valgt. Kontroller servernavn mot ditt abonnement. Lagre prosjektet.');}finally{if(sameProject(scope))renderSettingsWorkspace();}return;
  }
  if(['contact-live-test','contact-live-send','contact-repair'].includes(ds.swAction)){
   const scope=projectScope(),host=$('settings-workspace'),target=ds.swAction==='contact-repair'?{profileId:ds.profileId,accountRoot:host.querySelector('[data-contact-account]').value.trim(),webRoot:host.querySelector('[data-contact-web]').value}:null;b.disabled=true;b.dataset.running='true';try{if(!await settingsWrite||!sameProject(scope))return;if(current.dirty)throw Error('Lagre først nettsideprosjektet.');if(ds.swAction==='contact-repair'){const result=await api.contactRepair(target);if(result?.started)toast('Privat SMTP-konfigurasjon installert. Test publisert kontaktskjema.');}else{const result=await api.contactLiveTest(ds.swAction==='contact-live-send');if(result)toast(contactReportText(result),!['endpoint-ready','form-accepted'].includes(result.state));}}catch(e){toast(e.message,true);}finally{if(sameProject(scope)&&area==='settings'&&settingsCategory==='form')renderSettingsWorkspace();}return;
  }
  if(['contact-password-save','contact-password-clear','contact-test','contact-test-send'].includes(ds.swAction)){
   const scope=projectScope(),field=$('settings-workspace').querySelector('[data-contact-password]');b.disabled=true;
   try{
    if(ds.swAction==='contact-password-save'){
     if(!field?.value)throw Error('Skriv inn SMTP-passordet.');await api.contactSecretSave(field.value);field.value='';toast('SMTP-passord lagret kryptert på denne PC-en.');
    }else if(ds.swAction==='contact-password-clear'){
     if(!await window.wsetConfirm.ask({title:'Fjern SMTP-passord',message:'Slette det lokalt lagrede SMTP-passordet for denne nettsiden?',buttons:['Avbryt','Fjern'],cancelId:0,type:'warning'}))return;
     await api.contactSecretClear();toast('Lokalt SMTP-passord fjernet.');
    }else{
     if(!await settingsWrite||!sameProject(scope))return;
     const result=await api.contactTest(ds.swAction==='contact-test-send');if(!sameProject(scope))return;const method=['PLAIN','LOGIN'].includes(result.authentication)?' (AUTH '+result.authentication+')':'';toast((result.sent?'Lokal SMTP-test akseptert. Kontroller innboksen.':'SMTP-kryptering og autentisering fra denne PC-en fungerer. Webhotellet er ikke testet.')+method);
    }
   }catch(error){toast(error.message||String(error),true);}finally{if(sameProject(scope)&&area==='settings'&&settingsCategory==='form')renderSettingsWorkspace();}
   return;
  }
  if(!await commitContextField()||area!=='settings'||current.root!==root)return;
  if(['analytics-configure','analytics-config-file','analytics-verify','analytics-provision','analytics-recover','analytics-reinstall'].includes(ds.swAction)){const scope=projectScope();b.disabled=true;try{if(ds.swAction==='analytics-recover'){const h=$('settings-workspace'),val=k=>h.querySelector('[data-wa-'+k+']').value;const invoke=progressId=>api.analyticsRecover({origin:val('origin'),profileId:val('profile'),accountRoot:val('account').trim(),webRoot:val('web'),progressId});const result=await (window.wsetDeploymentProgress?.run({api,kind:'analytics',name:val('origin'),invoke})??invoke());if(result?.started)toast('Analytics-tilgang gjenopprettet. Historiske data er tilgjengelige. Oppdater statistikken under Analyse.');}else if(['analytics-provision','analytics-reinstall'].includes(ds.swAction)){const h=$('settings-workspace'),val=k=>h.querySelector('[data-wa-'+k+']').value;const invoke=progressId=>api.analyticsProvision({origin:val('origin'),profileId:val('profile'),accountRoot:val('account').trim(),webRoot:val('web'),progressId,reinstall:ds.swAction==='analytics-reinstall'});const result=await (window.wsetDeploymentProgress?.run({api,kind:'analytics',name:val('origin'),invoke})??invoke());if(result?.started)toast(result.verification?.state==='verified'?(result.installedVersion?'Analytics '+result.installedVersion+' verifisert. Eksisterende data og konfigurasjon beholdt.':'Analytics installert og API/database verifisert. Generer og publiser nettsiden ved behov.'):result.verification?.message||'Analytics installert, men API ikke verifisert.',result.verification?.state!=='verified');}else if(ds.swAction==='analytics-configure')await api.analyticsConfigure($('settings-workspace').querySelector('[data-wa-origin]').value);else if(ds.swAction==='analytics-verify'){const result=await (window.wsetDeploymentProgress?.run({api,kind:'verify',name:'Website Analytics',invoke:progressId=>api.analyticsVerify({progressId})})??api.analyticsVerify());toast(result.state==='verified'?'Analytics API og database verifisert.':result.message,result.state!=='verified');}else if(await api.analyticsConfigFile())toast('Privat konfigurasjon lagret for manuell installasjon.');}catch(e){toast(e.message,true);}finally{if(sameProject(scope)&&area==='settings'){integrationAnalytics=null;renderSettingsWorkspace();}}return;}
  if(ds.swCategory){if(lockedCategories.has(ds.swCategory)&&!await ensureEditing())return;settingsCategory=ds.swCategory;renderSettingsWorkspace();$('settings-workspace').scrollTop=0;return;}
  if(ds.swBrandClear&&settingsCategory==='identity'&&['logoUrl','lightLogoUrl','footerLogoUrl','faviconUrl'].includes(ds.swBrandClear)){await queueSettingsChange({action:'media:clear',target:{kind:'brand'},field:ds.swBrandClear});return;}
  if(ds.designReset!==undefined){await queueSettingsChange(designCommand(b,true));return;}
  if(ds.openMediaSrc){await openMediaBySrc(ds.openMediaSrc);return;}
  if(ds.uploadMediaTarget){await chooseFieldMedia(ds);return;}
  if(['global-translate','global-retranslate'].includes(ds.swAction)&&!settingsBusy){const overwrite=ds.swAction==='global-retranslate';if(overwrite&&!await window.wsetConfirm.ask({title:'Erstatt oversettelser',message:'Erstatt eksisterende oversettelser for dette dokumentet / denne bunnteksten på valgt språk?',buttons:['Avbryt','Erstatt'],cancelId:0,type:'warning'}))return;if(current?.root!==root||area!=='settings')return;const from=current.site.defaultLanguage,to=globalLocale,category=settingsCategory,id=globalDoc;if(from===to)return;const keys=(category==='legal'?['title','body'].map(f=>`content.global.${id}.${f}`):['extra','intro','contact'].map(f=>`content.global.footer.${f}`));settingsBusy=true;renderSettingsWorkspace();try{const [a,d]=await Promise.all([api.languageEntries(from),api.languageEntries(to)]),items=[];for(const key of keys){const sourceText=a.entries.find(x=>x.key===key)?.value,expected=d.entries.find(x=>x.key===key)?.value;if(sourceText?.trim()&&expected!==undefined&&(overwrite||!expected.trim())){const result=await api.translateContent({source:from,target:to,text:sourceText});items.push({key,sourceText,expected,value:result.text});}}if(current?.root!==root||area!=='settings')return;if(!await commitContextField())return;if(!items.length){toast('Ingen manglende tekster å oversette.');return;}if(await queueSettingsChange({action:'language:auto-translate',source:from,target:to,items}))toast('Oversettelse lagret. Kontroller innholdet før publisering.');}catch(error){toast(error.message||String(error),true);}finally{settingsBusy=false;if(area==='settings'&&current?.root===root)renderSettingsWorkspace();}return;}
  if(ds.swAction==='assistant-translate'&&!settingsBusy){
   const identity=structuredClone(current.site.smartAssistant?.identity||{}),from=current.site.defaultLanguage,to=assistantLocale;
   if(from===to)return;settingsBusy=true;renderSettingsWorkspace();
   try{const value={};const translate=async text=>(await api.translateContent({source:from,target:to,text})).text;
    for(const key of ['subtitle','welcome','shortcuts']){const text=identity[key]?.[from];if(Object.hasOwn(identity[key]||{},to))continue;
     if(key==='shortcuts'){if(!Array.isArray(text)||!text.length)continue;const rows=[];for(const row of text)rows.push({...row,label:await translate(row.label),message:await translate(row.message)});value[key]={source:text,value:rows};}
     else if(typeof text==='string'&&text.trim())value[key]={source:text,value:await translate(text)};
    }
    if(current?.root!==root||area!=='settings'||settingsCategory!=='assistant')return;
    if(!Object.keys(value).length){toast('Ingen manglende assistenttekster å oversette.');return;}
    if(await queueSettingsChange({action:'assistant:identity',field:'translateMissing',locale:to,value}))toast('Assistenttekstene er oversatt. Kontroller og lagre prosjektet.');
   }catch(error){toast(error.message||String(error),true);}finally{settingsBusy=false;if(area==='settings'&&current?.root===root)renderSettingsWorkspace();}return;
  }
  if(ds.swAction==='translate'&&!settingsBusy){const p=settingsPage,from=settingsLocale,to=settingsTarget;settingsBusy=true;renderSettingsWorkspace();try{const [a,d]=await Promise.all([api.languageEntries(from),api.languageEntries(to)]);const items=[];for(const f of ['seoTitle','seoDescription']){const key=`content.pages.${p}.${f}`,sourceText=a.entries.find(x=>x.key===key)?.value,expected=d.entries.find(x=>x.key===key)?.value;if(sourceText?.trim()&&expected!==undefined&&!expected.trim()){const result=await api.translateContent({source:from,target:to,text:sourceText});items.push({key,sourceText,expected,value:result.text});}}if(current?.root!==root)return;if(!await commitContextField()||current?.root!==root)return;if(!items.length){toast('Ingen manglende SEO-tekster å oversette.');return;}if(await queueSettingsChange({action:'language:auto-translate',source:from,target:to,items}))toast('Oversettelse lagret.');}catch(err){toast(err.message||String(err),true);}finally{settingsBusy=false;if(area==='settings'&&current?.root===root)renderSettingsWorkspace();}}
 }
 function brandInspector(identityOnly=false){
  const b=current.site.brand,light=b.logoUrl||'',dark=b.lightLogoUrl||'';
  const preview=(name,src,isDark)=>`<div class="logo-preview-surface ${isDark?'on-dark':'on-light'}"><span>${esc(name)}</span><div class="logo-preview-content">${src&&b.logoMode!=='text-only'?`<img src="${esc(current.previewBase+src)}" alt="Forhåndsvisning av logo" loading="lazy">`:''}${(b.logoMode!=='logo-only'||!src)?`<strong>${esc(b.shortName||b.displayName||'')}</strong>`:''}</div></div>`;
  let out=identityOnly?'':`<details class="wset-content-group wset-global-design" ${globalDesignOpen?'open':''}><summary>Globalt utseende</summary>${designPanel(true)}</details><div class="group-head"><h3>LOGO OG PROFIL</h3></div>`;
  out+=select('Visning på nettsiden','brand:update','logoMode',b.logoMode||'symbol-text',[{value:'symbol-text',label:'Symbol + firmanavn'},{value:'logo-only',label:'Kun opplastet logo'},{value:'text-only',label:'Kun tekst'}]);
  out+=info('Logoen tilpasses automatisk til toppmeny, mobil og bunntekst uten beskjæring. Velg «Kun opplastet logo» når logoen allerede inneholder firmanavnet.');
  out+='<div class="logo-preview-pair">'+preview('Lys bakgrunn',light,false)+preview('Mørk bakgrunn',dark,true)+preview('Footer',b.footerLogoUrl||'',true)+'</div>';
  for(const [field,title] of [['logoUrl','Logo for lys bakgrunn'],['lightLogoUrl','Logo for mørk bakgrunn'],['footerLogoUrl','Footer-logo']]){
   out+=mediaChoice(title,{kind:'brand'},field,b[field]||'','logo',{allowEmpty:true,uploadLabel:'Last opp logo uten beskjæring',cssClass:'logo-media-choice'});
  }
  out+=mediaChoice('Favicon (nettleserikon)',{kind:'brand'},'faviconUrl',b.faviconUrl||'','favicon',{allowEmpty:true,uploadLabel:'Last opp favicon'});
  return out+info('Hver logoplassering er uavhengig. Originalfilene lagres lokalt.');
 }

 async function refreshLanguageData(){
  if(!current||!current.site.languages.some(l=>l.code===locale))return;
  try{languageData={locale,...await api.languageEntries(locale)}}catch(error){languageData=null;toast(error.message||String(error),true)}
 }
 function languageInspector(){
  const language=current.site.languages.find(l=>l.code===locale);
  if(!language)return info('Velg et språk for å administrere det.');
  const data=languageData?.locale===locale?languageData:null;
  let out=`<div class="group-head"><h3>SPRÅK · ${esc(language.name)}</h3><span class="pill">${esc(locale.toUpperCase())}</span></div>`;
  out+=input('Språknavn','language:update','name',language.name,{extra:`data-language-code="${esc(locale)}"`});
  out+=input('Undertittel','language:update','subtitle',language.subtitle||'',{extra:`data-language-code="${esc(locale)}"`});
  out+=input('Flagg / symbol','language:update','flag',language.flag||'',{extra:`data-language-code="${esc(locale)}"`});
  out+=check('Publiser dette språket','language:update','enabled',language.enabled!==false,{disabled:locale===current.site.defaultLanguage,extra:`data-language-code="${esc(locale)}"`});
  if(data){const r=data.report;out+=`<div class="language-progress"><strong>${r.translated} / ${r.total} oversettelser</strong><span>${r.complete?'Alle nødvendige tekster er fylt ut':r.missing.length+' mangler · språk kan ikke aktiveres ennå'}</span><progress value="${r.translated}" max="${r.total||1}"></progress></div>`;}
  out+='<div class="language-actions"><button type="button" class="btn btn-outline" data-lang-export>↓ Eksporter JSON</button><button type="button" class="btn btn-outline" data-lang-import>↑ Importer JSON</button></div>';
  out+='<p class="field-note">Eksporten inneholder både faste grensesnitttekster og redaksjonelt innhold. Feltet «reference» viser oversettelseskilden; oversett verdiene under «messages».</p>';
  out+='<div class="group-head"><h3>OVERSETTELSER</h3></div>';
  if(data){
   const entries=filterTranslations(data.entries,'','all').sort((a,b)=>Number(!String(b.value||'').trim())-Number(!String(a.value||'').trim()));
   out+=`<div class="language-tools"><input id="language-search" class="language-search" type="search" value="${esc(translationSearch)}" placeholder="Søk etter nøkkel eller tekst …" aria-label="Søk i oversettelser"><label for="translation-filter" class="sr-only">Vis oversettelser</label><select id="translation-filter" aria-label="Filtrer oversettelser"><option value="all" ${translationFilter==='all'?'selected':''}>Alle tekster</option><option value="missing" ${translationFilter==='missing'?'selected':''}>Kun manglende</option></select></div><p id="translation-results" class="filter-results" role="status" aria-live="polite"></p>`;
   out+=`<div id="translation-list">${entries.map(e=>`<div class="language-entry" data-search-text="${esc((e.key+' '+e.source+' '+e.value).toLowerCase())}" data-missing="${!String(e.value||'').trim()}"><label title="${esc(e.key)}">${esc(e.key)}</label><small>${esc(e.source.slice(0,180))}</small><textarea rows="2" data-translation-key="${esc(e.key)}" placeholder="Mangler oversettelse">${esc(e.value)}</textarea></div>`).join('')}</div>`;
  }else out+=info('Laster oversettelseskatalogen …');
  out+='<hr class="separation"><div class="arrow-group"><button class="btn btn-outline" data-move-language="-1">↑ Opp</button><button class="btn btn-outline" data-move-language="1">↓ Ned</button></div>';
  if(locale!==current.site.defaultLanguage)out+='<button type="button" class="danger-button" data-delete-language>Fjern språk fra prosjektet</button>';
  return out;
 }
 function propertyContactPeople(){
  return (current.site.team||[]).filter(p=>p&&p.enabled!==false&&p.isVisible!==false&&p.published!==false&&typeof p.name==='string'&&p.name.trim()).sort((a,b)=>(Number(a.order)||0)-(Number(b.order)||0));
 }
 function propertyContactSelection(){
  const people=propertyContactPeople(),ids=current.site.propertyModules?.contactAgentIds;
  if(Array.isArray(ids))return ids.filter(id=>people.some(p=>p.id===id));
  const first=people.find(p=>p.isSample!==true)||people[0];return first?[first.id]:[];
 }
 function propertyContactFields(){
  const version=String(current.template?.templateVersion||'').match(/^(\d+)\.(\d+)\.(\d+)$/);
  if(current.template?.id!=='property.mediterranean-essence'||!version||Number(version[1])*1000000+Number(version[2])*1000+Number(version[3])<1000104)return '';
  const people=propertyContactPeople(),ids=propertyContactSelection(),ordered=[...ids.map(id=>people.find(p=>p.id===id)),...people.filter(p=>!ids.includes(p.id))];
  const automatic=!Array.isArray(current.site.propertyModules?.contactAgentIds);
  return `<div class="group-head"><h3>Standardmeglere på boligannonser</h3></div><p class="field-note">Velg medarbeidere i ønsket rekkefølge. Valget gjelder boligannonser som bruker standardmeglere. Ingen valgte viser bedriftens kontaktinformasjon.</p>${automatic?'<p class="field-note">Automatisk valg (første synlige medarbeider).</p>':''}${ordered.map(p=>`<div class="field"><label><input type="checkbox" data-property-contact-id="${esc(p.id)}" ${ids.includes(p.id)?'checked':''}> <span data-no-translate>${esc(p.name)}</span>${p.isSample===true?' (DEMO)':''}</label>${ids.includes(p.id)?`<div class="arrow-group"><button type="button" class="btn btn-outline" data-property-contact-move="-1" data-person-id="${esc(p.id)}" ${ids.indexOf(p.id)===0?'disabled':''}>↑ Opp</button><button type="button" class="btn btn-outline" data-property-contact-move="1" data-person-id="${esc(p.id)}" ${ids.indexOf(p.id)===ids.length-1?'disabled':''}>↓ Ned</button></div>`:''}</div>`).join('')}${!people.length?'<p class="field-note">Ingen synlige medarbeidere. Opprett eller aktiver dem under Ansatte.</p>':''}${!automatic?'<button type="button" class="btn btn-outline" data-property-contact-auto>Bruk automatisk valg</button>':''}`;
 }
 function propertyCategoryFields(pane){
  const p=page();if(p?.id!=='properties')return '';
  const categories=propertyView==='all'?propertyCategories:propertyCategories.filter(([id])=>id===propertyView);
  let out='<div class="group-head"><h3>'+ (pane==='settings'?'Vis boligkategorier':'Menynavn')+'</h3></div>';
  for(const [id,name] of categories){
   const m=current.site.propertyModules?.[id]||{},enabled=propertyOn(id),attrs=`data-module-id="${id}"`;
   if(pane==='settings')out+=check(name,'property-module:update','enabled',enabled,{extra:attrs,disabled:p.enabled===false});
   else out+=`<div class="field"><label>${esc(name)} · ${esc(locale.toUpperCase())}</label><input type="text" maxlength="90" data-command="property-module:update" ${attrs} data-field="label" data-localized="true" value="${esc(m.labels?.[locale]||'')}" placeholder="Standardnavn" aria-label="${esc(name)} – menynavn"></div>`;
  }
  if(pane==='settings'){
   out+='<div class="group-head"><h3>Navigasjon</h3></div>';
   for(const [id,name] of categories){const m=current.site.propertyModules?.[id]||{};out+=check('Eget menypunkt – '+name,'property-module:update','showInNavigation',m.showInNavigation!==false,{extra:`data-module-id="${id}"`,disabled:p.enabled===false||!propertyOn(id)});}
  }
  if(pane==='settings')out+=propertyContactFields();
  return out;
 }
 function renderInspector(){
  if(tab==='propertyManager'){propertyManager.renderInspector();return;}
  const p=page(),s=section(),group=tab==='pages'?sectionCollection(p,s):labels[tab]?tab:null,selected=group?record(group):null;
  const title=tab==='pages'?(s?(selected?local(selected.title||selected.head||selected.role)||selected.name||selected.id:sectionLabel(s)):local(p?.title)||'Sider'):tab==='media'?'Mediebibliotek':tab==='brand'?'Bedriftsprofil':tab==='languages'?'Språk og oversettelser':tab==='propertyManager'?'Eiendomsregister':selected?(local(selected.title||selected.head||selected.role)||selected.name||selected.id):labels[tab];
  $('inspector-title').textContent=tab==='pages'&&pageId==='properties'&&propertyView!=='all'?propertyLabel(propertyView):contextualTarget()?(contextualTarget().button?'Rediger knapp':'Rediger tekst'):title;
  $('inspector-subtitle').textContent=tab==='pages'?(s?`${local(p.title)}  ›  ${sectionLabel(s)}${selected?'  ›  '+(local(selected.title||selected.head||selected.role)||selected.name||selected.id):''}`:p.id==='properties'?(propertyView==='all'?'Sideinnstillinger':'Eiendommer › '+propertyLabel(propertyView)):`Sideinnstillinger · ${p.sections.length} seksjoner`):tab==='media'?'Bilder for hele nettstedet.':tab==='languages'?'Oversettelser, språkstatus og JSON-filer.':tab==='propertyManager'?'Lokale XML-filer.':tab==='brand'?'Felles opplysninger for hele nettstedet.':'Rediger valgt oppføring uten å endre seksjonsoppsettet.';
  const segmented=$('inspector-panel-tabs');segmented.hidden=!!contextualTarget()||!(tab==='pages'||labels[tab]);
  if(inspectorPane==='publish')inspectorPane='advanced';
  const imageTab=segmented.querySelector('[data-inspector-pane=images]');imageTab.hidden=tab==='pages'?(!s||(!group&&!['hero','imageText','gallery','template'].includes(s.type))):!['services','projects','team'].includes(tab);
  if(imageTab.hidden&&inspectorPane==='images')inspectorPane='content';
  const appearanceTab=segmented.querySelector('[data-inspector-pane=appearance]');appearanceTab.hidden=tab!=='pages'||!s;if(appearanceTab.hidden&&inspectorPane==='appearance')inspectorPane='content';
  if(!segmented.hidden)segmented.querySelectorAll('[data-inspector-pane]').forEach(b=>{b.classList.toggle('active',b.dataset.inspectorPane===inspectorPane);b.setAttribute('aria-selected',String(b.dataset.inspectorPane===inspectorPane));});
  $('inspector-body').innerHTML=tab==='pages'?pageInspector():tab==='media'?mediaInspector():tab==='brand'?brandInspector():tab==='languages'?languageInspector():collectionInspector();
  if(!segmented.hidden&&inspectorPane==='advanced'){inspectorPane='publish';const visibility=tab==='pages'?pageInspector():collectionInspector();inspectorPane='advanced';$('inspector-body').insertAdjacentHTML('afterbegin',visibility);}
  if(tab==='languages'&&languageData?.locale===locale)applyTranslationFilter();
 }
 function setCanvasMode(mode){
  if(mode!=='utility'||area!=='server')window.wsetServerWorkspace?.unmount?.();
  if(mode!=='utility')$('utility-workspace').querySelector('.wset-sites-tabs')?.remove();
  if(mode!=='settings'){settingsCatalogScope=null;settingsModules=[];++settingsRequest;const feedHost=$('settings-workspace').querySelector('[data-property-feed-host]');if(feedHost)feedHost.replaceChildren();}
  if(area!=='analytics')window.wsetAnalyticsWorkspace?.unmount();
  if(mode!=='media')window.wsetVideoThumbnails?.cancel();
  if(area!=='templates')window.wsetTemplateGallery?.unmount();
  if(area!=='modules')window.wsetModuleManagement?.unmount();
  if(!$('project-library-dialog').open)window.wsetProjectDashboard?.unmount?.();
  if(area!=='furniture')window.wsetFurnitureWorkspace?.unmount?.();
  // One source of truth for visibility; never infer an open project from hidden UI.
  propertyManager.showCanvas(mode==='property');
  $('settings-workspace').hidden=mode!=='settings';$('language-workspace').hidden=mode!=='languages';$('media-workspace').hidden=mode!=='media';$('overview-workspace').hidden=mode!=='overview';$('utility-workspace').hidden=mode!=='utility';
  $('preview-outer').hidden=mode!=='preview';document.querySelector('.canvas-head').hidden=mode!=='preview';document.querySelector('.canvas-foot').hidden=mode!=='preview';
 }
 function renderAll(){if(!current)return;
  if(integrationScope!==projectScope()&&!current.contentOnly&&sessionAccess){void startServerIntegration();}
  if(!areaAllowed(area)||area==='languages'&&!workspaceEditing()){if(area==='languages'){tab='pages';for(const id of ['language-dialog','lw-settings-dialog']){const d=$(id);if(d?.open)d.close();}}area='overview';}
  if(current.contentOnly&&!['overview','furniture','properties','media','server','templates','modules'].includes(area))area='furniture';
  if(!current.site.sitePages.some(p=>p.id===pageId)){propertyView='all';pageId=(current.site.sitePages.find(p=>p.id==='home')||current.site.sitePages[0])?.id;sectionId=null;}
  if(sectionId&&!page()?.sections.some(s=>s.id===sectionId))sectionId=null;
  if(labels[tab]&&!records(tab).some(r=>r.id===recordId))recordId=records(tab)[0]?.id||null;
  updateTop();renderPrimaryNavigation();
  if(utilityAreas.includes(area)){setCanvasMode('utility');renderUtility();return;}
  if(area==='overview'&&current.contentOnly){setCanvasMode('utility');renderUtility();return;}
  if(area==='overview'){setCanvasMode('overview');lastSitesArea='overview';renderSitesTabs($('overview-sites-header'),'overview');setOverviewMode();if(workspaceProtected()&&!workspaceEditing()){++overviewRequest;++healthRequest;renderOperationalOverview();}else renderOverview();return;}
  if(area==='media'){setCanvasMode('media');renderMediaWorkspace();return;}
  if(area==='languages'){setCanvasMode('languages');languageWorkspace?.render(current.site,current.root);return;}
  if(area==='settings'){setCanvasMode('settings');void refreshSettingsWorkspace();return;}
  if(current.contentOnly&&area==='properties'){setCanvasMode('property');tab='propertyManager';renderSidebar();return;}
  setCanvasMode(area==='properties'?'property':'preview');if(area==='properties')tab='propertyManager';renderSidebar();renderInspector();storeContext();
 }
 function previewFocus(scroll=false){
  const group=tab==='pages'?sectionCollection(page(),section()):labels[tab]?tab:null;
  return {kind:'cbpm-editor-focus',sectionId:sectionId||null,collection:group,recordId:group?selectedRecordId(group):null,targetId:contextualTarget()?.id||null,scroll,previewOnly};
 }
 function focusPreview(scroll=false){try{$('site-preview').contentWindow?.postMessage(previewFocus(scroll),current.previewBase)}catch{}}
 function refreshPreview(preserveScroll=true,{reuse=false}={}){
  if(inlineSession&&!inlineSession.committing){const before=previewExpectedUrl;void flushInline().then(ok=>{if(ok&&before===previewExpectedUrl)refreshPreview(preserveScroll,{reuse});});return;}
  if(!current||area!=='website')return;
  const p=page();if(!p)return;
  const category=p.id==='properties'?propertyView:'all';
  const identity={root:current.root,base:current.previewBase,locale,pageId:p.id,category,catalogPreviewSlug:p.id==='furniture'?catalogPreviewSlug:null,site:current.site};
  pendingPreviewScroll=preserveScroll?lastPreviewScroll:0;if(!preserveScroll)lastPreviewScroll=0;
  if(reuse&&previewLoaded&&previewIdentity&&Object.keys(identity).every(k=>identity[k]===previewIdentity[k])){
   focusPreview(false);try{$('site-preview').contentWindow?.postMessage({kind:'cbpm-preview-restore-scroll',y:pendingPreviewScroll},current.previewBase)}catch{}pendingPreviewScroll=0;return;
  }
  previewIdentity=identity;previewLoaded=false;restoringScroll=true;
  previewExpectedUrl=p.id==='furniture'&&catalogPreviewSlug?`${current.previewBase}/${encodeURIComponent(locale)}/${encodeURIComponent(p.slug)}/${encodeURIComponent(catalogPreviewSlug)}/?rev=${++counter}`:`${current.previewBase}/__designer-preview/${encodeURIComponent(locale)}/${encodeURIComponent(p.id)}/?rev=${++counter}${category!=='all'?'&category='+encodeURIComponent(category):''}`;
  clearTimeout(previewReadyTimer);clearTimeout(previewRefreshTimer);updateTop();$('preview-status').textContent='Oppdaterer forhåndsvisning …';
  const expected=previewExpectedUrl,scope=projectScope();
  previewRefreshTimer=setTimeout(()=>{if(!sameProject(scope)||area!=='website'||expected!==previewExpectedUrl)return;$('site-preview').src=expected;
   previewReadyTimer=setTimeout(()=>{if(expected===previewExpectedUrl&&!previewLoaded&&area==='website')$('preview-status').textContent='Forhåndsvisningen svarte ikke. Velg Oppdater for å prøve igjen.';},8000);
  },preserveScroll?80:0);
 }
 async function showContentPreview(group,id){
  if(!await flushInline())return;
  const preferred=groupPage[group];
  const dest=current.site.sitePages.find(p=>p.id===preferred);
  if(dest){if(dest.id!==pageId)lastPreviewScroll=0;propertyView='all';pageId=dest.id;const related=dest.sections.find(s=>sectionCollection(dest,s)===group);sectionId=related?.id||null;}
  if(id){if(tab==='pages')inlineSelection[group]=id;else recordId=id;}
  renderAll();refreshPreview(false);
 }
 async function change(payload,{keepSettingsForm=false,keepServiceNode=null,languageBatch=false}={}){try{
  const before=current.site,root=current.root,scope=projectScope(),epoch=navigationEpoch, inspectorScroll=$('inspector-body').scrollTop;
  const result=await api.change(payload,current.projectSession);if(!sameProject(scope))return false;current=result;
  if(result.selection&&epoch===navigationEpoch){if(pageId!==result.selection.pageId)propertyView='all';pageId=result.selection.pageId;sectionId=result.selection.sectionId;}
  if(payload.action==='template:content-insert'&&epoch===navigationEpoch){
   if(result.templateContentRecord){const {collection,id}=result.templateContentRecord;if(tab==='pages')inlineSelection[collection]=id;else recordId=id;}
   inspectorPane='content';selectedDesignTarget=null;templateEntries=[];
   toast(result.templateContentDraft?'Malinnhold lagt til som utkast.':'Malinnhold lagt til. Husk å lagre.');
  }
  if(payload.action==='collection:duplicate'){
   const group=payload.collection,id=current.site[group].find(x=>!before[group].some(old=>old.id===x.id))?.id;
   if(id){if(tab==='pages')inlineSelection[group]=id;else recordId=id;}
  }
  if(payload.action==='inline:text'&&designTarget()?.id===payload.targetId){selectedDesignTarget.text=String(payload.value);if(selectedDesignTarget.contextual)selectedDesignTarget.expected=null;}
  if(payload.action==='template:text'||payload.action==='inline:text'||(result.selection&&section()?.type==='template'))await loadTemplate();
  if(tab==='languages'&&area!=='languages'&&workspaceEditing())await refreshLanguageData();
  if(!sameProject(scope))return false;
  const brandMedia=payload.action==='media:header-logo'||(['media:assign','media:clear'].includes(payload.action)&&payload.target?.kind==='brand');
  if(!brandMedia&&(payload.action==='template:content-insert'||payload.action.startsWith('media:')||payload.action.startsWith('gallery:')||payload.action.startsWith('project:gallery:')||['dynamicVideo','nordicSlide2','nordicSlide3'].includes(payload.field))){const list=await api.mediaList();if(!sameProject(scope))return false;media=list;}
  if(languageBatch&&payload.action==='language:auto-translate'&&area==='languages'&&epoch===navigationEpoch&&languageWorkspace?.acceptBatch(current.site,payload)){updateTop();return true;}
  if((keepSettingsForm&&area==='settings'&&epoch===navigationEpoch)||(keepServiceNode?.isConnected&&epoch===navigationEpoch)){updateTop();}else renderAll();$('inspector-body').scrollTop=inspectorScroll;refreshPreview();return true;
 }catch(error){toast(error.message||String(error),true);renderAll();return false;}}
 async function undoRedo(direction){if(!await ensureEditing())return;if(area==='furniture'&&!await window.wsetFurnitureWorkspace?.canLeave?.())return;window.wsetFurnitureWorkspace?.resetDraft?.();if(window.wsetPropertyDrafts?.hasPending()){toast('Lagre kladden før du bruker Angre eller Gjør om.',true);return;}if(!current||!await commitContextField()||!await flushInline())return;
  try{current=await (direction==='undo'?api.undo():api.redo());window.wsetPropertyDrafts?.sync();
   if(tab==='languages'&&area!=='languages'&&workspaceEditing())await refreshLanguageData();
   media=await api.mediaList();await loadTemplate();renderAll();if(area==='properties')await propertyManager.refreshLocal();refreshPreview();toast(direction==='undo'?'Endring angret.':'Endring gjenopprettet.');
  }catch(error){toast(error.message||String(error),true)}
 }
 async function loadTemplate(){const request=++templateRequest,s=section(),root=current?.root,selectedPage=pageId,selectedSection=sectionId,selectedLocale=locale;templateEntries=[];if(s?.type==='template'){
   try{const entries=await api.templateTexts({pageId,sectionId,locale});if(request===templateRequest&&current?.root===root&&pageId===selectedPage&&sectionId===selectedSection&&locale===selectedLocale)templateEntries=entries;}catch(error){toast(error.message||String(error),true)}
  }
 }
 async function selectSection(id,selectedText='',collection=null,chosenRecord=null,targetKind='',fieldHint='',imageSrc='',inlineTarget=null,styleable=false,details=null){
  const clickedUrl=previewExpectedUrl;const previousRoot=current?.root;
  if(!await commitContextField()||current?.root!==previousRoot||(details&&clickedUrl!==previewExpectedUrl))return;
  if(inlineSession&&id!==sectionId&&!await flushInline())return;
  const exact=details&&details.id===inlineTarget&&typeof details.expected==='string'&&typeof details.text==='string';
  const token=++selectionEpoch;selectedDesignTarget=exact&&targetKind!=='image'?{root:current.root,pageId,sectionId:id,locale,id:inlineTarget,expected:details.expected,text:details.text,label:details.label,styleable:details.styleable===true,button:details.button===true,computed:details.computed||{},contextual:true}:styleable&&inlineTarget?{root:current.root,pageId,sectionId:id,locale,id:inlineTarget,text:selectedText}:null;designRole=selectedDesignTarget?.styleable===false?'heading':selectedDesignTarget?'element':'heading';
  treeCollapsed=false;sectionId=id;tab='pages';inspectorPane='content';
  if(collection&&chosenRecord&&records(collection).some(r=>r.id===chosenRecord))inlineSelection[collection]=chosenRecord;
  const group=sectionCollection(page(),section());
  if(group&&!chosenRecord&&selectedText.trim().length>=3){
   const text=selectedText.trim().toLocaleLowerCase();
   const matches=records(group).filter(r=>[r.title,r.head,r.body,r.by,r.role,r.name].some(v=>{
    const label=local(v).replace(/<[^>]+>/g,'').trim().toLocaleLowerCase();
    return label===text||(text.length>=5&&label.includes(text));
   }));
   if(matches.length===1)inlineSelection[group]=matches[0].id;
  }
  // Team-card placeholders belong to the website template, not to editable employee records.
  // Clicking a personnel card must open the employee portrait editor, never template-copy overrides.
  if(targetKind==='image'||(group==='team'&&!targetKind))inspectorPane='images';
  const epoch=navigationEpoch,root=current.root;await loadTemplate();if(token!==selectionEpoch||epoch!==navigationEpoch||current?.root!==root||area!=='website'||sectionId!==id)return;renderAll();focusPreview(false);$('pages-list').querySelector('.tree-section-row.active')?.scrollIntoView({block:'nearest'});
  if(contextualTarget()){$('inspector-body').scrollTop=0;return;}
  const fields=[...$('inspector-body').querySelectorAll('textarea[data-field],input[data-field]:not([type=checkbox])')];
  const normalized=v=>decode(String(v||'')).replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
  const hits=fields.filter(f=>normalized(f.value)&&normalized(f.value)===normalized(selectedText));
  const mediaFields=[...$('inspector-body').querySelectorAll('[data-media-target]')];
  const imageMatches=mediaFields.filter(f=>f.value&&f.value===imageSrc);
  const mappedField=inlineTarget?.startsWith('record:')?inlineTarget.split(':').at(-1):inlineTarget?.startsWith('section:')?inlineTarget.split(':').at(-1):null;
  const target=targetKind==='image'?(imageMatches.length===1?imageMatches[0]:mediaFields.length===1?mediaFields[0]:null):mappedField?fields.find(f=>f.dataset.field===mappedField):hits.length===1?hits[0]:fieldHint?fields.find(f=>f.dataset.field===fieldHint):null;
  if(target&&!inlineTarget?.startsWith('template:')){target.scrollIntoView({block:'nearest'});if(!inlineTarget)target.focus({preventScroll:true});return;}
  if(selectedText&&targetKind!=='image'&&group!=='team'){const hits=templateEntries.map((e,i)=>({e,i})).filter(({e})=>normalized(e.original)===normalized(selectedText)||normalized(e.value)===normalized(selectedText));const i=inlineTarget?.startsWith('template:')?templateEntries.findIndex(e=>e.targetId===inlineTarget):hits.length===1?hits[0].i:-1;
   if(i>=0){inspectorPane='content';renderInspector();const input=$('inspector-body').querySelector(`[data-template-index="${i}"]`);if(input?.closest('details')){const details=input.closest('details');details.open=true;const open=templateOpenGroups.get(templateContext())||new Set(['Seksjonsinnhold']);open.add(details.dataset.copyGroup);templateOpenGroups.set(templateContext(),open);}input?.scrollIntoView({block:'nearest'});if(!inlineTarget)input?.focus({preventScroll:true});}}
 }
 async function selectPage(id,category='all'){if(!await commitContextField()||!await flushInline())return;catalogPreviewSlug=null;if(id!==pageId||propertyView!==category)lastPreviewScroll=0;propertyView=id==='properties'?category:'all';selectedDesignTarget=null;designRole='heading';treeCollapsed=false;pageId=id;sectionId=null;inspectorPane='content';templateEntries=[];renderAll();refreshPreview(false)}
 // The tree shortcut opens the existing page inspector, even when the user
 // previously hid it. Commit any edit before changing selection.
 async function openSectionPicker(targetPage,setPanel){
  if(!current||area!=='website'||targetPage!==pageId||targetPage==='properties')return false;
  const scope=projectScope(),epoch=navigationEpoch,selected=sectionId,token=selectionEpoch;
  if(!await commitContextField()||!await flushInline()||!sameProject(scope)||epoch!==navigationEpoch||area!=='website'||pageId!==targetPage||selected!==sectionId||token!==selectionEpoch)return false;
  ++selectionEpoch;++templateRequest;selectedDesignTarget=null;designRole='heading';templateEntries=[];
  tab='pages';sectionId=null;inspectorPane='content';treeCollapsed=false;
  setPanel('inspector',true);renderAll();focusPreview(false);
  const picker=$('section-type');
  if(!picker){toast('Kunne ikke åpne seksjonsvelgeren.',true);return false;}
  picker.closest('.add-section')?.scrollIntoView({block:'center'});
  picker.focus({preventScroll:true});
  return true;
 }
 let templateContentPending=false;
 async function chooseTemplateContent(kind){
  if(templateContentPending||!current||area!=='website'||!['section','service'].includes(kind))return;
  const scope=projectScope(),epoch=navigationEpoch,targetPage=pageId,selected=sectionId,selectedTab=tab;
  const valid=()=>sameProject(scope)&&epoch===navigationEpoch&&area==='website'&&pageId===targetPage&&sectionId===selected&&tab===selectedTab;
  templateContentPending=true;
  try{
   if(!await ensureEditing()||!await commitContextField()||!await flushInline()||!valid())return;
   toast('Henter malinnhold …');
   const catalog=await api.templateContent({kind,pageId:targetPage});if(!valid())return;
   if(!catalog.items.length){toast('Ingen nye oppføringer fra aktiv mal er tilgjengelige.');return;}
   const id=await new Promise(resolve=>{
    const dialog=document.createElement('dialog');dialog.className='wset-confirm-dialog';
    dialog.innerHTML='<form method="dialog" class="wset-confirm-form"><header class="wset-confirm-head"><h2>Legg til fra aktiv mal</h2></header><label class="field"><span>Velg malinnhold</span><select name="templateContent" required></select></label><div class="wset-confirm-actions"><button type="button" class="btn btn-outline" data-cancel-template-content>Avbryt</button><button type="submit" class="btn btn-primary" value="add">Legg til</button></div></form>';
    const select=dialog.querySelector('select');
    for(const item of catalog.items){const option=document.createElement('option');option.value=item.id;option.textContent=local(item.title)||Object.values(item.title||{}).find(v=>typeof v==='string'&&v.trim())||item.id;if(item.isSample)option.textContent+=' · DEMO';if(item.categoryTitle)option.textContent+=' · + '+(local(item.categoryTitle)||Object.values(item.categoryTitle)[0]||'');option.setAttribute('data-no-translate','');select.append(option);}
    dialog.querySelector('[data-cancel-template-content]').onclick=()=>dialog.close();
    dialog.addEventListener('close',()=>{const value=dialog.returnValue==='add'?select.value:null;dialog.remove();resolve(value);},{once:true});
    document.body.append(dialog);dialog.showModal();select.focus();
   });
   if(!id||!valid()||!await commitContextField()||!await flushInline()||!valid())return;
   await change({action:'template:content-insert',kind,pageId:targetPage,id,digest:catalog.digest});
  }catch(error){toast(error.message||String(error),true);}
  finally{templateContentPending=false;}
 }
 let sectionAddPending=false;
 async function submitSectionPicker(button){
  if(sectionAddPending||!current||area!=='website'||tab!=='pages'||sectionId!==null||pageId==='properties')return false;
  const picker=$('section-type'),type=picker?.value;
  if(!type||!Array.from(picker.options).some(o=>o.value===type&&!o.disabled)){toast('Velg en seksjonstype.',true);return false;}
  const scope=projectScope(),epoch=navigationEpoch,targetPage=pageId;
  sectionAddPending=true;button.disabled=true;
  try{
   if(!await ensureEditing()||!await commitContextField()||!await flushInline()||!sameProject(scope)||epoch!==navigationEpoch||area!=='website'||pageId!==targetPage||tab!=='pages'||sectionId!==null)return false;
   if(!await change({action:'section:add',pageId:targetPage,type}))return false;
   return true;
  }finally{sectionAddPending=false;if(button.isConnected)button.disabled=false;}
 }
 async function upload(){const scope=projectScope();try{
  const result=await api.mediaUpload();if(!result||!sameProject(scope))return;
  current=result;const list=await api.mediaList();if(!sameProject(scope))return;media=list;mediaId=result.uploaded.id;tab='media';renderAll();refreshPreview();toast('Bilde importert og optimalisert. Lagre prosjektet for å beholde referansen.');
 }catch(error){toast(error.message||String(error),true)}}
 let exportBusy=false,exportModuleCheck=0;
 async function refreshAssistantModule(){
  const token=++exportModuleCheck,scope=projectScope();
  const status=$('export-assistant-status'),box=$('export-assistant-module');
  const enabled=current?.site.smartAssistant?.enabled===true;
  box.hidden=!enabled;box.dataset.missing='false';
  if(!enabled)return true;
  status.textContent='Kontrollerer prosjektets modulversjon …';
  let module,error;
  try{module=await api.assistantModuleStatus();if(!module)throw Error('Valgt modulversjon mangler.');}
  catch(e){error=e.message||String(e);}
  if(token!==exportModuleCheck||!sameProject(scope)||!$('website-export-dialog').open)return false;
  if(error){status.textContent=error+' Kontroller modulbiblioteket og nettstedets Innstillinger → Smart Assistant.';box.dataset.missing='true';return false;}
  status.textContent=`v${module.version} · Inkluderes automatisk${current.site.smartAssistant?.runtimeProfile&&current.site.smartAssistant.runtimeProfile!=='legacy'?' (universell testeksport)':''}`;
  return true;
 }
 let publicationKind='website',publicationProfile='',publicationInProgress=false,publicationPrepared=null,publicationManaged=false,publicationScope=null,publicationPreparing=false;
 function publicationPaths(){const a=$('publication-account').value.trim().replace(/\/$/,'');const web=$('publication-webroot').value;const label=publicationKind==='website'?'Privat: '+['app','config','storage','vendor'].map(n=>a+'/'+n+'/').join(', '):(publicationKind==='Furniture'?'Møbelpakker: ':'Utleie: ')+(a||'')+'/storage/imports/'+(publicationKind==='Furniture'?'Interior/Furniture':'Property/Rentals')+'/';$('publication-paths').textContent='Offentlig: '+(a||'')+'/'+web+'/ · '+label;}
 // Keep the existing publication card and transfer dialog. Only extend its action choice.
 let rentalChoiceBusy=false;
 async function openRentalPublication(){
  if(rentalChoiceBusy||!current||!publicationLicensed('Rentals'))return;
  if(!serverLicensed()||!feature('project.admin')||!feature('properties.edit')||typeof api.rentalDatabase!=='function'||!window.wsetConfirm?.show)return openPublication('Rentals');
  rentalChoiceBusy=true;const scope=projectScope();try{
   const target=await window.wsetConfirm.show({title:'Overfør utleiekatalog',message:'Velg overføringsmetode eller importer lokal utleiekatalog.',detail:'FTP er eksisterende nettsidepublisering. Database er Rental Service på konfigurert server.',buttons:['Avbryt','FTP','Database','Importer ZIP'],cancelId:0});
   if(!sameProject(scope)||!target)return;if(target===1)return await openPublication('Rentals');
   let action='import';if(target===2){const choice=await window.wsetConfirm.show({title:'Rental Service',message:'Velg databasehandling.',detail:'Publiser omfatter alle lokale boliger med publisert status som ikke er DEMO.',buttons:['Avbryt','Hent','Lagre','Publiser'],cancelId:0});if(!sameProject(scope)||!choice)return;action=['','pull','save','publish'][choice];}
   const result=await api.rentalDatabase({action});if(!sameProject(scope)||!result)return;toast(action==='import'?`${result.imported} boliger importert til lokal utleiekatalog.`:`Rental Service: ${result.rentals} boliger · ${result.published} publisert i database.`);
  }catch(e){toast(e.message||String(e),true);}finally{rentalChoiceBusy=false;}
 }
 async function openPublication(kind,selectedIds=null){
  if(!['website','Furniture','Rentals'].includes(kind))return;
  if(!publicationLicensed(kind)){toast(publicationDenied,true);return;}
  if(kind==='website'&&!await ensureEditing())return;
  if(publicationInProgress||publicationPreparing||!current)return;publicationPreparing=true;const scope=projectScope();try{
   if(!await commitContextField()||!await flushInline())return;
   if(!sameProject(scope))return;if(!publicationLicensed(kind)){toast(publicationDenied,true);return;}publicationManaged=area==='publishing'||!workspaceEditing()||!serverLicensed();publicationPrepared=null;publicationScope=scope;
   if(kind==='Furniture'){
    const root=current.root,prepared=await api.publicationPreview(kind,selectedIds);
    if(!prepared||!sameProject(scope)||current?.root!==root)return;
    if(prepared.project){current=prepared.project;updateTop();}
    if(!publicationManaged){window.wsetServerWorkspace?.showPublicationPreview(root,prepared);await chooseArea('server');return;}
    publicationPrepared=prepared;
   }
   const result=await api.publicationStatus();if(!sameProject(scope))return;if(!publicationLicensed(kind)){toast(publicationDenied,true);return;}const s=result.server,p=s.connected?s.profiles.find(x=>x.id===s.profileId):null;publicationKind=kind;publicationProfile=p?.id||'';
   if(kind==='website'&&!result.ready){toast(result.moduleError||'Generer en ny nettstedseksport før overføring.',true);return;}
   const d=$('publication-transfer-dialog');$('publication-transfer-title').textContent=kind==='website'?'Publiser nettsted':kind==='Furniture'?'Overfør møbelpakker til server':'Overfør utleiekatalog';
   $('publication-preview-summary').textContent=publicationPrepared?`${publicationPrepared.files?.length||0} filer · ${publicationPrepared.count||0} oppføringer · ${publicationPrepared.prefix||''}`:'';const details=$('publication-preview-files');details.hidden=!publicationPrepared?.files?.length;const list=details.querySelector('ul');list.replaceChildren(...(publicationPrepared?.files||[]).slice(0,1000).map(file=>{const li=document.createElement('li');li.textContent=file.name+' · '+file.size+' B';return li;}));if(publicationPrepared?.files?.length>1000){const li=document.createElement('li');li.textContent='…';list.append(li);}details.open=false;
   $('publication-connection').textContent=p?`${p.name} · ${p.protocol.toUpperCase()} · ${p.host}:${p.port}`:(serverLicensed()?'Koble til en serverprofil i Server Manager først.':'Koble til en lagret serverprofil på Publisering først.');
   $('publication-account').value=p?.accountRoot||'/';$('publication-account').readOnly=true;
   $('publication-webroot').value=p?.webRoot||'www';$('publication-webroot').disabled=true;
   if(kind==='website'&&p&&result.webRoot!==$('publication-webroot').value){toast('Eksportens webrot samsvarer ikke med serverprofilen. Velg samme webrot ved generering eller korriger serverprofilen.',true);return;}
   $('publication-policy').textContent=kind==='Rentals'?'Separat katalog fra prosjektets project/property-feeds/Rentals/. Legg rentals.json (eller rentals.xml) og images/ der først. Hele den publiserte katalogen erstatter eksisterende rentals.json utenfor webroten. Ingen booking eller endringer i nettsiden.':kind==='website'?'Eksisterende private driftsdata og konfigurasjon beholdes. Programfiler og nettsider kan erstattes. Utdaterte offentlige filer fjernes ikke automatisk.':'Møbelbilder og oppdaterte sider legges privat under storage/imports/Interior/Furniture/. Eiendommer og XML-kilder berøres ikke.';
   $('publication-error').hidden=true;$('publication-start').disabled=!p||s.busy;$('publication-connect').hidden=!!p&&!s.busy;$('publication-connect').textContent=serverLicensed()?'Åpne Server Manager':'Tilbake til publisering';publicationPaths();if(!d.open)d.showModal();
  }catch(e){toast(e.message||String(e),true);}finally{publicationPreparing=false;}
 }
 async function submitPublication(e){e.preventDefault();if(publicationInProgress)return;if(!publicationLicensed(publicationKind)){toast(publicationDenied,true);$('publication-transfer-dialog').close();return;}if(!sameProject(publicationScope)){toast('Prosjektet er endret. Klargjør publiseringen på nytt.',true);$('publication-transfer-dialog').close();return;}if(publicationKind==='website'&&!workspaceEditing()){toast('Denne funksjonen krever redigeringsmodus.',true);$('publication-transfer-dialog').close();return;}if(!publicationProfile)return;publicationInProgress=true;$('publication-start').disabled=true;$('publication-start').textContent='Kontrollerer og forbereder …';$('publication-cancel').disabled=true;$('publication-error').hidden=true;
  try{const result=await api.publicationStart({kind:publicationKind,profileId:publicationProfile,accountRoot:$('publication-account').value.trim(),webRoot:$('publication-webroot').value,replaceSupplier:false,previewFingerprint:publicationPrepared?.fingerprint,selectedIds:publicationPrepared?.selectedIds??null});if(!sameProject(publicationScope))return;if(result?.project){current=result.project;updateTop();}if(result?.started){$('publication-transfer-dialog').close();if(publicationManaged||!serverLicensed()){await chooseArea('publishing');if(area==='publishing')void refreshPublicationWorkspace();}else{window.wsetServerWorkspace?.focusQueue(current.root);await chooseArea('server');}toast('Overføringsjobb startet. Følg status i publiseringsoversikten.');}}
  catch(e){$('publication-error').textContent=e.message||String(e);$('publication-error').hidden=false;}
  finally{publicationInProgress=false;$('publication-start').disabled=false;$('publication-start').textContent='Kontroller og overfør';$('publication-cancel').disabled=false;}
 }
 async function generateWebsite(){
  if(!await ensureEditing())return;
  if(!current||current.contentOnly){toast('Åpne et nettsted for å generere nettsiden.',true);return;}
  if(window.wsetPropertyDrafts?.hasPending()&&!await window.wsetPropertyDrafts.savePending())return;
  if(!await commitContextField())return;
  if(exportBusy||!await flushInline())return;
  const dlg=$('website-export-dialog');
  $('export-close-btn').disabled=false;
  $('export-close-btn').textContent='Avbryt';
  $('export-start-btn').hidden=false;
  $('export-start-btn').disabled=false;
  $('export-web-root').disabled=false;
  $('export-reveal-btn').hidden=true;$('export-send-btn').hidden=true;$('export-backup-btn').hidden=true;
  $('export-result').hidden=true;
  $('export-warnings').hidden=true;
  $('export-error').hidden=true;
  $('export-bar').className='export-bar';$('export-bar').hidden=true;
  $('export-status').textContent='Velg offentlig mappe og generer nettsiden.';
  if(!dlg.open)dlg.showModal();
  void refreshAssistantModule();
 }
 function renderExportWarnings(input){
  const original=Array.isArray(input)?input:[],ordinary=new Set(),languageWarnings=new Map();
  for(const raw of original){
   const warning=String(raw||'').trim();if(!warning)continue;
   const match=warning.match(/^([a-z]{2,3}(?:-[a-zA-Z0-9]{2,8})?):\s*(\d+) manglende oversettelser\b/i);
   if(match){const code=match[1].toLowerCase(),count=Number(match[2]);languageWarnings.set(code,Math.max(count,languageWarnings.get(code)||0));}
   else ordinary.add(warning);
  }
  const items=[...languageWarnings].sort(([a],[b])=>a.localeCompare(b)).map(([code,count])=>`${code.toUpperCase()}: ${count} manglende oversettelser`);
  items.push(...ordinary);
  const wrapper=$('export-warnings'),list=$('export-warnings-list');
  list.replaceChildren();wrapper.open=false;wrapper.hidden=items.length===0;
  $('export-warnings-summary').textContent=items.length?`${items.length} advarsler – vis detaljer`:'';
  for(const warning of items){const li=document.createElement('li');li.textContent=warning;list.append(li);}
 }
 async function performExport(){
  if(exportBusy||!current)return;
  exportBusy=true;
  const scope=projectScope();
  $('export-start-btn').disabled=true;
  let ready=false;
  try{ready=await flushInline()&&await refreshAssistantModule()&&sameProject(scope)&&$('website-export-dialog').open;}
  finally{if(!ready){exportBusy=false;$('export-start-btn').disabled=false;}}
  if(!ready)return;
  $('undo-btn').disabled=true;$('redo-btn').disabled=true;
  $('export-start-btn').hidden=true;
  $('export-web-root').disabled=true;
  $('export-close-btn').disabled=true;
  $('export-bar').hidden=false;$('export-status').textContent='Genererer Publish og Backup …';
  try{
   const chosenRoot=$('export-web-root').value;
   const result=await api.exportWebsite(chosenRoot);
   if(!result){$('website-export-dialog').close();return;}
   current=result.project;
   window.wsetServerWorkspace?.resetNavigation();
   renderAll();
   $('export-bar').className='export-bar done';
   $('export-status').textContent='Eksport fullført';
   $('export-path').textContent=result.publishPath;
   $('export-details').textContent=`${result.pageCount} sider · ${result.fileCount} offentlige filer · ZIP lagret i Backup.`;
   renderExportWarnings(result.warnings);
   $('export-note').textContent=current.site.contactForm?.mode==='smtp'?'PHP/SMTP-modulen er inkludert. Du må konfigurere SMTP sikkert på webserveren og teste virkelig levering før lansering. Kontroller indekseringspolicy og eventuelle SEO-advarsler før lansering.':'Skjemaet er fortsatt en demo og sender ingen e-post. Kontroller indekseringspolicy før lansering.';
   $('export-result').hidden=false;
   $('export-reveal-btn').hidden=false;$('export-send-btn').hidden=false;$('export-send-btn').textContent=serverLicensed()?'Gå til Server Manager':'Tilbake til publisering';$('export-backup-btn').hidden=false;
  }catch(error){
   $('export-bar').className='export-bar failed';
   $('export-status').textContent='Eksporten kunne ikke fullføres';
   $('export-error').textContent=error.message||String(error);
   $('export-error').hidden=false;
   try{current=await api.state();renderAll()}catch{}
  }finally{
   exportBusy=false;
   $('export-start-btn').disabled=false;
   updateTop();
   $('export-close-btn').disabled=false;
   $('export-close-btn').textContent='Lukk';
   if(area==='publishing')void refreshPublicationWorkspace();
  }
 }
 async function save(){if(area==='furniture'&&!await window.wsetFurnitureWorkspace?.flush?.())return;if(window.wsetPropertyDrafts?.hasPending()&&!await window.wsetPropertyDrafts.savePending())return;if(!current||!await commitContextField()||!await flushInline())return;const scope=projectScope();try{const next=await api.save();if(!sameProject(scope))return;current=next;renderAll();toast(current.contentOnly?'Innhold lagret lokalt.':'Prosjekt lagret og sikkerhetskopiert.')}catch(error){toast(error.message||String(error),true)}}
 async function validate(){try{const report=await api.validate();current.report=report;renderAll();toast(report.ok?'Prosjekt validert.':report.errors.join(' · '),!report.ok)}catch(error){toast(error.message||String(error),true)}}
  async function chooseLanguage(code){if(!await commitContextField()||!await flushInline())return;if(!current.site.languages.some(l=>l.code===code))return;if(locale!==code){lastPreviewScroll=0;selectedDesignTarget=null;designRole='heading';}locale=code;await loadTemplate();if(tab==='languages'&&area!=='languages'&&workspaceEditing())await refreshLanguageData();renderAll();refreshPreview(false)}
 async function activateProject(result,requestedArea=null){
  if(!result?.site)return;
  ++navigationEpoch;catalogPreviewSlug=null;clearTimeout(scrollSaveTimer);previewIdentity=null;previewLoaded=false;previewExpectedUrl=null;clearTimeout(previewReadyTimer);clearTimeout(previewRefreshTimer);restoringScroll=false;pendingPreviewScroll=0;window.wsetServerWorkspace?.resetNavigation();current=result;api.setProjectSession?.(result.projectSession);workspaceData=null;workspaceLastPoll=0;clearTimeout(workspaceIdleTimer);toggleWorkspaceBell(false);settingsCategory=workspaceProtected()?'property-feeds':'profile';settingsPage='home';settingsLocale=result.site.defaultLanguage;settingsTarget='';globalLocale=result.site.defaultLanguage;globalDoc='legal';settingsWrite=Promise.resolve(true);for(const key of Object.keys(inlineSelection))delete inlineSelection[key];
  propertyManager.showCanvas(false);
  if(!managerReady){await propertyManager.init(api,toast,()=>current.site,(next,{background=false}={})=>{if(next?.projectSession&&next.projectSession!==current?.projectSession)throw Error('Prosjektet er endret.');if(background||area!=='properties'){const before=current,scope=projectScope();void api.state().then(fresh=>{if(fresh&&sameProject(scope)&&current===before){current=fresh;updateTop();}}).catch(()=>{});return;}current=next;window.wsetPropertyDrafts?.sync();renderAll();refreshPreview(false);refreshHealth();},{isStandalone:()=>!!current?.contentOnly,canConfigureFeeds:()=>feature('feeds.configure'),openFeedSettings:async()=>{settingsCategory='property-feeds';await chooseArea('settings','brand');},publishCategory:(category,ids=null)=>openPublication(category,ids),previewBase:()=>current?.previewBase,locale:()=>locale,site:()=>current?.site,translate:input=>api.translateContent(input),translateFresh:input=>api.translate(input),projectSession:()=>current?.projectSession,addressSearch:request=>api.propertyAddressSearch(request),addressSelect:index=>api.propertyAddressSelect(index),addressReverse:request=>api.propertyAddressReverse(request),onDirty:updateTop});managerReady=true;}
  else await propertyManager.projectChanged();
  selectedDesignTarget=null;designRole='heading';Object.keys(inlineSelection).forEach(k=>delete inlineSelection[k]);treeSearch='';treeCollapsed=false;$('tree-search').value='';previewOnly=false;updatePreviewMode();pageId='home';propertyView='all';sectionId=null;recordId=null;locale=current.site.defaultLanguage;mediaSearch='';mediaFilter='all';mediaCategory='all';mediaUsageFilter='all';mediaPage=1;mediaId=null;translationSearch='';translationFilter='all';tab='pages';area='overview';focusMode=false;inspectorPane='content';templateEntries=[];lastPreviewScroll=0;
  document.body.classList.remove('wset-no-project');$('welcome-workspace').hidden=true;
  media=workspaceProtected()?[]:await api.mediaList();if(current.contentOnly){area=requestedArea==='properties'?'properties':'furniture';tab=area==='properties'?'propertyManager':'pages';if(requestedArea==='overview')area='overview';renderAll();return;}if(requestedArea==='overview'||workspaceProtected()){renderAll();return;}await resume();
 }
 async function openRegister(next='furniture'){
  if(projectChanging)return;projectChanging=true;
  try{
   if(!await commitContextField()||!await flushInline())return;
   if(managerReady&&!(await propertyManager.canLeave()))return;
   if(area==='rentals'&&!(await window.wsetRentalEditor?.canLeave()))return;
   if(area==='furniture'&&!await window.wsetFurnitureWorkspace?.canLeave?.())return;
   const result=await api.registerOpen();if(!result)return;
   await activateProject(result,next);
  }catch(e){toast(e.message||String(e),true);}finally{projectChanging=false;}
 }
 async function createFromLibrary(entry,onError){
  const input=await window.wsetProjectCreation.open({api,entry});
  if(!input)return false;
  return applyProject(()=>api.templateLibraryCreate(entry.key,input),onError);
 }
 async function applyProject(action,onError,requestedArea=null){if(projectChanging)return false;projectChanging=true;try{if(!await commitContextField()||!await flushInline())return false;if(managerReady&&!(await propertyManager.canLeave()))return false;if(area==='rentals'&&!(await window.wsetRentalEditor?.canLeave()))return false;if(area==='furniture'&&!await window.wsetFurnitureWorkspace?.canLeave?.())return false;storeContext();const result=await action();if(!result)return false;await activateProject(result,requestedArea);void refreshProjectCount();toast('Prosjekt åpnet.');return true;}catch(error){toast(error.message||String(error),true);if(onError)onError(error);return false;}finally{projectChanging=false;if(workspaceProtected())void pollWorkspace(true);}}
 const projectExportVersions=new Map();let exportVersionPrompt=false;
 function chooseProjectExportVersion(initial){
  const d=document.createElement('dialog');d.className='wset-confirm-dialog';d.innerHTML='<form method="dialog" class="wset-confirm-form"><header class="wset-confirm-head"><h2>Prosjektversjon</h2></header><p>Versjonen følger prosjektpakken til lisensserveren. Velg en ny versjon når en endret pakke skal distribueres.</p><label>Prosjektversjon<input name="version" required maxlength="80" pattern="[0-9]+\\.[0-9]+\\.[0-9]+" placeholder="1.0.0" autocomplete="off"></label><footer class="wset-confirm-actions"><button type="button" class="btn btn-outline" data-cancel>Avbryt</button><button type="submit" class="btn btn-primary" value="ok">Fortsett</button></footer></form>';
  const field=d.querySelector('input');field.value=initial;d.querySelector('[data-cancel]').onclick=()=>d.close('cancel');document.body.append(d);
  return new Promise(resolve=>{d.addEventListener('close',()=>{const result=d.returnValue==='ok'?field.value:null;d.remove();resolve(result);},{once:true});d.showModal();field.focus();field.select();});
 }
 async function exportEditable(kind){
  if(exportVersionPrompt)return;
  if(!exportLicensed())return toast('Eksportere komplett prosjekt er ikke inkludert i lisensen.',true);
  if(window.wsetPropertyDrafts?.hasPending()&&!await window.wsetPropertyDrafts.savePending())return;
  if(!await commitContextField())return;
  if(!await flushInline())return;
  if(!current)return toast('Åpne et prosjekt først.',true);
  exportVersionPrompt=true;try{const scope=current.projectSession,root=current.root;let version;
   if(kind==='project'){const list=await api.dashboardList({includeIntegrity:false});if(current?.projectSession!==scope||current?.root!==root)return;const binding=list.items?.find(p=>p.root===root)?.distribution;const base=projectExportVersions.get(root)||binding?.version||'1.0.0';const suggested=base.match(/^(\d+)\.(\d+)\.(\d+)$/)&& (binding||projectExportVersions.has(root))?base.replace(/\d+$/,v=>String(BigInt(v)+1n)):'1.0.0';version=await chooseProjectExportVersion(suggested);if(!version||current?.projectSession!==scope||current?.root!==root||!exportLicensed())return;}
   const result=await api.exportEditableProject(kind,version);if(!result)return;if(version)projectExportVersions.set(root,version);
   current=await api.state();renderAll();toast(kind==='template'?'Redigerbar mal-ZIP er lagret.':'Fullstendig prosjekt-ZIP er lagret.'+(Number.isFinite(result.bytes)?' · '+(result.bytes/1024**2).toFixed(1)+' MiB':''));
  }catch(error){toast(error.message||String(error),true)}finally{exportVersionPrompt=false;}
 }
 function renderEmptyWorkspace(){
  renderPrimaryNavigation();$('welcome-workspace').hidden=true;setCanvasMode('utility');renderUtility();
 }
 function renderEmptyOverview(host){
  host.innerHTML='<div class="overview-project"><div><h2>Ingen prosjekt valgt</h2><p data-project-empty-note>Velg et prosjekt for å starte arbeidet.</p></div><button type="button" class="btn btn-primary" data-utility="library" data-project-count>Mine prosjekter</button></div>';
  const note=host.querySelector('[data-project-empty-note]');if(sessionAccess?.projectPackages?.length)note.textContent='Tildelte prosjekter lastes ned automatisk. Ved behov, velg Synkroniser lisens i brukermenyen.';else if(!editingLicensed())note.textContent='Ingen prosjekt åpnet. Velg et tildelt prosjekt eller kontakt administrator.';renderProjectCount();void refreshProjectCount();
 }
 async function showWelcome(){
  area='overview';lastSitesArea='overview';document.body.classList.remove('wset-no-project');updateProjectContext();$('dirty-tag').hidden=true;$('save-btn').disabled=true;renderEmptyWorkspace();
 }
 let projectCountRequest=0,projectCount=null,projectCountPending=null;
 function renderProjectCount(){if(projectCount===null)return;const label='Mine prosjekter ('+projectCount+')';for(const b of document.querySelectorAll('[data-project-count]'))if(b.dataset.projectCountValue!==String(projectCount)){b.dataset.projectCountValue=String(projectCount);b.textContent=label;}}
 function showProjectCount(items){projectCount=items.filter(p=>!p.archived).length;renderProjectCount();const selected=items.find(p=>p.root===current?.root);if(area==='overview'&&selected?.dashboard?.name&&current&&!current.contentOnly){const name=$('overview-project-name');if(name.textContent!==selected.dashboard.name)name.textContent=selected.dashboard.name;name.title=selected.dashboard.name;}}
 function refreshProjectCount(){if(projectCountPending)return projectCountPending;const request=++projectCountRequest;const pending=Promise.resolve().then(()=>api.workspaceProjects?api.workspaceProjects():api.recentProjects().then(items=>({items}))).then(data=>{if(request===projectCountRequest)showProjectCount(data.items||[]);}).catch(()=>{/* leave the project picker usable */}).finally(()=>{if(projectCountPending===pending)projectCountPending=null;});projectCountPending=pending;return pending;}
 let libraryInvoker=null,libraryOpening=false;
 function closeProjectLibrary(){const d=$('project-library-dialog');if(d.open)d.close();}
 function openProjectLibrary(event){const d=$('project-library-dialog');if(d.open||libraryOpening)return;libraryOpening=true;libraryInvoker=event?.target?.closest?.('button')||document.activeElement;try{$('project-library-status').textContent='';$('project-library-status').classList.remove('pdash-error');mountProjectLibrary($('project-library-content'));d.showModal();$('project-library-close').focus({preventScroll:true});}catch(error){window.wsetProjectDashboard?.unmount?.();$('project-library-content').replaceChildren();if(d.open)d.close();toast(error.message||String(error),true);}finally{libraryOpening=false;}}
 // Workspace-tab availability belongs to the global installed module library, not the active website.
 const baseSitesTabs=['overview','templates','modules'];let confirmedSitesTabs=[...baseSitesTabs],catalogueKnown=false,catalogueSerial=0,catalogueCache=null,cataloguePending=null;
 function renderSitesTabs(header,selected){
  const allowedTabs=confirmedSitesTabs;
  if(!header.querySelector('nav')){const mode=header.id==='overview-sites-header'?$('workspace-mode-header'):null;header.innerHTML='<h1>Oversikt</h1><nav aria-label="Oversikt"></nav>';if(mode)header.append(mode);header.onclick=e=>{const b=e.target.closest('[data-sites-tab]');if(b&&!b.disabled){void chooseArea(b.dataset.sitesTab);}};}
  const nav=header.querySelector('nav');
  for(const button of [...nav.querySelectorAll('[data-sites-tab]')])if(!allowedTabs.includes(button.dataset.sitesTab))button.remove();
  for(const id of allowedTabs){let button=nav.querySelector(`[data-sites-tab="${id}"]`);if(!button){button=document.createElement('button');button.type='button';button.dataset.sitesTab=id;button.textContent=areaNames[id];nav.append(button);}const active=id===selected?'page':'false';button.disabled=!areaAllowed(id);button.innerHTML=esc(areaNames[id])+(button.disabled?lockGlyph:'');if(button.getAttribute('aria-current')!==active)button.setAttribute('aria-current',active);}
  return confirmedSitesTabs;
 }
 function acceptSitesCatalogue(catalogue,scope){
  if(!Array.isArray(catalogue?.library))return;
  catalogueKnown=true;catalogueCache={scope,value:catalogue,at:Date.now()};
  const next=[...baseSitesTabs,...sitesAreas.filter(id=>!baseSitesTabs.includes(id)&&(catalogue.library.some(m=>m.presentation?.installed&&m.presentation.workspaceTab===id)||id==='analytics'&&current?.site?.websiteAnalytics?.enabled===true))];
  if(next.join()===confirmedSitesTabs.join())return;
  confirmedSitesTabs=next;
  if(!confirmedSitesTabs.includes(lastSitesArea))lastSitesArea='overview';
  if(!sitesAreas.includes(area))return;
  if(!confirmedSitesTabs.includes(area)){area='overview';++navigationEpoch;if(current&&!current.contentOnly)renderAll();else renderEmptyWorkspace();return;}
  const header=area==='overview'&&current&&!current.contentOnly?$('overview-sites-header'):$('utility-workspace').querySelector('.wset-sites-tabs');if(header)renderSitesTabs(header,area);
 }
 function getSitesCatalogue({force=false}={}){
  const scope=projectScope();if(cataloguePending&&cataloguePending.scope===scope&&!force)return cataloguePending.promise;
  if(!force&&catalogueCache&&catalogueCache.scope===scope&&Date.now()-catalogueCache.at<10000)return Promise.resolve(catalogueCache.value);
  const serial=++catalogueSerial;const promise=Promise.resolve().then(()=>api.moduleCatalog()).then(result=>{if(serial===catalogueSerial)acceptSitesCatalogue(result,scope);return result;}).finally(()=>{if(cataloguePending?.promise===promise)cataloguePending=null;});cataloguePending={scope,promise};return promise;
 }
 function refreshSitesCatalogue(){void getSitesCatalogue().catch(()=>{/* keep last confirmed tabs on errors */});}
 function libraryToast(message,error=false){toast(message,error);if($('project-library-dialog').open){$('project-library-status').textContent=message;$('project-library-status').classList.toggle('pdash-error',error);}}
 function mountProjectLibrary(host){
  if(!window.wsetProjectDashboard)return;
  const applySwitch=async action=>{const next=await action();if(next){await activateProject(next);toast('Prosjekt oppdatert. Generer nettsiden på nytt før publisering.');return true;}return false;};
  const open=async p=>{const ok=p.root===current?.root||await applyProject(()=>api.openRecent(p.root),e=>libraryToast(e.message,true),'overview');if(ok){closeProjectLibrary();if(area!=='overview')await chooseArea('overview');}return ok;};
  const ensure=async p=>p.root===current?.root||await applyProject(()=>api.openRecent(p.root),e=>libraryToast(e.message,true),'overview');
  const openUpdate=async(p,entry)=>{if(!await ensure(p)||current?.root!==p.root)return;closeProjectLibrary();await chooseArea('templates');if(current?.root!==p.root||area!=='templates')return;const catalogue=await api.templateLibraryList();if(current?.root!==p.root||area!=='templates')return;if(!catalogue.activeUpdate?.newerKeys?.includes(entry.key)||!catalogue.items.some(e=>e.key===entry.key&&e.digest===entry.digest))throw Error('Malversjonen er endret eller ikke lenger tilgjengelig. Synkroniser og velg på nytt.');await window.wsetTemplateCompatibility.open({api,entry,applySwitch,intent:'update'});};
  const deleteProject=async p=>{
   if(p.root===current?.root){if(!await commitContextField()||!await flushInline())throw Error('Fullfør redigeringen før sletting.');if(current.dirty||window.wsetPropertyDrafts?.hasPending())throw Error('Lagre prosjektet før sletting.');}
   const result=await api.dashboardDelete(p.id,p.root);
   if(result?.closedActive){++navigationEpoch;++healthRequest;++templateRequest;clearTimeout(scrollSaveTimer);clearTimeout(previewReadyTimer);clearTimeout(previewRefreshTimer);clearTimeout(timer);previewExpectedUrl=null;previewIdentity=null;previewLoaded=false;completeInline(false);window.wsetPropertyDrafts?.reset();window.wsetServerWorkspace?.resetNavigation();current=null;api.setProjectSession?.(null);media=[];templateEntries=[];languageData=null;selectedDesignTarget=null;Object.keys(inlineSelection).forEach(k=>delete inlineSelection[k]);$('site-preview').src='about:blank';updateProjectContext();$('dirty-tag').hidden=true;for(const id of ['save-btn','undo-btn','redo-btn'])$(id).disabled=true;area='overview';renderEmptyWorkspace();}
   return result;
  };
  window.wsetProjectDashboard.mount(host,{api,current,open,openUpdate,deleteProject,canEdit:editingLicensed()&&feature('project.admin'),canExport:exportLicensed(),canUseTemplates:templateLicensed()&&feature('project.admin'),downloadOriginal:async p=>{if(await ensure(p)){const r=await api.downloadOriginalProject();if(r)libraryToast("Original prosjektpakke lagret.");}},copy:async p=>{if(await ensure(p)&&await applyProject(()=>api.saveAs(),e=>libraryToast(e.message,true),'overview'))closeProjectLibrary();},exportProject:async p=>{if(await ensure(p))await exportEditable('project');},exportTemplate:async p=>{if(await ensure(p))await exportEditable('template');},toast:libraryToast,onList:items=>{++projectCountRequest;projectCountPending=null;showProjectCount(items);},selectionMode:true});return;
 }

 let publicationViewRequest=0,publicationRefreshTimer;
 function renderPublicationWorkspace(host){
  const editable=workspaceEditing(),licensed=editingLicensed(),blocked=editable?'':'disabled',icon=(kind)=>`<svg class="pw-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${({building:'<rect x="6" y="3" width="12" height="18" rx="2"/><path d="M2 21V9h4m12 3h4v9M10 7h1m3 0h1m-5 4h1m3 0h1m-5 4h1m3 0h1"/>',house:'<path d="M2 11l10-9 10 9M5 9v12h5v-7h4v7h5V9"/>',sofa:'<path d="M5 12V8a3 3 0 013-3h8a3 3 0 013 3v4M5 12a3 3 0 00-3 3v4h20v-4a3 3 0 00-3-3v3H5v-3zm0 7v2m14-2v2"/>',key:'<circle cx="16" cy="8" r="6"/><path d="M12 12L3 21v-5l3-3h3l2-2m5-3h.01"/>',server:'<rect x="3" y="3" width="18" height="7" rx="2"/><rect x="3" y="14" width="18" height="7" rx="2"/><path d="M7 6h1m-1 11h1"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',upload:'<path d="M12 16V3m-5 5l5-5 5 5M3 14v7h18v-7"/>',monitor:'<rect x="3" y="3" width="18" height="14" rx="2"/><path d="M8 21h8m-4-4v4"/>',database:settingsIcons.database})[kind]||''}</svg>`;
  const rows=[['New','publish-new','building','Nybygg','Godkjenn og publiser nybygg via Property Service.',true],['Existing','publish-existing','house','Bruktboliger','Godkjenn og publiser bruktboliger via Property Service.',true],['Furniture','publish-furniture','sofa','Møbelpakker','Publiser møbelpakker og tilhørende bilder.',current.contentOnly||current.site.sitePages?.some(p=>p.id==='furniture'&&p.enabled!==false)],['Rentals','publish-rentals','key','Utleiekatalog','Publiser utleieobjekter og tilhørende innhold.',!current.contentOnly&&current.site.sitePages?.some(p=>['rental-listings','rental-detail'].includes(p.id)&&p.enabled!==false)]];
  host.innerHTML+=`<p class="pw-subtitle">Publiser innhold og administrer nettstedseksport.</p><div class="pw-workspace pw-workspace-v225" data-publication-workspace>
   <section class="pw-card pw-summary" aria-label="Publiseringsstatus" aria-live="polite">
    <div class="pw-summary-server">${icon('server')}<div><strong>Servertilkobling</strong><span data-pw="server">Kontrollerer …</span><small data-pw="connection"></small></div>${serverLicensed()?'<button class="btn btn-outline" data-utility="publish-connect">Server Manager</button>':'<div class="pw-managed-connect"><select aria-label="Serverprofil" data-pw="managed-profile"></select><button class="btn btn-outline" data-utility="publish-managed-connect" disabled>Koble til</button></div>'}</div>
    <div>${icon('calendar')}<div><strong>Siste generering</strong><span data-pw="generated">Kontrollerer …</span><small data-pw="ready"></small></div></div>
    <div>${icon('upload')}<div><strong>Siste nettstedspublisering</strong><span data-pw="published">Kontrollerer …</span><small data-pw="published-note"></small></div></div>
   </section>
   <section class="pw-content"><h2>Manuell innholdspublisering</h2><p>Oppdater innhold uten å endre nettstedet.</p><div class="pw-content-grid">${rows.map(([kind,action,ico,label,desc,enabled])=>{const allowed=publicationLicensed(kind);return `<section class="pw-card pw-content-card ${allowed?'':'pw-content-locked'}" ${allowed?'':'data-pw-license-locked="true"'}><h3>${icon(ico)}<span>${esc(label)}</span>${allowed?'':`<span class="pw-license-lock" title="${publicationDenied}" aria-label="${publicationDenied}">${lockGlyph}</span>`}</h3><p>${esc(desc)}</p><button class="btn btn-primary" data-utility="${action}" data-pw-content="${kind}" ${enabled?'':'data-pw-inactive="true"'} ${allowed?'':'data-pw-locked="true" title="'+publicationDenied+'"'} ${allowed&&enabled?'':'disabled'}>${allowed?(enabled?(['New','Existing'].includes(kind)?'Åpne importkø':'Publiser'):'Ikke aktivert'):'Publiser'}</button></section>`;}).join('')}</div></section>
   <section class="pw-card pw-full ${editable?'':'pw-full-locked'}"><header class="pw-full-header"><div><h2>${editable?icon('upload'):lockGlyph} Full nettstedspublisering</h2><p>${editable?'Generer og publiser hele nettstedet.':licensed?'Krever redigeringsmodus.':'Redigering er ikke tildelt kontoen.'}</p></div>${editable?'':`<button class="btn btn-primary" data-utility="publish-unlock" ${licensed?'':'disabled'}>${licensed?'Lås opp':'Ingen tilgang'}</button>`}</header>
    <div class="pw-actions-grid">
     <section class="pw-action-row">${icon('monitor')}<div><strong>Generer nettside</strong><p>Opprett en lokal publiseringsklar versjon av nettstedet.</p></div><button class="btn btn-primary" data-utility="generate" ${blocked}>Generer</button></section>
     <section class="pw-action-row">${icon('upload')}<div><strong>Publiser til server</strong><p>Overfør siste kontrollerte eksport til den aktive serveren.</p><small data-pw="profile"></small><small data-pw="export"></small></div><button class="btn btn-primary" data-utility="publish-server" disabled>Publiser</button></section>
    </div><p data-pw="error" class="pw-error" hidden role="status"></p>
   </section>
   <section class="pw-card" data-pw="module-checks" hidden></section>
   <section class="pw-card pw-job" data-pw="job" hidden role="status"></section>
   <div class="pw-footer"><p>Bruk direkte publisering for å bevare eksisterende serverdata. Manuell FTP er ikke transaksjonssikker.</p><button class="btn btn-outline" data-utility="publish-refresh">Oppdater status</button></div>
  </div>`;
  void refreshPublicationWorkspace();
 }
 async function refreshPublicationWorkspace(){
  clearTimeout(publicationRefreshTimer);
  const node=$('utility-workspace').querySelector('[data-publication-workspace]'),scope=projectScope(),root=current?.root,id=current?.projectId,request=++publicationViewRequest;
  const alive=()=>area==='publishing'&&sameProject(scope)&&node?.isConnected&&request===publicationViewRequest;
  if(!alive())return;
  const q=key=>node.querySelector(`[data-pw="${key}"]`),set=(key,value,tone='')=>{const el=q(key);el.textContent=value;el.dataset.tone=tone;};
  const transfer=node.querySelector('[data-utility="publish-server"]'),refresh=node.querySelector('[data-utility="publish-refresh"]');
  transfer.disabled=true;refresh.disabled=true;
  const [status,history]=await Promise.allSettled([Promise.resolve().then(()=>api.publicationStatus()),Promise.resolve().then(()=>api.workspaceProjects())]);
  if(!alive())return;
  const r=status.status==='fulfilled'?status.value:null,s=r?.server;
  const checks=q('module-checks');if(checks){checks.replaceChildren();checks.hidden=!r?.moduleChecks?.length;for(const m of r?.moduleChecks||[]){const h=document.createElement('h2');h.textContent=m.name;checks.append(h);for(const [label,report] of [['Lokal genereringskontroll',m.generation],['Siste registrerte serverhandling',m.afterPublish]]){const d=document.createElement('details'),summary=document.createElement('summary');summary.textContent=label+(report?' · '+new Date(report.at).toLocaleString('nb-NO'):' · Ikke kontrollert');d.append(summary);for(const record of report?.records||[]){const p=document.createElement('p');p.textContent=record.type==='message'?record.message:record.type==='metric'?record.key+': '+record.value:'';if(p.textContent)d.append(p);}checks.append(d);}}}
  const p=s?.connected?s.profiles?.find(x=>x.id===s.profileId):null;
  const item=history.status==='fulfilled'?history.value?.items?.find(x=>x.root===root&&(!id||!x.id||x.id===id)):null;
  const pub=item?.publication;
  const date=value=>{const d=new Date(value||NaN);return Number.isFinite(d.getTime())?d.toLocaleString(document.documentElement.lang==='no'?'nb-NO':document.documentElement.lang,{dateStyle:'short',timeStyle:'short'}):null;};
  const generated=date(pub?.lastExport),published=date(pub?.lastPublication);
  const readiness=!r?'Ikke kontrollert':r.ready?'Klar for overføring':generated?'Ny generering kreves':'Generering kreves';
  set('generated',generated||(pub?'Ingen registrert generering':'Ikke kontrollert'));
  set('ready',readiness,r?.ready?'ok':r?'warn':'');set('export',readiness,r?.ready?'ok':r?'warn':'');
  set('published',published||(pub?'Ingen bekreftet publisering':'Ikke kontrollert'));
  const last=pub?.latest,attempt=last?.kind==='website'&&last.outcome!=='completed'?({failed:'Publisering mislyktes',partial:'Publisering delvis fullført',cancelled:'Publisering avbrutt'}[last.outcome]||'Publisering ikke fullført'):null;
  set('published-note',attempt||(published?'Live nettsted ikke kontrollert':''),attempt?'warn':'');
  const endpoint=p?`${p.name} · ${String(p.protocol||'').toUpperCase()}`:'';
  q('server').toggleAttribute('data-no-translate',!!p);q('profile').toggleAttribute('data-no-translate',!!p);set('server',p?p.name:s?'Ikke tilkoblet':'Ikke kontrollert');set('profile',endpoint||(s?'Ingen aktiv server':'Ikke kontrollert'));
  set('connection',s?.busy?'Serverarbeid pågår':p?`Tilkoblet · ${String(p.protocol||'').toUpperCase()}`:s?'Koble til server':'Status utilgjengelig',s?.busy?'warn':p?'ok':'');
  const error=q('error');error.textContent=r?.moduleError||(!r?'Kunne ikke kontrollere eksportstatus. Oppdater status for å prøve igjen.':'');error.hidden=!error.textContent;
  transfer.disabled=!workspaceEditing()||!r?.ready||!!s?.busy||!p||exportBusy;refresh.disabled=false;
  for(const b of node.querySelectorAll('[data-pw-content]'))b.disabled=!publicationLicensed(b.dataset.pwContent)||b.hasAttribute('data-pw-inactive')||!!s?.busy||publicationInProgress;
  const select=q('managed-profile'),connect=node.querySelector('[data-utility="publish-managed-connect"]');if(select&&connect){const previous=select.value;select.replaceChildren(...(s?.profiles||[]).map(profile=>{const option=document.createElement('option');option.value=profile.id;option.textContent=profile.name;return option;}));if([...select.options].some(o=>o.value===previous))select.value=previous;else if(p)select.value=p.id;select.disabled=!!s?.busy||!!p||!select.options.length;connect.disabled=!!s?.busy||!!p||!select.options.length;connect.title=select.options.length?'Koble til lagret serverprofil':'Ingen serverprofil er konfigurert. Kontakt administrator.';}
  const job=q('job'),queue=s?.queue||[];job.hidden=!queue.length&&!s?.busy;job.textContent=s?.busy?'Overføring pågår · '+queue.filter(row=>['done','skipped'].includes(row.status)).length+' / '+queue.length+' filer':queue.length?'Siste overføring · '+queue.filter(row=>row.status==='done').length+' fullført · '+queue.filter(row=>['failed','cancelled'].includes(row.status)).length+' feil eller avbrutt':'';
  if(s?.busy){const poll=async()=>{if(!alive())return;try{const next=(await api.publicationStatus())?.server;if(!alive())return;if(next?.busy){void refreshPublicationWorkspace();return;}}catch{}if(alive())void refreshPublicationWorkspace();};publicationRefreshTimer=setTimeout(poll,3000);}
 }
 async function renderUtility(){window.wsetAnalyticsWorkspace?.unmount();const container=$('utility-workspace'),selected=area;let host=container;
 if(area==='rentals'){const scope=projectScope(),epoch=navigationEpoch,existing=container.querySelector('[data-rental-register]');if(existing&&window.wsetRentalEditor?.hasEditor(existing))return;container.innerHTML='<div data-rental-register></div>';window.wsetRentalEditor.mount(container.querySelector('[data-rental-register]'),{api,lang:current.site.defaultLanguage,languages:current.site.languages,ui:current.site.i18n?.ui,templateId:current.template?.id,isCurrent:()=>area==='rentals'&&sameProject(scope)&&epoch===navigationEpoch});return;}
 if(area==='furniture'){window.wsetFurnitureWorkspace?.mount(container,{api,project:current,change,toast,pickProductMedia:({value})=>pickVisualMedia({preset:'gallery',value,allowEmpty:true,allowImport:false}),pickPackageMedia:({value})=>pickVisualMedia({preset:'gallery',value,allowEmpty:false,allowImport:false}),importPackageMedia:async id=>{const scope=projectScope(),epoch=navigationEpoch;if(!scope||!current.site.furnitureCatalog?.packages?.some(p=>p.id===id))throw Error('Lagre møbelpakken før bildeimport.');const result=await api.mediaBatch({entity:{kind:'furniture',id}});if(!result||!sameProject(scope)||epoch!==navigationEpoch)return null;current=result;updateTop();renderAll();refreshPreview();return {uploaded:result.uploaded||[],errors:result.errors||[]};},refreshProjectState:async()=>{current=await api.state();renderAll();refreshPreview();},publishFurniture:ids=>openPublication('Furniture',ids),openDesigner:async slug=>{
  const page=current?.site?.sitePages?.find(p=>p.id==='furniture'&&p.enabled!==false);
  if(!page)return toast('Aktiver siden Møbler & interiør før du åpner den i Designer.',true);
  if(slug&&!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))return toast('Ugyldig pakkeadresse.',true);
  await resume();if(area!=='website')return;
  catalogPreviewSlug=slug||null;tab='pages';pageId='furniture';sectionId=null;inspectorPane='content';selectedDesignTarget=null;
  renderAll();refreshPreview(false);
 }});return;}
 if(sitesAreas.includes(area)){
  lastSitesArea=area;
  if(!container.querySelector(':scope > .wset-sites-tabs')||!container.querySelector(':scope > .wset-sites-content'))container.innerHTML='<div class="wset-sites-tabs"></div><div class="wset-sites-content"></div>';
  host=container.querySelector(':scope > .wset-sites-content');
  const header=container.querySelector(':scope > .wset-sites-tabs');
  renderSitesTabs(header,selected);
  if(selected==='analytics'&&catalogueKnown&&!confirmedSitesTabs.includes(selected)){area='overview';renderPrimaryNavigation();if(current&&!current.contentOnly)renderAll();else renderUtility();return;}
  const nextHost=document.createElement('div');nextHost.className='wset-sites-content';host.replaceWith(nextHost);host=nextHost;
  if(area==='overview'){renderEmptyOverview(host);refreshSitesCatalogue();return;}
  if(area!=='modules')refreshSitesCatalogue();
 }
 if(area==='analytics'){if(!current){host.innerHTML='<section class="wa-panel"><h2>Statistikk</h2><p>Åpne et nettsted under Mine prosjekter for å se statistikk.</p></section>';return;}if(current.site.websiteAnalytics?.enabled!==true){host.innerHTML='<section class="wa-panel"><h2>Statistikk</h2><p>Website Analytics er ikke aktivert for dette nettstedet.</p><button class="btn btn-primary" data-wa-settings>Åpne innstillinger</button></section>';host.querySelector('[data-wa-settings]').onclick=()=>{settingsCategory="analytics";void chooseArea("settings");};return;}const scope=projectScope(),epoch=navigationEpoch;const connection=await api.analyticsStatus?.().catch(()=>null);if(area!=='analytics'||!sameProject(scope)||navigationEpoch!==epoch||!host.isConnected)return;let reportProject=current;if(connection?.recoveredReportScopes){const scopes=connection.recoveredReportScopes;reportProject={...current,site:{...current.site,websiteAnalytics:{...current.site.websiteAnalytics,realEstate:scopes.includes('real_estate'),assistant:scopes.includes('smart_assistant'),conversion:scopes.includes('conversion'),furniture:scopes.includes('furniture')},smartAssistant:{...current.site.smartAssistant,enabled:scopes.includes('smart_assistant')}}};}window.wsetAnalyticsWorkspace?.mount(host,{api,project:reportProject,toast,canConfigure:moduleConfig('website-analytics')});return;}
 if(area==='modules'){
  window.wsetModuleManagement.mount(host,{api,toast,onCatalogue:catalogue=>{++catalogueSerial;cataloguePending=null;acceptSitesCatalogue(catalogue,projectScope());},onProject:next=>{if(next?.projectSession===current?.projectSession){current=next;updateTop();}}});return;
 }
 const applySwitch=async action=>{const next=await action();if(next){await activateProject(next);toast('Prosjekt oppdatert. Generer nettsiden på nytt før publisering.');return true;}return false;};
 if(area==='templates'&&window.wsetTemplateGallery){window.wsetTemplateGallery.mount(host,{api,create:entry=>createFromLibrary(entry),toast,hasProject:()=>!!current,applySwitch});return;}

 host.innerHTML=`<h1>${esc(areaNames[area])}</h1>`;if(area==='server'){window.wsetServerWorkspace?.mount(host,current?.root||'',{openPublishing:()=>chooseArea('publishing')});return;}if(area==='publishing'){renderPublicationWorkspace(host);return;}host.innerHTML+='<div class="welcome-actions"><button class="btn btn-primary" data-utility="import">Importer prosjekt eller mal (ZIP)</button><button class="btn btn-outline" data-utility="open">Åpne prosjektmappe</button><button class="btn btn-outline" data-utility="templates">Malbibliotek</button><button class="btn btn-outline" data-utility="workspace">Arbeidsområde</button></div><button class="btn btn-outline" data-utility="refresh-library">Oppdater prosjektregister</button><div id="library-list"></div>';try{const result=api.workspaceProjects?await api.workspaceProjects():{items:await api.recentProjects(),issues:[]};const list=result.items;if(area!==selected||!$('library-list'))return;$('library-list').innerHTML=list.map(p=>`<div class="library-row"><div><strong>${esc(p.name)}</strong><small>${esc(p.template?.name||'')} ${esc(p.template?.templateVersion||'')} · ${esc(p.updatedLabel||'')}</small><details><summary>Prosjektdetaljer</summary><small>${esc(p.root)}</small>${p.id?`<small>ID: ${esc(p.id)}</small>`:''}</details></div><button class="btn btn-outline" data-library-root="${esc(p.root)}">Åpne</button></div>`).join('')||'<p>Ingen prosjekter.</p>';if(result.issues.length)$('library-list').insertAdjacentHTML('beforeend',`<p>${esc(result.issues.join(' · '))}</p>`);}catch(error){toast(error.message,true)}}
 function eventPayload(node){const action=node.dataset.command,field=node.dataset.field;
  if(!action||action.startsWith('_'))return null;
  const value=node.type==='checkbox'?node.checked:node.value;
  const command={action,field,value};
  if(node.dataset.localized)command.locale=node.dataset.settingsLocale||locale;
  if(action==='page:update')command.id=node.dataset.pageId||pageId;
  if(action==='property-module:update')command.id=node.dataset.moduleId;
  if(action==='language:update')command.code=node.dataset.languageCode||locale;
  if(action==='section:update'){command.pageId=pageId;command.id=sectionId;}
  if(action==='content:update')command.pageId=pageId;
  if(action==='collection:update'||action==='collection:publish'){command.collection=node.dataset.collection;command.id=node.dataset.recordId;}
  if(action==='gallery:update'){command.pageId=pageId;command.id=sectionId;command.index=Number(node.dataset.imageIndex);}
  return command;
 }
 function queueContextText(node){const t=contextualTarget();if(!t||typeof t.expected!=='string'||node.value===t.text)return contextWrite;
  const payload={action:'inline:text',pageId,sectionId,locale,targetId:t.id,expected:t.expected,value:node.value};
  if(node.dataset.pendingValue===node.value)return contextWrite;node.dataset.pendingValue=node.value;
  const scope=projectScope();contextWrite=contextWrite.catch(()=>false).then(async()=>{if(!sameProject(scope)||!await flushInline()||!sameProject(scope))return false;return await change(payload)===true;});const pending=contextWrite;void pending.then(()=>{if(contextWrite===pending)contextWrite=Promise.resolve(true);},()=>{if(contextWrite===pending)contextWrite=Promise.resolve(true);});return pending;
 }
 function queueServiceItemText(node){
  const id=node.dataset.serviceItemRecord,index=Number(node.dataset.serviceItemIndex),language=node.dataset.serviceItemLocale,value=node.value.trim(),scope=projectScope();
  if(node.dataset.serviceItemPending===value)return serviceItemWrite;
  node.dataset.serviceItemPending=value;
  serviceItemWrite=serviceItemWrite.catch(()=>false).then(async()=>{
   if(!sameProject(scope)||!await flushInline()||!sameProject(scope))return false;
   const row=current.site.services.find(r=>r.id===id)?.items?.[index];
   if(row===undefined)return false;
   const previous=typeof row==='string'?(language===current.site.defaultLanguage?row:''):row?.[language]??'';
   if(previous===value)return true;
   return change({action:'collection:item-text',collection:'services',id,index,locale:language,value,expected:JSON.stringify(row)},{keepServiceNode:node});
  });
  const pending=serviceItemWrite;void pending.then(()=>{if(serviceItemWrite===pending)serviceItemWrite=Promise.resolve(true);},()=>{if(serviceItemWrite===pending)serviceItemWrite=Promise.resolve(false);});
  return pending;
 }
 async function commitContextField(){const activeItem=document.activeElement;if(activeItem?.matches('[data-service-item-index]')&&!await queueServiceItemText(activeItem))return false;if(!await serviceItemWrite)return false;if(area==='settings'){const active=document.activeElement;if(active?.closest('#settings-workspace')&&active.matches('input,textarea,select'))active.blur();if(isPropertyFeedPage(settingsCategory)&&!await window.wsetPropertyServiceWorkspace.flushSettings())return false;if(!await settingsWrite||!await commitAssistantShortcuts())return false;}if(area==='languages'&&languageWorkspace&&!await languageWorkspace.flush())return false;const node=$('inspector-body').querySelector('[data-context-text]');if(contextualTarget()&&node&&!node.disabled&&node.value!==contextualTarget()?.text)return queueContextText(node);return contextWrite;}
 async function handleField(e){const node=e.target;
  if(node.dataset.serviceItemIndex!==undefined){await queueServiceItemText(node);return;}
  if(!await serviceItemWrite)return;
  if(node.dataset.propertyContactId!==undefined){const id=node.dataset.propertyContactId,ids=propertyContactSelection().filter(x=>x!==id);if(node.checked)ids.push(id);if(await flushInline())await change({action:'property-module:update',field:'contactAgentIds',value:ids});return;}
  if(node.hasAttribute('data-context-text')){await queueContextText(node);return;}
  if(node.dataset.designChoose){if(node.dataset.designChoose==='global'){globalDesignRole=node.value;globalDesignOpen=true;}else designRole=node.value;renderInspector();return;}
  if(node.dataset.designProperty){const payload=designCommand(node);if(await commitContextField()&&await flushInline())await change(payload);return;}
  if(node.dataset.translationKey!==undefined){await change({action:'language:translate',locale,key:node.dataset.translationKey,value:node.value});return;}
  if(node.dataset.templateIndex!==undefined){
   const entry=templateEntries[Number(node.dataset.templateIndex)];
   if(entry){const payload=entry.occurrence?{action:'inline:text',pageId,sectionId,locale,targetId:entry.targetId,expected:String(entry.value),value:node.value}:{action:'template:text',pageId,id:sectionId,locale,original:entry.original,value:node.value};if(await flushInline())await change(payload);}return;
  }
  if(node.dataset.mediaTarget){
   const target=JSON.parse(node.dataset.mediaTarget);
   const command=((target.kind==='team'&&node.dataset.mediaField==='portrait')||target.kind==='brand')&&!node.value?{action:'media:clear',target,field:node.dataset.mediaField}:target.kind==='slot'?{action:'media:slot',key:target.key,src:node.value}:{action:'media:assign',target,field:node.dataset.mediaField,src:node.value};
   await change(command);return;
  }
  const payload=eventPayload(node);if(payload){if(payload.action==='assistant:update'&&payload.field==='enabled')payload.value=payload.value==='true';if(await flushInline())await change(payload);}
 }
 async function addRecord(group=tab){
  const typed=group==='team'?document.getElementById('new-team-name')?.value:null;
  let label;
  if(group==='team'&&!document.getElementById('new-team-name')){
   // Native prompt windows are unreliable in certain Electron contexts. Use a real input instead.
   label=await new Promise(resolve=>{
    const dialog=document.createElement('dialog');dialog.className='wset-team-create-dialog';
    dialog.innerHTML='<form method="dialog"><h3>Opprett ansattprofil</h3><label>Navn på ansatt<input name="employeeName" maxlength="160" required autocomplete="off" placeholder="Navn på ansatt"></label><div class="wset-team-create-actions"><button value="cancel" type="button" data-cancel-team-create>Avbryt</button><button value="create" type="submit">Opprett ansatt</button></div></form>';
    document.body.appendChild(dialog);
    dialog.querySelector('[data-cancel-team-create]').addEventListener('click',()=>dialog.close('cancel'));
    dialog.addEventListener('close',()=>{const value=dialog.returnValue==='create'?dialog.querySelector('[name="employeeName"]').value:'';dialog.remove();resolve(value)},{once:true});
    dialog.showModal();dialog.querySelector('[name="employeeName"]').focus();
   });
  }else label=group==='team'?typed:(await window.wsetConfirm.prompt(`Navn på ny ${singular[group]}:`, '', {"title":"Opprett oppføring","label":"Opprett"}));
  if(!label?.trim()){if(group==='team'&&document.getElementById('new-team-name'))toast('Skriv inn navn på den ansatte først.',true);return;}
  const slug=label.toLowerCase().replace(/æ/g,'ae').replace(/ø/g,'o').replace(/å/g,'a').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
  if(!slug||!/[a-z]/.test(slug[0])){toast('Navnet må inneholde bokstaver.',true);return;}
  let id=slug,number=2;while(records(group).some(x=>x.id===id))id=`${slug}-${number++}`;
  if(tab==='pages')inlineSelection[group]=id;else recordId=id;
  await change({action:'collection:add',collection:group,id,title:label.trim()});
 }
 function setupPanelResize(){
  for(const [id,css,sign,min,max] of [['resize-tree','--wset-side-width',1,185,460],['resize-inspector','--wset-inspector-width',-1,240,530]]){
   const grip=$(id),key='wset-width-'+id;const apply=n=>{const width=Math.max(min,Math.min(max,n));document.body.style.setProperty(css,width+'px');grip.setAttribute('aria-valuenow',String(width));try{(window.wsetPrefs||localStorage).setItem(key,String(width))}catch{}};
   try{const saved=Number((window.wsetPrefs||localStorage).getItem(key));if(saved)apply(saved)}catch{}
   const width=()=>parseFloat(getComputedStyle(document.body).getPropertyValue(css));
   grip.addEventListener('pointerdown',e=>{if(e.button!==0)return;const x=e.clientX,w=width();grip.setPointerCapture(e.pointerId);const move=e=>apply(w+sign*(e.clientX-x));const stop=()=>{grip.removeEventListener('pointermove',move);grip.removeEventListener('lostpointercapture',stop)};grip.addEventListener('pointermove',move);grip.addEventListener('lostpointercapture',stop);});
   grip.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();apply(width()+sign*(e.key==='ArrowRight'?16:-16));}});
  }
 }
 function init(){
  initProjectWorkspace();
  window.wsetWorkspace?.init({api,onChange:()=>{if(area==='templates')renderUtility();if(area==='overview')void refreshProjectCount();void getSitesCatalogue({force:true}).catch(()=>{});if($('project-library-dialog').open)window.wsetProjectDashboard?.refresh?.();}});
  window.wsetTemplateLibrary?.init({api,create:(entry,onError)=>createFromLibrary(entry,onError)});
  languageWorkspace=window.wsetLanguageWorkspace?.create({host:$('language-workspace'),api,change,toast,canConfigure:()=>moduleConfig('translation-engine'),addLanguage:()=>{$('add-language-form').reset();$('language-dialog').showModal()},isActive:()=>area==='languages'&&!!current&&workspaceEditing()});
  try{const saved=(window.wsetPrefs||localStorage).getItem('wset-navigation-mode-rc18');navMode=saved==='compact'?'compact':'expanded';treeVisible=(window.wsetPrefs||localStorage).getItem('wset-tree-visible')!=='false';inspectorVisible=(window.wsetPrefs||localStorage).getItem('wset-inspector-visible')!=='false'}catch{}
  const setPanel=(which,visible)=>{if(which==='tree'){treeVisible=visible;try{(window.wsetPrefs||localStorage).setItem('wset-tree-visible',String(visible))}catch{}}else{inspectorVisible=visible;try{(window.wsetPrefs||localStorage).setItem('wset-inspector-visible',String(visible))}catch{}}renderPrimaryNavigation()};
  $('toggle-tree-btn').addEventListener('click',()=>setPanel('tree',!treeVisible));
  $('toggle-inspector-btn').addEventListener('click',()=>setPanel('inspector',!inspectorVisible));
  $('primary-navigation').addEventListener('click',event=>{const b=event.target.closest('[data-area]');if(b)chooseArea(b.dataset.area==='library'?(workspaceProtected()?'overview':lastSitesArea):b.dataset.area)});
  $('nav-collapse-btn').addEventListener('click',()=>{navMode=navMode==='expanded'?'compact':'expanded';try{(window.wsetPrefs||localStorage).setItem('wset-navigation-mode-rc18',navMode)}catch{}renderPrimaryNavigation()});
  const toggleFocus=()=>{if(area==='overview')chooseArea('website');else{focusMode=!focusMode;renderPrimaryNavigation()}};
  $('focus-mode-btn').addEventListener('click',toggleFocus);
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!document.querySelector('dialog[open]')&&$('wset-account-menu').hidden&&focusMode){focusMode=false;renderPrimaryNavigation()}});
  overviewTasks=window.wsetOverviewTasks?.create({getKey:taskKey,storage:()=>window.wsetPrefs||localStorage,toast,host:$('overview-workspace'),dialog:$('overview-task-dialog')});
  $('utility-workspace').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled)return;if(b.dataset.libraryRoot){if(b.dataset.libraryRoot===current?.root)resume();else applyProject(()=>api.openRecent(b.dataset.libraryRoot));}else if(b.dataset.utility==='import')applyProject(()=>api.importEditableProject());else if(b.dataset.utility==='open')applyProject(()=>api.open());else if(b.dataset.utility==='publish-unlock'){void ensureEditing().then(ok=>{if(ok)renderAll();});}else if(['publish-new','publish-existing'].includes(b.dataset.utility)){const category=b.dataset.utility==='publish-new'?'New':'Existing';if(publicationLicensed(category))void (async()=>{await chooseArea('properties','propertyManager');if(area==='properties')await propertyManager.openQueue?.('',category);})().catch(e=>toast(e.message,true));}else if(b.dataset.utility==='publish-furniture'){void openPublication('Furniture');}else if(b.dataset.utility==='generate')generateWebsite();else if(b.dataset.utility==='publish-server')openPublication('website');else if(b.dataset.utility==='publish-rentals')void openRentalPublication();else if(b.dataset.utility==='publish-refresh')void refreshPublicationWorkspace();else if(b.dataset.utility==='publish-connect')void chooseArea('server');else if(b.dataset.utility==='publish-managed-connect'){const node=$('utility-workspace').querySelector('[data-publication-workspace]'),id=node?.querySelector('[data-pw=managed-profile]')?.value,scope=projectScope();if(id){b.disabled=true;void api.publicationConnect(id).then(()=>{if(sameProject(scope))toast('Server tilkoblet.');}).catch(e=>toast(e.message,true)).finally(()=>{if(sameProject(scope)&&area==='publishing')void refreshPublicationWorkspace();});}}else if(b.dataset.utility==='library')openProjectLibrary(e);else if(b.dataset.utility==='templates'){if(window.wsetTemplateGallery)chooseArea('templates');else window.wsetTemplateLibrary?.open();}else if(b.dataset.utility==='workspace')window.wsetWorkspace?.open();else if(b.dataset.utility==='refresh-library')renderUtility();});
  $('welcome-library').addEventListener('click',openProjectLibrary);
  const libraryDialog=$('project-library-dialog');
  $('project-library-close').addEventListener('click',()=>{if(!projectChanging)closeProjectLibrary();});
  libraryDialog.addEventListener('cancel',e=>{if(projectChanging)e.preventDefault();});
  libraryDialog.addEventListener('close',()=>{if(!libraryDialog.open){window.wsetProjectDashboard?.unmount?.();$('project-library-content').replaceChildren();const invoker=libraryInvoker;libraryInvoker=null;if(invoker?.isConnected&&invoker.getClientRects().length)invoker.focus({preventScroll:true});void refreshProjectCount();}});
  $('project-library-content').addEventListener('click',async e=>{const b=e.target.closest('button[data-utility]');if(!b||projectChanging)return;switch(b.dataset.utility){case 'templates':closeProjectLibrary();await chooseArea('templates');break;case 'workspace':window.wsetWorkspace?.open();break;case 'import':case 'open':if(await applyProject(()=>b.dataset.utility==='import'?api.importEditableProject():api.open(),err=>libraryToast(err.message,true),'overview'))closeProjectLibrary();break;}});
  $('welcome-last').addEventListener('click',e=>{const b=e.target.closest('[data-welcome-recent]');if(b)applyProject(()=>api.openRecent(b.dataset.welcomeRecent));});
  let archiveDialog=null;
  api.onOperationProgress?.(p=>{if(p?.operation!=='project-archive')return;if(p.phase==='finished'){archiveDialog?.close();return;}
   if(!['export','import'].includes(p.phase))return;
   if(!archiveDialog){const d=document.createElement('dialog');d.className='wset-confirm-dialog';d.innerHTML='<div class="wset-confirm-form"><header class="wset-confirm-head"><span class="wset-confirm-icon">↻</span><h2></h2></header><p role="status" class="wset-confirm-message"></p><progress style="width:100%" max="100" value="0"></progress><footer class="wset-confirm-actions"><button type="button" class="btn btn-outline">Avbryt</button></footer></div>';d.querySelector('h2').textContent=p.phase==='export'?'Eksporterer prosjekt':'Importerer prosjekt';d.addEventListener('cancel',e=>e.preventDefault());d.addEventListener('close',()=>{if(archiveDialog===d)archiveDialog=null;d.remove();},{once:true});d.querySelector('button').onclick=async()=>{const b=d.querySelector('button');b.disabled=true;try{const result=await api.operationsList();const op=result.items.find(x=>x.channel==='wset:project:'+ (p.phase==='export'?'export-zip':'import-zip'));if(!op||!await api.operationCancel(op.id))b.disabled=false;else d.querySelector('p').textContent='Avbryter …';}catch(e){b.disabled=false;toast(e.message,true);}};document.body.append(d);archiveDialog=d;d.showModal();}
   const bar=archiveDialog.querySelector('progress'),ratio=p.total?Math.min(100,Math.round(p.done/p.total*100)):0;bar.value=ratio;archiveDialog.querySelector('p').textContent=ratio+' % · '+p.files+' / '+p.count+' filer · '+(p.done/1024**2).toFixed(1)+' / '+(p.total/1024**2).toFixed(1)+' MiB';
  });
  $('overview-workspace').addEventListener('click',event=>{if(event.target.closest('[data-overview-export]')){if(exportLicensed())void exportEditable('project');return;}if(event.target.closest('[data-open-project-library]')){openProjectLibrary(event);return;}if(event.target.closest('[data-resume]')){void resume().catch(error=>toast(error.message||String(error),true));return;}const next=event.target.closest('[data-overview-area]');if(next){if(next.dataset.overviewSetting){const route=next.dataset.overviewSetting;void (async()=>{if(lockedCategories.has(route)&&!await ensureEditing())return;settingsCategory=route;await chooseArea(next.dataset.overviewArea,next.dataset.overviewTab||null);})();}else chooseArea(next.dataset.overviewArea,next.dataset.overviewTab||null);}else if(event.target.closest('[data-overview-validate]'))validate();});
  $('welcome-import').addEventListener('click',()=>applyProject(()=>api.importEditableProject()));
  $('welcome-open').addEventListener('click',()=>applyProject(()=>api.open()));
  $('welcome-recent').addEventListener('click',e=>{const button=e.target.closest('[data-welcome-recent]');if(button)applyProject(()=>api.openRecent(button.dataset.welcomeRecent));});

  $('undo-btn').addEventListener('click',()=>undoRedo('undo'));$('redo-btn').addEventListener('click',()=>undoRedo('redo'));
  $('save-btn').addEventListener('click',save);$('validate-btn').addEventListener('click',validate);$('refresh-btn').addEventListener('click',async()=>{if(await flushInline())refreshPreview();});
  $('export-start-btn').addEventListener('click',performExport);
  $('website-export-dialog').addEventListener('close',()=>{exportModuleCheck++;});
  $('export-close-btn').addEventListener('click',()=>$('website-export-dialog').close());
  $('export-send-btn').addEventListener('click',()=>{$('website-export-dialog').close();void chooseArea(serverLicensed()?'server':'publishing');});
  $('export-backup-btn').addEventListener('click',async()=>{try{await api.publishFolder('Backup')}catch(error){toast(error.message||String(error),true)}});
  $('publication-transfer-form').addEventListener('submit',submitPublication);
  $('publication-cancel').addEventListener('click',()=>{if(!publicationInProgress)$('publication-transfer-dialog').close();});
  $('publication-transfer-dialog').addEventListener('cancel',e=>{if(publicationInProgress)e.preventDefault();});
  $('publication-connect').addEventListener('click',()=>{$('publication-transfer-dialog').close();void chooseArea(serverLicensed()?'server':'publishing');});
  $('publication-account').addEventListener('input',publicationPaths);$('publication-webroot').addEventListener('change',publicationPaths);
  $('export-reveal-btn').addEventListener('click',async()=>{try{await api.revealExport()}catch(error){toast(error.message||String(error),true)}});
  $('website-export-dialog').addEventListener('cancel',event=>{if(exportBusy)event.preventDefault()});
  api.onExportProgress(info=>{if(!exportBusy)return;if(info?.message)$('export-status').textContent=String(info.message).slice(0,280)});
  $('content-type').addEventListener('change',e=>{const b=[...$('editor-tabs').querySelectorAll('[data-tab]')].find(b=>b.dataset.tab===e.target.value);b?.click();});
  $('tree-search').addEventListener('input',e=>{treeSearch=e.target.value;$('pages-list').innerHTML=renderPagesTree();storeContext();});
  $('preview-mode').addEventListener('click',async()=>{if(!await flushInline())return;previewOnly=!previewOnly;updatePreviewMode();storeContext();$('preview-status').textContent=previewOnly?'Forhåndsvisning uten redigeringsmarkeringer':'Klikk for å velge · Dobbeltklikk på tekst for å redigere';focusPreview(false);});
  setupPanelResize();
  $('editor-tabs').addEventListener('click',async e=>{const button=e.target.closest('[data-tab]');if(!button)return;if(tab==='propertyManager'&&button.dataset.tab!==tab&&!(await propertyManager.canLeave()))return;area=button.dataset.areaFor||area;tab=button.dataset.tab;inspectorPane='content';
   if(labels[tab]){recordId=records()[0]?.id||null;showContentPreview(tab,recordId);return;}
   if(tab==='media')mediaId=media[0]?.id;
   if(tab==='languages'){await refreshLanguageData();renderAll();refreshPreview();return;}
   if(tab==='brand'){pageId='home';sectionId=null;}
   renderAll();
   if(tab==='pages'||tab==='brand')refreshPreview();
  });

  $('preview-lang').addEventListener('change',e=>chooseLanguage(e.target.value));
  $('inspector-panel-tabs').addEventListener('click',e=>{const b=e.target.closest('[data-inspector-pane]');if(!b)return;inspectorPane=b.dataset.inspectorPane;renderInspector();storeContext();});
  $('site-preview').addEventListener('load',()=>{if(!current)return;previewLoaded=false;focusPreview(false);if(previewIdentity)try{$('site-preview').contentWindow?.postMessage({kind:'wset-preview-ping'},current.previewBase)}catch{}});
  document.querySelectorAll('[data-device]').forEach(btn=>btn.addEventListener('click',()=>{device=btn.dataset.device;
   document.querySelectorAll('[data-device]').forEach(b=>{b.classList.toggle('selected',b===btn);b.setAttribute('aria-pressed',String(b===btn))});$('preview-sheet').className='preview-sheet '+(device==='desktop'?'':device);renderPrimaryNavigation();storeContext();}));
  $('pages-list').addEventListener('click',async e=>{
   const templateContent=e.target.closest('[data-template-content]');if(templateContent){await chooseTemplateContent(templateContent.dataset.templateContent);return;}
   const branch=e.target.closest('[data-tree-branch]');if(branch){const open=openPageBranches(),key=branch.dataset.treeBranch;if(open.has(key))open.delete(key);else{if(key.startsWith('linked:page:')){const node=pageTreeModel(pages(),current.site.editorPageGroups).nodes.get(key.slice('linked:page:'.length));for(const sibling of node?.parent?.children||[])if(sibling!==node)open.delete('linked:'+sibling.key);}open.add(key);if(key==='page:'+pageId&&!pageTreeModel(pages(),current.site.editorPageGroups).nodes.get(pageId)?.pairs?.size){treeCollapsed=true;storeContext();}}renderSidebar();const next=[...$('pages-list').querySelectorAll('[data-tree-branch]')].find(b=>b.dataset.treeBranch===key&&b.className===branch.className);next?.focus({preventScroll:true});return;}
   const del=e.target.closest('[data-delete-page-shortcut]');
   if(del){const id=del.dataset.deletePageShortcut,p=current.site.sitePages.find(x=>x.id===id);if(!p||id==='home')return;
    if((await window.wsetConfirm.confirm(`Slette siden «${local(p.title)}» permanent fra prosjektet? Alle seksjonene på siden slettes. Lagre prosjektet etterpå.`, {"title":"Bekreft sletting","label":"Slett","type":"warning","destructive":true,"icon":""})))await change({action:'page:delete',id});return;
   }
   const moveS=e.target.closest('[data-sidebar-move-section]');
   if(moveS){await change({action:'section:move',pageId:moveS.dataset.sectionPage||pageId,id:moveS.dataset.sidebarMoveSection,direction:Number(moveS.dataset.direction)});return;}
   const moveR=e.target.closest('[data-tree-move-record]');
   if(moveR){await change({action:'collection:move',collection:moveR.dataset.treeGroup,id:moveR.dataset.treeMoveRecord,direction:Number(moveR.dataset.direction)});return;}
   const addR=e.target.closest('[data-tree-add-record]');
   if(addR){await addRecord(addR.dataset.treeAddRecord);return;}
   const recordButton=e.target.closest('[data-tree-record]');
   if(recordButton){selectedDesignTarget=null;designRole='heading';inlineSelection[recordButton.dataset.treeGroup]=recordButton.dataset.treeRecord;inspectorPane='content';renderSidebar();renderInspector();storeContext();focusPreview(true);return;}
   const addSection=e.target.closest('[data-tree-add-section]');if(addSection){await openSectionPicker(addSection.dataset.sectionPage,setPanel);return;}
   const property=e.target.closest('[data-tree-property]');if(property){await selectPage('properties',property.dataset.treeProperty);return;}
   const sec=e.target.closest('[data-sidebar-section]');
   if(sec){const scope=projectScope(),targetPage=sec.dataset.sectionPage||pageId,id=sec.dataset.sidebarSection;if(targetPage!==pageId)await selectPage(targetPage);if(!sameProject(scope)||pageId!==targetPage||!page()?.sections.some(s=>s.id===id))return;await selectSection(id);focusPreview(true);renderSidebar();return;}
   const btn=e.target.closest('[data-page]');if(btn){if(btn.dataset.page===pageId&&e.target.closest('[data-tree-chevron]')){treeCollapsed=!treeCollapsed;renderSidebar();storeContext();return;}area='website';tab='pages';await selectPage(btn.dataset.page)}
  });
  // Dragging changes the existing page order only; it never reparents pages.
  function sameTreeParent(a,b){const model=pageTreeModel(pages(),current.site.editorPageGroups);return model.nodes.get(a)?.parent?.key===model.nodes.get(b)?.parent?.key;}
  // Sections and records remain restricted to their own page/collection.
  $('pages-list').addEventListener('dragstart',e=>{
   const section=e.target.closest('[data-tree-drag-section]'),item=e.target.closest('[data-tree-drag-record]'),pageRow=e.target.closest('[data-tree-drag-page]');
   dragItem=item?{kind:'record',id:item.dataset.treeDragRecord,group:item.dataset.treeGroup,pageId}:section?{kind:'section',id:section.dataset.treeDragSection,pageId:section.dataset.sectionPage||pageId}:pageRow&&pageRow.dataset.treeDragPage!=='home'?{kind:'page',id:pageRow.dataset.treeDragPage}:null;
   if(!dragItem){e.preventDefault();return;}
   e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',dragItem.id);
  });
  $('pages-list').addEventListener('dragover',e=>{
   const row=dragItem?.kind==='page'?e.target.closest('[data-tree-drag-page]'):dragItem?.kind==='record'?e.target.closest('[data-tree-drag-record]'):e.target.closest('[data-tree-drag-section]');
   $('pages-list').querySelectorAll('.drag-over').forEach(n=>n.classList.remove('drag-over'));
   if(!row||!dragItem||(dragItem.kind!=='page'&&dragItem.pageId!==pageId)||(dragItem.kind==='section'&&row.dataset.sectionPage!==dragItem.pageId)||(dragItem.kind==='record'&&row.dataset.treeGroup!==dragItem.group)||row.dataset.treeDragPage==='home'||(dragItem.kind==='page'&&!sameTreeParent(dragItem.id,row.dataset.treeDragPage)))return;
   e.preventDefault();e.dataTransfer.dropEffect='move';row.classList.add('drag-over');
  });
  $('pages-list').addEventListener('drop',async e=>{
   const dragged=dragItem;dragItem=null;$('pages-list').querySelectorAll('.drag-over').forEach(n=>n.classList.remove('drag-over'));
   if(!dragged||(dragged.kind!=='page'&&dragged.pageId!==pageId))return;
   const row=dragged.kind==='page'?e.target.closest('[data-tree-drag-page]'):dragged.kind==='record'?e.target.closest('[data-tree-drag-record]'):e.target.closest('[data-tree-drag-section]');
   if(!row||(dragged.kind==='section'&&row.dataset.sectionPage!==dragged.pageId)||(dragged.kind==='record'&&row.dataset.treeGroup!==dragged.group)||row.dataset.treeDragPage==='home'||(dragged.kind==='page'&&!sameTreeParent(dragged.id,row.dataset.treeDragPage)))return;
   const beforeId=dragged.kind==='page'?row.dataset.treeDragPage:dragged.kind==='record'?row.dataset.treeDragRecord:row.dataset.treeDragSection;
   if(dragged.id===beforeId)return;e.preventDefault();
   if(dragged.kind==='page'){const bounds=row.getBoundingClientRect();const after=e.clientY>bounds.top+bounds.height/2;await change({action:'page:reorder',id:dragged.id,...(after?{afterId:beforeId}:{beforeId})});}
   else if(dragged.kind==='record')await change({action:'collection:reorder',collection:dragged.group,id:dragged.id,beforeId});
   else await change({action:'section:reorder',pageId,id:dragged.id,beforeId});
  });
  $('pages-list').addEventListener('dragend',()=>{dragItem=null;$('pages-list').querySelectorAll('.drag-over').forEach(n=>n.classList.remove('drag-over'))});
  $('pages-list').addEventListener('change',async e=>{
   const {togglePage:id,toggleProperty:category,toggleSection:section}=e.target.dataset,value=e.target.checked;
   if(!current||(!id&&!category&&!section)||id==='home')return;
   const scope=projectScope(),targetPage=e.target.dataset.sectionPage||pageId;
   const payload=id?{action:'page:update',id,field:'enabled',value}:section?{action:'section:update',pageId:targetPage,id:section,field:'enabled',value}:{action:'property-module:update',id:category,field:'enabled',value};
   if(!await commitContextField()||!await flushInline()||!sameProject(scope)){if(sameProject(scope))renderSidebar();return;}
   await change(payload);
  });
  $('new-page-btn').addEventListener('click',()=>{
   $('add-page-form').reset();
   const supported=current.site.pageTemplate?.blank?.available===true;
   $('blank-template-status').textContent=supported?'Siden opprettes som utkast med tomt innhold og design fra aktiv mal.':'Aktiv nettsidemal har foreløpig ingen kompatibel tom sidemal. Funksjonen blir tilgjengelig når malen leverer denne.';
   $('new-page-submit').disabled=!supported;
   $('page-dialog').showModal();
  });
  $('add-page-form').addEventListener('submit',e=>{e.preventDefault();if(e.submitter?.value==='cancel'){$('page-dialog').close();return;}
   const values=new FormData(e.target);$('page-dialog').close();change({action:'page:add',title:values.get('title'),slug:values.get('slug')});});
  $('collection-list').addEventListener('click',async e=>{const templateContent=e.target.closest('[data-template-content]');if(templateContent){await chooseTemplateContent(templateContent.dataset.templateContent);return;}if(e.target.closest('[data-add-demo-team]')){if(await change({action:'team:add-samples'}))toast('Demoansatte lagt til. Husk å lagre.');return;}const b=e.target.closest('[data-record]');if(b){recordId=b.dataset.record;inspectorPane=tab==='team'?'images':'content';showContentPreview(tab,recordId)}});
  $('new-record-btn').addEventListener('click',()=>addRecord(tab));
  $('xml-language-preset').addEventListener('change',e=>{
    const names={no:['Norsk','🇳🇴'],en:['English','🇬🇧'],es:['Español','🇪🇸'],de:['Deutsch','🇩🇪'],da:['Dansk','🇩🇰'],fi:['Suomi','🇫🇮'],fr:['Français','🇫🇷'],nl:['Nederlands','🇳🇱'],pl:['Polski','🇵🇱'],sv:['Svenska','🇸🇪'],ru:['Русский','🇷🇺']};
    const selected=names[e.target.value];if(!selected)return;
    const form=$('add-language-form');form.elements.namedItem('code').value=e.target.value;
    form.elements.namedItem('name').value=selected[0];form.elements.namedItem('flag').value=selected[1];
  });
  $('new-language-btn').addEventListener('click',()=>{$('xml-language-preset').value='';$('language-dialog').showModal()});
  $('add-language-form').addEventListener('submit',async e=>{e.preventDefault();if(e.submitter?.value==='cancel'){$('language-dialog').close();return;}const d=new FormData(e.target);$('language-dialog').close();const code=String(d.get('code')||'').trim().toLowerCase();await change({action:'language:add',code,name:d.get('name'),flag:d.get('flag')});if(current.site.languages.some(l=>l.code===code)){if(area==='languages'){languageWorkspace?.selectTarget(code);return;}locale=code;await refreshLanguageData();renderAll();refreshPreview();}});
  $('languages-list').addEventListener('click',async e=>{const b=e.target.closest('[data-select-language]');if(!b)return;locale=b.dataset.selectLanguage;await refreshLanguageData();renderAll();refreshPreview()});
  $('media-workspace').addEventListener('click',async e=>{const host=$('media-workspace'),menu=e.target.closest('.pm-action-menu');host.querySelectorAll('.mw-header .pm-action-menu[open]').forEach(d=>{if(d!==menu)d.open=false;});const b=e.target.closest('button');if(!b||b.disabled)return;if(b.dataset.mwCategory!==undefined){mediaCategory=b.dataset.mwCategory;mediaPage=1;mediaId=null;renderMediaWorkspace();}else if(b.dataset.mwItem!==undefined){mediaId=b.dataset.mwItem;renderMediaWorkspace();}else if(b.dataset.mwView!==undefined){mediaView=b.dataset.mwView;renderMediaWorkspace();}else if(b.dataset.mwPage!==undefined){mediaPage=Number(b.dataset.mwPage);renderMediaWorkspace();}else if(b.dataset.mwRef!==undefined)await openMediaReference(asset()?.placements?.[Number(b.dataset.mwRef)]);else if(b.dataset.mwAction){if(menu)menu.open=false;await mediaWorkspaceAction(b.dataset.mwAction);}});
  $('media-workspace').addEventListener('input',e=>{if(e.target.id!=='mw-search')return;mediaSearch=e.target.value;const pos=e.target.selectionStart;mediaPage=1;renderMediaWorkspace();$('mw-search').focus();$('mw-search').setSelectionRange(pos,pos);});
  $('media-workspace').addEventListener('change',async e=>{const el=e.target;if(el.id==='mw-status'){mediaUsageFilter=el.value;mediaPage=1;renderMediaWorkspace();}else if(el.id==='mw-sort'){mediaSort=el.value;mediaPage=1;renderMediaWorkspace();}else if(el.id==='mw-alt-lang'){locale=el.value;renderMediaWorkspace();$('mw-alt-lang')?.closest('details')?.setAttribute('open','');}else if(el.dataset.mwAlt){await change({...JSON.parse(el.dataset.mwAlt),locale,value:el.value});$('mw-alt-lang')?.closest('details')?.setAttribute('open','');}else if(el.dataset.mwAssign&&asset()){const m=asset(),ids=new Set(m.manual||[]);if(el.checked)ids.add(el.dataset.mwAssign);else ids.delete(el.dataset.mwAssign);await change({action:'media:categorize',id:m.id,categories:[...ids]});}});
  $('media-upload-btn').addEventListener('click',upload);
  $('media-search').addEventListener('input',e=>{mediaSearch=e.target.value;renderSidebar();$('media-search').focus();$('media-search').setSelectionRange(mediaSearch.length,mediaSearch.length)});
  $('media-filter').addEventListener('change',e=>{mediaFilter=e.target.value;renderSidebar()});
  $('media-list').addEventListener('click',e=>{const b=e.target.closest('[data-media]');if(b){mediaId=b.dataset.media;renderAll()}});
  $('inspector-body').addEventListener('toggle',e=>{const d=e.target;if(d.matches?.('.wset-context-extra')&&d.isConnected){const t=contextualTarget();if(t){const key=contextExtraKey(t);if(d.open)contextExtraOpen.add(key);else contextExtraOpen.delete(key);}return;}if(d.matches?.('.wset-global-design')&&d.isConnected)globalDesignOpen=d.open;if(!d.matches?.('details[data-copy-group]')||!d.isConnected)return;const open=templateOpenGroups.get(templateContext())||new Set(['Seksjonsinnhold']);if(d.open)open.add(d.dataset.copyGroup);else open.delete(d.dataset.copyGroup);templateOpenGroups.set(templateContext(),open);},true);
  $('settings-workspace').addEventListener('input',e=>{if(e.target.matches('input[data-command],textarea[data-command]')){$('save-btn').disabled=false;$('dirty-tag').hidden=false;}});
  $('settings-workspace').addEventListener('change',settingsFieldChanged);
  $('settings-workspace').addEventListener('click',settingsClicked);
  let quickDrag=null;const quickHost=$('settings-workspace');
  quickHost.addEventListener('dragstart',e=>{const handle=e.target.closest('[data-quick-drag]');if(!handle)return;quickDrag={scope:projectScope(),locale:assistantLocale,index:Number(handle.dataset.quickDrag)};e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',String(quickDrag.index));});
  quickHost.addEventListener('dragover',e=>{if(quickDrag&&sameProject(quickDrag.scope)&&quickDrag.locale===assistantLocale&&e.target.closest('[data-quick-index]')){e.preventDefault();e.dataTransfer.dropEffect='move';}});
  quickHost.addEventListener('drop',e=>{const target=e.target.closest('[data-quick-index]'),d=quickDrag;quickDrag=null;if(!target||!d||!sameProject(d.scope)||d.locale!==assistantLocale||settingsCategory!=='assistant')return;e.preventDefault();const rows=assistantShortcutRows(),j=Number(target.dataset.quickIndex);if(!rows[d.index]||!rows[j]||j===d.index)return;rows.splice(j,0,rows.splice(d.index,1)[0]);setAssistantShortcutRows(rows);});
  quickHost.addEventListener('dragend',()=>{quickDrag=null;});
  window.addEventListener('wset-ui-language-change',()=>{if($('inspector-body')?.querySelector('.wset-icon-field')&&current){const scroll=$('inspector-body').scrollTop;renderInspector();$('inspector-body').scrollTop=scroll;}});
  $('brand-form').addEventListener('change',handleField);$('inspector-body').addEventListener('change',handleField);
  $('inspector-body').addEventListener('input',e=>{if(e.target.id==='language-search'){translationSearch=e.target.value.trim().toLocaleLowerCase();applyTranslationFilter();}if(['focus-x','focus-y'].includes(e.target.id)){const label=$(e.target.id+'-label');if(label)label.textContent=e.target.value}});
  $('inspector-body').addEventListener('click',async e=>{
   const move=e.target.closest('[data-property-contact-move]'),auto=e.target.closest('[data-property-contact-auto]');
   if(!move&&!auto)return;
   let ids=null;if(move){ids=propertyContactSelection();const i=ids.indexOf(move.dataset.personId),j=i+Number(move.dataset.propertyContactMove);if(i<0||j<0||j>=ids.length)return;[ids[i],ids[j]]=[ids[j],ids[i]];}
   if(await flushInline())await change({action:'property-module:update',field:'contactAgentIds',value:ids});
  });
  $('inspector-body').addEventListener('change',e=>{if(e.target.id==='translation-filter'){translationFilter=e.target.value;applyTranslationFilter();}});
  $('inspector-body').addEventListener('click',async e=>{const tr=e.target.closest('[data-context-translate]');if(tr){const t=contextualTarget(),key=t&&contextTranslationKey(t),origin=current?.root,from=locale,to=$('context-translate-target')?.value;if(!key||!to)return;tr.disabled=true;try{if(!await commitContextField()||!await flushInline()||current?.root!==origin)return;const [a,b]=await Promise.all([api.languageEntries(from),api.languageEntries(to)]);const sourceText=a.entries.find(x=>x.key===key)?.value,expected=b.entries.find(x=>x.key===key)?.value;if(!sourceText?.trim()||expected===undefined)throw Error('Tekstfeltet støtter ikke automatisk oversettelse. Bruk Språk.');if(expected.trim()&&!(await window.wsetConfirm.confirm('Erstatte eksisterende oversettelse?', {"title":"Erstatt oversettelser","label":"Erstatt","type":"warning","destructive":false,"icon":""})))return;toast('Oversetter tekstfelt lokalt …');const r=await api.translateContent({source:from,target:to,text:sourceText});if(current?.root!==origin)return;if(await change({action:'language:auto-translate',source:from,target:to,items:[{key,sourceText,expected,value:r.text}]}))toast('Oversettelse lagret.');}catch(err){toast(err.message||String(err),true);}finally{tr.disabled=false;}return;}const back=e.target.closest('[data-context-back]');if(back){if(!await commitContextField())return;selectedDesignTarget=null;designRole='heading';inspectorPane='content';renderInspector();focusPreview(false);storeContext();return;}const toggle=e.target.closest('[data-context-toggle]');if(toggle){const payload=designCommand(toggle);if(await commitContextField()&&await flushInline())await change(payload);return;}const reset=e.target.closest('[data-design-reset]');if(reset){const payload=designCommand(reset,true);if(await commitContextField()&&await flushInline())await change(payload);return;}
   const b=e.target.closest('button');if(!b)return;
   if(b.hasAttribute('data-service-item-add')||b.hasAttribute('data-service-item-delete')){
    const scope=projectScope(),id=b.dataset.serviceItemRecord,deleting=b.hasAttribute('data-service-item-delete'),index=Number(b.dataset.serviceItemDelete);
    b.disabled=true;
    try{
     if(!await commitContextField()||!await flushInline()||!sameProject(scope)||!b.isConnected)return;
     const row=current.site.services.find(r=>r.id===id)?.items?.[index];
     if(deleting){
      if(row===undefined)return;
      if((typeof row==='string'?row.trim():Object.values(row||{}).some(v=>typeof v==='string'&&v.trim()))&&!await window.wsetConfirm.confirm('Slett tjenestepunktet på alle språk?',{title:'Slett tjenestepunkt',label:'Slett',type:'warning',destructive:true,icon:''}))return;
      if(!sameProject(scope)||!b.isConnected)return;
     }
     const payload=deleting?{action:'collection:item-delete',collection:'services',id,index,expected:JSON.stringify(row)}:{action:'collection:item-add',collection:'services',id};
     if(await change(payload)&&!deleting)$('inspector-body').querySelector('.wset-service-item-row:last-of-type textarea')?.focus({preventScroll:true});
    }finally{if(b.isConnected)b.disabled=false;}
    return;
   }
   if(b.dataset.wsetIconChoice!==undefined){const scope=projectScope(),payload={action:'collection:update',collection:b.dataset.iconGroup,id:b.dataset.iconRecord,field:b.dataset.iconField,value:b.dataset.wsetIconChoice};if(b.getAttribute('aria-pressed')==='true')return;b.disabled=true;try{if(await commitContextField()&&await flushInline()&&sameProject(scope))await change(payload);}finally{if(b.isConnected)b.disabled=false;}return;}
   if(b.dataset.inspectorLang!==undefined){await chooseLanguage(b.dataset.inspectorLang);return;}
   if(b.dataset.langExport!==undefined){try{const file=await api.languageExport(locale);if(file)toast('Språkfil lagret: '+file);}catch(error){toast(error.message||String(error),true)}return;}
   if(b.dataset.langImport!==undefined){try{const picked=await api.languageImportSelect();if(!picked)return;const r=picked.inspection;if(!r.ok)throw Error(r.errors.join(' · '));if(!(await window.wsetConfirm.confirm(`Importer oversettelser for ${picked.pack.locale}?\n${r.changed} endringer, ${r.added} nye, ${r.ignored} ukjente nøkler ignorert.\nEksisterende oversettelser slettes ikke.`, {"title":"Importer","label":"Importer","type":"question","destructive":false,"icon":""})))return;locale=picked.pack.locale;await change({action:'language:import',pack:picked.pack});toast('Språkfil importert. Husk å lagre prosjektet.')}catch(error){toast(error.message||String(error),true)}return;}
   if(b.dataset.moveLanguage!==undefined){await change({action:'language:move',code:locale,direction:Number(b.dataset.moveLanguage)});return;}
   if(b.dataset.deleteLanguage!==undefined){if((await window.wsetConfirm.confirm(`Fjerne ${locale} fra språklisten? Standardspråket kan ikke slettes.`, {"title":"Bekreft fjerning","label":"Fjern","type":"warning","destructive":true,"icon":""}))){await change({action:'language:remove',code:locale});locale=current.site.defaultLanguage;await refreshLanguageData();renderAll();refreshPreview()}return;}
   if(b.dataset.clearSection!==undefined){sectionId=null;templateEntries=[];renderAll();return;}
   if(b.dataset.editorRecord){inlineSelection[b.dataset.editorGroup]=b.dataset.editorRecord;renderInspector();focusPreview();return;}
   if(b.dataset.addDemoTeam!==undefined){const result=await change({action:'team:add-samples'});toast('Fiktive eksempelprofiler lagt til. De vises kun i forhåndsvisning. Husk å lagre.');return;}
   if(b.dataset.addRecord){await addRecord(b.dataset.addRecord);return;}
   if(b.dataset.section){await selectSection(b.dataset.section);focusPreview();return;}
   if(b.dataset.duplicateSection){await change({action:'section:duplicate',pageId,id:b.dataset.duplicateSection});inspectorPane='content';renderInspector();return;}
   if(b.dataset.duplicateRecord!==undefined){const group=tab==='pages'?sectionCollection(page(),section()):tab;await change({action:'collection:duplicate',collection:group,id:selectedRecordId(group)});inspectorPane='content';renderAll();return;}
   if(b.dataset.movePage){await change({action:'page:move',id:pageId,direction:Number(b.dataset.movePage)});return;}
   if(b.dataset.moveSection){await change({action:'section:move',pageId,id:b.dataset.moveSection,direction:Number(b.dataset.direction)});return;}
   if(b.dataset.templateContent){await chooseTemplateContent(b.dataset.templateContent);return;}
   if(b.dataset.addSection!==undefined){await submitSectionPicker(b);return;}
   if(b.dataset.deleteSection){if((await window.wsetConfirm.confirm('Fjern denne seksjonen?', {"title":"Bekreft fjerning","label":"Fjern","type":"warning","destructive":true,"icon":""}))){await change({action:'section:delete',pageId,id:b.dataset.deleteSection});sectionId=null;renderAll()}return;}
   if(b.dataset.deletePage!==undefined){if((await window.wsetConfirm.confirm('Fjern siden og dens seksjoner?', {"title":"Bekreft fjerning","label":"Fjern","type":"warning","destructive":true,"icon":""})))await change({action:'page:delete',id:pageId});return;}
   if(b.dataset.moveRecord){const group=tab==='pages'?sectionCollection(page(),section()):tab;await change({action:'collection:move',collection:group,id:selectedRecordId(group),direction:Number(b.dataset.moveRecord)});return;}
   if(b.dataset.deleteRecord!==undefined){const group=tab==='pages'?sectionCollection(page(),section()):tab,id=selectedRecordId(group);if((await window.wsetConfirm.confirm(`Fjern ${singular[group]} «${id}»? Seksjonen beholdes.`, {"title":"Bekreft fjerning","label":"Fjern","type":"warning","destructive":true,"icon":""}))){if(tab==='pages')inlineSelection[group]=null;else recordId=null;await change({action:'collection:delete',collection:group,id});if(tab!=='pages')recordId=records(group)[0]?.id||null;renderAll()}return;}
   if(b.dataset.openTeamImages!==undefined){inspectorPane='images';renderInspector();return;}
   if(b.dataset.removeTeamPortrait!==undefined){const id=tab==='pages'?selectedRecordId('team'):recordId;if(id)await change({action:'media:clear',target:{kind:'team',id},field:'portrait'});return;}
   if(b.dataset.replaceRef){await chooseReplacementMedia(b.dataset.replaceRef,b.dataset.currentImage);return;}
   if(b.dataset.openMediaSrc){await openMediaBySrc(b.dataset.openMediaSrc);return;}

   if(b.dataset.uploadMediaTarget){
    await chooseFieldMedia({...b.dataset});return;
   }
   if(b.dataset.addGallery!==undefined){await chooseGalleryMedia('gallery:add',{pageId,id:sectionId});return;}
   if(b.dataset.removeGallery!==undefined){await change({action:'gallery:remove',pageId,id:sectionId,index:Number(b.dataset.removeGallery)});return;}
   if(b.dataset.addProjectGallery!==undefined){await chooseGalleryMedia('project:gallery:add',{id:selectedRecordId('projects')});return;}
   if(b.dataset.removeProjectGallery!==undefined){await change({action:'project:gallery:remove',id:selectedRecordId('projects'),index:Number(b.dataset.removeProjectGallery)});return;}
   if(b.dataset.reframe!==undefined){const scope=projectScope();try{const id=mediaId,result=await api.mediaReframe({id,focusX:Number($('focus-x').value),focusY:Number($('focus-y').value)});if(!sameProject(scope))return;current=result;const list=await api.mediaList();if(!sameProject(scope))return;media=list;renderAll();refreshPreview();toast('Fokuspunkt oppdatert, bilder generert på nytt.');}catch(error){toast(error.message||String(error),true)}return;}
   if(b.dataset.assignSlot!==undefined){const key=$('inspector-body').querySelector('[data-command="_slotKey"]')?.value;
    const preset=$('inspector-body').querySelector('[data-command="_mediaPreset"]')?.value||'hero';
    await change({action:'media:slot',key,src:mediaSrc(asset(),preset)});return;}
  });
  window.addEventListener('message',e=>{if(!current||e.origin!==current.previewBase||e.source!==$('site-preview').contentWindow)return;
   if(e.data?.kind==='wset-inline-start'){
    const d=e.data;if(area!=='website'||previewOnly||d.href!==previewExpectedUrl||!page()?.sections.some(s=>s.id===d.sectionId)||inlineSession)return;
    let resolve;const done=new Promise(r=>resolve=r);inlineSession={session:d.session,root:current.root,href:d.href,pageId,locale,sectionId:d.sectionId,targetId:d.targetId,expected:d.expected,done,resolve};updateTop();return;
   }
   if(e.data?.kind==='wset-inline-finish'){
    const d=e.data,s=inlineSession;if(!s||s.session!==d.session||s.href!==d.href||s.root!==current.root||s.committing)return;
    if(!d.commit){completeInline(true);return;}s.committing=true;
    change({action:'inline:text',pageId:s.pageId,locale:s.locale,sectionId:s.sectionId,targetId:s.targetId,expected:s.expected,value:d.value}).then(ok=>{if(inlineSession===s)completeInline(ok===true);if(!ok)refreshPreview();});return;
   }
   if(e.data?.kind==='wset-inline-save'){if(e.data.href===previewExpectedUrl)save();return;}
   if(e.data?.kind==='wset-context-details'){
    const t=contextualTarget(),d=e.data;if(!t||area!=='website'||previewOnly||d.href!==previewExpectedUrl||d.sectionId!==sectionId)return;
    if(d.missing===t.id){selectedDesignTarget=null;designRole='heading';renderInspector();storeContext();return;}
    if(d.details?.id!==t.id||typeof d.details.expected!=='string'||typeof d.details.text!=='string')return;
    const fresh={...t,expected:d.details.expected,text:d.details.text,label:d.details.label,styleable:d.details.styleable===true,button:d.details.button===true,computed:d.details.computed||{}};if(JSON.stringify(fresh)===JSON.stringify(t))return;selectedDesignTarget=fresh;
    const active=document.activeElement,body=$('inspector-body');if(body.contains(active)&&active.matches('input,textarea,select')){
     // Refresh the effective values without replacing a field currently being edited.
     const scratch=document.createElement('div');scratch.innerHTML=contextualPanel(fresh);
     for(const input of body.querySelectorAll('[data-design-property],[data-context-text]')){if(input===active)continue;const replacement=[...scratch.querySelectorAll('[data-design-property],[data-context-text]')].find(x=>x.dataset.designProperty===input.dataset.designProperty&&x.tagName===input.tagName&&x.type===input.type);if(replacement){if(input.tagName==='SELECT')input.innerHTML=replacement.innerHTML;input.value=replacement.value;input.disabled=replacement.disabled;}}
     for(const button of body.querySelectorAll('[data-context-toggle]')){const replacement=[...scratch.querySelectorAll('[data-context-toggle]')].find(x=>x.dataset.contextToggle===button.dataset.contextToggle&&(x.dataset.contextToggle!=='align'||x.dataset.designValue===button.dataset.designValue));if(replacement){button.dataset.designValue=replacement.dataset.designValue;button.setAttribute('aria-pressed',replacement.getAttribute('aria-pressed'));}}
    }else renderInspector();storeContext();return;
   }
   if(e.data?.kind==='wset-preview-ready' &&previewIdentity&&e.data.href===previewExpectedUrl){
    previewLoaded=true;clearTimeout(previewReadyTimer);focusPreview(false);try{$('site-preview').contentWindow?.postMessage({kind:'cbpm-preview-restore-scroll',y:pendingPreviewScroll},current.previewBase)}catch{}lastPreviewScroll=pendingPreviewScroll;pendingPreviewScroll=0;restoringScroll=false;
    if(area==='website')$('preview-status').textContent=pageId==='properties'?(page()?.enabled===false?'Siden er skjult i publisering':propertyView!=='all'&&!propertyOn(propertyView)?'Kategorien er skjult i publisering':'Lokale XML-filer · serverdata ikke kontrollert'):pageId==='home'&&current.rendererHints?.capabilities?.includes('home.featured-properties')?'Lokale XML-filer · serverdata ikke kontrollert':previewOnly?'Forhåndsvisning uten redigeringsmarkeringer':'Klikk for å velge · Dobbeltklikk på tekst for å redigere';return;
   }
   if(e.data?.kind==='wset-preview-media-error'&&e.data.href===previewExpectedUrl){toast('Kunne ikke laste '+(e.data.media==='video'?'videoen. Kontroller format og kodek.':'et bilde i forhåndsvisningen.'),true);return;}
   if(e.data?.kind==='cbpm-preview-scroll'){if(area==='website'&&!restoringScroll&&e.data.href===previewExpectedUrl){lastPreviewScroll=Math.max(0,Number(e.data.y)||0);clearTimeout(scrollSaveTimer);scrollSaveTimer=setTimeout(storeContext,200);}return;}
   if(e.data?.kind==='cbpm-preview-select'&&page()?.sections.some(s=>s.id===e.data.id)){
    if(area!=='website'||previewOnly||(e.data.href&&e.data.href!==previewExpectedUrl))return;inspectorVisible=true;treeVisible=true;focusMode=false;treeSearch='';$('tree-search').value='';
    selectSection(e.data.id,typeof e.data.text==='string'?e.data.text.slice(0,10000):'',e.data.collection,e.data.recordId,e.data.targetKind,e.data.fieldHint,typeof e.data.imageSrc==='string'?e.data.imageSrc:'',e.data.inlineTarget,e.data.styleable===true,e.data.details);
   }
   if(area==='website'&&!previewOnly&&e.data?.kind==='wset-preview-brand'&&e.data.href===previewExpectedUrl){void choosePreviewBrand(e.data.field);
   }
   if(area==='website'&&e.data?.kind==='cbpm-preview-navigate'&&e.data.href===previewExpectedUrl&&current.site.sitePages.some(p=>p.id===e.data.pageId)){
    tab='pages';selectPage(e.data.pageId);
   }
  });
  window.addEventListener('beforeunload',storeContext);
  window.addEventListener('beforeunload',e=>{if(window.wsetPropertyServiceWorkspace?.hasPendingSettings()){e.preventDefault();e.returnValue=false;}});
  window.addEventListener('keydown',e=>{
   if($('project-library-dialog').open||$('app-update-dialog')?.open||document.querySelector('.wset-confirm-dialog[open],.sw-quick-dialog[open]'))return;
   if((e.ctrlKey||e.metaKey)&&e.shiftKey&&!e.altKey&&['1','2'].includes(e.key)){e.preventDefault();if(e.key==='1')setPanel('tree',!treeVisible);else setPanel('inspector',!inspectorVisible);return;}
   if(!(e.ctrlKey||e.metaKey)||e.altKey)return;
   const key=e.key.toLowerCase(),editing=e.target.closest?.('input,textarea,select,[contenteditable]');
   if(key==='s'){e.preventDefault();save();return;}
   if(editing)return; // Keep native text-field undo history intact.
   if(key==='z'){e.preventDefault();undoRedo(e.shiftKey?'redo':'undo');}
   if(key==='y'){e.preventDefault();undoRedo('redo');}
  });
 }
 async function prepareApplicationUpdate(confirmDraft){
  if(exportBusy||mediaBusy||settingsBusy){toast('Fullfør pågående operasjon før oppdatering.',true);return false;}
  if(current&&(!await commitContextField()||!await flushInline()))return false;
  if(window.wsetPropertyDrafts?.hasPending()){
   if(!await confirmDraft())return false;
   if(!await window.wsetPropertyDrafts.savePending())return false;
  }
  if(managerReady&&!(await propertyManager.canLeave()))return false;if(area==='rentals'&&!(await window.wsetRentalEditor?.canLeave()))return false;
  if(area==='furniture'&&!await window.wsetFurnitureWorkspace?.canLeave?.())return false;
  storeContext();return true;
 }
 function mountAccount(onAuthorized){if(!api?.accountStatus)throw Error('Autentisering er ikke tilgjengelig.');
  const button=$('wset-account-open'),menu=$('wset-account-menu'),container=$('wset-account-container'),dialog=$('wset-account-dialog'),form=$('wset-account-form'),error=$('wset-account-error'),submit=$('wset-account-submit'),detail=$('wa-detail-dialog'),password=$('wa-password'),toggle=$('wa-password-toggle');let profile=null,busy=false,settings=null,refreshing=false,epoch=0;
  const tr=s=>window.cbpmDesignerUi?.translate(s)||s;
  const closeMenu=()=>{menu.hidden=true;button.setAttribute('aria-expanded','false');};
  const initials=name=>String(name||'').trim().split(/\s+/).slice(0,2).map(s=>Array.from(s)[0]||'').join('').toUpperCase()||'W';
  const expiry=(account=profile)=>{const raw=account?.license?.expires;if(!raw)return 'Ingen utløpsdato';const iso=String(raw).slice(0,10),date=new Date(iso+'T00:00:00Z');return Number.isNaN(date.getTime())?iso:date.toLocaleDateString(({no:'nb-NO',en:'en-GB',es:'es-ES'})[window.cbpmDesignerUi?.getLanguage()||'no'],{timeZone:'UTC',day:'2-digit',month:'2-digit',year:'numeric'});};
  const role=(account=profile)=>account?.accountType?.name||account?.accessPolicy?.profile||account?.license?.accountType||(account?.user?.system?'Systemadministrator':'Bruker');
  const authUi=window.WSETAuthUI;let pinState=null,pinStatusEpoch=0;
  const authReady=!!authUi&&!!api.accountInitialPassword;
  async function refreshPin(){if(!authReady)return;const request=++pinStatusEpoch,account=profile,email=form.elements.email.value.trim();let p;try{p=await api.accountPinStatus(email);}catch(e){p={available:false,enabled:false};}if(request!==pinStatusEpoch||account!==profile||(!profile&&email!==form.elements.email.value.trim()))return;pinState=p;$('wa-pin-login').hidden=!!profile;$('wa-pin-login').disabled=!!profile||!email||!p.enabled;$('wa-pin-hint').hidden=!!profile||!email||(!p.locked&&p.enabled);$('wa-pin-hint').textContent=p.locked?'PIN sperret. Logg inn med passord.':p.enabled?'':'Logg inn med passord for å aktivere lokal PIN for denne kontoen.';$('wa-pin-state').textContent=p.locked?'PIN sperret – opprett en ny.':p.enabled?'Aktiv på denne PC-en':p.available?'Ikke aktivert':'Sikker lagring ikke tilgjengelig';$('wa-pin-enroll').disabled=!p.available;$('wa-pin-enroll').textContent=p.enabled||p.locked?'Endre':'Opprett';$('wa-pin-revoke').hidden=!(p.enabled||p.locked);}

  const completeLogin=r=>{if(r?.loginRequired){error.textContent=r.message||'Logg inn med nytt passord.';return;}profile=r;sessionAccess=r;error.textContent='';render();dialog.close();if(r?.rememberWarning)toast(r.rememberWarning,true);void onAuthorized().catch(e=>toast(e.message,true));};
  const clearSessionView=()=>{projectExportVersions.clear();settingsCatalogScope=null;settingsModules=[];++settingsRequest;sessionAccess=null;current=null;area='overview';workspaceData=null;workspaceMemory.clear();pageBranchMemory.clear();projectCount=null;catalogueCache=null;cataloguePending=null;catalogueSerial++;confirmedSitesTabs=[...baseSitesTabs];navigationEpoch++;$('site-preview').src='about:blank';for(const d of document.querySelectorAll('dialog[open]'))if(d!==dialog)d.close();renderEmptyWorkspace();};
  const render=()=>{container.hidden=false;$('wset-account-name').toggleAttribute('data-no-translate',!!profile);button.toggleAttribute('data-no-translate',!!profile);const avatar=$('wset-account-avatar');if(profile){avatar.textContent=initials(profile.user.name);$('wset-account-name').textContent=profile.user.name||profile.user.email;button.title=profile.user.name||profile.user.email;$('wa-menu-avatar').textContent=initials(profile.user.name);$('wa-menu-name').setAttribute('data-no-translate','');$('wa-menu-name').textContent=profile.user.name||profile.user.email;$('wa-menu-role').textContent=role();$('wa-menu-license').textContent='Aktiv lisens';}else{avatar.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5 21v-3a7 7 0 0 1 14 0v3"/></svg>';$('wset-account-name').textContent='Logg inn';button.title='Logg inn';closeMenu();}};
  const hidePassword=()=>{password.type='password';toggle.setAttribute('aria-pressed','false');toggle.setAttribute('aria-label','Vis passord');};
  const showLogin=async()=>{closeMenu();if(dialog.open)return;error.textContent='';hidePassword();password.value='';try{settings=await api.accountSettings();}catch(e){error.textContent=e.message;}form.elements.email.value=settings?.rememberedIdentifier||'';form.elements.remember.disabled=!settings?.rememberAvailable;form.elements.remember.checked=!!settings?.rememberAvailable;$('wa-pin-login').disabled=true;dialog.showModal();$('wa-email').focus();if(authReady){$('wa-forgot').hidden=$('wa-reset-code').hidden=false;void refreshPin();}};
  const closeLogin=()=>{if(!profile)return;dialog.close();};
  button.addEventListener('click',()=>{if(busy)return;if(!profile){void showLogin();return;}menu.hidden=!menu.hidden;button.setAttribute('aria-expanded',String(!menu.hidden));});
  document.addEventListener('pointerdown',e=>{if(!container.contains(e.target))closeMenu();});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){closeMenu();button.focus();}});
  form.addEventListener('input',()=>{if(!busy)error.textContent='';});form.elements.email.addEventListener('input',()=>{ $('wa-pin-login').disabled=true;void refreshPin();});dialog.addEventListener('cancel',e=>{e.preventDefault();closeLogin();});toggle.addEventListener('click',()=>{const show=password.type==='password';password.type=show?'text':'password';toggle.setAttribute('aria-pressed',String(show));toggle.setAttribute('aria-label',show?'Skjul passord':'Vis passord');});
  for(const b of document.querySelectorAll('[data-wa-close]'))b.addEventListener('click',()=>$(b.dataset.waClose).close());
  form.addEventListener('submit',async e=>{e.preventDefault();if(busy||profile)return;busy=true;submit.disabled=true;error.textContent='Kontrollerer lisens …';try{let r=await api.accountLogin({email:form.elements.email.value,password:password.value,remember:form.elements.remember.checked});password.value='';if(r.passwordChangeRequired){if(!authReady)throw Error('Oppdater WSET for førstegangsinnlogging.');r=await authUi.first(v=>api.accountInitialPassword(v));if(!r){await api.accountCancelLogin();error.textContent='Førstegangsinnlogging avbrutt.';return;}}completeLogin(r);}catch(e){error.textContent=e.message;}finally{password.value='';hidePassword();busy=false;submit.disabled=false;}});
  function renderDetails(account=profile){if(!account)return;$('wa-detail-name').setAttribute('data-no-translate','');
   $('wa-detail-avatar').textContent=initials(account.user.name);$('wa-detail-name').textContent=account.user.name||account.user.email;$('wa-detail-role').textContent=role(account);
   const kindLabels={trial:'Prøvelisens',monthly:'Månedslisens',annual:'Årslisens',permanent:'Permanent lisens',internal:'Intern utviklerlisens'};
   const kind=account.license?.kind;const rows=(id,items)=>{const list=$(id);list.replaceChildren();for(const [k,v,status] of items){if(v==null||v==='')continue;const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=k;dd.textContent=String(v);if(id==='wa-detail-content')dd.setAttribute('data-no-translate','');if(status)dd.className='wa-detail-active';list.append(dt,dd);}};
   rows('wa-detail-content',[['Navn',account.user.name||account.user.email],['E-postadresse',account.user.email],['Brukernavn',account.user.username]]);
   rows('wa-detail-license-content',[['Lisenstype',kind?(kindLabels[kind]||kind):null],['Gyldig til',expiry(account)]]);
   $('wa-security-info').hidden=!authReady;}
  window.addEventListener('wset-ui-language-change',()=>{if(detail.open&&profile)renderDetails();});
  function showDetails(){if(!profile)return;renderDetails();$('wa-detail-sync-feedback').hidden=true;if(!detail.open)detail.showModal();void refreshPin();}
  async function syncAccount(fromDetail=false){if(busy||!profile)return;busy=true;const generation=epoch,control=$('wa-detail-sync'),feedback=$('wa-detail-sync-feedback');control.disabled=true;feedback.hidden=true;try{const r=await api.accountSyncLicense();if(generation!==epoch||!profile)return;const next=await api.accountRefresh();if(generation!==epoch||!profile)return;if(next&&detail.open)renderDetails(next);const problem=!['renewed','synced'].includes(r.status)||!!r.failures||!!r.pending;const message=problem?'Synkronisering: '+r.status+'. '+(r.failures||0)+' pakkefeil, '+(r.pending||0)+' avventer.':'Lisens, moduler, maler og prosjekter synkronisert.'+(r.projectUpdates?' Ny prosjektversjon tilgjengelig; lokale endringer beholdes.':'');const diagnostics=(r.packageErrors||[]).map(x=>x.name+(x.version?' v'+x.version:'')+': '+x.error).join(' · ');const detailed=diagnostics?message+' '+diagnostics:message;toast(detailed,problem);if(fromDetail&&detail.open){feedback.textContent=detailed;feedback.hidden=false;}}catch(e){toast(e.message,true);if(fromDetail&&detail.open){feedback.textContent=e.message;feedback.hidden=false;}}finally{busy=false;control.disabled=false;}}
  $('wa-detail-sync').addEventListener('click',()=>void syncAccount(true));
  const desktopDialog=$('desktop-settings-dialog'),desktopNote=$('desktop-settings-note'),desktopInputs=[...desktopDialog.querySelectorAll('[data-desktop-setting]')];let desktopBusy=false;
  function renderDesktopSettings(result){for(const input of desktopInputs){const k=input.dataset.desktopSetting;input.checked=!!result[k];input.disabled=desktopBusy||(k==='autoStart'?!result.supported:!result.trayAvailable);}desktopNote.hidden=!!result.trayAvailable&&!!result.supported&&!result.error;desktopNote.textContent=result.error||'Oppstart med Windows og systemstatusfelt krever installert Windows-utgave.';}
  async function openDesktopSettings(){if(!desktopDialog.open)desktopDialog.showModal();for(const input of desktopInputs)input.disabled=true;try{renderDesktopSettings(await api.desktopStatus());}catch(e){desktopNote.hidden=false;desktopNote.textContent=e.message;}}
  $('desktop-settings-open').addEventListener('click',()=>{closeMenu();button.focus();void openDesktopSettings();});
  for(const input of desktopInputs)input.addEventListener('change',async()=>{if(desktopBusy)return;desktopBusy=true;for(const item of desktopInputs)item.disabled=true;let result;try{result=await api.desktopSettings({[input.dataset.desktopSetting]:input.checked});}catch(e){try{result=await api.desktopStatus();}catch{}toast(e.message,true);desktopNote.hidden=false;desktopNote.textContent=e.message;}finally{desktopBusy=false;if(result)renderDesktopSettings(result);}});
  api.onDesktopOpenUpdates?.(()=>{if(!profile)return;closeMenu();$('app-update-open').click();});
  if(authReady){
   async function recover(hasCode){if(busy||profile)return;busy=true;try{const r=await authUi.recover(v=>api.accountRecovery(v),form.elements.email.value,hasCode);if(r)error.textContent='Passordet er endret. Logg inn med nytt passord.';}finally{busy=false;}}
   $('wa-forgot').addEventListener('click',()=>void recover(false));$('wa-reset-code').addEventListener('click',()=>void recover(true));
   $('wa-pin-login').addEventListener('click',async()=>{if(busy||profile)return;const email=form.elements.email.value.trim(),remember=form.elements.remember.checked;if(!email){form.elements.email.reportValidity();return;}busy=true;try{const r=await authUi.loginPin(v=>api.accountPinLogin({...v,email,remember}),email);if(r)completeLogin(r);}finally{busy=false;void refreshPin();}});
   $('wa-change-password').addEventListener('click',async()=>{if(busy||!profile)return;busy=true;try{const r=await authUi.change(v=>api.accountSecurity({...v,action:'password'}));if(r?.signedOut){epoch++;profile=null;clearSessionView();render();await showLogin();error.textContent='Passord endret. Logg inn på nytt.';}}finally{busy=false;}});
   $('wa-pin-enroll').addEventListener('click',async()=>{if(busy||!profile)return;busy=true;try{await authUi.enroll(v=>api.accountSecurity({...v,action:'enroll'}),!!(pinState?.enabled||pinState?.locked));}catch(e){toast(e.message,true);}finally{busy=false;void refreshPin();}});
   $('wa-pin-revoke').addEventListener('click',async()=>{if(busy||!profile)return;busy=true;try{await authUi.revoke(v=>api.accountSecurity({...v,action:'revoke'}));}finally{busy=false;void refreshPin();}});
  }
  menu.addEventListener('click',e=>{if(e.target.closest('#app-update-open,#workspace-settings-open')){closeMenu();button.focus();}},true);
  menu.addEventListener('click',async e=>{const action=e.target.closest('[data-account-action]')?.dataset.accountAction;if(!action||busy)return;closeMenu();if(action==='profile'){showDetails();return;}if(action==='sync-license'){await syncAccount();return;}busy=true;epoch++;try{if(workspaceProtected()&&workspaceEditing()){await lockWorkspace();if(workspaceEditing())throw Error(tr('Lagre prosjektendringer før brukerbytte.'));}await api.accountLogout();profile=null;clearSessionView();render();await showLogin();}catch(e){toast(e.message,true);}finally{busy=false;}});
  api.onLicensedModulesChanged?.(async data=>{if(!profile||data.progress||data.syncError)return;const generation=epoch;try{const nextProfile=await api.accountRefresh();if(generation!==epoch||!profile||!nextProfile)return;profile=nextProfile;sessionAccess=nextProfile;if(detail.open)renderDetails();if(!publicationInProgress&&$('publication-transfer-dialog').open&&!publicationLicensed(publicationKind))$('publication-transfer-dialog').close();render();catalogueCache=null;settingsCatalogScope=null;settingsModules=[];++settingsRequest;if(!areaAllowed(area)){if(area==='server')window.wsetServerWorkspace?.resetNavigation();if(area==='languages'){tab='pages';for(const id of ['language-dialog','lw-settings-dialog']){const d=$(id);if(d?.open)d.close();}}area='overview';lastSitesArea='overview';}if(projectChanging)return;const next=await api.state();if(generation!==epoch||!profile||projectChanging)return;if(next&&next.projectSession!==current?.projectSession){projectChanging=true;try{await activateProject(next,'overview');}finally{projectChanging=false;}}else if(next&&current){current=next;renderAll();refreshSitesCatalogue();}else if(!next&&!current){renderEmptyWorkspace();}void refreshProjectCount();}catch{}});
  render();api.accountSettings?.().then(v=>{settings=v;render();}).catch(()=>{});
  api.onAccountInvalidated?.(async data=>{epoch++;profile=null;clearSessionView();render();for(const d of document.querySelectorAll('dialog[open]'))if(d!==dialog&&!d.classList.contains('wa-auth-dialog'))d.close();$('site-preview').src='about:blank';await showLogin();error.textContent=data?.message||'Lisensøkten er avsluttet.';});
  setInterval(async()=>{if(!profile||busy||refreshing)return;refreshing=true;const generation=epoch;try{const next=await api.accountRefresh();if(generation!==epoch)return;if(!next)throw Error('Økten er avsluttet.');const changed=JSON.stringify([profile.features,profile.modules,profile.templates,profile.projectPackages])!==JSON.stringify([next.features,next.modules,next.templates,next.projectPackages]);profile=next;sessionAccess=next;if(detail.open)renderDetails();if(!publicationInProgress&&$('publication-transfer-dialog').open&&!publicationLicensed(publicationKind))$('publication-transfer-dialog').close();render();if(changed){catalogueCache=null;settingsCatalogScope=null;settingsModules=[];++settingsRequest;if(!areaAllowed(area)){if(area==='server')window.wsetServerWorkspace?.resetNavigation();if(area==='languages'){tab='pages';for(const id of ['language-dialog','lw-settings-dialog']){const d=$(id);if(d?.open)d.close();}}area='overview';lastSitesArea='overview';}if(projectLicensed()){current=await api.state();if(current)renderAll();else renderEmptyWorkspace();}else{current=null;$('site-preview').src='about:blank';renderEmptyWorkspace();}}}catch(e){if(generation!==epoch)return;profile=null;clearSessionView();render();for(const d of document.querySelectorAll('dialog[open]'))if(d!==dialog)d.close();$('site-preview').src='about:blank';await showLogin();error.textContent='Lisensøkten avsluttet. '+e.message;}finally{refreshing=false;}},30000);
  return async()=>{if(profile||busy)return;busy=true;try{const saved=await api.accountRestore?.();if(saved){completeLogin(saved);return;}}catch(e){toast('Tidligere innlogging kunne ikke gjenopptas. '+e.message,true);}finally{busy=false;}await showLogin();};
 }
 async function boot(){if(!api){$('project-empty').textContent='Åpne med Electron: npm run designer';return;}
  try{let initialized=false;const openWorkspace=async()=>{if(!initialized){init();initialized=true;window.wsetApplicationUpdates?.mount({api,prepare:prepareApplicationUpdate,refresh:async()=>{if(current){const next=await api.state();if(next){current=next;renderAll();}}}});}const starting=await api.state();if(!starting?.site){await showWelcome();return;}await activateProject(starting,starting.contentOnly?null:'overview');};const restoreAccount=mountAccount(openWorkspace);await restoreAccount();
  }catch(error){toast(error.message||String(error),true)}
 }
 boot();
})();
