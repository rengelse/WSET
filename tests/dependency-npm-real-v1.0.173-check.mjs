// Optional actual npm smoke check. WSET_NPM_TEST_CACHE points to a populated
// npm cache; offline mode avoids relying on registry access in release QA.
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,mkdir,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {installProjectDependencies} from '../designer/core/website-generator.mjs';
import {buildPackage} from '../designer/core/build-trust.mjs';
const root=await mkdtemp(join(tmpdir(),'wset-npm-real-'));
const pkg={name:'wset-npm-real',version:'1.0.0',scripts:{'export:site':'npm run build && node scripts/stage-contact-backend.mjs && node scripts/stage-property-backend.mjs && node scripts/package-manual-site.mjs',build:'npm run validate && astro build',validate:'node scripts/validate-project.mjs'},dependencies:{sharp:'0.34.1'}};
const cache=process.env.WSET_NPM_TEST_CACHE;
const runner=async ({root,args,env})=>{const result=spawnSync('npm',[...args,...(cache?['--offline','--cache='+cache]:[])],{cwd:root,env,encoding:'utf8',timeout:30000});console.log('npm '+args.join(' ')+'\n'+result.stdout+result.stderr);if(result.error)throw result.error;assert.equal(result.status,0);};
try{
 await writeFile(join(root,'package.json'),JSON.stringify(pkg));
 await mkdir(join(root,'node_modules','sharp'),{recursive:true});await writeFile(join(root,'node_modules','sharp','package.json'),JSON.stringify({name:'sharp',version:'0.34.1'}));
 await installProjectDependencies({root,runner});assert.deepEqual(await buildPackage(root),{locked:true});
 let lock=JSON.parse(await readFile(join(root,'package-lock.json'),'utf8'));console.log('Lock entries:',Object.keys(lock.packages).length,'Windows sharp:',!!lock.packages['node_modules/@img/sharp-win32-x64']);assert.ok(lock.packages['node_modules/@img/sharp-win32-x64']?.integrity);
 delete lock.packages['node_modules/sharp'].resolved;delete lock.packages['node_modules/sharp'].integrity;await writeFile(join(root,'package-lock.json'),JSON.stringify(lock));
 await assert.rejects(buildPackage(root),/mangler/);
 await installProjectDependencies({root,runner,repairGeneratedLock:true});assert.deepEqual(await buildPackage(root),{locked:true});
 const result=spawnSync(process.execPath,['-e','console.log(require("sharp").versions.sharp)'],{cwd:root,encoding:'utf8'});assert.equal(result.status,0,result.stderr);console.log('Actual native sharp loads:',result.stdout.trim());
 console.log('PASS actual npm lock resolution, CI, incomplete lock repair and native sharp import');
}finally{await rm(root,{recursive:true,force:true});}
