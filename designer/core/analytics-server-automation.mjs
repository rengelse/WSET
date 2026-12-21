/** Managed Analytics setup: private transfer only, no PHP execution or public installer. */
import path from 'node:path';
import {remoteEntry} from './publication-transaction.mjs';
import {createHash,randomUUID} from 'node:crypto';
import {readFile,rm} from 'node:fs/promises';
const p=path.posix, sha=b=>createHash('sha256').update(b).digest('hex');
const fail=()=>{throw Error('Analytics: eksisterende config.php har et ukjent format. Ingen serverfiler er endret. Bruk avansert oppsett for denne konfigurasjonen.');};
// Strict subset of PHP: a literal return array, scalar values and flat literal lists.
// Preserve source bytes outside the managed value spans. No eval, no interpolation,
// no duplicate keys, no expressions or include statements. Custom PHP fails closed.
export function parseAnalyticsConfig(source){
 let i=0;const fields=new Map();
 const skip=()=>{while(i<source.length){const m=/^(?:\s+|\/\/[^\r\n]*|#[^\r\n]*|\/\*[\s\S]*?\*\/)/.exec(source.slice(i));if(!m)break;i+=m[0].length;}};
 const take=s=>{skip();if(!source.startsWith(s,i))fail();i+=s.length;};
 const peek=s=>{skip();return source.startsWith(s,i);};
 function scalar(){skip();const m=/^(?:'(?:[^'\\]|\\['\\])*'|"[^"\\$\r\n]*"|true\b|false\b|null\b|-?\d+\b)/.exec(source.slice(i));if(!m)fail();const raw=m[0];i+=raw.length;if(raw[0]==="'")return raw.slice(1,-1).replace(/\\(['\\])/g,'$1');if(raw[0]==='"')return raw.slice(1,-1);if(raw==='true'||raw==='false')return raw==='true';if(raw==='null')return null;const num=Number(raw);if(!Number.isSafeInteger(num))fail();return num;}
 take('<?php');take('return');take('[');
 while(!peek(']')){const key=scalar();if(typeof key!=='string'||fields.has(key))fail();take('=>');skip();const start=i;let value;if(peek('[')){take('[');value=[];while(!peek(']')){value.push(scalar());if(peek(']'))break;take(',');}take(']');}else value=scalar();const end=i;fields.set(key,{value,start,end});if(peek(']'))break;take(',');}
 skip();const close=i;take(']');take(';');skip();if(i!==source.length)fail();return {fields,close};
}
const php=v=>Array.isArray(v)?'['+v.map(php).join(',')+']':typeof v==='string'?"'"+v.replace(/\\/g,'\\\\').replace(/'/g,"\\'")+"'":String(v);
export function mergeAnalyticsConfig(existing,desired,{siteId,enabled}){
 const parsed=parseAnalyticsConfig(existing),{fields,close}=parsed;
 const val=k=>fields.get(k)?.value;
 if(val('siteId')!==siteId)throw Error('Analytics: serverkonfigurasjonen tilhører et annet nettsted. Ingen filer er endret.');
 if(!/^[a-f0-9]{64}$/.test(val('readKeyHash')||''))fail();
 const updates={enabled:false};
 if(enabled){const next=parseAnalyticsConfig(desired).fields;for(const key of ['siteId','origin','readKeyHash'])if(val(key)!==next.get(key)?.value)throw Error('Analytics: domenet eller lesenøkkelen på serveren avviker. Eksisterende konfigurasjon er ikke overskrevet.');for(const key of ['enabled','pages','realEstateEnabled','assistantEnabled','conversionEnabled','furnitureEnabled'])updates[key]=next.get(key).value;}
 const backend=val('backend')??(fields.has('dsn')?'mysql':'sqlite');if(!['sqlite','mysql'].includes(backend))fail();
 const replacements=[],missing=[];for(const [key,value] of Object.entries(updates)){const field=fields.get(key);if(field){if(JSON.stringify(field.value)!==JSON.stringify(value))replacements.push({start:field.start,end:field.end,text:php(value)});}else missing.push(` '${key}'=>${php(value)},\n`);}
 if(missing.length){const last=[...fields.values()].at(-1);const afterLast=last?existing.slice(last.end,close):'';const hasComma=/^\s*,/.test(afterLast.replace(/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*|#[^\r\n]*/g,''));if(last&&!hasComma)replacements.push({start:last.end,end:last.end,text:','});replacements.push({start:close,end:close,text:'\n'+missing.join('')});}
 let text=existing;for(const r of replacements.sort((a,b)=>b.start-a.start))text=text.slice(0,r.start)+r.text+text.slice(r.end);parseAnalyticsConfig(text);return {text,backend};
}
async function existingDir(session,dir,account){if(dir===account)return true;if(!dir.startsWith(account==='/'?'/':account+'/'))throw Error('Ugyldig Analytics-sti: '+dir);const parent=p.dirname(dir);if(!await existingDir(session,parent,account))return false;const e=await remoteEntry(session,dir);if(e&&e.type!=='directory')throw Error('Analytics: serversti er ikke en vanlig mappe: '+dir);return !!e;}
async function privateConfig(session,account,local){const dir=p.join(account,'storage/analytics');if(!await existingDir(session,dir,account))return null;const e=(await session.list(dir)).find(x=>x.name==='config.php');if(!e)return null;if(e.type!=='file'||!Number.isSafeInteger(e.size)||e.size<1||e.size>65536)throw Error('Analytics: utrygg eller for stor serverkonfigurasjon.');const temp=path.join(local,randomUUID()+'.config');try{await session.download(p.join(dir,'config.php'),temp,()=>{});const bytes=await readFile(temp);if(bytes.length!==e.size)throw Error('Analytics: serverkonfigurasjonen ble endret under lesing.');return bytes;}finally{await rm(temp,{force:true});}}
export async function assertEmptyAnalyticsStorage(session,account){
 const dir=p.join(account,'storage/analytics');
 if(await existingDir(session,dir,account)&&(await session.list(dir)).length)throw Error('Analytics: privat lagring ble opprettet eller gjenopprettet etter godkjenning. Ingen filer er endret.');
}
/** Called within server manager lock, before ownership planning and confirmation. */
export async function analyticsServerPlan(session,plan,settings,local,protocol){
 if(!['website','analytics'].includes(plan.kind)||!settings)return plan;
 if(settings.enabled&&protocol==='ftp')throw Error('Analytics automatisk installasjon krever SFTP eller FTPS.');
 // Do not download private credentials via plaintext FTP, even on disable.
 if(protocol==='ftp'){const dir=p.join(plan.account,'storage/analytics');if(await existingDir(session,dir,plan.account)&&(await session.list(dir)).some(x=>x.name==='config.php'))throw Error('Analytics: bruk SFTP eller FTPS for å deaktivere eksisterende installasjon.');return plan;}
 const old=await privateConfig(session,plan.account,local),dest=p.join(plan.account,'storage/analytics/config.php');
 if(settings.requireEmptyStorage){if(old)throw Error('Analytics: privat lagring ble opprettet eller gjenopprettet etter godkjenning. Ingen filer er endret.');await assertEmptyAnalyticsStorage(session,plan.account);}
 if(!old&&!settings.enabled)return {...plan,analyticsSetup:{enabled:false,changed:false}};
 if(plan.rows.some(r=>r.dest===dest))throw Error('Analytics: privat konfigurasjon skal ikke komme fra publiseringsarkivet.');
 if(!old&&settings.enabled){const dir=p.dirname(dest);if(await existingDir(session,dir,plan.account)&&(await session.list(dir)).length)throw Error('Analytics: eksisterende database uten konfigurasjon. Gjenopprett konfigurasjonen før publisering.');}
 if(old&&!Buffer.from(old.toString('utf8')).equals(old))fail();
 const merged=old?mergeAnalyticsConfig(old.toString('utf8'),settings.config,{siteId:settings.siteId,enabled:settings.enabled}):{text:settings.config,backend:'sqlite'};
 const bytes=Buffer.from(merged.text);const row={dest,type:'file',policy:'replace',expectedHash:old?sha(old):null,bytes,private:true,phase:2};
 // Activate disabled config before removal of old API; enabled config after private code, before public HTML.
 const rows=[...plan.rows];const index=settings.enabled?rows.findIndex(r=>!r.private&&r.type!=='directory'):rows.findIndex(r=>r.type!=='directory');rows.splice(index<0?rows.length:index,0,row);
 return {...plan,rows,analyticsSetup:{enabled:settings.enabled,backend:merged.backend,changed:!old||!old.equals(bytes)}};
}

/** Recover access only. Never initialize storage, move the database or publish runtime files. */
export async function inspectAnalyticsRecovery(session,{account,web,origin},local){
 const {remoteBytes,assertAccount}=await import('./publication-transaction.mjs');
 const {checkedOrigin}=await import('./analytics-workspace.mjs');
 if(checkedOrigin(origin)!==origin||!['www','public','public_html'].some(n=>p.join(account,n)===web))throw Error('Analytics: ugyldig gjenopprettingsmål.');
 await assertAccount(session,account);
 if((await remoteEntry(session,web))?.type!=='directory')throw Error('Analytics: offentlig webrot mangler eller er en lenke.');
 const dir=p.join(account,'storage/analytics'),dest=p.join(dir,'config.php');
 const old=await privateConfig(session,account,local);
 if(!old)throw Error('Analytics: ingen eksisterende privat konfigurasjon. Gjenoppretting oppretter ikke en ny database.');
 const text=old.toString('utf8');if(!Buffer.from(text).equals(old))fail();
 const {fields}=parseAnalyticsConfig(text),val=k=>fields.get(k)?.value;
 const siteId=val('siteId'),readKeyHash=val('readKeyHash'),backend=val('backend')??(fields.has('dsn')?'mysql':'sqlite');
 if(typeof siteId!=='string'||!/^[a-zA-Z0-9_-]{1,64}$/.test(siteId)||typeof readKeyHash!=='string'||!/^[a-f0-9]{64}$/.test(readKeyHash)||!['sqlite','mysql'].includes(backend))fail();
 if(val('origin')!==origin)throw Error('Analytics: serverens registrerte HTTPS-domene avviker. Ingen filer er endret.');
 if(backend==='mysql'&&(typeof val('dsn')!=='string'||!val('dsn').startsWith('mysql:')||!/(?:^mysql:|;)dbname=[^;]+/.test(val('dsn'))))fail();
 if(backend==='sqlite'&&['dsn','dbUser','dbPassword'].some(k=>fields.has(k)))fail();
 const marker=await remoteBytes(session,p.join(dir,'storage-identity.json'),local,4096,account);
 if(!marker)throw Error('Analytics: eksisterende lagringsidentitet mangler. Kontroller serverbackup før gjenoppretting.');
 let identity;try{identity=JSON.parse(marker.toString('utf8'));}catch{throw Error('Analytics: ugyldig lagringsidentitet.');}
 const database=backend==='sqlite'?'analytics.sqlite':sha(val('dsn'));
 if(!identity||identity.schema!==1||identity.siteId!==siteId||identity.backend!==backend||identity.database!==database||Object.keys(identity).length!==4)throw Error('Analytics: lagringsidentiteten stemmer ikke med konfigurasjonen.');
 if(backend==='sqlite'){
  const db=await remoteEntry(session,p.join(dir,'analytics.sqlite'));
  if(db?.type!=='file'||!Number.isSafeInteger(db.size)||db.size<100)throw Error('Analytics: eksisterende SQLite-database mangler eller er ugyldig. Ingen ny database opprettes.');
 }
 const scopes=['traffic',...['realEstateEnabled','assistantEnabled','conversionEnabled','furnitureEnabled'].flatMap((key,i)=>val(key)===true?[['real_estate','smart_assistant','conversion','furniture'][i]]:[])];
 return {siteId,origin,backend,readKeyHash,scopes,enabled:val('enabled')===true,dest,old,markerHash:sha(marker),replacement(token){
  if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))throw Error('Analytics: ugyldig lesenøkkel.');
  const hash=sha(token);if(hash===readKeyHash)return old;
  const field=fields.get('readKeyHash'),next=text.slice(0,field.start)+php(hash)+text.slice(field.end);parseAnalyticsConfig(next);return Buffer.from(next);
 }};
}
