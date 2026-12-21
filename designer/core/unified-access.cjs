'use strict';
const {active}=require('./license-enforcement.cjs');
const {protectedAction}=require('./project-workspace-access.cjs');
const valid=a=>active(a)&&a.universalLocal===true&&a.user.system===false;
const projectManager=a=>valid(a)&&a.features?.includes('project.manage')===true;
const websiteEditor=a=>projectManager(a)&&a.features?.includes('website.edit')===true;
const serverManager=a=>projectManager(a)&&a.features?.includes('server.manage')===true;
const publicationRights=Object.freeze({New:'publish.newbuild',Existing:'publish.resale',Furniture:'publish.furniture',Rentals:'publish.rental'});
const publicationRight=kind=>typeof kind==='string'&&Object.hasOwn(publicationRights,kind)?publicationRights[kind]:null;
const canPublish=(a,kind)=>kind==='website'?websiteEditor(a):projectManager(a)&&!!publicationRight(kind)&&a.features?.includes(publicationRight(kind))===true;
function assertPublication(a,kind){if(kind!=='website'&&!publicationRight(kind))throw Error('Ugyldig publiseringstype.');if(!canPublish(a,kind))throw Error('Mangler lisensrettighet: '+(kind==='website'?'website.edit':publicationRight(kind)));}
const isAdmin=projectManager; // compatibility name for the existing local workspace handlers; not a server administrator
const canUseEditor=valid;
const projectExporter=a=>projectManager(a)&&a.features?.includes('project.export')===true;
const templateAccess=a=>websiteEditor(a)&&!!a.templates?.length;
const editingRight=r=>r.startsWith('website.')||['templates.manage','business.configure','translations.edit'].includes(r);
const feature=(a,r)=>projectManager(a)&&a.features?.includes(r)===true;
const moduleConfigRight=id=>`module.${id}.configure`;
const moduleAssigned=(a,id)=>projectManager(a)&&a.modules?.includes(id)===true;
const moduleCanConfigure=(a,id)=>moduleAssigned(a,id)&&feature(a,moduleConfigRight(id));
const moduleCanRead=(a,id)=>moduleAssigned(a,id)&&(id==='website-analytics'?(feature(a,'analytics.read')||moduleCanConfigure(a,id)):id==='translation-engine'?(websiteEditor(a)||moduleCanConfigure(a,id)):moduleCanConfigure(a,id));
const explicitRights=new Set(['project.admin','properties.edit','furniture.edit','media.edit','contact.configure','feeds.configure','analytics.read','modules.manage']);
const moduleRight=(a,r)=>r.startsWith('module.')||explicitRights.has(r)?feature(a,r):r==='modules.configure'?feature(a,'modules.manage'):true;
const analyticsReadRoutes=new Set(['status','cached','sync','csv','notes','report','report-history','report-open','report-copy','campaign']);
function moduleOperation(c,args=[]){if(c.startsWith('wset:analytics:'))return analyticsReadRoutes.has(c.split(':').at(-1))?'read':['recover','provision'].includes(c.split(':').at(-1))?'deploy':'configure';if(c.startsWith('wset:security:'))return c.endsWith(':provision')?'deploy':'configure';if(c.startsWith('wset:translation:'))return /:(?:status|content|translate|warm|download-status)$/.test(c)?'read':c.endsWith(':install')?'deploy':'configure';if(c.startsWith('wset:modules:'))return /:(?:deployment|private-provision)$/.test(c)?'deploy':'configure';return 'configure';}
function contentRight(c,args=[]){
 if(c==='cbpm:change'){const cmd=args[0]||{},a=String(cmd.action||'');if(a==='contact:update')return 'contact.configure';if(a.startsWith('property-draft:')||a.startsWith('property-marking:')||a.startsWith('property-fields:')||a.startsWith('property-development:'))return 'properties.edit';if(a.startsWith('furniture:'))return 'furniture.edit';if(a.startsWith('media:')&&!protectedAction(c,args))return 'media.edit';}
 if(c==='wset:templates:create'||c==='cbpm:open')return 'project.admin';
 if(c.startsWith('wset:contact:'))return 'contact.configure';

 if(/^wset:property:address-(?:search|select|reverse)$/.test(c))return 'properties.edit';
 if(c.startsWith('wset:furniture:'))return 'furniture.edit';
 if(c==='wset:rental:database')return 'properties.edit';
 if(/^(?:cbpm:media:|wset:media:)/.test(c)||c==='wset:hero-video:import'&&args[0]?.libraryOnly===true)return 'media.edit';
 if(/^wset:(?:dashboard:(?:backup|recover|media-cleanup|repair-save|update|archive|delete)|lifecycle:(?:update|validate)|project:import-zip|workspace:choose)$/.test(c)||c==='cbpm:saveAs')return 'project.admin';
 return null;
}
const can=(a,id,...rights)=>projectManager(a)&&rights.every(r=>(r!=='server.manage'||serverManager(a))&&(!editingRight(r)||websiteEditor(a))&&moduleRight(a,r)&&(!r.startsWith('analytics.')||moduleAssigned(a,'website-analytics')));
const canProject=(a,id)=>projectManager(a)&&typeof id==='string'&&id.length>0;
const grant=(a,id)=>valid(a)?{id,moduleAssignments:(a.modules||[]).map(id=>({id,rights:[...(moduleCanRead(a,id)?['read','invoke']:[]),...(moduleCanConfigure(a,id)?['configure']:[])]}))}:null;
function need(a,id,...r){if(!can(a,id,...r))throw Error('Mangler lisensrettighet: '+r.join(', '));}
function requireProject(a,id){if(!canProject(a,id))throw Error('Administrere prosjektet er ikke inkludert i lisensen.');}
function filterProjects(a,result){if(!valid(a))throw Error('Logg inn med aktiv WSET-lisens.');return projectManager(a)?result:{...result,items:[],issues:[]};}
const manual=new Set(['wset:assistant:import','wset:modules:change-website','wset:modules:change-program','wset:modules:archive-version','wset:modules:delete-archived','wset:modules:approve-archive','wset:templates:import']);
const withoutProject=new Set(['cbpm:state','cbpm:projects:recent','wset:workspace:status','wset:workspace:projects','wset:dashboard:list','wset:dashboard:covers','wset:modules:catalog','wset:templates:list','wset:project-workspace:status','wset:project-workspace:lock','wset:project-workspace:touch','wset:server:status','wset:server:cancel']);
const editorRoutes=new Set(['wset:project-workspace:unlock','wset:dashboard:update','wset:dashboard:repair-save','wset:lifecycle:update','wset:templates:switch-cancel','wset:templates:backups','wset:publish:folder','cbpm:reveal-export','cbpm:language:choose-import']);
function requiresWebsiteEditor(channel,args=[]){
 if(editorRoutes.has(channel)||protectedAction(channel,args))return true;
 if(channel==='cbpm:change'){const action=args[0]?.action||'';return !/^(?:property-draft:|property-marking:|property-fields:|property-development:|furniture:|assistant:|contact:|media:)/.test(action);}

 return false;
}
function assertRoute(a,id,channel,args=[],{projectBound=false}={}){
 if(!valid(a))throw Error('Logg inn med aktiv WSET-lisens.');
 // Only the three address helpers remain in the former property namespaces.
 if(/^(?:cbpm:property:|wset:property:|wset:property-draft:)/.test(channel)&&!/^wset:property:address-(?:search|select|reverse)$/.test(channel))throw Error('Utgått eiendomsgrensesnitt. Bruk Property Service.');
 if(manual.has(channel))throw Error('Maler og moduler distribueres via License Manager.');
 if(projectBound)requireProject(a,id);
 if(!withoutProject.has(channel)&&!projectManager(a))throw Error('Administrere prosjektet er ikke inkludert i lisensen.');
 if(channel==='wset:rental:database'&&(!serverManager(a)||!feature(a,'project.admin')))throw Error('Prosjektadministrator med serverrettigheter kreves.');
 if(channel==='wset:server:shared-configuration'&&!feature(a,'project.admin'))throw Error('Prosjektadministrator kreves.');
 if(channel.startsWith('wset:server:')&&channel!=='wset:server:status'&&!serverManager(a))throw Error('Server / FTP er ikke inkludert i lisensen (server.manage).');
 const right=contentRight(channel,args);if(right&&!feature(a,right))throw Error('Mangler lisensrettighet: '+right);
 if(requiresWebsiteEditor(channel,args)&&!websiteEditor(a))throw Error('Redigere nettsider er ikke inkludert i lisensen.');
 const mod=moduleFor(channel)||(channel.startsWith('wset:modules:')&&channel!=='wset:modules:catalog'?args[0]?.id:null)||(channel==='cbpm:change'&&args[0]?.action?.startsWith('assistant:')?'smart-assistant':null);if(mod)assertModule(a,id,mod,moduleOperation(channel,args));
 if(['wset:publication:start','wset:publication:preview'].includes(channel))assertPublication(a,typeof args[0]==='string'?args[0]:args[0]?.kind);
 if(['wset:project:export-zip','wset:project:download-original'].includes(channel)){if(!projectExporter(a))throw Error('Eksportere komplett prosjekt er ikke inkludert i lisensen.');if(args[0]==='template'&&!websiteEditor(a))throw Error('Redigere nettsider er ikke inkludert i lisensen.');}
 if(['cbpm:saveAs','wset:dashboard:reveal','wset:workspace:reveal'].includes(channel)&&!projectExporter(a))throw Error('Eksportere komplett prosjekt er ikke inkludert i lisensen.');
 if(channel==='wset:workspace:choose'&&(!websiteEditor(a)||(args[1]!=='attach'&&!projectExporter(a))))throw Error('Flytting av komplett arbeidsområde krever redigering og eksportrettighet.');
 if(channel==='wset:dashboard:backup'&&args[1]===true&&!projectExporter(a))throw Error('Eksportere komplett prosjekt er ikke inkludert i lisensen.');
 if(['wset:templates:create','wset:templates:reveal','wset:templates:switch-prepare','wset:templates:switch-commit','wset:templates:preview-open','wset:templates:previews','wset:templates:compatibility'].includes(channel)&&!templateAccess(a))throw Error('Nettsidemal og redigeringsrettighet kreves.');
 if(['wset:project:import-zip','wset:dashboard:recover','cbpm:saveAs','wset:dashboard:archive','wset:dashboard:delete'].includes(channel)&&!websiteEditor(a))throw Error('Redigere nettsider er ikke inkludert i lisensen.');
}
const moduleFor=c=>c.startsWith('wset:analytics:')?'website-analytics':c.startsWith('wset:security:')?'website-security-production-protection':c.startsWith('wset:translation:')?'translation-engine':c==='wset:assistant:status'?'smart-assistant':null;
function assertModule(a,id,module,operation='invoke'){if(!moduleAssigned(a,module))throw Error('Modulen er ikke tildelt kontoen.');if(operation==='read'||operation==='invoke'){if(!moduleCanRead(a,module))throw Error('Mangler rettighet til å bruke modulen.');}else{if(!moduleCanConfigure(a,module))throw Error('Mangler lisensrettighet: '+moduleConfigRight(module));if(operation==='deploy'&&!feature(a,'modules.manage'))throw Error('Mangler lisensrettighet: modules.manage');}return grant(a,id).moduleAssignments.find(m=>m.id===module);}
module.exports={feature,moduleConfigRight,moduleAssigned,moduleCanConfigure,moduleCanRead,moduleOperation,contentRight,publicationRights,canPublish,assertPublication,websiteEditor,serverManager,projectManager,projectExporter,templateAccess,requiresWebsiteEditor,canUseEditor,isAdmin,grant,can,canProject,need,requireProject,filterProjects,assertRoute,assertModule,moduleFor,manual};
