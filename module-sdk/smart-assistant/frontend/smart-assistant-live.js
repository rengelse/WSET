/* WSET Smart Assistant – same-origin PHP transport and server-authoritative reset. */
(()=>{'use strict';
 const configEl=document.getElementById('wset-smart-assistant-config');if(!configEl)return;
 let config;try{config=JSON.parse(configEl.textContent)}catch{return;}
 if(config.preview||config.live!==true||config.endpoint!=='/api/assistant/api.php')return;
 const ui=window.WSETAssistantUI;if(!ui)return;
 let csrf='',busy=false,resetting=false,resetFailed=false,controller=null,epoch=0;
 // Minimum visible thinking time, not a fixed delay on every network request.
 const configuredPacing=ui.getResponsePacing?.();
 const MIN_RESPONSE_MS=Number.isInteger(configuredPacing)&&configuredPacing>=0&&configuredPacing<=1500?configuredPacing:850;
 function waitForPacing(started,signal){
  const remaining=Math.max(0,MIN_RESPONSE_MS-(performance.now()-started));
  if(remaining<=0||signal.aborted)return Promise.resolve();
  return new Promise(resolve=>{let timer;const finish=()=>{clearTimeout(timer);signal.removeEventListener('abort',finish);resolve();};timer=setTimeout(finish,remaining);signal.addEventListener('abort',finish,{once:true});});
 }
 const readJson=async response=>{
  if(!response.ok)throw Error('HTTP '+response.status);
  const data=await response.json();if(!data||typeof data!=='object')throw Error('Invalid JSON');return data;
 };
 async function getCsrf(signal){
  if(!csrf){
   const session=await readJson(await fetch('/api/assistant/session.php',{credentials:'same-origin',cache:'no-store',signal,headers:{Accept:'application/json'}}));
   if(typeof session.csrf!=='string'||!/^[a-f0-9]{48}$/.test(session.csrf))throw Error('Invalid CSRF');
   csrf=session.csrf;
  }
  return csrf;
 }
 function validPath(url){return typeof url==='string'&&/^\/[a-z]{2,3}(?:-[a-zA-Z0-9]{2,8})?\/[a-zA-Z0-9_./?=&%-]*$/.test(url)&&!url.includes('..');}
 async function send(message){
  if(busy||resetting||resetFailed)return;
  const started=performance.now();busy=true;ui.setBusy(true);ui.setThinking(true);ui.setStatus('loading');
  const currentEpoch=epoch,requestController=new AbortController();controller=requestController;
  const signal=AbortSignal.any([requestController.signal,AbortSignal.timeout(16000)]);
  try{
   const csrfToken=await getCsrf(signal);if(currentEpoch!==epoch||resetting)return;const ctx=ui.getContext();
   const language=document.documentElement.lang||config.locale;
   const payload={schema:'wset-smart-assistant-v1',message,language,conversation_id:ctx.conversationId,
    context:{page:location.pathname,property_id:ctx.context?.propertyId||null,view_source:ctx.context?.viewSource||null},csrf:csrfToken};
   const request=()=>fetch(config.endpoint,{method:'POST',credentials:'same-origin',cache:'no-store',signal,
    headers:{'Content-Type':'application/json',Accept:'application/json','X-WSET-Assistant-Actions':'1','X-WSET-Assistant-Viewer':'1','X-WSET-Assistant-Maps':'1','X-WSET-Assistant-Journey':'1','X-WSET-Assistant-Universal':'1'},body:JSON.stringify(payload)});
   const httpResponse=await request();
   if(currentEpoch!==epoch||resetting)return;
   if(httpResponse.status===409||httpResponse.status===403){csrf='';resetFailed=true;ui.setStatus('expired');return;}
   const response=await readJson(httpResponse);
   if(currentEpoch!==epoch||resetting)return;
   if(response.schema!=='wset-smart-assistant-v1'||typeof response.text!=='string'||response.text.length>12000||typeof response.conversation_id!=='string'||!/^c_[a-f0-9]{32}$/.test(response.conversation_id))throw Error('Invalid response schema');
   await waitForPacing(started,signal);
   if(currentEpoch!==epoch||resetting)return;
   if(signal.aborted)throw signal.reason;
   ui.setThinking(false);
   ui.setContext({conversationId:response.conversation_id});
   ui.showResponse({text:response.text,properties:Array.isArray(response.properties)?response.properties.slice(0,10):[],sources:Array.isArray(response.sources)?response.sources.filter(x=>x&&validPath(x.url)).slice(0,8):[],actions:Array.isArray(response.actions)?response.actions.slice(0,1):[],property_views:Array.isArray(response.property_views)?response.property_views.slice(0,10):[],map_requested:response.map_requested===true,journey:response.journey,...(Object.hasOwn(response,'universal')?{universal:response.universal}:{})});
   ui.setStatus('ready');
  }catch(error){if(currentEpoch===epoch&&!resetting)ui.setStatus(error?.name==='TimeoutError'?'timeout':'unavailable');}
  finally{
   if(currentEpoch===epoch&&!resetting){busy=false;ui.setThinking(false);ui.setBusy(resetFailed);}
   if(controller===requestController)controller=null;
  }
 }
 async function clearConversation(){
  if(resetting)return;
  resetting=true;resetFailed=false;epoch++;controller?.abort();controller=null;busy=false;
  ui.setThinking(false);ui.setClearing(true);ui.setBusy(true);ui.setStatus('resetting');
  try{
   const signal=AbortSignal.timeout(16000);
   const csrfToken=await getCsrf(signal);
   const response=await readJson(await fetch(config.endpoint,{
    method:'POST',credentials:'same-origin',cache:'no-store',signal,
    headers:{'Content-Type':'application/json',Accept:'application/json'},
    body:JSON.stringify({schema:'wset-smart-assistant-v1',action:'reset',csrf:csrfToken})
   }));
   if(response.schema!=='wset-smart-assistant-v1'||response.reset!==true)throw Error('Reset failed');
   resetFailed=false;ui.resetConversation();
  }catch{
   // The screen is already cleared, but never reuse possibly stale server preferences.
   // Keep sending blocked until the user retries the trash icon successfully.
   csrf='';resetFailed=true;ui.setStatus('resetFailed');
  }finally{resetting=false;ui.setClearing(false);ui.setBusy(resetFailed);}
 }
 window.addEventListener('wset-assistant-send',event=>{
  const text=event.detail?.message;
  if(typeof text==='string'&&text.trim()&&text.length<=2000)void send(text);
 });
 window.addEventListener('wset-assistant-reset-request',()=>{void clearConversation();});
})();
