/** Track async request work, not just sockets. Keeping the listener during a
 * suspension preserves the editor's existing loopback origin on rollback. */
import {createServer} from 'node:http';
export function createDrainablePreview(handler,{drainTimeout=15000}={}){
 let paused=false,closing;const active=new Set();
 const server=createServer((req,res)=>{
  if(paused){res.writeHead(503,{'Cache-Control':'no-store','Connection':'close','Content-Type':'text/plain; charset=utf-8'});res.end('Forhåndsvisning midlertidig stanset.');return;}
  const work=Promise.resolve().then(()=>handler(req,res)).catch(error=>{if(!res.destroyed)res.destroy();console.warn('Preview request:',error.message);});
  active.add(work);work.finally(()=>active.delete(work));
 });
 async function drain(){let timer;try{await Promise.race([Promise.all([...active]),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Forhåndsvisningen har fortsatt aktive filoperasjoner. Prøv igjen.')),drainTimeout);})]);}finally{clearTimeout(timer);}}
 return {server,
  async suspend(){paused=true;server.closeAllConnections();await drain();},
  resume(){if(closing)throw Error('Forhåndsvisningen er avsluttet.');paused=false;},
  async close(){if(!closing){paused=true;closing=new Promise((resolve,reject)=>server.close(e=>e?reject(e):resolve()));server.closeAllConnections();}await Promise.all([closing,drain()]);}
 };
}
