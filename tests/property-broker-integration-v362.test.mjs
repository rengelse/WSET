import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {applyContentCommand} from '../designer/core/content-commands.mjs';
import {nativePreviewRow} from '../designer/core/native-workspace.mjs';
import {spawnSync} from 'node:child_process';
import {upgradeArchive,upgradeHash} from '../designer/core/server-lifecycle.mjs';
import {createHash} from 'node:crypto';
const team=[{id:'elena',name:'Elena',enabled:true,isVisible:true},{id:'daniel',name:'Daniel',enabled:true,isVisible:true},{id:'hidden',name:'Hidden',published:false}];
const site={team,defaultLanguage:'no',languages:[{code:'no',name:'Norsk'}],propertyModules:{contactAgentIds:['elena']}};
const raw=()=>({category:'New',descSource:'no',title:{no:'Villa'},desc:{no:'Text'},photos:[],marking:{status:'available',visible:true,badges:[]}});
function fixture(data=raw(),supported=true){
 const calls=[],window={addEventListener(){},wsetConfirm:{confirm:async()=>true}},document={querySelector:()=>null,querySelectorAll:()=>[],getElementById:()=>null};
 vm.runInNewContext(fs.readFileSync(new URL('../designer/ui/property-drafts.js',import.meta.url),'utf8'),{window,document,structuredClone,Intl,URL,console});
 const api=window.wsetPropertyDrafts;
 api.init({site:()=>site,projectSession:()=>1,publishedMode:()=>true,agentSupported:()=>supported,nativeRecords:()=>[{id:'1',reference:'N1',data}],nativeSave:async(id,data)=>{calls.push(structuredClone(data));return{id,data}}},()=>{},()=>{});
 api.openPublished('1');
 const change=(key,value)=>api.input({target:{hasAttribute:k=>k===key,checked:true,value,dataset:{}}});
 const click=dataset=>api.click({dataset});
 return {api,calls,change,click};
}
test('New or Existing editor: default, ordered individual list, remove, save, reopen, inherit and explicit empty',async()=>{
 const {api,change,click,calls}=fixture();
 assert.equal(api.snapshot().agentIds,null);assert.match(api.render(),/pd-broker-card/);assert.match(api.render(),/Elena/);assert.doesNotMatch(api.render(),/Hidden/);
 change('data-pd-agent-mode','individual');
 await click({pdAgentPicker:''});assert.match(api.render(),/data-pd-agent-add/);
 change('data-pd-agent-add','hidden');assert.deepEqual(api.snapshot().agentIds,['elena']);
 change('data-pd-agent-add','daniel');assert.deepEqual(api.snapshot().agentIds,['elena','daniel']);
 await click({pdAgentMove:'1:-1'});assert.deepEqual(api.snapshot().agentIds,['daniel','elena']);
 await click({pdSave:''});assert.deepEqual(calls[0].agentIds,['daniel','elena']);assert.equal(api.hasPending(),false);
 const reopened=fixture({...raw(),category:'Existing',agentIds:calls[0].agentIds});assert.deepEqual(reopened.api.snapshot().agentIds,['daniel','elena']);
 await reopened.click({pdAgentRemove:'1'});await reopened.click({pdAgentRemove:'0'});assert.deepEqual(reopened.api.snapshot().agentIds,[]);
 reopened.change('data-pd-agent-mode','default');assert.equal(reopened.api.snapshot().agentIds,null);
});
test('legacy single assignment and unavailable employees retained until explicit change; older service read-only',()=>{
 const a=fixture({...raw(),agentId:'unavailable'},false);assert.deepEqual(a.api.snapshot().agentIds,['unavailable']);assert.match(a.api.render(),/Utilgjengelig megler/);assert.match(a.api.render(),/Oppgrader Property Service/);a.change('data-pd-agent-mode','default');assert.deepEqual(a.api.snapshot().agentIds,['unavailable']);
 assert.equal(fixture({...raw(),agentId:'elena',agentIds:null}).api.snapshot().agentIds,null);
});
test('employee publish command reconciles all visibility flags, including legacy published=false',()=>{
 const legacy={...site,team:[{...team[0],published:false}]};
 const visible=applyContentCommand(legacy,{action:'collection:publish',collection:'team',id:'elena',value:true});
 const t=visible.team[0];assert.equal(t.published,true);assert.equal(t.enabled,true);assert.equal(t.isVisible,true);assert.equal(legacy.team[0].published,false);
 const hidden=applyContentCommand(visible,{action:'collection:publish',collection:'team',id:'elena',value:false}).team[0];assert.equal(hidden.published,false);assert.equal(hidden.enabled,false);assert.equal(hidden.isVisible,false);
});
test('native preview projection preserves ordered list and explicit empty or inherited state',()=>{
 const base={property_id:'1',category:'New',visible:1,lifecycle:'available',reference:'ref',fields:{}};
 for(const ids of [null,[],['daniel','elena']])assert.deepEqual(nativePreviewRow({...base,fields:{agent_ids:ids,agent_id:'elena'}},'https://example.test').agent_ids,ids);
 assert.equal(nativePreviewRow({...base,fields:{agent_id:'elena'}},'https://example.test').agent_id,'elena');
 assert.equal(Object.hasOwn(nativePreviewRow(base,'https://example.test'),'agent_ids'),false);
});
test('current package hash and full runtime manifest; previous pinned upgrade remains available',async()=>{
 const hash=b=>createHash('sha256').update(b).digest('hex');assert.equal(hash(await upgradeArchive()),upgradeHash);assert.equal(hash(await upgradeArchive('0.4.12')),'bef14f302a9fac6fb1e7f86e8fc687fe3c68d7566912cebc3f26169ef4ff4763');
});
test('PHP: validate assignment, null, empty, rejection, public projection and legacy contract',{skip:spawnSync('php',['-v']).status!==0},()=>{
 const result=spawnSync('php',['-r',`require_once $argv[1].'/public-catalogue.php';
 function check($a){if(!$a)throw new RuntimeException('assertion failed');}
 foreach([null,[],['daniel','elena']] as $ids){
 $f=['agent_ids'=>$ids,'agent_id'=>'elena'];check(\\Wset\\Property\\manualFields(['agent_ids'=>$ids])['agent_ids']===$ids);
 foreach(['New','Existing'] as $cat){$p=['origin'=>'supplier','property_id'=>'1','category'=>$cat,'lifecycle'=>'available','visible'=>1,'fields_json'=>json_encode($f),'reference'=>'R1','price'=>'200000','currency'=>'EUR'];$c=['base_url'=>'https://example.test'];$row=\\Wset\\Property\\publicCatalogueProjectRow($p,$c,'no','no',true);check(array_key_exists('agent_ids',$row)&&$row['agent_ids']===$ids);check(!array_key_exists('agent_ids',\\Wset\\Property\\publicCatalogueProjectRow($p,$c)));}}
 foreach([['elena','elena'],['../bad'],['x'=>1],1,'elena'] as $bad){try{\\Wset\\Property\\manualFields(['agent_ids'=>$bad]);throw new RuntimeException('invalid accepted');}catch(\\Wset\\Property\\Failure $e){}}
 echo 'PASS';`,new URL('../designer/runtime/property-service',import.meta.url).pathname],{encoding:'utf8'});
 assert.equal(result.status,0,result.stderr);assert.equal(result.stdout,'PASS');
});
test('actual manager uses one revision-checked workspace edit for supplier New, supplier Existing and own published, sends only changed agent field, reopens from server',async()=>{
 const requests=[],window={},document={getElementById:()=>null};
 // Test-only bridge exposes the actual internal adapter without changing the shipped API.
 const code=fs.readFileSync(new URL('../designer/ui/property-manager.js',import.meta.url),'utf8').replace(/\}\)\(\);\s*$/, `
 window.fixture={configure(connector,row,enabled){api=connector;options={projectSession:()=>1,site:()=>({defaultLanguage:'no'})};psAgentSupported=enabled;const source=psRecord(row,true),data=psPublishedData(source);psPublished={source,record:{id:source.nativeId,data},baseline:structuredClone(data),scope:1};return structuredClone(data);},save:savePublished};
 })();`);
 vm.runInNewContext(code,{window,document,structuredClone,Intl,URL,crypto,console,Set,Map});
 for(const [category,origin] of [['New','supplier'],['Existing','supplier'],['Existing','own']]){
  let row={property_id:'1',category,origin,lifecycle:'available',visible:1,revision:'7',reference:'R1',price:'200000',currency:'EUR',fields:{title:{no:'Villa'},listing:{type:'Villa',price_freq:'sale'},media:[]}};
  const connector={propertyService:async req=>{requests.push(req);if(req.route==='workspace-edit'){row={...row,revision:'8',fields:{...row.fields,...req.body.fields}};return {ok:true};}if(req.route==='property')return structuredClone(row);throw Error('unexpected route');}};
  let data=window.fixture.configure(connector,row,true);data.agentIds=['daniel','elena'];const before=requests.length;const result=await window.fixture.save('1',data);
  const [write,read]=requests.slice(before);assert.equal(write.route,'workspace-edit');assert.equal(write.body.category,category);assert.equal(write.body.expected_revision,'7');assert.deepEqual(JSON.parse(JSON.stringify(write.body.fields)),{agent_ids:['daniel','elena']});assert.equal(read.route,'property');assert.deepEqual(result.data.agentIds,['daniel','elena']);assert.equal(result.revision,'8');
  data=window.fixture.configure(connector,row,false);data.agentIds=[];const count=requests.length;await assert.rejects(window.fixture.save('1',data),/Meglertildeling/);assert.equal(requests.length,count);
 }
});
