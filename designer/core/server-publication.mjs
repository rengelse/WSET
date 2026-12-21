import {assertPropertyPublicationRuntime} from './import-storage-runtime.mjs';
import {buildRentalPrivateFiles} from './rental-catalog.mjs';
import {isLocalSecurityMetadata} from './security-publication.mjs';
import {assertAnalyticsArchives,analyticsRuntimeFiles} from './analytics-publication.mjs';
import {assertNoHybridRuntimePaths,assertNoHybridPayloads} from './hybrid-module-contract.mjs';
import {readBoundedZipFile} from './project-archive.mjs';
/** rc.42: map validated publication outputs to explicit server destinations. No server-side extraction. */
import path from 'node:path';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {zipFiles} from './website-generator.mjs';
import {remotePath,safeName} from './server-manager.mjs';
const p=path.posix;
import {FURNITURE_ROOT as furnitureRoot,categoryRoot,assertWebsiteImportLayout} from './import-storage-layout.mjs';
import {stripPropertyWebsiteData} from './import-storage-runtime.mjs';
import {assertNoPropertyTestArtifacts} from './production-export-integrity.mjs';
const own=categoryRoot('Existing')+'wset-egne-boliger.xml';
const ownMarker='<!-- WSET managed own-property feed v1 -->';
export const sha256=b=>createHash('sha256').update(b).digest('hex');
export async function archiveDigests(pub,priv){return [sha256(await readBoundedZipFile(pub)),sha256(await readBoundedZipFile(priv))];}
export function publicationRoots(accountRoot,webRoot){
 if(typeof accountRoot!=='string'||accountRoot.split('/').some(s=>s==='.'||s==='..'))throw Error('Oppgi nøyaktig absolutt kontomappe.');
 const account=remotePath(accountRoot).replace(/\/$/,'')||'/';
 if(!['www','public','public_html'].includes(webRoot))throw Error('Ugyldig offentlig mappe.');
 if(['www','public','public_html','storage','app','config','vendor'].includes(p.basename(account).toLowerCase()))throw Error('Kontomappen skal ligge over webroten og private mapper.');
 return {account,web:p.join(account,webRoot),webRoot};
}
function checkedName(name){const clean=name.endsWith('/')?name.slice(0,-1):name;for(const part of clean.split('/'))safeName(part);return clean;}
function entry(name,bytes,root,policy='replace',extra={}){const clean=checkedName(name);return {dest:p.join(root,clean),type:name.endsWith('/')?'directory':'file',bytes,policy,...extra};}
const privateAllowed=/^(app|config|storage|vendor)\//;
const publicForbidden=/(^|\/)(?:www|public|public_html|app|config|storage|vendor|project|server|uploads|cbpm-private)(?:\/|$)|(?:^|\/)\.env(?:\.|$)|private-payload|cbpm-private-init/i;
function order(rows){return rows.sort((a,b)=>Number(b.type==='directory')-Number(a.type==='directory')||(a.type==='directory'?a.dest.split('/').length-b.dest.split('/').length:0)|| (a.phase||0)-(b.phase||0)||a.dest.localeCompare(b.dest));}
export function analyticsProvisionPlan({site,payload,accountRoot,webRoot,central=false}){
 const roots=publicationRoots(accountRoot,webRoot),{pub,priv,pages}=analyticsRuntimeFiles(site,payload,{central}),rows=[];
 for(const [name,bytes] of priv)rows.push(entry(name,bytes,roots.account,'replace',{phase:1,private:true}));
 for(const [name,bytes] of pub)rows.push(entry(name,bytes,roots.web,'replace',{phase:4}));
 return {...roots,kind:'analytics',central,rows:order(rows),pages};
}
export async function websitePlan({publicZip,privateZip,digests,accountRoot,webRoot,requireNativeProperty=false,propertyRuntime=null}){
 const roots=publicationRoots(accountRoot,webRoot),pubBytes=await readBoundedZipFile(publicZip),privBytes=await readBoundedZipFile(privateZip);
 if(!digests||sha256(pubBytes)!==digests[0]||sha256(privBytes)!==digests[1])throw Error('ZIP-filene er endret. Generer nettstedet på nytt.');
 const pub=zipFiles(pubBytes),priv=stripPropertyWebsiteData(zipFiles(privBytes)),rows=[];
 assertNoPropertyTestArtifacts(pub,priv);
 assertNoHybridRuntimePaths(priv.keys());assertAnalyticsArchives(pub,priv);
 if(priv.has('app/assistant/snapshot/universal-runtime.json'))throw Error('Universell assistent er i testmodus. Direkte publisering er blokkert. Bruk separat testmiljø.');
 assertWebsiteImportLayout(priv);
 if(!pub.has('index.html')||!pub.has('assets/css/styles.css'))throw Error('Ufullstendig nettstedseksport.');
 const runtime=assertPropertyPublicationRuntime(pub,priv,{propertyRuntime,requireGateway:requireNativeProperty,requireNativeProperty:requireNativeProperty&&pub.has('api/property/public-config.php')});
 for(const [name,bytes] of priv){if(isLocalSecurityMetadata(name))continue;if(!privateAllowed.test(name))throw Error('Uventet privat eksportsti: '+name);
   if(name.startsWith(furnitureRoot)&&!name.endsWith('/'))throw Error('Møbelkatalog kan bare overføres fra Møbelpakker → Overfør til server.');
   if(/^storage\/imports\/Property\/(?:New|Existing)\/(?:[^/]+\.xml|wset-listing-status\.json)$/i.test(name))continue; 
   rows.push(entry(name,bytes,roots.account,(/^(config|storage)\//.test(name)||name==='app/properties/property-developments.json')?'preserve':'replace',{phase:/\.xml$/i.test(name)?3:1,private:true}));}

 for(const [name,bytes] of pub){if(publicForbidden.test(name))throw Error('Privat eller ugyldig offentlig eksportsti: '+name);rows.push(entry(name,bytes,roots.web,'replace',{phase:name==='cbpm-publication-manifest.json'?6:/\.html$/i.test(name)||(!name.startsWith('api/')&&/\.php$/i.test(name))?5:4}));}
 return {...roots,kind:'website',nativeProperty:runtime==='native'&&pub.has('api/property-v2/index.php'),rows:order(rows)};
}
export function propertyPlan({result,category,accountRoot,webRoot,replaceSupplier=false,removeOwn=false}){
 if(!['New','Existing'].includes(category))throw Error('Ugyldig boligkategori.');const roots=publicationRoots(accountRoot,webRoot),rows=[];
 const prefix=categoryRoot(category),own=prefix+'wset-egne-boliger.xml',hasOwn=result.entries.some(e=>e.name===own);
 for(const {name,bytes} of result.entries){if(['WSET-OVERFORING.json','LES-MEG.txt'].includes(name))continue;
 const shared=category==='New'&&hasOwn&&name.startsWith(categoryRoot('Existing')+'images/wset-');if(!name.startsWith(prefix)&&!shared)throw Error('Uventet boligeksportsti: '+name);const tail=name.slice(shared?categoryRoot('Existing').length:prefix.length);
 if(!/^[A-Za-z][A-Za-z0-9_-]{0,49}\.xml$/i.test(tail)&&tail!=='wset-listing-status.json'&&!((category==='Existing'||shared)&&/^images\/[A-Za-z0-9][A-Za-z0-9_-]{0,79}\/[A-Za-z0-9][A-Za-z0-9_.-]{0,119}\.(?:jpe?g|png|webp|avif)$/i.test(tail)))throw Error('Uventet boligfil: '+name);
 const isOwn=name===own;if(isOwn&&!bytes.toString('utf8').includes(ownMarker))throw Error('Egen XML mangler WSET-identitet.');
 const policy=isOwn?'owned':tail.startsWith('images/')?'immutable':tail==='wset-listing-status.json'?'replace':replaceSupplier&&tail.endsWith('.xml')?'replace':'preserve';
 rows.push(entry(name,bytes,roots.account,policy,{phase:tail.startsWith('images/')?1:tail.endsWith('.xml')?2:3,private:true}));
 }
 if((result.remove||[]).some(name=>name!==own))throw Error('Ugyldig fjerningsmanifest.');
 if(removeOwn&&result.remove?.includes(own))rows.push({dest:p.join(roots.account,own),type:'delete',policy:'owned',bytes:Buffer.alloc(0),phase:4,private:true});
 return {...roots,kind:category,rows:order(rows),requiresUniversalRuntime:result.requiresUniversalRuntime===true,pendingRemoval:!removeOwn&&!!result.remove?.length,replaceSupplier:!!replaceSupplier};
}
export function furniturePlan({result,accountRoot,webRoot}){
 const roots=publicationRoots(accountRoot,webRoot),rows=[];
 const allowed=/^storage\/imports\/Interior\/Furniture\/(?:$|wset-furniture-catalog\.json$|packages\/$|packages\/[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}\/(?:$|package\.json$|images\/$|images\/[A-Za-z0-9_-]+\.(?:webp|png|jpe?g|avif|svg)$|fragments\/$|fragments\/[a-z]{2,3}(?:-[a-zA-Z0-9]{2,8})*\/(?:$|card\.html$|detail\.html$)))/i;
 for(const {name,bytes} of result.entries){
  if(name==='WSET-OVERFORING.json'||name==='LES-MEG.txt')continue;
  if(!name.startsWith(furnitureRoot)||!allowed.test(name))throw Error('Uventet møbelpubliseringsfil: '+name);
  rows.push(entry(name,bytes,roots.account,'replace',{phase:name.endsWith('wset-furniture-catalog.json')?3:name.includes('/fragments/')?2:1,private:true}));
 }
 if(!rows.some(x=>x.dest.endsWith('/wset-furniture-catalog.json')))throw Error('Møbelkatalogen mangler.');
 return {...roots,kind:'Furniture',rows:order(rows),count:result.count,selectedIds:result.selectedIds};
}
export const ownedFeedMarker=ownMarker;

/** Publish only the validated private rental snapshot, with its manifest last.
 * This replaces the catalogue; it never deletes any other private data. */
export function rentalPlan({data,accountRoot,webRoot}){
 const roots=publicationRoots(accountRoot,webRoot),files=buildRentalPrivateFiles(data),rows=[];
 for(const [name,bytes] of files)rows.push(entry(name,bytes,roots.account,'replace',{phase:name.endsWith('/rentals.json')?3:1,private:true}));
 return {...roots,kind:'Rentals',rows:order(rows),count:data.catalog.rentals.filter(r=>r.status==='published').length};
}
