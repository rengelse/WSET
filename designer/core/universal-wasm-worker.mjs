import {parentPort,workerData} from 'node:worker_threads';
try{
 const module=new WebAssembly.Module(workerData.bytes),imports=WebAssembly.Module.imports(module),exports=WebAssembly.Module.exports(module);
 if(imports.length!==1||imports[0].module!=='env'||imports[0].name!=='memory'||imports[0].kind!=='memory'||exports.length!==1||exports[0].name!=='run'||exports[0].kind!=='function')throw Error('Kun env.memory og eksportert run er tillatt.');
 const memory=new WebAssembly.Memory({initial:8,maximum:8}),instance=new WebAssembly.Instance(module,{env:{memory}}),view=new Uint8Array(memory.buffer),input=new TextEncoder().encode(workerData.json),out=262144,cap=32768;
 view.set(input,131072);const length=instance.exports.run(131072,input.length,out,cap);
 if(!Number.isInteger(length)||length<2||length>cap)throw Error('Ugyldig resultatlengde.');const actions=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(view.subarray(out,out+length)));if(!Array.isArray(actions)||actions.length>20)throw Error('Runtime-resultat må være en kort operasjonsliste.');parentPort.postMessage({ok:true,actions});
}catch{parentPort.postMessage({ok:false,error:'Ugyldig ABI, import, utførelse eller resultat.'});}
