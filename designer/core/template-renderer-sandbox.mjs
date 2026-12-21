/** Data-only JS boundary. No Node VM fallback. WASM runtime is an application dependency,
 * never an imported module. Every invocation receives a fresh bounded guest. */
let engine=null;
try{const {getQuickJS}=await import('quickjs-emscripten');engine=await getQuickJS();}catch{}
export const sandboxAvailable=()=>!!engine;
const MAX_TEXT=12*1024*1024,MAX_BRIDGE=65536;
// Narrow, pure standard-library operations absent from QuickJS. No paths, I/O,
// networking, credentials, project objects or executable host references.
export function pureBridge(operation,serialized){
 if(typeof serialized!=='string'||serialized.length>MAX_BRIDGE)throw Error('Renderer bridge input too large');
 const a=JSON.parse(serialized);if(!Array.isArray(a))throw Error('Invalid renderer bridge input');
 let result;
 switch(operation){
  case 'url': {const u=new URL(String(a[0]),a[1]===undefined||a[1]===null?undefined:String(a[1]));result=Object.fromEntries(['href','protocol','username','password','host','hostname','port','pathname','search','hash','origin'].map(k=>[k,u[k]]));break;}
  case 'params':result=[...new URLSearchParams(a[0])];break;
  case 'params-string':result=new URLSearchParams(a[0]).toString();break;
  case 'number':result=new Intl.NumberFormat(a[0]??undefined,a[1]??undefined).format(a[2]);break;
  case 'compare':result=String(a[0]).localeCompare(String(a[1]),a[2]??undefined,a[3]??undefined);break;
  case 'number-locale':result=Number(a[0]).toLocaleString(a[1]??undefined,a[2]??undefined);break;
  default:throw Error('Unsupported renderer bridge operation');
 }
 const output=JSON.stringify(result);if(output.length>MAX_BRIDGE)throw Error('Renderer bridge output too large');return output;
}
export const guestPrelude=`
const __bridge=(op,args)=>{const reply=JSON.parse(__wsetBridge(op,JSON.stringify(args)));if(!reply.ok)throw new Error(reply.error);return reply.value;};
const structuredClone=v=>JSON.parse(JSON.stringify(v));
class URL {constructor(value,base){Object.assign(this,__bridge('url',[value,base]));}toString(){return this.href;}}
class URLSearchParams {constructor(value=''){this.rows=__bridge('params',[value]);}append(k,v){this.rows.push([String(k),String(v)]);}set(k,v){k=String(k);v=String(v);let i=this.rows.findIndex(r=>r[0]===k);if(i<0)this.rows.push([k,v]);else{this.rows[i][1]=v;this.rows=this.rows.filter((r,j)=>r[0]!==k||j===i);}}get(k){return this.rows.find(r=>r[0]===String(k))?.[1]??null;}has(k){return this.get(k)!==null;}delete(k){this.rows=this.rows.filter(r=>r[0]!==String(k));}toString(){return __bridge('params-string',[this.rows]);}*[Symbol.iterator](){yield* this.rows;}}
const Intl={NumberFormat:class{constructor(locale,opts){this.locale=locale;this.opts=opts;}format(v){return __bridge('number',[this.locale,this.opts,v]);}}};
Object.defineProperty(String.prototype,'localeCompare',{value:function(v,l,o){return __bridge('compare',[String(this),v,l,o]);},configurable:true});
Object.defineProperty(Number.prototype,'toLocaleString',{value:function(l,o){return __bridge('number-locale',[Number(this),l,o]);},configurable:true});
`;
// Error text is local-only, bounded, stripped of control characters and URL credentials.
// The guest never receives host exception objects or their stacks.
export function rendererError(code,message){
 const error=new Error(`[${code}] ${message}`);error.code=code;return error;
}
export function safeRendererDetail(value){
 return String(value??'').replace(/[\x00-\x1f\x7f-\x9f]/g,' ').replace(/https?:\/\/[^\s"'<>]+/gi,'[URL]').replace(/\b(password|passwd|token|secret|apikey|authorization)\s*[:=]\s*[^\s,;]+/gi,'$1=[skjult]').slice(0,240);
}
export function bridgeReply(operation,serialized){
 try{return JSON.stringify({ok:true,value:JSON.parse(pureBridge(operation,serialized))});}
 catch(error){return JSON.stringify({ok:false,error:error instanceof TypeError?'Ugyldig verdi i rendererens standardbibliotek.':'Rendererens standardbibliotek avviste operasjonen.'});}
}
function guestError(ctx,handle,interrupted,bridgeLimited){
 if(bridgeLimited)return rendererError('WSET_RENDER_BRIDGE_LIMIT','Isolert malrenderer overskred ressursgrensen for bridge-kall.');
 if(interrupted)return rendererError('WSET_RENDER_TIMEOUT','Isolert malrenderer overskred ressursgrensen for kjøretid.');
 let name='',message='';
 // Extract only the bounded diagnostic fields, not the guest object or stack.
 for(const key of ['name','message']){
  let prop;try{prop=ctx.getProp(handle,key);if(ctx.typeof(prop)==='string'){const value=safeRendererDetail(ctx.getString(prop));if(key==='name')name=value;else message=value;}}catch{}finally{prop?.dispose();}
 }
 if(!message&&ctx.typeof(handle)==='string')message=safeRendererDetail(ctx.getString(handle));
 if(/interrupted/i.test(message))return rendererError('WSET_RENDER_TIMEOUT','Isolert malrenderer overskred ressursgrensen for kjøretid.');
 if(/out of memory|allocation failed/i.test(message))return rendererError('WSET_RENDER_MEMORY','Isolert malrenderer overskred ressursgrensen for minne.');
 if(/stack overflow/i.test(message))return rendererError('WSET_RENDER_STACK','Isolert malrenderer overskred ressursgrensen for stack.');
 return rendererError('WSET_RENDER_GUEST','Isolert malrenderer feilet: '+([name,message].filter(Boolean).join(': ')||'Ukjent gjestefeil.'));
}
export function executeSandbox(script){
 if(!engine)throw rendererError('WSET_RENDER_UNAVAILABLE','Isolert malrenderer er utilgjengelig. Installer WSET med QuickJS-runtime. Ingen uisolert reservekjøring.');
 if(typeof script!=='string'||script.length>MAX_TEXT)throw rendererError('WSET_RENDER_INPUT','Rendererkilden eller prosjektdata overskrider inputgrensen.');
 const runtime=engine.newRuntime();runtime.setMemoryLimit(96*1024*1024);runtime.setMaxStackSize(1024*1024);const deadline=Date.now()+3500;let interrupted=false,bridgeLimited=false;runtime.setInterruptHandler(()=>{if(Date.now()>deadline)interrupted=true;return interrupted;});
 const ctx=runtime.newContext();
 try{
  let calls=0;
  const bridge=ctx.newFunction('__wsetBridge',(op,value)=>{
   if(Date.now()>deadline){interrupted=true;return ctx.newString('{"ok":false,"error":"Renderer time limit"}');}
   if(++calls>2000){bridgeLimited=true;return ctx.newString('{"ok":false,"error":"Renderer bridge limit"}');}
   if(ctx.typeof(op)!=='string'||ctx.typeof(value)!=='string')return ctx.newString('{"ok":false,"error":"Invalid renderer bridge arguments"}');
   return ctx.newString(bridgeReply(ctx.getString(op),ctx.getString(value)));
  });
  ctx.setProp(ctx.global,'__wsetBridge',bridge);bridge.dispose();
  const evaluated=ctx.evalCode(script,'wset-template-renderer.js',{type:'global'});
  if(evaluated.error){try{throw guestError(ctx,evaluated.error,interrupted,bridgeLimited);}finally{evaluated.error.dispose();}}
  try{if(bridgeLimited||interrupted)throw rendererError(bridgeLimited?'WSET_RENDER_BRIDGE_LIMIT':'WSET_RENDER_TIMEOUT','Isolert malrenderer overskred ressursgrensen.');if(ctx.typeof(evaluated.value)!=='string')throw rendererError('WSET_RENDER_OUTPUT','Ugyldig rendererresultat.');const output=ctx.getString(evaluated.value);if(output.length>MAX_TEXT)throw rendererError('WSET_RENDER_OUTPUT','Rendererresultatet overskrider outputgrensen.');try{return JSON.parse(output);}catch{throw rendererError('WSET_RENDER_OUTPUT','Rendererresultatet er ikke gyldig JSON.');}}finally{evaluated.value.dispose();}
 }finally{ctx.dispose();runtime.dispose();}
}
