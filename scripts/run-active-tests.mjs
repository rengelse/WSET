import {readFile,readdir,mkdir} from 'node:fs/promises';
import {resolve,join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readSafeProjectZipEntries} from '../designer/core/project-archive.mjs';
import {spawnSync} from 'node:child_process';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const manifest=JSON.parse(await readFile(join(root,'tests/active-test-suite.json'),'utf8'));
const listed=manifest.active.map(x=>x.file);
const disk=(await readdir(join(root,'tests'))).filter(n=>n.endsWith('.test.mjs')).map(n=>'tests/'+n).sort();
if(new Set(listed).size!==listed.length||JSON.stringify([...listed].sort())!==JSON.stringify(disk))throw Error('Testinventar avviker fra disk; registrer alle nye/fjernede testfiler før kjøring.');
const browser=(await readdir(join(root,'tests'))).filter(n=>n.endsWith('browser.py')).map(n=>'tests/'+n).sort();
if(JSON.stringify([...manifest.browserScripts].sort())!==JSON.stringify(browser))throw Error('Nettlesertestinventar avviker fra disk.');
const other=(await readdir(join(root,'tests'),{withFileTypes:true})).filter(x=>x.isFile()&&x.name!=='active-test-suite.json'&&!x.name.endsWith('.test.mjs')&&!x.name.endsWith('browser.py')).map(x=>'tests/'+x.name).sort();
if(JSON.stringify(manifest.otherScripts.map(x=>x.file).sort())!==JSON.stringify(other))throw Error('Manuelt test-/hjelpeskriptinventar avviker fra disk.');
let malRoot,malArchive,reportDir,inventory=false,concurrency='2';
for(let i=2;i<process.argv.length;i++){
 const key=process.argv[i];if(key==='--inventory'){inventory=true;continue;}
 if(!['--mal-root','--mal-archive','--report-dir','--concurrency'].includes(key)||!process.argv[i+1]||process.argv[i+1].startsWith('--'))throw Error('Ugyldig argument: '+key);
 const v=process.argv[++i];if(key==='--mal-root')malRoot=resolve(v);if(key==='--mal-archive')malArchive=resolve(v);if(key==='--report-dir')reportDir=resolve(v);if(key==='--concurrency'){if(!/^[1-9]\d*$/.test(v))throw Error('Ugyldig concurrency');concurrency=v;}
}
console.log(`Aktiv pakke: ${listed.length} Node-testfiler. ${browser.length} separate nettleserskript; ${other.length} andre skript/hjelpefiler. Ingen automatisk ekskludering av feilende filer.`);
if(inventory){console.log(Object.fromEntries([...new Set(manifest.active.map(x=>x.classification))].map(c=>[c,manifest.active.filter(x=>x.classification===c).length])));process.exit(0);}
const env={...process.env};
if(malRoot){
 const descriptor=JSON.parse(await readFile(join(malRoot,'project/template.json'),'utf8'));
 const packageVersion=JSON.parse(await readFile(join(malRoot,'package.json'),'utf8')).version;
 if(descriptor.id!==manifest.currentNativeFixture.id||descriptor.templateVersion!==manifest.currentNativeFixture.version||packageVersion!==descriptor.templateVersion||descriptor.renderContract?.version!==2||descriptor.layout?.version!==2)throw Error('Feil native testgrunnlag: forventet gjeldende MAL-12 '+manifest.currentNativeFixture.version+'.');
 env.WSET_TEST_NATIVE_TEMPLATE_ROOT=malRoot;env.MAL_NATIVE_ROOT=malRoot;console.log('Native fixture: '+descriptor.id+' '+descriptor.templateVersion+' (oppgitt rot).');
}else console.log('Ingen eksplisitt --mal-root; eventuelle manglende fixtures kan gi feil eller skip. Ingen skip regnes som bestått.');
if(malArchive){
 const entries=readSafeProjectZipEntries(await readFile(malArchive));
 const find=n=>entries.find(x=>x.name===n)?.bytes;
 const descriptor=JSON.parse(find('project/template.json'));
 const meta=JSON.parse(find('wset-project.json'));
 if(descriptor.id!==manifest.currentNativeFixture.id||descriptor.templateVersion!==manifest.currentNativeFixture.version||meta.kind!=='template'||JSON.stringify(meta.template)!==JSON.stringify(descriptor)||JSON.parse(find('package.json')).version!==descriptor.templateVersion||descriptor.renderContract?.version!==2||descriptor.layout?.version!==2)throw Error('Feil native malarkiv: forventet gjeldende MAL-12 '+manifest.currentNativeFixture.version+'.');
 if(malRoot&&!find('project/template.json').equals(await readFile(join(malRoot,'project/template.json'))))throw Error('Ulik malrot og arkiv.');
 env.WSET_TEST_NATIVE_TEMPLATE_ZIP=malArchive;env.WSET_TEST_LOCAL_TEMPLATE_ZIP=malArchive;console.log('Native archive: '+descriptor.id+' '+descriptor.templateVersion+' (oppgitt ZIP).');
}else console.log('Ingen eksplisitt --mal-archive; malarkivtester kan mangle grunnlag.');
const args=['--test','--test-concurrency='+concurrency];
if(reportDir){await mkdir(reportDir,{recursive:true});args.push('--test-reporter=spec','--test-reporter='+join(root,'recovery/V275/test-reporter.mjs'),'--test-reporter-destination='+join(reportDir,'full-'+listed.length+'.log'),'--test-reporter-destination='+join(reportDir,'full-'+listed.length+'.jsonl'));}
else args.push('--test-reporter=spec');
const run=spawnSync(process.execPath,[...args,...listed],{cwd:root,env,stdio:'inherit'});
if(run.error)throw run.error;process.exitCode=run.status??1;
