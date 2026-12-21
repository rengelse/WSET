import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read=n=>readFileSync(new URL('../designer/ui/'+n,import.meta.url),'utf8');
function property(version='0.4.20'){
 const window={};
 const code=read('property-manager.js').replace('window.cbpmPropertyManager={openQueue',`window.testQueue={render(c,current){psServiceVersion='${version}';queueStatus=current;return queueGroupedFilters(c)},chips:queueChips,query(current){queueStatus=current;return psQueueQuery(1)}};window.cbpmPropertyManager={openQueue`);
 runInNewContext(code,{window,document:{getElementById:()=>null},console});
 return window.testQueue;
}
const counts={pending:50,new:8,price:4,changed:8,restricted:10,duplicate:2,missing:12,returned:4,link:2,draft:3,rejected:58};
const buttons=html=>[...html.matchAll(/<button[^>]*data-queue-status="([^"]*)"[^>]*aria-pressed="([^"]*)"[^>]*>[\s\S]*?<span>([^<]*)<\/span><strong>([^<]*)<\/strong><\/button>/g)].map(m=>[m[1],m[2],m[3],m[4]]);
test('five primary groups and exact server counts; draft is not double-counted in pending',()=>{
 const q=property(),all=buttons(q.render(counts,''));
 assert.deepEqual(all,[['','true','I kø','50'],['new','false','Nye','8'],['price','false','Endringer','12'],['restricted','false','Krever behandling','30'],['draft','false','Arkiv','61']]);
 const selected=buttons(q.render(counts,'changed'));
 assert.deepEqual(selected.slice(5),[['price','false','Prisendringer','4'],['changed','true','Andre forskjeller','8']]);
 assert.equal(selected[2][0],'changed');assert.equal(selected[2][1],'true');
});
test('all restricted/missing/returned/link and draft/rejected filters remain available; no invented native statuses',()=>{
 const q=property();
 for(const status of ['restricted','duplicate','missing','returned','link','draft','rejected']){
  const rows=buttons(q.render(counts,status)),sub=rows.slice(5);
  assert.equal(sub.filter(x=>x[1]==='true').length,1);
  assert.equal(sub.find(x=>x[1]==='true')[0],status);assert.equal(q.query(status).queue_status,status);
 }
 assert.deepEqual(buttons(q.render(counts,'missing')).slice(5).map(x=>x[0]),['restricted','duplicate','missing','returned','link']);
 assert.deepEqual(buttons(q.render(counts,'rejected')).slice(5).map(x=>x[0]),['draft','rejected']);
});
test('group selects first populated subtype; unknown counts do not become zero; old release keeps supported filters',()=>{
 const q=property();
 assert.equal(buttons(q.render({...counts,price:0,restricted:0,duplicate:0,draft:0},''))[2][0],'changed');
 assert.equal(buttons(q.render({...counts,price:0,restricted:0,duplicate:0,draft:0},''))[3][0],'missing');
 assert.equal(buttons(q.render({...counts,price:0,restricted:0,duplicate:0,draft:0},''))[4][0],'rejected');
 assert.ok(buttons(q.render({},'')).every(x=>x[3]==='–'));
 assert.equal(buttons(q.render({...counts,price:null},''))[2][3],'–');
 assert.ok(!buttons(property('0.4.15').render(counts,'missing')).some(x=>x[0]==='restricted'));
});
test('queue badges use existing color classes and retain precise status text',()=>{
 const q=property();
 for(const [kind,css,label] of [['new','available','Ny'],['missing','sold','Mangler i feed'],['restricted','sold','Publiseringssperret'],['changed','reserved','Andre forskjeller']]){
  const html=q.chips({changeType:kind});assert.match(html,new RegExp('pm-mark-'+css));assert.ok(html.includes(label));
 }
 assert.match(q.chips({changeType:'new',reviewStatus:'rejected'}),/Avvist/);
});
const row=(id,published,pending,eligible)=>({id,published,pending,eligible,title:{no:'Privat '+id},publicTitle:published?{no:'Offentlig '+id}:null,reference:id,publicReference:published?id:null,demo:false,details:{category:'villa',town:'Calpe',supplier:'Leverandør'},publicDetails:published?{category:'villa',town:'Calpe',supplier:'Leverandør'}:null});
const items=[row('a',true,false,true),row('b',true,true,true),row('c',false,true,true),row('d',false,true,false),row('e',true,true,false)];
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function register(kind,initial='published',respond){
 const calls=[],events={},opened=[],host={isConnected:true,innerHTML:'',contains:()=>true,addEventListener:(k,fn)=>events[k]=fn,querySelector:()=>null};
 const window={};runInNewContext(read('workspace-kpi.js'),{window});runInNewContext(read('content-register.js'),{window,structuredClone});
 const api={};api[kind==='furniture'?'furnitureDatabase':'rentalDatabase']=async input=>{calls.push(input);return respond?respond(input):{revision:'revision',items};};
 window.wsetContentRegister.mount(host,{api,kind,initial,onEdit:(...args)=>opened.push(args)});
 const click=(cr,value,id)=>events.click({target:{closest:()=>({dataset:{cr,value,id}})}});
 const setFilter=(key,value)=>events.change({target:{dataset:{crFilter:key},value}});
 const select=id=>events.change({target:{dataset:{crId:id},checked:true}});
 const names=()=>[...host.innerHTML.matchAll(/<button class="pm-row-select" data-cr="select" data-id="([^"]+)"/g)].map(m=>m[1]);
 const kpis=()=>[...host.innerHTML.matchAll(/class="health-metric workspace-kpi"[^>]*>[\s\S]*?<div><strong>([^<]+)<\/strong><span>([^<]+)<\/span>/g)].map(m=>[m[2],m[1]]);
 return {calls,opened,host,click,setFilter,select,names,kpis};
}
for(const kind of ['furniture','rentals']){
 test(kind+' counts authoritative complete register, status cards target the correct tab and private/public data',async()=>{
  const h=register(kind);assert.deepEqual(h.kpis().map(x=>x[1]),['–','–','–','–']);await flush();
  assert.deepEqual(h.kpis().map(x=>x[1]),['5','3','2','2']);assert.deepEqual(h.names(),['a','b','e']);assert.match(h.host.innerHTML,/Offentlig b/);
  h.select('a');h.click('kpi','unpublished');assert.deepEqual(h.names(),['c','d']);assert.match(h.host.innerHTML,/Privat c/);
  assert.doesNotMatch(h.host.innerHTML,/data-cr-id="c" checked/);
  h.click('pending-status','ready');assert.deepEqual(h.names(),['c']);
  h.click('pending-status','draft');assert.deepEqual(h.names(),['d']);
  h.click('kpi','changes');assert.deepEqual(h.names(),['b','e']);assert.match(h.host.innerHTML,/Privat b/);
  h.click('edit',undefined,'b');await flush();assert.deepEqual(h.opened,[['b','revision','pending']]);
  h.click('pending');assert.deepEqual(h.names(),['b','c','d','e']);
  h.click('published');assert.deepEqual(h.names(),['a','b','e']);
  assert.equal(h.calls.length,1); // filters are local, no refresh or write
 });
 test(kind+' selection and revision-pinned actions preserve publication safety',async()=>{
  const h=register(kind);await flush();
  h.click('kpi','unpublished');h.click('all');h.click('apply');await flush();
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls[1])),{action:'distribute',ids:['c'],expectedRevision:'revision'});
  h.click('kpi','changes');h.click('all');h.click('apply');await flush();
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls[3])),{action:'distribute',ids:['b'],expectedRevision:'revision'});
  h.click('kpi','published');h.click('all');h.click('apply');await flush();
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls[5])),{action:'unpublish',ids:['a','b','e'],expectedRevision:'revision'});
 });
 test(kind+' unavailable data has unknown counts; zero is only confirmed after server read',async()=>{
  const failing=register(kind,'published',()=>{throw Error('offline')});await flush();assert.deepEqual(failing.kpis().map(x=>x[1]),['–','–','–','–']);assert.match(failing.host.innerHTML,/offline/);
  const empty=register(kind,'published',()=>({revision:'revision',items:[]}));await flush();assert.deepEqual(empty.kpis().map(x=>x[1]),['0','0','0','0']);
 });
}
test('all newly introduced labels have Norwegian, English and Spanish definitions',()=>{
 const source=read('app-i18n.js');const code=source.replace(' const dictionary=', ' window.messagesForTest=messages; const dictionary=');
 const window={wsetPrefs:{getItem:()=>null}},document={addEventListener(){},documentElement:{hasAttribute:()=>false}};
 runInNewContext(code,{window,document,Intl});
 for(const label of ['Endringer','Krever behandling','Arkiv','Underfiltre','Upubliserte','Totalt','Importstatus','Publiserte','Endringer venter','Alle møbelpakker','Alle utleieboliger']){
  const msg=window.messagesForTest[label];assert.equal(msg?.length,2,label);assert.ok(msg[0]&&msg[1],label);
 }
});
