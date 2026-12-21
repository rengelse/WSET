// Read-only release-gate diagnostic; no installation or configuration changes.
import {readFileSync,existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const packagePath=new URL('../package.json',import.meta.url);
const pkg=JSON.parse(readFileSync(packagePath,'utf8'));
const minimum=String(pkg.engines.node).match(/^>=(\d+)\.(\d+)\.(\d+)$/)?.slice(1).map(Number);
const current=process.versions.node.split('.').map(Number);
function meets(v,m){for(let i=0;i<m.length;i++){if(v[i]>m[i])return true;if(v[i]<m[i])return false;}return true;}
const php=spawnSync('php',['-r','echo json_encode(["version"=>PHP_VERSION,"extensions"=>get_loaded_extensions()]);'],{encoding:'utf8'});
let host=null;try{if(php.status===0)host=JSON.parse(php.stdout);}catch{}
const required=['dom','xmlreader','curl'];const extensions=new Set((host?.extensions||[]).map(s=>s.toLowerCase()));
const missing=required.filter(s=>!extensions.has(s));
const lockfile=existsSync(fileURLToPath(new URL('../package-lock.json',import.meta.url)));
const gates={node:!!minimum&&meets(current,minimum),php:!!host&&meets(host.version.split('.').map(Number),[8,3,0]),phpExtensions:missing.length===0,dependencyLockfile:lockfile};
console.log(JSON.stringify({node:{version:process.versions.node,required:pkg.engines.node},php:{version:host?.version??null,missing},gates},null,2));
if(!Object.values(gates).every(Boolean))process.exitCode=1;
