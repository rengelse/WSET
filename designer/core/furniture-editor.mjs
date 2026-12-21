/** Native single-package editor for Furniture Service 1.2.0. Never distributes. */
import {randomUUID,createHash} from 'node:crypto';
import {applyFurnitureCommand} from './furniture-catalog.mjs';
import {catalogReferences,validateDatabaseCatalog} from './furniture-database.mjs';
import {imageBytes} from './rental-catalog.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const idPattern=/^[a-z][a-z0-9-]{1,95}$/;
const maxImage=15*1024*1024,maxTotal=80*1024*1024;
const packageRefs=p=>new Set([p.media?.cover,...(p.media?.gallery||[]),...(p.rooms||[]).flatMap(r=>(r.items||[]).map(i=>i.image))].filter(Boolean));
const supplierChoices=c=>c.suppliers.map(({id,name,status})=>({id,name,status}));
export function validateEditorRequest(input){
 if(input.action==='editor-discard'){if(Object.keys(input).some(k=>!['action','id','expectedRevision'].includes(k))||!idPattern.test(input.id||'')||!/^[a-f0-9]{64}$/.test(input.expectedRevision||''))throw Error('Ugyldig kladderevisjon eller pakke-ID.');return;}
 const allowed=input.action==='editor-open'?['action','id','expectedRevision']:['action','record','expectedRevision','images','isNew','newSupplier'];
 if(Object.keys(input).some(k=>!allowed.includes(k))||!(input.expectedRevision===null||/^[a-f0-9]{64}$/.test(input.expectedRevision||'')))throw Error('Ugyldig editorrevisjon. Oppdater registeret.');
 if(input.action==='editor-open'){if(input.id!==null&&!idPattern.test(input.id||''))throw Error('Ugyldig pakke-ID.');}
 else if(!input.record||!idPattern.test(input.record.id||'')||typeof input.isNew!=='boolean'||!Array.isArray(input.images)||input.images.length>500||typeof input.newSupplier!=='string'||input.newSupplier.length>120)throw Error('Ugyldig møbeljobb.');
}
function assertCurrent(remote,revision){if(remote.revision!==revision)throw Error('Registeret er endret. Oppdater og åpne jobben på nytt.');}
export async function openFurnitureEditor({remote,id,expectedRevision,client,recheck=async()=>{}}){
 assertCurrent(remote,expectedRevision);const suppliers=supplierChoices(remote.catalog);
 if(id===null)return {revision:remote.revision,isNew:true,suppliers,record:{id:'package-'+randomUUID(),slug:'',supplierId:'',status:'draft',category:'complete',title:{},summary:{},description:{},price:{kind:'request',currency:'EUR',amount:null,taxIncluded:false,deliveryIncluded:false,installationIncluded:false,validFrom:''},advisorId:'',bedrooms:0,propertyTypes:[],featured:false,isDemo:false,sortOrder:0,media:{cover:'',gallery:[]},highlights:[],rooms:[],options:[],delivery:{description:{},included:false},faq:[],linkedProperties:[]},images:[],published:false};
 const record=remote.catalog.packages.find(p=>p.id===id);if(!record)throw Error('Pakken finnes ikke i arbeidsregisteret.');const images=[];let total=0;
 for(const src of packageRefs(record)){await recheck();const asset=remote.assets[src],bytes=imageBytes(await client.download(asset),src);if(sha(bytes)!==asset.split('.')[0])throw Error('Kontrollsum avviker for serverbilde.');total+=bytes.length;if(total>maxTotal)throw Error('Pakkens bilder overskrider 80 MB.');images.push({src,base64:bytes.toString('base64')});}
 return {revision:remote.revision,isNew:false,suppliers,record,images,published:remote.publishedIds.includes(id)};
}
export function planFurnitureEdit({remote,record,expectedRevision,images,isNew,newSupplier='',site}){
 assertCurrent(remote,expectedRevision);const old=remote.catalog.packages.find(p=>p.id===record.id);
 if(isNew?!!old:!old)throw Error('Pakkens identitet er endret.');
 if(old&&((record.isDemo===true)!==(old.isDemo===true)||record.status!==old.status)||isNew&&(record.isDemo!==false||record.status!=='draft'))throw Error('DEMO- og publiseringsstatus kan ikke endres i editoren.');
 // Preserve existing languages even when disabled in the active project.
 const codes=new Set((site.languages||[]).map(l=>l.code));const collect=v=>{if(!v||typeof v!=='object')return;for(const [k,x] of Object.entries(v)){if(/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i.test(k)&&typeof x==='string')codes.add(k);else if(typeof x==='object')collect(x);}};collect(old);collect(record);
 let working={defaultLanguage:site.defaultLanguage||'no',languages:[...codes].map(code=>({code})),furnitureCatalog:structuredClone(remote.catalog)};
 const input=structuredClone(record);if(newSupplier.trim()){if(input.supplierId)throw Error('Velg eksisterende eller ny leverandør, ikke begge.');const id='supplier-'+randomUUID();working=applyFurnitureCommand(working,{action:'furniture:supplier:save',supplier:{id,name:newSupplier,status:'active'}},{allowIncomplete:true});input.supplierId=id;}
 working=applyFurnitureCommand(working,{action:'furniture:package:save',package:input},{allowIncomplete:true});const catalog=validateDatabaseCatalog(working.furnitureCatalog),normalized=catalog.packages.find(p=>p.id===record.id);
 const refs=packageRefs(normalized),assets={},uploads=new Map();let total=0;
 for(const row of images){if(!row||typeof row.src!=='string'||!refs.has(row.src)||Object.hasOwn(remote.assets,row.src)||uploads.has(row.src)||typeof row.base64!=='string'||row.base64.length>Math.ceil(maxImage/3)*4||row.base64.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(row.base64))throw Error('Ugyldig eller eksisterende bildefil.');const bytes=imageBytes(Buffer.from(row.base64,'base64'),row.src);total+=bytes.length;if(total>maxTotal)throw Error('Nye bilder overskrider 80 MB.');uploads.set(row.src,{bytes,asset:sha(bytes)+'.'+row.src.split('.').at(-1)});}
 for(const src of catalogReferences(catalog).keys()){if(uploads.has(src))assets[src]=uploads.get(src).asset;else if(Object.hasOwn(remote.assets,src))assets[src]=remote.assets[src];else throw Error('Mangler bilde: '+src);}
 return {catalog,assets,uploads,expectedRevision,publishIds:[],record:normalized,suppliers:supplierChoices(catalog)};
}
export async function saveFurnitureEditor({remote,client,recheck=async()=>{},...input}){
 const plan=planFurnitureEdit({remote,...input});const seen=new Set();for(const {asset,bytes} of plan.uploads.values()){if(seen.has(asset))continue;await recheck();await client.upload(asset,bytes);seen.add(asset);}await recheck();const result=await client.commit({catalog:plan.catalog,assets:plan.assets,expectedRevision:plan.expectedRevision,publishIds:[]});await recheck();return {revision:result.revision,id:plan.record.id,record:plan.record,suppliers:plan.suppliers,published:result.publishedIds.includes(plan.record.id)};
}

/** Remove only one unpublished, non-demo package. Preserve other packages, suppliers and shared media. */
export function planFurnitureDiscard({remote,id,expectedRevision}){
 assertCurrent(remote,expectedRevision);const old=remote.catalog.packages.find(p=>p.id===id);
 if(!old||old.isDemo||remote.publishedIds.includes(id))throw Error('Kun upubliserte, ordinære utkast kan slettes.');
 const catalog=validateDatabaseCatalog({...structuredClone(remote.catalog),packages:remote.catalog.packages.filter(p=>p.id!==id)}),assets={};
 for(const src of catalogReferences(catalog).keys()){if(!Object.hasOwn(remote.assets,src))throw Error('Mangler bilde: '+src);assets[src]=remote.assets[src];}
 return {catalog,assets,expectedRevision,publishIds:[]};
}
export async function discardFurnitureEditor({remote,client,recheck=async()=>{},id,expectedRevision}){const plan=planFurnitureDiscard({remote,id,expectedRevision});await recheck();const result=await client.commit(plan);await recheck();return {revision:result.revision,id};}
