import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,writeFile,rm} from 'node:fs/promises';
import {join,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {sha,approvePublisher} from '../designer/core/universal-module-contract.mjs';
import {readSafeProjectZipEntries} from '../designer/core/project-archive.mjs';
import {moduleReference,resolveUniversalReference} from '../designer/core/module-library.mjs';
import {importModule,changeUniversalModule,configureUniversalModule} from '../designer/core/module-management.mjs';
import {approveBackendVersion} from '../designer/core/universal-backend.mjs';
import {startDesignerPreview} from '../designer/core/preview-server.mjs';
import {legacyTemplateDescriptor} from '../designer/core/template-contract.mjs';
import {applyFurnitureCommand} from '../designer/core/furniture-catalog.mjs';
const b=x=>Buffer.from(typeof x==='string'?x:JSON.stringify(x));
async function siteFixture(){let site=JSON.parse(await readFile(new URL('./fixtures/website-seed.json',import.meta.url),'utf8'));site.sitePages.push({id:'furniture',slug:'mobler-interior',enabled:true,showInNavigation:true,order:25,title:{no:'Møbler',en:'Furniture'},sections:[{id:'furniture-hero',type:'hero',enabled:true,title:{no:'Innred hjemmet'},text:{no:'Velg en pakke'},image:'/assets/hero.webp'}]});site=applyFurnitureCommand(site,{action:'furniture:supplier:save',supplier:{name:'Test Studio',status:'active'}});site=applyFurnitureCommand(site,{action:'furniture:package:save',package:{slug:'sample',supplierId:site.furnitureCatalog.suppliers[0].id,category:'complete',title:{no:'Sample'},summary:{no:'Stue'},description:{no:'Test'},price:{kind:'from',amount:19990},media:{cover:'/assets/hero.webp'},rooms:[{title:{no:'Stue'},items:[{label:{no:'Sofa'},quantity:1,unitPrice:950}]}]}});site=applyFurnitureCommand(site,{action:'furniture:package:status',id:site.furnitureCatalog.packages[0].id,status:'published'});return site;}
async function fixture(){const root=await mkdtemp(join(tmpdir(),'wset111-')),libraryRoot=join(root,'Modules'),projectRoot=join(root,'project');await mkdir(libraryRoot);const site=await siteFixture(),paths=new Set();const scan=v=>{if(Array.isArray(v))v.forEach(scan);else if(v&&typeof v==='object')Object.values(v).forEach(scan);else if(typeof v==='string'&&v.startsWith('/assets/'))paths.add('public'+v);};scan(site);for(const media of site.media?.items||[])if(media.original)paths.add(media.original);for(const item of [...(site.services||[]),...(site.projects||[])])if(item.img&&!Object.hasOwn(site.brand?.images||{},item.img))paths.add('public/assets/'+item.img+'.webp');for(const rel of [...paths,'public/styles.css','public/designer-sections.css','public/site.js','public/favicon.svg']){await mkdir(dirname(join(projectRoot,rel)),{recursive:true});await writeFile(join(projectRoot,rel),'');}return {root,libraryRoot,projectRoot,site};}
async function install(f,path,moduleId,preview=false,php=false){const entries=readSafeProjectZipEntries(await readFile(path)),sig=JSON.parse(entries.find(e=>e.name.endsWith('/signature.json')).bytes);await approvePublisher(f.libraryRoot,sha(Buffer.from(sig.publicKey,'base64')),moduleId);const ref=moduleReference(await importModule({libraryRoot:f.libraryRoot,archive:path}));const selected=await resolveUniversalReference({libraryRoot:f.libraryRoot,ref});if(php)await approveBackendVersion(f.libraryRoot,ref,selected.files);if(preview)await approveBackendVersion(f.libraryRoot,ref,selected.files,'preview');await changeUniversalModule({libraryRoot:f.libraryRoot,input:{id:moduleId,action:'select',ref}});return {ref,selected};}

const f=await fixture(),mid='currency-pricing',archive=process.argv[2];
if(!archive)throw Error('Module archive argument is required');
await install(f,archive,mid,true,true);
let site=f.site,mode='fresh';
const date=new Date().toISOString().slice(0,10);
const server=await startDesignerPreview({getSite:()=>site,getRoot:()=>f.projectRoot,getTemplate:()=>legacyTemplateDescriptor('1.0.68'),getUniversalLibraryRoot:()=>f.libraryRoot,readPreviewData:async source=>{assert.equal(source.format,'xml');return mode==='offline'?null:b(`<gesmes:Envelope><Cube><Cube time='${mode==='stale'?'2000-01-01':date}'><Cube currency='NOK' rate='11.5'/><Cube currency='USD' rate='1.2'/></Cube></Cube></gesmes:Envelope>`);}});
console.log(JSON.stringify({url:server.url}));
const {createInterface}=await import('node:readline');
try{for await(const line of createInterface({input:process.stdin,terminal:false})){const command=JSON.parse(line);if(command.exit)break;mode=command.mode||'fresh';site=await configureUniversalModule({libraryRoot:f.libraryRoot,site,input:{id:mid,enabled:command.enabled===true,settings:command.settings||{}}});console.log(JSON.stringify({ok:true}));}}finally{await server.close();await rm(f.root,{recursive:true,force:true});}
