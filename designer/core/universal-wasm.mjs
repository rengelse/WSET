import {Worker} from 'node:worker_threads';
// Only fixed host code enters a worker; the signed module is WebAssembly bytes, not JS.
export function validateWasmEnvelope(bytes){
 if(!Buffer.isBuffer(bytes)||bytes.length<8||bytes.length>256*1024||bytes.subarray(0,8).toString('hex')!=='0061736d01000000')throw Error('Ugyldig WebAssembly-fil.');
 let pos=8;const leb=(end)=>{let n=0,mul=1;for(let i=0;i<5&&pos<end;i++){const x=bytes[pos++];n+=(x&127)*mul;if(!(x&128)){if(n>0xffffffff)break;return n;}mul*=128;}throw Error('Ugyldig WebAssembly-seksjon.');};
 while(pos<bytes.length){const id=bytes[pos++],size=leb(bytes.length),end=pos+size;if(end>bytes.length)throw Error('Ugyldig WebAssembly-seksjon.');
  // All memory must be imported from the bounded host. Reject unbounded/large tables.
  if(id===5&&leb(end)!==0)throw Error('WebAssembly må bruke vertens avgrensede minne.');
  if(id===4){const count=leb(end);if(count>1)throw Error('For mange WebAssembly-tabeller.');for(let i=0;i<count;i++){if(bytes[pos++]!==0x70||leb(end)!==1)throw Error('WebAssembly-tabell må være avgrenset.');const min=leb(end),max=leb(end);if(min>max||max>1024)throw Error('WebAssembly-tabell for stor.');}}
  // Disallow start functions: no code runs before the host-controlled call.
  if(id===8)throw Error('WebAssembly start-funksjon er ikke tillatt.');pos=end;
 }
}
export async function runWasm(bytes,input,{timeoutMs=1500}={}){
 validateWasmEnvelope(bytes);const json=JSON.stringify(input);if(Buffer.byteLength(json)>32768)throw Error('WebAssembly-inndata for stor.');
 return new Promise((resolve,reject)=>{
  const worker=new Worker(new URL('./universal-wasm-worker.mjs',import.meta.url),{workerData:{bytes,json},resourceLimits:{maxOldGenerationSizeMb:32,maxYoungGenerationSizeMb:8,stackSizeMb:2},env:{},execArgv:[]});
  let done=false;const finish=(err,value)=>{if(done)return;done=true;clearTimeout(timer);void worker.terminate();err?reject(err):resolve(value);};
  const timer=setTimeout(()=>finish(Error('WebAssembly-runtime nådde tidsgrensen.')),timeoutMs);
  worker.once('message',m=>m?.ok===true?finish(null,m.actions):finish(Error('WebAssembly-runtime avvist: '+(m?.error||'ukjent feil'))));
  worker.once('error',()=>finish(Error('WebAssembly-runtime kunne ikke kjøres.')));worker.once('exit',()=>finish(Error('WebAssembly-runtime avsluttet uten resultat.')));
 });
}
