import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,writeFile,rm,readdir,symlink,realpath,cp} from 'node:fs/promises';
import {watch,writeFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {spawn} from 'node:child_process';
import {readDesignerProject,persistDesignerProject,saveDesignerProjectAs,refreshSavedOwnFeed} from '../designer/core/project-storage.mjs';
import {startDesignerPreview} from '../designer/core/preview-server.mjs';
import {createProjectOperationGate} from '../designer/core/project-operation-gate.cjs';
import {nativeRoot,trustedExecutor} from './helpers/native-test-renderer.mjs';
import {syncOwnFeed,OWN_FEED} from './legacy-reference/property-owned-feed.mjs';
import {applyPropertyDraftCommand} from './legacy-reference/property-drafts.mjs';
import {importHeroVideo} from '../designer/core/hero-video.mjs';
import {importProjectImage} from '../designer/core/media-library.mjs';
import {readSafeProjectFile} from '../designer/core/safe-project-path.mjs';
const seed=JSON.parse(await readFile(new URL('./fixtures/website-seed.json',import.meta.url),'utf8'));
const lock='project/.wset-write.lock';
async function fixture(t){
 const base=await realpath(await mkdtemp(join(tmpdir(),'wset-transaction-')));t.after(()=>rm(base,{recursive:true,force:true}));
 assert.ok(nativeRoot,'Native testfixture mangler');
 const root=join(base,'source');await cp(nativeRoot,root,{recursive:true});
 // Retain the historical content fixture, but use a real, intact native renderer graph.
 await writeFile(join(root,'project/website.json'),JSON.stringify(seed));
 return {base,root,project:await readDesignerProject(root,{executor:trustedExecutor})};
}
const changed=(project,name)=>({...project,site:{...structuredClone(project.site),brand:{...project.site.brand,displayName:name}}});
const absent=path=>assert.rejects(readFile(path),{code:'ENOENT'});
const wait=()=>{let release;const promise=new Promise(r=>release=r);return {promise,release};};
const photo={file:'a1234567-abcd-1234-abcd-123456789abc.webp',name:'house.jpg',width:100,height:100,role:'photo'};
async function prepared(root,site){await mkdir(join(root,'project/property-draft-images'),{recursive:true});await writeFile(join(root,'project/property-draft-images',photo.file),'photo');return applyPropertyDraftCommand(site,{action:'property-draft:prepare',data:{type:'Villa',town:'Rojales',province:'Alicante',country:'Spain',price:'449000',currency:'EUR',price_freq:'sale',desc:Object.fromEntries(site.languages.map(l=>[l.code,'Test house'])),photos:[photo]}});}

test('P0: two competing saves allow exactly one commit and reject stale retry; backup is original bytes',async t=>{
 const {root,project}=await fixture(t),original=await readFile(join(root,'project/website.json'));
 const results=await Promise.allSettled([persistDesignerProject(changed(project,'SAVE-A')),persistDesignerProject(changed(project,'SAVE-B'))]);
 assert.equal(results.filter(x=>x.status==='fulfilled').length,1);const fail=results.find(x=>x.status==='rejected');assert.match(fail.reason.code,/WSET_(PROJECT_LOCKED|REVISION_CONFLICT)/);
 const win=results.find(x=>x.status==='fulfilled').value;assert.deepEqual(await readFile(win.backup),original);assert.equal((await readDesignerProject(root)).revision,win.revision);
 await assert.rejects(persistDesignerProject(changed(project,'STALE')),{code:'WSET_REVISION_CONFLICT'});await absent(join(root,lock));
});
test('P0: captured site is immutable across async saves, snapshot represents committed bytes',async t=>{
 const {root,project}=await fixture(t),request=changed(project,'CAPTURED'),pending=persistDesignerProject(request);request.site.brand.displayName='LATER EDIT';const saved=await pending;
 assert.equal((await readDesignerProject(root)).site.brand.displayName,'CAPTURED');assert.equal(JSON.parse(saved.sourceSnapshot).brand.displayName,'CAPTURED');assert.equal(request.site.brand.displayName,'LATER EDIT');
});
test('P0: filesystem write lock rejects an independent process; stale locks are not silently removed',async t=>{
 const {root,project}=await fixture(t);const lockfile=join(root,lock);await writeFile(lockfile,'held by other writer');
 const module=new URL('../designer/core/project-storage.mjs',import.meta.url).href;
 const child=spawn(process.execPath,['--input-type=module','-e',`import {readDesignerProject,persistDesignerProject} from ${JSON.stringify(module)};const p=await readDesignerProject(process.argv[1]);try{await persistDesignerProject(p);process.exitCode=2;}catch(e){console.log(e.code);if(e.code!=='WSET_PROJECT_LOCKED')process.exitCode=3;}`,root],{stdio:['ignore','pipe','pipe']});
 let out='',err='';child.stdout.on('data',b=>out+=b);child.stderr.on('data',b=>err+=b);const code=await new Promise((r,j)=>{child.once('error',j);child.once('close',r);});assert.equal(code,0,err);assert.match(out,/WSET_PROJECT_LOCKED/);assert.equal(await readFile(lockfile,'utf8'),'held by other writer');
 await assert.rejects(refreshSavedOwnFeed(project),{code:'WSET_PROJECT_LOCKED'});await rm(lockfile);await persistDesignerProject(changed(project,'AFTER LOCK'));
});
test('P0: external revision change during staging aborts commit and rolls back generated feed and images',async t=>{
 const {root,project}=await fixture(t),site=await prepared(root,project.site),external=JSON.stringify({...seed,brand:{...seed.brand,displayName:'EXTERNAL'}}),target=join(root,'project/website.json');
 let changedDuringStage=false;const w=watch(join(root,'project'),(_event,name)=>{if(!changedDuringStage&&String(name).startsWith('.website-')){changedDuringStage=true;writeFileSync(target,external);}});t.after(()=>w.close());
 await assert.rejects(persistDesignerProject({...project,site:{...project.site,brand:{...project.site.brand,displayName:'STAGED'}}}),{code:'WSET_REVISION_CONFLICT'});assert.equal(changedDuringStage,true);assert.equal(await readFile(target,'utf8'),external);
 const id=site.propertyDrafts.items[0].id,existing=join(root,'project/property-feeds/Existing');await absent(join(existing,OWN_FEED));await absent(join(existing,'images',id,photo.file));await absent(join(root,lock));assert.ok(!(await readdir(join(root,'project'))).some(x=>x.startsWith('.website-')));
});
test('Managed feed rollback restores previous XML and removes only images created by this transaction',async t=>{
 const {root,project}=await fixture(t),site=await prepared(root,project.site),existing=join(root,'project/property-feeds/Existing'),id=site.propertyDrafts.items[0].id;await mkdir(existing,{recursive:true});await writeFile(join(existing,'supplier.xml'),'supplier');const own=await syncOwnFeed(root,site);assert.ok((await readFile(join(existing,OWN_FEED))).length);await own.rollback();await absent(join(existing,OWN_FEED));await absent(join(existing,'images',id,photo.file));assert.equal(await readFile(join(existing,'supplier.xml'),'utf8'),'supplier');
});
test('Copy rejects links, stages invisibly, preserves empty destination and source; good copy independent',async t=>{
 const {base,root,project}=await fixture(t),dest=join(base,'copy'),secret=join(base,'outside.txt');await writeFile(secret,'PRIVATE');await mkdir(dest);const linked=join(root,'project','link.txt');await symlink(secret,linked,'file');
 await assert.rejects(saveDesignerProjectAs({...project,destination:dest}),/lenke|Utrygg/);assert.deepEqual(await readdir(dest),[]);assert.ok(!(await readdir(base)).some(x=>x.startsWith('.wset-copy-')));assert.equal(await readFile(secret,'utf8'),'PRIVATE');await rm(linked);
 await writeFile(join(root,'.env'),'SECRET');await mkdir(join(root,'project/backups'));await writeFile(join(root,'project/backups/old.json'),'old');
 const result=await saveDesignerProjectAs({...changed(project,'COPY'),destination:dest});assert.equal(result.root,dest);assert.equal((await readDesignerProject(dest)).site.brand.displayName,'COPY');assert.equal((await readDesignerProject(root)).site.brand.displayName,project.site.brand.displayName);await absent(join(dest,'.env'));await absent(join(dest,lock));await absent(join(dest,'project/backups/old.json'));
 await assert.rejects(saveDesignerProjectAs({...project,destination:dest}),/tom/);
});
test('Copy refuses destination junction and stale source revision',async t=>{
 const {base,root,project}=await fixture(t),outside=join(base,'outside'),alias=join(base,'alias');await mkdir(outside);await symlink(outside,alias,'junction');
 await assert.rejects(saveDesignerProjectAs({...project,destination:alias}),{code:'WSET_UNSAFE_PATH'});await persistDesignerProject(changed(project,'NEW'));
 await assert.rejects(saveDesignerProjectAs({...project,destination:join(base,'stale')}),{code:'WSET_REVISION_CONFLICT'});assert.deepEqual(await readdir(outside),[]);
});
test('Preview refuses linked files, linked directories and runtime script aliases, keeps legitimate routes and CSP',async t=>{
 const {base,root,project}=await fixture(t),outside=join(base,'outside');await mkdir(outside);await writeFile(join(outside,'secret.js'),'SECRET_MARKER');await writeFile(join(outside,'secret.png'),'SECRET_MARKER');
 await symlink(join(outside,'secret.png'),join(root,'public/assets/leak.png'),'file');await rm(join(root,'server/property/runtime'),{recursive:true,force:true});await mkdir(join(root,'server/property'),{recursive:true});await symlink(outside,join(root,'server/property/runtime'),'junction');await mkdir(join(root,'public/assets/flags'),{recursive:true});await rm(join(root,'public/assets/flags/no.svg'),{force:true});await symlink(join(outside,'secret.js'),join(root,'public/assets/flags/no.svg'),'file');
 const server=await startDesignerPreview({getSite:()=>project.site,getRoot:()=>root,getTemplate:()=>project.template});t.after(()=>server.close());
 const good=await fetch(server.url+'/styles.css');assert.equal(good.status,200);assert.equal(await good.text(),await readFile(join(nativeRoot,'public/styles.css'),'utf8'));assert.match(good.headers.get('content-security-policy'),/connect-src 'none'/);
 for(const path of ['/assets/leak.png','/assets/flags/no.svg','/property-map.js','/property-search.js','/project/website.json','/assets/%2e%2e%2fproject/website.json']){const r=await fetch(server.url+path);assert.equal(r.status,404,path);assert.doesNotMatch(await r.text(),/SECRET_MARKER/);}
 await rm(join(root,'public/styles.css'));await symlink(join(outside,'secret.js'),join(root,'public/styles.css'),'file');assert.equal((await fetch(server.url+'/styles.css')).status,404);
 await assert.rejects(readSafeProjectFile(root,'../outside/secret.js'),{code:'WSET_UNSAFE_PATH'});
});
test('Linked media directory cannot receive imported video or photo',async t=>{
 const {base,root}=await fixture(t),outside=join(base,'outside');await mkdir(outside);await rm(join(root,'public/assets'),{recursive:true});await symlink(outside,join(root,'public/assets'),'junction');const video=join(base,'video.mp4'),png=join(base,'photo.png');const bytes=Buffer.alloc(32);bytes.write('ftyp',4);await writeFile(video,bytes);await writeFile(png,'test');
 await assert.rejects(importHeroVideo(root,video),{code:'WSET_UNSAFE_PATH'});const sharp=()=>({metadata:async()=>({width:20,height:20})});await assert.rejects(importProjectImage({root,source:png,sharpModule:sharp}),{code:'WSET_UNSAFE_PATH'});assert.deepEqual(await readdir(outside),[]);
});
test('Operation gate blocks project transitions and conflicting writes while import/save is in progress and releases on errors',async()=>{
 const gate=createProjectOperationGate(),pause=wait();let committed=false;const write=gate.run('write',async()=>{await pause.promise;committed=true;});assert.equal(gate.busy(),true);
 const seen=[];const next=gate.run('transition',()=>seen.push('transition')),second=gate.run('write',()=>seen.push('write'));assert.deepEqual(seen,[]);assert.equal(await gate.run('read',()=>42),42);pause.release();await Promise.all([write,next,second]);assert.deepEqual(seen,['transition','write']);assert.equal(committed,true);assert.equal(gate.busy(),false);
 const duringSwitch=wait(),transition=gate.run('transition',()=>duringSwitch.promise);const after=[];const r=gate.run('read',()=>after.push('read')),w=gate.run('write',()=>after.push('write'));assert.deepEqual(after,[]);duringSwitch.release();await Promise.all([transition,r,w]);assert.deepEqual(after,['read','write']);
 await assert.rejects(gate.run('write',()=>{throw Error('failure');}),/failure/);assert.equal(gate.busy(),false);assert.equal(await gate.run('transition',()=>true),true);
});

test('Project session guard strips transport metadata and rejects an old session even after reopening the same project',async()=>{
 const {projectArguments}=await import('../designer/core/project-operation-gate.cjs');
 assert.deepEqual(projectArguments([{action:'test'},{__wsetProjectSession:'session-A'}],'session-A',{required:true}),[{action:'test'}]);
 assert.throws(()=>projectArguments([{__wsetProjectSession:'session-A'}],'session-B',{required:true}),/Prosjektet er endret/);
 assert.throws(()=>projectArguments([],'session-A',{required:true}),/økten mangler/);
 assert.deepEqual(projectArguments([{__wsetProjectSession:null}],null,{required:true}),[]);
});

// Repeat the transaction/copy path with each shipped external template, not just a mock fixture.
const realTemplates=['TEMPLATE','NORDIC','EXCLUSIVE','PROFESSIONAL','COASTAL','DYNAMIC','EXPLORER','CINEMATIC','INTERACTIVE','EDITORIAL'];
for(const name of realTemplates){const archive=name==='TEMPLATE'?process.env.WSET_TEST_NATIVE_TEMPLATE_ZIP:process.env['WSET_TEST_'+name+'_ZIP'];test(`Actual ${name}: save, stale revision protection and independent validated copy`,{skip:!archive},async t=>{
 const {importEditableProject}=await import('../designer/core/project-archive.mjs');const base=await realpath(await mkdtemp(join(tmpdir(),'wset-actual-transaction-')));t.after(()=>rm(base,{recursive:true,force:true}));
 const projects=join(base,'Projects');const imported=await importEditableProject({archive,projectsDir:projects,freshTemplateProject:true});const project=await readDesignerProject(imported.root);
 const saved=await persistDesignerProject(changed(project,'Transaction '+name));const reopened=await readDesignerProject(imported.root);assert.equal(reopened.revision,saved.revision);assert.equal(reopened.site.brand.displayName,'Transaction '+name);
 await assert.rejects(persistDesignerProject(changed(project,'STALE')),{code:'WSET_REVISION_CONFLICT'});
 const copy=await saveDesignerProjectAs({...reopened,destination:join(projects,'independent-copy')});assert.deepEqual(copy.template,reopened.template);assert.deepEqual(copy.site,reopened.site);
 await persistDesignerProject(changed(copy,'COPY ONLY'));assert.equal((await readDesignerProject(imported.root)).site.brand.displayName,'Transaction '+name);await absent(join(imported.root,lock));await absent(join(copy.root,lock));
});}
