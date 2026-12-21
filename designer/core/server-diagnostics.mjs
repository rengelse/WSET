import {posix as path} from 'node:path';
// Only a fixed, read-only probe is executed. No renderer text reaches the shell.
export const diagnosticCommand=String.raw`LC_ALL=C; export LC_ALL
printf '\n@LOAD\n'; cat /proc/loadavg 2>/dev/null
printf '\n@MEMORY\n'; awk '/^(MemTotal|MemAvailable):/{print $1,$2}' /proc/meminfo 2>/dev/null
printf '\n@DISK\n'; df -Pk "$HOME" 2>/dev/null | awk 'NR==2{print $2,$3,$4}'
printf '\n@PHP\n'; php -n -r 'echo PHP_VERSION, PHP_EOL;' 2>/dev/null
printf '\n@DBCLIENT\n'; (mariadb --version 2>/dev/null || mysql --version 2>/dev/null) | head -n 1
printf '\n@PROCESSES\n'; ps -u "$(id -u)" -o pid=,comm=,pcpu=,rss=,etime= --sort=-rss 2>/dev/null | head -n 50
printf '\n@WORKERS\n'; if rows=$(ps -u "$(id -u)" -o comm=,args= 2>/dev/null); then printf '%s\n' "$rows" | awk '$1 ~ /^php/ && $0 ~ /property-service\/worker[.]php/ {if($0 ~ /--category=New([[:space:]]|$)/) n++; else if($0 ~ /--category=Existing([[:space:]]|$)/) e++; else g++} END{print n+0,e+0,g+0}'; fi
printf '\n@END\n'`;
const clean=v=>String(v??'').replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g,'').trim();
const number=v=>/^\d+(?:\.\d+)?$/.test(String(v))&&Number.isFinite(Number(v))?Number(v):null;
export function parseDiagnostics(raw){
 const sections={};let name='';for(const line of String(raw).split(/\r?\n/)){if(/^@[A-Z]+$/.test(line)){name=line.slice(1);sections[name]=[];}else if(name&&line.trim())sections[name].push(line.trim());}
 if(!sections.END)throw Error('Ufullstendig diagnostikkrespons.');const row=k=>sections[k]?.[0]?.split(/\s+/)||[];
 const load=row('LOAD').slice(0,3).map(number),mem=Object.fromEntries((sections.MEMORY||[]).map(l=>{const [k,v]=l.split(/\s+/);return [k,number(v)];})),disk=row('DISK').map(number),workers=row('WORKERS').map(number);
 const total=mem['MemTotal:'],available=mem['MemAvailable:'];
 const processes=(sections.PROCESSES||[]).slice(0,50).flatMap(l=>{const m=/^(\d+)\s+(\S+)\s+(\d+(?:\.\d+)?)\s+(\d+)\s+([\d:-]+)$/.exec(l);return m?[{pid:Number(m[1]),name:clean(m[2]).slice(0,80),cpu:Number(m[3]),rssKiB:Number(m[4]),elapsed:m[5]}]:[];});
 return {load:load.length===3&&load.every(v=>v!==null)?load:null,memory:total>0&&available!==null&&available!==undefined&&available<=total?{totalKiB:total,availableKiB:available}:null,disk:disk.length===3&&disk.every(v=>v!==null)&&disk[0]>0?{totalKiB:disk[0],usedKiB:disk[1],availableKiB:disk[2]}:null,php:clean(sections.PHP?.[0]).slice(0,80)||null,dbClient:clean(sections.DBCLIENT?.[0]).slice(0,200)||null,processes,workers:workers.length===3&&workers.every(v=>v!==null)?{New:workers[0],Existing:workers[1],other:workers[2]}:null};
}
const roots=['logs','admin/logs'];
const validPart=s=>typeof s==='string'&&s.length>0&&s.length<=255&&s!=='.'&&s!=='..'&&!/[\\/\x00-\x1f\x7f]/.test(s);
export function logRelative(value){if(typeof value!=='string'||value.length>1024||!roots.some(r=>value===r||value.startsWith(r+'/'))||value.split('/').length>7||!value.split('/').every(validPart))throw Error('Ugyldig loggsti.');return value;}
async function safeEntry(s,account,relative,type){let target=account;const parts=relative.split('/');for(let i=0;i<parts.length;i++){target=path.join(target,parts[i]);const e=await s.lstat(target);if(!e)return null;if(e.type!==(i===parts.length-1?type:'directory')||await s.realpath(target)!==target)throw Error('Utrygg serversti.');if(i===parts.length-1)return {target,entry:e};}return null;}
const logFile=n=>/(?:\.log(?:\.\d+)?|(?:^|[-_.])(?:access|error|cron|php|ssh|job|stdout|stderr)(?:[-_.]|$)|^\d{4}-\d{2}-\d{2}(?:\.txt)?$)/i.test(n)&&!/\.(?:gz|zip|bz2|xz|php|json|env|key|pem)$/i.test(n);
export async function runDiagnostics(s,account,input={},signal){
 signal?.throwIfAborted();
 const action=input.action;
 if(action==='snapshot'){
  const result=parseDiagnostics(await s.diagnosticExec(signal));let propertyVersion=null;signal?.throwIfAborted();
  try{const file=await safeEntry(s,account,'app/property-service/core.php','file');if(file&&file.entry.size<=65536){const bytes=await s.readBounded(file.target,65536);propertyVersion=/\bconst\s+VERSION\s*=\s*['"](\d+\.\d+\.\d+)['"]/.exec(bytes.toString('utf8'))?.[1]||null;}}catch{/* optional capability */}
  signal?.throwIfAborted();return {...result,propertyVersion,account,at:new Date().toISOString()};
 }
 if(action==='logs'){
  if(!input.path){const entries=[];for(const r of roots){try{if(await safeEntry(s,account,r,'directory'))entries.push({name:r,path:r,type:'directory'});}catch{/* inaccessible or symlink */}}return {path:'',entries};}
  const rel=logRelative(input.path),dir=await safeEntry(s,account,rel,'directory');if(!dir)throw Error('Loggmappen finnes ikke.');signal?.throwIfAborted();const rows=await s.list(dir.target);signal?.throwIfAborted();const entries=rows.filter(e=>validPart(e.name)&&(e.type==='directory'||e.type==='file'&&logFile(e.name))).sort((a,b)=>(b.type==='directory')-(a.type==='directory')||String(b.modified||'').localeCompare(String(a.modified||''))||a.name.localeCompare(b.name)).slice(0,200).map(e=>({name:e.name,path:rel+'/'+e.name,type:e.type,size:e.size,modified:e.modified}));return {path:rel,entries,truncated:rows.length>200};
 }
 if(action==='readLog'){
  const rel=logRelative(input.path);if(!logFile(path.basename(rel)))throw Error('Kun loggfiler kan leses.');const file=await safeEntry(s,account,rel,'file');if(!file)throw Error('Loggfilen finnes ikke.');signal?.throwIfAborted();const bytes=await s.readDiagnosticTail(file.target,file.entry.size);return {path:rel,text:bytes.toString('utf8').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]/g,''),truncated:file.entry.size>32768};
 }
 throw Error('Ukjent diagnostikkhandling.');
}
