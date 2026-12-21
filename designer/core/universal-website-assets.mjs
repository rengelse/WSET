import {markupTokens,browserAssets,assetLocation} from './publication-markup.mjs';
/** Shared public browser asset contract; no desktop execution or PHP evaluation. */
export function moduleAssetTags(manifest){
 const base=`/assets/wset-modules/${manifest.id}/`;
 return manifest.assets.map(n=>n.endsWith('.css')?`<link rel="stylesheet" href="${base+n.slice(7)}">`:`<script defer src="${base+n.slice(7)}"></script>`);
}
// Locate literal HTML outside PHP code. Do not attempt to transform PHP-generated
// strings or heredocs. Templates emitting these must supply a literal HTML head.
export function literalMarkup(source){
 let offset=0,out='';
 while(offset<source.length){
  const start=source.indexOf('<?',offset);if(start<0)return out+source.slice(offset);
  out+=source.slice(offset,start);
  let i=start+2,quote='',closed=false;
  for(;i<source.length;i++){
   const c=source[i],n=source[i+1];
   if(quote){if(c==='\\'){i++;continue;}if(c===quote)quote='';continue;}
   if(c==='?'&&n==='>'){i+=2;closed=true;break;}
   if(c==='"'||c==="'"||c==='`'){quote=c;continue;}
   if(source.startsWith('<<<',i)){
    const head=/^<<<[ \t]*(?:'([A-Za-z_][A-Za-z0-9_]*)'|"([A-Za-z_][A-Za-z0-9_]*)"|([A-Za-z_][A-Za-z0-9_]*))[ \t]*\r?\n/.exec(source.slice(i));
    if(!head)return null;const label=head[1]||head[2]||head[3];const end=new RegExp('^[ \t]*'+label+'(?=[;,)\\]\\s]|$)','gm');end.lastIndex=i+head[0].length;const m=end.exec(source);if(!m)return null;i=m.index+m[0].length-1;continue;
   }
   if(c==='/'&&n==='*'){const end=source.indexOf('*/',i+2);if(end<0)return null;i=end+1;continue;}
   if((c==='/'&&n==='/')||(c==='#'&&n!=='[')){while(i+1<source.length&&source[i+1]!=='\n'&&source[i+1]!=='\r'&&!source.startsWith('?>',i+1))i++;}
  }
  if(!closed)return out+' '.repeat(source.length-start);out+=' '.repeat(i-start);offset=i;
 }
 return out;
}
export function injectModuleHead(html,tags,{php=false,document='index.html',preview=false}={}){
 if(!tags.length)return html;
 const markup=php?literalMarkup(html):html;if(markup===null)return null;
 const tokens=markupTokens(markup,{stopAfterHead:preview&&!php,document,phase:preview?'Preview – modulinnsetting':'Publisering – modulinnsetting',diagnosticSource:html}),open=tokens.find(t=>t.type==='open'&&t.name==='head'),close=tokens.find(t=>t.type==='close'&&t.name==='head');
 if(!open||!close||open.end>close.start)return null;
 const existing=browserAssets(tokens.filter(t=>t.start>=open.end&&t.end<=close.start));
 const insert=tags.filter(tag=>{const a=browserAssets(markupTokens(tag))[0];if(!a?.active)throw Error('Ugyldig modulressurs.');const key=assetLocation(a.value,document)?.key;
  const matches=existing.filter(x=>assetLocation(x.value,document)?.key===key);
  if(matches.length&&(matches.length!==1||!matches[0].active||matches[0].kind!==a.kind))throw Error('Ugyldig eller duplisert modulressurs: '+a.value);
  return !matches.length;
 }).join('');
 return insert?html.slice(0,close.start)+insert+html.slice(close.start):html;
}
