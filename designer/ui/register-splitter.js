'use strict';
// Shared register-only presentation; no record or project data is persisted.
(()=>{
 const key='wset.register.detail.width';let remembered=null;
 const read=()=>{try{const v=Number(localStorage.getItem(key));return Number.isFinite(v)&&v>0?v:remembered;}catch{return remembered;}};
 const write=v=>{remembered=v;try{localStorage.setItem(key,String(v));}catch{}};
 const mounted=new WeakSet();
 function mount(host){for(const layout of host.querySelectorAll('.pm-register-layout.has-detail')){
  if(mounted.has(layout)||!layout.querySelector(':scope > .pm-detail'))continue;mounted.add(layout);
  const aside=layout.querySelector(':scope > .pm-detail'),handle=document.createElement('div');handle.className='pm-detail-splitter';handle.tabIndex=0;handle.setAttribute('role','separator');handle.setAttribute('aria-orientation','vertical');handle.setAttribute('aria-label','Juster bredden på detaljpanelet');handle.innerHTML='<span aria-hidden="true">↔</span>';aside.before(handle);layout.classList.add('pm-resizable');
  let width=read(),drag=null;const bounds=()=>{const w=layout.clientWidth;return [Math.min(275,Math.floor(w*.35)),Math.max(Math.min(275,Math.floor(w*.35)),Math.floor(w*.55))];};
  function apply(v,persist=false){const [min,max]=bounds();width=Math.round(Math.max(min,Math.min(max,v)));layout.style.setProperty('--pm-detail-width',width+'px');handle.setAttribute('aria-valuemin',String(min));handle.setAttribute('aria-valuemax',String(max));handle.setAttribute('aria-valuenow',String(width));if(persist)write(width);}
  if(width!==null)apply(width);else {const [min,max]=bounds();handle.setAttribute('aria-valuemin',min);handle.setAttribute('aria-valuemax',max);handle.setAttribute('aria-valuenow',Math.round(aside.getBoundingClientRect().width));}
  handle.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();drag={x:e.clientX,w:aside.getBoundingClientRect().width,id:e.pointerId};handle.setPointerCapture(e.pointerId);layout.classList.add('pm-resizing');});
  handle.addEventListener('pointermove',e=>{if(drag?.id===e.pointerId)apply(drag.w+drag.x-e.clientX);});
  const finish=e=>{if(drag?.id!==e.pointerId)return;drag=null;layout.classList.remove('pm-resizing');if(width!==null)write(width);};handle.addEventListener('pointerup',finish);handle.addEventListener('pointercancel',finish);handle.addEventListener('lostpointercapture',finish);
  handle.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const [min,max]=bounds();apply(e.key==='Home'?min:e.key==='End'?max:aside.getBoundingClientRect().width+(e.key==='ArrowLeft'?16:-16),true);});
  handle.addEventListener('dblclick',()=>{try{localStorage.removeItem(key);}catch{}remembered=null;width=null;layout.style.removeProperty('--pm-detail-width');handle.setAttribute('aria-valuenow',Math.round(aside.getBoundingClientRect().width));});
 }}
 window.wsetRegisterSplitter={mount};
})();
