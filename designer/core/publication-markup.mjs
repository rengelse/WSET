/** Tokenize literal publication markup. Never evaluate PHP or script contents.
 * Preserve text and attribute values; ignore comments and formatting inside tags.
 * This is a conservative source check, not an HTML5 browser parser. */
const voidTags=new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));
export function markupTokens(source,{stopAfterHead=false,document='(HTML)',phase='HTML-kontroll',diagnosticSource=source,parts=[]}={}){
 // Never include raw markup, attribute values or project secrets in IPC errors.
 // The literal PHP projection preserves offsets but not line endings.
 const failure=(message,offset,{name='',attr='',start=offset}={})=>{
  const part=parts.find(p=>offset>=p.start&&offset<p.end);
  const base=part?.start??0, original=diagnosticSource.slice(base,offset);
  const lines=original.split(/\r\n|\r|\n/),line=lines.length,column=lines.at(-1).length+1;
  const element=name?` | element: ${name}`:'';
  // Only report recognized HTML attribute names, not stray words parsed from broken values.
  const known=/^(?:src|srcset|alt|title|sizes|class|id|style|loading|decoding|width|height|href|type|rel|media|aria-label|referrerpolicy|fetchpriority)$/i;
  const previous=known.test(attr)?` | siste kjente attributt: ${attr}`:'';
  const kind=source[offset]==='"'?'dobbel anførsel':source[offset]==="'"?'enkel anførsel':source[offset]==='='?'likhetstegn':source[offset]==='/'?'skråstrek':source[offset]==='<'?'start på tagg':offset>=source.length?'slutt på dokument':'annet tegn';
  return Error(`${message} | trinn: ${phase} | fil: ${part?.name??document} | linje ${line}, kolonne ${column} | tegn: ${kind}${element}${previous} | taggposisjon: ${Math.max(0,start-base)}`);
 };
 const out=[];let i=0;
 while(i<source.length){
  if(source.startsWith('<!--',i)){const end=source.indexOf('-->',i+4);if(end<0)throw Error('Uavsluttet HTML-kommentar.');i=end+3;continue;}
  if(source[i]!=='<'){let end=source.indexOf('<',i);if(end<0)end=source.length;out.push({type:'text',value:source.slice(i,end),start:i,end});i=end;continue;}
  if(/^<!doctype\b/i.test(source.slice(i,i+10))){const end=source.indexOf('>',i);if(end<0)throw Error('Uavsluttet doctype.');i=end+1;continue;}
  const match=/^<(\/?)\s*([a-z][a-z0-9:_.-]*)/i.exec(source.slice(i));
  if(!match){out.push({type:'text',value:'<',start:i,end:i+1});i++;continue;}
  const start=i,name=match[2].toLowerCase(),closing=!!match[1];i+=match[0].length;const attrs=new Map();let self=false,lastAttr='';
  while(i<source.length){while(/\s/.test(source[i]||''))i++;
   if(source[i]==='>'){i++;break;}if(source.startsWith('/>',i)){self=true;i+=2;break;}
   const key=/^[^\s=<>/"']+/.exec(source.slice(i));if(!key)throw failure('Ugyldig HTML-attributt i '+name,i,{name,attr:lastAttr,start});const attr=key[0].toLowerCase();i+=key[0].length;while(/\s/.test(source[i]||''))i++;
   let value='',valueStart=i,valueEnd=i;
   if(source[i]==='='){i++;while(/\s/.test(source[i]||''))i++;const q=source[i];if(q==='"'||q==="'"){valueStart=++i;const end=source.indexOf(q,i);if(end<0)throw failure('Uavsluttet HTML-attributt.',i,{name,attr,start});value=source.slice(i,end);valueEnd=end;i=end+1;}else{valueStart=i;const m=/^[^\s>]+/.exec(source.slice(i));if(!m)throw failure('Tom HTML-attributtverdi.',i,{name,attr,start});value=m[0];i+=value.length;valueEnd=i;}}
   if(attrs.has(attr))throw failure('Duplisert HTML-attributt: '+attr,i,{name,attr,start});attrs.set(attr,{value,start:valueStart,end:valueEnd});if(/^(?:src|srcset|alt|title|sizes|class|id|style|loading|decoding|width|height|href|type|rel|media|aria-label|referrerpolicy|fetchpriority)$/i.test(attr))lastAttr=attr;
  }
  if(source[i-1]!=='>')throw failure('Uavsluttet HTML-tag.',i,{name,attr:lastAttr,start});
  const token={type:closing?'close':'open',name,attrs,start,end:i,self:self||voidTags.has(name)};out.push(token);
  // Preview head insertion needs no inspection of editor-only body markup.
  // Publication and resource-integrity checks retain strict full-document parsing.
  if(stopAfterHead&&closing&&name==='head')break;
  if(!closing&&!token.self&&['script','style','textarea','title','template','noscript'].includes(name)){
   const end=new RegExp('</'+name+'\\s*>','gi');end.lastIndex=i;const m=end.exec(source);if(!m)throw Error('Uavsluttet HTML-element: '+name);
   out.push({type:'raw',name,value:source.slice(i,m.index),start:i,end:m.index});out.push({type:'close',name,attrs:new Map(),start:m.index,end:end.lastIndex});i=end.lastIndex;
  }
 }
 return out;
}
export const attribute=(token,name)=>token?.attrs?.get(name)?.value||'';
export const hasClass=(token,name)=>attribute(token,'class').split(/\s+/).includes(name);
// Keep inactive references visible for duplicate/parity checks, but never count them as required assets.
export function browserAssets(tokens){
 // Native publication paths are canonical. A document-level base can silently
 // redirect otherwise correct relative module and site resources.
 if(tokens.some(t=>t.type==='open'&&t.name==='base'&&t.attrs.has('href')))throw Error('Publisering: base href er ikke tillatt i native dokumenter.');
 return tokens.filter(t=>t.type==='open'&&((t.name==='link'&&attribute(t,'rel').toLowerCase().split(/\s+/).includes('stylesheet'))||t.name==='script')).map(t=>{
 const kind=t.name==='link'?'css':'js',attr=kind==='css'?'href':'src',type=attribute(t,'type').trim().toLowerCase(),media=attribute(t,'media').trim().toLowerCase();
 const active=kind==='css'?(!t.attrs.has('disabled')&&!attribute(t,'rel').toLowerCase().split(/\s+/).includes('alternate')&&(!media||media==='all')&&(!type||type==='text/css')):(!t.attrs.has('nomodule')&&(!type||/^(?:module|(?:text|application)\/(?:java|ecma)script)$/.test(type)));
 const semantics=JSON.stringify([...t.attrs].filter(([k])=>k!==attr).map(([k,v])=>[k,v.value]).sort(([a],[b])=>a.localeCompare(b)));
 return {token:t,attr,value:attribute(t,attr),kind,active,semantics};
}).filter(a=>a.value);}
const origin='https://wset-publication.invalid';
export function assetLocation(value,document='index.html'){
 // PHP fragments are delivered under the property route, not under api/property/shell.
 const shell=/^api\/property\/shell\/([^/]+)\/(all|properties|developments)-(?:open|close)\.php$/.exec(document);
 const path=shell?`${shell[1]}/eiendommer/${shell[2]==='all'?'':shell[2]==='properties'?'boliger-til-salgs/':'nybygg/'}index.php`:document;
 if(/^[\s]*[a-z][a-z0-9+.-]*:|^[\s]*\/\//i.test(value))return null;
 if(/[\\&]|%(?:2f|5c|00)/i.test(value.split(/[?#]/)[0]))throw Error('Ugyldig lokal ressursreferanse: '+value);
 const u=new URL(value,origin+'/'+path);if(u.origin!==origin)return null;
 const key=decodeURIComponent(u.pathname).slice(1);return {key,url:u};
}
export function requiredAssetKind(path){return /\.css$/i.test(path)?'css':'js';}
export const canonicalTokens=tokens=>JSON.stringify(tokens.map(t=>t.type==='text'?['text',t.value.replace(/[\t\r\n ]+/g,' ')]:t.type==='raw'?['raw',t.name,t.value]:[t.type,t.name,[...t.attrs].map(([k,v])=>[k,v.value]).sort(([a],[b])=>a.localeCompare(b)),t.type==='open'?t.self:undefined]));
export function components(tokens,name,match){const result=[];for(let i=0;i<tokens.length;i++){const t=tokens[i];if(t.type!=='open'||t.name!==name||!match(t))continue;let depth=1,j=i+1;for(;j<tokens.length;j++){const n=tokens[j];if(n.name!==name)continue;if(n.type==='open'&&!n.self)depth++;if(n.type==='close'&&!--depth)break;}if(j===tokens.length)throw Error('Uavsluttet layoutkomponent: '+name);result.push(tokens.slice(i,j+1));}return result;}
