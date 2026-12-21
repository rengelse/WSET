'use strict';
const {randomUUID}=require('node:crypto');
// Main owns the confirmation and accepts only an explicit reply to the current request.
function createConfirmationBroker({send,timeoutMs=300000}){
 let pending=null;
 function settle(response){if(!pending)return false;const p=pending;pending=null;clearTimeout(p.timer);p.resolve({response});return true;}
 function cancel(){if(!pending)return false;return settle(pending.cancelId);}
 function request(options){
  if(pending)throw Error('En bekreftelse pågår allerede.');
  const buttons=Array.isArray(options.buttons)&&options.buttons.length?options.buttons.map(String):['OK'];
  const cancelId=Number.isInteger(options.cancelId)&&options.cancelId>=0&&options.cancelId<buttons.length?options.cancelId:0;
  const id=randomUUID();
  const payload={id,title:String(options.title||'WSET'),message:String(options.message||''),detail:String(options.detail||''),type:options.type||'info',buttons,cancelId,destructive:options.destructive===true||/slett|forkast|fjern/i.test(buttons.filter((_,i)=>i!==cancelId).join(' '))};
  return new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>{if(pending?.id===id){cancel();}},timeoutMs);timer.unref?.();
   pending={id,cancelId,count:buttons.length,resolve,timer};
   try{send(payload);}catch(e){clearTimeout(timer);pending=null;reject(e);}
  });
 }
 return {request,cancel,reply(input){if(!pending||input?.id!==pending.id||!Number.isInteger(input.response)||input.response<0||input.response>=pending.count)return false;return settle(input.response);}};
}
module.exports={createConfirmationBroker};
