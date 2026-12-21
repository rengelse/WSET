/** Host-owned, opt-in static search metadata. No module code, network, private
 * resources, arbitrary paths or PHP rewriting. Only declared public routes. */
import {planFurnitureSearch} from './furniture-search-publication.mjs';
import {markupTokens,attribute} from './publication-markup.mjs';
const esc=s=>s.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/'/g,'&apos;');
export function searchOrigin(value){
 let u;try{u=new URL(value);}catch{throw Error('SEO: registrer et gyldig HTTPS-domene.');}
 if(typeof value!=='string'||value!==u.origin&&value!==u.origin+'/'||u.protocol!=='https:'||u.port||u.username||u.password||!/^([a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*$/i.test(u.hostname)||/\.(?:local|localhost|test|invalid|example|internal|onion)$/i.test(u.hostname))throw Error('SEO: bruk offentlig HTTPS-opprinnelse uten sti, port eller parametere.');
 return u.origin;
}
const routePath=slug=>{
 if(typeof slug!=='string'||!slug||slug.length>500||slug.split('/').some(p=>!p||p==='.'||p==='..'||!/^[\p{L}\p{N}_-]+$/u.test(p)))throw Error('SEO: ugyldig publisert rute.');
 return '/'+slug.split('/').map(encodeURIComponent).join('/')+'/';
};
const decode=s=>s.replace(/&(?:amp|quot|apos|lt|gt|#39|#x27|#\d+|#x[0-9a-f]+);/gi,m=>{const named={amp:'&',quot:'"',apos:"'",lt:'<',gt:'>'};const k=m.slice(1,-1).toLowerCase();if(k in named)return named[k];const n=k.startsWith('#x')?parseInt(k.slice(2),16):Number(k.slice(1));return n>0&&n<=0x10ffff&&!(n>=0xd800&&n<=0xdfff)?String.fromCodePoint(n):m;});
const jsonScript=v=>JSON.stringify(v).replace(/[<>&\u2028\u2029]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
function staticHead(tokens,head,route,pub,html){
 const title=decode(tokens.find(t=>t.type==='raw'&&t.name==='title')?.value||'').trim();
 const desc=decode(attribute(head.find(t=>t.name==='meta'&&attribute(t,'name').toLowerCase()==='description'),'content')).trim();
 const has=p=>head.some(t=>t.name==='meta'&&attribute(t,'property').toLowerCase()===p);
 const props={'og:type':'website','og:url':route.url,'og:title':title,'og:description':desc};
 // Select only an existing, same-origin image from the actual page; no invented URLs.
 if(!has('og:image')){const images=markupTokens(html,{document:route.file,phase:'SEO metadata'}).filter(t=>t.type==='open'&&t.name==='img'&&attribute(t,'alt').trim());for(const t of images){try{const u=new URL(decode(attribute(t,'src')),route.url);if(u.origin===new URL(route.url).origin&&/\.(?:jpg|jpeg|png|webp|gif)$/i.test(u.pathname)&&pub.has(decodeURIComponent(u.pathname).slice(1))){props['og:image']=u.href;break;}}catch{}}}
 let tags=Object.entries(props).filter(([k,v])=>v&&!has(k)).map(([k,v])=>`<meta property="${k}" content="${esc(v)}">`).join('');
 if(!head.some(t=>t.name==='script'&&attribute(t,'type').toLowerCase()==='application/ld+json')){const data={'@context':'https://schema.org','@type':'WebPage','@id':route.url+'#webpage',url:route.url,inLanguage:route.locale,...(title?{name:title}:{}),...(desc?{description:desc}:{})};tags+='<script type="application/ld+json">'+jsonScript(data)+'</script>';}
 return {tags,desc};
}
function rewriteHead(html,route,alternates,{excluded=false,staticMetadata=false,pub,validation}={}){
 // Reject ambiguous source rather than applying broad string replacements.
 if(html.includes('<?'))throw Error('SEO: PHP i statisk dokument er ikke støttet.');
 const tokens=markupTokens(html,{stopAfterHead:true,document:route.file,phase:'SEO'});
 const open=tokens.filter(t=>t.type==='open'&&t.name==='head'),close=tokens.filter(t=>t.type==='close'&&t.name==='head');
 if(open.length!==1||close.length!==1||open[0].end>close[0].start)throw Error('SEO: mangler entydig head: '+route.file);
 const head=tokens.filter(t=>t.type==='open'&&t.start>=open[0].end&&t.end<=close[0].start);
 const robots=head.filter(t=>t.name==='meta'&&attribute(t,'name').toLowerCase()==='robots');
 if(robots.length>1)throw Error('SEO: duplisert robots-meta: '+route.file);
 // Explicit production opt-in replaces only the generic indexing directives,
 // retaining independent directives such as nosnippet/noarchive.
 const directives=robots.length?attribute(robots[0],'content').split(',').map(x=>x.trim()).filter(Boolean):[];
 const keep=directives.filter(x=>! /^(?:noindex|nofollow|index|follow|none|all)$/i.test(x));
 const remove=head.filter(t=>t===robots[0]||t.name==='link'&&(attribute(t,'rel').toLowerCase().split(/\s+/).includes('canonical')||attribute(t,'rel').toLowerCase().split(/\s+/).includes('alternate')&&t.attrs.has('hreflang')));
 let insert=`<meta name="robots" content="${esc([...(excluded?['noindex','follow']:['index','follow']),...keep].join(','))}">`+(excluded?'':`<link rel="canonical" href="${esc(route.url)}">`+alternates.map(a=>`<link rel="alternate" hreflang="${esc(a.locale)}" href="${esc(a.url)}">`).join(''));
 if(!excluded&&staticMetadata){const data=staticHead(tokens,head,route,pub,html);insert+=data.tags;validation.descriptions.push({locale:route.locale,file:route.file,desc:data.desc});validation.metadata++;}
 let out=html.slice(0,close[0].start)+insert+html.slice(close[0].start);
 for(const t of remove.sort((a,b)=>b.start-a.start))out=out.slice(0,t.start)+out.slice(t.end);
 return out;
}
export function prepareSearchPublication(pub,routes,{origin,mode,excludedPages=[],dynamicSitemapPaths=[],crawlerPolicy='',includeFurnitureSitemap=false,crawlerGroups=[],staticMetadata=false}){
 if(mode==='preserve')return {updates:new Map(),creates:new Map(),staticCount:0,dynamicCount:0,excludedCount:0,skipped:true};
 if(mode!=='production')throw Error('SEO: ukjent publiseringspolicy.');
 origin=searchOrigin(origin);
 if(!(pub instanceof Map)||!Array.isArray(routes)||routes.length>50000)throw Error('SEO: ugyldig rutegrunnlag.');
 // Never overwrite a template/other module's robots or sitemap policy.
 for(const name of ['robots.txt','sitemap.xml',...(dynamicSitemapPaths.length||includeFurnitureSitemap?['sitemap-pages.xml']:[])])if([...pub.keys()].some(k=>k.toLowerCase()===name))throw Error('SEO: eksisterende rotressurs krever eksplisitt migrering: '+name);
 const excludedIds=new Set(['booking-availability','booking-checkout','booking-confirmation','rental-detail',...excludedPages]);
 const selected=[],excluded=[],seen=new Set();let dynamicCount=0;
 for(const r of routes){
  if(typeof r.locale!=='string'||! /^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i.test(r.locale)||typeof r.page!=='string'||!r.page)throw Error('SEO: ugyldig språk eller side.');
  const path=routePath(r.slug),file=r.slug+'/index.html';
  if(seen.has(path))throw Error('SEO: duplisert rute.');seen.add(path);
  if(!pub.has(file)){if(pub.has(r.slug+'/index.php')){dynamicCount++;continue;}throw Error('SEO: offentlig rute mangler: '+file);}
  if(pub.has(r.slug+'/index.php'))throw Error('SEO: tvetydig offentlig rute: '+file);
  (excludedIds.has(r.page)?excluded:selected).push({...r,file,url:origin+path});
 }
 if(!selected.length)throw Error('SEO: ingen statiske offentlige sider.');
 const groups=new Map();for(const r of selected){const g=groups.get(r.page)||[];if(g.some(a=>a.locale.toLowerCase()===r.locale.toLowerCase()))throw Error('SEO: duplisert språkvariant.');g.push(r);groups.set(r.page,g);}
 const validation={descriptions:[],metadata:0};const updates=new Map();for(const r of [...selected,...excluded]){const b=pub.get(r.file);if(!Buffer.isBuffer(b))throw Error('SEO: ugyldig dokument.');const source=b.toString('utf8');if(!Buffer.from(source).equals(b))throw Error('SEO: ugyldig UTF-8.');const next=Buffer.from(rewriteHead(source,r,groups.get(r.page)||[],{excluded:excludedIds.has(r.page),staticMetadata,pub,validation}));if(!next.equals(b))updates.set(r.file,next);}
 const sitemap=Buffer.from('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+selected.map(r=>'  <url><loc>'+esc(r.url)+'</loc></url>').join('\n')+'\n</urlset>\n');
 if(sitemap.length>50*1024*1024)throw Error('SEO: sitemap overstiger størrelsesgrensen.');
 const furniture=planFurnitureSearch(pub,routes,{origin,excludedIds});
 for(const [name,bytes] of furniture.updates)updates.set(name,bytes);
 const creates=new Map(furniture.creates);
 dynamicCount-=furniture.count;
 // Only the module's signed and approved GET endpoints may be advertised as
 // dynamic sitemaps. No arbitrary external URL or public PHP placement.
 if(dynamicSitemapPaths.length||includeFurnitureSitemap&&furniture.sitemap){
  if(dynamicSitemapPaths.some(p=>!/^api\/wset-modules\/[a-z][a-z0-9-]{2,60}\/[a-z][a-z0-9_-]{0,50}\.php$/.test(p)||!pub.has(p)))throw Error('SEO: dynamisk sitemap-endepunkt mangler.');
  const aliases=dynamicSitemapPaths.map(p=>{const name='sitemap-dynamic-'+p.split('/').at(-1);if([...pub.keys(),...creates.keys()].some(k=>k.toLowerCase()===name.toLowerCase()))throw Error('SEO: eksisterende dynamisk sitemap-rute.');creates.set(name,Buffer.from("<?php\nrequire __DIR__ . '/"+p+"';\n"));return name;});
  if(includeFurnitureSitemap&&furniture.sitemap)aliases.push(furniture.sitemap);
  creates.set('sitemap-pages.xml',sitemap);
  creates.set('sitemap.xml',Buffer.from('<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+['sitemap-pages.xml',...aliases].map(p=>'  <sitemap><loc>'+esc(origin+'/'+p)+'</loc></sitemap>').join('\n')+'\n</sitemapindex>\n'));
 }else creates.set('sitemap.xml',sitemap);
 let rules='',entries=[];if(crawlerPolicy){
  try{entries=JSON.parse(crawlerPolicy);}catch{throw Error('SEO: ugyldig crawler-policy.');}
  if(!Array.isArray(entries)||entries.length>100||entries.some(e=>!e||typeof e!=='object'||Array.isArray(e)||Object.keys(e).length!==2||typeof e.agent!=='string'||! /^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/.test(e.agent)||typeof e.allow!=='boolean')||new Set(entries.map(e=>e.agent.toLowerCase())).size!==entries.length)throw Error('SEO: ugyldig crawler-policy.');
 }
 const merged=new Map(entries.map(e=>[e.agent.toLowerCase(),e]));for(const e of crawlerGroups){if(!e.allow||!merged.has(e.agent.toLowerCase()))merged.set(e.agent.toLowerCase(),e);}rules=[...merged.values()].map(e=>'User-agent: '+e.agent+'\n'+(e.allow?'Allow: /':'Disallow: /')+'\n\n').join('');
 creates.set('robots.txt',Buffer.from(rules+'User-agent: *\nDisallow:\nSitemap: '+origin+'/sitemap.xml\n'));
 const counts=new Map();for(const r of validation.descriptions){const key=JSON.stringify([r.locale,r.desc]);if(r.desc)counts.set(key,(counts.get(key)||0)+1);}const issues=validation.descriptions.filter(r=>!r.desc||(counts.get(JSON.stringify([r.locale,r.desc]))||0)>1);const report={duplicates:issues.filter(r=>r.desc).length,missing:issues.filter(r=>!r.desc).length,metadata:validation.metadata,examples:issues.slice(0,25).map(r=>r.file)};
 return {updates,creates,validation:staticMetadata?report:null,staticCount:selected.length,dynamicCount,excludedCount:excluded.length,furnitureCount:furniture.count,furnitureSitemapAdvertised:!!(includeFurnitureSitemap&&furniture.sitemap),skipped:false};
}
