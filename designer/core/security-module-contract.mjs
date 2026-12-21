import {inspectSignedFiles} from './universal-module-contract.mjs';
// Host-owned release pin, independent of ZIP receipts. Never execute unapproved code.
import {createHash} from 'node:crypto';
export const SECURITY_ID="website-security-production-protection";
export const SECURITY_FILES=Object.freeze(["module.json", "audit.py", "secret_rules.py", "private_guard.py", "optimizer.py", "protector.py", "hardening.py", "apache_adapter.py", "live_verification.py", "protect-js.cjs", "minify.cjs", "third_party/acorn/acorn.js", "third_party/acorn/LICENSE", "wset_entry.py"]);
const pinned=Object.freeze({
  "module.json": "805c108e292c7539d0486510ca7dcc9226bd4caf514668bac28535612d93cfe7",
  "audit.py": "35f7054a43669b70c2db18e04469444331aebe255425d36899c6c44c4beaae0f",
  "secret_rules.py": "aadc115e2db4ddefb88f4b5e932278fa423dd97fb72e49d3f16c3ad093cd66f2",
  "private_guard.py": "62be1b37b6a38ba8eb19751cb3642a04ce2ddd954668ed09e622324e6d703002",
  "optimizer.py": "9c7ee0bfcb96e98bd65517687cdade6177e2a16719e68c65471ad09f6bd40347",
  "protector.py": "1a165f1d04ba42766544445baf7c10a1d5f298362ddae15d5861ba0a68dd61a1",
  "hardening.py": "c8ff29257c8bb410e11d2ff03baaf0c50030c70c1384c9f243f5ce774ddecbee",
  "apache_adapter.py": "1cdfc31181462df6fb703ad2e46e56201a78441fdab09aed8cc2b3e2f73fcba4",
  "live_verification.py": "4292d0176f8a7889a5669a98a677dc449c8956c7085f521d3629cef74c139800",
  "protect-js.cjs": "2b8e7e8c5c46e7f6e994c683103465a60a1052893efd68da734bf6e6c16bf719",
  "minify.cjs": "a41d83647e21bc70d6ba9aed8fc4c84d34f7740df52e582592a79bdcb5fd770d",
  "third_party/acorn/acorn.js": "fdb08546776ec6228b03e8d02b40d4ab3255bae5f401adba7ff5dad927ac5c9c",
  "third_party/acorn/LICENSE": "76a876cf886ff9be2a8b5e2e86514fed06223c8c9f0c1e9ee9606e93841e00b7",
  "wset_entry.py": "0cc7a94080db1d3376f75fd6d8eb97313fc49f4c1c23166339e2773bc66b7e8f"
});
const manifest=Object.freeze({"schema": "wset-website-security-module-v1", "contractVersion": 1, "id": "website-security-production-protection", "name": "Website Security & Production Protection", "description": "Produksjonsoptimalisering og sikkerhetskontroll av nettsted", "icon": "puzzle", "version": "1.6.0", "scope": "hybrid", "deployment": "local-only", "adapter": "website-security-v1"});
export function validateSecurityManifest(v){if(!v||Object.keys(v).length!==Object.keys(manifest).length||Object.entries(manifest).some(([k,x])=>k==='version'?typeof v[k]!=='string'||!/^\d+\.\d+\.\d+$/.test(v[k])||v[k].length>40:v[k]!==x))throw Error('Ugyldig Website Security-kontrakt.');return {id:SECURITY_ID,version:v.version,scope:'hybrid',contractVersion:1,adapter:v.adapter,metadata:{name:v.name,description:v.description,icon:v.icon}};}
export function inspectSecurityFiles(entries){const prefix=`modules/${SECURITY_ID}/`,files=new Map();
 if(entries.some(e=>e.name===prefix+'signature.json')){for(const {name,bytes} of entries){const n=name.slice(prefix.length);if(!name.startsWith(prefix)||!/^([A-Za-z0-9_-][A-Za-z0-9_.-]*\/)*[A-Za-z0-9_-][A-Za-z0-9_.-]*$/.test(n)||!Buffer.isBuffer(bytes)||!bytes.length||bytes.length>1024*1024||[...files.keys()].some(k=>k.toLowerCase()===n.toLowerCase()))throw Error('Ugyldig signert sikkerhetsmodulfil.');files.set(n,bytes);}if(!files.has('wset_entry.py')||files.size>100)throw Error('Ugyldig sikkerhetsruntime.');const info=validateSecurityManifest(JSON.parse(files.get('module.json').toString('utf8')));if(info.version==='1.6.0')throw Error('Den tidligere låste sikkerhetsutgivelsen kan ikke erstattes.');return {...info,files,publisher:inspectSignedFiles(files)};}for(const {name,bytes} of entries){const n=name.slice(prefix.length);if(!name.startsWith(prefix)||!Object.hasOwn(pinned,n)||files.has(n)||!Buffer.isBuffer(bytes)||createHash('sha256').update(bytes).digest('hex')!==pinned[n])throw Error('Website Security: ukjent eller endret modulfil.');files.set(n,bytes);}if(files.size!==SECURITY_FILES.length)throw Error('Website Security: ufullstendig modul.');return {...validateSecurityManifest(JSON.parse(files.get('module.json').toString('utf8'))),files};}
