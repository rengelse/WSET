/** Official schema validation, separate from the existing WSET business rules.
 * The schema is retrieved only from Kyero's documented HTTPS URL, never from a feed. */
import {createHash} from 'node:crypto';
import {parsePropertyFeed,MAX_PROPERTY_XML_BYTES} from './property-xml.mjs';
import {fetchFeedBytes} from './xml-http.mjs';
export const KYERO_XSD_URL='https://feeds.kyero.com/assets/kyeroV3.0.xsd';
let cached=null;
async function officialSchema(){
 if(cached&&Date.now()-cached.at<86400000)return cached;
 let bytes;try{bytes=await fetchFeedBytes(KYERO_XSD_URL);}catch{throw Error('Kunne ikke hente offisielt Kyero XSD-skjema. Ingen XML-data er endret.');}
 if(bytes.length>256*1024)throw Error('Ugyldig størrelse på Kyero XSD.');
 const schema=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
 if(!/<xs:schema\b/.test(schema)||/<!(?:DOCTYPE|ENTITY)\b|schemaLocation\s*=|<\w+:(?:include|import|redefine|override)\b/i.test(schema))throw Error('Kyero XSD har ukjent eller ekstern struktur.');
 cached={schema,at:Date.now(),sha256:createHash('sha256').update(bytes).digest('hex')};return cached;
}
async function validator(){try{return (await import('xmllint-wasm')).validateXML;}catch{throw Error('XSD-motoren mangler. Installer prosjektets npm-avhengigheter og bygg WSET på nytt.');}}
export async function validateOfficialKyero(bytes,{loadSchema=officialSchema,loadValidator=validator}={}){
 if(!Buffer.isBuffer(bytes)||bytes.length>MAX_PROPERTY_XML_BYTES)throw Error('Ugyldig XML-størrelse.');
 const xml=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
 if(/<!\s*(?:DOCTYPE|ENTITY)/i.test(xml))throw Error('DOCTYPE og ENTITY er ikke tillatt.');
 const {schema,sha256}=await loadSchema(),validate=await loadValidator();let result;
 try{result=await validate({xml:[{fileName:'feed.xml',contents:xml}],schema:[{fileName:'kyero.xsd',contents:schema}]});}catch{throw Error('XSD-motoren kunne ikke fullføre kontrollen. Ingen XML-data er endret.');}
 if(result?.valid!==true){const lines=[...new Set((result?.errors||[]).map(e=>e?.loc?.lineNumber).filter(n=>Number.isSafeInteger(n)&&n>0))].slice(0,8);throw Error('XML avvist av offisielt Kyero XSD.'+(lines.length?' Linjer: '+lines.join(', ')+'.':'')+' Ingen XML-data er endret.');}
 return {validation:'Kyero XSD + WSET-regler',schemaSha256:sha256};
}

/** Validate supplier input against its actual contract. RedSP XSD was not supplied. */
export async function validateSupplierFeed(bytes,options={}){
 if(!Buffer.isBuffer(bytes)||bytes.length>MAX_PROPERTY_XML_BYTES)throw Error('Ugyldig XML-størrelse.');
 const parsed=parsePropertyFeed(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 if(parsed.format==='kyero-3')return {...await validateOfficialKyero(bytes,options),format:parsed.format};
 return {format:parsed.format,validation:parsed.format.toUpperCase()+' – WSET struktur- og feltkontroll (leverandør-XSD ikke tilgjengelig)',schemaSha256:null};
}
