/** Universal renderer v2: bounded static import graph, no template IDs or executable
 * host imports. Graph bytes are copied before compilation; JSON crosses the boundary. */
import {createHash} from 'node:crypto';
import {posix} from 'node:path';
import acorn from './vendor/acorn.cjs';
import {readSafeProjectFile} from './safe-project-path.mjs';
import {executeSandbox,guestPrelude} from './template-renderer-sandbox.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
export const manifestPath='scripts/renderer-review/manifest.json';
const sourcePath=/^src\/lib\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(?:mjs|json)$/;
const fixturePath='tests/fixtures/redsp-kyero-preview.json';
const MAX_FILE=2*1024*1024,MAX_GRAPH=8*1024*1024,MAX_MODULES=80;
const entries={renderPage:['dynamic-site','renderDynamicSite'],renderSource:['render-site','renderSite'],splitSections:['section-fragments','splitMainSections'],sourceSections:['section-fragments','legacySectionMap'],textEntries:['template-editor','templateTextEntries']};
const optional={renderPropertyPage:['property-preview','propertyModulePreview'],renderFurnitureMain:['furniture-pages','renderFurnitureMain'],propertyPageShell:['property-page-shell','propertyPageShell']};
const stubs={
 'node:fs':`({readFileSync(){throw Error('Filesystem unavailable in renderer')},existsSync(){throw Error('Filesystem unavailable in renderer')}})`,
 'node:path':`({resolve(){throw Error('Filesystem paths unavailable in renderer')}})`,
 'node:net':`({isIP:v=>/^\\[.*\\]$|:|^\\d+(?:\\.\\d+){3}$/.test(String(v))?1:0})`
};
const modulePath=name=>'src/lib/'+name+'.mjs';
const supportedPath=p=>sourcePath.test(p)||p===fixturePath||p==='project/template.json'||p==='project/website.json';
const declaredPath=p=>supportedPath(p)&&p!=='project/website.json'&&p!=='project/template.json'||/^scripts\/[a-zA-Z0-9_-]+\.mjs$/.test(p)||p==='src/pages/[...slug].astro';
const quote=JSON.stringify;
function resolveImport(from,spec){
 if(Object.hasOwn(stubs,spec))return spec;
 if(typeof spec!=='string'||!/^\.\.?\//.test(spec)||spec.includes('\\'))throw Error('Rendererkontrakt: ikke tillatt import '+spec);
 const p=posix.normalize(posix.join(posix.dirname(from),spec));if(!supportedPath(p))throw Error('Rendererkontrakt: import utenfor kildegraf '+p);return p;
}
function names(pattern){if(pattern.type==='Identifier')return [pattern.name];if(pattern.type==='ObjectPattern')return pattern.properties.flatMap(p=>names(p.type==='RestElement'?p.argument:p.value));if(pattern.type==='ArrayPattern')return pattern.elements.flatMap(p=>p?names(p):[]);if(pattern.type==='AssignmentPattern')return names(pattern.left);if(pattern.type==='RestElement')return names(pattern.argument);throw Error('Unsupported export binding');}
function parseModule(text,path){
 let ast;try{ast=acorn.parse(text,{ecmaVersion:'latest',sourceType:'module'});}catch(e){throw Error('Rendererkontrakt: ugyldig modul '+path+': '+e.message);}
 const deps=[],changes=[],exports=[];
 // Static ESM only; no dynamic imports or import.meta. Module evaluation happens in guest.
 // QuickJS shipped in quickjs-emscripten 0.31.0 rejects the valid Unicode
 // character-class escape \- (upstream fixed in March 2025). Acorn has
 // already validated the regexp: in u mode this escape can only occur in a
 // character class. Rewrite only actual escape tokens, never strings,
 // comments, literal backslashes or non-Unicode expressions. A hex escape
 // has the same character semantics even when adjacent to a range.
 const walk=n=>{if(!n||typeof n!=='object')return;if(n.type==='ImportExpression'||n.type==='MetaProperty'&&n.meta?.name==='import')throw Error('Rendererkontrakt: dynamisk import er ikke tillatt');
  if(n.type==='Literal'&&n.regex?.flags.includes('u')){
   const pattern=n.regex.pattern.replace(/\\[\s\S]/g,token=>token==='\\-'?'\\x2d':token);
   if(pattern!==n.regex.pattern)changes.push([n.start,n.end,'/'+pattern+'/'+n.regex.flags]);
  }
  for(const [k,v] of Object.entries(n))if(k!=='start'&&k!=='end'){if(Array.isArray(v))v.forEach(walk);else if(v&&typeof v==='object')walk(v);}};walk(ast);
 for(const n of ast.body){
  if(n.type==='ImportDeclaration'){
   const dep=resolveImport(path,n.source.value);deps.push(dep);const load='__load('+quote(dep)+')';
   const code=n.specifiers.length?n.specifiers.map(s=>`const ${s.local.name}=${load}${s.type==='ImportNamespaceSpecifier'?'':'['+quote(s.type==='ImportDefaultSpecifier'?'default':s.imported.name??s.imported.value)+']'};`).join('\n'):load+';';
   changes.push([n.start,n.end,code]);
  }else if(n.type==='ExportNamedDeclaration'){
   if(n.source)throw Error('Rendererkontrakt: re-export med kilde støttes ikke');
   if(n.declaration){const d=n.declaration;const list=d.type==='VariableDeclaration'?d.declarations.flatMap(x=>names(x.id)):[d.id.name];for(const name of list)exports.push([name,name]);changes.push([n.start,d.start,'']);}
   else{for(const s of n.specifiers)exports.push([s.exported.name??s.exported.value,s.local.name]);changes.push([n.start,n.end,'']);}
  }else if(n.type==='ExportDefaultDeclaration'||n.type==='ExportAllDeclaration')throw Error('Rendererkontrakt: bruk navngitte JS-eksporter');
 }
 for(const [start,end,code] of changes.sort((a,b)=>b[0]-a[0]))text=text.slice(0,start)+code+text.slice(end);
 return {deps,code:text+'\nreturn {'+exports.map(([name,local])=>quote(name)+':'+local).join(',')+'};',exports:new Set(exports.map(x=>x[0]))};
}
function projectData(value){
 // Only website rendering fields, never WSET settings, credentials or local property drafts.
 const fields=new Set(['schemaVersion','defaultLanguage','languages','brand','pages','sitePages','siteNavigation','routeMap','services','categories','projects','reviews','team','features','media','i18n','templateTexts','wsetTextOverrides','wsetDesign','contactForm','globalContent','propertyModules','smartAssistant','furnitureCatalog','editorPageGroups','redspLanguageRosterInstalled','websiteLocaleBasicsInstalled','websiteLocaleFullTextsInstalled']);
 const out={};for(const [key,v] of Object.entries(value||{}))if(fields.has(key))out[key]=v;
 if(out.contactForm)out.contactForm=Object.fromEntries(Object.entries(out.contactForm).filter(([k])=>['mode','privacyUrl'].includes(k)));
 if(out.smartAssistant)out.smartAssistant=Object.fromEntries(Object.entries(out.smartAssistant).filter(([k])=>['enabled','showLauncher','displayName','endpoint','welcome','publicReady'].includes(k)));
 return out;
}
const secret=/^(?:password|passwd|passphrase|secret|clientsecret|apikey|token|accesstoken|refreshtoken|privatekey|credentials|authorization|smtp|serverprofile|moduleref|original)$/i;
function clean(value){return JSON.parse(JSON.stringify(value,(k,v)=>secret.test(k.replace(/[-_]/g,''))||typeof v==='function'?undefined:v));}
function publicArgs(method,args){const a=[...args];if(method==='renderPage')a[0]={...a[0],site:projectData(a[0]?.site)};else if(method==='renderSource')a[0]={...a[0],data:projectData(a[0]?.data)};else if(['renderPropertyPage','renderFurnitureMain','propertyPageShell'].includes(method))a[0]=projectData(a[0]);return clean(a);}
export async function loadRendererGraph(descriptor,read){
 let manifest=null;try{manifest=JSON.parse((await read(manifestPath)).toString('utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
 // Old explicit v1 declarations and the prepared review manifest are migration
 // signals, NOT executable trust. v2 uses an explicit portable ABI declaration.
 if(!manifest&&!descriptor.renderContract)return null;
 if(!descriptor.layout)throw Error('Rendererkontrakt: layout mangler');
 const inventory=new Map();let total=0;
 const get=async p=>{if(inventory.has(p))return inventory.get(p);const b=await read(p);if(!Buffer.isBuffer(b)||b.length>MAX_FILE||(total+=b.length)>MAX_GRAPH||inventory.size>=MAX_MODULES)throw Error('Rendererkontrakt: kildegraf for stor');inventory.set(p,b);return b;};
 if(manifest){
  if(manifest.schema!=='wset-reviewed-renderer-v1'||manifest.descriptor?.id!==descriptor.id||manifest.descriptor?.templateVersion!==descriptor.templateVersion||manifest.descriptor?.engine!==descriptor.engine||!manifest.files||typeof manifest.files!=='object'||Array.isArray(manifest.files)||Object.keys(manifest.files).length>MAX_MODULES)throw Error('Rendererkontrakt: ugyldig kildemanifest');
  for(const [p,digest] of Object.entries(manifest.files)){if(!declaredPath(p)||typeof digest!=='string'||!/^[a-f0-9]{64}$/.test(digest)||hash(await get(p))!==digest)throw Error('Rendererkontrakt: kildekoden avviker i '+p);}
 }
 const modules=new Map(),visiting=new Set();
 async function visit(p){
  if(Object.hasOwn(stubs,p)||p==='project/website.json'||p==='project/template.json'||p===fixturePath)return;
  if(visiting.has(p))throw Error('Rendererkontrakt: syklisk modulimport '+p);if(modules.has(p))return;
  if(manifest&&!Object.hasOwn(manifest.files,p))throw Error('Rendererkontrakt: fil mangler i kildemanifest '+p);
  const b=await get(p);if(p.endsWith('.json')){modules.set(p,{code:'return {default:JSON.parse('+quote(b.toString('utf8'))+')};',exports:new Set(['default'])});JSON.parse(b.toString('utf8'));return;}
  const m=parseModule(b.toString('utf8'),p);visiting.add(p);for(const dep of m.deps)await visit(dep);visiting.delete(p);modules.set(p,m);
 }
 const methods={...entries};for(const [name,[file]] of Object.entries(optional)){try{await get(modulePath(file));methods[name]=optional[name];}catch(e){if(e.code!=='ENOENT')throw e;}}
 for(const [method,[file,name]] of Object.entries(methods)){const p=modulePath(file);await visit(p);if(!modules.get(p)?.exports.has(name))throw Error('Rendererkontrakt: manglende eksport '+method);}
 const factories=[...modules].map(([p,m])=>`${quote(p)}:function(__load){'use strict';\n${m.code}\n}`).join(',\n');
 const source=`const __factories={${factories}};const __cache=Object.create(null);const __virtual={${Object.entries(stubs).map(([k,v])=>quote(k)+':'+v).join(',')},${quote('project/template.json')}:{default:__descriptor},${quote('project/website.json')}:{default:__seed},${quote(fixturePath)}:{default:[]}};function __load(path){if(Object.hasOwn(__virtual,path))return __virtual[path];if(Object.hasOwn(__cache,path))return __cache[path];if(!Object.hasOwn(__factories,path))throw Error('Unknown renderer module');return __cache[path]=__factories[path](__load);}`;
 const fingerprint=hash(JSON.stringify([descriptor,manifest,[...inventory].sort(([a],[b])=>a.localeCompare(b)).map(([p,b])=>[p,hash(b)])]));
 return Object.freeze({fingerprint,methods:Object.freeze(methods),source,descriptor:clean(descriptor),files:Object.freeze([...inventory.keys()])});
}
export function graphReader(root){return path=>readSafeProjectFile(root,path,{maxBytes:MAX_FILE});}
export function archiveGraphReader(files){return path=>{const value=files.get(path);if(!value){const e=Error('Missing '+path);e.code='ENOENT';throw e;}return Promise.resolve(value);};}
export function createGraphPack(graph,executor=executeSandbox){
 const call=(method,args)=>{
  const a=publicArgs(method,args),seed=method==='renderPage'?a[0]?.site:method==='renderSource'?a[0]?.data:['renderPropertyPage','renderFurnitureMain','propertyPageShell'].includes(method)?a[0]:{};
  const [file,name]=graph.methods[method];const script=`(function(){'use strict';${guestPrelude}\nconst __descriptor=JSON.parse(${quote(quote(graph.descriptor))});const __seed=JSON.parse(${quote(quote(seed||{}))});const __args=JSON.parse(${quote(quote(a))});${graph.source}\nreturn JSON.stringify(__load(${quote(modulePath(file))})[${quote(name)}](...__args));})()`;
  try{return executor(script);}catch(error){
   if(typeof error?.code==='string'&&error.code.startsWith('WSET_RENDER_')){
    const route=method==='renderPage'?[a[0]?.locale,a[0]?.page]:method==='renderSource'?[a[0]?.locale,a[0]?.page]:[];
    const context=[method,...route.filter(x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(x))].join(' / ');
    const failure=new Error(error.message+' ('+context+')');failure.code=error.code;throw failure;
   }
   throw error;
  }
 };
 return Object.freeze({fingerprint:graph.fingerprint,...Object.fromEntries(Object.keys(graph.methods).map(method=>[method,(...args)=>call(method,args)]))});
}
