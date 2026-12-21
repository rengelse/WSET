// Shared hero video markup. The source is attached only when playback policy allows it.
export const safeHeroVideo=v=>typeof v==='string'&&/^\/assets\/videos\/[a-zA-Z0-9_-]+\.(?:mp4|webm)$/.test(v);
export function heroVideoMarkup(src){
 if(!safeHeroVideo(src))return '';
 return `<video class="dynamic-video" muted playsinline loop autoplay preload="none" data-video-src="${src}" aria-hidden="true"></video>`;
}
