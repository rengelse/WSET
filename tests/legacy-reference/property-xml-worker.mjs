import {parentPort} from 'node:worker_threads';
import {parsePropertyFeed} from '../../designer/core/property-xml.mjs';
import {validateSnapshot,listImportQueue} from './property-url-feeds.mjs';
parentPort.on('message',async ({kind,bytes,options,root})=>{
 try{const result=kind==='parse'?parsePropertyFeed(new TextDecoder('utf-8',{fatal:true}).decode(bytes),options):kind==='snapshot'?validateSnapshot(Buffer.from(bytes)):kind==='queue'?await listImportQueue(root,options):(()=>{throw Error('Ukjent XML-jobb.');})();parentPort.postMessage({result});}
 catch(e){parentPort.postMessage({error:String(e?.message||e),code:e?.code});}
});
