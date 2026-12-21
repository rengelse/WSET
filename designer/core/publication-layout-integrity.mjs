/** Read-only verification of delivered documents, including literal PHP shells.
 * Does not execute PHP, patch the layout or claim computed-style parity. */
import {literalMarkup} from './universal-website-assets.mjs';
import {markupTokens,attribute,hasClass,browserAssets,assetLocation,requiredAssetKind,canonicalTokens,components} from './publication-markup.mjs';
function component(tokens,tag,name,path){
 const matches=components(tokens,tag,t=>hasClass(t,name));
 if(matches.length!==1)throw Error(`Felles layout: forventet nøyaktig én ${tag}.${name} i ${path}, fant ${matches.length}.`);
 return matches[0];
}
function inspect(source,path,phase,parts=[]){
 const literal=path.endsWith('.php')?literalMarkup(source):source;if(literal===null)throw Error('Felles layout: uleselig PHP-dokument '+path);
 const tokens=markupTokens(literal,{document:path,phase,diagnosticSource:source,parts}),header=component(tokens,'header','site-header',path),footer=component(tokens,'footer','footer',path);
 const brands=components(header,'a',t=>attribute(t,'data-brand-placement')||hasClass(t,'brand')||hasClass(t,'brand-native'));
 if(!brands.length)throw Error('Felles layout: mangler headeridentitet i '+path);
 const placements=brands.map(a=>attribute(a[0],'data-brand-placement')).filter(Boolean);
 if(placements.length&&new Set(placements).size!==placements.length)throw Error('Felles layout: duplisert logoplassering i '+path);
 const assets=new Map(),seen=new Set();for(const a of browserAssets(tokens)){const location=assetLocation(a.value,path);if(!location)continue;const key='/'+location.key;if(seen.has(key))throw Error('Felles layout: duplisert ressurs '+key+' i '+path);seen.add(key);if(a.active&&a.kind===requiredAssetKind(key))assets.set(key,a.kind);}
 const navigation=JSON.stringify(components(header,'nav',()=>true).map(nav=>components(nav,'a',()=>true).map(a=>[attribute(a[0],'href'),a.filter(t=>t.type==='text').map(t=>t.value.replace(/[\t\r\n ]+/g,' ')).join('')])));
 return {footer:canonicalTokens(footer),brands:JSON.stringify(brands.map(canonicalTokens)),navigation,assets};
}
export function verifyFinalPublicationLayout(files,routes,{staticModules=[],dynamicModules=[],checkNamedAssets=true,furnitureDynamic=true,propertyShells=[],phase='Layoutkontroll'}={}){
 for(const {locale,id} of propertyShells)for(const part of ['open','close']){const name=`api/property/shell/${locale}/${id}-${part}.php`;if(!files.get(name)?.length)throw Error('Felles layout: mangler '+name);}
 const documents=[],references=new Map();
 for(const {locale,page,slug} of routes){const php=furnitureDynamic&&page==='furniture';const name=slug+'/index.'+(php?'php':'html');const bytes=files.get(name);if(!bytes)throw Error('Felles layout: mangler '+name);const doc={locale,name,php,...inspect(bytes.toString('utf8'),name,phase)};documents.push(doc);if(page==='home')references.set(locale,doc);if(php){const detail=slug+'/pakke.php';if(!files.has(detail))throw Error('Felles layout: mangler '+detail);documents.push({locale,name:detail,php:true,...inspect(files.get(detail).toString('utf8'),detail,phase)});}}
 for(const [name,bytes] of files){const m=/^api\/property\/shell\/([^/]+)\/(.+)-open\.php$/.exec(name);if(!m)continue;const close=name.replace(/-open\.php$/,'-close.php');if(!files.has(close))throw Error('Felles layout: mangler '+close);const first=bytes.toString('utf8'),last=files.get(close).toString('utf8');documents.push({locale:m[1],name,php:true,...inspect(first+last,name,phase,[{name,start:0,end:first.length},{name:close,start:first.length,end:first.length+last.length+1}])});}
 for(const [name] of files){if(/^api\/property\/shell\/[^/]+\/.+-close\.php$/.test(name)&&!files.has(name.replace(/-close\.php$/,'-open.php')))throw Error('Felles layout: mangler åpningsfragment for '+name);}
 for(const doc of documents){const ref=references.get(doc.locale);if(!ref)throw Error('Felles layout: mangler forside for '+doc.locale);if(doc.footer!==ref.footer)throw Error('Felles layout: footer avviker i '+doc.name);if(doc.brands!==ref.brands)throw Error('Felles layout: headerlogo avviker i '+doc.name);if(doc.navigation!==ref.navigation)throw Error('Felles layout: navigasjon avviker i '+doc.name);
  if(checkNamedAssets){for(const asset of ['/assets/css/styles.css','/assets/js/site.js',...dynamicModules,...(!doc.php?staticModules:[])]){if(!ref.assets.has(asset)||!doc.assets.has(asset)||!files.get(asset.slice(1))?.length)throw Error('Felles layout: manglende felles ressurs '+asset+' i '+doc.name);}}
 }
 return documents.length;
}

/** Verify the actual transformation against the pre-protection document resources.
 * Security can rename or bundle resources in static HTML, but PHP keeps aliases. */
export function verifyProtectedResourceParity(before,after,report={}){
 const mapping=report.assets||{},bundles=Array.isArray(report.bundles)?report.bundles:[];
 const documents=[...before.keys()].filter(n=>n.endsWith('.html')||/^(?:api\/property\/shell\/[^/]+\/.+-(?:open|close)\.php|[^/]+\/.+\/(?:index|pakke)\.php)$/.test(n));
 function refs(map,n){const bytes=map.get(n);if(!bytes)throw Error('Website Security: dokument mangler '+n);const markup=n.endsWith('.php')?literalMarkup(bytes.toString('utf8')):bytes.toString('utf8');if(markup===null)throw Error('Website Security: uleselig dokument '+n);
  return browserAssets(markupTokens(markup,{document:n,phase:'Website Security – ressursparitet',diagnosticSource:bytes.toString('utf8')})).map(a=>{const location=assetLocation(a.value,n);if(!location)return {key:a.value,semantics:a.semantics,active:a.active,kind:a.kind,query:''};const key=location.key;if(!map.get(key)?.length)throw Error('Website Security: manglende ressurs '+key+' i '+n);return {key,semantics:a.semantics,active:a.active,kind:a.kind,query:location.url.search+location.url.hash};});
 }
 const equivalent=(a,b)=>a.kind===b.kind&&a.active===b.active&&a.semantics===b.semantics&&a.query===b.query;
 for(const n of documents){const old=refs(before,n),next=refs(after,n);let i=0,j=0;while(i<old.length&&j<next.length){if((old[i].key===next[j].key||mapping[old[i].key]===next[j].key)&&equivalent(old[i],next[j])){i++;j++;continue;}
  const bundle=bundles.find(b=>b.output===next[j].key&&Array.isArray(b.sources)&&b.sources.length>0&&b.sources.every((source,k)=>old[i+k]?.key===source&&equivalent(old[i+k],next[j])));if(!bundle)break;i+=bundle.sources.length;j++;
 }if(i!==old.length||j!==next.length)throw Error('Website Security: ressursrekkefølge eller innlasting avviker i '+n);}
 return documents.length;
}

// Explicit expected shells from the project contract, never inferred from existing output.
import {propertyPageEnabled,enabledPropertyModules} from '../engines/cbpm-astro-v1/lib/property-modules.mjs';
export function expectedPropertyShells(site){return propertyPageEnabled(site)?(site.languages||[]).filter(l=>l.enabled!==false).flatMap(l=>['all',...enabledPropertyModules(site).map(m=>m.id)].map(id=>({locale:l.code,id}))):[];}
