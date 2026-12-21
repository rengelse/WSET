// Host-owned, publication-only consent UI. No analytics collection before affirmative choice.
export const consentScript = `(() => {
'use strict';
if (window.self!==window.top||document.getElementById('wset-cookie-consent')) return;
const hasCollector=!!window.WsetAnalytics;
const settingsOnly=location.protocol==='https:'&&!!document.querySelector('meta[name="wset-cookie-settings-only"]');
if(!hasCollector&&!settingsOnly)return;
const analytics=window.WsetAnalytics||Object.freeze({setConsent(){},setConversionConsent(){},trackContact(){return false;}});
const key='wset-analytics-consent-v1';
const locale=(document.documentElement.lang||'en').toLowerCase().split('-')[0];
const labels={no:['Statistikk','Tillat begrenset besøksstatistikk? Valget påvirker ikke tilgangen til nettstedet.','Tillat','Avslå'],en:['Analytics','Allow limited visitor statistics? Your choice does not affect access to the website.','Allow','Decline'],es:['Estadísticas','¿Permitir estadísticas de visitas? Tu elección no afecta al acceso al sitio.','Permitir','Rechazar'],sv:['Statistik','Tillåt besöksstatistik? Ditt val påverkar inte åtkomsten.','Tillåt','Avstå'],de:['Statistik','Besuchsstatistik erlauben? Der Zugang bleibt unverändert.','Erlauben','Ablehnen'],fr:['Statistiques','Autoriser les statistiques de visites ? Votre accès reste inchangé.','Autoriser','Refuser'],da:['Statistik','Tillad besøgsstatistik? Dit valg påvirker ikke adgangen.','Tillad','Afvis'],nl:['Statistieken','Bezoekersstatistieken toestaan? Je toegang blijft ongewijzigd.','Toestaan','Weigeren']};
const ui={
 no:['Informasjonskapsler','Vi bruker nødvendig nettleserlagring for å huske valget ditt. Valgfri statistikk er deaktivert til du godtar den.','Godta alle','Avvis valgfrie','Tilpass','Lagre valg','Nødvendige (alltid aktive)','Valgfri statistikk','Innstillinger for informasjonskapsler','Lukk'],
 en:['Cookies','We use necessary browser storage to remember your choice. Optional analytics is disabled until you accept it.','Accept all','Reject optional','Customise','Save choices','Necessary (always active)','Optional analytics','Cookie settings','Close'],
 es:['Cookies','Usamos almacenamiento necesario para recordar tu elección. Las estadísticas opcionales están desactivadas hasta que las aceptes.','Aceptar todas','Rechazar opcionales','Personalizar','Guardar preferencias','Necesarias (siempre activas)','Estadísticas opcionales','Configuración de cookies','Cerrar'],
 sv:['Cookies','Vi använder nödvändig webbläsarlagring för att komma ihåg ditt val. Valfri statistik är avstängd tills du godkänner den.','Godkänn alla','Avvisa valfria','Anpassa','Spara val','Nödvändiga (alltid aktiva)','Valfri statistik','Cookieinställningar','Stäng'],
 de:['Cookies','Wir verwenden notwendigen Browserspeicher für Ihre Auswahl. Optionale Statistik bleibt bis zur Zustimmung deaktiviert.','Alle akzeptieren','Optionale ablehnen','Anpassen','Auswahl speichern','Notwendig (immer aktiv)','Optionale Statistik','Cookie-Einstellungen','Schließen'],
 fr:['Cookies','Nous utilisons un stockage nécessaire pour mémoriser votre choix. Les statistiques facultatives restent désactivées sans votre accord.','Tout accepter','Refuser les facultatifs','Personnaliser','Enregistrer les choix','Nécessaires (toujours actifs)','Statistiques facultatives','Paramètres des cookies','Fermer'],
 da:['Cookies','Vi bruger nødvendig browserlagring til at huske dit valg. Valgfri statistik er slået fra, indtil du accepterer den.','Acceptér alle','Afvis valgfrie','Tilpas','Gem valg','Nødvendige (altid aktive)','Valgfri statistik','Cookieindstillinger','Luk'],
 nl:['Cookies','We gebruiken noodzakelijke browseropslag om je keuze te onthouden. Optionele statistieken zijn uitgeschakeld totdat je ze accepteert.','Alles accepteren','Optionele weigeren','Aanpassen','Keuze opslaan','Noodzakelijk (altijd actief)','Optionele statistieken','Cookie-instellingen','Sluiten']};
const lang=locale==='nb'||locale==='nn'?'no':locale;
const t=labels[lang]||labels.en,u=ui[lang]||ui.en;
const maxAge=180*86400000;
function readChoice(){try{const saved=JSON.parse(localStorage.getItem(key)||'null');if(saved&&['yes','no'].includes(saved.choice)&&Number.isFinite(saved.at)&&Date.now()-saved.at>=0&&Date.now()-saved.at<maxAge)return saved;}catch{}return null;}
let saved=readChoice(),choice=saved?.choice??null,choiceAt=saved?.at??0;
const start=()=>{
 if(document.getElementById('wset-cookie-consent'))return;
 const panel=document.createElement('section');panel.id='wset-cookie-consent';panel.setAttribute('aria-label',u[0]);
 panel.style.cssText='box-sizing:border-box;position:fixed;bottom:12px;left:12px;right:12px;margin:0 auto;z-index:2147483000;width:auto;max-width:660px;max-height:calc(100vh - 24px);overflow:auto;padding:18px;background:#fff;color:#172b3a;border:1px solid #bac7cf;border-radius:12px;box-shadow:0 4px 24px #0003;font:14px/1.5 system-ui,sans-serif;text-align:left';
 const heading=document.createElement('h2');heading.textContent=u[0];heading.tabIndex=-1;heading.style.cssText='margin:0 0 8px;font:600 18px/1.3 system-ui,sans-serif;color:inherit';
 const description=document.createElement('p');description.textContent=u[1]+' '+t[1];description.style.cssText='margin:0 0 12px;color:inherit';
 const controls=document.createElement('div');controls.style.cssText='display:flex;flex-wrap:wrap;gap:8px';
 const details=document.createElement('div');details.style.cssText='margin:12px 0';
 const necessary=document.createElement('p');necessary.textContent=u[6];necessary.style.cssText='margin:0 0 8px';
 const label=document.createElement('label');label.style.cssText='display:flex;align-items:center;gap:8px;color:inherit';
 const optional=document.createElement('input');optional.type='checkbox';optional.style.cssText='appearance:auto;width:18px;height:18px;margin:0';label.append(optional,document.createTextNode(u[7]));details.append(necessary,label);
 const settings=document.createElement('button');settings.type='button';settings.id='wset-cookie-settings';settings.textContent=u[8];settings.setAttribute('aria-controls',panel.id);settings.setAttribute('aria-expanded','false');settings.style.cssText='display:inline-block;padding:4px 0;border:0;border-radius:0;background:transparent;color:inherit;font:inherit;cursor:pointer;text-decoration:underline;text-transform:none;letter-spacing:normal;min-height:0';
 const footer=document.querySelector('footer');const footerRow=document.createElement('div');footerRow.style.cssText='padding:6px 12px;text-align:center;font:inherit';footerRow.append(settings);(footer||document.body).append(footerRow);
 function button(text,handler){const b=document.createElement('button');b.type='button';b.textContent=text;b.style.cssText='flex:1 1 132px;min-width:0;white-space:normal;margin:0;padding:10px 12px;border:1px solid #596d79;border-radius:6px;background:#fff;color:#172b3a;font:600 14px/1.3 system-ui,sans-serif;cursor:pointer;text-transform:none;letter-spacing:normal';b.addEventListener('click',handler);return b;}
 const show=(custom=false,focus=false)=>{optional.checked=choice==='yes';details.hidden=!custom;details.style.display=custom?'':'none';save.hidden=!custom;save.style.display=custom?'':'none';close.hidden=choice===null;close.style.display=choice===null?'none':'';panel.hidden=false;panel.style.display='';settings.setAttribute('aria-expanded','true');if(focus)heading.focus();};
 const hide=()=>{panel.hidden=true;panel.style.display='none';settings.setAttribute('aria-expanded','false');};
 const decide=value=>{choice=value;choiceAt=Date.now();try{localStorage.setItem(key,JSON.stringify({choice:value,at:choiceAt}))}catch{}const restoreFocus=panel.contains(document.activeElement);analytics.setConsent(value==='yes');hide();if(restoreFocus)settings.focus({preventScroll:true});};
 const save=button(u[5],()=>decide(optional.checked?'yes':'no'));
 const close=button(u[9],()=>{hide();settings.focus({preventScroll:true});});
 controls.append(button(u[3],()=>decide('no')),button(u[2],()=>decide('yes')),button(u[4],()=>show(true)),save,close);
 settings.addEventListener('click',()=>show(true,true));
 panel.addEventListener('keydown',event=>{if(event.key==='Escape'&&choice!==null){hide();settings.focus({preventScroll:true});}});
 panel.append(heading,description,details,controls);document.body.append(panel);
 const sync=()=>{const next=readChoice(),value=next?.choice??null;if(value===choice){choiceAt=next?.at??0;return;}choice=value;choiceAt=next?.at??0;analytics.setConsent(value==='yes');if(value===null)show();else hide();};
 window.addEventListener?.('storage',event=>{if(event.key===key||event.key===null)sync();});
 document.addEventListener('visibilitychange',()=>{if(choice!==null&&(Date.now()-choiceAt>=maxAge||Date.now()<choiceAt)){choice=null;choiceAt=0;analytics.setConsent(false);show();}});
 if(choice===null)show();else hide();if(choice==='yes')analytics.setConsent(true);
};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();`;

// A fresh choice is required when upgrading from traffic-only consent.
export const estateConsentScript=consentScript
 .replace('wset-analytics-consent-v1','wset-analytics-consent-v2')
 .replace('Tillat begrenset besøksstatistikk?','Tillat besøksstatistikk og statistikk om bruk av nettsiden, inkludert boligsøk der det finnes?')
 .replace('Allow limited visitor statistics?','Allow visitor and website usage statistics, including property searches where available?')
 .replace('¿Permitir estadísticas de visitas?','¿Permitir estadísticas de visitas y uso del sitio, incluidas las búsquedas de inmuebles si están disponibles?')
 .replace('Tillåt besöksstatistik?','Tillåt besöksstatistik och statistik om webbplatsens användning, inklusive bostadssökningar där sådana finns?')
 .replace('Besuchsstatistik erlauben?','Besuchs- und Nutzungsstatistik einschließlich Immobiliensuchen erlauben, sofern verfügbar?')
 .replace('Autoriser les statistiques de visites ?','Autoriser les statistiques de visites et d’utilisation du site, y compris les recherches immobilières si disponibles ?')
 .replace('Tillad besøgsstatistik?','Tillad besøgs- og brugsstatistik, herunder boligsøgninger, hvis de findes?')
 .replace('Bezoekersstatistieken toestaan?','Bezoekers- en gebruiksstatistieken toestaan, inclusief woningzoekopdrachten indien beschikbaar?')
 .replaceAll("analytics.setConsent(value==='yes')","applyConsent(value==='yes')")
 .replaceAll('analytics.setConsent(false)','applyConsent(false)')
 .replaceAll('analytics.setConsent(true)','applyConsent(true)')
 .replace('const start=()=>', String.raw`let estateAllowed=false;const estatePending=new Set();
const applyConsent=value=>{estateAllowed=value===true;if(!estateAllowed){for(const request of estatePending)request.abort();estatePending.clear();}analytics.setConsent(estateAllowed);};
window.WsetAnalyticsEstate=Object.freeze({search(context){
 if(!hasCollector||!estateAllowed||document.visibilityState==='hidden'||!globalThis.crypto?.randomUUID||document.querySelector('meta[name="wset-analytics-page"]')?.content!=='estate-catalogue'||typeof context!=='string'||context.length>1800||!/^[A-Za-z0-9_-]+\.[a-f0-9]{64}$/.test(context))return;
 const request=new AbortController();estatePending.add(request);
 fetch(new URL('/api/analytics/collect.php',location.origin),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:crypto.randomUUID(),type:'real_estate',page:'estate-catalogue',context}),credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-store',keepalive:true,signal:request.signal}).catch(()=>{}).finally(()=>estatePending.delete(request));
}});
const start=()=>`);

// New scope requires a new decision. A server session + existing assistant CSRF
// confirms the decision; the marker is an additional immediate withdrawal gate.
export const aiConsentScript=estateConsentScript
 .replace('wset-analytics-consent-v2','wset-analytics-consent-v3')
 .replace('inkludert boligsøk der det finnes?','inkludert boligsøk og kategorier av AI-bruk der det finnes?')
 .replace('including property searches where available?','including property searches and AI usage categories where available?')
 .replace('incluidas las búsquedas de inmuebles si están disponibles?','incluidas búsquedas de inmuebles y categorías de uso de IA si están disponibles?')
 .replace('inklusive bostadssökningar där sådana finns?','inklusive bostadssökningar och kategorier av AI-användning där sådana finns?')
 .replace('einschließlich Immobiliensuchen erlauben, sofern verfügbar?','einschließlich Immobiliensuchen und KI-Nutzungskategorien erlauben, sofern verfügbar?')
 .replace('y compris les recherches immobilières si disponibles ?','y compris les recherches immobilières et les catégories d’utilisation de l’IA si disponibles ?')
 .replace('herunder boligsøgninger, hvis de findes?','herunder boligsøgninger og kategorier af AI-brug, hvis de findes?')
 .replace('inclusief woningzoekopdrachten indien beschikbaar?','inclusief woningzoekopdrachten en categorieën van AI-gebruik indien beschikbaar?')
 .replace('let estateAllowed=false;',String.raw`let aiSequence=0,aiCsrf=null;
const aiEnabled=()=>location.protocol==='https:'&&!!document.querySelector('meta[name="wset-analytics-ai"],meta[name="wset-cookie-settings-ai"]');
const aiDecision=async allow=>{
 if(!aiEnabled()||(!hasCollector&&allow))return;const seq=++aiSequence;
 try{document.cookie='__Host-wset-wa-ai='+ (allow?'yes; Max-Age=86400':'; Max-Age=0')+'; Path=/; Secure; SameSite=Strict';}catch{return;}
 try{
  if(allow&&!aiCsrf){const session=await fetch('/api/assistant/session.php',{credentials:'same-origin',redirect:'error',cache:'no-store'});if(!session.ok)return;const payload=await session.json();if(typeof payload.csrf!=='string')return;aiCsrf=payload.csrf;}
  if(seq!==aiSequence||!aiCsrf)return;
  await fetch('/api/analytics/assistant-consent.php',{method:'POST',credentials:'same-origin',redirect:'error',cache:'no-store',headers:{'Content-Type':'application/json','X-WSET-Analytics-Consent':'1'},body:JSON.stringify({csrf:aiCsrf,allow})});
 }catch{}
};
let estateAllowed=false;`)
 .replace('analytics.setConsent(estateAllowed);','analytics.setConsent(estateAllowed);void aiDecision(estateAllowed);')
 .replace("if(choice==='yes')applyConsent(true);","applyConsent(choice==='yes');");

// New scope requires fresh consent; marker is checked immediately on server, signed proof is HttpOnly.
export const conversionConsentScript=aiConsentScript
 .replace('wset-analytics-consent-v3','wset-analytics-consent-v4')
 .replace('inkludert boligsøk og kategorier av AI-bruk der det finnes?','inkludert boligsøk, AI-bruk, kontaktforsøk, skjemainnsendinger og favoritter der det finnes?')
 .replace('including property searches and AI usage categories where available?','including property searches, AI usage, contact actions, form submissions and favourites where available?')
 .replace('incluidas búsquedas de inmuebles y categorías de uso de IA si están disponibles?','incluidas búsquedas, uso de IA, acciones de contacto, formularios y favoritos?')
 .replace('inklusive bostadssökningar och kategorier av AI-användning där sådana finns?','inklusive bostadssökningar, AI-användning, kontaktåtgärder, formulär och favoriter?')
 .replace('einschließlich Immobiliensuchen und KI-Nutzungskategorien erlauben, sofern verfügbar?','einschließlich Immobiliensuchen, KI-Nutzung, Kontaktaktionen, Formularen und Favoriten erlauben?')
 .replace('y compris les recherches immobilières et les catégories d’utilisation de l’IA si disponibles ?','y compris les recherches, l’IA, les contacts, les formulaires et les favoris ?')
 .replace('herunder boligsøgninger og kategorier af AI-brug, hvis de findes?','herunder boligsøgninger, AI-brug, kontakthandlinger, formularer og favoritter?')
 .replace('inclusief woningzoekopdrachten en categorieën van AI-gebruik indien beschikbaar?','inclusief woningzoekopdrachten, AI-gebruik, contactacties, formulieren en favorieten?')
 .replace('let estateAllowed=false;',String.raw`let conversionQueue=Promise.resolve(),conversionSequence=0;
const conversionActive=()=>location.protocol==='https:'&&!!document.querySelector('meta[name="wset-analytics-conversion"],meta[name="wset-cookie-settings-conversion"]');
const conversionDecision=allow=>{
 if(!conversionActive()||(!hasCollector&&allow))return;
 analytics.setConversionConsent(allow);
 const seq=++conversionSequence;
 try{document.cookie='__Host-wset-wa-conversion='+(allow?'yes; Max-Age=86400':'; Max-Age=0')+'; Path=/; Secure; SameSite=Strict';}catch{return;}
 if(!allow&&choice===null)return;
 conversionQueue=conversionQueue.catch(()=>{}).then(async()=>{if(seq!==conversionSequence)return;try{await fetch('/api/analytics/conversion-consent.php',{method:'POST',credentials:'same-origin',redirect:'error',cache:'no-store',headers:{'Content-Type':'application/json','X-WSET-Analytics-Consent':'1'},body:JSON.stringify({allow})});}catch{}});
};
if(conversionActive()){
 const entered=new WeakSet();
 document.addEventListener('focusin',event=>{const form=event.target.closest?.('#contact-form');if(form&&!entered.has(form)&&analytics.trackContact('contact_form_open','form'))entered.add(form);});
 document.addEventListener('click',event=>{const link=event.target.closest?.('a[href]');if(!link)return;try{const url=new URL(link.href,location.href);const channel=url.protocol==='tel:'?'phone':url.protocol==='mailto:'?'email':url.protocol==='https:'&&['wa.me','api.whatsapp.com','web.whatsapp.com'].includes(url.hostname)?'whatsapp':null;if(channel)analytics.trackContact('contact_click',channel);}catch{}},true);
}
let estateAllowed=false;`)
 .replace('void aiDecision(estateAllowed);','void aiDecision(estateAllowed);conversionDecision(estateAllowed);');

// Furniture introduces package-level analytics, a materially new scope.
// Do not silently reuse a previous traffic/AI/conversion consent decision.
export const furnitureConsentScript=conversionConsentScript
 .replace('wset-analytics-consent-v4','wset-analytics-consent-v5')
 .replace('kontaktforsøk, skjemainnsendinger og favoritter','kontaktforsøk, skjemainnsendinger, favoritter og møbelpakker')
 .replace('contact actions, form submissions and favourites','contact actions, form submissions, favourites and furniture packages')
 .replace('acciones de contacto, formularios y favoritos','acciones de contacto, formularios, favoritos y paquetes de muebles')
 .replace('kontaktåtgärder, formulär och favoriter','kontaktåtgärder, formulär, favoriter och möbelpaket')
 .replace('Kontaktaktionen, Formularen und Favoriten','Kontaktaktionen, Formularen, Favoriten und Möbelpaketen')
 .replace('contacts, les formulaires et les favoris','contacts, les formulaires, les favoris et les ensembles de meubles')
 .replace('kontakthandlinger, formularer og favoritter','kontakthandlinger, formularer, favoritter og møbelpakker')
 .replace('contactacties, formulieren en favorieten','contactacties, formulieren, favorieten en meubelpakketten');
