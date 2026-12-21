import {activeProjectModel} from './historical-property-data.mjs';
import {addPropertyGateway} from './property-service-publication.mjs';
import {checkContactDependencies,assertContactArchives} from './contact-deployment.mjs';
import {securityOwnsAssets} from './security-publication.mjs';
import {verifyPublicationAssetVersions} from './publication-asset-versions.mjs';
import {verifyFinalPublicationLayout,expectedPropertyShells} from './publication-layout-integrity.mjs';
import {sandboxAvailable} from './template-renderer-sandbox.mjs';
import {verifyReviewedRenderer,verifyReviewedPublicationShells} from './reviewed-renderer.mjs';
import {runUniversalHooks} from './universal-publication.mjs';
import {runModulePublicationPipeline} from './module-publication-pipeline.mjs';
import {assertRuntimeTemplate} from './template-property-runtime.mjs';
import {createPublicationStages} from './publication-stages.mjs';
import {publishedFurniture} from '../engines/cbpm-astro-v1/lib/furniture-preview.mjs';
import {assertPropertyPublicationRuntime,isNativePropertyRuntime,preparePrivateImportArchive,stripFurnitureWebsiteData,stripRentalWebsiteData,stripPropertyWebsiteData,assertNoPropertyWebsiteData} from './import-storage-runtime.mjs';
import {assertWebsiteImportLayout} from './import-storage-layout.mjs';
import {assertNoPropertyTestArtifacts} from './production-export-integrity.mjs';
import {prepareLegacyBuild,validateLegacyModuleArchives,legacyAssistantInstructions} from './legacy-publication-adapters.mjs';
import {SECURITY_MANIFEST} from './security-publication.mjs';
import {assertNoHybridRuntimePaths,assertNoHybridPayloads,assertHybridDeploymentReady} from './hybrid-module-contract.mjs';
import {approveBuild,buildPackage,buildEnvironment,validateBuildPackage,validateBuildLock,replaceBuildArtifacts} from './build-trust.mjs';
import {projectInputFingerprint} from './project-integrity.mjs';
import {hasGlobalContent} from '../engines/cbpm-astro-v1/lib/global-content.mjs';
import {applyGlobalPublication} from './global-content-publication.mjs';
/**
 * WSET manual layout pilot: two ZIPs – one for webroot and one for the parent folder.
 * There are no PHP installers or server-side bootstrap scripts in either ZIP.
 * The host MUST configure its Document Root to the selected www/, public/ or public_html/ directory.
 * Project JSON, source code, backups and uploaded originals never enter the ZIP.
 */
import {spawn} from 'node:child_process';
import {createHash,randomUUID} from 'node:crypto';
import {readFile,writeFile,copyFile,mkdir,rename,rm,realpath,stat,readdir,mkdtemp} from 'node:fs/promises';
import {join,resolve,dirname,extname,relative,isAbsolute,basename} from 'node:path';
import {platform,tmpdir} from 'node:os';
import {validateSiteProject,staticRoutes} from '../engines/cbpm-astro-v1/lib/site-project.mjs';
import {propertyPageEnabled,propertyModuleSettings,propertyModuleIds,moduleRoute} from '../engines/cbpm-astro-v1/lib/property-modules.mjs';
import {migrateLegacyLocales} from '../engines/cbpm-astro-v1/lib/i18n-core.mjs';

import {hasOccurrenceText,stripEditorTextMarkers} from './universal-text.mjs';
import {hasDesign,pageDesignCss,preparePublicTextPage} from './design-styles.mjs';
import {writeZip,readSafeProjectZipEntries,readBoundedZipFile} from './project-archive.mjs';
import {readProjectTemplate} from './template-contract.mjs';
import {withTemplateRenderer,activeRenderer} from './renderer-runtime.mjs';
import {safeProjectPath,readSafeProjectFile} from './safe-project-path.mjs';
import {isTemplateApiRuntime} from './template-switching.mjs';

const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const inside=(parent,child)=>{
 const rel=relative(parent,child);
 return rel===''||(!rel.startsWith('..'+(platform()==='win32'?'\\':'/'))&&rel!=='..'&&!isAbsolute(rel));
};
const tell=(onProgress,stage,message)=>onProgress?.({stage,message});

/** Run a fixed, known npm command without interpolating any project-supplied strings. */
export function runExportCommand({root,onProgress,webRoot="www",moduleRoot=null,timeoutMs=300000}){
 return new Promise((resolve,reject)=>{
  const win=platform()==='win32';
  const child=spawn(win?(process.env.ComSpec||'cmd.exe'):'npm',win?['/d','/s','/c','npm run export:site']:['run','export:site'],{
   cwd:root,windowsHide:true,stdio:['ignore','pipe','pipe'],env:buildEnvironment({WSET_WEB_ROOT:webRoot,WSET_ASSISTANT_MODULE_ROOT:moduleRoot||''})
  });
  let lastOutput='';let settled=false;
  const done=(err)=>{if(settled)return;settled=true;clearTimeout(timeout);if(err)reject(err);else resolve()};
  const consume=(chunk)=>{
   const text=String(chunk);
   lastOutput=(lastOutput+text).slice(-7000);
   for(const line of text.split(/\r?\n/).map(s=>s.trim()).filter(Boolean).slice(-12))tell(onProgress,'build',line.slice(0,240));
  };
  child.stdout.on('data',consume);child.stderr.on('data',consume);
  child.on('error',error=>done(new Error('Kunne ikke starte nettsidebyggeren: '+error.message)));
  child.on('close',code=>done(code===0?null:new Error('Nettsidebygging feilet (kode '+code+').\n'+lastOutput.slice(-2400))));
  const timeout=setTimeout(()=>{child.kill();done(new Error('Nettsidebyggingen ble avbrutt etter tidsgrensen. Kontroller prosjektet og prøv på nytt.'))},timeoutMs);
 });
}
/** Prepare npm packages on the local PC only – never on the webhost.
 * Do not execute npm lifecycle scripts during the dependency install.
 * The later website build executes project code only after explicit approval.
 */
const dependencyArgs=['--ignore-scripts','--no-audit','--no-fund','--include=optional','--registry=https://registry.npmjs.org/','--omit-lockfile-registry-resolved=false','--lockfile-version=3','--package-lock=true'];
function runDependencyNpm({root,args,env,onProgress,timeoutMs}){
 return new Promise((resolve,reject)=>{
  const win=platform()==='win32';
  const child=spawn(win?(process.env.ComSpec||'cmd.exe'):'npm',win?['/d','/s','/c','npm '+args.join(' ')]:args,{cwd:root,windowsHide:true,stdio:['ignore','pipe','pipe'],env});
  let last='',finished=false;
  const done=error=>{if(finished)return;finished=true;clearTimeout(timer);error?reject(error):resolve();};
  const capture=chunk=>{last=(last+String(chunk)).slice(-6000);for(const line of String(chunk).split(/\r?\n/).filter(Boolean).slice(-8))tell(onProgress,'dependencies',line.slice(0,200));};
  child.stdout.on('data',capture);child.stderr.on('data',capture);
  child.on('error',error=>done(new Error('Kunne ikke starte lokal npm-installasjon: '+error.message)));
  child.on('close',code=>done(code===0?null:new Error('Kunne ikke klargjøre lokal nettsidemotor (npm kode '+code+').\n'+last.slice(-1800))));
  const timer=setTimeout(()=>{child.kill();done(new Error('Lokal npm-klargjøring ble avbrutt. Kontroller nettverk og Node.js-versjon.'));},timeoutMs);
 });
}
const lockName='package-lock.json',lockLimit=16*1024*1024;
async function optionalLock(root){try{return await readSafeProjectFile(root,lockName,{maxBytes:lockLimit});}catch(e){if(e.code==='ENOENT')return null;throw e;}}
/** Read-only, even when npm metadata is incomplete. Never approve a broken lock. */
export async function inspectProjectDependencies({root,templateOwnsLock=true}){
 return buildPackage(root,{allowIncompleteGeneratedLock:!templateOwnsLock});
}
export async function installProjectDependencies({root,onProgress,timeoutMs=300000,repairGeneratedLock=false,runner=runDependencyNpm}={}){
 await buildPackage(root,{allowIncompleteGeneratedLock:repairGeneratedLock});
 const manifest=await readSafeProjectFile(root,'package.json',{maxBytes:1024*1024}),original=await optionalLock(root);
 const pkg=JSON.parse(manifest);validateBuildPackage(pkg);
 const status={locked:original!==null,incomplete:original===null?[]:validateBuildLock(pkg,JSON.parse(original),{allowIncompleteGeneratedLock:repairGeneratedLock})};
 const scratch=await mkdtemp(join(await realpath(tmpdir()),'wset-npm-lock-'));
 try{
  // Prevent imported/user/global npm settings from dropping lock metadata or
  // redirecting registry sources. No project code runs during lock resolution.
  const userConfig=join(scratch,'user.npmrc'),globalConfig=join(scratch,'global.npmrc');
  for(const config of [userConfig,globalConfig])await writeFile(config,'',{flag:'wx',mode:0o600});
  const env=buildEnvironment({npm_config_userconfig:userConfig,npm_config_globalconfig:globalConfig});
  const run=(cwd,args)=>runner({root:cwd,args,env,onProgress,timeoutMs});
  if(!status.locked||status.incomplete?.length){
   tell(onProgress,'dependencies','Lager komplett npm-låsfil i en ren mappe …');
   // Never reconstruct the lock from stale node_modules, nor consume an
   // incomplete lock. Resolve from the validated manifest alone.
   await writeFile(join(scratch,'package.json'),manifest,{flag:'wx'});
   await run(scratch,['install','--package-lock-only',...dependencyArgs]);
   const fresh=await readSafeProjectFile(scratch,lockName,{maxBytes:lockLimit});
   validateBuildLock(pkg,JSON.parse(fresh));
   if(!(await readSafeProjectFile(root,'package.json',{maxBytes:1024*1024})).equals(manifest))throw Error('Prosjektets package.json ble endret under npm-klargjøring.');
   const current=await optionalLock(root);
   if((original===null)!==(current===null)||(original&&!original.equals(current)))throw Error('Prosjektets npm-låsfil ble endret under klargjøring.');
   // Keep the previous file until a complete, strictly validated replacement exists.
   await atomicWrite(join(root,lockName),fresh);
  }
  await buildPackage(root);
  const approvedLock=await optionalLock(root);
  if(!approvedLock)throw Error('Godkjent npm-låsfil mangler før installasjon.');
  validateBuildLock(pkg,JSON.parse(approvedLock));
  if(!(await readSafeProjectFile(root,'package.json',{maxBytes:1024*1024})).equals(manifest))throw Error('Prosjektets package.json ble endret før npm-installasjon.');
  // npm ci performs a clean install and verifies the approved lock's SRI.
  // Do not execute project lifecycle hooks or reuse an old template tree.
  await run(root,['ci',...dependencyArgs]);
  await buildPackage(root);
  const installedLock=await optionalLock(root);
  if(!installedLock||!approvedLock.equals(installedLock)||!(await readSafeProjectFile(root,'package.json',{maxBytes:1024*1024})).equals(manifest))throw Error('Npm endret godkjent manifest eller låsfil under installasjon.');
 }finally{await rm(scratch,{recursive:true,force:true});}
}

/** Inspect nested ZIP files without extracting arbitrary filesystem paths. */
export function zipFiles(bytes){
 return new Map(readSafeProjectZipEntries(bytes,{deployment:true}).map(f=>[f.name,f.bytes]));
}
/** Validate the actual deployed video URL, after the template has organized its public assets. */
export function verifyPublishedVideoReferences(pub){
 for(const [name,bytes] of pub){
  if(!/\.html$/i.test(name))continue;
  for(const tag of bytes.toString('utf8').matchAll(/<video\b[^>]*>/gi)){
   const attr=tag[0].match(/\sdata-video-src=["']([^"']+)["']/i);if(!attr)continue;
   const src=attr[1];
   if(!/^\/assets\/videos\/[a-zA-Z0-9_-]+\.(?:mp4|webm)$/.test(src)||!pub.get(src.slice(1))?.length)
    throw Error('Publisert hero-video mangler eller har ugyldig adresse: '+name+' → '+src+'. Oppdater prosjektets nettsidemal og generer på nytt.');
  }
 }
}
// Source-owned public PHP endpoints must survive the build and packaging pipeline.
export async function requiredTemplateApiPaths(root){
 const paths=[];
 async function walk(rel){
  let dir;try{dir=await safeProjectPath(root,rel,{kind:'directory'});}catch(e){if(e.code==='ENOENT'&&rel==='public/api')return;throw e;}
  for(const entry of await readdir(dir,{withFileTypes:true})){
   const name=rel+'/'+entry.name;
   if(entry.isSymbolicLink())throw Error('Utrygg API-fil: '+name);
   if(entry.isDirectory())await walk(name);
   else if(entry.isFile()&&isTemplateApiRuntime(name)&&/\.php$/i.test(name)){
    if(!(await readSafeProjectFile(root,name)).length)throw Error('Tom API-fil: '+name);
    paths.push(name.slice(7));
   }
  }
 }
 await walk('public/api');
 // Earlier WSET releases could drop this endpoint entirely during an update.
 // Older templates without the dynamic catalogue do not require it.
 let script='';try{script=(await readSafeProjectFile(root,'public/site.js')).toString('utf8');}catch(e){if(e.code!=='ENOENT')throw e;}
 if(script.includes('/api/rentals/catalogue.php')&&!paths.includes('api/rentals/catalogue.php'))throw Error('Nettsidemalen mangler public/api/rentals/catalogue.php. Importer nøyaktig aktiv malversjon i malbiblioteket og generer på nytt.');
 return paths.sort();
}
export function verifyTemplateApiPublication(pub,paths){
 for(const path of paths)if(!pub.get(path)?.length)throw Error('Offentlig arkiv mangler malens API-fil: '+path);
}
/** There must be NO generated www/ folder: public files are relative to existing document root. */
export function verifyManualZips(publicArchive,privateArchive,site,options){
 const pub=zipFiles(publicArchive),priv=zipFiles(privateArchive);
 assertContactArchives(pub,priv,site);
 assertHybridDeploymentReady(site);assertNoHybridRuntimePaths(priv.keys());
 for(const path of ['index.html','assets/css/styles.css','assets/js/site.js'])if(!pub.has(path))throw Error('Offentlig arkiv mangler: '+path);
 if(![...pub.keys()].some(n=>n.endsWith('.webp')&&(n.startsWith('assets/images/')||n.startsWith('assets/')||/^assets\/furniture\/[a-z0-9_-]+\/(?:images|products)\//i.test(n))))
  throw Error('Offentlig arkiv mangler publiserbare bilder.');
 for(const name of pub.keys())if(/(^|\/)(?:www|public|public_html|storage|app|config|vendor|uploads|cbpm-private|project|server|src|designer|node_modules|\.git)(?:\/|$)/i.test(name)||/cbpm-private-init|private-payload|(^|\/)\.env(?:\.|$)/i.test(name))
  throw Error('Ulovlig privat fil eller unødvendig mappe i offentlig ZIP: '+name);
 for(const name of priv.keys())if(!/^(?:app|config|storage|vendor)\//.test(name)||/cbpm-private-init|private-payload/i.test(name))
  throw Error('Ulovlig filsti i privat ZIP: '+name);
 assertPropertyPublicationRuntime(pub,priv,{...options,requireNativeProperty:options?.requireNativeProperty===true&&propertyPageEnabled(site)});
 assertWebsiteImportLayout(priv);
 assertNoPropertyWebsiteData(priv);
 assertNoPropertyTestArtifacts(pub,priv);
 verifyPublishedVideoReferences(pub);
 verifyPropertyPublication(pub,site);
 validateLegacyModuleArchives(pub,priv,site);
 return {publicCount:pub.size,privateCount:priv.size};
}

/** rc.54: check the real output, not just the presence of a root index.
 * Property catalogue routes are PHP after backend staging, not Astro HTML. */
export function verifyPublicationRoutes(pub,site,{structure=true,furnitureDynamic=false,allowGeneratedFurnitureDetails=false}={}){
 const expected=new Set(['index.html']);
 if(!pub.get('index.html')?.length)throw Error('Eksport mangler publiserbar side: index.html');
 if(propertyPageEnabled(site)){for(const {code} of site.languages.filter(l=>l.enabled!==false)){const slug=code+'/eiendommer';if(pub.has(slug+'/index.html'))throw Error('Statisk HTML skygger for PHP: '+slug);if(!pub.get(slug+'/index.php')?.length)throw Error('Eksport mangler publiserbar side: '+slug+'/index.php');expected.add(slug+'/index.php');}}
 for(const route of staticRoutes(site)){
  const path=route.slug+'/index.'+(furnitureDynamic&&route.page==='furniture'?'php':'html');expected.add(path);
  const bytes=pub.get(path);if(!bytes?.length)throw Error('Eksport mangler publiserbar side: '+path);
  const html=bytes.toString('utf8');
  if(!/<main\b[^>]*\bid=["']main["']/i.test(html)&&!(furnitureDynamic&&route.page==='furniture'&&(html.includes('readfile($fragment)')||(html.includes('function furnitureRecord(')&&html.includes('echo $main;')))))throw Error('Ugyldig publisert side: '+path);
  if(!/<html\b[^>]*\blang=["']([^"']+)["']/i.test(html)||html.match(/<html\b[^>]*\blang=["']([^"']+)["']/i)?.[1]!==route.locale)throw Error('Ugyldig publisert språk: '+path);
  if(structure&&route.page!=='furniture'&&site.sitePages.some(p=>p.id===route.page))preparePublicTextPage(site,route.page,route.locale,html);
 }
 const furniturePage=site.sitePages?.find(p=>p.id==='furniture'&&p.enabled!==false);
 // The upstream template may temporarily render known package detail pages.
 // Accept them ONLY during the pre-processing check. The delivered ZIP is
 // validated again with no such exception after they have been stripped.
 const generated=new Set();
 if(allowGeneratedFurnitureDetails&&furniturePage){
  for(const lang of site.languages.filter(l=>l.enabled!==false))for(const item of publishedFurniture(site))
   generated.add(`${lang.code}/${furniturePage.slug}/${item.slug}/index.html`);
 }
 for(const path of pub.keys())if(path.endsWith('/index.html')&&!expected.has(path)&&!generated.has(path))
  throw Error('Uventet eller skjult side i eksport: '+path);
 if(furnitureDynamic&&furniturePage){
  if(!pub.has('api/furniture/image.php'))throw Error('Møbelvisning mangler PHP-bilderute.');
  for(const lang of site.languages.filter(l=>l.enabled!==false)){
   const base=`${lang.code}/${furniturePage.slug}/`;
   for(const file of ['index.php','pakke.php'])if(!pub.has(base+file))throw Error('Møbelvisning mangler '+base+file);
   if(pub.has(base+'index.html'))throw Error('Møbelsiden har to inngangsfiler: '+base+'index.html og index.php');
   if([...pub.keys()].some(path=>path.startsWith(base)&&!['index.php','pakke.php'].includes(path.slice(base.length))))throw Error('Møbelpakkeside er feilaktig med i full nettsideeksport: '+base);
  }
 }

 return expected.size;
}
/** The sidecar and embedded manifest must describe exactly the published bytes. */
export function verifyPublicationManifest(pub,manifest,privateFiles=null){
 const path='cbpm-publication-manifest.json';
 const files=manifest?.files;if(!files||typeof files!=='object'||Array.isArray(files))throw Error('Ugyldig publiseringsmanifest.');
 for(const [name,bytes] of pub){if(name===path||name.endsWith('/'))continue;if(files[name]!==digest(bytes))throw Error('Publiseringsmanifest: feil eller manglende filhash: '+name);}
 for(const name of Object.keys(files))if(name===path||!pub.has(name))throw Error('Publiseringsmanifest: ukjent fil: '+name);
 if(pub.has(path)&&privateFiles?.has(SECURITY_MANIFEST))throw Error('To publiseringsmanifest.');
 let embedded;try{embedded=JSON.parse((pub.get(path)||privateFiles?.get(SECURITY_MANIFEST)).toString('utf8'));}catch{throw Error('Publiseringsmanifest mangler i offentlig ZIP.');}
 if(JSON.stringify(embedded)!==JSON.stringify(manifest))throw Error('Publiseringsmanifest i ZIP avviker fra sidefilen.');
}

/** Verify the actual PHP catalogue configuration/routes, independently of local feeds. */
export function verifyPropertyPublication(pub,site){
 const enabled=propertyPageEnabled(site),path='api/property/public-config.php';
 const fail=message=>{throw Error('Eiendomseksport: '+message);};
 if(!enabled){if(pub.has(path)||[...pub.keys()].some(n=>/^[a-z]{2,3}(?:-[a-zA-Z0-9]{2,8})?\/eiendommer\/.*\.php$/i.test(n)))fail('Eiendommer er skjult, men offentlige katalogruter eller konfigurasjon finnes.');return;}
 const raw=pub.get(path)?.toString('utf8')||'';
 const encoded=raw.match(/base64_decode\('([A-Za-z0-9+/=]+)'\)/)?.[1];
 if(!encoded)fail('Offentlig PHP-konfigurasjon mangler eller har ukjent format.');
 let config;try{config=JSON.parse(Buffer.from(encoded,'base64').toString('utf8'));}catch{fail('Ugyldig PHP-konfigurasjon.');}
 if(config?.modules?.all?.enabled!==true)fail('Eiendommer-siden er ikke aktiv i eksporten.');
 for(const file of ['listing.php','json-catalogue.php','image.php'])if(!pub.has('api/property/'+file))fail('Mangler '+file);
 for(const id of propertyModuleIds){const wanted=propertyModuleSettings(site,id).enabled;if(config.modules?.[id]?.enabled!==wanted)fail('Kategori '+id+' avviker fra prosjektets synlighetsvalg. Lagre prosjektet og bruk oppdatert nettsidemal.');}
 for(const {code} of site.languages.filter(l=>l.enabled!==false)){
  for(const f of ['index.php','bolig.php'])if(!pub.has(`${code}/eiendommer/${f}`))fail('Mangler hovedrute for '+code);
  for(const id of propertyModuleIds){const wanted=propertyModuleSettings(site,id).enabled;for(const f of ['index.php','bolig.php'])if(pub.has(moduleRoute(code,id).slice(1)+f)!==wanted)fail('Feil kategorirute '+id+' / '+code);}
 }
}

/** Adapt only the generated public archive. The imported source, private ZIP,
 * website runtime and editor bridge are not modified or deployed. */
export function applyPublicationDesign(archive,site,manifest){
 if(!hasDesign(site)&&!hasOccurrenceText(site))return {archive,manifest};
 const files=zipFiles(archive),next=structuredClone(manifest);let css='',changed=false;
 const cssPath='assets/css/styles.css';
 if(!files.has(cssPath))throw Error('Design: mangler nettstedets stilark.');
 function replace(path,bytes){
  const previous=files.get(path),entry=next.files[path];if(!previous||entry===undefined)throw Error('Design: publiseringsmanifestet mangler '+path);
  const hash=digest(bytes),oldHash=digest(previous);
  if(typeof entry==='string'&&/^[a-f0-9]{64}$/i.test(entry)){if(entry.toLowerCase()!==oldHash)throw Error('Design: filhash avviker for '+path);next.files[path]=hash;}
  else if(entry&&typeof entry==='object'&&!Array.isArray(entry)){
   for(const key of ['sha256','hash','digest','checksum'])if(typeof entry[key]==='string'&&/^[a-f0-9]{64}$/i.test(entry[key])){if(entry[key].toLowerCase()!==oldHash)throw Error('Design: filhash avviker for '+path);entry[key]=hash;}
   for(const key of ['size','bytes','length','sizeBytes'])if(typeof entry[key]==='number')entry[key]=bytes.length;
  }else if(typeof entry==='number')next.files[path]=bytes.length;
  else throw Error('Design: ukjent format i publiseringsmanifestet for '+path);
  files.set(path,bytes);
 }
 for(const route of staticRoutes(site)){
  const path=route.slug+'/index.html';const old=files.get(path);if(!old)throw Error('Design: mangler generert side '+path);
  const html=old.toString('utf8');const scope='p-'+digest(Buffer.from(path)).slice(0,20);
  const rules=pageDesignCss(site,route.page,route.locale,{publicHtml:html,prefix:`html[data-wset-design-page="${scope}"] `});
  const occurrence=Object.values(site.wsetTextOverrides?.[route.page]||{}).some(s=>Object.keys(s?.[route.locale]||{}).length);
  if(!rules&&!occurrence)continue;
  const prepared=stripEditorTextMarkers(preparePublicTextPage(site,route.page,route.locale,html).html);
  if(!/<html\b[^>]*>/i.test(html)||/data-wset-design-page=/i.test(html))throw Error('Design: uventet HTML-dokument '+path);
  replace(path,Buffer.from(rules?prepared.replace(/<html\b/i,`<html data-wset-design-page="${scope}"`):prepared));css+=rules;changed=true;
 }
 if(!changed)return {archive,manifest};
 if(css)replace(cssPath,Buffer.concat([files.get(cssPath),Buffer.from('\n/* WSET project typography */\n'+css)]));
 if(files.has('cbpm-publication-manifest.json'))files.set('cbpm-publication-manifest.json',Buffer.from(JSON.stringify(next,null,2)+'\n'));
 return {archive:writeZip([...files].map(([name,bytes])=>({name,bytes}))),manifest:next};
}
async function atomicWrite(dest,bytes){
 await mkdir(dirname(dest),{recursive:true});const tmp=join(dirname(dest),'.wset-style-'+randomUUID()+'.tmp');
 try{await writeFile(tmp,bytes);await rename(tmp,dest);}finally{await rm(tmp,{force:true}).catch(()=>{});}
}
async function atomicCopy(src,dest){
 await mkdir(dirname(dest),{recursive:true});
 const tmp=join(dirname(dest),'.cbpm-export-'+randomUUID()+'.tmp');
 try{await copyFile(src,tmp);await rename(tmp,dest)}
 finally{await rm(tmp,{force:true}).catch(()=>{})}
}

/**
 * Verify a saved project, run the Astro generator, and copy deliverables to a
 * user-selected path. Build failures never report success or copy a stale ZIP.
 * `runner` is injected only by tests; the app uses runExportCommand.
 */
export async function generateWebsite(options){
 const {root,expectedTemplate,registry}=options;
 if(typeof root!=='string'||!root)throw Error('Prosjekt og målmappe må være angitt.');
 const template=await readProjectTemplate(root,{registry});
 if(await verifyReviewedRenderer(root,template)&&!sandboxAvailable())throw Error('Isolert malrenderer er utilgjengelig. Publisering stoppet før kjøring av byggeskript.');
 if(expectedTemplate&&JSON.stringify(template)!==JSON.stringify(expectedTemplate))throw Error('Prosjektets malidentitet er endret. Åpne prosjektet på nytt før publisering.');
 return withTemplateRenderer(template,()=>generateWithRenderer({...options,expectedTemplate:template}),{registry});
}
async function generateWithRenderer({root,destination,expectedRevision,expectedTemplate,projectId,registry,onProgress,webRoot="www",runner=runExportCommand,moduleRoot=null,assistantLibraryRoot=null,confirmBuild=null,analyticsPayload=null,securityPayload=null,universalPayloads=[],onSecurityReport=async()=>{},requireNativeProperty=true,propertyRuntime=null}){
 assertRuntimeTemplate(propertyRuntime,expectedTemplate);
 if(!["www","public","public_html"].includes(webRoot))throw Error('Ugyldig offentlig webrot.');
 if(typeof root!=='string'||!root||typeof destination!=='string'||!destination)throw Error('Prosjekt og målmappe må være angitt.');
 const folder=await realpath(resolve(root));
 const requiredApiPaths=await requiredTemplateApiPaths(folder);
 const outputDir=resolve(destination);
 if(inside(folder,outputDir)&&outputDir!==join(folder,'exports'))throw Error('Velg eksportmappe utenfor prosjektet eller prosjektets exports-mappe.');
 const output=join(outputDir,'01-WWW.zip');
 const privateOutput=join(outputDir,'02-UTENFOR-WWW.zip');
 tell(onProgress,'validate','Kontrollerer lagret prosjekt …');
 const bytes=await readFile(join(folder,'project','website.json'));
 if(expectedRevision && digest(bytes)!==expectedRevision)throw Error('Prosjektet er endret siden sist lagring. Lagre/åpne prosjektet på nytt.');
 let site;
 try{site=migrateLegacyLocales(activeProjectModel(JSON.parse(bytes)))}catch{throw Error('Prosjektfilen er ikke gyldig JSON.');}
 if(site.websiteAnalytics?.enabled===true&&!analyticsPayload)throw Error('Velg verifisert Website Analytics-modul før generering.');
 if(site.websiteSecurity?.enabled===true&&!securityPayload)throw Error('Velg godkjent Website Security-modul før generering.');
 assertHybridDeploymentReady(site);
 // Property data is managed separately. Local legacy sources must not gate a runtime-only website build.
 const report=validateSiteProject(site,{root:folder,independentFurniture:true});
 if(!report.ok)throw Error('Kan ikke generere ugyldig prosjekt:\n'+report.errors.slice(0,8).join('\n'));
 const universalReports=await runUniversalHooks({site,payloads:universalPayloads,phase:'beforeGenerate'});
 let pkg;
 try{pkg=JSON.parse(await readFile(join(folder,'package.json'),'utf8'))}catch{throw Error('Fant ikke package.json i prosjektmappen.');}
 // Only use CBPM's expected generator, not arbitrary user-defined npm scripts.
 validateBuildPackage(pkg);
 const {universal,assistantExperience,assistantSourceHashes,buildModuleRoot}=await prepareLegacyBuild({site,folder,expectedTemplate,moduleRoot,assistantLibraryRoot,tell:(stage,message)=>tell(onProgress,stage,message)});
 // Astro 7 installs the CLI under bin/astro.mjs, not astro.js.
 // Read the installed package's own bin mapping to avoid hardcoding a stale path.
 const astroPackagePath=join(folder,'node_modules','astro','package.json');
 let astroPackage;
 try{astroPackage=JSON.parse(await readFile(astroPackagePath,'utf8'));}
 catch{throw Error('Astro mangler i prosjektmappen. Kjør npm install her, og prøv eksport igjen.');}
 const cliEntry=typeof astroPackage?.bin==='string'?astroPackage.bin:astroPackage?.bin?.astro;
 if(typeof cliEntry!=='string'||!/^\.\/[a-zA-Z0-9._/-]+$/.test(cliEntry)||cliEntry.includes('..'))
  throw Error('Astro-installasjonen har et ugyldig CLI-oppsett. Kjør npm install på nytt.');
 try{await stat(join(folder,'node_modules','astro',cliEntry));}
 catch{throw Error('Astro er ikke installert fullstendig. Kjør npm install i prosjektmappen før du genererer nettsiden.');}
 const fingerprint=runner===runExportCommand?await approveBuild(folder,buildModuleRoot,confirmBuild):await projectInputFingerprint(folder,{moduleRoot:buildModuleRoot});
 return replaceBuildArtifacts(join(folder,'exports'),['01-WWW.zip','02-UTENFOR-WWW.zip','CBPM-files-to-remove.txt','CBPM-publication-manifest.json',...(outputDir===join(folder,'exports')?['CBPM-filer-som-skal-fjernes.txt','WSET-assistant-deployment.txt']:[])],async()=>{
 if(runner===runExportCommand)await checkContactDependencies(folder,site);
 tell(onProgress,'build','Bygger aktive sider og språk med Astro …');
 await runner({root:folder,onProgress,webRoot,moduleRoot:buildModuleRoot});
 if(digest(await readFile(join(folder,'project','website.json')))!==digest(bytes))throw Error('Prosjektdata ble endret under bygging. Generer på nytt.');
 if(expectedTemplate&&JSON.stringify(await readProjectTemplate(folder,{registry}))!==JSON.stringify(expectedTemplate))throw Error('Prosjektets malidentitet ble endret under bygging. Generer på nytt.');
 await verifyReviewedRenderer(folder,expectedTemplate);
 const zip=join(folder,'exports','01-WWW.zip');
 const privateZip=join(folder,'exports','02-UTENFOR-WWW.zip');
 const removals=join(folder,'exports','CBPM-files-to-remove.txt');
 const manifestPath=join(folder,'exports','CBPM-publication-manifest.json');
 let archive=await readBoundedZipFile(zip).catch(()=>{throw Error('Mangler offentlig ZIP-fil fra bygget.');});
 let privateArchive=await readBoundedZipFile(privateZip).catch(()=>{throw Error('Mangler privat ZIP-fil fra bygget.');});
 if(archive.length<100||privateArchive.length<100||archive.readUInt32LE(0)!==0x04034b50||privateArchive.readUInt32LE(0)!==0x04034b50)
  throw Error('En eksportert ZIP-fil er ugyldig.');
 // Normalize private deployment paths immediately: all later ZIP verification,
 // module pipelines and Publish assembly see the same Property/Interior layout.
 const preparedPrivate=stripPropertyWebsiteData(stripRentalWebsiteData(stripFurnitureWebsiteData(preparePrivateImportArchive(zipFiles(privateArchive)))));
 const rawPublic=zipFiles(archive);
 if(propertyRuntime||rawPublic.get('api/property/cbpm-admin.php')?.toString('utf8').includes('LEGACY_PROPERTY_ADMIN_RETIRED')){
  try{assertPropertyPublicationRuntime(rawPublic,preparedPrivate,{allowHostTransforms:false,propertyRuntime});}
  catch(e){e.message+=' [Fase: rå maleksport]';throw e;}
 }
 if(propertyPageEnabled(site)&&!isNativePropertyRuntime(rawPublic,{allowHostTransforms:false,propertyRuntime}))
  throw Error('Nettsidemalen mangler native Property Service-runtime. Generering stoppet.');
 privateArchive=writeZip([...preparedPrivate].map(([name,bytes])=>({name,bytes})),{privateFiles:true});
 await atomicWrite(privateZip,privateArchive);
 verifyManualZips(archive,privateArchive,site,{requireNativeProperty:true,propertyRuntime});
 verifyTemplateApiPublication(zipFiles(archive),requiredApiPaths);
 // Raw Astro build: furniture routes are HTML and security has not run yet.
 verifyFinalPublicationLayout(zipFiles(archive),staticRoutes(site),{furnitureDynamic:false,phase:'Rå Astro-eksport før modulinnsetting',propertyShells:expectedPropertyShells(site)});
 let manifest;
 try{manifest=JSON.parse(await readFile(manifestPath,'utf8'));}
 catch{throw Error('Publiseringsmanifest mangler eller er ugyldig.');}
 if(!manifest.files||typeof manifest.files!=='object'||!Object.keys(manifest.files).some(p=>p.endsWith('index.html')))
  throw Error('Eksportmanifestet mangler genererte HTML-sider.');
 verifyPublicationManifest(zipFiles(archive),manifest);
 if(isNativePropertyRuntime(zipFiles(archive),{propertyRuntime})){
  const next=addPropertyGateway(zipFiles(archive),manifest);manifest=next.manifest;
  archive=writeZip([...next.files].map(([name,bytes])=>({name,bytes})));
  await atomicWrite(zip,archive);await atomicWrite(manifestPath,Buffer.from(JSON.stringify(manifest,null,2)+'\n'));
 }
 verifyPublicationRoutes(zipFiles(archive),site,{allowGeneratedFurnitureDetails:true});
 verifyReviewedPublicationShells(zipFiles(archive),site,staticRoutes(site),activeRenderer());
 if(hasDesign(site)||hasOccurrenceText(site)){
  tell(onProgress,'design','Tilpasser typografi og farger i offentlige sider …');
  const styled=applyPublicationDesign(archive,site,manifest);
  if(styled.archive!==archive){verifyManualZips(styled.archive,privateArchive,site,{requireNativeProperty:true,propertyRuntime});archive=styled.archive;manifest=styled.manifest;await atomicWrite(zip,archive);await atomicWrite(manifestPath,Buffer.from(JSON.stringify(manifest,null,2)+'\n'));}
 }
 if(hasGlobalContent(site)){
  tell(onProgress,'global-content','Oppdaterer juridiske dokumenter, topptekst og bunntekst …');
  const result=applyGlobalPublication(zipFiles(archive),site,manifest);archive=writeZip([...result.files].map(([name,bytes])=>({name,bytes})));manifest=result.manifest;
  verifyManualZips(archive,privateArchive,site,{requireNativeProperty:true,propertyRuntime});await atomicWrite(zip,archive);await atomicWrite(manifestPath,Buffer.from(JSON.stringify(manifest,null,2)+'\n'));
 }
 // All post-render module work goes through the host-owned publication pipeline.
 const processed=await runModulePublicationPipeline({archive,privateArchive,manifest,universalReports},createPublicationStages({site,propertyRuntime,expectedTemplate,projectId,universal,assistantExperience,analyticsPayload,assistantSourceHashes,securityPayload,universalPayloads,onSecurityReport,zipFiles,tell:(stage,message)=>tell(onProgress,stage,message)}),{
  validate:(next,stage)=>{try{verifyManualZips(next.archive,next.privateArchive,site,{requireNativeProperty:true,requireGateway:true,propertyRuntime});verifyPublicationManifest(zipFiles(next.archive),next.manifest,zipFiles(next.privateArchive));}catch(e){e.message+=' [Fase: '+stage.id+']';throw e;}}
 });
 ({archive,privateArchive,manifest}=processed);
 verifyManualZips(archive,privateArchive,site,{requireNativeProperty:true,requireGateway:true,propertyRuntime});
 assertNoPropertyWebsiteData(zipFiles(privateArchive));
 // The final furniture PHP routes and website-only asset cleanup run in the
 // host's finalizePackage phase, BEFORE Website Security protects the ZIP.
 // No public file or manifest is mutated after protection.
 const {universalPlan=null,analyticsPlan=null,universalRefs=[],securityPlan=null}=processed.results;
 await atomicWrite(zip,archive);await atomicWrite(privateZip,privateArchive);await atomicWrite(manifestPath,Buffer.from(JSON.stringify(manifest,null,2)+'\n'));
 if(securityPlan?.removed.length){const old=await readFile(removals,'utf8');await atomicWrite(removals,Buffer.from(old+'\n# Website Security: tidligere offentlig fil skal fjernes etter kontroll\n'+securityPlan.removed.join('\n')+'\n'));}
 verifyPublicationManifest(zipFiles(archive),manifest,zipFiles(privateArchive));
 verifyPublicationRoutes(zipFiles(archive),site,{structure:false,furnitureDynamic:true});
 verifyTemplateApiPublication(zipFiles(archive),requiredApiPaths);
 verifyFinalPublicationLayout(zipFiles(archive),staticRoutes(site),{checkNamedAssets:!securityOwnsAssets(securityPayload),phase:'Sluttkontroll etter modul- og sikkerhetsbehandling',propertyShells:expectedPropertyShells(site)});
 if(!securityOwnsAssets(securityPayload))verifyPublicationAssetVersions(zipFiles(archive));
 await mkdir(outputDir,{recursive:true});
 if(await realpath(outputDir)!==outputDir)throw Error('Eksportmappen må være en vanlig, kanonisk mappe.');
 const sidecar=join(outputDir,'CBPM-filer-som-skal-fjernes.txt');
 if((await projectInputFingerprint(folder,{moduleRoot:buildModuleRoot})).digest!==fingerprint.digest)throw Error('Prosjektfiler eller modulinnhold ble endret under bygging. Generer på nytt.');
 tell(onProgress,'package','Eksporterer separate ZIP-filer for www/ og kontomappen utenfor www/ …');
 const assistantInstructions=join(outputDir,'WSET-assistant-deployment.txt');
 const instructions=legacyAssistantInstructions(universalPlan);
 const copyDeliverables=async()=>{if(output!==zip)await atomicCopy(zip,output);if(privateOutput!==privateZip)await atomicCopy(privateZip,privateOutput);if(sidecar!==removals)await atomicCopy(removals,sidecar);await atomicWrite(assistantInstructions,instructions);};
 if(output!==zip)await replaceBuildArtifacts(outputDir,['01-WWW.zip','02-UTENFOR-WWW.zip','CBPM-filer-som-skal-fjernes.txt','WSET-assistant-deployment.txt'],copyDeliverables);else await copyDeliverables();
 tell(onProgress,'complete',`To ZIP-filer klare: pakk 02-UTENFOR-WWW.zip ut i kontomappen og 01-WWW.zip direkte i ${webRoot}/.`);
 return {universalRefs,universalReports:processed.universalReports,securityRef:securityPlan?.ref||null,securityManifestDigest:securityPlan?createHash('sha256').update(JSON.stringify(manifest,null,2)+'\n').digest('hex'):null,securitySummary:securityPlan?.report?.report?.auditAfter?.summary||null,analyticsPlan,inputFingerprint:fingerprint,webRoot,zipPath:output,privateZipPath:privateOutput,removalListPath:sidecar,
  pageCount:Object.keys(manifest.files).filter(p=>p.endsWith('index.html')).length,
  fileCount:Object.keys(manifest.files).length,bytes:archive.length+privateArchive.length,
  publicBytes:archive.length,privateBytes:privateArchive.length,assistantInstructions,universalTest:!!universalPlan,assistantCapabilities:universalPlan?.runtime.publishedCapabilities??null,warnings:[...report.warnings,...(requiredApiPaths.includes('api/rentals/catalogue.php')?['Utleie: publiser rentals.json og images/ separat til storage/imports/Property/Rentals/ ved siden av webroten. Nettsideeksporten inneholder ikke utleiedata.']:[]),...(securityPlan?['Website Security: lokal pakkekontroll bestått; se nettstedinnstillinger for rapport. Live-verifisering er separat.']:[]),...(universalPlan?['Universell testeksport – bruk separat testmiljø og les WSET-assistant-deployment.txt. Direkte serverpublisering er blokkert.',...universalPlan.unavailableCapabilities.map(c=>'Assistentfunksjon ikke publisert: '+c)]:[])]}; });
}
