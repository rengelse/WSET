import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';
import {readNativeDesignPreview,readNativePreviewDetail,nativePublicId,nativePreviewRow} from '../designer/core/native-workspace.mjs';
import {designerPropertyLinks,startDesignerPreview} from '../designer/core/preview-server.mjs';
import {readProjectTemplate} from '../designer/core/template-contract.mjs';
import {nativeRoot,trustedExecutor} from './helpers/native-test-renderer.mjs';
import {createHash} from 'node:crypto';

const languages=['no','en','es','de','fr','nl','sv','fi','pl','da'];
function property(id,category='New',group=null,extra={}){
 const n=String(id);return {property_id:n,category,origin:'supplier',lifecycle:'available',visible:1,revision:'7',reference:'REAL-'+n,price:200000,currency:'EUR',development_key:group,fields:{title:Object.fromEntries(languages.map(l=>[l,'Real '+l+' '+n])),descriptions:Object.fromEntries(languages.map(l=>[l,l+' '+n+' '+('beskrivelse '.repeat(250))])),listing:{type:'villa',town:'Alicante',price_freq:'sale',beds:3,baths:2,built:120},agent_ids:['elena','daniel'],feature_text:{no:'Balkong\nUtsikt'},features_text:'Balcony\nSea views',development_key:group,development_kind:'unit',media:Array.from({length:40},(_,i)=>({type:'image',url:'https://cdn.example.org/property/'+n+'/'+i+'.jpg',role:i===39?'floorplan':'photo'}))},...extra};
}
const card=r=>({property_id:r.property_id,category:r.category,origin:r.origin,lifecycle:r.lifecycle,visible:r.visible,revision:r.revision,reference:r.reference,price:r.price,currency:r.currency,development_key:r.development_key,type:'villa',town:'Alicante',title_no:r.fields.title.no,thumbnail_url:r.fields.media[0]?.url});
const group=(key,rows)=>({kind:'development',data:{development_key:key,name:'Project '+key,first:card(rows[0]),property_count:rows.length,available_count:rows.length,revision:'9',metadata:{photos:[],description:'Project'}}});
const individual=r=>({kind:'property',data:card(r)});
function service(rows,{mutate=null}={}){
 const calls=[],revisions={New:'11',Existing:'12'},byID=new Map(rows.map(r=>[r.property_id,r]));
 const request=async(route,{query:q})=>{
  calls.push({route,q});
  if(mutate){const override=mutate(route,q,calls);if(override)return override;}
  if(route==='property'){
   const r=byID.get(q.id);if(r?.category!==q.category)throw Object.assign(Error('not found'),{code:'PROPERTY_NOT_FOUND'});return r;
  }
  if(route==='workspace-register'||route==='workspace-members'){
   const subset=rows.filter(r=>route==='workspace-members'?r.development_key===q.development_key:q.scope==='all'||r.category===q.scope);
   const grouped=new Map(),items=[];
   for(const r of subset){if(route==='workspace-members'){items.push(card(r));continue;}if(q.development_view==='grouped'&&r.development_key){if(!grouped.has(r.development_key))grouped.set(r.development_key,[]);grouped.get(r.development_key).push(r);}else items.push(individual(r));}
   for(const [key,members] of grouped)items.unshift(group(key,members));
   return {revisions,development_key:q.development_key,total:items.length,page:q.page,pages:Math.max(1,Math.ceil(items.length/q.limit)),items:items.slice((q.page-1)*q.limit,q.page*q.limit)};
  }
  throw Error('Unexpected route: '+route);
 };
 return {url:'https://property.example.org/api/property-v2/index.php',calls,request};
}

test('All, New, and Existing designer samples read three distinct real listings, not full exports',async()=>{
 const rows=Array.from({length:431},(_,i)=>property(i+1,i<400?'New':'Existing',i<400?'P'+Math.floor(i/2):null));
 for(const selected of [['New','Existing'],['New'],['Existing']]){
  const api=service(rows),snapshot=await readNativeDesignPreview(api,selected);
  assert.equal(snapshot.listings.length,3);
  assert.equal(new Set(snapshot.listings.map(x=>x.id)).size,3);
  assert.equal(api.calls.filter(x=>x.route==='workspace-register').length,1);
  assert.equal(api.calls.filter(x=>x.route==='property').length,3);
  assert.equal(api.calls.length,4);
  assert.ok(snapshot.listings.every(row=>row.images.length===1&&row.descriptions.es.title&&row.agent_ids.length===2));
  if(selected.length===1)assert.ok(snapshot.listings.every(r=>r.new_build===Number(selected[0]==='New')));
  assert.equal(new Set(snapshot.listings.filter(r=>r.development_group).map(r=>r.development_group)).size,snapshot.listings.filter(r=>r.development_group).length);
 }
 const empty=service(rows);assert.deepEqual((await readNativeDesignPreview(empty,[])).listings,[]);assert.equal(empty.calls.length,0);
});

test('hidden/restricted/rental first members are skipped, no duplicate/placeholder listings below three',async()=>{
 const hidden=property(1,'New','P',{visible:0}),restricted=property(2,'New','P');restricted.fields.restricted=true;
 const rental=property(3,'New','P');rental.fields.listing.price_freq='rent';
 const eligible=property(4,'New','P'),single=property(5,'Existing');
 const api=service([hidden,restricted,rental,eligible,single]);const {listings}=await readNativeDesignPreview(api,['New','Existing']);
 assert.deepEqual(listings.map(x=>x.reference).sort(),['REAL-4','REAL-5']);
 assert.ok(api.calls.some(x=>x.route==='workspace-members'&&x.q.page===2&&x.q.revision_new==='11'));
 assert.ok(!api.calls.some(x=>x.route==='property'&&x.q.id==='1'));
});

test('preview rejects stale revisions, project switches and malformed pages, no partial response',async()=>{
 const rows=[property(1),property(2),property(3)];
 const stale=service(rows,{mutate:(route,q)=>route==='property'&&q.id==='2'?{...rows[1],revision:'8'}:null});
 await assert.rejects(readNativeDesignPreview(stale,['New']),/Ugyldig eller endret/);
 const broken=service(rows,{mutate:route=>route==='workspace-register'?{total:431,page:1,pages:144,revisions:{New:'1',Existing:'2'},items:[]}:null});
 await assert.rejects(readNativeDesignPreview(broken,['New']),/Ugyldig eller endret/);
 const api=service(rows);await assert.rejects(readNativeDesignPreview(api,['New'],{current:()=>api.calls.length<2}),/avbrutt/);
});

test('designer detail directly reads the exact real property with all images, languages, plans and brokers',async()=>{
 const rows=[property(1),property(2,'Existing')],api=service(rows);
 const {listings}=await readNativePreviewDetail(api,['New','Existing'],String(nativePublicId('2')));
 assert.equal(listings.length,1);assert.equal(listings[0].reference,'REAL-2');assert.equal(listings[0].images.length,40);
 assert.equal(listings[0].images.at(-1).kind,'floorplan');assert.deepEqual(listings[0].agent_ids,['elena','daniel']);assert.equal(Object.keys(listings[0].descriptions).length,10);
 assert.deepEqual(api.calls.map(x=>[x.route,x.q.category,x.q.id]),[['property','New','2'],['property','Existing','2']]);
 const before=api.calls.length;assert.deepEqual((await readNativePreviewDetail(api,['New'],'bad')).listings,[]);assert.equal(api.calls.length,before);
 assert.deepEqual((await readNativePreviewDetail(api,['New'],String(nativePublicId('2')))).listings,[]);
 const failed=service(rows,{mutate:()=>{throw Error('connection lost');}});await assert.rejects(readNativePreviewDetail(failed,['New','Existing'],String(nativePublicId('2'))),/connection lost/);
});

test('actual manager initializes flat list, opens property in existing editor, retains explicit project view and restores All',async()=>{
 const source=await readFile(new URL('../designer/ui/property-manager.js',import.meta.url),'utf8');
 const script=source.replace(/\}\)\(\);\s*$/, 'window.fixture={localRegister,psFilter,psUnfiltered,state:()=>({catalog:localCatalog,mode,selected:localSelected})};})();');
 const handlers={},workspace={hidden:true,addEventListener:(name,fn)=>{handlers[name]=fn;}},document={getElementById:id=>id==='pm-workspace'?workspace:null};
 const opened=[],window={wsetKpi:{render:({label,action})=>'<button '+Object.keys(action)[0]+'="'+Object.values(action)[0]+'">'+label+'</button>'},wsetPropertyServiceWorkspace:{initSettings(){},resetSettings(){}},wsetPropertyDrafts:{init(){},reset(){},openPublished:(id,tab)=>opened.push([id,tab]),snapshot:()=>({})}};
 const rows=[property(1,'New','P'),property(2,'New','P'),property(3,'Existing')],calls=[];
 const connector={propertyService:async r=>{
  calls.push(r);
  if(r.action==='state')return {connected:true,projectId:'project',capabilities:['property_agents']};
  if(r.route==='property')return rows.find(x=>x.property_id===r.query.id);
  if(r.route==='workspace-register'){
   const q=r.query,items=q.scope==='New'&&q.development_view==='grouped'?[group('P',rows.slice(0,2))]:rows.filter(x=>q.scope==='all'||q.scope===x.category).map(individual);
   return {items,counts:{New:2,Existing:1},development_counts:{projects:1,members:2,singles:0,existing:1},total:items.length,page:1,pages:1,selection_count:3,physical_count:4,filters:{},revisions:{New:'11',Existing:'12'}};
  }
  throw Error('Unexpected route '+r.route);
 }};
 runInNewContext(script,{window,document,structuredClone,Intl,URL,crypto,console,Set,Map,setInterval:()=>1});
 await window.cbpmPropertyManager.init(connector,(message,error)=>{if(error)throw Error(message);},null,null,{projectSession:()=>1,site:()=>({defaultLanguage:'no'}),locale:()=>'no'});
 const click=async dataset=>{const target={dataset,matches:()=>false,closest:()=>target};await handlers.click({target});};
 await window.cbpmPropertyManager.refreshLocal();
 let html=window.fixture.localRegister();
 assert.equal(calls.at(-1).query.scope,'all');assert.equal(calls.at(-1).query.development_view,'members');
 assert.equal(window.fixture.state().catalog.total,3);assert.equal(window.fixture.psUnfiltered(),true);
 assert.doesNotMatch(html,/data-development-toggle=|Slett prosjekt/);
 assert.match(html,/REAL-1/);assert.match(html,/REAL-2/);assert.match(html,/REAL-3/);
 await click({localProperty:'0'});html=window.fixture.localRegister();
 assert.match(html,/data-editor-open="facts"/);assert.doesNotMatch(html,/Slett prosjekt/);
 assert.equal(window.fixture.state().catalog.records[0].nativeGroup,'P');
 await click({editorOpen:'facts'});assert.deepEqual(opened,[['1','about']]);
 assert.equal(window.fixture.state().mode,'drafts');
 await window.cbpmPropertyManager.projectChanged();await window.cbpmPropertyManager.refreshLocal();
 await click({developmentView:'grouped'});assert.equal(calls.at(-1).query.development_view,'grouped');assert.equal(calls.at(-1).query.scope,'New');
 assert.match(window.fixture.localRegister(),/data-development-toggle=/);
 await click({developmentView:'all'});assert.equal(calls.at(-1).query.development_view,'members');assert.doesNotMatch(window.fixture.localRegister(),/data-development-toggle=/);
 await click({developmentView:'existing'});assert.equal(calls.at(-1).query.scope,'Existing');assert.equal(calls.at(-1).query.development_view,'members');
 await window.cbpmPropertyManager.projectChanged();assert.equal(window.fixture.psFilter().scope,'all');assert.equal(window.fixture.psFilter().development_view,'members');
 assert.ok(calls.every(x=>!x.method||x.method==='GET'));
});

test('designer link rewrite preserves ordinary unrelated URLs and encodes category/id',()=>{
 const html='<a href="/no/eiendommer/nybygg/bolig.php?id=8000000000000001">Detail</a><a href="/es/eiendommer/boliger-til-salgs/">Used</a><a href="/no/eiendommer/nybygg/bolig.php?id=1&amp;project=grp">Group</a><a href="https://external.org/no/eiendommer/">External</a>';
 const out=designerPropertyLinks(html);
 assert.match(out,/\/__designer-preview\/no\/properties\/\?id=8000000000000001&amp;category=developments/);
 assert.match(out,/\/__designer-preview\/es\/properties\/\?category=properties/);
 assert.match(out,/href="\/no\/eiendommer\/nybygg\/bolig.php\?id=1&amp;project=grp"/);
 assert.match(out,/https:\/\/external.org/);
});

test('actual MAL 1.0.106 renderer graph: 431-property input exceeds former limit, designer HTTP sample stays below with 3 cards and direct detail', {skip:!nativeRoot},async t=>{
 const site=JSON.parse(await readFile(join(nativeRoot,'project/website.json'),'utf8'));
 const sizes=[];const descriptor=await readProjectTemplate(nativeRoot,{executor:script=>{sizes.push(script.length);if(script.length>12*1024*1024)throw Object.assign(Error('Input limit'),{code:'WSET_RENDER_INPUT'});return trustedExecutor(script);}});
 const rows=Array.from({length:431},(_,i)=>property(i+1,i<400?'New':'Existing',i<400?'P'+Math.floor(i/2):null));
 const api=service(rows),requests=[];
 const server=await startDesignerPreview({getSite:()=>site,getRoot:()=>nativeRoot,getTemplate:()=>descriptor,readPropertyPreview:async(root,site,request)=>{
  requests.push(request);return request?.mode==='designer-list'?readNativeDesignPreview(api,request.categories):request?.mode==='designer-detail'?readNativePreviewDetail(api,request.categories,request.detailId):{source:'server',listings:rows.map(x=>nativePreviewRow(x,new URL(api.url).origin))};
 }});t.after(()=>server.close());
 // The full ordinary route is intentionally not limited by design preview policy.
 const old=await fetch(server.url+'/no/eiendommer/');await old.text();assert.ok(sizes.some(s=>s>12*1024*1024));
 for(const [category,locale] of [['all','no'],['developments','en'],['properties','es']]){
  const start=sizes.length;const resp=await fetch(server.url+'/__designer-preview/'+locale+'/properties/?category='+category);const html=await resp.text();
  assert.equal(resp.status,200,html.slice(0,200));assert.equal((html.match(/<article class="cbpm-sale-card"/g)||[]).length,3);
  assert.ok(Math.max(...sizes.slice(start))<12*1024*1024);
  const link=html.match(/href="(\/__designer-preview\/[^"]+\?id=\d+[^"]*)"/)?.[1]?.replaceAll('&amp;','&');assert.ok(link,html.slice(0,500));
  const detail=await fetch(server.url+link);const detailHtml=await detail.text();assert.equal(detail.status,200,detailHtml.slice(0,200));
  assert.match(detailHtml,/REAL-\d+/);assert.equal(requests.at(-1).mode,'designer-detail');
 }
 assert.equal(requests[0],undefined);
 assert.ok(api.calls.every(c=>['workspace-register','workspace-members','property'].includes(c.route)));
 t.diagnostic('Graph input sizes (characters): '+sizes.join(', '));
});
