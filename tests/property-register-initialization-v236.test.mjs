import {mockPropertyCommit} from './prepared-property-transport-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,rm,readFile,writeFile,lstat,readdir,copyFile,rename,unlink,rmdir,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {readServerRegister,recoverServerRegister,cacheServerRegister,loadServerRegister,writeServerMarking,writeServerFields,repairRegisterDirectories,guardPropertyPublication} from './legacy-reference/property-server-register.mjs';
import {readPublicationOwnership,ownershipPlan} from '../designer/core/publication-transaction.mjs';
import {saveUrlSource,syncUrlSource,listImportQueue,approveUrlProperty} from './legacy-reference/property-url-feeds.mjs';
import {parsePropertyFeed} from '../designer/core/property-xml.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
const put=async(p,b)=>{await mkdir(dirname(p),{recursive:true});await writeFile(p,b);};
const xml=Buffer.from('<root><kyero><feed_version>3</feed_version></kyero><property><id>abc</id><date>2026-12-10 12:00:00</date><ref>Nabc</ref><price>350000</price><currency>EUR</currency><price_freq>sale</price_freq><type>Villa</type><town>Orihuela</town><province>Alicante</province><desc><no>Original</no></desc></property></root>');
const profile={id:'profile',protocol:'sftp',host:'example.test',port:22,username:'owner',fingerprint:'SHA256:example'};
const session=()=>{const stat=async p=>{try{const v=await lstat(p);return {type:v.isDirectory()?'directory':v.isFile()?'file':'link',size:v.size,modified:v.mtime.toISOString()};}catch(e){if(e.code==='ENOENT')return undefined;throw e;}};return {propertyCommit:mockPropertyCommit,lstat:stat,realpath:async p=>p,list:async p=>Promise.all((await readdir(p)).map(async n=>({name:n,...await stat(join(p,n))}))),download:(a,b)=>copyFile(a,b),upload:async(a,b,cb)=>{await copyFile(a,b);cb?.((await lstat(b)).size);},hashFile:async p=>{const b=await readFile(p);return {sha256:hash(b),size:b.length};},mkdir:p=>mkdir(p),rename,unlink,rmdir,isOpen:()=>true};};
const fixture=fn=>async()=>{const root=await mkdtemp(join(tmpdir(),'wset232-'));try{const account=join(root,'host'),web=join(account,'www'),priv=join(account,'storage/imports/Property'),manifest=join(account,'.wset-publication-ownership.json'),runtime=Buffer.from('<?php // existing runtime');await mkdir(web,{recursive:true});await mkdir(join(priv,'Existing'),{recursive:true});await put(join(priv,'New','legacy.xml'),xml);await put(join(account,'app/properties/cbpm-repository.php'),runtime);await put(join(account,'storage/property/operators.json'),JSON.stringify({format:2,nextId:1,ids:{},decisions:{}}));const bytes=Buffer.from(JSON.stringify({schema:1,owner:'original',web,files:{'app/properties/cbpm-repository.php':hash(runtime)}}));await put(manifest,bytes);const target={session:session(),account,web,profile,profileId:profile.id,journalDir:join(root,'journal')};await fn({root,target,manifest,bytes,priv});}finally{await rm(root,{recursive:true,force:true});}};
const recover=(t,id='new-pc')=>recoverServerRegister(t,id,async()=>true);
const reopen=(t,d)=>readServerRegister({...t,owner:d.owner,recovery:d.recovery});
test('approved legacy target survives deleted website manifest and an empty New folder',fixture(async({target,manifest,priv})=>{
 const d=await recover(target);await unlink(manifest);await unlink(join(priv,'New','legacy.xml'));
 const blank=await reopen(target,d);assert.equal(blank.records.length,0);assert.equal(blank.files.length,0);
 assert.equal(blank.manifest['New/wset-listing-status.json'],null);
 assert.equal(blank.recovery.publisher,'original');await assert.rejects(readFile(manifest),{code:'ENOENT'});
 assert.throws(()=>guardPropertyPublication({account:target.account,web:target.web,rows:[{dest:join(priv,'New','redsp.xml'),type:'file',policy:'replace',bytes:xml}]},blank),/Gammel lokal nybyggfil/);
 const plan=guardPropertyPublication({account:target.account,web:target.web,rows:[{dest:join(priv,'New','url-'+ 'a'.repeat(24)+'.xml'),type:'file',policy:'replace',bytes:xml}]},blank);
 assert.equal(plan.rows[0].expectedHash,null);
}));
test('empty existing register reconnects without website manifest only after explicit approval',fixture(async({root,target,manifest,priv})=>{
 await unlink(manifest);await unlink(join(priv,'New','legacy.xml'));
 await assert.rejects(readServerRegister({...target,owner:'new-pc'}),{code:'REGISTER_APPROVAL_REQUIRED'});
 assert.equal(await recoverServerRegister(target,'new-pc',async info=>{assert.equal(info.count,0);assert.equal(info.independent,true);return false;}),null);
 const d=await recover(target);assert.equal(d.recovery.independent,true);assert.equal(d.files.length,0);
 await cacheServerRegister(root,d);const saved=await loadServerRegister(root,'new-pc');assert.deepEqual(saved.recovery,d.recovery);assert.equal((await reopen(target,saved)).records.length,0);
 await assert.rejects(readPublicationOwnership(target.session,target,'new-pc',root,{required:true}),/Eierskapsmanifest mangler/);
 await assert.rejects(readFile(manifest),{code:'ENOENT'});
 // A later website manifest must not be changed or adopted by the independent binding.
 const other=Buffer.from(JSON.stringify({schema:1,owner:'other',web:target.web,files:{}}));await put(manifest,other);
 assert.equal((await reopen(target,saved)).records.length,0);assert.deepEqual(await readFile(manifest),other);
 await assert.rejects(ownershipPlan(target.session,{...target,kind:'website',rows:[]},'new-pc',root),/annet prosjekt/);
 await assert.rejects(reopen({...target,profile:{...profile,fingerprint:'changed'}},saved),/Serverprofilen er endret/);
}));
test('repair initializes empty server paths without installing PHP or creating manifest; cancellation is non-destructive',fixture(async({target,manifest})=>{
 await unlink(manifest);await rm(join(target.account,'storage'),{recursive:true});await rm(join(target.account,'app'),{recursive:true});
 assert.deepEqual(await repairRegisterDirectories(target,'new-pc',null,async()=>false),{cancelled:true});await assert.rejects(lstat(join(target.account,'storage')),{code:'ENOENT'});
 const result=await repairRegisterDirectories(target,'new-pc',null,async(dirs,info)=>{assert.equal(info.newBinding,true);assert.equal(info.web,target.web);assert.equal(dirs.length,7);return true;});
 assert.equal(result.created,7);assert.equal(result.data.records.length,0);assert.equal(result.data.recovery.independent,true);
 assert.deepEqual(await repairRegisterDirectories(target,'new-pc',result.data.recovery,async()=>{throw Error('Unexpected confirmation');}),{created:0});
 await assert.rejects(lstat(manifest),{code:'ENOENT'});await assert.rejects(lstat(join(target.account,'app')),{code:'ENOENT'});
 assert.deepEqual(await readdir(join(target.account,'storage/imports/Property/New')),[]);
}));
test('independent repair can approve an already complete register, and stale edits remain protected',fixture(async({target,manifest,priv})=>{
 await unlink(manifest);await mkdir(join(priv,'Existing','images'));
 const result=await repairRegisterDirectories(target,'new-pc',null,async(dirs,info)=>{assert.equal(dirs.length,0);assert.equal(info.newBinding,true);return true;});
 assert.equal(result.created,0);const d=result.data,r=d.records[0];const input={source:r.identity.sourceCode,id:r.identity.externalId,expected:r.marking,marking:{...r.marking,status:'sold'}};
 await writeServerMarking(target,d,input);await assert.rejects(writeServerMarking(target,d,input),/endret/);assert.equal((await reopen(target,d)).records[0].marking.status,'sold');
 assert.deepEqual(await readFile(join(priv,'New','legacy.xml')),xml);await assert.rejects(lstat(manifest),{code:'ENOENT'});
}));
test('independent target rejects unsafe directory links and wrong webroot',fixture(async({target,manifest,priv,root})=>{
 await unlink(manifest);const d=await recover(target);await rm(join(priv,'New'),{recursive:true});await symlink(target.web,join(priv,'New'),'dir');
 await assert.rejects(reopen(target,d),/utrygg/);await assert.rejects(repairRegisterDirectories(target,'new-pc',d.recovery,async()=>true),/Utrygg/);
 await assert.rejects(recover({...target,web:join(root,'www')}),/servermål/);
}));
test('first approval creates New XML from all supported formats, fetch alone does not publish',fixture(async({root,target,manifest,priv})=>{
 await unlink(manifest);await unlink(join(priv,'New','legacy.xml'));const blank=await recover(target);
 for(const [i,header] of ['<kyero><feed_version>3</feed_version></kyero>','<redsp><feed_version>3</feed_version></redsp>','<redsp><feed_version>4</feed_version></redsp>'].entries()){
  const work=join(root,'work'+i);await mkdir(work);const source=await saveUrlSource(work,{name:'RedSP',url:'https://feeds.example.org/feed'+i+'.xml'});
  let body=xml.toString().replace(/<kyero>.*?<\/kyero>/,header).replace('<price_freq>sale</price_freq>','<price_freq>sale</price_freq><new_build>1</new_build>');
  if(i===2)body=body.replace('</property>','<restrictions>'+['mandatory_contract','website','national_portals','international_portals','social_networks','only_intl_clients'].map(k=>`<${k}>0</${k}>`).join('')+'</restrictions></property>');
  await syncUrlSource(work,source.code,{fetcher:async()=>Buffer.from(body),serverRecords:blank.records});const dest=join(work,'project/property-feeds/New',source.code+'.xml');
  await assert.rejects(lstat(dest),{code:'ENOENT'});const q=await listImportQueue(work,{serverRecords:blank.records});assert.equal(q.rows.length,1);
  await approveUrlProperty(work,q.rows[0],{serverRecords:blank.records});const b=await readFile(dest);assert.equal(parsePropertyFeed(b.toString(),{sourceCode:'new--test'}).rows.length,1);
 }
}));

test('STEP4: server preview uses exact public operator IDs, prices, visibility and approved media',fixture(async({target})=>{
 const {serverPropertyPreviewListings}=await import('./legacy-reference/local-property-catalog.mjs');
 const media='images/listing/photo.webp';const operator={'new--legacy:abc':{status:'published',fields:{price:123456,currency:'GBP',images:[{source_media_id:'1',kind:'photo',local_path:media},{source_media_id:'2',kind:'photo',source_url:'https://cdn.vendor.com/denied.jpg'}]},approvals:[hash(Buffer.from('1\0'+media))],descriptions:{no:{title:'Verifisert bolig'}},updatedAt:'2026-12-12T00:00:00Z'}};
 const file=join(target.account,'storage/property/operators.json');await put(file,JSON.stringify({format:2,nextId:1,ids:{'new--legacy:abc':777},decisions:operator}));
 const d=await recover(target);const rows=serverPropertyPreviewListings(d,'https://www.example.com');assert.equal(rows.length,1);assert.equal(rows[0].id,777);assert.equal(rows[0].price,123456);assert.equal(rows[0].currency,'GBP');assert.equal(rows[0].descriptions.no.title,'Verifisert bolig');assert.equal(rows[0].updated_at,'2026-12-12T00:00:00Z');assert.equal(rows[0].images.length,1);assert.equal(rows[0].images[0].local_path,'https://www.example.com/api/property/image.php?file=images%2Flisting%2Fphoto.webp');
 assert.throws(()=>serverPropertyPreviewListings({...d,records:d.records.map(({publicId,...r})=>r)},'https://www.example.com'),/Oppdater eiendomsregisteret/);
 const {createAnalyticsPropertyResolver}=await import('../designer/core/analytics-property-resolution.mjs');const result={summary:{breakdowns:[{dimension:'property',value:'777',count:1}]}};await createAnalyticsPropertyResolver().resolve({result,origin:'https://www.example.com',session:'one',network:false,localRows:rows});assert.equal(result.properties['777'].reference,'Nabc');assert.equal(result.properties['777'].currency,'GBP');
 operator['new--legacy:abc'].status='draft';await put(file,JSON.stringify({format:2,nextId:1,ids:{'new--legacy:abc':777},decisions:operator}));assert.deepEqual(serverPropertyPreviewListings(await reopen(target,d),'https://www.example.com'),[]);
}));

test('STEP5: archive preserves original XML, removes public and register projections, rejects stale revision',fixture(async({target,priv})=>{
 const {writeServerArchive,filterServerRegister}=await import('./legacy-reference/property-server-register.mjs');const {serverPropertyPreviewListings}=await import('./legacy-reference/local-property-catalog.mjs');
 const data=await recover(target),r=data.records[0],input={source:r.identity.sourceCode,id:r.identity.externalId,expectedXmlSha:r.xmlSha256,expectedOperatorRevision:r.operatorRevision};
 assert.equal((await writeServerArchive(target,data,[input])).count,1);assert.deepEqual(await readFile(join(priv,'New','legacy.xml')),xml);
 const next=await reopen(target,data);assert.equal(next.records[0].listing.publicationStatus,'archived');assert.equal(filterServerRegister(next).total,0);assert.deepEqual(serverPropertyPreviewListings(next,'https://www.example.com'),[]);await assert.rejects(writeServerArchive(target,next,[input]),/endret/);
}));
