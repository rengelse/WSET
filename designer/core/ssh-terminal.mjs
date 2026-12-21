import {randomUUID} from 'node:crypto';
// A terminal is an authenticated remote PTY, never a local shell or an exec bridge.
export const TERMINAL_MAX_SESSIONS=4;
const MAX_OUTPUT=1024*1024,HIGH_WATER=512*1024,LOW_WATER=128*1024,MAX_READ=64*1024,MAX_INPUT=64*1024,LEASE=30000;
export function terminalSize(size){
 const {cols,rows}=size||{};
 if(!Number.isInteger(cols)||cols<2||cols>500||!Number.isInteger(rows)||rows<2||rows>300)throw Error('Ugyldig terminalstørrelse.');
 return {cols,rows,term:'xterm-256color',width:0,height:0};
}
export function createTerminalSessions({identity,openShell}){
 const sessions=new Map();let generation=0;
 function close(id){const row=sessions.get(id);if(!row)return; sessions.delete(id);row.closed=true;clearTimeout(row.timer);try{row.channel?.close();}catch{};row.chunks=[];row.bytes=0;}
 function closeAll(){generation++;for(const id of [...sessions.keys()])close(id);}
 const same=row=>JSON.stringify(identity())===row.target;
 function touch(row){clearTimeout(row.timer);row.timer=setTimeout(()=>close(row.id),LEASE);row.timer.unref?.();}
 function get(id){const row=sessions.get(id);if(!row||!same(row)){close(id);throw Error('SSH-terminalen er lukket eller servertilkoblingen er endret.');}touch(row);return row;}
 async function open(profileId,size){const dims=terminalSize(size),target=identity();if(!target.connection||target.profileId!==profileId)throw Error('Koble til riktig SFTP-profil først.');if(sessions.size>=TERMINAL_MAX_SESSIONS)throw Error('Maksimalt fire terminalsesjoner.');const id=randomUUID(),epoch=generation,row={id,target:JSON.stringify(target),channel:null,closed:false,ended:false,chunks:[],bytes:0,writing:false,exitCode:null,error:null};sessions.set(id,row);touch(row);
  try{const ch=await openShell(profileId,dims);if(row.closed||epoch!==generation||!same(row)){ch.close();throw Error('Servertilkoblingen er endret.');}row.channel=ch;
   const end=(error=null)=>{row.ended=true;if(error)row.error=error;};
   const data=chunk=>{if(row.closed||row.ended)return;const b=Buffer.from(chunk);if(row.bytes+b.length>MAX_OUTPUT){end('Terminalens utbuffer ble full. Sesjonen ble lukket.');try{ch.close();}catch{}return;}row.chunks.push(b);row.bytes+=b.length;if(row.bytes>=HIGH_WATER&&!row.paused){row.paused=true;ch.pause?.();ch.stderr?.pause?.();}};
   ch.on('data',data);ch.stderr?.on('data',data);ch.on('exit',code=>{row.exitCode=Number.isInteger(code)?code:null;});ch.on('close',()=>end());ch.on('error',()=>{end('SSH-kanalen ble avbrutt.');try{ch.close();}catch{}});if(ch.destroyed||ch.closed===true)end();return {id};
  }catch(e){close(id);throw e;}
 }
 function read(id){const row=get(id);const out=[];let bytes=0;while(row.chunks.length&&bytes<MAX_READ){const b=row.chunks[0],n=Math.min(b.length,MAX_READ-bytes);out.push(b.subarray(0,n));bytes+=n;if(n===b.length)row.chunks.shift();else row.chunks[0]=b.subarray(n);}row.bytes-=bytes;if(row.paused&&row.bytes<=LOW_WATER&&!row.ended){row.paused=false;row.channel?.resume?.();row.channel?.stderr?.resume?.();}const ended=row.ended&&!row.bytes,result={data:Uint8Array.from(Buffer.concat(out,bytes)),ended,error:ended?row.error:null,exitCode:ended?row.exitCode:null};if(ended)close(id);return result;}
 async function write(id,input){const row=get(id);if(row.ended||!row.channel)throw Error('SSH-terminalen er lukket.');if(typeof input!=='string'||Buffer.byteLength(input)>MAX_INPUT)throw Error('Terminalinput er for stor.');if(row.writing)throw Error('Vent til forrige terminalinput er sendt.');row.writing=true;try{await new Promise((resolve,reject)=>{let timer;const done=e=>{clearTimeout(timer);e?reject(e):resolve();};timer=setTimeout(()=>{close(id);done(Error('Tidsavbrudd ved skriving til SSH-terminal.'));},10000);try{row.channel.write(input,'utf8',done);}catch(e){done(e);}});}finally{row.writing=false;}}
 function resize(id,size){const row=get(id),d=terminalSize(size);if(!row.ended&&row.channel)row.channel.setWindow(d.rows,d.cols,0,0);}
 return {open,read,write,resize,close,closeAll,assertSession:id=>{get(id);}};
}
