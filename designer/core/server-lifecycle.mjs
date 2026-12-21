/** Host-owned lifecycle helpers. Verified server profile lifecycle. */
import {privateAccount,serviceWeb} from './service-target.mjs';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
export const targetVersion='0.4.20';
export function assertDevelopmentTarget(profile,account){if(profile?.protocol!=='sftp'||!profile.fingerprint||!profile.username)throw Error('Verifisert SFTP-profil kreves.');privateAccount(account);serviceWeb(account,account+'/'+(profile.webRoot||'www'));if(profile.accountRoot&&profile.accountRoot!=='/'&&profile.accountRoot!==account)throw Error('Kontomappen avviker fra serverprofilen.');}
export async function inspectDevelopmentTarget(session,profile,{create=false}={}){
 const configured=profile.accountRoot||'/',account=await session.realpath(configured==='/'?'.':configured);assertDevelopmentTarget(profile,account);
 if(configured!=='/'&&configured!==account)throw Error('Kontomappen er ikke kanonisk.');
 if(session.fingerprint!==profile.fingerprint||(await session.lstat(account))?.type!=='directory')throw Error('Verifisert kontomappe kreves.');
 const web=account+'/'+(profile.webRoot||'www');let entry=await session.lstat(web);if(!entry&&create){await session.mkdir(web);entry=await session.lstat(web);}
 if(entry&&(entry.type!=='directory'||await session.realpath(web)!==web))throw Error('Utrygg webrot. Ingen filer overskrives.');
 let website=false;if(entry){const index=await session.lstat(web+'/index.php'),html=await session.lstat(web+'/index.html');website=[index,html].some(e=>e?.type==='file');}
 return {account,web,webReady:!!entry,website};
}
const commandFor=(category,account)=>`php ${privateAccount(account)}/app/property-service/worker.php --schedule --category=${category}`;
const normalize=s=>String(s||'').trim().replace(/\s+/g,' ');
const propertyTask=r=>/(?:^|[\s/'"])app\/(?:property-service\/worker\.php|properties\/cbpm-cron\.php)\b|\bcbpm-cron\.php\b/i.test(r.command||'');
export function describeWorkerTasks(state,username,account){
 if(!state?.configured)return {configured:false,workers:[],conflicts:[],active:[]};
 const user=state.users.find(u=>u.name===username),rows=state.rows;
 const workers=['New','Existing'].map(category=>{const command=commandFor(category,account),matches=rows.filter(r=>normalize(r.command)===command),valid=matches.length===1&&matches[0].type==='TYPE_COMMAND'&&matches[0].userId===user?.id;return {category,command,state:matches.length===0?'missing':!valid?'conflict':matches[0].disabled?'paused':'active',id:valid?matches[0].id:null};});
 const conflicts=rows.filter(r=>propertyTask(r)&&(!workers.some(w=>w.id===r.id))).map(r=>({id:r.id,disabled:r.disabled}));
 return {configured:true,userId:user?.id??null,workers,conflicts,active:rows.filter(r=>propertyTask(r)&&!r.disabled).map(r=>r.id)};
}
export function missingWorkerTask(status,category){if(!status.configured||!status.userId||status.conflicts.some(r=>!r.disabled)||status.workers.some(w=>w.state==='conflict'))throw Error('Avklar eksisterende eller overlappende Property Service-oppgaver først.');const w=status.workers.find(w=>w.category===category);if(!w||w.state!=='missing')return null;return {name:'Property Service – '+category,command:w.command,userId:status.userId,schedule:'FREQUENCY',interval:1,period:'minute',disabled:true};}
export function assertUpgradeReady(status){if(status?.active?.length)throw Error('Deaktiver Property Service- og eventuelle eldre eiendoms-cron-jobber før oppgradering. Vent til pågående arbeid er ferdig.');}
const upgradePackages=Object.freeze({"0.4.7": {"tag": "v048", "hash": "af1e02d9e85b23f54c93116acb4b9bf54574ace73c40d06000e8e65757fa3822"}, "0.4.8": {"tag": "v049", "hash": "1644bb98eda73155c36070593aa72cbcdb1b9d4db4482f2aec2775cd08c919a0"}, "0.4.9": {"tag": "v0410", "hash": "aa020747631cebab7a4f82a1efdbc59ce3221be27dd2a77299ad2680d6ba9b95"}, "0.4.10": {"tag": "v0411", "hash": "2e8b3f69718801fedb6886cfbcde3152e0367d781f75098974cf1a9f9fb853fc"}, "0.4.11": {"tag": "v0412", "hash": "fcf2a24bb36d4f46b7ded992fa2dd39b6a89db42ea4d38af35cbb2cec272f82b"}, "0.4.12": {"tag": "v0413", "hash": "bef14f302a9fac6fb1e7f86e8fc687fe3c68d7566912cebc3f26169ef4ff4763"},"0.4.13":{"tag":"v0414","hash":"729bbfab107372ca7d7de3aacc2b10197d7722d2e72a3faec1221feae350499b"},"0.4.14":{"tag":"v0415","hash":"1eba4bfea8365df802ebed48c5238d59e6dc684ff35517e6151decc2d4cded1f"},"0.4.15":{"tag":"v0416","hash":"059dd5434eae5c49218de37707d0750c745b0a350f254b4cbf2d0e500092e6f2"},"0.4.16":{"tag":"v0417","hash":"d60f0b0be84f7aa545e5e798b1804d4f437baf019e7015fef29bd1379759d9ba"},"0.4.17":{"tag":"v0418","hash":"2d043125a7fc0fd5febad4173422b4ef1fc3179f8d4c2cac1856efbfb47b18d3"},"0.4.18":{"tag":"v0420","hash":"900e68af74625995f0dfa6f6f48eddc91bbf405d2c1245113698b3d0b5d70ea1"},"0.4.19":{"tag":"v0420","hash":"900e68af74625995f0dfa6f6f48eddc91bbf405d2c1245113698b3d0b5d70ea1"}});
export const upgradeHash=upgradePackages['0.4.15'].hash;
export const currentUpgradeHash=upgradePackages['0.4.18'].hash;
export async function upgradeArchive(from='0.4.15'){const pkg=upgradePackages[from];if(!pkg)throw Error('Ukjent oppgraderingsbaseline.');const bytes=await readFile(new URL('../runtime/property-service-upgrade-'+pkg.tag+'.tar.gz',import.meta.url));if(createHash('sha256').update(bytes).digest('hex')!==pkg.hash)throw Error('Ugyldig kontrollsum for oppgraderingspakken.');return bytes;}
// Archive is bundled and pinned; no user-controlled shell text or paths.
export const upgradeCommand="bash -c 'set -euo pipefail; umask 077; [[ $(id -un) == cbpms && $HOME == /home/cbpms && $(realpath -e /home/cbpms/app) == /home/cbpms/app ]] || exit 1; tmp=$(mktemp -d /home/cbpms/app/.wset-upgrade.XXXXXX); trap \"rm -rf -- \\\"$tmp\\\"\" EXIT; cat > \"$tmp/payload.tar.gz\"; echo \""+upgradeHash+"  $tmp/payload.tar.gz\" | sha256sum -c --status; tar -xzf \"$tmp/payload.tar.gz\" -C \"$tmp\"; bash \"$tmp/upgrade.sh\"'";

export const upgradeCommandFor=(from='0.4.15',target)=>{const pkg=upgradePackages[from];if(!pkg)throw Error('Ukjent oppgraderingsbaseline.');if(!['0.4.16','0.4.17','0.4.18','0.4.19'].includes(from)){if(target&&(target.account!=='/home/cbpms'||target.username!=='cbpms'))throw Error('Eldre utviklingsruntime krever originalt CBPM-mål før overgang til universell versjon.');return upgradeCommand.replace(upgradeHash,pkg.hash);}
 const account=privateAccount(target?.account);if(typeof target.username!=='string'||! /^[A-Za-z0-9_.-]+$/.test(target.username))throw Error('Ugyldig serverbruker.');
 const script=`set -euo pipefail; umask 077; [[ $(id -un) == "${target.username}" && $(realpath -e "${account}/app") == "${account}/app" ]] || exit 1; tmp=$(mktemp -d "${account}/app/.wset-upgrade.XXXXXX"); trap 'rm -rf -- "$tmp"' EXIT; cat > "$tmp/payload.tar.gz"; echo "${pkg.hash}  $tmp/payload.tar.gz" | sha256sum -c --status; tar -xzf "$tmp/payload.tar.gz" -C "$tmp"; bash "$tmp/upgrade.sh" "${account}"`;
 return "bash -c '"+script.replaceAll("'","'\"'\"'")+"'";
};
