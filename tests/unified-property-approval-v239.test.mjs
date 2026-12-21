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
import {assertCleanFeedWorkingFile,publishApprovedFeedFiles} from './legacy-reference/property-server-register.mjs';
import {approveUrlProperties,acceptUrlChanges,queueBulkAction,reviewUrlProperty,restoreRejectedUrlProperty} from './legacy-reference/property-url-feeds.mjs';
const prop=(id,price=100000,extra='')=>`<property><id>${id}</id><date>2026-12-10 12:00:00</date><ref>R-${id}</ref><price>${price}</price><currency>EUR</currency><price_freq>sale</price_freq><new_build>1</new_build><type>Villa</type><town>Orihuela</town><province>Alicante</province><desc><no>Leverandørbeskrivelse</no></desc>${extra}</property>`;
const feed=(...props)=>Buffer.from(`<root><kyero><feed_version>3</feed_version></kyero>${props.join('')}</root>`);
const fresh=(target,owner='original',recovery)=>readServerRegister({...target,owner,recovery});
test('a normal verified read pins the server target; missing website manifest no longer blocks register',fixture(async({target,manifest})=>{
 const before=await fresh(target);assert.ok(before.recovery?.targetKey);await unlink(manifest);
 const after=await fresh(target,'original',before.recovery);assert.equal(after.records.length,1);await assert.rejects(readFile(manifest),{code:'ENOENT'});
 await assert.rejects(fresh({...target,profile:{...target.profile,fingerprint:'other'}},'original',before.recovery),/endret/);
}));
test('empty folder: approve multiple new properties then directly publish exact selected XML, not website',fixture(async({target,manifest,priv,root})=>{
 await unlink(manifest);await unlink(join(priv,'New','legacy.xml'));const data=await recoverServerRegister(target,'new-pc',async()=>true);
 const work=join(root,'work');await mkdir(work);const source=await saveUrlSource(work,{name:'RedSP',url:'https://feeds.example.org/list.xml'});await syncUrlSource(work,source.code,{fetcher:async()=>feed(prop('a'),prop('b')),serverRecords:data.records});
 const relative='New/'+source.code+'.xml',beforeHash=await assertCleanFeedWorkingFile(work,data,relative);assert.equal(beforeHash,null);
 const selected=(await listImportQueue(work,{serverRecords:data.records,selectionOnly:true,selectionScope:'all'})).rows;assert.equal(selected.length,2);assert.ok(selected.every(r=>r.bulkAction==='new'));
 const result=await approveUrlProperties(work,selected,{serverRecords:data.records});assert.equal(result.filter(x=>!x.error).length,2);
 await publishApprovedFeedFiles(work,target,data,[{relative,beforeHash}]);const after=await fresh(target,'new-pc',data.recovery);assert.deepEqual(after.records.map(r=>r.identity.externalId).sort(),['a','b']);
 assert.deepEqual(await readFile(join(priv,relative)),await readFile(join(work,'project/property-feeds',relative)));assert.deepEqual(await readdir(target.web),[]);await assert.rejects(readFile(manifest),{code:'ENOENT'});
}));
test('direct publication rejects unrelated local changes, concurrent remote changes and operator edits',fixture(async({target,priv,root})=>{
 const data=await fresh(target),work=join(root,'work');await mkdir(work);const relative='New/legacy.xml',local=join(work,'project/property-feeds',relative);await put(local,xml);const beforeHash=await assertCleanFeedWorkingFile(work,data,relative);
 await put(local,feed(prop('a')));await assert.rejects(assertCleanFeedWorkingFile(work,data,relative),/avviker/);
 const updated=feed(prop('z'));await put(join(priv,relative),updated);await assert.rejects(publishApprovedFeedFiles(work,target,data,[{relative,beforeHash}]),/endret/);assert.deepEqual(await readFile(join(priv,relative)),updated);
 await put(join(priv,relative),xml);await put(join(target.account,'storage/property/operators.json'),JSON.stringify({format:2,nextId:1,ids:{},decisions:{'new--legacy:abc':{fields:{price:42}}}}));await assert.rejects(publishApprovedFeedFiles(work,target,data,[{relative,beforeHash}]),/overstyringer/);assert.deepEqual(await readFile(join(priv,relative)),xml);
}));
test('mixed queue selects price/facts/new/missing across pages, updates images and facts without description loss',fixture(async({root})=>{
 const work=join(root,'work');await mkdir(work);const source=await saveUrlSource(work,{name:'RedSP',url:'https://feeds.example.org/list.xml',autoPrice:false});const first=feed(prop('a',100000),prop('b',200000,'<beds>2</beds><images><image id="1"><url>https://images.example.org/old.jpg</url></image></images>'),prop('c',300000));await syncUrlSource(work,source.code,{fetcher:async()=>first});
 const selection=(await listImportQueue(work,{selectionOnly:true})).rows;await approveUrlProperties(work,selection.map(r=>({...r,description:'Manuell tekst'})));
 const next=feed(prop('a',110000),prop('b',200000,'<beds>3</beds><images><image id="1"><url>https://images.example.org/new.jpg</url></image></images>'),prop('d',400000));await syncUrlSource(work,source.code,{fetcher:async()=>next});
 const all=(await listImportQueue(work,{selectionOnly:true,selectionScope:'all',pageSize:1})).rows;assert.deepEqual(all.map(r=>r.bulkAction).sort(),['changes','hide-missing','new','price']);
 const row=all.find(r=>r.id==='b');assert.equal((await acceptUrlChanges(work,row,{})).changed,true);
 const records=parsePropertyFeed((await readFile(join(work,'project/property-feeds/New',source.code+'.xml'))).toString()).rows;const b=records.find(r=>r.identity.externalId==='b');assert.equal(b.listing.beds,3);assert.equal(b.descriptions.no,'Manuell tekst');assert.match(b.images[0].url,/new.jpg/);
 assert.equal((await listImportQueue(work,{status:'changed'})).total,0);
}));
test('rejected local listing may return to queue, without being published',fixture(async({root})=>{
 const work=join(root,'work');await mkdir(work);const source=await saveUrlSource(work,{name:'RedSP',url:'https://feeds.example.org/list.xml'});await syncUrlSource(work,source.code,{fetcher:async()=>feed(prop('a'))});const row=(await listImportQueue(work)).rows[0];await reviewUrlProperty(work,{...row,action:'reject'});
 const rejected=(await listImportQueue(work,{status:'rejected',selectionOnly:true,selectionScope:'all'})).rows[0];assert.equal(rejected.bulkAction,'restore-rejected');await restoreRejectedUrlProperty(work,rejected,{});assert.equal((await listImportQueue(work)).rows[0].id,'a');await assert.rejects(readFile(join(work,'project/property-feeds/New',source.code+'.xml')),{code:'ENOENT'});
}));
test('bulk policy blocks ambiguous duplicates, stale drafts, restricted rows, manual image and price overrides',()=>{
 for(const r of [{changeType:'duplicate'},{changeType:'new',possibleDuplicate:true},{changeType:'new',draftChanged:true},{changeType:'new',publicationRestricted:true},{changeType:'price',currency:'EUR',currencyBefore:'USD'},{changeType:'price',currency:'EUR',currencyBefore:'EUR',existing:{protectedFields:['price']}},{changeType:'changed',changes:[{field:'images'}],existing:{protectedFields:['images']}}])assert.equal(queueBulkAction(r),null);
 assert.equal(queueBulkAction({changeType:'link',existing:{source:'new--old',id:'abc'}}),'link');assert.equal(queueBulkAction({changeType:'returned'}),'restore-returned');
});

test('v240: stable server identity survives replacement of local profile ID and migrates old binding',fixture(async({target})=>{
 const {registerTargetKey,rebindRegisterTarget}=await import('./legacy-reference/property-server-register.mjs');
 const data=await recoverServerRegister(target,'new-pc',async()=>true),next={...target,profile:{...target.profile,id:'new-profile-id'}};
 const legacy={...data,recovery:{...data.recovery,targetKey:hash(JSON.stringify([target.profile.id,target.profile.host,target.profile.port,target.profile.username,target.profile.fingerprint,target.account,target.web]))}};
 assert.equal(registerTargetKey(target),registerTargetKey(next));
 assert.equal(rebindRegisterTarget(next,legacy).profileId,'new-profile-id');
 assert.equal(rebindRegisterTarget(next,legacy).recovery.targetKey,registerTargetKey(next));
 assert.throws(()=>rebindRegisterTarget({...next,profile:{...next.profile,fingerprint:'different'}},legacy),/Serverprofilen/);
 assert.throws(()=>rebindRegisterTarget({...next,account:next.account+'-other'},data),/Servermålet/);
}));
test('v240: private target mapping reads a custom folder, rejects mismatched profiles and survives portable export',fixture(async({target,priv})=>{
 const {normalizeImportTargets,DEFAULT_IMPORT_TARGETS,mapImportPublicationPath}=await import('../designer/core/import-storage-layout.mjs');
 const {portableSettings}=await import('../designer/core/project-archive.mjs');
 const targets=normalizeImportTargets({...DEFAULT_IMPORT_TARGETS,New:target.account+'/storage/imports/Custom/New'},target.account);
 assert.equal(targets.New,'storage/imports/Custom/New');
 assert.equal(mapImportPublicationPath(DEFAULT_IMPORT_TARGETS.New+'/x.xml',targets),targets.New+'/x.xml');
 assert.throws(()=>normalizeImportTargets({New:'www/private'}));assert.throws(()=>normalizeImportTargets({New:'storage/imports/../New'}));assert.throws(()=>normalizeImportTargets({New:DEFAULT_IMPORT_TARGETS.Existing}));
 await put(join(target.account,'storage/property/import-targets.json'),JSON.stringify(targets));
 await put(join(target.account,targets.New,'legacy.xml'),xml);
 await assert.rejects(recoverServerRegister(target,'new-pc',async()=>true),/Målmappene/);
 const custom={...target,profile:{...target.profile,importTargets:targets}},data=await recoverServerRegister(custom,'new-pc',async()=>true);
 assert.equal(data.files.length,1);assert.equal(data.records[0].identity.externalId,'abc');assert.deepEqual(data.importTargets,targets);
 assert.deepEqual(portableSettings({profiles:[{...custom.profile,name:'Test',accountRoot:target.account}]}).profiles[0].importTargets,targets);
}));

test('step2: server bulk approval makes one request, refuses stale selections and never falls back',fixture(async({root})=>{
 const {approveServerUrlProperties}=await import('./legacy-reference/property-url-feeds.mjs');const work=join(root,'work');await mkdir(work);const s=await saveUrlSource(work,{name:'Server feed',url:'https://feeds.example.org/list.xml',mode:'server'});await syncUrlSource(work,s.code,{fetcher:async()=>feed(prop('a'),prop('b'),prop('c')),stageOnly:true});const selected=(await listImportQueue(work,{selectionOnly:true})).rows;assert.equal(selected.length,3);const calls=[];const store={request:async(op,p)=>{calls.push({op,p});if(op==='url-feed-status')return {bulkApproval:1};if(op==='url-feed-approve-batch')return {results:p.items.map(({code,id,category})=>({code,id,category}))};if(op==='url-feed-approved-status')return {categories:{}};throw Error(op);}};let authorized=[];
 const result=await approveServerUrlProperties(work,[selected[0],selected[1],{...selected[2],sha256:'0'.repeat(64)}],{store,authorizePublication:async cat=>authorized.push(cat)});assert.equal(result.filter(r=>r.published).length,2);assert.equal(result.filter(r=>r.error).length,1);assert.deepEqual(calls.map(x=>x.op),['url-feed-status','url-feed-approve-batch']);assert.equal(calls[1].p.items.length,2);assert.deepEqual(authorized,['New']);let oldCalls=[];await assert.rejects(approveServerUrlProperties(work,selected,{store:{request:async op=>{oldCalls.push(op);return {};}}}),/samlet servergodkjenning/);assert.deepEqual(oldCalls,['url-feed-status']);
 const uncertain=await approveServerUrlProperties(work,selected,{store:{request:async op=>op==='url-feed-status'?{bulkApproval:1}:{results:[]}}});assert.equal(uncertain.length,selected.length);assert.ok(uncertain.every(r=>r.commitUnknown&&/Ubekreftet/.test(r.error)));
}));

test('step2: custom managed target and PHP recovery gate prevent conflicting SFTP writes',fixture(async({target,root})=>{
 const {runPublicationTransaction}=await import('../designer/core/publication-transaction.mjs');const {DEFAULT_IMPORT_TARGETS}=await import('../designer/core/import-storage-layout.mjs');const targets={...DEFAULT_IMPORT_TARGETS,New:'storage/imports/Custom/New'},code='url-'+'a'.repeat(24),dest=join(target.account,targets.New,code+'.xml');await put(join(target.account,'storage/property/import-targets.json'),JSON.stringify(targets));await put(join(target.account,'storage/property/url-feeds.json'),JSON.stringify({[code]:{mode:'server',enabled:false}}));await put(dest,'original');const source=join(root,'replacement.xml'),next=Buffer.from('replacement');await put(source,next);const run=()=>{const row={id:'test',type:'file',dest,source,size:next.length,sourceHash:hash(next),policy:'replace',private:true};return runPublicationTransaction({...target,rows:[row],staging:root,cancelled:()=>false}).then(r=>({r,row}));};let {r,row}=await run();assert.equal(r.committed,false);assert.match(row.error,/Serverstyrt XML/);assert.equal(await readFile(dest,'utf8'),'original');await put(join(target.account,'storage/property/url-feeds.json'),'{}');await put(join(target.account,'storage/property/.publication-recovery.json'),'{}');({r,row}=await run());assert.equal(r.committed,false);assert.match(row.error,/gjenoppretting/);assert.equal(await readFile(dest,'utf8'),'original');await unlink(join(target.account,'storage/property/.publication-recovery.json'));({r}=await run());assert.equal(r.committed,true);assert.equal(await readFile(dest,'utf8'),'replacement');
}));

test('step2: explicit verified empty target changes need no full website publication; nonempty target fails closed',fixture(async({target,manifest,priv})=>{
 const {DEFAULT_IMPORT_TARGETS}=await import('../designer/core/import-storage-layout.mjs');await unlink(join(priv,'New','legacy.xml'));const runtime=Buffer.from('<?php // WSET-import-targets-v240');await put(join(target.account,'app/properties/cbpm-xml-folders.php'),runtime);const doc=JSON.parse(await readFile(manifest));doc.files['app/properties/cbpm-xml-folders.php']=hash(runtime);await put(manifest,JSON.stringify(doc));const targets={...DEFAULT_IMPORT_TARGETS,New:'storage/imports/Custom/New'},custom={...target,profile:{...target.profile,importTargets:targets}};await assert.rejects(repairRegisterDirectories(custom,'original',undefined,async()=>true),/Administrator/);let confirmed=false;const r=await repairRegisterDirectories(custom,'original',undefined,async(dirs,info)=>{confirmed=!!info.targetChange;return true;},{allowTargetChange:true});assert.equal(confirmed,true);assert.equal(r.targetChanged,true);assert.deepEqual(r.data.importTargets,targets);assert.deepEqual(await readdir(target.web),[]);await put(join(target.account,targets.New,'new.xml'),xml);await assert.rejects(repairRegisterDirectories(target,'original',undefined,async()=>true,{allowTargetChange:true}),/Eksisterende data/);assert.deepEqual(JSON.parse(await readFile(join(target.account,'storage/property/import-targets.json'))),targets);
}));


test('RC4: 16 existing plus 6 selected, then another batch, preserve complete physical server inventory',fixture(async({target,priv,root})=>{
 const {withVerifiedFeedWorkspace,assertPropertyFeedDelta,writeServerArchive}=await import('./legacy-reference/property-server-register.mjs');
 const work=join(root,'work');await mkdir(work);const source=await saveUrlSource(work,{name:'Integrity supplier',url:'https://feeds.example.org/integrity.xml'});
 const rel='New/'+source.code+'.xml',priorIds=Array.from({length:14},(_,i)=>'old-'+i),newIds=Array.from({length:6},(_,i)=>'new-'+i),later=['later-1','later-2'];
 const oldBytes=Buffer.from(feed(...priorIds.map(id=>prop(id))).toString().replace('<root>','<!-- WSET URL feed managed v1 --><root>'));
 await put(join(priv,rel),oldBytes);await put(join(priv,'Existing','resale.xml'),feed(prop('resale')));
 const publish=async ids=>{const data=await fresh(target);await syncUrlSource(work,source.code,{fetcher:async()=>feed(...[...priorIds,...newIds,...later].map(id=>prop(id))),serverRecords:data.records});const selected=(await listImportQueue(work,{serverRecords:data.records,selectionOnly:true})).rows.filter(x=>ids.includes(x.id));assert.equal(selected.length,ids.length);await withVerifiedFeedWorkspace(target,data,[rel],async stage=>{const beforeHash=await assertCleanFeedWorkingFile(stage,data,rel);const result=await approveUrlProperties(work,selected,{serverRecords:data.records,workingRoot:stage});assert.equal(result.filter(x=>!x.error).length,ids.length);await publishApprovedFeedFiles(stage,target,data,[{relative:rel,beforeHash,addIds:ids,updateIds:[]}]);});return fresh(target);};
 const first=await fresh(target);assert.equal(first.records.length,16);const after=await publish(newIds);assert.equal(after.records.length,22);for(const r of first.records){const n=after.records.find(x=>x.identity.sourceCode===r.identity.sourceCode&&x.identity.externalId===r.identity.externalId);assert.ok(n);assert.equal(n.publicId,r.publicId);assert.deepEqual(n.listing,r.listing);}
 const final=await publish(later);assert.equal(final.records.length,24);assert.deepEqual(await readFile(join(priv,'New','legacy.xml')),xml);assert.deepEqual(await readFile(join(priv,'Existing','resale.xml')),feed(prop('resale')));
 const archived=final.records.find(x=>x.identity.externalId==='new-0');await writeServerArchive(target,final,[{source:archived.identity.sourceCode,id:archived.identity.externalId,expectedXmlSha:archived.xmlSha256,expectedOperatorRevision:archived.operatorRevision}]);const end=await fresh(target);assert.equal(end.records.length,24);assert.equal(end.records.filter(r=>r.listing.publicationStatus!=='archived').length,23);
}));
test('RC4: valid but truncated or unrelated XML never reaches SFTP activation',fixture(async({target,priv,root})=>{
 const data=await fresh(target),relative='New/legacy.xml',work=join(root,'work');await mkdir(work);const local=join(work,'project/property-feeds',relative);await put(local,feed(prop('new')));
 await assert.rejects(publishApprovedFeedFiles(work,target,data,[{relative,beforeHash:data.manifest[relative],addIds:['new'],updateIds:[]}]),/eksisterende bolig mangler/);assert.deepEqual(await readFile(join(priv,relative)),xml);
 const {assertPropertyFeedDelta}=await import('./legacy-reference/property-server-register.mjs');const a=feed(prop('a'),prop('b'));assert.throws(()=>assertPropertyFeedDelta(a,feed(prop('a',999),prop('b'),prop('c')),{addIds:['c'],updateIds:[]}),/ikke-valgt bolig/);assert.throws(()=>assertPropertyFeedDelta(a,feed(prop('a'),prop('b'),prop('d')),{addIds:['c'],updateIds:[]}),/ikke-valgt ny/);assert.throws(()=>assertPropertyFeedDelta(a,feed(prop('a'),prop('b')),{addIds:['c'],updateIds:[]}),/forventet ny/);assert.equal(assertPropertyFeedDelta(a,feed(prop('a',999),prop('b')),{addIds:[],updateIds:['a']}).after,2);
}));
test('RC4: ordinary property transfer cannot delete an existing identity or whole source',fixture(async({target})=>{
 const data=await fresh(target),dest=join(target.account,'storage/imports/Property/New/legacy.xml');const plan={account:target.account,web:target.web,rows:[{dest,type:'file',policy:'replace',bytes:feed(prop('other'))}]};assert.throws(()=>guardPropertyPublication(plan,data),/ville fjerne eksisterende bolig/);assert.throws(()=>guardPropertyPublication({...plan,rows:[{dest,type:'delete',policy:'owned'}]},data),/Slett boliger enkeltvis/);
}));

test('RC4: final register inventory check rolls back our file if a concurrent source appears',fixture(async({target,priv,root})=>{
 const data=await fresh(target),relative='New/legacy.xml',work=join(root,'work');await mkdir(work);const local=join(work,'project/property-feeds',relative),external=join(priv,'Existing','external.xml');
 const existing=xml.toString().match(/<property>[\s\S]+<\/property>/)[0];await put(local,feed(existing,prop('new')));
 const originalRename=target.session.rename;let injected=false;target.session.rename=async(a,b)=>{await originalRename(a,b);if(!injected&&b===join(priv,relative)&&String(a).endsWith('.new')){injected=true;await put(external,feed(prop('external')));}};
 await assert.rejects(publishApprovedFeedFiles(work,target,data,[{relative,beforeHash:data.manifest[relative],addIds:['new'],updateIds:[]}]),/Registerintegritet|kunne ikke bekreftes/);
 assert.equal(injected,true);assert.deepEqual(await readFile(join(priv,relative)),xml);assert.deepEqual(await readFile(external),feed(prop('external')));
}));

test('RC6: same public ID across distinct sources including archived row is rejected',fixture(async({target,priv})=>{
 const operators=join(target.account,'storage/property/operators.json');await put(join(priv,'Existing','second.xml'),feed(prop('xyz')));
 await put(operators,JSON.stringify({format:2,nextId:2,ids:{'new--legacy:abc':123,'existing--second:xyz':123},decisions:{'new--legacy:abc':{status:'archived'}}}));
 await assert.rejects(fresh(target),/duplisert offentlig bolig-ID/);
 await put(operators,JSON.stringify({format:2,nextId:2,ids:{'new--legacy:abc':123,'existing--second:xyz':124},decisions:{'new--legacy:abc':{status:'archived'}}}));
 const data=await fresh(target);assert.equal(data.records.length,2);assert.deepEqual(data.records.map(x=>x.publicId).sort(),[123,124]);assert.equal(data.records.find(x=>x.publicId===123).listing.publicationStatus,'archived');
}));
test('RC6: malformed mapped ID, decision and missing installed metadata fail closed',fixture(async({target})=>{
 const file=join(target.account,'storage/property/operators.json');
 for(const id of [null,0,-1,1.5,'123',9007199254740992]){await put(file,JSON.stringify({format:2,ids:{'new--legacy:abc':id},decisions:{}}));await assert.rejects(fresh(target),/bolig-ID/);}
 for(const decision of [null,'archived',{status:'invalid'},{fields:123}]){await put(file,JSON.stringify({format:2,ids:{},decisions:{'new--legacy:abc':decision}}));await assert.rejects(fresh(target),/operatørbeslutning/);}
 await unlink(file);await put(join(target.account,'storage/property/config.json'),'{}');await assert.rejects(fresh(target),/Operatørregister mangler/);
}));
test('RC6: fallback ID colliding with reserved explicit ID rejects new XML before activation',fixture(async({target,priv,root})=>{
 const relative='Existing/second.xml',operatorFile=join(target.account,'storage/property/operators.json');
 const id=parseInt(hash(Buffer.from('existing--second\0xyz')).slice(0,12),16);
 await put(operatorFile,JSON.stringify({format:2,nextId:2,ids:{'new--legacy:abc':id},decisions:{}}));
 const data=await fresh(target),work=join(root,'work');await put(join(work,'project/property-feeds',relative),feed(prop('xyz')));
 await assert.rejects(publishApprovedFeedFiles(work,target,data,[{relative,beforeHash:null,addIds:['xyz'],updateIds:[]}]),/kollisjon i offentlig bolig-ID/);
 await assert.rejects(readFile(join(priv,relative)),{code:'ENOENT'});assert.deepEqual(await readFile(join(priv,'New','legacy.xml')),xml);assert.equal((await fresh(target)).records.length,1);
}));
test('RC6: same external ID in different sources receives stable distinct public IDs',fixture(async({target,priv})=>{
 await put(join(priv,'Existing','second.xml'),feed(prop('abc')));const a=await fresh(target),b=await fresh(target);
 assert.equal(a.records.length,2);assert.equal(new Set(a.records.map(x=>x.publicId)).size,2);assert.deepEqual(a.records.map(x=>x.publicId),b.records.map(x=>x.publicId));
}));
test('RC6: a writer waits briefly for a reader using the existing account mutex',fixture(async({target,root,priv})=>{
 const {runPublicationTransaction}=await import('../designer/core/publication-transaction.mjs');const lock=join(target.account,'.wset-transfer-publication-lock');await mkdir(lock);
 const source=join(root,'data'),dest=join(priv,'New','legacy.xml'),next=feed(prop('abc',360000));await put(source,next);
 let released=false;const release=new Promise((resolve,reject)=>setTimeout(()=>rmdir(lock).then(()=>{released=true;resolve();},reject),100));
 const row={id:'rc6-wait',type:'file',dest,source,size:next.length,sourceHash:hash(next),expectedHash:hash(xml),private:true,policy:'replace'};
 const result=await runPublicationTransaction({...target,rows:[row],staging:root,cancelled:()=>false,beforeActivate:()=>assert.equal(released,true)});await release;
 assert.equal(result.committed,true);assert.deepEqual(await readFile(dest),next);
}));
