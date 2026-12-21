'use strict';
(()=>{
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=String(text);return n;};
 const paths={publish:'M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6',warning:'M12 8v5m0 4h.01M10.3 3.9 2.5 18a2 2 0 0 0 1.7 3h15.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z',question:'M9 9a3 3 0 1 1 5 2.2c-1.4 1-2 1.3-2 3M12 17h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z',info:'M12 11v6m0-10h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z',input:'M4 5h16v14H4zM9 9h6m-3 0v6m-2 0h4',error:'m9 9 6 6m0-6-6 6M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z'};
 let active=null;
 function show(options={}){
  const buttons=Array.isArray(options.buttons)&&options.buttons.length?options.buttons.map(String):['OK'];
  const cancelId=Number.isInteger(options.cancelId)&&options.cancelId>=0&&options.cancelId<buttons.length?options.cancelId:0;
  const inputMode=Object.hasOwn(options,'inputValue'),cancelValue=inputMode?null:cancelId;
  if(active)return Promise.resolve(cancelValue);
  return new Promise(resolve=>{
   const previous=document.activeElement,d=el('dialog','wset-confirm-dialog wset-system-modal');
   d.setAttribute('aria-labelledby','wset-confirm-title');d.setAttribute('aria-describedby','wset-confirm-message'+(options.detail?' wset-confirm-detail':''));
   const f=el('form','wset-confirm-form');f.method='dialog';
   const heading=el('header','wset-confirm-head'),title=el('h2','',options.title||'WSET');title.id='wset-confirm-title';heading.append(title);
   const x=el('button','wset-confirm-close','×');x.type='button';x.setAttribute('aria-label','Lukk');x.onclick=()=>d.close(String(cancelId));heading.append(x);f.append(heading);
   const body=el('div','wset-confirm-body'),kind=options.icon&&paths[options.icon]?options.icon:inputMode?'input':options.type==='warning'?'warning':options.type==='error'?'error':options.type==='question'?'question':'info';
   const symbol=el('span','wset-confirm-icon '+kind);symbol.setAttribute('aria-hidden','true');
   const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.8');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',paths[kind]);svg.append(path);symbol.append(svg);body.append(symbol);
   const copy=el('div','wset-confirm-copy'),message=el('p','wset-confirm-message',options.message||'');message.id='wset-confirm-message';copy.append(message);
   if(options.detail){const detail=el('p','wset-confirm-detail',options.detail);detail.id='wset-confirm-detail';copy.append(detail);}
   let input;if(inputMode){input=el('input','wset-confirm-input');input.type='text';input.value=String(options.inputValue??'');input.setAttribute('aria-labelledby','wset-confirm-message');copy.append(input);}
   body.append(copy);f.append(body);
   const actions=el('footer','wset-confirm-actions');
   buttons.forEach((label,i)=>{const danger=options.destructive===true&&buttons.length===2||/slett|forkast|fjern/i.test(label)&&options.destructive!==false;const cls=buttons.length>1&&i===cancelId?'btn-outline':danger?'wset-confirm-danger':'btn-primary';const b=el('button','btn '+cls,label);b.value=String(i);b.type='button';b.onclick=()=>d.close(String(i));if(i===cancelId&&!inputMode)b.autofocus=true;actions.append(b);});f.append(actions);d.append(f);document.body.append(d);active=d;
   let timer;
   f.addEventListener('submit',event=>{event.preventDefault();if(inputMode)d.close(String(buttons.findIndex((_,i)=>i!==cancelId)));});
   if(inputMode)input.addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.isComposing){event.preventDefault();d.close(String(buttons.findIndex((_,i)=>i!==cancelId)));}});
   d.addEventListener('cancel',event=>{event.preventDefault();d.close(String(cancelId));});
   d.addEventListener('close',()=>{clearTimeout(timer);const n=d.returnValue===''?cancelId:Number(d.returnValue);const choice=Number.isInteger(n)&&n>=0&&n<buttons.length?n:cancelId;const result=inputMode?(choice===cancelId?null:input.value):choice;active=null;d.remove();if(previous?.isConnected)previous.focus({preventScroll:true});resolve(result);},{once:true});
   try{d.showModal();if(inputMode){input.focus();input.select();}if(options.id)timer=setTimeout(()=>{if(d.open)d.close(String(cancelId));},295000);}catch{active=null;d.remove();resolve(cancelValue);}
  });
 }
 const ask=async options=>{const cancel=options.cancelId??0;return (await show(options))===(cancel===1?0:1);};
 const confirm=(message,options={})=>ask({...options,message,buttons:['Avbryt',options.label||'Bekreft'],cancelId:0});
 const prompt=(message,value='',options={})=>show({...options,message,inputValue:value,buttons:['Avbryt',options.label||'Fortsett'],cancelId:0});
 const alert=(message,options={})=>show({...options,message,buttons:['OK'],cancelId:0});
 window.wsetConfirm={show,ask,confirm,prompt,alert};
 const api=window.cbpm;
 api?.onConfirmation?.(async request=>{const response=await show(request);try{await api.confirmationReply({id:request.id,response});}catch(error){console.error('WSET confirmation:',error.message);}});
})();
