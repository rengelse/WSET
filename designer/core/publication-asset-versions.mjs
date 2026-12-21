/** Version template-owned directly linked assets after all normal publication mutations.
 * Preserve original URL path, application query parameters, fragment, asset bytes and PHP code.
 * Legacy Security 1.6 retains its original asset handling; audit-only releases use the host.
 * Transitive CSS/JS references are not rewritten by this direct-entrypoint check. */
import {createHash} from 'node:crypto';
import {markupTokens,browserAssets,assetLocation} from './publication-markup.mjs';
import {literalMarkup} from './universal-website-assets.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const owned=/^assets\/(?:[A-Za-z0-9_.-]+\/)*[A-Za-z0-9_.-]+\.(?:css|js|mjs)$/i;
function refs(source,name){
 const literal=name.endsWith('.php')?literalMarkup(source):source;if(literal===null)throw Error('Ressursversjonering: uleselig PHP-dokument.');
 const out=[];for(const a of browserAssets(markupTokens(literal,{document:name,phase:'Ressursversjonering',diagnosticSource:source}))){const location=assetLocation(a.value,name);if(!location||!owned.test(location.key))continue;
  const {start,end}=a.token.attrs.get(a.attr);out.push({key:location.key,value:a.value,start,end});
 }return out;
}
function versioned(value,digest){
 // Preserve raw parameter spellings/encoding and URL path. Recognize the HTML
 // ampersand encodings, but do not round-trip application parameters via URLSearchParams.
 // Keep the fragment's original HTML escaping. A numeric ampersand escape
 // contains a hash character, but is not a URL fragment delimiter.
 const delimiters=/&(?:amp;|#0*38;|#x0*26;)|&(?:#[0-9]+;|#x[0-9a-f]+;|[a-z][a-z0-9]+;)|#/gi;
 let hash=-1,m;while((m=delimiters.exec(value))){if(m[0]==='#'){hash=m.index;break;}if(!/^&(?:amp;|#0*38;|#x0*26;)$/i.test(m[0]))throw Error('Ressursversjonering: URL må bruke prosentkoding for øvrige HTML-entiteter.');}
 const fragment=hash<0?'':value.slice(hash),head=hash<0?value:value.slice(0,hash),q=head.indexOf('?');
 const path=q<0?head:head.slice(0,q),query=q<0?'':head.slice(q+1).replace(/&(?:amp;|#0*38;|#x0*26;)/gi,'&');
 const parts=query?query.split('&'):[];
 const keep=parts.filter(p=>{const key=p.split('=',1)[0];try{return decodeURIComponent(key.replace(/\+/g,' '))!=='wsetv';}catch{throw Error('Ressursversjonering: ugyldig queryparameter.');}});
 return path+'?'+[...keep,'wsetv='+digest].join('&amp;')+fragment;
}
function document(name){return name.endsWith('.html')||/^(?:api\/property\/shell\/[^/]+\/.+-(?:open|close)\.php|[^/]+\/.+\/(?:index|pakke)\.php)$/.test(name);}
export function versionPublicationAssets(pub,manifest){
 let count=0;const pending=[];
 for(const [name,bytes] of pub){if(!document(name))continue;const source=bytes.toString('utf8');let next=source;
  for(const r of refs(source,name).reverse()){const asset=pub.get(r.key);if(!asset?.length)throw Error('Ressursversjonering: mangler /'+r.key+' i '+name);const url=versioned(r.value,sha(asset));if(r.value!==url){next=next.slice(0,r.start)+url+next.slice(r.end);count++;}}
  if(next!==source)pending.push([name,Buffer.from(next)]);
 }
 // Validate the entire package before mutating any document or manifest entry.
 for(const [name,b] of pending){pub.set(name,b);manifest.files[name]=sha(b);}
 if(count&&pub.has('cbpm-publication-manifest.json'))pub.set('cbpm-publication-manifest.json',Buffer.from(JSON.stringify(manifest,null,2)+'\n'));
 return count;
}
export function verifyPublicationAssetVersions(pub){let count=0;for(const [name,bytes] of pub){if(!document(name))continue;for(const r of refs(bytes.toString('utf8'),name)){const asset=pub.get(r.key);if(!asset?.length||r.value!==versioned(r.value,sha(asset)))throw Error('Ressursversjonering: feil kontrollsum i '+name+': /'+r.key);count++;}}return count;}
