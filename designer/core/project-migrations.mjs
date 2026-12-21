import {fillOriginalDemoTranslations} from './furniture-catalog.mjs';
import {migrateLegacyLocales,entriesForSite} from '../engines/cbpm-astro-v1/lib/i18n-core.mjs';
import {propertyModuleIds} from '../engines/cbpm-astro-v1/lib/property-modules.mjs';
import websiteLocaleBasics from './website-locale-basics.json' with {type:'json'};
import websiteFullTexts from './website-locale-full-texts.json' with {type:'json'};
const nativeContactVariants={
 "ui.tell-us-a-little-about-the-property-and-what-you.de354102": {
  "no": "Fortell oss hva vi kan hjelpe deg med …",
  "en": "Tell us how we can help …",
  "es": "Cuéntanos cómo podemos ayudarte …",
  "de": "Wie können wir Ihnen helfen?",
  "fr": "Comment pouvons-nous vous aider ?",
  "sv": "Berätta hur vi kan hjälpa dig …",
  "nl": "Vertel ons hoe we kunnen helpen …"
 },
 "ui.describe-your-needs.096c52d9": {
  "no": "Din melding",
  "en": "Your message",
  "es": "Tu mensaje",
  "de": "Ihre Nachricht",
  "fr": "Votre message",
  "sv": "Ditt meddelande",
  "nl": "Uw bericht"
 },
 "ui.choose-a-service.f2d5e7b8": {
  "no": "Velg kategori",
  "en": "Choose a category",
  "es": "Selecciona una categoría",
  "de": "Kategorie wählen",
  "fr": "Choisir une catégorie",
  "sv": "Välj kategori",
  "nl": "Kies een categorie"
 },
 "ui.phone-whatsapp.d14d3883": {
  "no": "Telefon",
  "en": "Phone",
  "es": "Teléfono",
  "de": "Telefon",
  "fr": "Téléphone",
  "sv": "Telefon",
  "nl": "Telefoon"
 },
 "ui.lets-find-em-a-solution-em.5910ef6b": {
  "no": "Kontaktinformasjon",
  "en": "Contact information",
  "es": "Información de contacto",
  "de": "Kontaktinformationen",
  "fr": "Coordonnées",
  "sv": "Kontaktuppgifter",
  "nl": "Contactgegevens"
 },
 "ui.electrical-installations-refrigeration-systems-a.8547ec4a": {
  "no": "Elektriske installasjoner, kuldeanlegg og annet regulert arbeid skal utføres av kvalifiserte og registrerte fagfolk i tråd med gjeldende spanske krav.",
  "en": "Electrical installations, refrigeration systems and other regulated work require properly qualified and registered professionals under Spanish rules.",
  "es": "Las instalaciones eléctricas, sistemas de refrigeración y otros trabajos regulados deben realizarse por profesionales cualificados y registrados conforme a la normativa española.",
  "de": "Elektroinstallationen, Kälteanlagen und andere regulierte Arbeiten erfordern nach spanischen Vorschriften entsprechend qualifizierte und registrierte Fachkräfte.",
  "fr": "Les installations électriques, les systèmes frigorifiques et autres travaux réglementés nécessitent des professionnels dûment qualifiés et enregistrés selon la réglementation espagnole.",
  "sv": "Elinstallationer, kylsystem och andra reglerade arbeten kräver behöriga och registrerade yrkespersoner enligt spanska regler.",
  "nl": "Elektrische installaties, koelsystemen en andere gereglementeerde werkzaamheden vereisen volgens Spaanse regels bevoegde en geregistreerde vakmensen."
 },
 "ui.contact-live-submit": {
  "no": "Send melding",
  "en": "Send message",
  "es": "Enviar mensaje",
  "de": "Nachricht senden",
  "fr": "Envoyer le message",
  "sv": "Skicka meddelande",
  "nl": "Bericht versturen"
 },
 "ui.contact-live-intro": {
  "no": "Ta gjerne kontakt med oss.",
  "en": "Feel free to contact us.",
  "es": "No dudes en contactar con nosotros.",
  "de": "Nehmen Sie gerne Kontakt mit uns auf.",
  "fr": "N’hésitez pas à nous contacter.",
  "sv": "Kontakta oss gärna.",
  "nl": "Neem gerust contact met ons op."
 }
};
/** Non-destructive in-memory upgrades. Source revision remains based on the
 * unmodified file bytes; old projects are written only on explicit Save. */
export function migrateProjectForDesigner(site){
 const copy=migrateLegacyLocales(site);
 fillOriginalDemoTranslations(copy);
 // MAL-12 has eight source strings that deliberately differ from the shared engine.
 // Match the actual source pair rather than replacing custom text or other templates.
 for(const [key,variant] of Object.entries(nativeContactVariants)){
  if(site.i18n?.ui?.no?.[key]!==variant.no||site.i18n?.ui?.en?.[key]!==variant.en)continue;
  for(const code of ['de','fr','sv','nl'])if(!Object.hasOwn(site.i18n?.ui?.[code]||{},key))copy.i18n.ui[code][key]=variant[code];
 }
 // Website language roster is project data, independent of the editor UI and
 // external XML providers. Do not add, activate, disable, reorder or remove
 // languages here. Preserve historical migration markers if already present.
 // Standard navigation labels and essential site controls for all 11 languages.
 // Only first-time seeds, never overwrite editor choices or business copy.
 // UI language of Web Designer is independent of this website data.
 if(!copy.websiteLocaleBasicsInstalled){
  const builtInNames={home:'Home',services:'Services',rental:'Rentals & care',projects:'Projects',reviews:'Testimonials',about:'About us',contact:'Contact',properties:'Properties'};
  for(const [code,preset] of Object.entries(websiteLocaleBasics)){
   if(!copy.languages.some(l=>l.code===code))continue;
   for(const page of copy.sitePages||[]){
    if(!Object.hasOwn(builtInNames,page.id)||page.title?.en!==builtInNames[page.id])continue;
    if(!Object.hasOwn(page.title,code))page.title[code]=preset.navigation[page.id]||'';
   }
   copy.i18n??={version:1,ui:{}};copy.i18n.ui??={};copy.i18n.ui[code]??={};
   for(const [key,value] of Object.entries(preset.ui))if(!copy.i18n.ui[code][key])copy.i18n.ui[code][key]=value;
  }
  copy.websiteLocaleBasicsInstalled=true;
 }

 // All built-in Mal 01 UI copy and *unchanged sample content* now have
 // human-authored translations in the eight extra REDsp locales. Never replace
 // editor overrides and never translate customized company text implicitly.
 if(!copy.websiteLocaleFullTextsInstalled){
  copy.i18n??={version:1,ui:{}};copy.i18n.ui??={};
  for(const [code,translations] of Object.entries(websiteFullTexts.ui)){
   if(!copy.languages.some(l=>l.code===code))continue;
   copy.i18n.ui[code]??={};
   for(const [key,value] of Object.entries(translations)){
    const source=websiteFullTexts.uiSource[key];
    if(source && copy.i18n.ui.no?.[key]===source.no && copy.i18n.ui.en?.[key]===source.en &&
       !copy.i18n.ui[code][key])copy.i18n.ui[code][key]=value;
   }
  }
  for(const entry of entriesForSite(copy)){
   const source=websiteFullTexts.contentSource[entry.key];
   if(!source)continue;
   const value=entry.index===undefined?entry.object[entry.field]:entry.object[entry.index];
   if(!value||typeof value!=='object'||value.no!==source.no||value.en!==source.en)continue;
   const translated={...value};
   for(const [code,messages] of Object.entries(websiteFullTexts.content)){
    if(!copy.languages.some(l=>l.code===code))continue;
    if(!translated[code]&&messages[entry.key])translated[code]=messages[entry.key];
   }
   if(entry.index===undefined)entry.object[entry.field]=translated;
   else entry.object[entry.index]=translated;
  }
  copy.websiteLocaleFullTextsInstalled=true;
 }

 const used=new Set();
 (copy.reviews||[]).forEach((review,i)=>{
  let id=review.id;
  if(typeof id!=='string'||!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(id)||used.has(id)){
   let n=i+1;while(used.has(`review-${n}`))n++;
   id=`review-${n}`;
  }
  review.id=id;used.add(id);
 });
 copy.team??=[];
 copy.media??={items:[]};
 copy.templateTexts??={};
 copy.propertyModules??={};
 // Preserve the old parent default for projects that predate the page, before normalizing categories.
 const legacyPropertyPageEnabled=propertyModuleIds.some(id=>copy.propertyModules[id]?.enabled===true);
 for(const id of propertyModuleIds){
  const module=copy.propertyModules[id]??={showInNavigation:true,labels:{}};
  if(module.visibilityExplicit!==true)module.enabled=true;
 }
 if(!copy.sitePages.some(p=>p.id==='properties')){
  const enabled=legacyPropertyPageEnabled;
  copy.sitePages.push({id:'properties',slug:'eiendommer',enabled,showInNavigation:true,order:Math.max(0,...copy.sitePages.map(p=>p.order??0))+10,title:{no:'Eiendommer',en:'Properties',es:'Inmuebles'},sections:[]});
 }
 return copy;
}
