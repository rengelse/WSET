// Real imported archives, actual extracted runtime, simulated local Ollama only.
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,writeFile,rm} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {importModule,changeProgramModule,moduleCatalogue,resolveBuildAssistant} from '../designer/core/module-management.mjs';
import {moduleReference} from '../designer/core/module-library.mjs';
import {createTranslationModuleService} from '../designer/core/translation-module-service.mjs';
import {createTranslationModule} from '../designer/runtime/translation-engine/index.mjs';
const [archive,assistant]=process.argv.slice(2);if(!archive||!assistant)throw Error('Usage: node tests/translation-module-import-check.mjs <Translation Engine MODULE ZIP> <Smart Assistant ZIP>');
const dir=await mkdtemp(join(tmpdir(),'wset29-actual-'));let service;
try{
 const paths={modules:join(dir,'Modules'),settings:join(dir,'Settings')};await mkdir(paths.modules);await mkdir(paths.settings);
 const old={model:'translategemma:12b',hardware:'auto',keepAlive:'30m',preload:false,cache:true,fallback:true};const settingsFile=join(paths.settings,'wset-translation.json');await writeFile(settingsFile,JSON.stringify(old));
 const a=await importModule({libraryRoot:paths.modules,archive:resolve(assistant)}),m=await importModule({libraryRoot:paths.modules,archive:resolve(archive)});
 const provider={id:'ollama-translategemma',status:async()=>({installed:true}),translate:async(model,{text})=>{assert.equal(model,old.model);assert.equal(text,'Hei');return 'Hola';}};
 service=createTranslationModuleService({workspacePaths:()=>paths,createRuntime:o=>createTranslationModule({...o,engineOptions:{provider}})});
 const project={projectId:'p',root:'/project/p',site:{smartAssistant:{enabled:true,moduleRef:moduleReference(a)}},template:{engine:'cbpm-astro-v1'}};
 const before=structuredClone(project);assert.equal(await service.preload(),false);await assert.rejects(service.translate({source:'no',target:'es',text:'Hei'}),/Velg en kompatibel/);
 await service.changeSelection(()=>changeProgramModule({libraryRoot:paths.modules,input:{id:m.id,action:'select',ref:moduleReference(m)}}));
 assert.equal((await service.settings()).model,old.model);assert.equal((await service.status()).moduleVersion,'1.0.0');assert.equal((await service.translate({source:'no',target:'es',text:'Hei'})).text,'Hola');assert.equal(await service.translateContent({source:'no',target:'es',text:'<p>Hei</p>'}),'<p>Hola</p>');
 assert.deepEqual(JSON.parse(await readFile(settingsFile)),old);assert.deepEqual(project,before);const c=await moduleCatalogue({libraryRoot:paths.modules,project});assert.equal(c.library.length,2);assert.equal(c.assigned.length,1);assert.equal(c.assigned[0].id,'smart-assistant');assert.equal((await resolveBuildAssistant({libraryRoot:paths.modules,project})).checksum,a.checksum);
 await service.changeSelection(()=>changeProgramModule({libraryRoot:paths.modules,input:{id:m.id,action:'clear'}}));await assert.rejects(service.translate({source:'no',target:'es',text:'Hei'}),/Velg en kompatibel/);
 console.log('PASS: actual Translation Engine and Smart Assistant ZIPs; explicit activation, retained settings, single text/content runtime, independent website module, clearing blocks translation; simulated provider.');
}finally{await service?.close();await rm(dir,{recursive:true,force:true});}
