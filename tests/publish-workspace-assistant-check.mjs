// Real template and module packaging scripts; offline renderer and isolated dependency fixtures, not Astro or live hosting.
import assert from 'node:assert/strict';
import {cp,mkdtemp,mkdir,readFile,writeFile,rm,readdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {importEditableProject} from '../designer/core/project-archive.mjs';
import {readDesignerProject,persistDesignerProject} from '../designer/core/project-storage.mjs';
import {importModule,changeProjectModule,resolveBuildAssistant,changeProgramModule} from '../designer/core/module-management.mjs';
import {assistantReference,moduleReference} from '../designer/core/module-library.mjs';
import {zipFiles} from '../designer/core/website-generator.mjs';
import {generatePublishWebsite} from '../designer/core/publish-workspace.mjs';
import {exportMatches} from '../designer/core/project-integrity.mjs';
import {archiveDigests,websitePlan} from '../designer/core/server-publication.mjs';
const [template,archive,programArchive]=process.argv.slice(2);if(!template||!archive)throw Error('Provide template and assistant ZIP paths.');
const base=await mkdtemp(join(tmpdir(),'wset26-export-'));
try{
 const libraryRoot=join(base,'Modules'),item=await importEditableProject({archive:resolve(template),projectsDir:join(base,'Projects'),freshTemplateProject:true});
 const root=item.root,projectId='wset26-module-build';let project={...await readDesignerProject(root),projectId};
 const m=await importModule({libraryRoot,archive:resolve(archive)});const ref=assistantReference(m);
 const edit=async(action,ref)=>{project.site=await changeProjectModule({libraryRoot,project,input:{id:'smart-assistant',projectId,root,action,ref}});};
 if(programArchive){const program=await importModule({libraryRoot,archive:resolve(programArchive)});await changeProgramModule({libraryRoot,input:{id:program.id,action:'select',ref:moduleReference(program)}});}
 const getModule=()=>resolveBuildAssistant({libraryRoot,project});
 assert.equal(await getModule(),null);
 await edit('select',ref);await edit('enable');
 const astro=join(root,'node_modules/astro'),maps=join(root,'node_modules/maplibre-gl/dist');await mkdir(join(astro,'bin'),{recursive:true});await mkdir(maps,{recursive:true});await writeFile(join(astro,'package.json'),JSON.stringify({bin:{astro:'./bin/astro.mjs'}}));await writeFile(join(astro,'bin/astro.mjs'),'// isolated offline test');for(const ext of ['js','css'])await writeFile(join(maps,'maplibre-gl.'+ext),'/* test only */');
 const destination=join(base,'export');let previous=null;
 for(const enabled of [true,false]){
  if(!enabled){await edit('disable');assert.deepEqual(project.site.smartAssistant.moduleRef,ref);}
  const saved=await persistDesignerProject(project);project={...await readDesignerProject(root),projectId};
  const selected=await getModule();assert.equal(selected?.checksum??null,enabled?ref.checksum:null);
  if(previous)assert.equal(await exportMatches(previous,project,selected?.root||null),false);
  const result=await generatePublishWebsite({root,site:project.site,projectId,expectedTemplate:project.template,expectedRevision:saved.revision,moduleRoot:selected?.root||null,runner:async options=>{
   assert.equal(options.moduleRoot,enabled?m.root:null);
   const env={...process.env,WSET_ASSISTANT_MODULE_ROOT:options.moduleRoot||'',WSET_WEB_ROOT:'www'};
   const run=script=>execFileSync('node',['scripts/'+script+'.mjs'],{cwd:root,encoding:'utf8',env});
   await rm(join(root,'dist'),{recursive:true,force:true});run('generate-offline-preview');await cp(join(root,'preview-offline'),join(root,'dist'),{recursive:true});
   if(enabled){async function walk(dir){for(const e of await readdir(dir,{withFileTypes:true})){const path=join(dir,e.name);if(e.isDirectory())await walk(path);else if(e.name.endsWith('.html')){const raw=await readFile(path,'utf8');await writeFile(path,raw.replace(/(<script\b[^>]*id="wset-smart-assistant-config"[^>]*>)([\s\S]*?)(<\/script>)/g,(_,a,j,z)=>{const c=JSON.parse(j);c.preview=false;c.live=true;c.endpoint='/api/assistant/api.php';return a+JSON.stringify(c)+z;}));}}}await walk(join(root,'dist'));await cp(join(m.root,'frontend/smart-assistant-live.js'),join(root,'dist/smart-assistant-live.js'));}
   for(const script of ['stage-contact-backend','stage-property-backend','package-manual-site'])run(script);
  }});
  const pub=zipFiles(await readFile(result.zipPath)),priv=zipFiles(await readFile(result.privateZipPath));assert.equal(pub.has('api/assistant/api.php'),enabled);assert.equal(priv.has('app/assistant/entry-api.php'),enabled);assert.equal(pub.has('api/assistant/session.php'),enabled);if(programArchive)for(const f of [...pub.keys(),...priv.keys()])assert.doesNotMatch(f,/translation-engine|wset-translation\.json|translategemma|ollama/i);
  for(const [name,bytes] of pub)if(!name.endsWith('/'))assert.deepEqual(await readFile(join(result.publishPath,result.webRoot,name)),bytes);
  for(const [name,bytes] of priv)if(!name.endsWith('/'))assert.deepEqual(await readFile(join(result.publishPath,name)),bytes);
  assert.ok(await readFile(result.backupPath));
  previous={universalTest:result.universalTest,root,revision:JSON.stringify(project.site),inputDigest:result.inputFingerprint.digest,publicZip:result.zipPath,privateZip:result.privateZipPath,webRoot:result.webRoot,moduleRoot:selected?.root||null,digests:await archiveDigests(result.zipPath,result.privateZipPath)};
  assert.equal(await exportMatches(previous,project,selected?.root||null),true);await websitePlan({...previous,accountRoot:'/account'});
  console.log(JSON.stringify({template:project.template.id,enabled,module:selected?.version??null,publicFiles:pub.size,privateFiles:priv.size,exportMatches:true,publicationPlan:true}));
 }
 assert.equal(await getModule(),null);console.log('PASS: project settings → module resolution → actual offline two-ZIP generation → publication readiness, enabled and disabled, with stale export rejected.');
}finally{await rm(base,{recursive:true,force:true});}
