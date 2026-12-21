/** Bounded HTTPS furniture feed fetch with public IPv4 DNS pinning and no redirects.
 * The fetched content is data only and must be validated by the catalogue parser.
 */
import {lookup} from 'node:dns/promises';
import https from 'node:https';
import {isIP} from 'node:net';
function publicIPv4(ip){
 if(isIP(ip)!==4)return false;
 const [a,b,c]=ip.split('.').map(Number);
 if(a===0||a===10||a===127||a>=224||a===169&&b===254||a===172&&b>=16&&b<=31||a===192&&b===168||a===100&&b>=64&&b<=127||a===198&&[18,19].includes(b)||a===192&&b===0||a===192&&b===88&&c===99||a===198&&b===51&&c===100||a===203&&b===0&&c===113)return false;
 return true;
}
export async function fetchFurnitureFeed(urlString,{resolveHost=lookup,request=https.request}={}){
 const url=new URL(urlString);
 if(url.protocol!=='https:'||url.username||url.password||url.port&&url.port!=='443'||url.hostname==='localhost'||url.hostname.endsWith('.local'))throw Error('Bruk en offentlig HTTPS-adresse uten innebygde påloggingsdata.');
 const hostname=url.hostname;
 const records=isIP(hostname)?[{address:hostname,family:isIP(hostname)}]:await resolveHost(hostname,{family:4,all:true,verbatim:true});
 const address=records.find(record=>publicIPv4(record.address))?.address;
 if(!address||records.some(record=>!publicIPv4(record.address)))throw Error('Feed-adressen peker til et privat eller ugyldig nettverk.');
 return await new Promise((resolve,reject)=>{
  const req=request(url,{method:'GET',headers:{Accept:'application/xml,text/xml,application/json'},timeout:15000,maxHeaderSize:8192,lookup:(_host,_opts,cb)=>cb(null,address,4)},res=>{
   if(res.statusCode!==200){res.resume();reject(Error('Feed-serveren svarte med HTTP '+res.statusCode));return;}
   const len=Number(res.headers['content-length']||0);
   if(len>1500000){res.destroy();reject(Error('Feed-filen er for stor.'));return;}
   const chunks=[];let total=0;
   res.on('data',chunk=>{total+=chunk.length;if(total>1500000){res.destroy();reject(Error('Feed-filen er for stor.'));return;}chunks.push(chunk);});
   res.on('end',()=>resolve({text:Buffer.concat(chunks).toString('utf8'),type:String(res.headers['content-type']||'')}));
   res.on('error',reject);
  });
  req.on('timeout',()=>req.destroy(Error('Tidsavbrudd ved henting av møbelfeed.')));req.on('error',reject);req.end();
 });
}
