import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {projectInputFingerprint} from '../designer/core/project-integrity.mjs';
import {approveBuild} from '../designer/core/build-trust.mjs';

const packageJson={name:'wset-test-site',scripts:{'export:site':'npm run build && node scripts/stage-contact-backend.mjs && node scripts/stage-property-backend.mjs && node scripts/package-manual-site.mjs',build:'npm run validate && astro build',validate:'node scripts/validate-project.mjs'}};

test('kildekodegodkjenning gjelder uendret kode, mens nettsideinnhold kan redigeres',async t=>{
 const root=await mkdtemp(join(tmpdir(),'wset-v87-trust-'));t.after(()=>rm(root,{recursive:true,force:true}));
 await mkdir(join(root,'project'));await mkdir(join(root,'server'));
 await writeFile(join(root,'package.json'),JSON.stringify(packageJson));
 await writeFile(join(root,'project/website.json'),'{}');
 await writeFile(join(root,'server/runtime.php'),'<?php echo 1;');
 const first=await projectInputFingerprint(root);
 await writeFile(join(root,'project/website.json'),'{"title":"Ny tekst"}');
 const content=await projectInputFingerprint(root);
 assert.notEqual(first.digest,content.digest,'full eksportfingeravtrykk må oppdateres');
 assert.equal(first.codeDigest,content.codeDigest,'samme kildekode skal ikke utløse ny kodegodkjenning');
 let approval;
 await approveBuild(root,null,request=>{approval=request;return true;});
 assert.equal(approval.codeDigest,first.codeDigest);
 assert.equal(approval.root,root);
 await writeFile(join(root,'server/runtime.php'),'<?php echo 2;');
 const modified=await projectInputFingerprint(root);
 assert.notEqual(modified.codeDigest,content.codeDigest,'endret PHP-kode krever ny godkjenning');
});

test('eksport-UI har kort resultatsammendrag og sammenleggbare advarsler',async()=>{
 const {readFileSync}=await import('node:fs');const {resolve}=await import('node:path');
 const html=readFileSync(resolve('designer/ui/index.html'),'utf8'),js=readFileSync(resolve('designer/ui/app.js'),'utf8');
 assert.match(html,/<details id="export-warnings"/);
 assert.match(js,/renderExportWarnings\(result\.warnings\)/);
 assert.doesNotMatch(js,/result\.warnings\.join\(' · '\)/);
 assert.match(js,/ZIP lagret i Backup/);
});
