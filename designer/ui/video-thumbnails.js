'use strict';
// Local, disposable UI cache. No project, model or export writes. Video decoding
// uses Chromium's existing media support and only two concurrent paused players.
(()=>{
 const MAX_ENTRIES=256,MAX_DATA=120000,MAX_ACTIVE=2,MAX_EDGE=320;
 const memory=new Map(),active=new Map();let wanted=new Map(),view=null;
 const valid=r=>r&&Number.isFinite(r.duration)&&r.duration>0&&typeof r.image==='string'&&r.image.length<=MAX_DATA&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(r.image);
 const formatDuration=seconds=>{if(!Number.isFinite(seconds)||seconds<0)return '–';const s=Math.floor(seconds),h=Math.floor(s/3600),m=Math.floor(s/60)%60;return (h?`${h}:${String(m).padStart(2,'0')}`:String(m))+':'+String(s%60).padStart(2,'0');};
 function key(root,item){return JSON.stringify([root,item.src,item.videoRevision??`${item.bytes}:${item.modified}`]);}
 function remember(k,value){memory.delete(k);memory.set(k,value);while(memory.size>MAX_ENTRIES)memory.delete(memory.keys().next().value);}
 // Main owns the bounded persistent cache; renderer uses a bounded session cache.
 async function read(request){try{return await window.cbpm.videoThumbnail?.(request)||null;}catch{return null;}}
 async function write(request,value){if(!valid(value))return;try{await window.cbpm.videoThumbnail?.({...request,value});}catch{}}
 function capture(url,signal){return new Promise((resolve,reject)=>{
  if(signal.aborted){reject(Error('cancelled'));return;}
  const video=document.createElement('video');video.crossOrigin='anonymous';video.preload='auto';video.muted=true;video.playsInline=true;
  let finished=false,seeking=false,target=0;const timer=setTimeout(()=>finish(Error('Video thumbnail timeout')),10000);
  const abort=()=>finish(Error('cancelled'));
  function finish(error,result){if(finished)return;finished=true;clearTimeout(timer);signal.removeEventListener('abort',abort);video.onloadedmetadata=video.onloadeddata=video.onseeked=video.onerror=null;video.pause();video.removeAttribute('src');video.load();error?reject(error):resolve(result);}
  function frame(){if(finished||video.readyState<2||video.seeking||!video.videoWidth||!video.videoHeight)return;try{
    const scale=Math.min(1,MAX_EDGE/Math.max(video.videoWidth,video.videoHeight)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(video.videoWidth*scale));canvas.height=Math.max(1,Math.round(video.videoHeight*scale));canvas.getContext('2d').drawImage(video,0,0,canvas.width,canvas.height);const result={duration:video.duration,image:canvas.toDataURL('image/jpeg',0.76)};if(!valid(result))throw Error('Invalid thumbnail');finish(null,result);
   }catch(error){finish(error);}}
  video.onloadedmetadata=()=>{if(!Number.isFinite(video.duration)||video.duration<=0){finish(Error('Unknown video duration'));return;}target=Math.min(video.duration*.2,Math.max(0,video.duration-.05));if(target>.01){seeking=true;try{video.currentTime=target;}catch{finish(Error('Video seek failed'));}}};
  video.onloadeddata=()=>{if(!seeking||Math.abs(video.currentTime-target)<.05)frame();};video.onseeked=()=>{seeking=false;frame();};video.onerror=()=>finish(Error('Video could not be decoded'));signal.addEventListener('abort',abort,{once:true});video.src=url;
 });}
 function paint(k,value){const item=wanted.get(k);if(!item||!view?.isCurrent()||!view.host.isConnected||view.host.hidden)return;const tile=[...view.host.querySelectorAll('[data-mw-video]')].find(el=>el.dataset.mwVideo===item.id);if(!tile)return;
  const img=tile.querySelector('img'),duration=tile.querySelector('.mw-video-duration');if(valid(value)){img.src=value.image;img.hidden=false;tile.classList.add('has-frame');duration.textContent=formatDuration(value.duration);duration.hidden=false;}else if(value===null){tile.classList.add('frame-unavailable');}
 }
 function pump(){if(!view?.isCurrent())return;for(const [k,item] of wanted){if(active.size>=MAX_ACTIVE)break;if(memory.has(k)||active.has(k))continue;const controller=new AbortController();active.set(k,controller);const url=view.base+item.src+'?thumbnail='+encodeURIComponent(view.token),request={root:view.root,src:item.src,revision:item.videoRevision};void (async()=>{
   let value=await read(request);if(controller.signal.aborted)return;if(!valid(value)){value=await capture(url,controller.signal);if(controller.signal.aborted)return;await write(request,value);}if(!controller.signal.aborted){remember(k,value);paint(k,value);}
  })().catch(()=>{if(!controller.signal.aborted){remember(k,null);paint(k,null);}}).finally(()=>{active.delete(k);pump();});}}
 function cancel(){view=null;wanted.clear();for(const c of active.values())c.abort();}
 function sync({root,base,token,items,host,isCurrent}){if(!token||!root||!/^http:\/\/127\.0\.0\.1:\d+$/.test(base||'')){cancel();return;}const next=new Map(items.filter(m=>m.kind==='video'&&/^\/assets\/videos\/[a-zA-Z0-9_-]+\.(mp4|webm)$/i.test(m.src)).map(m=>[key(root,m),m]));if(view&&(view.base!==base||view.token!==token)){cancel();}view={root,base,token,host,isCurrent};wanted=next;for(const [k,c] of active)if(!wanted.has(k))c.abort();for(const k of wanted.keys())if(memory.has(k))paint(k,memory.get(k));pump();}
 window.wsetVideoThumbnails=Object.freeze({sync,cancel,formatDuration});
})();
