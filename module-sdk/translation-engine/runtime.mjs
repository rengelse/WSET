// Standalone runtime extracted from WSET 1.0.58. Review before signing.
const PROGRAM_ID='translation-engine';
const PROGRAM_FILES=Object.freeze(['module.json','translation.json']);
const schema='wset-program-module-v1',adapter='ollama-translategemma-v1';
const version=/^[0-9]+\.[0-9]+\.[0-9]+(?:[-+][A-Za-z0-9.+-]+)?$/;
const validObject=(v,keys)=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
function parse(bytes){if(!Buffer.isBuffer(bytes)||bytes.length>256*1024)throw Error('Programmodulens datafil er for stor.');try{return JSON.parse(bytes.toString('utf8'));}catch{throw Error('Ugyldig JSON i programmodul.');}}
function validateProgramManifest(v){
 if(!validObject(v,['schema','id','version','contractVersion','adapter','scope','deployment'])||v.schema!==schema||v.id!==PROGRAM_ID||typeof v.version!=='string'||v.version.length>80||!version.test(v.version)||![1,2].includes(v.contractVersion)||v.adapter!==adapter||v.scope!=='application'||v.deployment!=='local-only')throw Error('Ugyldig eller ukjent programmodulkontrakt.');
 return {id:PROGRAM_ID,version:v.version,adapter,contractVersion:v.contractVersion};
}
function validateTranslationProfile(v){
 // These are the models supported by the existing trusted adapter. No arbitrary model/endpoint or command.
 const allowed=['translategemma:4b','translategemma:12b','translategemma:27b'];
 if(!validObject(v,['schema','provider','models','defaultModel'])||v.schema!=='wset-translation-profile-v1'||v.provider!=='ollama-translategemma'||!Array.isArray(v.models)||!v.models.length||v.models.some(m=>!allowed.includes(m))||new Set(v.models).size!==v.models.length||!v.models.includes(v.defaultModel))throw Error('Ugyldig oversettelsesprofil.');
 return {provider:v.provider,models:[...v.models],defaultModel:v.defaultModel};
}

// Source: locale-contract.mjs
const languages=Object.freeze({no:['nb','Norwegian Bokmål'],nb:['nb','Norwegian Bokmål'],en:['en','English'],es:['es','Spanish'],de:['de','German'],da:['da','Danish'],fi:['fi','Finnish'],fr:['fr','French'],nl:['nl','Dutch'],pl:['pl','Polish'],sv:['sv','Swedish'],ru:['ru','Russian']});
export function translationLanguage(code){return typeof code==='string'&&Object.hasOwn(languages,code)?languages[code]:null;}
export function assertTranslationPair(source,target){const s=translationLanguage(source),t=translationLanguage(target);if(!s||!t||s[0]===t[0])throw Error('Velg to forskjellige støttede språk.');return [s,t];}

// Source: translation-download.mjs
// Ollama's pull endpoint returns newline-delimited JSON, one event per layer.
export function createPullProgress(now=()=>Date.now()){
 const layers=new Map();let lastTime=now(),lastBytes=0,speed=0;
 return event=>{
  if(event.error)throw Error(String(event.error));
  if(typeof event.digest==='string'&&Number.isSafeInteger(event.total)&&event.total>0&&Number.isSafeInteger(event.completed)&&event.completed>=0){layers.set(event.digest,{total:event.total,completed:Math.min(event.total,event.completed)});}
  const total=[...layers.values()].reduce((n,l)=>n+l.total,0),completed=[...layers.values()].reduce((n,l)=>n+l.completed,0),time=now();
  if(time-lastTime>=500){const rate=(completed-lastBytes)*1000/(time-lastTime);speed=Math.max(0,speed?speed*.65+rate*.35:rate);lastTime=time;lastBytes=completed;}
  const downloading=String(event.status||'').startsWith('pulling')&&!!event.digest;
  return {phase:String(event.status||''),total,completed,percent:downloading&&total?Math.min(99,Math.floor(completed/total*100)):null,speed:downloading?speed:0,eta:downloading&&speed>0?Math.ceil((total-completed)/speed):null};
 };
}
export async function readPullStream(response,onProgress){
 if(!response.ok)throw Error('Ollama: HTTP '+response.status);
 if(!response.body)throw Error('Ollama returnerte ingen nedlastingsstrøm.');
 const decode=new TextDecoder(),reader=response.body.getReader(),progress=createPullProgress();let pending='',success=false;
 function line(s){if(!s.trim())return;const event=JSON.parse(s);onProgress(progress(event));if(event.status==='success')success=true;}
 try{while(true){const {done,value}=await reader.read();if(done)break;pending+=decode.decode(value,{stream:true});let i;while((i=pending.indexOf('\n'))>=0){line(pending.slice(0,i));pending=pending.slice(i+1);}if(pending.length>1000000)throw Error('Ugyldig nedlastingsstrøm.');}line(pending+decode.decode());if(!success)throw Error('Nedlastingen ble avsluttet før modellen var ferdig.');}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
}

// Source: translation-runtime.mjs
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {join} from 'node:path';
import {existsSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
export const HARDWARE=['auto','cuda','vulkan','cpu'];
export function runtimeEnv(mode,port,base=process.env){
 const env={...base,OLLAMA_HOST:`127.0.0.1:${port}`,OLLAMA_NO_CLOUD:'1'};
 if(mode!=='auto')for(const k of ['CUDA_VISIBLE_DEVICES','GGML_VK_VISIBLE_DEVICES','HIP_VISIBLE_DEVICES','ROCR_VISIBLE_DEVICES','GPU_DEVICE_ORDINAL','OLLAMA_LLM_LIBRARY'])delete env[k];
 if(mode==='cuda'){env.OLLAMA_VULKAN='0';env.HIP_VISIBLE_DEVICES='-1';env.ROCR_VISIBLE_DEVICES='-1';}
 if(mode==='vulkan'||mode==='cpu'){env.CUDA_VISIBLE_DEVICES='-1';env.HIP_VISIBLE_DEVICES='-1';env.ROCR_VISIBLE_DEVICES='-1';env.OLLAMA_VULKAN=mode==='vulkan'?'1':'0';}
 if(mode==='cpu')env.GGML_VK_VISIBLE_DEVICES='-1';
 return env;
}
async function freePort(){const server=createServer();await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});const port=server.address().port;await new Promise(resolve=>server.close(resolve));return port;}
function executable(){const local=process.env.LOCALAPPDATA&&join(process.env.LOCALAPPDATA,'Programs','Ollama','ollama.exe');return process.platform==='win32'&&local&&existsSync(local)?local:'ollama';}
export function createManagedRuntime({fetcher=fetch,spawnProcess=spawn,allocatePort=freePort,wait=delay}={}){
 let child=null,endpoint=null,mode=null,starting=null,closed=false;
 async function stop(){const p=child;child=null;endpoint=null;mode=null;if(p&&p.exitCode==null&&p.signalCode==null){const exited=new Promise(r=>p.once('exit',r));p.kill();await Promise.race([exited,wait(3000)]);}}
 async function start(wanted){if(closed)throw Error('Ollama-kjøring er avsluttet.');if(!HARDWARE.includes(wanted))throw Error('Ugyldig kjøremodus.');if(child&&mode===wanted&&endpoint)return endpoint;if(starting){await starting;return start(wanted);}starting=(async()=>{await stop();const port=await allocatePort();if(closed)throw Error('Oppstart avbrutt.');const url=`http://127.0.0.1:${port}`;const p=spawnProcess(executable(),['serve'],{env:runtimeEnv(wanted,port),windowsHide:true,stdio:['ignore','ignore','pipe']});child=p;let detail='',failure='';p.stderr?.on('data',b=>{detail=(detail+String(b)).slice(-1500);});p.on('error',e=>{failure=e.message;});p.on('exit',()=>{if(child===p){child=null;endpoint=null;mode=null;}failure||='Ollama-prosessen avsluttet.';});try{for(let i=0;i<80;i++){if(closed||failure||child!==p)throw Error(failure||'Oppstart avbrutt.');try{const r=await fetcher(url+'/api/version',{signal:AbortSignal.timeout(500),redirect:'error'});if(r.ok&&typeof (await r.json()).version==='string'&&child===p&&!closed){endpoint=url;mode=wanted;return url;}}catch{}await wait(250);}throw Error('Tidsavbrudd ved oppstart av lokal Ollama.');}catch(e){await stop();throw Error(e.message+(detail?' – '+detail.slice(-600):''));}})();try{return await starting;}finally{starting=null;}}
 return {start,stop,close(){closed=true;void stop();},state:()=>({endpoint,mode})};
}
export const hardwareFailure=e=>/CUDA|Vulkan|GPU|kernel image|llama-server process has terminated|out of memory|requires more memory|failed to load model/i.test(e?.message||'');

// Source: translation-engine.mjs
// Application-only translation contract. No project path, website runtime or cloud fallback.
import {readFile,writeFile,mkdir,rename} from 'node:fs/promises';
import {dirname} from 'node:path';
import {createHash} from 'node:crypto';
export const MODELS=['translategemma:4b','translategemma:12b','translategemma:27b'];
export const DEFAULT_MODEL=MODELS[0];
export function translationPrompt({source,target,text}){
 const [s,t]=assertTranslationPair(source,target);
 if(typeof text!=='string'||!text.trim()||text.length>6000)throw Error('Skriv en tekst på 1–6000 tegn.');
 return `You are a professional ${s[1]} (${s[0]}) to ${t[1]} (${t[0]}) translator. Your goal is to accurately convey the meaning and nuances of the original ${s[1]} text while adhering to ${t[1]} grammar, vocabulary, and cultural sensitivities.\nProduce only the ${t[1]} translation, without any additional explanations or commentary. Please translate the following ${s[1]} text into ${t[1]}:\n\n\n${text}`;
}
export function createOllamaProvider(fetcher=fetch,endpoint='http://127.0.0.1:11434'){
 if(!/^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(endpoint))throw Error('Kun lokal Ollama er tillatt.');
 async function request(path,body,timeout=5000){let r;try{r=await fetcher(endpoint+'/api/'+path,{method:body?'POST':'GET',...(body?{body:JSON.stringify(body),headers:{'Content-Type':'application/json'}}:{}),redirect:'error',signal:AbortSignal.timeout(timeout)});}catch(e){throw Error('Lokal Ollama svarte ikke: '+e.message);}if(!r.ok){let detail='';try{detail=(await r.json()).error||'';}catch{}throw Error('Ollama: HTTP '+r.status+(detail?' – '+String(detail).slice(0,600):''));}const result=await r.json();if(result.error)throw Error('Ollama: '+String(result.error).slice(0,600));return result;}
 return {id:'ollama-translategemma',async status(model){const r=await request('tags');return {installed:(r.models||[]).some(m=>(m.name||m.model)===model)};},async install(model,{signal,onProgress=()=>{}}={}){const r=await fetcher(endpoint+'/api/pull',{method:'POST',body:JSON.stringify({model,stream:true}),headers:{'Content-Type':'application/json'},redirect:'error',signal});await readPullStream(r,onProgress);},async warm(model,keepAlive){await request('generate',{model,prompt:'',stream:false,keep_alive:keepAlive},300000);},async running(model){const r=await request('ps');const m=(r.models||[]).find(x=>(x.name||x.model)===model);return m?{size:m.size,sizeVram:m.size_vram,expiresAt:m.expires_at}:null;},async translate(model,input,{keepAlive='30m',onMetrics=()=>{}}={}){const prompt=translationPrompt(input);const r=await request('chat',{model,messages:[{role:'user',content:prompt}],stream:false,keep_alive:keepAlive,options:{temperature:0.1,num_predict:4096,num_ctx:4096}},300000);const text=r.message?.content?.trim();if(!text)throw Error('Ollama returnerte tom oversettelse ('+(r.done_reason||'ukjent avslutningsårsak')+'). Kontroller Ollama-loggen og prøv igjen.');if(!r.done||r.done_reason==='length'||text.length>6000||/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(text)||/<\s*\/?\s*[a-z]/i.test(text))throw Error('Ufullstendig eller ugyldig oversettelse.');onMetrics({totalMs:(r.total_duration||0)/1e6,loadMs:(r.load_duration||0)/1e6,promptMs:(r.prompt_eval_duration||0)/1e6,evalMs:(r.eval_duration||0)/1e6,tokens:r.eval_count||0,tokensPerSecond:r.eval_duration>0?(r.eval_count||0)*1e9/r.eval_duration:0});return text;}};
}
export const KEEP_ALIVE=['5m','15m','30m',-1];
export function normalizeTranslationSettings(v={},provider='ollama-translategemma',profile={models:MODELS,defaultModel:DEFAULT_MODEL}){
 return {provider,model:profile.models.includes(v.model)?v.model:profile.defaultModel,hardware:HARDWARE.includes(v.hardware)?v.hardware:'auto',fallback:v.fallback!==false,keepAlive:KEEP_ALIVE.includes(v.keepAlive)?v.keepAlive:'30m',preload:v.preload===true,cache:v.cache!==false};
}
export function createTranslationEngine({settingsFile,provider=createOllamaProvider(),runtime=null,providerFactory=url=>createOllamaProvider(fetch,url),profile={schema:'wset-translation-profile-v1',provider:'ollama-translategemma',models:MODELS,defaultModel:DEFAULT_MODEL}}={}){
 profile=validateTranslationProfile(profile);
 if(typeof settingsFile!=='string'||!settingsFile)throw Error('Settings path required.');
 let busy=null,download=null,controller=null,preferred=null,lastMetrics=null,lastMode=null,lastFallback=null;
 const cache=new Map();
 async function settings(){try{return normalizeTranslationSettings(JSON.parse(await readFile(settingsFile,'utf8')),provider.id,profile);}catch(e){if(e.code==='ENOENT'||e instanceof SyntaxError)return normalizeTranslationSettings({},provider.id,profile);throw e;}}
 async function exclusive(kind,fn){if(busy)throw Error('En oversettelsesjobb pågår allerede.');busy=kind;try{return await fn();}finally{busy=null;}}
 async function managed(mode){if(!runtime)throw Error('WSET-styrt Ollama er ikke tilgjengelig.');return {p:providerFactory(await runtime.start(mode)),mode};}
 async function connection(s){if(!runtime)return {p:provider,mode:'external'};const mode=preferred||s.hardware;if(mode!=='auto')return managed(mode);try{await provider.status(s.model);return {p:provider,mode:'external'};}catch{return managed('auto');}}
 async function attempt(s,fn){let c=await connection(s);try{const result=await fn(c.p,c.mode);lastMode=c.mode;return result;}catch(e){if(!runtime||!s.fallback||!hardwareFailure(e)||c.mode==='cpu')throw e;const modes=c.mode==='vulkan'?['cpu']:['vulkan','cpu'];let error=e;for(const mode of modes){try{c=await managed(mode);const result=await fn(c.p,c.mode);preferred=mode;lastMode=mode;lastFallback=mode;return result;}catch(next){error=next;if(!hardwareFailure(next)&&!String(next.message).includes('oppstart'))throw next;}}throw error;}}
 return {async settings(){return settings();},async configure(input){const patch=typeof input==='string'?{model:input}:input;if(!patch||typeof patch!=='object'||Array.isArray(patch)||Object.keys(patch).some(k=>!['model','hardware','fallback','keepAlive','preload','cache'].includes(k))||patch.model!==undefined&&!profile.models.includes(patch.model)||patch.hardware!==undefined&&!HARDWARE.includes(patch.hardware)||patch.keepAlive!==undefined&&!KEEP_ALIVE.includes(patch.keepAlive)||['fallback','preload','cache'].some(k=>patch[k]!==undefined&&typeof patch[k]!=='boolean'))throw Error('Ugyldig oversettelsesinnstilling.');return exclusive('configure',async()=>{const old=await settings(),next=normalizeTranslationSettings({...old,...patch},provider.id,profile);await mkdir(dirname(settingsFile),{recursive:true});const tmp=settingsFile+'.tmp';await writeFile(tmp,JSON.stringify(next),{mode:0o600});await rename(tmp,settingsFile);if(old.hardware!==next.hardware||preferred){preferred=null;lastMode=null;lastFallback=null;await runtime?.stop();}if(!next.cache)cache.clear();return next;});},async status(){const s=await settings();try{const c=busy?null:await connection(s);const endpoint=runtime?.state?.().endpoint;const p=c?.p||(endpoint?providerFactory(endpoint):provider);const info=await p.status(s.model);const running=await p.running?.(s.model).catch(()=>null);return {...s,available:true,...info,busy,download,mode:c?.mode||lastMode,running,lastMetrics,lastFallback};}catch(e){return {...s,available:false,installed:false,busy,download,error:e.message};}},downloadStatus(){return download;},cancelInstall(){if(!controller)return false;controller.abort();return true;},async install(){return exclusive('install',async()=>{const s=await settings();const {p}=await connection(s);controller=new AbortController();download={state:'running',model:s.model,phase:'Starter nedlasting',percent:null};try{await p.install(s.model,{signal:controller.signal,onProgress:v=>{download={...v,state:'running',model:s.model};}});if(controller.signal.aborted)throw Error('Nedlasting avbrutt.');download={...download,phase:'Kontrollerer modell',percent:null};const installed=(await p.status(s.model)).installed;if(!installed)throw Error('Modellen finnes ikke i Ollamas modellregister.');download={...download,state:'complete',percent:100};return {installed};}catch(e){download={...download,state:controller.signal.aborted?'cancelled':'error',error:e.message};if(controller.signal.aborted)return {installed:false,cancelled:true};throw e;}finally{controller=null;}});},async warm(){return exclusive('warm',async()=>{const s=await settings();return attempt(s,async p=>{if(!(await p.status(s.model)).installed)throw Error('Installer valgt modell først.');await p.warm?.(s.model,s.keepAlive);return true;});});},async translate(input){translationPrompt(input);return exclusive('translate',async()=>{const s=await settings();const key=createHash('sha256').update(JSON.stringify([s.model,input.source,input.target,input.text])).digest('hex');if(s.cache&&!input.bypassCache&&cache.has(key)){const text=cache.get(key);lastMetrics={cached:true};return {text,metrics:lastMetrics};}const text=await attempt(s,async p=>{if(!(await p.status(s.model)).installed)throw Error('Installer valgt modell i Translation Engine → Konfigurer.');let measured=null;const result=await p.translate(s.model,input,{keepAlive:s.keepAlive,onMetrics:m=>{measured=m;}});lastMetrics=measured;return result;});if(s.cache){cache.set(key,text);if(cache.size>512)cache.delete(cache.keys().next().value);}return {text,metrics:lastMetrics,mode:lastMode,fallback:lastFallback};});}};
}

// Source: translation-content.mjs
// Never translate markup, placeholders or links. Leave those tokens byte-identical.
export async function translateContent(engine,{source,target,text}){
 assertTranslationPair(source,target);
 if(typeof text!=='string'||!text.trim()||text.length>10000)throw Error('Ugyldig tekst.');
 const parts=text.split(/(<[^>]*>|\{\{[^{}]+\}\}|\{[\w.-]+\}|%[\w]+%|https?:\/\/[^\s<>]+|&(?:#\d+|#x[\da-f]+|[a-z]+);)/gi);
 const out=[];
 for(let i=0;i<parts.length;i++){
  const part=parts[i];if(i%2||!part.trim()){out.push(part);continue;}
  // Engine limit is 6000 characters. Split only at whitespace and preserve it.
  let remaining=part;
  while(remaining.length){
   let end=remaining.length;
   if(end>6000){end=remaining.slice(0,6001).search(/\s+\S*$/);if(end<1||end>6000)throw Error('Teksten inneholder et sammenhengende felt over 6000 tegn. Del teksten før oversettelse.');}
   const chunk=remaining.slice(0,end);remaining=remaining.slice(end);
   if(!chunk.trim()){out.push(chunk);continue;}
   const leading=chunk.match(/^\s*/)[0],trailing=chunk.match(/\s*$/)[0];
   const r=await engine.translate({source,target,text:chunk.trim()});
   if(typeof r?.text!=='string'||!r.text.trim()||r.text.length>10000||/<[^>]*>/.test(r.text))throw Error('Ugyldig eller tom oversettelse.');
   out.push(leading+r.text.trim()+trailing);
  }
 }
 const result=out.join('');if(result.length>10000)throw Error('Oversettelsen er for lang for nettstedets tekstfelt.');return result;
}

// Source: index.mjs
// Trusted host entry point. Do not execute code extracted from an unverified module ZIP.
export function createTranslationModule({manifest,profile,settingsFile,runtimeOptions,engineOptions={}}){
 const info=validateProgramManifest(manifest);
 if(info.contractVersion!==2)throw Error('Expected external runtime contract v2.');
 validateTranslationProfile(profile);
 const runtime=createManagedRuntime(runtimeOptions);
 const engine=createTranslationEngine({...engineOptions,settingsFile,profile,runtime});
 return Object.freeze({version:info.version,settings:()=>engine.settings(),configure:patch=>{if(patch&&typeof patch==='object'&&Object.hasOwn(patch,'provider')){if(patch.provider!==profile.provider)throw Error('Ugyldig oversettelsesleverandør.');const {provider,...rest}=patch;return Object.keys(rest).length?engine.configure(rest):engine.settings();}return engine.configure(patch);},status:()=>engine.status(),install:()=>engine.install(),downloadStatus:()=>engine.downloadStatus(),cancelInstall:()=>engine.cancelInstall(),warm:()=>engine.warm(),translate:input=>engine.translate(input),translateContent:input=>translateContent(engine,input),close:async()=>{await runtime.stop();runtime.close();}});
}
