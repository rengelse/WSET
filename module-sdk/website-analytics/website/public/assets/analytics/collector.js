/* Website Analytics v1.3.0. No tracking or browser storage before explicit consent. */
(() => {
  'use strict';
  if (window.WsetAnalytics || window.self !== window.top || window.location.protocol !== 'https:') return;
  const page = document.querySelector('meta[name="wset-analytics-page"]')?.content || '';
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(page)) return;
  const endpoint = new URL('/api/analytics/collect.php', location.origin);
  const storageKey = 'wset-analytics-last-visit-v1';
  let conversionAllowed = false;
  let allowed = false, viewed = false, last = 0;
  const estateContext=document.querySelector('meta[name="wset-analytics-real-estate"]')?.content || '';
  let estateSent=false;
  const pending = new Set();
  function source() {
    try {
      if (!document.referrer) return 'direct';
      const ref = new URL(document.referrer);
      if (ref.origin === location.origin) return 'internal';
      const host = ref.hostname.toLowerCase();
      if (/(^|\.)(google\.[a-z.]+|bing\.com|duckduckgo\.com|yahoo\.com)$/.test(host)) return 'search';
      if (/(^|\.)(facebook\.com|instagram\.com|linkedin\.com|tiktok\.com|x\.com|twitter\.com)$/.test(host)) return 'social';
      return 'other';
    } catch { return 'other'; }
  }
  function device() {
    const ua = navigator.userAgent || '';
    return /iPad|Tablet|Android(?!.*Mobile)/i.test(ua) ? 'tablet' : /Mobile|iPhone|Android/i.test(ua) ? 'mobile' : ua ? 'desktop' : 'unknown';
  }
  function language() { const l=(document.documentElement.lang||'').toLowerCase().split('-')[0];return /^[a-z]{2}$/.test(l)?l:'und'; }
  function send(type, context) {
    if (!allowed || !globalThis.crypto?.randomUUID) return;
    const controller = new AbortController(); controller.conversion=type==='conversion'; pending.add(controller);
    // Never include URL query, hash, raw referrer, identifiers or free text.
    const event=type==='conversion'?{id:crypto.randomUUID(),type,page,...(typeof context==='string'?{context}:context)}:type==='real_estate'?{id:crypto.randomUUID(),type,page,context:estateContext}:{id:crypto.randomUUID(),type,page,source:source(),device:device(),language:language()};
    fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(event),credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-store',keepalive:true,signal:controller.signal}).catch(()=>{}).finally(()=>pending.delete(controller));
  }
  function touch() {
    if (!allowed) return;
    const now=Date.now();
    try { last=Math.max(last,Number(sessionStorage.getItem(storageKey))||0); } catch {}
    if (!last || now-last>=30*60*1000 || last>now) send('visit_start');
    last=now; try { sessionStorage.setItem(storageKey,String(now)); } catch {}
  }
  function pageView() { if (!allowed || viewed || document.visibilityState==='hidden') return; viewed=true;touch();send('page_view');if(!estateSent&&estateContext.length<=1800&&/^[A-Za-z0-9_-]+\.[a-f0-9]{64}$/.test(estateContext)){estateSent=true;send('real_estate');} }
  function setConsent(value) {
    if (value!==true) {
      const wasAllowed=allowed;allowed=false;conversionAllowed=false;for(const p of pending)p.abort();pending.clear();last=0;
      if(wasAllowed){try{sessionStorage.removeItem(storageKey);}catch{}} return;
    }
    allowed=true;pageView();
  }
  document.addEventListener('visibilitychange',pageView);
  // Integration calls setConsent(true) after a valid consent decision, on every page.
  function setConversionConsent(value) { conversionAllowed=allowed&&value===true; if(!conversionAllowed)for(const p of pending)if(p.conversion===true)p.abort(); }
  // Call only after the actual action occurred. Tokens are supplied by the trusted renderer.
  function trackConversion(context) {
    if(!allowed||!conversionAllowed||!globalThis.crypto?.randomUUID||document.visibilityState==='hidden'||typeof context!=='string'||context.length>1800||!(/^[A-Za-z0-9_-]+\.[a-f0-9]{64}$/).test(context))return false;
    send('conversion',context);return true;
  }
  function trackContact(action,channel) {
    if(!allowed||!conversionAllowed||!globalThis.crypto?.randomUUID||document.visibilityState==='hidden'||!(action==='contact_click'&&['phone','email','whatsapp','other'].includes(channel)||action==='contact_form_open'&&channel==='form'))return false;
    send('conversion',{action,channel});return true;
  }
  window.WsetAnalytics=Object.freeze({setConsent,setConversionConsent,trackConversion,trackContact});
})();
