'use strict';
const {app,BrowserWindow,dialog,ipcMain,session,shell,safeStorage,Tray,Menu,nativeImage,clipboard}=require('electron');
const {join,resolve,dirname,basename}=require('node:path');
const {pathToFileURL}=require('node:url');
const {randomUUID,createHash}=require('node:crypto');
// Generated projection from the application language register (verified in APP-WP03 tests).
const nativeDialogLabels=require('./ui/native-dialog-labels.json');
const nativeLabel=(source,language=desktopPreferences?.status().language||'no')=>{
 const row=Object.hasOwn(nativeDialogLabels,source)?nativeDialogLabels[source]:null;
 return language==='en'?row?.[0]??source:language==='es'?row?.[1]??source:source;
};
function nativeDialogOptions(options){
 const lang=desktopPreferences?.status().language||'no';
 return {...options,...(options.title?{title:nativeLabel(options.title,lang)}:{}),...(options.filters?{filters:options.filters.map(filter=>({...filter,name:nativeLabel(filter.name,lang)}))}:{})};
}
const {createProjectOperationGate,projectArguments,scopedOperationMode,runPropertyServiceOperation}=require('./core/project-operation-gate.cjs');
const operations=createProjectOperationGate();
const {createWorkspaceAccess,protectedAction}=require('./core/project-workspace-access.cjs');
const {createWorkspaceEvents}=require('./core/project-workspace-events.cjs');
let vaultInstance=null,vaultIdentity=null,vaultChain=Promise.resolve(),vaultClipboardTimer=null,vaultRequestEpoch=0;
function lockVault(){vaultRequestEpoch++;vaultInstance?.lock();}
function clearVault(){lockVault();vaultInstance=null;vaultIdentity=null;}
let workspaceAccess,workspaceEvents,accountClient=null,accountProfile=null,accountBusy=false;
const access=require('./core/unified-access.cjs');
// Property Service is the only operational property engine. No environment switch or fallback.
const propertyServiceNative=true;
let psBinding=null,psConnectionChanging=false,psWrites=0;
const psCurrent=()=>psBinding&&psBinding.project===loaded&&psBinding.session===loaded?.projectSession&&psBinding.actor===accountProfile?.user?.id?psBinding.client:null;
// Dedicated, local-only credential dialog. No credentials in the main renderer or confirmation payload.
function propertyInstallDialog(context={mode:'install',name:'Eiendommer'}){
 const channel='wset:property-install:reply';
 const win=new BrowserWindow({parent:mainWindow,modal:true,show:false,width:760,height:context.mode==='initialize'?320:620,useContentSize:true,autoHideMenuBar:true,title:nativeLabel(context.mode==='configure'?'Databaseforbindelse':'Installer Property Service'),webPreferences:{preload:join(__dirname,'property-install-preload.cjs'),contextIsolation:true,sandbox:true,nodeIntegration:false,webSecurity:true,partition:'wset-property-install-'+randomUUID()}});
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}));win.webContents.on('will-navigate',e=>e.preventDefault());win.webContents.session.setPermissionRequestHandler((_wc,_permission,cb)=>cb(false));
 return new Promise((resolve,reject)=>{let finished=false;const finish=(value,error)=>{if(finished)return;finished=true;clearTimeout(timer);ipcMain.removeListener(channel,reply);if(!win.isDestroyed())win.destroy();error?reject(error):resolve(value);};const reply=(event,value)=>{if(win.isDestroyed()||event.sender!==win.webContents||event.senderFrame!==win.webContents.mainFrame)return;finish(value);};const timer=setTimeout(()=>finish(null),300000);ipcMain.on(channel,reply);win.on('closed',()=>finish(null));win.loadFile(join(__dirname,'ui/property-install.html')).then(()=>{if(!finished){win.webContents.send('wset:property-install:context',{...context,language:desktopPreferences.status().language});win.show();}}).catch(()=>finish(null,Error('Installasjonsdialog kunne ikke åpnes.')));});
}
async function psRequire(...rights){const mod=await import('./core/property-service-client.mjs');if(!loaded||!canOpenLoaded(accountProfile,loaded)||!access.feature(accountProfile,'project.admin')||!rights.every(r=>mod.allowedServiceRight(accountProfile.features,r)))throw Error('Property Service krever prosjektadministrator og rettighet: '+rights.join(', '));}


const {assertActive,createLicenseGate}=require('./core/license-enforcement.cjs');
const {config:releaseLicense,activationTrust}=require('./core/release-license-config.cjs');
let licenseGate;
let syncJob=null,syncRetryAt=0,packageRetryAt=0,projectRows=[],moduleProgressRows=new Map();
const canOpenLoaded=(a,p)=>!p||p.contentOnly||access.projectManager(a)&&(p.distribution?(a.projectPackages||[]).includes(p.distribution.id):access.websiteEditor(a));
function deliveryChanged(extra={}){if(mainWindow&&!mainWindow.isDestroyed())mainWindow.webContents.send('wset:account:modules-changed',{projectId:loaded?.projectId??null,...extra});}
const commercialModuleNames=Object.freeze({'website-analytics':'Analytics & Statistics','smart-assistant':'Smart Assistant','website-security-production-protection':'Security Audit','booking-reservations':'Booking & Reservations','reviews-testimonials':'Reviews & Testimonials','currency-pricing':'Currency & Pricing','translation-engine':'Translation Engine','password-vault':'Password Vault','privacy-cookie-consent':'Privacy & Cookie Consent'});
const licensedEditor=()=>!!(accountClient?.local||accountClient?.sessionToken())&&access.canUseEditor(accountProfile);
async function requireEditorLicense(){if(!licenseGate)throw Error('Logg inn med aktiv WSET-lisens.');const next=await licenseGate.verify();if(!next.universalLocal&&policyIdentity(next)!==policyIdentity(accountProfile)){await invalidateSession(accountClient,new Error('Rettigheter eller prosjekttilgang er endret. Logg inn på nytt.'));throw Error('Rettigheter eller prosjekttilgang er endret. Logg inn på nytt.');}if(accountProfile?.universalLocal&&access.websiteEditor(accountProfile)&&!access.websiteEditor(next))workspaceAccess?.lock();if(loaded&&!canOpenLoaded(next,loaded)){await invalidateSession(accountClient,new Error('Prosjekttilgangen er endret. Lokale prosjektfiler er beholdt. Logg inn på nytt.'));throw Error('Prosjekttilgangen er endret.');}if(!access.moduleCanConfigure(next,'password-vault')||!access.websiteEditor(next))clearVault();accountProfile=next;return next;}
const accountActor=()=>accountProfile?.user?.id?{actor:accountProfile.user.id,actorName:accountProfile.user.name}:{};
const lockApplies=()=>!!loaded&&!loaded.contentOnly;
let rendererLoading=null;
async function ensureWorkspaceRenderer(project=loaded){if(!project?.template||project.rendererReady)return;if(rendererLoading?.project===project)return rendererLoading.promise;const promise=(async()=>{await (await import('./core/reviewed-renderer.mjs')).verifyReviewedRenderer(project.root,project.template);project.rendererReady=true;})();rendererLoading={project,promise};try{await promise;}finally{if(rendererLoading?.promise===promise)rendererLoading=null;}}
const operationalChannels=/^(?:wset:(?:project-workspace:|modules:catalog$|publication:(?:status|connect)$|property:|workspace:|dashboard:|lifecycle:|analytics:|translation:|furniture:|rental:|register:)|cbpm:(?:state$|projects:|property:|save$|health$|validate$))/;

const {createOperationLifecycle,createShutdownCoordinator,networkMessage}=require('./core/operation-lifecycle.cjs');
const lifecycle=createOperationLifecycle();
let shutdown,closeHandlerReady=false,desktopPreferences,desktopLifecycle,tray=null,desktopReady=false,earlyActivation=false;
const {LOGIN_ARG,createDesktopPreferences,createDesktopLifecycle}=require('./core/desktop-lifecycle.cjs');
const loginStart=process.argv.includes(LOGIN_ARG);
const {readFile,writeFile}=require('node:fs/promises');
const packaging=require('./core/app-packaging.cjs');
const editorRoot=resolve(__dirname,'..'); // WSET has no default website or active project
const packagedWindows=app.isPackaged&&process.platform==='win32';
// Select only an installed Chromium UI locale before Electron's ready event.
const chromiumUILocale=packagedWindows?require('./core/chromium-locales.cjs').configureChromiumLocale(app):null;
const packagingSmoke=app.isPackaged&&process.argv.includes('--wset-packaging-smoke');
if(packagingSmoke){app.setPath('userData',require('node:fs').mkdtempSync(join(require('node:os').tmpdir(),'wset-packaging-smoke-')));}
else if(packagedWindows){const data=join(app.getPath('appData'),'WSET');require('node:fs').mkdirSync(data,{recursive:true});app.setPath('userData',data);app.setAppUserModelId(packaging.APP_ID);}
const reservedInstallRoots=process.platform==='win32'?packaging.reservedWindowsInstallRoots(process.env.LOCALAPPDATA):[];
const checkWorkspaceRoot=root=>packaging.assertWorkspaceOutsideInstall(root,[...reservedInstallRoots,app.isPackaged?dirname(process.execPath):null,app.isPackaged?app.getPath('userData'):null]);
let mainWindow,preview,storage,ops,validate,globalDefaults,loaded,snapshot,history,translationService,serverManager,withTemplateRenderer,rendererHints;
let exportRunning=false,lastExport=null,lastExportInfo=null,recentProjectModule;
let applicationUpdater,updateTimer,updateQuit=false,updatePreparing=false,translationWarmRunning=false;
let showConfirmation,analyticsWorkspace;
let switchPlan=null,switchBusy=false,inFlight=0,switchCore,switchJournal,templateActivationBlocked=false;
let safePaths,geocoder;
let workspace,unifiedCore,folderTemplates,gallerySessions,libraryTimer,libraryScanning=false,galleryShutdown=false,translationShutdown=false,serverShutdown=false;
let invalidateSession,provisioning=null,moduleJob=null,licenseBaseline=null,rawTemplateLibrary,templateJob=null,templateRetryAt=0,templateRows=[];
const unsavedUserChanges=()=>!!loaded&&JSON.stringify(loaded.site)!==snapshot&&JSON.stringify(loaded.site)!==licenseBaseline;
const policyIdentity=a=>JSON.stringify([a?.user?.id,a?.license?.id,a?.deviceId,access.isAdmin(a),(a?.projects||[]).map(p=>[p.id,[...(p.permissions||[])].sort()]).sort((a,b)=>a[0].localeCompare(b[0]))]);
const assignmentIdentity=a=>JSON.stringify([...(a?.modules||[])].sort());
const emptyModules=()=>join(app.getPath('userData'),'licensed-empty-library');
const moduleLibrary=()=>provisioning&&provisioning.client===accountClient&&(accountProfile?.universalLocal||loaded&&provisioning.project===loaded)&&provisioning.assignment===assignmentIdentity(accountProfile,loaded?.projectId)&&provisioning.ready?provisioning.libraryRoot:emptyModules();
const visibleProjects=async()=>{const a=accountProfile,result=access.filterProjects(a,await workspace.projects());return (await import('./core/licensed-project-delivery.mjs')).filterDistributedProjects(result,{allowed:a?.projectPackages||[],allowLocal:access.websiteEditor(a)});};
async function requireVisibleId(id){if(!(await visibleProjects()).items.some(p=>p.id===id))throw Error('Prosjektet er ikke tildelt kontoen.');}
function modulePermission(channel,args){const id=access.moduleFor(channel)||(channel.startsWith('wset:modules:')&&channel!=='wset:modules:catalog'?args[0]?.id:null)||(channel==='cbpm:change'&&args[0]?.action?.startsWith('assistant:')?'smart-assistant':null);if(channel.startsWith('wset:modules:')&&channel!=='wset:modules:catalog'&&!id)throw Error('Ugyldig modulhandling.');if(id){const operation=access.moduleOperation(channel,args);access.assertModule(accountProfile,loaded?.projectId,id,operation);if(moduleLibrary()===emptyModules()||accountProfile?.universalLocal&&!provisioning?.rows.some(m=>m.id===id&&m.status==='installed'))throw Error('Tildelt modul er ikke ferdig verifisert. Se Oversikt → Moduler.');}}
function authorizeRoute(channel,args,projectBound){if(loaded&&!canOpenLoaded(accountProfile,loaded))throw Error('Prosjektet er ikke tildelt kontoen.');access.assertRoute(accountProfile,loaded?.projectId,channel,args,{projectBound});modulePermission(channel,args);}
async function clearProject(){serverManager?.terminals.closeAll();psBinding=null;clearVault();loaded=null;provisioning=null;templateRows=[];projectRows=[];moduleProgressRows=new Map();geocoder?.reset();snapshot=null;licenseBaseline=null;history?.reset();lastExport=null;lastExportInfo=null;workspaceAccess?.lock();await activateProjectPreview(null);await serverManager?.setScope(null);await gallerySessions?.close().catch(()=>{});}
function moduleChoiceFile(project){return join(workspace.state().paths.settings,'licensed-module-choices-'+createHash('sha256').update(project.projectId).digest('hex')+'.json');}
async function saveModuleChoice(project,id,enabled){const {writeModuleChoice}=await import('./core/universal-module-deployment.mjs');await writeModuleChoice(moduleChoiceFile(project),id,enabled);}
// Project activation belongs to saved project settings, not a user module grant.
async function syncUniversalModules(network=false){
 if(moduleJob){if(!network)return moduleJob;await moduleJob.catch(()=>{});if(moduleJob)return moduleJob;}
 if(!licensedEditor()||!accountProfile?.universalLocal)return [];
 const client=accountClient,a=accountProfile,assignment=assignmentIdentity(a),key=releaseLicense.offlineSigningKey||(releaseLicense.testMode?process.env.WSET_OFFLINE_SIGNING_KEY:null);
 const stillAllowed=()=>client===accountClient&&licensedEditor()&&assignment===assignmentIdentity(accountProfile);
 const root=join(app.getPath('userData'),'universal-modules-v1',createHash('sha256').update(JSON.stringify([key,client.serviceAddress(),a.license.id,a.user.id])).digest('hex'));
 moduleJob=(async()=>{try{const {createUniversalModuleDeployment}=await import('./core/universal-module-deployment.mjs');const deployment=createUniversalModuleDeployment({root,signingKey:key,version:app.getVersion()});moduleProgressRows=new Map();const result=await deployment.sync({allowed:a.modules,request:(op,x)=>client.moduleRequest(op,x),network,stillAllowed,onProgress:row=>{if(stillAllowed()){moduleProgressRows.set(row.id,row);deliveryChanged({progress:true});}}});if(!stillAllowed())return [];provisioning={client,project:loaded,assignment,ready:true,...result};lastExportInfo=null;if(mainWindow&&!mainWindow.isDestroyed())mainWindow.webContents.send('wset:account:modules-changed',{projectId:loaded?.projectId??null});return result.rows;}catch(e){if(stillAllowed()&&(!provisioning||provisioning.assignment!==assignment))provisioning={client,assignment,ready:false,rows:a.modules.map(id=>({id,status:'error',error:e.message}))};return provisioning?.rows||[];}finally{moduleProgressRows=new Map();moduleJob=null;deliveryChanged();}})();return moduleJob;
}
async function syncLicensedModules(){
 if(provisioning?.client===accountClient&&provisioning.assignment===assignmentIdentity(accountProfile)&&provisioning.ready){return provisioning.rows;}
 return syncUniversalModules(false);
}

async function approveModulePublisher(archive,libraryRoot,expectedChecksum){
 const {inspectModuleZip}=await import('./core/module-library.mjs'),{readBoundedZipFile}=await import('./core/project-archive.mjs');const info=inspectModuleZip(await readBoundedZipFile(archive,80*1024*1024));if(expectedChecksum&&info.checksum!==expectedChecksum)throw Error('Modul-ZIP er endret.');if(!info.publisher)return info.checksum;const {assertPublisherTrusted,approvePublisher}=await import('./core/universal-module-contract.mjs');try{await assertPublisherTrusted(libraryRoot,info.publisher,info.id);return info.checksum;}catch{}
 const answer=await showConfirmation({type:'warning',title:'Godkjenn ny modulutgiver',message:'Kontroller utgiverens fingeravtrykk for '+info.id,detail:'SHA-256: '+info.publisher+'\nSammenlign med fingeravtrykket fra en uavhengig, betrodd kilde. Godkjenningen gjelder denne modulen og fremtidige signerte versjoner. '+(info.id==='website-security-production-protection'?'Sikkerhetsmodulen kjører lokal Python-kode med dine brukerrettigheter; ingen sandbox.':info.id==='translation-engine'?'Translation Engine kan kjøre lokal JavaScript med dine brukerrettigheter etter separat godkjenning av hver versjon; ingen sandbox.':'Modulens JavaScript kan lese og endre nettsidens DOM når den publiseres. Signerte livssyklusregler kan blokkere bygg/publisering og generere modulens egne datafiler. WebAssembly kjøres med avgrenset minne, uten OS- eller nettverkstilgang. Ingen vilkårlig lokal JS/Python-kode kjøres.'),buttons:['Avbryt','Godkjenn kontrollert utgiver'],defaultId:0,cancelId:0});if(answer.response!==1)return null;await approvePublisher(libraryRoot,info.publisher,info.id);return info.checksum;
}

const resolveAnalytics=async project=>(await import('./core/analytics-publication.mjs')).resolveAnalyticsPayload(moduleLibrary(),project.site);
const analyticsCurrent=async(project,info)=>{try{return JSON.stringify((await resolveAnalytics(project))?.ref||null)===JSON.stringify(info?.analyticsRef||null);}catch{return false;}};
const resolveSecurity=async project=>(await import('./core/security-publication.mjs')).resolveSecurityPayload(moduleLibrary(),project.site);
const securityCurrent=async(project,info)=>{try{return JSON.stringify((await resolveSecurity(project))?.ref||null)===JSON.stringify(info?.securityRef||null);}catch{return false;}};
const securityReportStore=async()=> (await import('./core/security-publication.mjs')).securityReports(join(app.getPath('userData'),'website-security-reports'));
const universalReports=async()=> (await import('./core/universal-runtime-reports.mjs')).runtimeReportStore(join(app.getPath('userData'),'universal-module-reports'));
const resolveUniversal=async project=>(await import('./core/universal-publication.mjs')).resolveUniversalModules(moduleLibrary(),project.site);
const universalCurrent=async(project,info)=>{try{if(JSON.stringify(await boundPublicationSite(project))!==JSON.stringify(project.site))return false;return JSON.stringify((await resolveUniversal(project)).map(p=>p.ref))===JSON.stringify(info?.universalRefs||[]);}catch{return false;}};
const publicationModulesCurrent=async(project,info)=>await analyticsCurrent(project,info)&&await securityCurrent(project,info)&&await universalCurrent(project,info);
const resolveAssistant=async ()=> (await import('./core/module-library.mjs')).selectedWebsiteModule({libraryRoot:moduleLibrary()});
const resolveBuildAssistant=async project=>(await import('./core/module-management.mjs')).resolveBuildAssistant({libraryRoot:moduleLibrary(),project,global:true});
async function analyticsSuggestedOrigin(project){const item=(await workspace.projects()).items.find(p=>p.root===project.root);const domain=item?.dashboard?.domain?.trim();if(!domain)return null;try{return (await import('./core/analytics-workspace.mjs')).checkedOrigin(domain.includes('://')?domain:'https://'+domain);}catch{return null;}}
async function analyticsProjectStatus(project){const status=await analyticsWorkspace.status(project.projectId);if(status.configured)return status;try{const {portableSettings}=await import('./core/project-archive.mjs');const hint=portableSettings(JSON.parse(await safePaths.readSafeProjectFile(project.root,'project/.secret-wset-portable-settings.json',{maxBytes:1024*1024}))).analytics;if(hint?.configured){const origin=(await import('./core/analytics-workspace.mjs')).checkedOrigin(hint.origin);return {...status,origin,siteId:hint.siteId||status.siteId,recoveryRequired:true,portableRecovery:true};}}catch(e){if(e.code!=='ENOENT')throw e;}return status;}
async function boundPublicationSite(project){const next=structuredClone(project.site),{selectedProgramModule}=await import('./core/module-library.mjs'),{bindProjectSettings}=await import('./core/universal-module-contract.mjs');let origin;for(const [id,cfg] of Object.entries(next.universalModules||{})){if(!cfg.enabled)continue;const selected=await selectedProgramModule({libraryRoot:moduleLibrary(),id});if(!selected?.manifest.settings.some(s=>s.projectBinding))continue;if(origin===undefined)origin=await analyticsSuggestedOrigin(project);cfg.settings=bindProjectSettings(selected.manifest,cfg.settings,origin);}return next;}
async function applyProjectModule(input){
 const project=loaded,before=project.site;
 const next=await (await import('./core/module-management.mjs')).changeProjectModule({libraryRoot:moduleLibrary(),project,input,global:true});
 if(loaded!==project||project.site!==before)throw Error('Prosjektet er endret. Prøv igjen.');
 await saveModuleChoice(project,input.id,input.action==='enable');history.record(before,next);project.site=next;lastExportInfo=null;lastExport=null;return state();
}
const projectDirectory=()=>workspace.state().paths.projects;
async function syncLicensedProjects(){
 const client=accountClient,a=accountProfile,allowed=[...(a?.projectPackages||[])];if(!client?.local||!access.projectManager(a))return [];const root=workspace.state().root,scope=JSON.stringify(allowed);const stillAllowed=()=>client===accountClient&&licensedEditor()&&access.projectManager(accountProfile)&&JSON.stringify(accountProfile.projectPackages||[])===scope&&workspace.state().root===root;
 try{const {syncProjects}=await import('./core/licensed-project-delivery.mjs');projectRows=allowed.map(id=>({id,status:'pending'}));deliveryChanged({progress:true});const rows=await syncProjects({runtime:client.runtime,allowed,stillAllowed,workspace,capacity:requireProjectCapacity,commit:fn=>operations.run('transition',async()=>{if(serverManager?.isBusy?.())await serverManager.whenIdle();if(switchBusy||exportRunning)throw Error('Fullfør pågående prosjektoperasjon.');return fn();}),onProgress:row=>{if(stillAllowed()){projectRows=[...projectRows.filter(r=>r.id!==row.id),row];deliveryChanged({progress:true});}}});if(stillAllowed())projectRows=rows;return rows;
 }catch(e){if(stillAllowed())projectRows=allowed.map(id=>({id,status:'error',error:e.message}));return projectRows;}
}
async function syncAll({force=false,initial=false}={}){
 if(syncJob)return syncJob;const client=accountClient;if(!client?.local)throw Error('Logg inn lokalt først.');
 syncJob=(async()=>{try{const renewal=initial?{status:'current'}:await client.runtime.sync.refresh({force});if(client!==accountClient)throw Error('Innloggingen er endret.');await requireEditorLicense();if(client!==accountClient)throw Error('Innloggingen er endret.');const retry=packageRetryAt>0&&Date.now()>=packageRetryAt;if(!force&&!initial&&!retry&&renewal.status!=='renewed')return {status:renewal.status,failures:0,pending:0};
 const modules=await syncUniversalModules(true);if(client!==accountClient)throw Error('Innloggingen er endret.');const templates=await syncLicensedTemplates();if(client!==accountClient)throw Error('Innloggingen er endret.');const projects=await syncLicensedProjects();if(client!==accountClient)throw Error('Innloggingen er endret.');
 const rows=[...modules,...templates,...projects],failures=rows.filter(r=>r.status==='error'||r.status==='update-error'||r.warning).length,pending=rows.filter(r=>['pending','unavailable'].includes(r.status)).length;packageRetryAt=failures||pending?Date.now()+3600000:0;syncRetryAt=0;
 let opened=false;if(!loaded&&access.projectManager(accountProfile)&&!criticalOperation(true)){const available=(await visibleProjects()).items.find(p=>!p.archived);if(available)try{await operations.run('transition',()=>switchToProject(available.root));opened=true;}catch(e){console.warn('Automatisk prosjektåpning:',e.message);}}if(!loaded&&projects.some(r=>r.status==='installed'))packageRetryAt=Date.now()+60000;deliveryChanged({projectChanged:opened,rightsChanged:true});if(force)void applicationUpdater?.check();return {status:renewal.status==='current'?'synced':renewal.status,failures,pending,packageErrors:modules.filter(r=>r.error||r.warning).map(r=>({id:r.id,name:commercialModuleNames[r.id]||r.id,version:r.version,error:String(r.error||r.warning).slice(0,500)})),projectUpdates:projects.filter(r=>r.status==='update-available').length};
 }catch(e){syncRetryAt=Date.now()+60000;if(client===accountClient){packageRetryAt=Date.now()+3600000;deliveryChanged({syncError:e.message});}throw e;}finally{syncJob=null;}})();return syncJob;
}
async function requireProjectCapacity(){if(!accountProfile?.universalLocal)return;const limit=accountProfile.license.maxProjects;const list=await visibleProjects();if(list.issues.length)throw Error('Prosjektregisteret må kontrolleres før et nytt prosjekt opprettes.');if(list.items.filter(p=>!p.archived).length>=limit)throw Error('Lisensens lokale prosjektgrense er nådd ('+limit+').');}
const exportDirectory=()=>workspace.state().paths.exports;
async function syncLicensedTemplates(){
 if(templateJob)return templateJob;if(!licensedEditor()||!access.websiteEditor(accountProfile))return [];
 const client=accountClient,allowed=[...(accountProfile.templates||[])],scope=JSON.stringify(allowed),root=workspace.state().paths.templates;const stillAllowed=()=>client===accountClient&&licensedEditor()&&JSON.stringify(accountProfile.templates||[])===scope&&workspace.state().paths.templates===root;
 templateJob=(async()=>{try{const {syncTemplates}=await import('./core/licensed-template-delivery.mjs');const rows=await syncTemplates({library:rawTemplateLibrary,runtime:client.runtime,allowed,stillAllowed,scratchRoot:join(workspace.state().paths.temp,'template-delivery')});if(stillAllowed())templateRows=rows;return rows;}catch(e){if(stillAllowed())templateRows=allowed.map(id=>({id,status:'error',error:e.message}));return templateRows;}finally{templateRetryAt=Date.now()+3600000;templateJob=null;if(stillAllowed()&&mainWindow&&!mainWindow.isDestroyed())mainWindow.webContents.send('wset:account:modules-changed',{projectId:loaded?.projectId??null});}})();return templateJob;
}
async function syncLibrary(){if(libraryScanning)return;libraryScanning=true;try{await folderTemplates.list();}catch(error){console.warn('Template scan:',error.message);}finally{libraryScanning=false;}}
const recentFile=()=>join(workspace.state().paths.registry,'wset-recent-projects.json');
const backupRoot=()=>workspace.state().paths.backups;
const projectExport=async()=>{const {id}=await workspace.register(loaded.root);const dir=join(exportDirectory(),id);await require('node:fs/promises').mkdir(dir,{recursive:true});return dir;};
async function noteRecent(root){try{await recentProjectModule.rememberRecentProject(recentFile(),root)}catch(error){console.warn('Could not update local recent projects:',error.message)}}
// A distinct loopback origin for every project session prevents late media/API
// requests from an old iframe reaching a newly opened project's data.
async function activateProjectPreview(project,{preserveUnlocked=false}={}){
 const next=await (await import('./core/preview-server.mjs')).startDesignerPreview({getSite:()=>licensedEditor()&&access.projectManager(accountProfile)&&loaded===project?project?.site:null,getRoot:()=>licensedEditor()&&access.projectManager(accountProfile)&&loaded===project?project?.root:null,getTemplate:()=>licensedEditor()&&access.projectManager(accountProfile)&&loaded===project?project?.template:null,readPropertyPreview:async(root,site,request)=>{if(loaded!==project||root!==project.root||!licensedEditor()||!access.projectManager(accountProfile))throw Error("Prosjektet er endret.");const result=await propertyPreviewContext(project,site,request);if(loaded!==project||!licensedEditor()||!access.projectManager(accountProfile))throw Error("Prosjektet er endret.");return result;},getUniversalLibraryRoot:()=>moduleLibrary(),getModuleRoot:async site=>site?.smartAssistant?.enabled===true?(await resolveBuildAssistant({site,template:project.template}).catch(()=>null))?.root:null});
 try{await workspaceAccess?.select(project&&!project.contentOnly?project.projectId:null,project?.projectSession,{preserveUnlocked:preserveUnlocked&&!!loaded&&loaded.projectId===project?.projectId&&loaded.root===project?.root&&access.websiteEditor(accountProfile)});}catch(e){await next.close();throw e;}const previous=preview;preview=next;psBinding=null;loaded=project;if(previous)await previous.close().catch(error=>console.warn('Preview cleanup:',error.message));
}
async function switchToProject(folder){
 const known=(await visibleProjects()).items.find(p=>p.root===folder&&!p.archived);if(!known)throw Error('Prosjektet er ikke tildelt denne kontoen.');
 const next=await storage.readDesignerProject(folder,{deferRenderer:true}); // Validate data and descriptor before switching; bind the renderer on demand.
 if(dirname(next.root)!==projectDirectory())throw Error('Prosjektet må ligge i Projects. Gjenopprett arkiverte prosjekter eller importer en ekstern prosjektmappe først.');
 const identity=await workspace.register(next.root);access.requireProject(accountProfile,identity.id);provisioning=null; 
 await serverManager?.setScope(next.root,identity.id);
 geocoder?.reset();
 await activateProjectPreview({...next,distribution:known.distribution,projectId:identity.id,projectSession:randomUUID(),site:next.site});lastExport=null;lastExportInfo=null;
 snapshot=loaded.sourceSnapshot??JSON.stringify(loaded.site);licenseBaseline=null;history.reset();await noteRecent(loaded.root);await syncLicensedModules();
 return state();
}

async function persistActiveProject(project=loaded){
 if(!project||loaded!==project)throw Error('Prosjektet er endret.');
 const captured=structuredClone(project.site);let result;
 if(project.contentOnly){
  result=await (await import('./core/content-register.mjs')).saveContentRegister({...project,site:captured});
 }else result=await storage.persistDesignerProject({...project,site:captured});
 if(loaded!==project)throw Error('Prosjektet er endret etter lagring.');
 project.revision=result.revision;snapshot=result.sourceSnapshot;licenseBaseline=null;return result;
}
async function confirmDiscard(){
 if(!unsavedUserChanges())return true;
 const result=await showConfirmation({type:'warning',buttons:['Avbryt','Lagre og fortsett','Forkast endringer'],defaultId:0,cancelId:0,title:'Ulagrede endringer',message:'Du har endringer som ikke er lagret.'});
 if(result.response===1){await persistActiveProject();return true;}
 return result.response===2;
}
const state=()=>!loaded||!access.projectManager(accountProfile)?null:({root:loaded.root,projectId:loaded.projectId,projectSession:loaded.projectSession,propertyServiceNative,contentOnly:!!loaded.contentOnly,registerId:loaded.registerId||null,registerName:loaded.registerName||null,site:loaded.site,template:loaded.template||null,rendererHints:loaded.template?rendererHints(loaded.template):{},globalDefaults:loaded.contentOnly?{}:globalDefaults(loaded.site),workspaceAccess:lockApplies()?workspaceAccess.status():null,previewBase:preview.url,videoThumbnailToken:preview.videoThumbnailToken,dirty:unsavedUserChanges(),canUndo:history?.canUndo||false,canRedo:history?.canRedo||false,report:loaded.contentOnly?{ok:true,errors:[],warnings:[]}:validate(loaded.site,{root:loaded.root})});
async function healthState(){
 const project=loaded;
 const {projectHealth}=await import('./core/project-health.mjs');
 const {exportMatches}=await import('./core/project-integrity.mjs');
 let moduleValid=true;const currentModule=await resolveBuildAssistant(loaded).catch(()=>{moduleValid=false;return null;});
 const native=await nativeWorkspaceHealth(project);if(loaded!==project)throw Error('Prosjektet er endret.');
 return projectHealth({site:project.site,report:validate(project.site,{root:project.root}),dirty:unsavedUserChanges(),
  mediaCount:project.site.media?.items?.length||0,native,
  exportInfo:lastExportInfo?{...lastExportInfo,currentRoot:loaded.root,matchesCurrent:moduleValid&&await publicationModulesCurrent(loaded,lastExportInfo)&&await exportMatches(lastExportInfo,loaded,currentModule?.root||null)}:null});
}
function authorizeSender(event){
 if(!mainWindow||event.sender.id!==mainWindow.webContents.id||event.senderFrame!==mainWindow.webContents.mainFrame)throw Error('Ugyldig avsender.');
}
function authorizeAccount(event){authorizeSender(event);if(templateActivationBlocked)throw Error('Maltransaksjonen krever gjenåpning. Avslutt og start WSET på nytt før videre redigering.');if(applicationUpdater?.isLocked())throw Error('WSET oppdateres.');}
function authorize(event){authorizeAccount(event);licenseGate?.assert();if(!licensedEditor())throw Error('Logg inn med aktiv WSET-lisens.');}
function withAuthorization(fn,{allowEmpty=false}={}){const handler=async(event,...args)=>{authorize(event);if(switchBusy)throw Error('Maloperasjon pågår.');if(!allowEmpty&&!loaded)throw Error('Velg et prosjekt først.');const project=loaded,template=project?.template;inFlight++;try{const needRenderer=template&&(!operationalChannels.test(handler.channel||'')&&!(handler.channel==='cbpm:change'&&!protectedAction('cbpm:change',args))&&!(handler.channel==='wset:publication:start'&&args[0]?.kind!=='website')&&!(handler.channel==='wset:publication:preview'&&args[0]?.kind!=='website'&&args[0]!=='website'));if(needRenderer){await ensureWorkspaceRenderer(project);return await withTemplateRenderer(template,()=>fn(...args));}return await fn(...args);}finally{inFlight--;}};handler.projectBound=!allowEmpty;return handler;}


// Reuse the encrypted, project-scoped connection even before the property UI is opened.
// No token, raw register data or legacy cache is sent to the preview renderer.
async function nativeWorkspaceReader(project,rights){
 const actor=accountProfile?.user?.id,session=project?.projectSession,baseline=psBinding;
 const current=()=>!!project&&loaded===project&&project.projectSession===session&&actor===accountProfile?.user?.id&&licensedEditor()&&!psConnectionChanging&&psBinding===baseline;
 if(!current())throw Error('Prosjekt eller tilkobling er endret.');await psRequire(...rights);
 const mod=await import('./core/property-service-client.mjs');let client=psCurrent();
 if(!client){const store=mod.propertyConnectionStore(join(app.getPath('userData'),'property-service-connections'),propertyFeedCrypt);const saved=await store.get({actor,projectId:project.projectId,root:project.root});if(!saved?.projectId||!current())throw Error('Kontroller Property Service i Server Manager.');client=mod.createPropertyService(saved);}
 await client.verify();if(!current())throw Error('Prosjekt eller tilkobling er endret.');await psRequire(...rights);
 return {client,current};
}
async function nativeWorkspaceHealth(project){try{const {client,current}=await nativeWorkspaceReader(project,['properties.read','imports.read']);const {readNativeHealth}=await import('./core/native-workspace.mjs');const result=await readNativeHealth(client,{current});await psRequire('properties.read','imports.read');return current()?result:{source:'unavailable',counts:null};}catch{return {source:'unavailable',counts:null};}}
async function propertyPreviewContext(project,site,request){
 if(!project||project.contentOnly)return {source:'unavailable',listings:[]};
 try{const {client,current}=await nativeWorkspaceReader(project,['properties.read']);const {readNativePreview,readNativeDesignPreview,readNativePreviewDetail}=await import('./core/native-workspace.mjs');const result=request?.mode==='designer-list'?await readNativeDesignPreview(client,request.categories,{current}):request?.mode==='designer-detail'?await readNativePreviewDetail(client,request.categories,request.detailId,{current}):await readNativePreview(client,{current});await psRequire('properties.read');if(!current())throw Error('Prosjektet er endret.');return result;}catch{return {source:'unavailable',listings:[]};}
}

const secureAvailable=()=>safeStorage.isEncryptionAvailable()&&!(process.platform==='linux'&&safeStorage.getSelectedStorageBackend?.()==='basic_text');
 const propertyFeedCrypt={encrypt:value=>{if(!secureAvailable())throw Error('Sikker nøkkellagring er ikke tilgjengelig.');return safeStorage.encryptString(value).toString('base64');},decrypt:value=>{if(!secureAvailable())throw Error('Sikker nøkkellagring er ikke tilgjengelig.');return safeStorage.decryptString(Buffer.from(value,'base64'));}};
// Explicit read-only allowlist; every new IPC defaults to a protected write.
const readOperations=new Set([
 'wset:project-workspace:status','wset:project-workspace:touch','wset:project-workspace:summary','wset:project-workspace:events','cbpm:state','cbpm:health','cbpm:projects:recent','wset:workspace:status','wset:workspace:projects','wset:dashboard:list','wset:dashboard:covers','wset:lifecycle:history','wset:workspace:check','wset:workspace:overview',
 'wset:templates:list','wset:templates:compatibility','wset:templates:backups','wset:templates:previews','wset:modules:catalog','wset:modules:panel','wset:assistant:status',
 'cbpm:media:list','wset:media:video-thumbnail','cbpm:template:texts','cbpm:template:content','cbpm:language:entries','cbpm:validate','wset:translation:status','wset:translation:content','wset:translation:translate','wset:publication:status','wset:analytics:status','wset:analytics:cached','wset:analytics:sync'
]);
const transitions=new Set(['wset:analytics:recover','wset:register:open','cbpm:projects:open-recent','cbpm:open','cbpm:saveAs','wset:project:import-zip','wset:templates:create','wset:templates:switch-prepare','wset:templates:switch-commit','wset:templates:rollback','wset:workspace:choose','wset:dashboard:archive','wset:dashboard:delete','wset:dashboard:backup','wset:dashboard:recover','wset:dashboard:media-cleanup','wset:dashboard:repair-save','wset:modules:archive-version','wset:modules:delete-archived','wset:modules:change-website']);
function handleAuthorized(channel,handler){
 handler.channel=channel;
 ipcMain.handle(channel,async(event,...args)=>{
  authorize(event);await requireEditorLicense();authorize(event);
  const mode=transitions.has(channel)?'transition':readOperations.has(channel)?'read':'write';
  args=projectArguments(args,loaded?.projectSession,{required:handler.projectBound||mode==='transition'||channel==='wset:assistant:import'});
  authorizeRoute(channel,args,handler.projectBound);
  const queuedProject=loaded,queuedSession=loaded?.projectSession;
  if(/^(?:wset:dashboard:(?:backup|media-cleanup|repair-save|update|reveal|archive|delete)|wset:lifecycle:(?:update|validate|history))$/.test(channel))await requireVisibleId(args[0]);
  const archiveOperation=channel==='wset:project:import-zip'||(channel==='wset:project:export-zip'&&args[0]==='project');
  const controller=channel==='wset:analytics:sync'||archiveOperation?new AbortController():null;
  const requestId=channel==='wset:analytics:sync'?args[2]:undefined;
  if(controller&&requestId!==undefined&&(typeof requestId!=='string'||requestId.length>120))throw Error('Ugyldig synkroniserings-ID.');
  const queueController=controller||new AbortController();let started=false;
  const schedule=fn=>operations.run(scopedOperationMode(channel,args,mode),fn,{signal:queueController.signal,onWait:()=>lifecycle.report({state:'queued',detail:'I kø – venter på nødvendig ressurs'}),onStart:()=>{started=true;lifecycle.report({detail:'Starter operasjonen'});}});
  const runLifecycle=(fn,opts)=>lifecycle.run(channel,fn,opts);
  const pending=runLifecycle(async()=>{
   return schedule(async()=>{
   if((handler.projectBound||mode==='transition'||channel==='wset:assistant:import')&&(loaded!==queuedProject||loaded?.projectSession!==queuedSession))throw Error('Prosjektet er endret. Gjenta handlingen.');
   
   if(mode==='transition'&&serverManager?.isBusy()){lifecycle.report({state:'queued',detail:'I kø – venter på serveroverføring'});await serverManager.whenIdle();lifecycle.report({detail:'Fortsetter operasjonen'});}if(mode==='transition'&&(exportRunning||translationWarmRunning))throw Error('Prosjektet kan ikke endres under aktiv eksport eller oppstart av oversettelsesmotor.');
   const run=async()=>{authorize(event);await requireEditorLicense();authorizeRoute(channel,args,handler.projectBound);if(/^(?:wset:dashboard:(?:backup|media-cleanup|repair-save|update|reveal|archive|delete)|wset:lifecycle:(?:update|validate|history))$/.test(channel))await requireVisibleId(args[0]);if((handler.projectBound||mode==='transition'||channel==='wset:assistant:import')&&(loaded!==queuedProject||loaded?.projectSession!==queuedSession))throw Error('Prosjektet er endret. Gjenta handlingen.');if(lockApplies()&&protectedAction(channel,args))workspaceAccess.assert();const project=loaded,result=await (archiveOperation?handler(event,...(channel==='wset:project:export-zip'?[args[0],args[1]]:[]),controller.signal):controller?handler(event,args[0],args[1],requestId,controller.signal):handler(event,...args));if(project&&loaded===project&&!project.contentOnly&&result&&channel==='wset:publication:start')await workspaceEvents.log(project.projectId,{...accountActor(),kind:channel,changed:result.changed!==false,priceChanges:0,detail:String(args[0]?.kind||'')}).catch(e=>console.warn('Aktivitetslogg:',e.message));return result;};
   if(['cbpm:export','wset:publish:restore','wset:modules:deployment','wset:modules:private-provision','wset:publication:start','wset:analytics:provision','wset:analytics:keyword-delete','wset:templates:switch-prepare','wset:templates:switch-commit'].includes(channel))return import('./core/analytics-publication.mjs').then(m=>m.withAnalyticsReleaseTrust(moduleLibrary(),run));
   return run();
  });},{requestId,cancel:()=>{if(!started||controller){queueController.abort();return true;}if(channel==='wset:translation:install')return translationService.cancelInstall();return false;},canCancel:()=>!started||!!controller||channel==='wset:translation:install'&&translationService?.downloadStatus()?.state==='running'});
  return pending;
 });
}
function criticalOperation(ignoreSync=false){return (!ignoreSync&&!!syncJob)||lifecycle.list().length>0||operations.busy()||inFlight>0||switchBusy||exportRunning||translationWarmRunning||!!moduleJob||serverManager?.isBusy?.();}

function revealDesktop(){if(!desktopReady){earlyActivation=true;return;}desktopLifecycle?.show();}
function trayLabels(){const lang=desktopPreferences.status().language;return ({no:['Åpne WSET','Se etter oppdateringer','Start med Windows','Avslutt WSET'],en:['Open WSET','Check for updates','Start with Windows','Quit WSET'],es:['Abrir WSET','Buscar actualizaciones','Iniciar con Windows','Salir de WSET']})[lang];}
function refreshTray(){if(!tray||tray.isDestroyed())return;const labels=trayLabels(),prefs=desktopPreferences.status();tray.setContextMenu(Menu.buildFromTemplate([
 {label:labels[0],click:revealDesktop},
 {label:labels[1],click:()=>{revealDesktop();if(!desktopReady)return;if(licensedEditor()){mainWindow.webContents.send('wset:desktop:open-updates');void applicationUpdater?.check().catch(e=>console.warn('Tray update:',e.message));}else{void applicationUpdater?.check().then(r=>showConfirmation({title:'WSET',message:r.phase==='unsupported'?({no:'Programoppdateringer er ikke aktivert i denne utgaven.',en:'Program updates are not enabled in this release.',es:'Las actualizaciones no están habilitadas en esta versión.'})[prefs.language]:r.version?'WSET '+r.version:r.error||({no:'Ingen ny versjon funnet.',en:'No new version found.',es:'No se encontró una nueva versión.'})[prefs.language]})).catch(e=>console.warn('Tray update:',e.message));}}},
 {type:'separator'},{label:labels[2],type:'checkbox',checked:prefs.autoStart,enabled:prefs.supported,click:item=>{try{desktopPreferences.update({autoStart:item.checked});}catch(e){revealDesktop();void showConfirmation({title:'WSET',message:e.message,type:'error',buttons:['OK']}).catch(error=>console.warn('Desktop settings notice:',error.message));}refreshTray();}},
 {type:'separator'},{label:labels[3],click:()=>{if(!desktopReady)return;void desktopLifecycle.quit();}}
 ]));}
async function start(){
 storage=await import('./core/project-storage.mjs');
 safePaths=await import('./core/safe-project-path.mjs');
 switchCore=await import('./core/template-switching.mjs');
 const bootstrapRoot=app.getPath('userData');desktopPreferences=createDesktopPreferences({app,root:bootstrapRoot});await require('node:fs/promises').mkdir(emptyModules(),{recursive:true});
 await switchCore.recoverTemplateSwitch(join(bootstrapRoot,'wset-switch-journal.json'));  
 ({withTemplateRenderer,rendererHints}=await import('./core/renderer-runtime.mjs'));
 recentProjectModule=await import('./core/recent-projects.mjs');
 unifiedCore=await import('./core/unified-workspace.mjs');
 const unified=await unifiedCore.openUnifiedWorkspace({dataRoot:bootstrapRoot,defaultRoot:join(app.getPath('documents'),'WSET'),validateRoot:checkWorkspaceRoot});
 await packaging.rememberWorkspacePointer(app.getPath('userData'),unified.root);
 const preferences=require('./core/workspace-preferences.cjs').createWorkspacePreferences(join(unified.paths.settings,'ui-preferences.json'));
 // Restore any interrupted activation before the project registry can scan.
 switchJournal=join(unified.paths.registry,'wset-switch-journal.json');await switchCore.recoverTemplateSwitch(switchJournal,unified.paths.backups);
 workspace=await (await import('./core/workspace.mjs')).createWorkspace({dataRoot:unified.paths.registry,defaultRoot:unified.root,recentFile:join(unified.paths.registry,'wset-recent-projects.json'),unified,migrateTasks:(root,id)=>preferences.migrateTasks(root,id)});
 storage.setProjectBackupRoot(backupRoot());
 workspaceAccess=createWorkspaceAccess(join(unified.paths.settings,'project-access'));workspaceEvents=createWorkspaceEvents(join(unified.paths.registry,'project-events'));
 rawTemplateLibrary=(await import('./core/folder-template-library.mjs')).createFolderTemplateLibrary({getRoot:()=>workspace.state().paths.templates,scratchRoot:join(workspace.state().paths.temp,'template-validation')});
 folderTemplates=(await import('./core/licensed-template-delivery.mjs')).licensedLibrary(rawTemplateLibrary,()=>licensedEditor()&&access.websiteEditor(accountProfile)?(accountProfile.templates||[]):[],{verifyTemplateProof:async row=>{const client=accountClient;if(!client?.local)throw Error('Lokal lisens kreves.');const manifest=await client.runtime.verifyTemplateProof(row);if(client!==accountClient||!licensedEditor()||!access.websiteEditor(accountProfile)||!accountProfile.templates?.includes(row.template))throw Error('Malen er ikke tildelt kontoen.');return manifest;}});
 gallerySessions=(await import('./core/template-gallery-preview.mjs')).createTemplateGallerySessions({library:folderTemplates});
 ops=await import('./core/editor-operations.mjs');
 ({globalDefaults}=await import('./engines/cbpm-astro-v1/lib/global-content.mjs'));
 history=(await import('./core/editor-history.mjs')).createEditorHistory();
 ({validateSiteProject:validate}=await import('./engines/cbpm-astro-v1/lib/site-project.mjs'));
 // Empty launch: no bundled CBPM website is opened automatically.
 psBinding=null;loaded=null;snapshot=null;
 await activateProjectPreview(null);
 session.defaultSession.setPermissionRequestHandler((_webContents,_permission,callback)=>callback(false));
 mainWindow=new BrowserWindow({
  width:1500,height:940,minWidth:1040,minHeight:660,backgroundColor:'#f4f7fc',title:'WSET – WebSite Editing Tool',show:false,
  webPreferences:{preload:join(__dirname,'preload.cjs'),contextIsolation:true,sandbox:true,nodeIntegration:false,webSecurity:true}
 });
 const confirmation=require('./core/confirmation-broker.cjs').createConfirmationBroker({send:payload=>{
  if(!mainWindow||mainWindow.isDestroyed()||mainWindow.webContents.isDestroyed())throw Error('WSET-vinduet er ikke tilgjengelig.');
  mainWindow.webContents.send('wset:confirmation:request',payload);
 }});
 // Authentication is mandatory, including for system administrators.
 const accounts=require('./core/managed-access.cjs');
 const accountPrefs=require('./core/account-preferences.cjs').createAccountPreferences(app.getPath('userData'),safeStorage,s=>accounts.serviceURL(s,{integratedLicense:true}),2,{...releaseLicense,testMode:false});
 const auth=require('./core/secure-authentication.cjs');
 const security=auth.createSecureAuthentication(app.getPath('userData'),safeStorage,{deviceLabel:require('node:os').hostname().slice(0,120),platform:process.platform,version:app.getVersion()});
 const newAccountClient=()=>accounts.createManagedClient({integratedLicense:true,security});
 let pendingAccount=null;
 const service=()=>releaseLicense.service;
 const requireActivationTrust=()=>activationTrust(releaseLicense,service(),security);
 const offline=require('./core/offline-account.cjs').createOfflineAccounts({root:app.getPath('userData'),safeStorage,security,signingKey:releaseLicense.offlineSigningKey||(releaseLicense.testMode?process.env.WSET_OFFLINE_SIGNING_KEY:null),service,endpoint:s=>accounts.serviceURL(s,{integratedLicense:true}),onChanged:()=>{}});
 const pinStatus=async email=>accountProfile?offline.pinStatusForUser(accountProfile.user.id):offline.pinStatus(email);
 const resetView=()=>{if(mainWindow&&!mainWindow.isDestroyed())setTimeout(()=>{if(!accountClient&&!mainWindow.isDestroyed())mainWindow.webContents.reload();},100);};
 const invalidateAccount=async(client,error)=>{if(accountClient!==client)return;const prior=accountProfile;serverManager?.terminals.closeAll();clearVault();accountClient=null;accountProfile=null;accountPrefs.clear();workspaceAccess?.lock();if(unsavedUserChanges()&&loaded&&prior?.user?.id){try{const fs=require('node:fs/promises'),dir=join(app.getPath('userData'),'license-recovery');if(!security.available())throw Error('Sikker lagring utilgjengelig');await fs.mkdir(dir,{recursive:true,mode:0o700});await fs.writeFile(join(dir,randomUUID()+'.enc'),safeStorage.encryptString(JSON.stringify({userId:prior.user.id,projectId:loaded.projectId,root:loaded.root,site:loaded.site,created:new Date().toISOString()})),{flag:'wx',mode:0o600});}catch(e){console.error('Kunne ikke sikre ulagret prosjekt:',e.message);void client?.logout().catch(()=>{});if(mainWindow&&!mainWindow.isDestroyed())mainWindow.webContents.send('wset:account:invalidated',{message:'Lisensen er ikke gyldig. Ulagrede endringer kunne ikke sikkerhetskopieres; ikke avslutt programmet.'});return;}}if(mainWindow&&!mainWindow.isDestroyed())mainWindow.webContents.send('wset:account:invalidated',{message:error?.message||'Lisensen, enheten eller forbindelsen er ikke lenger gyldig.'});// Revocation is immediate; do not tear down a project underneath the operation
 // that discovered the revoked license. Queue cleanup after its safe boundary.
 void operations.runDetached('transition',async()=>{if(serverManager?.isBusy())await serverManager.whenIdle();await clearProject();}).catch(e=>console.warn('WSET øktopprydding:',e.message)).finally(resetView);void client?.logout().catch(()=>{});};invalidateSession=invalidateAccount;
 licenseGate=createLicenseGate({getClient:()=>accountClient,getAccount:()=>accountProfile,onInvalid:invalidateAccount,allowed:access.canUseEditor});
 const openRecentAfterLogin=async()=>{if(loaded||!access.projectManager(accountProfile))return;try{const recent=await recentProjectModule.readRecentProjects(recentFile());const available=(await visibleProjects()).items.filter(p=>!p.archived);const active=available.find(p=>recent.includes(p.root))||available[0];if(active)await switchToProject(active.root);}catch(e){console.warn('Kunne ikke åpne sist aktive prosjekt:',e.message);}};
 const cancelPending=async()=>{const c=pendingAccount?.client;pendingAccount=null;await c?.logout().catch(()=>{});};
 const publicProfile=(result,extra={})=>({...result,...extra});
 async function finishLocal(result){if(loaded&&unsavedUserChanges()){await result.client.logout();throw Error('Ulagret prosjekt fra tidligere økt er låst. Kontakt administrator for gjenoppretting.');}accountPrefs.clear();accountClient=result.client;accountProfile=result.profile;await syncLicensedModules();const localTemplates=await rawTemplateLibrary.list().catch(()=>({items:[]}));templateRows=(result.profile.templates||[]).map(id=>({id,status:localTemplates.items.some(x=>x.template.id===id)?'installed':'pending'}));templateRetryAt=0;projectRows=[];syncRetryAt=0;packageRetryAt=0;await openRecentAfterLogin();if(result.profile.universalLocal&&result.client.online)setTimeout(()=>{if(accountClient===result.client)void syncAll({initial:true}).catch(e=>console.warn('Pakkesynkronisering:',e.message));},0);return accountProfile;}
 async function finishAccount(client,result,remember,password){assertActive(result);if(criticalOperation())throw Error('Fullfør pågående operasjoner før brukerbytte.');
  if(!password||!offline.ready())throw Error('Universell lisens krever lokal aktivering med passord og betrodd offentlig lisensnøkkel.');const local=await offline.enroll(client,result,password,remember);if(!local)throw Error('Lokal aktivering feilet.');return finishLocal(local);
 }
 ipcMain.handle('wset:account:settings',async event=>{authorizeAccount(event);return {...accountPrefs.settings(),secureAvailable:security.available(),rememberedIdentifier:await offline.rememberedIdentifier().catch(()=> '')};});
 ipcMain.handle('wset:account:restore',async event=>{authorizeAccount(event);accountPrefs.clear();return accountProfile;});
 ipcMain.handle('wset:account:status',event=>{authorizeSender(event);return accountProfile;});
 ipcMain.handle('wset:account:login',async(event,input)=>{authorizeAccount(event);if(accountBusy||accountProfile||criticalOperation())throw Error('Fullfør pågående operasjoner eller logg ut først.');accountBusy=true;const client=newAccountClient();try{await cancelPending();const local=await offline.login(input?.email,input?.password,input?.remember!==false);if(local)return await finishLocal(local);requireActivationTrust();const result=await client.login({...input,service:service()});if(result.passwordChangeRequired){pendingAccount={client,remember:input?.remember!==false};return result;}return await finishAccount(client,result,input?.remember,input?.password);}catch(e){await client.logout().catch(()=>{});throw e;}finally{accountBusy=false;}});
 ipcMain.handle('wset:account:initial-password',async(event,input)=>{authorizeAccount(event);if(accountBusy||accountProfile||!pendingAccount||criticalOperation())throw Error('Start førstegangsinnlogging på nytt.');accountBusy=true;const {client,remember}=pendingAccount;let changed=false;try{
  requireActivationTrust();
  const result=await client.completeInitial(input);changed=true;pendingAccount=null;
  if(result.passwordChanged===true&&!result.user){await client.logout().catch(()=>{});return {passwordChanged:true,loginRequired:true,message:result.message||'Passordet er oppdatert. Logg inn med nytt passord.'};}
  security.forget(service(),result.user.id);return await finishAccount(client,result,remember,input?.password);
 }catch(e){
  if(changed||e.passwordChanged||e.passwordChangeUncertain||/Ingen lisens for wset|aktiveringsgrensen|aktiveringskapasitet/i.test(e.message)){
   pendingAccount=null;if(accountClient===client||accountClient?.online===client){const active=accountClient;accountClient=null;accountProfile=null;await active.logout().catch(()=>{});await clearProject().catch(()=>{});}await client.logout().catch(()=>{});
   return {passwordChanged:changed||e.passwordChanged===true,loginRequired:true,message:(changed||e.passwordChanged===true?'Passordet er oppdatert, men lokal aktivering feilet. ':'Passordendringen kan være gjennomført. ')+'Logg inn med det nye passordet etter at problemet er rettet. Årsak: '+e.message};
  }
  if(client.sessionToken()){pendingAccount=null;await client.logout().catch(()=>{});}throw e;
 }finally{accountBusy=false;}});
 ipcMain.handle('wset:account:cancel-login',async event=>{authorizeSender(event);if(!accountBusy)await cancelPending();return null;});
 ipcMain.handle('wset:account:recovery',async(event,input)=>{authorizeAccount(event);if(accountBusy||accountProfile)throw Error('Logg ut først.');accountBusy=true;try{await cancelPending();requireActivationTrust();const r=await newAccountClient().recovery(input?.action,{...input,service:service()});if(input.action==='complete')accountPrefs.clear();return r;}finally{accountBusy=false;}});
 ipcMain.handle('wset:account:pin-status',(event,email)=>{authorizeAccount(event);return pinStatus(email);});
 ipcMain.handle('wset:account:pin-login',async(event,input)=>{authorizeAccount(event);if(accountBusy||accountProfile||criticalOperation())throw Error('Fullfør pågående operasjoner eller logg ut først.');accountBusy=true;const client=newAccountClient();try{await cancelPending();const local=await offline.pinLogin(input?.email,input?.pin,input?.remember!==false);if(local)return await finishLocal(local);throw Error('Logg inn med passord for å aktivere lokal PIN.');}catch(e){await client.logout().catch(()=>{});throw e;}finally{accountBusy=false;}});
 ipcMain.handle('wset:account:security',async(event,input)=>{authorizeAccount(event);if(accountBusy||!accountClient||!accountProfile||criticalOperation())throw Error('Logg inn eller fullfør pågående operasjoner.');accountBusy=true;try{const action=input?.action;if(action==='password'){if(unsavedUserChanges())throw Error('Lagre prosjektendringer før du endrer passord.');const next=auth.newPassword(input.password);if(next!==input.confirmation)throw Error('Passordene er ikke like.');const online=newAccountClient(),oldPassword=auth.currentPassword(input.oldPassword);try{requireActivationTrust();const verified=await online.login({service:service(),email:accountProfile.user.email||accountProfile.user.username,password:oldPassword});if(verified.passwordChangeRequired||verified.user?.id!==accountProfile.user.id)throw Error('Kontoen kunne ikke bekreftes.');await online.call('password.change',undefined,{oldPassword,newPassword:next});}finally{await online.logout().catch(()=>{});}const userId=accountProfile.user.id;const old=accountClient;if(old.local){await offline.invalidate(old);await old.logout();}accountClient=null;accountProfile=null;accountPrefs.clear();security.forget(service(),userId);await clearProject();resetView();return {signedOut:true};}if(!['enroll','revoke'].includes(action))throw Error('Ugyldig sikkerhetshandling.');const result=await accountClient.pinSettings(action,input,service());if(action==='enroll')accountPrefs.clear();return result;}finally{accountBusy=false;}});
 ipcMain.handle('wset:account:forget-pin',async event=>{authorizeSender(event);if(accountBusy)throw Error('Vent til innloggingen er ferdig.');if(await offline.hasEnrollment())throw Error('Lokal PIN må fjernes med kontoeierens passord.');security.forget(service());return pinStatus();});
 ipcMain.handle('wset:account:refresh',async event=>{authorizeAccount(event);if(!accountClient)return null;if(accountBusy)return accountProfile;const client=accountClient;try{if(client.local)return await requireEditorLicense();const result=await client.call('me',undefined,{});if(accountClient!==client)return accountProfile;if(!access.canUseEditor(result)||policyIdentity(result)!==policyIdentity(accountProfile))throw Error('Lisens eller rettigheter er endret. Logg inn på nytt.');accountProfile=publicProfile(result);return accountProfile;}catch(e){if(accountClient===client)await invalidateAccount(client,e);throw e;}});
 ipcMain.handle('wset:account:sync-license',async event=>{authorizeAccount(event);if(syncJob)return syncJob;if(accountBusy||lifecycle.isClosing()||updatePreparing||!accountClient?.local)throw Error('Logg inn lokalt. Lisenssynkronisering er utilgjengelig under brukerbytte eller programavslutning.');return syncAll({force:true});});
 ipcMain.handle('wset:account:logout',async event=>{authorizeAccount(event);if(accountBusy||criticalOperation())throw Error('Fullfør pågående operasjoner før du logger ut.');if(unsavedUserChanges())throw Error('Lagre prosjektendringer før du logger ut.');const client=accountClient;clearVault();accountClient=null;accountProfile=null;accountPrefs.clear();await cancelPending();await clearProject();await client?.logout().catch(()=>{});resetView();return null;});
 ipcMain.handle('wset:confirmation:reply',(event,input)=>{authorizeSender(event);return confirmation.reply(input);});
 mainWindow.webContents.on('before-input-event',()=>{if(lockApplies())workspaceAccess.touch();});
 mainWindow.webContents.on('render-process-gone',()=>{lockVault();workspaceAccess?.lock();confirmation.cancel();});
 mainWindow.webContents.on('destroyed',()=>{lockVault();workspaceAccess?.lock();confirmation.cancel();});
 mainWindow.webContents.on('did-start-navigation',(event,_url,inPlace,isMainFrame)=>{if((event.isMainFrame??isMainFrame)&&!(event.isSameDocument??inPlace)){lockVault();workspaceAccess?.lock();confirmation.cancel();}});
 showConfirmation=async options=>{if(!mainWindow.isVisible()||mainWindow.isMinimized())revealDesktop();return confirmation.request(options);};
 const activeOperations=()=>{const rows=lifecycle.list();if(!rows.length&&criticalOperation())rows.push({id:'other',label:'Fullfører intern WSET-operasjon',started:null,cancellable:false});return rows;};
 const cancelOperation=id=>lifecycle.cancel(id);
 shutdown=createShutdownCoordinator({lifecycle,busy:criticalOperation,list:activeOperations,cancel:cancelOperation,confirm:showConfirmation,hasUnsaved:()=>!templateActivationBlocked&&unsavedUserChanges(),persist:async()=>{await requireEditorLicense();return persistActiveProject();},close:()=>mainWindow.close(),blocked:()=>updateQuit||applicationUpdater?.isLocked(),onError:async error=>{console.warn('WSET avslutning:',error.message);await showConfirmation({type:'warning',title:'Kunne ikke avslutte',message:'Fullfør pågående dialog eller operasjon og prøv igjen.',detail:error.message}).catch(()=>{});}});
 ipcMain.handle('wset:operations:list',event=>{authorizeSender(event);return {items:lifecycle.isClosing()||shutdown.waiting()?activeOperations():lifecycle.list().filter(x=>!require('./core/operation-lifecycle.cjs').routineOperation(x.channel)),closing:lifecycle.isClosing(),waiting:shutdown.waiting()};});
 ipcMain.handle('wset:operations:cancel',(event,id)=>{authorizeSender(event);return cancelOperation(id);});
 ipcMain.handle('wset:operations:resume',event=>{authorizeSender(event);return shutdown.resume();});
 ipcMain.handle('wset:analytics:cancel',(event,id)=>{authorize(event);return typeof id==='string'&&lifecycle.cancelRequest(id);});
 const modulePreflights=new Map();
 ipcMain.handle('wset:modules:deployment-cancel',(event,id)=>{authorize(event);const entry=typeof id==='string'?modulePreflights.get(id):null;if(!entry?.cancellable||entry.controller.signal.aborted)return false;entry.controller.abort();return true;});

 mainWindow.setAutoHideMenuBar(true); // Native File/Edit/View menus remain accessible with Alt on Windows/Linux.
 mainWindow.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 mainWindow.webContents.on('render-process-gone',()=>serverManager?.terminals.closeAll());
 mainWindow.webContents.on('did-start-navigation',(_event,_url,_inPlace,isMainFrame)=>{if(isMainFrame&&!_inPlace)serverManager?.terminals.closeAll();});
 mainWindow.webContents.on('will-navigate',(event,url)=>{if(url!==pathToFileURL(join(__dirname,'ui/index.html')).href)event.preventDefault()});
 // Gallery frame may navigate only within its own loopback preview origin.
 mainWindow.webContents.on('will-frame-navigate',(event,details)=>{
  const info=typeof details==='object'?details:event;const origin=gallerySessions?.origin();
  if(!origin||info.isMainFrame)return;
  const target=info.url||typeof details==='string'&&details||'';
  if(target==='about:blank')return;
  if(target.startsWith(origin+'/'))return;
  // Only a known editor preview frame may stay on the regular editor origin.
  if(info.frame?.url?.startsWith(preview.url+'/')&&target.startsWith(preview.url+'/'))return;
  event.preventDefault();
 });
 desktopLifecycle=createDesktopLifecycle({getWindow:()=>mainWindow,getTray:()=>tray,preferences:desktopPreferences,requestQuit:()=>shutdown.request(),isApproved:()=>shutdown.approved(),isUpdating:()=>updateQuit,isClosing:()=>lifecycle.isClosing()||shutdown.pending()||applicationUpdater?.isLocked()});
 if(process.platform==='win32'){try{const image=nativeImage.createFromPath(join(__dirname,'ui/branding/tray-icon.png'));if(image.isEmpty())throw Error('WSET tray icon missing');tray=new Tray(image);tray.setToolTip('WSET – WebSite Editing Tool');tray.on('click',revealDesktop);tray.on('double-click',revealDesktop);tray.on('right-click',refreshTray);refreshTray();desktopPreferences.initialize();refreshTray();}catch(e){console.warn('WSET system tray:',e.message);try{tray?.destroy();}catch{}tray=null;}}
 ipcMain.handle('wset:desktop:status',event=>{authorizeSender(event);return {...desktopPreferences.status(),trayAvailable:!!tray};});
 ipcMain.handle('wset:desktop:settings',(event,input)=>{authorizeSender(event);const result=desktopPreferences.update(input);refreshTray();return {...result,trayAvailable:!!tray};});
 mainWindow.on('close',event=>{if(!closeHandlerReady&&!updateQuit){event.preventDefault();return;}desktopLifecycle.onClose(event);});
 mainWindow.once('ready-to-show',()=>{
  desktopReady=true;desktopLifecycle.ready({loginStart,forceShow:earlyActivation||unified.recreated});
  if(unified.recreated){
   const notice=()=>void showConfirmation({
    type:'warning',title:'WSET-arbeidsområde opprettet',message:'Den manglende arbeidsmappen er opprettet på nytt.',
    detail:'WSET har opprettet nødvendige mapper uten å overskrive andre filer. Tidligere slettede prosjekter, bilder og innstillinger er ikke gjenopprettet. Bruk sikkerhetskopi dersom du trenger dette innholdet.',
    buttons:['OK']
   }).catch(error=>console.warn('Workspace recreation notice:',error.message));
   // The renderer must have installed its IPC listener before requesting the modal.
   if(mainWindow.webContents.isLoadingMainFrame())mainWindow.webContents.once('did-finish-load',notice);else notice();
  }
 });

 // Server connections are local application data, not project content or export data.
 const {createServerManager}=await import('./core/server-manager.mjs');
 const approvedProjectBuilds=new WeakMap();
 const buildApprovals=()=>{if(!accountClient||!accountProfile)throw Error('Logg inn først.');let approvals=approvedProjectBuilds.get(accountClient);if(!approvals){approvals=new Set();approvedProjectBuilds.set(accountClient,approvals);}return approvals;};
 const buildApprovalKey=(root,codeDigest)=>JSON.stringify([root,codeDigest]);
 const confirmBuild=async ({codeDigest,root,locked})=>{
  const approvals=buildApprovals(),key=buildApprovalKey(root,codeDigest);
  if(approvals.has(key))return true;
  const result=await showConfirmation({type:'warning',title:'Godkjenn byggkode',message:'Dette prosjektet inneholder kode som WSET må kjøre på PC-en din.',detail:'Godkjenn bare maler og moduler du stoler på. Byggingen er ikke isolert fra Windows. '+(locked?'Npm-låsfil finnes; installerte pakker er ikke sikkerhetsverifisert.':'Npm-låsfil mangler; bygget er ikke reproduserbart.')+' Godkjenningen gjelder kun uendret prosjektkode i denne WSET-økten.',buttons:['Avbryt','Godkjenn og generer'],defaultId:0,cancelId:0,noLink:true});
  if(result.response!==1)return false;
  if(buildApprovals()!==approvals)throw Error('Brukerøkten er endret.');approvals.add(key);return true;
 };
 const moduleVault=async()=> (await import('./core/universal-secret-store.mjs')).moduleSecretStore(join(app.getPath('userData'),'universal-module-secrets'),{encrypt:value=>{if(!secureAvailable())throw Error('Sikker nøkkellagring er ikke tilgjengelig.');return safeStorage.encryptString(value).toString('base64');},decrypt:value=>{if(!secureAvailable())throw Error('Sikker nøkkellagring er ikke tilgjengelig.');return safeStorage.decryptString(Buffer.from(value,'base64'));}});
 const contactVault=async()=> (await import('./core/contact-smtp.mjs')).createContactPasswordStore(join(app.getPath('userData'),'contact-smtp-secrets'),{
  encrypt:value=>{if(!secureAvailable())throw Error('Kryptert passordlagring krever operativsystemets sikre nøkkellager.');return safeStorage.encryptString(value).toString('base64');},
  decrypt:value=>{if(!secureAvailable())throw Error('Sikker nøkkellagring er ikke tilgjengelig.');return safeStorage.decryptString(Buffer.from(value,'base64'));}
 });
 // A local application module, independent of project publication and its lifecycle logs.
 const vaultAllowed=()=>access.websiteEditor(accountProfile)&&access.moduleCanConfigure(accountProfile,'password-vault')&&provisioning?.rows.some(m=>m.id==='password-vault'&&m.status==='installed')&&moduleLibrary()!==emptyModules();
 const vaultReady=async()=>{if(!vaultAllowed())return false;const {selectedProgramModule}=await import('./core/module-library.mjs');return !!await selectedProgramModule({libraryRoot:moduleLibrary(),id:'password-vault'});};
 const vaultOwner=()=>createHash('sha256').update(JSON.stringify([accountClient.serviceAddress(),accountProfile.license.id,accountProfile.user.id])).digest('hex');
 function vaultForOwner(){const id=vaultOwner();if(vaultIdentity!==id){clearVault();vaultIdentity=id;vaultInstance=require('./core/password-vault.cjs').createPasswordVault(join(app.getPath('userData'),'password-vault-v1',id+'.json'),{secureStorage:{available:secureAvailable,seal:value=>{if(!secureAvailable())throw Error('Sikker nøkkellagring er ikke tilgjengelig.');return safeStorage.encryptString(value).toString('base64');},unseal:value=>{if(!secureAvailable())throw Error('Sikker nøkkellagring er ikke tilgjengelig.');return safeStorage.decryptString(Buffer.from(value,'base64'));}}});}return vaultInstance;}
 ipcMain.handle('wset:vault:request',(event,input)=>{authorize(event);if(input?.action==='lock'){lockVault();return {unlocked:false};}const queuedEpoch=vaultRequestEpoch;const work=async()=>{
  authorize(event);await requireEditorLicense();authorize(event);if(input?.action!=='status'&&queuedEpoch!==vaultRequestEpoch)throw Error('Passordhvelvet er låst.');
  const action=input?.action;
  if(action==='lock'){lockVault();return {unlocked:false};}
  if(!await vaultReady()){clearVault();if(action==='status')return {available:false};throw Error('Password Vault er ikke tildelt, installert eller godkjent.');}
  const owner=vaultOwner(),client=accountClient,v=vaultForOwner(),project=loaded,requestEpoch=vaultRequestEpoch;
  const check=()=>{if(requestEpoch!==vaultRequestEpoch||client!==accountClient||!vaultAllowed()||owner!==vaultOwner()||v!==vaultInstance){v.lock();throw Error('Tilgangen er endret.');}};
  const sameProject=()=>{check();if(loaded!==project||!project||project.contentOnly||!canOpenLoaded(accountProfile,project))throw Error('Prosjektet er endret eller utilgjengelig.');};
  check();if(action==='status')return {available:true,...await v.status()};
  if(action==='unlock'){await v.unlock(input.code,input.confirmation,input.newCode,input.newConfirmation);check();return {available:true,...await v.status()};}
  v.touch();
  if(action==='changePin'){await v.changePin(input.code,input.newCode,input.confirmation);check();return true;}
  const sourceRows=async()=>{const out=[];if(project&&!project.contentOnly&&canOpenLoaded(accountProfile,project)){
   const label=project.site.brand?.displayName||project.projectId;
   if(access.serverManager(accountProfile)&&serverManager.identity().scope===project.root)for(const p of serverManager.snapshot().profiles||[])if(p.hasSecret)out.push({id:'ftp:'+project.projectId+':'+p.id,name:p.name,category:'Server / FTP',project:label,username:p.username,host:p.host,note:'Lagret serverprofil i WSET',managed:true});
   if(access.feature(accountProfile,'contact.configure')&&project.site.contactForm?.mode==='smtp'&&(await (await contactVault()).status(project.projectId)).hasPassword){const p=project.site.contactForm.smtp||{};out.push({id:'smtp:'+project.projectId,name:'SMTP-konto',category:'SMTP',project:label,username:p.username||'',host:p.host||'',note:'Lagret kontaktskjema i WSET',managed:true});}
   if(access.feature(accountProfile,'feeds.configure')){const feeds=await import('./core/legacy-supplier-credentials.mjs');for(const f of await feeds.listHistoricalSupplierCredentials(project.root))if(f.authConfigured&&!f.needsReconnect&&['basic','apiKey'].includes(f.authMode))out.push({id:'feed:'+project.projectId+':'+f.code,name:f.name,category:f.authMode==='apiKey'?'API-nøkler':'XML / REDSP',project:label,username:'',host:'',note:'Historisk XML-tilkobling – kun for migrering',managed:true});}
  }check();if(loaded!==project)throw Error('Prosjektet er endret.');return out;};
  const list=async()=>{const source=await sourceRows();check();return [...v.list(),...source];};
  const reveal=async id=>{if(typeof id!=='string')throw Error('Ugyldig oppføring.');if(id.startsWith('ftp:')||id.startsWith('smtp:')||id.startsWith('feed:')){sameProject();const row=(await sourceRows()).find(x=>x.id===id);if(!row)throw Error('Oppføringen er ikke tilgjengelig.');sameProject();let secret;if(id.startsWith('ftp:')&&serverManager.identity().scope!==project.root)throw Error('Serverprofilen er endret.');if(id.startsWith('ftp:'))secret=serverManager.vaultPassword(id.slice(('ftp:'+project.projectId+':').length));else if(id.startsWith('feed:'))secret=await (await import('./core/legacy-supplier-credentials.mjs')).vaultFeedPassword(project.root,id.slice(('feed:'+project.projectId+':').length),propertyFeedCrypt);else secret=await (await contactVault()).get(project.projectId);sameProject();v.touch();if(!secret)throw Error('Ingen lagret passordverdi.');return secret;}return v.reveal(id);};
  if(action==='list')return list();
  if(action==='save'){await v.save(input.entry);check();return list();}
  if(action==='remove'){await v.remove(input.id);check();return list();}
  if(action==='generate')return v.generate();
  if(action==='reveal'){const value=await reveal(input.id);check();return value;}
  if(action==='copy'){
   const value=await reveal(input.id);check();await clipboard.writeText(value);
   const copiedHash=createHash('sha256').update(value).digest('hex');
   clearTimeout(vaultClipboardTimer);
   const timer=setTimeout(async()=>{try{
    if(vaultClipboardTimer!==timer)return;
    const current=await clipboard.readText();
    if(vaultClipboardTimer===timer&&typeof current==='string'&&createHash('sha256').update(current).digest('hex')===copiedHash)await clipboard.clear();
   }catch{}finally{if(vaultClipboardTimer===timer)vaultClipboardTimer=null;}},30000);
   vaultClipboardTimer=timer;timer.unref?.();check();return true;
  }
  if(action==='backup'){const result=await dialog.showSaveDialog(mainWindow,nativeDialogOptions({title:'Eksporter kryptert Password Vault',defaultPath:'Password-Vault.wsetvault',filters:[{name:'Kryptert passordhvelv',extensions:['wsetvault']}]}));check();if(result.canceled)return false;const bytes=await v.backup(input.code,input.confirmation);check();await require('node:fs/promises').writeFile(result.filePath,bytes,{flag:'wx',mode:0o600,flush:true});return true;}
  if(action==='restore'){const result=await dialog.showOpenDialog(mainWindow,nativeDialogOptions({title:'Importer kryptert Password Vault',properties:['openFile'],filters:[{name:'Kryptert passordhvelv',extensions:['wsetvault']}]}));check();if(result.canceled)return false;const answer=await showConfirmation({type:'warning',title:'Gjenopprett Password Vault',message:'Dette erstatter alle egne oppføringer. WSETs eksisterende server- og SMTP-profiler endres ikke.',buttons:['Avbryt','Erstatt egne oppføringer'],defaultId:0,cancelId:0});check();if(answer.response!==1)return false;const raw=await require('./core/password-vault.cjs').readBounded(result.filePaths[0]);check();await v.restore(raw,input.code);check();return list();}
  throw Error('Ugyldig Password Vault-handling.');
 };const pending=vaultChain.then(work);vaultChain=pending.catch(()=>{});return pending;});
 const contactVerification=async()=> (await import('./core/contact-deployment.mjs')).createContactVerificationStore(join(app.getPath('userData'),'contact-verification'));
 const contactPrivateConfig=async project=>{
  if(project.site.contactForm?.mode!=='smtp')return null;
  const settings=project.site.contactForm?.smtp||{};
  if(!settings.host){if((await import('./core/contact-deployment.mjs')).hasManagedSmtpFields(settings)||await (await contactVault()).get(project.projectId))throw Error('SMTP-server mangler. Fullfør SMTP-innstillingene eller bruk et eksisterende serveradministrert oppsett uten lokale SMTP-verdier.');return null;} // Legacy server-managed setup.
  const {privateContactConfig}=await import('./core/contact-smtp.mjs');
  const password=await (await contactVault()).get(project.projectId);
  if(!password)throw Error('SMTP-oppsettet mangler et lagret passord i WSET. Åpne Innstillinger → Kontaktskjema.');
  return privateContactConfig({...project.site.contactForm.smtp,from:project.site.contactForm.smtp.from||project.site.brand?.email,to:project.site.contactForm.smtp.to||project.site.brand?.email},password);
 };
 handleAuthorized('wset:contact:secret-status',withAuthorization(async()=>({...(await (await contactVault()).status(loaded.projectId)),secureStorage:secureAvailable()})));
 handleAuthorized('wset:contact:secret-save',withAuthorization(async password=>{const id=loaded.projectId;const result=await (await contactVault()).save(id,password);await (await contactVerification()).clear(id);return result;}));
 handleAuthorized('wset:contact:secret-clear',withAuthorization(async()=>{const id=loaded.projectId;const result=await (await contactVault()).clear(id);await (await contactVerification()).clear(id);return result;}));
 handleAuthorized('wset:contact:test',withAuthorization(async(send=false)=>{
  // Local SMTP tests do not enable or publish the public contact form.
  if(typeof send!=='boolean')throw Error('Ugyldig SMTP-test.');
  const {testSmtp}=await import('./core/contact-smtp.mjs');const project=loaded;
  const settings=project.site.contactForm?.smtp||{};
  const smtp={...settings,from:settings.from||project.site.brand?.email,to:settings.to||project.site.brand?.email};
  const password=await (await contactVault()).get(project.projectId);
  if(!password)throw Error('Lagre SMTP-passordet før testing.');
  return testSmtp({smtp,password,send});
 }));

 handleAuthorized('wset:contact:live-status',withAuthorization(async()=>{const project=loaded,server=serverManager.snapshot();let origin=null,report=null,verificationUnavailable=false;try{origin=await analyticsSuggestedOrigin(project);report=await (await contactVerification()).read(project.projectId,project.site,origin);}catch{verificationUnavailable=true;}return {origin,report,verificationUnavailable,server:{connected:server.connected,busy:server.busy,profileId:server.profileId,profiles:server.profiles.map(({id,name,protocol,remoteRoot,accountRoot,webRoot})=>({id,name,protocol,remoteRoot,accountRoot,webRoot}))}};}));
 handleAuthorized('wset:contact:live-test',withAuthorization(async(send=false)=>{
  if(typeof send!=='boolean')throw Error('Ugyldig test.');const project=loaded;if(project.site.contactForm?.mode!=='smtp')throw Error('Aktiver SMTP-modus først.');
  const origin=await analyticsSuggestedOrigin(project);if(!origin)throw Error('Registrer nettstedets HTTPS-domene i prosjektinformasjonen.');
  const answer=await showConfirmation({type:'question',title:'Test publisert kontaktskjema',message:(send?'Send én testhenvendelse via ':'Kontroller PHP-endepunktet på ')+origin+'?',detail:send?'Dette er en ekte innsending til nettstedets konfigurerte mottaker. Kontroller referansen i innboksen. Ingen SMTP-passord sendes fra WSET.':'Kun en HTTPS GET-forespørsel; ingen e-post sendes.',buttons:['Avbryt','Test'],defaultId:0,cancelId:0});if(answer.response!==1)return null;
  const {testPublishedContact}=await import('./core/contact-deployment.mjs');const result=await testPublishedContact({origin,site:project.site,send});return (await contactVerification()).save(project.projectId,project.site,origin,result);
 }));
 handleAuthorized('wset:contact:repair',withAuthorization(async input=>{
  const project=loaded;const bytes=await contactPrivateConfig(project);if(!bytes)throw Error('Fyll inn komplett SMTP-oppsett i WSET først.');
  try{const {publicationRoots}=await import('./core/server-publication.mjs');const snap=serverManager.snapshot(),profile=snap.profiles.find(p=>p.id===snap.profileId);
   if(!snap.connected||!profile||profile.id!==input?.profileId||!['sftp','ftps'].includes(profile.protocol))throw Error('Koble til riktig SFTP- eller FTPS-profil først.');
   if(snap.busy){lifecycle.report({state:'queued',detail:'I kø – venter på serveroverføring'});await serverManager.whenIdle();lifecycle.report({detail:'Fortsetter operasjonen'});}
   if(!profile.accountRoot||!profile.webRoot)throw Error('Definer kontomappe og offentlig webrot under Server / FTP → Tilkoblinger.');
   if(input.accountRoot!==profile.accountRoot||input.webRoot!==profile.webRoot)throw Error('Serverprofilens mapper er endret. Oppdater status før installasjon.');
   const roots=publicationRoots(profile.accountRoot,profile.webRoot);const account=await serverManager.resolveProvisionAccount(roots.account,roots.webRoot,profile.id),target=publicationRoots(account,roots.webRoot);
   const result=await serverManager.repairContact(target,input.profileId,{owner:project.projectId,bytes,approve:async()=>{const a=await showConfirmation({type:'warning',title:'Installer/reparer SMTP',message:'Oppdater kun privat SMTP-konfigurasjon i '+target.account+'?',detail:'Nettstedets øvrige filer og moduler endres ikke. Kontroller at kontomappen ligger utenfor webrot og tilhører denne nettsiden.',buttons:['Avbryt','Installer/reparer'],defaultId:0,cancelId:0});return a.response===1;}});
   if(result.started)await (await contactVerification()).clear(project.projectId);return result;
  }finally{bytes.fill(0);}
 }));
 const confirmModuleHttp=async ({name,ref,url,kind,auth})=>{const r=await showConfirmation({type:'warning',title:kind==='request'?'Godkjenn HTTPS-rapport':'Lokal modulnøkkel',message:kind==='request'?'Tillat én HTTPS GET-forespørsel?':kind==='delete'?'Slett den lokale nøkkelen?':'Lagre nøkkel for denne modulversjonen og adressen?',detail:name+' '+ref.version+'\n'+url+'\n'+(kind==='request'&&auth==='bearer'?'Den lokale API-nøkkelen sendes til denne adressen som Bearer. ':'')+'Kun godkjente numeriske målefelt returneres i rapporten. Nøkkelen publiseres ikke.',buttons:['Avbryt','Godkjenn'],defaultId:0,cancelId:0,noLink:true});return r.response===1;};
 serverManager=createServerManager({dataRoot:join(workspace.state().paths.settings,'server-profiles'),tempRoot:workspace.state().paths.temp,home:projectDirectory(),publishWorkspace:true,operationGate:operations,onTask:task=>lifecycle.attach(task),onTransportWait:()=>lifecycle.report({state:'queued',detail:'I kø – venter på serverressurs'}),onTransportStart:()=>lifecycle.report({detail:'Serverressurs tilgjengelig – kontrollerer neste trinn'}),onPublicationComplete:async ({root,...event})=>{if(!root)return;try{await workspace.recordPublication(root,event);}catch(error){console.warn('Project publication history:',error.message);if(mainWindow&&!mainWindow.isDestroyed())void showConfirmation({type:'warning',title:'Publiseringshistorikk',message:'Overføringen er avsluttet, men lokal publiseringshistorikk kunne ikke lagres.',detail:error.message}).catch(error=>console.warn('Publication warning:',error.message));}},crypt:{
  encrypt:value=>{if(!secureAvailable())throw Error('Sikker passordlagring er ikke tilgjengelig. Fjern avhukingen for lagring av passord.');return safeStorage.encryptString(JSON.stringify(value)).toString('base64');},
  decrypt:value=>{if(!secureAvailable())throw Error('Sikker passordlagring er ikke tilgjengelig.');return JSON.parse(safeStorage.decryptString(Buffer.from(value,'base64')));}
 },confirm:async(kind,data)=>{
  if(kind==='transfer'&&data.mode==='sync')return true;
  const p=data.profile;const names=(data.names||[]).slice(0,12).join('\n')+((data.names||[]).length>12?'\n…':'');
  const texts={host:['Verifiser SSH-vertsnøkkel',`${p?.host||''}:${p?.port||''}\n${data.fingerprint||''}\n\nSammenlign fingeravtrykket med informasjon fra webhotellet før du godkjenner.`,`Godkjenn nøkkel`],ftp:['Ukryptert FTP','Brukernavn, passord og filer kan sendes i klartekst. Bruk SFTP eller FTPS hvis mulig.','Fortsett med FTP'],delete:['Slett filer eller tomme mapper',`${data.base||''}\n${names}\n\nSletting kan ikke angres. Mapper må være tomme.`,`Slett`],profile:['Slett tilkoblingsprofil',`${p?.name||''}\nDette sletter kun den lokale profilen.`,`Slett profil`],transfer:['Bekreft filoverføring',`${data.sourceBase||''} → ${data.destBase||''}\n${names}\n\n${data.mode==='sync'?'Synkroniser endringer. Eksisterende filer kan bli erstattet; tidligere overføringskvitteringer brukes for å identifisere uendrede filer.':data.overwrite?'Eksisterende filer kan bli erstattet.':'Eksisterende filer hoppes over.'}\nSamtidige overføringer: ${data.concurrency||1}. Ingen automatisk sletting.\nManuell FTP følger ikke WSETs publiseringstransaksjon eller behold-policy. Private mapper (app, config, storage, vendor) må aldri ligge i offentlig webrot. Universell Smart Assistant-testeksport må kun overføres til separat testmiljø.`,`Start overføring`]};
  texts.publication=['Bekreft direkte publisering',`${p?.name||''} · ${p?.host||''}:${p?.port||''}\nKontomappe: ${data.account||''}\nOffentlig webrot: ${data.web||''}\n\n${data.fileCount||0} filer · ${data.preserved||0} filer med behold-policy · ${data.removeCount||0} eksplisitte fjerninger.\n${data.kind==='website'?('Eksisterende config/ og storage/ beholdes. Offentlige filer og programfiler kan erstattes.'+(data.contactConfig?'\nPrivat SMTP-fil cbpm-contact-config.php i kontomappen blir opprettet eller erstattet fra WSETs krypterte prosjektpassord. Filen overføres aldri til webroten eller eksport-ZIP.':'')):data.replaceSupplier?'Eksisterende leverandør-XML kan erstattes på serveren.':'Eksisterende leverandør-XML beholdes. Egne annonser og status kan oppdateres.'}\n${data.pendingRemoval?'Tidligere egen XML fjernes ikke i denne jobben.\n':''}${data.removeCount?'Filer som fjernes:\n'+(data.removePaths||[]).slice(0,12).join('\n')+(data.removeCount>12?'\n… og '+(data.removeCount-12)+' til.':'')+'\n\n':''}Utgåtte, uendrede WSET-eide filer kan fjernes etter godkjenning. Andre filer speiles ikke. Steng nettstedet og sett cron på pause under publisering. WSET verifiserer nye filer før aktivering og forsøker rollback ved feil. Ved brutt tilkobling kan manuell gjenoppretting kreves. Kontroller at kontomappen faktisk ligger utenfor webroten.`, 'Start publisering'];
  if(kind==='publication'&&data.kind==='Rentals')texts.publication=['Bekreft separat utleiepublisering',`${p?.name||''} · ${p?.host||''}\nKontomappe: ${data.account}\nPrivat mål: storage/imports/Property/Rentals/\n${data.fileCount} filer. Eksisterende rentals.json erstattes med hele den lokale publiserte katalogen, også hvis den er tom. Ingen øvrige kataloger eller gamle bilder slettes. Steng nettstedet under overføring. Kontroller at kontomappen er utenfor webroten.`, 'Erstatt utleiekatalog'];
  if(kind==='publication'&&data.kind==='security')texts.publication=['Bekreft serverbeskyttelse',`${p?.name||''} · ${p?.host||''}\nKontomappe: ${data.account}\nOffentlig webrot: ${data.web}\nDomene: ${data.securityOrigin||''}\n${data.securityAction==='rollback'?'Gjenopprett tidligere Apache-regler.':'Installer verifisert Apache 2.4-grunnpolicy.'} Kun rotens .htaccess og privat policyregister endres. Ufarlige kontrollfiler fjernes etter test. Mislykket HTTPS-kontroll utløser tilbakeføring. Ved brutt forbindelse kan manuell gjenoppretting kreves. Bekreft at domenet bruker valgt webrot og at webhotellet tillater Apache-reglene.`, 'Fortsett'];
  if(kind==='publication'&&data.kind==='analytics')texts.publication=['Installer eller reparer Website Analytics',`${p?.name||''} · ${p?.host||''}\nKontomappe: ${data.account}\nOffentlig webrot: ${data.web}\n${data.fileCount} filer. Kun Analytics-programfiler og privat konfigurasjon oppdateres. Databasen og nettsidens HTML beholdes. Kontroller at kontomappen ligger utenfor den faktiske webroten.`, 'Installer Analytics'];
  if(kind==='publication'&&data.kind==='property-service')texts.publication=['Installer eller reparer Property Service',`${p?.name||''} · ${p?.host||''}\nKontomappe: ${data.account}\nWebrot: ${data.web}\n${data.fileCount} filer. Kun Property Service og API-inngang endres. Steng nettstedet og sett relevante cron-jobber på pause. Eksisterende database beholdes.`, 'Installer / reparer'];
  if(kind==='publication'&&data.propertyRecovery){const r=data.propertyRecovery;texts.publication[1]+='\n\nProperty Service: '+(r.installation?'Installer privat tjeneste og konfigurasjon. Prosjektbinding: '+r.projectId+'. '+(r.initialize?'Opprett skjema i kontrollert tom database. MariaDB DDL kan ikke rulles tilbake med filer.':'Eksisterende MariaDB kontrolleres, men endres ikke.')+' API-token lagres kryptert lokalt før overføring. Autentisert HTTPS kontrolleres.':'Gjenopprett '+r.count+' manglende private filer. Eksisterende konfigurasjon og MariaDB endres ikke. PHP/database og HTTPS kontrolleres.')+' Kun CBPM v0.4.5-utviklingskandidat; ikke produksjonsinstallasjon.';}
  if(kind==='publication'&&data.kind==='website'&&data.postPublication?.length)texts.publication[1]+='\n\nGodkjenn også følgende automatiske, private modulhandlinger etter bekreftet publisering (kan kontakte eksterne tjenester):\n'+data.postPublication.join('\n');
  const [title,detail,label]=texts[kind];const result=await showConfirmation({type:'warning',title,message:title,detail,buttons:['Avbryt',label],defaultId:0,cancelId:0,noLink:true});return result.response===1;
 }});
 await serverManager.setScope(null);
 // Database credentials use the same OS-backed encryption as existing server profiles.
 const dbManager=()=>import('./core/database-manager.mjs');
 const dbStore=async()=> (await dbManager()).databaseStore(join(app.getPath('userData'),'database-connections'),propertyFeedCrypt);
 const serviceConnectionStore=async()=> (await import('./core/property-service-client.mjs')).propertyConnectionStore(join(app.getPath('userData'),'property-service-connections'),propertyFeedCrypt);
 async function serviceConnectionSummary(scope){const row=await (await serviceConnectionStore()).get(scope);return row?{url:row.url,hasToken:true,bound:!!row.projectId}:null;}

 function databaseContext(expectedProfile){
  if(!loaded||!access.serverManager(accountProfile)||!access.feature(accountProfile,'project.admin')||!canOpenLoaded(accountProfile,loaded))throw Error('Databaseadministrasjon krever prosjektadministrator og Server Manager.');
  if(!secureAvailable())throw Error('Sikker nøkkellagring er ikke tilgjengelig.');
  const snap=serverManager.snapshot(),profile=snap.profiles.find(p=>p.id===expectedProfile);
  if(!profile||!snap.connected||snap.profileId!==expectedProfile||profile.protocol!=='sftp'||!profile.fingerprint)throw Error('Koble til en verifisert SFTP-profil først.');
  return {actor:accountProfile.user.id,projectId:loaded.projectId,root:loaded.root,profile,session:loaded.projectSession,connection:serverManager.identity().connection};
 }
 async function recheckDatabaseContext(scope){await requireEditorLicense();const current=databaseContext(scope.profile.id);if(JSON.stringify([current.actor,current.projectId,current.root,current.session,current.connection,current.profile.fingerprint])!==JSON.stringify([scope.actor,scope.projectId,scope.root,scope.session,scope.connection,scope.profile.fingerprint]))throw Error('Prosjekt, konto eller servertilkobling er endret.');}
 async function assertSeparateServiceDatabase(scope,id,row){
  const store=await dbStore();for(const other of ['properties','furniture','rentals']){if(other===id)continue;const v=await store.get(scope,other);if(v&&['host','port','database'].every(k=>v[k]===row[k]))throw Error('Velg egen database for '+id+'. Databasen er allerede knyttet til '+other+'.');}
 }
 async function databasePropertyStatus(scope){
  return serverManager.withPrivateProvision(scope.profile.id,async({session,account,web})=>{await recheckDatabaseContext(scope);const {posix}=require('node:path');const safe=async rel=>{let dir=account;const parts=rel.split('/');for(let i=0;i<parts.length;i++){dir=posix.join(dir,parts[i]);const e=await session.lstat(dir);if(!e)return false;if(e.type!==(i===parts.length-1?'file':'directory')||await session.realpath(dir)!==dir)throw Error('Utrygg serversti.');}return true;};const {recoveryHashes}=await import('./core/property-service-recovery.mjs');const config=await safe('storage/property-service/config.json'),gateway=await safe(posix.relative(account,web)+'/api/property-v2/index.php');let runtime=true;for(const name of Object.keys(recoveryHashes).filter(n=>n!=='wset-recovery-probe.php')){if(!await safe('app/property-service/'+name)){runtime=false;break;}}const mod=await import('./core/property-service-client.mjs');const conn=await mod.propertyConnectionStore(join(app.getPath('userData'),'property-service-connections'),propertyFeedCrypt).get(scope);let api='Ikke verifisert',error='',workerSchedule=null,serviceVersion=null;if(gateway&&config&&runtime&&conn&&conn.url){try{const info=await mod.createPropertyService(conn).verify();await recheckDatabaseContext(scope);if(!conn.projectId){await psRequire('feeds.configure','properties.read');await (await serviceConnectionStore()).set(scope,{url:conn.url,token:conn.token,projectId:info.projectId});psBinding=null;}api='Verifisert';workerSchedule=info.workerSchedule||null;serviceVersion=info.version;}catch(e){api='API-kontroll feilet';error=String(e.message||e).slice(0,400);}}return {runtime,config,gateway,api,error,workerSchedule,serviceVersion};});
 }
 // Catalog foundations use the existing database vault, SFTP lock and project-admin route.
 async function catalogVault(scope,id){
  const db=await dbManager(),key=require('node:crypto').createHash('sha256').update(JSON.stringify(db.databaseScope(scope,id))).digest('hex');
  return require('./core/ulm-sdk/electron-offline-vault.cjs')(safeStorage,join(app.getPath('userData'),'catalog-service-connections',key+'.enc'));
 }
 async function catalogConnectionSummary(scope,id){const mod=await import('./core/catalog-service-installation.mjs'),v=await (await catalogVault(scope,id)).read();return {url:mod.catalogSavedURL(id,scope.profile,v),hasToken:/^[a-f0-9]{64}$/.test(v?.token||''),bound:!!v?.verified};}
 async function catalogDatabaseAction(scope,id,action){
  const mod=await import('./core/catalog-service-installation.mjs'),registry=await import('./core/server-service-registry.mjs'),row=await (await dbStore()).get(scope,id);
  if(!row||!mod.catalogCompatible(id,row))throw Error('Konfigurer databaseprofil først.');await assertSeparateServiceDatabase(scope,id,row);
  const vault=await catalogVault(scope,id),saved=await vault.read(),token=saved?.token||mod.newCatalogToken(),url=mod.catalogSavedURL(id,scope.profile,saved);if(!url)throw Error('Konfigurer HTTPS API-adressen først.');
  if(action==='install'){
   // Preflight before approval, including canonical account, schema and exact existing files.
   await serverManager.withPrivateProvision(scope.profile.id,async target=>{await recheckDatabaseContext(scope);await registry.prepareServiceInstallation(id,target.session,{...target,row,projectId:scope.projectId,token,url,action:'check'});});
   const a=await showConfirmation({type:'warning',title:'Installer '+registry.serviceFor(id).service,message:id==='furniture'?'Installer eller oppgrader Furniture Service på valgt server?':'Installer eller oppgrader Rental Service på valgt server?',detail:row.database+' / '+url+'\nKun tom database eller allerede verifisert register med samme prosjektbinding. Kun verifisert tidligere manager-runtime kan oppgraderes; øvrige filer og innhold beholdes. Ingen demodata importeres. Delvis databaseskjema krever manuell kontroll.',buttons:['Avbryt','Installer'],defaultId:0,cancelId:0});
   if(a.response!==1)return null;
   await recheckDatabaseContext(scope);if(!saved)await vault.write({token,url,verified:false});
  }
  const result=await serverManager.withPrivateProvision(scope.profile.id,async target=>{await recheckDatabaseContext(scope);return registry.prepareServiceInstallation(id,target.session,{...target,row,projectId:scope.projectId,token,url,action});});
  await recheckDatabaseContext(scope);
  if(result.schemaReady&&result.runtime&&result.config&&result.gateway){try{await mod.verifyCatalog(id,scope.projectId,token,url);if(id==='furniture')await (await import('./core/furniture-database.mjs')).furnitureDatabaseClient({projectId:scope.projectId,token,url}).verify();else await (await import('./core/rental-database.mjs')).rentalDatabaseClient({projectId:scope.projectId,token,url}).verify();await recheckDatabaseContext(scope);result.api='Verifisert';if(saved||action==='install')await vault.write({token,url,databaseKey:mod.catalogDatabaseKey(row),verified:true});}catch(e){if(action==='install')throw Error('Database og runtime er etablert, men '+e.message+' Bruk Kontroller før nytt forsøk.');result.api='API-kontroll feilet';result.error=e.message;}}
  return action==='install'?{started:true,verification:result}:result;
 }
 // PTY traffic is not a publication job. Validate the current project/session on every request.
 const terminalActions={open:(id,size)=>serverManager.terminals.open(id,size),read:id=>serverManager.terminals.read(id),write:(id,input)=>serverManager.terminals.write(id,input),resize:(id,size)=>serverManager.terminals.resize(id,size),close:id=>serverManager.terminals.close(id),copy:async(id,text)=>{serverManager.terminals.assertSession(id);if(typeof text!=='string'||Buffer.byteLength(text)>256*1024)throw Error('Utvalget er for stort.');await clipboard.writeText(text);serverManager.terminals.assertSession(id);},paste:async id=>{serverManager.terminals.assertSession(id);const text=await clipboard.readText();serverManager.terminals.assertSession(id);if(typeof text!=='string')throw Error('Utklippstavlen inneholder ikke tekst.');if(Buffer.byteLength(text)>256*1024)throw Error('Utklippstavlen er for stor.');return text;}};
 let terminalLicenseCheck=null;
 async function verifyTerminalLicense(action,project,connection){
  const client=accountClient,key=JSON.stringify([accountProfile?.user?.id,accountProfile?.license?.id,project?.projectSession,connection]);let row=terminalLicenseCheck;
  if(!row||row.client!==client||row.key!==key||!row.promise&&(['open','copy','paste'].includes(action)||Date.now()-row.checkedAt>5000)){
   row={client,key,checkedAt:0,promise:null};terminalLicenseCheck=row;row.promise=requireEditorLicense().then(()=>{if(!access.feature(accountProfile,'project.admin')||!access.serverManager(accountProfile)){serverManager.terminals.closeAll();throw Error('SSH-terminal krever prosjektadministrator.');}row.checkedAt=Date.now();}).catch(e=>{if(terminalLicenseCheck===row)terminalLicenseCheck=null;throw e;}).finally(()=>{row.promise=null;});
  }if(row.promise)await row.promise;
 }
 for(const [action,handler] of Object.entries(terminalActions))ipcMain.handle('wset:server:terminal-'+action,async(event,...args)=>{
  authorize(event);const project=loaded,connection=serverManager.identity(),client=accountClient;args=projectArguments(args,project?.projectSession,{required:true});
  if(!project)throw Error('Velg et prosjekt først.');authorizeRoute('wset:server:terminal-'+action,args,true);if(!access.feature(accountProfile,'project.admin'))throw Error('SSH-terminal krever prosjektadministrator.');
  const checkTerminalContext=()=>{authorize(event);if(accountClient!==client||loaded!==project||JSON.stringify(connection)!==JSON.stringify(serverManager.identity()))throw Error('Prosjektet eller servertilkoblingen er endret.');authorizeRoute('wset:server:terminal-'+action,args,true);if(!access.feature(accountProfile,'project.admin'))throw Error('SSH-terminal krever prosjektadministrator.');};
  await verifyTerminalLicense(action,project,connection);checkTerminalContext();const result=await handler(...args);
  // Clipboard awaits may complete after a project/profile/permission transition. Never return stale text.
  if(action==='paste'||action==='copy')checkTerminalContext();
  return result;
 });
 // Diagnostic reads are scoped to the current project and connection. Closing the view aborts a queued/active probe, not a server job.
 const diagnosticRequests=new Map();
 ipcMain.handle('wset:server:diagnostics-cancel',async(event,...args)=>{authorize(event);args=projectArguments(args,loaded?.projectSession,{required:true});const row=diagnosticRequests.get(args[0]);if(row?.project===loaded)row.controller.abort();return true;});
 ipcMain.handle('wset:server:idle',async(event,...args)=>{authorize(event);args=projectArguments(args,loaded?.projectSession,{required:true});authorizeRoute('wset:server:idle',args,true);if(inFlight||serverManager.isBusy())return false;return serverManager.releaseIdle(args[0]);});
 ipcMain.handle('wset:server:diagnostics',async(event,...args)=>{authorize(event);const project=loaded,connection=serverManager.identity();args=projectArguments(args,project?.projectSession,{required:true});const [profileId,input,id]=args;authorizeRoute('wset:server:diagnostics',args,true);if(!project||!access.feature(accountProfile,'project.admin'))throw Error('Serverdiagnostikk krever prosjektadministrator.');if(typeof id!=='string'||!/^[a-zA-Z0-9-]{1,80}$/.test(id)||diagnosticRequests.has(id)||diagnosticRequests.size>=4)throw Error('Ugyldig diagnostikkforespørsel.');const controller=new AbortController();diagnosticRequests.set(id,{project,controller});try{await requireEditorLicense();controller.signal.throwIfAborted();authorize(event);if(loaded!==project||JSON.stringify(connection)!==JSON.stringify(serverManager.identity())||connection.profileId!==profileId)throw Error('Servertilkoblingen er endret.');authorizeRoute('wset:server:diagnostics',args,true);if(!access.feature(accountProfile,'project.admin'))throw Error('Serverdiagnostikk krever prosjektadministrator.');return await lifecycle.run('wset:server:diagnostics',()=>operations.run('transport',async()=>{controller.signal.throwIfAborted();authorize(event);authorizeRoute('wset:server:diagnostics',args,true);if(loaded!==project||JSON.stringify(connection)!==JSON.stringify(serverManager.identity())||!access.feature(accountProfile,'project.admin'))throw Error('Prosjektet eller servertilkoblingen er endret.');inFlight++;try{return await serverManager.diagnostics(profileId,input,controller.signal);}finally{inFlight--;}}));}finally{diagnosticRequests.delete(id);}});
 const scheduledTaskAction=async(profileId,input)=>{
  const scope=databaseContext(profileId),mod=await import('./core/scheduled-tasks.mjs'),store=mod.scheduledTaskStore(join(app.getPath('userData'),'scheduled-task-connections'),propertyFeedCrypt);
  const recheck=()=>recheckDatabaseContext(scope),action=input?.action;
  if(!['load','configure','forget','create','edit','toggle','delete'].includes(action))throw Error('Ukjent oppgavehandling.');
  const saved=await store.get(scope);await recheck();
  if(action==='forget'){const a=await showConfirmation({type:'warning',title:'Fjern oppgaveforbindelse',message:'Fjern kun den lokale API-nøkkelen?',detail:'Planlagte oppgaver på serveren forblir uendret.',buttons:['Avbryt','Fjern'],defaultId:0,cancelId:0});if(a.response!==1)return {changed:false};await recheck();await store.remove(scope);return {configured:false,changed:true};}
  if(action==='load'&&!saved)return {configured:false};
  const config=action==='configure'?mod.taskConfig(input,saved):saved;if(!config)throw Error('Konfigurer oppgaveforbindelsen først.');
  const account=await serverManager.resolveTaskAccount(profileId);mod.assertTaskAccount(config,scope.profile,account);await recheck();const adapter=mod.createTaskAdapter(config);
  if(action==='configure'||action==='load'){
   const state=await adapter.snapshot();if(!state.users.some(u=>u.name===scope.profile.username))throw Error('SSH-brukeren finnes ikke i valgt Alwaysdata-konto.');await recheck();if(action==='configure')await store.set(scope,config);return {configured:true,...state};
  }
  const result=await adapter.mutate(input,{recheck,confirm:async({action,account,old,task})=>{
   const labels={create:'Opprett oppgave',edit:'Endre oppgave',toggle:old?.disabled?'Aktiver oppgave':'Deaktiver oppgave',delete:'Slett oppgave'};const label=labels[action];
   const detail='Alwaysdata-konto: '+account+'\nServerprofil: '+scope.profile.name+'\n'+(old?'Oppgave #'+old.id+' – '+old.name+'\nEksisterende kommando: '+old.command+'\n':'')+(task?'Ny kommando: '+task.argument+'\nSSH-bruker-ID: '+task.ssh_user+'\nTidsplan: '+task.date_type+' '+(task.frequency?task.frequency+' '+task.frequency_period:task.daily_time||task.crontab_syntax)+'\n'+(task.is_disabled?'Deaktivert':'Aktiv'):'')+'\nEndringen gjelder webhotellets faktiske planlagte oppgaver. Deaktivering stopper ikke nødvendigvis en allerede kjørende jobb.';
   const a=await showConfirmation({type:'warning',title:label,message:label+'?',detail,buttons:['Avbryt',label],defaultId:0,cancelId:0,noLink:true});return a.response===1;
  }});await recheck();return result.changed?{...result,state:{configured:true,...result.state}}:result;
 };
 // Explicit lifecycle actions share the existing encrypted profiles and transport gate.
 const propertyLifecycleAction=async(profileId,action)=>{
  const scope=databaseContext(profileId),life=await import('./core/server-lifecycle.mjs');
  if(!['check','webroot','tasks','upgrade'].includes(action))throw Error('Ukjent installasjonshandling.');
  await psRequire('feeds.configure','properties.read');await recheckDatabaseContext(scope);
  const target=await serverManager.propertyLifecycleTarget(profileId);
  const confirm=async(title,detail)=>{const a=await showConfirmation({type:'warning',title,message:title+'?',detail,buttons:['Avbryt',title],defaultId:0,cancelId:0});return a.response===1;};
  if(action==='webroot'){if(target.webReady)return target;if(!await confirm('Opprett webrot',target.web+'\nIngen filer eller databaser slettes.'))return null;await recheckDatabaseContext(scope);return serverManager.propertyLifecycleTarget(profileId,{create:true});}
  const db=await dbManager(),store=await dbStore(),registry=await import('./core/server-service-registry.mjs'),row=await store.get(scope,'properties'),saved=await (await serviceConnectionStore()).get(scope);
  const taskStatus=async()=>life.describeWorkerTasks(await scheduledTaskAction(profileId,{action:'load'}),scope.profile.username,target.account);
  if(action==='check'){
   const result={...target,at:new Date().toISOString(),configured:!!row&&!!saved,compatible:registry.propertyInstallCompatible(row)&&!!saved?.url,db:'Ikke kontrollert',dbVerified:false,service:null,tasks:null};
   if(target.webReady&&result.compatible){try{const info=await serverManager.withPrivateProvision(profileId,async({session})=>db.inspectDatabase(session,row,{includeVersion:true}));result.db=info.version||'Tilkobling OK';result.dbVerified=true;}catch(e){result.db=String(e.message);}}
   if(target.webReady){try{result.service=await databasePropertyStatus(scope);}catch(e){result.service={error:String(e.message)};}}
   try{result.tasks=await taskStatus();}catch(e){result.tasks={configured:false,error:String(e.message)};}await recheckDatabaseContext(scope);return result;
  }
  if(!target.webReady||!row||!saved||!registry.propertyInstallCompatible(row)||!saved.url)throw Error('Klargjør webrot, database og API-forbindelse først.');
  const client=await import('./core/property-service-client.mjs'),before=await client.createPropertyService(saved).verify();await recheckDatabaseContext(scope);
  if(!saved.projectId||saved.projectId!==before.projectId)throw Error('Kontroller og bind API-registeret før vedlikehold.');
  if(action==='tasks'){
   await psRequire('feeds.automation.configure','feeds.sync');
   if(before.version!==life.targetVersion)throw Error('Installer eller oppgrader Property Service først.');
   let tasks=await taskStatus();for(const category of ['New','Existing']){const task=life.missingWorkerTask(tasks,category);if(!task)continue;await recheckDatabaseContext(scope);const result=await scheduledTaskAction(profileId,{action:'create',task});if(!result.changed)break;tasks=await taskStatus();}return {tasks:await taskStatus()};
  }
  if(before.version===life.targetVersion)return {version:before.version,changed:false};
  if(!['0.4.7','0.4.8','0.4.9','0.4.10','0.4.11','0.4.12','0.4.13','0.4.14','0.4.15','0.4.16','0.4.17','0.4.18','0.4.19'].includes(before.version))throw Error('Direkte oppgradering støttes fra v0.4.7–v0.4.19.');
  life.assertUpgradeReady(await taskStatus());
  if(!await confirm('Oppgrader Property Service','Valgt server: v0.4.7–0.4.19 → v0.4.20. Pause cron-jobber og lukk andre WSET-klienter før du fortsetter. Ta databasebackup først. Eksisterende runtime sikkerhetskopieres; database og konfigurasjon beholdes.'))return null;
  await recheckDatabaseContext(scope);life.assertUpgradeReady(await taskStatus());
  return serverManager.withPrivateProvision(profileId,async({session,account,web})=>{await recheckDatabaseContext(scope);life.assertDevelopmentTarget(scope.profile,account);const registryRequest=registry.propertyInstallRequest(row,{saved,projectId:scope.projectId,initializeEmpty:false,account,web});await registry.prepareServiceInstallation('properties',session,registryRequest);if(typeof session.propertyLifecycleUpgrade!=='function')throw Error('SSH-oppgradering er utilgjengelig.');let from=before.version;for(const [prior,next] of [['0.4.7','0.4.8'],['0.4.8','0.4.9'],['0.4.9','0.4.10'],['0.4.10','0.4.11'],['0.4.11','0.4.12'],['0.4.12','0.4.13'],['0.4.13','0.4.14'],['0.4.14','0.4.15'],['0.4.15','0.4.16'],['0.4.16','0.4.17'],['0.4.17','0.4.18'],['0.4.18','0.4.20'],['0.4.19','0.4.20']]){if(from!==prior)continue;await session.propertyLifecycleUpgrade(prior,{account,username:scope.profile.username});const mid=await client.createPropertyService(saved).verify();if(mid.version!==next)throw Error('Mellomoppgradering ikke verifisert.');from=mid.version;await recheckDatabaseContext(scope);}const after=await client.createPropertyService(saved).verify();if(after.version!==life.targetVersion)throw Error('Oppgraderingsskript fullført, men API-versjon ikke bekreftet. Kontroller server før nytt forsøk.');psBinding=null;return {version:after.version,changed:true};});
 };
 // Shared configuration: metadata only on ULS 1.0.5; encrypted local proposal, never a credential upload.
 let sharedConfigurationStatus=null;
 const sharedAllowed=()=>!!(loaded&&!loaded.contentOnly&&loaded.distribution?.id&&canOpenLoaded(accountProfile,loaded)&&access.serverManager(accountProfile)&&access.feature(accountProfile,'project.admin'));
 async function sharedConfiguration(input){
  if(!sharedAllowed())throw Error('Delt prosjektkonfigurasjon krever et tildelt prosjekt og prosjektadministrator.');
  if(!input||!['view','status','stage'].includes(input.action)||typeof input.profileId!=='string'||Object.keys(input).some(k=>!['action','profileId','password'].includes(k))||input.action!=='status'&&Object.hasOwn(input,'password'))throw Error('Ugyldig konfigurasjonshandling.');
  const project=loaded,client=accountClient,a=accountProfile,mod=await import('./core/shared-project-configuration.mjs');
  const scope={program:'wset',project:project.distribution.id,customer:a.license.customer,user:a.user.id,license:a.license.id,service:client.serviceAddress()};
  const key=mod.scopeKey(scope),session=project.projectSession;
  const check=async()=>{await requireEditorLicense();if(loaded!==project||accountClient!==client||!sharedAllowed()||accountProfile.user.id!==scope.user||accountProfile.license.id!==scope.license||accountProfile.license.customer!==scope.customer||client.serviceAddress()!==scope.service||serverManager.identity().scope!==project.root)throw Error('Prosjektet eller tilgangen er endret.');};
  const current=()=>{const p=serverManager.snapshot().profiles.find(p=>p.id===input.profileId);if(!p)throw Error('Velg en eksisterende serverprofil.');return p;};
  await check();const profile=current();
  const vault=require('./core/ulm-sdk/electron-offline-vault.cjs')(safeStorage,join(app.getPath('userData'),'shared-project-configuration-v1',key+'.enc'));
  const recent=()=>sharedConfigurationStatus?.key===key&&sharedConfigurationStatus.session===session&&sharedConfigurationStatus.client===client&&Date.now()-sharedConfigurationStatus.at<300000?sharedConfigurationStatus.metadata:null;
  if(input.action==='status'){
   sharedConfigurationStatus=null;let temporary=null,online=client.online;
   try{
    if(input.password!==undefined){if(typeof input.password!=='string'||!input.password||input.password.length>1024)throw Error('Oppgi kontopassord.');temporary=newAccountClient();const result=await temporary.login({service:service(),email:a.user.email||a.user.username,password:input.password});if(result.user?.id!==scope.user||result.license?.id!==scope.license||result.license?.customer!==scope.customer||result.deviceId!==a.deviceId)throw Error('Online-innlogging samsvarer ikke med lokal konto og enhet.');online=temporary;}
    if(!online?.sessionToken())return {...mod.viewDraft({scope,profile,draft:await vault.read(),status:null}),needsLogin:true};
    const live=await online.call('me',undefined,{});if(live.user?.id!==scope.user||live.license?.id!==scope.license||live.license?.customer!==scope.customer||live.deviceId!==a.deviceId||!['project.manage','project.admin','server.manage'].every(r=>live.features?.includes(r)))throw Error('Online-rettigheter samsvarer ikke med lokal konto.');const metadata=await mod.requestStatus(online,scope);await check();sharedConfigurationStatus={key,session,client,at:Date.now(),metadata};
   }catch(error){if(error.status===401&&!temporary)return {...mod.viewDraft({scope,profile,draft:await vault.read(),status:null}),needsLogin:true};if(error.status===403||error.status===404)throw Error('Lisensserveren avviste status. Kontroller prosjekttildeling, rettigheter og ULS v1.0.5.');throw Error('Kunne ikke kontrollere prosjektkonfigurasjon. Kontroller lisensserver og innlogging.');}
   finally{if(temporary)await temporary.logout().catch(()=>{});}
  }
  let draft=await vault.read();await check();
  if(input.action==='stage'){
   const metadata=recent();if(!metadata)throw Error('Hent ny status fra lisensserveren først.');
   const candidate=mod.makeDraft({scope,profile,status:metadata});
   const approval=await showConfirmation({type:'warning',title:'Lagre lokalt migreringsforslag',message:'Klargjør deling av serverprofilen '+profile.name+'?',detail:'Kun vertsnavn, port, protokoll, profilnavn og servermapper lagres i et kryptert lokalt forslag. Ingen passord, brukernavn, nøkler, database- eller API-hemmeligheter. Eksisterende profiler, server og prosjektfiler endres ikke. '+(draft?'Det tidligere lokale forslaget erstattes.':''),buttons:['Avbryt','Lagre lokalt forslag'],defaultId:0,cancelId:0});
   if(approval.response!==1)return {...mod.viewDraft({scope,profile:current(),draft,status:recent()}),cancelled:true};
   await check();if(recent()!==metadata||JSON.stringify(mod.profileFields(current()))!==JSON.stringify(candidate.configuration.serverProfile))throw Error('Status eller serverprofil er endret. Gjenta handlingen.');
   await vault.write(candidate);draft=candidate;
  }
  return mod.viewDraft({scope,profile:current(),draft,status:recent()});
 }
 const serverActions={
 'shared-configuration':sharedConfiguration,
 'property-lifecycle':propertyLifecycleAction,
 'scheduled-tasks':scheduledTaskAction,
 'database-list':async profileId=>{const scope=databaseContext(profileId),rows=await (await dbStore()).list(scope);const serviceConnection=await serviceConnectionSummary(scope);return Promise.all(rows.map(async r=>r.id==='properties'?{...r,serviceConnection}:r.deployment==='catalog-development'?{...r,serviceConnection:await catalogConnectionSummary(scope,r.id)}:r));},
 'database-edit':async(profileId,id)=>{const scope=databaseContext(profileId),mod=await dbManager(),store=await dbStore(),service=(await store.list(scope)).find(r=>r.id===id);if(id!=='new'&&!service)throw Error('Ukjent databaseprofil.');const old=service?await store.get(scope,id):null;const isProperty=id==='properties',isCatalog=['furniture','rentals'].includes(id);if(isProperty)await psRequire('feeds.configure','properties.read');const apiStore=isProperty?await serviceConnectionStore():null,saved=apiStore?await apiStore.get(scope):null,catalog=isCatalog?await import('./core/catalog-service-installation.mjs'):null,catVault=isCatalog?await catalogVault(scope,id):null,catSaved=catVault?await catVault.read():null;const input=await propertyInstallDialog({mode:'configure',name:service?.name||'Ny database',custom:!service||service.deployment==='none',service:service?.service||'Egen database',connection:mod.publicDatabase(old)||service?.defaults||{host:'',port:3306,database:'',username:'',hasPassword:false},api:isProperty?{url:saved?.url||'',hasToken:!!saved?.token}:isCatalog?{url:catalog.catalogSavedURL(id,scope.profile,catSaved),hasToken:!!catSaved?.token}:null});if(!input)return null;await recheckDatabaseContext(scope);const row=mod.resolveDatabaseInput(input,old);if(isProperty||isCatalog)await assertSeparateServiceDatabase(scope,id,row);let next=null,catNext=null;if(isCatalog){if(!catalog.catalogCompatible(id,row))throw Error('Ugyldig databaseprofil.');const url=catalog.catalogEndpoint(id,input.url),sameUrl=url===catalog.catalogSavedURL(id,scope.profile,catSaved);const token=String(input.token||'').trim()||(sameUrl?catSaved?.token:null)||catalog.newCatalogToken();if(!/^[a-f0-9]{64}$/.test(token))throw Error('API-token må være 64 små heksadesimale tegn.');catNext={token,url,databaseKey:catalog.catalogDatabaseKey(row),verified:sameUrl&&catSaved?.token===token&&mod.sameDatabase(row,old)&&row.password===old?.password&&catalog.catalogVerified(id,scope.profile,old,catSaved)};}if(isProperty){await psRequire('feeds.configure','properties.read');const client=await import('./core/property-service-client.mjs'),bootstrap=await import('./core/property-service-installation.mjs');const url=client.endpoint(input.url),same=saved?.url===url,token=String(input.token||'').trim()||(same?saved.token:bootstrap.newInstallToken());if(!/^[a-f0-9]{64}$/i.test(token))throw Error('Ugyldig API-token.');next={url,token,projectId:same?saved.projectId:null};if(!same&&saved){const answer=await showConfirmation({type:'warning',title:'Endre API-forbindelse',message:'Bytte aktivt eiendomsregister for prosjektet?',detail:url+' – tidligere registerbinding erstattes kun etter verifikasjon.',buttons:['Avbryt','Kontroller og bytt'],defaultId:0,cancelId:0});if(answer.response!==1)return null;const info=await client.createPropertyService(next).verify();next.projectId=info.projectId;}else if(same&&saved.projectId&&token!==saved.token){await client.createPropertyService(next).verify();}await recheckDatabaseContext(scope);}if(id==='new'){await store.add(scope,row,input.name);return true;}await store.set(scope,id,row,input.name);if(catNext)await catVault.write(catNext);if(next){await apiStore.set(scope,next);psBinding=null;}return true;},
 'database-remove':async(profileId,id)=>{const scope=databaseContext(profileId);if(!id.startsWith('custom-'))throw Error('Kun egne profiler kan fjernes.');const a=await showConfirmation({type:'warning',title:'Fjern databaseprofil',message:'Fjern kun den lokale tilkoblingsprofilen?',detail:'Ingen databaser eller serverfiler slettes.',buttons:['Avbryt','Fjern'],defaultId:0,cancelId:0});if(a.response!==1)return false;await recheckDatabaseContext(scope);await (await dbStore()).remove(scope,id);return true;},
 'database-bind':async(profileId,id,target)=>{const scope=databaseContext(profileId),store=await dbStore(),registry=await import('./core/server-service-registry.mjs');registry.serviceFor(id);if(target)await assertSeparateServiceDatabase(scope,id,await store.get(scope,target)||{});if(target&&id==='properties'&&!registry.propertyInstallCompatible(await store.get(scope,target)))throw Error('Property Service krever gyldig databaseprofil.');if(target&&['furniture','rentals'].includes(id)&&!registry.catalogCompatible(id,await store.get(scope,target)))throw Error('Katalogtjenesten krever gyldig databaseprofil.');const a=await showConfirmation({type:'warning',title:'Tilknytt databaseprofil',message:'Endre lokal tjenestebinding?',detail:'Ingen serverkonfigurasjon eller databasedata endres. Endring av en eksisterende tjenestes database krever egen migrering.',buttons:['Avbryt','Lagre binding'],defaultId:0,cancelId:0});if(a.response!==1)return false;await recheckDatabaseContext(scope);await store.bind(scope,id,target);return true;},
 'database-test':async(profileId,id)=>{const scope=databaseContext(profileId),mod=await dbManager(),row=await (await dbStore()).get(scope,id);if(!row)throw Error('Lagre databaseforbindelsen først.');return serverManager.withPrivateProvision(profileId,async({session,profile})=>{await recheckDatabaseContext(scope);if(profile.fingerprint!==scope.profile.fingerprint)throw Error('Servertilkoblingen er endret.');return mod.inspectDatabase(session,row,{includeVersion:true});});},
 'database-check':async(profileId,id)=>{const scope=databaseContext(profileId);if(['furniture','rentals'].includes(id))return catalogDatabaseAction(scope,id,'check');if(id!=='properties')return {api:'Ikke tilgjengelig'};return databasePropertyStatus(scope);},
 'database-install':async(profileId,id)=>{const scope=databaseContext(profileId);if(['furniture','rentals'].includes(id))return catalogDatabaseAction(scope,id,'install');if(id!=='properties')throw Error('Ingen godkjent runtime for denne tjenesten.');await psRequire('feeds.configure','properties.read');const {posix}=require('node:path'),mod=await import('./core/property-service-installation.mjs'),db=await dbManager(),registry=await import('./core/server-service-registry.mjs'),client=await import('./core/property-service-client.mjs'),pub=await import('./core/property-service-publication.mjs'),store=await dbStore(),connectionStore=client.propertyConnectionStore(join(app.getPath('userData'),'property-service-connections'),propertyFeedCrypt);const saved=await connectionStore.get(scope),row=await store.get(scope,id);if(!row||!saved)throw Error('Konfigurer database og API i Server Manager først.');if(!registry.propertyInstallCompatible(row))throw Error('Ugyldig databaseprofil.');await assertSeparateServiceDatabase(scope,id,row);const account=await serverManager.resolveProvisionAccount(scope.profile.accountRoot,scope.profile.webRoot,profileId),web=posix.join(account,scope.profile.webRoot);await serverManager.withPrivateProvision(profileId,async({session})=>{await recheckDatabaseContext(scope);await db.inspectDatabase(session,row);});let chosen=null;const requestPropertyInstallation=async()=>{await recheckDatabaseContext(scope);const input=await propertyInstallDialog({mode:'initialize',name:'Eiendommer'});if(!input)return null;await recheckDatabaseContext(scope);return registry.propertyInstallRequest(row,{saved,initializeEmpty:input.initializeEmpty===true,projectId:scope.projectId,account,web});};const result=await serverManager.startPublication({kind:'property-service',nativeProperty:true,account,web,rows:[{dest:posix.join(web,pub.propertyGatewayPath),type:'file',bytes:pub.propertyGateway,policy:'replace'}]},profileId,{enforceTarget:true,projectId:scope.projectId,allowPropertyRecovery:true,requestPropertyInstallation,verifyExistingProperty:async()=>{await recheckDatabaseContext(scope);await client.createPropertyService(saved).verify();},onPropertyInstallApproved:async c=>{await recheckDatabaseContext(scope);chosen=c;},verifyPropertyService:async installation=>{await recheckDatabaseContext(scope);const c=installation?{url:installation.url,token:installation.token,projectId:installation.projectId}:saved;if(!c)throw Error('Eksisterende tjeneste krever en konfigurert API-forbindelse før reparasjon.');const info=await client.createPropertyService(c).verify();chosen={url:c.url,token:c.token,projectId:info.projectId};return {api:'Verifisert'};}});if(result.started&&chosen){await recheckDatabaseContext(scope);await connectionStore.set(scope,chosen);psBinding=null;}return result;},
 status:()=>({...serverManager.snapshot(),terminalAllowed:access.feature(accountProfile,'project.admin')&&access.serverManager(accountProfile),sharedConfigurationAllowed:sharedAllowed()}),save:input=>serverManager.saveProfile(input),remove:id=>serverManager.removeProfile(id),test:(id,credentials)=>serverManager.test(id,credentials),connect:(id,credentials)=>serverManager.connect(id,false,credentials),disconnect:()=>serverManager.disconnect(),list:(side,base)=>serverManager.list(side,base),operation:input=>serverManager.operation(input),transfer:input=>serverManager.startTransfer(input),cancel:()=>serverManager.cancel(),retry:()=>serverManager.retry(),chooseLocal:async()=>{const result=await dialog.showOpenDialog(mainWindow,nativeDialogOptions({title:'Velg lokal mappe',properties:['openDirectory']}));return result.canceled?null:result.filePaths[0];},chooseKey:async()=>{const result=await dialog.showOpenDialog(mainWindow,nativeDialogOptions({title:'Velg privat SSH-nøkkel',properties:['openFile']}));return result.canceled?null:result.filePaths[0];}};
 for(const [action,handler] of Object.entries(serverActions))ipcMain.handle('wset:server:'+action,async(event,...args)=>{authorize(event);await requireEditorLicense();authorize(event);args=projectArguments(args,loaded?.projectSession,{required:action!=='status'});const queuedProject=loaded,queuedSession=loaded?.projectSession,queuedTarget=serverManager.identity();if(action==='status'&&!access.serverManager(accountProfile)){if(!loaded||!access.websiteEditor(accountProfile))return {profiles:[],connected:false,busy:false,profileId:null,history:[],queue:[]};const s=serverManager.snapshot();return {profiles:s.profiles.filter(p=>p.id===s.profileId).map(({id,name,protocol,host,port,username,accountRoot,webRoot})=>({id,name,protocol,host,port,username,accountRoot,webRoot})),connected:s.connected,busy:s.busy,profileId:s.profileId,history:[],queue:[]};}authorizeRoute('wset:server:'+action,args,action!=='status');if(!access.isAdmin(accountProfile)){if(!loaded&&action!=='status')throw Error('Velg et tildelt prosjekt.');if(action==='chooseLocal')return loaded.root;const candidates=action==='list'&&args[0]==='local'?[args[1]]:action==='operation'&&args[0]?.side==='local'?[args[0].base]:action==='transfer'?[args[0]?.local]:[];for(const candidate of candidates){if(typeof candidate!=='string')throw Error('Ugyldig lokal mappe.');const real=await require('node:fs/promises').realpath(candidate),rel=require('node:path').relative(loaded.root,real);if(rel==='..'||rel.startsWith('..'+require('node:path').sep)||require('node:path').isAbsolute(rel))throw Error('Lokal filtilgang er begrenset til tildelt prosjekt.');}}const execute=()=>operations.run(action==='list'&&args[0]==='local'||['chooseLocal','chooseKey'].includes(action)?'read':['transfer','retry'].includes(action)||action==='operation'&&args[0]?.side==='local'?'write':'transport',async()=>{authorize(event);await requireEditorLicense();authorize(event);if(loaded!==queuedProject||loaded?.projectSession!==queuedSession)throw Error('Prosjektet er endret. Gjenta handlingen.');authorizeRoute('wset:server:'+action,args,true);if(['list','operation','transfer','retry','disconnect','scheduled-tasks','property-lifecycle','database-install','database-check','database-test'].includes(action)&&!(action==='list'&&args[0]==='local')&&JSON.stringify(serverManager.identity())!==JSON.stringify(queuedTarget))throw Error('Servertilkoblingen er endret. Gjenta handlingen.');if(!access.isAdmin(accountProfile)){const candidates=action==='list'&&args[0]==='local'?[args[1]]:action==='operation'&&args[0]?.side==='local'?[args[0].base]:action==='transfer'?[args[0]?.local]:[];for(const candidate of candidates){const real=await require('node:fs/promises').realpath(candidate),rel=require('node:path').relative(loaded.root,real);if(rel==='..'||rel.startsWith('..'+require('node:path').sep)||require('node:path').isAbsolute(rel))throw Error('Lokal filtilgang er begrenset til tildelt prosjekt.');}}inFlight++;try{return await handler(...args);}finally{if(['connect','disconnect','save','remove','transfer','retry'].includes(action)||action==='operation'&&args[0]?.side==='remote'){}inFlight--;}},{onWait:()=>lifecycle.report({state:'queued',detail:'I kø – venter på serverressurs'}),onStart:()=>lifecycle.report({detail:'Starter serveroperasjonen'})});return ['status','cancel'].includes(action)?handler(...args):lifecycle.run('wset:server:'+action,execute);});
 translationService=(await import('./core/translation-module-service.mjs')).createTranslationModuleService({workspacePaths:()=>({...workspace.state().paths,modules:moduleLibrary()})});
 const translation=translationService;
 // Translation runtime is loaded only after an authorized module assignment.
 handleAuthorized('wset:translation:warm',withAuthorization(()=>translation.warm(),{allowEmpty:true}));
 handleAuthorized('wset:translation:status',withAuthorization(()=>translation.status(),{allowEmpty:true}));
 handleAuthorized('wset:translation:configure',withAuthorization(model=>translation.configure(model),{allowEmpty:true}));
 handleAuthorized('wset:translation:install',withAuthorization(async()=>{
  const answer=await showConfirmation({type:'question',title:'Installer lokal oversettelsesmodell',message:'Last ned valgt TranslateGemma-modell via Ollama?',detail:'Nedlastingen kan kreve 3–17 GB. Modellen lagres av Ollama på denne PC-en, ikke i nettstedprosjektet. Gemma-vilkår: https://ai.google.dev/gemma/terms',buttons:['Avbryt','Last ned'],defaultId:0,cancelId:0});
  if(answer.response!==1)return null;return translation.install();
 },{allowEmpty:true}));
 ipcMain.handle('wset:translation:download-status',async event=>{authorize(event);await requireEditorLicense();authorizeRoute('wset:translation:download-status',[],true);return translation.downloadStatus();});
 ipcMain.handle('wset:translation:cancel-install',async event=>{authorize(event);await requireEditorLicense();authorizeRoute('wset:translation:cancel-install',[],true);return translation.cancelInstall();});
 handleAuthorized('wset:translation:download-ollama',withAuthorization(async()=>{await translation.settings();return shell.openExternal('https://ollama.com/download/windows');},{allowEmpty:true}));
 handleAuthorized('wset:translation:content',withAuthorization(async input=>({text:await translation.translateContent(input)})));
 handleAuthorized('wset:translation:translate',withAuthorization(input=>translation.translate(input),{allowEmpty:true}));
 handleAuthorized('wset:assistant:status',withAuthorization(async()=>{
  const module=loaded?.site.smartAssistant?.enabled===true?await resolveBuildAssistant(loaded):await resolveAssistant(loaded?.site);
  return module?{id:module.id,version:module.version,checksum:module.checksum,experience:(await import('./core/assistant-experience.mjs')).experienceSupported(module)}:null;
 },{allowEmpty:true}));
 handleAuthorized('wset:assistant:import',withAuthorization(async()=>{
  const chosen=await dialog.showOpenDialog(mainWindow,nativeDialogOptions({title:'Importer modul-ZIP',properties:['openFile'],filters:[{name:'WSET modul ZIP',extensions:['zip']}]}));
  if(chosen.canceled||!chosen.filePaths?.length)return null;
  const answer=await showConfirmation({type:'warning',title:'Godkjenn modulimport',message:'Importer bare moduler fra en kilde du stoler på.',detail:'Nettsidemoduler kan inneholde publiseringskode. Programmoduler valideres mot en godkjent lokal datakontrakt. WSET kjører ikke importerte installasjons- eller byggeskript. Den tidligere versjonen beholdes ved ugyldig ZIP.',buttons:['Avbryt','Importer modul'],defaultId:0,cancelId:0});
  if(answer.response!==1)return null;
  const {moduleReference}=await import('./core/module-library.mjs');const {importModule}=await import('./core/module-management.mjs');
  const expectedChecksum=await approveModulePublisher(chosen.filePaths[0],moduleLibrary());if(!expectedChecksum)return null;
  const module=await importModule({archive:chosen.filePaths[0],libraryRoot:moduleLibrary(),expectedChecksum});
  const ref=moduleReference(module);
  return ref;
 },{allowEmpty:true}));
 handleAuthorized('wset:modules:catalog',withAuthorization(async()=>{
  const lib=await import('./core/module-management.mjs');await require('node:fs/promises').mkdir(moduleLibrary(),{recursive:true});const result=await lib.moduleCatalogue({libraryRoot:moduleLibrary(),project:loaded||null,publicOrigin:loaded?await analyticsSuggestedOrigin(loaded):null});
  const grants=access.grant(accountProfile,loaded?.projectId)?.moduleAssignments||[];const manage=access.feature(accountProfile,'modules.manage');const visible=new Set(grants.filter(m=>m.rights.includes('read')||manage).map(m=>m.id));
  const settingsLibrary=lib.projectSettingsEntries({project:loaded,library:result.library,assigned:accountProfile.modules||[]}).map(m=>{const allowed=access.moduleCanConfigure(accountProfile,m.id)&&m.presentation.installed;return allowed?{...m,configurationAllowed:true,managementAllowed:manage}:{id:m.id,name:m.name,description:m.description,presentation:m.presentation,configurationAllowed:false};});
  return {...result,settingsLibrary,library:result.library.filter(m=>visible.has(m.id)).map(m=>(access.moduleCanConfigure(accountProfile,m.id)?{...m,configurationAllowed:true,managementAllowed:manage}:{id:m.id,name:m.name,description:m.description,icon:m.icon,versions:m.versions?.map(v=>({version:v.version,checksum:v.checksum})),presentation:{...m.presentation,settings:null},configurationAllowed:false,managementAllowed:manage})),items:[],archived:[],licenseManaged:true,provisioning:grants.filter(g=>visible.has(g.id)).map(g=>moduleProgressRows.get(g.id)||provisioning?.rows.find(m=>m.id===g.id)||{id:g.id,status:'pending'}).map(m=>({...m,name:result.library.find(x=>x.id===m.id)?.name||commercialModuleNames[m.id]||m.id,icon:result.library.find(x=>x.id===m.id)?.icon})),projectDelivery:projectRows.filter(r=>(accountProfile.projectPackages||[]).includes(r.id))};
 },{allowEmpty:true}));
 handleAuthorized('wset:modules:change-website',withAuthorization(async input=>exclusiveSwitch(async()=>{
  const lib=await import('./core/module-management.mjs'),ml=await import('./core/module-library.mjs');
  const desc=lib.moduleDescriptor(input?.id);
  if(desc.scope==='universal'){const answer=await showConfirmation({type:'warning',title:'Velg universell modulversjon',message:'Endre globalt versjonsvalg for '+desc.name+'?',detail:'Aktive nettsteder bruker valgt versjon ved neste generering. Signert WebAssembly kan kjøre i en begrenset runtime uten tilgang til OS eller nettverk. Signerte livssyklusregler kan validere og generere modulens egne datafiler.',buttons:['Avbryt','Bekreft'],defaultId:0,cancelId:0});if(answer.response!==1)return null;if(input.action==='select'){const found=await ml.resolveUniversalReference({libraryRoot:moduleLibrary(),ref:input.ref});if(!found)throw Error('Modulversjonen kunne ikke verifiseres.');if(found.manifest.website?.preview){const grants=await import('./core/universal-backend.mjs');let approved=false;try{await grants.assertBackendApproved(moduleLibrary(),input.ref,found.files,'preview');approved=true;}catch{}if(!approved){const permission=await showConfirmation({type:'warning',title:'Godkjenn modul i forhåndsvisning',message:'Tillat '+found.manifest.name+' '+found.version+' i WSETs nettsideforhåndsvisning?',detail:'Modulens nettleserkode kan lese og endre forhåndsvisningens DOM og sende meldinger til redigeringsbroen. Den kan se forhåndsvisningsinnhold, inkludert kladdesider, og nettleseren har enkelte eksisterende nettverksmuligheter. Bare godkjenn kontrollert kode fra en betrodd utgiver. PHP og Node-kode kjøres ikke lokalt. Godkjenningen gjelder kun denne signerte versjonen.'+(found.manifest.website.previewData?.length?'\nOffentlige datakilder (HTTPS GET, uten prosjektdata): '+found.manifest.website.previewData.map(x=>x.url).join('\n'):''),buttons:['Avbryt','Godkjenn denne versjonen'],defaultId:0,cancelId:0});if(permission.response!==1)return null;await grants.approveBackendVersion(moduleLibrary(),input.ref,found.files,'preview');}}if(found.manifest.server){const backend=await import('./core/universal-backend.mjs');let approved=false;try{await backend.assertBackendApproved(moduleLibrary(),input.ref,found.files);approved=true;}catch{}if(!approved){const permission=await showConfirmation({type:'warning',title:'Godkjenn modulens PHP-kode',message:'Tillat '+found.manifest.name+' '+found.version+' å publisere serverkode?',detail:'Modulen vil kunne kjøre PHP på webhotellet med nettstedets rettigheter. Koden er ikke isolert fra andre nettstedsfiler. Bare godkjenn gjennomgått kode fra en betrodd utgiver. Modulen er ansvarlig for egen autentisering og databeskyttelse. Dette godkjenner kun denne signerte versjonen.\nAPI: '+found.manifest.server.endpoints.map(e=>e.name+' ('+e.methods.join(', ')+')').join(', '),buttons:['Avbryt','Godkjenn denne PHP-versjonen'],defaultId:0,cancelId:0});if(permission.response!==1)return null;await backend.approveBackendVersion(moduleLibrary(),input.ref,found.files);}}}lastExport=null;lastExportInfo=null;return lib.changeUniversalModule({libraryRoot:moduleLibrary(),input});}
  if(desc.scope==='hybrid'){
   const answer=await showConfirmation({type:'warning',title:'Global hybridmodulversjon',message:input?.action==='clear'?'Fjern globalt versjonsvalg?':'Velg '+desc.name+' '+String(input?.ref?.version||'')+'?',detail:'Dette velger kun en installert modulpakke. Ingen kode kjøres, og ingen nettsteder aktiveres eller endres.',buttons:['Avbryt','Bekreft'],defaultId:0,cancelId:0});
   if(answer.response!==1)return null;
   if(input.action==='select'&&input.id==='website-security-production-protection'){
    const found=await ml.resolveHybridReference({libraryRoot:moduleLibrary(),ref:input.ref});if(!found)throw Error('Modulen kunne ikke verifiseres.');
    if(found.publisher){const backend=await import('./core/universal-backend.mjs');let approved=false;try{await backend.assertBackendApproved(moduleLibrary(),input.ref,found.files,'local-runtime');approved=true;}catch{}if(!approved){const permission=await showConfirmation({type:'warning',title:'Godkjenn lokal sikkerhetsruntime',message:'Tillat Website Security '+found.version+' å kjøre lokal kode?',detail:'Python-koden kjøres med dine lokale brukerrettigheter uten sandbox. Godkjenn bare gjennomgått kode fra betrodd utgiver. Godkjenningen gjelder denne eksakte pakken.',buttons:['Avbryt','Godkjenn denne versjonen'],defaultId:0,cancelId:0});if(permission.response!==1)return null;await backend.approveBackendVersion(moduleLibrary(),input.ref,found.files,'local-runtime');}}
   }
   if(input.action==='select'&&input.id==='website-analytics'){
    const found=await ml.resolveHybridReference({libraryRoot:moduleLibrary(),ref:input.ref});if(!found)throw Error('Modulen kunne ikke verifiseres.');
    if(found.publisher){const backend=await import('./core/universal-backend.mjs');let approved=false;try{await backend.assertBackendApproved(moduleLibrary(),input.ref,found.files);approved=true;}catch{}if(!approved){const permission=await showConfirmation({type:'warning',title:'Godkjenn Analytics PHP-kode',message:'Tillat '+found.version+' å publisere serverkode?',detail:'PHP kjøres med nettstedets rettigheter. Godkjenn bare gjennomgått kode fra en betrodd utgiver. Godkjenningen gjelder denne eksakte pakken.',buttons:['Avbryt','Godkjenn denne PHP-versjonen'],defaultId:0,cancelId:0});if(permission.response!==1)return null;await backend.approveBackendVersion(moduleLibrary(),input.ref,found.files);}}
   }
   lastExport=null;lastExportInfo=null;return lib.changeHybridModule({libraryRoot:moduleLibrary(),input});
  }
  const inventory=await workspace.projects(),projects=[];
  for(const item of inventory.items)projects.push(await storage.readDesignerProject(item.root));
  if(loaded)projects.push(loaded);
  const old=await ml.websiteSelection({libraryRoot:moduleLibrary()});
  const currentRef=input?.ref;
  
  const former=new Set();for(const p of projects){if(p.site.smartAssistant?.enabled===true){const previous=old===undefined?await ml.projectAssistantModule({libraryRoot:moduleLibrary(),site:p.site}):old;former.add(previous?.version||'ikke valgt');}}
  const answer=await showConfirmation({type:'warning',title:'Global Smart Assistant-versjon',message:input?.action==='clear'?'Fjern globalt versjonsvalg?':'Bruk Smart Assistant '+String(currentRef?.version||'')+' på alle nettsteder?',detail:'Dette gjelder alle eksisterende og fremtidige nettsteder i arbeidsområdet. Tidligere aktive versjoner: '+([...former].join(', ')||'ingen')+'. AV/PÅ og øvrig konfigurasjon beholdes. Publiserte nettsteder endres først ved ny generering og publisering.',buttons:['Avbryt','Bekreft'],defaultId:0,cancelId:0});
  if(answer.response!==1)return null;
  if(input.action==='select'){
   const found=await ml.resolveWebsiteReference({libraryRoot:moduleLibrary(),ref:currentRef});if(!found)throw Error('Modulversjonen kunne ikke verifiseres.');
   if(found.publisher){const backend=await import('./core/universal-backend.mjs');let approved=false;try{await backend.assertBackendApproved(moduleLibrary(),currentRef,found.files);approved=true;}catch{}if(!approved){const permission=await showConfirmation({type:'warning',title:'Godkjenn Smart Assistant PHP-kode',message:'Tillat '+found.version+' å publisere serverkode?',detail:'PHP kjøres med nettstedets rettigheter. Godkjenn bare gjennomgått kode fra en betrodd utgiver. Godkjenningen gjelder denne eksakte pakken.',buttons:['Avbryt','Godkjenn denne PHP-versjonen'],defaultId:0,cancelId:0});if(permission.response!==1)return null;await backend.approveBackendVersion(moduleLibrary(),currentRef,found.files);}}
  }
  const result=await lib.changeWebsiteModule({libraryRoot:moduleLibrary(),input,projects,inventoryIssues:inventory.issues});
  lastExport=null;lastExportInfo=null;return result;
 }),{allowEmpty:true}));
 handleAuthorized('wset:modules:panel',withAuthorization(async input=>(await import('./core/universal-ui-service.mjs')).modulePanelData({libraryRoot:moduleLibrary(),project:loaded,input,store:await universalReports(),vault:await moduleVault()})));
 handleAuthorized('wset:modules:panel-action',withAuthorization(async input=>(await import('./core/universal-ui-service.mjs')).runModulePanelAction({libraryRoot:moduleLibrary(),project:loaded,input,store:await universalReports(),vault:await moduleVault(),confirm:confirmModuleHttp})));
 handleAuthorized('wset:modules:credential',withAuthorization(async input=>(await import('./core/universal-ui-service.mjs')).setModuleCredential({libraryRoot:moduleLibrary(),project:loaded,input,store:await universalReports(),vault:await moduleVault(),confirm:confirmModuleHttp})));
 handleAuthorized('wset:modules:deployment',withAuthorization(async input=>{
  const send=moduleProgress(input),id=input?.progressId,controller=new AbortController(),entry={controller,cancellable:true};
  const tracked=typeof id==='string'&&/^[a-f0-9]{36}$/.test(id);if(tracked&&modulePreflights.has(id))throw Error('Moduloperasjonen pågår allerede.');if(tracked)modulePreflights.set(id,entry);
  const progress=data=>{if(data.stage==='approval')entry.cancellable=false;send({...data,canCancel:tracked&&entry.cancellable&&!controller.signal.aborted});};
  try{progress({stage:'prepare'});const project=loaded,svc=await import('./core/module-deployment.mjs');controller.signal.throwIfAborted();
  if(!['verify','deploy'].includes(input?.operation))throw Error('Ugyldig modulhandling.');
  const context=await svc.deploymentContext({libraryRoot:moduleLibrary(),project,input});controller.signal.throwIfAborted();
  const server=serverManager.snapshot();if(!server.connected||!server.profileId)throw Error('Koble til riktig nettsted under Server / FTP først.');
  if(input.expectedProfileId!==undefined&&input.expectedProfileId!==server.profileId)throw Error('Aktiv serverprofil er endret. Kontroller installasjonsmålet på nytt.');
  progress({stage:'target'});return await serverManager.withModuleDeployment(server.profileId,async target=>{
   controller.signal.throwIfAborted();if(loaded!==project)throw Error('Prosjektet er endret.');
   return svc.executeModuleDeployment({...target,owner:project.projectId,context,operation:input.operation,progress,signal:controller.signal,recoveryOptions:{root:project.root,resolveTemplateRuntime:ref=>folderTemplates.runtimeProfile(ref),assertPolicyApproved:async descriptor=>(await import('./core/security-publication.mjs')).assertApprovedSecurityPolicy(moduleLibrary(),descriptor)},confirm:async summary=>{
    const answer=await showConfirmation({type:'warning',title:'Separat moduloppdatering',message:context.selected.id+' '+summary.oldVersions.join(' / ')+' → '+summary.version,detail:target.profile.username+'@'+target.profile.host+':'+target.profile.port+'\n'+target.account+'\n'+target.web+'\n'+summary.count+' modulfiler ('+summary.publicCount+' offentlige, '+summary.added+' nye, '+summary.removed+' fjernes).'+(summary.recoveryRequired?'\nEksisterende nettsted er kontrollert mot prosjektets backup '+summary.backupName+' ('+summary.ownershipFileCount+' filer). Det private eierskapsmanifestet registreres i samme transaksjon.':'')+(summary.configurationChanged?'\nGjeldende Smart Assistant-innstillinger overføres.':' Konfigurasjon endres ikke.')+(summary.publisherTransition?'\nOBS: Utgiver endres fra '+summary.publisherTransition.from+' til '+summary.publisherTransition.to+'. Begge eksakte PHP-pakker må være godkjent. Godkjenn bare forventet utgiverbytte.':'')+' Driftsdata endres ikke. Kodebytte kan gi kort avbrudd. Bruk vedlikeholdsvindu. Ingen databasemigrering kjøres av WSET.',buttons:['Avbryt','Installer / reparer'],defaultId:0,cancelId:0});return answer.response===1&&loaded===project;
   }});
  });
  }catch(error){if(controller.signal.aborted&&entry.cancellable)return {cancelled:true};throw error;}finally{if(tracked)modulePreflights.delete(id);}
 }));
 handleAuthorized('wset:modules:private-provision',withAuthorization(async input=>{
  const progress=moduleProgress(input);progress({stage:'prepare'});const project=loaded,svc=await import('./core/private-provision-service.mjs');
  const context=await svc.privateProvisionContext({libraryRoot:moduleLibrary(),project,input});
  const origin=await analyticsSuggestedOrigin(project),server=serverManager.snapshot();
  if(input.operation==='targets')return {origin,profileId:server.profileId,profiles:server.profiles.filter(p=>p.protocol==='sftp').map(({id,name,host,accountRoot,webRoot})=>({id,name,host,accountRoot,webRoot})),webRoot:server.profiles.find(p=>p.id===server.profileId)?.webRoot||'www'};
  const vault=(await import('./core/universal-secret-store.mjs')).moduleSecretStore(join(app.getPath('userData'),'private-provision-secrets'),{encrypt:value=>{if(!secureAvailable())throw Error('Sikker nøkkellagring er ikke tilgjengelig.');return safeStorage.encryptString(value).toString('base64');},decrypt:value=>{if(!secureAvailable())throw Error('Sikker nøkkellagring er ikke tilgjengelig.');return safeStorage.decryptString(Buffer.from(value,'base64'));}},{validate:(await import('./core/private-provision-contract.mjs')).validPrivateSecret});
  progress({stage:'target'});return serverManager.withPrivateProvision(input.profileId,async({session,profile,account,webRoot,journalDir})=>{
   if(input.accountRoot!==(profile.accountRoot||'/')||input.webRoot!==(profile.webRoot||'www'))throw Error('Serverprofilens mapper er endret. Hent serverprofil på nytt.');
   const target=svc.provisioningTarget(profile,account,webRoot,origin,{verifiedRoot:true});let plan;
   if(input.operation==='run'){
    const {exportMatches}=await import('./core/project-integrity.mjs');const assistant=await resolveBuildAssistant(project);
    if(!await publicationModulesCurrent(project,lastExportInfo)||!await exportMatches(lastExportInfo,project,assistant?.root||null)||lastExportInfo.webRoot!==target.webRoot||!lastExportInfo.universalRefs?.some(r=>r.id===context.ref.id&&r.checksum===context.ref.checksum&&r.version===context.ref.version))throw Error('Generer og publiser gjeldende nettsted før privat serveroppsett.');
    plan=await (await import('./core/server-publication.mjs')).websitePlan({...lastExportInfo,propertyRuntime:lastExportInfo.templateRuntime?await (await import('./core/template-property-runtime.mjs')).resolveBackupPropertyRuntime(lastExportInfo,ref=>folderTemplates.runtimeProfile(ref)):null,accountRoot:target.account});
    const recovery=await (await import('./core/ownership-recovery.mjs')).ensurePublicationOwnership({session,profile,account,web:plan.web,owner:project.projectId,root:project.root,journalDir,progress,resolveTemplateRuntime:ref=>folderTemplates.runtimeProfile(ref),assertPolicyApproved:async descriptor=>(await import('./core/security-publication.mjs')).assertApprovedSecurityPolicy(moduleLibrary(),descriptor),confirm:async r=>{const a=await showConfirmation({type:'warning',title:'Registrer eksisterende nettsted',message:'Gjenopprett privat eierskapsmanifest?',detail:profile.username+'@'+profile.host+'\n'+plan.web+'\n'+r.backupName+' · '+r.fileCount+' verifiserte filer. Ingen nettsidefiler eller driftsdata endres.',buttons:['Avbryt','Registrer'],defaultId:0,cancelId:0});return a.response===1&&loaded===project;}});if(recovery.cancelled)throw Error('Registrering avbrutt. Ingen filer endret.');
   }
   progress({stage:'private-action'});return svc.executePrivateProvision({context,project,target,session,plan,input,vault,confirm:async(label,t)=>{const a=await showConfirmation({type:'question',title:'Privat moduloppsett',message:label+' – '+context.selected.manifest.name,detail:t.origin+'\n'+t.username+'@'+t.host+':'+t.port+'\n'+t.account+'/'+t.webRoot+'\n'+t.fingerprint+'\nGodkjent modul-PHP kan bruke nøkkelen på denne serveren. Test/aktivering kan belastes av leverandøren.',buttons:['Avbryt','Fortsett'],defaultId:0,cancelId:0});return a.response===1&&loaded===project;}});
  });
 }));
 handleAuthorized('wset:modules:configure-universal',withAuthorization(async input=>{if(typeof input.enabled!=='boolean')throw Error('Ugyldig modulinnstilling.');const project=loaded,before=project.site;if(input.projectId!==project.projectId)throw Error('Prosjektet er endret.');const selected=await (await import('./core/module-library.mjs')).selectedProgramModule({libraryRoot:moduleLibrary(),id:input.id});if(selected?.manifest.settings.some(s=>s.projectBinding))input={...input,settings:(await import('./core/universal-module-contract.mjs')).bindProjectSettings(selected.manifest,input.settings,await analyticsSuggestedOrigin(project))};const next=await (await import('./core/module-management.mjs')).configureUniversalModule({libraryRoot:moduleLibrary(),site:before,input});if(loaded!==project||project.site!==before)throw Error('Prosjektet er endret.');await saveModuleChoice(project,input.id,input.enabled);history.record(before,next);project.site=next;lastExport=null;lastExportInfo=null;return state();}));
 handleAuthorized('wset:modules:change-program',withAuthorization(async input=>translation.changeSelection(async()=>{
  if(input?.id==='translation-engine'&&input.action==='select'){
   const {resolveProgramReference}=await import('./core/module-library.mjs');const selected=await resolveProgramReference({libraryRoot:moduleLibrary(),ref:input.ref});if(!selected)throw Error('Programmodulen kunne ikke verifiseres.');
   if(selected.publisher){const trust=await import('./core/translation-runtime-trust.mjs');let approved=false;try{await trust.approvedRuntimeSnapshot(moduleLibrary(),selected);approved=true;}catch{}if(!approved){const answer=await showConfirmation({type:'warning',title:'Godkjenn lokal oversettelsesruntime',message:'Tillat Translation Engine '+selected.version+' å kjøre lokal kode?',detail:'Denne signerte JavaScript-koden kjører med dine lokale brukerrettigheter, uten sandbox. Godkjenn bare gjennomgått kode fra en betrodd utgiver. Godkjenningen gjelder kun denne eksakte versjonen og filinnholdet.\nUtgiver: '+selected.publisher,buttons:['Avbryt','Godkjenn denne versjonen'],defaultId:0,cancelId:0});if(answer.response!==1)return null;await trust.approveSignedTranslationRuntime(moduleLibrary(),selected);}}
  }
  return (await import('./core/module-management.mjs')).changeProgramModule({libraryRoot:moduleLibrary(),input});
 }),{allowEmpty:true}));
 handleAuthorized('wset:modules:archive-version',withAuthorization(async input=>exclusiveSwitch(async()=>{
  const lib=await import('./core/module-management.mjs');const projects=[];let issues=[];
  if(input?.retired===true&&lib.moduleDescriptor(input?.ref?.id).scope==='website'){
   const inventory=await workspace.projects();issues=inventory.issues;
   for(const item of inventory.items){const saved=await storage.readDesignerProject(item.root);projects.push({site:saved.site,root:item.root,name:item.name});}
   if(loaded)projects.push({site:loaded.site,root:loaded.root,name:loaded.site.brand?.displayName});
  }
  return lib.archiveModuleVersion({libraryRoot:moduleLibrary(),ref:input?.ref,retired:input?.retired,projects,inventoryIssues:issues});
 }),{allowEmpty:true}));
 handleAuthorized('wset:modules:delete-archived',withAuthorization(async input=>exclusiveSwitch(async()=>{
  const lib=await import('./core/module-management.mjs'),ref=input?.ref,desc=lib.moduleDescriptor(ref?.id);
  const answer=await showConfirmation({type:'warning',title:'Slett arkivert modulversjon',message:'Flytt '+desc.name+' '+String(ref?.version||'')+' til papirkurven?',detail:'Kun den installerte versjonen fjernes fra modulbiblioteket. Andre versjoner, originale ZIP-filer, Ollama-modeller og innstillinger beholdes. Prosjekt- og programreferanser kontrolleres før sletting.',buttons:['Avbryt','Slett versjon'],defaultId:0,cancelId:0,noLink:true});
  if(answer.response!==1)return null;
  const projects=[];let issues=[];
  if(desc.scope==='website'){
   const inventory=await workspace.projects();issues=inventory.issues;
   for(const item of inventory.items){const saved=await storage.readDesignerProject(item.root);projects.push({site:saved.site,root:item.root,name:item.name});}
   if(loaded){projects.push({site:loaded.site,root:loaded.root,name:loaded.site.brand?.displayName});for(const site of history.snapshots())projects.push({site,root:loaded.root,name:'Angre/Gjør om i aktivt prosjekt'});}
  }
  return lib.deleteArchivedModuleVersion({libraryRoot:moduleLibrary(),ref,projects,inventoryIssues:issues,trashItem:p=>shell.trashItem(p)});
 }),{allowEmpty:true}));
 handleAuthorized('wset:modules:approve-archive',withAuthorization(async checksum=>{
  const lib=await import('./core/module-library.mjs'),libraryRoot=moduleLibrary();
  const entry=(await lib.discoverModuleArchives({libraryRoot})).items.find(x=>x.checksum===checksum);
  if(!entry)throw Error('Modularkivet finnes ikke lenger. Synkroniser biblioteket.');
  const answer=await showConfirmation({type:'warning',title:'Godkjenn modulimport',message:'Importer '+(entry.metadata?.name||entry.id)+' '+entry.version+' til modulbiblioteket?',detail:'Importer bare fra en kilde du stoler på. Ingen nettsteder endres.',buttons:['Avbryt','Importer modul'],defaultId:0,cancelId:0});
  if(answer.response!==1)return null;
  const archive=join(libraryRoot,entry.source);if(!await approveModulePublisher(archive,libraryRoot,checksum))return null;return lib.moduleReference(await (await import('./core/module-management.mjs')).importModule({libraryRoot,id:entry.id,archive,expectedChecksum:checksum}));
 },{allowEmpty:true}));
 handleAuthorized('wset:project-workspace:status',withAuthorization(async()=>workspaceAccess.status()));
 handleAuthorized('wset:project-workspace:unlock',withAuthorization(async input=>{const project=loaded;if(project.contentOnly)throw Error('Dette er et selvstendig innholdsregister.');const access=await workspaceAccess.unlock(project.projectSession,input?.pin,input?.confirmation);try{await ensureWorkspaceRenderer(project);}catch(e){workspaceAccess.lock();throw e;}await workspaceEvents.log(project.projectId,{kind:'unlock',detail:'Redigeringsmodus åpnet'}).catch(()=>{});return {...state(),workspaceAccess:access};}));
 handleAuthorized('wset:project-workspace:lock',withAuthorization(async()=>{const access=workspaceAccess.lock();await workspaceEvents.log(loaded.projectId,{kind:'lock',detail:'Driftsmodus aktivert'}).catch(()=>{});return access;}));
 handleAuthorized('wset:project-workspace:touch',withAuthorization(async()=>workspaceAccess.touch()));
 handleAuthorized('wset:project-workspace:events',withAuthorization(async()=>workspaceEvents.get(loaded.projectId)));
 handleAuthorized('wset:project-workspace:read',withAuthorization(async id=>workspaceEvents.mark(loaded.projectId,id)));
 handleAuthorized('wset:project-workspace:delete-event',withAuthorization(async id=>workspaceEvents.remove(loaded.projectId,id)));
 handleAuthorized('wset:project-workspace:summary',withAuthorization(async input=>{
  let rows=null;try{const {client,current}=await nativeWorkspaceReader(loaded,['properties.read','imports.read']);rows=await Promise.all(['New','Existing'].map(category=>client.request('category-summary',{query:{category}})));await psRequire('properties.read','imports.read');if(!current())rows=null;}catch{rows=null;}const known=rows&&rows.every(r=>r.queue.counts_known),counts=known?{}:null;if(known)for(const r of rows)for(const [k,v] of Object.entries(r.queue.counts||{})){const name=({price_changed:'price',possible_duplicate:'duplicate',missing_unconfirmed:'missing'})[k]||k;counts[name]=(counts[name]||0)+Number(v);}return {access:workspaceAccess.status(),registerSource:rows?'server':'unavailable',registerAt:rows?new Date().toISOString():null,published:rows?rows.reduce((n,r)=>n+r.register.published,0):null,registerCount:rows?rows.reduce((n,r)=>n+r.register.total,0):null,queue:counts,queueState:known?'current':'unknown',queueError:known?null:'Property Service: køstatus ikke bekreftet.',serverConnected:!!rows,connections:[],followup:[],events:[],unread:0,propertyActivity:[]};
 }));
 handleAuthorized('cbpm:state',withAuthorization(async()=>state(),{allowEmpty:true}));
 handleAuthorized('cbpm:health',withAuthorization(async()=>healthState()));
 handleAuthorized('cbpm:projects:recent',withAuthorization(async()=>{const active=(await visibleProjects()).items.filter(p=>!p.archived),known=new Set(active.map(p=>p.root));return recentProjectModule.describeRecentProjects((await recentProjectModule.readRecentProjects(recentFile())).filter(p=>known.has(p)));},{allowEmpty:true}));
 handleAuthorized('cbpm:projects:open-recent',withAuthorization(async root=>{
  const known=(await visibleProjects()).items;
  if(typeof root!=='string'||!known.some(p=>p.root===root&&!p.archived))throw Error('Prosjektet finnes ikke i prosjektregisteret.');
  if(!await confirmDiscard())return null;return switchToProject(root);
 },{allowEmpty:true}));
 handleAuthorized('wset:workspace:status',withAuthorization(()=>workspace.state(),{allowEmpty:true}));
 handleAuthorized('wset:workspace:projects',withAuthorization(()=>visibleProjects(),{allowEmpty:true}));
 handleAuthorized('wset:dashboard:list',withAuthorization(async options=>{
  const {dashboardSummary}=await import('./core/project-dashboard.mjs');const {assignedProjectStatus}=await import('./core/licensed-project-delivery.mjs');const profile=accountProfile,client=accountClient;const result=await visibleProjects();
  let catalogue=null;try{catalogue=await folderTemplates.list();}catch(e){result.issues.push('Malbibliotek: '+e.message);}const {templateVersionStatus}=await import('./core/template-versions.mjs');
  const items=await Promise.all(result.items.map(async p=>{const item=await dashboardSummary(p,{includeIntegrity:options?.includeIntegrity!==false});return {...item,templateUpdate:item.archived||!catalogue?null:templateVersionStatus(item.template,catalogue)};}));if(client!==accountClient||policyIdentity(profile)!==policyIdentity(accountProfile)||JSON.stringify(profile.projectPackages||[])!==JSON.stringify(accountProfile?.projectPackages||[])||access.websiteEditor(profile)!==access.websiteEditor(accountProfile))throw Error('Økten er endret.');return {...result,items,delivery:assignedProjectStatus({allowed:profile.projectPackages||[],items,rows:projectRows}),activeRoot:access.projectManager(accountProfile)?loaded?.root||'':'',dirty:access.projectManager(accountProfile)&&!!loaded&&JSON.stringify(loaded.site)!==snapshot};
 },{allowEmpty:true}));
 handleAuthorized('wset:dashboard:covers',withAuthorization(async ids=>{
  if(!Array.isArray(ids)||ids.length>12||ids.some(id=>typeof id!=='string'||id.length>40))throw Error('Ugyldig bildeforespørsel.');
  const {dashboardCover}=await import('./core/project-dashboard.mjs');const {items}=await visibleProjects();
  return Object.fromEntries(await Promise.all(items.filter(p=>ids.includes(p.id)).map(async p=>[p.id,await dashboardCover(p)])));
 },{allowEmpty:true}));
 handleAuthorized('wset:dashboard:backup',withAuthorization(async (id,chooseLocation=false)=>{
  const item=(await workspace.projects()).items.find(p=>p.id===id&&!p.archived);if(!item)throw Error('Prosjektet finnes ikke.');
  if(loaded?.root===item.root&&JSON.stringify(loaded.site)!==snapshot)throw Error('Lagre prosjektet før du oppretter sikkerhetskopi.');
  let destinationDir;
  if(chooseLocation===true){const choice=await dialog.showOpenDialog(mainWindow,nativeDialogOptions({title:'Velg mappe for sikkerhetskopi',defaultPath:backupRoot(),properties:['openDirectory','createDirectory']}));if(choice.canceled||!choice.filePaths?.length)return null;destinationDir=choice.filePaths[0];}
  preferences.migrateTasks(item.root,item.id);
  const {createProjectBackup}=await import('./core/project-recovery.mjs');
  return createProjectBackup({root:item.root,projectId:item.id,backupRoot:backupRoot(),destinationDir,name:item.dashboard?.name||item.name});
 },{allowEmpty:true}));
 handleAuthorized('wset:dashboard:recover',withAuthorization(async()=>{
  const choice=await dialog.showOpenDialog(mainWindow,nativeDialogOptions({title:'Gjenopprett sikkerhetskopi',defaultPath:backupRoot(),properties:['openFile'],filters:[{name:'WSET-sikkerhetskopi',extensions:['zip']}]}));
  if(choice.canceled||!choice.filePaths?.length)return null;
  const confirm=await showConfirmation({type:'question',message:'Gjenopprett prosjekt eller opprett en kopi?',detail:'Bruk bare ZIP fra kilder du stoler på. Gjenoppretting bevarer prosjekt-ID hvis sikkerhetskopien inneholder den. Vanlig prosjekt-ZIP og kopi får ny ID. Ingen eksisterende prosjektmappe overskrives. Serverpassord må eventuelt legges inn på nytt.',buttons:['Avbryt','Gjenopprett eksisterende','Opprett kopi'],defaultId:0,cancelId:0});if(![1,2].includes(confirm.response))return null;
  await requireProjectCapacity();const {restoreProjectBackup}=await import('./core/project-recovery.mjs');const result=await restoreProjectBackup({archive:choice.filePaths[0],projectsDir:projectDirectory(),allowProjectArchive:true,preserveIdentity:confirm.response===1,existingIds:(await workspace.projects()).items.map(p=>p.id)});await workspace.register(result.root);return result;
 },{allowEmpty:true}));
 handleAuthorized('wset:dashboard:media-cleanup',withAuthorization(async id=>{
  const item=(await workspace.projects()).items.find(p=>p.id===id&&!p.archived);if(!item||loaded?.root===item.root)throw Error('Åpne et annet nettsted før du rydder i dette prosjektet.');
  const {mediaCleanupCandidates,quarantineMedia}=await import('./core/media-recovery.mjs');const args={root:item.root,backupRoot:backupRoot(),projectId:item.id,name:item.dashboard?.name||item.name};
  const files=await mediaCleanupCandidates(args);if(!files.length)return {count:0,bytes:0};
  const bytes=files.reduce((n,f)=>n+f.bytes,0),answer=await showConfirmation({type:'question',message:`Flytt ${files.length} ubrukte genererte bildefiler til karantene?`,detail:`${(bytes/1048576).toFixed(1)} MiB. Først opprettes en komplett redigerbar sikkerhetskopi. Originaler, videoer, malbilder og kjente referanser beholdes. Ingen permanent sletting.`,buttons:['Avbryt','Flytt til karantene'],defaultId:0,cancelId:0});if(answer.response!==1)return null;
  return quarantineMedia({...args,expected:files});
 },{allowEmpty:true}));
 handleAuthorized('wset:dashboard:repair-save',withAuthorization(async id=>{
  const item=(await workspace.projects()).items.find(p=>p.id===id&&!p.archived);if(!item||loaded?.root===item.root)throw Error('Lukk prosjektet før gjenoppretting.');
  const answer=await showConfirmation({type:'warning',message:'Kontroller og reparer avbrutt lagring?',detail:'Bruk bare etter en avbrutt lagring eller krasj. WSET kontrollerer låseprosessen. Eldre XML-journaler bevares for særskilt migrering; boligfiler overskrives ikke.',buttons:['Avbryt','Kontroller og reparer'],defaultId:0,cancelId:0});if(answer.response!==1)return null;
  return storage.recoverInterruptedProject(item.root);
 },{allowEmpty:true}));
 handleAuthorized('wset:dashboard:update',withAuthorization((id,input)=>workspace.updateDashboard(id,input),{allowEmpty:true}));
 handleAuthorized('wset:lifecycle:update',withAuthorization((id,input)=>workspace.updateLifecycle(id,input),{allowEmpty:true}));
 handleAuthorized('wset:lifecycle:validate',withAuthorization(id=>workspace.validateLifecycle(id),{allowEmpty:true}));
 handleAuthorized('wset:lifecycle:history',withAuthorization(id=>workspace.publicationHistory(id),{allowEmpty:true}));
 handleAuthorized('wset:dashboard:reveal',withAuthorization(async id=>{
  const item=(await workspace.projects()).items.find(p=>p.id===id);if(!item)throw Error('Prosjektet finnes ikke i prosjektregisteret.');
  const error=await shell.openPath(item.root);if(error)throw Error(error);return true;
 },{allowEmpty:true}));
 handleAuthorized('wset:workspace:check',withAuthorization(async()=>{const result=await unifiedCore.checkWorkspace(workspace.state().root),projects=await workspace.projects(),templates=await folderTemplates.list();return {...result,projects:projects.items.length,templates:templates.items.length,issues:[...projects.issues,...templates.issues]};},{allowEmpty:true}));
 handleAuthorized('wset:workspace:overview',withAuthorization(()=>unifiedCore.storageOverview(workspace.state().root),{allowEmpty:true}));
 handleAuthorized('wset:dashboard:archive',withAuthorization(async(id,restore=false)=>exclusiveSwitch(async()=>{
  const item=(await workspace.projects()).items.find(p=>p.id===id);if(!item)throw Error('Prosjektet finnes ikke.');if(loaded?.root===item.root)throw Error('Åpne et annet prosjekt eller start WSET på nytt før arkivering.');
  const a=await showConfirmation({type:'question',title:restore?'Gjenopprett prosjekt':'Arkiver prosjekt',message:(restore?'Flytt til Projects: ':'Flytt til Archive: ')+item.name,detail:'Prosjekt-ID, innhold og sikkerhetskopier beholdes. Ingen endring på webhotellet.',buttons:['Avbryt','Fortsett'],defaultId:0,cancelId:0});if(a.response!==1)return null;
  if(restore)await requireProjectCapacity();return workspace.archiveProject(id,restore);
 }),{allowEmpty:true}));
 handleAuthorized('wset:dashboard:delete',withAuthorization(async(id,expectedRoot)=>exclusiveSwitch(async()=>{
  if(switchPlan||serverManager.snapshot().connected||translationWarmRunning)throw Error('Avslutt maloperasjonen og koble fra serveren før sletting.');
  const item=(await workspace.projects()).items.find(p=>p.id===id);
  if(!item||item.root!==expectedRoot)throw Error('Prosjektet er endret. Oppdater oversikten.');
  const active=loaded?.root===item.root;
  if(active&&JSON.stringify(loaded.site)!==snapshot)throw Error('Lagre det åpne prosjektet før du sletter det.');
  if(active)await serverManager.setScope(null);
  let result;try{result=await workspace.deleteProject(id,expectedRoot,p=>shell.trashItem(p));}
  catch(e){if(active)await serverManager.setScope(loaded.root,loaded.projectId);throw e;}
  if(active){psBinding=null;loaded=null;snapshot=null;history.reset();lastExport=null;lastExportInfo=null;}
  return {...result,closedActive:active};
 }),{allowEmpty:true}));
 handleAuthorized('wset:workspace:choose',withAuthorization(async (key,mode='copy')=>exclusiveSwitch(async()=>{
  if(syncJob)throw Error('Vent til synkroniseringen er ferdig før arbeidsområdet endres.');if(key!=='root')throw Error('Alle undermapper følger hovedmappen.');if(switchPlan||serverManager.snapshot().connected)throw Error('Avslutt maloperasjonen og koble fra serveren først.');
  if(loaded&&JSON.stringify(loaded.site)!==snapshot)throw Error('Lagre prosjektet før arbeidsområdet endres.');
  const current=workspace.state();const chosen=await dialog.showOpenDialog(mainWindow,nativeDialogOptions({title:mode==='attach'?'Koble til eksisterende WSET-arbeidsområde':'Velg tom mappe for arbeidsområdet',defaultPath:current.root,properties:['openDirectory','createDirectory']}));
  if(chosen.canceled||!chosen.filePaths.length||resolve(chosen.filePaths[0])===current.root)return null;
  await checkWorkspaceRoot(chosen.filePaths[0]);

  const answer=await showConfirmation({type:'question',title:'Endre arbeidsområde',message:mode==='attach'?'Koble til det valgte arbeidsområdet?':'Kopier hele arbeidsområdet til valgt mappe?',detail:'Gamle filer beholdes. WSET startes på nytt etter vellykket kontroll. Ved bytte av PC kan serverpassord måtte registreres på nytt.',buttons:['Avbryt','Fortsett'],defaultId:0,cancelId:0});if(answer.response!==1)return null;
  clearInterval(libraryTimer);try{await gallerySessions.close();while(libraryScanning)await new Promise(r=>setTimeout(r,50));await unifiedCore.relocateWorkspace({dataRoot:app.getPath('userData'),root:current.root,destination:chosen.filePaths[0],mode});}catch(e){libraryTimer=setInterval(()=>{if(licensedEditor())void syncLibrary();},30000);libraryTimer.unref?.();throw e;}
  app.relaunch({args:process.argv.slice(1).filter(arg=>arg!==LOGIN_ARG)});setImmediate(()=>app.quit());return {restarting:true};
 }),{allowEmpty:true}));
 handleAuthorized('wset:workspace:reveal',withAuthorization(async key=>{const w=workspace.state();if(key!=='root'&&!Object.hasOwn(w.paths,key))throw Error('Ugyldig mappevalg.');const error=await shell.openPath(key==='root'?w.root:w.paths[key]);if(error)throw Error(error);return true;},{allowEmpty:true}));
 handleAuthorized('wset:templates:list',withAuthorization(async()=>{const catalogue=await folderTemplates.list();const {templateVersionStatus}=await import('./core/template-versions.mjs');return {...catalogue,delivery:templateRows,activeTemplate:loaded?.template||null,activeUpdate:templateVersionStatus(loaded?.template,catalogue)};},{allowEmpty:true}));
 handleAuthorized('wset:templates:compatibility',withAuthorization(async(key,digest)=>{
  const active=loaded,source={root:active.root,site:structuredClone(active.site),template:active.template,revision:active.revision,dirty:JSON.stringify(active.site)!==snapshot};
  const target=await folderTemplates.mappingTarget(key,digest);
  const {analyzeTemplateCompatibility}=await import('./core/template-compatibility.mjs');
  const report=await analyzeTemplateCompatibility({source,target});
  if(loaded!==active||JSON.stringify(loaded.site)!==JSON.stringify(source.site))throw Error('Prosjektet er endret under kartleggingen. Kjør kontrollen på nytt.');
  return report;
 }));
 async function exclusiveSwitch(fn){if(inFlight!==1||serverManager.snapshot().busy)throw Error('Fullfør pågående operasjoner og koble fra eiendomsserveren først.');switchBusy=true;try{return await fn();}finally{switchBusy=false;}}
 function moduleProgress(input){const id=input?.progressId;if(typeof id!=='string'||!/^[-a-f0-9]{36}$/.test(id))return ()=>{};return data=>templateProgress('module-deployment',{...data,progressId:id});}
 function templateProgress(operation,data){try{mainWindow?.webContents.send('wset:operation-progress',{operation,...data});}catch{/* A closed renderer must not interrupt a transaction. */}}
 // Resolve exactly the same approved modules used by publication, before starting a dry build.
 async function switchModulePayloads(plan){
  const project={site:plan.site,template:plan.targetTemplate};
  const assistant=await resolveBuildAssistant(project),analyticsPayload=await resolveAnalytics(project),securityPayload=await resolveSecurity(project),universalPayloads=await resolveUniversal(project);
  return {moduleRoot:assistant?.root||null,analyticsPayload,securityPayload,universalPayloads};
 }
 async function clearSwitch(){await gallerySessions.close();if(switchPlan){await switchCore.disposeTemplateSwitch(switchPlan,switchJournal);switchPlan=null;}}
 // Keep the original loopback URL available on a clean rollback. The listener
 // serves no project files while suspended, and drains already-started I/O.
 async function withTemplateActivation(run){
  const previous=preview;let suspended=false,committed=false;
  const beforeActivation=async()=>{suspended=true;await previous.suspend();};
  try{return await run(beforeActivation,()=>{committed=true;});}
  catch(e){
   if(committed||e.code==='WSET_TEMPLATE_RECOVERY_REQUIRED'||require('node:fs').existsSync(switchJournal)){templateActivationBlocked=true;throw e;}
   if(suspended)previous.resume();throw e;
  }
 }
 function savedSwitchSource(){if(JSON.stringify(loaded.site)!==snapshot)throw Error('Lagre prosjektet før malbytte eller tilbakeføring.');return {...loaded,site:structuredClone(loaded.site),dirty:false};}
 async function reloadSwitched(root){const next=await storage.readDesignerProject(root);await (await import('./core/publish-workspace.mjs')).preparePublishFolder(root);geocoder?.reset();await activateProjectPreview({...next,distribution:loaded.distribution,projectId:loaded.projectId,projectSession:randomUUID()},{preserveUnlocked:true});snapshot=next.sourceSnapshot??JSON.stringify(next.site);history.reset();lastExport=null;lastExportInfo=null;return state();}
 handleAuthorized('wset:templates:switch-prepare',withAuthorization((key,digest,intent='switch')=>exclusiveSwitch(async()=>{
  const source=savedSwitchSource();templateProgress('template-prepare',{stage:'inspect'});await clearSwitch();const target=await folderTemplates.mappingTarget(key,digest),staged=await folderTemplates.stagePreview(key,digest);
  try{switchPlan=await switchCore.prepareTemplateSwitch({source,target,staged,intent,backupRoot:backupRoot(),onProgress:x=>templateProgress('template-prepare',x)});switchPlan.key=key;await switchModulePayloads(switchPlan);templateProgress('template-prepare',{stage:'preview'});const preview=await gallerySessions.openCandidate({root:switchPlan.candidate,site:switchPlan.site,template:switchPlan.targetTemplate});return {id:require('node:path').basename(switchPlan.dir),preview,report:switchPlan.report,replaced:switchPlan.replaced,added:switchPlan.added,preserved:switchPlan.preserved,removed:switchPlan.removed};}catch(e){await clearSwitch();throw e;}finally{await staged.dispose();}
 })));
 handleAuthorized('wset:templates:switch-cancel',withAuthorization(clearSwitch,{allowEmpty:true}));
 handleAuthorized('wset:templates:switch-commit',withAuthorization(id=>exclusiveSwitch(async()=>{
  const source=savedSwitchSource(),p=switchPlan;if(!p||id!==require('node:path').basename(p.dir)||p.root!==source.root||p.revision!==source.revision)throw Error('Klargjør malbyttet på nytt.');
  let approvedCode=null,declined=false;const approvals=buildApprovals();
  const confirmSwitchBuild=async ({root,codeDigest,locked})=>{
   if(root!==await require('node:fs/promises').realpath(join(p.dir,'build'))||buildApprovals()!==approvals)throw Error('Prosjektet eller brukerøkten er endret.');
   const answer=await showConfirmation({type:'warning',title:p.kind==='update'?'Oppdater nettsidemal':'Bytt nettsidemal',message:'Godkjenn '+p.targetTemplate.templateVersion+' og bygg lokalt?',detail:'Gjennomgått design og filendringer aktiveres etter verifisert bygg. WSET kjører malens byggeskripter på PC-en (ikke isolert fra Windows). '+(locked?'Npm-låsfil finnes; installerte pakker er ikke sikkerhetsverifisert.':'Npm-låsfil mangler; bygget er ikke reproduserbart.')+' Bruk bare kode du stoler på. Originalfilene sikkerhetskopieres og verifiseres. Ingen opplasting til webhotellet.',buttons:['Avbryt','Godkjenn og oppdater'],defaultId:0,cancelId:0});
   if(answer.response!==1){declined=true;return false;}
   await requireEditorLicense();workspaceAccess.assert();if(loaded?.root!==p.root||buildApprovals()!==approvals)throw Error('Prosjektet eller brukerøkten er endret.');approvedCode=codeDigest;return true;
  };
  await gallerySessions.close();
  try{return await withTemplateActivation(async(beforeActivation,markCommitted)=>{let payloads;await switchCore.commitTemplateSwitch({plan:p,journal:switchJournal,approved:true,beforeActivation,onProgress:x=>templateProgress('template-commit',x),checkTarget:()=>folderTemplates.mappingTarget(p.key,p.targetDigest),preflight:async plan=>{payloads=await switchModulePayloads(plan);},verifyBuild:async plan=>{
   const propertyRuntime=await folderTemplates.runtimeProfile({id:plan.targetTemplate.id,version:plan.targetTemplate.templateVersion,digest:p.targetDigest});
   const generator=await import('./core/website-generator.mjs');
   const progress=x=>templateProgress('template-commit',{stage:'build',message:x.message});
   progress({message:'Installerer prosjektets avhengigheter …'});
   await generator.installProjectDependencies({root:plan.candidate,onProgress:progress});
   await generator.generateWebsite({root:plan.candidate,projectId:loaded.projectId,destination:join(plan.candidate,'exports'),expectedRevision:plan.revision,expectedTemplate:plan.targetTemplate,propertyRuntime,requireNativeProperty:true,...payloads,assistantLibraryRoot:moduleLibrary(),confirmBuild:confirmSwitchBuild,onProgress:progress});
  }});markCommitted();if(approvedCode&&accountClient&&approvedProjectBuilds.get(accountClient)===approvals)approvals.add(buildApprovalKey(p.root,approvedCode));switchPlan=null;templateProgress('template-commit',{stage:'preview'});try{return await reloadSwitched(p.root);}catch(e){throw Error('Malen er oppdatert og originalen er sikkerhetskopiert, men gjenåpning feilet. Start WSET på nytt: '+(e.message||e));}});}catch(e){await clearSwitch().catch(error=>console.warn('Template cleanup:',error.message));if(declined&&!templateActivationBlocked)return null;throw e;}
 })));
 handleAuthorized('wset:templates:backups',withAuthorization(()=>switchCore.listTemplateBackups(loaded.root,backupRoot())));
 handleAuthorized('wset:templates:rollback',withAuthorization(id=>exclusiveSwitch(async()=>{
  const source=savedSwitchSource();const b=(await switchCore.listTemplateBackups(source.root,backupRoot())).find(x=>x.id===id);if(!b)throw Error('Sikkerhetskopien finnes ikke.');
  const approved=await showConfirmation({type:'warning',title:'Tilbakefør nettsidemal',message:'Gjenopprett prosjektversjonen fra '+b.at+'?',detail:'Dette gjenoppretter tidligere nettsideinnhold og design. Dagens komplette prosjekt beholdes som en ny sikkerhetskopi. Lokal prosjektadministrasjon og serverprofiler beholdes. Ingen endring på webhotellet.',buttons:['Avbryt','Tilbakefør'],defaultId:0,cancelId:0});if(approved.response!==1)return null;
  await clearSwitch();return withTemplateActivation(async(beforeActivation,markCommitted)=>{await switchCore.rollbackTemplateSwitch({root:source.root,id,journal:switchJournal,expectedRevision:source.revision,approved:true,backupRoot:backupRoot(),beforeActivation});markCommitted();return reloadSwitched(source.root);});
 })));
 handleAuthorized('wset:templates:preview-open',withAuthorization(key=>gallerySessions.open(key),{allowEmpty:true}));
 ipcMain.handle('wset:templates:preview-close',async event=>{authorize(event);await requireEditorLicense();authorizeRoute('wset:templates:preview-close',[],false);return lifecycle.run('wset:templates:preview-close',()=>operations.run('write',()=>gallerySessions.close()));});
 handleAuthorized('wset:templates:previews',withAuthorization((key,digest)=>folderTemplates.previews(key,digest),{allowEmpty:true}));
 handleAuthorized('wset:templates:import',withAuthorization(async()=>{
  const chosen=await dialog.showOpenDialog(mainWindow,nativeDialogOptions({title:'Importer mal til biblioteket',properties:['openFile'],filters:[{name:'WSET mal-ZIP',extensions:['zip']}]}));
  if(chosen.canceled||!chosen.filePaths.length)return null;
  const approved=await showConfirmation({type:'warning',title:'Importer nettsidemal',message:'Importer bare maler fra kilder du stoler på.',detail:'Importen kjører ikke kildekode. Ved senere bygging av et prosjekt fra malen kan byggeskriptene kjøres.',buttons:['Avbryt','Importer mal'],defaultId:0,cancelId:0});
  if(approved.response!==1)return null;
  return folderTemplates.import(chosen.filePaths[0]);
 },{allowEmpty:true}));
 handleAuthorized('wset:templates:create',withAuthorization((key,input)=>exclusiveSwitch(async()=>{
  const options=(await import('./core/project-creation.mjs')).validateTemplateCreation(input);
  if(!await confirmDiscard())return null;
  await requireProjectCapacity();const imported=await folderTemplates.create(key,projectDirectory(),options);
  return switchToProject(imported.root);
 }),{allowEmpty:true}));
 handleAuthorized('wset:templates:reveal',withAuthorization(async key=>{shell.showItemInFolder(await folderTemplates.source(key));return true;},{allowEmpty:true}));
 handleAuthorized('wset:project:import-zip',withAuthorization(async signal=>{
  if(!await confirmDiscard())return null;
  const selected=await dialog.showOpenDialog(mainWindow,nativeDialogOptions({title:'Importer redigerbart WSET-prosjekt eller mal',properties:['openFile'],filters:[{name:'WSET prosjekt / mal ZIP',extensions:['zip']}]}));
  if(selected.canceled||!selected.filePaths.length)return null;
  const approved=await showConfirmation({type:'warning',title:'Importer prosjektkilde',message:'Importer bare prosjekt-ZIP fra kilder du stoler på.',detail:'Prosjektet inneholder nettstedskildekode og byggeskripter. Import leser og validerer filene, men senere bygging kan kjøre prosjektkode. Server-publiserings-ZIP er ikke et gyldig prosjekt.',buttons:['Avbryt','Importer prosjekt'],defaultId:0,cancelId:0});
  if(approved.response!==1)return null;
  const {importEditableProject}=await import('./core/project-archive.mjs');
  await requireProjectCapacity();signal?.throwIfAborted();
  try{const imported=await importEditableProject({archive:selected.filePaths[0],projectsDir:projectDirectory(),requireProject:true,signal,onProgress:p=>archiveProgress(p)});return switchToProject(imported.root);}catch(e){if(signal?.aborted)return null;throw e;}finally{archiveProgress({phase:'finished'});}
 },{allowEmpty:true}));
 let archiveProgressLast=0;function archiveProgress(p){const now=Date.now();if(p.phase!=='finished'&&now-archiveProgressLast<100)return;archiveProgressLast=p.phase==='finished'?0:now;try{mainWindow?.webContents.send('wset:operation-progress',{operation:'project-archive',...p});}catch{}}
 handleAuthorized('wset:project:export-zip',withAuthorization(async (kind,projectVersion,signal)=>{
  if(!['project','template'].includes(kind))throw Error('Velg prosjekt eller mal.');
  const label=loaded.site.brand?.displayName||require('node:path').basename(loaded.root);
  const safe=String(label).replace(/[^a-zA-Z0-9_-]+/g,'-').slice(0,55)||'Nettsted';
  const archive=await import('./core/project-archive.mjs');
  if(kind==='project')archive.validateProjectVersion(projectVersion);
  if(kind==='project'){const a=await archive.analyzeEditableProject({root:loaded.root,signal});const fmt=n=>n>=1024**3?(n/1024**3).toFixed(2)+' GiB':(n/1024**2).toFixed(1)+' MiB';const detail=['Prosjektversjon: '+projectVersion,'Prosjektmappe: '+fmt(a.folderBytes),'Innhold som eksporteres: '+fmt(a.includedBytes)+' · '+a.files+' filer','Utelatt: '+fmt(a.excludedBytes),'','Største mapper:',...a.groups.slice(0,6).map(g=>g.name+': '+fmt(g.bytes)),'','Størrelsen er før komprimering. Ulagrede endringer lagres ved eksport. Genererte mapper og kjente private filer utelates. Kontroller eventuelle hemmeligheter som er skrevet direkte i prosjektfiler.'].join('\n');const answer=await showConfirmation({type:'question',title:'Eksporter prosjekt',message:'Komplett redigerbart WSET-prosjekt (ZIP)',detail,buttons:['Avbryt','Velg lagringsplass'],defaultId:0,cancelId:0});if(answer.response!==1)return null;}
  signal?.throwIfAborted();
  const chosen=await dialog.showSaveDialog(mainWindow,nativeDialogOptions({title:kind==='template'?'Lagre redigerbar mal som ZIP':'Lagre komplett redigerbart prosjekt som ZIP',defaultPath:join(kind==='template'?workspace.state().paths.templates:await projectExport(),`${safe}-${kind==='template'?'MAL':'WSET-PROSJEKT'}.zip`),filters:[{name:'WSET redigerbart prosjekt',extensions:['zip']}]}));
  if(chosen.canceled||!chosen.filePath)return null;
  if(JSON.stringify(loaded.site)!==snapshot){
   await persistActiveProject();
  }
  if(kind==='project')preferences.migrateTasks(loaded.root,loaded.projectId);
  const project=loaded;const beforeCommit=async()=>{await requireEditorLicense();if(loaded!==project||!access.projectExporter(accountProfile)||!canOpenLoaded(accountProfile,project))throw Error('Tilgangen eller prosjektet er endret.');};
  const configuration=kind==='project'?{dashboard:(await workspace.projects()).items.find(p=>p.root===project.root)?.dashboard||{},profiles:access.serverManager(accountProfile)?serverManager.snapshot().profiles:[],analytics:access.moduleCanRead(accountProfile,'website-analytics')?await analyticsProjectStatus(project).then(x=>({...x,configured:x.configured||x.portableRecovery===true})).catch(()=>null):null}:undefined;
  try{return await archive.exportEditableProject({root:project.root,destination:chosen.filePath,kind,name:label,projectVersion,configuration,signal,onProgress:p=>archiveProgress(p),beforeCommit});}catch(e){if(signal?.aborted)return null;throw e;}finally{archiveProgress({phase:'finished'});}
 }));
 handleAuthorized('wset:project:download-original',withAuthorization(async()=>{
  const p=loaded,client=accountClient,id=p?.distribution?.id;if(!id||!client?.local)throw Error('Prosjektet har ingen tildelt serverpakke.');
  const rows=await client.runtime.projectCatalog(),row=rows.find(x=>x.project===id);if(!row)throw Error('Prosjektpakken er ikke tilgjengelig på lisensserveren.');
  const choice=await dialog.showSaveDialog(mainWindow,nativeDialogOptions({title:'Lagre original prosjekt-ZIP fra lisensserver',defaultPath:join(await projectExport(),`${id}-${row.version}.zip`),filters:[{name:'WSET prosjekt',extensions:['zip']}]}));if(choice.canceled||!choice.filePath)return null;
  const fs=require('node:fs/promises'),path=require('node:path'),target=path.join(await fs.realpath(path.dirname(choice.filePath)),path.basename(choice.filePath)),rel=path.relative(p.root,target);if(!rel||(!path.isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+path.sep)))throw Error('Velg en lagringsplass utenfor prosjektmappen.');
  const tmp=target+'.'+randomUUID()+'.tmp';try{await client.runtime.downloadProjectToFile(row,tmp);await requireEditorLicense();if(client!==accountClient||loaded!==p||!access.projectExporter(accountProfile)||!canOpenLoaded(accountProfile,p))throw Error('Tilgangen eller prosjektet er endret.');await fs.rename(tmp,target);}finally{await fs.rm(tmp,{force:true});}return {path:target,version:row.version};
 }));
 
 
 
 
 // Native service uses the common lifecycle and scheduler, with separate route authorization.
 ipcMain.handle('wset:property-service',async(event,...args)=>{
  authorize(event);const project=loaded,actor=accountProfile?.user?.id,session=project?.projectSession;
  const [input]=projectArguments(args,session,{required:true});
  const current=()=>!!project&&loaded===project&&session===loaded?.projectSession&&actor===accountProfile?.user?.id&&licensedEditor();
  const reauthorize=async()=>{authorize(event);await requireEditorLicense();authorize(event);if(switchBusy||updatePreparing)throw Error('Prosjektbytte eller oppdatering pågår.');await psRequire('properties.edit');};
  return runPropertyServiceOperation({operations,lifecycle,input,current,authorize:reauthorize,run:async()=>{
  const mod=await import('./core/property-service-client.mjs');
  const key={actor,projectId:project.projectId,root:project.root};
  const store=mod.propertyConnectionStore(join(app.getPath('userData'),'property-service-connections'),propertyFeedCrypt);
  const bind=async(config)=>{const before=psBinding,client=mod.createPropertyService(config),info=await client.verify();if(!current()||psConnectionChanging)throw Error('Prosjekt eller konto er endret.');if(psBinding!==before){if(psCurrent()?.url===config.url&&psBinding.info.projectId===config.projectId)return psBinding.info;throw Error('Tilkoblingen er endret.');}psBinding={project,session:project.projectSession,actor,client:mod.createPropertyService({...config,projectId:info.projectId}),info};return info;};
  if(input?.action==='state'){
   if(psConnectionChanging)return {connected:!!psCurrent(),configured:!!psCurrent(),url:psBinding?.client?.url||'',error:'Tilkobling lagres.'};
   let saved=null;try{saved=await store.get(key);if(!current())throw Error('Prosjekt eller konto er endret.');if(psCurrent())return {connected:true,configured:true,url:psBinding.client.url,...psBinding.info};if(!saved)return {connected:false,configured:false};const info=await bind(saved);if(!saved.projectId){try{if(!current())throw Error('Prosjekt eller konto er endret.');await store.set(key,{url:saved.url,token:saved.token,projectId:info.projectId});}catch(e){psBinding=null;throw e;}}return {connected:true,configured:true,url:saved.url,...info};}catch(e){return {connected:false,configured:!!saved,url:saved?.url||'',projectId:saved?.projectId||null,error:String(e.message).slice(0,400)};}
  }
  if(['category-export','partner-export'].includes(input?.action)){
   const client=psCurrent();if(!client||psConnectionChanging)throw Error('Koble til Property Service.');await psRequire('properties.read');const isPartner=input.action==='partner-export',cat=isPartner?null:mod.validCategory(input.category),slug=String(input.slug||'egne-boliger'),origin=isPartner?await analyticsSuggestedOrigin(project):null;if(isPartner&&(!origin||!/^[a-z][a-z0-9-]{0,39}$/.test(slug)))throw Error('Registrer gyldig HTTPS-domene og feednavn først.');const consent=await showConfirmation({type:'warning',title:isPartner?'Eksporter offentlig partnerfeed':'Eksporter privat registerarkiv',message:isPartner?'Kun tilgjengelige, synlige egne boliger med kopier av bilder.':'Privat kilde-XML og effektivt register, inkludert leverandørdata. Ikke en offentlig feed.',detail:'Ingen automatisk publisering. Del bare data du har rettigheter til.',buttons:['Avbryt','Eksporter'],defaultId:0,cancelId:0});if(consent.response!==1)return null;
   const dest=await dialog.showSaveDialog(mainWindow,nativeDialogOptions({title:'Lagre ZIP',defaultPath:join(await projectExport(),isPartner?'WSET-Kyero-'+slug+'.zip':'WSET-Private-'+cat+'.zip'),filters:[{name:'ZIP',extensions:['zip']}]}));if(dest.canceled||!dest.filePath)return null;const {realpath}=await import('node:fs/promises'),path=require('node:path'),out=join(await realpath(dirname(resolve(dest.filePath))),basename(dest.filePath)),base=await realpath(workspace.state().root),rel=path.relative(base,out);if(!rel.startsWith('..'+path.sep)&&!path.isAbsolute(rel)||!out.toLowerCase().endsWith('.zip'))throw Error('Velg en ZIP-fil utenfor WSET-arbeidsområdet.');if(!current()||psCurrent()!==client)throw Error('Prosjektet er endret.');const exp=await import('./core/native-property-export.mjs'),result=isPartner?await exp.buildNativePartnerFeed({client,origin,slug}):await exp.buildNativeCategoryArchive({client,category:cat});if(!current()||psCurrent()!==client)throw Error('Prosjektet er endret.');const {writeZip}=await import('./core/project-archive.mjs');await writeFile(out,writeZip(result.entries),{flag:'wx',mode:0o600});return {count:result.count,url:result.url,privateArchive:result.privateArchive};
  }
  // Private image bytes never carry the token into renderer URLs. The file picker is owned by main.
  if(['media-import','media-preview','project-media-import'].includes(input?.action)){
   const client=psCurrent();if(!client||psConnectionChanging)throw Error('Koble til Property Service.');const cat=mod.validCategory(input.category);const same=()=>current()&&psCurrent()===client&&!psConnectionChanging;
   if(input.action==='media-preview'){await psRequire('properties.read');const bytes=await client.readMedia(cat,mod.validUuid(input.id));if(!same())throw Error('Prosjektet er endret.');const sharp=(await import('sharp')).default;const preview=await sharp(bytes,{limitInputPixels:40000000,failOn:'error'}).rotate().resize({width:960,height:960,fit:'inside',withoutEnlargement:true}).webp({quality:75}).toBuffer();if(!same())throw Error('Prosjektet er endret.');return {url:'data:image/webp;base64,'+preview.toString('base64')};}
   await psRequire('properties.edit');const isProject=input.action==='project-media-import';let p,remaining;if(isProject){if(cat!=='New'||typeof input.developmentKey!=='string'||!input.developmentKey||input.developmentKey.length>191||typeof input.name!=='string'||!input.name||input.name.length>200||!(/^(0|[1-9][0-9]*)$/.test(String(input.revision))))throw Error('Ugyldig prosjekt eller revisjon.');await psRequire('properties.publish');access.assertPublication(accountProfile,cat);p={revision:input.revision};remaining=100;}else{if(cat!=='Existing'||!(/^[1-9][0-9]*$/.test(String(input.propertyId)))||!(/^[1-9][0-9]*$/.test(String(input.revision))))throw Error('Ugyldig bolig eller revisjon.');p=await client.request('property',{query:{category:cat,id:input.propertyId}});if(p.origin!=='own'||!['draft','available','reserved','sold'].includes(p.lifecycle)||String(p.revision)!==String(input.revision)||!same())throw Error('Bildene kan bare lastes opp til en egen, aktiv annonse eller et utkast med gjeldende revisjon.');if(p.lifecycle!=='draft'){await psRequire('properties.publish');access.assertPublication(accountProfile,cat);}remaining=200-(p.fields?.media||[]).length;}if(!same())throw Error('Prosjektet er endret.');if(remaining<1)throw Error('Medielisten er full.');const chosen=await dialog.showOpenDialog(mainWindow,nativeDialogOptions({title:isProject?'Importer prosjektbilder':'Importer boligbilder',properties:['openFile','multiSelections'],filters:[{name:'Bilder',extensions:['jpg','jpeg','png','webp','avif','tif','tiff']}]}));if(chosen.canceled||!chosen.filePaths.length)return {uploaded:0};if(chosen.filePaths.length>Math.min(100,remaining))throw Error('For mange valgte bilder.');if(!same())throw Error('Prosjektet er endret.');
   const sharp=(await import('sharp')).default,fs=require('node:fs/promises');let rev=String(p.revision),uploaded=0,error=null;psWrites++;inFlight++;
   try{for(const path of chosen.filePaths){if(!same())throw Error('Prosjektet er endret.');const st=await fs.stat(path);if(!st.isFile()||st.size>30*1024*1024)throw Error('Velg et bilde under 30 MB.');const img=sharp(path,{limitInputPixels:40000000,failOn:'error'});const meta=await img.metadata();if(!['jpeg','png','webp','heif','tiff','avif'].includes(meta.format)||!meta.width||!meta.height||meta.pages>1)throw Error('Ugyldig eller animert bilde.');const bytes=await img.rotate().resize({width:1920,height:1920,fit:'inside',withoutEnlargement:true}).webp({quality:85}).toBuffer();if(!same())throw Error('Prosjektet er endret.');const upload={operationId:randomUUID(),revision:rev,bytes};const r=isProject?await client.uploadProjectMedia(input.developmentKey,{...upload,name:input.name}):await client.uploadMedia(cat,String(input.propertyId),upload);rev=String(r.result.revision);uploaded++;}}catch(e){error=String(e.message||e).slice(0,400);}finally{psWrites--;inFlight--;}if(!same())throw Error('Prosjektet er endret; kontroller bildene på serveren.');return {uploaded,error};
  }
  if(input?.action!=='request')throw Error('Ugyldig handling.');if(psConnectionChanging)throw Error('Tilkobling endres.');const client=psCurrent();if(!client)throw Error('Kontroller Property Service i Server Manager.');
  const route=input.route,method=input.method||'GET',query=input.query||{},body=input.body||{};
  const rights=mod.routePermission(route,method,body);await psRequire(...rights);
  if(method==='POST'){
   if(['workspace-edit','workspace-own-save'].includes(route)&&Object.hasOwn(body.fields||{},'agent_ids')){
    const ids=body.fields.agent_ids,eligible=new Set((loaded.site.team||[]).filter(p=>p&&p.enabled!==false&&p.isVisible!==false&&p.published!==false&&typeof p.name==='string'&&p.name.trim()).map(p=>p.id));
    if(ids!==null&&(!Array.isArray(ids)||ids.length>100||new Set(ids).size!==ids.length||ids.some(id=>typeof id!=='string'||id.length>191||!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(id)||!eligible.has(id))))throw Error('Velg kun tilgjengelige medarbeidere fra nettstedets register.');
   }
   if(route==='workspace-delete'){const scope=body.filter?.scope;if(!['all','New','Existing'].includes(scope))throw Error('Ugyldig sletteomfang.');const cats=body.mode==='items'&&Array.isArray(body.items)&&body.items.length?[...new Set(body.items.map(i=>mod.validCategory(i.category)))]:scope==='all'?['New','Existing']:[scope];for(const cat of cats)access.assertPublication(accountProfile,cat);}
   if(route==='price-policy'){access.assertPublication(accountProfile,mod.validCategory(body.category));}
   if(route==='feed-save'){const {category:cat}=mod.fixedFeedProfile(body.settings);if(body.settings.mode&&body.settings.mode!=='manual')access.assertPublication(accountProfile,cat);mod.assertFixedFeedTarget(await client.request('feeds'),body);}
   if(route==='feed-refresh'){const policy=await client.request('price-policy',{query:{id:body.feed_id}});if(policy.effective||policy.policy_current&&(policy.specifications||policy.media)){await psRequire('properties.publish',...(policy.effective?['properties.price.edit']:[]),...(policy.policy_current&&policy.badge_enabled?['properties.badges.edit']:[]),...(policy.policy_current&&(policy.specifications||policy.media)?['properties.edit']:[]));access.assertPublication(accountProfile,mod.validCategory(policy.category));}}
   if(['publication-plan','publish','property-status','own-create','property-edit','workspace-edit','workspace-own-save','development-save','development-delete'].includes(route)){const cat=mod.validCategory(body.category);if(rights.includes('properties.publish')||route==='property-edit')access.assertPublication(accountProfile,cat);}
   if(['publication-plan','publication-run','publish'].includes(route)&&rights.includes('properties.publish'))await psRequire('properties.price.edit','properties.badges.edit');
   if(route==='publication-run'){const plan=await client.request('publication-plan',{query:{id:body.plan_id}});if(!current()||psCurrent()!==client)throw Error('Prosjekt eller tilkobling er endret.');access.assertPublication(accountProfile,mod.validCategory(plan.category));}
   if(route==='own-create'&&body.fields?.price!=null)await psRequire('properties.price.edit');
   if(route==='property-edit'&&body.release_fields?.length)await psRequire('properties.price.edit','properties.badges.edit');
  }
  if(!current()||psCurrent()!==client)throw Error('Prosjekt eller tilkobling er endret.');
  if(psConnectionChanging)throw Error('Tilkobling endres.');inFlight++;if(method==='POST')psWrites++;try{const data=await client.request(route,{method,query,body});if(!current()||psCurrent()!==client)throw Error('Prosjektet er endret; resultat må kontrolleres i serverregisteret.');if(route==='operations'){for(const cat of ['New','Existing'])if(data.result.counts[cat]>0)access.assertPublication(accountProfile,cat);}return data;}finally{inFlight--;if(method==='POST')psWrites--;}
  }});
 });
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 geocoder=(await import('./core/property-geocoding.mjs')).createGeocoder();
 handleAuthorized('wset:property:address-search',withAuthorization(async request=>geocoder.search(request)));
 handleAuthorized('wset:property:address-select',withAuthorization(async index=>geocoder.select(index)));
 handleAuthorized('wset:property:address-reverse',withAuthorization(async request=>geocoder.reverse(request)));
 
 // Explicit target selection for the standalone furniture register. No implicit template binding.
 let furnitureTargetPreview=null;
 const chooseFurnitureTarget=async project=>{
  if(!project.contentOnly)return {};
  const chosen=await dialog.showOpenDialog(mainWindow,nativeDialogOptions({title:'Velg målprosjekt for møbelpublisering (nettsidens prosjektmappe)',defaultPath:projectDirectory(),properties:['openDirectory']}));
  if(chosen.canceled||!chosen.filePaths.length)return null;
  if(loaded!==project)throw Error('Prosjektet er endret.');
  return {contentOnly:true,targetRoot:chosen.filePaths[0]};
 };
 handleAuthorized('wset:furniture:export-package',withAuthorization(async()=>{
  const project=loaded;const selected=await dialog.showSaveDialog(mainWindow,nativeDialogOptions({title:'Eksporter møbelpakker til privat Furniture-mappe',defaultPath:join(await projectExport(),'WSET-Mobelpakker.zip'),filters:[{name:'Møbeloverføring ZIP',extensions:['zip']}]}));
  if(selected.canceled||!selected.filePath)return null;
  exportRunning=true;try{
   if(JSON.stringify(project.site)!==snapshot)await persistActiveProject(project);
   const {furnitureExportEntries}=await import('./core/furniture-private-publication.mjs');
   const {writeZip}=await import('./core/project-archive.mjs');
   const {writeFile}=await import('node:fs/promises');
   const target=await chooseFurnitureTarget(project);if(!target)return null;
   const result=await furnitureExportEntries({root:project.root,site:project.site,...target});
   await writeFile(selected.filePath,writeZip(result.entries,{privateFiles:true}),{flag:'wx'});
   return {path:selected.filePath,count:result.count,projectState:state()};
  }finally{exportRunning=false;}
 }));
 
 
 
 
 
 
 
 
 
 
 
 handleAuthorized('cbpm:template:content',withAuthorization(async(input)=>{
  if(loaded.contentOnly)throw Error('Denne handlingen krever en åpen nettside.');
  const project=loaded,site=project.site;
  const {loadTemplateContent,listTemplateContent}=await import('./core/template-content.mjs');
  const source=await loadTemplateContent(folderTemplates,project.template);
  if(loaded!==project||project.site!==site)throw Error('Prosjektet er endret. Prøv på nytt.');
  return listTemplateContent(site,source,input||{});
 }));
 handleAuthorized('cbpm:change',withAuthorization(async (command,expectedSession)=>{
  if(/^property-/.test(command?.action||'')&&command.action!=='property-module:update')throw Error('Eiendomsendringer må gå via Property Service.');
  if(expectedSession!==undefined&&expectedSession!==loaded.projectSession)throw Error('Prosjektet er endret. Gjenta handlingen i riktig prosjekt.');
  if(loaded.contentOnly&&!/^(?:furniture:|media:)/.test(command?.action||''))throw Error('Denne handlingen krever en åpen nettside.');
  if(JSON.stringify(command).length>(['language:import','language:auto-translate','furniture:catalog:import','furniture:feed:sync'].includes(command.action)?800000:['furniture:package:save'].includes(command.action)?200000:40000))throw Error('For stor endring.');
  if(command.action==='template:content-insert'){
   const project=loaded,site=project.site;
   const {loadTemplateContent,insertTemplateContent}=await import('./core/template-content.mjs');
   const source=await loadTemplateContent(folderTemplates,project.template);
   if(loaded!==project||project.site!==site)throw Error('Prosjektet er endret. Prøv på nytt.');
   if(lockApplies())workspaceAccess.assert();
   const imported=await insertTemplateContent({root:project.root,site,source,kind:command.kind,pageId:command.pageId,id:command.id,digest:command.digest});
   if(loaded!==project||project.site!==site)throw Error('Prosjektet er endret. Prøv på nytt.');
   history.record(site,imported.site);project.site=imported.site;
   return {...state(),selection:imported.selection,templateContentRecord:imported.record,templateContentDraft:imported.draft};
  }
  if(command.action==='team:add-samples'){
   const {installDemoTeam}=await import('./core/demo-team.mjs');
   const project=loaded;const entry=(await folderTemplates.list()).items.find(e=>e.template.id===project.template.id&&e.template.templateVersion===project.template.templateVersion);
   if(!entry)throw Error('Legg prosjektets originale malversjon i Malbibliotek for å hente demoansatte.');
   const staged=await folderTemplates.stagePreview(entry.key,entry.digest);
   let installed;try{if(loaded!==project)throw Error('Prosjektet er endret.');installed=await installDemoTeam({root:project.root,templateRoot:staged.root,site:project.site});}finally{await staged.dispose();}
   if(loaded!==project)throw Error('Prosjektet er endret.');
   if(installed.added){history.record(loaded.site,installed.site);loaded.site=installed.site;}
   return {...state(),demoTeamAdded:installed.added};
  }
  if(command.action==='media:remove'&&!loaded.site.media?.items?.some(m=>m.id===command.id)){
   const project=loaded,site=loaded.site;await (await import('./core/media-catalog.mjs')).verifyLegacyRemoval(project.root,site,command.id,command.src);
   if(loaded!==project||loaded.site!==site)throw Error('Prosjektet er endret. Prøv på nytt.');
  }
  
  
  
  if(command.action==='assistant:update'&&command.field==='enabled'){
   if(typeof command.value!=='boolean')throw Error('Assistentvalg må være boolsk.');
   return applyProjectModule({id:'smart-assistant',projectId:loaded.projectId,root:loaded.root,action:command.value?'enable':'disable'});
  }
  // The active template, never the renderer UI, authorizes an icon selection.
  if(command.action==='collection:update'&&command.field==='icon'&&loaded.template.iconCatalog){
   (await import('./core/template-contract.mjs')).assertTemplateIconSelection(loaded.template,command);
  }
  if(command.action==='collection:update'&&command.collection==='services'&&['showOnHome','showOnServices'].includes(command.field)&&loaded.template.serviceVisibility?.version!==1)throw Error('Den aktive malen støtter ikke individuell tjenestesynlighet.');
  const result=ops.applyEditorCommand(loaded.site,command);
  
  history.record(loaded.site,result.site);
  loaded.site=result.site;
  return {...state(),selection:result.selection};
 }));
 handleAuthorized('cbpm:undo',withAuthorization(async()=>{const previous=history.undo(loaded.site);if(previous)loaded.site=previous;return state()}));
 handleAuthorized('cbpm:redo',withAuthorization(async()=>{const next=history.redo(loaded.site);if(next)loaded.site=next;return state()}));
 handleAuthorized('cbpm:language:entries',withAuthorization(async(locale)=>{
  const {workspaceLanguageData}=await import('./core/language-workspace.mjs');
  return workspaceLanguageData(loaded.site,locale);
 }));
 handleAuthorized('cbpm:language:choose-import',withAuthorization(async()=>{
  const file=await dialog.showOpenDialog(mainWindow,nativeDialogOptions({title:'Importer CBPM-språkfil (JSON)',properties:['openFile'],filters:[{name:'CBPM JSON-språkfil',extensions:['json']}]}));
  if(file.canceled||!file.filePaths.length)return null;
  const bytes=await readFile(file.filePaths[0]);if(bytes.length>1000000)throw Error('Språkfilen er for stor (maks 1 MB).');
  let pack;try{pack=JSON.parse(bytes.toString('utf8'));}catch{throw Error('Språkfilen inneholder ugyldig JSON.');}
  const {inspectLanguagePack}=await import('./engines/cbpm-astro-v1/lib/i18n-core.mjs');
  const inspection=inspectLanguagePack(loaded.site,pack);
  return {file:file.filePaths[0],pack,inspection};
 }));
 handleAuthorized('cbpm:language:export',withAuthorization(async(locale)=>{
  const {createLanguagePack}=await import('./engines/cbpm-astro-v1/lib/i18n-core.mjs');
  const pack=createLanguagePack(loaded.site,locale);
  const answer=await dialog.showSaveDialog(mainWindow,nativeDialogOptions({title:'Eksporter språkfil',defaultPath:join(await projectExport(),`CBPM-${locale}.json`),filters:[{name:'JSON-språkfil',extensions:['json']}]}));
  if(answer.canceled||!answer.filePath)return null;
  await writeFile(answer.filePath,JSON.stringify(pack,null,2)+'\n','utf8');return answer.filePath;
 }));
 handleAuthorized('cbpm:validate',withAuthorization(async()=>loaded.contentOnly?{ok:true,errors:[],warnings:[]}:validate(loaded.site,{root:loaded.root})));
 handleAuthorized('wset:media:organize',withAuthorization(async()=>{
  const project=loaded,site=project.site;
  const {reconcileEntityMedia}=await import('./core/entity-media-storage.mjs');
  const result=await reconcileEntityMedia(project.root,site,{includeProperties:false});
  if(loaded!==project||project.site!==site)throw Error('Prosjektet ble endret under organisering.');
  return result;
 }));
 handleAuthorized('cbpm:media:list',withAuthorization(async(options)=>{
  const {readMediaCatalog}=await import('./core/media-catalog.mjs');
  return readMediaCatalog(loaded.site,loaded.root,{logoOnly:options?.logoOnly===true});
 }));
 handleAuthorized('wset:media:video-thumbnail',withAuthorization(async(request)=>{
  const {videoThumbnailCache}=await import('./core/video-thumbnail-cache.mjs');
  const root=loaded.root,dataRoot=app.getPath('userData'),cached=await videoThumbnailCache({dataRoot,projectRoot:root,request});
  if(cached||request?.value!==undefined||request?.root!==root)return cached;
  try{const {nativeVideoThumbnail}=await import('./core/video-processing.mjs');const value=await nativeVideoThumbnail(root,request.src,request.revision);if(value){await videoThumbnailCache({dataRoot,projectRoot:root,request:{...request,value}});return value;}}catch{/* Chromium can still try decoding a frame. */}return null;
 }));
 handleAuthorized('wset:hero-video:import',withAuthorization(async({pageId,id,libraryOnly=false}={})=>{
  const project=loaded,old=project.site;if(libraryOnly!==true&&(!rendererHints(project.template).capabilities.includes('hero.video')||pageId!=='home'||!old.sitePages.find(p=>p.id===pageId)?.sections.some(s=>s.id===id&&s.type==='template'&&s.source==='home'&&s.slot==='hero')))throw Error('Velg hovedseksjonen i en nettsidemal med videostøtte.');
  const picked=await dialog.showOpenDialog(mainWindow,nativeDialogOptions({title:'Importer bakgrunnsvideo',properties:['openFile'],filters:[{name:'Video (MP4, WebM, MOV, M4V, AVI, MKV)',extensions:['mp4','webm','mov','m4v','avi','mkv']}]}));
  if(picked.canceled||!picked.filePaths.length)return null;if(loaded!==project||project.site!==old)throw Error('Prosjektet er endret.');
  const {importOptimizedVideo}=await import('./core/video-processing.mjs');const imported=await importOptimizedVideo(project.root,picked.filePaths[0],{onProgress:progress=>{if(mainWindow&&!mainWindow.isDestroyed())mainWindow.webContents.send('wset:video-import-progress',progress);}});const src=imported.src;
  const {videoThumbnailCache}=await import('./core/video-thumbnail-cache.mjs');await videoThumbnailCache({dataRoot:app.getPath('userData'),projectRoot:project.root,request:{root:project.root,src,revision:imported.revision,value:imported.thumbnail}});
  if(loaded!==project||project.site!==old)throw Error('Prosjektet er endret.');
  if(libraryOnly===true)return {...state(),videoSrc:src};
  let next=ops.applyEditorCommand(old,{action:'section:update',pageId,id,field:'dynamicVideo',value:src}).site;
  next=ops.applyEditorCommand(next,{action:'section:update',pageId,id,field:'nordicHeroMode',value:'video'}).site;history.record(old,next);project.site=next;return state();
 }));
 // Authenticated database integration. Local working copy and explicit, revision-checked server commits.
 handleAuthorized('wset:furniture:database',withAuthorization(async input=>{
  const editorAction=['editor-open','editor-save','editor-discard'].includes(input?.action);const registryAction=['register','distribute','unpublish'].includes(input?.action);if(editorAction){(await import('./core/furniture-editor.mjs')).validateEditorRequest(input);}else if(registryAction){const mutation=input.action!=='register';if(Object.keys(input).some(k=>!['action','ids','expectedRevision'].includes(k))||(!mutation&&Object.keys(input).length!==1)||(mutation&&(!Array.isArray(input.ids)||!input.ids.length||input.ids.length>500||new Set(input.ids).size!==input.ids.length||input.ids.some(id=>typeof id!=='string'||!/^[a-zA-Z0-9_.-]{1,128}$/.test(id))||!(/^[a-f0-9]{64}$/.test(input.expectedRevision||'')))))throw Error('Ugyldig registerhandling.');}else if(!input||!['status','pull','save','publish'].includes(input.action)||Object.keys(input).some(k=>!['action','ids'].includes(k))||(input.action!=='publish'&&Object.hasOwn(input,'ids')))throw Error('Ugyldig møbeldatabasehandling.');
  const project=loaded,before=project.site;if(project.contentOnly)throw Error('Åpne nettstedsprosjektet med installert Furniture Service.');
  const mod=await import('./core/furniture-database.mjs'),installation=await import('./core/catalog-service-installation.mjs'),life=await import('./core/server-lifecycle.mjs'),db=await dbManager();
  const allowed=()=>loaded===project&&project.site===before&&canOpenLoaded(accountProfile,project)&&access.serverManager(accountProfile)&&access.feature(accountProfile,'project.admin')&&access.feature(accountProfile,'furniture.edit')&&secureAvailable()&&serverManager.identity().scope===project.root;
  if(!allowed())throw Error('Møbelregisteret krever prosjektadministrator med møbel- og serverrettigheter.');
  // Server Manager intentionally disconnects SSH when leaving its workspace. Use the already verified HTTPS binding, not a live SSH session.
  const actor=accountProfile.user.id;const candidates=[];for(const profile of serverManager.snapshot().profiles){try{if(!profile.fingerprint)continue;if(profile.protocol!=='sftp')continue;}catch{continue;}const scope={actor,projectId:project.projectId,root:project.root,profile};const row=await (await dbStore()).get(scope,'furniture'),saved=await (await catalogVault(scope,'furniture')).read();if(installation.catalogVerified('furniture',profile,row,saved))candidates.push({scope,saved:{...saved,url:installation.catalogSavedURL('furniture',profile,saved)}});}
  const blank=async message=>{await requireEditorLicense();if(!allowed())throw Error('Tilgangen er endret.');const editor=await import('./core/furniture-editor.mjs');const v=await editor.openFurnitureEditor({remote:{revision:null,catalog:{version:1,suppliers:[],packages:[]}},id:null,expectedRevision:null});return {...v,offline:true,connectionError:message};};
  if(!candidates.length){const message='Installer eller kontroller Furniture Service under Server Manager → Databaser og tjenester først.';if(input.action==='editor-open'&&input.id===null)return blank(message);throw Error(message);}
  if(new Set(candidates.map(c=>JSON.stringify([c.saved.url,c.saved.token]))).size!==1)throw Error('Flere ulike verifiserte API-forbindelser. Avklar serverprofilene i Server Manager.');
  const {scope,saved}=candidates[0],key=JSON.stringify(db.databaseScope(scope,'furniture')),clientIdentity=accountClient,licenseId=accountProfile.license?.id;
  const check=async()=>{await requireEditorLicense();if(!allowed()||accountClient!==clientIdentity||accountProfile.user.id!==scope.actor||accountProfile.license?.id!==licenseId)throw Error('Prosjektet, innholdet eller tilgangen er endret.');const profile=serverManager.snapshot().profiles.find(p=>p.id===scope.profile.id);if(!profile||JSON.stringify(db.databaseScope({...scope,profile},'furniture'))!==key)throw Error('Serverprofilen er endret.');const row=await (await dbStore()).get(scope,'furniture'),v=await (await catalogVault(scope,'furniture')).read();if(!installation.catalogVerified('furniture',profile,row,v)||v.token!==saved.token||installation.catalogSavedURL('furniture',profile,v)!==saved.url)throw Error('Databasetilkoblingen er endret.');};
  const client=mod.furnitureDatabaseClient({projectId:scope.projectId,token:saved.token,url:saved.url});await check();let health;try{health=await client.verify();}catch(e){await check();if(input.action==='editor-open'&&input.id===null)return blank(e.message);throw e;}if(editorAction){const editor=await import('./core/furniture-editor.mjs');await check();let remote;try{remote=await client.snapshot();}catch(e){await check();if(input.action==='editor-open'&&input.id===null)return blank(e.message);throw e;}await check();if(input.action==='editor-open'){const result=await editor.openFurnitureEditor({remote,id:input.id,expectedRevision:input.id===null?remote.revision:input.expectedRevision,client,recheck:check});await check();return result;}if(input.action==='editor-discard'){editor.planFurnitureDiscard({remote,id:input.id,expectedRevision:input.expectedRevision});if(!await confirm('Slett upublisert utkast','Kun valgt upublisert møbelpakke slettes. Publiserte pakker og andre oppføringer beholdes.','Slett'))return null;await check();return editor.discardFurnitureEditor({remote,client,recheck:check,id:input.id,expectedRevision:input.expectedRevision});}return editor.saveFurnitureEditor({remote,client,recheck:check,record:input.record,expectedRevision:input.expectedRevision,images:input.images,isNew:input.isNew,newSupplier:input.newSupplier,site:before});}if(registryAction){await check();const register=await client.register();await check();if(input.action==='register')return {...register,origin:new URL(saved.url).origin};if(register.revision!==input.expectedRevision)throw Error('Registeret er endret. Oppdater før distribusjon.');const selected=input.ids.map(id=>register.items.find(row=>row.id===id));if(selected.some(row=>!row||(input.action==='distribute'?!row.pending||!row.eligible:!row.published)))throw Error('Valget kan ikke distribueres eller avpubliseres.');access.assertPublication(accountProfile,'Furniture');const label=input.action==='distribute'?'Distribuer':'Avpubliser';const confirmation=await showConfirmation({type:'warning',title:label,message:label+' '+input.ids.length+' valgte oppføringer?',detail:'Bare lagrede serverversjoner berøres. Lokale, ulagrede endringer distribueres ikke.',buttons:['Avbryt',label],defaultId:0,cancelId:0});if(confirmation.response!==1)return null;await check();access.assertPublication(accountProfile,'Furniture');const result=await client.distribute({action:input.action,ids:input.ids,expectedRevision:input.expectedRevision});await check();if((before.furnitureCatalog?.databaseRevision??null)===register.revision){const next=structuredClone(before);next.furnitureCatalog={...next.furnitureCatalog,databaseRevision:result.revision};history.record(before,next);project.site=next;}return result;}const remote=await client.snapshot();await check();
  const local=mod.databaseCatalog(before),localRevision=before.furnitureCatalog?.databaseRevision??null;
  const info={version:health.version,packages:remote.catalog.packages.length,suppliers:remote.catalog.suppliers.length,published:remote.publishedIds.length,revision:remote.revision,matched:localRevision===remote.revision};
  if(input.action==='status')return info;
  const confirm=async(title,detail,label)=>{const a=await showConfirmation({type:'warning',title,message:title+'?',detail,buttons:['Avbryt',label],defaultId:0,cancelId:0});return a.response===1;};
  if(input.action==='pull'){
   if(!await confirm('Hent møbelregister fra database',`CBPM / cbpms_furniture_dev\nServer: ${info.packages} pakker, ${info.suppliers} leverandører. Lokal katalog: ${local.packages.length} pakker, ${local.suppliers.length} leverandører.\nDen lokale møbelkatalogen erstattes. Eksporter lokale endringer først. Andre prosjektdata og eksisterende bilder endres ikke.`, 'Hent database'))return null;
   await check();await mod.restoreFurnitureAssets({root:project.root,snapshot:remote,client,recheck:check});await check();
   const next=structuredClone(before);next.furnitureCatalog={...remote.catalog,databaseRevision:remote.revision};
   history.record(before,next);project.site=next;lastExportInfo=null;return {...info,changed:true};
  }
  mod.validateDatabaseCatalog(local);const expectedRevision=mod.assertRevision(before.furnitureCatalog,remote),eligible=new Set(mod.eligibleFurniture(local));
  let publishIds=[];if(input.action==='publish'){if(!Array.isArray(input.ids)||!input.ids.length||input.ids.length>1000||new Set(input.ids).size!==input.ids.length||input.ids.some(id=>typeof id!=='string'||!eligible.has(id)))throw Error('Velg publiseringsklare pakker uten DEMO-status.');publishIds=input.ids;}
  const withdrawn=[];const localIds=new Set(local.packages.map(p=>p.id)),removed=remote.catalog.packages.filter(p=>!localIds.has(p.id));
  if(removed.some(p=>remote.publishedIds.includes(p.id)))throw Error('Avpubliser pakken i publisert register før sletting.');if(publishIds.length)access.assertPublication(accountProfile,'Furniture');
  if(!await confirm(input.action==='publish'?'Publiser valgte møbelpakker til database':'Lagre møbelregister til database',`CBPM / cbpms_furniture_dev\n${local.packages.length} pakker, ${local.suppliers.length} leverandører.\n${removed.length} pakker fjernes fra databasen; ${withdrawn.length} tidligere publiserte pakker trekkes tilbake. ${publishIds.length} pakker publiseres/oppdateres offentlig. Andre publiserte versjoner beholdes. DEMO publiseres aldri.\nDette endrer databaseinnhold, ikke eksisterende nettsidefiler.`,input.action==='publish'?'Publiser til database':'Lagre til database'))return null;
  await check();const assets=await mod.prepareFurnitureUpload({root:project.root,catalog:local,client,recheck:check});await check();if(publishIds.length||withdrawn.length)access.assertPublication(accountProfile,'Furniture');
  const result=await client.commit({catalog:local,assets,expectedRevision,publishIds});await check();
  const next=structuredClone(before);next.furnitureCatalog={...local,databaseRevision:result.revision};history.record(before,next);project.site=next;lastExportInfo=null;
  return {changed:true,version:health.version,packages:result.packages,suppliers:result.suppliers,published:result.publishedIds.length,revision:result.revision,matched:true};
 }));
 // Existing file-based rental catalogue, explicitly synchronized to its own database.
 handleAuthorized('wset:rental:database',withAuthorization(async input=>{
  const editorAction=['editor-open','editor-save','editor-discard'].includes(input?.action);const registryAction=['register','distribute','unpublish'].includes(input?.action);if(editorAction){(await import('./core/rental-editor.mjs')).validateEditorRequest(input);}else if(registryAction){const mutation=input.action!=='register';if(Object.keys(input).some(k=>!['action','ids','expectedRevision'].includes(k))||(!mutation&&Object.keys(input).length!==1)||(mutation&&(!Array.isArray(input.ids)||!input.ids.length||input.ids.length>500||new Set(input.ids).size!==input.ids.length||input.ids.some(id=>typeof id!=='string'||!/^[a-zA-Z0-9_.-]{1,128}$/.test(id))||!(/^[a-f0-9]{64}$/.test(input.expectedRevision||'')))))throw Error('Ugyldig registerhandling.');}else if(!input||!['status','import','pull','save','publish'].includes(input.action)||Object.keys(input).some(k=>k!=='action'))throw Error('Ugyldig utleiedatabasehandling.');
  const project=loaded,before=project.site,actor=accountProfile.user.id,clientIdentity=accountClient,licenseId=accountProfile.license?.id;
  const allowed=()=>loaded===project&&project.site===before&&!project.contentOnly&&canOpenLoaded(accountProfile,project)&&access.serverManager(accountProfile)&&access.feature(accountProfile,'project.admin')&&access.feature(accountProfile,'properties.edit')&&secureAvailable()&&serverManager.identity().scope===project.root&&before.sitePages?.some(p=>['rental-listings','rental-detail'].includes(p.id)&&p.enabled!==false);
  const check=async()=>{await requireEditorLicense();if(!allowed()||accountClient!==clientIdentity||accountProfile.user.id!==actor||accountProfile.license?.id!==licenseId)throw Error('Prosjektet, innholdet eller utleietilgangen er endret.');};
  if(!allowed())throw Error('Utleiekatalogen krever aktiv utleieside, prosjektadministrator, eiendoms- og serverrettigheter.');
  const mod=await import('./core/rental-database.mjs');await check();const local=registryAction||editorAction?null:await mod.readLocalRental(project.root,project.projectId),fingerprint=local?mod.localFingerprint(local):null;
  const checkLocal=async()=>{await check();if(mod.localFingerprint(await mod.readLocalRental(project.root,project.projectId))!==fingerprint)throw Error('Lokale utleiefiler er endret. Gjenta handlingen.');};
  const confirm=async(title,detail,label)=>{const a=await showConfirmation({type:'warning',title,message:title+'?',detail,buttons:['Avbryt',label],defaultId:0,cancelId:0});return a.response===1;};
  if(input.action==='import'){
   const selected=await dialog.showOpenDialog(mainWindow,nativeDialogOptions({title:'Importer utleiekatalog med bilder (ZIP)',properties:['openFile'],filters:[{name:'WSET Rental Archive',extensions:['zip']}]}));if(selected.canceled||!selected.filePaths.length)return null;
   const {readBoundedZipFile}=await import('./core/project-archive.mjs');const incoming=await mod.readRentalImport(await readBoundedZipFile(selected.filePaths[0],80*1024*1024)),merged=mod.mergeRentalImport(local,incoming);
   if(!await confirm('Importer utleiekatalog',`${incoming.catalog.rentals.length} boliger · ${incoming.images.size} bilder. Originale ID-er beholdes. Eksisterende boliger med avvik avvises. Ikke-DEMO importeres som utkast. Bare lokal arbeidskopi endres.`, 'Importer'))return null;
   await checkLocal();await mod.writeRentalWorkingCopy({root:project.root,data:merged,projectId:project.projectId,recheck:check});return {changed:true,rentals:merged.catalog.rentals.length,images:merged.images.size,imported:incoming.catalog.rentals.length};
  }
  const installation=await import('./core/catalog-service-installation.mjs'),life=await import('./core/server-lifecycle.mjs'),db=await dbManager(),candidates=[];
  for(const profile of serverManager.snapshot().profiles){try{if(!profile.fingerprint)continue;if(profile.protocol!=='sftp')continue;}catch{continue;}const scope={actor,projectId:project.projectId,root:project.root,profile};const row=await (await dbStore()).get(scope,'rentals'),saved=await (await catalogVault(scope,'rentals')).read();if(installation.catalogVerified('rentals',profile,row,saved))candidates.push({scope,saved:{...saved,url:installation.catalogSavedURL('rentals',profile,saved)}});}
  const blank=async message=>{await check();const editor=await import('./core/rental-editor.mjs');const v=await editor.openRentalEditor({remote:{revision:null,catalog:{rentals:[]}},id:null,expectedRevision:null});return {...v,offline:true,connectionError:message};};
  if(!candidates.length){const message='Installer eller kontroller Rental Service under Server Manager → Databaser og tjenester først.';if(input.action==='editor-open'&&input.id===null)return blank(message);throw Error(message);}if(new Set(candidates.map(c=>JSON.stringify([c.saved.url,c.saved.token]))).size!==1)throw Error('Flere ulike verifiserte API-forbindelser. Avklar serverprofilene.');
  const {scope,saved}=candidates[0],key=JSON.stringify(db.databaseScope(scope,'rentals'));
  const recheck=async()=>{await check();const profile=serverManager.snapshot().profiles.find(p=>p.id===scope.profile.id);if(!profile||JSON.stringify(db.databaseScope({...scope,profile},'rentals'))!==key)throw Error('Serverprofilen er endret.');const row=await (await dbStore()).get(scope,'rentals'),v=await (await catalogVault(scope,'rentals')).read();if(!installation.catalogVerified('rentals',profile,row,v)||v.token!==saved.token||installation.catalogSavedURL('rentals',profile,v)!==saved.url)throw Error('Databasetilkoblingen er endret.');};
  const client=mod.rentalDatabaseClient({projectId:scope.projectId,token:saved.token,url:saved.url});await recheck();let health;try{health=await client.verify();}catch(e){await recheck();if(input.action==='editor-open'&&input.id===null)return blank(e.message);throw e;}if(editorAction){const editor=await import('./core/rental-editor.mjs');await recheck();let remote;try{remote=await client.snapshot();}catch(e){await recheck();if(input.action==='editor-open'&&input.id===null)return blank(e.message);throw e;}await recheck();if(input.action==='editor-open'){const result=await editor.openRentalEditor({remote,id:input.id,expectedRevision:input.id===null?remote.revision:input.expectedRevision,client,recheck});await recheck();return result;}if(input.action==='editor-discard'){editor.planRentalDiscard({remote,id:input.id,expectedRevision:input.expectedRevision});if(!await confirm('Slett upublisert utkast','Kun valgt upublisert utleiebolig slettes. Publiserte boliger og andre oppføringer beholdes.','Slett'))return null;await recheck();return editor.discardRentalEditor({remote,client,recheck,id:input.id,expectedRevision:input.expectedRevision});}return editor.saveRentalEditor({remote,client,recheck,record:input.record,expectedRevision:input.expectedRevision,images:input.images,isNew:input.isNew});}if(registryAction){await recheck();const register=await client.register();await recheck();if(input.action==='register')return {...register,origin:new URL(saved.url).origin};if(register.revision!==input.expectedRevision)throw Error('Registeret er endret. Oppdater før distribusjon.');const selected=input.ids.map(id=>register.items.find(row=>row.id===id));if(selected.some(row=>!row||(input.action==='distribute'?!row.pending||!row.eligible:!row.published)))throw Error('Valget kan ikke distribueres eller avpubliseres.');access.assertPublication(accountProfile,'Rentals');const label=input.action==='distribute'?'Distribuer':'Avpubliser';const confirmation=await showConfirmation({type:'warning',title:label,message:label+' '+input.ids.length+' valgte oppføringer?',detail:'Bare lagrede serverversjoner berøres. Lokale, ulagrede endringer distribueres ikke.',buttons:['Avbryt',label],defaultId:0,cancelId:0});if(confirmation.response!==1)return null;await recheck();access.assertPublication(accountProfile,'Rentals');const result=await client.distribute({action:input.action,ids:input.ids,expectedRevision:input.expectedRevision});await recheck();try{const local=await mod.readLocalRental(project.root,project.projectId);if(local.revision===register.revision){await recheck();await mod.writeRentalRevision(project.root,project.projectId,result.revision);}}catch{/* Local legacy copy can be stale; next sync must check revision. */}return result;}const remote=await client.snapshot();await recheck();
  const info={version:health.version,rentals:remote.catalog.rentals.length,published:remote.publishedIds.length,revision:remote.revision,matched:local.revision===remote.revision};if(input.action==='status')return info;
  if(input.action==='pull'){
   if(!await confirm('Hent utleieregister fra database',`CBPM / cbpms_rentals_dev\nServer: ${info.rentals} boliger. Lokal katalog: ${local.catalog.rentals.length} boliger.\nLokalt rentals.json erstattes. Sikkerhetskopier lokale endringer først. Eksisterende bilder overskrives ikke.`, 'Hent database'))return null;
   await checkLocal();const data=await mod.downloadRentalSnapshot({snapshot:remote,client,recheck});await checkLocal();await mod.writeRentalWorkingCopy({root:project.root,data,projectId:project.projectId,recheck});return {...info,changed:true,matched:true};
  }
  // Never interpret a missing local manifest as a request to clear the database.
  await (await import('./core/rental-catalog.mjs')).readProjectRentalCatalogue(project.root);
  const expectedRevision=mod.assertRevision(local.revision,remote),eligible=mod.eligibleRentals(local.catalog),publishIds=input.action==='publish'?eligible:[];
  if(input.action==='publish'&&!publishIds.length)throw Error('Ingen publiseringsklare utleieboliger uten DEMO-status. Endre status i lokal katalog først.');
  const withdrawn=[],localIds=new Set(local.catalog.rentals.map(r=>r.id)),removed=remote.catalog.rentals.filter(r=>!localIds.has(r.id));if(removed.some(p=>remote.publishedIds.includes(p.id)))throw Error('Avpubliser boligen i publisert register før sletting.');if(publishIds.length)access.assertPublication(accountProfile,'Rentals');
  if(!await confirm(input.action==='publish'?'Publiser utleiekatalog til database':'Lagre utleiekatalog til database',`CBPM / cbpms_rentals_dev\n${local.catalog.rentals.length} boliger. ${removed.length} fjernes; ${withdrawn.length} tidligere publiserte trekkes tilbake; ${publishIds.length} publiseres/oppdateres.\nDEMO publiseres aldri via database. Nettsidefiler endres ikke.`,input.action==='publish'?'Publiser til database':'Lagre til database'))return null;
  await checkLocal();const assets=await mod.prepareRentalUpload({data:local,client,recheck});await checkLocal();await recheck();if(publishIds.length||withdrawn.length)access.assertPublication(accountProfile,'Rentals');const result=await client.commit({catalog:local.catalog,assets,expectedRevision,publishIds});await recheck();await checkLocal();try{await mod.writeRentalRevision(project.root,project.projectId,result.revision);}catch{throw Error('Database lagret, men lokal revisjon kunne ikke lagres. Hent database før ny lagring.');}return {changed:true,version:health.version,rentals:result.rentals,published:result.publishedIds.length,revision:result.revision,matched:true};
 }));
 handleAuthorized('wset:furniture:feed-fetch',withAuthorization(async({url}={})=>{
  if(typeof url!=='string'||url.length>2048)throw Error('Ugyldig feed-adresse.');
  return (await import('./core/furniture-feed-remote.mjs')).fetchFurnitureFeed(url);
 }));
 handleAuthorized('wset:furniture:archive-import',withAuthorization(async()=>{
  const project=loaded,before=project.site;
  const selected=await dialog.showOpenDialog(mainWindow,nativeDialogOptions({title:'Importer møbelpakker med bilder (ZIP)',properties:['openFile'],filters:[{name:'WSET Furniture Archive',extensions:['zip']}]}));
  if(selected.canceled||!selected.filePaths.length)return null;
  if(loaded!==project||project.site!==before)throw Error('Prosjektet ble endret under filvalg.');
  const {readBoundedZipFile}=await import('./core/project-archive.mjs');
  const {parseFurnitureArchive}=await import('./core/furniture-import-archive.mjs');
  const archiveBytes=await readBoundedZipFile(selected.filePaths[0],80*1024*1024);
  const privateImport=await import('./core/furniture-private-import.mjs'),privateArchive=privateImport.readPrivateFurnitureArchive(archiveBytes);
  if(privateArchive){
   const next=structuredClone(before);next.furnitureCatalog=privateImport.mergePrivateFurnitureCatalog(before.furnitureCatalog,privateArchive.catalog);
   const a=await showConfirmation({type:'warning',title:'Importer privat møbelarkiv',message:'Importer møbelpakker med originale ID-er?',detail:`${privateArchive.catalog.packages.length} pakker · ${Object.keys(privateArchive.assets).length} bilder. Eksisterende ID-er med avvik avvises. HTML-fragmenter importeres ikke. Ikke-DEMO-pakker importeres som utkast.`,buttons:['Avbryt','Importer'],defaultId:0,cancelId:0});if(a.response!==1)return null;
   const check=async()=>{await requireEditorLicense();if(loaded!==project||project.site!==before||!canOpenLoaded(accountProfile,project)||!access.feature(accountProfile,'furniture.edit'))throw Error('Prosjekt eller tilgang endret under import.');};await check();await privateImport.restorePrivateFurnitureArchive(project.root,privateArchive,check);await check();
   history.record(before,next);project.site=next;lastExportInfo=null;return {...state(),furnitureImport:{sourceId:'private-catalog-v2',packages:privateArchive.catalog.packages.length,images:Object.keys(privateArchive.assets).length}};
  }
  const archive=parseFurnitureArchive(archiveBytes);
  const sourceId=archive.sourceId||basename(selected.filePaths[0],'.zip').toLowerCase().replace(/[^a-z0-9._-]/g,'-').slice(0,80);
  if(!/^[a-z0-9][a-z0-9._-]{1,89}$/.test(sourceId))throw Error('Møbelarkivet må ha en gyldig kilde-ID.');
  const {mkdtemp,rm,writeFile:saveTemp}=require('node:fs/promises');
  const temp=await mkdtemp(join(require('node:os').tmpdir(),'wset-furniture-'));
  try{
   const {importProjectImage}=await import('./core/media-library.mjs');
   let next=before;const imageMap=new Map(),mediaCache={...(before.furnitureCatalog?.importMedia||{})};
   const {createHash}=require('node:crypto'),{stat}=require('node:fs/promises');
   // Import only images referenced in the manifest; reuse identical prior imports.
   for(let i=0;i<archive.images.length;i++){
    const image=archive.images[i],suffix=image.name.split('.').at(-1),key=sourceId+'/'+image.name;
    const digest=createHash('sha256').update(image.bytes).digest('hex'),prior=mediaCache[key];
    if(prior?.digest===digest&&/^\/assets\/[a-zA-Z0-9_-]+\.webp$/.test(prior.src)){
     const path=join(project.root,'public',prior.src.slice(1));
     if(await stat(path).then(x=>x.isFile()).catch(()=>false)){imageMap.set(image.name,prior.src);continue;}
    }
    const file=join(temp,'furniture-'+i+'.'+suffix);
    await saveTemp(file,image.bytes,{flag:'wx'});
    const asset=await importProjectImage({root:project.root,source:file});
    next=ops.applyEditorCommand(next,{action:'media:register',media:asset}).site;
    imageMap.set(image.name,asset.src);mediaCache[key]={digest,src:asset.src};
   }
   const feed=structuredClone(archive.feed);
   for(const pack of feed.packages){
    if(pack.media){
     if(imageMap.has(String(pack.media.cover||'').toLowerCase()))pack.media.cover=imageMap.get(pack.media.cover.toLowerCase());
     pack.media.gallery=(pack.media.gallery||[]).map(src=>imageMap.get(String(src).toLowerCase())||src);
    }
    for(const room of pack.rooms||[])for(const item of room.items||[]){
     if(item.image)item.image=imageMap.get(String(item.image).toLowerCase())||item.image;
    }
   }
   next=ops.applyEditorCommand(next,{action:'furniture:feed:sync',sourceId,feed}).site;
   next.furnitureCatalog.importMedia=mediaCache;
   if(loaded!==project||project.site!==before)throw Error('Prosjektet endret seg under import.');
   history.record(before,next);project.site=next;
   return {...state(),furnitureImport:{sourceId,packages:feed.packages.length,images:archive.images.length}};
  }finally{await rm(temp,{recursive:true,force:true});}
 }));
 handleAuthorized('cbpm:media:upload',withAuthorization(async()=>{
  const project=loaded,before=project.site;
  const files=await dialog.showOpenDialog(mainWindow,nativeDialogOptions({title:'Importer foto til CBPM',properties:['openFile'],filters:[{name:'Bilder (JPG, PNG, WebP, AVIF, TIFF)',extensions:['jpg','jpeg','png','webp','avif','tif','tiff']} ]}));
  if(files.canceled||!files.filePaths.length)return null;
  const {importProjectImage}=await import('./core/media-library.mjs');
  if(loaded!==project||project.site!==before)throw Error('Prosjektet er endret.');
  const asset=await importProjectImage({root:project.root,source:files.filePaths[0]});
  if(loaded!==project||project.site!==before)throw Error('Prosjektet er endret.');
  const next=ops.applyEditorCommand(before,{action:'media:register',media:asset}).site;
  history.record(before,next);project.site=next;
  return {...state(),uploaded:asset};
 }));
 handleAuthorized('cbpm:media:batch',withAuthorization(async({logo=false,entity=null}={})=>{
  const project=loaded,files=await dialog.showOpenDialog(mainWindow,nativeDialogOptions({title:'Importer medier',properties:['openFile','multiSelections'],filters:[{name:'Bilder',extensions:logo?['svg','png','jpg','jpeg','webp','avif']:['jpg','jpeg','png','webp','avif','tif','tiff']}]}));
  if(files.canceled||!files.filePaths.length||loaded!==project)return null;
  if(entity&&(logo||entity.kind!=='furniture'||!project.site.furnitureCatalog?.packages?.some(p=>p.id===entity.id)))throw Error('Velg en gyldig møbelpakke før bildeimport.');
  const {importProjectImage,importProjectLogo}=await import('./core/media-library.mjs');const uploaded=[],errors=[];
  for(const source of files.filePaths){if(loaded!==project)break;try{const asset=await (logo?importProjectLogo:importProjectImage)({root:project.root,source,...(entity?{entity}: {})});if(loaded!==project)break;const next=ops.applyEditorCommand(project.site,{action:'media:register',media:asset}).site;history.record(project.site,next);project.site=next;uploaded.push(asset);}catch(e){errors.push(require('node:path').basename(source)+': '+e.message);}}
  if(loaded!==project)return null;return {...state(),uploaded,errors};
 }));
 handleAuthorized('cbpm:media:replace',withAuthorization(async request=>{
  const project=loaded,sourceSite=project.site;
  const {readMediaCatalog,replaceRegisteredMedia}=await import('./core/media-catalog.mjs');
  const {replacementReferences,replacementKind,compatibleReplacement,rebindWebsiteMedia}=await import('./core/media-references.mjs');
  const catalog=await readMediaCatalog(sourceSite,project.root);
  const old=catalog.find(m=>m.id===request?.id);if(!old||old.kind==='video')throw Error('Bildet finnes ikke i prosjektet.');
  const refs=replacementReferences(sourceSite,old),chosen=request.all?refs:refs.filter(r=>request.referenceIds?.includes(r.id));
  const unused=!refs.length&&!old.used&&!old.legacy&&request.source==='file';
  if(lockApplies()&&chosen.some(r=>r.kind!=='assistant'))workspaceAccess.assert();
  if(!unused&&(!chosen.length||(!request.all&&(!Array.isArray(request.referenceIds)||new Set(request.referenceIds).size!==chosen.length))))throw Error('Velg en gyldig bildeplassering.');
  if(loaded!==project||project.site!==sourceSite)return null;
  const logo=unused?old.kind==='logo':replacementKind(chosen)==='logo';let asset,register=false;
  if(request.source==='library'){
   asset=catalog.find(m=>m.id===request.replacementId);if(!asset||asset.kind==='video'||asset.id===old.id||!compatibleReplacement(chosen,asset))throw Error('Velg et annet kompatibelt bilde.');
  }else if(request.source==='file'){
   if(!unused&&!compatibleReplacement(chosen,{kind:logo?'logo':'photo'}))throw Error('Foto og logo må erstattes separat.');
   const files=await dialog.showOpenDialog(mainWindow,nativeDialogOptions({title:'Bytt bilde',properties:['openFile'],filters:[{name:'Bilder',extensions:logo?['svg','png','jpg','jpeg','webp','avif']:['jpg','jpeg','png','webp','avif','tif','tiff']}]}));
   if(files.canceled||!files.filePaths.length||loaded!==project||project.site!==sourceSite)return null;
   const {importProjectImage,importProjectLogo}=await import('./core/media-library.mjs');
   asset=await (logo?importProjectLogo:importProjectImage)({root:project.root,source:files.filePaths[0],focusX:old.focusX,focusY:old.focusY});register=true;
  }else throw Error('Ukjent bildekilde.');
  if(loaded!==project||project.site!==sourceSite)return null;
  const next=unused?replaceRegisteredMedia(sourceSite,old.id,asset):rebindWebsiteMedia(sourceSite,{old,replacement:asset,referenceIds:request.referenceIds,all:request.all===true,register});
  history.record(sourceSite,next);project.site=next;return {...state(),replacementId:unused?old.id:asset.id,replacedCount:chosen.length};
 }));
 handleAuthorized('cbpm:media:download',withAuthorization(async id=>{
  const project=loaded,item=project.site.media?.items?.find(m=>m.id===id);if(!item||!/^project\/media\/(?:originals|furniture\/[a-z0-9_-]{1,100}\/images\/originals)\/[a-zA-Z0-9_-]+\.(?:jpg|jpeg|png|webp|avif|tif|tiff|svg)$/i.test(item.original||''))throw Error('Ingen lagret original.');
  const dest=await dialog.showSaveDialog(mainWindow,nativeDialogOptions({defaultPath:require('node:path').basename(item.originalName||item.original)}));if(dest.canceled||!dest.filePath||loaded!==project)return false;await require('node:fs/promises').copyFile(await safePaths.safeProjectPath(project.root,item.original),dest.filePath);return true;
 }));
 handleAuthorized('cbpm:logo:upload',withAuthorization(async()=>{
  const project=loaded,before=project.site;
  const files=await dialog.showOpenDialog(mainWindow,nativeDialogOptions({title:'Importer logo uten beskjæring',properties:['openFile'],filters:[{name:'Logo (SVG, PNG, JPG, WebP, AVIF)',extensions:['svg','png','jpg','jpeg','webp','avif']}]}));
  if(files.canceled||!files.filePaths.length)return null;
  const {importProjectLogo}=await import('./core/media-library.mjs');
  if(loaded!==project||project.site!==before)throw Error('Prosjektet er endret.');
  const asset=await importProjectLogo({root:project.root,source:files.filePaths[0]});
  if(loaded!==project||project.site!==before)throw Error('Prosjektet er endret.');
  const next=ops.applyEditorCommand(before,{action:'media:register',media:asset}).site;
  history.record(before,next);project.site=next;
  return {...state(),uploaded:asset};
 }));
 handleAuthorized('cbpm:media:reframe',withAuthorization(async({id,focusX,focusY})=>{
  if(typeof id!=='string'||id.length>80||![focusX,focusY].every(v=>Number.isFinite(v)&&v>=0&&v<=100))throw Error('Ugyldig fokuspunkt.');
  const project=loaded,before=project.site;
  const item=before.media?.items?.find(x=>x.id===id);
  if(!item)throw Error('Fant ikke bildet.');
  const {reframeProjectImage}=await import('./core/media-library.mjs');
  const updated=await reframeProjectImage({root:project.root,item,focusX,focusY});
  if(loaded!==project||project.site!==before)throw Error('Prosjektet er endret.');
  const {replaceRegisteredMedia}=await import('./core/media-catalog.mjs');const next=replaceRegisteredMedia(before,id,updated);
  history.record(before,next);project.site=next;lastExportInfo=null;lastExport=null;return state();
 }));
 handleAuthorized('cbpm:template:texts',withAuthorization(async({pageId,sectionId,locale})=>{
  const page=loaded.site.sitePages.find(p=>p.id===pageId),section=page?.sections.find(s=>s.id===sectionId);
  if(section?.type!=='template'||!loaded.site.languages.some(l=>l.code===locale))return [];
  const {templateFields}=await import('./core/inline-editing.mjs');
  return templateFields(loaded.site,page,section,locale);
 }));
 handleAuthorized('wset:register:open',withAuthorization(async input=>{
  if(!await confirmDiscard())return null;
  // Use the sole local content area, independently of any selected website.
  if(input && Object.keys(input).length)throw Error('Denne handlingen støtter ikke ekstra parametere.');
  const id='standard';
  const register=await (await import('./core/content-register.mjs')).openContentRegister(workspace.state().root);
  await serverManager?.setScope(register.root,'content-register:'+id);
  geocoder?.reset();
  await activateProjectPreview({...register,projectId:'content-register:'+id,registerId:id,registerName:register.name,projectSession:randomUUID(),template:null});
  lastExport=null;lastExportInfo=null;snapshot=JSON.stringify(loaded.site);history.reset();
  
  return state();
 },{allowEmpty:true}));
 handleAuthorized('cbpm:save',withAuthorization(async()=>{
  const result=await persistActiveProject();
  return {...state(),backup:result.backup};
 }));
 handleAuthorized('cbpm:open',withAuthorization(async()=>{
  if(!await confirmDiscard())return null;
  const selected=await dialog.showOpenDialog(mainWindow,nativeDialogOptions({title:'Åpne WSET-prosjektmappe',properties:['openDirectory']}));
  if(selected.canceled||!selected.filePaths.length)return null;
  const source=await require('node:fs/promises').realpath(selected.filePaths[0]);if(dirname(source)===projectDirectory())return switchToProject(source);if(!access.websiteEditor(accountProfile))throw Error('Kun tildelte prosjekter kan åpnes.');if(!access.projectManager(accountProfile))throw Error('Administrere prosjektet er ikke inkludert i lisensen.');if(dirname(source)===workspace.state().paths.archive)throw Error('Gjenopprett prosjektet fra Arkiv under Mine prosjekter.');const a=await showConfirmation({type:'question',message:'Gjenopprett prosjekt eller opprett en kopi?',detail:'Gjenoppretting beholder eksisterende prosjekt-ID og oppgaver. Kopi får ny ID. Originalen beholdes; lokale passordfiler, byggecache og gamle sikkerhetskopier kopieres ikke.',buttons:['Avbryt','Gjenopprett eksisterende','Opprett kopi'],defaultId:0,cancelId:0});if(![1,2].includes(a.response))return null;
  const preserveIdentity=a.response===1;if(preserveIdentity){let meta;try{meta=JSON.parse(await safePaths.readSafeProjectFile(source,'.wset-local-project.json',{maxBytes:1024*1024}));}catch(e){if(e.code!=='ENOENT')throw e;}if(meta&&(await workspace.projects()).items.some(p=>p.id.toLowerCase()===String(meta.id).toLowerCase()))throw Error('Prosjekt-ID finnes allerede. Åpne det registrerte prosjektet eller velg Opprett kopi.');}
  await requireProjectCapacity();const dest=join(projectDirectory(),basename(source)+'-'+require('node:crypto').randomUUID().slice(0,8));const original=await storage.readDesignerProject(source);const copied=await storage.saveDesignerProjectAs({root:source,site:original.site,revision:original.revision,destination:dest,preserveIdentity});return switchToProject(copied.root);
 },{allowEmpty:true}));
 handleAuthorized('cbpm:saveAs',withAuthorization(async()=>{
  const result=await dialog.showOpenDialog(mainWindow,nativeDialogOptions({title:'Velg tom mappe for en prosjektkopi',defaultPath:projectDirectory(),properties:['openDirectory','createDirectory']}));
  if(result.canceled||!result.filePaths.length)return null;
  if(dirname(resolve(result.filePaths[0]))!==projectDirectory())throw Error('Velg en ny mappe direkte under Projects.');
  await requireProjectCapacity();preferences.migrateTasks(loaded.root,loaded.projectId);
  const newProject=await storage.saveDesignerProjectAs({root:loaded.root,projectId:loaded.projectId,site:loaded.site,revision:loaded.revision,destination:result.filePaths[0]});
  return switchToProject(newProject.root);
 }));
 analyticsWorkspace=(await import('./core/analytics-workspace.mjs')).createAnalyticsWorkspace({root:join(app.getPath('userData'),'website-analytics'),encrypt:value=>{if(!secureAvailable())throw Error('Sikker nøkkellagring er ikke tilgjengelig.');return safeStorage.encryptString(JSON.stringify(value)).toString('base64');},decrypt:value=>{if(!secureAvailable())throw Error('Sikker nøkkellagring er ikke tilgjengelig.');return JSON.parse(safeStorage.decryptString(Buffer.from(value,'base64')));}});

 function analyticsScopes(site){return ['traffic',...(site.websiteAnalytics?.realEstate===true?['real_estate']:[]),...(site.websiteAnalytics?.assistant===true&&site.smartAssistant?.enabled===true?['smart_assistant']:[]),...(site.websiteAnalytics?.conversion===true?['conversion']:[]),...(site.websiteAnalytics?.furniture===true?['furniture']:[])];}
 async function verifyWebsiteSecurity(project,{exportInfo=null,projectSnapshot=null}={}){
  const ctx=await import('./core/security-report-context.mjs'),snapshot=projectSnapshot||{site:structuredClone(project.site),template:structuredClone(project.template),revision:project.revision};
  let payload=null,origin=null;
  const context=stage=>ctx.securityReportContext(snapshot,{kind:'live',moduleRef:payload?.ref,origin,stage,exportInfo});
  try{
   payload=await resolveSecurity({site:snapshot.site});if(!payload)throw Error('Aktiver Website Security først.');
   origin=await analyticsSuggestedOrigin(project);if(!origin)throw Error('Registrer nettstedets HTTPS-domene i prosjektinformasjonen.');
   const result=await (await import('./core/security-publication.mjs')).verifySecurityWebsite(payload,origin+'/'+encodeURIComponent(snapshot.site.defaultLanguage)+'/',snapshot.site.websiteAnalytics?.enabled===true,snapshot.site.languages.filter(l=>l.enabled!==false).map(l=>l.code));
   const bound=ctx.bindSecurityReport(result,context(exportInfo?'after_publication':'manual_https'));await (await securityReportStore()).save(project.projectId,'live',bound);return bound;
  }catch(e){
   await (await securityReportStore()).save(project.projectId,'live',ctx.bindSecurityReport({schema:'wspp-wset-result-v1',status:'NOT_VERIFIED',message:'HTTPS-kontroll ikke fullført. Kontroller domenet og nettverket.'},context('failed')));throw e;
  }
 }
 handleAuthorized('wset:security:status',withAuthorization(async()=>{
  const project=loaded,ctx=await import('./core/security-report-context.mjs'),snapshot={site:structuredClone(project.site),template:structuredClone(project.template),revision:project.revision};
  const selected=await resolveSecurity({site:{websiteSecurity:{enabled:true}}}).then(p=>p.ref).catch(()=>null),store=await securityReportStore(),server=serverManager.snapshot(),origin=await analyticsSuggestedOrigin(project);
  const reportReadErrors=[],read=async kind=>{try{const r=await store.read(project.projectId,kind);if(r!==null&&(!r||typeof r!=='object'||Array.isArray(r)))throw Error('Invalid report');return r;}catch{reportReadErrors.push(kind);return null;}};
  const [local,live,provision]=await Promise.all(['local','live','server'].map(read));
  const activeExport=lastExportInfo?.root===project.root?lastExportInfo:null;
  const evidence=Object.fromEntries([['local',local],['live',live],['server',provision]].map(([kind,report])=>[kind,ctx.securityReportEvidence(report,ctx.securityReportContext(snapshot,{kind,moduleRef:selected,origin}),{kind,exportInfo:activeExport})]));
  return {selected,enabled:snapshot.site.websiteSecurity?.enabled===true,origin,local,live,provision,evidence,reportReadErrors,server:{profiles:server.profiles.filter(p=>p.protocol==='sftp').map(({id,name,protocol,host,remoteRoot,accountRoot,webRoot,needsPassword})=>({id,name,protocol,host,remoteRoot,accountRoot,webRoot,needsPassword})),profileId:server.profileId,connected:server.connected,busy:server.busy},webRoot:activeExport?.webRoot||'www'};
 }));
 handleAuthorized('wset:security:enable',withAuthorization(async enabled=>{if(typeof enabled!=='boolean')throw Error('Ugyldig valg.');const before=loaded.site,next=structuredClone(before);next.websiteSecurity={...before.websiteSecurity,enabled};if(enabled)await resolveSecurity({site:next});await saveModuleChoice(loaded,'website-security-production-protection',enabled);history.record(before,next);loaded.site=next;lastExportInfo=null;return state();}));
 handleAuthorized('wset:security:verify',withAuthorization(async input=>{const progress=moduleProgress(input);progress({stage:'prepare'});const project=loaded;const origin=await analyticsSuggestedOrigin(project);if(!origin)throw Error('Registrer nettstedets HTTPS-domene i prosjektinformasjonen.');progress({stage:'approval'});const answer=await showConfirmation({type:'question',title:'Kontroller publisert nettsted',message:'Utfør en avgrenset HTTPS-kontroll av '+origin+'?',detail:'Konfigurerte språkforsider, et avgrenset utvalg offentlige ressurser og deklarert Analytics-lese-API. Ingen serveradministrasjon.',buttons:['Avbryt','Kontroller'],defaultId:0,cancelId:0});if(answer.response!==1)return null;progress({stage:'https'});return verifyWebsiteSecurity(project);}));
 handleAuthorized('wset:security:provision',withAuthorization(async input=>{
  const progress=moduleProgress(input);progress({stage:'target'});const project=loaded,reportSnapshot={site:structuredClone(project.site),template:structuredClone(project.template),revision:project.revision},action=input?.action;if(!['install','rollback'].includes(action))throw Error('Ugyldig sikkerhetsoperasjon.');
  const origin=(await import('./core/analytics-workspace.mjs')).checkedOrigin(input?.origin),{publicationRoots}=await import('./core/server-publication.mjs');
  let roots=publicationRoots(input?.accountRoot,input?.webRoot);const snap=serverManager.snapshot(),profile=snap.profiles.find(p=>p.id===input?.profileId);
  if(!profile||profile.protocol!=='sftp')throw Error('Velg eksisterende SFTP-profil.');if(snap.busy){lifecycle.report({state:'queued',detail:'I kø – venter på serveroverføring'});await serverManager.whenIdle();lifecycle.report({detail:'Fortsetter operasjonen'});}
  let policy=null,moduleRef=null;if(action==='install'){const payload=await resolveSecurity(project);if(!payload)throw Error('Aktiver Website Security først.');policy=await (await import('./core/security-publication.mjs')).resolveSecurityPolicy(payload);moduleRef=payload.ref;}
  if(!snap.connected||snap.profileId!==profile.id){if(profile.needsPassword)throw Error('Koble til serveren under Server / FTP først.');await serverManager.connect(profile.id,false,undefined,{provision:true});}
  const account=await serverManager.resolveProvisionAccount(roots.account,roots.webRoot,profile.id);roots=publicationRoots(account,roots.webRoot);
  const store=await securityReportStore(),target={profileId:profile.id,accountRoot:account,webRoot:roots.webRoot,origin},ctx=await import('./core/security-report-context.mjs'),context=ctx.securityReportContext(reportSnapshot,{kind:'server',moduleRef,origin,stage:action,target});
  try{const result=await serverManager.startPublication({...roots,kind:'security',rows:[]},profile.id,{enforceTarget:true,projectId:project.projectId,progress,security:{action,origin,policy},securityPolicyApproval:async descriptor=>(await import('./core/security-publication.mjs')).assertApprovedSecurityPolicy(moduleLibrary(),descriptor)});if(result.started)await store.save(project.projectId,'server',ctx.bindSecurityReport({...target,...result.verification},context));return result;}
  catch(e){await store.save(project.projectId,'server',ctx.bindSecurityReport({...target,state:'failed',at:new Date().toISOString(),message:'Serveroperasjonen ble ikke verifisert.'},{...context,stage:'failed'}));throw e;}
 }));
 handleAuthorized('wset:analytics:status',withAuthorization(async()=>{const project=loaded,selected=await resolveAnalytics({...project,site:{websiteAnalytics:{enabled:true}}}).then(p=>({...p.ref,capabilities:p.capabilities})).catch(()=>null);const status=await analyticsProjectStatus(project);const server=serverManager.snapshot();const centralConsent=project.site.websiteAnalytics?.enabled===true?await resolveUniversal(project).then(async modules=>(await import('./core/analytics-central-consent.mjs')).declaredConsentProviders(modules).length>0).catch(()=>null):false;return {...status,centralConsent,suggestedOrigin:status.origin||await analyticsSuggestedOrigin(project),selected,enabled:project.site.websiteAnalytics?.enabled===true,server:{profiles:server.profiles.map(({id,name,protocol,host,remoteRoot,accountRoot,webRoot,needsPassword})=>({id,name,protocol,host,remoteRoot,accountRoot,webRoot,needsPassword})),profileId:server.profileId,connected:server.connected,busy:server.busy},webRoot:lastExportInfo?.webRoot||'www'};}));
 handleAuthorized('wset:analytics:verify',withAuthorization(async input=>{moduleProgress(input)({stage:'https'});const project=loaded;if(project.site.websiteAnalytics?.enabled!==true)throw Error('Analytics er AV.');const connection=await analyticsWorkspace.status(project.projectId);return analyticsWorkspace.verify(project.projectId,{securityCheck:true,scopes:connection.recoveredReportScopes||analyticsScopes(project.site)});}));
 handleAuthorized('wset:analytics:recover',withAuthorization(async input=>{
  const progress=moduleProgress(input);progress({stage:'target'});const project=loaded;if(project.site.websiteAnalytics?.enabled!==true)throw Error('Aktiver Website Analytics først.');
  await resolveAnalytics({...project,site:{websiteAnalytics:{enabled:true}}});
  const {checkedOrigin}=await import('./core/analytics-workspace.mjs'),{publicationRoots}=await import('./core/server-publication.mjs');
  const origin=checkedOrigin(input?.origin),roots=publicationRoots(input?.accountRoot,input?.webRoot);
  const current=await analyticsWorkspace.status(project.projectId);if(current.configured&&current.origin!==origin)throw Error('Prosjektet er allerede knyttet til et annet domene.');
  const snap=serverManager.snapshot(),profile=snap.profiles.find(p=>p.id===input?.profileId);
  if(!profile||!['sftp','ftps'].includes(profile.protocol))throw Error('Velg en eksisterende SFTP- eller FTPS-serverprofil.');
  if(snap.busy){lifecycle.report({state:'queued',detail:'I kø – venter på serveroverføring'});await serverManager.whenIdle();lifecycle.report({detail:'Fortsetter operasjonen'});}
  if(!snap.connected||snap.profileId!==profile.id){if(profile.needsPassword)throw Error('Serverprofilen mangler passord. Koble til under Server / FTP først.');await serverManager.connect(profile.id,false,undefined,{provision:true});}
  const account=await serverManager.resolveProvisionAccount(roots.account,roots.webRoot,profile.id),target=publicationRoots(account,roots.webRoot);
  return serverManager.recoverAnalytics({...target,origin},profile.id,{progress,
   approve:async info=>(await showConfirmation({type:'question',title:'Koble til eksisterende Analytics',message:'Gjenopprett rapporttilgang til '+origin+'?',detail:`Serverprofil: ${profile.name} (${profile.host})\nKontomappe: ${account}\nWebrot: ${target.web}\nEksisterende nettsted-ID: ${info.siteId}\nDatabase: ${info.backend}\nKun privat lesenøkkel kan bli endret. Andre PC-er med gammel nøkkel kan miste rapporttilgangen. Historiske data, innstillinger og publiserte nettsidefiler beholdes. ${info.siteId!==project.projectId?'Lokal prosjekt-ID avviker. Rapporttilgangen knyttes til eksisterende server-ID; dette overfører ikke publiseringseierskap.':''}`,buttons:['Avbryt','Gjenopprett tilgang'],defaultId:0,cancelId:0})).response===1,
   prepare:info=>analyticsWorkspace.prepareRecovery(project.projectId,{...info,installation:{profileId:profile.id,accountRoot:account,webRoot:target.webRoot,origin,filesInstalled:true,transferVerified:true,recovered:true}})
  });
 }));
 handleAuthorized('wset:analytics:provision',withAuthorization(async input=>{
  const reinstall=input?.reinstall===true;if(input?.automatic===true)throw Error('Analytics-installasjon og vedlikehold krever manuell godkjenning.');const progress=moduleProgress(input);progress({stage:'target'});const project=loaded;if(project.site.websiteAnalytics?.enabled!==true)throw Error('Aktiver Website Analytics først.');
  const payload=await resolveAnalytics({...project,site:{websiteAnalytics:{enabled:true}}}),{analyticsProvisionPlan,publicationRoots}=await import('./core/server-publication.mjs');
  const origin=(await import('./core/analytics-workspace.mjs')).checkedOrigin(input?.origin);
  const roots=publicationRoots(input?.accountRoot,input?.webRoot),current=await analyticsProjectStatus(project);let approvedEmptyTarget=null;
  const snap=serverManager.snapshot(),profile=snap.profiles.find(p=>p.id===input?.profileId);if(!profile||!['sftp','ftps'].includes(profile.protocol))throw Error('Velg en eksisterende SFTP- eller FTPS-serverprofil.');if(snap.busy){lifecycle.report({state:'queued',detail:'I kø – venter på serveroverføring'});await serverManager.whenIdle();lifecycle.report({detail:'Fortsetter operasjonen'});}
  if(current.recoveryRequired&&!reinstall)throw Error('Lokal lesenøkkel kan ikke åpnes. Bruk Koble til eksisterende Analytics.');if((current.configured||reinstall&&current.origin)&&current.origin!==origin)throw Error('Nettstedet er allerede knyttet til et annet domene.');
  if(reinstall){const suggested=await analyticsSuggestedOrigin(project);if(suggested&&suggested!==origin)throw Error('Analytics: servermålet er endret.');if(current.verification?.backend==='mysql')throw Error('Analytics: tidligere MySQL-lagring må avklares før ny database opprettes.');}
  {
   if(!snap.connected||snap.profileId!==profile.id){if(profile.needsPassword)throw Error('Serverprofilen mangler lagret passord. Koble til under Server / FTP først.');await serverManager.connect(profile.id,false,undefined,{provision:true});}
   const account=await serverManager.resolveProvisionAccount(roots.account,roots.webRoot,profile.id),target={...publicationRoots(account,roots.webRoot),origin};
   const maintained=await serverManager.maintainAnalytics(target,profile.id,{payload,progress,siteId:!reinstall&&current.configured?current.siteId:null,allowMissing:!reinstall&&!current.recoveredReportScopes&&!current.verification?.installation?.filesInstalled,
    approveMissing:reinstall||!current.recoveredReportScopes?async info=>{if(current.verification?.backend==='mysql')throw Error('Analytics: tidligere MySQL-lagring må avklares før ny database opprettes.');if(!reinstall&&!current.configured&&!current.verification?.installation?.filesInstalled&&!info.runtimePresent)return true;const answer=await showConfirmation({type:'warning',title:reinstall?'Opprett ny Analytics-installasjon':'Installer Analytics på nytt',message:'Privat Analytics-lagring mangler på serveren.',detail:`${origin} · ${profile.name} · ${target.web}\nIngen eksisterende privat Analytics-data ble funnet. Fortsett bare dersom serverinnholdet bevisst er slettet eller historiske statistikkdata ikke skal gjenopprettes. ${reinstall?'En ny tom SQLite-database og ny lesenøkkel opprettes for dette prosjektet. Tidligere statistikk gjenopprettes ikke. Andre nettsidefiler beholdes. Ikke fortsett dersom tidligere ekstern database skal brukes.':'En ny tom lagring opprettes; eksisterende lesetilgang og andre nettsidefiler beholdes.'}`,buttons:['Avbryt','Installer på nytt'],defaultId:0,cancelId:0});if(answer.response!==1)return false;await requireEditorLicense();if(loaded!==project||!canOpenLoaded(accountProfile,project))throw Error('Prosjektet eller tilgangen er endret.');authorizeRoute('wset:analytics:provision',[input],true);approvedEmptyTarget={account:target.account,web:target.web};return true;}:undefined,

    approve:async info=>{return (await showConfirmation({type:'question',title:info.count?'Oppdater Analytics':'Kontroller / reparer Analytics',message:`Analytics ${info.installed} → ${info.selected}`,detail:`${origin} · ${profile.name} · ${target.web}\n${info.count} endrede runtime-filer. Database, lesenøkkel, samtykke, historiske data og publiseringseierskap beholdes.`,buttons:['Avbryt',info.count?'Oppdater Analytics':'Kontroller Analytics'],defaultId:0,cancelId:0})).response===1;},
    verify:(info,version)=>analyticsWorkspace.verifyMaintenance(project.projectId,info,version)});
   if(maintained){if(maintained.started){maintained.verification=await analyticsWorkspace.recordVerification(project.projectId,{...maintained.verification,installation:{profileId:profile.id,accountRoot:account,webRoot:target.webRoot,origin,filesInstalled:true,transferVerified:true,recovered:!!current.recoveredReportScopes,runtimeVersion:maintained.installedVersion}});}return maintained;}
  }
  const providers=(await import('./core/analytics-central-consent.mjs')).declaredConsentProviders(await resolveUniversal(project));
  if(providers.length>1)throw Error('Kun én samtykkeprovider kan være aktiv.');
  const central=providers.length===1;
  let plan=analyticsProvisionPlan({site:project.site,payload:await resolveAnalytics(project),central,accountRoot:input?.accountRoot,webRoot:input?.webRoot});
  if(current.recoveredReportScopes&&!reinstall)throw Error('Gjenopprettet rapporttilgang kan ikke opprette en ny installasjon.');if(reinstall&&!approvedEmptyTarget)throw Error('Ny Analytics-installasjon krever manuell godkjenning.');
  let target={profileId:profile.id,accountRoot:plan.account,webRoot:plan.webRoot,origin};
  let stage='transfer';try{
   if(!serverManager.snapshot().connected||serverManager.snapshot().profileId!==profile.id){if(profile.needsPassword)throw Error('Serverprofilen mangler lagret passord. Koble til under Server / FTP først.');await serverManager.connect(profile.id,false,undefined,{provision:true});}
   stage='paths';const account=await serverManager.resolveProvisionAccount(plan.account,plan.webRoot,profile.id);plan=analyticsProvisionPlan({site:project.site,payload:await resolveAnalytics(project),central,accountRoot:account,webRoot:plan.webRoot});target={...target,accountRoot:account};
  if(approvedEmptyTarget&&(approvedEmptyTarget.account!==plan.account||approvedEmptyTarget.web!==plan.web))throw Error('Analytics: godkjent servermål er endret.');
  progress({stage:'approval'});const a=approvedEmptyTarget?{response:1}:await showConfirmation({type:'question',title:'Knytt Analytics til nettstedet',message:'Installer Analytics for '+origin+'?',detail:`Serverprofil: ${profile.name} (${profile.host})\nKontomappe: ${plan.account}\nWebrot: ${plan.web}\nKontroller at domenet bruker denne webroten. Ingen nettsidefiler utenfor Analytics endres. ${central?'Sentral samtykkestyring beholdes. Uten publisert samtykkeprovider er innsamling blokkert.':''}`,buttons:['Avbryt','Fortsett'],defaultId:0,cancelId:0});if(a.response!==1)return {started:false};
   if(reinstall){await requireEditorLicense();if(loaded!==project||!canOpenLoaded(accountProfile,project))throw Error('Prosjektet eller tilgangen er endret.');authorizeRoute('wset:analytics:provision',[input],true);}
   stage='configuration';const candidate=reinstall?await analyticsWorkspace.prepareReinstallation(project.projectId,origin):null;if(!candidate)await analyticsWorkspace.configure(project.projectId,origin);
   const flags=[project.site.websiteAnalytics.realEstate===true,project.site.websiteAnalytics.assistant===true&&project.site.smartAssistant?.enabled===true,project.site.websiteAnalytics.conversion===true,project.site.websiteAnalytics.furniture===true];const config=candidate?candidate.configuration(plan.pages,...flags):await analyticsWorkspace.configuration(project.projectId,plan.pages,true,...flags);
   const result=await serverManager.startPublication(plan,profile.id,{enforceTarget:true,projectId:project.projectId,progress,analytics:{enabled:true,siteId:reinstall?project.projectId:current.siteId||project.projectId,config,requireEmptyStorage:!!approvedEmptyTarget},verifyAnalytics:setup=>{progress({stage:'https'});const options={securityCheck:true,backend:setup.backend,scopes:analyticsScopes(project.site),installation:{...target,filesInstalled:true,transferVerified:true,runtimeVersion:payload.ref.version}};return candidate?candidate.finish(options):analyticsWorkspace.verify(project.projectId,options);}});
   if(reinstall&&result.verification?.state==='failed'){
    const v=result.verification;await analyticsWorkspace.recordVerification(project.projectId,{...current.verification,state:'failed',at:new Date().toISOString(),origin,message:v.message,code:v.code,accessVerified:false});
   }
   return result;
  }catch(e){const message=String(e.message||'Analytics-installasjonen feilet.').slice(0,500);if(!reinstall)await analyticsWorkspace.recordVerification(project.projectId,{state:'failed',at:new Date().toISOString(),origin,message,installation:{...target,filesInstalled:false,transferVerified:stage!=='transfer'}});throw Error(message);}
 }));
 handleAuthorized('wset:analytics:enable' ,withAuthorization(async enabled=>{if(typeof enabled!=='boolean')throw Error('Ugyldig valg.');const before=loaded.site,next=structuredClone(before);next.websiteAnalytics={...before.websiteAnalytics,enabled};if(enabled)await resolveAnalytics({...loaded,site:next});await saveModuleChoice(loaded,'website-analytics',enabled);history.record(before,next);loaded.site=next;lastExportInfo=null;return state();}));
 handleAuthorized('wset:analytics:estate',withAuthorization(async enabled=>{if(typeof enabled!=='boolean'||(enabled&&loaded.site.websiteAnalytics?.enabled!==true))throw Error('Aktiver Website Analytics først.');const before=loaded.site,next=structuredClone(before);next.websiteAnalytics={...before.websiteAnalytics,realEstate:enabled};if(enabled)await resolveAnalytics({...loaded,site:next});history.record(before,next);loaded.site=next;lastExportInfo=null;return state();}));
 handleAuthorized('wset:analytics:assistant',withAuthorization(async enabled=>{if(typeof enabled!=='boolean'||(enabled&&loaded.site.websiteAnalytics?.enabled!==true))throw Error('Aktiver Website Analytics først.');const before=loaded.site,next=structuredClone(before);next.websiteAnalytics={...before.websiteAnalytics,assistant:enabled};if(enabled&&next.smartAssistant?.enabled!==true)throw Error('Aktiver Smart Assistant først.');if(enabled)await resolveAnalytics({...loaded,site:next});history.record(before,next);loaded.site=next;lastExportInfo=null;return state();}));
 handleAuthorized('wset:analytics:furniture',withAuthorization(async enabled=>{if(typeof enabled!=='boolean'||(enabled&&loaded.site.websiteAnalytics?.enabled!==true))throw Error('Aktiver Website Analytics først.');const before=loaded.site,next=structuredClone(before);next.websiteAnalytics={...before.websiteAnalytics,furniture:enabled};if(enabled)await resolveAnalytics({...loaded,site:next});history.record(before,next);loaded.site=next;lastExportInfo=null;return state();}));
 handleAuthorized('wset:analytics:conversion',withAuthorization(async enabled=>{if(typeof enabled!=='boolean'||(enabled&&loaded.site.websiteAnalytics?.enabled!==true))throw Error('Aktiver Website Analytics først.');const before=loaded.site,next=structuredClone(before);next.websiteAnalytics={...before.websiteAnalytics,conversion:enabled};if(enabled)await resolveAnalytics({...loaded,site:next});history.record(before,next);loaded.site=next;lastExportInfo=null;return state();}));
 handleAuthorized('wset:analytics:configure',withAuthorization(async origin=>{if((await analyticsProjectStatus(loaded)).recoveryRequired)throw Error('Gjenopprett eksisterende Analytics-tilgang først.');if(loaded.site.websiteAnalytics?.enabled!==true)throw Error('Aktiver Website Analytics først.');await resolveAnalytics(loaded);const checked=(await import('./core/analytics-workspace.mjs')).checkedOrigin(origin);const a=await showConfirmation({type:'question',title:'Statistikktilkobling',message:'Godkjenn HTTPS-tilkobling til '+checked+'?',detail:'WSET bruker en separat kryptert lesenøkkel. Privat serverkonfigurasjon installeres ved direkte SFTP/FTPS-publisering. Statistikk hentes via HTTPS.',buttons:['Avbryt','Godkjenn'],defaultId:0,cancelId:0});if(a.response!==1)return null;return analyticsWorkspace.configure(loaded.projectId,checked);}));
 handleAuthorized('wset:analytics:config-file',withAuthorization(async()=>{const enabled=loaded.site.websiteAnalytics?.enabled===true;if(!enabled)throw Error('Deaktiver innsamling i eksisterende serverkonfigurasjon; ikke erstatt den.');if(!lastExportInfo?.analyticsPages?.length||!await analyticsCurrent(loaded,lastExportInfo)||lastExportInfo.revision!==JSON.stringify(loaded.site))throw Error('Generer nettstedet først.');const pages=lastExportInfo?.analyticsPages||['home'];const bytes=await analyticsWorkspace.configuration(loaded.projectId,pages,enabled,lastExportInfo.analyticsRealEstate===true,lastExportInfo.analyticsAssistant===true,lastExportInfo.analyticsConversion===true,lastExportInfo.analyticsFurniture===true);const a=await dialog.showSaveDialog(mainWindow,nativeDialogOptions({title:'Lagre privat Analytics-konfigurasjon separat',defaultPath:'analytics-config.php',filters:[{name:'PHP',extensions:['php']}]}));if(a.canceled||!a.filePath)return false;const fs=await import('node:fs/promises'),path=join(await fs.realpath(dirname(resolve(a.filePath))),basename(a.filePath)),base=await fs.realpath(workspace.state().root),rel=require('node:path').relative(base,path);if(!rel.startsWith('..'+require('node:path').sep)&&!require('node:path').isAbsolute(rel))throw Error('Lagre konfigurasjonen utenfor WSET-arbeidsområdet.');await writeFile(path,bytes,{flag:'wx',mode:0o600});return true;}));
 let analyticsPropertyResolver;
 async function analyticsResult(project,days,scope,network,signal,range){
  const connection=await analyticsWorkspace.status(project.projectId);
  const {activeAnalyticsScopes}=await import('./core/analytics-sync-batch.mjs');
  if(scope!=='traffic'&&!activeAnalyticsScopes(project.site,connection.recoveredReportScopes).includes(scope))throw Error('Valgt statistikkområde er AV.');
  const result=network?await analyticsWorkspace.sync(project.projectId,days,scope,signal,{securityCheck:true,...(range?{range}:{})}):await analyticsWorkspace.cached(project.projectId,days,scope,range);
  signal?.throwIfAborted();
  if(['real_estate','smart_assistant','conversion'].includes(scope)&&result.summary){
   const matchingOrigin=!connection.recoveredReportScopes&&connection.origin===await analyticsSuggestedOrigin(project);
   const {createAnalyticsPropertyResolver}=await import('./core/analytics-property-resolution.mjs');analyticsPropertyResolver??=createAnalyticsPropertyResolver();
   await analyticsPropertyResolver.resolve({result,origin:connection.origin,locale:project.site.defaultLanguage||'no',session:project.projectSession,network,localRows:[],signal,nativePublic:matchingOrigin});
  }signal?.throwIfAborted();return result;
 }
 const presentationBatches=new Map(),presentationPrevious=new Map(),presentationCampaigns=new Map();
 async function analyticsBatch(project,days,network,signal,payload,previous=false,explicitRange=null){
  const {activeAnalyticsScopes,collectAnalyticsBatch}=await import('./core/analytics-sync-batch.mjs');const {reportRange,previousReportRange}=await import('./core/analytics-workspace.mjs');
  const current= presentationBatches.get(project.projectSession);const range=explicitRange||(previous&&days==='24h'&&current?.range?.windowEnd?previousReportRange(days,new Date(current.range.windowEnd)):previous&&days!=='24h'&&current?.range?.to&&!current.range.windowEnd&&Date.parse(current.range.to)-Date.parse(current.range.from)===(days-1)*86400000?previousReportRange(days,new Date(current.range.to)):previous?previousReportRange(days):reportRange(days));const activeScopes=activeAnalyticsScopes(project.site,(await analyticsWorkspace.status(project.projectId)).recoveredReportScopes);
  const batch=await collectAnalyticsBatch({range,activeScopes,capabilities:payload?.capabilities,signal,describeError:networkMessage,read:(scope,period)=>analyticsResult(project,days,scope,false,signal,period),...(network?{update:(scope,period)=>analyticsResult(project,days,scope,true,signal,period)}:{})});if(!explicitRange){const cache=previous?presentationPrevious:presentationBatches;cache.clear();cache.set(project.projectSession,batch);}return batch;
 }
 handleAuthorized('wset:analytics:cached',withAuthorization((days,scope='traffic')=>['all','previous'].includes(scope)?analyticsBatch(loaded,days,false,undefined,undefined,scope==='previous'):analyticsResult(loaded,days,scope,false)));
 handleAuthorized('wset:analytics:sync',withAuthorization(async (days,scope='traffic',_requestId,signal)=>{if(loaded.site.websiteAnalytics?.enabled!==true)throw Error('Analytics er AV.');const project=loaded,payload=await resolveAnalytics(project);if(['all','previous'].includes(scope))return analyticsBatch(project,days,true,signal,payload,scope==='previous');if(scope==='real_estate'&&!payload.capabilities.includes('real_estate'))throw Error('Velg Analytics v1.1.0.');if(scope==='smart_assistant'&&!payload.capabilities.includes('smart_assistant'))throw Error('Velg Analytics v1.2.0.');if(scope==='conversion'&&!payload.capabilities.includes('conversion'))throw Error('Velg Analytics v1.3.0.');if(scope==='furniture'&&!payload.capabilities.includes('furniture'))throw Error('Velg Analytics med støtte for møbelstatistikk.');try{return await analyticsResult(project,days,scope,true,signal);}catch(error){throw Error(networkMessage(error));}}));
 handleAuthorized('wset:analytics:keyword-delete',withAuthorization(async value=>{
  const {assertKeyword}=await import('./core/analytics-keywords.mjs');assertKeyword(value);const project=loaded,current=await analyticsWorkspace.status(project.projectId),installation=current.verification?.installation;
  if(project.site.websiteAnalytics?.enabled!==true||!current.configured||!installation?.runtimeVersion||installation.filesInstalled!==true||installation.transferVerified!==true||installation.origin!==current.origin)throw Error('Kjør Installer / reparer Analytics med en godkjent modul først.');
  const snap=serverManager.snapshot(),profile=snap.profiles.find(p=>p.id===installation.profileId);if(!profile||profile.protocol!=='sftp')throw Error('Sletting krever verifisert SFTP med SSH/PHP CLI.');if(snap.busy){lifecycle.report({state:'queued',detail:'I kø – venter på serveroverføring'});await serverManager.whenIdle();lifecycle.report({detail:'Fortsetter operasjonen'});}
  if(!snap.connected||snap.profileId!==profile.id){if(profile.needsPassword)throw Error('Koble til serverprofilen under Server / FTP først.');await serverManager.connect(profile.id,false,undefined,{provision:true});}
  const {publicationRoots}=await import('./core/server-publication.mjs'),roots=publicationRoots(installation.accountRoot,installation.webRoot),account=await serverManager.resolveProvisionAccount(roots.account,roots.webRoot,profile.id),target={...publicationRoots(account,roots.webRoot),origin:current.origin};
  const outcome=await serverManager.deleteAnalyticsKeyword(target,profile.id,{value,siteId:current.siteId,verify:(info,version)=>analyticsWorkspace.verifyMaintenance(project.projectId,info,version),approve:async()=> (await showConfirmation({type:'warning',title:'Slett søkefrase',message:'Slette denne eksakte søkefrasen fra alle perioder?',detail:value+'\n'+current.origin+'\nVanlige søketall beholdes. Lagrede rapporter, eksportfiler og sikkerhetskopier må håndteres separat. Nye søk kan registrere frasen igjen.',buttons:['Avbryt','Slett søkefrase'],defaultId:0,cancelId:0,noLink:true})).response===1});
  if(!outcome.started)return outcome;presentationBatches.delete(project.projectSession);presentationPrevious.delete(project.projectSession);presentationCampaigns.delete(project.projectSession);
  try{await analyticsWorkspace.forgetCachedKeyword(project.projectId,value);}catch{return {...outcome,cacheWarning:'Serveren bekreftet sletting, men lokal rapportbuffer kunne ikke renses. Kontroller lokal cache og oppdater statistikken før ny rapporteksport.'};}return outcome;
 }));
 handleAuthorized('wset:analytics:csv',withAuthorization(async (days,scope='traffic')=>{const project=loaded;if(project.site.websiteAnalytics?.enabled!==true)throw Error('Analytics er AV.');const recent=presentationBatches.get(project.projectSession);let output;if(days==='24h'){const r=recent?.reports?.[scope];if(!recent?.range?.windowEnd||r?.state!=='fresh'||!r.snapshot?.report)throw Error('Oppdater siste 24 timer først.');const {reportCSV}=await import('./core/analytics-report-client.mjs');output={range:r.snapshot.range,csv:reportCSV(r.snapshot.report,{siteId:r.snapshot.report.siteId,...r.snapshot.range,scope})};}else{await analyticsResult(project,days,scope,false);output=await analyticsWorkspace.csv(project.projectId,days,scope);}const a=await dialog.showSaveDialog(mainWindow,nativeDialogOptions({title:'Lagre statistikkrapport (CSV)',defaultPath:`analytics-${scope}-${output.range.from}-${output.range.to}.csv`,filters:[{name:'CSV',extensions:['csv']}]}));if(a.canceled||!a.filePath)return false;if(loaded?.projectId!==project.projectId)throw Error('Prosjektet er endret.');const fs=await import('node:fs/promises'),path=join(await fs.realpath(dirname(resolve(a.filePath))),basename(a.filePath)),base=await fs.realpath(workspace.state().root),rel=require('node:path').relative(base,path);if(!rel.startsWith('..'+require('node:path').sep)&&!require('node:path').isAbsolute(rel))throw Error('Lagre rapporten utenfor WSET-arbeidsområdet.');if(!path.toLowerCase().endsWith('.csv'))throw Error('Velg en CSV-fil.');await writeFile(path,output.csv,{flag:'wx',mode:0o600});return true;}));
 handleAuthorized('wset:analytics:notes',withAuthorization(async()=> (await import('./core/analytics-presentation.mjs')).readNotes(loaded.root)));
 handleAuthorized('wset:analytics:notes-save',withAuthorization(async input=> (await import('./core/analytics-presentation.mjs')).saveNotes(loaded.root,input)));
 handleAuthorized('wset:analytics:campaign',withAuthorization(async id=>{const project=loaded,mod=await import('./core/analytics-presentation.mjs'),notes=await mod.readNotes(project.root),marker=notes.markers.find(x=>x.id===id);if(!marker)throw Error('Hendelsen finnes ikke.');const ranges=mod.campaignRanges(marker);const payload=await resolveAnalytics(project);const before=await analyticsBatch(project,marker.days,true,undefined,payload,false,ranges.before),after=await analyticsBatch(project,marker.days,true,undefined,payload,false,ranges.after);const campaign={marker,before,after};presentationCampaigns.clear();presentationCampaigns.set(project.projectSession,campaign);return {marker,before:before.range,after:after.range,rows:mod.comparisonRows(before,after)};}));
 handleAuthorized('wset:analytics:report',withAuthorization(async(mode,settings)=>{
  if(!['preview','pdf','xlsx'].includes(mode))throw Error('Ugyldig rapporthandling.');const project=loaded,mod=await import('./core/analytics-presentation.mjs'),batch=presentationBatches.get(project.projectSession);if(!batch)throw Error('Oppdater analysen først.');const notes=await mod.readNotes(project.root),clean=mod.validateNotes({...notes,settings});if(access.moduleCanConfigure(accountProfile,'website-analytics'))await mod.saveNotes(project.root,clean);
  let previous=presentationPrevious.get(project.projectSession);if(previous&&(batch.range.windowEnd?Date.parse(batch.range.windowEnd)-Date.parse(previous.range.windowEnd)!==86400000:previous.range.windowEnd||Date.parse(batch.range.from)-Date.parse(previous.range.to)!==86400000||Date.parse(batch.range.to)-Date.parse(batch.range.from)!==Date.parse(previous.range.to)-Date.parse(previous.range.from)))previous=null;
  let logo=null;const raw=project.site.brand?.logoUrl||project.site.brand?.lightLogoUrl;if(clean.settings.logo&&typeof raw==='string'&&/^\/assets\/[A-Za-z0-9_./-]+\.(png|jpe?g|webp)$/i.test(raw)&&!raw.includes('..'))try{const bytes=await safePaths.readSafeProjectFile(project.root,'public'+raw,{maxBytes:1024*1024});const type=/\.png$/i.test(raw)?'png':/\.webp$/i.test(raw)?'webp':'jpeg';logo='data:image/'+type+';base64,'+bytes.toString('base64');}catch{}
  const archive=await import('./core/analytics-report-history.mjs'),period=mod.rangeText(batch.range),campaign=presentationCampaigns.get(project.projectSession);
  if(mode==='xlsx'){const bytes=archive.reportWorkbook({batch,previous,settings:clean.settings,campaign,period,notes:clean});if(loaded?.projectSession!==project.projectSession)throw Error('Prosjektet er endret.');return archive.archiveReport(project.root,{bytes,format:'xlsx',type:clean.settings.type,language:clean.settings.language,period});}
  const html=mod.reportHTML({batch,previous,notes:clean,settings:clean.settings,project,campaign,logo,origin:(await analyticsWorkspace.status(project.projectId)).origin});if(Buffer.byteLength(html)>8*1024*1024)throw Error('Rapporten er for stor.');
  const win=new BrowserWindow({width:1000,height:820,show:false,parent:mainWindow,title:'Website Analytics – Rapport',webPreferences:{contextIsolation:true,sandbox:true,nodeIntegration:false,webSecurity:true,partition:'wset-report-'+randomUUID()}});win.webContents.setWindowOpenHandler(()=>({action:'deny'}));win.webContents.on('will-navigate',event=>event.preventDefault());win.webContents.session.setPermissionRequestHandler((_wc,_permission,cb)=>cb(false));try{await win.loadURL('data:text/html;base64,'+Buffer.from(html).toString('base64'));if(mode==='preview'){win.show();return true;}const pdf=await win.webContents.printToPDF({preferCSSPageSize:true,printBackground:true,displayHeaderFooter:true,headerTemplate:"<span></span>",footerTemplate:'<div style="font-size:9px;width:100%;text-align:right;margin-right:15mm"><span class="pageNumber"></span> / <span class="totalPages"></span></div>'});if(loaded?.projectSession!==project.projectSession)throw Error('Prosjektet er endret.');return await archive.archiveReport(project.root,{bytes:pdf,format:'pdf',type:clean.settings.type,language:clean.settings.language,period});}finally{if(mode==='pdf'||!win.isVisible())win.destroy();}
 }));
 handleAuthorized('wset:analytics:report-history',withAuthorization(async()=> (await import('./core/analytics-report-history.mjs')).listArchivedReports(loaded.root)));
 handleAuthorized('wset:analytics:report-open',withAuthorization(async id=>{const project=loaded,{meta}=await (await import('./core/analytics-report-history.mjs')).readArchivedReport(project.root,id);const file=await safePaths.safeProjectPath(project.root,'Reports/'+meta.id+'.'+meta.format);if(loaded?.projectSession!==project.projectSession)throw Error('Prosjektet er endret.');const error=await shell.openPath(file);if(error)throw Error(error);await (await import('./core/analytics-report-history.mjs')).recordReportActivity(project.root,id,'opens');return true;}));
 handleAuthorized('wset:analytics:report-copy',withAuthorization(async id=>{const project=loaded,{meta,bytes}=await (await import('./core/analytics-report-history.mjs')).readArchivedReport(project.root,id);const a=await dialog.showSaveDialog(mainWindow,nativeDialogOptions({title:'Lagre rapportkopi',defaultPath:'analyse-'+meta.createdAt.slice(0,10)+'-'+meta.id.slice(0,8)+'.'+meta.format,filters:[{name:meta.format.toUpperCase(),extensions:[meta.format]}]}));if(a.canceled||!a.filePath)return false;if(loaded?.projectSession!==project.projectSession)throw Error('Prosjektet er endret.');const fs=await import('node:fs/promises'),file=join(await fs.realpath(dirname(resolve(a.filePath))),basename(a.filePath)),base=await fs.realpath(workspace.state().root),rel=require('node:path').relative(base,file);if(!rel.startsWith('..'+require('node:path').sep)&&!require('node:path').isAbsolute(rel))throw Error('Lagre rapportkopien utenfor WSET-arbeidsområdet.');if(!file.toLowerCase().endsWith('.'+meta.format))throw Error('Velg riktig filformat.');await writeFile(file,bytes,{flag:'wx',mode:0o600});await (await import('./core/analytics-report-history.mjs')).recordReportActivity(project.root,id,'copies');return true;}));
 handleAuthorized('cbpm:export',withAuthorization(async(webRoot='www')=>{
  if(!['www','public','public_html'].includes(webRoot))throw Error('Ugyldig webrot.');
  (await import('./core/hybrid-module-contract.mjs')).assertHybridDeploymentReady(loaded.site);
  await resolveBuildAssistant(loaded);
  if(serverManager.snapshot().busy){lifecycle.report({state:'queued',detail:'I kø – venter på serveroverføring'});await serverManager.whenIdle();lifecycle.report({detail:'Fortsetter operasjonen'});}
  // Generering er en eksplisitt handling. Lagre endringer automatisk og
  // atomisk før bygging; en ekstra lagredialog gir ingen reell beskyttelse.
  const projectAtStart=loaded,siteAtStart=loaded.site,bound=await boundPublicationSite(projectAtStart);if(loaded!==projectAtStart||loaded.site!==siteAtStart)throw Error('Prosjektet er endret.');if(JSON.stringify(bound)!==JSON.stringify(loaded.site)){history.record(loaded.site,bound);loaded.site=bound;}
  if(JSON.stringify(loaded.site)!==snapshot)await persistActiveProject();
  const rootAtStart=loaded.root;
  const activeAssistantModule=await resolveBuildAssistant(loaded);
  const analyticsPayload=await resolveAnalytics(loaded);
  const securityPayload=await resolveSecurity(loaded);
  const universalPayloads=await resolveUniversal(loaded);
  const reportProject={projectId:loaded.projectId,site:structuredClone(loaded.site),template:structuredClone(loaded.template),revision:loaded.revision};
  const reportCtx=await import('./core/security-report-context.mjs');
  let localReport=null;const localContext=securityPayload?reportCtx.securityReportContext(reportProject,{kind:'local',moduleRef:securityPayload.ref,stage:'audit_attempt'}):null;
  async function saveLocalReport(stage,exportInfo=null){
   if(!localContext)return;
   const context={...localContext,stage,at:new Date().toISOString(),publication:exportInfo?reportCtx.securityReportContext(reportProject,{kind:'local',exportInfo}).publication:null};
   if(stage==='export_complete'&&(!context.publication?.manifestSha256||!context.publication.inputSha256))throw Error('Website Security: eksportkvitteringen er ufullstendig.');
   await (await securityReportStore()).save(reportProject.projectId,'local',reportCtx.bindSecurityReport(localReport||{status:'NOT_VERIFIED'},context));
  }
  exportRunning=true;
  try{
   const sourceCheck=await switchCore.verifyActiveTemplateSource({root:rootAtStart,template:loaded.template,library:folderTemplates,details:true});
   const propertyRuntime=await folderTemplates.runtimeProfile(sourceCheck.templateRef);
   const generator=await import('./core/website-generator.mjs');
   const {generatePublishWebsite}=await import('./core/publish-workspace.mjs');
   const dependencies=await generator.inspectProjectDependencies({root:rootAtStart,templateOwnsLock:sourceCheck.templateOwnsLock});
   const repairLock=!!dependencies.incomplete?.length;
   const astroReady=dependencies.locked&&!repairLock&&await (async()=>{try{await (await import('node:fs/promises')).stat(join(rootAtStart,'node_modules/astro/package.json'));return !await switchCore.templateDependencyRefreshRequired(rootAtStart);}catch{return false;}})();
   if(!astroReady){
    // Dependency preparation is part of Generate; npm scripts are disabled.
    // The exact resulting build inputs still require explicit code approval.
    await generator.installProjectDependencies({root:rootAtStart,repairGeneratedLock:repairLock,onProgress:progress=>{if(mainWindow&&!mainWindow.isDestroyed())mainWindow.webContents.send('cbpm:export-progress',progress);}});
    await switchCore.verifyActiveTemplateSource({root:rootAtStart,template:loaded.template,library:folderTemplates});
    await switchCore.recordTemplateDependencyRefresh(rootAtStart);
   }

   lastExport=null;lastExportInfo=null;
   lifecycle.report({detail:'Kontrollerer lokale mediefiler'});await storage.prepareSavedProjectMedia(loaded);
   const generated=await generatePublishWebsite({
    root:rootAtStart,site:loaded.site,projectId:loaded.projectId,expectedRevision:loaded.revision,expectedTemplate:loaded.template,propertyRuntime,requireNativeProperty:true,webRoot,moduleRoot:activeAssistantModule?.root||null,assistantLibraryRoot:moduleLibrary(),analyticsPayload,securityPayload,universalPayloads,onSecurityReport:async result=>{localReport=result;await saveLocalReport(result.status==='BLOCK'?'blocked':'audit_complete');},confirmBuild,
    onProgress:progress=>{lifecycle.report({detail:progress.stage==='complete'?'Klargjør Publish og Backup':String(progress.message||progress.stage||'Genererer nettside')});if(mainWindow&&!mainWindow.isDestroyed())mainWindow.webContents.send('cbpm:export-progress',progress.stage==='complete'?{stage:'package',message:'Klargjør Publish og Backup …'}:progress);}
   });
   if(generated.universalReports?.length)for(const entry of generated.universalReports)if(entry.phase==='finalizeWebsite')for(const r of entry.records||[])if(r.type==='message'&&r.message.startsWith('SEO: lokal kontroll')&&entry.records.some(x=>x.type==='metric'&&['seo-duplicate-descriptions','seo-missing-descriptions'].includes(x.key)&&x.value>0))generated.warnings=[...(generated.warnings||[]),r.message];
   if(generated.universalReports?.length)try{await (await universalReports()).save(loaded.projectId,'generation',generated.universalReports);}catch{generated.warnings=[...(generated.warnings||[]),'Modulrapporten kunne ikke lagres lokalt.'];}
   const digests=generated.digests;
   if(localContext&&localReport)try{await saveLocalReport('export_complete',generated);}catch{generated.warnings=[...(generated.warnings||[]),'Website Security: lokal rapport kunne ikke knyttes til ferdig eksport.'];}
   lastExport=generated.publishPath;lastExportInfo={securityManifestDigest:generated.securityManifestDigest||null,templateRuntime:propertyRuntime?(await import('./core/template-property-runtime.mjs')).runtimeReference(propertyRuntime):null,universalRefs:generated.universalRefs||[],securityRef:generated.securityRef||null,analyticsRef:generated.analyticsPlan?.ref||null,analyticsPages:generated.analyticsPlan?.pages||null,analyticsRealEstate:generated.analyticsPlan?.realEstate===true,analyticsAssistant:generated.analyticsPlan?.assistant===true,analyticsConversion:generated.analyticsPlan?.conversion===true,analyticsFurniture:generated.analyticsPlan?.furniture===true,universalTest:generated.universalTest,root:rootAtStart,revision:JSON.stringify(loaded.site),savedDigest:loaded.revision,inputDigest:generated.inputFingerprint.digest,projectDigest:generated.inputFingerprint.projectDigest,publicZip:generated.zipPath,privateZip:generated.privateZipPath,webRoot:generated.webRoot,moduleRoot:activeAssistantModule?.root||null,digests};
   try{await workspace.recordPublication(rootAtStart,{kind:'export',outcome:'completed',digest:loaded.revision,inputDigest:lastExportInfo.projectDigest});}catch(error){generated.warnings=[...(generated.warnings||[]),'Eksporten er ferdig, men lokal publiseringshistorikk kunne ikke lagres: '+error.message];}
   return {...generated,project:state()};
  }catch(e){if(localContext)try{await saveLocalReport(localReport?.status==='BLOCK'?'blocked':'export_failed');}catch{}throw e;}finally{exportRunning=false;}
 }));
 handleAuthorized('wset:publication:connect',withAuthorization(async id=>{
  if(serverManager.isBusy()){lifecycle.report({state:'queued',detail:'I kø – venter på serveroverføring'});await serverManager.whenIdle();lifecycle.report({detail:'Fortsetter operasjonen'});}
  const status=serverManager.snapshot(),profile=status.profiles.find(p=>p.id===id);
  if(!profile)throw Error('Velg en tilgjengelig, konfigurert serverprofil.');
  if(status.connected){if(status.profileId===id)return true;throw Error('En annen serverprofil er allerede tilkoblet.');}
  if(profile.needsPassword)throw Error('Serverprofilen mangler lagret passord. Kontakt administrator.');
  await serverManager.connect(profile.id,false);return true;
 }));
 handleAuthorized('wset:publication:status',withAuthorization(async()=>{
  const {exportMatches}=await import('./core/project-integrity.mjs');
  let ready=false,moduleError=null;
  try{(await import('./core/hybrid-module-contract.mjs')).assertHybridDeploymentReady(loaded.site);const statusModule=await resolveBuildAssistant(loaded);ready=await publicationModulesCurrent(loaded,lastExportInfo)&&await exportMatches(lastExportInfo,loaded,statusModule?.root||null);}
  catch(error){moduleError=error.message||String(error);}
  const moduleChecks=[];if(ready)try{const store=await universalReports(),svc=await import('./core/universal-ui-service.mjs');for(const p of await resolveUniversal(loaded)){const m=JSON.parse(p.files.get('module.json'));if(!m.settingsLayout?.publicationSettings)continue;const data=await svc.modulePanelData({libraryRoot:moduleLibrary(),project:loaded,input:{id:m.id,projectId:loaded.projectId,ref:p.ref},store});moduleChecks.push({name:m.name,generation:data.reports.generation||null,afterPublish:data.reports.afterPublish||null});}}catch{}const server=serverManager.snapshot();if(!access.websiteEditor(accountProfile)){return {ready,moduleError:null,moduleChecks:[],webRoot:'www',server:{connected:server.connected,profileId:server.profileId,busy:server.busy,profiles:server.profiles.map(({id,name,protocol,host,port,accountRoot,webRoot,needsPassword})=>({id,name,protocol,host,port,accountRoot,webRoot,needsPassword})),queue:server.queue.map(({status})=>({status}))}};}return {ready,moduleError,moduleChecks,webRoot:lastExportInfo?.webRoot||'www',server:access.serverManager(accountProfile)?server:{connected:server.connected,profileId:server.profileId,busy:server.busy,profiles:server.profiles.map(({id,name,protocol,host,port,accountRoot,webRoot,needsPassword})=>({id,name,protocol,host,port,accountRoot,webRoot,needsPassword})),queue:server.queue.map(({status})=>({status}))}};
 }));
 // Read-only inventory in FTP: no upload until the user starts managed publication.
 const publicationFingerprint=entries=>{const h=createHash('sha256');for(const row of [...entries].sort((a,b)=>a.name.localeCompare(b.name))){h.update(row.name+'\0');h.update(createHash('sha256').update(row.bytes).digest('hex'));h.update('\n');}return h.digest('hex');};
 handleAuthorized('wset:publication:preview',withAuthorization(async request=>{
  const kind=typeof request==='string'?request:request?.kind;const selectedIds=typeof request==='string'?null:request?.selectedIds??null;
  if(kind!=='Furniture')throw Error('Ugyldig kategori.');
  if(exportRunning)throw Error('En eksport pågår.');
  const project=loaded;
  if(JSON.stringify(project.site)!==snapshot){const answer=await showConfirmation({type:'question',title:'Lagre prosjektet',message:'Lagre endringer før filklargjøring?',buttons:['Avbryt','Lagre og fortsett'],defaultId:0,cancelId:0});if(answer.response!==1)return null;await persistActiveProject(project);}
  const {furniturePlan}=await import('./core/server-publication.mjs');let result,plan,target=null;
   if(!project.contentOnly&&!project.site.sitePages?.some(x=>x.id==='furniture'&&x.enabled!==false))throw Error('Aktiver Møbler & interiør før overføring.');
   furnitureTargetPreview=null;target=await chooseFurnitureTarget(project);if(!target)return null;
   result=await (await import('./core/furniture-private-publication.mjs')).furnitureExportEntries({root:project.root,site:project.site,selectedIds,...target});
   plan=furniturePlan({result,accountRoot:'/wset-preview',webRoot:'www'});
  const prefix='storage/imports/Interior/Furniture/';
  const fingerprint=publicationFingerprint(result.entries);
  if(kind==='Furniture'&&project.contentOnly)furnitureTargetPreview={project,session:project.projectSession,target,fingerprint};
  return {kind,prefix,count:result.count||0,target:result.target,targetProject:target?.targetRoot?basename(target.targetRoot):undefined,selectedIds:result.selectedIds,files:plan.rows.filter(r=>r.type==='file').map(r=>({name:r.dest.slice(('/wset-preview/'+prefix).length),size:r.bytes.length,policy:r.policy})),fingerprint,pendingRemoval:!!plan.pendingRemoval,project:state()};
 }));
 handleAuthorized('wset:publication:start',withAuthorization(async input=>{
  const kind=input?.kind;if(!['website','Furniture','Rentals'].includes(kind))throw Error('Ugyldig publiseringstype.');
  if(serverManager.isBusy()){lifecycle.report({state:'queued',detail:'I kø – venter på serveroverføring'});await serverManager.whenIdle();lifecycle.report({detail:'Fortsetter operasjonen'});}const status=serverManager.snapshot();if(!status.connected||status.profileId!==input.profileId)throw Error('Koble til riktig serverprofil først.');
  if(!access.websiteEditor(accountProfile)||!access.serverManager(accountProfile)){const profile=status.profiles.find(p=>p.id===input.profileId);if(!profile||input.accountRoot!==profile.accountRoot||input.webRoot!==profile.webRoot)throw Error('Bruk den konfigurerte serverprofilens publiseringsmapper.');}
  const project=loaded;exportRunning=true;
  try{
   const {websitePlan,furniturePlan,rentalPlan}=await import('./core/server-publication.mjs');
   const expectedWeb=kind==='website'?lastExportInfo?.webRoot:input.webRoot;
   if(!expectedWeb)throw Error('Generer nettstedet først.');
   const canonicalAccount=await serverManager.resolveProvisionAccount(input.accountRoot,expectedWeb,input.profileId);
   if(loaded!==project)throw Error('Prosjektet er endret.');
   input={...input,accountRoot:canonicalAccount,webRoot:expectedWeb};
   let plan,analytics=null,verifyAnalytics=null,afterUniversalPublish=null,postPublication=null,postPublicationSummary=[];
   if(kind==='website'){
    (await import('./core/hybrid-module-contract.mjs')).assertHybridDeploymentReady(project.site);
    const activeAssistantModule=await resolveBuildAssistant(project);
    const {exportMatches}=await import('./core/project-integrity.mjs');
    if(!await publicationModulesCurrent(project,lastExportInfo)||!await exportMatches(lastExportInfo,project,activeAssistantModule?.root||null))throw Error('Nettstedseksporten mangler eller er utdatert. Generer nettsiden på nytt.');
    plan=await websitePlan({...lastExportInfo,propertyRuntime:lastExportInfo.templateRuntime?await (await import('./core/template-property-runtime.mjs')).resolveBackupPropertyRuntime(lastExportInfo,ref=>folderTemplates.runtimeProfile(ref)):null,accountRoot:input.accountRoot,requireNativeProperty:true});
    const payloads=await resolveUniversal(project);plan.moduleRefs=[...payloads.map(p=>p.ref),...(activeAssistantModule?.publisher?[{id:activeAssistantModule.id,version:activeAssistantModule.version,checksum:activeAssistantModule.checksum}]:[])];if(JSON.stringify(payloads.map(p=>p.ref))!==JSON.stringify(lastExportInfo.universalRefs||[]))throw Error('Modulversjon endret. Generer på nytt.');
    if(payloads.length){
     const {runUniversalHooks}=await import('./core/universal-publication.mjs');const site=structuredClone(project.site),projectId=project.projectId,pub=new Map(),priv=new Map();
     for(const row of plan.rows){if(row.type!=='file')continue;const base=row.private?plan.account:plan.web;const relative=row.dest.slice((base==='/'?'':base).length+1);(row.private?priv:pub).set(relative,row.bytes);}
     const before=await runUniversalHooks({site,payloads,phase:'beforePublish',pub,priv});if(before.length)await (await universalReports()).save(projectId,'beforePublish',before);
     let hookRecords=[],hooksComplete=false;
     afterUniversalPublish=async()=>{hookRecords=await runUniversalHooks({site,payloads,phase:'afterPublish',pub,priv,committed:true});if(hookRecords.length)await (await universalReports()).save(projectId,'afterPublish',hookRecords);hooksComplete=true;};
     const svc=await import('./core/private-provision-service.mjs'),candidates=svc.postPublicationCandidates(payloads);
     if(candidates.length){
      const origin=await analyticsSuggestedOrigin(project),siteAtStart=JSON.stringify(project.site),revision=project.revision;
      postPublicationSummary=candidates.map(c=>c.name+' – '+c.label+' ('+(origin||'domene mangler')+')');
      postPublication=async ({session,profile,plan,ready})=>{
       const isCurrent=()=>loaded===project&&project.revision===revision&&JSON.stringify(project.site)===siteAtStart;
       const vault=(await import('./core/universal-secret-store.mjs')).moduleSecretStore(join(app.getPath('userData'),'private-provision-secrets'),{encrypt:value=>{if(!secureAvailable())throw Error('Sikker nøkkellagring er ikke tilgjengelig.');return safeStorage.encryptString(value).toString('base64');},decrypt:value=>{if(!secureAvailable())throw Error('Sikker nøkkellagring er ikke tilgjengelig.');return safeStorage.decryptString(Buffer.from(value,'base64'));}},{validate:(await import('./core/private-provision-contract.mjs')).validPrivateSecret});
       await svc.runPostPublicationActions({candidates,libraryRoot:moduleLibrary(),project:{...project,site},plan,session,profile,origin,vault,ready:ready&&hooksComplete&&origin===await analyticsSuggestedOrigin(project),isCurrent,save:async records=>(await universalReports()).save(projectId,'afterPublish',[...hookRecords,...records])});
      };
     }
    }

    const enabled=project.site.websiteAnalytics?.enabled===true;const existingAnalyticsConnection=await analyticsProjectStatus(project);if(existingAnalyticsConnection.recoveredReportScopes)throw Error('Dette prosjektet har kun gjenopprettet rapporttilgang. Gjenopprett originalprosjektet før nettstedet publiseres.');if(existingAnalyticsConnection.recoveryRequired)throw Error('Lokal Analytics-nøkkel kan ikke åpnes. Gjenopprett Analytics-tilgang før publisering.');analytics={enabled,siteId:existingAnalyticsConnection.siteId||project.projectId};
    if(enabled){
     const profile=status.profiles.find(p=>p.id===input.profileId);if(profile?.protocol==='ftp')throw Error('Analytics krever en sikker SFTP- eller FTPS-serverprofil.');
     let connection=await analyticsWorkspace.status(project.projectId);
     if(!connection.configured){const origin=await analyticsSuggestedOrigin(project);if(!origin)throw Error('Registrer nettstedets HTTPS-domene under Innstillinger → Website Analytics (eller i nettstedets prosjektinformasjon).');
      const answer=await showConfirmation({type:'question',title:'Website Analytics',message:'Knytt Analytics til '+origin+'?',detail:'WSET oppretter en lokal lesenøkkel og installerer privat konfigurasjon ved publisering.',buttons:['Avbryt','Godkjenn'],defaultId:0,cancelId:0});if(answer.response!==1)return {started:false};await analyticsWorkspace.configure(project.projectId,origin);}
     analytics.config=await analyticsWorkspace.configuration(project.projectId,lastExportInfo.analyticsPages,true,lastExportInfo.analyticsRealEstate,lastExportInfo.analyticsAssistant,lastExportInfo.analyticsConversion,lastExportInfo.analyticsFurniture);
    }
    const scopes=enabled?['traffic',...(lastExportInfo.analyticsRealEstate?['real_estate']:[]),...(lastExportInfo.analyticsAssistant?['smart_assistant']:[]),...(lastExportInfo.analyticsConversion?['conversion']:[]),...(lastExportInfo.analyticsFurniture?['furniture']:[])]:[];
    verifyAnalytics=async setup=>{try{const result=setup.enabled?await analyticsWorkspace.verify(project.projectId,{securityCheck:true,backend:setup.backend,scopes}):await analyticsWorkspace.recordDisabled(project.projectId,setup.backend);if(result.state==='failed')void showConfirmation({type:'warning',title:'Website Analytics',message:'Nettsiden er publisert, men Analytics kunne ikke verifiseres.',detail:result.message+' Kontroller HTTPS-domenet, PHP/PDO og servertilgang. Test på nytt under Website Analytics.',buttons:['OK']}).catch(()=>{});}catch(error){void showConfirmation({type:'warning',title:'Website Analytics',message:'Nettsiden er publisert, men Analytics-status kunne ikke lagres.',detail:'Kontroller tilkoblingen under Website Analytics.',buttons:['OK']}).catch(()=>{});}};
   }else if(kind==='Rentals'){
    if(project.contentOnly||!project.site.sitePages?.some(p=>['rental-listings','rental-detail'].includes(p.id)&&p.enabled!==false))throw Error('Aktiver utleiekatalogen i nettsideprosjektet først.');
    if(!['sftp','ftps'].includes(status.profiles.find(p=>p.id===input.profileId)?.protocol))throw Error('Utleiekatalogen krever sikker SFTP eller FTPS.');
    if(JSON.stringify(project.site)!==snapshot)throw Error('Lagre prosjektet før utleieoverføring.');
    const data=await (await import('./core/rental-catalog.mjs')).readProjectRentalCatalogue(project.root);
    plan=rentalPlan({data,accountRoot:input.accountRoot,webRoot:input.webRoot});
   }else{
    if(JSON.stringify(project.site)!==snapshot){const answer=await showConfirmation({type:'question',message:'Lagre prosjektet før møbeloverføring?',buttons:['Avbryt','Lagre og fortsett'],defaultId:0,cancelId:0});if(answer.response!==1)return {started:false};}
    await persistActiveProject(project);
     const {furnitureExportEntries}=await import('./core/furniture-private-publication.mjs');
     if(!project.contentOnly&&!project.site.sitePages?.some(x=>x.id==='furniture'&&x.enabled!==false))throw Error('Aktiver Møbler & interiør før overføring.');
     if(project.contentOnly&&(!furnitureTargetPreview||furnitureTargetPreview.project!==project||furnitureTargetPreview.session!==project.projectSession||input.previewFingerprint!==furnitureTargetPreview.fingerprint))throw Error('Klargjør møbeloverføringen med valgt målprosjekt først.');
     const target=project.contentOnly?furnitureTargetPreview.target:{};
     const result=await furnitureExportEntries({root:project.root,site:project.site,selectedIds:input.selectedIds??null,...target});
     if(input.previewFingerprint&&input.previewFingerprint!==publicationFingerprint(result.entries))throw Error('Møbelinnholdet er endret siden klargjøring. Klargjør filene på nytt.');
     plan=furniturePlan({result,accountRoot:input.accountRoot,webRoot:input.webRoot});
   }
   // All supplier XML is handled by Importkø, regardless of source fetching mode.
   plan.rows=(await import('./core/property-service-publication.mjs')).isolateNativePublicationRows(plan);
   // Private SMTP configuration is injected into a verified SFTP/FTPS transaction,
   // not into either exported ZIP, WSET project source or its public manifest.
   const contactConfig=kind==='website'?await contactPrivateConfig(project):null;
   if(kind==='website'&&project.site.contactForm?.mode==='smtp')await (await contactVerification()).clear(project.projectId);
   const securityExport=kind==='website'?lastExportInfo:null,securityCtx=await import('./core/security-report-context.mjs'),securityProject={site:structuredClone(project.site),template:structuredClone(project.template),revision:project.revision};
   const publishedSecurity=kind==='website'&&project.site.websiteSecurity?.enabled===true?{origin:await analyticsSuggestedOrigin(project).catch(()=>null),locale:project.site.defaultLanguage,locales:project.site.languages.filter(l=>l.enabled!==false).map(l=>l.code),report:async result=>{const store=await securityReportStore();const target={profileId:input.profileId,accountRoot:plan.account,webRoot:plan.webRoot};await store.save(project.projectId,'server',securityCtx.bindSecurityReport({...target,...result},securityCtx.securityReportContext(securityProject,{kind:'server',moduleRef:securityExport?.securityRef,origin:result.origin,stage:'after_publication',exportInfo:securityExport,target})));if(result.state!=='verified')void showConfirmation({type:'warning',title:'Website Security',message:'Nettsiden er publisert, men serverbeskyttelsen er ikke verifisert.',detail:result.message+' Kontroller status under Website Security.',buttons:['OK']}).catch(()=>{});}}:null;
   await requireEditorLicense();access.assertPublication(accountProfile,kind);if(loaded!==project)throw Error('Prosjektet er endret.');
   return {...await serverManager.startPublication(plan,input.profileId,{enforceTarget:true,allowPropertyRecovery:false,publishedSecurity,securityPolicyApproval:kind==='website'?async descriptor=>(await import('./core/security-publication.mjs')).assertApprovedSecurityPolicy(moduleLibrary(),descriptor):null,digest:kind==='website'?lastExportInfo.savedDigest:undefined,inputDigest:kind==='website'?lastExportInfo.projectDigest:undefined,projectId:project.projectId,analytics,contactConfig,verifyAnalytics,afterUniversalPublish,postPublication,postPublicationSummary,verifySecurity:kind==='website'&&project.site.websiteSecurity?.enabled===true?async()=>{await verifyWebsiteSecurity(project,{exportInfo:securityExport,projectSnapshot:securityProject}).catch(()=>{});}:null}),project:state()};
  }finally{exportRunning=false;}
 }));
 handleAuthorized('cbpm:reveal-export',withAuthorization(async()=>{
  const error=await shell.openPath(await (await import('./core/safe-project-path.mjs')).safeProjectPath(loaded.root,'Publish',{kind:'directory'}));if(error)throw Error(error);
  return true;
 }));
 handleAuthorized('wset:publish:folder',withAuthorization(async(kind='Publish')=>{
  if(!['Publish','Backup','exports'].includes(kind))throw Error('Ugyldig mappe.');
  const path=await (await import('./core/safe-project-path.mjs')).safeProjectPath(loaded.root,kind,{kind:'directory',create:kind!=='exports'});const error=await shell.openPath(path);if(error)throw Error(error);return true;
 }));
 handleAuthorized('wset:publish:restore',withAuthorization(async()=>{
  if(serverManager.snapshot().busy){lifecycle.report({state:'queued',detail:'I kø – venter på serveroverføring'});await serverManager.whenIdle();lifecycle.report({detail:'Fortsetter operasjonen'});}
  const {safeProjectPath}=await import('./core/safe-project-path.mjs');
  const dir=await safeProjectPath(loaded.root,'Backup',{kind:'directory',create:true});
  const result=await dialog.showOpenDialog(mainWindow,nativeDialogOptions({title:'Velg tidligere publiseringsbackup',defaultPath:dir,properties:['openFile'],filters:[{name:'WSET publiseringsbackup',extensions:['zip']}]}));
  if(result.canceled||!result.filePaths.length)return null;
  const file=result.filePaths[0];if(dirname(file)!==dir)throw Error('Velg en backup fra dette prosjektets Backup-mappe.');
  const answer=await showConfirmation({type:'warning',title:'Gjenopprett publiseringsmappe',message:'Erstatt innholdet i Publish med valgt backup?',detail:'Det redigerbare prosjektet endres ikke. Direkte publisering krever ny generering. Tidligere backupfiler beholdes.',buttons:['Avbryt','Gjenopprett'],defaultId:0,cancelId:0});if(answer.response!==1)return null;
  const restored=await (await import('./core/publish-workspace.mjs')).restorePublishWorkspace({root:loaded.root,backupName:basename(file),projectId:loaded.projectId,requireNativeProperty:true,resolveTemplateRuntime:ref=>folderTemplates.runtimeProfile(ref)});lastExportInfo=null;lastExport=restored.publishPath;return restored;
 }));
 ipcMain.on('wset:workspace:preference',(event,action,key,value)=>{try{authorize(event);
  if(typeof key==='string'&&key.startsWith('wset-tasks-v1:')){access.need(accountProfile,loaded?.projectId,action==='get'?'tasks.read':'tasks.edit');if(!loaded||loaded.contentOnly||dirname(loaded.root)!==projectDirectory()||key!=='wset-tasks-v1:'+loaded.projectId)throw Error('Prosjektet er endret.');if(switchBusy||exportRunning)throw Error('Arbeidsområdet er opptatt.');if(action==='get')event.returnValue={value:preferences.getProjectTasks(loaded.root,loaded.projectId,key)};else if(action==='set')event.returnValue={value:preferences.setProjectTasks(loaded.root,loaded.projectId,key,value)};else throw Error('Ugyldig oppgaveoperasjon.');return;}
  if(!access.isAdmin(accountProfile)&&typeof key==='string'&&key.startsWith('wset-workspace-v1:')&&key!=='wset-workspace-v1:'+loaded?.projectId)throw Error('Prosjektet er ikke tildelt denne økten.');if(action==='get')event.returnValue={value:preferences.get(key)};else if(switchBusy||exportRunning)throw Error('Arbeidsområdet er opptatt.');else if(action==='import')event.returnValue={value:preferences.importValues(key)};else if(action==='set')event.returnValue={value:preferences.set(key,value)};else throw Error('Ugyldig innstillingsoperasjon.');}catch(e){event.returnValue={error:e.message};}});
 const resume=require('./core/update-resume.cjs');
 const runtimeDir=app.getPath('userData');
 // Every launch, including after updating, starts without an open project.
 try{await resume.clear(runtimeDir);}catch(e){console.warn('Kunne ikke fjerne tidligere oppstartsmarkør:',e.message);}
 const {createApplicationUpdater,createUpdateConfirmation,isApplicationUpdateEnabled}=require('./core/application-updater.cjs');
 const updateConfirmation=createUpdateConfirmation({send:payload=>{
  if(!mainWindow||mainWindow.isDestroyed()||mainWindow.webContents.isDestroyed())throw Error('WSET-vinduet er ikke tilgjengelig.');
  mainWindow.webContents.send('wset:update:confirm',payload);
 }});
 mainWindow.webContents.on('render-process-gone',()=>updateConfirmation.cancel());
 mainWindow.webContents.on('destroyed',()=>updateConfirmation.cancel());
 mainWindow.webContents.on('did-start-navigation',(event,_url,inPlace,isMainFrame)=>{if((event.isMainFrame??isMainFrame)&&!(event.isSameDocument??inPlace))updateConfirmation.cancel();});
 let updater=null,updateEnabled=isApplicationUpdateEnabled({isPackaged:app.isPackaged,platform:process.platform,channel:releaseLicense.channel});
 if(updateEnabled){try{updater=new (require('electron-updater').NsisUpdater)();}catch(e){console.warn('Oppdateringsmotor:',e.message);updateEnabled=false;}}
 applicationUpdater=createApplicationUpdater({current:app.getVersion(),enabled:updateEnabled,updater,
  onState:value=>{if(mainWindow&&!mainWindow.isDestroyed())mainWindow.webContents.send('wset:update:state',value);},
  guard:async()=>{if(criticalOperation()||switchPlan)throw Error('Fullfør pågående operasjoner, malbytte og koble fra eiendomsserveren før oppdatering.');await checkWorkspaceRoot(workspace.state().root);},
  confirm:async c=>{
   const project=loaded,dirty=!!project&&JSON.stringify(project.site)!==snapshot;
   const choice=await updateConfirmation.request({current:app.getVersion(),version:c.version,dirty});
   if(choice==='cancel')return false;
   if(loaded!==project)throw Error('Prosjektet er endret. Kontroller oppdateringen på nytt.');
   if(dirty&&choice==='save'){await requireEditorLicense();await persistActiveProject(project);}
   return true;
  },
  beforeInstall:async c=>{updatePreparing=true;clearInterval(libraryTimer);while(libraryScanning)await new Promise(r=>setTimeout(r,50));await gallerySessions.close();await resume.clear(runtimeDir);galleryShutdown=true;updateQuit=true;},
  recover:async()=>{if(!updatePreparing)return;updatePreparing=false;updateQuit=false;galleryShutdown=false,translationShutdown=false;await resume.clear(runtimeDir);libraryTimer=setInterval(()=>{if(licensedEditor())void syncLibrary();},30000);libraryTimer.unref?.();}
 });
 ipcMain.handle('wset:update:status',event=>{authorizeSender(event);return applicationUpdater.status();});
 ipcMain.handle('wset:update:check',event=>{authorizeSender(event);return applicationUpdater.check();});
 ipcMain.handle('wset:update:install',event=>{authorizeSender(event);if(lifecycle.isClosing())throw Error('WSET avsluttes.');return applicationUpdater.install();});
 ipcMain.handle('wset:update:confirm-reply',(event,input)=>{authorizeSender(event);return updateConfirmation.reply(input);});
 // Recent project is restored only after successful license authentication.
 await mainWindow.loadFile(join(__dirname,'ui/index.html'));
 const licenseTimer=setInterval(()=>{if(!accountClient?.local||accountBusy||updatePreparing)return;void requireEditorLicense().then(async a=>{if(!accountBusy&&!lifecycle.isClosing()&&!updatePreparing&&!syncJob&&Date.now()>=syncRetryAt&&(Date.now()>=a.nextSyncAt||packageRetryAt&&Date.now()>=packageRetryAt))await syncAll();}).catch(e=>console.warn('Lisenssynkronisering:',e.message));},30000);licenseTimer.unref?.();mainWindow.once('closed',()=>clearInterval(licenseTimer));
 let supplierPolling=false;
 const supplierTimer=setInterval(()=>{if(supplierPolling||psConnectionChanging||lifecycle.isClosing()||!licensedEditor()||accountBusy||!loaded||loaded.contentOnly||switchBusy||updatePreparing||!psCurrent())return;const project=loaded,actor=accountProfile?.user?.id,client=psCurrent();const current=()=>loaded===project&&accountProfile?.user?.id===actor&&psCurrent()===client&&licensedEditor()&&!psConnectionChanging&&!switchBusy&&!updatePreparing&&!lifecycle.isClosing();supplierPolling=true;void lifecycle.run('property-service-scheduled',()=>operations.run('property',async()=>{if(!current())return;await requireEditorLicense();if(!current())return;await psRequire('properties.edit','feeds.sync','feeds.read','properties.price.edit','properties.publish');const mod=await import('./core/property-service-client.mjs');const f=await client.request('feeds');for(const feed of mod.dueWsetFeeds(f.items||[])){if(!current())break;try{access.assertPublication(accountProfile,mod.validCategory(feed.category));const policy=await client.request('price-policy',{query:{id:feed.feed_id}});if(policy.policy_current&&policy.badge_enabled)await psRequire('properties.badges.edit');psWrites++;inFlight++;try{await client.request('feed-refresh',{method:'POST',body:{operation_id:randomUUID(),feed_id:feed.feed_id,expected_revision:String(feed.config_revision),trigger:'wset'}});}finally{psWrites--;inFlight--;}}catch(e){console.warn('Property Service: innhenting ikke bekreftet for leverandør '+feed.feed_id);}}})).catch(()=>console.warn('Property Service: automatisk oppdatering ble ikke bekreftet.')).finally(()=>{supplierPolling=false;});},60000);supplierTimer.unref?.();mainWindow.once('closed',()=>clearInterval(supplierTimer));
 libraryTimer=setInterval(()=>{if(licensedEditor())void syncLibrary();},30000);libraryTimer.unref?.();
 if(updateEnabled){setTimeout(()=>void applicationUpdater.check(),2500).unref?.();updateTimer=setInterval(()=>void applicationUpdater.check(),30*60*1000);updateTimer.unref?.();}
 closeHandlerReady=true;
 mainWindow.webContents.on('will-prevent-unload',()=>{if(shutdown.approved()&&!updateQuit){shutdown.veto();void showConfirmation({title:'Ulagrede endringer',message:'Fullfør lagring eller forkast ulagrede endringer før du avslutter WSET.',buttons:['Tilbake til WSET'],cancelId:0}).catch(()=>{});}});
 mainWindow.on('query-session-end',event=>{if(!updateQuit&&!shutdown.approved()&&(criticalOperation()||unsavedUserChanges())){event.preventDefault();void desktopLifecycle.quit();}});
 mainWindow.on('session-end',()=>{updateQuit=true;});
 app.on('before-quit',event=>{if(!updateQuit&&!shutdown?.approved()&&mainWindow&&!mainWindow.isDestroyed()){event.preventDefault();void desktopLifecycle.quit();}});
}
async function smokePackagedApp(){
 try{
  if(packagedWindows&&app.getLocale()!==chromiumUILocale)throw Error('Chromium locale mismatch: '+app.getLocale()+' expected '+chromiumUILocale);
  await require('sharp')({create:{width:2,height:2,channels:3,background:'#ffffff'}}).png().toBuffer();
  if(typeof require('electron-updater').NsisUpdater!=='function')throw Error('Updater library missing');
  if(typeof require('ssh2').Client!=='function'||typeof require('basic-ftp').Client!=='function')throw Error('Server libraries missing');
  for(const name of ['js','css'])await readFile(join(editorRoot,'node_modules','maplibre-gl','dist','maplibre-gl.'+name));
  for(const file of ['@xterm/xterm/lib/xterm.js','@xterm/xterm/css/xterm.css','@xterm/addon-fit/lib/addon-fit.js'])await readFile(join(editorRoot,'node_modules',file));
  await import('./core/renderer-runtime.mjs');await readFile(join(__dirname,'ui/index.html'));
  if(packagedWindows){const config=await readFile(join(process.resourcesPath,'app-update.yml'),'utf8');for(const [key,value] of Object.entries({provider:'github',owner:'rengelse',repo:'WSET',channel:'latest'}))if(!new RegExp('^'+key+':\\s*'+value+'\\s*$', 'm').test(config))throw Error('Invalid packaged update feed: '+key);if((await readFile(join(process.resourcesPath,'wset-install-owner.txt'),'utf8')).trim()!==packaging.APP_ID)throw Error('Missing installation marker');}
  app.exit(0);
 }catch(error){console.error('Packaged WSET smoke:',error);app.exit(1);}
}
if(packagingSmoke)app.whenReady().then(smokePackagedApp);else if(!app.requestSingleInstanceLock())app.exit(0);else {app.on('second-instance',revealDesktop);app.on('activate',revealDesktop);app.whenReady().then(start).catch(error=>{dialog.showErrorBox(nativeLabel('WSET kunne ikke starte'),String(error.stack||error));app.exit(1)});}
app.on('will-quit',()=>{try{tray?.destroy();}catch{}tray=null;});
app.on('window-all-closed',()=>{app.quit()});
app.on('before-quit',event=>{if(closeHandlerReady&&!updateQuit&&!shutdown?.approved()&&mainWindow&&!mainWindow.isDestroyed()){event.preventDefault();return;}if(applicationUpdater?.isLocked()&&!updateQuit){event.preventDefault();return;}if(!updateQuit&&criticalOperation()){event.preventDefault();return;}clearInterval(updateTimer);clearInterval(libraryTimer);if(gallerySessions&&!galleryShutdown){event.preventDefault();galleryShutdown=true;gallerySessions.close().then(()=>switchCore.disposeTemplateSwitch(switchPlan,switchJournal)).catch(e=>console.warn('Gallery cleanup:',e.message)).finally(()=>app.quit());return;}if(translationService&&!translationShutdown){event.preventDefault();translationShutdown=true;translationService.close().catch(e=>console.warn('Translation cleanup:',e.message)).finally(()=>app.quit());return;}if(serverManager&&!serverShutdown){event.preventDefault();serverShutdown=true;serverManager.close().catch(e=>console.warn('Server cleanup:',e.message)).finally(()=>app.quit());return;}preview?.close().catch(()=>{})});
