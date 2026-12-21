/** Native single-record editor. No local manifest or public distribution in this path. */
import {randomUUID,createHash} from 'node:crypto';
import {imageBytes,RENTAL_FORMAT} from './rental-catalog.mjs';
import {validateDatabaseCatalog,catalogReferences} from './rental-database.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const idPattern=/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/;
const revisionPattern=/^[a-f0-9]{64}$/;
const maxImage=15*1024*1024,maxTotal=80*1024*1024;
export function validateEditorRequest(input){
 if(input.action==='editor-discard'){if(Object.keys(input).some(k=>!['action','id','expectedRevision'].includes(k))||!idPattern.test(input.id||'')||!revisionPattern.test(input.expectedRevision||''))throw Error('Ugyldig kladderevisjon eller bolig-ID.');return;}
 const allowed=input.action==='editor-open'?['action','id','expectedRevision']:['action','record','expectedRevision','images','isNew'];
 if(Object.keys(input).some(k=>!allowed.includes(k))||!(input.expectedRevision===null||revisionPattern.test(input.expectedRevision||'')))throw Error('Ugyldig editorrevisjon. Oppdater registeret.');
 if(input.action==='editor-open'){if(input.id!==null&&!idPattern.test(input.id||''))throw Error('Ugyldig bolig-ID.');}
 else if(!input.record||typeof input.isNew!=='boolean'||!Array.isArray(input.images)||input.images.length>51)throw Error('Ugyldig utleiejobb.');
}
function assertCurrent(remote,revision){if(remote.revision!==revision)throw Error('Registeret er endret. Oppdater og åpne jobben på nytt.');}
export async function openRentalEditor({remote,id,expectedRevision,client,recheck=async()=>{}}){
 assertCurrent(remote,expectedRevision);
 if(id===null)return {revision:remote.revision,isNew:true,record:{id:randomUUID(),slug:'',reference:'',isDemo:false,status:'draft',title:{},description:{},type:'',town:'',province:'',country:'',guests:2,beds:1,baths:1,areaM2:null,price:{currency:'EUR',unit:'night',from:null},media:{cover:'',gallery:[]},amenities:[],houseRules:{}},images:[]};
 const record=remote.catalog.rentals.find(r=>r.id===id);if(!record)throw Error('Boligen finnes ikke i arbeidsregisteret.');
 const images=[];let total=0;
 for(const src of new Set([record.media.cover,...record.media.gallery].filter(Boolean))){await recheck();const asset=remote.assets[src],bytes=imageBytes(await client.download(asset),src);if(sha(bytes)!==asset.split('.')[0])throw Error('Kontrollsum avviker for serverbilde.');total+=bytes.length;if(total>maxTotal)throw Error('Boligens bilder overskrider 80 MB.');images.push({src,base64:bytes.toString('base64')});}
 return {revision:remote.revision,isNew:false,record,images,published:remote.publishedIds.includes(id)};
}
/** Preserve every other record and asset. Existing DEMO identity and status cannot be modified here. */
export function planRentalEdit({remote,record,expectedRevision,images,isNew}){
 assertCurrent(remote,expectedRevision);const old=remote.catalog.rentals.find(r=>r.id===record.id);
 if(isNew?!!old:!old)throw Error('Boligens identitet er endret.');
 if(old&&(record.isDemo!==old.isDemo||record.status!==old.status)||isNew&&(record.isDemo!==false||record.status!=='draft'))throw Error('DEMO- og publiseringsstatus kan ikke endres i editoren.');
 const catalog=validateDatabaseCatalog({format:RENTAL_FORMAT,version:1,rentals:isNew?[...remote.catalog.rentals,record]:remote.catalog.rentals.map(r=>r.id===record.id?record:r)});
 const normalized=catalog.rentals.find(r=>r.id===record.id),refs=new Set([normalized.media.cover,...normalized.media.gallery].filter(Boolean)),assets={},uploads=new Map();let total=0;
 for(const row of images){if(!row||typeof row.src!=='string'||!refs.has(row.src)||Object.hasOwn(remote.assets,row.src)||uploads.has(row.src)||typeof row.base64!=='string'||row.base64.length>Math.ceil(maxImage/3)*4||row.base64.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(row.base64))throw Error('Ugyldig eller eksisterende bildefil.');const bytes=imageBytes(Buffer.from(row.base64,'base64'),row.src);total+=bytes.length;if(total>maxTotal)throw Error('Nye bilder overskrider 80 MB.');uploads.set(row.src,{bytes,asset:sha(bytes)+'.'+row.src.split('.').at(-1).toLowerCase()});}
 for(const src of catalogReferences(catalog)){if(uploads.has(src))assets[src]=uploads.get(src).asset;else if(Object.hasOwn(remote.assets,src))assets[src]=remote.assets[src];else throw Error('Mangler bilde: '+src);}
 return {catalog,assets,uploads,expectedRevision,publishIds:[]};
}
export async function saveRentalEditor({remote,client,recheck=async()=>{},...input}){
 const plan=planRentalEdit({remote,...input});const seen=new Set();for(const {asset,bytes} of plan.uploads.values()){if(seen.has(asset))continue;await recheck();await client.upload(asset,bytes);seen.add(asset);}await recheck();const result=await client.commit({catalog:plan.catalog,assets:plan.assets,expectedRevision:plan.expectedRevision,publishIds:[]});await recheck();return {revision:result.revision,id:input.record.id,published:result.publishedIds.includes(input.record.id)};
}

/** Delete only the selected unpublished, non-demo draft, using the existing revision-checked commit. */
export function planRentalDiscard({remote,id,expectedRevision}){
 assertCurrent(remote,expectedRevision);const old=remote.catalog.rentals.find(r=>r.id===id);
 if(!old||old.isDemo||remote.publishedIds.includes(id))throw Error('Kun upubliserte, ordinære utkast kan slettes.');
 const catalog=validateDatabaseCatalog({format:RENTAL_FORMAT,version:1,rentals:remote.catalog.rentals.filter(r=>r.id!==id)});
 const assets={};for(const src of catalogReferences(catalog)){if(!Object.hasOwn(remote.assets,src))throw Error('Mangler bilde: '+src);assets[src]=remote.assets[src];}
 return {catalog,assets,expectedRevision,publishIds:[]};
}
export async function discardRentalEditor({remote,client,recheck=async()=>{},id,expectedRevision}){
 const plan=planRentalDiscard({remote,id,expectedRevision});await recheck();const result=await client.commit(plan);await recheck();return {revision:result.revision,id};
}
