// WSET Hero Video Standard v1 – shared published/preview playback controller.
(()=>{'use strict';
 if(window.__wsetHeroVideoV1)return;
 const entries=[...document.querySelectorAll('[data-dynamic-hero]')].flatMap(hero=>{
  const video=hero.querySelector('video.dynamic-video'),src=video?.dataset.videoSrc;
  return video&&/^\/assets\/videos\/[\w-]+\.(?:mp4|webm)$/.test(src||'')?[{hero,video,src,failed:false,pending:false,attempt:0}]:[];
 });
 if(!entries.length)return;
 window.__wsetHeroVideoV1=true;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),connection=navigator.connection;
 const editor=!!document.getElementById('cbpm-editor-map')&&document.body.dataset.wsetGallery!=='true';
 let preview=!editor;
 const allowed=entry=>preview&&!document.hidden&&!reduced.matches&&!connection?.saveData&&!entry.hero.closest('[data-dynamic-motion="off"]')&&!entry.failed;
 const stop=entry=>{entry.attempt++;entry.pending=false;entry.video.autoplay=false;entry.video.pause();entry.hero.classList.remove('dynamic-video-playing');};
 const syncEntry=entry=>{
  const {hero,video,src}=entry;
  if(!allowed(entry)){stop(entry);return;}
  if(entry.pending)return;
  if(!video.paused){video.autoplay=true;return;}
  video.muted=true;video.defaultMuted=true;video.loop=true;video.playsInline=true;video.autoplay=true;
  if(!video.getAttribute('src'))video.src=src;
  entry.pending=true;const attempt=++entry.attempt;
  Promise.resolve(video.play()).then(()=>{if(attempt===entry.attempt&&!allowed(entry))stop(entry);}).catch(()=>{if(attempt===entry.attempt)stop(entry);}).finally(()=>{if(attempt===entry.attempt)entry.pending=false;});
 };
 for(const entry of entries){const {hero,video}=entry;
  video.addEventListener('playing',()=>{if(allowed(entry))hero.classList.add('dynamic-video-playing');else stop(entry);});
  video.addEventListener('pause',()=>{if(video.paused)hero.classList.remove('dynamic-video-playing');});
  video.addEventListener('error',()=>{entry.failed=true;stop(entry);});
 }
 // Background video has no visitor-facing playback control.
 function sync(){
  for(const entry of entries)syncEntry(entry);
 }
 reduced.addEventListener('change',sync);connection?.addEventListener?.('change',sync);
 document.addEventListener('visibilitychange',sync);window.addEventListener('pageshow',sync);
 if(editor)window.addEventListener('wset-hero-preview-mode',e=>{preview=e.detail===true;sync();});
 sync();
})();

// Universal media contract v2: same slideshow controller for every layout.
(()=>{'use strict';if(window.__wsetHeroSlidesV2)return;window.__wsetHeroSlidesV2=true;
 const editor=!!document.getElementById('cbpm-editor-map')&&document.body.dataset.wsetGallery!=='true';
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');let preview=!editor;
 for(const hero of document.querySelectorAll('[data-wset-media-layout][data-nordic-mode="slideshow"]')){
  const original=hero.querySelector('img.hero-image');if(!original)continue;
  let extra,labels;try{extra=JSON.parse(hero.dataset.nordicSlides);labels=JSON.parse(hero.dataset.nordicLabels)}catch{continue;}
  if(!Array.isArray(extra)||!Array.isArray(labels)||labels.length!==4)continue;
  const urls=[...new Set([original.getAttribute('src'),...extra].filter(s=>typeof s==='string'&&/^\/assets\/(?:images\/)?[\w-]+\.(webp|png|jpe?g|avif|svg)$/.test(s)))];if(urls.length<2)continue;
  const layers=[original];for(const url of urls.slice(1)){const img=document.createElement('img');img.className='hero-image nordic-slide';img.alt='';img.setAttribute('aria-hidden','true');img.decoding='async';img.src=url;original.parentNode.insertBefore(img,original.nextSibling);layers.push(img);}
  const controls=document.createElement('div');controls.className='nordic-slide-controls';const make=(label,txt)=>{const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',label);b.textContent=txt;controls.append(b);return b;};
  const prev=make(labels[0],'←'),next=make(labels[1],'→'),count=document.createElement('span');controls.append(count);const play=make(labels[2],'Ⅱ');hero.append(controls);
  let index=0,paused=false,timer;const interval=Number(hero.dataset.nordicInterval);const blocked=()=>!preview||reduced.matches||hero.dataset.dynamicMotion==='off'||!!navigator.connection?.saveData;
  const show=n=>{index=(n+layers.length)%layers.length;layers.forEach((img,i)=>img.classList.toggle('nordic-current',i===index));count.textContent=`${String(index+1).padStart(2,'0')} / ${String(layers.length).padStart(2,'0')}`;};
  const schedule=()=>{clearInterval(timer);const stopped=paused||blocked();play.textContent=stopped?'▶':'Ⅱ';play.setAttribute('aria-label',stopped?labels[3]:labels[2]);play.disabled=blocked();if(!stopped&&!document.hidden)timer=setInterval(()=>show(index+1),([4,6,8,10].includes(interval)?interval:6)*1000);};
  prev.onclick=()=>{paused=true;show(index-1);schedule();};next.onclick=()=>{paused=true;show(index+1);schedule();};play.onclick=()=>{paused=!paused;schedule();};
  hero.addEventListener('focusin',()=>{paused=true;schedule();});document.addEventListener('visibilitychange',schedule);reduced.addEventListener('change',schedule);navigator.connection?.addEventListener?.('change',schedule);
  if(editor)window.addEventListener('wset-hero-preview-mode',e=>{preview=e.detail===true;schedule();});show(0);hero.classList.add('nordic-slideshow-ready');schedule();
 }
})();
