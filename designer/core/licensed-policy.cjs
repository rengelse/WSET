'use strict';
// Versioned server contract. Profile labels are display metadata, never authorization rules.
const catalogue=Object.freeze(Object.fromEntries(Object.entries({overview:['read'],tasks:['read','edit'],notifications:['read','mark'],properties:['read','edit','price.edit','badges.edit','create','publish','hide','delete','export'],imports:['read','approve','reject','link','draft'],feeds:['read','sync','configure','automation.configure','import'],furniture:['read','edit','publish'],media:['read','edit','publish'],translations:['read','edit'],analytics:['read'],modules:['read','configure','use'],business:['configure'],contact:['configure'],backup:['create','restore'],website:['edit','configure','publish','languages.configure','seo.configure'],templates:['read','manage'],server:['manage'],projects:['read','create','delete'],audit:['read']}).flatMap(([area,actions])=>actions.map(a=>[area+'.'+a,area]))));
const object=x=>x&&typeof x==='object'&&!Array.isArray(x);
const id=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(x);
const moduleId=x=>typeof x==='string'&&/^[a-z][a-z0-9-]{1,60}$/.test(x);
const legacy={'property.read':'properties.read','property.edit':'properties.edit','property.publish':'properties.publish','feed.read':'feeds.read'};
function normalizeAccount(data){
 if(!object(data)||!Array.isArray(data.projects))throw Error('Ugyldig prosjektliste.');
 if(data.accessPolicy===undefined)return data; // old server enforces its own narrower contract
 if(!object(data.user)||!id(data.user.id)||data.license?.active!==true||data.license?.program!=='wset')throw Error('Ugyldig lisensiert økt.');
 const p=data.accessPolicy;if(!object(p)||p.version!==1||p.program!=='wset'||!Array.isArray(p.projects)||typeof p.profile!=='string'||!p.profile.trim()||p.profile.length>100)throw Error('Ukjent rettighetskontrakt.');
 const accountIds=new Set();for(const x of data.projects){if(!object(x)||!id(x.id)||accountIds.has(x.id))throw Error('Ugyldig prosjektliste.');accountIds.add(x.id);}
 const seen=new Set();for(const x of p.projects){if(!object(x)||!id(x.id)||seen.has(x.id)||!Array.isArray(x.permissions)||x.permissions.some(r=>typeof r!=='string')||!Array.isArray(x.modules))throw Error('Ugyldige prosjektrettigheter.');seen.add(x.id);const mods=new Set();for(const m of x.modules){if(!object(m)||!moduleId(m.id)||mods.has(m.id)||typeof m.version!=='string'||!/^[0-9][0-9A-Za-z.-]{0,63}$/.test(m.version)||!/^[a-f0-9]{64}$/.test(m.sha256)||typeof m.signature!=='string'||m.signature.length>2048||typeof m.keyId!=='string'||!id(m.keyId)||!/^\d+\.\d+\.\d+$/.test(m.minCore||'')||(m.maxCore!=null&&!/^\d+\.\d+\.\d+$/.test(m.maxCore))||!Array.isArray(m.dependencies)||m.dependencies.some(d=>!object(d)||!moduleId(d.id)||typeof d.version!=='string'||!/^\d[0-9A-Za-z.-]{0,63}$/.test(d.version))||!Array.isArray(m.rights)||m.rights.some(r=>!['read','configure','invoke'].includes(r))||new Set(m.dependencies.map(d=>d.id)).size!==m.dependencies.length||!Number.isSafeInteger(m.size)||m.size<1||m.size>80*1024*1024)throw Error('Ugyldig modultildeling.');mods.add(m.id);}}
 const projects=data.projects.filter(x=>seen.has(x.id)).map(x=>{const rule=p.projects.find(y=>y.id===x.id);const permissions=[...new Set(rule.permissions.filter(r=>Object.hasOwn(catalogue,r)))];const rights=Object.keys(legacy).filter(r=>permissions.includes(legacy[r]));return {...x,permissions,rights,moduleAssignments:rule.modules.map(m=>({...m}))};});
 // Never grant projects absent from the authenticated account's project list.
 return {...data,projects,accessPolicy:{version:1,program:'wset',profile:p.profile}};
}
function assertAction(account,action,projectId,input={}){
 if(!account?.accessPolicy)throw Error('Rettighetskontrakten mangler.');
 if(action==='me'||action==='password.change')return;
 const p=account.projects.find(x=>x.id===projectId);if(!p)throw Error('Prosjekt ikke tilgjengelig.');const need=(...r)=>{if(!r.every(x=>p.permissions.includes(x)))throw Error('Mangler rettighet: '+r.join(', '));};
 if(action==='project.audit'){need('audit.read');return;}
 if(action==='module.package'||action==='module.sync'){if(action==='module.sync')need('modules.read');if(action==='module.package'&&!p.moduleAssignments.some(m=>m.id===input.id&&m.version===input.version&&m.sha256===input.sha256))throw Error('Modulen er ikke tildelt prosjektet.');return;}
 if(action==='draft.list'){need('properties.read');return;}
 if(action==='draft.decide'){need('properties.read','properties.publish');return;}
 const fields=d=>{if(!object(d)||Object.keys(d).some(k=>!['id','revision','price','descriptions','badges'].includes(k)))throw Error('Ugyldig boligdata.');if(Object.hasOwn(d,'price'))need('properties.price.edit');if(Object.hasOwn(d,'descriptions'))need('properties.edit');if(Object.hasOwn(d,'badges'))need('properties.badges.edit');};
 if(action==='draft.submit'){need('properties.read');fields(input);return;}
 if(action==='property'){const d=input.data??{};switch(input.op){case 'list':case 'get':need('properties.read');return;case 'url-feed-status':need('feeds.read');return;case 'save':need('properties.read','properties.publish');fields(d);return;case 'status':need('properties.read','properties.publish');if(['unpublish','archive'].includes(d.action))need('properties.hide');else if(d.action!=='publish')throw Error('Ukjent boligstatus.');return;default:throw Error('Ukjent boligoperasjon.');}}
 if(action==='workspace.action'){if(!object(input)||!Object.hasOwn(catalogue,input.permission)||!Object.hasOwn(workspaceOperations,input.operation)||workspaceOperations[input.operation]!==input.permission)throw Error('Ukjent arbeidsoperasjon.');need(input.permission);return;}
 if(action==='module.invoke'){need('modules.use');if(!p.moduleAssignments.some(m=>m.id===input.id&&m.rights.includes(input.operation))||!['read','configure','invoke'].includes(input.operation))throw Error('Modulen er ikke tildelt.');if(input.operation==='configure')need('modules.configure');return;}
 
 throw Error('Operasjonen er ikke tillatt i kundearbeidsområdet.');
}
const workspaceOperations=Object.freeze(Object.fromEntries(Object.keys(catalogue).map(p=>[p,p])));
module.exports={catalogue,workspaceOperations,normalizeAccount,assertAction};
