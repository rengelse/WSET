/** The build executes trusted template code under the current OS user. This is not a sandbox. */
import {readFile,lstat} from 'node:fs/promises';
import {join} from 'node:path';
import {readSafeProjectFile} from './safe-project-path.mjs';
import {projectInputFingerprint} from './project-integrity.mjs';
const expectedExport='npm run build && node scripts/stage-contact-backend.mjs && node scripts/stage-property-backend.mjs && node scripts/package-manual-site.mjs';
const semver=/^[~^]?\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
export function validateBuildPackage(pkg){
 const scripts=pkg?.scripts||{};
 if(scripts['export:site']!==expectedExport||!['npm run validate && astro build','npm run module:prepare && npm run validate && astro build'].includes(scripts.build)||scripts.validate!=='node scripts/validate-project.mjs'||(scripts.build.includes('module:prepare')&&scripts['module:prepare']!=='node scripts/prepare-modules.mjs'))throw Error('Prosjektet bruker ikke den godkjente CBPM-eksportmotoren.');
 for(const key of ['preinstall','install','postinstall','prepare','prepublish','prepublishOnly','prepack','postpack','prebuild','postbuild','prevalidate','postvalidate','premodule:prepare','postmodule:prepare','preexport:site','postexport:site'])if(Object.hasOwn(scripts,key))throw Error('Uventet npm lifecycle-script: '+key);
 if(pkg.workspaces||pkg.overrides||pkg.resolutions||pkg.optionalDependencies||pkg.bundleDependencies||pkg.bundledDependencies)throw Error('Uventet avhengighetskonfigurasjon i nettstedet.');
 for(const section of ['dependencies','devDependencies','peerDependencies'])for(const [name,version] of Object.entries(pkg[section]||{}))if(!/^(?:@[a-z0-9_.-]+\/)?[a-z0-9_.-]+$/.test(name)||typeof version!=='string'||!semver.test(version))throw Error('Ugyldig eller ekstern npm-avhengighet: '+name);
 return true;
}
// npm may omit registry metadata when it reconstructs a lock from an existing
// node_modules tree. Such entries are NOT trusted for install/build. Only the
// caller that has verified that the lock is locally generated may request repair.
const packageSegment='(?:@[a-z0-9_.-]+/)?[a-z0-9_.-]+';
const lockPath=new RegExp('^node_modules/'+packageSegment+'(?:/node_modules/'+packageSegment+')*$');
const registryArtifact=value=>typeof value==='string'&&/^https:\/\/registry\.npmjs\.org\/[^\s?#\\]+$/.test(value);
const strongIntegrity=value=>typeof value==='string'&&/^sha(?:256|384|512)-[A-Za-z0-9+/=]+$/.test(value);
const exactVersion=/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
export function validateBuildLock(pkg,lock,{allowIncompleteGeneratedLock=false}={}){
 if(lock?.lockfileVersion!==3||!lock.packages||typeof lock.packages!=='object'||Array.isArray(lock.packages))throw Error('Ugyldig npm-låsfil.');
 if(lock.packages['']?.name!==pkg.name)throw Error('Npm-låsfil samsvarer ikke med nettstedet.');
 const incomplete=[];
 for(const [name,entry] of Object.entries(lock.packages)){
  if(!name)continue;
  const fail=reason=>{throw Error('Ubetrodd avhengighet i npm-låsfil: '+name+' ('+reason+')');};
  if(!lockPath.test(name)||name.split('/').some(x=>!x||x==='.'||x==='..')||!entry||typeof entry!=='object'||Array.isArray(entry)||entry.link)fail('ugyldig pakkesti eller lenke');
  const missingSource=entry.resolved===undefined,missingIntegrity=entry.integrity===undefined;
  if(!missingSource&&!registryArtifact(entry.resolved))fail('ikke godkjent pakkekilde');
  if(!missingIntegrity&&!strongIntegrity(entry.integrity))fail('ugyldig integritet');
  if(missingSource||missingIntegrity){
   if(!allowIncompleteGeneratedLock||entry.inBundle||typeof entry.version!=='string'||!exactVersion.test(entry.version))fail('mangler '+[missingSource?'pakkekilde':null,missingIntegrity?'integritet':null].filter(Boolean).join(' og '));
   incomplete.push(name);
  }
 }
 return incomplete;
}
export async function buildPackage(root,{allowIncompleteGeneratedLock=false}={}){
 const pkg=JSON.parse(await readSafeProjectFile(root,'package.json',{maxBytes:1024*1024}));validateBuildPackage(pkg);
 // Imported npm configuration can override registry, lifecycle and shell options.
 try{await lstat(join(root,'.npmrc'));throw Error('Prosjektets .npmrc er ikke godkjent for WSET-bygg.');}catch(e){if(e.code!=='ENOENT')throw e;}
 let lock;try{lock=JSON.parse(await readSafeProjectFile(root,'package-lock.json',{maxBytes:16*1024*1024}));}catch(e){if(e.code!=='ENOENT')throw e;}
 const incomplete=lock===undefined?[]:validateBuildLock(pkg,lock,{allowIncompleteGeneratedLock});
 if(incomplete.length)return {locked:true,incomplete};
 return {locked:!!lock};
}
export function buildEnvironment(extra={},source=process.env){
 const allowed=/^(?:PATH|PATHEXT|SystemRoot|WINDIR|ComSpec|TEMP|TMP|TMPDIR|HOME|USERPROFILE|APPDATA|LOCALAPPDATA|PROGRAMFILES(?:\(X86\))?|PROCESSOR_ARCHITECTURE|LANG|LC_ALL|NUMBER_OF_PROCESSORS)$/i;
 return {...Object.fromEntries(Object.entries(source).filter(([key])=>allowed.test(key))),npm_config_ignore_scripts:'true',npm_config_registry:'https://registry.npmjs.org/',...extra};
}
export async function approveBuild(root,moduleRoot,approve){
 const pkg=await buildPackage(root),fingerprint=await projectInputFingerprint(root,{moduleRoot});
 if(typeof approve!=='function'||!await approve({...pkg,digest:fingerprint.digest,codeDigest:fingerprint.codeDigest,root}))throw Error('Nettsidebygging krever eksplisitt godkjenning av prosjektets kildekode.');
 await buildPackage(root);if((await projectInputFingerprint(root,{moduleRoot})).digest!==fingerprint.digest)throw Error('Prosjektet ble endret etter godkjenning.');return fingerprint;
}

/** Ensure generated files are fresh, and preserve last successful artifacts on a handled failure. */
export async function replaceBuildArtifacts(directory,names,work){
 const fs=await import('node:fs/promises'),{canonicalDirectory}=await import('./safe-project-path.mjs');
 await fs.mkdir(directory,{recursive:true});const dir=await canonicalDirectory(directory);
 const entries=[...new Set(names)];for(const name of entries)if(typeof name!=='string'||!/^[A-Za-z0-9_.-]+$/.test(name)||['.','..'].includes(name))throw Error('Ugyldig eksportfilnavn.');
 const exists=async file=>{try{const s=await fs.lstat(file);if(!s.isFile()||s.isSymbolicLink())throw Error('Utrygg eksportfil: '+file);return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}};
 const prior=[];for(const name of entries)if(await exists(join(dir,name)))prior.push(name);
 const backup=await fs.mkdtemp(join(dir,'.wset-build-previous-'));const moved=[];let started=false,success=false,restoreFailed=false;
 try{
  for(const name of prior){await fs.rename(join(dir,name),join(backup,name));moved.push(name);}
  started=true;const result=await work();for(const name of entries)if(!await exists(join(dir,name)))throw Error('Bygget mangler en ny eksportfil: '+name);success=true;return result;
 }catch(e){
  try{if(started)for(const name of entries)await fs.rm(join(dir,name),{force:true});for(const name of moved)await fs.rename(join(backup,name),join(dir,name));}catch(restore){restoreFailed=true;throw Error(e.message+' · Tidligere eksport må gjenopprettes manuelt fra '+backup+': '+restore.message);}
  throw e;
 }finally{if(success||!restoreFailed)await fs.rm(backup,{recursive:true,force:true}).catch(()=>{});}
}
