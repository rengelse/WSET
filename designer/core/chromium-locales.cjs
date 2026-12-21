'use strict';
// Chromium UI resources only; never use this list for website content languages.
const CHROMIUM_LOCALES=Object.freeze(['en-US','nb','es']);
function chromiumLocale(value){
 const language=String(value??'').trim().toLowerCase().replaceAll('_','-').split('-')[0];
 if(['no','nb','nn'].includes(language))return 'nb';
 if(language==='es')return 'es';
 return 'en-US';
}
function configureChromiumLocale(app){
 let requested=app.commandLine.getSwitchValue('lang');
 if(!requested){try{requested=app.getPreferredSystemLanguages()[0];}catch{ /* available before ready on supported Electron versions */ }}
 if(!requested)requested=Intl.DateTimeFormat().resolvedOptions().locale;
 const locale=chromiumLocale(requested);
 app.commandLine.appendSwitch('lang',locale);
 return locale;
}
module.exports={CHROMIUM_LOCALES,chromiumLocale,configureChromiumLocale};
