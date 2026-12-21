import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile, mkdtemp, rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {applyEditorCommand} from '../designer/core/editor-operations.mjs';
import {nativePreviewRow} from '../designer/core/native-workspace.mjs';
import {validatePropertyModules} from '../designer/engines/cbpm-astro-v1/lib/property-modules.mjs';
import {upgradeArchive,currentUpgradeHash,targetVersion} from '../designer/core/server-lifecycle.mjs';
import {recoveryPayload} from '../designer/core/property-service-recovery.mjs';
const fixture={team:[{id:'one',name:'One'},{id:'two',name:'Two'},{id:'hidden',name:'Hidden',isVisible:false}],propertyModules:{},languages:[]};
const choose=(s,value)=>applyEditorCommand(s,{action:'property-module:update',field:'contactAgentIds',value}).site;
test('ordered selection preserves employee records and supports explicit empty and automatic',()=>{
 const s=choose(fixture,['two','one']);assert.deepEqual(s.propertyModules.contactAgentIds,['two','one']);assert.deepEqual(s.team,fixture.team);assert.deepEqual(fixture.propertyModules,{});
 assert.deepEqual(validatePropertyModules(s).errors,[]);assert.deepEqual(choose(s,[]).propertyModules.contactAgentIds,[]);assert.equal(Object.hasOwn(choose(s,null).propertyModules,'contactAgentIds'),false);
 for(const ids of [['hidden'],['one','one'],['unknown'],'one'])assert.throws(()=>choose(s,ids));
});
test('actual native preview recovers explicit imported floorplan marker, preserves manual media role and restrictions',()=>{
 const node=(name,text='',children=[])=>({name,text,children,attrs:{}});
 const url='https://cdn.vendor.com/plan.jpg',photo='https://cdn.vendor.com/photo.jpg',tree=node('property','',[node('images','',[node('image','',[node('url',url),node('tags','',[node('tag','floorplan')])]),node('image','',[node('url',photo)])])]);
 const raw={property_id:'1',category:'Existing',visible:1,lifecycle:'available',reference:'ref',fields:{source_data:tree,media:[{type:'image',url},{type:'image',url:photo},{type:'image',url:'https://cdn.vendor.com/hidden.jpg',role:'floorplan',restricted:true}]}};
 const res=nativePreviewRow(raw,'https://www.vendor.com');
 assert.deepEqual(res.images.map(i=>i.kind),['floorplan','photo']);assert.equal(raw.fields.media[0].role,undefined);
 raw.fields.media[0].role='photo';assert.deepEqual(nativePreviewRow(raw,'https://www.vendor.com').images.map(i=>i.kind),['photo','photo']);
});
test('current upgrade package pinned, full new runtime manifest and recovery payload verified',async t=>{
 assert.equal(targetVersion,'0.4.20');const bytes=await upgradeArchive('0.4.18');assert.equal(createHash('sha256').update(bytes).digest('hex'),currentUpgradeHash);
 const dir=await mkdtemp(join(tmpdir(),'wset356-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 assert.equal(spawnSync('tar',['-xzf','-','-C',dir],{input:bytes}).status,0);
 assert.equal(spawnSync('bash',['-n',join(dir,'upgrade.sh')]).status,0);
 for(const line of (await readFile(join(dir,'new.sha256'),'utf8')).trim().split('\n')){
  const [hash,name]=line.split(/\s+/);assert.equal(createHash('sha256').update(await readFile(new URL('../designer/runtime/property-service/'+name,import.meta.url))).digest('hex'),hash);
 }
 assert.ok((await recoveryPayload()).has('publication.php'));
});
test('actual PHP upgrade acceptance checks floorplan source and legacy data',{skip:spawnSync('php',['-v']).status!==0},async t=>{
 const dir=await mkdtemp(join(tmpdir(),'wset356-php-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 assert.equal(spawnSync('tar',['-xzf','-','-C',dir],{input:await upgradeArchive('0.4.12')}).status,0);
 const run=spawnSync('php',[join(dir,'verify-floorplans.php'),new URL('../designer/runtime/property-service',import.meta.url).pathname],{encoding:'utf8'});assert.equal(run.status,0,run.stderr+run.stdout);
});
