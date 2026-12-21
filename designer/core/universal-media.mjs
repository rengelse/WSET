/** WSET media contract v1. Optional, section-local controls. No migration of legacy values. */
import {createHash} from 'node:crypto';
import {staticRoutes} from '../engines/cbpm-astro-v1/lib/site-project.mjs';
export const mediaOptions=Object.freeze({
 mediaPlaybackRate:Object.freeze(Array.from({length:36},(_,i)=>String((25+i*5)/100))),
 mediaFit:Object.freeze(['cover','contain']),
 mediaFocus:Object.freeze(['top-left','top','top-right','left','center','right','bottom-left','bottom','bottom-right']),
 mediaOverlay:Object.freeze(Array.from({length:17},(_,i)=>String(i*5)))
});
export const mediaFields=Object.keys(mediaOptions);
export function validMediaSetting(field,value){return Object.hasOwn(mediaOptions,field)&&typeof value==='string'&&mediaOptions[field].includes(value);}
export function isMediaHero(page,section){return page==='home'&&section?.type==='template'&&section.source==='home'&&section.slot==='hero';}
const attributes={mediaPlaybackRate:'rate',mediaFit:'fit',mediaFocus:'focus',mediaOverlay:'overlay'};
export function mediaAttributes(section){return mediaFields.filter(field=>validMediaSetting(field,section[field])).map(field=>` data-wset-media-${attributes[field]}="${section[field]}"`).join('');}
const homeHeroes=site=>(site.sitePages||[]).find(p=>p.id==='home')?.sections?.filter(s=>s.enabled!==false&&isMediaHero('home',s))||[];
// Same deterministic projection for preview and the verified public HTML. Only attributes;
// no DOM insertion, text binding changes, or edits to the imported template.
export function applyMediaHtml(html,site,page,{strict=false}={}){
 if(page!=='home')return html;
 const sections=homeHeroes(site);if(!sections.some(s=>mediaAttributes(s)))return html;
 let i=0;const result=html.replace(/<(?:div|section)\b[^>]*\bdata-dynamic-hero="true"[^>]*>/g,tag=>{
  const section=sections[i++];if(!section)return tag;
  return tag.replace(/\sdata-wset-media-(?:rate|fit|focus|overlay)="[^"]*"/g,'').slice(0,-1)+mediaAttributes(section)+'>';
 });
 if(strict&&i!==sections.length)throw Error('Medievisning: hero-seksjonene samsvarer ikke med prosjektet. Oppdater nettsidemalen før eksport.');
 return result;
}
const target=(attr,value)=>`[data-dynamic-hero][data-wset-media-${attr}="${value}"] :is(.hero-image,.dynamic-video)`;
const positions={'top-left':'left top',top:'center top','top-right':'right top',left:'left center',center:'center center',right:'right center','bottom-left':'left bottom',bottom:'center bottom','bottom-right':'right bottom'};
export const mediaCss=[...mediaOptions.mediaFit.map(v=>`${target('fit',v)}{object-fit:${v}!important;${v==='contain'?'transform:none!important;':''}}`),...mediaOptions.mediaFocus.map(v=>`${target('focus',v)}{object-position:${positions[v]}!important}`),...mediaOptions.mediaOverlay.map(v=>`${target('overlay',v)}{filter:brightness(${(100-Number(v))/100})}`)].join('\n');
// Playback rate is set before the normal player runs, and reapplied when metadata
// or playback changes. Existing autoplay, accessibility and fallback policy remains authoritative.
export const mediaScript=`(()=>{'use strict';if(window.__wsetMediaSettingsV1)return;window.__wsetMediaSettingsV1=true;
for(const hero of document.querySelectorAll('[data-dynamic-hero][data-wset-media-rate]')){
 const video=hero.querySelector('video.dynamic-video'),rate=Number(hero.dataset.wsetMediaRate);
 if(!video||!Number.isFinite(rate)||rate<0.25||rate>2)continue;
 const apply=()=>{try{video.defaultPlaybackRate=rate;if(video.playbackRate!==rate)video.playbackRate=rate;}catch{}};
 apply();for(const event of ['loadedmetadata','play'])video.addEventListener(event,apply);
}})();`;
export const mediaAssets={js:'/assets/wset-media/settings.js',css:'/assets/wset-media/settings.css'};
export const mediaTags=`<link rel="stylesheet" href="${mediaAssets.css}"><script defer src="${mediaAssets.js}"></script>`;
export function applyMediaPublication({pub,manifest,site}){
 if(!homeHeroes(site).some(s=>mediaAttributes(s)))return false;
 const set=(name,data)=>{const bytes=Buffer.from(data);pub.set(name,bytes);manifest.files[name]=createHash('sha256').update(bytes).digest('hex');};
 const pages=[];
 for(const route of staticRoutes(site).filter(r=>r.page==='home')){
  const name=route.slug+'/index.html',bytes=pub.get(name);if(!bytes)throw Error('Medievisning: mangler '+name);
  const html=bytes.toString('utf8'),next=applyMediaHtml(html,site,'home',{strict:true});
  if(!/<\/head>/i.test(next))throw Error('Medievisning: mangler head i '+name);
  if(next!==html)pages.push([name,next.replace(/<\/head>/i,mediaTags+'</head>')]);
 }
 if(!pages.length)return false;
 for(const [name,html] of pages)set(name,html);
 set(mediaAssets.js.slice(1),mediaScript);set(mediaAssets.css.slice(1),mediaCss);
 pub.set('cbpm-publication-manifest.json',Buffer.from(JSON.stringify(manifest,null,2)+'\n'));return true;
}
