/* WSET Smart Assistant UI – localized welcome, quick questions and clear-history.
   Browser-only presentation. Live traffic and server reset live in smart-assistant-live.js. */
(()=>{'use strict';
 const cfgEl=document.getElementById('wset-smart-assistant-config');if(!cfgEl)return;
 let cfg;try{cfg=JSON.parse(cfgEl.textContent)}catch{return;}
 if(!cfg.preview&&!cfg.live)return;
 const messages=(()=>{try{return JSON.parse(document.getElementById('cbpm-ui-messages')?.textContent||'{}')}catch{return {};}})();
 const tr=name=>messages['ui.smart-assistant.'+name]||name;
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const locale=(document.documentElement.lang||cfg.locale||'en').split('-')[0].toLowerCase().replace(/^nb$/,'no');
 // card reference heading, comparison heading, action label/verb, join, selection label, expired session, criteria headings, unknown value
 const copies={
  no:['Boligkort','Sammenligning','Sammenlign','og','Velg boliger for sammenligning','Samtalen er utløpt. Tøm samtalen og start et nytt søk før du bruker bolignumre.','Aktive krav','Ønsker','Ikke oppgitt'],
  en:['Property cards','Comparison','Compare','and','Select properties to compare','The conversation expired. Clear the conversation and start a new search before using property numbers.','Active requirements','Preferences','Not specified'],
  es:['Fichas de inmuebles','Comparación','Compara','y','Elige inmuebles para comparar','La conversación ha caducado. Borra la conversación e inicia una nueva búsqueda antes de usar números.','Requisitos activos','Preferencias','No indicado'],
  de:['Immobilienkarten','Vergleich','Vergleiche','und','Immobilien zum Vergleich auswählen','Die Unterhaltung ist abgelaufen. Löschen Sie den Chat und starten Sie eine neue Suche.','Aktive Anforderungen','Wünsche','Nicht angegeben'],
  da:['Boligkort','Sammenligning','Sammenlign','og','Vælg boliger til sammenligning','Samtalen er udløbet. Ryd samtalen, og start en ny søgning.','Aktive krav','Ønsker','Ikke oplyst'],
  fi:['Asuntokortit','Vertailu','Vertaa','ja','Valitse vertailtavat asunnot','Keskustelu vanheni. Tyhjennä keskustelu ja tee uusi haku.','Aktiiviset vaatimukset','Toiveet','Ei ilmoitettu'],
  fr:['Fiches des biens','Comparaison','Comparez','et','Sélectionner les biens à comparer','La conversation a expiré. Effacez la conversation et relancez une recherche.','Critères actifs','Préférences','Non renseigné'],
  nl:['Woningkaarten','Vergelijking','Vergelijk','en','Selecteer woningen om te vergelijken','Het gesprek is verlopen. Wis het gesprek en zoek opnieuw.','Actieve eisen','Voorkeuren','Niet vermeld'],
  pl:['Karty nieruchomości','Porównanie','Porównaj','i','Wybierz nieruchomości do porównania','Rozmowa wygasła. Wyczyść rozmowę i wyszukaj ponownie.','Aktywne wymagania','Preferencje','Nie podano'],
  sv:['Bostadskort','Jämförelse','Jämför','och','Välj bostäder att jämföra','Samtalet har gått ut. Rensa samtalet och gör en ny sökning.','Aktiva krav','Önskemål','Inte angivet'],
  ru:['Карточки объектов','Сравнение','Сравни','и','Выберите объекты для сравнения','Срок сеанса истёк. Очистите чат и начните новый поиск.','Активные требования','Пожелания','Не указано']
 };
 const copyFor=lang=>Object.hasOwn(copies,lang)?copies[lang]:copies[locale]||copies.en;
 const copy=copyFor(locale);
 const pathSafe=(url,pattern)=>typeof url==='string'&&url.length<=300&&pattern.test(url)&&!/%(?:25|2f|5c|00)/i.test(url)&&(()=>{try{return !decodeURIComponent(url).includes('..');}catch{return false;}})();
 const pagePath=url=>pathSafe(url,/^\/[a-z]{2,3}(?:-[a-zA-Z0-9]+)?\/[a-zA-Z0-9_./?=&%-]*$/);
 const imagePath=url=>pathSafe(url,/^\/(?:assets|uploads)\/[a-zA-Z0-9_./%-]+$/);
 // Optional v1 identity contract, emitted by WSET in the existing public config.
 // No additional script, external service, or authority over search and actions.
 const identityProfiles=Object.freeze({
  standard:{name:'',symbol:'✦',tone:'neutral',accent:''},
  alba:{name:'Alba',symbol:'A',tone:'warm',accent:'#e9b775'},
  luna:{name:'Luna',symbol:'L',tone:'casual',accent:'#c5c6e7'},
  clara:{name:'Clara',symbol:'C',tone:'professional',accent:'#a9d7cf'},
  custom:{name:'',symbol:'✦',tone:'neutral',accent:''}
 });
 const identityGreetings={
  no:['Hei! Jeg er {name}. Hyggelig å møte deg! Hvordan kan jeg hjelpe?','Hei, jeg er {name}! Hva ser du etter i dag?','Hei, jeg er {name}, din digitale assistent. Hva kan jeg hjelpe deg med?'],
  en:['Hi! I’m {name}. Lovely to meet you! How can I help?','Hi, I’m {name}! What are you looking for today?','Hello, I’m {name}, your digital assistant. How may I help?'],
  es:['¡Hola! Soy {name}. ¡Encantado de saludarte! ¿En qué puedo ayudarte?','¡Hola, soy {name}! ¿Qué buscas hoy?','Hola, soy {name}, tu asistente digital. ¿En qué puedo ayudarte?'],
  de:['Hallo! Ich bin {name}. Schön, dass Sie da sind! Wie kann ich helfen?','Hallo, ich bin {name}! Was suchen Sie heute?','Guten Tag, ich bin {name}, Ihre digitale Assistenz. Wie kann ich helfen?'],
  da:['Hej! Jeg er {name}. Hyggeligt at møde dig! Hvordan kan jeg hjælpe?','Hej, jeg er {name}! Hvad leder du efter i dag?','Hej, jeg er {name}, din digitale assistent. Hvad kan jeg hjælpe med?'],
  fi:['Hei! Olen {name}. Hauska tavata! Miten voin auttaa?','Hei, olen {name}! Mitä etsit tänään?','Hei, olen {name}, digitaalinen avustajasi. Miten voin auttaa?'],
  fr:['Bonjour ! Je suis {name}. Ravi de vous rencontrer ! Comment puis-je vous aider ?','Bonjour, je suis {name} ! Que recherchez-vous aujourd’hui ?','Bonjour, je suis {name}, votre assistant numérique. Comment puis-je vous aider ?'],
  nl:['Hallo! Ik ben {name}. Leuk je te ontmoeten! Hoe kan ik helpen?','Hoi, ik ben {name}! Wat zoek je vandaag?','Hallo, ik ben {name}, uw digitale assistent. Waarmee kan ik u helpen?'],
  pl:['Cześć! Jestem {name}. Miło Cię poznać! Jak mogę pomóc?','Cześć, jestem {name}! Czego dziś szukasz?','Dzień dobry, jestem {name}, Twoim cyfrowym asystentem. W czym mogę pomóc?'],
  sv:['Hej! Jag heter {name}. Trevligt att träffas! Hur kan jag hjälpa dig?','Hej, jag heter {name}! Vad letar du efter idag?','Hej, jag heter {name}, din digitala assistent. Hur kan jag hjälpa dig?'],
  ru:['Привет! Я {name}. Приятно познакомиться! Чем могу помочь?','Привет, я {name}! Что вы ищете сегодня?','Здравствуйте, я {name}, ваш цифровой помощник. Чем могу помочь?']
 };
 const identityString=(v,max)=>typeof v==='string'&&v.trim()&&!/[<>\u0000-\u001f\u007f]/u.test(v)?v.trim().slice(0,max):'';
 const identityLocale=v=>typeof v==='string'?v.toLowerCase().split('-')[0].replace(/^nb$/,'no'):'';
 function identityLocalized(map,lang,fallback){
  if(!map||typeof map!=='object'||Array.isArray(map))return undefined;
  for(const key of [lang,lang==='no'?'nb':'',fallback,fallback==='no'?'nb':''])if(key&&Object.hasOwn(map,key))return map[key];
 }
 function resolveIdentity(config,lang){
  const legacy={enabled:false,name:String(config.name||tr('title')).slice(0,70),subtitle:'',welcome:typeof config.welcome==='string'?config.welcome:'',symbol:'✦',avatar:'',accent:'',tone:'neutral',profile:'standard',shortcuts:null,typing:true,minResponseMs:850};
  const raw=config.identity;if(!raw||raw.schema!=='wset-assistant-identity-v1'||!Object.hasOwn(identityProfiles,raw.profile))return legacy;
  const preset=identityProfiles[raw.profile],fallback=identityLocale(config.defaultLocale);
  const name=identityString(raw.name,70)||preset.name||legacy.name;
  const tone=['neutral','warm','casual','professional'].includes(raw.tone)?raw.tone:preset.tone;
  const localWelcome=identityString(identityLocalized(raw.welcome,lang,fallback),500);
  const templates=identityGreetings[lang]||identityGreetings.en;
  const welcome=localWelcome||templates[({warm:0,casual:1,professional:2,neutral:2})[tone]];
  const subtitle=identityString(identityLocalized(raw.subtitle,lang,fallback),100);
  const avatar=imagePath(raw.avatar)&&/\.(?:png|jpe?g|webp|avif)$/i.test(raw.avatar)?raw.avatar:'';
  const accent=typeof raw.accent==="string"&&/^#[0-9a-f]{6}$/i.test(raw.accent)?raw.accent:preset.accent;
  const value=identityLocalized(raw.shortcuts,lang,fallback);
  const shortcuts=Array.isArray(value)?value.slice(0,4).map(x=>({label:identityString(x?.label,80),message:identityString(x?.message,200)})).filter(x=>x.label&&x.message):null;
  const typing=raw.typing!==false;
  const minResponseMs=typing?(Number.isInteger(raw.minResponseMs)?Math.min(1500,Math.max(0,raw.minResponseMs)):850):0;
  return {enabled:true,profile:raw.profile,name,subtitle,welcome,symbol:raw.profile==='custom'?(Array.from(name)[0]||'✦').toUpperCase():preset.symbol,avatar,accent,tone,shortcuts,typing,minResponseMs};
 }
 const identity=resolveIdentity(cfg,locale),name=identity.name;
 function identityGreeting(lang){
  const templates=identityGreetings[lang]||identityGreetings.en;
  return templates[({warm:0,casual:1,professional:2,neutral:2})[identity.tone]].replaceAll('{name}',name);
 }
 function paintIdentityAvatar(element){
  if(!identity.enabled)return;
  element.textContent=identity.symbol;
  if(identity.accent){
   element.style.setProperty('--wset-identity-accent',identity.accent);
   const rgb=identity.accent.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4);
   const luminance=0.2126*rgb[0]+0.7152*rgb[1]+0.0722*rgb[2];element.style.setProperty('--wset-identity-ink',luminance>0.179?'#000':'#fff');
  }
  element.classList.add('wset-assistant-profile-avatar');
  if(identity.avatar){const image=document.createElement('img');image.alt='';image.referrerPolicy='no-referrer';image.decoding='async';image.addEventListener('error',()=>image.remove(),{once:true});image.src=identity.avatar;element.append(image);}
 }
 const positive=(value,zero=false)=>typeof value==='number'&&Number.isFinite(value)&&(zero?value>=0:value>0);
 const money=amount=>{try{return new Intl.NumberFormat(document.documentElement.lang||cfg.locale,{style:'currency',currency:'EUR',maximumFractionDigits:0}).format(amount);}catch{return `${amount} €`;}};
 const normalizeProperties=items=>Array.isArray(items)?items.slice(0,10).filter(x=>x&&typeof x.title==='string'&&pagePath(x.url)).map(x=>({title:x.title.slice(0,120),areaName:typeof x.areaName==='string'?x.areaName.slice(0,120):'',price:positive(x.price)?x.price:null,beds:positive(x.beds,true)?x.beds:null,baths:positive(x.baths,true)?x.baths:null,sqm:positive(x.sqm)?x.sqm:null,features:Array.isArray(x.features)?x.features.filter(v=>typeof v==='string').slice(0,5).map(v=>v.slice(0,40)):[],image:imagePath(x.image)?x.image:'',url:x.url})):[];
 const normalizeSources=items=>Array.isArray(items)?items.slice(0,8).filter(x=>x&&pagePath(x.url)).map(x=>({title:typeof x.title==='string'?x.title.slice(0,140):'',url:x.url})).filter((x,i,a)=>a.findIndex(y=>y.url===x.url)===i):[];

 // Closed action registry. Validate independently of the server and bind to the visible card.
 const actionCopy=({no:['Vil du åpne boligsiden?','Ja, vis boligen','Ikke nå'],en:['Would you like to open the property page?','Yes, show the property','Not now'],es:['¿Quieres abrir la página del inmueble?','Sí, mostrar inmueble','Ahora no'],de:['Möchten Sie die Immobilienseite öffnen?','Ja, Immobilie anzeigen','Jetzt nicht'],da:['Vil du åbne boligens side?','Ja, vis boligen','Ikke nu'],fi:['Haluatko avata asunnon sivun?','Kyllä, näytä asunto','Ei nyt'],fr:['Voulez-vous ouvrir la page du bien ?','Oui, afficher le bien','Pas maintenant'],nl:['Wil je de woningpagina openen?','Ja, toon de woning','Niet nu'],pl:['Czy chcesz otworzyć stronę nieruchomości?','Tak, pokaż nieruchomość','Nie teraz'],sv:['Vill du öppna bostadens sida?','Ja, visa bostaden','Inte nu'],ru:['Хотите открыть страницу объекта?','Да, показать объект','Не сейчас']})[locale]||['Would you like to open the property page?','Yes, show the property','Not now'];
 const actionRegistry=Object.freeze({open_property:(candidate,cards)=>{
  if(cards.length!==1||typeof candidate.property_id!=='string'||typeof candidate.url!=='string')return null;
  const m=/^\/(no|en|es|de|da|fi|fr|nl|pl|sv|ru)\/eiendommer\/bolig\.php\?id=([1-9][0-9]{0,15})$/.exec(candidate.url);
  if(!m||m[2]!==candidate.property_id||candidate.url!==cards[0].url||!pagePath(candidate.url))return null;
  return Object.freeze({type:'open_property',property_id:m[2],url:candidate.url});
 }});
 function normalizeActions(items,cards){
  if(!Array.isArray(items)||items.length!==1||!items[0]||typeof items[0]!=='object')return [];
  const a=items[0];if(typeof a.type!=='string'||!Object.prototype.hasOwnProperty.call(actionRegistry,a.type))return [];
  const validated=actionRegistry[a.type](a,cards);return validated?[validated]:[];
 }
 function createActionOffer(action,canExecute,onConfirm,onCancel,preview=false){
  const box=document.createElement('div');box.className='wset-assistant-action-offer';
  const prompt=document.createElement('p');prompt.textContent=preview?viewerCopy[0]+'?':actionCopy[0];box.append(prompt);
  const yes=document.createElement('a');yes.className='wset-assistant-action-confirm';yes.href=action.url;yes.textContent=actionCopy[1];
  // A native link is the only execution path. Never navigate merely on a server response.
  yes.addEventListener('click',event=>{if(!canExecute()){event.preventDefault();return;}if(preview)event.preventDefault();onConfirm();});
  const no=document.createElement('button');no.type='button';no.textContent=actionCopy[2];no.addEventListener('click',onCancel);
  box.append(yes,no);return box;
 }
 // Viewer data is separately negotiated and never stored as executable actions in sessionStorage.
 const viewerCopy=({
 no:['Forhåndsvis bolig','Bolig','AI-vurdering','Forrige bolig','Neste bolig','Forrige bilde','Neste bilde','Ingen godkjente bilder','Referanse','Bygget areal','Bruksareal','Terrasse','Oppgitt strandavstand','Privat basseng','Felles basseng','Nybygg','Bruktbolig','Åpne komplett boligside','Lukk','Areal'],
 en:['Preview property','Property','AI assessment','Previous property','Next property','Previous image','Next image','No approved images','Reference','Built area','Usable area','Terrace','Reported beach distance','Private pool','Shared pool','New build','Resale','Open full property page','Close','Area'],
 es:['Vista previa','Inmueble','Evaluación IA','Inmueble anterior','Siguiente inmueble','Imagen anterior','Siguiente imagen','Sin imágenes aprobadas','Referencia','Superficie construida','Superficie útil','Terraza','Distancia indicada a la playa','Piscina privada','Piscina comunitaria','Obra nueva','Segunda mano','Abrir ficha completa','Cerrar','Superficie'],
 de:['Immobilienvorschau','Immobilie','KI-Bewertung','Vorherige Immobilie','Nächste Immobilie','Vorheriges Bild','Nächstes Bild','Keine freigegebenen Bilder','Referenz','Bebaute Fläche','Nutzfläche','Terrasse','Angegebene Strandentfernung','Privater Pool','Gemeinschaftspool','Neubau','Bestandsimmobilie','Vollständige Immobilienseite öffnen','Schließen','Fläche'],
 da:['Forhåndsvis bolig','Bolig','AI-vurdering','Forrige bolig','Næste bolig','Forrige billede','Næste billede','Ingen godkendte billeder','Reference','Bygget areal','Brugsareal','Terrasse','Oplyst strandafstand','Privat pool','Fælles pool','Nybyggeri','Eksisterende bolig','Åbn hele boligsiden','Luk','Areal'],
 fi:['Asunnon esikatselu','Asunto','AI-arvio','Edellinen asunto','Seuraava asunto','Edellinen kuva','Seuraava kuva','Ei hyväksyttyjä kuvia','Viite','Rakennettu pinta-ala','Käyttöpinta-ala','Terassi','Ilmoitettu rantaetäisyys','Oma uima-allas','Yhteinen uima-allas','Uudiskohde','Käytetty asunto','Avaa koko kohdesivu','Sulje','Pinta-ala'],
 fr:['Aperçu du bien','Bien','Évaluation IA','Bien précédent','Bien suivant','Image précédente','Image suivante','Aucune image approuvée','Référence','Surface construite','Surface utile','Terrasse','Distance indiquée de la plage','Piscine privée','Piscine commune','Neuf','Revente','Ouvrir la fiche complète','Fermer','Surface'],
 nl:['Woningvoorbeeld','Woning','AI-beoordeling','Vorige woning','Volgende woning','Vorige foto','Volgende foto','Geen goedgekeurde foto’s','Referentie','Bebouwde oppervlakte','Gebruiksoppervlakte','Terras','Opgegeven strandafstand','Privézwembad','Gemeenschappelijk zwembad','Nieuwbouw','Bestaande woning','Volledige woningpagina openen','Sluiten','Oppervlakte'],
 pl:['Podgląd nieruchomości','Nieruchomość','Ocena AI','Poprzedni obiekt','Następny obiekt','Poprzednie zdjęcie','Następne zdjęcie','Brak zatwierdzonych zdjęć','Numer referencyjny','Powierzchnia zabudowana','Powierzchnia użytkowa','Taras','Podana odległość od plaży','Prywatny basen','Wspólny basen','Nowe budownictwo','Rynek wtórny','Otwórz pełną stronę','Zamknij','Powierzchnia'],
 sv:['Förhandsvisa bostad','Bostad','AI-bedömning','Föregående bostad','Nästa bostad','Föregående bild','Nästa bild','Inga godkända bilder','Referens','Byggd yta','Bruksyta','Terrass','Angivet strandavstånd','Privat pool','Gemensam pool','Nyproduktion','Begagnad bostad','Öppna hela bostadssidan','Stäng','Yta'],
 ru:['Просмотр объекта','Объект','Оценка ИИ','Предыдущий объект','Следующий объект','Предыдущее фото','Следующее фото','Нет одобренных фото','Номер объекта','Площадь застройки','Полезная площадь','Терраса','Указанное расстояние до пляжа','Частный бассейн','Общий бассейн','Новостройка','Вторичное жильё','Открыть полную страницу','Закрыть','Площадь']})[locale]||['Preview property','Property','AI assessment','Previous property','Next property','Previous image','Next image','No approved images','Reference','Built area','Usable area','Terrace','Reported beach distance','Private pool','Shared pool','New build','Resale','Open full property page','Close','Area'];
 const premiumCopy={
 no:['Åpne sammenligning','Vis bare forskjeller','Viktige forskjeller','Hopp til siste melding','Boliger','Vis alle','Vis færre','Tilbake til sammenligning'],
 en:['Open comparison','Show differences only','Key findings','Jump to latest message','Properties','Show all','Show fewer','Back to comparison'],
 es:['Abrir comparación','Mostrar solo diferencias','Resultados clave','Ir al último mensaje','Inmuebles','Ver todos','Ver menos','Volver a la comparación'],
 de:['Vergleich öffnen','Nur Unterschiede anzeigen','Wichtige Ergebnisse','Zur letzten Nachricht','Immobilien','Alle anzeigen','Weniger anzeigen','Zurück zum Vergleich'],
 da:['Åbn sammenligning','Vis kun forskelle','Vigtige forskelle','Gå til sidste besked','Boliger','Vis alle','Vis færre','Tilbage til sammenligning'],
 fi:['Avaa vertailu','Näytä vain erot','Keskeiset havainnot','Siirry uusimpaan viestiin','Asunnot','Näytä kaikki','Näytä vähemmän','Takaisin vertailuun'],
 fr:['Ouvrir la comparaison','Afficher uniquement les différences','Points clés','Aller au dernier message','Biens','Tout afficher','Afficher moins','Retour à la comparaison'],
 nl:['Vergelijking openen','Alleen verschillen tonen','Belangrijkste bevindingen','Naar laatste bericht','Woningen','Alles tonen','Minder tonen','Terug naar vergelijking'],
 pl:['Otwórz porównanie','Pokaż tylko różnice','Najważniejsze wyniki','Przejdź do ostatniej wiadomości','Nieruchomości','Pokaż wszystkie','Pokaż mniej','Wróć do porównania'],
 sv:['Öppna jämförelse','Visa bara skillnader','Viktiga skillnader','Gå till senaste meddelandet','Bostäder','Visa alla','Visa färre','Tillbaka till jämförelsen'],
 ru:['Открыть сравнение','Показать только различия','Основные выводы','К последнему сообщению','Объекты','Показать все','Показать меньше','Вернуться к сравнению']};
 const premiumFor=lang=>Object.hasOwn(premiumCopy,lang)?premiumCopy[lang]:premiumCopy.en;
 const propertyTypes={no:['Leilighet','Rekkehus','Villa','Penthouse','Bungalow','Enebolig','Tomannsbolig'],en:['Apartment','Townhouse','Villa','Penthouse','Bungalow','Detached house','Semi-detached house'],es:['Apartamento','Adosado','Villa','Ático','Bungalow','Casa independiente','Casa pareada'],de:['Wohnung','Reihenhaus','Villa','Penthouse','Bungalow','Einfamilienhaus','Doppelhaushälfte'],da:['Lejlighed','Rækkehus','Villa','Penthouse','Bungalow','Fritliggende hus','Dobbelthus'],fi:['Asunto','Rivitalo','Huvila','Kattohuoneisto','Bungalow','Omakotitalo','Paritalo'],fr:['Appartement','Maison de ville','Villa','Penthouse','Bungalow','Maison individuelle','Maison jumelée'],nl:['Appartement','Rijtjeshuis','Villa','Penthouse','Bungalow','Vrijstaand huis','Halfvrijstaand huis'],pl:['Apartament','Dom szeregowy','Willa','Penthouse','Bungalow','Dom wolnostojący','Bliźniak'],sv:['Lägenhet','Radhus','Villa','Takvåning','Bungalow','Fristående hus','Parhus'],ru:['Квартира','Таунхаус','Вилла','Пентхаус','Бунгало','Отдельный дом','Дуплекс']};
 function displayTitle(title,lang=locale){const match=/^(apartment|townhouse|villa|penthouse|bungalow|detached house|semi-detached house)(?= · |$)/i.exec(title);if(!match)return title;const keys=['apartment','townhouse','villa','penthouse','bungalow','detached house','semi-detached house'];return (propertyTypes[lang]||propertyTypes.en)[keys.indexOf(match[1].toLowerCase())]+title.slice(match[0].length);}
 function distanceLabel(m,lang=locale){if(m===null)return null;const n=m>=1000?m/1000:m;return new Intl.NumberFormat(lang==='no'?'nb':lang,{maximumFractionDigits:3}).format(n)+(m>=1000?' km':' m');}
 function scrollToResponse(feed,first){if(!first)return;feed.scrollTop+=first.getBoundingClientRect().top-feed.getBoundingClientRect().top-(feed.clientTop||0)-12;}
 function viewerMedia(url){
  if(typeof url!=='string'||url.length>2048||!/^[\x21-\x7e]+$/.test(url)||url.includes('\\'))return '';
  if(/^\/api\/property\/image\.php\?file=images%2F[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}%2F[a-zA-Z0-9][a-zA-Z0-9_.-]{0,119}\.(?:jpe?g|png|webp|avif)$/i.test(url)&&!url.includes('..'))return url;
  try{const p=new URL(url);if(p.protocol!=='https:'||p.username||p.password||p.hash||p.port||! /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9-]{2,63}$/i.test(p.hostname)||/\.(?:local|localhost|internal|test|example|invalid)$/i.test(p.hostname)||/^\d+(?:\.\d+)+$/.test(p.hostname))return '';return url;}catch{return '';}
 }
 function normalizeViews(raw,cards){
  if(!Array.isArray(raw))return [];
  const out=[];
  for(const x of raw.slice(0,10)){
   if(!x||typeof x.url!=='string'||typeof x.property_id!=='string')continue;
   const m=/^\/(no|en|es|de|da|fi|fr|nl|pl|sv|ru)\/eiendommer\/bolig\.php\?id=([1-9][0-9]{0,15})$/.exec(x.url),card=cards.find(c=>c.url===x.url);
   if(!m||m[2]!==x.property_id||!card||out.some(v=>v.url===x.url))continue;
   const images=Array.isArray(x.images)?[...new Set(x.images.slice(0,50).map(viewerMedia).filter(Boolean))]:[];
   if(!images.length&&card.image)images.push(card.image);
   out.push({...card,property_id:m[2],images,reference:typeof x.reference==='string'?x.reference.slice(0,100):'',area_basis:['built','usable'].includes(x.area_basis)?x.area_basis:null,terrace_m2:positive(x.terrace_m2)?x.terrace_m2:null,distance_beach_m:positive(x.distance_beach_m,true)?x.distance_beach_m:null,pool_type:['private','shared'].includes(x.pool_type)?x.pool_type:null,listing_category:['new','resale'].includes(x.listing_category)?x.listing_category:null,advice:typeof x.advice==='string'?x.advice.slice(0,6000):'',coordinates:mapCoordinates(x.coordinates)});
  }return out;
 }
 // Existing website's MapLibre bundle and OpenFreeMap style; lazy-loaded only on request.
 const mapCopy=({no:['Kart','Vis boligene på kart','Åpne nettstedets kart','Valgt bolig','Alle viste boliger','Kartet er utilgjengelig','Ingen oppgitte koordinater','Oppgitt plassering','Laster kart…'],en:['Map','Show properties on map','Open website map','Selected property','All displayed properties','Map unavailable','No listed coordinates','Reported location','Loading map…'],es:['Mapa','Ver inmuebles en el mapa','Abrir mapa del sitio','Inmueble seleccionado','Todos los inmuebles mostrados','Mapa no disponible','Sin coordenadas indicadas','Ubicación indicada','Cargando mapa…'],de:['Karte','Immobilien auf der Karte','Website-Karte öffnen','Ausgewählte Immobilie','Alle angezeigten Immobilien','Karte nicht verfügbar','Keine Koordinaten angegeben','Angegebener Standort','Karte wird geladen…'],da:['Kort','Vis boliger på kortet','Åbn webstedets kort','Valgt bolig','Alle viste boliger','Kortet er ikke tilgængeligt','Ingen angivne koordinater','Oplyst placering','Indlæser kort…'],fi:['Kartta','Näytä asunnot kartalla','Avaa sivuston kartta','Valittu asunto','Kaikki näytetyt asunnot','Kartta ei ole käytettävissä','Ei ilmoitettuja koordinaatteja','Ilmoitettu sijainti','Ladataan karttaa…'],fr:['Carte','Afficher les biens sur la carte','Ouvrir la carte du site','Bien sélectionné','Tous les biens affichés','Carte indisponible','Aucune coordonnée indiquée','Emplacement indiqué','Chargement de la carte…'],nl:['Kaart','Toon woningen op de kaart','Open websitekaart','Geselecteerde woning','Alle getoonde woningen','Kaart niet beschikbaar','Geen coördinaten opgegeven','Opgegeven locatie','Kaart laden…'],pl:['Mapa','Pokaż nieruchomości na mapie','Otwórz mapę witryny','Wybrana nieruchomość','Wszystkie wyświetlane nieruchomości','Mapa niedostępna','Brak podanych współrzędnych','Podana lokalizacja','Ładowanie mapy…'],sv:['Karta','Visa bostäder på kartan','Öppna webbplatsens karta','Vald bostad','Alla visade bostäder','Kartan är inte tillgänglig','Inga angivna koordinater','Angiven plats','Laddar karta…'],ru:['Карта','Показать объекты на карте','Открыть карту сайта','Выбранный объект','Все показанные объекты','Карта недоступна','Координаты не указаны','Указанное местоположение','Загрузка карты…']})[locale]||['Map','Show properties on map','Open website map','Selected property','All displayed properties','Map unavailable','No listed coordinates','Reported location','Loading map…'];
 function mapCoordinates(x){return Array.isArray(x)&&x.length===2&&x.every(v=>typeof v==='number'&&Number.isFinite(v))&&Math.abs(x[0])<=180&&Math.abs(x[1])<=85.051129&&(x[0]!==0||x[1]!==0)?[x[0],x[1]]:null;}
 function mapPath(item){const m=/^\/(no|en|es|de|da|fi|fr|nl|pl|sv|ru)\/eiendommer\/bolig\.php\?id=([1-9][0-9]{0,15})$/.exec(item?.url||'');return m&&m[2]===item.property_id&&mapCoordinates(item.coordinates)?`/${m[1]}/eiendommer/?view=map&focus=${m[2]}`:null;}
 function pageProperty(path,search){if(!/^\/(no|en|es|de|da|fi|fr|nl|pl|sv|ru)\/eiendommer\/bolig\.php$/.test(path))return null;const m=/^\?id=([1-9][0-9]{0,15})$/.exec(search);return m?m[1]:null;}
 function mapPageProperty(path,search){if(!/^\/(no|en|es|de|da|fi|fr|nl|pl|sv|ru)\/eiendommer\/(?:index\.php)?$/.test(path))return null;
  const popup=document.querySelector('[data-property-results] .cbpm-map-popup a');
  if(popup){try{const url=new URL(popup.href,location.href);if(url.origin===location.origin)return pageProperty(url.pathname,url.search);}catch{}return null;}
  const params=new URLSearchParams(search);const focus=params.get('focus');return params.get('view')==='map'&&params.getAll('focus').length===1&&/^[1-9][0-9]{0,15}$/.test(focus||'')?focus:null;
 }
 let mapLibraryPromise=null;
 function loadMapLibrary(){
  if(!mapLibraryPromise){mapLibraryPromise=new Promise((resolve,reject)=>{
   const existing=Array.from(document.querySelectorAll('link[rel="stylesheet"]')).some(x=>x.getAttribute('href')==='/assets/css/maplibre-gl.css');
   if(!existing){const css=document.createElement('link');css.rel='stylesheet';css.href='/assets/css/maplibre-gl.css';document.head.append(css);}
   if(window.maplibregl?.Map){resolve(window.maplibregl);return;}
   const script=document.createElement('script');script.src='/assets/js/maplibre-gl.js';script.async=true;
   const timer=setTimeout(()=>{script.remove();reject(Error('map timeout'));},12000);
   script.onload=()=>{clearTimeout(timer);window.maplibregl?.Map?resolve(window.maplibregl):reject(Error('map library missing'));};
   script.onerror=()=>{clearTimeout(timer);script.remove();reject(Error('map library missing'));};document.head.append(script);
  }).catch(e=>{mapLibraryPromise=null;throw e;});}return mapLibraryPromise;
 }
 // Journey links are limited to the actual published contact/services route advertised by PHP.
 const journeyCopy={no:['Neste steg','Endre søk','Kontakt oss','Les om tjenestene','Forespør om boligen'],en:['Next steps','Refine search','Contact us','Read about services','Enquire about property'],es:['Siguientes pasos','Ajustar búsqueda','Contactar','Ver servicios','Consultar por este inmueble'],de:['Nächste Schritte','Suche anpassen','Kontakt','Dienstleistungen ansehen','Immobilie anfragen'],da:['Næste skridt','Tilpas søgning','Kontakt os','Læs om ydelser','Spørg om boligen'],fi:['Seuraavat vaiheet','Tarkenna hakua','Ota yhteyttä','Tutustu palveluihin','Kysy asunnosta'],fr:['Étapes suivantes','Affiner la recherche','Nous contacter','Voir les services','Se renseigner sur le bien'],nl:['Volgende stappen','Zoekopdracht verfijnen','Contact opnemen','Bekijk diensten','Vraag over deze woning'],pl:['Następne kroki','Zmień wyszukiwanie','Kontakt','Zobacz usługi','Zapytaj o nieruchomość'],sv:['Nästa steg','Ändra sökning','Kontakta oss','Läs om tjänsterna','Fråga om bostaden'],ru:['Следующие шаги','Уточнить поиск','Связаться с нами','Посмотреть услуги','Запросить информацию об объекте']};
 function normalizeJourney(raw){
  const empty={locale,steps:[],contact:null,services:null};if(!raw||!Object.hasOwn(journeyCopy,raw.locale))return empty;
  const lang=raw.locale;const route=(kind)=>raw[kind]===`/${lang}/${kind}/`?raw[kind]:null;
  const steps=[];for(const x of Array.isArray(raw.steps)?raw.steps.slice(0,3):[]){if(x?.type==='refine'&&!steps.some(y=>y.type==='refine'))steps.push({type:'refine'});else if(x?.type==='ask'&&typeof x.message==='string'&&x.message.length<=140&&x.message.trim()&&!/[<>\x00-\x1f]/.test(x.message)&&!steps.some(y=>y.message===x.message))steps.push({type:'ask',message:x.message});}
  return {locale:lang,steps,contact:route('contact'),services:route('services')};
 }
 function enquiryPath(contact,item){
  const c=/^\/(no|en|es|de|da|fi|fr|nl|pl|sv|ru)\/contact\/$/.exec(contact||'');if(!c)return null;
  if(!item)return contact+'#contact-form';
  const m=/^\/(no|en|es|de|da|fi|fr|nl|pl|sv|ru)\/eiendommer\/bolig\.php\?id=([1-9][0-9]{0,15})$/.exec(item.url||'');if(!m||m[2]!==item.property_id||m[1]!==c[1])return null;
  const params=new URLSearchParams({properties:m[2]});if(typeof item.reference==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(item.reference))params.set('property',item.reference);
  return contact+'?'+params.toString()+'#contact-form';
 }

 // Presentation-only copy. Match complete, known server lines; never rewrite facts or arbitrary prose.
 const originalTone={"no":["Jeg fant %d boliger som passer:","Her er %d aktuelle boliger:","Her er en kortliste basert på registrerte boligdata.","Hei! Jeg kan hjelpe deg med boliger, tjenester og kontaktpersoner. Hva lurer du på?","Jeg fant ingen boliger med akkurat disse kriteriene. Prøv å endre område, pris eller fasiliteter.","Her er tjenestene som er registrert:"],"en":["I found %d matching properties:","Here are %d suitable listings:","Here is a shortlist based on recorded listing data.","Hello! I can help with properties, services and staff. What would you like to know?","I could not find properties matching all those criteria. Try adjusting the location, price or features.","Here are our listed services:"],"es":["He encontrado %d viviendas:","Aquí tienes %d opciones:","Esta selección se basa en los datos de los anuncios.","¡Hola! Puedo ayudarte con viviendas, servicios y personal. ¿Qué necesitas?","No he encontrado viviendas que cumplan todos los criterios. Prueba a cambiar la zona, el precio o las características.","Estos son los servicios registrados:"],"de":["Ich habe %d passende Immobilien gefunden:","Hier sind %d passende Angebote:","Diese Auswahl beruht auf den erfassten Angebotsdaten.","Hallo! Ich helfe Ihnen bei Immobilien, Dienstleistungen und Ansprechpartnern.","Keine Immobilien erfüllen alle Kriterien. Versuchen Sie andere Filter.","Unsere erfassten Dienstleistungen:"],"da":["Jeg fandt %d boliger:","Her er %d relevante boliger:","Her er en kortliste baseret på registrerede boligdata.","Hej! Jeg kan hjælpe med boliger, ydelser og kontaktpersoner.","Jeg fandt ingen boliger med alle kriterierne. Prøv at ændre søgningen.","Registrerede ydelser:"],"fi":["Löysin %d sopivaa asuntoa:","Tässä on %d vaihtoehtoa:","Tässä on ilmoitustietoihin perustuva valikoima.","Hei! Autan asuntoihin, palveluihin ja henkilöstöön liittyvissä kysymyksissä.","Hakuehdoilla ei löytynyt asuntoja. Kokeile muuttaa hakuehtoja.","Saatavilla olevat palvelut:"],"fr":["J’ai trouvé %d biens:","Voici %d options adaptées :","Voici une sélection fondée sur les données des annonces.","Bonjour ! Je peux vous aider avec les biens immobiliers, les services et les contacts.","Aucun bien ne correspond à tous les critères. Essayez de modifier votre recherche.","Services enregistrés :"],"nl":["Ik vond %d passende woningen:","Hier zijn %d opties:","Hier is een selectie op basis van de vastgelegde woninggegevens.","Hallo! Ik help u graag met woningen, diensten en contactpersonen.","Geen woningen voldoen aan alle criteria. Pas de zoekopdracht aan.","Beschikbare diensten:"],"pl":["Znalazłem %d nieruchomości:","Oto %d pasujących ofert:","Oto krótka lista na podstawie danych z ogłoszeń.","Dzień dobry! Pomogę znaleźć nieruchomości, usługi i osoby kontaktowe.","Brak nieruchomości spełniających wszystkie kryteria. Spróbuj zmienić filtry.","Dostępne usługi:"],"sv":["Jag hittade %d bostäder:","Här är %d lämpliga bostäder:","Här är ett urval baserat på registrerade bostadsuppgifter.","Hej! Jag kan hjälpa dig med bostäder, tjänster och kontaktpersoner.","Jag hittade inga bostäder med alla kriterier. Prova att ändra sökningen.","Registrerade tjänster:"],"ru":["Найдено объектов: %d.","Вот подходящие варианты: %d.","Подборка основана на данных объявлений.","Здравствуйте! Помогу найти недвижимость, узнать об услугах и связаться с сотрудниками.","Объектов по всем критериям не найдено. Попробуйте изменить параметры поиска.","Доступные услуги:"]};
 const naturalTone={"no":["Jeg fant én bolig som passer.","Jeg fant %d boliger som passer.","Her er utvalget jeg har satt sammen fra boligdataene.","Hei! Hyggelig at du tar kontakt. Hva kan jeg hjelpe deg med?","Jeg fant ingen boliger som oppfyller alle kravene. Skal vi justere søket?","Her er tjenestene vi har publisert:","Søkekriterier","Se begrunnelsen","Flere valg","Jeg har sammenlignet boligene."],"en":["I found one matching property.","I found %d matching properties.","Here is my selection based on the listing data.","Hello! How can I help you today?","I couldn’t find a property that meets every requirement. Shall we adjust the search?","Here are our published services:","Search criteria","See the reasoning","More options","I’ve compared the properties."],"es":["He encontrado una vivienda que encaja.","He encontrado %d viviendas que encajan.","Esta es mi selección según los datos de los anuncios.","¡Hola! ¿En qué puedo ayudarte?","No he encontrado viviendas que cumplan todos los requisitos. ¿Ajustamos la búsqueda?","Estos son nuestros servicios publicados:","Criterios de búsqueda","Ver los motivos","Más opciones","He comparado las viviendas."],"de":["Ich habe eine passende Immobilie gefunden.","Ich habe %d passende Immobilien gefunden.","Hier ist meine Auswahl anhand der Angebotsdaten.","Hallo! Wie kann ich Ihnen helfen?","Keine Immobilie erfüllt alle Anforderungen. Möchten Sie die Suche anpassen?","Hier sind unsere veröffentlichten Dienstleistungen:","Suchkriterien","Begründung ansehen","Weitere Optionen","Ich habe die Immobilien verglichen."],"da":["Jeg fandt én bolig, der passer.","Jeg fandt %d boliger, der passer.","Her er mit udvalg ud fra boligdataene.","Hej! Hvad kan jeg hjælpe dig med?","Jeg fandt ingen boliger, der opfylder alle krav. Skal vi tilpasse søgningen?","Her er vores offentliggjorte ydelser:","Søgekriterier","Se begrundelsen","Flere valg","Jeg har sammenlignet boligerne."],"fi":["Löysin yhden sopivan asunnon.","Löysin %d sopivaa asuntoa.","Tässä on ilmoitustietoihin perustuva valintani.","Hei! Miten voin auttaa?","Yksikään asunto ei täytä kaikkia vaatimuksia. Muokataanko hakua?","Tässä ovat julkaistut palvelumme:","Hakuehdot","Katso perustelut","Lisää vaihtoehtoja","Vertailin asuntoja."],"fr":["J’ai trouvé un bien correspondant.","J’ai trouvé %d biens correspondants.","Voici ma sélection à partir des données des annonces.","Bonjour ! Comment puis-je vous aider ?","Aucun bien ne remplit tous les critères. Souhaitez-vous ajuster la recherche ?","Voici nos services publiés :","Critères de recherche","Voir les raisons","Plus d’options","J’ai comparé les biens."],"nl":["Ik vond één passende woning.","Ik vond %d passende woningen.","Dit is mijn selectie op basis van de woninggegevens.","Hallo! Waarmee kan ik u helpen?","Geen woning voldoet aan alle eisen. Zullen we de zoekopdracht aanpassen?","Hier zijn onze gepubliceerde diensten:","Zoekcriteria","Bekijk de toelichting","Meer opties","Ik heb de woningen vergeleken."],"pl":["Znalazłem jedną pasującą nieruchomość.","Znalazłem %d pasujących nieruchomości.","Oto mój wybór na podstawie danych z ogłoszeń.","Dzień dobry! W czym mogę pomóc?","Żadna nieruchomość nie spełnia wszystkich wymagań. Czy zmienimy kryteria?","Oto nasze opublikowane usługi:","Kryteria wyszukiwania","Zobacz uzasadnienie","Więcej opcji","Porównałem nieruchomości."],"sv":["Jag hittade en passande bostad.","Jag hittade %d passande bostäder.","Här är mitt urval utifrån bostadsuppgifterna.","Hej! Vad kan jag hjälpa dig med?","Ingen bostad uppfyller alla krav. Ska vi justera sökningen?","Här är våra publicerade tjänster:","Sökkriterier","Se motiveringen","Fler alternativ","Jag har jämfört bostäderna."],"ru":["Найден один подходящий объект.","Найдено подходящих объектов: %d.","Вот моя подборка на основе данных объявлений.","Здравствуйте! Чем могу помочь?","Нет объектов, отвечающих всем требованиям. Изменим параметры поиска?","Вот наши опубликованные услуги:","Критерии поиска","Посмотреть обоснование","Другие варианты","Я сравнил объекты."]};
 const serviceTone={"no":["Dette er relevant informasjon fra nettstedet:","Dette står på nettsiden:"],"en":["Here is relevant information from the website:","Here’s what the website says:"],"es":["Esta es la información relevante del sitio:","Esto es lo que indica la web:"],"de":["Hier sind relevante Informationen der Website:","Das steht auf der Website:"],"da":["Her er relevante oplysninger fra hjemmesiden:","Det står der på hjemmesiden:"],"fi":["Tässä on sivuston asiaankuuluvaa tietoa:","Näin sivustolla kerrotaan:"],"fr":["Voici les informations pertinentes du site :","Voici ce qu’indique le site :"],"nl":["Dit is relevante informatie van de website:","Dit staat op de website:"],"pl":["Oto odpowiednie informacje ze strony:","Oto informacje ze strony:"],"sv":["Här är relevant information från webbplatsen:","Det här står på webbplatsen:"],"ru":["Вот соответствующая информация с сайта:","Вот что указано на сайте:"]};
 const toneFor=lang=>Object.hasOwn(naturalTone,lang)?naturalTone[lang]:naturalTone.en;
 function naturalResponse(text,lang,hasCards){
  const source=Object.hasOwn(originalTone,lang)?originalTone[lang]:originalTone.en;const t=toneFor(lang);
  const lines=text.split('\n');let intro=lines[0],rankAt=-1;
  if(hasCards){
   for(const pattern of source.slice(0,2)){
    const [prefix,suffix]=pattern.split('%d');
    if(!intro.startsWith(prefix)||!intro.endsWith(suffix))continue;
    const value=intro.slice(prefix.length,suffix.length?-suffix.length:undefined);
    if(!/^[1-9][0-9]*$/.test(value))continue;
    lines[0]=value==='1'?t[0]:t[1].replace('%d',value);break;
   }
   rankAt=lines.findIndex((line,i)=>i<2&&line===source[2]);
   if(rankAt>=0){
    // A shortlist heading must not imply an individual winner or more than one card.
    lines[rankAt]=t[2];
    // Retain the entire ranking explanation, including unknown/unmet wishes, on demand.
    const first=lines.findIndex((line,i)=>i>rankAt&&/^[1-9][0-9]*\. .+ — /.test(line));
    if(first>rankAt){const lead=lines.slice(0,first).join('\n');return {lead,detail:lines.slice(first).join('\n')};}
   }
  }
  if(text===source[3])return {lead:identity.enabled?identityGreeting(lang):t[3],detail:''};
  if(text===source[4])return {lead:t[4],detail:''};
  if(intro===source[5]&&lines.length>1)lines[0]=t[5];
  const service=Object.hasOwn(serviceTone,lang)?serviceTone[lang]:serviceTone.en;
  if(intro===service[0]&&lines.length>1)lines[0]=service[1];
  return {lead:lines.join('\n'),detail:''};
 }
 function disclosure(label,content){const details=document.createElement('details');details.className='wset-assistant-disclosure';const summary=document.createElement('summary');summary.textContent=label;details.append(summary,content);return details;}

 function createJourney(journey,views,canExecute,onAsk,onRefine,compact=false){
  const labels=journeyCopy[journey.locale]||journeyCopy.en;
  const box=document.createElement('div');box.className='wset-assistant-journey';const title=document.createElement('strong');title.textContent=labels[0];box.append(title);
  for(const step of journey.steps){const b=document.createElement('button');b.type='button';b.textContent=step.type==='ask'?step.message:labels[1];b.addEventListener('click',()=>{if(canExecute())step.type==='ask'?onAsk(step.message):onRefine();});box.append(b);}
  const link=(href,label)=>{if(!href)return;const a=document.createElement('a');a.href=href;a.textContent=label;a.addEventListener('click',e=>{if(!canExecute())e.preventDefault();});box.append(a);};
  if(journey.contact){const item=views.length===1?views[0]:null;link(enquiryPath(journey.contact,item),labels[item?4:2]);}
  link(journey.services,labels[3]);if(box.children.length<=1)return null;
  if(compact){const nodes=Array.from(box.children).slice(1);const primary=views.length&&journey.steps.length?nodes.filter(n=>n.tagName==='BUTTON'&&n.textContent!==labels[1]).slice(0,1):nodes.slice(0,2);const rest=nodes.filter(n=>!primary.includes(n));box.replaceChildren(...primary);if(rest.length){const group=document.createElement('div');group.className='wset-assistant-extra-actions';group.append(...rest);box.append(disclosure(toneFor(journey.locale)[8],group));}}
  return box;
 }
 function createViewer(views,start,onClosed,onSelected=()=>{},startTab='property',allInitially=false,journey=null){
  if(!views.length||!Number.isInteger(start)||start<0||start>=views.length)return null;
  const dialog=document.createElement('dialog');dialog.className='wset-assistant-viewer';dialog.setAttribute('aria-label',viewerCopy[0]);
  let current=start,photo=0,tab=startTab==='map'?'map':'property',showAll=allInitially,map=null,mapEpoch=0;
  const element=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;};
  const button=(label,fn,cls)=>{const b=element('button',cls,label);b.type='button';b.addEventListener('click',fn);return b;};
  const header=element('header','wset-viewer-header');const heading=element('strong','',viewerCopy[0]);const closeButton=button('×',()=>dialog.close(),'wset-viewer-close');closeButton.setAttribute('aria-label',viewerCopy[18]);header.append(heading,closeButton);
  const nav=element('div','wset-viewer-nav');const prev=button('‹',()=>change(-1));prev.setAttribute('aria-label',viewerCopy[3]);const count=element('span');count.setAttribute('aria-live','polite');const next=button('›',()=>change(1));next.setAttribute('aria-label',viewerCopy[4]);nav.append(prev,count,next);
  const tabs=element('div','wset-viewer-tabs');const propertyTab=button(viewerCopy[1],()=>{tab='property';render();});const adviceTab=button(viewerCopy[2],()=>{tab='advice';render();});const mapTab=button(mapCopy[0],()=>{tab='map';render();});tabs.append(propertyTab,adviceTab,mapTab);
  const content=element('div','wset-viewer-content');const foot=element('footer','wset-viewer-footer');const full=element('a','wset-viewer-full',viewerCopy[17]);foot.append(full);const enquiry=journey?.contact?element('a','wset-viewer-enquiry',(journeyCopy[journey.locale]||journeyCopy.en)[4]):null;if(enquiry)foot.append(enquiry);dialog.append(header,nav,tabs,content,foot);
  function change(delta){const n=current+delta;if(n<0||n>=views.length)return;current=n;photo=0;if(tab!=='map')tab='property';onSelected(views[current]);render();content.scrollTop=0;}
  function render(){
   const item=views[current];count.textContent=`${current+1} / ${views.length}`;prev.disabled=current===0;next.disabled=current===views.length-1;full.href=item.url;if(enquiry){const href=enquiryPath(journey.contact,item);enquiry.hidden=!href;if(href)enquiry.href=href;else enquiry.removeAttribute('href');}
   disposeMap();adviceTab.hidden=!item.advice;if(!item.advice&&tab==='advice')tab='property';propertyTab.setAttribute('aria-pressed',String(tab==='property'));adviceTab.setAttribute('aria-pressed',String(tab==='advice'));mapTab.setAttribute('aria-pressed',String(tab==='map'));content.replaceChildren();
   if(tab==='map'){renderMap(item);return;}
   if(tab==='advice'){content.append(element('h2','',displayTitle(item.title)),element('p','wset-viewer-advice',item.advice));return;}
   const gallery=element('div','wset-viewer-gallery');const empty=element('div','wset-viewer-empty',viewerCopy[7]);
   if(item.images.length){const img=element('img','wset-viewer-image');img.alt=item.title;img.referrerPolicy='no-referrer';img.addEventListener('error',()=>{img.hidden=true;empty.textContent=tr('unavailable');empty.hidden=false;},{once:true});empty.hidden=true;img.src=item.images[photo];gallery.append(img,empty);
    if(item.images.length>1){const controls=element('div','wset-viewer-photo-nav');const back=button('‹',()=>{photo=(photo+item.images.length-1)%item.images.length;render();content.querySelector('.wset-viewer-photo-nav button')?.focus();});back.setAttribute('aria-label',viewerCopy[5]);const forward=button('›',()=>{photo=(photo+1)%item.images.length;render();content.querySelector('.wset-viewer-photo-nav button:last-child')?.focus();});forward.setAttribute('aria-label',viewerCopy[6]);controls.append(back,element('span','',`${photo+1} / ${item.images.length}`),forward);gallery.append(controls);const thumbs=element('div','wset-viewer-thumbnails');item.images.forEach((src,i)=>{const t=button('',()=>{const pos=thumbs.scrollLeft;photo=i;render();const fresh=content.querySelector('.wset-viewer-thumbnails');if(fresh){fresh.scrollLeft=pos;fresh.children[i]?.focus({preventScroll:true});}});t.setAttribute('aria-label',`${i+1} / ${item.images.length}`);t.setAttribute('aria-pressed',String(i===photo));const thumb=element('img');thumb.alt='';thumb.loading='lazy';thumb.referrerPolicy='no-referrer';thumb.src=src;thumb.addEventListener('error',()=>{thumb.hidden=true;},{once:true});t.append(thumb);thumbs.append(t);});gallery.append(thumbs);}
   }else gallery.append(empty);
   content.append(gallery,element('h2','',displayTitle(item.title)),element('p','wset-viewer-place',item.areaName),element('strong','wset-viewer-price',item.price===null?copy[8]:money(item.price)));
   const facts=element('dl','wset-viewer-facts');const fact=(label,value)=>{if(value===null||value==='')return;const cell=element('div');cell.append(element('dt','',label),element('dd','',String(value)));facts.append(cell);};
   fact(tr('beds'),item.beds);fact(tr('baths'),item.baths);fact(viewerCopy[item.area_basis==='built'?9:item.area_basis==='usable'?10:19],item.sqm===null?null:`${item.sqm} m²`);fact(viewerCopy[11],item.terrace_m2===null?null:`${item.terrace_m2} m²`);fact(viewerCopy[12],distanceLabel(item.distance_beach_m));fact(viewerCopy[8],item.reference);
   if(item.pool_type)fact(tr('features'),viewerCopy[item.pool_type==='private'?13:14]);else if(item.features.length)fact(tr('features'),item.features.join(', '));
   if(item.listing_category)fact(viewerCopy[1],viewerCopy[item.listing_category==='new'?15:16]);content.append(facts);
  }
  function disposeMap(){mapEpoch++;if(map){try{map.remove();}catch{}map=null;}}
  function renderMap(item){
   const selected=showAll?views:[item];const points=selected.filter(v=>mapCoordinates(v.coordinates));
   const mode=element('div','wset-viewer-map-mode');if(views.length>1){const one=button(mapCopy[3],()=>{showAll=false;render();});const all=button(mapCopy[4],()=>{showAll=true;render();});one.setAttribute('aria-pressed',String(!showAll));all.setAttribute('aria-pressed',String(showAll));mode.append(one,all);content.append(mode);}
   const status=element('p','wset-viewer-map-status',points.length?mapCopy[8]:mapCopy[6]);status.setAttribute('role','status');content.append(status);
   const canvas=element('div','wset-viewer-map-canvas');if(points.length)content.append(canvas);
   const list=element('div','wset-viewer-map-list');
   for(const v of selected){const b=button(`${v.title}${v.price===null?'':' · '+money(v.price)}${v.coordinates?'':' · '+mapCopy[6]}`,()=>{current=views.indexOf(v);photo=0;onSelected(v);render();});b.setAttribute('aria-pressed',String(v===item));list.append(b);}content.append(list);
   const href=mapPath(item);if(href){const a=element('a','wset-viewer-map-link',mapCopy[2]);a.href=href;content.append(a);}
   if(!points.length)return;
   const epoch=mapEpoch;
   void loadMapLibrary().then(lib=>{if(epoch!==mapEpoch||!dialog.open)return;
    try{map=new lib.Map({container:canvas,style:'https://tiles.openfreemap.org/styles/liberty',center:points[0].coordinates,zoom:14,attributionControl:true});
     map.addControl(new lib.NavigationControl({showCompass:false}),'bottom-right');
     const activeMap=map;map.on('error',()=>{if(map===activeMap)status.textContent=mapCopy[5];});
     map.on('load',()=>{if(map!==activeMap)return;status.textContent=mapCopy[7];});
     for(const v of points){const marker=element('button','wset-viewer-map-marker',v.price===null?'•':money(v.price));marker.type='button';marker.setAttribute('aria-label',v.title);marker.setAttribute('aria-pressed',String(v===item));marker.addEventListener('click',()=>{current=views.indexOf(v);photo=0;onSelected(v);render();});new lib.Marker({element:marker}).setLngLat(v.coordinates).addTo(map);}
     if(points.length>1){const bounds=new lib.LngLatBounds();points.forEach(v=>bounds.extend(v.coordinates));map.fitBounds(bounds,{padding:48,maxZoom:13,duration:0});}map.resize();
    }catch{disposeMap();status.textContent=mapCopy[5];}
   }).catch(()=>{if(epoch===mapEpoch)status.textContent=mapCopy[5];});
  }
  dialog.addEventListener('close',()=>{disposeMap();onClosed();},{once:true});dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});render();return dialog;
 }
 // Universal public turn: separate from legacy property parsing. Never trust HTML or execute offers automatically.
 const universalCopy={
 no:['Forhåndsvis','Åpne side','Forespørsel','Vis på kart','Pris','Ja','Nei','Detaljer','Forrige','Neste','Hvilke tjenester tilbyr dere?','Hvordan kan jeg kontakte dere?','Hva kan dere hjelpe med?','Vis produkter'],
 en:['Preview','Open page','Enquire','Show on map','Price','Yes','No','Details','Previous','Next','What services do you offer?','How can I contact you?','What can you help with?','Show products'],
 es:['Vista previa','Abrir página','Consultar','Ver en mapa','Precio','Sí','No','Detalles','Anterior','Siguiente','¿Qué servicios ofrecen?','¿Cómo puedo contactar?','¿En qué pueden ayudarme?','Mostrar productos'],
 de:['Vorschau','Seite öffnen','Anfragen','Auf Karte zeigen','Preis','Ja','Nein','Details','Zurück','Weiter','Welche Dienstleistungen bieten Sie an?','Wie kann ich Sie kontaktieren?','Wie können Sie mir helfen?','Produkte anzeigen'],
 da:['Forhåndsvis','Åbn side','Forespørgsel','Vis på kort','Pris','Ja','Nej','Detaljer','Forrige','Næste','Hvilke ydelser tilbyder I?','Hvordan kontakter jeg jer?','Hvad kan I hjælpe med?','Vis produkter'],
 fi:['Esikatselu','Avaa sivu','Tiedustelu','Näytä kartalla','Hinta','Kyllä','Ei','Tiedot','Edellinen','Seuraava','Mitä palveluita tarjoatte?','Miten otan yhteyttä?','Miten voitte auttaa?','Näytä tuotteet'],
 fr:['Aperçu','Ouvrir la page','Demander','Voir sur la carte','Prix','Oui','Non','Détails','Précédent','Suivant','Quels services proposez-vous ?','Comment vous contacter ?','Comment pouvez-vous m’aider ?','Afficher les produits'],
 nl:['Voorbeeld','Pagina openen','Aanvragen','Toon op kaart','Prijs','Ja','Nee','Details','Vorige','Volgende','Welke diensten biedt u aan?','Hoe kan ik contact opnemen?','Waarmee kunt u helpen?','Toon producten'],
 pl:['Podgląd','Otwórz stronę','Zapytaj','Pokaż na mapie','Cena','Tak','Nie','Szczegóły','Poprzedni','Następny','Jakie usługi oferujecie?','Jak się skontaktować?','W czym możecie pomóc?','Pokaż produkty'],
 sv:['Förhandsvisa','Öppna sida','Förfrågan','Visa på karta','Pris','Ja','Nej','Detaljer','Föregående','Nästa','Vilka tjänster erbjuder ni?','Hur kontaktar jag er?','Vad kan ni hjälpa till med?','Visa produkter'],
 ru:['Просмотр','Открыть страницу','Запрос','Показать на карте','Цена','Да','Нет','Подробности','Назад','Далее','Какие услуги вы предлагаете?','Как с вами связаться?','Чем вы можете помочь?','Показать товары']};
 const uCopy=lang=>universalCopy[lang]||universalCopy.en;
 const uId=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(x);
 const uKey=x=>typeof x==='string'&&x.length<=80&&/^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$/.test(x);
 const uText=(x,n)=>typeof x==='string'&&x.length<=n&&!/[\x00-\x1f\x7f]/.test(x);
 const uPath=x=>typeof x==='string'&&x.length<=300&&/^\/(?!\/)[A-Za-z0-9_./-]*(?:\?[A-Za-z0-9_=-]+(?:&[A-Za-z0-9_=-]+)*)?$/.test(x)&&!x.split('?')[0].includes('//')&&!/(?:^|\/)\.{1,2}(?:\/|$)/.test(x.split('?')[0]);
 function uMedia(x){if(typeof x!=='string'||x.length>2048||/[^\x21-\x7e]|\\|%25/i.test(x))return false;try{if(decodeURIComponent(x).includes('..'))return false;if(uPath(x))return true;if(/^\/[A-Za-z0-9_./-]+\?[A-Za-z0-9_-]+=[A-Za-z0-9_.-]+(?:%2F[A-Za-z0-9_.-]+)+$/.test(x))return uPath(x.split('?')[0]);const u=new URL(x);return u.protocol==='https:'&&!u.username&&!u.password&&!u.hash&&(!u.port||u.port==='443')&&/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(u.hostname)&&!/\.(?:local|localhost|internal|test|example|invalid)$/i.test(u.hostname);}catch{return false;}}
 const uCapabilities=['conversation','website.pages','website.services','website.staff','website.faq','website.contact','navigation','catalogue.search','catalogue.detail','catalogue.compare','catalogue.recommend','catalogue.map','catalogue.enquiry','catalogue.alternatives'];
 const uCaps=x=>Array.isArray(x)?[...new Set(x.filter(v=>uCapabilities.includes(v)))]:[];
 const uVal=x=>x===null||typeof x==='boolean'||(typeof x==='number'&&Number.isFinite(x))||uText(x,500);
 const uPrice=x=>x&&typeof x.amount==='number'&&Number.isFinite(x.amount)&&x.amount>=0&&typeof x.currency==='string'&&/^[A-Z]{3}$/.test(x.currency)?{amount:x.amount,currency:x.currency}:null;
 function normalizeUniversal(raw){
  if(!raw||raw.schema!=='wset-assistant-public-turn-v1'||!Object.hasOwn(universalCopy,raw.locale)||!['real-estate','generic-business'].includes(raw.adapter))return null;
  const lang=raw.locale,caps=uCaps(raw.capabilities);if(!caps.includes('conversation'))return null;
  const items=[],ids=new Set(),positions=new Set(),sources=[];
  for(const x of Array.isArray(raw.catalogueItems)?raw.catalogueItems.slice(0,10):[]){
   if(!x||x.schema!=='wset-assistant-catalogue-item-v1'||x.locale!==lang||x.published!==true||!uId(x.id)||ids.has(x.id)||!uText(x.title,300)||!x.title.trim()||!uPath(x.url))continue;
   if(!caps.some(c=>c.startsWith('catalogue.')))continue;
   const attrs=[],keys=new Set();for(const a of Array.isArray(x.attributes)?x.attributes.slice(0,40):[]){if(!a||!uKey(a.key)||keys.has(a.key)||!uVal(a.value)||!uText(a.unit,40))continue;keys.add(a.key);attrs.push({key:a.key,value:a.value,unit:a.unit,...(uText(a.label,120)&&a.label.trim()&&!/[<>]/.test(a.label)?{label:a.label}:{})});}
   const position=Number.isInteger(x.position)&&x.position>0&&x.position<=10000&&!positions.has(x.position)?x.position:null;if(position!==null)positions.add(position);ids.add(x.id);
   items.push({id:x.id,position,title:x.title,subtitle:uText(x.subtitle,300)?x.subtitle:'',reference:uText(x.reference,128)?x.reference:'',url:x.url,price:uPrice(x.price),attributes:attrs,images:Array.isArray(x.images)?[...new Set(x.images.slice(0,50).filter(uMedia))]:[],coordinates:caps.includes('catalogue.map')?mapCoordinates(x.coordinates):null,enquiryUrl:caps.includes('catalogue.enquiry')&&uPath(x.enquiryUrl)?x.enquiryUrl:null});
  }
  if(caps.includes('navigation'))for(const s of Array.isArray(raw.sources)?raw.sources.slice(0,10):[]){if(s&&uId(s.id)&&Object.hasOwn(universalCopy,s.locale)&&uText(s.title,300)&&uPath(s.url)&&!sources.some(v=>v.id===s.id))sources.push({id:s.id,title:s.title,url:s.url});}
  const offers=[],required={navigate:'navigation',preview:'catalogue.detail',compare:'catalogue.compare',map:'catalogue.map',enquiry:'catalogue.enquiry'};
  for(const a of Array.isArray(raw.actions)?raw.actions.slice(0,20):[]){if(!a||a.schema!=='wset-assistant-action-v1'||a.requiresConfirmation!==true||!Object.hasOwn(required,a.type)||!caps.includes(required[a.type])||!Array.isArray(a.targetIds)||a.targetIds.length<1||a.targetIds.length>10||new Set(a.targetIds).size!==a.targetIds.length)continue;
   if(['navigate','preview','enquiry'].includes(a.type)&&a.targetIds.length!==1||a.type==='compare'&&a.targetIds.length<2)continue;
   const targets=a.targetIds.map(id=>(a.type==='navigate'?sources:items).find(x=>x.id===id));if(targets.some(x=>!x)||a.type==='map'&&targets.some(x=>!x.coordinates)||a.type==='enquiry'&&targets.some(x=>!x.enquiryUrl))continue;
   if(!offers.some(v=>v.type===a.type&&v.targets.map(x=>x.id).join('|')===a.targetIds.join('|')))offers.push({type:a.type,targets});
  }
  // Comparison values are derived from validated catalogue records. Do not trust duplicate response cells.
  const compare=offers.find(a=>a.type==='compare'&&Array.isArray(raw.comparison?.targetIds)&&a.targets.length===raw.comparison.targetIds.length&&a.targets.every((x,i)=>x.id===raw.comparison.targetIds[i]))||null;
  const filters=[];if(caps.includes('catalogue.search'))for(const f of Array.isArray(raw.filters)?raw.filters.slice(0,40):[]){if(f&&uKey(f.field)&&['eq','gte','lte'].includes(f.operator)&&uVal(f.value)&&f.value!==null&&(f.operator==='eq'||typeof f.value==='number')&&uText(f.unit,40))filters.push({field:f.field,operator:f.operator,value:f.value,unit:f.unit,...(uText(f.label,120)&&f.label.trim()&&!/[<>]/.test(f.label)?{label:f.label}:{})});}
  return {lang,caps,adapter:raw.adapter,items,sources,offers:offers.filter(a=>a.type!=='compare'||a===compare),compare,filters};
 }
 function uNumber(x,lang){return new Intl.NumberFormat(lang==='no'?'nb':lang,{maximumFractionDigits:6}).format(x);}
 function uMoney(price,lang){if(!price)return copyFor(lang)[8];try{return new Intl.NumberFormat(lang==='no'?'nb':lang,{style:'currency',currency:price.currency}).format(price.amount);}catch{return `${uNumber(price.amount,lang)} ${price.currency}`;}}
 function uValue(value,unit,lang){return value===null?copyFor(lang)[8]:`${typeof value==='boolean'?uCopy(lang)[value?5:6]:typeof value==='number'?uNumber(value,lang):value}${unit?' '+unit:''}`;}
 function uLabel(key,lang){if(key==='price')return uCopy(lang)[4];const s=key.replace(/[._-]+/g,' ');return s.charAt(0).toUpperCase()+s.slice(1);}
 const uEl=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
 function uButton(label,click,cls='wset-viewer-trigger'){const b=uEl('button',cls,label);b.type='button';b.addEventListener('click',click);return b;}
 function uImage(src,cls=''){const img=uEl('img',cls);img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';img.addEventListener('error',()=>img.remove(),{once:true});img.src=src;return img;}
 function uLink(url,label){const a=uEl('a','wset-universal-link',label);a.href=url;return a;}
 function universalCard(item,turn,onPreview){const a=uEl('article','wset-assistant-property wset-universal-card');if(item.images[0])a.append(uImage(item.images[0]));const body=uEl('div','wset-assistant-property-body');body.append(uEl('strong','',`${item.position===null?'':item.position+'. '}${item.title}`));if(item.subtitle)body.append(uEl('p','',item.subtitle));if(item.price)body.append(uEl('b','',uMoney(item.price,turn.lang)));const facts=item.attributes.filter(x=>x.value!==null).slice(0,3).map(x=>`${(x.label||uLabel(x.key,turn.lang))}: ${uValue(x.value,x.unit,turn.lang)}`);if(facts.length)body.append(uEl('p','',facts.join(' · ')));if(turn.caps.includes('catalogue.detail')){if(onPreview)body.append(uButton(uCopy(turn.lang)[0],e=>onPreview(item,e.currentTarget)));else{const link=uLink(item.url,uCopy(turn.lang)[1]);link.className+=' wset-universal-fallback';body.append(link);}}a.append(body);return a;}
 function universalDialog(turn,mode,items,onClose,answer='',start=0,onSelect=()=>{}){
  const lang=turn.lang,l=uCopy(lang),p=premiumFor(lang),dialog=uEl('dialog','wset-assistant-viewer wset-universal-viewer'+(mode==='compare'?' wset-comparison-viewer':''));
  const heading=mode==='compare'?copyFor(lang)[1]:mode==='map'?l[3]:l[0];dialog.setAttribute('aria-label',heading);
  const header=uEl('header','wset-viewer-header');header.append(uEl('strong','',heading),uButton('×',()=>dialog.close(),'wset-viewer-close'));header.children[1].setAttribute('aria-label',viewerCopy[18]);const content=uEl('div','wset-viewer-content');dialog.append(header,content);
  let index=start,photo=0,diff=false,map=null,closed=false;
  const nav=(label,cb)=>uButton(label,cb,'wset-universal-nav');
  function preview(){content.replaceChildren();if(mode==='compare')content.append(nav(p[7],comparison));const item=items[index];if(turn.adapter==='real-estate')onSelect(item);if(items.length>1){const bar=uEl('div','wset-universal-toolbar');const prev=nav(l[8],()=>{index--;photo=0;preview();}),next=nav(l[9],()=>{index++;photo=0;preview();});prev.disabled=index===0;next.disabled=index===items.length-1;bar.append(prev,uEl('span','',`${index+1} / ${items.length}`),next);content.append(bar);}
   if(item.images.length){content.append(uImage(item.images[photo],'wset-viewer-image'));if(item.images.length>1){const bar=uEl('div','wset-universal-toolbar');const prev=nav(l[8],()=>{photo--;preview();}),next=nav(l[9],()=>{photo++;preview();});prev.disabled=photo===0;next.disabled=photo===item.images.length-1;bar.append(prev,uEl('span','',`${photo+1} / ${item.images.length}`),next);content.append(bar);const thumbs=uEl('div','wset-viewer-thumbnails');item.images.forEach((src,i)=>{const b=nav(String(i+1),()=>{photo=i;preview();});b.replaceChildren(uImage(src));b.setAttribute('aria-label',`${l[7]} ${i+1}`);b.setAttribute('aria-pressed',String(i===photo));thumbs.append(b);});content.append(thumbs);}}
   content.append(uEl('h2','',item.title));if(item.subtitle)content.append(uEl('p','wset-viewer-place',item.subtitle));if(item.reference)content.append(uEl('p','wset-card-reference',item.reference));content.append(uEl('strong','wset-viewer-price',uMoney(item.price,lang)));const facts=uEl('dl','wset-viewer-facts');for(const a of item.attributes){const div=uEl('div');div.append(uEl('dt','',a.label||uLabel(a.key,lang)),uEl('dd','',uValue(a.value,a.unit,lang)));facts.append(div);}content.append(facts);
   const links=uEl('div','wset-universal-toolbar');if(turn.caps.includes('catalogue.detail'))links.append(uLink(item.url,l[1]));const offer=turn.offers.find(x=>x.type==='enquiry'&&x.targets[0].id===item.id);if(item.enquiryUrl&&(offer||turn.adapter==='real-estate'&&turn.caps.includes('catalogue.enquiry')))links.append(uLink(item.enquiryUrl,l[2]));content.append(links);
  }
  function comparison(){content.replaceChildren();const toggle=uEl('label','wset-comparison-toggle'),check=uEl('input');check.type='checkbox';check.checked=diff;check.addEventListener('change',()=>{diff=check.checked;comparison();content.querySelector('input')?.focus();});toggle.append(check,uEl('span','',p[1]));content.append(toggle);const wrap=uEl('div','wset-assistant-comparison'),table=uEl('table'),head=uEl('thead'),hr=uEl('tr');hr.append(uEl('th','',l[7]));for(const item of items){const h=uEl('th');if(item.images[0])h.append(uImage(item.images[0],'wset-comparison-image'));h.append(uEl('strong','',`${item.position===null?'':item.position+'. '}${item.title}`));if(turn.caps.includes('catalogue.detail'))h.append(uButton(l[0],()=>{index=items.indexOf(item);photo=0;preview();},'wset-comparison-property'));hr.append(h);}head.append(hr);table.append(head);const body=uEl('tbody');const row=(label,values,display)=>{if(diff&&values.every(v=>JSON.stringify(v)===JSON.stringify(values[0])))return;const r=uEl('tr'),h=uEl('th','',label);h.scope='row';r.append(h);values.forEach(v=>r.append(uEl('td','',display(v))));body.append(r);};row(l[4],items.map(x=>x.price),v=>uMoney(v,lang));const keys=[...new Set(items.flatMap(x=>x.attributes.map(a=>a.key)))];for(const key of keys)row(items.flatMap(x=>x.attributes).find(a=>a.key===key&&a.label)?.label||uLabel(key,lang),items.map(x=>x.attributes.find(a=>a.key===key)||null),a=>a?uValue(a.value,a.unit,lang):copyFor(lang)[8]);table.append(body);wrap.append(table);content.append(wrap);if(answer)content.append(disclosure(l[7],uEl('p','wset-assistant-reasoning',answer)));}
  function showMap(){const points=items.filter(x=>x.coordinates),status=uEl('p','wset-viewer-map-status',mapCopy[8]),canvas=uEl('div','wset-viewer-map-canvas');content.append(status,canvas);for(const x of points)content.append(uEl('p','',`${x.title} · ${x.coordinates[1]}, ${x.coordinates[0]}`));void loadMapLibrary().then(lib=>{if(closed||!dialog.open)return;try{map=new lib.Map({container:canvas,style:'https://tiles.openfreemap.org/styles/liberty',center:points[0].coordinates,zoom:14,attributionControl:true});map.addControl(new lib.NavigationControl({showCompass:false}),'bottom-right');map.on('load',()=>{if(!closed)status.textContent=mapCopy[7];});map.on('error',()=>{if(!closed)status.textContent=mapCopy[5];});for(const x of points){const mark=uEl('span','wset-viewer-map-marker',x.title);new lib.Marker({element:mark}).setLngLat(x.coordinates).addTo(map);}if(points.length>1){const bounds=new lib.LngLatBounds();points.forEach(x=>bounds.extend(x.coordinates));map.fitBounds(bounds,{padding:48,maxZoom:13,duration:0});}}catch{status.textContent=mapCopy[5];}}).catch(()=>{if(!closed)status.textContent=mapCopy[5];});}
  dialog.addEventListener('close',()=>{closed=true;try{map?.remove();}catch{}onClose();},{once:true});if(mode==='compare')comparison();else if(mode==='map')showMap();else preview();return dialog;
 }

 const host=document.createElement('div');host.className='wset-assistant';host.dataset.wsetAssistant='';
 host.innerHTML=`<button class="wset-assistant-launcher" type="button" aria-haspopup="dialog" aria-expanded="false" aria-controls="wset-assistant-panel" aria-label="${esc(tr('open'))}"><span class="wset-assistant-launcher-core" aria-hidden="true"><svg class="wset-assistant-launcher-icon" viewBox="0 0 32 32"><path d="M7 8.5h12.4A4.6 4.6 0 0 1 24 13.1v6.1a4.6 4.6 0 0 1-4.6 4.6h-5.9l-4.8 4.1v-4.1H7A4.6 4.6 0 0 1 2.4 19.2v-6.1A4.6 4.6 0 0 1 7 8.5Z"/><path d="M9.4 16h.2m4.5 0h.2m4.5 0h.2"/><path d="M25.8 5.2v3.4M24.1 6.9h3.4M23.8 11.3l1.5 1.5M21.1 4.6l1.5 1.5"/></svg><span class="wset-assistant-launcher-badge">✦</span></span></button>
 <section id="wset-assistant-panel" class="wset-assistant-panel" role="dialog" aria-modal="false" aria-labelledby="wset-assistant-heading" hidden>
 <header class="wset-assistant-head"><span class="wset-assistant-symbol" aria-hidden="true">✦</span><div class="wset-assistant-identity"><strong id="wset-assistant-heading"></strong><span class="wset-assistant-subtitle"></span></div><button type="button" class="wset-assistant-clear" aria-label="${esc(tr('clear'))}" title="${esc(tr('clear'))}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 4h4m-7 3 1 13h8l1-13M10 11v6m4-6v6"/></svg></button><button type="button" class="wset-assistant-close" aria-label="${esc(tr('close'))}">×</button></header>
 <div class="wset-assistant-notice" role="status"></div><div class="wset-assistant-feed" role="log" aria-live="polite" aria-relevant="additions text" aria-label="${esc(tr('title'))}"></div>
 <form class="wset-assistant-compose"><label class="wset-assistant-sr" for="wset-assistant-input">${esc(tr('placeholder'))}</label><textarea id="wset-assistant-input" rows="1" maxlength="2000" placeholder="${esc(tr('placeholder'))}"></textarea><button type="submit" aria-label="${esc(tr('send'))}">➤</button></form>
 </section>`;
 paintIdentityAvatar(host.querySelector('.wset-assistant-symbol'));
 document.body.append(host);
 const launcher=host.querySelector('.wset-assistant-launcher'),panel=host.querySelector('.wset-assistant-panel');
 const close=host.querySelector('.wset-assistant-close'),clear=host.querySelector('.wset-assistant-clear');
 const feed=host.querySelector('.wset-assistant-feed'),input=host.querySelector('textarea'),notice=host.querySelector('.wset-assistant-notice');
 const submit=host.querySelector('.wset-assistant-compose button');
 const jump=document.createElement('button');jump.type='button';jump.className='wset-assistant-jump';jump.textContent='↓';jump.setAttribute('aria-label',premiumFor(locale)[3]);jump.title=premiumFor(locale)[3];jump.hidden=true;feed.after(jump);function updateJump(){jump.hidden=feed.scrollHeight-feed.scrollTop-feed.clientHeight<48;}feed.addEventListener('scroll',updateJump,{passive:true});jump.addEventListener('click',()=>{feed.scrollTop=feed.scrollHeight;updateJump();});
 let open=false,previousFocus=null,busy=false,thinking=null,actions=null,proposal=null,viewer=null,comparisonViewer=null,activeJourney=null,universalViewer=null,responseEpoch=0,pendingAnchor=null;
 const storeKey=cfg.live?'wset-assistant-live-v1':'wset-assistant-preview-v1';
 let state={open:false,messages:[],conversationId:null,context:{}};
 try{const saved=JSON.parse(sessionStorage.getItem(storeKey)||'null');if(saved&&Array.isArray(saved.messages))state={open:!!saved.open,messages:saved.messages.filter(m=>m&&['user','system'].includes(m.role)&&typeof m.text==='string').slice(-30).map(m=>({role:m.role,text:m.text.slice(0,12000),...(m.role==='system'?{properties:normalizeProperties(m.properties),sources:m.typed===true?[]:normalizeSources(m.sources),presentationLocale:Object.hasOwn(copies,m.presentationLocale)?m.presentationLocale:locale,typed:m.typed===true,typedSummary:typeof m.typedSummary==='string'?m.typedSummary.slice(0,12000):'',typedLocale:Object.hasOwn(universalCopy,m.typedLocale)?m.typedLocale:locale}:{})})),conversationId:cfg.live&&/^[a-zA-Z0-9_-]{1,120}$/.test(saved.conversationId||'')?saved.conversationId:null,context:{}};}catch{}
 function save(){try{sessionStorage.setItem(storeKey,JSON.stringify(state));}catch{}}
 function addText(role,text){const el=document.createElement('p');el.className='wset-assistant-message '+(role==='user'?'is-user':'is-system');el.textContent=text;feed.append(el);if(role==='user')feed.scrollTop=feed.scrollHeight;return el;}
 function addArticle(item,number,container=feed,view=null,lang=locale){
  const a=document.createElement('article');a.className='wset-assistant-property';
  const cover=view?.images?.[0]||item.image;if(cover){const img=document.createElement('img');img.src=cover;img.referrerPolicy='no-referrer';img.alt='';img.loading='lazy';img.addEventListener('error',()=>img.remove(),{once:true});a.append(img);}
  const body=document.createElement('div');body.className='wset-assistant-property-body';
  const h=document.createElement('strong');h.textContent=(number?`${number}. `:'')+displayTitle(item.title,lang);body.append(h);
  if(item.areaName&&!item.title.endsWith(' · '+item.areaName)){const x=document.createElement('p');x.textContent=item.areaName;body.append(x);}
  const price=document.createElement('b');price.textContent=item.price===null?copy[8]:money(item.price);body.append(price);
  const spec=document.createElement('p');spec.textContent=[[item.beds,tr('beds')],[item.baths,tr('baths')],[item.sqm,'m²']].filter(([v])=>v!==null).map(([v,label])=>`${v} ${label}`).join(' · ');if(spec.textContent)body.append(spec);
  if(view?.reference){const x=document.createElement('p');x.className='wset-card-reference';x.textContent=[view.listing_category?viewerCopy[view.listing_category==='new'?15:16]:'',view.reference].filter(Boolean).join(' · ');body.append(x);}
  const link=document.createElement('a');link.href=item.url;link.textContent=tr('viewProperty');link.setAttribute('aria-label',`${tr('viewProperty')}: ${h.textContent}`);body.append(link);
  a.append(body);container.append(a);
  return body;
 }
 function appendSources(items){
  if(!items.length)return;
  const group=document.createElement('div');group.className='wset-assistant-sources';
  const heading=document.createElement('strong');heading.textContent=tr('sources');group.append(heading);
  for(const item of items){const link=document.createElement('a');link.className='wset-assistant-source';link.href=item.url;link.textContent=item.title||tr('sources');group.append(link);}
  feed.append(group);
 }
 function closeViewer(){if(viewer){const d=viewer;viewer=null;if(d.open)d.close();else d.remove();}}
 function openViewer(views,index,trigger,tab="property",all=false){
  if(busy||!cfg.live||cfg.preview||typeof HTMLDialogElement==='undefined'||typeof HTMLDialogElement.prototype.showModal!=='function')return false;
  closeViewer();const d=createViewer(views,index,()=>{d.remove();if(viewer===d)viewer=null;if(trigger?.isConnected)trigger.focus();},v=>{state.context.propertyId=v.property_id;save();},tab,all,activeJourney);if(!d)return false;
  if(comparisonViewer?.open){const b=d.querySelector('.wset-viewer-close');if(b){b.title=premiumFor(locale)[7];b.setAttribute('aria-label',premiumFor(locale)[7]);}}host.append(d);viewer=d;try{d.showModal();state.context.propertyId=all&&views.length>1?null:views[index].property_id;save();return true;}catch{d.remove();viewer=null;return false;}
 }
 function removeActions(){responseEpoch++;if(universalViewer){const d=universalViewer;universalViewer=null;if(d.open)d.close();else d.remove();}for(const el of feed.querySelectorAll('.wset-universal-actions,.wset-universal-card .wset-viewer-trigger,.wset-universal-fallback'))el.remove();pendingAnchor=null;closeViewer();if(comparisonViewer){const d=comparisonViewer;comparisonViewer=null;if(d.open)d.close();else d.remove();}activeJourney=null;for(const el of feed.querySelectorAll('.wset-assistant-journey'))el.remove();for(const el of feed.querySelectorAll('.wset-viewer-trigger,.wset-map-trigger'))el.remove();proposal?.remove();proposal=null;if(actions){actions.button.remove();for(const control of actions.controls)control.closest('label')?.remove();actions=null;}}
 function cardReferences(text,items,labels=copy){
  const lines=text.split('\n');const tail=lines.at(-1)||'';const prefix=labels[0]+': ';
  if(!tail.startsWith(prefix))return null;
  const raw=tail.slice(prefix.length);if(!/^\d{1,2}(?:, \d{1,2})*$/.test(raw))return null;
  const numbers=raw.split(', ').map(Number);
  if(numbers.length!==items.length||!numbers.length||new Set(numbers).size!==numbers.length||numbers.some(n=>n<1||n>10))return null;
  return {numbers,text:lines.slice(0,-1).join('\n').trimEnd()};
 }
 function comparisonTable(text,items,numbers,labels=copy){
  // Use the server's actual localized report values, never calculate €/m² in the UI.
  const lines=text.split('\n');if(lines[0]!==labels[1]+':'||!numbers||items.length<2)return null;
  const fields=[];
  for(let i=0;i<items.length;i++){
   const prefix=`${numbers[i]}. ${items[i].title} — `;
   if(!lines[1+i*2]?.startsWith(prefix))return null;
   const parts=lines[2+i*2]?.split(' · ').map(part=>{const at=part.indexOf(': ');return at>0?[part.slice(0,at),part.slice(at+2)]:null;});
   if(!parts||parts.length!==9||parts.some(p=>!p)||parts.at(-1)[0]!=='€/m²')return null;
   if(i&&parts.some((p,j)=>p[0]!==fields[0][j][0]))return null;
   fields.push(parts);
  }
  if(lines[1+2*items.length]!=='')return null;
  const wrapper=document.createElement('div');wrapper.className='wset-assistant-comparison';wrapper.tabIndex=0;wrapper.setAttribute('role','region');wrapper.setAttribute('aria-label',labels[1]);
  const table=document.createElement('table');const cap=document.createElement('caption');cap.textContent=labels[1];table.append(cap);
  const head=table.createTHead().insertRow();const blank=document.createElement('th');blank.scope='col';blank.textContent=labels[1];head.append(blank);
  for(let i=0;i<items.length;i++){const cell=document.createElement('th');cell.scope='col';cell.textContent=`${numbers[i]}. ${displayTitle(items[i].title, Object.keys(copies).find(k=>copies[k]===labels)||locale)}`;head.append(cell);}
  const body=table.createTBody();for(let j=0;j<fields[0].length;j++){const row=body.insertRow();const label=document.createElement('th');label.scope='row';label.textContent=fields[0][j][0];row.append(label);for(const col of fields)row.insertCell().textContent=col[j][1];}
  wrapper.append(table);return {wrapper,fields,summary:lines.slice(2+items.length*2).join('\n')};
 }
 function reportNumber(value){return typeof value==='string'&&/^(?:[0-9]+|[0-9]{1,3}(?: [0-9]{3})+)(?:,[0-9]{1,2})?$/.test(value)?Number(value.replaceAll(' ','').replace(',','.')):null;}
 function compactFinding(value,items,numbers){return items.reduce((text,item,i)=>text.replaceAll(`${numbers[i]}. ${item.title}`,`#${numbers[i]}`),value);}
 function createComparison(report,items,numbers,views,lang,onClosed,onProperty,onMap){
  const labels=copyFor(lang),ui=premiumFor(lang);const el=(tag,cls,text)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(text!==undefined)x.textContent=text;return x;};
  const button=(text,fn,cls)=>{const x=el('button',cls,text);x.type='button';x.addEventListener('click',fn);return x;};
  const d=el('dialog','wset-assistant-viewer wset-comparison-viewer');d.setAttribute('aria-label',labels[1]);
  const header=el('header','wset-viewer-header');const title=el('strong','',`${labels[1]} · ${items.length}`);const closeButton=button('×',()=>d.close(),'wset-viewer-close');closeButton.setAttribute('aria-label',viewerCopy[18]);header.append(title,closeButton);
  const tabs=el('div','wset-viewer-tabs');const content=el('div','wset-viewer-content');let tab='details',diff=false;
  const detailButton=button(labels[1],()=>{tab='details';render();});const adviceButton=button(ui[2],()=>{tab='findings';render();});tabs.append(detailButton,adviceButton);
  if(views.length&&views.some(v=>v.coordinates))tabs.append(button(mapCopy[0]+' ↗',()=>onMap(views), 'wset-comparison-map'));
  d.append(header,tabs,content);
  const summaries=report.summary.split('\n').filter(Boolean);
  function render(){content.replaceChildren();detailButton.setAttribute('aria-pressed',String(tab==='details'));adviceButton.setAttribute('aria-pressed',String(tab==='findings'));
   if(tab==='findings'){
    const list=el('div','wset-comparison-findings');for(const line of summaries){const i=line.indexOf(': ');if(i>0){const card=el('div','wset-comparison-finding');const value=el('p','',compactFinding(line.slice(i+2),items,numbers));value.title=line.slice(i+2);card.append(el('strong','',line.slice(0,i)),value);list.append(card);}else list.append(el('p','wset-comparison-note',line));}content.append(list);
    for(const v of views.filter(x=>x.advice)){const card=el('div','wset-comparison-finding');card.append(el('strong','',displayTitle(v.title,lang)),el('p','',v.advice));content.append(card);}return;
   }
   const toggle=el('label','wset-comparison-toggle');const check=el('input');check.type='checkbox';check.checked=diff;check.addEventListener('change',()=>{diff=check.checked;render();content.querySelector('input')?.focus();});toggle.append(check,el('span','',ui[1]));content.append(toggle);
   const wrapper=el('div','wset-assistant-comparison');wrapper.tabIndex=0;wrapper.setAttribute('role','region');wrapper.setAttribute('aria-label',labels[1]);const table=el('table');const head=table.createTHead().insertRow();const corner=el('th','',labels[1]);corner.scope='col';head.append(corner);
   items.forEach((item,i)=>{const th=el('th');th.scope='col';const view=views.find(v=>v.url===item.url);const cover=view?.images?.[0]||item.image;if(cover){const img=el('img','wset-comparison-image');img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';img.src=cover;img.addEventListener('error',()=>img.hidden=true,{once:true});th.append(img);}th.append(el('strong','',`${numbers[i]}. ${displayTitle(item.title,lang)}`));if(view?.reference)th.append(el('small','',view.reference));if(view)th.append(button(viewerCopy[0],()=>onProperty(views,views.indexOf(view)), 'wset-comparison-property'));else{const a=el('a','wset-comparison-property',viewerCopy[17]);a.href=item.url;th.append(a);}head.append(th);});
   const body=table.createTBody();const sameBasis=report.fields.every(f=>f[2][1]===report.fields[0][2][1])&&views.length===items.length&&views.every(v=>v.area_basis&&v.area_basis===views[0].area_basis);const valuesFor=j=>j===0?items.map(x=>x.price):j===1&&sameBasis?items.map(x=>x.sqm):j===7&&views.length===items.length?items.map(x=>views.find(v=>v.url===x.url)?.distance_beach_m):j===8?report.fields.map(f=>reportNumber(f[j][1])):null;
   for(let j=0;j<report.fields[0].length;j++){const vals=report.fields.map(f=>f[j][1]);if(diff&&new Set(vals).size===1)continue;const row=body.insertRow();const label=el('th','',report.fields[0][j][0]);label.scope='row';row.append(label);const numbersFor=valuesFor(j);const best=numbersFor?.every(x=>typeof x==='number'&&Number.isFinite(x))&&new Set(numbersFor).size>1?(j===1?Math.max(...numbersFor):Math.min(...numbersFor)):null;vals.forEach((v,i)=>{const cell=row.insertCell();cell.textContent=v;if(best!==null&&numbersFor[i]===best)cell.className='wset-comparison-best';});}
   wrapper.append(table);content.append(wrapper);for(const line of summaries.filter(x=>!x.includes(': ')))content.append(el('p','wset-comparison-note',line));
  }
  d.addEventListener('close',onClosed,{once:true});render();return d;
 }
 function renderUniversal(record,turn){
  const before=feed.lastElementChild,epoch=responseEpoch,can=()=>epoch===responseEpoch&&!busy,dialogs=typeof HTMLDialogElement!=='undefined'&&typeof HTMLDialogElement.prototype.showModal==='function';
  const modal=(mode,items,trigger,start=0)=>{if(!can()||typeof HTMLDialogElement==='undefined'||typeof HTMLDialogElement.prototype.showModal!=='function')return;if(universalViewer?.open)universalViewer.close();const d=universalDialog(turn,mode,items,()=>{d.remove();if(universalViewer===d)universalViewer=null;if(trigger?.isConnected)trigger.focus();},record.text,start,item=>{if(can()&&/^[1-9][0-9]{0,15}$/.test(item.id)){state.context.propertyId=item.id;save();}});universalViewer=d;host.append(d);try{d.showModal();}catch{d.remove();universalViewer=null;}};
  const lines=record.text.split('\n'),lead=lines.shift()||record.text;addText('system',turn.compare?copyFor(turn.lang)[1]:turn.items.length?lead:record.text);
  if(turn.items.length&&!turn.compare&&lines.join('\n').trim())feed.append(disclosure(uCopy(turn.lang)[7],uEl('p','wset-assistant-reasoning',lines.join('\n').trim())));
  if(turn.filters.length){const box=uEl('div','wset-assistant-criteria');for(const f of turn.filters)box.append(uEl('p','',`${(f.label||uLabel(f.field,turn.lang))} ${f.operator==='gte'?'≥':f.operator==='lte'?'≤':'='} ${uValue(f.value,f.unit,turn.lang)}`));feed.append(disclosure(toneFor(turn.lang)[6],box));}
  if(turn.items.length&&!turn.compare){const list=uEl('div','wset-card-list');const preview=(item,trigger)=>modal('preview',turn.items,trigger,turn.items.indexOf(item));for(const item of turn.items)list.append(universalCard(item,turn,dialogs?preview:null));feed.append(list);if(turn.items.length>3){let expanded=false;const b=uButton('',()=>{expanded=!expanded;update();},'wset-card-more');const update=()=>{Array.from(list.children).forEach((c,i)=>c.hidden=!expanded&&i>=3);b.textContent=expanded?premiumFor(turn.lang)[6]:`${premiumFor(turn.lang)[5]} (${turn.items.length})`;b.setAttribute('aria-expanded',String(expanded));};update();feed.append(b);}}
  const group=uEl('div','wset-universal-actions');const l=uCopy(turn.lang);for(const a of turn.offers){if(a.type==='navigate'||a.type==='enquiry'){const link=uLink(a.type==='navigate'?a.targets[0].url:a.targets[0].enquiryUrl,a.type==='navigate'?`${l[1]} · ${a.targets[0].title}`:l[2]);link.addEventListener('click',e=>{if(!can())e.preventDefault();});group.append(link);}else if(dialogs&&(a.type!=='preview'||turn.compare)){const label=a.type==='compare'?premiumFor(turn.lang)[0]:a.type==='map'?l[3]:l[0];group.append(uButton(label,e=>modal(a.type,a.targets,e.currentTarget)));}}
  for(const s of turn.sources){if(turn.offers.some(a=>a.type==='navigate'&&a.targets[0].id===s.id))continue;const a=uLink(s.url,s.title);a.addEventListener('click',e=>{if(!can())e.preventDefault();});group.append(a);}if(group.children.length)feed.append(group);
  if(turn.compare&&(typeof HTMLDialogElement==='undefined'||typeof HTMLDialogElement.prototype.showModal!=='function'))feed.append(disclosure(l[7],uEl('p','wset-assistant-reasoning',record.text)));
  const first=before?before.nextElementSibling:feed.firstElementChild;let node=first,i=0;while(node){node.classList.add('wset-response-arrive');if(i++>0)node.classList.add('wset-response-arrive-follow');node=node.nextElementSibling;}if(open)scrollToResponse(feed,first);else pendingAnchor=first;updateJump();
 }
 function renderResponse(record,interactive=false){
  if(record.typed){addText('system',record.typedSummary||record.text);if(record.typedSummary&&record.typedSummary!==record.text)feed.append(disclosure(uCopy(record.typedLocale)[7],uEl('p','wset-assistant-reasoning',record.text)));return;}
  const {properties:items,sources}=record;const labels=copyFor(record.presentationLocale);const views=interactive&&cfg.live&&!cfg.preview?normalizeViews(record.property_views,items):[];const refs=cardReferences(record.text,items,labels);const text=refs?.text??record.text;
  const before=feed.lastElementChild;const epoch=responseEpoch;const comparison=comparisonTable(text,items,refs?.numbers,labels);const lang=record.presentationLocale||locale;const ui=premiumFor(lang);
  if(comparison){
   const lead=addText('system',`${toneFor(lang)[9]} (${items.length})`);lead.classList.add('wset-response-heading');
   const box=document.createElement('div');box.className='wset-comparison-offer';const price=document.createElement('strong');const prices=items.map(x=>x.price);if(prices.length&&prices.every(x=>x!==null)){const low=Math.min(...prices),high=Math.max(...prices);price.textContent=low===high?money(low):`${money(low)} – ${money(high)}`;box.append(price);}
   const button=document.createElement('button');button.type='button';button.className='wset-assistant-compare-action';button.textContent=ui[0]+' ↗';button.addEventListener('click',()=>{
    if(busy||typeof HTMLDialogElement==='undefined'||typeof HTMLDialogElement.prototype.showModal!=='function')return;
    closeViewer();if(comparisonViewer?.open)comparisonViewer.close();const d=createComparison(comparison,items,refs.numbers,interactive&&epoch===responseEpoch?views:[],lang,()=>{d.remove();if(comparisonViewer===d)comparisonViewer=null;if(button.isConnected)button.focus();},(v,i)=>openViewer(v,i,d.querySelector('.wset-comparison-property')),v=>openViewer(v,0,d.querySelector('.wset-comparison-map'),'map',true));comparisonViewer=d;host.append(d);try{d.showModal();}catch{d.remove();comparisonViewer=null;}
   });box.append(button);feed.append(box);
  }
  else {
   // Separate the confirmed criteria lines from the response without interpreting them as facts locally.
   const blocks=text.split('\n\n');const criteria=[];while(blocks.length>1&&[labels[6]+': ',labels[7]+': '].some(h=>blocks.at(-1).startsWith(h)))criteria.unshift(blocks.pop());
   const phrasing=naturalResponse(blocks.join('\n\n'),lang,items.length>0);const message=addText('system',phrasing.lead);
   if(phrasing.detail){const content=document.createElement('p');content.className='wset-assistant-reasoning';content.textContent=phrasing.detail;feed.append(disclosure(toneFor(lang)[7],content));}
   if(criteria.length){const box=document.createElement('div');box.className='wset-assistant-criteria';for(const line of criteria){const p=document.createElement('p');const at=line.indexOf(': ');const label=document.createElement('strong');label.textContent=line.slice(0,at);const content=document.createElement('span');content.textContent=line.slice(at+2);p.append(label,content);box.append(p);}feed.append(disclosure(toneFor(lang)[6],box));}
  }
  const controls=[];const canSelect=!comparison&&interactive&&cfg.live&&refs&&items.length>=2;
  const cardList=document.createElement('div');cardList.className='wset-card-list';if(!comparison&&items.length)feed.append(cardList);
  for(let i=0;!comparison&&i<items.length;i++){
   const viewIndex=views.findIndex(v=>v.url===items[i].url);
   const body=addArticle(items[i],refs?.numbers[i],cardList,views[viewIndex],lang);
   if(viewIndex>=0&&typeof HTMLDialogElement!=='undefined'&&typeof HTMLDialogElement.prototype.showModal==='function'){const trigger=document.createElement('button');trigger.type='button';trigger.className='wset-viewer-trigger';trigger.textContent=viewerCopy[0];trigger.addEventListener('click',()=>{openViewer(views,viewIndex,trigger);});body.append(trigger);}
   if(canSelect){const label=document.createElement('label');label.className='wset-assistant-select';const check=document.createElement('input');check.type='checkbox';check.value=String(refs.numbers[i]);check.setAttribute('aria-label',`${labels[4]}: ${refs.numbers[i]}. ${items[i].title}`);label.append(check,document.createTextNode(labels[2]));body.append(label);controls.push(check);}
  }
  if(!comparison&&items.length>3){const more=document.createElement('button');more.type='button';more.className='wset-card-more';let expanded=false;const update=()=>{Array.from(cardList.children).forEach((c,i)=>{c.hidden=!expanded&&i>=3;});more.textContent=expanded?ui[6]:`${ui[5]} (${items.length})`;more.setAttribute('aria-expanded',String(expanded));};more.addEventListener('click',()=>{expanded=!expanded;update();});update();feed.append(more);}
  if(canSelect){const button=document.createElement('button');button.type='button';button.className='wset-assistant-compare-action';const update=()=>{const n=controls.filter(c=>c.checked).length;button.textContent=`${labels[2]} (${n})`;button.disabled=busy||n<2;button.hidden=n<2;};for(const c of controls)c.addEventListener('change',update);button.addEventListener('click',()=>{const selected=controls.filter(c=>c.checked).map(c=>c.value);if(selected.length>=2)submitQuestion(`${labels[2]} ${selected.join(' '+labels[3]+' ')}`);});actions={controls,button,update};feed.append(button);update();}
  if(!comparison&&views.length&&typeof HTMLDialogElement!=='undefined'&&typeof HTMLDialogElement.prototype.showModal==='function'){
   const mapButton=document.createElement('button');mapButton.type='button';mapButton.className='wset-viewer-trigger wset-map-trigger';mapButton.textContent=mapCopy[1];mapButton.addEventListener('click',()=>openViewer(views,0,mapButton,'map',true));feed.append(mapButton);
  }
  appendSources(sources);
  if(interactive&&cfg.live&&!cfg.preview){const j=normalizeJourney(record.journey);activeJourney=j;const group=createJourney(j,views,()=>!busy&&activeJourney===j,submitQuestion,()=>input.focus(),true);if(group)feed.append(group);}
  if(interactive&&cfg.live&&!cfg.preview){
   const action=record.map_requested?null:normalizeActions(record.actions,items)[0];
   if(action){
    const index=views.findIndex(v=>v.url===action.url);const preview=index>=0&&typeof HTMLDialogElement!=='undefined'&&typeof HTMLDialogElement.prototype.showModal==='function';
    const box=createActionOffer(action,()=>!busy&&proposal===box,()=>{save();if(preview&&!openViewer(views,index,box.querySelector('a')))location.assign(action.url);},()=>{if(proposal===box){box.remove();proposal=null;input.focus();}},preview);
    proposal=box;feed.append(box);
   }
  }
  if(interactive){const first=before?before.nextElementSibling:feed.firstElementChild;let node=first,i=0;while(node){node.classList.add('wset-response-arrive');if(i++>0)node.classList.add('wset-response-arrive-follow');node=node.nextElementSibling;}if(open)scrollToResponse(feed,first);else pendingAnchor=first;}updateJump();
 }
 function showResponse(response){removeActions();if(response.universal!==undefined){const turn=normalizeUniversal(response.universal);const record={role:'system',text:String(response.text||'').slice(0,12000),typed:true,typedSummary:turn?.compare?copyFor(turn.lang)[1]:turn?.items.length?String(response.text||'').split('\n')[0]:'',typedLocale:turn?.lang||locale};state.messages.push(record);state.messages=state.messages.slice(-30);save();if(turn)renderUniversal(record,turn);else addText('system',record.text);return;}const record={role:'system',text:String(response.text||'').slice(0,12000),properties:normalizeProperties(response.properties),sources:normalizeSources(response.sources),presentationLocale:Object.hasOwn(copies,response.journey?.locale)?response.journey.locale:locale};state.messages.push(record);state.messages=state.messages.slice(-30);save();renderResponse({...record,actions:normalizeActions(response.actions,record.properties),property_views:response.property_views,map_requested:response.map_requested===true,journey:response.journey},true);}
 function welcome(){
  if(state.messages.length)return;
  const introduction=document.createElement('div');introduction.className='wset-assistant-intro';
  const bubble=document.createElement('div');bubble.className='wset-assistant-welcome';
  const avatar=document.createElement('span');avatar.className='wset-assistant-welcome-avatar';avatar.textContent='✦';avatar.setAttribute('aria-hidden','true');paintIdentityAvatar(avatar);
  const text=document.createElement('p');text.textContent=(identity.welcome||(cfg.universalPresentation?.schema==='wset-assistant-presentation-v1'&&cfg.universalPresentation.adapter==='generic-business'?identityGreeting(locale):tr('welcome'))).replaceAll('{name}',name);
  bubble.append(avatar,text);introduction.append(bubble);
  const shortcuts=document.createElement('div');shortcuts.className='wset-assistant-suggestions';shortcuts.setAttribute('role','group');shortcuts.setAttribute('aria-label',tr('suggestions'));
  const hint=cfg.universalPresentation;const profiled=hint?.schema==='wset-assistant-presentation-v1'&&['real-estate','generic-business'].includes(hint.adapter);const generic=profiled&&hint.adapter==='generic-business';const caps=uCaps(hint?.capabilities);const labels=uCopy(locale);const defaults=generic?[caps.includes('website.services')?labels[10]:null,caps.includes('website.contact')?labels[11]:null,labels[12],caps.includes('catalogue.search')?labels[13]:null].filter(Boolean).map(x=>({label:x,message:x})):['shortcutProperties','shortcutPool','shortcutBudget','shortcutServices'].filter(key=>!profiled||caps.includes(key==='shortcutServices'?'website.services':'catalogue.search')).map(key=>({label:tr(key),message:tr(key)}));
  for(const choice of identity.shortcuts??defaults){
   const value=choice.message;const button=document.createElement('button');button.type='button';button.className='wset-assistant-suggestion';button.textContent=choice.label;
   button.disabled=!cfg.live;button.addEventListener('click',()=>submitQuestion(value));shortcuts.append(button);
  }
  introduction.append(shortcuts);feed.append(introduction);
 }
 function submitQuestion(value){
  const text=String(value||'').trim().slice(0,2000);if(!cfg.live||busy||!text)return;
  removeActions();feed.querySelector('.wset-assistant-intro')?.remove();
  state.messages.push({role:'user',text});state.messages=state.messages.slice(-30);save();addText('user',text);
  input.value='';input.focus();window.dispatchEvent(new CustomEvent('wset-assistant-send',{detail:{message:text}}));
 }
 function setThinking(active){
  if(!active){thinking?.remove();thinking=null;return;}
  if(thinking||!identity.typing)return;
  const bubble=document.createElement('div');bubble.className='wset-assistant-typing';
  bubble.setAttribute('role','status');bubble.setAttribute('aria-label',tr('thinking'));
  const words=document.createElement('span');words.className='wset-assistant-typing-label';words.textContent=tr('thinking');
  const dots=document.createElement('span');dots.className='wset-assistant-typing-dots';dots.setAttribute('aria-hidden','true');
  for(let i=0;i<3;i++){const dot=document.createElement('span');dot.className='wset-assistant-typing-dot';dots.append(dot);}
  bubble.append(words,dots);thinking=bubble;feed.append(bubble);feed.scrollTop=feed.scrollHeight;
 }
 function clearLocal(){
  setThinking(false);removeActions();
  state={open:true,messages:[],conversationId:null,context:{}};save();feed.replaceChildren();welcome();
  if(!cfg.live)addText('system',tr('noEngine'));
  input.value='';notice.textContent=cfg.live?'':tr('demo');notice.hidden=!!cfg.live;setBusy(false);
 }
 function setBusy(next){busy=!!next;submit.disabled=busy||!cfg.live;input.disabled=!cfg.live;input.readOnly=busy;for(const el of host.querySelectorAll('.wset-assistant-suggestion'))el.disabled=busy||!cfg.live;if(actions){for(const el of actions.controls)el.disabled=busy;actions.update();}}
 function setOpen(next){open=!!next;state.open=open;save();panel.hidden=!open;launcher.setAttribute('aria-expanded',String(open));
  if(open){previousFocus=document.activeElement;(input.disabled?clear:input).focus({preventScroll:true});if(pendingAnchor?.isConnected){scrollToResponse(feed,pendingAnchor);pendingAnchor=null;}updateJump();}
  else (previousFocus?.isConnected&&previousFocus!==document.body&&!panel.contains(previousFocus)?previousFocus:launcher).focus();
 }
 function setStatus(value){
  // Sending progress lives inside the chat, while real errors remain visible above it.
  notice.hidden=value==='ready'||value==='loading';
  notice.textContent=({loading:'',timeout:tr('unavailable'),error:tr('unavailable'),unavailable:tr('offline'),resetting:tr('resetting'),resetFailed:tr('resetFailed'),expired:copy[5],demo:tr('demo'),ready:''})[value]??tr('unavailable');
 }
 host.querySelector('#wset-assistant-heading').textContent=name;
 host.querySelector('.wset-assistant-subtitle').textContent=cfg.live?(identity.subtitle||tr('title')):tr('offline');
 notice.textContent=cfg.live?'':tr('demo');notice.hidden=!!cfg.live;
 if(!cfg.live){input.disabled=true;submit.disabled=true;}
 if(state.messages.length){for(const msg of state.messages){if(msg.role==='system')renderResponse({text:msg.text,properties:msg.properties||[],sources:msg.sources||[],presentationLocale:msg.presentationLocale,typed:msg.typed,typedSummary:msg.typedSummary,typedLocale:msg.typedLocale});else addText(msg.role,msg.text);}}else welcome();
 if(!cfg.live)addText('system',tr('noEngine'));
 launcher.addEventListener('click',()=>setOpen(!open));close.addEventListener('click',()=>setOpen(false));
 clear.addEventListener('click',()=>{
  // Direct, one-click clear. The PHP reset still runs before another message can be sent.
  if(clear.disabled)return;
  clearLocal();
  if(cfg.live){setBusy(true);setStatus('resetting');window.dispatchEvent(new CustomEvent('wset-assistant-reset-request'));}
 });
 panel.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();setOpen(false);}});
 input.addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();host.querySelector('form').requestSubmit();}});
 host.querySelector('form').addEventListener('submit',event=>{event.preventDefault();submitQuestion(input.value);});
 if(state.open){setOpen(true);feed.scrollTop=feed.scrollHeight;updateJump();}
 Object.defineProperty(window,'WSETAssistantUI',{configurable:false,value:Object.freeze({
  showResponse,
  showText:text=>showResponse({text,properties:[],sources:[]}),
  showProperties:items=>{for(const item of normalizeProperties(items))addArticle(item);},
  showSources:items=>appendSources(normalizeSources(items)),
  getContext:()=>{const selected=state.context.propertyId;const pageId=pageProperty(location.pathname,location.search);const mapId=mapPageProperty(location.pathname,location.search);const context={propertyId:selected||pageId||mapId||null,viewSource:selected?'viewer':pageId?'page':mapId?'map':null,page:location.pathname};return Object.freeze({language:document.documentElement.lang||cfg.locale,conversationId:state.conversationId,context});},
  setContext:({conversationId=null,propertyId=null}={})=>{if(conversationId===null||/^[a-zA-Z0-9_-]{1,120}$/.test(conversationId))state.conversationId=conversationId;state.context.propertyId=typeof propertyId==='string'&&/^[1-9][0-9]{0,15}$/.test(propertyId)?propertyId:null;save();},
  resetConversation:clearLocal,
  setStatus,
  setThinking,
  getResponsePacing:()=>identity.minResponseMs,
  setClearing:active=>{clear.disabled=!!active;},
  setBusy
 })});
})();
