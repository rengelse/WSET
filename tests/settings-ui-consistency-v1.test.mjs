import test from 'node:test';
import assert from 'node:assert/strict';
import {createConfirmationBroker} from '../designer/core/confirmation-broker.cjs';
test('Confirmation broker accepts only a current explicit allowed response',async()=>{
 let payload;const b=createConfirmationBroker({send:p=>payload=p});const result=b.request({title:'Slett modulversjon',message:'Translation Engine 1.0.0',buttons:['Avbryt','Slett versjon'],cancelId:0});
 assert.equal(payload.destructive,true);assert.equal(b.reply({id:'wrong',response:1}),false);assert.equal(b.reply({id:payload.id,response:9}),false);assert.equal(b.reply({id:payload.id,response:'1'}),false);assert.throws(()=>b.request({}),/pågår/);assert.equal(b.reply({id:payload.id,response:1}),true);assert.deepEqual(await result,{response:1});assert.equal(b.reply({id:payload.id,response:1}),false);
});
test('Confirmation broker cancels using exact cancel index and prevents stale acceptance',async()=>{
 let payload;const b=createConfirmationBroker({send:p=>payload=p});const result=b.request({buttons:['Lagre og generer','Avbryt'],cancelId:1});const old=payload.id;assert.equal(b.cancel(),true);assert.deepEqual(await result,{response:1});const second=b.request({buttons:['Avbryt','Slett'],cancelId:0});assert.equal(b.reply({id:old,response:1}),false);b.cancel();assert.deepEqual(await second,{response:0});
});
test('Confirmation send failure releases pending state and fails closed',async()=>{
 let failed=true,payload;const b=createConfirmationBroker({send:p=>{if(failed)throw Error('no renderer');payload=p;}});await assert.rejects(b.request({}),/no renderer/);failed=false;const result=b.request({buttons:['Avbryt','OK'],cancelId:0});b.reply({id:payload.id,response:1});assert.deepEqual(await result,{response:1});
});
